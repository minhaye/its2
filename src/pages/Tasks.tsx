import {useEffect, useRef, useState, type FormEvent} from 'react';
import {Link, useSearchParams} from 'react-router-dom';
import {DateTime, ExternalLink, FieldError, Heading, ScheduleDateTime, Status, isSafeHttpUrl} from '../components/ui';
import type {PracticalTaskModel} from '../features/types';
import {TASK_SUBMISSION_URL_MAX_LENGTH, isTaskClosed} from '../lib/domainRules';
import {useFormDraft} from '../lib/formUtils';
import {useApp} from '../state/AppContext';

/**
 * MVP修正方針 実践課題 ②: the student reads the task, its deadline and evaluation criteria, and
 * submits a text and/or a link to the deliverable. Submissions close when the deadline passes.
 */
function TaskEntry({task, highlight}: {task: PracticalTaskModel; highlight: boolean}) {
  const {companies, internships, applications, t, submitPracticalTask} = useApp();
  const draft = useFormDraft(`task-submission:${task.id}`, {
    submission: task.submission || '',
    submissionUrl: task.submissionUrl || '',
  });
  const {submission, submissionUrl} = draft.values;
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string>();
  const ref = useRef<HTMLDivElement>(null);
  const closed = isTaskClosed(task);
  const application = applications.find(
    item => item.studentId === task.studentId && item.internshipId === task.internshipId,
  );
  const errorId = `task-error-${task.id}`;

  useEffect(() => {
    if (highlight) ref.current?.scrollIntoView?.({block: 'start'});
  }, [highlight]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || closed) return;
    const text = submission.trim();
    const url = submissionUrl.trim();
    if (!text && !url) {
      setError('errors.submission_required');
      return;
    }
    if (url && !isSafeHttpUrl(url)) {
      setError('errors.submission_url_invalid');
      return;
    }
    setError(undefined);
    setSubmitting(true);
    try {
      const ok = await submitPracticalTask(task.id, text, url);
      if (ok) draft.commit();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div ref={ref} className={`task-entry${highlight ? ' highlight' : ''}`}>
      <div className="project-row-head">
        <h3>{task.title}</h3>
        <div className="heading-badges">
          {closed && <span className="status rejected">{t('tasks.closed')}</span>}
          <Status value={task.status} context="task" />
        </div>
      </div>
      <p className="muted tiny">
        {companies.find(item => item.id === task.companyId)?.name || t('未設定')} /{' '}
        {internships.find(item => item.id === task.internshipId)?.title || t('未設定')}
        {application && (
          <>
            {' · '}
            <Link to={`/applications?id=${encodeURIComponent(application.id)}`}>{t('tasks.viewApplication')}</Link>
          </>
        )}
      </p>
      <p className="text-pre">{task.description}</p>
      <dl className="kv">
        <dt>{t('tasks.dueAt')}</dt>
        <dd>{task.dueAt ? <ScheduleDateTime value={task.dueAt} /> : t('tasks.noDueAt')}</dd>
        <dt>{t('tasks.evaluationCriteria')}</dt>
        <dd className="text-pre">{task.evaluationCriteria || t('common.undisclosed')}</dd>
        {task.resourceUrl && (
          <>
            <dt>{t('tasks.resource')}</dt>
            <dd>
              <ExternalLink url={task.resourceUrl}>{t('課題資料を開く')}</ExternalLink>
            </dd>
          </>
        )}
        {task.submittedAt && (
          <>
            <dt>{t('tasks.submittedAt')}</dt>
            <dd>
              <DateTime value={task.submittedAt} />
            </dd>
          </>
        )}
      </dl>
      {closed ? (
        <div className="info" role="status">
          <p>{t('tasks.closedNote')}</p>
          {(task.submission || task.submissionUrl) && (
            <>
              {task.submission && <div className="text-pre">{task.submission}</div>}
              {task.submissionUrl && <ExternalLink url={task.submissionUrl}>{t('tasks.openDeliverable')}</ExternalLink>}
            </>
          )}
        </div>
      ) : (
        <form onSubmit={submit} noValidate>
          <div className="field">
            <label htmlFor={`task-submission-${task.id}`}>{t('tasks.submissionText')}</label>
            <textarea
              id={`task-submission-${task.id}`}
              value={submission}
              maxLength={3000}
              rows={5}
              placeholder={t('tasks.submissionTextPlaceholder')}
              aria-invalid={error === 'errors.submission_required' ? true : undefined}
              aria-describedby={error ? errorId : undefined}
              onChange={e => {
                draft.set('submission', e.target.value);
                setError(undefined);
              }}
            />
          </div>
          <div className="field">
            <label htmlFor={`task-url-${task.id}`}>{t('tasks.submissionUrl')}</label>
            <input
              id={`task-url-${task.id}`}
              type="url"
              value={submissionUrl}
              maxLength={TASK_SUBMISSION_URL_MAX_LENGTH}
              placeholder="https://github.com/..."
              aria-invalid={error === 'errors.submission_url_invalid' ? true : undefined}
              aria-describedby={error ? errorId : `task-url-hint-${task.id}`}
              onChange={e => {
                draft.set('submissionUrl', e.target.value);
                setError(undefined);
              }}
            />
            <span className="tiny muted field-hint" id={`task-url-hint-${task.id}`}>
              {t('tasks.submissionUrlHint')}
            </span>
          </div>
          {error && <FieldError id={errorId}>{t(error)}</FieldError>}
          {draft.restored && <p className="tiny muted">{t('tasks.draftRestored')}</p>}
          <div className="button-row">
            <button className="btn primary" type="submit" disabled={submitting}>
              {t(task.status === 'submitted' ? '提出内容を更新' : '提出する')}
            </button>
          </div>
        </form>
      )}
      {task.feedback && (
        <div className="info">
          <b>{t('企業からのコメント')}</b>
          <div className="text-pre">{task.feedback}</div>
        </div>
      )}
    </div>
  );
}

export default function Tasks() {
  const {user, tasks, t} = useApp();
  const [query] = useSearchParams();
  if (!user) return null;

  return (
    <>
      <Heading
        title="実践課題の提出"
        description="企業からの短い課題に回答できます。"
      />
      <section className="panel">
        {tasks.length ? (
          tasks.map(task => (
            <TaskEntry
              key={`${user.id}-${task.id}`}
              task={task}
              highlight={query.get('id') === task.id}
            />
          ))
        ) : (
          <p className="muted">{t('企業からの課題はまだありません。')}</p>
        )}
      </section>
    </>
  );
}
