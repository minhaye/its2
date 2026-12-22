import {useEffect, useRef, useState, type FormEvent} from 'react';
import {Link, useNavigate, useSearchParams} from 'react-router-dom';
import {
  ButtonLink,
  DateTime,
  ExternalLink,
  FieldError,
  Heading,
  ScheduleDateTime,
  ScoreRing,
  Status,
  isSafeHttpUrl,
} from '../../components/ui';
import {interviewDateError, interviewInstant, interviewLocationError} from '../../features/applications/interview';
import {computeMatch} from '../../features/matching/engine';
import type {ApplicationModel} from '../../features/types';
import {ALLOWED_COMPANY_TRANSITIONS} from '../../lib/backend';
import type {DbApplicationStatus} from '../../lib/database.types';
import {useApp} from '../../state/AppContext';
import {isoToLocalInput, localInputToIso} from '../../lib/formUtils';
import {viewerZoneLabel} from '../../lib/dateFormat';

export default function CompanyApplications() {
  const {user, applications, visibleStudents, internships, tasks, ensureConversation, t} = useApp();
  const navigate = useNavigate();
  const [query] = useSearchParams();
  const focusId = query.get('id') || '';
  const [filterInternship, setFilterInternship] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  // Notification links (/company/applications?id=...) scroll to that application (Task 14 ⑦).
  useEffect(() => {
    if (focusId) document.getElementById(`app-${focusId}`)?.scrollIntoView?.({block: 'start'});
  }, [focusId]);

  if (!user || user.role !== 'company') return null;

  const studentMap = new Map(visibleStudents.map(s => [s.profile.userId, s]));
  const myListings = internships.filter(j => j.companyId === user.companyId);
  const internshipMap = new Map(myListings.map(j => [j.id, j]));

  const filtered = applications
    .filter(app => {
      if (filterInternship && app.internshipId !== filterInternship) return false;
      if (filterStatus && app.status !== filterStatus) return false;
      return true;
    })
    .sort((a, b) => {
      const ka = a.updatedAt || a.createdAt;
      const kb = b.updatedAt || b.createdAt;
      return ka < kb ? 1 : ka > kb ? -1 : 0;
    });

  async function openThread(studentId: string, internshipId: string) {
    if (!user?.companyId) return;
    const conv = await ensureConversation(studentId, user.companyId, internshipId);
    if (conv) navigate(`/company/messages?thread=${encodeURIComponent(conv.id)}`);
  }

  return (
    <>
      <Heading title="nav.cApplications" description="applications.companySubtitle" />

      <section className="panel">
        <div className="filter-panel">
          <div className="field">
            <label htmlFor="app-filter-listing">{t('candidates.selectListing')}</label>
            <select
              id="app-filter-listing"
              value={filterInternship}
              onChange={e => setFilterInternship(e.target.value)}
            >
              <option value="">{t('applications.allListings')}</option>
              {myListings.map(l => (
                <option key={l.id} value={l.id}>
                  {l.title}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="app-filter-status">{t('状態')}</label>
            <select
              id="app-filter-status"
              value={filterStatus}
              onChange={e => setFilterStatus(e.target.value)}
            >
              <option value="">{t('applications.allStatuses')}</option>
              {(['submitted', 'reviewing', 'interview', 'accepted', 'rejected', 'withdrawn'] as const).map(
                st => (
                  <option key={st} value={st}>
                    {t(`applications.status.${st}`)}
                  </option>
                ),
              )}
            </select>
          </div>
        </div>
      </section>

      <div className="filter-meta-row">
        <p className="tiny muted">{t('matching.referenceOnly')}</p>
        <strong className="tiny">
          {t('search.resultsCount', {count: filtered.length})}
        </strong>
      </div>

      {filtered.length ? (
        filtered.map(app => {
          const bundle = studentMap.get(app.studentId);
          const listing = internshipMap.get(app.internshipId);
          const match =
            bundle && listing
              ? computeMatch({
                  student: bundle.profile,
                  studentSkills: bundle.skills,
                  projects: bundle.projects,
                  achievements: bundle.achievements,
                  internship: listing,
                })
              : null;

          return (
            <section
              className={`panel anchor-target${app.id === focusId ? ' highlight' : ''}`}
              key={app.id}
              id={`app-${app.id}`}
            >
              <div className="project-row-head">
                <div>
                  <h2>
                    <Link to={`/portfolio?student=${encodeURIComponent(app.studentId)}`}>
                      {bundle?.profile.fullName || app.studentId}
                    </Link>
                  </h2>
                  <span className="tiny muted">
                    {listing?.title || '—'} · <DateTime value={app.createdAt} />
                  </span>
                </div>
                <div className="btn-group">
                  {match && <ScoreRing score={match.score} label={t('matching.scoreLabel')} />}
                  <Status value={app.status} context="application" interviewAt={app.interviewAt} />
                </div>
              </div>

              <dl className="kv">
                {Number.isFinite(interviewInstant(app.interviewAt)) && (
                  <>
                    <dt>{t('applications.interviewSchedule')}</dt>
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
                {(() => {
                  // Interview 2 policy (practical tasks ③): tasks for this student and listing.
                  const relatedTasks = tasks.filter(
                    task => task.studentId === app.studentId && task.internshipId === app.internshipId,
                  );
                  if (!relatedTasks.length) return null;
                  return (
                    <>
                      <dt>{t('applications.relatedTasks')}</dt>
                      <dd>
                        <ul className="plain-list">
                          {relatedTasks.map(task => (
                            <li key={task.id}>
                              <Link
                                to={`/company/tasks?student=${encodeURIComponent(task.studentId)}&internship=${encodeURIComponent(task.internshipId)}`}
                              >
                                {task.title}
                              </Link>{' '}
                              <Status value={task.status} context="task" />
                            </li>
                          ))}
                        </ul>
                      </dd>
                    </>
                  );
                })()}
                <dt>{t('applications.coverMessageLabel')}</dt>
                <dd className="text-pre">{app.coverMessage}</dd>
                <dt>{t('プロジェクト')}</dt>
                <dd>
                  {app.selectedProjectIds.length && bundle ? (
                    <div className="button-row">
                      {app.selectedProjectIds.map(pid => {
                        const proj = bundle.projects.find(p => p.id === pid);
                        return proj ? (
                          <Link
                            key={pid}
                            to={`/portfolio?student=${encodeURIComponent(app.studentId)}&project=${encodeURIComponent(pid)}`}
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

              <ApplicationStatusForm key={`${app.id}-${app.updatedAt}`} application={app} />

              <div className="button-row" style={{marginTop: '10px'}}>
                <ButtonLink to={`/portfolio?student=${encodeURIComponent(app.studentId)}`} small>
                  {t('candidates.viewPortfolio')}
                </ButtonLink>
                <button
                  type="button"
                  className="btn small"
                  onClick={() => void openThread(app.studentId, app.internshipId)}
                >
                  {t('messages.openChat')}
                </button>
              </div>
            </section>
          );
        })
      ) : (
        <div className="empty">
          <p>{t('applications.empty')}</p>
        </div>
      )}
    </>
  );
}

function ApplicationStatusForm({application}: {application: ApplicationModel}) {
  const {updateApplicationStatus, t} = useApp();
  const allowedNext = ALLOWED_COMPANY_TRANSITIONS[application.status];
  const isTerminal = allowedNext.length === 0;

  const [status, setStatus] = useState<DbApplicationStatus>(application.status);
  // datetime-local holds local wall-clock time; convert to/from the stored UTC ISO value.
  const initialInterviewAt = isoToLocalInput(application.interviewAt);
  const [interviewAt, setInterviewAt] = useState(initialInterviewAt);
  const [interviewLocation, setInterviewLocation] = useState(application.interviewLocation);
  const [nextStepNote, setNextStepNote] = useState(application.nextStepNote);
  const [companyFeedback, setCompanyFeedback] = useState(application.companyFeedback);
  const [saving, setSaving] = useState(false);
  const [dateError, setDateError] = useState<string>();
  const [locationError, setLocationError] = useState<string>();
  const dateInput = useRef<HTMLInputElement>(null);
  const locationInput = useRef<HTMLInputElement>(null);
  const dateHintId = `app-interview-hint-${application.id}`;
  const dateErrorId = `app-interview-error-${application.id}`;
  const locHintId = `app-loc-hint-${application.id}`;
  const locErrorId = `app-loc-error-${application.id}`;

  if (isTerminal) return null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    // Unedited timestamps can carry seconds, offsets or a historical date. Keep the stored instant.
    const proposedDate = status === 'interview' && interviewAt !== initialInterviewAt
      ? localInputToIso(interviewAt)
      : undefined;
    const error = dateInput.current?.validity.badInput ||
      (proposedDate === '' && interviewAt !== '')
      ? 'errors.interview_invalid'
      : interviewDateError(application, status, proposedDate);
    const locError = status === 'interview' ? interviewLocationError(interviewLocation) : undefined;
    setDateError(error);
    setLocationError(locError);
    if (error) {
      dateInput.current?.focus();
      return;
    }
    if (locError) {
      locationInput.current?.focus();
      return;
    }
    setSaving(true);
    try {
      await updateApplicationStatus(application.id, {
        status,
        interviewAt: proposedDate,
        interviewLocation: status === 'interview' ? interviewLocation : undefined,
        nextStepNote,
        companyFeedback,
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="form-grid" onSubmit={submit} noValidate style={{marginTop: '12px'}}>
      <div className="field">
        <label htmlFor={`app-status-${application.id}`}>{t('applications.updateStatus')}</label>
        <select
          id={`app-status-${application.id}`}
          value={status}
          onChange={e => {
            setStatus(e.target.value as DbApplicationStatus);
            setDateError(undefined);
            setLocationError(undefined);
          }}
        >
          {allowedNext.map(st => (
            <option key={st} value={st}>
              {t(`applications.status.${st}`)}
            </option>
          ))}
        </select>
      </div>
      {status === 'interview' && <div className="field">
        <label htmlFor={`app-interview-${application.id}`}>
          {t('applications.interviewSchedule')}
        </label>
        <input
          id={`app-interview-${application.id}`}
          ref={dateInput}
          type="datetime-local"
          required
          aria-invalid={dateError ? true : undefined}
          aria-describedby={dateError ? `${dateHintId} ${dateErrorId}` : dateHintId}
          value={interviewAt}
          onChange={e => {
            setInterviewAt(e.target.value);
            setDateError(undefined);
            setLocationError(undefined);
          }}
        />
        <span className="tiny muted" id={dateHintId}>
          {t('applications.interviewDateHint')}
          <br />
          {t('time.inputZoneHint', {zone: viewerZoneLabel()})}
        </span>
        {dateError && <FieldError id={dateErrorId}>{t(dateError)}</FieldError>}
      </div>}
      {status === 'interview' && <div className="field">
        <label htmlFor={`app-loc-${application.id}`}>{t('applications.interviewLocation')}</label>
        <input
          id={`app-loc-${application.id}`}
          ref={locationInput}
          aria-invalid={locationError ? true : undefined}
          aria-describedby={locationError ? `${locHintId} ${locErrorId}` : locHintId}
          value={interviewLocation}
          onChange={e => {
            setInterviewLocation(e.target.value);
            setLocationError(undefined);
          }}
          maxLength={200}
        />
        <span className="tiny muted" id={locHintId}>{t('applications.interviewLocationHint')}</span>
        {locationError && <FieldError id={locErrorId}>{t(locationError)}</FieldError>}
      </div>}
      <div className="field">
        <label htmlFor={`app-next-${application.id}`}>{t('applications.companyNote')}</label>
        <input
          id={`app-next-${application.id}`}
          aria-describedby={`app-note-hint-${application.id}`}
          value={nextStepNote}
          onChange={e => setNextStepNote(e.target.value)}
          maxLength={300}
        />
        <span className="tiny muted" id={`app-note-hint-${application.id}`}>{t('applications.companyNoteHint')}</span>
      </div>
      <div className="field full">
        <label htmlFor={`app-fb-${application.id}`}>{t('applications.companyFeedback')}</label>
        <textarea
          id={`app-fb-${application.id}`}
          value={companyFeedback}
          onChange={e => setCompanyFeedback(e.target.value)}
          maxLength={1000}
        />
      </div>
      <div className="field full">
        <button type="submit" className="btn primary small" disabled={saving}>
          {t('保存する')}
        </button>
      </div>
    </form>
  );
}
