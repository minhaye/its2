/**
 * Shared write-validation rules. They mirror the PostgreSQL CHECK constraints and
 * triggers (schema + 20261212000100_phase2_hardening.sql + 20261222000100_interview2_revision.sql)
 * so the browser demo
 * (localSandbox) rejects exactly what Supabase rejects, and so the Supabase backend
 * can fail fast before a multi-request save would leave partial data.
 *
 * Every rule throws ServiceError('validation', <i18n key>) — the message is an
 * `errors.*` key the UI may translate (AppContext.reportError falls back to
 * `errors.validation` when the key has no translation).
 */
import {SKILL_BY_ID, INDUSTRY_OPTIONS, LOCATION_OPTIONS} from '../features/skills/catalog';
import {
  CURRENCIES,
  SALARY_TYPES,
  SALARY_UNITS,
  isPaidSalaryType,
  isValidSalaryAmount,
  type SalaryFields,
} from '../features/internships/salary';
import {
  ServiceError,
  type AchievementModel,
  type ApplicationModel,
  type CompanyModel,
  type InternshipModel,
  type ProjectAttachment,
  type ProjectModel,
  type ScoutModel,
  type StudentProfileModel,
  type StudentSkillItem,
} from '../features/types';

/**
 * Task 13: a company may scout only students whose portfolio is visible to companies
 * ('companies' or 'public'). Mirrors validate_scout_insert and localSandbox.sendScout, so the
 * UI does not offer a scout that both backends would reject (e.g. a private applicant).
 */
export function isScoutableVisibility(visibility: string | null | undefined): boolean {
  return visibility === 'companies' || visibility === 'public';
}

/**
 * Task 07 ①: a company's contact details are released to a student once one of the student's
 * applications to that company is at 'interview' or 'accepted', or the student accepted one of
 * its scouts. Mirrors RLS company_contacts_select_authorized (20261209000200).
 */
export function isContactReleasedToStudent(
  companyId: string,
  studentId: string,
  applications: ReadonlyArray<Pick<ApplicationModel, 'companyId' | 'studentId' | 'status'>>,
  scouts: ReadonlyArray<Pick<ScoutModel, 'companyId' | 'studentId' | 'status'>>,
): boolean {
  return (
    applications.some(
      a => a.companyId === companyId && a.studentId === studentId && (a.status === 'interview' || a.status === 'accepted'),
    ) || scouts.some(s => s.companyId === companyId && s.studentId === studentId && s.status === 'accepted')
  );
}

/** Stable i18n keys carried in ServiceError.message for domain rule violations. */
export const DOMAIN_ERROR_KEYS = {
  deadlinePassed: 'errors.deadline_passed',
  notPublished: 'errors.not_published',
  alreadyApplied: 'errors.already_applied',
  scoutStudentPrivate: 'errors.scout_student_private',
  scoutDuplicate: 'errors.scout_duplicate',
  scoutAlreadyApplied: 'errors.scout_already_applied',
  internshipHasHistory: 'errors.internship_has_history',
  connectionRequired: 'errors.connection_required',
  weeklyHours: 'errors.weekly_hours_range',
  galleryInvalid: 'errors.gallery_invalid',
  imageUrlInvalid: 'errors.image_url_invalid',
  requiredFields: 'errors.required_fields',
  fieldTooLong: 'errors.field_too_long',
  invalidOption: 'errors.invalid_option',
  invalidSkill: 'errors.invalid_skill',
  salaryInvalid: 'errors.salary_invalid',
  attachmentsInvalid: 'errors.attachments_invalid',
  selectionStepsInvalid: 'errors.selection_steps_invalid',
  taskDuePast: 'errors.task_due_past',
  taskDeadlinePassed: 'errors.task_deadline_passed',
  submissionRequired: 'errors.submission_required',
  submissionUrlInvalid: 'errors.submission_url_invalid',
} as const;

