import {interviewDateError, interviewLocationError} from '../features/applications/interview';
import {EMPTY_DESIRED_SALARY, UNDISCLOSED_SALARY} from '../features/internships/salary';
import {CANONICAL_SKILLS, SKILL_IDS, type CanonicalSkill} from '../features/skills/catalog';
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
  type UserRole,
} from '../features/types';
import {
  ALLOWED_COMPANY_TRANSITIONS,
  STUDENT_WITHDRAWABLE_STATUSES,
  type BackendClient,
  type CreatePracticalTaskInput,
  type LoginInput,
  type RegisterInput,
  type RegisterResult,
  type SaveApplicationInput,
  type UpdateApplicationStatusInput,
} from './backend';
import {
  DOMAIN_ERROR_KEYS,
  isContactReleasedToStudent,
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
} from './domainRules';
import {localDateString} from '../features/matching/engine';
import {AUTH_STORE, LANG_STORE, readStorage, SESSION, STORE, writeStorage} from './storage';

export const SANDBOX_STORE = 'ichichi_phase2_sandbox_v1';
export const SANDBOX_AUTH = 'ichichi_phase2_sandbox_auth_v1';

interface SandboxAccount {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  displayName: string;
  preferredLanguage: AppLanguage;
  onboardingCompleted: boolean;
  companyId?: string;
  companyMemberRole?: 'owner' | 'member';
  /** Demo-registered accounts only: per-account random salt + SHA-256(salt:password), hex. Never plaintext. */
  passwordSalt?: string;
  passwordHash?: string;
}

/** Shared password of the seeded demo accounts (shown in the login directory). */
const SEEDED_DEMO_PASSWORD = '4444';

