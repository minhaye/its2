import type {Language} from '../../types';

export type SkillCategory =
  | 'frontend'
  | 'backend'
  | 'mobile'
  | 'data'
  | 'design'
  | 'devops'
  | 'testing'
  | 'general'
  | 'soft'
  | 'language';

/**
 * Interview 2 MVP revision (F1 ②): skills are shown in two groups. Hard skills are technical,
 * tool and language skills that can be learned and checked; soft skills are interpersonal and
 * work-style skills. SKILL_CATEGORY_ORDER is the display order inside each group.
 */
export type SkillGroup = 'hard' | 'soft';

export const SKILL_GROUP_ORDER: SkillGroup[] = ['hard', 'soft'];

export const SKILL_CATEGORY_ORDER: SkillCategory[] = [
  'frontend',
  'backend',
  'mobile',
  'data',
  'design',
  'devops',
  'testing',
  'general',
  'language',
  'soft',
];

/** A category the UI does not know (e.g. added in the database later) is shown under 'general'. */
export function displayCategory(category: string | undefined): SkillCategory {
  return SKILL_CATEGORY_ORDER.includes(category as SkillCategory) ? (category as SkillCategory) : 'general';
}

export function skillGroupOf(category: string | undefined): SkillGroup {
  return displayCategory(category) === 'soft' ? 'soft' : 'hard';
}

export interface SkillCategorySection<T> {
  category: SkillCategory;
  items: T[];
}

export interface SkillGroupSection<T> {
  group: SkillGroup;
  categories: SkillCategorySection<T>[];
}

/**
 * Splits items into hard / soft groups and categories, keeping the input order inside each
 * category. Empty groups and categories are left out.
 */
export function groupBySkillCategory<T>(
  items: T[],
  categoryOf: (item: T) => string | undefined,
): SkillGroupSection<T>[] {
  return SKILL_GROUP_ORDER.map(group => ({
    group,
    categories: SKILL_CATEGORY_ORDER.filter(category => skillGroupOf(category) === group)
      .map(category => ({category, items: items.filter(item => displayCategory(categoryOf(item)) === category)}))
      .filter(section => section.items.length > 0),
  })).filter(section => section.categories.length > 0);
}

export interface CanonicalSkill {
  id: string;
  slug: string;
  category: SkillCategory;
  labelJa: string;
  labelVi: string;
  aliases: string[];
}

