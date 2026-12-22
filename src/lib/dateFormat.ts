import type {Language} from '../types';

/**
 * Date/time display rules for a Japan–Vietnam product.
 * - Timestamps (sent, received, updated) are shown in the viewer's time zone with a zone label,
 *   so a Japanese and a Vietnamese user never read the same clock time differently.
 * - Appointments (interviews, briefings, task deadlines) are shown in both Japan time and Vietnam
 *   time, because the two parties usually sit in different zones.
 */
export const JAPAN_TIME_ZONE = 'Asia/Tokyo';
export const VIETNAM_TIME_ZONE = 'Asia/Ho_Chi_Minh';

function localeOf(language: Language): string {
  return language === 'vi' ? 'vi-VN' : 'ja-JP';
}

export function parseInstant(value: string): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** UTC offset in minutes of `timeZone` (default: the viewer's zone) at that instant. */
export function zoneOffsetMinutes(date: Date, timeZone?: string): number {
  const part =
    new Intl.DateTimeFormat('en-US', {timeZone, timeZoneName: 'longOffset'})
      .formatToParts(date)
      .find(p => p.type === 'timeZoneName')?.value || 'GMT';
  const match = part.match(/GMT([+-])(\d{1,2}):?(\d{2})?/);
  if (!match) return 0;
  const total = Number(match[2]) * 60 + Number(match[3] || 0);
  return match[1] === '-' ? -total : total;
}

/** "JST" for UTC+9 (the label Japanese users expect); otherwise "UTC+7", "UTC-5:30" and so on. */
export function zoneLabel(date: Date, timeZone?: string): string {
  const minutes = zoneOffsetMinutes(date, timeZone);
  if (minutes === 540) return 'JST';
  const sign = minutes < 0 ? '-' : '+';
  const abs = Math.abs(minutes);
  const hours = Math.floor(abs / 60);
  const rest = abs % 60;
  return `UTC${sign}${hours}${rest ? `:${String(rest).padStart(2, '0')}` : ''}`;
}

/** Timestamp in the viewer's zone, e.g. "2026/12/22 14:00 JST" or "12:00 22/12/2026 UTC+7". */
export function formatDateTime(value: string, language: Language, timeZone?: string): string | null {
  const date = parseInstant(value);
  if (!date) return null;
  const text = new Intl.DateTimeFormat(localeOf(language), {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone,
  }).format(date);
  return `${text} ${zoneLabel(date, timeZone)}`;
}

export interface ScheduleText {
  /** Full date, weekday and time in the first zone (Japan for the ja UI, Vietnam for the vi UI). */
  primary: string;
  primaryZone: 'japan' | 'vietnam';
  /** Time in the other zone; includes the date only when the calendar day differs. */
  secondary: string;
  secondaryZone: 'japan' | 'vietnam';
}

export function formatSchedule(value: string, language: Language): ScheduleText | null {
  const date = parseInstant(value);
  if (!date) return null;
  const locale = localeOf(language);
  const zones: Array<['japan' | 'vietnam', string]> =
    language === 'vi'
      ? [['vietnam', VIETNAM_TIME_ZONE], ['japan', JAPAN_TIME_ZONE]]
      : [['japan', JAPAN_TIME_ZONE], ['vietnam', VIETNAM_TIME_ZONE]];
  const full = (timeZone: string) =>
    new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      timeZone,
    }).format(date);
  const timeOnly = (timeZone: string) =>
    new Intl.DateTimeFormat(locale, {hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone}).format(date);
  const dayKey = (timeZone: string) =>
    new Intl.DateTimeFormat('en-CA', {year: 'numeric', month: '2-digit', day: '2-digit', timeZone}).format(date);
  const [[firstName, firstZone], [secondName, secondZone]] = zones;
  return {
    primary: full(firstZone),
    primaryZone: firstName,
    secondary: dayKey(firstZone) === dayKey(secondZone) ? timeOnly(secondZone) : full(secondZone),
    secondaryZone: secondName,
  };
}

/** Calendar date (YYYY-MM-DD or ISO). ja: "2027/02/15(月)"; vi: "15 thg 2, 2027". */
export function formatDateOnly(value: string, language: Language): string | null {
  if (!value) return null;
  const date = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(
    localeOf(language),
    language === 'vi' ? {dateStyle: 'medium'} : {year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short'},
  ).format(date);
}

/** The viewer's zone label for datetime-local inputs, e.g. "JST" or "UTC+7". */
export function viewerZoneLabel(now: Date = new Date()): string {
  return zoneLabel(now);
}
