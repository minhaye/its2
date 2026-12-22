import {describe, expect, it} from 'vitest';
import {translate} from '../../lib/i18n';
import type {Language} from '../../types';
import {
  EMPTY_DESIRED_SALARY,
  formatDesiredSalary,
  formatSalary,
  isValidSalaryAmount,
  meetsDesiredSalary,
  normalizeDesiredSalaryFields,
  normalizeSalaryFields,
  parseSalaryAmount,
  UNDISCLOSED_SALARY,
  type DesiredSalaryFields,
  type SalaryFields,
} from './salary';

const tr = (language: Language) => (key: string, params?: Record<string, string | number>) =>
  translate(key, language, params);
const ja = tr('ja');
const vi = tr('vi');

function pay(patch: Partial<SalaryFields>): SalaryFields {
  return {...UNDISCLOSED_SALARY, ...patch};
}

describe('listing pay display (MVP修正方針 F2 ③)', () => {
  it('formats rates and ranges in Japanese and Vietnamese', () => {
    const monthly = pay({salaryType: 'monthly', salaryMin: 3_000_000, salaryMax: 5_000_000});
    expect(formatSalary(monthly, 'ja', ja)).toBe('月給 3,000,000〜5,000,000 VND');
    expect(formatSalary(monthly, 'vi', vi)).toBe('3.000.000–5.000.000 VND/tháng');

    const hourlyYen = pay({salaryType: 'hourly', salaryMin: 1200, salaryMax: 1500, salaryCurrency: 'JPY'});
    expect(formatSalary(hourlyYen, 'ja', ja)).toBe('時給 1,200〜1,500円');
    expect(formatSalary(hourlyYen, 'vi', vi)).toBe('1.200–1.500 yên/giờ');
    expect(formatSalary({...hourlyYen, salaryMax: null}, 'ja', ja)).toBe('時給 1,200円');

    expect(formatSalary(pay({salaryType: 'daily', salaryMin: 200_000, salaryMax: 200_000}), 'ja', ja)).toBe('日給 200,000 VND');
    expect(formatSalary(pay({salaryType: 'fixed', salaryMin: 10_000_000}), 'ja', ja)).toBe('期間中の総額 10,000,000 VND');
    expect(formatSalary(pay({salaryType: 'fixed', salaryMin: 10_000_000}), 'vi', vi)).toBe('Trọn gói 10.000.000 VND cho cả kỳ');
  });

  it('shows 未公開 or 無給 instead of an amount, never 0', () => {
    expect(formatSalary(UNDISCLOSED_SALARY, 'ja', ja)).toBe('未公開');
    expect(formatSalary(UNDISCLOSED_SALARY, 'vi', vi)).toBe('Chưa công bố');
    expect(formatSalary(pay({salaryType: 'unpaid'}), 'ja', ja)).toBe('無給');
    expect(formatSalary(pay({salaryType: 'unpaid'}), 'vi', vi)).toBe('Không lương');
    // A paid type whose amount is missing (incomplete data) is treated as not disclosed.
    expect(formatSalary(pay({salaryType: 'monthly', salaryMin: null}), 'ja', ja)).toBe('未公開');
  });

  it('applies the column defaults to stored rows', () => {
    expect(normalizeSalaryFields({})).toEqual(UNDISCLOSED_SALARY);
    expect(normalizeSalaryFields({salaryType: 'yearly', salaryMin: 5, salaryCurrency: 'USD'})).toEqual(UNDISCLOSED_SALARY);
    expect(normalizeSalaryFields({salaryType: 'unpaid', salaryMin: 5, salaryMax: 9})).toEqual({
      ...UNDISCLOSED_SALARY,
      salaryType: 'unpaid',
    });
    expect(normalizeSalaryFields({salaryType: 'monthly', salaryMin: 5, salaryMax: null, salaryCurrency: 'JPY'})).toEqual({
      salaryType: 'monthly',
      salaryMin: 5,
      salaryMax: null,
      salaryCurrency: 'JPY',
    });
  });
});