export const WEEKLY_HOURS_MIN = 1;
export const WEEKLY_HOURS_MAX = 60;
export const GALLERY_MAX_ITEMS = 6;
export const GALLERY_URL_MAX_LENGTH = 2000;
/** Avatar (student) and logo (company) URLs: '' or an http(s) URL of at most this length. */
export const IMAGE_URL_MAX_LENGTH = 2000;
/** Task 07 ① companies.address and Task 06 ② projects.technologies (CHECK in 20261213000100). */
export const COMPANY_ADDRESS_MAX_LENGTH = 300;
export const PROJECT_TECHNOLOGIES_MAX_LENGTH = 300;
export const TEAM_SIZE_MAX = 100;
export const PRACTICE_MONTHS_MAX = 240;
export const DESIRED_ROLES_MAX = 20;
/** MVP修正方針 (20261222000100): company information, attachments, scout reply, task fields. */
export const COMPANY_PRODUCTS_MAX_LENGTH = 1500;
export const COMPANY_BUSINESS_CONTENT_MAX_LENGTH = 1500;
export const COMPANY_MENTOR_SYSTEM_MAX_LENGTH = 1000;
export const COMPANY_CONTACT_METHOD_MAX_LENGTH = 500;
export const SELECTION_STEPS_MAX = 8;
export const SELECTION_STEP_MAX_LENGTH = 80;
export const PROJECT_ATTACHMENTS_MAX = 5;
export const ATTACHMENT_TITLE_MAX_LENGTH = 100;
export const ATTACHMENT_URL_MAX_LENGTH = 2000;
export const SCOUT_RESPONSE_MAX_LENGTH = 1000;
export const TASK_CRITERIA_MAX_LENGTH = 1000;
export const TASK_SUBMISSION_URL_MAX_LENGTH = 2000;

export const STUDENT_TEXT_LIMITS = {
  fullName: 100,
  university: 100,
  major: 100,
  academicYear: 40,
  careerGoal: 1000,
  bio: 1500,
  scheduleNotes: 400,
  templateUsed: 60,
} as const;

const WORK_MODES = ['online', 'offline', 'hybrid'] as const;
const DURATION_PREFERENCES = ['', '1-2months', '3months', '6months+', 'flexible'] as const;
const INTERNSHIP_DURATIONS = ['1-2months', '3months', '6months+', 'flexible'] as const;
const EXPERIENCE_REQUIREMENTS = ['none', 'coursework', 'project', 'prior_intern'] as const;
const INTERNSHIP_STATUSES = ['draft', 'published', 'closed'] as const;
const VISIBILITIES = ['private', 'companies', 'public'] as const;
const ACHIEVEMENT_CATEGORIES = ['award', 'certification', 'hackathon', 'coursework', 'activity'] as const;
const IMPORTANCES = ['required', 'preferred'] as const;
const INDUSTRY_VALUES: readonly string[] = INDUSTRY_OPTIONS.map(o => o.value);
const LOCATION_VALUES: readonly string[] = LOCATION_OPTIONS.map(o => o.value);

function fail(key: string, field?: string): never {
  throw new ServiceError('validation', key, field ? {[field]: key} : undefined);
}

function isBlank(value: string | null | undefined): boolean {
  return !value || value.trim().length === 0;
}

function isIntInRange(value: number, min: number, max: number): boolean {
  return Number.isInteger(value) && value >= min && value <= max;
}

function oneOf<T extends string>(value: string, allowed: readonly T[], field: string): void {
  if (!(allowed as readonly string[]).includes(value)) fail(DOMAIN_ERROR_KEYS.invalidOption, field);
}

function maxLength(value: string, max: number, field: string): void {
  if (value.length > max) fail(DOMAIN_ERROR_KEYS.fieldTooLong, field);
}

/** Returns true when a skill id refers to the canonical catalog (FK skills.id). */
export function isKnownSkillId(skillId: string): boolean {
  return SKILL_BY_ID.has(skillId);
}

/**
 * Options for the normalizers. The demo backend checks skill ids against the bundled
 * catalog; the Supabase backend passes `skillCheck: () => true` and relies on the FK
 * to public.skills (the DB catalog may contain skills the bundle does not know).
 */
export interface RuleOptions {
  skillCheck?: (skillId: string) => boolean;
}

function skillCheckOf(opts?: RuleOptions): (skillId: string) => boolean {
  return opts?.skillCheck || isKnownSkillId;
}

/** De-duplicates skill ids preserving first occurrence; rejects unknown ids. */
export function normalizeSkillIds(skillIds: string[], opts?: RuleOptions): string[] {
  const known = skillCheckOf(opts);
  const out: string[] = [];
  for (const id of skillIds) {
    if (!known(id)) fail(DOMAIN_ERROR_KEYS.invalidSkill, 'skillIds');
    if (!out.includes(id)) out.push(id);
  }
  return out;
}

