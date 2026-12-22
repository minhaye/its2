import {describe, expect, it} from 'vitest';
import type {CompanyModel} from '../features/types';
import {
  isTaskClosed,
  normalizeCompanyInput,
  normalizeProjectAttachments,
  normalizeSalaryInput,
  normalizeScoutResponse,
  normalizeSelectionSteps,
  normalizeTaskDefinition,
  normalizeTaskSubmission,
  readStoredAttachments,
} from './domainRules';

// Interview 2 revision (migration 20261222000100): the client rules mirror the database CHECKs
// and triggers, so a form error appears before a request is sent.

const NOW = Date.parse('2026-12-22T03:00:00Z');

describe('listing pay rules (F2 ③, internships_salary_check)', () => {
  it('drops amounts for undisclosed and unpaid listings', () => {
    expect(normalizeSalaryInput({salaryType: 'undisclosed', salaryMin: 5, salaryMax: 9, salaryCurrency: 'VND'})).toEqual({
      salaryType: 'undisclosed',
      salaryMin: null,
      salaryMax: null,
      salaryCurrency: 'VND',
    });
    expect(normalizeSalaryInput({salaryType: 'unpaid', salaryMin: 5, salaryMax: null, salaryCurrency: 'JPY'}).salaryMin).toBeNull();
  });

  it('requires a whole minimum for paid types and an upper end that is not below it', () => {
    const paid = {salaryType: 'monthly', salaryMin: 3_000_000, salaryMax: 5_000_000, salaryCurrency: 'VND'} as const;
    expect(normalizeSalaryInput(paid)).toEqual(paid);
    expect(normalizeSalaryInput({...paid, salaryMax: null})).toEqual({...paid, salaryMax: null});
    expect(() => normalizeSalaryInput({...paid, salaryMin: null})).toThrow('errors.salary_invalid');
    expect(() => normalizeSalaryInput({...paid, salaryMin: 0})).toThrow('errors.salary_invalid');
    expect(() => normalizeSalaryInput({...paid, salaryMin: 1.5})).toThrow('errors.salary_invalid');
    expect(() => normalizeSalaryInput({...paid, salaryMax: 2_999_999})).toThrow('errors.salary_invalid');
    expect(() => normalizeSalaryInput({...paid, salaryMax: 1_000_000_001})).toThrow('errors.salary_invalid');
  });

  it('rejects unknown pay types and currencies', () => {
    const paid = {salaryType: 'monthly', salaryMin: 1, salaryMax: null, salaryCurrency: 'VND'} as const;
    expect(() => normalizeSalaryInput({...paid, salaryType: 'yearly' as never})).toThrow('errors.invalid_option');
    expect(() => normalizeSalaryInput({...paid, salaryCurrency: 'USD' as never})).toThrow('errors.invalid_option');
  });
});

describe('project attachments (F1 ⑤, projects_attachments_check)', () => {
  it('trims entries and drops rows left completely empty', () => {
    expect(
      normalizeProjectAttachments([
        {title: '  設計書 ', url: ' https://example.com/design.pdf '},
        {title: '', url: ''},
        {title: '   ', url: '  '},
      ]),
    ).toEqual([{title: '設計書', url: 'https://example.com/design.pdf'}]);
    expect(normalizeProjectAttachments(undefined)).toEqual([]);
  });

  it('rejects half-filled rows, unsafe links, long titles and more than five links', () => {
    expect(() => normalizeProjectAttachments([{title: '設計書', url: ''}])).toThrow('errors.attachments_invalid');
    expect(() => normalizeProjectAttachments([{title: '', url: 'https://example.com'}])).toThrow('errors.attachments_invalid');
    expect(() => normalizeProjectAttachments([{title: 'x', url: 'javascript:alert(1)'}])).toThrow('errors.attachments_invalid');
    expect(() => normalizeProjectAttachments([{title: 'x', url: 'https://example.com/a b'}])).toThrow('errors.attachments_invalid');
    expect(() => normalizeProjectAttachments([{title: 'x'.repeat(101), url: 'https://example.com'}])).toThrow(
      'errors.attachments_invalid',
    );
    const six = Array.from({length: 6}, (_, i) => ({title: `資料${i + 1}`, url: `https://example.com/${i}`}));
    expect(() => normalizeProjectAttachments(six)).toThrow('errors.attachments_invalid');
    expect(normalizeProjectAttachments(six.slice(0, 5))).toHaveLength(5);
  });

  it('reads only well-formed entries from storage', () => {
    expect(readStoredAttachments(null)).toEqual([]);
    expect(readStoredAttachments('x')).toEqual([]);
    expect(readStoredAttachments([{title: 'a', url: 'https://a.example'}, {title: 1, url: 'x'}, null, 'x'])).toEqual([
      {title: 'a', url: 'https://a.example'},
    ]);
  });
});

