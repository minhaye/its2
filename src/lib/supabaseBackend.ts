import type {SupabaseClient} from '@supabase/supabase-js';
import {normalizeDesiredSalaryFields, normalizeSalaryFields} from '../features/internships/salary';
import {CANONICAL_SKILLS, type CanonicalSkill} from '../features/skills/catalog';
import {
  ServiceError,
  type AchievementModel,
  type AppLanguage,
  type ApplicationModel,
  type AuthSessionUser,
  type CompanyModel,
  type ConversationModel,
  type EvaluationModel,
  type InternshipModel,
  type InternshipSkillReq,
  type MessageModel,
  type NotificationModel,
  type PracticalTaskModel,
  type ProjectModel,
  type ScoutModel,
  type StudentPortfolioBundle,
  type StudentProfileModel,
  type StudentSkillItem,
  type UserRole,
} from '../features/types';
import type {
  BackendClient,
  CreatePracticalTaskInput,
  LoginInput,
  RegisterInput,
  RegisterResult,
  SaveApplicationInput,
  UpdateApplicationStatusInput,
} from './backend';
import type {Database} from './database.types';
import {
  DOMAIN_ERROR_KEYS,
  normalizeAchievementInput,
  normalizeCompanyInput,
  normalizeEvaluationScores,
  normalizeInternshipInput,
  normalizeProjectInput,
  normalizeScoutResponse,
  normalizeStudentProfileInput,
  normalizeStudentSkills,
  normalizeTaskDefinition,
  normalizeTaskSubmission,
  readStoredAttachments,
  type RuleOptions,
} from './domainRules';
import {getSupabaseClient} from './supabase';

type PgErrorLike = {code?: string; message?: string; status?: number; details?: string | null; hint?: string | null};

/** Skill ids are validated by the FK to public.skills, not by the bundled catalog. */
const SUPABASE_RULES: RuleOptions = {skillCheck: () => true};

/**
 * Domain exceptions raised by the migrations (see 20261212000100_phase2_hardening.sql)
 * mapped to the shared i18n keys carried in ServiceError.message.
 */
const DB_MESSAGE_KEYS: Array<[RegExp, string]> = [
  [/^validation: deadline_passed/i, DOMAIN_ERROR_KEYS.deadlinePassed],
  [/^validation: not_published/i, DOMAIN_ERROR_KEYS.notPublished],
  [/^validation: internship_not_found/i, DOMAIN_ERROR_KEYS.notPublished],
  [/^forbidden: student is not available for scouting/i, DOMAIN_ERROR_KEYS.scoutStudentPrivate],
  [/^forbidden: internship is not published/i, DOMAIN_ERROR_KEYS.notPublished],
  [/^forbidden: internship deadline has passed/i, DOMAIN_ERROR_KEYS.deadlinePassed],
  [/^conflict: scout already exists/i, DOMAIN_ERROR_KEYS.scoutDuplicate],
  [/^conflict: student already applied/i, DOMAIN_ERROR_KEYS.scoutAlreadyApplied],
  [/^conflict: internship has applications/i, DOMAIN_ERROR_KEYS.internshipHasHistory],
  // Tasks/evaluations (any scout) and conversations/messages (application or ACCEPTED scout).
  [/requires an application or (accepted )?scout connection/i, DOMAIN_ERROR_KEYS.connectionRequired],
  [/^validation: conversation requires an internship/i, DOMAIN_ERROR_KEYS.requiredFields],
  [/scouts_one_active_per_listing/i, DOMAIN_ERROR_KEYS.scoutDuplicate],
  [/applications_student_id_internship_id_key/i, DOMAIN_ERROR_KEYS.alreadyApplied],
  [/weekly_hours/i, DOMAIN_ERROR_KEYS.weeklyHours],
  [/gallery_urls/i, DOMAIN_ERROR_KEYS.galleryInvalid],
  [/avatar_url|logo_url/i, DOMAIN_ERROR_KEYS.imageUrlInvalid],
  [/companies_address_length|projects_technologies_length/i, DOMAIN_ERROR_KEYS.fieldTooLong],
  // 20261222000100 (MVP修正方針): pay, attachments, company information, scout reply, tasks.
  [/internships_salary_check|student_profiles_desired_salary_check/i, DOMAIN_ERROR_KEYS.salaryInvalid],
  [/projects_attachments_check/i, DOMAIN_ERROR_KEYS.attachmentsInvalid],
  [/companies_selection_steps_check/i, DOMAIN_ERROR_KEYS.selectionStepsInvalid],
  [/companies_profile_text_length|scouts_response_message_check|practical_tasks_evaluation_criteria_length/i, DOMAIN_ERROR_KEYS.fieldTooLong],
  [/practical_tasks_submission_url_check/i, DOMAIN_ERROR_KEYS.submissionUrlInvalid],
  [/^validation: task due date must be in the future/i, DOMAIN_ERROR_KEYS.taskDuePast],
  [/^validation: task deadline has passed/i, DOMAIN_ERROR_KEYS.taskDeadlinePassed],
  [/^validation: submission is required/i, DOMAIN_ERROR_KEYS.submissionRequired],
  [/^validation: scout selection reason is required/i, DOMAIN_ERROR_KEYS.requiredFields],
];

function domainKeyFor(error: PgErrorLike): string | null {
  const text = `${error.message || ''} ${error.details || ''}`;
  for (const [pattern, key] of DB_MESSAGE_KEYS) {
    if (pattern.test(error.message || '') || pattern.test(text)) return key;
  }
  // FK restrict on internships (D4): the guard trigger normally fires first.
  if (error.code === '23503' && /internship/i.test(text)) return DOMAIN_ERROR_KEYS.internshipHasHistory;
  return null;
}

export function mapPostgrestError(error: PgErrorLike | null): ServiceError {
  if (!error) return new ServiceError('unknown', 'Unknown error');
  const raw = error.message || '';
  const msg = raw.toLowerCase();
  const key = domainKeyFor(error);
  const make = (code: ConstructorParameters<typeof ServiceError>[0], fallback: string) =>
    new ServiceError(code, key || raw || fallback);

  // Domain exceptions from triggers/RPCs carry an explicit prefix (P0001).
  if (msg.startsWith('conflict:')) return make('conflict', 'Conflict');
  if (msg.startsWith('validation:')) return make('validation', 'Validation failed');
  if (msg.startsWith('forbidden:')) return make('forbidden', 'Forbidden');
  // 23505 unique violation, 23503 FK restrict (D4).
  if (error.code === '23505' || error.code === '23503') return make('conflict', 'Conflict');
  if (error.code === '42501' || error.status === 403 || msg.includes('row-level security') || msg.includes('rls') || msg.includes('forbidden')) {
    return make('forbidden', 'Forbidden');
  }
  if (error.code === 'PGRST116') return make('not_found', 'Not found');
  if (error.status === 401 || msg.includes('jwt') || msg.includes('unauthenticated')) {
    return make('unauthenticated', 'Unauthenticated');
  }
  if (
    error.code === '23514' ||
    error.code === '23502' ||
    error.code === '22P02' ||
    error.code === '22001' ||
    error.code === '22003' ||
    msg.includes('invalid') ||
    msg.includes('immutable')
  ) {
    return make('validation', 'Validation failed');
  }
  if (msg.includes('fetch') || msg.includes('network')) {
    return make('network', 'Network error');
  }
  // Other trigger exceptions (raise exception without a prefix) are state/transition violations.
  if (error.code === 'P0001') return make('validation', 'Operation not allowed');
  return make('unknown', 'Operation failed');
}

