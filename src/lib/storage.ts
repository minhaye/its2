import {seed} from '../generated/legacy-data.js';
import type {Database} from '../types';

export const STORE = 'ichichi_phase1_demo_data_v1';
export const SESSION = 'ichichi_phase1_demo_session_v1';
export const LANG_STORE = 'ichichi_phase1_language_v1';
export const AUTH_STORE = 'ichichi_phase1_mock_login_v1';
export const freshData = (): Database => seed() as Database;

export function readStorage(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}

export function writeStorage(key: string, value: string): boolean {
  try { localStorage.setItem(key, value); return true; } catch { return false; }
}

export function loadData(): {data: Database; warning: boolean} {
  const raw = readStorage(STORE);
  if (!raw) return {data: freshData(), warning: false};
  try {
    const data = JSON.parse(raw) as Database;
    if (!data || !['students', 'projects', 'companies', 'jobs', 'invitations', 'tasks', 'evaluations']
      .every(key => Array.isArray(data[key])) || !data.students.length
      || !data.students.every(student => student && typeof student.id === 'string' && typeof student.name === 'string')) {
      throw new Error('Invalid stored data');
    }
    return {data, warning: false};
  } catch {
    // Do not silently overwrite a corrupt/unsupported database.
    return {data: freshData(), warning: true};
  }
}

export function loadStudentId(data: Database): string {
  try {
    const id = JSON.parse(readStorage(SESSION) || '{}')?.studentId;
    return data.students.find(student => student.id === id)?.id || data.students[0].id;
  } catch { return data.students[0].id; }
}
