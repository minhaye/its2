import {useMemo, useState, type ReactNode} from 'react';
import {Link} from 'react-router-dom';
import Icon from '../components/Icon';
import {ApplicationActionLink, MatchFitBadges, NextActionList, ReasonList} from '../components/MatchBreakdown';
import OnboardingGuide from '../components/OnboardingGuide';
import {
  Avatar,
  ButtonLink,
  DeadlineBadge,
  Disclosure,
  Heading,
  PageState,
  ProgressBar,
  ScheduleDateTime,
  ScoreRing,
  SkillBadges,
  SkillLevelChart,
  Status,
} from '../components/ui';
import {hasSkillData, isListingOpen, isProjectEvidence, summarizeStudentSkillEvidence} from '../features/matching/engine';
import {applicationGuidanceKey, interviewInstant} from '../features/applications/interview';
import {formatSalary} from '../features/internships/salary';
import {
  computeCompanyRecommendations,
  computeInternshipRecommendations,
} from '../features/recommendations/engine';
import {getIndustryLabel, getLocationLabel} from '../features/skills/catalog';
import {computeStudentCompleteness} from '../features/students/templates';
import {useApp} from '../state/AppContext';
import {InvitationTable} from './Notifications';

interface DashboardAction {
  key: string;
  to: string;
  text: string;
  high?: boolean;
  extra?: ReactNode;
}

function byNewest(a: string, b: string): number {
  return a < b ? 1 : a > b ? -1 : 0;
}

