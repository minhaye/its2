import {useEffect} from 'react';
import {Link, Navigate, NavLink, Outlet, useLocation, useNavigate} from 'react-router-dom';
import {corruptWarning, useApp} from '../state/AppContext';

const navigation = [
  ['S01', '/', 'ホーム'], ['S02', '/profile', 'プロフィール編集'], ['S03', '/projects', 'プロジェクト'],
  ['S04', '/notifications', 'お知らせ・依頼'], ['S07', '/tasks', '実践課題'],
] as const;

export default function Layout() {
  const {student, t, language, setLanguage, authenticated, logout, reset, notice, warning} = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  useEffect(() => {
    const label = navigation.find(([, path]) => path === location.pathname)?.[2] || '公開プロフィール';
    document.title = `${t(label)} | ${t('インターンシップ・マッチング')} MVP Phase 1`;
  }, [location.pathname, language, t]);
  if (!authenticated) return <Navigate to="/login" state={{from: location.pathname + location.search}} replace />;
  return <>
    <header className="header"><div className="header-inner">
      <Link to="/" className="brand"><span className="brand-mark">IS</span><span>{t('インターンシップ・マッチング')}<small>UNIVERSITY PROJECT / MVP PHASE 1</small></span></Link>
      <div className="header-tools">
        <div className="lang-switch" role="group" aria-label="言語 / Ngôn ngữ">
          {(['ja', 'vi'] as const).map(value => <button key={value} className={`lang-btn${language === value ? ' active' : ''}`} type="button" aria-pressed={language === value} onClick={() => setLanguage(value)}>{value === 'ja' ? '日本語' : 'Tiếng Việt'}</button>)}
        </div>
        <span className="actor">{student.name}</span>
        <button className="btn small" onClick={logout}>{t('ログアウト')}</button>
        <button className="btn small" title={t('このブラウザの変更を削除し、サンプルデータに戻します。')} onClick={() => {if (window.confirm(t('プロフィール、プロジェクト、招待への返信、課題の提出内容など、このブラウザで保存した変更を削除し、サンプルデータに戻します。元に戻せません。続行しますか？')) && reset()) navigate('/');}}>{t('データを初期化')}</button>
      </div>
    </div></header>
    <div className="layout">
      <aside className="side" aria-label={t('メインメニュー')}>
        <div className="side-label">{t('学生メニュー')}</div>
        <nav>{navigation.map(([code, path, label]) => <NavLink key={code} to={path} end={path === '/'} className={({isActive}) => `nav-link${isActive || (path === '/projects' && location.pathname === '/portfolio') ? ' active' : ''}`}><span className="nav-code">{code}</span>{t(label)}</NavLink>)}</nav>
      </aside>
      <main className="content"><div className="inner">
        {warning && <div className="info" role="alert">{t(corruptWarning)}</div>}
        {notice && <div className="notice" role="status">{t(notice)}</div>}
        <Outlet />
      </div></main>
    </div>
  </>;
}
