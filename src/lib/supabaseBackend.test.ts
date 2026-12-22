import {beforeEach, describe, expect, it, vi} from 'vitest';
import {DOMAIN_ERROR_KEYS} from './domainRules';

/**
 * Unit tests for the Supabase code path with a fake supabase-js client (no network, no real
 * project). They cover error mapping and what each call sends; RLS itself is covered by
 * supabase/tests/rls_security.sql against a database.
 */

type Result = {data: unknown; error: unknown};
type Call = {table: string; method: string; args: unknown[]};

const calls: Call[] = [];
const tableResults = new Map<string, Result[]>();
const rpcCalls: Array<{fn: string; args: unknown}> = [];

/** A chainable, awaitable query builder that records every call and resolves to the next queued result. */
function builder(table: string) {
  const queue = tableResults.get(table) || [];
  const proxy: unknown = new Proxy(
    {},
    {
      get(_target, prop: string) {
        if (prop === 'then') {
          const result = queue.shift() || {data: null, error: null};
          return (resolve: (v: Result) => unknown, reject: (e: unknown) => unknown) =>
            Promise.resolve(result).then(resolve, reject);
        }
        return (...args: unknown[]) => {
          calls.push({table, method: prop, args});
          return proxy;
        };
      },
    },
  );
  return proxy;
}

const auth = {
  signInWithPassword: vi.fn(),
  signUp: vi.fn(),
  signOut: vi.fn(async () => ({error: null})),
};

const fakeClient = {
  from: (table: string) => builder(table),
  rpc: vi.fn(async (fn: string, args: unknown) => {
    rpcCalls.push({fn, args});
    return {data: null, error: null};
  }),
  auth,
};

vi.mock('./supabase', () => ({
  isSupabaseConfigured: true,
  getSupabaseClient: () => fakeClient,
}));

const {SupabaseBackend, mapPostgrestError} = await import('./supabaseBackend');

beforeEach(() => {
  calls.length = 0;
  rpcCalls.length = 0;
  tableResults.clear();
  auth.signInWithPassword.mockReset();
  auth.signUp.mockReset();
});