describe('company information (F2 ①②⑥)', () => {
  function company(patch: Partial<Omit<CompanyModel, 'id' | 'updatedAt'>> = {}): Omit<CompanyModel, 'id' | 'updatedAt'> {
    return {
      name: 'Sakura Tech',
      logoUrl: '',
      industry: 'web_software',
      sizeBand: '',
      location: 'hanoi',
      address: '',
      websiteUrl: '',
      description: '',
      workEnvironment: '',
      cultureTags: [],
      products: '',
      businessContent: '',
      mentorSystem: '',
      selectionSteps: [],
      contactMethod: '',
      ...patch,
    };
  }

  it('keeps selection steps in order, trimmed and without blank lines', () => {
    expect(normalizeSelectionSteps([' 書類選考 ', '', '  ', '面接', '内定'])).toEqual(['書類選考', '面接', '内定']);
    expect(normalizeSelectionSteps(undefined)).toEqual([]);
    expect(() => normalizeSelectionSteps(Array.from({length: 9}, (_, i) => `step ${i}`))).toThrow('errors.selection_steps_invalid');
    expect(() => normalizeSelectionSteps(['x'.repeat(81)])).toThrow('errors.selection_steps_invalid');
    expect(normalizeSelectionSteps(['x'.repeat(80)])).toHaveLength(1);
  });

  it('trims the new company fields and enforces their maximum lengths', () => {
    const next = normalizeCompanyInput(
      company({products: ' 勤怠管理アプリ ', businessContent: ' 画面開発 ', mentorSystem: ' 週1回の1on1 ', contactMethod: ' メッセージ機能 '}),
    );
    expect([next.products, next.businessContent, next.mentorSystem, next.contactMethod]).toEqual([
      '勤怠管理アプリ',
      '画面開発',
      '週1回の1on1',
      'メッセージ機能',
    ]);
    expect(() => normalizeCompanyInput(company({products: 'x'.repeat(1501)}))).toThrow('errors.field_too_long');
    expect(() => normalizeCompanyInput(company({businessContent: 'x'.repeat(1501)}))).toThrow('errors.field_too_long');
    expect(() => normalizeCompanyInput(company({mentorSystem: 'x'.repeat(1001)}))).toThrow('errors.field_too_long');
    expect(() => normalizeCompanyInput(company({contactMethod: 'x'.repeat(501)}))).toThrow('errors.field_too_long');
  });
});

describe('scout reply (F4 ⑤, scouts_response_message_check)', () => {
  it('is optional, trimmed and at most 1000 characters', () => {
    expect(normalizeScoutResponse(undefined)).toBe('');
    expect(normalizeScoutResponse('  よろしくお願いいたします。 ')).toBe('よろしくお願いいたします。');
    expect(normalizeScoutResponse('x'.repeat(1000))).toHaveLength(1000);
    expect(() => normalizeScoutResponse('x'.repeat(1001))).toThrow('errors.field_too_long');
  });
});

describe('practical tasks (実践課題 ①②)', () => {
  it('accepts no deadline or a future deadline, stored as an ISO instant', () => {
    expect(normalizeTaskDefinition({dueAt: '', evaluationCriteria: ' 要件を満たしているか '}, NOW)).toEqual({
      dueAt: '',
      evaluationCriteria: '要件を満たしているか',
    });
    expect(normalizeTaskDefinition({dueAt: '2026-12-31T18:00:00+07:00', evaluationCriteria: ''}, NOW).dueAt).toBe(
      '2026-12-31T11:00:00.000Z',
    );
  });

  it('rejects a past or invalid deadline and over-long criteria', () => {
    expect(() => normalizeTaskDefinition({dueAt: '2026-12-22T03:00:00Z', evaluationCriteria: ''}, NOW)).toThrow('errors.task_due_past');
    expect(() => normalizeTaskDefinition({dueAt: '2026-01-01T00:00:00Z', evaluationCriteria: ''}, NOW)).toThrow('errors.task_due_past');
    expect(() => normalizeTaskDefinition({dueAt: 'not a date', evaluationCriteria: ''}, NOW)).toThrow('errors.invalid_option');
    expect(() => normalizeTaskDefinition({dueAt: '', evaluationCriteria: 'x'.repeat(1001)}, NOW)).toThrow('errors.field_too_long');
  });

  it('closes a task only after its deadline (same rule as validate_task_update)', () => {
    expect(isTaskClosed({dueAt: ''}, NOW)).toBe(false);
    expect(isTaskClosed({dueAt: '2026-12-22T03:00:00Z'}, NOW)).toBe(false);
    expect(isTaskClosed({dueAt: '2026-12-22T02:59:59Z'}, NOW)).toBe(true);
    expect(isTaskClosed({dueAt: '2027-01-01T00:00:00Z'}, NOW)).toBe(false);
  });

  it('needs an answer or an http(s) deliverable link, and refuses a closed task', () => {
    const open = {dueAt: '2027-01-01T00:00:00Z'};
    expect(normalizeTaskSubmission(open, {submission: ' 回答 ', submissionUrl: ''}, NOW)).toEqual({submission: '回答', submissionUrl: ''});
    expect(normalizeTaskSubmission(open, {submission: '', submissionUrl: ' https://github.com/x/y '}, NOW)).toEqual({
      submission: '',
      submissionUrl: 'https://github.com/x/y',
    });
    expect(() => normalizeTaskSubmission(open, {submission: '  ', submissionUrl: ' '}, NOW)).toThrow('errors.submission_required');
    expect(() => normalizeTaskSubmission(open, {submission: '回答', submissionUrl: 'javascript:alert(1)'}, NOW)).toThrow(
      'errors.submission_url_invalid',
    );
    expect(() => normalizeTaskSubmission(open, {submission: '回答', submissionUrl: `https://example.com/${'x'.repeat(2000)}`}, NOW)).toThrow(
      'errors.submission_url_invalid',
    );
    expect(() => normalizeTaskSubmission({dueAt: '2026-12-01T00:00:00Z'}, {submission: '回答', submissionUrl: ''}, NOW)).toThrow(
      'errors.task_deadline_passed',
    );
  });
});
