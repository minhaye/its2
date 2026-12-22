import {createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode} from 'react';
import type {CanonicalSkill} from '../features/skills/catalog';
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
  type MessageModel,
  type NotificationModel,
  type PracticalTaskModel,
  type ProjectModel,
  type ScoutModel,
  type StudentPortfolioBundle,
  type StudentProfileModel,
  type StudentSkillItem,
} from '../features/types';
import type {
  CreatePracticalTaskInput,
  LoginInput,
  RegisterInput,
  RegisterResult,
  SaveApplicationInput,
  UpdateApplicationStatusInput,
} from '../lib/backend';
import {getBackendClient} from '../lib/backendFactory';
import {clearAllFormDrafts} from '../lib/formUtils';
import {translate} from '../lib/i18n';
import {LocalSandboxBackend, SANDBOX_AUTH, SANDBOX_STORE} from '../lib/localSandbox';
import {AUTH_STORE, LANG_STORE, readStorage, STORE, writeStorage} from '../lib/storage';
import {getSupabaseClient} from '../lib/supabase';

/** Interval for the lightweight inbox poll (notifications + conversations) while signed in and visible. */
export const INBOX_POLL_MS = 20_000;

function errorKey(err: unknown, fallback = 'app.loadError'): string {
  return err instanceof ServiceError ? `errors.${err.code}` : fallback;
}

function sameJson(a: unknown, b: unknown): boolean {
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return false;
  }
}

type DomainSnapshot = {
  skills: CanonicalSkill[];
  user: AuthSessionUser | null;
  companies: CompanyModel[];
  internships: InternshipModel[];
  applications: ApplicationModel[];
  scouts: ScoutModel[];
  conversations: ConversationModel[];
  notifications: NotificationModel[];
  tasks: PracticalTaskModel[];
  studentBundle: StudentPortfolioBundle | null;
  savedInternshipIds: string[];
  visibleStudents: StudentPortfolioBundle[];
  evaluations: EvaluationModel[];
};

export const corruptWarning =
  '保存データを読み込めませんでした。元のデータは変更していません。初期化するか、保存データを確認してください。';

interface AppState {
  mode: 'supabase' | 'demo';
  loading: boolean;
  loadError: string | null;
  /**
   * True once domain data for the current user has loaded successfully. With loadError set and
   * dataReady false, lists are not "empty" but unknown, so pages must show the error, not an empty state.
   */
  dataReady: boolean;
  user: AuthSessionUser | null;
  authenticated: boolean;
  language: AppLanguage;
  notice: string;
  noticeIsError: boolean;
  warning: boolean;
  t: (keyOrRaw: string, params?: Record<string, string | number>) => string;
  setLanguage: (value: AppLanguage) => void;
  setNotice: (message: string, tone?: 'error') => void;
  clearNotice: () => void;

  skills: CanonicalSkill[];
  studentBundle: StudentPortfolioBundle | null;
  visibleStudents: StudentPortfolioBundle[];
  companies: CompanyModel[];
  internships: InternshipModel[];
  savedInternshipIds: string[];
  applications: ApplicationModel[];
  scouts: ScoutModel[];
  conversations: ConversationModel[];
  notifications: NotificationModel[];
  tasks: PracticalTaskModel[];
  evaluations: EvaluationModel[];

  /** Full reload: shows the global loading shell (unmounts pages). Prefer refreshSilently for background sync. */
  reloadAll: () => Promise<void>;
  /** Background reload of session + all domain data; never toggles `loading`, stale results are discarded. */
  refreshSilently: () => Promise<void>;
  /** Refresh notifications + conversations only (used by polling/focus; errors are swallowed). */
  refreshInbox: () => Promise<void>;
  /** Refresh applications, scouts, tasks, inbox and (Supabase) companies/listings without unmounting pages. */
  refreshActivity: () => Promise<void>;
  /** Alias of reloadAll for error-state retry buttons. */
  retryLoad: () => Promise<void>;
  /** True when the backend can resend sign-up confirmation emails (Supabase mode). */
  canResendConfirmation: boolean;
  /** Resend the sign-up confirmation email. Throws ServiceError on failure. */
  resendConfirmation: (email: string) => Promise<void>;
  /**
   * Returns true on success, false for invalid credentials only.
   * Other failures (network, email not confirmed, missing profile...) are thrown as ServiceError;
   * a ServiceError whose message starts with 'auth.' carries an i18n key.
   */
  login: (input: LoginInput) => Promise<boolean>;
  register: (input: RegisterInput) => Promise<RegisterResult>;
  logout: () => Promise<void>;
  completeOnboarding: () => Promise<boolean>;
  resetDemo: () => Promise<boolean>;

