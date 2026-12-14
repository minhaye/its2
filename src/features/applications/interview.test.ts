import {describe, expect, it} from 'vitest';
import {
  applicationGuidanceKey,
  interviewDateError,
  interviewInstant,
  interviewLocationError,
  isUpcomingInterview,
} from './interview';
import type {ApplicationModel} from '../types';

function makeApp(overrides: Partial<ApplicationModel> = {}): ApplicationModel {
  return {
    id: 'app-test',
    studentId: 's1',
    internshipId: 'j1',
    companyId: 'c1',
    selectedProjectIds: ['p1'],
    coverMessage: 'Test',
    status: 'reviewing',
    interviewAt: '',
    interviewLocation: '',
    nextStepNote: '',
    companyFeedback: '',
    createdAt: '2026-12-01T09:00:00Z',
    updatedAt: '2026-12-01T09:00:00Z',
    ...overrides,
  };
}

describe('interview lifecycle helpers', () => {
  const now = Date.parse('2026-12-14T12:00:00Z');

  it('parses valid ISO timestamps and rejects missing offsets or impossible dates', () => {
    expect(interviewInstant('2027-01-15T14:00:00+07:00')).toBe(Date.parse('2027-01-15T07:00:00Z'));
    expect(Number.isNaN(interviewInstant(''))).toBe(true);
    expect(Number.isNaN(interviewInstant('2027-01-15T14:00'))).toBe(true);
    expect(Number.isNaN(interviewInstant('2026-02-30T10:00:00Z'))).toBe(true);
    expect(Number.isNaN(interviewInstant('not-a-date'))).toBe(true);
  });

  it('requires a valid future date when scheduling or changing an interview', () => {
    const reviewing = makeApp({status: 'reviewing', interviewAt: ''});
    expect(interviewDateError(reviewing, 'reviewing', undefined, now)).toBeUndefined();
    expect(interviewDateError(reviewing, 'interview', undefined, now)).toBe('errors.interview_required');
    expect(interviewDateError(reviewing, 'interview', '', now)).toBe('errors.interview_required');
    expect(interviewDateError(reviewing, 'interview', '2026-02-30T10:00:00Z', now)).toBe('errors.interview_invalid');
    expect(interviewDateError(reviewing, 'interview', '2026-12-14T11:59:00Z', now)).toBe('errors.interview_past');
    expect(interviewDateError(reviewing, 'interview', '2027-01-15T07:00:00Z', now)).toBeUndefined();
  });

  it('preserves historical past interview dates on unrelated edits, but rejects re-entering interview with a past date', () => {
    const historical = makeApp({status: 'interview', interviewAt: '2026-12-10T07:00:00Z'});
    expect(interviewDateError(historical, 'interview', undefined, now)).toBeUndefined();
    expect(interviewDateError(historical, 'interview', '2026-12-10T07:00:00Z', now)).toBeUndefined();
    expect(interviewDateError(historical, 'accepted', undefined, now)).toBeUndefined();
    expect(interviewDateError(historical, 'interview', '2026-12-11T07:00:00Z', now)).toBe('errors.interview_past');

    const movedToReviewing = makeApp({status: 'reviewing', interviewAt: '2026-12-10T07:00:00Z'});
    expect(interviewDateError(movedToReviewing, 'interview', undefined, now)).toBe('errors.interview_past');
  });

  it('validates interview locations: allows physical names and http(s) URLs, rejects unsafe schemes', () => {
    expect(interviewLocationError('')).toBeUndefined();
    expect(interviewLocationError('  ')).toBeUndefined();
    expect(interviewLocationError('ハノイオフィス 会議室A')).toBeUndefined();
    expect(interviewLocationError('Room: 301 / オンライン面談（デモ）')).toBeUndefined();
    expect(interviewLocationError('https://meet.example.com/room-1')).toBeUndefined();
    expect(interviewLocationError('http://localhost:8080/call')).toBeUndefined();

    for (const bad of [
      'javascript:alert(1)',
      'JAVASCRIPT:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'vbscript:msgbox(1)',
      'ftp://files.example.com/room',
      'file:///etc/passwd',
      'https://',
      'https://meet.example.com/room 1',
    ]) {
      expect(interviewLocationError(bad)).toBe('errors.interview_location_invalid');
    }
  });

  it('computes upcoming status and guidance keys consistently', () => {
    const future = makeApp({status: 'interview', interviewAt: '2026-12-20T07:00:00Z'});
    const past = makeApp({status: 'interview', interviewAt: '2026-12-10T07:00:00Z'});
    const unscheduled = makeApp({status: 'interview', interviewAt: ''});

    expect(isUpcomingInterview(future, now)).toBe(true);
    expect(isUpcomingInterview(past, now)).toBe(false);
    expect(isUpcomingInterview(unscheduled, now)).toBe(false);

    expect(applicationGuidanceKey(future, now)).toBe('applications.guidance.interview');
    expect(applicationGuidanceKey(past, now)).toBe('applications.guidance.interviewPast');
    expect(applicationGuidanceKey(unscheduled, now)).toBe('applications.guidance.interviewUnscheduled');
    expect(applicationGuidanceKey(makeApp({status: 'reviewing'}), now)).toBe('applications.guidance.reviewing');
  });
});
