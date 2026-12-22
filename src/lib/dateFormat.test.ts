import {describe, expect, it} from 'vitest';
import {formatDateOnly, formatDateTime, formatSchedule, zoneLabel} from './dateFormat';

// 2027-01-15 07:00 UTC = 16:00 in Japan (UTC+9) = 14:00 in Vietnam (UTC+7), same calendar day.
const SAME_DAY = '2027-01-15T07:00:00Z';
// 2027-01-15 16:30 UTC = 2027-01-16 01:30 in Japan, but still 2027-01-15 23:30 in Vietnam.
const CROSS_DAY = '2027-01-15T16:30:00Z';

describe('zoneLabel', () => {
  it('uses JST for Japan and UTC offsets elsewhere', () => {
    const date = new Date(SAME_DAY);
    expect(zoneLabel(date, 'Asia/Tokyo')).toBe('JST');
    expect(zoneLabel(date, 'Asia/Ho_Chi_Minh')).toBe('UTC+7');
    expect(zoneLabel(date, 'Asia/Kolkata')).toBe('UTC+5:30');
    expect(zoneLabel(date, 'UTC')).toBe('UTC+0');
  });
});

describe('formatDateTime', () => {
  it('formats a timestamp in the given zone with its label (ja: YYYY/MM/DD HH:mm JST)', () => {
    expect(formatDateTime(SAME_DAY, 'ja', 'Asia/Tokyo')).toBe('2027/01/15 16:00 JST');
    expect(formatDateTime(SAME_DAY, 'vi', 'Asia/Ho_Chi_Minh')).toContain('14:00');
    expect(formatDateTime(SAME_DAY, 'vi', 'Asia/Ho_Chi_Minh')).toMatch(/UTC\+7$/);
  });

  it('returns null for empty or invalid values', () => {
    expect(formatDateTime('', 'ja')).toBeNull();
    expect(formatDateTime('not a date', 'ja')).toBeNull();
  });
});

describe('formatSchedule (appointments in Japan and Vietnam time)', () => {
  it('shows Japan time first in Japanese and Vietnam time first in Vietnamese', () => {
    const ja = formatSchedule(SAME_DAY, 'ja')!;
    expect(ja.primaryZone).toBe('japan');
    expect(ja.primary).toContain('2027/01/15');
    expect(ja.primary).toContain('(金)');
    expect(ja.primary).toContain('16:00');
    expect(ja.secondaryZone).toBe('vietnam');
    expect(ja.secondary).toBe('14:00');

    const vi = formatSchedule(SAME_DAY, 'vi')!;
    expect(vi.primaryZone).toBe('vietnam');
    expect(vi.primary).toContain('14:00');
    expect(vi.secondaryZone).toBe('japan');
    expect(vi.secondary).toBe('16:00');
  });

  it('adds the date to the second time when the calendar day differs', () => {
    const ja = formatSchedule(CROSS_DAY, 'ja')!;
    expect(ja.primary).toContain('2027/01/16');
    expect(ja.primary).toContain('01:30');
    expect(ja.secondary).toContain('2027/01/15');
    expect(ja.secondary).toContain('23:30');
  });

  it('returns null for empty or invalid values', () => {
    expect(formatSchedule('', 'ja')).toBeNull();
    expect(formatSchedule('2027-13-45', 'vi')).toBeNull();
  });
});

describe('formatDateOnly', () => {
  it('shows a calendar date with the weekday in Japanese', () => {
    expect(formatDateOnly('2027-02-15', 'ja')).toBe('2027/02/15(月)');
  });

  it('returns null for empty or invalid values', () => {
    expect(formatDateOnly('', 'ja')).toBeNull();
    expect(formatDateOnly('xx', 'vi')).toBeNull();
  });
});