  saveStudentProfile: (
    profile: Omit<StudentProfileModel, 'userId' | 'updatedAt'>,
    skills: StudentSkillItem[],
  ) => Promise<boolean>;
  saveProject: (
    input: Omit<ProjectModel, 'id' | 'studentId' | 'createdAt' | 'updatedAt'>,
    projectId?: string,
  ) => Promise<boolean>;
  deleteProject: (projectId: string) => Promise<boolean>;
  saveAchievement: (
    input: Omit<AchievementModel, 'id' | 'studentId' | 'createdAt' | 'updatedAt'>,
    achievementId?: string,
  ) => Promise<boolean>;
  deleteAchievement: (achievementId: string) => Promise<boolean>;
  getPortfolioBundle: (studentId: string) => Promise<StudentPortfolioBundle | null>;

  saveCompanyProfile: (input: Omit<CompanyModel, 'id' | 'updatedAt'>) => Promise<boolean>;
  saveInternship: (
    input: Omit<InternshipModel, 'id' | 'companyId' | 'createdAt' | 'updatedAt'>,
    internshipId?: string,
  ) => Promise<boolean>;
  deleteInternship: (internshipId: string) => Promise<boolean>;
  toggleSavedInternship: (internshipId: string) => Promise<void>;

  createApplication: (input: SaveApplicationInput) => Promise<boolean>;
  withdrawApplication: (applicationId: string) => Promise<boolean>;
  updateApplicationStatus: (applicationId: string, input: UpdateApplicationStatusInput) => Promise<boolean>;

  sendScout: (input: {
    studentId: string;
    internshipId: string;
    selectionReason: string;
    message: string;
  }) => Promise<boolean>;
  /** MVP修正方針 F4 ⑤: optional reply text sent with the answer. */
  replyScout: (scoutId: string, status: 'accepted' | 'declined', responseMessage?: string) => Promise<boolean>;

  /** Task 14 ②: conversations are per student + company + listing (internshipId required). */
  ensureConversation: (
    studentId: string,
    companyId: string,
    internshipId: string,
  ) => Promise<ConversationModel | null>;
  listMessages: (conversationId: string) => Promise<MessageModel[]>;
  sendMessage: (conversationId: string, body: string) => Promise<boolean>;
  markConversationRead: (conversationId: string) => Promise<void>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;

  createPracticalTask: (input: CreatePracticalTaskInput) => Promise<boolean>;
  submitPracticalTask: (taskId: string, submission: string, submissionUrl?: string) => Promise<boolean>;
  savePracticalTaskFeedback: (taskId: string, feedback: string) => Promise<boolean>;
  saveEvaluation: (input: Omit<EvaluationModel, 'id' | 'companyId' | 'updatedAt'>) => Promise<boolean>;
}

const Context = createContext<AppState | null>(null);