describe('mapPostgrestError', () => {
  it('maps the duplicate-application constraint to "already applied" (Task 12 ③)', () => {
    const err = mapPostgrestError({
      code: '23505',
      message: 'duplicate key value violates unique constraint "applications_student_id_internship_id_key"',
    });
    expect(err.code).toBe('conflict');
    expect(err.message).toBe(DOMAIN_ERROR_KEYS.alreadyApplied);
  });

  it('maps trigger exceptions by their prefix and text', () => {
    const privateStudent = mapPostgrestError({code: 'P0001', message: 'forbidden: student is not available for scouting'});
    expect(privateStudent.code).toBe('forbidden');
    expect(privateStudent.message).toBe(DOMAIN_ERROR_KEYS.scoutStudentPrivate);

    const noReason = mapPostgrestError({code: 'P0001', message: 'validation: scout selection reason is required'});
    expect(noReason.code).toBe('validation');
    expect(noReason.message).toBe(DOMAIN_ERROR_KEYS.requiredFields);

    const expired = mapPostgrestError({code: 'P0001', message: 'forbidden: internship deadline has passed'});
    expect(expired.message).toBe(DOMAIN_ERROR_KEYS.deadlinePassed);
  });

  it('maps the new length checks (20261213000100) to "field too long"', () => {
    for (const constraint of ['companies_address_length_check', 'projects_technologies_length_check']) {
      const err = mapPostgrestError({
        code: '23514',
        message: `new row for relation violates check constraint "${constraint}"`,
      });
      expect(err.code).toBe('validation');
      expect(err.message).toBe(DOMAIN_ERROR_KEYS.fieldTooLong);
    }
  });

  it('maps RLS, not-found, network and missing errors', () => {
    expect(mapPostgrestError({code: '42501', message: 'new row violates row-level security policy'}).code).toBe('forbidden');
    expect(mapPostgrestError({code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned'}).code).toBe(
      'not_found',
    );
    expect(mapPostgrestError({message: 'TypeError: Failed to fetch'}).code).toBe('network');
    expect(mapPostgrestError(null).code).toBe('unknown');
  });
});

describe('SupabaseBackend auth', () => {
  const backend = new SupabaseBackend();

  it('reports "check your email" when sign-up returns no session (email confirmation on)', async () => {
    auth.signUp.mockResolvedValue({data: {session: null, user: null}, error: null});
    const result = await backend.register({
      email: 'student.a@example.test',
      password: 'correct-horse-1',
      displayName: 'Student A',
      role: 'student',
      language: 'vi',
    });
    expect(result).toEqual({user: null, needsEmailConfirmation: true});
    // The role travels as sign-up metadata so on_auth_user_created provisions the right profile.
    const options = auth.signUp.mock.calls[0][0].options;
    expect(options.data.role).toBe('student');
    expect(rpcCalls).toEqual([]);
  });

  it('maps sign-up and sign-in errors to stable keys', async () => {
    auth.signUp.mockResolvedValue({data: {}, error: {code: 'weak_password', message: 'Password should be at least 6 characters'}});
    await expect(
      backend.register({email: 'x@example.test', password: '1', displayName: 'X', role: 'student', language: 'ja'}),
    ).rejects.toMatchObject({code: 'validation', message: 'auth.weakPassword'});

    auth.signInWithPassword.mockResolvedValue({data: {}, error: {code: 'email_not_confirmed', message: 'Email not confirmed'}});
    await expect(backend.login({identifier: 'x@example.test', password: 'pw'})).rejects.toMatchObject({
      code: 'forbidden',
      message: 'auth.emailNotConfirmed',
    });

    auth.signInWithPassword.mockResolvedValue({data: {}, error: {code: 'invalid_credentials', status: 400, message: 'Invalid login credentials'}});
    await expect(backend.login({identifier: 'x@example.test', password: 'bad'})).rejects.toMatchObject({code: 'unauthenticated'});

    auth.signInWithPassword.mockResolvedValue({data: {}, error: {name: 'AuthRetryableFetchError', status: 0, message: 'Failed to fetch'}});
    await expect(backend.login({identifier: 'x@example.test', password: 'pw'})).rejects.toMatchObject({code: 'network'});
  });
});

describe('SupabaseBackend writes (new spec fields)', () => {
  const backend = new SupabaseBackend();

  it('saves the company address (Task 07 ①)', async () => {
    tableResults.set('companies', [
      {
        data: {
          id: 'c1', name: 'Alpha', logo_url: '', industry: 'web_software', size_band: '', location: 'hanoi',
          address: 'Synthetic Street 1', website_url: '', description: '', work_environment: '', culture_tags: [],
          created_at: '', updated_at: '2026-12-13T00:00:00Z',
        },
        error: null,
      },
    ]);
    tableResults.set('company_contacts', [{data: {company_id: 'c1', contact_person: '', contact_email: ''}, error: null}]);
    const saved = await backend.saveCompanyProfile('c1', {
      name: 'Alpha', logoUrl: '', industry: 'web_software', sizeBand: '', location: 'hanoi',
      address: '  Synthetic Street 1  ', websiteUrl: '', description: '', workEnvironment: '', cultureTags: [],
      products: '',
      businessContent: '',
      mentorSystem: '',
      selectionSteps: [],
      contactMethod: '',
      contactPerson: '', contactEmail: '',
    });
    const update = calls.find(c => c.table === 'companies' && c.method === 'update');
    expect((update?.args[0] as Record<string, unknown>).address).toBe('Synthetic Street 1');
    expect(saved.address).toBe('Synthetic Street 1');
  });

  it('saves project technologies as free text and keeps skill links via the RPC (Task 06 ②)', async () => {
    tableResults.set('projects', [
      {
        data: {
          id: 'p1', student_id: 's1', title: 'App', summary: '', description: 'Desc', role: 'Dev', team_size: 1,
          period_label: '', personal_contribution: 'UI', impact_or_outcome: 'Shipped', technologies: 'React, Supabase',
          github_url: '', demo_url: '', video_url: '', cover_image_url: '', gallery_urls: [], is_featured: false,
          created_at: '', updated_at: '',
        },
        error: null,
      },
    ]);
    const saved = await backend.saveProject('s1', {
      title: 'App', summary: '', description: 'Desc', role: 'Dev', teamSize: 1, periodLabel: '',
      personalContribution: 'UI', impactOrOutcome: 'Shipped', technologies: ' React, Supabase ', githubUrl: '',
      demoUrl: '', videoUrl: '', coverImageUrl: '', galleryUrls: [], attachments: [], isFeatured: false, skillIds: [],
    });
    const insert = calls.find(c => c.table === 'projects' && c.method === 'insert');
    expect((insert?.args[0] as Record<string, unknown>).technologies).toBe('React, Supabase');
    expect(saved.technologies).toBe('React, Supabase');
    expect(rpcCalls.map(c => c.fn)).toEqual(['replace_project_skills']);
  });

  it('rejects a scout without a selection reason before calling the API (Task 13 ②)', async () => {
    await expect(
      backend.sendScout('c1', {studentId: 's1', internshipId: 'i1', selectionReason: '   ', message: 'Hello'}),
    ).rejects.toMatchObject({code: 'validation', message: DOMAIN_ERROR_KEYS.requiredFields});
    expect(calls.filter(c => c.table === 'scouts')).toEqual([]);
  });
});
