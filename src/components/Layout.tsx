import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {Link, Navigate, NavLink, Outlet, useLocation, useNavigate} from 'react-router-dom';
import {corruptWarning, useApp} from '../state/AppContext';
import Icon, {type IconName} from './Icon';
import {PageState} from './ui';

type NavItem = {path: string; label: string; icon: IconName};
type NavGroup = {label: string; items: NavItem[]};

/** Student menu grouped along the journey: build profile → find opportunities → apply & communicate. */
const studentNavigation: NavGroup[] = [
  {
    label: 'nav.group.myProfile',
    items: [
      {path: '/', label: 'nav.sDashboard', icon: 'home'},
      {path: '/profile', label: 'nav.sProfile', icon: 'user'},
      {path: '/projects', label: 'nav.sProjects', icon: 'folder'},
      {path: '/portfolio', label: 'nav.sPortfolio', icon: 'idcard'},
    ],
  },
  {
    label: 'nav.group.explore',
    items: [
      {path: '/internships', label: 'nav.sInternships', icon: 'search'},
      {path: '/companies', label: 'nav.sCompanies', icon: 'building'},
      {path: '/matching', label: 'nav.sMatching', icon: 'target'},
    ],
  },
  {
    label: 'nav.group.connect',
    items: [
      {path: '/applications', label: 'nav.sApplications', icon: 'send'},
      {path: '/notifications', label: 'nav.sNotifications', icon: 'bell'},
      {path: '/messages', label: 'nav.sMessages', icon: 'chat'},
      {path: '/tasks', label: 'nav.sTasks', icon: 'clipboard'},
    ],
  },
];

/** Company menu grouped along the hiring journey: company & listings → candidates → communication. */
const companyNavigation: NavGroup[] = [
  {
    label: 'nav.group.company',
    items: [
      {path: '/company', label: 'nav.cDashboard', icon: 'home'},
      {path: '/company/profile', label: 'nav.cProfile', icon: 'building'},
      {path: '/company/internships', label: 'nav.cInternships', icon: 'briefcase'},
    ],
  },
  {
    label: 'nav.group.hiring',
    items: [
      {path: '/company/candidates', label: 'nav.cCandidates', icon: 'users'},
      {path: '/company/applications', label: 'nav.cApplications', icon: 'inbox'},
      {path: '/company/scouts', label: 'nav.cScouts', icon: 'send'},
    ],
  },
  {
    label: 'nav.group.communicate',
    items: [
      {path: '/company/messages', label: 'nav.cMessages', icon: 'chat'},
      {path: '/company/tasks', label: 'nav.cTasks', icon: 'clipboard'},
    ],
  },
];

/** Titles for student detail routes that are not nav items (prefix match). */
const studentDetailTitles: Array<[string, string]> = [
  ['/internships/', 'common.page.listingDetail'],
  ['/jobs/', 'common.page.listingDetail'],
  ['/companies/', 'common.page.companyDetail'],
  ['/invitations/', 'common.page.invitation'],
  ['/portfolio', 'nav.sPortfolio'],
];

