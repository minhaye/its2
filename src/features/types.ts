import type {
  DbAchievementCategory,
  DbApplicationStatus,
  DbCurrency,
  DbDurationPreference,
  DbExperienceRequirement,
  DbInternshipDuration,
  DbInternshipStatus,
  DbLanguage,
  DbNotificationKind,
  DbPortfolioVisibility,
  DbSalaryType,
  DbSalaryUnit,
  DbScoutStatus,
  DbSkillImportance,
  DbTaskStatus,
  DbUserRole,
  DbWorkMode,
} from '../lib/database.types';

export type UserRole = DbUserRole;
export type SalaryType = DbSalaryType;
export type SalaryUnit = DbSalaryUnit;
export type Currency = DbCurrency;
export type AppLanguage = DbLanguage;
export type ServiceErrorCode =
  | 'unauthenticated'
  | 'forbidden'
  | 'validation'
  | 'not_found'
  | 'conflict'
  | 'network'
  | 'unknown';

export class ServiceError extends Error {
  readonly code: ServiceErrorCode;
  readonly fieldErrors?: Record<string, string>;

  constructor(code: ServiceErrorCode, message: string, fieldErrors?: Record<string, string>) {
    super(message);
    this.name = 'ServiceError';
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

export interface AuthSessionUser {
  id: string;
  email: string;
  role: UserRole;
  displayName: string;
  preferredLanguage: AppLanguage;
  onboardingCompleted: boolean;
  companyId?: string;
  companyMemberRole?: 'owner' | 'member';
  isDemoSandbox?: boolean;
}

export interface StudentSkillItem {
  id?: string;
  studentId: string;
  skillId: string;
  selfLevel: 1 | 2 | 3 | 4 | 5;
  practiceMonths: number;
  note: string;
}

export interface StudentProfileModel {
  userId: string;
  fullName: string;
  /** Task 05 ②: optional avatar image, an http(s) URL (<= 2000 chars) or '' for none. */
  avatarUrl: string;
  university: string;
  major: string;
  academicYear: string;
  careerGoal: string;
  bio: string;
  desiredRoles: string[];
  desiredIndustries: string[];
  preferredLocations: string[];
  preferredWorkModes: DbWorkMode[];
  availableFrom: string;
  durationPreference: DbDurationPreference;
  weeklyHours: number | null;
  scheduleNotes: string;
  /**
   * MVP修正方針 F1 ③: optional desired pay (null = not entered). A condition shown to companies and
   * used by the listing pay filter; it does not change the Task 09 match score.
   */
  desiredSalaryMin: number | null;
  desiredSalaryUnit: SalaryUnit;
  desiredSalaryCurrency: Currency;
  portfolioVisibility: DbPortfolioVisibility;
  templateUsed: string;
  updatedAt: string;
}

export interface ProjectModel {
  id: string;
  studentId: string;
  title: string;
  summary: string;
  description: string;
  role: string;
  teamSize: number;
  periodLabel: string;
  personalContribution: string;
  /** Task 06 ②: result of the project. Contribution + result make the project skill evidence (Task 06 ④). */
  impactOrOutcome: string;
  /**
   * Task 06 ②: technologies used, as free text ('' = none). Skill evidence and matching still use
   * the shared skill catalog (skillIds); this field only describes tools outside or beyond it.
   */
  technologies: string;
  githubUrl: string;
  demoUrl: string;
  videoUrl: string;
  coverImageUrl: string;
  /** D9: up to 6 http(s) image URLs (each <= 2000 chars). */
  galleryUrls: string[];
  /** MVP修正方針 F1 ⑤: up to 5 links to files (slides, documents); no file upload in the MVP. */
  attachments: ProjectAttachment[];
  isFeatured: boolean;
  skillIds: string[];
  createdAt: string;
  updatedAt: string;
}

/** A type alias (not an interface) so it stays assignable to the Supabase Json type. */
export type ProjectAttachment = {title: string; url: string};

export interface AchievementModel {
  id: string;
  studentId: string;
  title: string;
  category: DbAchievementCategory;
  issuer: string;
  achievedAt: string;
  description: string;
  evidenceUrl: string;
  skillIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface StudentPortfolioBundle {
  profile: StudentProfileModel;
  skills: StudentSkillItem[];
  projects: ProjectModel[];
  achievements: AchievementModel[];
}

export interface CompanyModel {
  id: string;
  name: string;
  /** Task 07 ①: optional logo image, an http(s) URL (<= 2000 chars) or '' for none. */
  logoUrl: string;
  industry: string;
  sizeBand: string;
  location: string;
  /** Task 07 ①: office address shown on the company profile ('' = not entered). */
  address: string;
  websiteUrl: string;
  description: string;
  workEnvironment: string;
  cultureTags: string[];
  /** MVP修正方針 F2 ①: representative projects and products ('' = 未公開). */
  products: string;
  /** MVP修正方針 F2 ①: the actual work interns do ('' = 未公開). */
  businessContent: string;
  /** MVP修正方針 F2 ②: mentor system ('' = 未公開). */
  mentorSystem: string;
  /** MVP修正方針 F2 ②: selection flow, in order (up to 8 steps, each <= 80 chars). */
  selectionSteps: string[];
  /**
   * MVP修正方針 F2 ②: public way to contact the recruiter (DEC-010). The contact person and email
   * below stay gated by an application or scout (DEC-008).
   */
  contactMethod: string;
  contactPerson?: string;
  contactEmail?: string;
  updatedAt: string;
}

export interface InternshipSkillReq {
  skillId: string;
  importance: DbSkillImportance;
  minLevel: number;
}

export interface InternshipModel {
  id: string;
  companyId: string;
  title: string;
  industry: string;
  description: string;
  responsibilities: string;
  evaluationCriteria: string;
  experienceRequirement: DbExperienceRequirement;
  workMode: DbWorkMode;
  location: string;
  duration: DbInternshipDuration;
  weeklyHoursMin: number | null;
  weeklyHoursMax: number | null;
  scheduleNotes: string;
  benefits: string;
  /** MVP修正方針 F2 ③: pay as its own field. undisclosed/unpaid have no amount. */
  salaryType: SalaryType;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: Currency;
  /** Allowances (交通費 etc.) as free text, shown next to the pay. */
  allowanceInfo: string;
  applicationDeadline: string;
  presentationDate: string;
  presentationLocation: string;
  status: DbInternshipStatus;
  skills: InternshipSkillReq[];
  createdAt: string;
  updatedAt: string;
}

export interface ApplicationModel {
  id: string;
  studentId: string;
  internshipId: string;
  companyId: string;
  selectedProjectIds: string[];
  coverMessage: string;
  status: DbApplicationStatus;
  interviewAt: string;
  interviewLocation: string;
  nextStepNote: string;
  companyFeedback: string;
  createdAt: string;
  updatedAt: string;
}

export interface ScoutModel {
  id: string;
  companyId: string;
  studentId: string;
  internshipId: string;
  selectionReason: string;
  message: string;
  status: DbScoutStatus;
  /** MVP修正方針 F4 ⑤: optional reply text sent with 承諾 / 辞退 ('' = none). */
  responseMessage: string;
  createdAt: string;
  updatedAt: string;
}

export interface ConversationModel {
  id: string;
  studentId: string;
  companyId: string;
  /**
   * Task 14 ②: the listing this conversation is about. One conversation per
   * (student, company, listing). Null only for legacy rows that could not be backfilled.
   */
  internshipId: string | null;
  applicationId: string | null;
  scoutId: string | null;
  createdAt: string;
  updatedAt: string;
  /** Unread messages sent by the OTHER side, from the viewing actor's perspective. */
  unreadCount: number;
}

export interface MessageModel {
  id: string;
  conversationId: string;
  senderUserId: string;
  senderRole: UserRole;
  body: string;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationModel {
  id: string;
  recipientUserId: string;
  kind: DbNotificationKind;
  titleKey: string;
  params: Record<string, string>;
  linkPath: string;
  isRead: boolean;
  createdAt: string;
}

export interface PracticalTaskModel {
  id: string;
  companyId: string;
  studentId: string;
  internshipId: string;
  title: string;
  description: string;
  resourceUrl: string;
  /** MVP修正方針 実践課題 ①: submission deadline (ISO instant, '' = none). */
  dueAt: string;
  /** MVP修正方針 実践課題 ①: how the company evaluates the deliverable. */
  evaluationCriteria: string;
  submission: string;
  /** MVP修正方針 実践課題 ②: deliverable link (http(s), '' = none). */
  submissionUrl: string;
  status: DbTaskStatus;
  feedback: string;
  createdAt: string;
  submittedAt: string | null;
}

export interface EvaluationModel {
  id: string;
  companyId: string;
  studentId: string;
  internshipId: string;
  practicalSkill: number;
  problemSolving: number;
  learningDrive: number;
  communication: number;
  comment: string;
  updatedAt: string;
}
