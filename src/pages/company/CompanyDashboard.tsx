import {useState} from 'react';
import {Link} from 'react-router-dom';
import Icon from '../../components/Icon';
import OnboardingGuide from '../../components/OnboardingGuide';
import {ButtonLink, DateTime, Heading, Status} from '../../components/ui';
import {interviewInstant, isUpcomingInterview} from '../../features/applications/interview';
import {isDeadlinePassed} from '../../features/matching/engine';
import {useApp} from '../../state/AppContext';

interface CompanyAction {
  key: string;
  to: string;
  text: string;
  high?: boolean;
}

function byNewest(a: string, b: string): number {
  return a < b ? 1 : a > b ? -1 : 0;
}

/**
 * Company home (Task 04 ③): status tiles, the concrete next steps of the hiring journey
 * (publish → find candidates → scout / review applications → reply), and recent activity.
 */
export default function CompanyDashboard() {
  const {user, companies, internships, applications, scouts, notifications, visibleStudents, t} = useApp();
  const [guideOpen, setGuideOpen] = useState(false);

  if (!user || user.role !== 'company') return null;

  const company = companies.find(c => c.id === user.companyId);
  const myListings = internships.filter(j => j.companyId === user.companyId);
  const studentMap = new Map(visibleStudents.map(s => [s.profile.userId, s.profile]));
  const internshipMap = new Map(myListings.map(j => [j.id, j]));
  const unreadNotifs = notifications.filter(n => !n.isRead).length;

  const published = myListings.filter(j => j.status === 'published');
  const openListings = published.filter(j => !isDeadlinePassed(j));
  const expiredListings = published.filter(j => isDeadlinePassed(j));
  const drafts = myListings.filter(j => j.status === 'draft');
  const newApplications = applications.filter(a => a.status === 'submitted');
  const inReview = applications.filter(a => a.status === 'submitted' || a.status === 'reviewing' || a.status === 'interview');
  const now = Date.now();
  const upcomingInterviews = applications
    .filter(a => isUpcomingInterview(a, now))
    .sort((a, b) => interviewInstant(a.interviewAt) - interviewInstant(b.interviewAt));
  const acceptedScouts = scouts.filter(s => s.status === 'accepted');
  const sortedApps = [...applications].sort((a, b) => byNewest(a.updatedAt || a.createdAt, b.updatedAt || b.createdAt));
  const sortedScouts = [...scouts].sort((a, b) => byNewest(a.updatedAt || a.createdAt, b.updatedAt || b.createdAt));

  const actions: CompanyAction[] = [];
  if (!company?.industry || !company?.description) {
    actions.push({key: 'profile', to: '/company/profile', text: t('companyDash.action.completeProfile'), high: true});
  }
  if (!openListings.length) {
    actions.push({
      key: 'publish',
      to: myListings.length ? '/company/internships' : '/company/internships?new=1',
      text: t('companyDash.action.publish'),
      high: true,
    });
  }
  if (newApplications.length) {
    actions.push({
      key: 'new-apps',
      to: '/company/applications',
      text: t('companyDash.action.newApplications', {count: newApplications.length}),
      high: true,
    });
  }
  for (const app of upcomingInterviews.slice(0, 3)) {
    actions.push({
      key: `interview-${app.id}`,
      to: `/company/applications?id=${encodeURIComponent(app.id)}`,
      text: t('companyDash.action.interview', {
        name: studentMap.get(app.studentId)?.fullName || '—',
        title: internshipMap.get(app.internshipId)?.title || '—',
      }),
    });
  }
  if (acceptedScouts.length) {
    actions.push({
      key: 'accepted-scouts',
      to: '/company/scouts',
      text: t('companyDash.action.acceptedScouts', {count: acceptedScouts.length}),
    });
  }
  if (expiredListings.length) {
    actions.push({
      key: 'expired',
      to: '/company/internships',
      text: t('companyDash.action.expired', {count: expiredListings.length}),
    });
  }
  if (drafts.length) {
    actions.push({key: 'drafts', to: '/company/internships', text: t('companyDash.action.drafts', {count: drafts.length})});
  }
  if (openListings.length) {
    actions.push({key: 'candidates', to: '/company/candidates', text: t('companyDash.action.findCandidates')});
  }

  return (
    <>
      <Heading title="企業ホーム" rawDescription={company?.name || user.displayName}>
        <div className="btn-group">
          {!guideOpen && (
            <button type="button" className="btn" onClick={() => setGuideOpen(true)}>
              {t('onboarding.reopen')}
            </button>
          )}
          <ButtonLink to="/company/candidates" primary>
            {t('学生を探す')}
          </ButtonLink>
        </div>
      </Heading>

      <OnboardingGuide forceOpen={guideOpen} onClose={() => setGuideOpen(false)} />

      <div className="summary-bar">
        <div className="summary-item">
          <Link to="/company/internships">
            <span className="summary-icon">
              <Icon name="briefcase" />
            </span>
            <b>{openListings.length}</b>
            <span>{t('companyDash.tile.openListings')}</span>
          </Link>
        </div>
        <div className="summary-item">
          <Link to="/company/applications">
            <span className="summary-icon">
              <Icon name="inbox" />
            </span>
            <b>{inReview.length}</b>
            <span>{t('companyDash.tile.inReview')}</span>
          </Link>
        </div>
        <div className="summary-item">
          <Link to="/company/scouts">
            <span className="summary-icon">
              <Icon name="send" />
            </span>
            <b>{scouts.length}</b>
            <span>{t('送信したスカウト')}</span>
          </Link>
        </div>
        <div className="summary-item">
          <Link to="/company/messages">
            <span className="summary-icon">
              <Icon name="bell" />
            </span>
            <b>{unreadNotifs}</b>
            <span>{t('dashboard.unreadNotifs')}</span>
          </Link>
        </div>
      </div>

      <section className="panel">
        <h2>{t('dashboard.nextActions')}</h2>
        {actions.length ? (
          <ul className="action-list">
            {actions.map(item => (
              <li key={item.key} className={item.high ? 'high' : undefined}>
                <Link to={item.to}>{item.text}</Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="tiny muted">{t('dashboard.nextActionsEmpty')}</p>
        )}
      </section>

      <div className="cols dashboard-cols">
        <section className="panel">
          <div className="project-row-head">
            <h2>{t('nav.cApplications')}</h2>
            <Link to="/company/applications">{t('一覧へ')}</Link>
          </div>
          {sortedApps.length ? (
            <div className="table-wrap stack-sm">
              <table>
                <thead>
                  <tr>
                    <th>{t('学生')}</th>
                    <th>{t('募集')}</th>
                    <th>{t('状態')}</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedApps.slice(0, 5).map(app => (
                    <tr key={app.id}>
                      <td data-label={t('学生')}>
                        <Link to={`/company/applications?id=${encodeURIComponent(app.id)}`}>
                          {studentMap.get(app.studentId)?.fullName || t('scouts.unknownStudent')}
                        </Link>
                        <div className="tiny muted">
                          <DateTime value={app.createdAt} />
                        </div>
                      </td>
                      <td data-label={t('募集')}>{internshipMap.get(app.internshipId)?.title || '—'}</td>
                      <td data-label={t('状態')}>
                        <Status value={app.status} context="application" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="muted tiny">{t('applications.empty')}</p>
          )}
        </section>

        <section className="panel">
          <div className="project-row-head">
            <h2>{t('最近送信したスカウト')}</h2>
            <Link to="/company/scouts">{t('一覧へ')}</Link>
          </div>
          {sortedScouts.length ? (
            <div className="table-wrap stack-sm">
              <table>
                <thead>
                  <tr>
                    <th>{t('学生')}</th>
                    <th>{t('募集')}</th>
                    <th>{t('状態')}</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedScouts.slice(0, 5).map(scout => (
                    <tr key={scout.id}>
                      <td data-label={t('学生')}>
                        <Link to={`/company/scouts?id=${encodeURIComponent(scout.id)}`}>
                          {studentMap.get(scout.studentId)?.fullName || t('scouts.unknownStudent')}
                        </Link>
                      </td>
                      <td data-label={t('募集')}>{internshipMap.get(scout.internshipId)?.title || '—'}</td>
                      <td data-label={t('状態')}>
                        <Status value={scout.status} context="scout" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="muted tiny">{t('送信したスカウトはまだありません。')}</p>
          )}
        </section>
      </div>
    </>
  );
}