export function AppProvider({children}: {children: ReactNode}) {
  const backend = getBackendClient();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  // Id of the account whose domain data was last applied successfully ('' = signed-out data).
  const [dataOwnerId, setDataOwnerId] = useState<string | null>(null);
  const [user, setUser] = useState<AuthSessionUser | null>(null);
  const [language, updateLanguage] = useState<AppLanguage>(() =>
    readStorage(LANG_STORE) === 'vi' ? 'vi' : 'ja',
  );
  const [notice, updateNotice] = useState({message: '', isError: false});
  const setNotice = useCallback((message: string, tone?: 'error') => {
    updateNotice({message, isError: tone === 'error'});
  }, []);
  const [warning, setWarning] = useState(false);

  const [skills, setSkills] = useState<CanonicalSkill[]>([]);
  const [studentBundle, setStudentBundle] = useState<StudentPortfolioBundle | null>(null);
  const [visibleStudents, setVisibleStudents] = useState<StudentPortfolioBundle[]>([]);
  const [companies, setCompanies] = useState<CompanyModel[]>([]);
  const [internships, setInternships] = useState<InternshipModel[]>([]);
  const [savedInternshipIds, setSavedInternshipIds] = useState<string[]>([]);
  const [applications, setApplications] = useState<ApplicationModel[]>([]);
  const [scouts, setScouts] = useState<ScoutModel[]>([]);
  const [conversations, setConversations] = useState<ConversationModel[]>([]);
  const [notifications, setNotifications] = useState<NotificationModel[]>([]);
  const [tasks, setTasks] = useState<PracticalTaskModel[]>([]);
  const [evaluations, setEvaluations] = useState<EvaluationModel[]>([]);

  const userRef = useRef<AuthSessionUser | null>(null);
  /** Monotonic id: only the latest reload/auth action may commit domain state. */
  const requestIdRef = useRef(0);
  /** True while login/register/logout run, so auth events they emit do not trigger extra reloads. */
  const authActionRef = useRef(false);
  const fullReloadsRef = useRef(0);
  /** Bookmark ids with a toggle in flight: a double click must not send a second request (#4). */
  const savingBookmarksRef = useRef(new Set<string>());

  const commitUser = useCallback((next: AuthSessionUser | null) => {
    // Unsaved form drafts belong to the signed-in account. Every way the account changes (logout in
    // this or another tab, an expired session, switching accounts) drops them.
    if (userRef.current && userRef.current.id !== next?.id) clearAllFormDrafts();
    userRef.current = next;
    setUser(next);
  }, []);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const t = useCallback(
    (keyOrRaw: string, params?: Record<string, string | number>) => translate(keyOrRaw, language, params),
    [language],
  );

  const reportError = useCallback((err: unknown) => {
    if (err instanceof ServiceError) {
      // Backends put a specific i18n key (e.g. 'errors.deadline_passed') in the message for
      // domain rule violations; use it when it has a translation, else the generic code key.
      const specific = err.message;
      const isKnownKey = /^errors\.[a-zA-Z_]+$/.test(specific) && translate(specific, 'ja') !== specific;
      setNotice(isKnownKey ? specific : `errors.${err.code}`, 'error');
      return;
    }
    setNotice('errors.unknown', 'error');
  }, [setNotice]);

  const syncCorruptWarning = useCallback(() => {
    if (backend instanceof LocalSandboxBackend) {
      setWarning(backend.hasCorruptWarning());
    }
  }, [backend]);

  const fetchDomainData = useCallback(
    async (activeUser: AuthSessionUser | null): Promise<DomainSnapshot> => {
      const skillCatalog = await backend.listCanonicalSkills();
      const empty: DomainSnapshot = {
        skills: skillCatalog,
        user: activeUser,
        companies: [],
        internships: [],
        applications: [],
        scouts: [],
        conversations: [],
        notifications: [],
        tasks: [],
        studentBundle: null,
        savedInternshipIds: [],
        visibleStudents: [],
        evaluations: [],
      };
      if (!activeUser) return empty;

      const [companyList, internshipList, appList, scoutList, convList, notifList, taskList] =
        await Promise.all([
          backend.listCompanies(),
          backend.listInternships({
            includeUnpublishedForCompanyId: activeUser.role === 'company' ? activeUser.companyId : undefined,
          }),
          backend.listApplications(activeUser),
          backend.listScouts(activeUser),
          backend.listConversations(activeUser),
          backend.listNotifications(activeUser.id),
          backend.listPracticalTasks(activeUser),
        ]);
      const snapshot: DomainSnapshot = {
        ...empty,
        companies: companyList,
        internships: internshipList,
        applications: appList,
        scouts: scoutList,
        conversations: convList,
        notifications: notifList,
        tasks: taskList,
      };

      if (activeUser.role === 'student') {
        const [bundle, savedIds] = await Promise.all([
          backend.getStudentBundle(activeUser.id),
          backend.listSavedInternshipIds(activeUser.id),
        ]);
        snapshot.studentBundle = bundle;
        snapshot.savedInternshipIds = savedIds;
      } else {
        const [studentsList, evalList] = await Promise.all([
          backend.listVisibleStudents(),
          activeUser.companyId ? backend.listCompanyEvaluations(activeUser.companyId) : Promise.resolve([]),
        ]);
        snapshot.visibleStudents = studentsList;
        snapshot.evaluations = evalList;
      }
      return snapshot;
    },
    [backend],
  );

  const applyDomainData = useCallback(
    (snapshot: DomainSnapshot) => {
      setSkills(snapshot.skills);
      setStudentBundle(snapshot.studentBundle);
      setVisibleStudents(snapshot.visibleStudents);
      setCompanies(snapshot.companies);
      setInternships(snapshot.internships);
      setSavedInternshipIds(snapshot.savedInternshipIds);
      setApplications(snapshot.applications);
      setScouts(snapshot.scouts);
      setConversations(snapshot.conversations);
      setNotifications(snapshot.notifications);
      setTasks(snapshot.tasks);
      setEvaluations(snapshot.evaluations);
      syncCorruptWarning();
    },
    [syncCorruptWarning],
  );

  /** Loads and commits domain data unless a newer request (requestId) superseded this one. */
  const loadDomainData = useCallback(
    async (activeUser: AuthSessionUser | null, requestId?: number) => {
      const snapshot = await fetchDomainData(activeUser);
      if (requestId !== undefined && requestId !== requestIdRef.current) return;
      applyDomainData(snapshot);
      setDataOwnerId(activeUser?.id ?? '');
    },
    [applyDomainData, fetchDomainData],
  );

  /** Apply the account's stored language only when this browser has no explicit choice yet. */
  const applyPreferredLanguage = useCallback((account: AuthSessionUser | null) => {
    if (!account) return;
    if (readStorage(LANG_STORE) !== null) return;
    const preferred: AppLanguage = account.preferredLanguage === 'vi' ? 'vi' : 'ja';
    updateLanguage(preferred);
    writeStorage(LANG_STORE, preferred);
  }, []);

  const runReload = useCallback(
    async (silent: boolean) => {
      // A full reload is already fetching the latest session; do not supersede it (avoids a logged-out flash).
      if (silent && fullReloadsRef.current > 0) return;
      const requestId = ++requestIdRef.current;
      if (!silent) {
        fullReloadsRef.current += 1;
        setLoading(true);
        setLoadError(null);
      }
      try {
        const sessionUser = await backend.bootstrapSession();
        const snapshot = await fetchDomainData(sessionUser);
        if (requestId !== requestIdRef.current) return;
        // Keep the same user object when nothing changed so dependent callbacks/effects stay stable.
        commitUser(sameJson(userRef.current, sessionUser) ? userRef.current : sessionUser);
        applyPreferredLanguage(sessionUser);
        applyDomainData(snapshot);
        setDataOwnerId(sessionUser?.id ?? '');
        setLoadError(null);
      } catch (err) {
        if (requestId === requestIdRef.current) setLoadError(errorKey(err));
      } finally {
        if (!silent) {
          fullReloadsRef.current -= 1;
          if (fullReloadsRef.current === 0) setLoading(false);
        }
      }
    },
    [applyDomainData, applyPreferredLanguage, backend, commitUser, fetchDomainData],
  );

  const reloadAll = useCallback(() => runReload(false), [runReload]);
  const refreshSilently = useCallback(() => runReload(true), [runReload]);

  // Latest notifications / activity refresher for the inbox poll (avoids stale closures).
  const notificationsRef = useRef<NotificationModel[]>([]);
  notificationsRef.current = notifications;
  const refreshActivityRef = useRef<() => Promise<void>>(async () => undefined);

  const refreshInbox = useCallback(async () => {
    const active = userRef.current;
    if (!active) return;
    const requestId = requestIdRef.current;
    try {
      const [notifList, convList] = await Promise.all([
        backend.listNotifications(active.id),
        backend.listConversations(active),
      ]);
      if (requestId !== requestIdRef.current || userRef.current?.id !== active.id) return;
      const known = new Set(notificationsRef.current.map(n => n.id));
      const hasNewNotification = notifList.some(n => !known.has(n.id));
      setNotifications(prev => (sameJson(prev, notifList) ? prev : notifList));
      setConversations(prev => (sameJson(prev, convList) ? prev : convList));
      // A new notification means applications / scouts / tasks changed on the other side
      // (Task 12 ⑦, 13 ⑦, 14 ⑤): pull them too so a clicked notification shows current data.
      if (hasNewNotification) void refreshActivityRef.current();
    } catch {
      /* Background poll: keep current data; explicit actions report their own errors. */
    }
  }, [backend]);

  const refreshActivity = useCallback(async () => {
    const active = userRef.current;
    if (!active) return;
    const requestId = requestIdRef.current;
    try {
      const [appList, scoutList, taskList, notifList, convList] = await Promise.all([
        backend.listApplications(active),
        backend.listScouts(active),
        backend.listPracticalTasks(active),
        backend.listNotifications(active.id),
        backend.listConversations(active),
      ]);
      const remote =
        backend.mode === 'supabase'
          ? await Promise.all([
              backend.listCompanies(),
              backend.listInternships({
                includeUnpublishedForCompanyId: active.role === 'company' ? active.companyId : undefined,
              }),
              active.role === 'company' ? backend.listVisibleStudents() : Promise.resolve(null),
            ])
          : null;
      if (requestId !== requestIdRef.current || userRef.current?.id !== active.id) return;
      setApplications(prev => (sameJson(prev, appList) ? prev : appList));
      setScouts(prev => (sameJson(prev, scoutList) ? prev : scoutList));
      setTasks(prev => (sameJson(prev, taskList) ? prev : taskList));
      setNotifications(prev => (sameJson(prev, notifList) ? prev : notifList));
      setConversations(prev => (sameJson(prev, convList) ? prev : convList));
      if (remote) {
        const [companyList, internshipList] = remote;
        setCompanies(prev => (sameJson(prev, companyList) ? prev : companyList));
        setInternships(prev => (sameJson(prev, internshipList) ? prev : internshipList));
        const studentList = remote[2];
        if (studentList) setVisibleStudents(prev => (sameJson(prev, studentList) ? prev : studentList));
      }
    } catch {
      /* Background refresh: keep current data. */
    }
  }, [backend]);

  refreshActivityRef.current = refreshActivity;

  const canResendConfirmation =
    typeof (backend as {resendConfirmation?: unknown}).resendConfirmation === 'function';

  const resendConfirmation = useCallback(
    async (email: string) => {
      const target = backend as {resendConfirmation?: (email: string) => Promise<void>};
      if (typeof target.resendConfirmation !== 'function') return;
      await target.resendConfirmation(email);
    },
    [backend],
  );

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    void reloadAll();
  }, [reloadAll]);

  useEffect(() => {
    const supa = getSupabaseClient();
    if (!supa) return;
    const {data} = supa.auth.onAuthStateChange((event, session) => {
      // The mount effect already bootstraps; token refreshes do not change data;
      // login/register/logout commit their own state.
      if (event === 'INITIAL_SESSION' || event === 'TOKEN_REFRESHED') return;
      if (authActionRef.current) return;
      if (event === 'SIGNED_IN' && session?.user.id === userRef.current?.id) return;
      if (event === 'SIGNED_OUT') {
        if (!userRef.current) return;
        requestIdRef.current += 1;
        commitUser(null);
        setTimeout(() => {
          void loadDomainData(null, requestIdRef.current).catch(() => undefined);
        }, 0);
        return;
      }
      // Never await Supabase calls inside this callback (supabase-js deadlock guidance).
      setTimeout(() => {
        void refreshSilently();
      }, 0);
    });
    return () => data.subscription.unsubscribe();
  }, [commitUser, loadDomainData, refreshSilently]);

  // Lightweight live updates: poll the inbox while signed in and visible; refresh on focus.
  const signedInId = user?.id;
  useEffect(() => {
    if (!signedInId) return;
    const visible = () => typeof document === 'undefined' || document.visibilityState !== 'hidden';
    const timer = window.setInterval(() => {
      if (visible()) void refreshInbox();
    }, INBOX_POLL_MS);
    let lastFocusRefresh = 0;
    const onFocus = () => {
      if (!visible()) return;
      const now = Date.now();
      if (now - lastFocusRefresh < 2000) return;
      lastFocusRefresh = now;
      void refreshActivity();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [refreshActivity, refreshInbox, signedInId]);

  useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key === LANG_STORE || event.key === null) {
        updateLanguage(readStorage(LANG_STORE) === 'vi' ? 'vi' : 'ja');
      }
      if (
        backend.mode === 'demo' &&
        (event.key === SANDBOX_STORE || event.key === SANDBOX_AUTH || event.key === AUTH_STORE || event.key === STORE || event.key === null)
      ) {
        void reloadAll();
      }
    }
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [backend.mode, reloadAll]);

  const setLanguage = useCallback(
    (next: AppLanguage) => {
      updateLanguage(next);
      if (!writeStorage(LANG_STORE, next)) {
        setNotice('保存できませんでした。ブラウザの保存設定をご確認ください。', 'error');
      }
      if (user) {
        void backend
          .updatePreferences({preferredLanguage: next})
          .then(updated => setUser(updated))
          .catch(() => {
            /* Keep local UI switch even if backend preference sync fails */
          });
      }
    },
    [backend, user],
  );

  /** Commit a freshly authenticated user; a data-load failure becomes loadError instead of a login failure. */
  const enterSession = useCallback(
    async (account: AuthSessionUser, requestId: number) => {
      commitUser(account);
      setNotice('');
      setLoadError(null);
      applyPreferredLanguage(account);
      try {
        await loadDomainData(account, requestId);
      } catch (err) {
        if (requestId === requestIdRef.current) setLoadError(errorKey(err));
      }
    },
    [applyPreferredLanguage, commitUser, loadDomainData],
  );

  const login = useCallback(
    async (input: LoginInput): Promise<boolean> => {
      const requestId = ++requestIdRef.current;
      authActionRef.current = true;
      try {
        let loggedUser: AuthSessionUser;
        try {
          loggedUser = await backend.login(input);
        } catch (err) {
          if (err instanceof ServiceError && err.code === 'unauthenticated') return false;
          throw err;
        }
        await enterSession(loggedUser, requestId);
        return true;
      } finally {
        authActionRef.current = false;
      }
    },
    [backend, enterSession],
  );

  const register = useCallback(
    async (input: RegisterInput): Promise<RegisterResult> => {
      const requestId = ++requestIdRef.current;
      authActionRef.current = true;
      try {
        const result = await backend.register(input);
        if (result.user) await enterSession(result.user, requestId);
        return result;
      } finally {
        authActionRef.current = false;
      }
    },
    [backend, enterSession],
  );

  const logout = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    authActionRef.current = true;
    let failed = false;
    try {
      await backend.logout();
    } catch {
      failed = true;
    } finally {
      authActionRef.current = false;
    }
    commitUser(null);
    setLoadError(null);
    setNotice(failed ? 'errors.logoutFailed' : '', failed ? 'error' : undefined);
    await loadDomainData(null, requestId).catch(() => undefined);
  }, [backend, commitUser, loadDomainData]);

  const missingCompany = useCallback(() => {
    setNotice('errors.noCompanyMembership', 'error');
    return false;
  }, []);

  const completeOnboarding = useCallback(async () => {
    if (!user) return false;
    try {
      const updated = await backend.updatePreferences({onboardingCompleted: true});
      setUser(updated);
      return true;
    } catch (err) {
      reportError(err);
      return false;
    }
  }, [backend, reportError, user]);

  const resetDemo = useCallback(async () => {
    if (!backend.resetDemoData) return false;
    try {
      await backend.resetDemoData();
      setWarning(false);
      await reloadAll();
      setNotice('デモデータを初期化しました。');
      return true;
    } catch (err) {
      reportError(err);
      return false;
    }
  }, [backend, reloadAll, reportError]);

  const saveStudentProfile = useCallback(
    async (profile: Omit<StudentProfileModel, 'userId' | 'updatedAt'>, nextSkills: StudentSkillItem[]) => {
      if (!user) return false;
      try {
        const bundle = await backend.saveStudentProfile(user.id, profile, nextSkills);
        setStudentBundle(bundle);
        setUser(prev => (prev ? {...prev, displayName: bundle.profile.fullName} : prev));
        setNotice('プロフィールを保存しました。');
        return true;
      } catch (err) {
        reportError(err);
        return false;
      }
    },
    [backend, reportError, user],
  );

  const saveProject = useCallback(
    async (input: Omit<ProjectModel, 'id' | 'studentId' | 'createdAt' | 'updatedAt'>, projectId?: string) => {
      if (!user) return false;
      try {
        await backend.saveProject(user.id, input, projectId);
        const refreshed = await backend.getStudentBundle(user.id);
        setStudentBundle(refreshed);
        setNotice('プロジェクトを保存しました。');
        return true;
      } catch (err) {
        reportError(err);
        return false;
      }
    },
    [backend, reportError, user],
  );

  const deleteProject = useCallback(
    async (projectId: string) => {
      if (!user) return false;
      try {
        await backend.deleteProject(user.id, projectId);
        const refreshed = await backend.getStudentBundle(user.id);
        setStudentBundle(refreshed);
        setNotice('プロジェクトを削除しました。');
        return true;
      } catch (err) {
        reportError(err);
        return false;
      }
    },
    [backend, reportError, user],
  );

  const saveAchievement = useCallback(
    async (input: Omit<AchievementModel, 'id' | 'studentId' | 'createdAt' | 'updatedAt'>, achievementId?: string) => {
      if (!user) return false;
      try {
        await backend.saveAchievement(user.id, input, achievementId);
        const refreshed = await backend.getStudentBundle(user.id);
        setStudentBundle(refreshed);
        setNotice('実績を保存しました。');
        return true;
      } catch (err) {
        reportError(err);
        return false;
      }
    },
    [backend, reportError, user],
  );

  const deleteAchievement = useCallback(
    async (achievementId: string) => {
      if (!user) return false;
      try {
        await backend.deleteAchievement(user.id, achievementId);
        const refreshed = await backend.getStudentBundle(user.id);
        setStudentBundle(refreshed);
        setNotice('実績を削除しました。');
        return true;
      } catch (err) {
        reportError(err);
        return false;
      }
    },
    [backend, reportError, user],
  );

  const getPortfolioBundle = useCallback(
    async (studentId: string) => {
      return backend.getStudentBundle(studentId);
    },
    [backend],
  );

  const saveCompanyProfile = useCallback(
    async (input: Omit<CompanyModel, 'id' | 'updatedAt'>) => {
      if (!user?.companyId) return missingCompany();
      try {
        await backend.saveCompanyProfile(user.companyId, input);
        setCompanies(await backend.listCompanies());
        setNotice('企業プロフィールを保存しました。');
        return true;
      } catch (err) {
        reportError(err);
        return false;
      }
    },
    [backend, reportError, user],
  );

  const saveInternship = useCallback(
    async (
      input: Omit<InternshipModel, 'id' | 'companyId' | 'createdAt' | 'updatedAt'>,
      internshipId?: string,
    ) => {
      if (!user?.companyId) return missingCompany();
      try {
        await backend.saveInternship(user.companyId, input, internshipId);
        setInternships(await backend.listInternships({includeUnpublishedForCompanyId: user.companyId}));
        setNotice('募集情報を保存しました。');
        return true;
      } catch (err) {
        reportError(err);
        return false;
      }
    },
    [backend, reportError, user],
  );

  const deleteInternship = useCallback(
    async (internshipId: string) => {
      if (!user?.companyId) return missingCompany();
      try {
        await backend.deleteInternship(user.companyId, internshipId);
        setInternships(await backend.listInternships({includeUnpublishedForCompanyId: user.companyId}));
        setNotice('募集を削除しました。');
        return true;
      } catch (err) {
        reportError(err);
        return false;
      }
    },
    [backend, reportError, user],
  );

  const toggleSavedInternship = useCallback(
    async (internshipId: string) => {
      if (!user || user.role !== 'student') return;
      if (savingBookmarksRef.current.has(internshipId)) return;
      savingBookmarksRef.current.add(internshipId);
      try {
        const nextIds = await backend.toggleSavedInternship(user.id, internshipId);
        setSavedInternshipIds(nextIds);
      } catch (err) {
        reportError(err);
      } finally {
        savingBookmarksRef.current.delete(internshipId);
      }
    },
    [backend, reportError, user],
  );

  const createApplication = useCallback(
    async (input: SaveApplicationInput) => {
      if (!user || user.role !== 'student') return false;
      try {
        await backend.createApplication(user.id, input);
        const [apps, convs] = await Promise.all([
          backend.listApplications(user),
          backend.listConversations(user),
        ]);
        setApplications(apps);
        setConversations(convs);
        setNotice('応募を送信しました。');
        return true;
      } catch (err) {
        reportError(err);
        return false;
      }
    },
    [backend, reportError, user],
  );

  const withdrawApplication = useCallback(
    async (applicationId: string) => {
      if (!user || user.role !== 'student') return false;
      try {
        await backend.withdrawApplication(user.id, applicationId);
        const [apps, scoutList] = await Promise.all([backend.listApplications(user), backend.listScouts(user)]);
        setApplications(apps);
        setScouts(scoutList);
        setNotice('応募を取り下げました。');
        return true;
      } catch (err) {
        reportError(err);
        return false;
      }
    },
    [backend, reportError, user],
  );

  const updateApplicationStatus = useCallback(
    async (applicationId: string, input: UpdateApplicationStatusInput) => {
      if (!user?.companyId) return missingCompany();
      try {
        await backend.updateApplicationStatus(user.companyId, applicationId, input);
        setApplications(await backend.listApplications(user));
        setNotice('選考状況を更新しました。');
        return true;
      } catch (err) {
        reportError(err);
        return false;
      }
    },
    [backend, reportError, user],
  );

  const sendScout = useCallback(
    async (input: {studentId: string; internshipId: string; selectionReason: string; message: string}) => {
      if (!user?.companyId) return missingCompany();
      try {
        await backend.sendScout(user.companyId, input);
        const [scoutList, convList] = await Promise.all([
          backend.listScouts(user),
          backend.listConversations(user),
        ]);
        setScouts(scoutList);
        setConversations(convList);
        setNotice('スカウトを送信しました。学生側のお知らせに表示されます。');
        return true;
      } catch (err) {
        reportError(err);
        return false;
      }
    },
    [backend, reportError, user],
  );

  const replyScout = useCallback(
    async (scoutId: string, status: 'accepted' | 'declined', responseMessage = '') => {
      if (!user || user.role !== 'student') return false;
      try {
        await backend.replyScout(user.id, scoutId, status, responseMessage);
        const [scoutList, companyList, notifList, convList] = await Promise.all([
          backend.listScouts(user),
          backend.listCompanies(),
          backend.listNotifications(user.id),
          backend.listConversations(user),
        ]);
        setScouts(scoutList);
        // Accepting a scout can unlock company contact details.
        setCompanies(companyList);
        setNotifications(notifList);
        setConversations(convList);
        setNotice(status === 'accepted' ? 'スカウトを承諾しました。' : 'スカウトを辞退しました。');
        return true;
      } catch (err) {
        reportError(err);
        return false;
      }
    },
    [backend, reportError, user],
  );

  const ensureConversation = useCallback(
    async (studentId: string, companyId: string, internshipId: string) => {
      if (!user) return null;
      try {
        const conv = await backend.ensureConversation(user, studentId, companyId, internshipId);
        setConversations(await backend.listConversations(user));
        return conv;
      } catch (err) {
        reportError(err);
        return null;
      }
    },
    [backend, reportError, user],
  );

  const listMessages = useCallback(
    async (conversationId: string) => backend.listMessages(conversationId),
    [backend],
  );

  const sendMessage = useCallback(
    async (conversationId: string, body: string) => {
      if (!user) return false;
      try {
        await backend.sendMessage(user, conversationId, body);
        const [convList, notifList] = await Promise.all([
          backend.listConversations(user),
          backend.listNotifications(user.id),
        ]);
        setConversations(convList);
        setNotifications(notifList);
        setNotice('メッセージを送信しました。');
        return true;
      } catch (err) {
        reportError(err);
        return false;
      }
    },
    [backend, reportError, user],
  );

  const markConversationRead = useCallback(
    async (conversationId: string) => {
      if (!user) return;
      try {
        await backend.markConversationRead(user, conversationId);
        // Marking a conversation read also marks its message notifications read.
        const [convList, notifList] = await Promise.all([
          backend.listConversations(user),
          backend.listNotifications(user.id),
        ]);
        setConversations(prev => (sameJson(prev, convList) ? prev : convList));
        setNotifications(prev => (sameJson(prev, notifList) ? prev : notifList));
      } catch (err) {
        reportError(err);
      }
    },
    [backend, reportError, user],
  );

  const markNotificationRead = useCallback(
    async (notificationId: string) => {
      if (!user) return;
      try {
        await backend.markNotificationRead(user.id, notificationId);
        setNotifications(await backend.listNotifications(user.id));
      } catch (err) {
        reportError(err);
      }
    },
    [backend, reportError, user],
  );

  const markAllNotificationsRead = useCallback(async () => {
    if (!user) return;
    try {
      await backend.markAllNotificationsRead(user.id);
      setNotifications(await backend.listNotifications(user.id));
    } catch (err) {
      reportError(err);
    }
  }, [backend, reportError, user]);

  const createPracticalTask = useCallback(
    async (input: CreatePracticalTaskInput) => {
      if (!user?.companyId) return missingCompany();
      try {
        await backend.createPracticalTask(user.companyId, input);
        setTasks(await backend.listPracticalTasks(user));
        setNotice('実践課題を送信しました。');
        return true;
      } catch (err) {
        reportError(err);
        return false;
      }
    },
    [backend, reportError, user],
  );

  const submitPracticalTask = useCallback(
    async (taskId: string, submission: string, submissionUrl = '') => {
      if (!user || user.role !== 'student') return false;
      try {
        await backend.submitPracticalTask(user.id, taskId, submission, submissionUrl);
        setTasks(await backend.listPracticalTasks(user));
        setNotice('課題を提出しました。');
        return true;
      } catch (err) {
        reportError(err);
        return false;
      }
    },
    [backend, reportError, user],
  );

  const savePracticalTaskFeedback = useCallback(
    async (taskId: string, feedback: string) => {
      if (!user?.companyId) return missingCompany();
      try {
        await backend.savePracticalTaskFeedback(user.companyId, taskId, feedback);
        setTasks(await backend.listPracticalTasks(user));
        setNotice('コメントを保存しました。');
        return true;
      } catch (err) {
        reportError(err);
        return false;
      }
    },
    [backend, reportError, user],
  );

  const saveEvaluation = useCallback(
    async (input: Omit<EvaluationModel, 'id' | 'companyId' | 'updatedAt'>) => {
      if (!user?.companyId) return missingCompany();
      try {
        await backend.saveCompanyEvaluation(user.companyId, input);
        setEvaluations(await backend.listCompanyEvaluations(user.companyId));
        setNotice('評価を保存しました。');
        return true;
      } catch (err) {
        reportError(err);
        return false;
      }
    },
    [backend, reportError, user],
  );

  const value: AppState = {
    mode: backend.mode,
    loading,
    loadError,
    dataReady: Boolean(user) && dataOwnerId === user?.id,
    user,
    authenticated: Boolean(user),
    language,
    notice: notice.message,
    noticeIsError: notice.isError,
    warning,
    t,
    setLanguage,
    setNotice,
    clearNotice: () => setNotice(''),
    skills,
    studentBundle,
    visibleStudents,
    companies,
    internships,
    savedInternshipIds,
    applications,
    scouts,
    conversations,
    notifications,
    tasks,
    evaluations,
    reloadAll,
    refreshSilently,
    refreshInbox,
    refreshActivity,
    retryLoad: reloadAll,
    canResendConfirmation,
    resendConfirmation,
    login,
    register,
    logout,
    completeOnboarding,
    resetDemo,
    saveStudentProfile,
    saveProject,
    deleteProject,
    saveAchievement,
    deleteAchievement,
    getPortfolioBundle,
    saveCompanyProfile,
    saveInternship,
    deleteInternship,
    toggleSavedInternship,
    createApplication,
    withdrawApplication,
    updateApplicationStatus,
    sendScout,
    replyScout,
    ensureConversation,
    listMessages,
    sendMessage,
    markConversationRead,
    markNotificationRead,
    markAllNotificationsRead,
    createPracticalTask,
    submitPracticalTask,
    savePracticalTaskFeedback,
    saveEvaluation,
  };

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useApp() {
  const context = useContext(Context);
  if (!context) throw new Error('useApp must be used inside AppProvider');
  return context;
}