function toHex(bytes: ArrayBuffer | Uint8Array): string {
  return Array.from(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

async function hashDemoPassword(salt: string, password: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  return toHex(await crypto.subtle.digest('SHA-256', data));
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function verifyDemoPassword(account: SandboxAccount, password: string): Promise<boolean> {
  if (account.passwordHash && account.passwordSalt) {
    return constantTimeEqual(await hashDemoPassword(account.passwordSalt, password), account.passwordHash);
  }
  return password === SEEDED_DEMO_PASSWORD;
}

/** Conversations are stored without the per-viewer unreadCount (computed on read). */
export type StoredConversation = Omit<ConversationModel, 'unreadCount'>;

export interface SandboxDatabase {
  accounts: SandboxAccount[];
  students: StudentProfileModel[];
  studentSkills: StudentSkillItem[];
  projects: ProjectModel[];
  achievements: AchievementModel[];
  companies: CompanyModel[];
  internships: InternshipModel[];
  savedInternships: Array<{studentId: string; internshipId: string}>;
  applications: ApplicationModel[];
  scouts: ScoutModel[];
  conversations: StoredConversation[];
  messages: MessageModel[];
  notifications: NotificationModel[];
  tasks: PracticalTaskModel[];
  evaluations: EvaluationModel[];
}

export const DEMO_ACCOUNT_DIRECTORY: Array<{
  username: string;
  email: string;
  passwordHint: string;
  role: UserRole;
  labelJa: string;
  labelVi: string;
}> = [
  {username: 'gakusei', email: 'mirai.student@demo.local', passwordHint: '4444', role: 'student', labelJa: '高橋 未来（学生／Webフロントエンド）', labelVi: 'Takahashi Mirai (Sinh viên / Web Frontend)'},
  {username: 'minhan', email: 'minhan.student@demo.local', passwordHint: '4444', role: 'student', labelJa: 'グエン・ミン・アン（学生／データ分析）', labelVi: 'Nguyễn Minh An (Sinh viên / Dữ liệu)'},
  {username: 'haruka', email: 'haruka.student@demo.local', passwordHint: '4444', role: 'student', labelJa: '佐藤 はるか（学生／バックエンド）', labelVi: 'Satō Haruka (Sinh viên / Backend)'},
  {username: 'linh', email: 'linh.student@demo.local', passwordHint: '4444', role: 'student', labelJa: 'ファム・トゥイ・リン（学生／未経験・プロジェクトなし）', labelVi: 'Phạm Thùy Linh (Sinh viên / Chưa có kinh nghiệm, chưa có dự án)'},
  {username: 'sakura', email: 'hr@sakura-demo.local', passwordHint: '4444', role: 'company', labelJa: 'さくらテック株式会社（採用担当）', labelVi: 'Công ty Sakura Tech (Nhà tuyển dụng)'},
  {username: 'mirai', email: 'hr@mirai-demo.local', passwordHint: '4444', role: 'company', labelJa: 'みらいシステムズ株式会社（採用担当）', labelVi: 'Công ty Mirai Systems (Nhà tuyển dụng)'},
];

export function createSandboxSeed(): SandboxDatabase {
  return {
    accounts: [
      {id: 's1', username: 'gakusei', email: 'mirai.student@demo.local', role: 'student', displayName: '高橋 未来', preferredLanguage: 'ja', onboardingCompleted: false},
      {id: 's2', username: 'minhan', email: 'minhan.student@demo.local', role: 'student', displayName: 'グエン・ミン・アン', preferredLanguage: 'ja', onboardingCompleted: true},
      {id: 's3', username: 'haruka', email: 'haruka.student@demo.local', role: 'student', displayName: '佐藤 はるか', preferredLanguage: 'ja', onboardingCompleted: true},
      {id: 's4', username: 'huy', email: 'huy.student@demo.local', role: 'student', displayName: 'レ・クアン・フイ', preferredLanguage: 'ja', onboardingCompleted: false},
      {id: 's5', username: 'linh', email: 'linh.student@demo.local', role: 'student', displayName: 'ファム・トゥイ・リン', preferredLanguage: 'ja', onboardingCompleted: false},
      {id: 'u_c1', username: 'sakura', email: 'hr@sakura-demo.local', role: 'company', displayName: '鈴木 健太 (さくらテック)', preferredLanguage: 'ja', onboardingCompleted: true, companyId: 'c1', companyMemberRole: 'owner'},
      {id: 'u_c2', username: 'mirai', email: 'hr@mirai-demo.local', role: 'company', displayName: 'トラン・リン (みらいシステムズ)', preferredLanguage: 'ja', onboardingCompleted: true, companyId: 'c2', companyMemberRole: 'owner'},
      {id: 'u_c3', username: 'vietbridge', email: 'hr@vietbridge-demo.local', role: 'company', displayName: 'ファム・ナム (VietBridge Labs)', preferredLanguage: 'ja', onboardingCompleted: true, companyId: 'c3', companyMemberRole: 'owner'},
    ],
    students: [
      {
        userId: 's1',
        fullName: '高橋 未来',
        avatarUrl: '',
        university: '日越IT大学（サンプル）',
        major: 'ベトナム日本IT',
        academicYear: '3年',
        careerGoal: 'Webフロントエンドの開発を経験したいです。ユーザーに伝わるUI改善にも興味があります。',
        bio: '大学の授業でWebアプリを作っています。実務経験はまだありませんが、チーム開発に興味があります。',
        desiredRoles: ['Web開発インターン', 'フロントエンドエンジニア'],
        desiredIndustries: ['web_software', 'ui_ux_design'],
        preferredLocations: ['hanoi', 'remote'],
        preferredWorkModes: ['hybrid', 'online'],
        availableFrom: '2027-01-10',
        durationPreference: '3months',
        weeklyHours: 24,
        scheduleNotes: '月・水・金の午後と土曜に参加可能',
        desiredSalaryMin: 4000000,
        desiredSalaryUnit: 'monthly',
        desiredSalaryCurrency: 'VND',
        portfolioVisibility: 'companies',
        templateUsed: '',
        updatedAt: '2026-12-05T09:00:00Z',
      },
      {
        userId: 's2',
        fullName: 'グエン・ミン・アン',
        avatarUrl: '',
        university: 'ハノイ工科大学（サンプル）',
        major: 'ベトナム日本IT',
        academicYear: '3年',
        careerGoal: 'データを使う仕事に挑戦したいです。SQLとPythonで課題を発見したいです。',
        bio: '授業と個人学習でPythonを勉強しています。可視化レポートの作成が得意です。',
        desiredRoles: ['データ分析インターン'],
        desiredIndustries: ['data_ai'],
        preferredLocations: ['hanoi'],
        preferredWorkModes: ['offline', 'hybrid'],
        availableFrom: '2026-12-20',
        durationPreference: '3months',
        weeklyHours: 28,
        scheduleNotes: '週3〜4日出社可能',
        desiredSalaryMin: null,
        desiredSalaryUnit: 'monthly',
        desiredSalaryCurrency: 'VND',
        portfolioVisibility: 'companies',
        templateUsed: 'data-starter',
        updatedAt: '2026-12-05T09:00:00Z',
      },
      {
        userId: 's3',
        fullName: '佐藤 はるか',
        avatarUrl: '',
        university: '東京情報大学（サンプル）',
        major: 'コンピュータサイエンス',
        academicYear: '3年',
        careerGoal: 'バックエンド開発に参加したいです。堅牢なAPIとDB設計を学びたいです。',
        bio: '課題を最後まで解決することを大切にしています。',
        desiredRoles: ['バックエンドインターン'],
        desiredIndustries: ['web_software', 'cloud_enterprise'],
        preferredLocations: ['hanoi', 'tokyo', 'remote'],
        preferredWorkModes: ['online', 'hybrid'],
        availableFrom: '2027-01-05',
        durationPreference: '6months+',
        weeklyHours: 32,
        scheduleNotes: 'オンライン中心で週32時間参加可能',
        desiredSalaryMin: 4500000,
        desiredSalaryUnit: 'monthly',
        desiredSalaryCurrency: 'VND',
        portfolioVisibility: 'public',
        templateUsed: 'backend-starter',
        updatedAt: '2026-12-05T09:00:00Z',
      },
      {
        userId: 's4',
        fullName: 'レ・クアン・フイ',
        avatarUrl: '',
        university: '日越IT大学（サンプル）',
        major: 'ベトナム日本IT',
        academicYear: '2年',
        careerGoal: 'UI設計とWeb開発を学びたいです。',
        bio: 'まだ経験は少ないですが、学内の制作活動に参加しています。',
        desiredRoles: ['UI/UXインターン'],
        desiredIndustries: ['ui_ux_design', 'web_software'],
        preferredLocations: ['hanoi', 'hcmc'],
        preferredWorkModes: ['hybrid', 'online'],
        availableFrom: '2027-02-01',
        durationPreference: '1-2months',
        weeklyHours: 16,
        scheduleNotes: '授業の空き時間に週16時間ほど参加可能',
        desiredSalaryMin: 3500000,
        desiredSalaryUnit: 'monthly',
        desiredSalaryCurrency: 'VND',
        portfolioVisibility: 'companies',
        templateUsed: 'qa-ui-starter',
        updatedAt: '2026-12-05T09:00:00Z',
      },
      {
        // Task 02 ⑤: a first-year student with no experience yet: declared skills only, no projects.
        userId: 's5',
        fullName: 'ファム・トゥイ・リン',
        avatarUrl: '',
        university: 'ハノイ工科大学（サンプル）',
        major: '情報システム',
        academicYear: '1年',
        careerGoal: 'IT企業の仕事を初めて体験し、自分に合う職種を見つけたいです。',
        bio: 'プログラミングを学び始めたばかりです。実務経験やプロジェクトはまだありません。',
        desiredRoles: ['QA・テストインターン'],
        desiredIndustries: ['web_software'],
        preferredLocations: ['hanoi'],
        preferredWorkModes: ['offline', 'hybrid'],
        availableFrom: '2027-02-15',
        durationPreference: '1-2months',
        weeklyHours: 12,
        scheduleNotes: '授業のない午後に週12時間ほど参加可能',
        desiredSalaryMin: null,
        desiredSalaryUnit: 'monthly',
        desiredSalaryCurrency: 'VND',
        portfolioVisibility: 'companies',
        templateUsed: '',
        updatedAt: '2026-12-05T09:00:00Z',
      },
    ],
    studentSkills: [
      {studentId: 's1', skillId: SKILL_IDS.HTML, selfLevel: 4, practiceMonths: 10, note: ''},
      {studentId: 's1', skillId: SKILL_IDS.CSS, selfLevel: 4, practiceMonths: 10, note: ''},
      {studentId: 's1', skillId: SKILL_IDS.JAVASCRIPT, selfLevel: 3, practiceMonths: 8, note: ''},
      {studentId: 's1', skillId: SKILL_IDS.REACT, selfLevel: 2, practiceMonths: 3, note: ''},
      {studentId: 's1', skillId: SKILL_IDS.GIT, selfLevel: 3, practiceMonths: 6, note: ''},
      {studentId: 's1', skillId: SKILL_IDS.JAPANESE, selfLevel: 3, practiceMonths: 24, note: 'N3'},
      {studentId: 's2', skillId: SKILL_IDS.PYTHON, selfLevel: 4, practiceMonths: 12, note: ''},
      {studentId: 's2', skillId: SKILL_IDS.SQL, selfLevel: 4, practiceMonths: 9, note: ''},
      {studentId: 's2', skillId: SKILL_IDS.DATA_ANALYSIS, selfLevel: 3, practiceMonths: 6, note: ''},
      {studentId: 's2', skillId: SKILL_IDS.GIT, selfLevel: 3, practiceMonths: 6, note: ''},
      {studentId: 's3', skillId: SKILL_IDS.JAVA, selfLevel: 4, practiceMonths: 14, note: ''},
      {studentId: 's3', skillId: SKILL_IDS.SPRING_BOOT, selfLevel: 3, practiceMonths: 6, note: ''},
      {studentId: 's3', skillId: SKILL_IDS.MYSQL, selfLevel: 4, practiceMonths: 10, note: ''},
      {studentId: 's3', skillId: SKILL_IDS.REST_API, selfLevel: 3, practiceMonths: 6, note: ''},
      {studentId: 's4', skillId: SKILL_IDS.FIGMA, selfLevel: 3, practiceMonths: 5, note: ''},
      {studentId: 's4', skillId: SKILL_IDS.HTML, selfLevel: 3, practiceMonths: 6, note: ''},
      {studentId: 's4', skillId: SKILL_IDS.CSS, selfLevel: 3, practiceMonths: 6, note: ''},
      {studentId: 's5', skillId: SKILL_IDS.IT_FUNDAMENTALS, selfLevel: 2, practiceMonths: 3, note: ''},
      {studentId: 's5', skillId: SKILL_IDS.SOFTWARE_TESTING, selfLevel: 1, practiceMonths: 1, note: ''},
      {studentId: 's5', skillId: SKILL_IDS.COMMUNICATION, selfLevel: 3, practiceMonths: 0, note: ''},
      {studentId: 's5', skillId: SKILL_IDS.JAPANESE, selfLevel: 2, practiceMonths: 12, note: 'N4'},
    ],
    projects: [
      {
        id: 'p1',
        studentId: 's1',
        title: '学内イベント管理サイト',
        summary: '大学サークルのイベント告知・参加登録を効率化するWebサイト',
        description: 'イベントの登録と参加申請を管理するWebサイトを授業で制作しました。レスポンシブ対応と入力バリデーションを実装しました。',
        role: '画面設計とフロントエンド開発',
        teamSize: 3,
        periodLabel: '2026-09 〜 2026-11',
        personalContribution: 'トップページ、検索フィルター、参加フォームのUIとJavaScript処理を100%担当。',
        impactOrOutcome: '学内テストで30名の学生が利用し、登録時間を従来の半分に短縮。',
        technologies: 'React, TypeScript, Firebase Authentication',
        githubUrl: 'https://github.com/example/campus-event-portal',
        demoUrl: 'https://campus-event-demo.example.com',
        videoUrl: '',
        coverImageUrl: '',
        galleryUrls: [],
        attachments: [{title: '設計資料（画面遷移図・ER図）', url: 'https://example.com/demo/event-site-design.pdf'}],
        isFeatured: true,
        skillIds: [SKILL_IDS.HTML, SKILL_IDS.CSS, SKILL_IDS.JAVASCRIPT, SKILL_IDS.GIT],
        createdAt: '2026-11-01T10:00:00Z',
        updatedAt: '2026-11-20T10:00:00Z',
      },
      {
        id: 'p2',
        studentId: 's2',
        title: '売上データ分析',
        summary: 'PythonとSQLで小売売上データを分析し傾向を可視化',
        description: 'サンプルデータを使い、販売傾向をグラフに整理しました。',
        role: 'データ整理と分析',
        teamSize: 1,
        periodLabel: '2026-10',
        personalContribution: 'SQLによる集計クエリ設計とPythonによる可視化レポート作成。',
        impactOrOutcome: '在庫回転率の改善ポイントを3点提案。',
        technologies: 'Python, pandas, Matplotlib',
        githubUrl: 'https://github.com/example/sales-insights',
        demoUrl: '',
        videoUrl: '',
        coverImageUrl: '',
        galleryUrls: [],
        attachments: [],
        isFeatured: true,
        skillIds: [SKILL_IDS.PYTHON, SKILL_IDS.SQL, SKILL_IDS.DATA_ANALYSIS],
        createdAt: '2026-10-15T10:00:00Z',
        updatedAt: '2026-11-05T10:00:00Z',
      },
      {
        id: 'p3',
        studentId: 's3',
        title: '図書貸出システム',
        summary: 'Spring Boot + MySQLによる蔵書検索・貸出API',
        description: '本の検索と貸出記録を管理するアプリを作りました。',
        role: 'APIとデータベース設計',
        teamSize: 2,
        periodLabel: '2026-08 〜 2026-10',
        personalContribution: 'テーブル設計、トランザクション制御、REST APIエンドポイント実装。',
        impactOrOutcome: '単体テスト網羅率85%を達成。',
        technologies: 'Java, JUnit 5, GitHub Actions',
        githubUrl: 'https://github.com/example/library-api',
        demoUrl: '',
        videoUrl: '',
        coverImageUrl: '',
        galleryUrls: [],
        attachments: [],
        isFeatured: true,
        skillIds: [SKILL_IDS.JAVA, SKILL_IDS.SPRING_BOOT, SKILL_IDS.MYSQL, SKILL_IDS.REST_API],
        createdAt: '2026-10-01T10:00:00Z',
        updatedAt: '2026-11-01T10:00:00Z',
      },
      {
        id: 'p4',
        studentId: 's4',
        title: '学習スケジュールUI',
        summary: '学生向けの週間学習プランナーUIプロトタイプ',
        description: '勉強時間を整理するアプリの画面案を制作しました。',
        role: 'UIデザイン',
        teamSize: 1,
        periodLabel: '2026-11',
        personalContribution: 'ユーザーインタビュー5件をもとにFigmaで画面遷移を設計。',
        impactOrOutcome: '学内デザイン発表会で好評を獲得。',
        technologies: 'Figma, HTML, CSS',
        githubUrl: '',
        demoUrl: 'https://figma-proto.example.com/study-ui',
        videoUrl: '',
        coverImageUrl: '',
        galleryUrls: [],
        attachments: [],
        isFeatured: true,
        skillIds: [SKILL_IDS.FIGMA, SKILL_IDS.UI_UX, SKILL_IDS.HTML, SKILL_IDS.CSS],
        createdAt: '2026-11-10T10:00:00Z',
        updatedAt: '2026-11-15T10:00:00Z',
      },
    ],
    achievements: [
      {
        id: 'a1',
        studentId: 's1',
        title: '学内ハッカソン 優秀UI賞',
        category: 'hackathon',
        issuer: '日越IT大学 情報学部',
        achievedAt: '2026-10',
        description: '48時間ハッカソンで3人チームのフロントエンドと発表を担当し、UIの分かりやすさで受賞。',
        evidenceUrl: 'https://example.com/hackathon-award',
        skillIds: [SKILL_IDS.HTML, SKILL_IDS.CSS, SKILL_IDS.COMMUNICATION, SKILL_IDS.TEAMWORK],
        createdAt: '2026-10-20T09:00:00Z',
        updatedAt: '2026-10-20T09:00:00Z',
      },
      {
        id: 'a2',
        studentId: 's2',
        title: 'SQLデータ分析演習 修了評価A+',
        category: 'coursework',
        issuer: 'ハノイ工科大学',
        achievedAt: '2026-09',
        description: '複雑な結合・集計クエリ課題で上位5%の評価を獲得。',
        evidenceUrl: '',
        skillIds: [SKILL_IDS.SQL, SKILL_IDS.DATA_ANALYSIS],
        createdAt: '2026-09-30T09:00:00Z',
        updatedAt: '2026-09-30T09:00:00Z',
      },
    ],
    companies: [
      {
        id: 'c1',
        name: 'さくらテック株式会社（サンプル）',
        logoUrl: '',
        industry: 'web_software',
        sizeBand: '51-100',
        location: 'hanoi',
        address: 'ハノイ市カウザイ区ズイタン通り（サンプル住所）',
        websiteUrl: 'https://sakura-tech.example.com',
        description: '日越の企業向けにWebアプリや業務改善ツールを開発するプロダクトチームです。学生の学習成果を重視しています。',
        workEnvironment: 'メンター制度あり・週1回のコードレビュー・日本語とベトナム語のバイリンガル環境',
        cultureTags: ['メンター伴走', 'バイリンガル環境', '未経験歓迎'],
        products: '中小企業向けの勤怠・シフト管理Webアプリ「SakuraShift」（サンプル）、日越企業向け社内ポータルの受託開発',
        businessContent: 'React と TypeScript による画面開発、既存機能のUI改善、テストケースの作成とコードレビュー対応',
        mentorSystem: '現役エンジニアが1名ずつメンターとして伴走します。週1回の1on1と、プルリクエストごとのコードレビューを行います。',
        selectionSteps: ['書類選考（ポートフォリオ確認）', 'カジュアル面談（オンライン30分）', '技術面接', '内定・受け入れ'],
        contactMethod: '本サービスのメッセージ機能からご連絡ください（平日 10:00〜18:00、ベトナム時間）。',
        contactPerson: '鈴木 健太',
        contactEmail: 'hr@sakura-demo.local',
        updatedAt: '2026-12-01T09:00:00Z',
      },
      {
        id: 'c2',
        name: 'みらいシステムズ株式会社（サンプル）',
        logoUrl: '',
        industry: 'data_ai',
        sizeBand: '101-300',
        location: 'hanoi',
        address: 'ハノイ市ドンダー区（サンプル住所）',
        websiteUrl: 'https://mirai-systems.example.com',
        description: 'データ活用基盤とエンタープライズシステムの設計・開発を手掛ける企業です。',
        workEnvironment: '実践データを使ったペア分析・丁寧なドキュメント文化',
        cultureTags: ['データ駆動', 'ペアワーク', '明確な評価基準'],
        products: '製造業向けデータ分析基盤「Mirai Insight」（サンプル）、物流企業向け在庫管理システム',
        businessContent: 'SQL によるデータ抽出・集計、ダッシュボード作成、分析結果のレポート作成',
        mentorSystem: 'データアナリストとペアで業務を担当し、毎週のレビュー会でフィードバックします。',
        selectionSteps: ['書類選考', '課題提出（簡単なデータ分析）', '面接（1回）', '内定'],
        contactMethod: '応募またはスカウト承諾後、本サービスのメッセージでご質問を受け付けています。',
        contactPerson: 'トラン・リン',
        contactEmail: 'hr@mirai-demo.local',
        updatedAt: '2026-12-01T09:00:00Z',
      },
      {
        id: 'c3',
        name: 'VietBridge Labs（サンプル）',
        logoUrl: '',
        industry: 'ui_ux_design',
        sizeBand: '11-50',
        location: 'remote',
        address: '',
        websiteUrl: 'https://vietbridge.example.com',
        description: 'フルリモートでモダンWebサービスとUI/UXデザインを提供する開発スタジオです。',
        workEnvironment: 'フルリモート・非同期コミュニケーション重視・柔軟なシフト',
        cultureTags: ['フルリモート', 'デザイン重視', 'フレックス'],
        products: '',
        businessContent: 'Figma を用いた画面設計と、デザインに基づくフロントエンド実装の改善',
        mentorSystem: '',
        selectionSteps: [],
        contactMethod: '',
        contactPerson: 'ファム・ナム',
        contactEmail: 'hr@vietbridge-demo.local',
        updatedAt: '2026-12-01T09:00:00Z',
      },
    ],
    internships: [
      {
        id: 'j1',
        companyId: 'c1',
        title: 'Web開発インターン',
        industry: 'web_software',
        description: 'Webアプリの画面作成や改善を体験します。社員と一緒に小さな機能を作ります。',
        responsibilities: '既存画面のレスポンシブ改善、React/JSコンポーネントの実装、UI動作確認。',
        evaluationCriteria: '自分の担当部分を説明できること。学ぶ意欲があること。',
        experienceRequirement: 'project',
        workMode: 'hybrid',
        location: 'hanoi',
        duration: '3months',
        weeklyHoursMin: 16,
        weeklyHoursMax: 32,
        scheduleNotes: '授業時間に合わせて週16〜32時間で調整可能',
        benefits: 'メンターによる1on1フィードバック、交通費補助、実践コードレビュー',
        salaryType: 'monthly',
        salaryMin: 4000000,
        salaryMax: null,
        salaryCurrency: 'VND',
        allowanceInfo: 'スキル・稼働時間に応じて増額あり',
        applicationDeadline: '2027-02-15',
        presentationDate: '2027-01-08T06:00:00Z',
        presentationLocation: 'ハノイ市・社内会議室（サンプル）',
        status: 'published',
        skills: [
          {skillId: SKILL_IDS.HTML, importance: 'required', minLevel: 2},
          {skillId: SKILL_IDS.CSS, importance: 'required', minLevel: 2},
          {skillId: SKILL_IDS.JAVASCRIPT, importance: 'required', minLevel: 2},
          {skillId: SKILL_IDS.GIT, importance: 'preferred', minLevel: 1},
          {skillId: SKILL_IDS.REACT, importance: 'preferred', minLevel: 1},
        ],
        createdAt: '2026-12-01T09:00:00Z',
        updatedAt: '2026-12-05T09:00:00Z',
      },
      {
        id: 'j2',
        companyId: 'c1',
        title: 'ソフトウェアテスト実習',
        industry: 'qa_testing',
        description: 'テストケースを作り、アプリの動作を確認します。実務経験がなくても基礎から学べます。',
        responsibilities: 'Web画面のテスト仕様書作成、不具合報告、自動化テスト補助。',
        evaluationCriteria: '問題を見つけた理由を説明できること。',
        experienceRequirement: 'none',
        workMode: 'online',
        location: 'remote',
        duration: '1-2months',
        weeklyHoursMin: 12,
        weeklyHoursMax: 24,
        scheduleNotes: '完全オンライン・週12時間から相談可',
        benefits: 'QAエンジニアによるレビュー、修了証明書発行',
        salaryType: 'monthly',
        salaryMin: 3000000,
        salaryMax: null,
        salaryCurrency: 'VND',
        allowanceInfo: '',
        applicationDeadline: '2027-02-28',
        presentationDate: '',
        presentationLocation: '',
        status: 'published',
        skills: [
          {skillId: SKILL_IDS.IT_FUNDAMENTALS, importance: 'required', minLevel: 1},
          {skillId: SKILL_IDS.TEAMWORK, importance: 'required', minLevel: 1},
          {skillId: SKILL_IDS.SOFTWARE_TESTING, importance: 'preferred', minLevel: 1},
        ],
        createdAt: '2026-12-01T09:00:00Z',
        updatedAt: '2026-12-04T09:00:00Z',
      },
      {
        id: 'j3',
        companyId: 'c2',
        title: 'データ分析インターン',
        industry: 'data_ai',
        description: '簡単なデータの整理、集計、レポート作成を体験します。',
        responsibilities: 'SQLを用いたデータ抽出、Pythonでの前処理・可視化ダッシュボード試作。',
        evaluationCriteria: 'データに興味があり、調べながら学べること。',
        experienceRequirement: 'coursework',
        workMode: 'offline',
        location: 'hanoi',
        duration: '3months',
        weeklyHoursMin: 20,
        weeklyHoursMax: 32,
        scheduleNotes: '週3日以上の対面参加',
        benefits: '実データセットでの分析指導、定期フィードバック',
        salaryType: 'monthly',
        salaryMin: 4500000,
        salaryMax: null,
        salaryCurrency: 'VND',
        allowanceInfo: '',
        applicationDeadline: '2027-01-31',
        presentationDate: '2027-01-20T02:00:00Z',
        presentationLocation: 'ハノイ市・展示スペース（サンプル）',
        status: 'published',
        skills: [
          {skillId: SKILL_IDS.PYTHON, importance: 'required', minLevel: 2},
          {skillId: SKILL_IDS.SQL, importance: 'required', minLevel: 2},
          {skillId: SKILL_IDS.DATA_ANALYSIS, importance: 'preferred', minLevel: 2},
        ],
        createdAt: '2026-12-02T09:00:00Z',
        updatedAt: '2026-12-05T09:00:00Z',
      },
      {
        id: 'j4',
        companyId: 'c2',
        title: 'バックエンドJava・API開発インターン',
        industry: 'cloud_enterprise',
        description: 'JavaとSpring Bootを使った業務API開発に参加します。',
        responsibilities: 'REST APIの実装補助、SQLチューニング、単体テスト記述。',
        evaluationCriteria: 'データベース基礎とエラー調査への主体性。',
        experienceRequirement: 'project',
        workMode: 'hybrid',
        location: 'hanoi',
        duration: '6months+',
        weeklyHoursMin: 24,
        weeklyHoursMax: 40,
        scheduleNotes: '長期インターン歓迎',
        benefits: '正社員登用ルート・技術勉強会参加',
        salaryType: 'monthly',
        salaryMin: 5500000,
        salaryMax: null,
        salaryCurrency: 'VND',
        allowanceInfo: '',
        applicationDeadline: '2027-03-10',
        presentationDate: '',
        presentationLocation: '',
        status: 'published',
        skills: [
          {skillId: SKILL_IDS.JAVA, importance: 'required', minLevel: 3},
          {skillId: SKILL_IDS.REST_API, importance: 'required', minLevel: 2},
          {skillId: SKILL_IDS.SQL, importance: 'preferred', minLevel: 2},
          {skillId: SKILL_IDS.SPRING_BOOT, importance: 'preferred', minLevel: 2},
        ],
        createdAt: '2026-12-02T09:00:00Z',
        updatedAt: '2026-12-03T09:00:00Z',
      },
      {
        id: 'j5',
        companyId: 'c3',
        title: 'UI/UX・フロントエンド改善インターン',
        industry: 'ui_ux_design',
        description: 'Figmaでの画面設計からReact/TypeScriptでの実装までを一気通貫で体験します。',
        responsibilities: 'デザインシステム整備、ユーザー課題の発見、Reactコンポーネント実装。',
        evaluationCriteria: 'ユーザー目線での提案力とプロトタイピング実績。',
        experienceRequirement: 'project',
        workMode: 'online',
        location: 'remote',
        duration: '3months',
        weeklyHoursMin: 16,
        weeklyHoursMax: 28,
        scheduleNotes: 'フルリモート・非同期中心',
        benefits: 'シニアデザイナーとのレビュー・ポートフォリオ添削',
        salaryType: 'monthly',
        salaryMin: 4200000,
        salaryMax: null,
        salaryCurrency: 'VND',
        allowanceInfo: '',
        applicationDeadline: '2027-02-20',
        presentationDate: '',
        presentationLocation: '',
        status: 'published',
        skills: [
          {skillId: SKILL_IDS.FIGMA, importance: 'required', minLevel: 2},
          {skillId: SKILL_IDS.HTML, importance: 'required', minLevel: 2},
          {skillId: SKILL_IDS.CSS, importance: 'required', minLevel: 2},
          {skillId: SKILL_IDS.REACT, importance: 'preferred', minLevel: 1},
          {skillId: SKILL_IDS.TYPESCRIPT, importance: 'preferred', minLevel: 1},
        ],
        createdAt: '2026-12-03T09:00:00Z',
        updatedAt: '2026-12-06T09:00:00Z',
      },
    ],
    savedInternships: [{studentId: 's1', internshipId: 'j1'}],
    applications: [
      {
        id: 'app1',
        studentId: 's1',
        internshipId: 'j2',
        companyId: 'c1',
        selectedProjectIds: ['p1'],
        coverMessage: '学内イベント管理サイトでのUI確認経験を活かし、ユーザー視点でテスト業務に貢献したいです。',
        status: 'reviewing',
        interviewAt: '',
        interviewLocation: '',
        nextStepNote: '担当者にてポートフォリオを確認中です（3営業日以内にご連絡予定）。',
        companyFeedback: '画面設計の丁寧さが伝わりました。',
        createdAt: '2026-12-05T10:00:00Z',
        updatedAt: '2026-12-06T10:00:00Z',
      },
    ],
    scouts: [
      {
        id: 'i1',
        companyId: 'c1',
        studentId: 's2',
        internshipId: 'j1',
        selectionReason: '売上データ分析での整理力と説明力が高く評価されました。',
        message: 'プロジェクトを拝見しました。まずはオンラインでお話ししませんか。',
        status: 'pending',
        responseMessage: '',
        createdAt: '2026-11-07T10:00:00Z',
        updatedAt: '2026-11-07T10:00:00Z',
      },
      {
        id: 'i2',
        companyId: 'c1',
        studentId: 's1',
        internshipId: 'j1',
        selectionReason: 'HTML/CSS/JavaScriptの実績プロジェクトとハッカソン受賞経験が募集条件と高く一致しています。',
        message: '学内イベント管理サイトの完成度を拝見しました。Web開発インターンについてカジュアル面談しませんか？',
        status: 'pending',
        responseMessage: '',
        createdAt: '2026-12-07T09:00:00Z',
        updatedAt: '2026-12-07T09:00:00Z',
      },
    ],
    conversations: [
      {
        id: 'conv1',
        studentId: 's1',
        companyId: 'c1',
        internshipId: 'j2',
        applicationId: 'app1',
        scoutId: null,
        createdAt: '2026-12-05T10:00:00Z',
        updatedAt: '2026-12-07T09:30:00Z',
      },
    ],
    messages: [
      {
        id: 'msg1',
        conversationId: 'conv1',
        senderUserId: 'u_c1',
        senderRole: 'company',
        body: '高橋さん、ご応募とポートフォリオありがとうございます！学内イベントサイトの工夫点について、もしよろしければ面談でお伺いしたいです。',
        readAt: null,
        createdAt: '2026-12-07T09:30:00Z',
      },
    ],
    notifications: [
      {
        id: 'n1',
        recipientUserId: 's1',
        kind: 'scout',
        titleKey: 'notif.scout_received',
        params: {
          companyName: 'さくらテック株式会社（サンプル）',
          internshipTitle: 'Web開発インターン',
          scoutId: 'i2',
          internshipId: 'j1',
        },
        linkPath: '/invitations/i2',
        isRead: false,
        createdAt: '2026-12-07T09:00:00Z',
      },
      {
        id: 'n2',
        recipientUserId: 's1',
        kind: 'message',
        titleKey: 'notif.message_received',
        params: {
          senderName: 'さくらテック株式会社（サンプル）',
          conversationId: 'conv1',
          internshipTitle: 'ソフトウェアテスト実習',
        },
        linkPath: '/messages?thread=conv1',
        isRead: false,
        createdAt: '2026-12-07T09:30:00Z',
      },
      {
        id: 'n3',
        recipientUserId: 'u_c1',
        kind: 'application',
        titleKey: 'notif.application_received',
        params: {
          internshipTitle: 'ソフトウェアテスト実習',
          studentName: '高橋 未来',
          applicationId: 'app1',
          internshipId: 'j2',
        },
        linkPath: '/company/applications?id=app1',
        isRead: false,
        createdAt: '2026-12-05T10:00:00Z',
      },
    ],
    tasks: [
      {
        id: 't1',
        companyId: 'c2',
        studentId: 's3',
        internshipId: 'j3',
        title: '短い設計課題',
        description: '自分が作ったシステムの改善案を3つ考えてください。',
        resourceUrl: '',
        dueAt: '2027-02-26T10:00:00Z',
        evaluationCriteria: '改善案が具体的か、優先順位の理由が説明されているか、実現方法が分かりやすいか',
        submission: '',
        submissionUrl: '',
        status: 'waiting',
        feedback: '',
        createdAt: '2026-11-07T10:00:00Z',
        submittedAt: null,
      },
    ],
    evaluations: [
      {
        id: 'e1',
        companyId: 'c1',
        studentId: 's2',
        internshipId: 'j1',
        practicalSkill: 3,
        problemSolving: 4,
        learningDrive: 4,
        communication: 3,
        comment: '分析の進め方を分かりやすく説明していました。',
        updatedAt: '2026-11-06T09:00:00Z',
      },
    ],
  };
}

function isValidSandboxDb(value: unknown): value is SandboxDatabase {
  if (!value || typeof value !== 'object') return false;
  const db = value as Partial<SandboxDatabase>;
  return (
    Array.isArray(db.accounts) &&
    Array.isArray(db.students) &&
    Array.isArray(db.studentSkills) &&
    Array.isArray(db.projects) &&
    Array.isArray(db.achievements) &&
    Array.isArray(db.companies) &&
    Array.isArray(db.internships) &&
    Array.isArray(db.applications) &&
    Array.isArray(db.scouts) &&
    Array.isArray(db.conversations) &&
    Array.isArray(db.messages) &&
    Array.isArray(db.notifications) &&
    Array.isArray(db.tasks) &&
    Array.isArray(db.evaluations)
  );
}

/**
 * Fills fields added after a sandbox snapshot was persisted (D9 galleryUrls, avatar/logo,
 * conversation listing). Mirrors the hardening migration: legacy conversations get their
 * listing from the application/scout link (else the pair's latest application or accepted
 * scout), and empty conversations without a messaging connection are removed.
 */
/**
 * 20261222000100 fields missing from browser data saved by an older version: demo rows (same id
 * as a seed row) take the seed value, other rows the column default.
 */
function backfillFields<T extends object>(rows: T[], seedRows: T[], idOf: (row: T) => string, defaults: Partial<T>): void {
  for (const row of rows) {
    const stored = row as Record<string, unknown>;
    const seedRow = seedRows.find(x => idOf(x) === idOf(row)) as Record<string, unknown> | undefined;
    for (const [key, fallback] of Object.entries(defaults)) {
      if (stored[key] === undefined) stored[key] = seedRow && seedRow[key] !== undefined ? seedRow[key] : fallback;
    }
  }
}

function upgradeSandboxDb(db: SandboxDatabase): SandboxDatabase {
  if (!Array.isArray(db.savedInternships)) db.savedInternships = [];
  for (const p of db.projects) {
    if (!Array.isArray(p.galleryUrls)) p.galleryUrls = [];
    if (typeof p.technologies !== 'string') p.technologies = '';
  }
  for (const s of db.students) {
    if (typeof s.avatarUrl !== 'string') s.avatarUrl = '';
  }
  for (const c of db.companies) {
    if (typeof c.logoUrl !== 'string') c.logoUrl = '';
    if (typeof c.address !== 'string') c.address = '';
  }
  const seed = createSandboxSeed();
  for (const j of db.internships) {
    // A demo listing saved before pay had its own field keeps the amount only in the free text.
    const seedListing = seed.internships.find(x => x.id === j.id);
    if (j.salaryType === undefined && seedListing && /^月額 [\d,]+ VND/.test(j.allowanceInfo || '')) {
      j.allowanceInfo = seedListing.allowanceInfo;
    }
  }
  backfillFields(db.students, seed.students, s => s.userId, {...EMPTY_DESIRED_SALARY});
  backfillFields(db.projects, seed.projects, p => p.id, {attachments: []});
  backfillFields(db.companies, seed.companies, c => c.id, {
    products: '',
    businessContent: '',
    mentorSystem: '',
    selectionSteps: [],
    contactMethod: '',
  });
  backfillFields(db.internships, seed.internships, j => j.id, {...UNDISCLOSED_SALARY});
  backfillFields(db.scouts, seed.scouts, x => x.id, {responseMessage: ''});
  backfillFields(db.tasks, seed.tasks, x => x.id, {dueAt: '', evaluationCriteria: '', submissionUrl: ''});
  for (const c of db.conversations as Array<StoredConversation & {unreadCount?: number}>) {
    delete c.unreadCount;
    if (c.internshipId === undefined) {
      const latest = <T extends {createdAt: string}>(rows: T[]) =>
        rows.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
      c.internshipId =
        db.applications.find(a => a.id === c.applicationId)?.internshipId ||
        db.scouts.find(s => s.id === c.scoutId)?.internshipId ||
        latest(db.applications.filter(a => a.studentId === c.studentId && a.companyId === c.companyId))
          ?.internshipId ||
        latest(
          db.scouts.filter(
            s => s.studentId === c.studentId && s.companyId === c.companyId && s.status === 'accepted',
          ),
        )?.internshipId ||
        null;
    }
  }
  db.conversations = db.conversations.filter(
    c =>
      db.messages.some(m => m.conversationId === c.id) ||
      hasMessagingConnection(db, c.studentId, c.companyId, c.internshipId),
  );
  return db;
}

function companyMemberIds(db: SandboxDatabase, companyId: string): string[] {
  return db.accounts.filter(a => a.role === 'company' && a.companyId === companyId).map(a => a.id);
}

function studentDisplayName(db: SandboxDatabase, studentId: string): string {
  return (
    db.students.find(s => s.userId === studentId)?.fullName ||
    db.accounts.find(a => a.id === studentId)?.displayName ||
    ''
  );
}

/** D3: the student has an application, scout, practical task or saved row for the listing. */
function studentHasInternshipHistory(db: SandboxDatabase, studentId: string, internshipId: string): boolean {
  return (
    db.applications.some(a => a.studentId === studentId && a.internshipId === internshipId) ||
    db.scouts.some(s => s.studentId === studentId && s.internshipId === internshipId) ||
    db.tasks.some(t => t.studentId === studentId && t.internshipId === internshipId) ||
    db.savedInternships.some(s => s.studentId === studentId && s.internshipId === internshipId)
  );
}

/** Mirrors has_student_company_connection: any application or scout between the pair. */
function hasStudentCompanyConnection(db: SandboxDatabase, studentId: string, companyId: string): boolean {
  return (
    db.applications.some(a => a.studentId === studentId && a.companyId === companyId) ||
    db.scouts.some(s => s.studentId === studentId && s.companyId === companyId)
  );
}

/**
 * Mirrors public.has_messaging_connection (Task 13 ⑥ / Task 14 ①): an application by the
 * student to the company's listing, or an ACCEPTED scout for it. internshipId null (legacy
 * conversation) accepts any listing of the company.
 */
function hasMessagingConnection(
  db: SandboxDatabase,
  studentId: string,
  companyId: string,
  internshipId: string | null,
): boolean {
  return (
    db.applications.some(
      a =>
        a.studentId === studentId &&
        a.companyId === companyId &&
        (internshipId === null || a.internshipId === internshipId),
    ) ||
    db.scouts.some(
      s =>
        s.studentId === studentId &&
        s.companyId === companyId &&
        s.status === 'accepted' &&
        (internshipId === null || s.internshipId === internshipId),
    )
  );
}

/**
 * Mirrors the conversation insert trigger + `on conflict (student_id, company_id, internship_id)`
 * of the application / scout triggers: returns the listing's conversation, creating it when the
 * pair is connected; links the application / accepted scout when given and not yet linked.
 */
function upsertListingConversation(
  db: SandboxDatabase,
  input: {studentId: string; companyId: string; internshipId: string; applicationId?: string; scoutId?: string},
  now: string,
): StoredConversation {
  const existing = db.conversations.find(
    c =>
      c.studentId === input.studentId &&
      c.companyId === input.companyId &&
      c.internshipId === input.internshipId,
  );
  if (existing) {
    if (input.applicationId && !existing.applicationId) existing.applicationId = input.applicationId;
    if (input.scoutId && !existing.scoutId) existing.scoutId = input.scoutId;
    existing.updatedAt = now;
    return existing;
  }
  const latest = <T extends {createdAt: string}>(rows: T[]) =>
    rows.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  const conv: StoredConversation = {
    id: `conv_${crypto.randomUUID()}`,
    studentId: input.studentId,
    companyId: input.companyId,
    internshipId: input.internshipId,
    applicationId:
      input.applicationId ||
      latest(db.applications.filter(a => a.studentId === input.studentId && a.internshipId === input.internshipId))
        ?.id ||
      null,
    scoutId:
      input.scoutId ||
      latest(
        db.scouts.filter(
          s =>
            s.studentId === input.studentId &&
            s.companyId === input.companyId &&
            s.internshipId === input.internshipId &&
            s.status === 'accepted',
        ),
      )?.id ||
      null,
    createdAt: now,
    updatedAt: now,
  };
  db.conversations.push(conv);
  return conv;
}

/** Mirrors RLS internships_select_visible (D3). */
function canSeeInternship(db: SandboxDatabase, actor: SandboxAccount | undefined, item: InternshipModel): boolean {
  if (item.status === 'published') return true;
  if (!actor) return false;
  if (actor.role === 'company') return actor.companyId === item.companyId;
  return studentHasInternshipHistory(db, actor.id, item.id);
}

const ACTIVE_APPLICATION_STATUSES = ['submitted', 'reviewing', 'interview', 'accepted'];

export class LocalSandboxBackend implements BackendClient {
  readonly mode = 'demo' as const;
  private corruptWarning = false;

  hasCorruptWarning(): boolean {
    return this.corruptWarning;
  }

  private loadState(): {db: SandboxDatabase; warning: boolean} {
    // Check legacy Phase 1 key only to detect explicit corruption tests without modifying corrupt storage.
    const legacyRaw = readStorage(STORE);
    if (legacyRaw) {
      try {
        JSON.parse(legacyRaw);
      } catch {
        this.corruptWarning = true;
        return {db: createSandboxSeed(), warning: true};
      }
    }

    const raw = readStorage(SANDBOX_STORE);
    if (!raw) {
      this.corruptWarning = false;
      return {db: createSandboxSeed(), warning: false};
    }
    try {
      const parsed = JSON.parse(raw);
      if (!isValidSandboxDb(parsed)) throw new Error('Invalid sandbox database');
      this.corruptWarning = false;
      return {db: upgradeSandboxDb(parsed), warning: false};
    } catch {
      this.corruptWarning = true;
      return {db: createSandboxSeed(), warning: true};
    }
  }

  private saveState(next: SandboxDatabase, allowReset = false): void {
    const current = this.loadState();
    if (current.warning && !allowReset) {
      throw new ServiceError('validation', 'Corrupt local data preserved; reset required');
    }
    if (!writeStorage(SANDBOX_STORE, JSON.stringify(next))) {
      throw new ServiceError('unknown', 'Failed to persist to localStorage');
    }
    this.corruptWarning = false;
  }

  private toSessionUser(account: SandboxAccount): AuthSessionUser {
    return {
      id: account.id,
      email: account.email,
      role: account.role,
      displayName: account.displayName,
      preferredLanguage: account.preferredLanguage,
      onboardingCompleted: account.onboardingCompleted,
      companyId: account.companyId,
      companyMemberRole: account.companyMemberRole,
      isDemoSandbox: true,
    };
  }

  private currentAccountId(): string | null {
    const authToken = readStorage(SANDBOX_AUTH);
    if (authToken) return authToken;
    // Support Phase 1 test cookie AUTH_STORE === 'gakusei' when present
    if (readStorage(AUTH_STORE) === 'gakusei') {
      try {
        const legacySession = JSON.parse(readStorage(SESSION) || '{}');
        if (typeof legacySession?.studentId === 'string') return legacySession.studentId;
      } catch {
        /* ignore */
      }
      return 's1';
    }
    return null;
  }

  private requireAccount(db: SandboxDatabase): SandboxAccount {
    const id = this.currentAccountId();
    if (!id) throw new ServiceError('unauthenticated', 'Not authenticated');
    const acc = db.accounts.find(a => a.id === id);
    if (!acc) throw new ServiceError('unauthenticated', 'Session account not found');
    return acc;
  }

  async bootstrapSession(): Promise<AuthSessionUser | null> {
    const {db} = this.loadState();
    const id = this.currentAccountId();
    if (!id) return null;
    const acc = db.accounts.find(a => a.id === id);
    return acc ? this.toSessionUser(acc) : null;
  }

  async login(input: LoginInput): Promise<AuthSessionUser> {
    const {db} = this.loadState();
    const ident = input.identifier.trim().toLowerCase();
    // Email matches win over username matches so a registered account is never shadowed by a seeded username.
    const account =
      db.accounts.find(a => a.email.toLowerCase() === ident) ||
      db.accounts.find(a => a.username.toLowerCase() === ident);
    if (!account || !(await verifyDemoPassword(account, input.password))) {
      throw new ServiceError('unauthenticated', 'Invalid demo credentials');
    }
    if (!writeStorage(SANDBOX_AUTH, account.id)) {
      throw new ServiceError('unknown', 'Cannot write session storage');
    }
    if (account.role === 'student') {
      writeStorage(AUTH_STORE, 'gakusei');
      writeStorage(SESSION, JSON.stringify({studentId: account.id}));
    } else {
      try {
        localStorage.removeItem(AUTH_STORE);
      } catch {
        /* ignore */
      }
    }
    return this.toSessionUser(account);
  }

  async register(input: RegisterInput): Promise<RegisterResult> {
    const {db} = this.loadState();
    const email = input.email.trim().toLowerCase();
    const displayName = input.displayName.trim();
    if (!email || !displayName || input.password.length < 4) {
      throw new ServiceError('validation', 'Invalid registration fields');
    }
    if (db.accounts.some(a => a.email.toLowerCase() === email)) {
      throw new ServiceError('conflict', 'Email already exists');
    }
    const now = new Date().toISOString();
    const userId = `u_${crypto.randomUUID()}`;
    const baseUsername = email.split('@')[0] || 'user';
    let username = baseUsername;
    for (let n = 2; db.accounts.some(a => a.username.toLowerCase() === username.toLowerCase()); n += 1) {
      username = `${baseUsername}${n}`;
    }
    const passwordSalt = toHex(crypto.getRandomValues(new Uint8Array(16)));
    const passwordHash = await hashDemoPassword(passwordSalt, input.password);

    let companyId: string | undefined;
    if (input.role === 'company') {
      companyId = `c_${crypto.randomUUID()}`;
      db.companies.push({
        id: companyId,
        name: input.companyName?.trim() || displayName,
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
        contactPerson: displayName,
        contactEmail: email,
        updatedAt: now,
      });
    } else {
      db.students.push({
        userId,
        fullName: displayName,
        avatarUrl: '',
        university: '',
        major: '',
        academicYear: '',
        careerGoal: '',
        bio: '',
        desiredRoles: [],
        desiredIndustries: [],
        preferredLocations: [],
        preferredWorkModes: [],
        availableFrom: '',
        durationPreference: '',
        weeklyHours: null,
        scheduleNotes: '',
        ...EMPTY_DESIRED_SALARY,
        portfolioVisibility: 'companies',
        templateUsed: '',
        updatedAt: now,
      });
    }

    const account: SandboxAccount = {
      id: userId,
      username,
      email,
      role: input.role,
      displayName,
      preferredLanguage: input.language,
      onboardingCompleted: false,
      companyId,
      companyMemberRole: input.role === 'company' ? 'owner' : undefined,
      passwordSalt,
      passwordHash,
    };
    // Do NOT store plaintext passwords anywhere in localStorage (only the salted hash above).
    db.accounts.push(account);
    this.saveState(db);
    writeStorage(SANDBOX_AUTH, account.id);
    if (account.role === 'student') {
      writeStorage(SESSION, JSON.stringify({studentId: account.id}));
    }
    return {user: this.toSessionUser(account), needsEmailConfirmation: false};
  }

  async logout(): Promise<void> {
    try {
      localStorage.removeItem(SANDBOX_AUTH);
      localStorage.removeItem(AUTH_STORE);
    } catch {
      /* ignore */
    }
  }

  async updatePreferences(input: {
    preferredLanguage?: AppLanguage;
    onboardingCompleted?: boolean;
  }): Promise<AuthSessionUser> {
    const {db} = this.loadState();
    const acc = this.requireAccount(db);
    if (input.preferredLanguage) {
      acc.preferredLanguage = input.preferredLanguage;
      writeStorage(LANG_STORE, input.preferredLanguage);
    }
    if (typeof input.onboardingCompleted === 'boolean') {
      acc.onboardingCompleted = input.onboardingCompleted;
    }
    this.saveState(db);
    return this.toSessionUser(acc);
  }

  async resetDemoData(): Promise<void> {
    const fresh = createSandboxSeed();
    this.saveState(fresh, true);
    try {
      localStorage.removeItem(STORE);
    } catch {
      /* ignore */
    }
    writeStorage(SANDBOX_AUTH, 's1');
    writeStorage(AUTH_STORE, 'gakusei');
    writeStorage(SESSION, JSON.stringify({studentId: 's1'}));
  }

  async listCanonicalSkills(): Promise<CanonicalSkill[]> {
    return CANONICAL_SKILLS;
  }

  private buildBundle(db: SandboxDatabase, student: StudentProfileModel): StudentPortfolioBundle {
    return {
      profile: student,
      skills: db.studentSkills.filter(s => s.studentId === student.userId),
      projects: db.projects
        .filter(p => p.studentId === student.userId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      achievements: db.achievements
        .filter(a => a.studentId === student.userId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    };
  }

  async getStudentBundle(studentId: string): Promise<StudentPortfolioBundle | null> {
    const {db} = this.loadState();
    const actor = this.requireAccount(db);
    const student = db.students.find(s => s.userId === studentId);
    if (!student) return null;
    const isOwner = actor.id === student.userId;
    const canCompanySee =
      actor.role === 'company' &&
      (student.portfolioVisibility !== 'private' ||
        db.applications.some(a => a.studentId === studentId && a.companyId === actor.companyId));
    const canPublicSee = student.portfolioVisibility === 'public';
    if (!isOwner && !canCompanySee && !canPublicSee) {
      return null;
    }
    return this.buildBundle(db, student);
  }

  async listVisibleStudents(): Promise<StudentPortfolioBundle[]> {
    const {db} = this.loadState();
    const actor = this.requireAccount(db);
    return db.students
      .filter(s => {
        if (s.userId === actor.id) return true;
        if (actor.role === 'company') {
          return (
            s.portfolioVisibility !== 'private' ||
            db.applications.some(a => a.studentId === s.userId && a.companyId === actor.companyId)
          );
        }
        return s.portfolioVisibility === 'public';
      })
      .map(s => this.buildBundle(db, s));
  }

  async saveStudentProfile(
    studentId: string,
    profile: Omit<StudentProfileModel, 'userId' | 'updatedAt'>,
    skills: StudentSkillItem[],
  ): Promise<StudentPortfolioBundle> {
    const {db} = this.loadState();
    const actor = this.requireAccount(db);
    if (actor.role !== 'student' || actor.id !== studentId) {
      throw new ServiceError('forbidden', 'Cannot edit another student profile');
    }
    // Validate everything before mutating (the DB rejects the same values).
    const cleanProfile = normalizeStudentProfileInput(profile);
    const cleanSkills = normalizeStudentSkills(skills);
    const now = new Date().toISOString();
    const updated: StudentProfileModel = {
      ...cleanProfile,
      userId: studentId,
      updatedAt: now,
    };
    const idx = db.students.findIndex(s => s.userId === studentId);
    if (idx >= 0) db.students[idx] = updated;
    else db.students.push(updated);

    const acc = db.accounts.find(a => a.id === studentId);
    if (acc) acc.displayName = updated.fullName;

    db.studentSkills = db.studentSkills
      .filter(s => s.studentId !== studentId)
      .concat(cleanSkills.map(s => ({...s, studentId})));

    this.saveState(db);
    return this.buildBundle(db, updated);
  }

  async saveProject(
    studentId: string,
    input: Omit<ProjectModel, 'id' | 'studentId' | 'createdAt' | 'updatedAt'>,
    projectId?: string,
  ): Promise<ProjectModel> {
    const {db} = this.loadState();
    const actor = this.requireAccount(db);
    if (actor.role !== 'student' || actor.id !== studentId) {
      throw new ServiceError('forbidden', 'Cannot edit projects of another user');
    }
    const clean = normalizeProjectInput(input);
    const now = new Date().toISOString();
    if (projectId) {
      const existing = db.projects.find(p => p.id === projectId && p.studentId === studentId);
      if (!existing) throw new ServiceError('not_found', 'Project not found');
      Object.assign(existing, clean, {updatedAt: now});
      this.saveState(db);
      return existing;
    }
    const created: ProjectModel = {
      ...clean,
      id: `p_${crypto.randomUUID()}`,
      studentId,
      createdAt: now,
      updatedAt: now,
    };
    db.projects.push(created);
    this.saveState(db);
    return created;
  }

  async deleteProject(studentId: string, projectId: string): Promise<void> {
    const {db} = this.loadState();
    const actor = this.requireAccount(db);
    if (actor.role !== 'student' || actor.id !== studentId) {
      throw new ServiceError('forbidden', 'Cannot delete another user project');
    }
    const exists = db.projects.some(p => p.id === projectId && p.studentId === studentId);
    if (!exists) throw new ServiceError('not_found', 'Project not found');
    db.projects = db.projects.filter(p => !(p.id === projectId && p.studentId === studentId));
    this.saveState(db);
  }

  async saveAchievement(
    studentId: string,
    input: Omit<AchievementModel, 'id' | 'studentId' | 'createdAt' | 'updatedAt'>,
    achievementId?: string,
  ): Promise<AchievementModel> {
    const {db} = this.loadState();
    const actor = this.requireAccount(db);
    if (actor.role !== 'student' || actor.id !== studentId) {
      throw new ServiceError('forbidden', 'Cannot edit achievements of another user');
    }
    const clean = normalizeAchievementInput(input);
    const now = new Date().toISOString();
    if (achievementId) {
      const existing = db.achievements.find(a => a.id === achievementId && a.studentId === studentId);
      if (!existing) throw new ServiceError('not_found', 'Achievement not found');
      Object.assign(existing, clean, {updatedAt: now});
      this.saveState(db);
      return existing;
    }
    const created: AchievementModel = {
      ...clean,
      id: `a_${crypto.randomUUID()}`,
      studentId,
      createdAt: now,
      updatedAt: now,
    };
    db.achievements.push(created);
    this.saveState(db);
    return created;
  }

  async deleteAchievement(studentId: string, achievementId: string): Promise<void> {
    const {db} = this.loadState();
    const actor = this.requireAccount(db);
    if (actor.role !== 'student' || actor.id !== studentId) {
      throw new ServiceError('forbidden', 'Cannot delete another user achievement');
    }
    const exists = db.achievements.some(a => a.id === achievementId && a.studentId === studentId);
    if (!exists) throw new ServiceError('not_found', 'Achievement not found');
    db.achievements = db.achievements.filter(a => !(a.id === achievementId && a.studentId === studentId));
    this.saveState(db);
  }

  private sanitizeCompanyForActor(db: SandboxDatabase, company: CompanyModel, actor: AuthSessionUser | null): CompanyModel {
    if (actor?.role === 'company' && actor.companyId === company.id) {
      return company;
    }
    const connected =
      actor?.role === 'student' && isContactReleasedToStudent(company.id, actor.id, db.applications, db.scouts);
    if (connected) return company;
    const {contactEmail: _e, contactPerson: _p, ...publicProjection} = company;
    return publicProjection;
  }

  async listCompanies(): Promise<CompanyModel[]> {
    const {db} = this.loadState();
    const actor = await this.bootstrapSession();
    return db.companies.map(c => this.sanitizeCompanyForActor(db, c, actor));
  }

  async getCompany(companyId: string): Promise<CompanyModel | null> {
    const {db} = this.loadState();
    const actor = await this.bootstrapSession();
    const found = db.companies.find(c => c.id === companyId);
    return found ? this.sanitizeCompanyForActor(db, found, actor) : null;
  }

  async saveCompanyProfile(
    companyId: string,
    input: Omit<CompanyModel, 'id' | 'updatedAt'>,
  ): Promise<CompanyModel> {
    const {db} = this.loadState();
    const actor = this.requireAccount(db);
    if (actor.role !== 'company' || actor.companyId !== companyId) {
      throw new ServiceError('forbidden', 'Cannot edit another company profile');
    }
    const existing = db.companies.find(c => c.id === companyId);
    if (!existing) throw new ServiceError('not_found', 'Company not found');
    Object.assign(existing, normalizeCompanyInput(input), {updatedAt: new Date().toISOString()});
    this.saveState(db);
    return existing;
  }

  async listInternships(options?: {includeUnpublishedForCompanyId?: string}): Promise<InternshipModel[]> {
    const {db} = this.loadState();
    const actorId = this.currentAccountId();
    const actor = actorId ? db.accounts.find(a => a.id === actorId) : undefined;
    // Mirrors RLS (D3): published listings, the company's own listings, and closed/draft
    // listings the student has history with. Search UIs must still filter to published.
    void options;
    return db.internships.filter(item => canSeeInternship(db, actor, item));
  }

  async getInternship(internshipId: string): Promise<InternshipModel | null> {
    const {db} = this.loadState();
    const actorId = this.currentAccountId();
    const actor = actorId ? db.accounts.find(a => a.id === actorId) : undefined;
    const item = db.internships.find(j => j.id === internshipId);
    if (!item) return null;
    return canSeeInternship(db, actor, item) ? item : null;
  }

  async saveInternship(
    companyId: string,
    input: Omit<InternshipModel, 'id' | 'companyId' | 'createdAt' | 'updatedAt'>,
    internshipId?: string,
  ): Promise<InternshipModel> {
    const {db} = this.loadState();
    const actor = this.requireAccount(db);
    if (actor.role !== 'company' || actor.companyId !== companyId) {
      throw new ServiceError('forbidden', 'Cannot edit internship of another company');
    }
    const clean = normalizeInternshipInput(input);
    const now = new Date().toISOString();
    if (internshipId) {
      const existing = db.internships.find(j => j.id === internshipId && j.companyId === companyId);
      if (!existing) throw new ServiceError('not_found', 'Internship not found');
      Object.assign(existing, clean, {updatedAt: now});
      this.saveState(db);
      return existing;
    }
    const created: InternshipModel = {
      ...clean,
      id: `j_${crypto.randomUUID()}`,
      companyId,
      createdAt: now,
      updatedAt: now,
    };
    db.internships.push(created);
    this.saveState(db);
    return created;
  }

  async deleteInternship(companyId: string, internshipId: string): Promise<void> {
    const {db} = this.loadState();
    const actor = this.requireAccount(db);
    if (actor.role !== 'company' || actor.companyId !== companyId) {
      throw new ServiceError('forbidden', 'Cannot delete another company internship');
    }
    const exists = db.internships.some(j => j.id === internshipId && j.companyId === companyId);
    if (!exists) throw new ServiceError('not_found', 'Internship not found');
    // D4: listings with history cannot be deleted (DB: FK on delete restrict + guard trigger).
    const hasHistory =
      db.applications.some(a => a.internshipId === internshipId) ||
      db.scouts.some(s => s.internshipId === internshipId) ||
      db.tasks.some(t => t.internshipId === internshipId) ||
      db.evaluations.some(e => e.internshipId === internshipId);
    if (hasHistory) throw new ServiceError('conflict', DOMAIN_ERROR_KEYS.internshipHasHistory);
    db.internships = db.internships.filter(j => !(j.id === internshipId && j.companyId === companyId));
    // saved_internships rows cascade with the listing.
    db.savedInternships = db.savedInternships.filter(s => s.internshipId !== internshipId);
    this.saveState(db);
  }

  async listSavedInternshipIds(studentId: string): Promise<string[]> {
    const {db} = this.loadState();
    return db.savedInternships.filter(s => s.studentId === studentId).map(s => s.internshipId);
  }

  async toggleSavedInternship(studentId: string, internshipId: string): Promise<string[]> {
    const {db} = this.loadState();
    const actor = this.requireAccount(db);
    if (actor.role !== 'student' || actor.id !== studentId) {
      throw new ServiceError('forbidden', 'Forbidden');
    }
    const exists = db.savedInternships.some(s => s.studentId === studentId && s.internshipId === internshipId);
    if (exists) {
      // Unsaving is always allowed, even for listings that were closed later (#3).
      db.savedInternships = db.savedInternships.filter(
        s => !(s.studentId === studentId && s.internshipId === internshipId),
      );
    } else {
      // RLS saved_internships_insert_published: new bookmarks only for published listings.
      const internship = db.internships.find(j => j.id === internshipId);
      if (!internship || internship.status !== 'published') {
        throw new ServiceError('forbidden', DOMAIN_ERROR_KEYS.notPublished);
      }
      db.savedInternships.push({studentId, internshipId});
    }
    this.saveState(db);
    return db.savedInternships.filter(s => s.studentId === studentId).map(s => s.internshipId);
  }

  async listApplications(actor: AuthSessionUser): Promise<ApplicationModel[]> {
    const {db} = this.loadState();
    if (actor.role === 'student') {
      return db.applications.filter(a => a.studentId === actor.id).slice().reverse();
    }
    return db.applications.filter(a => a.companyId === actor.companyId).slice().reverse();
  }

  async createApplication(studentId: string, input: SaveApplicationInput): Promise<ApplicationModel> {
    const {db} = this.loadState();
    const actor = this.requireAccount(db);
    if (actor.role !== 'student' || actor.id !== studentId) {
      throw new ServiceError('forbidden', 'Forbidden');
    }
    // Same order as validate_application_insert (D2), then the unique constraint.
    const internship = db.internships.find(j => j.id === input.internshipId);
    if (!internship) throw new ServiceError('validation', DOMAIN_ERROR_KEYS.notPublished);
    if (internship.status !== 'published') {
      throw new ServiceError('validation', DOMAIN_ERROR_KEYS.notPublished);
    }
    if (internship.applicationDeadline && internship.applicationDeadline < localDateString()) {
      throw new ServiceError('validation', DOMAIN_ERROR_KEYS.deadlinePassed);
    }
    const validProjects = input.selectedProjectIds.every(pid =>
      db.projects.some(p => p.id === pid && p.studentId === studentId),
    );
    if (!validProjects) throw new ServiceError('validation', 'Selected projects must belong to student');
    if (!input.coverMessage.trim()) throw new ServiceError('validation', DOMAIN_ERROR_KEYS.requiredFields);
    if (db.applications.some(a => a.studentId === studentId && a.internshipId === input.internshipId)) {
      throw new ServiceError('conflict', DOMAIN_ERROR_KEYS.alreadyApplied);
    }

    const now = new Date().toISOString();
    const app: ApplicationModel = {
      id: `app_${crypto.randomUUID()}`,
      studentId,
      internshipId: internship.id,
      companyId: internship.companyId,
      selectedProjectIds: [...new Set(input.selectedProjectIds)],
      coverMessage: input.coverMessage.trim(),
      status: 'submitted',
      interviewAt: '',
      interviewLocation: '',
      nextStepNote: '',
      companyFeedback: '',
      createdAt: now,
      updatedAt: now,
    };
    db.applications.push(app);

    // Task 14 ②: the application opens (or links) the conversation for this listing.
    upsertListingConversation(
      db,
      {studentId, companyId: internship.companyId, internshipId: internship.id, applicationId: app.id},
      now,
    );

    const studentName = studentDisplayName(db, studentId);
    for (const memberId of companyMemberIds(db, internship.companyId)) {
      db.notifications.unshift({
        id: `n_${crypto.randomUUID()}`,
        recipientUserId: memberId,
        kind: 'application',
        titleKey: 'notif.application_received',
        params: {internshipTitle: internship.title, studentName, applicationId: app.id, internshipId: internship.id},
        linkPath: `/company/applications?id=${app.id}`,
        isRead: false,
        createdAt: now,
      });
    }

    this.saveState(db);
    return app;
  }

  async withdrawApplication(studentId: string, applicationId: string): Promise<ApplicationModel> {
    const {db} = this.loadState();
    const actor = this.requireAccount(db);
    if (actor.role !== 'student' || actor.id !== studentId) {
      throw new ServiceError('forbidden', 'Forbidden');
    }
    const app = db.applications.find(a => a.id === applicationId && a.studentId === studentId);
    if (!app) throw new ServiceError('not_found', 'Application not found');
    if (!STUDENT_WITHDRAWABLE_STATUSES.includes(app.status)) {
      throw new ServiceError('validation', 'Cannot withdraw terminal application');
    }
    const now = new Date().toISOString();
    app.status = 'withdrawn';
    app.updatedAt = now;

    // Mirrors the UPDATE branch of after_application_change: ensure the thread exists, never bump it.
    if (
      !db.conversations.some(
        c => c.studentId === studentId && c.companyId === app.companyId && c.internshipId === app.internshipId,
      )
    ) {
      upsertListingConversation(
        db,
        {studentId, companyId: app.companyId, internshipId: app.internshipId, applicationId: app.id},
        now,
      );
    }

    // D5: a withdrawal is a student action -> notify the company members, not the student.
    const internship = db.internships.find(j => j.id === app.internshipId);
    const studentName = studentDisplayName(db, studentId);
    for (const memberId of companyMemberIds(db, app.companyId)) {
      db.notifications.unshift({
        id: `n_${crypto.randomUUID()}`,
        recipientUserId: memberId,
        kind: 'application_status',
        titleKey: 'notif.application_withdrawn',
        params: {
          internshipTitle: internship?.title || '',
          studentName,
          status: 'withdrawn',
          applicationId: app.id,
          internshipId: app.internshipId,
        },
        linkPath: `/company/applications?id=${app.id}`,
        isRead: false,
        createdAt: now,
      });
    }
    this.saveState(db);
    return app;
  }

  async updateApplicationStatus(
    companyId: string,
    applicationId: string,
    input: UpdateApplicationStatusInput,
  ): Promise<ApplicationModel> {
    const {db} = this.loadState();
    const actor = this.requireAccount(db);
    if (actor.role !== 'company' || actor.companyId !== companyId) {
      throw new ServiceError('forbidden', 'Forbidden');
    }
    const app = db.applications.find(a => a.id === applicationId && a.companyId === companyId);
    if (!app) throw new ServiceError('not_found', 'Application not found');
    const allowed = ALLOWED_COMPANY_TRANSITIONS[app.status];
    if (!allowed.includes(input.status)) {
      throw new ServiceError('validation', `Invalid transition from ${app.status} to ${input.status}`);
    }
    const dateError = interviewDateError(app, input.status, input.interviewAt);
    if (dateError) throw new ServiceError('validation', dateError);
    if (input.interviewLocation !== undefined) {
      const locationError = interviewLocationError(input.interviewLocation);
      if (locationError) throw new ServiceError('validation', locationError);
    }
    const before = {
      status: app.status,
      interviewAt: app.interviewAt,
      interviewLocation: app.interviewLocation,
      nextStepNote: app.nextStepNote,
      companyFeedback: app.companyFeedback,
    };
    const now = new Date().toISOString();
    app.status = input.status;
    if (input.interviewAt !== undefined) app.interviewAt = input.interviewAt;
    if (input.interviewLocation !== undefined) app.interviewLocation = input.interviewLocation.trim();
    if (input.nextStepNote !== undefined) app.nextStepNote = input.nextStepNote.trim();
    if (input.companyFeedback !== undefined) app.companyFeedback = input.companyFeedback.trim();

    const changed =
      before.status !== app.status ||
      before.interviewAt !== app.interviewAt ||
      before.interviewLocation !== app.interviewLocation ||
      before.nextStepNote !== app.nextStepNote ||
      before.companyFeedback !== app.companyFeedback;
    if (!changed) return app;
    app.updatedAt = now;

    // D5: notify the student only when something they can see actually changed.
    const internship = db.internships.find(j => j.id === app.internshipId);
    const company = db.companies.find(c => c.id === companyId);
    db.notifications.unshift({
      id: `n_${crypto.randomUUID()}`,
      recipientUserId: app.studentId,
      kind: 'application_status',
      titleKey: 'notif.application_status_changed',
      params: {
        status: app.status,
        internshipTitle: internship?.title || '',
        companyName: company?.name || '',
        applicationId: app.id,
        internshipId: app.internshipId,
      },
      linkPath: `/applications?id=${app.id}`,
      isRead: false,
      createdAt: now,
    });

    this.saveState(db);
    return app;
  }

  async listScouts(actor: AuthSessionUser): Promise<ScoutModel[]> {
    const {db} = this.loadState();
    if (actor.role === 'student') {
      return db.scouts.filter(s => s.studentId === actor.id).slice().reverse();
    }
    return db.scouts.filter(s => s.companyId === actor.companyId).slice().reverse();
  }

  async sendScout(
    companyId: string,
    input: {studentId: string; internshipId: string; selectionReason: string; message: string},
  ): Promise<ScoutModel> {
    const {db} = this.loadState();
    const actor = this.requireAccount(db);
    if (actor.role !== 'company' || actor.companyId !== companyId) {
      throw new ServiceError('forbidden', 'Forbidden');
    }
    // Same order as validate_scout_insert (D1).
    const internship = db.internships.find(j => j.id === input.internshipId);
    if (!internship || internship.companyId !== companyId) {
      throw new ServiceError('forbidden', 'Scout internship must belong to company');
    }
    if (internship.status !== 'published') {
      throw new ServiceError('forbidden', DOMAIN_ERROR_KEYS.notPublished);
    }
    // Task 07 ⑥: new scouts only for listings that have not expired (local date, like applications).
    if (internship.applicationDeadline && internship.applicationDeadline.slice(0, 10) < localDateString()) {
      throw new ServiceError('forbidden', DOMAIN_ERROR_KEYS.deadlinePassed);
    }
    const student = db.students.find(s => s.userId === input.studentId);
    if (!student || (student.portfolioVisibility !== 'companies' && student.portfolioVisibility !== 'public')) {
      throw new ServiceError('forbidden', DOMAIN_ERROR_KEYS.scoutStudentPrivate);
    }
    if (
      db.scouts.some(
        s =>
          s.studentId === input.studentId &&
          s.internshipId === input.internshipId &&
          (s.status === 'pending' || s.status === 'accepted'),
      )
    ) {
      throw new ServiceError('conflict', DOMAIN_ERROR_KEYS.scoutDuplicate);
    }
    if (
      db.applications.some(
        a =>
          a.studentId === input.studentId &&
          a.internshipId === input.internshipId &&
          ACTIVE_APPLICATION_STATUSES.includes(a.status),
      )
    ) {
      throw new ServiceError('conflict', DOMAIN_ERROR_KEYS.scoutAlreadyApplied);
    }
    // Task 13 ②: every scout states why the student was selected (trg_scouts_after_insert_require_reason).
    if (!(input.selectionReason || '').trim()) throw new ServiceError('validation', DOMAIN_ERROR_KEYS.requiredFields);
    if (!input.message.trim()) throw new ServiceError('validation', DOMAIN_ERROR_KEYS.requiredFields);

    const now = new Date().toISOString();
    const scout: ScoutModel = {
      id: `i_${crypto.randomUUID()}`,
      companyId,
      studentId: input.studentId,
      internshipId: input.internshipId,
      selectionReason: input.selectionReason.trim(),
      message: input.message.trim(),
      status: 'pending',
      responseMessage: '',
      createdAt: now,
      updatedAt: now,
    };
    db.scouts.push(scout);
    // Task 13 ⑥ / Task 14 ①: a pending scout opens no conversation (accepting it does).

    const company = db.companies.find(c => c.id === companyId);
    db.notifications.unshift({
      id: `n_${crypto.randomUUID()}`,
      recipientUserId: input.studentId,
      kind: 'scout',
      titleKey: 'notif.scout_received',
      params: {
        companyName: company?.name || '',
        internshipTitle: internship.title,
        scoutId: scout.id,
        internshipId: internship.id,
      },
      linkPath: `/invitations/${scout.id}`,
      isRead: false,
      createdAt: now,
    });

    this.saveState(db);
    return scout;
  }

  async replyScout(
    studentId: string,
    scoutId: string,
    status: 'accepted' | 'declined',
    responseMessage = '',
  ): Promise<ScoutModel> {
    const {db} = this.loadState();
    const actor = this.requireAccount(db);
    if (actor.role !== 'student' || actor.id !== studentId) {
      throw new ServiceError('forbidden', 'Forbidden');
    }
    const scout = db.scouts.find(s => s.id === scoutId && s.studentId === studentId);
    if (!scout) throw new ServiceError('not_found', 'Scout not found');
    if (scout.status !== 'pending' || (status !== 'accepted' && status !== 'declined')) {
      throw new ServiceError('validation', 'Scout already answered');
    }
    const response = normalizeScoutResponse(responseMessage);
    const now = new Date().toISOString();
    scout.status = status;
    scout.responseMessage = response;
    scout.updatedAt = now;

    // D5: scout reply -> company members (after_scout_update). Task 13 ⑥: accepting opens the
    // conversation for this listing (no application is created); the notification links to it.
    const internship = db.internships.find(j => j.id === scout.internshipId);
    const studentName = studentDisplayName(db, studentId);
    const params: Record<string, string> = {
      studentName,
      status,
      internshipTitle: internship?.title || '',
      scoutId: scout.id,
      internshipId: scout.internshipId,
    };
    let linkPath = `/company/scouts?id=${scout.id}`;
    if (status === 'accepted') {
      const conv = upsertListingConversation(
        db,
        {studentId, companyId: scout.companyId, internshipId: scout.internshipId, scoutId: scout.id},
        now,
      );
      params.conversationId = conv.id;
      linkPath = `/company/messages?thread=${conv.id}`;
    }
    for (const memberId of companyMemberIds(db, scout.companyId)) {
      db.notifications.unshift({
        id: `n_${crypto.randomUUID()}`,
        recipientUserId: memberId,
        kind: 'scout',
        titleKey: 'notif.scout_replied',
        params: {...params},
        linkPath,
        isRead: false,
        createdAt: now,
      });
    }
    this.saveState(db);
    return scout;
  }

  /** Unread messages sent by the other side, seen from `actor`. */
  private withUnread(db: SandboxDatabase, actor: AuthSessionUser, conv: StoredConversation): ConversationModel {
    const otherRole: UserRole = actor.role === 'student' ? 'company' : 'student';
    const unreadCount = db.messages.filter(
      m => m.conversationId === conv.id && m.senderRole === otherRole && !m.readAt,
    ).length;
    return {...conv, unreadCount};
  }

  async listConversations(actor: AuthSessionUser): Promise<ConversationModel[]> {
    const {db} = this.loadState();
    return db.conversations
      .filter(c => (actor.role === 'student' ? c.studentId === actor.id : c.companyId === actor.companyId))
      .slice()
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id))
      .map(c => this.withUnread(db, actor, c));
  }

  /** Task 14 ①②: one conversation per student + company + listing (mirrors the insert trigger). */
  async ensureConversation(
    actor: AuthSessionUser,
    studentId: string,
    companyId: string,
    internshipId: string,
  ): Promise<ConversationModel> {
    const {db} = this.loadState();
    const isParty =
      (actor.role === 'student' && actor.id === studentId) ||
      (actor.role === 'company' && actor.companyId === companyId);
    if (!isParty) throw new ServiceError('forbidden', 'Forbidden');
    if (!internshipId) throw new ServiceError('validation', DOMAIN_ERROR_KEYS.requiredFields);

    const existing = db.conversations.find(
      c => c.studentId === studentId && c.companyId === companyId && c.internshipId === internshipId,
    );
    if (existing) return this.withUnread(db, actor, existing);
    const internship = db.internships.find(j => j.id === internshipId);
    if (!internship || internship.companyId !== companyId) {
      throw new ServiceError('forbidden', 'Conversation internship must belong to company');
    }
    if (!hasMessagingConnection(db, studentId, companyId, internshipId)) {
      throw new ServiceError('forbidden', DOMAIN_ERROR_KEYS.connectionRequired);
    }
    const conv = upsertListingConversation(db, {studentId, companyId, internshipId}, new Date().toISOString());
    this.saveState(db);
    return this.withUnread(db, actor, conv);
  }

  async listMessages(conversationId: string): Promise<MessageModel[]> {
    const {db} = this.loadState();
    const actor = this.requireAccount(db);
    const conv = db.conversations.find(c => c.id === conversationId);
    if (!conv) return [];
    const allowed =
      (actor.role === 'student' && conv.studentId === actor.id) ||
      (actor.role === 'company' && conv.companyId === actor.companyId);
    if (!allowed) throw new ServiceError('forbidden', 'Forbidden');
    return db.messages
      .filter(m => m.conversationId === conversationId)
      .slice()
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async sendMessage(actor: AuthSessionUser, conversationId: string, body: string): Promise<MessageModel> {
    const {db} = this.loadState();
    const acc = this.requireAccount(db);
    if (acc.id !== actor.id) throw new ServiceError('forbidden', 'Forbidden');
    const conv = db.conversations.find(c => c.id === conversationId);
    if (!conv) throw new ServiceError('forbidden', 'Conversation not found');
    const allowed =
      (acc.role === 'student' && conv.studentId === acc.id) ||
      (acc.role === 'company' && conv.companyId === acc.companyId);
    if (!allowed) throw new ServiceError('forbidden', 'Forbidden');
    // Task 14 ①: only while an application or accepted scout connects the pair for this listing.
    if (!hasMessagingConnection(db, conv.studentId, conv.companyId, conv.internshipId)) {
      throw new ServiceError('forbidden', DOMAIN_ERROR_KEYS.connectionRequired);
    }
    if (!body.trim()) throw new ServiceError('validation', 'Empty message');

    const now = new Date().toISOString();
    const internshipTitle = db.internships.find(j => j.id === conv.internshipId)?.title || '';
    // D6: read_at always starts null and created_at is server time.
    const msg: MessageModel = {
      id: `msg_${crypto.randomUUID()}`,
      conversationId,
      senderUserId: acc.id,
      senderRole: acc.role,
      body: body.trim(),
      readAt: null,
      createdAt: now,
    };
    db.messages.push(msg);
    conv.updatedAt = now;

    if (acc.role === 'student') {
      const senderName = studentDisplayName(db, acc.id);
      for (const memberId of companyMemberIds(db, conv.companyId)) {
        db.notifications.unshift({
          id: `n_${crypto.randomUUID()}`,
          recipientUserId: memberId,
          kind: 'message',
          titleKey: 'notif.message_received',
          params: {senderName, conversationId: conv.id, internshipTitle},
          linkPath: `/company/messages?thread=${conv.id}`,
          isRead: false,
          createdAt: now,
        });
      }
    } else {
      // D5: company-sent messages are signed with the company name.
      const company = db.companies.find(c => c.id === conv.companyId);
      db.notifications.unshift({
        id: `n_${crypto.randomUUID()}`,
        recipientUserId: conv.studentId,
        kind: 'message',
        titleKey: 'notif.message_received',
        params: {senderName: company?.name || '', conversationId: conv.id, internshipTitle},
        linkPath: `/messages?thread=${conv.id}`,
        isRead: false,
        createdAt: now,
      });
    }

    this.saveState(db);
    return msg;
  }

  /**
   * Mirrors public.mark_conversation_read (D6): marks the OTHER side's unread messages
   * (by sender role, so co-members' own messages are untouched) and the caller's unread
   * 'message' notifications for this thread.
   */
  async markConversationRead(actor: AuthSessionUser, conversationId: string): Promise<void> {
    const {db} = this.loadState();
    const acc = this.requireAccount(db);
    if (acc.id !== actor.id) throw new ServiceError('forbidden', 'Forbidden');
    const conv = db.conversations.find(c => c.id === conversationId);
    if (!conv) throw new ServiceError('forbidden', 'Conversation not found');
    let otherRole: UserRole;
    if (acc.role === 'student' && conv.studentId === acc.id) otherRole = 'company';
    else if (acc.role === 'company' && conv.companyId === acc.companyId) otherRole = 'student';
    else throw new ServiceError('forbidden', 'Not a party to this conversation');

    const now = new Date().toISOString();
    let changed = false;
    for (const m of db.messages) {
      if (m.conversationId === conversationId && m.senderRole === otherRole && !m.readAt) {
        m.readAt = now;
        changed = true;
      }
    }
    const threadSuffixes = [`thread=${conversationId}`, `thread=${encodeURIComponent(conversationId)}`];
    for (const n of db.notifications) {
      if (
        n.recipientUserId === acc.id &&
        n.kind === 'message' &&
        !n.isRead &&
        threadSuffixes.some(suffix => n.linkPath.endsWith(suffix))
      ) {
        n.isRead = true;
        changed = true;
      }
    }
    if (changed) this.saveState(db);
  }

  async listNotifications(userId: string): Promise<NotificationModel[]> {
    const {db} = this.loadState();
    return db.notifications
      .filter(n => n.recipientUserId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 50);
  }

  async markNotificationRead(userId: string, notificationId: string): Promise<void> {
    const {db} = this.loadState();
    const n = db.notifications.find(item => item.id === notificationId && item.recipientUserId === userId);
    if (n && !n.isRead) {
      n.isRead = true;
      this.saveState(db);
    }
  }

  async markAllNotificationsRead(userId: string): Promise<void> {
    const {db} = this.loadState();
    let changed = false;
    for (const n of db.notifications) {
      if (n.recipientUserId === userId && !n.isRead) {
        n.isRead = true;
        changed = true;
      }
    }
    if (changed) this.saveState(db);
  }

  async listPracticalTasks(actor: AuthSessionUser): Promise<PracticalTaskModel[]> {
    const {db} = this.loadState();
    if (actor.role === 'student') {
      return db.tasks.filter(t => t.studentId === actor.id).slice().reverse();
    }
    return db.tasks.filter(t => t.companyId === actor.companyId).slice().reverse();
  }

  async createPracticalTask(companyId: string, input: CreatePracticalTaskInput): Promise<PracticalTaskModel> {
    const {db} = this.loadState();
    const actor = this.requireAccount(db);
    if (actor.role !== 'company' || actor.companyId !== companyId) {
      throw new ServiceError('forbidden', 'Forbidden');
    }
    const internship = db.internships.find(j => j.id === input.internshipId);
    if (!internship || internship.companyId !== companyId) {
      throw new ServiceError('forbidden', 'Task internship must belong to company');
    }
    // D7: tasks require an application or scout connection.
    if (!hasStudentCompanyConnection(db, input.studentId, companyId)) {
      throw new ServiceError('forbidden', DOMAIN_ERROR_KEYS.connectionRequired);
    }
    if (!input.title.trim() || !input.description.trim()) {
      throw new ServiceError('validation', DOMAIN_ERROR_KEYS.requiredFields);
    }
    const definition = normalizeTaskDefinition({dueAt: input.dueAt || '', evaluationCriteria: input.evaluationCriteria || ''});
    const now = new Date().toISOString();
    const task: PracticalTaskModel = {
      id: `t_${crypto.randomUUID()}`,
      companyId,
      studentId: input.studentId,
      internshipId: input.internshipId,
      title: input.title.trim(),
      description: input.description.trim(),
      resourceUrl: input.resourceUrl.trim(),
      dueAt: definition.dueAt,
      evaluationCriteria: definition.evaluationCriteria,
      submission: '',
      submissionUrl: '',
      status: 'waiting',
      feedback: '',
      createdAt: now,
      submittedAt: null,
    };
    db.tasks.push(task);
    db.notifications.unshift({
      id: `n_${crypto.randomUUID()}`,
      recipientUserId: input.studentId,
      kind: 'task',
      titleKey: 'notif.task_received',
      params: {taskTitle: task.title},
      linkPath: `/tasks?id=${task.id}`,
      isRead: false,
      createdAt: now,
    });
    this.saveState(db);
    return task;
  }

  async submitPracticalTask(
    studentId: string,
    taskId: string,
    submission: string,
    submissionUrl = '',
  ): Promise<PracticalTaskModel> {
    const {db} = this.loadState();
    const actor = this.requireAccount(db);
    if (actor.role !== 'student' || actor.id !== studentId) {
      throw new ServiceError('forbidden', 'Forbidden');
    }
    const task = db.tasks.find(t => t.id === taskId && t.studentId === studentId);
    if (!task) throw new ServiceError('not_found', 'Task not found');
    // Mirrors validate_task_update: text or link required, closed after the deadline.
    const clean = normalizeTaskSubmission(task, {submission, submissionUrl});
    task.submission = clean.submission;
    task.submissionUrl = clean.submissionUrl;
    task.status = 'submitted';
    task.submittedAt = new Date().toISOString();
    this.saveState(db);
    return task;
  }

  async savePracticalTaskFeedback(companyId: string, taskId: string, feedback: string): Promise<PracticalTaskModel> {
    const {db} = this.loadState();
    const actor = this.requireAccount(db);
    if (actor.role !== 'company' || actor.companyId !== companyId) {
      throw new ServiceError('forbidden', 'Forbidden');
    }
    const task = db.tasks.find(t => t.id === taskId && t.companyId === companyId);
    if (!task) throw new ServiceError('not_found', 'Task not found');
    task.feedback = feedback.trim();
    this.saveState(db);
    return task;
  }

  async listCompanyEvaluations(companyId: string): Promise<EvaluationModel[]> {
    const {db} = this.loadState();
    const actor = this.requireAccount(db);
    if (actor.role !== 'company' || actor.companyId !== companyId) {
      throw new ServiceError('forbidden', 'Evaluations are private to owning company');
    }
    return db.evaluations.filter(e => e.companyId === companyId).slice().reverse();
  }

  async saveCompanyEvaluation(
    companyId: string,
    input: Omit<EvaluationModel, 'id' | 'companyId' | 'updatedAt'>,
  ): Promise<EvaluationModel> {
    const {db} = this.loadState();
    const actor = this.requireAccount(db);
    if (actor.role !== 'company' || actor.companyId !== companyId) {
      throw new ServiceError('forbidden', 'Forbidden');
    }
    // validate_evaluation_write: listing of this company + application/scout connection (D7).
    const internship = db.internships.find(j => j.id === input.internshipId);
    if (!internship || internship.companyId !== companyId) {
      throw new ServiceError('forbidden', 'Evaluation internship must belong to company');
    }
    if (!hasStudentCompanyConnection(db, input.studentId, companyId)) {
      throw new ServiceError('forbidden', DOMAIN_ERROR_KEYS.connectionRequired);
    }
    normalizeEvaluationScores({
      practicalSkill: input.practicalSkill,
      problemSolving: input.problemSolving,
      learningDrive: input.learningDrive,
      communication: input.communication,
    });
    const now = new Date().toISOString();
    const clean = {...input, comment: input.comment.trim()};
    let existing = db.evaluations.find(
      e => e.companyId === companyId && e.studentId === input.studentId && e.internshipId === input.internshipId,
    );
    if (!existing) {
      existing = {
        ...clean,
        id: `e_${crypto.randomUUID()}`,
        companyId,
        updatedAt: now,
      };
      db.evaluations.push(existing);
    } else {
      Object.assign(existing, clean, {updatedAt: now});
    }
    this.saveState(db);
    return existing;
  }
}
