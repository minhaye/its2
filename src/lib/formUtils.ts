import {useCallback, useEffect, useRef, useState} from 'react';

/* ------------------------------------------------------------------------------------------
 * D11 date handling: <input type="datetime-local"> values are LOCAL wall-clock time
 * ('YYYY-MM-DDTHH:mm', no offset). They are stored as ISO UTC strings and converted back to
 * local time for editing, so re-saving a form never shifts the time by the UTC offset.
 * Date-only fields (application deadline) stay plain 'YYYY-MM-DD' strings and are not converted.
 * ---------------------------------------------------------------------------------------- */

const pad = (n: number) => String(n).padStart(2, '0');

/** ISO timestamp (any offset) -> local 'YYYY-MM-DDTHH:mm' for a datetime-local input ('' if empty/invalid). */
export function isoToLocalInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(
    date.getMinutes(),
  )}`;
}

/** Local 'YYYY-MM-DDTHH:mm' from a datetime-local input -> ISO UTC string ('' if empty/invalid). */
export function localInputToIso(local: string): string {
  const value = local.trim();
  if (!value) return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value);
  if (!match) return '';
  const [, y, mo, d, h, mi, s] = match;
  const date = new Date(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s || 0));
  if (
    Number.isNaN(date.getTime()) ||
    date.getFullYear() !== Number(y) ||
    date.getMonth() !== Number(mo) - 1 ||
    date.getDate() !== Number(d)
  ) {
    return '';
  }
  return date.toISOString();
}

/* ------------------------------------------------------------------------------------------
 * Form drafts (AGENTS.md: preserve form drafts). Unsaved form input (e.g. the student profile)
 * is kept in sessionStorage per tab, so leaving the page (nav link, reload) and coming back restores it.
 * Only the fields the user edited are stored, each with the saved value it started from. On
 * restore an edit is applied only if that field still has the same saved value: a field saved
 * elsewhere since (another tab or device) keeps the newer saved value, and untouched fields are
 * never reverted. A successful save or an explicit discard removes the draft; a change of
 * signed-in account (logout, expiry, sign-out in another tab) removes every draft
 * (clearAllFormDrafts). Stored values are type-checked against the base shape.
 * ---------------------------------------------------------------------------------------- */

const DRAFT_PREFIX = 'its2_form_draft_v1:';

function readDraft(key: string): unknown {
  try {
    const raw = sessionStorage.getItem(DRAFT_PREFIX + key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeDraft(key: string, value: unknown) {
  try {
    sessionStorage.setItem(DRAFT_PREFIX + key, JSON.stringify(value));
  } catch {
    // Storage full/blocked: the form keeps working, only the draft is not persisted.
  }
}

export function clearFormDraft(key: string) {
  try {
    sessionStorage.removeItem(DRAFT_PREFIX + key);
  } catch {
    // ignore
  }
}

/** Removes every stored form draft (used when the signed-in account changes, e.g. logout). */
export function clearAllFormDrafts() {
  try {
    const keys: string[] = [];
    for (let i = 0; i < sessionStorage.length; i += 1) {
      const key = sessionStorage.key(i);
      if (key && key.startsWith(DRAFT_PREFIX)) keys.push(key);
    }
    keys.forEach(key => sessionStorage.removeItem(key));
  } catch {
    // ignore
  }
}

function sameShape(baseValue: unknown, value: unknown): boolean {
  if (Array.isArray(baseValue)) return Array.isArray(value);
  if (baseValue !== null && typeof baseValue === 'object') {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }
  return typeof baseValue === typeof value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function sameValue(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Stored draft: the edited fields (`changed`) and the saved value each edit started from (`from`). */
type StoredDraft = {changed: Record<string, unknown>; from: Record<string, unknown>};

/** The fields of `values` that differ from `base`, or null when nothing was edited. */
function diffDraft<T extends Record<string, unknown>>(base: T, values: T): StoredDraft | null {
  const changed: Record<string, unknown> = {};
  const from: Record<string, unknown> = {};
  for (const key of Object.keys(base)) {
    if (!sameValue(base[key], values[key])) {
      changed[key] = values[key];
      from[key] = base[key];
    }
  }
  return Object.keys(changed).length ? {changed, from} : null;
}

/**
 * Applies stored edits over the current saved values. An edit is used only when its type matches
 * the form and the field's saved value is still the one the edit started from.
 */
function mergeDraft<T extends Record<string, unknown>>(base: T, stored: unknown): T | null {
  if (!isRecord(stored) || !isRecord(stored.changed) || !isRecord(stored.from)) return null;
  const changed = stored.changed as Record<string, unknown>;
  const from = stored.from as Record<string, unknown>;
  const next: Record<string, unknown> = {...base};
  let used = false;
  for (const key of Object.keys(base)) {
    if (!Object.prototype.hasOwnProperty.call(changed, key) || !Object.prototype.hasOwnProperty.call(from, key)) continue;
    if (!sameShape(base[key], changed[key]) || !sameValue(base[key], from[key])) continue;
    next[key] = changed[key];
    used = true;
  }
  return used ? (next as T) : null;
}

export interface FormDraft<T extends Record<string, unknown>> {
  values: T;
  set: <K extends keyof T>(field: K, value: T[K]) => void;
  update: (updater: (prev: T) => T) => void;
  /** True when unsaved input from an earlier visit was restored. */
  restored: boolean;
  /** Drop the stored draft and go back to the starting values. */
  discard: () => void;
  /** After a successful save: forget the draft and treat the current values as saved. */
  commit: () => void;
}

export function useFormDraft<T extends Record<string, unknown>>(key: string, base: T): FormDraft<T> {
  const [initial] = useState(() => {
    const merged = mergeDraft(base, readDraft(key));
    return {values: merged || base, restored: Boolean(merged) && !sameValue(merged, base)};
  });
  const baseRef = useRef(base);
  const [values, setValues] = useState<T>(initial.values);
  const [restored, setRestored] = useState(initial.restored);

  useEffect(() => {
    const edits = diffDraft(baseRef.current, values);
    if (edits) writeDraft(key, edits);
    else clearFormDraft(key);
  }, [key, values]);

  const set = useCallback(<K extends keyof T>(field: K, value: T[K]) => {
    setValues(prev => ({...prev, [field]: value}));
  }, []);

  const update = useCallback((updater: (prev: T) => T) => setValues(updater), []);

  const discard = useCallback(() => {
    clearFormDraft(key);
    setValues(baseRef.current);
    setRestored(false);
  }, [key]);

  const commit = useCallback(() => {
    clearFormDraft(key);
    setRestored(false);
    setValues(current => {
      baseRef.current = current;
      return current;
    });
  }, [key]);

  return {values, set, update, restored, discard, commit};
}
