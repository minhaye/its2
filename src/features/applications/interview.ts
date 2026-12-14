import type {ApplicationModel} from '../types';

export function interviewInstant(value: string): number {
  const parts = /^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/.exec(value);
  if (!parts) return NaN;
  const day = new Date(`${parts[1]}T00:00:00Z`);
  // Date.parse can normalize impossible calendar dates, such as February 30.
  if (!Number.isFinite(day.getTime()) || !day.toISOString().startsWith(parts[1])) return NaN;
  return Date.parse(value);
}

export function interviewDateError(
  application: Pick<ApplicationModel, 'status' | 'interviewAt'>,
  status: ApplicationModel['status'],
  proposedDate: string | undefined,
  now = Date.now(),
) {
  const value = proposedDate ?? application.interviewAt;
  const scheduling = status === 'interview' && application.status !== 'interview';
  if (status !== 'interview' && value === application.interviewAt) return;
  if (!value) return status === 'interview' ? 'errors.interview_required' : undefined;
  const instant = interviewInstant(value);
  if (!Number.isFinite(instant)) return 'errors.interview_invalid';
  if (!scheduling && (value === application.interviewAt || instant === interviewInstant(application.interviewAt))) return;
  if (instant <= now) return 'errors.interview_past';
}

export function isUpcomingInterview(
  application: Pick<ApplicationModel, 'status' | 'interviewAt'>,
  now = Date.now(),
): boolean {
  return application.status === 'interview' && interviewInstant(application.interviewAt) > now;
}

export function interviewLocationError(location: string): string | undefined {
  const trimmed = location.trim();
  if (!trimmed) return undefined;
  if (/^(?:javascript|vbscript|data|file|blob|ftp|ftps|mailto|tel|about|chrome|edge):/i.test(trimmed)) {
    return 'errors.interview_location_invalid';
  }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed) && !/^https?:\/\//i.test(trimmed)) {
    return 'errors.interview_location_invalid';
  }
  if (/^https?:\/\//i.test(trimmed)) {
    if (/\s/.test(trimmed)) return 'errors.interview_location_invalid';
    try {
      const parsed = new URL(trimmed);
      if (!parsed.hostname) return 'errors.interview_location_invalid';
    } catch {
      return 'errors.interview_location_invalid';
    }
  }
  return undefined;
}

export function applicationGuidanceKey(application: ApplicationModel, now = Date.now()): string {
  if (application.status !== 'interview') return `applications.guidance.${application.status}`;
  const instant = interviewInstant(application.interviewAt);
  if (!Number.isFinite(instant)) return 'applications.guidance.interviewUnscheduled';
  return instant <= now ? 'applications.guidance.interviewPast' : 'applications.guidance.interview';
}
