import type {CanonicalSkill} from '../features/skills/catalog';
import type {
  AchievementModel,
  AppLanguage,
  ApplicationModel,
  AuthSessionUser,
  CompanyModel,
  ConversationModel,
  EvaluationModel,
  InternshipModel,
  MessageModel,
  NotificationModel,
  PracticalTaskModel,
  ProjectModel,
  ScoutModel,
  StudentPortfolioBundle,
  StudentProfileModel,
  StudentSkillItem,
  UserRole,
} from '../features/types';
import type {DbApplicationStatus} from './database.types';

export interface LoginInput {
  identifier: string;
  password: string;
}

export interface RegisterInput {
  role: UserRole;
  displayName: string;
  email: string;
  password: string;
  companyName?: string;
  language: AppLanguage;
}

export interface RegisterResult {
  user: AuthSessionUser | null;
  needsEmailConfirmation: boolean;
}

export interface SaveApplicationInput {
  internshipId: string;
  selectedProjectIds: string[];
  coverMessage: string;
}

/**
 * MVP修正方針 実践課題 ①: the company registers the task, its deadline ('' = none; an ISO instant
 * in the future) and how the deliverable is evaluated.
 */
export interface CreatePracticalTaskInput {
  studentId: string;
  internshipId: string;
  title: string;
  description: string;
  resourceUrl: string;
  dueAt?: string;
  evaluationCriteria?: string;
}

export interface UpdateApplicationStatusInput {
  status: DbApplicationStatus;
  interviewAt?: string;
  interviewLocation?: string;
  nextStepNote?: string;
  companyFeedback?: string;
}

export interface BackendClient {
  readonly mode: 'supabase' | 'demo';

  bootstrapSession(): Promise<AuthSessionUser | null>;
  login(input: LoginInput): Promise<AuthSessionUser>;
  register(input: RegisterInput): Promise<RegisterResult>;
  logout(): Promise<void>;
  updatePreferences(input: {
    preferredLanguage?: AppLanguage;
    onboardingCompleted?: boolean;
  }): Promise<AuthSessionUser>;
  resetDemoData?(): Promise<void>;

  listCanonicalSkills(): Promise<CanonicalSkill[]>;

  getStudentBundle(studentId: string): Promise<StudentPortfolioBundle | null>;
  listVisibleStudents(): Promise<StudentPortfolioBundle[]>;
  saveStudentProfile(
    studentId: string,
    profile: Omit<StudentProfileModel, 'userId' | 'updatedAt'>,
    skills: StudentSkillItem[],
  ): Promise<StudentPortfolioBundle>;

  saveProject(
    studentId: string,
    input: Omit<ProjectModel, 'id' | 'studentId' | 'createdAt' | 'updatedAt'>,
    projectId?: string,
  ): Promise<ProjectModel>;
  deleteProject(studentId: string, projectId: string): Promise<void>;

  saveAchievement(
    studentId: string,
    input: Omit<AchievementModel, 'id' | 'studentId' | 'createdAt' | 'updatedAt'>,
    achievementId?: string,
  ): Promise<AchievementModel>;
  deleteAchievement(studentId: string, achievementId: string): Promise<void>;

  listCompanies(): Promise<CompanyModel[]>;
  getCompany(companyId: string): Promise<CompanyModel | null>;
  saveCompanyProfile(
    companyId: string,
    input: Omit<CompanyModel, 'id' | 'updatedAt'>,
  ): Promise<CompanyModel>;

  /**
   * Every listing the caller may read (mirrors RLS, D3): published listings, the caller
   * company's own listings in any status, and closed/draft listings a student has an
   * application, scout, task or saved row for. Search/recommendation UIs must filter to
   * open published listings themselves. The option is kept for compatibility only.
   */
  listInternships(options?: {includeUnpublishedForCompanyId?: string}): Promise<InternshipModel[]>;
  getInternship(internshipId: string): Promise<InternshipModel | null>;
  saveInternship(
    companyId: string,
    input: Omit<InternshipModel, 'id' | 'companyId' | 'createdAt' | 'updatedAt'>,
    internshipId?: string,
  ): Promise<InternshipModel>;
  /** D4: throws ServiceError('conflict', 'errors.internship_has_history') when the listing has history. */
  deleteInternship(companyId: string, internshipId: string): Promise<void>;

