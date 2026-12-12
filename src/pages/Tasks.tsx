import {useEffect, useRef, useState, type FormEvent} from 'react';
import {useSearchParams} from 'react-router-dom';
import {ExternalLink, Field, Heading, Status} from '../components/ui';
import type {PracticalTaskModel} from '../features/types';
import {useApp} from '../state/AppContext';

function TaskEntry({task, highlight}: {task: PracticalTaskModel; highlight: boolean}) {
  const {companies, internships, t, submitPracticalTask} = useApp();
  const [submission, setSubmission] = useState(task.submission || '');
  const [submitting, setSubmitting] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (highlight) ref.current?.scrollIntoView?.({block: 'start'});
  }, [highlight]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || !submission.trim()) return;
    setSubmitting(true);
    try {
      await submitPracticalTask(task.id, submission);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div ref={ref} className={`task-entry${highlight ? ' highlight' : ''}`}>
      <div className="project-row-head">
        <h3>{task.title}</h3>
        <Status value={task.status} context="task" />
      </div>
      <p className="muted tiny">
        {companies.find(item => item.id === task.companyId)?.name || t('未設定')} /{' '}
        {internships.find(item => item.id === task.internshipId)?.title || t('未設定')}
      </p>
      <p className="text-pre">{task.description}</p>
      <ExternalLink url={task.resourceUrl}>{t('課題資料を開く')}</ExternalLink>
      <form onSubmit={submit}>
        <Field
          name="submission"
          label="回答または成果物のURL *"
          value={submission}
          onChange={setSubmission}
          required
          multiline
          maxLength={3000}
          placeholder="回答を書いてください。または https://... のリンクを入力してください。"
        />
        <div className="button-row">
          <button className="btn primary" type="submit" disabled={submitting}>
            {t(task.status === 'submitted' ? '提出内容を更新' : '提出する')}
          </button>
        </div>
      </form>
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