/** D10: weekly hours are integers 1..60 (null = unspecified). */
export function isValidWeeklyHours(value: number | null): boolean {
  return value === null || isIntInRange(value, WEEKLY_HOURS_MIN, WEEKLY_HOURS_MAX);
}

/** D10: both bounds valid and min <= max when both are set. */
export function isValidWeeklyHoursRange(min: number | null, max: number | null): boolean {
  return isValidWeeklyHours(min) && isValidWeeklyHours(max) && (min === null || max === null || min <= max);
}

/** D9: gallery has at most 6 entries, each an http(s) URL without whitespace, <= 2000 chars. */
export function isValidGalleryUrl(url: string): boolean {
  return url.length > 0 && url.length <= GALLERY_URL_MAX_LENGTH && /^https?:\/\/\S+$/i.test(url);
}

export function isValidGallery(urls: string[]): boolean {
  return urls.length <= GALLERY_MAX_ITEMS && urls.every(isValidGalleryUrl);
}

/** Avatar / logo: empty (no image) or an http(s) URL without whitespace, <= 2000 chars. */
export function isValidOptionalImageUrl(url: string): boolean {
  return url === '' || (url.length <= IMAGE_URL_MAX_LENGTH && /^https?:\/\/\S+$/i.test(url));
}

function isHttpUrl(url: string, max: number): boolean {
  return url.length > 0 && url.length <= max && /^https?:\/\/\S+$/i.test(url);
}

/**
 * F2 ③ (internships_salary_check): undisclosed / unpaid have no amount; a paid type needs a whole
 * minimum of 1..1,000,000,000 and an optional maximum that is not below it.
 */
export function normalizeSalaryInput(input: SalaryFields): SalaryFields {
  oneOf(input.salaryType, SALARY_TYPES, 'salaryType');
  oneOf(input.salaryCurrency, CURRENCIES, 'salaryCurrency');
  if (!isPaidSalaryType(input.salaryType)) {
    return {salaryType: input.salaryType, salaryMin: null, salaryMax: null, salaryCurrency: input.salaryCurrency};
  }
  if (!isValidSalaryAmount(input.salaryMin)) fail(DOMAIN_ERROR_KEYS.salaryInvalid, 'salaryMin');
  if (input.salaryMax !== null && (!isValidSalaryAmount(input.salaryMax) || input.salaryMax < input.salaryMin)) {
    fail(DOMAIN_ERROR_KEYS.salaryInvalid, 'salaryMax');
  }
  return {...input};
}

/**
 * F1 ⑤ (projects_attachments_check): up to 5 links, each with a title (<= 100) and an http(s)
 * URL (<= 2000). Rows left completely empty are dropped; a half-filled row is an error.
 */
export function normalizeProjectAttachments(items: ProjectAttachment[] | undefined): ProjectAttachment[] {
  const out: ProjectAttachment[] = [];
  for (const item of items || []) {
    const title = (item.title || '').trim();
    const url = (item.url || '').trim();
    if (!title && !url) continue;
    if (!title || title.length > ATTACHMENT_TITLE_MAX_LENGTH || !isHttpUrl(url, ATTACHMENT_URL_MAX_LENGTH)) {
      fail(DOMAIN_ERROR_KEYS.attachmentsInvalid, 'attachments');
    }
    out.push({title, url});
  }
  if (out.length > PROJECT_ATTACHMENTS_MAX) fail(DOMAIN_ERROR_KEYS.attachmentsInvalid, 'attachments');
  return out;
}

/** Reads attachments from storage (jsonb / browser data), keeping only well-formed entries. */
export function readStoredAttachments(value: unknown): ProjectAttachment[] {
  if (!Array.isArray(value)) return [];
  const out: ProjectAttachment[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') continue;
    const {title, url} = item as Record<string, unknown>;
    if (typeof title === 'string' && typeof url === 'string') out.push({title, url});
  }
  return out;
}

/** F2 ② (is_valid_selection_steps): up to 8 non-empty steps of at most 80 characters, in order. */
export function normalizeSelectionSteps(steps: string[] | undefined): string[] {
  const out = (steps || []).map(step => step.trim()).filter(Boolean);
  if (out.length > SELECTION_STEPS_MAX || out.some(step => step.length > SELECTION_STEP_MAX_LENGTH)) {
    fail(DOMAIN_ERROR_KEYS.selectionStepsInvalid, 'selectionSteps');
  }
  return out;
}