/** Throws the mapped error when a PostgREST response failed; returns data otherwise. */
function unwrap<T>(res: {data: T | null; error: PgErrorLike | null}): T | null {
  if (res.error) throw mapPostgrestError(res.error);
  return res.data;
}

/** Max ids per `.in()` filter so GET URLs stay well below proxy limits (#123). */
const IN_CHUNK_SIZE = 100;

function chunkIds(ids: string[]): string[][] {
  const unique = [...new Set(ids)];
  const out: string[][] = [];
  for (let i = 0; i < unique.length; i += IN_CHUNK_SIZE) out.push(unique.slice(i, i + IN_CHUNK_SIZE));
  return out;
}

/**
 * Runs `.in()` queries in chunks and throws on the first error. Rows of one parent id
 * always land in the same chunk, so per-parent ordering from `.order()` is preserved.
 */
async function selectIn<T>(
  ids: string[],
  run: (chunk: string[]) => PromiseLike<{data: T[] | null; error: PgErrorLike | null}>,
): Promise<T[]> {
  const chunks = chunkIds(ids);
  if (!chunks.length) return [];
  const results = await Promise.all(chunks.map(run));
  const rows: T[] = [];
  for (const res of results) {
    if (res.error) throw mapPostgrestError(res.error);
    rows.push(...(res.data || []));
  }
  return rows;
}

type ConversationRow = Database['public']['Tables']['conversations']['Row'];

function mapConversationRow(row: ConversationRow, unreadCount = 0): ConversationModel {
  return {
    id: row.id,
    studentId: row.student_id,
    companyId: row.company_id,
    internshipId: row.internship_id ?? null,
    applicationId: row.application_id,
    scoutId: row.scout_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    unreadCount,
  };
}

function mapStudentSkillRow(s: Database['public']['Tables']['student_skills']['Row']): StudentSkillItem {
  return {
    id: s.id,
    studentId: s.student_id,
    skillId: s.skill_id,
    selfLevel: Math.min(5, Math.max(1, s.self_level)) as 1 | 2 | 3 | 4 | 5,
    practiceMonths: s.practice_months,
    note: s.note,
  };
}

function mapEvaluationRow(e: Database['public']['Tables']['evaluations']['Row']): EvaluationModel {
  return {
    id: e.id,
    companyId: e.company_id,
    studentId: e.student_id,
    internshipId: e.internship_id,
    practicalSkill: e.practical_skill,
    problemSolving: e.problem_solving,
    learningDrive: e.learning_drive,
    communication: e.communication,
    comment: e.comment,
    updatedAt: e.updated_at,
  };
}

function mapMessageRow(m: Database['public']['Tables']['messages']['Row']): MessageModel {
  return {
    id: m.id,
    conversationId: m.conversation_id,
    senderUserId: m.sender_user_id,
    senderRole: m.sender_role,
    body: m.body,
    readAt: m.read_at,
    createdAt: m.created_at,
  };
}

function mustClient(): SupabaseClient<Database> {
  const client = getSupabaseClient();
  if (!client) throw new ServiceError('network', 'Supabase client is not configured');
  return client;
}

function mapStudentRow(row: Database['public']['Tables']['student_profiles']['Row']): StudentProfileModel {
  return {
    userId: row.user_id,
    fullName: row.full_name,
    avatarUrl: row.avatar_url || '',
    university: row.university,
    major: row.major,
    academicYear: row.academic_year,
    careerGoal: row.career_goal,
    bio: row.bio,
    desiredRoles: row.desired_roles || [],
    desiredIndustries: row.desired_industries || [],
    preferredLocations: row.preferred_locations || [],
    preferredWorkModes: row.preferred_work_modes || [],
    availableFrom: row.available_from || '',
    durationPreference: row.duration_preference || '',
    weeklyHours: row.weekly_hours,
    scheduleNotes: row.schedule_notes,
    // Defaults keep reads working before migration 20261222000100 is applied.
    ...normalizeDesiredSalaryFields({
      desiredSalaryMin: row.desired_salary_min,
      desiredSalaryUnit: row.desired_salary_unit,
      desiredSalaryCurrency: row.desired_salary_currency,
    }),
    portfolioVisibility: row.portfolio_visibility,
    templateUsed: row.template_used,
    updatedAt: row.updated_at,
  };
}