/** Student dashboard (Task 15 ⑥): recommendations, completeness, applications, scouts and next actions. */
export default function Home() {
  const {
    user,
    language,
    studentBundle,
    companies,
    internships,
    savedInternshipIds,
    applications,
    scouts,
    notifications,
    conversations,
    tasks,
    loadError,
    retryLoad,
    t,
  } = useApp();
  const [guideOpen, setGuideOpen] = useState(false);

  const completeness = useMemo(
    () => (studentBundle ? computeStudentCompleteness(studentBundle) : null),
    [studentBundle],
  );

  const recommendationInput = useMemo(
    () =>
      studentBundle
        ? {
            student: studentBundle.profile,
            studentSkills: studentBundle.skills,
            projects: studentBundle.projects,
            achievements: studentBundle.achievements,
            internships,
            companies,
          }
        : null,
    [companies, internships, studentBundle],
  );
  const listingRecs = useMemo(
    () => (recommendationInput ? computeInternshipRecommendations(recommendationInput) : []),
    [recommendationInput],
  );
  const companyRecs = useMemo(
    () => (recommendationInput ? computeCompanyRecommendations(recommendationInput) : []),
    [recommendationInput],
  );
  const evidencedSet = useMemo(
    () =>
      new Set(
        studentBundle
          ? summarizeStudentSkillEvidence(studentBundle.skills, studentBundle.projects, studentBundle.achievements)
              .evidencedSkillIds
          : [],
      ),
    [studentBundle],
  );

  if (!user) return null;
  if (!studentBundle || !completeness) {
    return loadError ? (
      <PageState title="学生ホーム" message="app.loadError" onRetry={() => void retryLoad()} />
    ) : (
      <PageState title="学生ホーム" message="app.profileMissing" actionTo="/profile" actionLabel="app.createProfile" />
    );
  }

  const {profile, projects, achievements} = studentBundle;
  const internshipMap = new Map(internships.map(item => [item.id, item]));
  const companyMap = new Map(companies.map(item => [item.id, item]));
  const hasData = hasSkillData(studentBundle.skills, projects, achievements);

  const activeApps = applications.filter(
    a => a.status === 'submitted' || a.status === 'reviewing' || a.status === 'interview',
  );
  const waitingTasks = tasks.filter(item => item.status === 'waiting');
  const unreadNotifs = notifications.filter(n => !n.isRead);
  const pendingScouts = scouts.filter(s => s.status === 'pending');
  const unreadMessages = conversations.reduce((sum, conv) => sum + (conv.unreadCount || 0), 0);
  const savedOpenCount = savedInternshipIds.filter(id => {
    const item = internshipMap.get(id);
    return item ? isListingOpen(item) : false;
  }).length;
  const sortedApps = [...applications].sort((a, b) =>
    byNewest(a.updatedAt || a.createdAt, b.updatedAt || b.createdAt),
  );
  const sortedScouts = [...scouts].sort((a, b) => byNewest(a.createdAt, b.createdAt));
  const appliedIds = new Set(applications.map(app => app.internshipId));
  const listingTitle = (internshipId: string) =>
    internshipMap.get(internshipId)?.title || t('applications.unavailableListing');

  // Aggregated next actions: time-sensitive items first, then missing profile groups.
  const actions: DashboardAction[] = [];
  const now = Date.now();
  const upcoming = applications
    .filter(app => app.status === 'interview')
    .map(app => ({app, instant: interviewInstant(app.interviewAt)}))
    .filter(({instant}) => instant > now)
    .sort((a, b) => a.instant - b.instant);
  for (const {app} of upcoming) {
      actions.push({
        key: `interview-${app.id}`,
        to: `/applications?id=${encodeURIComponent(app.id)}`,
        text: t('dashboard.action.interview', {title: listingTitle(app.internshipId)}),
        high: true,
        extra: (
          <>
            {' · '}
            <ScheduleDateTime value={app.interviewAt} />
          </>
        ),
      });
  }
  if (pendingScouts.length) {
    actions.push({
      key: 'scouts',
      to: '/notifications',
      text: t('dashboard.action.pendingScouts', {count: pendingScouts.length}),
      high: true,
    });
  }
  if (waitingTasks.length) {
    actions.push({key: 'tasks', to: '/tasks', text: t('dashboard.action.waitingTasks', {count: waitingTasks.length})});
  }
  if (unreadMessages) {
    actions.push({key: 'messages', to: '/messages', text: t('dashboard.action.unreadMessages', {count: unreadMessages})});
  }
  for (const item of completeness.checklist.filter(entry => !entry.done)) {
    actions.push({
      key: `profile-${item.id}`,
      to: item.path,
      text: `${t('dashboard.action.completeItem', {item: t(`onboarding.check.${item.id}`)})} — ${t(`onboarding.hint.${item.id}`)}`,
    });
  }
  const topRec = hasData
    ? listingRecs.find(rec => rec.match.score !== null && !appliedIds.has(rec.internship.id))
    : undefined;
  // Mirrors OnboardingGuide: the guide hides itself once all three steps are done.
  const guideStepsDone =
    Boolean(profile.major && studentBundle.skills.length) &&
    projects.some(p => p.skillIds.length > 0 && isProjectEvidence(p)) &&
    applications.length > 0;

  return (
    <>
      <Heading title="学生ホーム" description={`${profile.fullName} さん、こんにちは。`}>
        <div className="btn-group">
          {(user.onboardingCompleted || guideStepsDone) && !guideOpen && (
            <button type="button" className="btn" onClick={() => setGuideOpen(true)}>
              {t('onboarding.reopen')}
            </button>
          )}
          <ButtonLink to={`/portfolio?student=${encodeURIComponent(user.id)}`}>
            {t('公開プロフィールを見る')}
          </ButtonLink>
          <ButtonLink to="/profile" primary>
            {t('プロフィールを編集')}
          </ButtonLink>
        </div>
      </Heading>

      <OnboardingGuide forceOpen={guideOpen} onClose={() => setGuideOpen(false)} />

      <div className="summary-bar">
        <div className="summary-item">
          <Link to="/projects">
            <span className="summary-icon">
              <Icon name="folder" />
            </span>
            <b>{projects.length + achievements.length}</b>
            <span>{t('dashboard.projectsAchievements')}</span>
          </Link>
        </div>
        <div className="summary-item">
          <Link to="/applications">
            <span className="summary-icon">
              <Icon name="send" />
            </span>
            <b>{activeApps.length}</b>
            <span>{t('dashboard.activeApps')}</span>
          </Link>
        </div>
        <div className="summary-item">
          <Link to="/internships?onlySaved=1">
            <span className="summary-icon">
              <Icon name="bookmark" />
            </span>
            <b>{savedOpenCount}</b>
            <span>{t('dashboard.savedCount')}</span>
          </Link>
        </div>
        <div className="summary-item">
          <Link to="/notifications">
            <span className="summary-icon">
              <Icon name="bell" />
            </span>
            {/* Same count as the menu badge: unread notifications (a new scout is one of them). */}
            <b>{unreadNotifs.length || pendingScouts.length}</b>
            <span>{t('dashboard.unreadNotifs')}</span>
          </Link>
        </div>
        <div className="summary-item">
          <Link to="/tasks">
            <span className="summary-icon">
              <Icon name="clipboard" />
            </span>
            <b>{waitingTasks.length}</b>
            <span>{t('未提出の実践課題')}</span>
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
                {item.extra}
              </li>
            ))}
          </ul>
        ) : (
          <p className="tiny muted">{t('dashboard.nextActionsEmpty')}</p>
        )}
        {topRec && topRec.match.nextActions.length > 0 && (
          <>
            <h3 className="subhead">{t('dashboard.forListing', {title: topRec.internship.title})}</h3>
            <NextActionList
              actions={topRec.match.nextActions}
              internshipId={topRec.internship.id}
              projects={projects}
            />
          </>
        )}
      </section>

      <section className="panel">
        <div className="project-row-head">
          <div>
            <h2>{t('dashboard.recommendedListings')}</h2>
            <p className="muted tiny">{t('dashboard.recommendedListingsDesc')}</p>
          </div>
          <ButtonLink to="/internships">{t('dashboard.openRecs')}</ButtonLink>
        </div>

        {!hasData && (
          <div className="info">
            {t('dashboard.sparseFallback')} <Link to="/profile">{t('nav.sProfile')}</Link>
          </div>
        )}
        <p className="tiny muted">{t('matching.disclaimer')}</p>
        <p className="tiny muted">{t('matching.recommendationOrder')}</p>

        {listingRecs.length ? (
          <div className="cards-grid">
            {listingRecs.slice(0, 4).map(({internship, company, match}) => {
              const conditions = match.unmetConditions.filter(c => c !== 'insufficient_profile_data');
              const path = `/internships/${encodeURIComponent(internship.id)}`;
              return (
                <article className="card-item" key={internship.id}>
                  <div className="card-item-head">
                    <div>
                      <h3>
                        <Link to={path}>{internship.title}</Link>
                      </h3>
                      <span className="tiny muted">
                        <Link to={`/companies/${encodeURIComponent(company.id)}`}>{company.name}</Link> ·{' '}
                        {getLocationLabel(internship.location, language)}
                      </span>
                    </div>
                    <ScoreRing score={match.score} label={t('matching.scoreLabel')} />
                  </div>
                  <div className="heading-badges">
                    <MatchFitBadges match={match} />
                    <DeadlineBadge deadline={internship.applicationDeadline} />
                  </div>
                  <p className="card-salary">
                    <span className="muted">
                      {t('salary.label')}
                      {t('app.colon')}
                    </span>
                    <strong>{formatSalary(internship, language, t)}</strong>
                  </p>
                  {internship.allowanceInfo && (
                    <p className="card-allowance tiny muted">
                      {t('company.allowance')}
                      {t('app.colon')}
                      {internship.allowanceInfo}
                    </p>
                  )}
                  {/* Task 15 ④ with UI ①: the main reason stays on the card; the rest is expandable. */}
                  {match.reasons.length > 0 && (
                    <div>
                      <div className="tiny muted">{t('dashboard.recReasonPrefix')}</div>
                      <ReasonList reasons={match.reasons} limit={1} />
                    </div>
                  )}
                  <Disclosure label="cards.matchDetails">
                  {match.reasons.length > 1 && (
                    <div>
                      <div className="tiny muted">{t('dashboard.recReasonMore')}</div>
                      <ReasonList reasons={match.reasons.slice(1)} limit={2} />
                    </div>
                  )}
                  {match.skillBreakdown.length > 0 && (
                    <div>
                      <div className="tiny muted">{t('matching.matchedSkills')}</div>
                      <SkillBadges
                        skillIds={match.matchedSkills.map(m => m.skillId)}
                        evidencedSet={new Set(match.matchedSkills.filter(m => m.evidenced).map(m => m.skillId))}
                        emptyLabel="なし"
                      />
                    </div>
                  )}
                  {hasData && match.missingRequiredSkillIds.length > 0 && (
                    <div>
                      <div className="tiny muted">{t('matching.missingRequired')}</div>
                      <SkillBadges skillIds={match.missingRequiredSkillIds} />
                    </div>
                  )}
                  {hasData && match.missingPreferredSkillIds.length > 0 && (
                    <div>
                      <div className="tiny muted">{t('matching.missingPreferred')}</div>
                      <SkillBadges skillIds={match.missingPreferredSkillIds} />
                    </div>
                  )}
                  {conditions.length > 0 && (
                    <div>
                      <div className="tiny muted">{t('matching.unmetConditions')}</div>
                      <ul className="check-list tiny">
                        {conditions.map(cond => (
                          <li key={cond}>{t(`matching.cond.${cond}`)}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {hasData && match.nextActions.length > 0 && (
                    <NextActionList
                      actions={match.nextActions.slice(0, 1)}
                      internshipId={internship.id}
                      projects={projects}
                    />
                  )}
                  </Disclosure>
                  <div className="button-row">
                    <ButtonLink to={path} primary small>
                      {t('詳細を見る')}
                    </ButtonLink>
                    <ApplicationActionLink match={match} small />
                    <ButtonLink to={`/matching?internship=${encodeURIComponent(internship.id)}`} small>
                      {t('matching.viewAnalysis')}
                    </ButtonLink>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="empty">
            <p>{t('dashboard.noRecommendations')}</p>
            <ButtonLink to="/internships">{t('nav.sInternships')}</ButtonLink>
          </div>
        )}
      </section>

      <div className="cols dashboard-cols">
        <section className="panel">
          <div className="project-row-head">
            <h2>{t('dashboard.completeness')}</h2>
            <ButtonLink to="/profile" small>
              {t('プロフィールを編集')}
            </ButtonLink>
          </div>
          <ProgressBar
            value={completeness.percent}
            label={t('dashboard.completeness')}
            sublabel={`${completeness.percent}%${t('app.progressSuffix', {count: completeness.doneCount, max: completeness.totalCount})}`}
          />
          <div className="tags" style={{marginTop: '10px'}}>
            {completeness.checklist.map(item => (
              <Link
                key={item.id}
                to={item.path}
                title={item.done ? undefined : t(`onboarding.hint.${item.id}`)}
                className={`tag${item.done ? ' tag-evidenced' : ' tag-declared'}`}
              >
                <span className="tag-dot" aria-hidden="true">
                  {item.done ? '✓' : '○'}
                </span>
                {t(`onboarding.check.${item.id}`)}
              </Link>
            ))}
          </div>
        </section>

        <section className="panel">
          <div className="project-row-head">
            <h2>{t('dashboard.skillChart')}</h2>
            <Link className="tiny" to={`/portfolio?student=${encodeURIComponent(user.id)}`}>
              {t('nav.sPortfolio')}
            </Link>
          </div>
          <SkillLevelChart items={studentBundle.skills} evidencedSet={evidencedSet} limit={5} />
          {studentBundle.skills.length === 0 && (
            <ButtonLink to="/profile" small>
              {t('matching.addSkillsCta')}
            </ButtonLink>
          )}
        </section>
      </div>

      <section className="panel">
        <div className="project-row-head">
          <h2>{t('applications.title')}</h2>
          <Link to="/applications">{t('一覧へ')}</Link>
        </div>
        {sortedApps.length ? (
          <div className="table-wrap stack-sm">
            <table>
              <thead>
                <tr>
                  <th>{t('企業・募集')}</th>
                  <th>{t('状態')}</th>
                  <th>{t('applications.nextStep')}</th>
                </tr>
              </thead>
              <tbody>
                {sortedApps.slice(0, 4).map(app => (
                  <tr key={app.id}>
                    <td data-label={t('企業・募集')}>
                      <strong>{companyMap.get(app.companyId)?.name || '—'}</strong>
                      <br />
                      <Link className="tiny" to={`/applications?id=${encodeURIComponent(app.id)}`}>
                        {listingTitle(app.internshipId)}
                      </Link>
                    </td>
                    <td data-label={t('状態')}>
                      <Status value={app.status} context="application" interviewAt={app.interviewAt} />
                    </td>
                    <td className="tiny" data-label={t('applications.nextStep')}>
                       {app.status === 'interview' && interviewInstant(app.interviewAt) > now && (
                        <div>
                          <ScheduleDateTime value={app.interviewAt} />
                        </div>
                      )}
                       <span>{t(applicationGuidanceKey(app, now))}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty">
            <p>{t('applications.empty')}</p>
            <ButtonLink to="/internships">{t('nav.sInternships')}</ButtonLink>
          </div>
        )}
      </section>

      <section className="panel">
        <div className="project-row-head">
          <h2>
            {t('notifications.scoutsHeading')}{t('app.countSuffix', {count: scouts.length})}
          </h2>
          <Link to="/notifications">{t('一覧へ')}</Link>
        </div>
        <InvitationTable scouts={sortedScouts.slice(0, 3)} />
      </section>
      <section className="panel">
        <div className="project-row-head">
          <div>
            <h2>{t('dashboard.recommendedCompanies')}</h2>
            <p className="muted tiny">{t('dashboard.recommendedDesc')}</p>
          </div>
          <ButtonLink to="/companies">{t('nav.sCompanies')}</ButtonLink>
        </div>
        {companyRecs.length ? (
          <div className="cards-grid">
            {companyRecs.slice(0, 4).map(rec => (
              <article className="card-item" key={rec.company.id}>
                <div className="card-item-head">
                  <div className="card-title-logo">
                    <Avatar url={rec.company.logoUrl} name={rec.company.name} className="avatar logo-sm" />
                    <div>
                      <h3>
                        <Link to={`/companies/${encodeURIComponent(rec.company.id)}`}>{rec.company.name}</Link>
                      </h3>
                      <span className="tiny muted">
                        {getIndustryLabel(rec.company.industry, language)} /{' '}
                        {getLocationLabel(rec.company.location, language)}
                      </span>
                    </div>
                  </div>
                  <ScoreRing score={rec.companyScore} label={t('matching.scoreLabel')} />
                </div>
                {rec.industryInterest && (
                  <div className="tags">
                    <span className="tag">{t('matching.reason.industry_interest_match')}</span>
                  </div>
                )}
                <div>
                  <div className="tiny muted">
                    {t('dashboard.matchingCount')}{t('app.countSuffix', {count: rec.recommendedInternships.length})}
                  </div>
                  <ul className="card-sublist">
                    {rec.recommendedInternships.slice(0, 3).map(({internship, match}) => (
                      <li key={internship.id}>
                        <Link to={`/internships/${encodeURIComponent(internship.id)}`}>{internship.title}</Link>
                        <span className="nowrap">{match.score === null ? '—' : `${match.score}%`}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                {rec.skillsToStrengthen.length > 0 && (
                  <div>
                    <div className="tiny muted">{t('dashboard.skillsToBoost')}</div>
                    <SkillBadges skillIds={rec.skillsToStrengthen} emptyLabel="なし" />
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : (
          <div className="empty">
            <p>{t('dashboard.noRecommendations')}</p>
            <ButtonLink to="/companies">{t('nav.sCompanies')}</ButtonLink>
          </div>
        )}
      </section>

    </>
  );
}