/** F4 ⑤ (scouts_response_message_check): optional reply text of at most 1000 characters. */
export function normalizeScoutResponse(message: string | undefined): string {
  const out = (message || '').trim();
  maxLength(out, SCOUT_RESPONSE_MAX_LENGTH, 'responseMessage');
  return out;
}

/**
 * 実践課題 ① (validate_task_insert / validate_task_update): the deadline is '' (none) or an
 * instant after `now`; the evaluation criteria are at most 1000 characters.
 */
export function normalizeTaskDefinition(
  input: {dueAt: string; evaluationCriteria: string},
  now: number = Date.now(),
): {dueAt: string; evaluationCriteria: string} {
  const dueAt = (input.dueAt || '').trim();
  const evaluationCriteria = (input.evaluationCriteria || '').trim();
  if (dueAt) {
    const instant = Date.parse(dueAt);
    if (!Number.isFinite(instant)) fail(DOMAIN_ERROR_KEYS.invalidOption, 'dueAt');
    if (instant <= now) fail(DOMAIN_ERROR_KEYS.taskDuePast, 'dueAt');
  }
  maxLength(evaluationCriteria, TASK_CRITERIA_MAX_LENGTH, 'evaluationCriteria');
  return {dueAt: dueAt ? new Date(Date.parse(dueAt)).toISOString() : '', evaluationCriteria};
}

/** True when the task has a deadline and it has passed (submissions are closed). */
export function isTaskClosed(task: {dueAt: string}, now: number = Date.now()): boolean {
  if (!task.dueAt) return false;
  const instant = Date.parse(task.dueAt);
  return Number.isFinite(instant) && now > instant;
}

/**
 * 実践課題 ② (validate_task_update): a submission needs a text or a deliverable link; the link is
 * '' or an http(s) URL (practical_tasks_submission_url_check). Closed after the deadline.
 */
export function normalizeTaskSubmission(
  task: {dueAt: string},
  input: {submission: string; submissionUrl: string},
  now: number = Date.now(),
): {submission: string; submissionUrl: string} {
  if (isTaskClosed(task, now)) fail(DOMAIN_ERROR_KEYS.taskDeadlinePassed, 'submission');
  const submission = (input.submission || '').trim();
  const submissionUrl = (input.submissionUrl || '').trim();
  if (!submission && !submissionUrl) fail(DOMAIN_ERROR_KEYS.submissionRequired, 'submission');
  if (submissionUrl && !isHttpUrl(submissionUrl, TASK_SUBMISSION_URL_MAX_LENGTH)) {
    fail(DOMAIN_ERROR_KEYS.submissionUrlInvalid, 'submissionUrl');
  }
  return {submission, submissionUrl};
}

export function normalizeStudentProfileInput<T extends Omit<StudentProfileModel, 'userId' | 'updatedAt'>>(profile: T): T {
  const next = {
    ...profile,
    fullName: profile.fullName.trim(),
    avatarUrl: (profile.avatarUrl || '').trim(),
    university: profile.university.trim(),
    major: profile.major.trim(),
    academicYear: profile.academicYear.trim(),
    careerGoal: profile.careerGoal.trim(),
    bio: profile.bio.trim(),
    scheduleNotes: profile.scheduleNotes.trim(),
    desiredRoles: profile.desiredRoles.map(r => r.trim()).filter(Boolean),
  };
  if (isBlank(next.fullName)) fail(DOMAIN_ERROR_KEYS.requiredFields, 'fullName');
  for (const [field, limit] of Object.entries(STUDENT_TEXT_LIMITS)) {
    maxLength(String(next[field as keyof typeof STUDENT_TEXT_LIMITS] ?? ''), limit, field);
  }
  if (next.desiredRoles.length > DESIRED_ROLES_MAX) fail(DOMAIN_ERROR_KEYS.fieldTooLong, 'desiredRoles');
  next.preferredWorkModes.forEach(v => oneOf(v, WORK_MODES, 'preferredWorkModes'));
  next.preferredLocations.forEach(v => oneOf(v, LOCATION_VALUES, 'preferredLocations'));
  next.desiredIndustries.forEach(v => oneOf(v, INDUSTRY_VALUES, 'desiredIndustries'));
  oneOf(next.durationPreference, DURATION_PREFERENCES, 'durationPreference');
  oneOf(next.portfolioVisibility, VISIBILITIES, 'portfolioVisibility');
  if (!isValidWeeklyHours(next.weeklyHours)) fail(DOMAIN_ERROR_KEYS.weeklyHours, 'weeklyHours');
  if (!isValidOptionalImageUrl(next.avatarUrl)) fail(DOMAIN_ERROR_KEYS.imageUrlInvalid, 'avatarUrl');
  // F1 ③ (student_profiles_desired_salary_check)
  oneOf(next.desiredSalaryUnit, SALARY_UNITS, 'desiredSalaryUnit');
  oneOf(next.desiredSalaryCurrency, CURRENCIES, 'desiredSalaryCurrency');
  if (next.desiredSalaryMin !== null && !isValidSalaryAmount(next.desiredSalaryMin)) {
    fail(DOMAIN_ERROR_KEYS.salaryInvalid, 'desiredSalaryMin');
  }
  return next;
}