function mapProjectRow(
  row: Database['public']['Tables']['projects']['Row'],
  skillIds: string[],
): ProjectModel {
  return {
    id: row.id,
    studentId: row.student_id,
    title: row.title,
    summary: row.summary,
    description: row.description,
    role: row.role,
    teamSize: row.team_size,
    periodLabel: row.period_label,
    personalContribution: row.personal_contribution,
    impactOrOutcome: row.impact_or_outcome,
    technologies: row.technologies || '',
    githubUrl: row.github_url,
    demoUrl: row.demo_url,
    videoUrl: row.video_url,
    coverImageUrl: row.cover_image_url,
    galleryUrls: row.gallery_urls || [],
    attachments: readStoredAttachments(row.attachments),
    isFeatured: row.is_featured,
    skillIds,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapAchievementRow(
  row: Database['public']['Tables']['achievements']['Row'],
  skillIds: string[],
): AchievementModel {
  return {
    id: row.id,
    studentId: row.student_id,
    title: row.title,
    category: row.category,
    issuer: row.issuer,
    achievedAt: row.achieved_at,
    description: row.description,
    evidenceUrl: row.evidence_url,
    skillIds,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapCompanyRow(
  row: Database['public']['Tables']['companies']['Row'],
  contact?: Database['public']['Tables']['company_contacts']['Row'] | null,
): CompanyModel {
  return {
    id: row.id,
    name: row.name,
    logoUrl: row.logo_url || '',
    industry: row.industry,
    sizeBand: row.size_band,
    location: row.location,
    address: row.address || '',
    websiteUrl: row.website_url,
    description: row.description,
    workEnvironment: row.work_environment,
    cultureTags: row.culture_tags || [],
    products: row.products || '',
    businessContent: row.business_content || '',
    mentorSystem: row.mentor_system || '',
    selectionSteps: row.selection_steps || [],
    contactMethod: row.contact_method || '',
    contactPerson: contact?.contact_person,
    contactEmail: contact?.contact_email,
    updatedAt: row.updated_at,
  };
}

function mapInternshipRow(
  row: Database['public']['Tables']['internships']['Row'],
  skills: InternshipSkillReq[],
): InternshipModel {
  return {
    id: row.id,
    companyId: row.company_id,
    title: row.title,
    industry: row.industry,
    description: row.description,
    responsibilities: row.responsibilities,
    evaluationCriteria: row.evaluation_criteria,
    experienceRequirement: row.experience_requirement,
    workMode: row.work_mode,
    location: row.location,
    duration: row.duration,
    weeklyHoursMin: row.weekly_hours_min,
    weeklyHoursMax: row.weekly_hours_max,
    scheduleNotes: row.schedule_notes,
    benefits: row.benefits,
    ...normalizeSalaryFields({
      salaryType: row.salary_type,
      salaryMin: row.salary_min,
      salaryMax: row.salary_max,
      salaryCurrency: row.salary_currency,
    }),
    allowanceInfo: row.allowance_info,
    applicationDeadline: row.application_deadline || '',
    presentationDate: row.presentation_date || '',
    presentationLocation: row.presentation_location,
    status: row.status,
    skills,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapApplicationRow(row: Database['public']['Tables']['applications']['Row']): ApplicationModel {
  return {
    id: row.id,
    studentId: row.student_id,
    internshipId: row.internship_id,
    companyId: row.company_id,
    selectedProjectIds: row.selected_project_ids || [],
    coverMessage: row.cover_message,
    status: row.status,
    interviewAt: row.interview_at || '',
    interviewLocation: row.interview_location,
    nextStepNote: row.next_step_note,
    companyFeedback: row.company_feedback,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapScoutRow(row: Database['public']['Tables']['scouts']['Row']): ScoutModel {
  return {
    id: row.id,
    companyId: row.company_id,
    studentId: row.student_id,
    internshipId: row.internship_id,
    selectionReason: row.selection_reason,
    message: row.message,
    status: row.status,
    responseMessage: row.response_message || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapTaskRow(row: Database['public']['Tables']['practical_tasks']['Row']): PracticalTaskModel {
  return {
    id: row.id,
    companyId: row.company_id,
    studentId: row.student_id,
    internshipId: row.internship_id,
    title: row.title,
    description: row.description,
    resourceUrl: row.resource_url,
    dueAt: row.due_at || '',
    evaluationCriteria: row.evaluation_criteria || '',
    submission: row.submission,
    submissionUrl: row.submission_url || '',
    status: row.status,
    feedback: row.feedback,
    createdAt: row.created_at,
    submittedAt: row.submitted_at,
  };
}

async function loadAuthSessionUser(client: SupabaseClient<Database>, userId: string, email: string): Promise<AuthSessionUser | null> {
  const {data: profile, error} = await client
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw mapPostgrestError(error);
  if (!profile) return null;

  let companyId: string | undefined;
  let companyMemberRole: 'owner' | 'member' | undefined;
  if (profile.role === 'company') {
    const {data: membership, error: membershipError} = await client
      .from('company_members')
      .select('company_id, member_role')
      .eq('user_id', userId)
      .limit(1)
      .maybeSingle();
    if (membershipError) throw mapPostgrestError(membershipError);
    // A company account without membership keeps companyId undefined; the UI shows errors.noCompanyMembership.
    companyId = membership?.company_id;
    companyMemberRole = membership?.member_role;
  }

  return {
    id: profile.id,
    email,
    role: profile.role,
    displayName: profile.display_name,
    preferredLanguage: profile.preferred_language,
    onboardingCompleted: profile.onboarding_completed,
    companyId,
    companyMemberRole,
    isDemoSandbox: false,
  };
}

/** Auth errors from supabase-js (AuthError) carry status/code/name. Messages starting with 'auth.' are i18n keys. */
type AuthErrorLike = {message?: string; status?: number; code?: string; name?: string};

function isAuthNetworkError(error: AuthErrorLike): boolean {
  const msg = (error.message || '').toLowerCase();
  return (
    error.name === 'AuthRetryableFetchError' ||
    error.status === 0 ||
    msg.includes('failed to fetch') ||
    msg.includes('network')
  );
}

function mapSignInError(error: AuthErrorLike): ServiceError {
  if (isAuthNetworkError(error)) return new ServiceError('network', error.message || 'Network error');
  if (error.code === 'email_not_confirmed' || /email not confirmed/i.test(error.message || '')) {
    return new ServiceError('forbidden', 'auth.emailNotConfirmed');
  }
  if (error.code === 'invalid_credentials' || error.status === 400) {
    return new ServiceError('unauthenticated', error.message || 'Invalid credentials');
  }
  return new ServiceError('unknown', error.message || 'Login failed');
}

function mapSignUpError(error: AuthErrorLike): ServiceError {
  if (isAuthNetworkError(error)) return new ServiceError('network', error.message || 'Network error');
  if (error.code === 'weak_password' || /password should be|weak password/i.test(error.message || '')) {
    return new ServiceError('validation', 'auth.weakPassword');
  }
  if (
    error.code === 'user_already_exists' ||
    error.code === 'email_exists' ||
    (error.message || '').toLowerCase().includes('already')
  ) {
    return new ServiceError('conflict', error.message || 'Already registered');
  }
  return new ServiceError('validation', error.message || 'Registration failed');
}

function authRedirectUrl(): string | undefined {
  return typeof window !== 'undefined' ? `${window.location.origin}/login` : undefined;
}

export class SupabaseBackend implements BackendClient {
  readonly mode = 'supabase' as const;

  /** Re-sends the sign-up confirmation email (Supabase mode only). */
  async resendConfirmation(email: string): Promise<void> {
    const client = mustClient();
    const {error} = await client.auth.resend({
      type: 'signup',
      email: email.trim(),
      options: {emailRedirectTo: authRedirectUrl()},
    });
    if (error) {
      if (isAuthNetworkError(error)) throw new ServiceError('network', error.message);
      throw new ServiceError('validation', error.message || 'Resend failed');
    }
  }

  async bootstrapSession(): Promise<AuthSessionUser | null> {
    const client = mustClient();
    const {data, error} = await client.auth.getSession();
    if (error) throw mapPostgrestError(error);
    const session = data.session;
    if (!session?.user) return null;
    return loadAuthSessionUser(client, session.user.id, session.user.email || '');
  }

  async login(input: LoginInput): Promise<AuthSessionUser> {
    const client = mustClient();
    const {data, error} = await client.auth.signInWithPassword({
      email: input.identifier.trim(),
      password: input.password,
    });
    if (error) throw mapSignInError(error);
    if (!data.user) throw new ServiceError('unauthenticated', 'Invalid credentials');
    const authUser = data.user;
    try {
      let user = await loadAuthSessionUser(client, authUser.id, authUser.email || '');
      if (!user) {
        // Account created without the provisioning trigger: provision from sign-up metadata (idempotent RPC).
        const meta = (authUser.user_metadata || {}) as Record<string, unknown>;
        const metaRole = meta.role === 'company' ? 'company' : 'student';
        const metaName =
          (typeof meta.display_name === 'string' && meta.display_name.trim()) ||
          (authUser.email || input.identifier).split('@')[0];
        const {error: rpcError} = await client.rpc('register_account_profile', {
          p_role: metaRole,
          p_display_name: metaName,
          p_language: meta.preferred_language === 'vi' ? 'vi' : 'ja',
          p_company_name: typeof meta.company_name === 'string' ? meta.company_name : null,
        });
        if (rpcError) throw mapPostgrestError(rpcError);
        user = await loadAuthSessionUser(client, authUser.id, authUser.email || '');
      }
      if (!user) throw new ServiceError('not_found', 'auth.profileMissing');
      return user;
    } catch (err) {
      // Never leave a live session the UI cannot use.
      await client.auth.signOut({scope: 'local'}).catch(() => undefined);
      throw err;
    }
  }

  async register(input: RegisterInput): Promise<RegisterResult> {
    const client = mustClient();
    const {data, error} = await client.auth.signUp({
      email: input.email.trim(),
      password: input.password,
      options: {
        emailRedirectTo: authRedirectUrl(),
        data: {
          role: input.role,
          display_name: input.displayName.trim(),
          preferred_language: input.language,
          company_name: input.companyName?.trim() || input.displayName.trim(),
        },
      },
    });
    if (error) throw mapSignUpError(error);
    if (!data.session || !data.user) {
      return {user: null, needsEmailConfirmation: true};
    }
    const {error: rpcError} = await client.rpc('register_account_profile', {
      p_role: input.role,
      p_display_name: input.displayName.trim(),
      p_language: input.language,
      p_company_name: input.companyName?.trim() || null,
    });
    if (rpcError) throw mapPostgrestError(rpcError);
    const user = await loadAuthSessionUser(client, data.user.id, data.user.email || input.email);
    if (!user) {
      await client.auth.signOut({scope: 'local'}).catch(() => undefined);
      throw new ServiceError('not_found', 'auth.profileMissing');
    }
    return {user, needsEmailConfirmation: false};
  }

  async logout(): Promise<void> {
    const client = mustClient();
    const {error} = await client.auth.signOut();
    if (error) {
      // Server-side revoke failed (e.g. offline): still drop the local session, then report.
      await client.auth.signOut({scope: 'local'}).catch(() => undefined);
      throw isAuthNetworkError(error) ? new ServiceError('network', error.message) : mapPostgrestError(error);
    }
  }

  async updatePreferences(input: {
    preferredLanguage?: AppLanguage;
    onboardingCompleted?: boolean;
  }): Promise<AuthSessionUser> {
    const client = mustClient();
    const {data: authData, error: authError} = await client.auth.getUser();
    if (authError && !authData?.user) throw mapPostgrestError(authError);
    if (!authData.user) throw new ServiceError('unauthenticated', 'Not signed in');
    const updates: Database['public']['Tables']['profiles']['Update'] = {};
    if (input.preferredLanguage) updates.preferred_language = input.preferredLanguage;
    if (typeof input.onboardingCompleted === 'boolean') updates.onboarding_completed = input.onboardingCompleted;

    const {error} = await client.from('profiles').update(updates).eq('id', authData.user.id);
    if (error) throw mapPostgrestError(error);
    const updated = await loadAuthSessionUser(client, authData.user.id, authData.user.email || '');
    if (!updated) throw new ServiceError('not_found', 'Profile missing');
    return updated;
  }

  async listCanonicalSkills(): Promise<CanonicalSkill[]> {
    const client = mustClient();
    const {data, error} = await client.from('skills').select('*').order('slug');
    // The bundled catalog mirrors the seeded skills table; use it when the table is unreachable/empty.
    if (error || !data?.length) return CANONICAL_SKILLS;
    return data.map(row => ({
      id: row.id,
      slug: row.slug,
      category: row.category as CanonicalSkill['category'],
      labelJa: row.label_ja,
      labelVi: row.label_vi,
      aliases: row.aliases || [],
    }));
  }

  /** Loads skills/projects/achievements (+ link rows) for the given visible profiles. Throws on any error. */
  private async loadBundles(
    client: SupabaseClient<Database>,
    profileRows: Database['public']['Tables']['student_profiles']['Row'][],
  ): Promise<StudentPortfolioBundle[]> {
    if (!profileRows.length) return [];
    const studentIds = profileRows.map(r => r.user_id);
    const [skillRows, projectRows, achRows] = await Promise.all([
      selectIn(studentIds, ids =>
        client.from('student_skills').select('*').in('student_id', ids).order('created_at').order('skill_id'),
      ),
      selectIn(studentIds, ids =>
        client
          .from('projects')
          .select('*')
          .in('student_id', ids)
          .order('created_at', {ascending: false})
          .order('id'),
      ),
      selectIn(studentIds, ids =>
        client
          .from('achievements')
          .select('*')
          .in('student_id', ids)
          .order('created_at', {ascending: false})
          .order('id'),
      ),
    ]);

    const [projSkills, achSkills] = await Promise.all([
      selectIn(
        projectRows.map(p => p.id),
        ids => client.from('project_skills').select('*').in('project_id', ids).order('skill_id'),
      ),
      selectIn(
        achRows.map(a => a.id),
        ids => client.from('achievement_skills').select('*').in('achievement_id', ids).order('skill_id'),
      ),
    ]);

    const projSkillMap = new Map<string, string[]>();
    for (const ps of projSkills) {
      const arr = projSkillMap.get(ps.project_id) || [];
      arr.push(ps.skill_id);
      projSkillMap.set(ps.project_id, arr);
    }
    const achSkillMap = new Map<string, string[]>();
    for (const as of achSkills) {
      const arr = achSkillMap.get(as.achievement_id) || [];
      arr.push(as.skill_id);
      achSkillMap.set(as.achievement_id, arr);
    }

    return profileRows.map(p => ({
      profile: mapStudentRow(p),
      skills: skillRows.filter(s => s.student_id === p.user_id).map(mapStudentSkillRow),
      projects: projectRows
        .filter(proj => proj.student_id === p.user_id)
        .map(proj => mapProjectRow(proj, projSkillMap.get(proj.id) || [])),
      achievements: achRows
        .filter(ach => ach.student_id === p.user_id)
        .map(ach => mapAchievementRow(ach, achSkillMap.get(ach.id) || [])),
    }));
  }

  async getStudentBundle(studentId: string): Promise<StudentPortfolioBundle | null> {
    const client = mustClient();
    const profileRow = unwrap(
      await client.from('student_profiles').select('*').eq('user_id', studentId).maybeSingle(),
    );
    if (!profileRow) return null;
    const [bundle] = await this.loadBundles(client, [profileRow]);
    return bundle || null;
  }

  async listVisibleStudents(): Promise<StudentPortfolioBundle[]> {
    const client = mustClient();
    const profileRows = unwrap(
      await client.from('student_profiles').select('*').order('full_name').order('user_id'),
    );
    return this.loadBundles(client, profileRows || []);
  }

  async saveStudentProfile(
    studentId: string,
    profile: Omit<StudentProfileModel, 'userId' | 'updatedAt'>,
    skills: StudentSkillItem[],
  ): Promise<StudentPortfolioBundle> {
    const client = mustClient();
    // Validate before the first write so a rejected value cannot leave a half-saved profile.
    const clean = normalizeStudentProfileInput(profile);
    const cleanSkills = normalizeStudentSkills(skills, SUPABASE_RULES);
    const {error} = await client
      .from('student_profiles')
      .upsert(
        {
          user_id: studentId,
          full_name: clean.fullName,
          avatar_url: clean.avatarUrl,
          university: clean.university,
          major: clean.major,
          academic_year: clean.academicYear,
          career_goal: clean.careerGoal,
          bio: clean.bio,
          desired_roles: clean.desiredRoles,
          desired_industries: clean.desiredIndustries,
          preferred_locations: clean.preferredLocations,
          preferred_work_modes: clean.preferredWorkModes,
          available_from: clean.availableFrom || null,
          duration_preference: clean.durationPreference,
          weekly_hours: clean.weeklyHours,
          schedule_notes: clean.scheduleNotes,
          desired_salary_min: clean.desiredSalaryMin,
          desired_salary_unit: clean.desiredSalaryUnit,
          desired_salary_currency: clean.desiredSalaryCurrency,
          portfolio_visibility: clean.portfolioVisibility,
          template_used: clean.templateUsed,
        },
        {onConflict: 'user_id'},
      );
    if (error) throw mapPostgrestError(error);

    const {error: nameErr} = await client.from('profiles').update({display_name: clean.fullName}).eq('id', studentId);
    if (nameErr) throw mapPostgrestError(nameErr);

    // D8: atomic replacement of the caller's skills (single transaction, RLS applies).
    const {error: skillsErr} = await client.rpc('replace_student_skills', {
      p_skills: cleanSkills.map(s => ({
        skill_id: s.skillId,
        self_level: s.selfLevel,
        practice_months: s.practiceMonths,
        note: s.note,
      })),
    });
    if (skillsErr) throw mapPostgrestError(skillsErr);

    const bundle = await this.getStudentBundle(studentId);
    if (!bundle) throw new ServiceError('not_found', 'Student bundle missing after save');
    return bundle;
  }

  async saveProject(
    studentId: string,
    input: Omit<ProjectModel, 'id' | 'studentId' | 'createdAt' | 'updatedAt'>,
    projectId?: string,
  ): Promise<ProjectModel> {
    const client = mustClient();
    const clean = normalizeProjectInput(input, SUPABASE_RULES);
    const payload = {
      title: clean.title,
      summary: clean.summary,
      description: clean.description,
      role: clean.role,
      team_size: clean.teamSize,
      period_label: clean.periodLabel,
      personal_contribution: clean.personalContribution,
      impact_or_outcome: clean.impactOrOutcome,
      technologies: clean.technologies,
      github_url: clean.githubUrl,
      demo_url: clean.demoUrl,
      video_url: clean.videoUrl,
      cover_image_url: clean.coverImageUrl,
      gallery_urls: clean.galleryUrls,
      attachments: clean.attachments.map(a => ({title: a.title, url: a.url})),
      is_featured: clean.isFeatured,
    };
    let savedRow: Database['public']['Tables']['projects']['Row'];

    if (projectId) {
      const {data, error} = await client
        .from('projects')
        .update(payload)
        .eq('id', projectId)
        .eq('student_id', studentId)
        .select()
        .maybeSingle();
      if (error) throw mapPostgrestError(error);
      if (!data) throw new ServiceError('not_found', 'Project not found');
      savedRow = data;
    } else {
      const {data, error} = await client
        .from('projects')
        .insert({...payload, student_id: studentId})
        .select()
        .single();
      if (error || !data) throw mapPostgrestError(error);
      savedRow = data;
    }

    // D8: atomic link replacement; keeps evidence notes for skills that stay selected.
    const {error: linkErr} = await client.rpc('replace_project_skills', {
      p_project_id: savedRow.id,
      p_skill_ids: clean.skillIds,
    });
    if (linkErr) throw mapPostgrestError(linkErr);

    return mapProjectRow(savedRow, clean.skillIds);
  }

  async deleteProject(studentId: string, projectId: string): Promise<void> {
    const client = mustClient();
    const rows = unwrap(
      await client.from('projects').delete().eq('id', projectId).eq('student_id', studentId).select('id'),
    );
    if (!rows?.length) throw new ServiceError('not_found', 'Project not found');
  }

  async saveAchievement(
    studentId: string,
    input: Omit<AchievementModel, 'id' | 'studentId' | 'createdAt' | 'updatedAt'>,
    achievementId?: string,
  ): Promise<AchievementModel> {
    const client = mustClient();
    const clean = normalizeAchievementInput(input, SUPABASE_RULES);
    const payload = {
      title: clean.title,
      category: clean.category,
      issuer: clean.issuer,
      achieved_at: clean.achievedAt,
      description: clean.description,
      evidence_url: clean.evidenceUrl,
    };
    let savedRow: Database['public']['Tables']['achievements']['Row'];

    if (achievementId) {
      const {data, error} = await client
        .from('achievements')
        .update(payload)
        .eq('id', achievementId)
        .eq('student_id', studentId)
        .select()
        .maybeSingle();
      if (error) throw mapPostgrestError(error);
      if (!data) throw new ServiceError('not_found', 'Achievement not found');
      savedRow = data;
    } else {
      const {data, error} = await client
        .from('achievements')
        .insert({...payload, student_id: studentId})
        .select()
        .single();
      if (error || !data) throw mapPostgrestError(error);
      savedRow = data;
    }

    const {error: linkErr} = await client.rpc('replace_achievement_skills', {
      p_achievement_id: savedRow.id,
      p_skill_ids: clean.skillIds,
    });
    if (linkErr) throw mapPostgrestError(linkErr);

    return mapAchievementRow(savedRow, clean.skillIds);
  }

  async deleteAchievement(studentId: string, achievementId: string): Promise<void> {
    const client = mustClient();
    const rows = unwrap(
      await client.from('achievements').delete().eq('id', achievementId).eq('student_id', studentId).select('id'),
    );
    if (!rows?.length) throw new ServiceError('not_found', 'Achievement not found');
  }

  async listCompanies(): Promise<CompanyModel[]> {
    const client = mustClient();
    const [companyRes, contactRes] = await Promise.all([
      client.from('companies').select('*').order('name').order('id'),
      // RLS only returns contacts of the own company / connected companies.
      client.from('company_contacts').select('*'),
    ]);
    const companyRows = unwrap(companyRes) || [];
    const contacts = unwrap(contactRes) || [];
    const contactMap = new Map(contacts.map(c => [c.company_id, c]));
    return companyRows.map(row => mapCompanyRow(row, contactMap.get(row.id)));
  }

  async getCompany(companyId: string): Promise<CompanyModel | null> {
    const client = mustClient();
    const [rowRes, contactRes] = await Promise.all([
      client.from('companies').select('*').eq('id', companyId).maybeSingle(),
      client.from('company_contacts').select('*').eq('company_id', companyId).maybeSingle(),
    ]);
    const row = unwrap(rowRes);
    const contact = unwrap(contactRes);
    return row ? mapCompanyRow(row, contact) : null;
  }

  async saveCompanyProfile(
    companyId: string,
    input: Omit<CompanyModel, 'id' | 'updatedAt'>,
  ): Promise<CompanyModel> {
    const client = mustClient();
    const clean = normalizeCompanyInput(input);
    const {data, error} = await client
      .from('companies')
      .update({
        name: clean.name,
        logo_url: clean.logoUrl,
        industry: clean.industry,
        size_band: clean.sizeBand,
        location: clean.location,
        address: clean.address,
        website_url: clean.websiteUrl,
        description: clean.description,
        work_environment: clean.workEnvironment,
        culture_tags: clean.cultureTags,
        products: clean.products,
        business_content: clean.businessContent,
        mentor_system: clean.mentorSystem,
        selection_steps: clean.selectionSteps,
        contact_method: clean.contactMethod,
      })
      .eq('id', companyId)
      .select()
      .maybeSingle();
    if (error) throw mapPostgrestError(error);
    if (!data) throw new ServiceError('not_found', 'Company not found');

    // The contacts row is created at registration; clients may only update it.
    const contact = unwrap(
      await client
        .from('company_contacts')
        .update({
          contact_person: clean.contactPerson || '',
          contact_email: clean.contactEmail || '',
        })
        .eq('company_id', companyId)
        .select()
        .maybeSingle(),
    );

    return mapCompanyRow(data, contact);
  }

  private async loadInternshipSkills(
    client: SupabaseClient<Database>,
    internshipIds: string[],
  ): Promise<Map<string, InternshipSkillReq[]>> {
    const skillRows = await selectIn(internshipIds, ids =>
      client.from('internship_skills').select('*').in('internship_id', ids).order('skill_id'),
    );
    const skillMap = new Map<string, InternshipSkillReq[]>();
    for (const sr of skillRows) {
      const list = skillMap.get(sr.internship_id) || [];
      list.push({skillId: sr.skill_id, importance: sr.importance, minLevel: sr.min_level});
      skillMap.set(sr.internship_id, list);
    }
    return skillMap;
  }

  /**
   * Returns every listing RLS lets the caller read (D3): published listings, the
   * caller company's own listings (any status), and closed/draft listings the student
   * has history with. Search/recommendation UIs must filter to open published listings.
   */
  async listInternships(options?: {includeUnpublishedForCompanyId?: string}): Promise<InternshipModel[]> {
    void options;
    const client = mustClient();
    const rows =
      unwrap(await client.from('internships').select('*').order('updated_at', {ascending: false}).order('id')) || [];
    if (!rows.length) return [];
    const skillMap = await this.loadInternshipSkills(
      client,
      rows.map(r => r.id),
    );
    return rows.map(r => mapInternshipRow(r, skillMap.get(r.id) || []));
  }

  async getInternship(internshipId: string): Promise<InternshipModel | null> {
    const client = mustClient();
    const row = unwrap(await client.from('internships').select('*').eq('id', internshipId).maybeSingle());
    if (!row) return null;
    const skillMap = await this.loadInternshipSkills(client, [internshipId]);
    return mapInternshipRow(row, skillMap.get(internshipId) || []);
  }

  async saveInternship(
    companyId: string,
    input: Omit<InternshipModel, 'id' | 'companyId' | 'createdAt' | 'updatedAt'>,
    internshipId?: string,
  ): Promise<InternshipModel> {
    const client = mustClient();
    const clean = normalizeInternshipInput(input, SUPABASE_RULES);
    const payload = {
      title: clean.title,
      industry: clean.industry,
      description: clean.description,
      responsibilities: clean.responsibilities,
      evaluation_criteria: clean.evaluationCriteria,
      experience_requirement: clean.experienceRequirement,
      work_mode: clean.workMode,
      location: clean.location,
      duration: clean.duration,
      weekly_hours_min: clean.weeklyHoursMin,
      weekly_hours_max: clean.weeklyHoursMax,
      schedule_notes: clean.scheduleNotes,
      benefits: clean.benefits,
      salary_type: clean.salaryType,
      salary_min: clean.salaryMin,
      salary_max: clean.salaryMax,
      salary_currency: clean.salaryCurrency,
      allowance_info: clean.allowanceInfo,
      application_deadline: clean.applicationDeadline || null,
      presentation_date: clean.presentationDate || null,
      presentation_location: clean.presentationLocation,
      status: clean.status,
    };

    let savedRow: Database['public']['Tables']['internships']['Row'];
    if (internshipId) {
      const {data, error} = await client
        .from('internships')
        .update(payload)
        .eq('id', internshipId)
        .eq('company_id', companyId)
        .select()
        .maybeSingle();
      if (error) throw mapPostgrestError(error);
      if (!data) throw new ServiceError('not_found', 'Internship not found');
      savedRow = data;
    } else {
      const {data, error} = await client
        .from('internships')
        .insert({...payload, company_id: companyId})
        .select()
        .single();
      if (error || !data) throw mapPostgrestError(error);
      savedRow = data;
    }

    // D8: atomic skill replacement.
    const {error: skErr} = await client.rpc('replace_internship_skills', {
      p_internship_id: savedRow.id,
      p_skills: clean.skills.map(s => ({skill_id: s.skillId, importance: s.importance, min_level: s.minLevel})),
    });
    if (skErr) throw mapPostgrestError(skErr);

    return mapInternshipRow(savedRow, clean.skills);
  }

  /** D4: listings with applications/scouts/tasks/evaluations raise conflict (close them instead). */
  async deleteInternship(companyId: string, internshipId: string): Promise<void> {
    const client = mustClient();
    const rows = unwrap(
      await client.from('internships').delete().eq('id', internshipId).eq('company_id', companyId).select('id'),
    );
    if (!rows?.length) throw new ServiceError('not_found', 'Internship not found');
  }

  async listSavedInternshipIds(studentId: string): Promise<string[]> {
    const client = mustClient();
    const data = unwrap(
      await client
        .from('saved_internships')
        .select('internship_id')
        .eq('student_id', studentId)
        .order('created_at', {ascending: false}),
    );
    return (data || []).map(r => r.internship_id);
  }

  async toggleSavedInternship(studentId: string, internshipId: string): Promise<string[]> {
    const client = mustClient();
    const existing = unwrap(
      await client
        .from('saved_internships')
        .select('internship_id')
        .eq('student_id', studentId)
        .eq('internship_id', internshipId)
        .maybeSingle(),
    );

    if (existing) {
      // Unsave is always allowed (also for listings closed after saving).
      const {error} = await client
        .from('saved_internships')
        .delete()
        .eq('student_id', studentId)
        .eq('internship_id', internshipId);
      if (error) throw mapPostgrestError(error);
    } else {
      // Idempotent insert: a concurrent double click cannot hit the primary key (#4).
      const {error} = await client
        .from('saved_internships')
        .upsert(
          {student_id: studentId, internship_id: internshipId},
          {onConflict: 'student_id,internship_id', ignoreDuplicates: true},
        );
      if (error) throw mapPostgrestError(error);
    }
    return this.listSavedInternshipIds(studentId);
  }

  async listApplications(actor: AuthSessionUser): Promise<ApplicationModel[]> {
    const client = mustClient();
    let query = client.from('applications').select('*');
    if (actor.role === 'student') {
      query = query.eq('student_id', actor.id);
    } else if (actor.companyId) {
      query = query.eq('company_id', actor.companyId);
    }
    const data = unwrap(await query.order('created_at', {ascending: false}).order('id'));
    return (data || []).map(mapApplicationRow);
  }

  /** D2: the DB rejects unpublished listings and passed deadlines ('validation: ...'). */
  async createApplication(studentId: string, input: SaveApplicationInput): Promise<ApplicationModel> {
    const client = mustClient();
    const internship = await this.getInternship(input.internshipId);
    if (!internship) throw new ServiceError('validation', DOMAIN_ERROR_KEYS.notPublished);
    const {data, error} = await client
      .from('applications')
      .insert({
        student_id: studentId,
        internship_id: input.internshipId,
        company_id: internship.companyId,
        selected_project_ids: [...new Set(input.selectedProjectIds)],
        cover_message: input.coverMessage.trim(),
      })
      .select()
      .single();
    if (error || !data) throw mapPostgrestError(error);
    return mapApplicationRow(data);
  }

  async withdrawApplication(studentId: string, applicationId: string): Promise<ApplicationModel> {
    const client = mustClient();
    const {data, error} = await client
      .from('applications')
      .update({status: 'withdrawn'})
      .eq('id', applicationId)
      .eq('student_id', studentId)
      .select()
      .maybeSingle();
    if (error) throw mapPostgrestError(error);
    if (!data) throw new ServiceError('not_found', 'Application not found');
    return mapApplicationRow(data);
  }

  async updateApplicationStatus(
    companyId: string,
    applicationId: string,
    input: UpdateApplicationStatusInput,
  ): Promise<ApplicationModel> {
    const client = mustClient();
    // Only send the fields the caller provided (same semantics as the demo backend).
    const updates: Database['public']['Tables']['applications']['Update'] = {status: input.status};
    if (input.interviewAt !== undefined) updates.interview_at = input.interviewAt ? input.interviewAt : null;
    if (input.interviewLocation !== undefined) updates.interview_location = input.interviewLocation.trim();
    if (input.nextStepNote !== undefined) updates.next_step_note = input.nextStepNote.trim();
    if (input.companyFeedback !== undefined) updates.company_feedback = input.companyFeedback.trim();
    const {data, error} = await client
      .from('applications')
      .update(updates)
      .eq('id', applicationId)
      .eq('company_id', companyId)
      .select()
      .maybeSingle();
    if (error) throw mapPostgrestError(error);
    if (!data) throw new ServiceError('not_found', 'Application not found');
    return mapApplicationRow(data);
  }

  async listScouts(actor: AuthSessionUser): Promise<ScoutModel[]> {
    const client = mustClient();
    let query = client.from('scouts').select('*');
    if (actor.role === 'student') {
      query = query.eq('student_id', actor.id);
    } else if (actor.companyId) {
      query = query.eq('company_id', actor.companyId);
    }
    const data = unwrap(await query.order('created_at', {ascending: false}).order('id'));
    return (data || []).map(mapScoutRow);
  }

  /** D1: privacy/unpublished -> forbidden, duplicate/already applied -> conflict. */
  async sendScout(
    companyId: string,
    input: {studentId: string; internshipId: string; selectionReason: string; message: string},
  ): Promise<ScoutModel> {
    const client = mustClient();
    // Task 13 ②: fail fast like the sandbox; the DB trigger require_scout_selection_reason is the backstop.
    if (!(input.selectionReason || '').trim()) throw new ServiceError('validation', DOMAIN_ERROR_KEYS.requiredFields);
    const {data, error} = await client
      .from('scouts')
      .insert({
        company_id: companyId,
        student_id: input.studentId,
        internship_id: input.internshipId,
        selection_reason: input.selectionReason.trim(),
        message: input.message.trim(),
      })
      .select()
      .single();
    if (error || !data) throw mapPostgrestError(error);
    return mapScoutRow(data);
  }

  async replyScout(
    studentId: string,
    scoutId: string,
    status: 'accepted' | 'declined',
    responseMessage = '',
  ): Promise<ScoutModel> {
    const client = mustClient();
    const response = normalizeScoutResponse(responseMessage);
    const {data, error} = await client
      .from('scouts')
      .update({status, response_message: response})
      .eq('id', scoutId)
      .eq('student_id', studentId)
      .select()
      .maybeSingle();
    if (error) throw mapPostgrestError(error);
    if (!data) throw new ServiceError('not_found', 'Scout not found');
    return mapScoutRow(data);
  }

  /** Counts unread messages sent by the other side for each conversation (#47). */
  private async unreadCounts(
    client: SupabaseClient<Database>,
    actorRole: UserRole,
    conversationIds: string[],
  ): Promise<Map<string, number>> {
    const otherRole: UserRole = actorRole === 'student' ? 'company' : 'student';
    const rows = await selectIn(conversationIds, ids =>
      client
        .from('messages')
        .select('conversation_id')
        .in('conversation_id', ids)
        .eq('sender_role', otherRole)
        .is('read_at', null),
    );
    const counts = new Map<string, number>();
    for (const r of rows) counts.set(r.conversation_id, (counts.get(r.conversation_id) || 0) + 1);
    return counts;
  }

  async listConversations(actor: AuthSessionUser): Promise<ConversationModel[]> {
    const client = mustClient();
    let query = client.from('conversations').select('*');
    if (actor.role === 'student') {
      query = query.eq('student_id', actor.id);
    } else if (actor.companyId) {
      query = query.eq('company_id', actor.companyId);
    }
    const rows = unwrap(await query.order('updated_at', {ascending: false}).order('id')) || [];
    const counts = await this.unreadCounts(
      client,
      actor.role,
      rows.map(r => r.id),
    );
    return rows.map(r => mapConversationRow(r, counts.get(r.id) || 0));
  }

  /**
   * Task 14 ①②: one conversation per student + company + listing. The insert trigger
   * requires an application to the listing or an accepted scout for it ('forbidden: ...').
   */
  async ensureConversation(
    actor: AuthSessionUser,
    studentId: string,
    companyId: string,
    internshipId: string,
  ): Promise<ConversationModel> {
    const client = mustClient();
    if (!internshipId) throw new ServiceError('validation', DOMAIN_ERROR_KEYS.requiredFields);
    const findExisting = async () =>
      unwrap(
        await client
          .from('conversations')
          .select('*')
          .eq('student_id', studentId)
          .eq('company_id', companyId)
          .eq('internship_id', internshipId)
          .maybeSingle(),
      );
    const withCount = async (row: ConversationRow) => {
      const counts = await this.unreadCounts(client, actor.role, [row.id]);
      return mapConversationRow(row, counts.get(row.id) || 0);
    };

    const existing = await findExisting();
    if (existing) return withCount(existing);
    const {data, error} = await client
      .from('conversations')
      .insert({student_id: studentId, company_id: companyId, internship_id: internshipId})
      .select()
      .single();
    if (error?.code === '23505') {
      // Created concurrently (e.g. by an application trigger): use that row.
      const raced = await findExisting();
      if (raced) return withCount(raced);
    }
    if (error || !data) throw mapPostgrestError(error);
    return mapConversationRow(data, 0);
  }

  async listMessages(conversationId: string): Promise<MessageModel[]> {
    const client = mustClient();
    const data = unwrap(
      await client
        .from('messages')
        .select('*')
        .eq('conversation_id', conversationId)
        .order('created_at', {ascending: true})
        .order('id'),
    );
    return (data || []).map(mapMessageRow);
  }

  async sendMessage(actor: AuthSessionUser, conversationId: string, body: string): Promise<MessageModel> {
    const client = mustClient();
    const trimmed = body.trim();
    if (!trimmed) throw new ServiceError('validation', 'Empty message');
    const {data, error} = await client
      .from('messages')
      .insert({
        conversation_id: conversationId,
        sender_user_id: actor.id,
        sender_role: actor.role,
        body: trimmed,
      })
      .select()
      .single();
    if (error || !data) throw mapPostgrestError(error);
    return mapMessageRow(data);
  }

  /**
   * D6: RPC marks the OTHER side's messages read (by sender role, so co-members' messages
   * are never marked) and the caller's unread message notifications for the thread.
   */
  async markConversationRead(_actor: AuthSessionUser, conversationId: string): Promise<void> {
    const client = mustClient();
    const {error} = await client.rpc('mark_conversation_read', {p_conversation_id: conversationId});
    if (error) throw mapPostgrestError(error);
  }

  async listNotifications(userId: string): Promise<NotificationModel[]> {
    const client = mustClient();
    const data = unwrap(
      await client
        .from('notifications')
        .select('*')
        .eq('recipient_user_id', userId)
        .order('created_at', {ascending: false})
        .order('id')
        .limit(50),
    );
    return (data || []).map(n => ({
      id: n.id,
      recipientUserId: n.recipient_user_id,
      kind: n.kind,
      titleKey: n.title_key,
      params: (n.params as Record<string, string>) || {},
      linkPath: n.link_path,
      isRead: n.is_read,
      createdAt: n.created_at,
    }));
  }

  async markNotificationRead(userId: string, notificationId: string): Promise<void> {
    const client = mustClient();
    const {error} = await client
      .from('notifications')
      .update({is_read: true})
      .eq('id', notificationId)
      .eq('recipient_user_id', userId);
    if (error) throw mapPostgrestError(error);
  }

  async markAllNotificationsRead(userId: string): Promise<void> {
    const client = mustClient();
    const {error} = await client
      .from('notifications')
      .update({is_read: true})
      .eq('recipient_user_id', userId)
      .eq('is_read', false);
    if (error) throw mapPostgrestError(error);
  }

  async listPracticalTasks(actor: AuthSessionUser): Promise<PracticalTaskModel[]> {
    const client = mustClient();
    let query = client.from('practical_tasks').select('*');
    if (actor.role === 'student') {
      query = query.eq('student_id', actor.id);
    } else if (actor.companyId) {
      query = query.eq('company_id', actor.companyId);
    }
    const data = unwrap(await query.order('created_at', {ascending: false}).order('id'));
    return (data || []).map(mapTaskRow);
  }

  /** D7: requires an application or scout connection ('forbidden: ...'). */
  async createPracticalTask(
    companyId: string,
    input: CreatePracticalTaskInput,
  ): Promise<PracticalTaskModel> {
    const client = mustClient();
    const definition = normalizeTaskDefinition({dueAt: input.dueAt || '', evaluationCriteria: input.evaluationCriteria || ''});
    const {data, error} = await client
      .from('practical_tasks')
      .insert({
        company_id: companyId,
        student_id: input.studentId,
        internship_id: input.internshipId,
        title: input.title.trim(),
        description: input.description.trim(),
        resource_url: input.resourceUrl.trim(),
        due_at: definition.dueAt || null,
        evaluation_criteria: definition.evaluationCriteria,
      })
      .select()
      .single();
    if (error || !data) throw mapPostgrestError(error);
    return mapTaskRow(data);
  }

  async submitPracticalTask(
    studentId: string,
    taskId: string,
    submission: string,
    submissionUrl = '',
  ): Promise<PracticalTaskModel> {
    const client = mustClient();
    // The deadline itself is enforced by validate_task_update (the caller may hold a stale copy).
    const clean = normalizeTaskSubmission({dueAt: ''}, {submission, submissionUrl});
    const {data, error} = await client
      .from('practical_tasks')
      .update({
        submission: clean.submission,
        submission_url: clean.submissionUrl,
        status: 'submitted',
        submitted_at: new Date().toISOString(),
      })
      .eq('id', taskId)
      .eq('student_id', studentId)
      .select()
      .maybeSingle();
    if (error) throw mapPostgrestError(error);
    if (!data) throw new ServiceError('not_found', 'Task not found');
    return mapTaskRow(data);
  }

  async savePracticalTaskFeedback(companyId: string, taskId: string, feedback: string): Promise<PracticalTaskModel> {
    const client = mustClient();
    const {data, error} = await client
      .from('practical_tasks')
      .update({feedback: feedback.trim()})
      .eq('id', taskId)
      .eq('company_id', companyId)
      .select()
      .maybeSingle();
    if (error) throw mapPostgrestError(error);
    if (!data) throw new ServiceError('not_found', 'Task not found');
    return mapTaskRow(data);
  }

  async listCompanyEvaluations(companyId: string): Promise<EvaluationModel[]> {
    const client = mustClient();
    const data = unwrap(
      await client
        .from('evaluations')
        .select('*')
        .eq('company_id', companyId)
        .order('updated_at', {ascending: false})
        .order('id'),
    );
    return (data || []).map(mapEvaluationRow);
  }

  /** D7: requires a connection; updated_at is set by the DB trigger. */
  async saveCompanyEvaluation(
    companyId: string,
    input: Omit<EvaluationModel, 'id' | 'companyId' | 'updatedAt'>,
  ): Promise<EvaluationModel> {
    const client = mustClient();
    normalizeEvaluationScores({
      practicalSkill: input.practicalSkill,
      problemSolving: input.problemSolving,
      learningDrive: input.learningDrive,
      communication: input.communication,
    });
    const {data, error} = await client
      .from('evaluations')
      .upsert(
        {
          company_id: companyId,
          student_id: input.studentId,
          internship_id: input.internshipId,
          practical_skill: input.practicalSkill,
          problem_solving: input.problemSolving,
          learning_drive: input.learningDrive,
          communication: input.communication,
          comment: input.comment.trim(),
        },
        {onConflict: 'company_id,student_id,internship_id'},
      )
      .select()
      .single();
    if (error || !data) throw mapPostgrestError(error);
    return mapEvaluationRow(data);
  }
}
