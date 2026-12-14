import {act, renderHook} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import {isContactReleasedToStudent, isScoutableVisibility} from './domainRules';
import {clearAllFormDrafts, isoToLocalInput, localInputToIso, useFormDraft} from './formUtils';

describe('datetime-local round trip (interview and presentation times)', () => {
  it('converts local input to UTC ISO and back without shifting the time', () => {
    const iso = localInputToIso('2027-02-01T09:30');
    expect(iso).toBe(new Date(2027, 1, 1, 9, 30).toISOString());
    expect(isoToLocalInput(iso)).toBe('2027-02-01T09:30');
    // Re-saving an unchanged form must keep the same instant.
    expect(localInputToIso(isoToLocalInput(iso))).toBe(iso);
  });

  it('treats empty or invalid values as empty', () => {
    expect(localInputToIso('')).toBe('');
    expect(localInputToIso('not a date')).toBe('');
    expect(localInputToIso('2026-02-30T10:00')).toBe('');
    expect(isoToLocalInput('')).toBe('');
    expect(isoToLocalInput(null)).toBe('');
    expect(isoToLocalInput('garbage')).toBe('');
  });
});

describe('useFormDraft (preserved form drafts)', () => {
  const base = {name: 'Mirai', skills: ['react'] as string[]};

  it('restores unsaved input after the form unmounts, and commit clears it', () => {
    const first = renderHook(() => useFormDraft('test-form', base));
    act(() => first.result.current.set('name', 'Mirai T.'));
    first.unmount();

    const second = renderHook(() => useFormDraft('test-form', base));
    expect(second.result.current.values.name).toBe('Mirai T.');
    expect(second.result.current.restored).toBe(true);

    act(() => second.result.current.commit());
    second.unmount();
    const third = renderHook(() => useFormDraft('test-form', base));
    expect(third.result.current.restored).toBe(false);
  });

  it('discard returns to the saved values', () => {
    const first = renderHook(() => useFormDraft('discard-form', base));
    act(() => first.result.current.set('skills', ['react', 'figma']));
    first.unmount();
    const second = renderHook(() => useFormDraft('discard-form', base));
    act(() => second.result.current.discard());
    expect(second.result.current.values).toEqual(base);
    expect(second.result.current.restored).toBe(false);
  });

  it('stores only the edited fields, so values saved elsewhere since are not reverted', () => {
    const first = renderHook(() => useFormDraft('partial-form', base));
    act(() => first.result.current.set('name', 'Mirai T.'));
    first.unmount();
    expect(JSON.parse(sessionStorage.getItem('its2_form_draft_v1:partial-form') || '{}')).toEqual({
      changed: {name: 'Mirai T.'},
      from: {name: 'Mirai'},
    });

    // Skills were saved from another tab or device in the meantime.
    const savedElsewhere = {name: 'Mirai', skills: ['react', 'python']};
    const {result} = renderHook(() => useFormDraft('partial-form', savedElsewhere));
    expect(result.current.values).toEqual({name: 'Mirai T.', skills: ['react', 'python']});
    expect(result.current.restored).toBe(true);
  });

  it('drops an edit when that field was saved elsewhere since the edit started', () => {
    const first = renderHook(() => useFormDraft('stale-form', base));
    act(() => first.result.current.set('name', 'Mirai T.'));
    first.unmount();
    const newer = {name: 'Mirai Tanaka', skills: ['react']};
    const {result} = renderHook(() => useFormDraft('stale-form', newer));
    expect(result.current.values).toEqual(newer);
    expect(result.current.restored).toBe(false);
  });

  it('ignores stored values whose type does not match the form', () => {
    sessionStorage.setItem(
      'its2_form_draft_v1:typed-form',
      JSON.stringify({changed: {name: 42, skills: 'x'}, from: {name: 'Mirai', skills: ['react']}}),
    );
    const {result} = renderHook(() => useFormDraft('typed-form', base));
    expect(result.current.values).toEqual(base);
    expect(result.current.restored).toBe(false);
  });

  it('clearAllFormDrafts removes every draft but nothing else (logout)', () => {
    sessionStorage.setItem('its2_form_draft_v1:a', '{"name":"x"}');
    sessionStorage.setItem('its2_form_draft_v1:b', '{"name":"y"}');
    sessionStorage.setItem('other_key', 'keep');
    clearAllFormDrafts();
    expect(sessionStorage.getItem('its2_form_draft_v1:a')).toBeNull();
    expect(sessionStorage.getItem('its2_form_draft_v1:b')).toBeNull();
    expect(sessionStorage.getItem('other_key')).toBe('keep');
  });
});

describe('isScoutableVisibility (Task 13)', () => {
  it('allows scouting only for portfolios visible to companies', () => {
    expect(isScoutableVisibility('companies')).toBe(true);
    expect(isScoutableVisibility('public')).toBe(true);
    expect(isScoutableVisibility('private')).toBe(false);
    expect(isScoutableVisibility(undefined)).toBe(false);
  });
});

describe('isContactReleasedToStudent (Task 07 ①, mirrors RLS company_contacts_select_authorized)', () => {
  const app = (status: string, companyId = 'c1', studentId = 's1') => ({companyId, studentId, status}) as never;
  const scout = (status: string, companyId = 'c1', studentId = 's1') => ({companyId, studentId, status}) as never;

  it('releases contact after an interview/accepted application or an accepted scout only', () => {
    expect(isContactReleasedToStudent('c1', 's1', [app('submitted'), app('reviewing'), app('rejected')], [])).toBe(false);
    expect(isContactReleasedToStudent('c1', 's1', [app('interview')], [])).toBe(true);
    expect(isContactReleasedToStudent('c1', 's1', [app('accepted')], [])).toBe(true);
    expect(isContactReleasedToStudent('c1', 's1', [], [scout('pending'), scout('declined')])).toBe(false);
    expect(isContactReleasedToStudent('c1', 's1', [], [scout('accepted')])).toBe(true);
  });

  it('only counts this student and this company', () => {
    expect(isContactReleasedToStudent('c1', 's1', [app('interview', 'c2'), app('accepted', 'c1', 's2')], [])).toBe(false);
    expect(isContactReleasedToStudent('c1', 's1', [], [scout('accepted', 'c2'), scout('accepted', 'c1', 's2')])).toBe(false);
  });
});