describe('desired pay (MVP修正方針 F1 ③)', () => {
  const desired: DesiredSalaryFields = {desiredSalaryMin: 4_000_000, desiredSalaryUnit: 'monthly', desiredSalaryCurrency: 'VND'};

  it('formats the optional desired pay, and nothing when it is not entered', () => {
    expect(formatDesiredSalary(desired, 'ja', ja)).toBe('月給 4,000,000 VND以上');
    expect(formatDesiredSalary(desired, 'vi', vi)).toBe('Từ 4.000.000 VND/tháng');
    expect(formatDesiredSalary({...desired, desiredSalaryUnit: 'hourly', desiredSalaryCurrency: 'JPY', desiredSalaryMin: 1100}, 'ja', ja)).toBe(
      '時給 1,100円以上',
    );
    expect(formatDesiredSalary(EMPTY_DESIRED_SALARY, 'ja', ja)).toBe('');
  });

  it('applies the column defaults to stored profiles', () => {
    expect(normalizeDesiredSalaryFields({})).toEqual(EMPTY_DESIRED_SALARY);
    expect(normalizeDesiredSalaryFields({desiredSalaryMin: 'x', desiredSalaryUnit: 'yearly', desiredSalaryCurrency: 'USD'})).toEqual(
      EMPTY_DESIRED_SALARY,
    );
  });

  it('matches "at or above my desired pay" only in the same unit and currency (F2 ④)', () => {
    const monthly = (salaryMin: number, salaryMax: number | null = null) => pay({salaryType: 'monthly', salaryMin, salaryMax});
    expect(meetsDesiredSalary(monthly(4_000_000), desired)).toBe(true);
    expect(meetsDesiredSalary(monthly(3_000_000, 4_500_000), desired)).toBe(true);
    expect(meetsDesiredSalary(monthly(3_000_000, 3_999_999), desired)).toBe(false);
    expect(meetsDesiredSalary(monthly(3_999_999), desired)).toBe(false);
    // No conversion between units or currencies, and a total for the period is not a rate.
    expect(meetsDesiredSalary(pay({salaryType: 'hourly', salaryMin: 9_000_000}), desired)).toBe(false);
    expect(meetsDesiredSalary({...monthly(9_000_000), salaryCurrency: 'JPY'}, desired)).toBe(false);
    expect(meetsDesiredSalary(pay({salaryType: 'fixed', salaryMin: 90_000_000}), desired)).toBe(false);
    expect(meetsDesiredSalary(UNDISCLOSED_SALARY, desired)).toBe(false);
    expect(meetsDesiredSalary(pay({salaryType: 'unpaid'}), desired)).toBe(false);
    // Without a desired amount nothing is "above" it.
    expect(meetsDesiredSalary(monthly(9_000_000), EMPTY_DESIRED_SALARY)).toBe(false);
  });
});

describe('typed amounts', () => {
  it('accepts digits, group separators and full-width input', () => {
    expect(parseSalaryAmount('')).toBeNull();
    expect(parseSalaryAmount('   ')).toBeNull();
    expect(parseSalaryAmount('4000000')).toBe(4_000_000);
    expect(parseSalaryAmount('4,000,000')).toBe(4_000_000);
    expect(parseSalaryAmount('4.000.000')).toBe(4_000_000);
    expect(parseSalaryAmount('4 000 000')).toBe(4_000_000);
    expect(parseSalaryAmount('４，０００，０００')).toBe(4_000_000);
    expect(parseSalaryAmount('１２００')).toBe(1200);
  });

  it('rejects decimals, units, signs and inconsistent grouping', () => {
    for (const raw of ['4.5', '1,200.50', '4万', '-5', '+5', '1,20,000', '1,200.000', '12,00', 'abc', '1e6']) {
      expect(parseSalaryAmount(raw), raw).toBeNaN();
    }
  });

  it('allows whole amounts of 1 to 1,000,000,000 (internships_salary_check)', () => {
    expect(isValidSalaryAmount(1)).toBe(true);
    expect(isValidSalaryAmount(1_000_000_000)).toBe(true);
    expect(isValidSalaryAmount(0)).toBe(false);
    expect(isValidSalaryAmount(1_000_000_001)).toBe(false);
    expect(isValidSalaryAmount(1.5)).toBe(false);
    expect(isValidSalaryAmount(Number.NaN)).toBe(false);
    expect(isValidSalaryAmount(null)).toBe(false);
  });
});