export const CANONICAL_SKILLS: CanonicalSkill[] = [
  {id: '00000000-0000-4000-8000-000000000101', slug: 'html', category: 'frontend', labelJa: 'HTML', labelVi: 'HTML', aliases: ['html', 'html5']},
  {id: '00000000-0000-4000-8000-000000000102', slug: 'css', category: 'frontend', labelJa: 'CSS', labelVi: 'CSS', aliases: ['css', 'css3', 'tailwind', 'scss']},
  {id: '00000000-0000-4000-8000-000000000103', slug: 'javascript', category: 'frontend', labelJa: 'JavaScript', labelVi: 'JavaScript', aliases: ['javascript', 'js', 'es6']},
  {id: '00000000-0000-4000-8000-000000000104', slug: 'typescript', category: 'frontend', labelJa: 'TypeScript', labelVi: 'TypeScript', aliases: ['typescript', 'ts']},
  {id: '00000000-0000-4000-8000-000000000105', slug: 'react', category: 'frontend', labelJa: 'React', labelVi: 'React', aliases: ['react', 'reactjs', 'react.js']},
  {id: '00000000-0000-4000-8000-000000000106', slug: 'nextjs', category: 'frontend', labelJa: 'Next.js', labelVi: 'Next.js', aliases: ['nextjs', 'next.js']},
  {id: '00000000-0000-4000-8000-000000000107', slug: 'nodejs', category: 'backend', labelJa: 'Node.js', labelVi: 'Node.js', aliases: ['node', 'nodejs', 'node.js', 'express']},
  {id: '00000000-0000-4000-8000-000000000108', slug: 'python', category: 'backend', labelJa: 'Python', labelVi: 'Python', aliases: ['python', 'py', 'fastapi', 'django']},
  {id: '00000000-0000-4000-8000-000000000109', slug: 'java', category: 'backend', labelJa: 'Java', labelVi: 'Java', aliases: ['java']},
  {id: '00000000-0000-4000-8000-000000000110', slug: 'spring-boot', category: 'backend', labelJa: 'Spring Boot', labelVi: 'Spring Boot', aliases: ['spring boot', 'springboot', 'spring']},
  {id: '00000000-0000-4000-8000-000000000111', slug: 'sql', category: 'data', labelJa: 'SQL・データベース', labelVi: 'SQL & Cơ sở dữ liệu', aliases: ['sql', 'database', 'db', 'rdbms']},
  {id: '00000000-0000-4000-8000-000000000112', slug: 'postgresql', category: 'data', labelJa: 'PostgreSQL / Supabase', labelVi: 'PostgreSQL / Supabase', aliases: ['postgresql', 'postgres', 'supabase']},
  {id: '00000000-0000-4000-8000-000000000113', slug: 'mysql', category: 'data', labelJa: 'MySQL', labelVi: 'MySQL', aliases: ['mysql']},
  {id: '00000000-0000-4000-8000-000000000114', slug: 'data-analysis', category: 'data', labelJa: 'データ分析・可視化', labelVi: 'Phân tích & trực quan hóa dữ liệu', aliases: ['data analysis', 'analytics', 'pandas', 'excel', 'bi', 'データ分析']},
  {id: '00000000-0000-4000-8000-000000000115', slug: 'rest-api', category: 'backend', labelJa: 'API設計', labelVi: 'Thiết kế REST API', aliases: ['api', 'rest', 'rest api', 'restful']},
  {id: '00000000-0000-4000-8000-000000000116', slug: 'git', category: 'devops', labelJa: 'Git / GitHub', labelVi: 'Git / GitHub', aliases: ['git', 'github', 'gitlab']},
  {id: '00000000-0000-4000-8000-000000000117', slug: 'docker', category: 'devops', labelJa: 'Docker', labelVi: 'Docker', aliases: ['docker', 'container']},
  {id: '00000000-0000-4000-8000-000000000118', slug: 'figma', category: 'design', labelJa: 'Figma', labelVi: 'Figma', aliases: ['figma']},
  {id: '00000000-0000-4000-8000-000000000119', slug: 'ui-ux', category: 'design', labelJa: 'UI/UX設計', labelVi: 'Thiết kế UI/UX', aliases: ['ui', 'ux', 'ui/ux', 'ui設計', 'thiết kế ui']},
  {id: '00000000-0000-4000-8000-000000000120', slug: 'software-testing', category: 'testing', labelJa: 'ソフトウェアテスト・QA', labelVi: 'Kiểm thử phần mềm / QA', aliases: ['testing', 'qa', 'software testing', 'test case', 'テスト']},
  {id: '00000000-0000-4000-8000-000000000121', slug: 'playwright', category: 'testing', labelJa: '自動テスト (E2E)', labelVi: 'Kiểm thử tự động (E2E)', aliases: ['playwright', 'vitest', 'jest', 'cypress']},
  {id: '00000000-0000-4000-8000-000000000122', slug: 'teamwork', category: 'soft', labelJa: 'チームワーク', labelVi: 'Làm việc nhóm', aliases: ['teamwork', 'team', 'チームワーク', 'làm việc nhóm']},
  {id: '00000000-0000-4000-8000-000000000123', slug: 'communication', category: 'soft', labelJa: '説明力・コミュニケーション', labelVi: 'Trình bày & giao tiếp', aliases: ['communication', 'presentation', '説明力', 'giao tiếp']},
  {id: '00000000-0000-4000-8000-000000000124', slug: 'japanese', category: 'language', labelJa: '日本語コミュニケーション', labelVi: 'Giao tiếp tiếng Nhật', aliases: ['japanese', 'jlpt', 'n2', 'n3', 'n1', '日本語']},
  {id: '00000000-0000-4000-8000-000000000125', slug: 'english', category: 'language', labelJa: '英語読解・コミュニケーション', labelVi: 'Đọc hiểu & giao tiếp tiếng Anh', aliases: ['english', 'toeic', 'ielts', '英語']},
  {id: '00000000-0000-4000-8000-000000000126', slug: 'it-fundamentals', category: 'testing', labelJa: '基本的なIT知識', labelVi: 'Kiến thức CNTT cơ bản', aliases: ['it fundamentals', '基本的なit知識', 'kiến thức cntt cơ bản']},
];

