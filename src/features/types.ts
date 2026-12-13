import type {
  DbAchievementCategory,
  DbApplicationStatus,
  DbDurationPreference,
  DbExperienceRequirement,
  DbInternshipDuration,
  DbInternshipStatus,
  DbLanguage,
  DbNotificationKind,
  DbPortfolioVisibility,
  DbScoutStatus,
  DbSkillImportance,
  DbTaskStatus,
  DbUserRole,
  DbWorkMode,
} from '../lib/database.types';

export type UserRole = DbUserRole;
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
  isFeatured: boolean;
  skillIds: string[];
  createdAt: string;
  updatedAt: string;
}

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
  submission: string;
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
