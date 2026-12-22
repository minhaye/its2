import type {Language} from '../../types';
import type {Currency, InternshipModel, SalaryType, SalaryUnit, StudentProfileModel} from '../types';

/**
 * MVP修正方針 F1 ③ / F2 ③④: pay of a listing and the student's desired pay.
 * Mirrors the CHECK constraints of migration 20261222000100 (internships_salary_check,
 * student_profiles_desired_salary_check).
 */
export const SALARY_TYPES: SalaryType[] = ['undisclosed', 'unpaid', 'hourly', 'daily', 'monthly', 'fixed'];
export const PAID_SALARY_TYPES: SalaryType[] = ['hourly', 'daily', 'monthly', 'fixed'];
export const SALARY_UNITS: SalaryUnit[] = ['hourly', 'daily', 'monthly'];
export const CURRENCIES: Currency[] = ['VND', 'JPY'];
export const MAX_SALARY_AMOUNT = 1_000_000_000;

export type SalaryFields = Pick<InternshipModel, 'salaryType' | 'salaryMin' | 'salaryMax' | 'salaryCurrency'>;
export type DesiredSalaryFields = Pick<StudentProfileModel, 'desiredSalaryMin' | 'desiredSalaryUnit' | 'desiredSalaryCurrency'>;
type Translate = (key: string, params?: Record<string, string | number>) => string;

export const UNDISCLOSED_SALARY: SalaryFields = {
  salaryType: 'undisclosed',
  salaryMin: null,
  salaryMax: null,
  salaryCurrency: 'VND',
};

export const EMPTY_DESIRED_SALARY: DesiredSalaryFields = {
  desiredSalaryMin: null,
  desiredSalaryUnit: 'monthly',
  desiredSalaryCurrency: 'VND',
};

export function isSalaryType(value: unknown): value is SalaryType {
  return typeof value === 'string' && (SALARY_TYPES as string[]).includes(value);
}

export function isSalaryUnit(value: unknown): value is SalaryUnit {
  return typeof value === 'string' && (SALARY_UNITS as string[]).includes(value);
}

export function isCurrency(value: unknown): value is Currency {
  return typeof value === 'string' && (CURRENCIES as string[]).includes(value);
}

export function isPaidSalaryType(type: SalaryType): boolean {
  return PAID_SALARY_TYPES.includes(type);
}

/** A whole amount between 1 and MAX_SALARY_AMOUNT. */
export function isValidSalaryAmount(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= MAX_SALARY_AMOUNT;
}

/**
 * Reads an amount typed by a user: plain digits, or groups of three digits with one kind of
 * separator (1,200,000 / 1.200.000 / 1 200 000; full-width input is accepted). '' gives null;
 * anything else (decimals such as 4.5, units such as 4万, negative numbers) gives NaN.
 */
export function parseSalaryAmount(raw: string): number | null {
  const text = raw.normalize('NFKC').trim();
  if (!text) return null;
  if (/^\d+$/.test(text)) return Number(text);
  if (/^\d{1,3}([,. ])\d{3}(?:\1\d{3})*$/.test(text)) return Number(text.replace(/[,. ]/g, ''));
  return Number.NaN;
}

/** Values read from storage (database row or browser sandbox) with the column defaults applied. */
export function normalizeSalaryFields(raw: Partial<Record<keyof SalaryFields, unknown>>): SalaryFields {
  const salaryType = isSalaryType(raw.salaryType) ? raw.salaryType : 'undisclosed';
  const salaryCurrency = isCurrency(raw.salaryCurrency) ? raw.salaryCurrency : 'VND';
  if (!isPaidSalaryType(salaryType)) return {salaryType, salaryMin: null, salaryMax: null, salaryCurrency};
  const salaryMin = typeof raw.salaryMin === 'number' ? raw.salaryMin : null;
  const salaryMax = typeof raw.salaryMax === 'number' ? raw.salaryMax : null;
  return {salaryType, salaryMin, salaryMax, salaryCurrency};
}

