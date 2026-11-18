import {createContext, useContext, useEffect, useState, type ReactNode} from 'react';
import {AUTH_STORE, freshData, LANG_STORE, loadData, loadStudentId, readStorage, SESSION, STORE, writeStorage} from '../lib/storage';
import {translate} from '../lib/i18n';
import type {Database, Language, Project, Student} from '../types';

const storageError = '保存できませんでした。ブラウザの保存設定をご確認ください。';
export const corruptWarning = '保存データを読み込めませんでした。元のデータは変更していません。初期化するか、保存データを確認してください。';

interface AppState {
  db: Database;
  student: Student;
  language: Language;
  notice: string;
  warning: boolean;
  t: (value: string) => string;
  setLanguage: (value: Language) => void;
  authenticated: boolean;
  login: (username: string, password: string) => boolean;
  logout: () => void;
  reset: () => boolean;
  saveProfile: (values: Omit<Student, 'id'>) => boolean;
  saveProject: (values: Omit<Project, 'id' | 'studentId'>, id?: string) => boolean;
  deleteProject: (id: string) => boolean;
  reply: (id: string, status: 'accepted' | 'declined') => boolean;
  submitTask: (id: string, submission: string) => boolean;
}

const Context = createContext<AppState | null>(null);

export function AppProvider({children}: {children: ReactNode}) {
  const [initial] = useState(loadData);
  const [db, setDb] = useState(initial.data);
  const [warning, setWarning] = useState(initial.warning);
  const [studentId, setStudentId] = useState(() => loadStudentId(initial.data));
  const [language, updateLanguage] = useState<Language>(() => readStorage(LANG_STORE) === 'vi' ? 'vi' : 'ja');
  const [notice, setNotice] = useState('');
  const [authenticated, setAuthenticated] = useState(() => readStorage(AUTH_STORE) === 'gakusei');
  const student = db.students.find(item => item.id === studentId) || db.students[0];
  const t = (value: string) => translate(value, language);

  useEffect(() => { document.documentElement.lang = language; }, [language]);
  useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key === AUTH_STORE || event.key === null) {
        setAuthenticated(readStorage(AUTH_STORE) === 'gakusei');
      }
      if (event.key === STORE || event.key === null) {
        const next = loadData();
        setWarning(next.warning);
        if (!next.warning) setDb(next.data);
      }
      if (event.key === LANG_STORE || event.key === null) {
        updateLanguage(readStorage(LANG_STORE) === 'vi' ? 'vi' : 'ja');
      }
    }
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  function commit(next: Database, message: string, allowReset = false) {
    if (warning && !allowReset) {
      setNotice(corruptWarning);
      return false;
    }
    if (!writeStorage(STORE, JSON.stringify(next))) {
      setNotice(storageError);
      return false;
    }
    setDb(next);
    setWarning(false);
    setNotice(message);
    return true;
  }

  const value: AppState = {
    db, student, language, notice, warning, t, authenticated,
    setLanguage(next) {
      updateLanguage(next);
      if (!writeStorage(LANG_STORE, next)) setNotice(storageError);
    },
    login(username, password) {
      if (username.trim() !== 'gakusei' || password !== '4444') return false;
      // This is a public mock account, not server-side authentication.
      if (!writeStorage(SESSION, JSON.stringify({studentId: 's1'})) || !writeStorage(AUTH_STORE, 'gakusei')) return false;
      setStudentId('s1');
      setAuthenticated(true);
      setNotice('');
      return true;
    },
    logout() {
      try { localStorage.removeItem(AUTH_STORE); } catch { /* End the in-memory session even if storage is unavailable. */ }
      setAuthenticated(false);
      setNotice('');
    },
    reset() {
      if (!commit(freshData(), 'デモデータを初期化しました。', true)) return false;
      setStudentId('s1');
      if (!writeStorage(SESSION, JSON.stringify({studentId: 's1'}))) setNotice(storageError);
      return true;
    },
    saveProfile(values) {
      return commit({...db, students: db.students.map(item => item.id === student.id ? {...item, ...values} : item)}, 'プロフィールを保存しました。');
    },
    saveProject(values, id) {
      const existing = db.projects.find(item => item.id === id && item.studentId === student.id);
      if (id && !existing) return false;
      const project: Project = {...existing, ...values, id: existing?.id || `p_${crypto.randomUUID()}`, studentId: student.id};
      const projects = existing ? db.projects.map(item => item.id === existing.id ? project : item) : [...db.projects, project];
      return commit({...db, projects}, 'プロジェクトを保存しました。');
    },
    deleteProject(id) {
      if (!db.projects.some(item => item.id === id && item.studentId === student.id)) return false;
      return commit({...db, projects: db.projects.filter(item => item.id !== id)}, 'プロジェクトを削除しました。');
    },
    reply(id, status) {
      if (!db.invitations.some(item => item.id === id && item.studentId === student.id)) return false;
      const invitations = db.invitations.map(item => item.id === id
        ? {...item, status, updatedAt: new Date().toISOString()} : item);
      return commit({...db, invitations}, status === 'accepted' ? 'スカウトを承諾しました。' : 'スカウトを辞退しました。');
    },
    submitTask(id, submission) {
      if (!submission.trim() || !db.tasks.some(item => item.id === id && item.studentId === student.id)) return false;
      const tasks = db.tasks.map(item => item.id === id
        ? {...item, submission: submission.trim(), status: 'submitted' as const, submittedAt: new Date().toISOString()} : item);
      return commit({...db, tasks}, '課題を提出しました。');
    },
  };
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useApp() {
  const context = useContext(Context);
  if (!context) throw new Error('useApp must be used inside AppProvider');
  return context;
}