export default function Layout() {
  const {
    mode,
    loading,
    loadError,
    dataReady,
    reloadAll,
    user,
    t,
    language,
    setLanguage,
    authenticated,
    logout,
    resetDemo,
    notice,
    noticeIsError,
    clearNotice,
    warning,
    notifications,
    scouts,
    conversations,
  } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const loggingOutRef = useRef(false);
  if (authenticated && user) {
    loggingOutRef.current = false;
  }
  function handleLogout() {
    loggingOutRef.current = true;
    void logout();
  }

  const role = user?.role || 'student';
  const navGroups = role === 'company' ? companyNavigation : studentNavigation;

  useEffect(() => {
    const items = navGroups.flatMap(group => group.items);
    const label =
      items.find(item => item.path === location.pathname)?.label ||
      studentDetailTitles.find(([prefix]) => location.pathname.startsWith(prefix))?.[1] ||
      'app.title';
    document.title = `${t(label)} | ${t('app.title')} MVP Phase 2`;
  }, [location.pathname, language, t, navGroups]);

  // New page → start at the top. Layout effects run before the pages' passive effects,
  // so pages that scroll to a highlighted item (?id=…) still win.
  useLayoutEffect(() => {
    if (location.hash || typeof window.scrollTo !== 'function' || navigator.userAgent.includes('jsdom')) return;
    window.scrollTo(0, 0);
  }, [location.pathname]);

  // The mobile drawer closes on navigation.
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname, location.search]);

  // While the drawer is open: Escape closes it and the page behind does not scroll.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.body.classList.add('menu-locked');
    closeButtonRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('menu-locked');
    };
  }, [menuOpen]);

  // Toasts dismiss themselves; failures stay a little longer. (clearNotice is not
  // referentially stable, so the timer only restarts when the message changes.)
  const clearNoticeRef = useRef(clearNotice);
  clearNoticeRef.current = clearNotice;
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => clearNoticeRef.current(), noticeIsError ? 9000 : 5000);
    return () => window.clearTimeout(timer);
  }, [notice, noticeIsError]);

  if (loading) {
    return (
      <div className="loading-shell" role="status">
        <span className="spinner" aria-hidden="true" />
        <p>{t('app.loading')}</p>
      </div>
    );
  }

  if (!authenticated || !user) {
    // Keep Supabase email-link error params (e.g. #error=access_denied&error_code=otp_expired) so Login can explain them.
    const isAuthError = (part: string) => /(?:^|[#?&])error(?:_code|_description)?=/.test(part);
    return (
      <Navigate
        to={{
          pathname: '/login',
          search: isAuthError(location.search) ? location.search : '',
          hash: isAuthError(location.hash) ? location.hash : '',
        }}
        state={
          loggingOutRef.current
            ? null
            : {from: location.pathname + (isAuthError(location.search) ? '' : location.search)}
        }
        replace
      />
    );
  }

  const unreadNotifCount = notifications.filter(n => !n.isRead).length;
  const pendingScoutCount = role === 'student' ? scouts.filter(s => s.status === 'pending').length : 0;
  const unreadMessageCount =
    role === 'student' ? conversations.reduce((sum, conv) => sum + (conv.unreadCount || 0), 0) : 0;
  const homePath = role === 'company' ? '/company' : '/';

  const badgeFor = (path: string): number => {
    if (path === '/messages') return unreadMessageCount;
    if (path === '/company/messages') return unreadNotifCount;
    if (path === '/notifications') return unreadNotifCount || pendingScoutCount;
    return 0;
  };
  const totalBadge = navGroups
    .flatMap(group => group.items)
    .reduce((sum, item) => sum + badgeFor(item.path), 0);

  function confirmReset() {
    if (
      window.confirm(
        t(
          'プロフィール、プロジェクト、招待への返信、課題の提出内容など、このブラウザで保存した変更を削除し、サンプルデータに戻します。元に戻せません。続行しますか？',
        ),
      )
    ) {
      void resetDemo().then(ok => {
        if (ok) navigate('/');
      });
    }
  }

  return (
    <div className={`app-shell${menuOpen ? ' menu-open' : ''}`}>
      <header className="header">
        <div className="header-inner">
          <button
            type="button"
            className="menu-toggle"
            aria-label={t('nav.openMenu')}
            aria-expanded={menuOpen}
            aria-controls="app-sidebar"
            onClick={() => setMenuOpen(true)}
          >
            <Icon name="menu" size={22} />
            {totalBadge > 0 && <span className="menu-toggle-dot" aria-hidden="true" />}
          </button>
          <Link to={homePath} className="brand">
            <span className="brand-mark">IS</span>
            <span className="brand-text">
              {t('app.title')}
              <small>{t('app.subtitle')}</small>
            </span>
          </Link>
          <div className="header-tools">
            <span className="demo-chip">{t(mode === 'supabase' ? 'app.supabaseBadge' : 'app.demoBadge')}</span>
            <div className="lang-switch" role="group" aria-label="言語 / Ngôn ngữ">
              {(['ja', 'vi'] as const).map(value => (
                <button
                  key={value}
                  className={`lang-btn${language === value ? ' active' : ''}`}
                  type="button"
                  aria-pressed={language === value}
                  onClick={() => setLanguage(value)}
                >
                  {value === 'ja' ? '日本語' : 'Tiếng Việt'}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      <div className="layout">
        <div className="side-backdrop" aria-hidden="true" onClick={() => setMenuOpen(false)} />
        <aside className="side" id="app-sidebar" aria-label={t('メインメニュー')}>
          <div className="side-scroll">
            <div className="side-drawer-head">
              <span className="side-label">{t(role === 'company' ? 'nav.companyMenu' : 'nav.studentMenu')}</span>
              <button
                ref={closeButtonRef}
                type="button"
                className="icon-btn"
                aria-label={t('nav.closeMenu')}
                onClick={() => setMenuOpen(false)}
              >
                <Icon name="close" />
              </button>
            </div>

            <div className="account-card">
              <span className="account-avatar" aria-hidden="true">
                {(user.displayName || '?').trim().charAt(0).toUpperCase()}
              </span>
              <div className="account-meta">
                <strong className="account-name">{user.displayName}</strong>
                <span className="account-role">{t(role === 'company' ? 'app.roleCompany' : 'app.roleStudent')}</span>
              </div>
            </div>

            <nav>
              {navGroups.map(group => (
                <div className="nav-group" key={group.label}>
                  <div className="nav-group-label" aria-hidden="true">
                    {t(group.label)}
                  </div>
                  {group.items.map(item => {
                    const badge = badgeFor(item.path);
                    return (
                      <NavLink
                        key={item.path}
                        to={item.path}
                        end={item.path === '/' || item.path === '/company'}
                        className={({isActive}) => `nav-link${isActive ? ' active' : ''}`}
                      >
                        <Icon name={item.icon} className="nav-icon" />
                        <span className="nav-text">{t(item.label)}</span>
                        {badge > 0 && (
                          <span className="nav-badge" aria-hidden="true">
                            {badge > 99 ? '99+' : badge}
                          </span>
                        )}
                      </NavLink>
                    );
                  })}
                </div>
              ))}
            </nav>

            <div className="side-actions">
              <button className="btn small side-action" type="button" onClick={handleLogout}>
                <Icon name="logout" size={16} />
                {t('ログアウト')}
              </button>
              {mode === 'demo' && (
                <button
                  className="btn small plain side-action"
                  type="button"
                  title={t('このブラウザの変更を削除し、サンプルデータに戻します。')}
                  onClick={confirmReset}
                >
                  <Icon name="refresh" size={16} />
                  {t('app.resetDemo')}
                </button>
              )}
            </div>
          </div>
        </aside>

        <main className="content" id="main-content">
          <div className="inner page-enter" key={location.pathname}>
            {warning && (
              <div className="info" role="alert">
                {t(corruptWarning)}
              </div>
            )}
            {loadError && dataReady && (
              // A background refresh failed: the page keeps showing the last loaded data.
              <div className="info info-error" role="alert">
                {t('app.refreshFailed')}
                {loadError !== 'app.loadError' ? ` ${t(loadError)}` : ''}{' '}
                <button type="button" className="btn small" onClick={() => void reloadAll()}>
                  {t('app.retry')}
                </button>
              </div>
            )}
            {role === 'company' && !user.companyId && (
              <div className="info" role="alert">
                {t('errors.noCompanyMembership')}
              </div>
            )}
            {loadError && !dataReady ? (
              // Task 04 ⑦: the data never loaded, so lists are unknown, not empty. Show the error
              // with Retry instead of each page's empty state.
              <PageState message={loadError} onRetry={() => void reloadAll()} />
            ) : !dataReady ? (
              // Signed in, but this account's data has not arrived yet (e.g. right after login).
              // Pages wait for it: a form rendered from empty data could overwrite saved data.
              <div className="loading-shell" role="status">
                <span className="spinner" aria-hidden="true" />
                <p>{t('app.loading')}</p>
              </div>
            ) : (
              <Outlet />
            )}
          </div>
        </main>
      </div>

      {notice && (
        <div className={`toast${noticeIsError ? ' toast-error' : ''}`} role={noticeIsError ? 'alert' : 'status'}>
          <Icon name={noticeIsError ? 'close' : 'check'} size={16} className="toast-icon" />
          <span className="toast-text">{t(notice)}</span>
          <button type="button" className="toast-close" aria-label={t('app.dismissNotice')} onClick={clearNotice}>
            ×
          </button>
        </div>
      )}
    </div>
  );
}