export const SKILL_BY_ID = new Map<string, CanonicalSkill>(
  CANONICAL_SKILLS.map(skill => [skill.id, skill]),
);

export const SKILL_IDS = {
  HTML: '00000000-0000-4000-8000-000000000101',
  CSS: '00000000-0000-4000-8000-000000000102',
  JAVASCRIPT: '00000000-0000-4000-8000-000000000103',
  TYPESCRIPT: '00000000-0000-4000-8000-000000000104',
  REACT: '00000000-0000-4000-8000-000000000105',
  NEXTJS: '00000000-0000-4000-8000-000000000106',
  NODEJS: '00000000-0000-4000-8000-000000000107',
  PYTHON: '00000000-0000-4000-8000-000000000108',
  JAVA: '00000000-0000-4000-8000-000000000109',
  SPRING_BOOT: '00000000-0000-4000-8000-000000000110',
  SQL: '00000000-0000-4000-8000-000000000111',
  POSTGRESQL: '00000000-0000-4000-8000-000000000112',
  MYSQL: '00000000-0000-4000-8000-000000000113',
  DATA_ANALYSIS: '00000000-0000-4000-8000-000000000114',
  REST_API: '00000000-0000-4000-8000-000000000115',
  GIT: '00000000-0000-4000-8000-000000000116',
  DOCKER: '00000000-0000-4000-8000-000000000117',
  FIGMA: '00000000-0000-4000-8000-000000000118',
  UI_UX: '00000000-0000-4000-8000-000000000119',
  SOFTWARE_TESTING: '00000000-0000-4000-8000-000000000120',
  PLAYWRIGHT: '00000000-0000-4000-8000-000000000121',
  TEAMWORK: '00000000-0000-4000-8000-000000000122',
  COMMUNICATION: '00000000-0000-4000-8000-000000000123',
  JAPANESE: '00000000-0000-4000-8000-000000000124',
  ENGLISH: '00000000-0000-4000-8000-000000000125',
  IT_FUNDAMENTALS: '00000000-0000-4000-8000-000000000126',
} as const;

export function getSkillLabel(skillId: string, language: Language, skillsList: CanonicalSkill[] = CANONICAL_SKILLS): string {
  const found = skillsList.find(s => s.id === skillId) || SKILL_BY_ID.get(skillId);
  if (!found) return skillId;
  return language === 'vi' ? found.labelVi : found.labelJa;
}

export function resolveSkillByInput(raw: string, skillsList: CanonicalSkill[] = CANONICAL_SKILLS): CanonicalSkill | null {
  const normalized = raw.trim().toLowerCase();
  if (!normalized) return null;
  for (const skill of skillsList) {
    if (
      skill.id.toLowerCase() === normalized ||
      skill.slug.toLowerCase() === normalized ||
      skill.labelJa.toLowerCase() === normalized ||
      skill.labelVi.toLowerCase() === normalized ||
      skill.aliases.some(alias => alias.toLowerCase() === normalized)
    ) {
      return skill;
    }
  }
  return null;
}

export function resolveSkillIdsFromCommaString(raw: string, skillsList: CanonicalSkill[] = CANONICAL_SKILLS): string[] {
  const tokens = String(raw || '')
    .split(/[,，、;；\n]/)
    .map(item => item.trim())
    .filter(Boolean);
  const seen = new Set<string>();
  const resolved: string[] = [];
  for (const token of tokens) {
    const skill = resolveSkillByInput(token, skillsList);
    if (skill && !seen.has(skill.id)) {
      seen.add(skill.id);
      resolved.push(skill.id);
    }
  }
  return resolved;
}

export function formatSkillNames(skillIds: string[], language: Language, skillsList: CanonicalSkill[] = CANONICAL_SKILLS): string {
  return skillIds.map(id => getSkillLabel(id, language, skillsList)).join(', ');
}