/** Mirrors student_skills checks + replace_student_skills (distinct skill ids). */
export function normalizeStudentSkills(skills: StudentSkillItem[], opts?: RuleOptions): StudentSkillItem[] {
  const known = skillCheckOf(opts);
  const out: StudentSkillItem[] = [];
  for (const s of skills) {
    if (!known(s.skillId)) fail(DOMAIN_ERROR_KEYS.invalidSkill, 'skills');
    if (!isIntInRange(s.selfLevel, 1, 5)) fail(DOMAIN_ERROR_KEYS.invalidOption, 'selfLevel');
    if (!isIntInRange(s.practiceMonths, 0, PRACTICE_MONTHS_MAX)) fail(DOMAIN_ERROR_KEYS.invalidOption, 'practiceMonths');
    if (out.some(o => o.skillId === s.skillId)) continue;
    out.push({...s, note: (s.note || '').trim()});
  }
  return out;
}

export function normalizeProjectInput<T extends Omit<ProjectModel, 'id' | 'studentId' | 'createdAt' | 'updatedAt'>>(input: T, opts?: RuleOptions): T {
  const next = {
    ...input,
    title: input.title.trim(),
    summary: input.summary.trim(),
    description: input.description.trim(),
    role: input.role.trim(),
    periodLabel: input.periodLabel.trim(),
    personalContribution: input.personalContribution.trim(),
    impactOrOutcome: input.impactOrOutcome.trim(),
    technologies: (input.technologies || '').trim(),
    githubUrl: input.githubUrl.trim(),
    demoUrl: input.demoUrl.trim(),
    videoUrl: input.videoUrl.trim(),
    coverImageUrl: input.coverImageUrl.trim(),
    galleryUrls: (input.galleryUrls || []).map(u => u.trim()).filter(Boolean),
    attachments: normalizeProjectAttachments(input.attachments),
  };
  if (isBlank(next.title)) fail(DOMAIN_ERROR_KEYS.requiredFields, 'title');
  if (isBlank(next.description)) fail(DOMAIN_ERROR_KEYS.requiredFields, 'description');
  if (isBlank(next.role)) fail(DOMAIN_ERROR_KEYS.requiredFields, 'role');
  if (!isIntInRange(next.teamSize, 1, TEAM_SIZE_MAX)) fail(DOMAIN_ERROR_KEYS.invalidOption, 'teamSize');
  maxLength(next.technologies, PROJECT_TECHNOLOGIES_MAX_LENGTH, 'technologies');
  if (!isValidGallery(next.galleryUrls)) fail(DOMAIN_ERROR_KEYS.galleryInvalid, 'galleryUrls');
  next.skillIds = normalizeSkillIds(next.skillIds, opts);
  return next;
}

export function normalizeAchievementInput<
  T extends Omit<AchievementModel, 'id' | 'studentId' | 'createdAt' | 'updatedAt'>,
>(input: T, opts?: RuleOptions): T {
  const next = {
    ...input,
    title: input.title.trim(),
    issuer: input.issuer.trim(),
    achievedAt: input.achievedAt.trim(),
    description: input.description.trim(),
    evidenceUrl: input.evidenceUrl.trim(),
  };
  if (isBlank(next.title)) fail(DOMAIN_ERROR_KEYS.requiredFields, 'title');
  oneOf(next.category, ACHIEVEMENT_CATEGORIES, 'category');
  next.skillIds = normalizeSkillIds(next.skillIds, opts);
  return next;
}

