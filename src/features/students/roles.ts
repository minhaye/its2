import type {Language} from '../../types';

/**
 * Interview 2 policy F1 ④: desired roles are picked from a list instead of typed.
 * Stored values are the language-neutral keys below; any other stored string is a custom role
 * the student typed ("その他") and is shown as written (user content is never translated).
 * Aliases let the desired-role signal recognise Japanese, Vietnamese and English listing titles.
 */
export interface RoleOption {
  value: string;
  labelJa: string;
  labelVi: string;
  aliases: string[];
}

export const ROLE_OPTIONS: RoleOption[] = [
  {value: 'frontend', labelJa: 'フロントエンドエンジニア', labelVi: 'Lập trình viên Frontend', aliases: ['frontend', 'front-end', 'フロントエンド', 'web開発', 'web development', 'lập trình web']},
  {value: 'backend', labelJa: 'バックエンドエンジニア', labelVi: 'Lập trình viên Backend', aliases: ['backend', 'back-end', 'バックエンド', 'サーバーサイド', 'api開発', 'api development']},
  {value: 'fullstack', labelJa: 'フルスタックエンジニア', labelVi: 'Lập trình viên Fullstack', aliases: ['fullstack', 'full-stack', 'full stack', 'フルスタック', 'web開発']},
  {value: 'mobile', labelJa: 'モバイルアプリエンジニア', labelVi: 'Lập trình ứng dụng di động', aliases: ['mobile', 'モバイル', 'スマホアプリ', 'ios', 'android', 'flutter', 'di động']},
  {value: 'data', labelJa: 'データアナリスト', labelVi: 'Chuyên viên phân tích dữ liệu', aliases: ['data', 'データ', 'analyst', 'アナリスト', 'phân tích dữ liệu', 'dữ liệu']},
  {value: 'ai', labelJa: 'AI・機械学習エンジニア', labelVi: 'Kỹ sư AI / Machine Learning', aliases: ['machine learning', '機械学習', '人工知能', 'aiエンジニア', 'ai開発', 'trí tuệ nhân tạo']},
  {value: 'qa', labelJa: 'QA・テストエンジニア', labelVi: 'Kỹ sư kiểm thử (QA/Tester)', aliases: ['qa', 'テスト', 'test', 'tester', 'kiểm thử', '品質保証']},
  {value: 'infra', labelJa: 'インフラ・クラウドエンジニア', labelVi: 'Kỹ sư hạ tầng / Cloud', aliases: ['インフラ', 'クラウド', 'infra', 'cloud', 'devops', 'hạ tầng']},
  {value: 'uiux', labelJa: 'UI/UXデザイナー', labelVi: 'Nhà thiết kế UI/UX', aliases: ['ui/ux', 'uiux', 'ux', 'デザイン', 'デザイナー', 'design', 'thiết kế']},
  {value: 'brse', labelJa: 'ブリッジSE', labelVi: 'Kỹ sư cầu nối (BrSE)', aliases: ['brse', 'ブリッジse', 'ブリッジエンジニア', 'bridge se', 'bridge engineer', 'kỹ sư cầu nối']},
  {value: 'pm', labelJa: 'プロダクトマネージャー・企画', labelVi: 'Quản lý sản phẩm / BA', aliases: ['プロダクトマネージャー', 'product manager', '企画', 'business analyst', 'ビジネスアナリスト', 'quản lý sản phẩm']},
  {value: 'security', labelJa: 'セキュリティエンジニア', labelVi: 'Kỹ sư bảo mật', aliases: ['セキュリティ', 'security', 'bảo mật']},
];

const ROLE_BY_VALUE = new Map(ROLE_OPTIONS.map(role => [role.value, role]));

export function isRoleKey(value: string): boolean {
  return ROLE_BY_VALUE.has(value);
}

/** Display label: predefined roles are translated; custom roles are shown as typed. */
export function getRoleLabel(value: string, language: Language): string {
  const role = ROLE_BY_VALUE.get(value);
  if (!role) return value;
  return language === 'vi' ? role.labelVi : role.labelJa;
}

/** Terms to look for in a listing title for one stored desired role. */
export function roleSearchTerms(value: string): string[] {
  const role = ROLE_BY_VALUE.get(normalizeRoleValue(value));
  return role ? role.aliases : [value];
}

/**
 * A stored role as a key when possible: a key stays a key, and text saved before the role list
 * existed that equals a predefined role's Japanese or Vietnamese label becomes that key.
 */
export function normalizeRoleValue(value: string): string {
  const trimmed = value.trim();
  if (ROLE_BY_VALUE.has(trimmed)) return trimmed;
  const lower = trimmed.toLowerCase();
  const found = ROLE_OPTIONS.find(role => role.labelJa.toLowerCase() === lower || role.labelVi.toLowerCase() === lower);
  return found ? found.value : trimmed;
}

/** Splits stored roles into predefined keys and custom text (for the profile form). */
export function splitStoredRoles(roles: string[]): {keys: string[]; custom: string[]} {
  const normalized = [...new Set(roles.map(normalizeRoleValue).filter(Boolean))];
  return {keys: normalized.filter(isRoleKey), custom: normalized.filter(role => !isRoleKey(role))};
}

/** Custom roles typed by the student: comma / 、 / semicolon separated. */
export function parseCustomRoles(text: string): string[] {
  return text
    .split(/[,，、;；]/)
    .map(value => value.trim())
    .filter(Boolean);
}

/** Final stored list: keys first (in option order), then custom roles, without duplicates. */
export function combineRoles(keys: string[], customText: string): string[] {
  const ordered = ROLE_OPTIONS.map(role => role.value).filter(value => keys.includes(value));
  return [...new Set([...ordered, ...parseCustomRoles(customText)])];
}
