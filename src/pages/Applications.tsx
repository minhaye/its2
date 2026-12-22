import {useEffect} from 'react';
import {Link, useNavigate, useSearchParams} from 'react-router-dom';
import {
  ButtonLink,
  DateTime,
  DeadlineBadge,
  ExternalLink,
  Heading,
  ScheduleDateTime,
  Status,
  isSafeHttpUrl,
} from '../components/ui';
import {isListingOpen} from '../features/matching/engine';
import {applicationGuidanceKey, interviewInstant} from '../features/applications/interview';
import type {ApplicationModel} from '../features/types';
import {STUDENT_WITHDRAWABLE_STATUSES} from '../lib/backend';
import {isTaskClosed} from '../lib/domainRules';
import {useApp} from '../state/AppContext';

const PROGRESS_STEPS = ['submitted', 'reviewing', 'interview'] as const;

/** Simple selection progress (Task 12 ⑥): the normal path plus the terminal status, with timestamps. */
function StatusTimeline({app}: {app: ApplicationModel}) {
  const {t} = useApp();
  const terminal = app.status === 'accepted' || app.status === 'rejected' || app.status === 'withdrawn';
  const currentIndex = terminal ? PROGRESS_STEPS.length : PROGRESS_STEPS.indexOf(app.status as (typeof PROGRESS_STEPS)[number]);
  return (
    <div>
      <ol className="status-steps" aria-label={t('applications.timeline')}>
        {PROGRESS_STEPS.map((step, index) => {
          const state = index < currentIndex ? 'done' : index === currentIndex ? 'current' : 'todo';
          return (
            <li key={step} className={state} aria-current={state === 'current' ? 'step' : undefined}>
              {t(`applications.status.${step}`)}
            </li>
          );
        })}
        {terminal && (
          <li className="current" aria-current="step">
            {t(`applications.status.${app.status}`)}
          </li>
        )}
      </ol>
      <ul className="timeline">
        <li>
          <span className="muted">
            {t('applications.appliedAt')}
            {t('app.colon')}
          </span>
          <DateTime value={app.createdAt} />
        </li>
        <li>
          <span className="muted">
            {t('applications.lastUpdated')}
            {t('app.colon')}
          </span>
          <DateTime value={app.updatedAt || app.createdAt} />
        </li>
      </ul>
    </div>
  );
}

