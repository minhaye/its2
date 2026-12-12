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
  return Number.isNaN(date.getTime()) ? '' : date.toISOString();
}

/* ------------------------------------------------------------------------------------------
 * Form drafts (AGENTS.md: preserve form drafts). Unsaved company form input is kept in
 * sessionStorage per tab, so leaving the page (nav link, reload) and coming back restores it.
 * Only values that differ from the form's starting values are stored; a successful save or an
 * explicit discard removes the draft. Stored values are type-checked against the base shape.
 * ---------------------------------------------------------------------------------------- */

const DRAFT_PREFIX = 'its2_company_form_draft_v1:';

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

function sameShape(baseValue: unknown, value: unknown): boolean {
  if (Array.isArray(baseValue)) return Array.isArray(value);
  if (baseValue !== null && typeof baseValue === 'object') {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }
  return typeof baseValue === typeof value;
}

/** Keeps only stored keys that exist in `base` with a compatible type. */
function mergeDraft<T extends Record<string, unknown>>(base: T, stored: unknown): T | null {
  if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return null;
  const record = stored as Record<string, unknown>;
  const next: Record<string, unknown> = {...base};
  let used = false;
  for (const key of Object.keys(base)) {
    if (Object.prototype.hasOwnProperty.call(record, key) && sameShape(base[key], record[key])) {
      next[key] = record[key];
      used = true;
    }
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
    return {values: merged || base, restored: Boolean(merged) && JSON.stringify(merged) !== JSON.stringify(base)};
  });
  const baseRef = useRef(base);
  const [values, setValues] = useState<T>(initial.values);
  const [restored, setRestored] = useState(initial.restored);

  useEffect(() => {
    if (JSON.stringify(values) === JSON.stringify(baseRef.current)) clearFormDraft(key);
    else writeDraft(key, values);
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
