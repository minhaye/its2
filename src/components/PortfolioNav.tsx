import {Link, useLocation} from 'react-router-dom';
import {useApp} from '../state/AppContext';
import Icon, {type IconName} from './Icon';

const TABS: Array<{path: string; label: string; icon: IconName}> = [
  {path: '/profile', label: 'nav.sProfile', icon: 'user'},
  {path: '/projects', label: 'nav.sProjects', icon: 'folder'},
  {path: '/portfolio', label: 'nav.sPortfolio', icon: 'idcard'},
];

/**
 * Interview 2 policy (common UI ③): profile, projects and the public portfolio are one area
 * for the student, so the three pages share a tab bar instead of separate sidebar trips.
 */
export default function PortfolioNav() {
  const {user, t} = useApp();
  const {pathname} = useLocation();
  if (user?.role !== 'student') return null;
  return (
    <nav className="section-tabs" aria-label={t('nav.portfolioArea')}>
      {TABS.map(tab => {
        const to = tab.path === '/portfolio' ? `/portfolio?student=${encodeURIComponent(user.id)}` : tab.path;
        const active = pathname === tab.path;
        return (
          <Link key={tab.path} to={to} className={`section-tab${active ? ' active' : ''}`} aria-current={active ? 'page' : undefined}>
            <Icon name={tab.icon} size={16} />
            <span>{t(tab.label)}</span>
          </Link>
        );
      })}
    </nav>
  );
}