export function normalizeCompanyInput<T extends Omit<CompanyModel, 'id' | 'updatedAt'>>(input: T): T {
  const next = {
    ...input,
    name: input.name.trim(),
    logoUrl: (input.logoUrl || '').trim(),
    address: (input.address || '').trim(),
    websiteUrl: input.websiteUrl.trim(),
    description: input.description.trim(),
    workEnvironment: input.workEnvironment.trim(),
    products: (input.products || '').trim(),
    businessContent: (input.businessContent || '').trim(),
    mentorSystem: (input.mentorSystem || '').trim(),
    contactMethod: (input.contactMethod || '').trim(),
    selectionSteps: normalizeSelectionSteps(input.selectionSteps),
    contactPerson: (input.contactPerson || '').trim(),
    contactEmail: (input.contactEmail || '').trim(),
  };
  if (isBlank(next.name)) fail(DOMAIN_ERROR_KEYS.requiredFields, 'name');
  if (!isValidOptionalImageUrl(next.logoUrl)) fail(DOMAIN_ERROR_KEYS.imageUrlInvalid, 'logoUrl');
  maxLength(next.address, COMPANY_ADDRESS_MAX_LENGTH, 'address');
  // F2 ①② (companies_profile_text_length_check; steps: companies_selection_steps_check)
  maxLength(next.products, COMPANY_PRODUCTS_MAX_LENGTH, 'products');
  maxLength(next.businessContent, COMPANY_BUSINESS_CONTENT_MAX_LENGTH, 'businessContent');
  maxLength(next.mentorSystem, COMPANY_MENTOR_SYSTEM_MAX_LENGTH, 'mentorSystem');
  maxLength(next.contactMethod, COMPANY_CONTACT_METHOD_MAX_LENGTH, 'contactMethod');
  return next;
}

export function normalizeInternshipInput<
  T extends Omit<InternshipModel, 'id' | 'companyId' | 'createdAt' | 'updatedAt'>,
>(input: T, opts?: RuleOptions): T {
  const known = skillCheckOf(opts);
  const next = {
    ...input,
    title: input.title.trim(),
    description: input.description.trim(),
    responsibilities: input.responsibilities.trim(),
    evaluationCriteria: input.evaluationCriteria.trim(),
    scheduleNotes: input.scheduleNotes.trim(),
    benefits: input.benefits.trim(),
    allowanceInfo: input.allowanceInfo.trim(),
    presentationLocation: input.presentationLocation.trim(),
  };
  if (isBlank(next.title)) fail(DOMAIN_ERROR_KEYS.requiredFields, 'title');
  if (isBlank(next.description)) fail(DOMAIN_ERROR_KEYS.requiredFields, 'description');
  oneOf(next.experienceRequirement, EXPERIENCE_REQUIREMENTS, 'experienceRequirement');
  oneOf(next.workMode, WORK_MODES, 'workMode');
  oneOf(next.duration, INTERNSHIP_DURATIONS, 'duration');
  oneOf(next.status, INTERNSHIP_STATUSES, 'status');
  if (!isValidWeeklyHoursRange(next.weeklyHoursMin, next.weeklyHoursMax)) {
    fail(DOMAIN_ERROR_KEYS.weeklyHours, 'weeklyHours');
  }
  Object.assign(next, normalizeSalaryInput(next));
  const skills: InternshipModel['skills'] = [];
  for (const s of next.skills) {
    if (!known(s.skillId)) fail(DOMAIN_ERROR_KEYS.invalidSkill, 'skills');
    oneOf(s.importance, IMPORTANCES, 'importance');
    if (!isIntInRange(s.minLevel, 1, 5)) fail(DOMAIN_ERROR_KEYS.invalidOption, 'minLevel');
    if (!skills.some(x => x.skillId === s.skillId)) skills.push({...s});
  }
  next.skills = skills;
  return next;
}

export function normalizeEvaluationScores(input: {
  practicalSkill: number;
  problemSolving: number;
  learningDrive: number;
  communication: number;
}): void {
  for (const [field, value] of Object.entries(input)) {
    if (!isIntInRange(value, 1, 5)) fail(DOMAIN_ERROR_KEYS.invalidOption, field);
  }
}