export function normalizeDesiredSalaryFields(raw: Partial<Record<keyof DesiredSalaryFields, unknown>>): DesiredSalaryFields {
  return {
    desiredSalaryMin: typeof raw.desiredSalaryMin === 'number' ? raw.desiredSalaryMin : null,
    desiredSalaryUnit: isSalaryUnit(raw.desiredSalaryUnit) ? raw.desiredSalaryUnit : 'monthly',
    desiredSalaryCurrency: isCurrency(raw.desiredSalaryCurrency) ? raw.desiredSalaryCurrency : 'VND',
  };
}

/** 3,000,000 VND / 1,200円 (ja); 3.000.000 VND / 1.200 yên (vi). */
export function formatSalaryAmount(amount: number, currency: Currency, language: Language): string {
  const digits = new Intl.NumberFormat(language === 'vi' ? 'vi-VN' : 'ja-JP', {maximumFractionDigits: 0}).format(amount);
  if (currency === 'JPY') return language === 'vi' ? `${digits} yên` : `${digits}円`;
  return `${digits} VND`;
}

function formatRange(min: number, max: number | null, currency: Currency, language: Language): string {
  if (max === null || max === min) return formatSalaryAmount(min, currency, language);
  const separator = language === 'vi' ? '–' : '〜';
  if (currency === 'JPY' && language === 'ja') {
    // 1,200〜1,500円: the unit is written once, after the range.
    const fmt = new Intl.NumberFormat('ja-JP', {maximumFractionDigits: 0});
    return `${fmt.format(min)}${separator}${fmt.format(max)}円`;
  }
  const fmt = new Intl.NumberFormat(language === 'vi' ? 'vi-VN' : 'ja-JP', {maximumFractionDigits: 0});
  const unit = currency === 'JPY' ? ' yên' : ' VND';
  return `${fmt.format(min)}${separator}${fmt.format(max)}${unit}`;
}

/** 月給 3,000,000〜5,000,000 VND / 無給 / 未公開 (ja); 3.000.000–5.000.000 VND/tháng (vi). */
export function formatSalary(fields: SalaryFields, language: Language, t: Translate): string {
  if (!isPaidSalaryType(fields.salaryType) || !isValidSalaryAmount(fields.salaryMin)) {
    return t(fields.salaryType === 'unpaid' ? 'salary.type.unpaid' : 'common.undisclosed');
  }
  const amount = formatRange(fields.salaryMin, fields.salaryMax, fields.salaryCurrency, language);
  return t(`salary.format.${fields.salaryType}`, {amount});
}

/** 月給 4,000,000 VND以上 (ja); Từ 4.000.000 VND/tháng (vi); '' when not entered. */
export function formatDesiredSalary(fields: DesiredSalaryFields, language: Language, t: Translate): string {
  if (!isValidSalaryAmount(fields.desiredSalaryMin)) return '';
  const amount = formatSalaryAmount(fields.desiredSalaryMin, fields.desiredSalaryCurrency, language);
  return t(`salary.desired.${fields.desiredSalaryUnit}`, {amount});
}

/**
 * Pay filter "at or above my desired pay": true when the listing pays in the same unit and
 * currency and its range reaches the desired amount (upper end, or the amount when there is no
 * upper end). Different units or currencies are not converted, so they never match; a total for
 * the whole period ('fixed') is not comparable with a rate.
 */
export function meetsDesiredSalary(listing: SalaryFields, desired: DesiredSalaryFields): boolean {
  if (!isValidSalaryAmount(desired.desiredSalaryMin)) return false;
  if (!isValidSalaryAmount(listing.salaryMin)) return false;
  if (listing.salaryType !== desired.desiredSalaryUnit) return false;
  if (listing.salaryCurrency !== desired.desiredSalaryCurrency) return false;
  const top = listing.salaryMax ?? listing.salaryMin;
  return top >= desired.desiredSalaryMin;
}