export const INDUSTRY_OPTIONS = [
  {value: 'web_software', labelJa: 'Web・ソフトウェア開発', labelVi: 'Phát triển Web & Phần mềm'},
  {value: 'data_ai', labelJa: 'データ分析・AI', labelVi: 'Phân tích dữ liệu & AI'},
  {value: 'qa_testing', labelJa: '品質保証・テスト', labelVi: 'Đảm bảo chất lượng & Kiểm thử'},
  {value: 'ui_ux_design', labelJa: 'UI/UX・デザイン', labelVi: 'Thiết kế UI/UX'},
  {value: 'cloud_enterprise', labelJa: '業務システム・クラウド', labelVi: 'Hệ thống doanh nghiệp & Cloud'},
] as const;

/**
 * Company size bands (Task 07 ①). The value is stored in companies.size_band; a value entered
 * as free text before this list existed is shown as it was entered.
 */
export const COMPANY_SIZE_OPTIONS = [
  {value: '1-10', labelJa: '1〜10名', labelVi: '1–10 nhân sự'},
  {value: '11-50', labelJa: '11〜50名', labelVi: '11–50 nhân sự'},
  {value: '51-100', labelJa: '51〜100名', labelVi: '51–100 nhân sự'},
  {value: '101-300', labelJa: '101〜300名', labelVi: '101–300 nhân sự'},
  {value: '301-1000', labelJa: '301〜1,000名', labelVi: '301–1.000 nhân sự'},
  {value: '1001+', labelJa: '1,001名以上', labelVi: 'Trên 1.000 nhân sự'},
] as const;

export function getCompanySizeLabel(value: string, language: Language): string {
  const found = COMPANY_SIZE_OPTIONS.find(option => option.value === value);
  if (!found) return value;
  return language === 'vi' ? found.labelVi : found.labelJa;
}

export const LOCATION_OPTIONS = [
  {value: 'hanoi', labelJa: 'ハノイ', labelVi: 'Hà Nội'},
  {value: 'hcmc', labelJa: 'ホーチミン', labelVi: 'TP. Hồ Chí Minh'},
  {value: 'danang', labelJa: 'ダナン', labelVi: 'Đà Nẵng'},
  {value: 'tokyo', labelJa: '東京', labelVi: 'Tokyo'},
  {value: 'remote', labelJa: 'フルリモート', labelVi: 'Từ xa (Remote)'},
] as const;

export const DURATION_OPTIONS = [
  {value: '1-2months', labelJa: '1〜2ヶ月', labelVi: '1–2 tháng'},
  {value: '3months', labelJa: '3ヶ月', labelVi: '3 tháng'},
  {value: '6months+', labelJa: '6ヶ月以上', labelVi: '6 tháng trở lên'},
  {value: 'flexible', labelJa: '応相談・柔軟', labelVi: 'Linh hoạt'},
] as const;

export const EXPERIENCE_OPTIONS = [
  {value: 'none', labelJa: '実務経験不要（未経験歓迎）', labelVi: 'Không yêu cầu kinh nghiệm'},
  {value: 'coursework', labelJa: '授業での制作経験あり', labelVi: 'Có kinh nghiệm bài tập môn học'},
  {value: 'project', labelJa: '個人・チーム開発経験あり', labelVi: 'Có dự án cá nhân / nhóm'},
  {value: 'prior_intern', labelJa: 'インターン経験あり', labelVi: 'Đã từng đi thực tập'},
] as const;

export function getIndustryLabel(value: string, lang: Language): string {
  const found = INDUSTRY_OPTIONS.find(opt => opt.value === value);
  return found ? (lang === 'vi' ? found.labelVi : found.labelJa) : value;
}

export function getLocationLabel(value: string, lang: Language): string {
  const found = LOCATION_OPTIONS.find(opt => opt.value === value);
  return found ? (lang === 'vi' ? found.labelVi : found.labelJa) : value;
}

export function getDurationLabel(value: string, lang: Language): string {
  const found = DURATION_OPTIONS.find(opt => opt.value === value);
  return found ? (lang === 'vi' ? found.labelVi : found.labelJa) : value;
}

export function getExperienceLabel(value: string, lang: Language): string {
  const found = EXPERIENCE_OPTIONS.find(opt => opt.value === value);
  return found ? (lang === 'vi' ? found.labelVi : found.labelJa) : value;
}