export default function Applications() {
  const {user, studentBundle, applications, companies, internships, tasks, withdrawApplication, ensureConversation, t} =
    useApp();
  const navigate = useNavigate();
  const [query] = useSearchParams();
  const focusId = query.get('id') || '';

  // Notification links (/applications?id=...) scroll to the related application (Task 14 ⑦).
  useEffect(() => {
    if (focusId) document.getElementById(`app-${focusId}`)?.scrollIntoView?.({block: 'start'});
  }, [focusId]);

  if (!user) return null;

  const companyMap = new Map(companies.map(c => [c.id, c]));
  const internshipMap = new Map(internships.map(j => [j.id, j]));
  const projectMap = new Map((studentBundle?.projects || []).map(p => [p.id, p]));
  const sorted = [...applications].sort((a, b) => {
    const ta = a.updatedAt || a.createdAt;
    const tb = b.updatedAt || b.createdAt;
    return ta < tb ? 1 : ta > tb ? -1 : 0;
  });

  async function openThread(companyId: string, internshipId: string) {
    if (!user) return;
    const conv = await ensureConversation(user.id, companyId, internshipId);
    if (conv) navigate(`/messages?thread=${encodeURIComponent(conv.id)}`);
  }

  return (
    <>
      <Heading title="applications.title" description="applications.subtitle">
        <ButtonLink to="/internships" primary>
          {t('nav.sInternships')}
        </ButtonLink>
      </Heading>

      {sorted.length ? (
        sorted.map(app => {
          const company = companyMap.get(app.companyId);
          const listing = internshipMap.get(app.internshipId);
          const canWithdraw = STUDENT_WITHDRAWABLE_STATUSES.includes(app.status);
          const guidance = applicationGuidanceKey(app);
          const isUpcoming = guidance === 'applications.guidance.interview';
          // Interview 2 policy (practical tasks ③): show the tasks of this listing with the application.
          const relatedTasks = tasks.filter(
            task => task.internshipId === app.internshipId && task.studentId === app.studentId,
          );

          return (
            <section
              className={`panel anchor-target${app.id === focusId ? ' highlight' : ''}`}
              id={`app-${app.id}`}
              key={app.id}
            >
              <div className="project-row-head">
                <div>
                  <h2>
                    {listing ? (
                      <Link to={`/internships/${encodeURIComponent(app.internshipId)}`}>{listing.title}</Link>
                    ) : (
                      <span className="muted">{t('applications.unavailableListing')}</span>
                    )}
                  </h2>
                  <span className="tiny muted">{company?.name || '—'}</span>
                </div>
                <div className="heading-badges">
                  {listing && !isListingOpen(listing) && (
                    <DeadlineBadge deadline={listing.applicationDeadline} status={listing.status} />
                  )}
                  <Status value={app.status} context="application" interviewAt={app.interviewAt} />
                </div>
              </div>

              <StatusTimeline app={app} />

              <dl className="kv" style={{marginTop: '12px'}}>
                {Number.isFinite(interviewInstant(app.interviewAt)) && (
                  <>
                    <dt>{t(isUpcoming ? 'applications.interviewSchedule' : 'applications.recordedInterview')}</dt>
                    <dd>
                      <ScheduleDateTime value={app.interviewAt} />
                    </dd>
                  </>
                )}
                {app.interviewLocation && (
                  <>
                    <dt>{t('applications.interviewLocation')}</dt>
                    <dd>
                      {isSafeHttpUrl(app.interviewLocation) ? (
                        <ExternalLink url={app.interviewLocation}>{app.interviewLocation}</ExternalLink>
                      ) : (
                        <span className="text-pre">{app.interviewLocation}</span>
                      )}
                    </dd>
                  </>
                )}
                <dt>{t('applications.nextStep')}</dt>
                <dd>{t(guidance)}</dd>
                {app.nextStepNote && (
                  <>
                    <dt>{t('applications.companyNote')}</dt>
                    <dd className="text-pre">{app.nextStepNote}</dd>
                  </>
                )}
                {app.companyFeedback && (
                  <>
                    <dt>{t('applications.companyFeedback')}</dt>
                    <dd className="text-pre">{app.companyFeedback}</dd>
                  </>
                )}
                {relatedTasks.length > 0 && (
                  <>
                    <dt>{t('applications.relatedTasks')}</dt>
                    <dd>
                      <ul className="plain-list">
                        {relatedTasks.map(task => (
                          <li key={task.id}>
                            <Link to={`/tasks?id=${encodeURIComponent(task.id)}`}>{task.title}</Link>{' '}
                            <Status value={task.status} context="task" />
                            {isTaskClosed(task) && <span className="status rejected">{t('tasks.closed')}</span>}
                            {task.dueAt && (
                              <div className="tiny">
                                <span className="muted">
                                  {t('tasks.dueAt')}
                                  {t('app.colon')}
                                </span>
                                <ScheduleDateTime value={task.dueAt} />
                              </div>
                            )}
                            {task.feedback && (
                              <div className="tiny">
                                <span className="muted">
                                  {t('applications.taskFeedback')}
                                  {t('app.colon')}
                                </span>
                                <span className="text-pre">{task.feedback}</span>
                              </div>
                            )}
                          </li>
                        ))}
                      </ul>
                    </dd>
                  </>
                )}
                <dt>{t('applications.coverMessageLabel')}</dt>
                <dd className="text-pre">{app.coverMessage}</dd>
                <dt>{t('プロジェクト')}</dt>
                <dd>
                  {app.selectedProjectIds.length ? (
                    <div className="button-row">
                      {app.selectedProjectIds.map(pid => {
                        const proj = projectMap.get(pid);
                        return proj ? (
                          <Link
                            key={pid}
                            to={`/portfolio?student=${encodeURIComponent(user.id)}&project=${encodeURIComponent(pid)}`}
                          >
                            {proj.title}
                          </Link>
                        ) : (
                          <span key={pid} className="tiny muted">
                            {t('applications.projectRemoved')}
                          </span>
                        );
                      })}
                    </div>
                  ) : (
                    <span className="tiny muted">{t('applications.noProjectSelected')}</span>
                  )}
                </dd>
              </dl>

              <div className="button-row" style={{marginTop: '12px'}}>
                <button
                  type="button"
                  className="btn primary small"
                  onClick={() => void openThread(app.companyId, app.internshipId)}
                >
                  {t('messages.openChat')}
                </button>
                {listing && (
                  <ButtonLink to={`/internships/${encodeURIComponent(app.internshipId)}`} small>
                    {t('詳細を見る')}
                  </ButtonLink>
                )}
                {canWithdraw && (
                  <button
                    type="button"
                    className="btn danger small"
                    onClick={() => {
                      if (window.confirm(t('applications.withdrawConfirm'))) {
                        void withdrawApplication(app.id);
                      }
                    }}
                  >
                    {t('applications.withdraw')}
                  </button>
                )}
              </div>
            </section>
          );
        })
      ) : (
        <div className="empty">
          <p>{t('applications.empty')}</p>
          <ButtonLink to="/internships" primary>
            {t('nav.sInternships')}
          </ButtonLink>
        </div>
      )}
    </>
  );
}