  listSavedInternshipIds(studentId: string): Promise<string[]>;
  toggleSavedInternship(studentId: string, internshipId: string): Promise<string[]>;

  listApplications(actor: AuthSessionUser): Promise<ApplicationModel[]>;
  createApplication(studentId: string, input: SaveApplicationInput): Promise<ApplicationModel>;
  withdrawApplication(studentId: string, applicationId: string): Promise<ApplicationModel>;
  updateApplicationStatus(
    companyId: string,
    applicationId: string,
    input: UpdateApplicationStatusInput,
  ): Promise<ApplicationModel>;

  listScouts(actor: AuthSessionUser): Promise<ScoutModel[]>;
  /**
   * Task 07 ⑥ / Task 13: published, not-expired listing of the company; visible (non-private)
   * student; no pending/accepted scout and no active application for the same listing.
   * A pending scout opens no conversation; accepting it (replyScout) does.
   */
  sendScout(
    companyId: string,
    input: {studentId: string; internshipId: string; selectionReason: string; message: string},
  ): Promise<ScoutModel>;
  /** MVP修正方針 F4 ⑤: an optional reply text (<= 1000 chars) is stored with the answer. */
  replyScout(
    studentId: string,
    scoutId: string,
    status: 'accepted' | 'declined',
    responseMessage?: string,
  ): Promise<ScoutModel>;

  listConversations(actor: AuthSessionUser): Promise<ConversationModel[]>;
  /**
   * Task 14 ①②: returns (or opens) the conversation for one student + company + listing.
   * Opening requires an application by the student to that listing or an ACCEPTED scout
   * for it; otherwise ServiceError('forbidden', 'errors.connection_required').
   */
  ensureConversation(
    actor: AuthSessionUser,
    studentId: string,
    companyId: string,
    internshipId: string,
  ): Promise<ConversationModel>;
  listMessages(conversationId: string): Promise<MessageModel[]>;
  sendMessage(actor: AuthSessionUser, conversationId: string, body: string): Promise<MessageModel>;
  /** D6: marks the other side's messages and the caller's message notifications for the thread as read. */
  markConversationRead(actor: AuthSessionUser, conversationId: string): Promise<void>;

  listNotifications(userId: string): Promise<NotificationModel[]>;
  markNotificationRead(userId: string, notificationId: string): Promise<void>;
  markAllNotificationsRead(userId: string): Promise<void>;

  listPracticalTasks(actor: AuthSessionUser): Promise<PracticalTaskModel[]>;
  createPracticalTask(companyId: string, input: CreatePracticalTaskInput): Promise<PracticalTaskModel>;
  /**
   * MVP修正方針 実践課題 ②: a text and/or a deliverable link (http(s)). Rejected after the task
   * deadline with ServiceError('validation', 'errors.task_deadline_passed').
   */
  submitPracticalTask(
    studentId: string,
    taskId: string,
    submission: string,
    submissionUrl?: string,
  ): Promise<PracticalTaskModel>;
  savePracticalTaskFeedback(companyId: string, taskId: string, feedback: string): Promise<PracticalTaskModel>;

  listCompanyEvaluations(companyId: string): Promise<EvaluationModel[]>;
  saveCompanyEvaluation(
    companyId: string,
    input: Omit<EvaluationModel, 'id' | 'companyId' | 'updatedAt'>,
  ): Promise<EvaluationModel>;
}

export const ALLOWED_COMPANY_TRANSITIONS: Record<DbApplicationStatus, DbApplicationStatus[]> = {
  submitted: ['submitted', 'reviewing', 'interview', 'accepted', 'rejected'],
  reviewing: ['reviewing', 'interview', 'accepted', 'rejected'],
  interview: ['interview', 'accepted', 'rejected'],
  accepted: [],
  rejected: [],
  withdrawn: [],
};

export const STUDENT_WITHDRAWABLE_STATUSES: DbApplicationStatus[] = [
  'submitted',
  'reviewing',
  'interview',
];
