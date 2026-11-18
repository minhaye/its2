import {useEffect, useRef, useState, type FormEvent} from 'react';
import {useSearchParams} from 'react-router-dom';
import {ExternalLink, Field, Heading, Status} from '../components/ui';
import {useApp} from '../state/AppContext';
import type {Task} from '../types';

function TaskEntry({task, highlight}: {task: Task; highlight: boolean}) {
  const {db, t, submitTask} = useApp();
  const [submission, setSubmission] = useState(task.submission || '');
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {if (highlight) ref.current?.scrollIntoView?.({block: 'start'});}, [highlight]);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    submitTask(task.id, submission);
  }
  return <div ref={ref} className={`task-entry${highlight ? ' highlight' : ''}`}>
    <div className="project-row-head"><h3>{t(task.title)}</h3><Status value={task.status} /></div>
    <p className="muted tiny">{t(db.companies.find(item => item.id === task.companyId)?.name || '未設定')} / {t(db.jobs.find(item => item.id === task.jobId)?.title || '未設定')}</p>
    <p className="text-pre">{t(task.description)}</p><ExternalLink url={task.resource}>{t('課題資料を開く')}</ExternalLink>
    <form onSubmit={submit}>
      <Field name="submission" label="回答または成果物のURL *" value={submission} onChange={setSubmission} required multiline maxLength={3000} placeholder="回答を書いてください。または https://... のリンクを入力してください。" />
      <div className="button-row"><button className="btn primary" type="submit">{t(task.status === 'submitted' ? '提出内容を更新' : '提出する')}</button></div>
    </form>
    {task.feedback && <div className="info"><b>{t('企業からのコメント')}</b><div className="text-pre">{t(task.feedback)}</div></div>}
  </div>;
}

export default function Tasks() {
  const {db, student, t} = useApp();
  const [query] = useSearchParams();
  const tasks = db.tasks.filter(item => item.studentId === student.id).reverse();
  return <>
    <Heading title="実践課題の提出" description="企業からの短い課題に回答できます。" />
    <section className="panel">{tasks.length ? tasks.map(task => <TaskEntry key={`${student.id}-${task.id}`} task={task} highlight={query.get('id') === task.id} />) : <p className="muted">{t('企業からの課題はまだありません。')}</p>}</section>
  </>;
}
