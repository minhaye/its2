import {useState, type FormEvent} from 'react';
import {useNavigate, useSearchParams} from 'react-router-dom';
import {ButtonLink, Field, Heading, NotFound, Tags} from '../components/ui';
import {useApp} from '../state/AppContext';
import type {Project} from '../types';

export default function Projects() {
  const {db, student, t, deleteProject} = useApp();
  const [query] = useSearchParams();
  const projects = db.projects.filter(item => item.studentId === student.id);
  const editing = projects.find(item => item.id === query.get('edit'));
  if (query.has('edit') && !editing) return <NotFound to="/projects" />;
  return <>
    <Heading title="プロジェクト管理" description="授業の課題や個人制作も紹介できます。"><ButtonLink to="/projects?new=1" primary>{t('プロジェクトを追加')}</ButtonLink></Heading>
    {(query.has('new') || editing) && <ProjectForm key={`${student.id}-${editing?.id || 'new'}`} project={editing} />}
    <section className="panel"><h2>{t('登録済みのプロジェクト')} ({projects.length})</h2>
      {projects.length ? projects.map(project => <div className="project-row" key={project.id}>
        <div className="project-row-head"><div><h3>{t(project.title)}</h3><span className="muted tiny">{t(project.role)}</span></div>
          <div className="btn-group"><ButtonLink to={`/portfolio?student=${encodeURIComponent(student.id)}&project=${encodeURIComponent(project.id)}`}>{t('公開表示')}</ButtonLink><ButtonLink to={`/projects?edit=${encodeURIComponent(project.id)}`}>{t('編集')}</ButtonLink><button className="btn danger small" onClick={() => {if (window.confirm(`${t(project.title)} — ${t('はい、削除しますか？')}`)) deleteProject(project.id);}}>{t('削除')}</button></div>
        </div><p className="text-pre">{t(project.description)}</p><Tags value={project.tech} />
      </div>) : <div className="empty"><p>{t('まだプロジェクトがありません。')}</p><ButtonLink to="/projects?new=1" primary>{t('最初のプロジェクトを登録')}</ButtonLink></div>}
    </section>
  </>;
}

function ProjectForm({project}: {project?: Project}) {
  const {t, saveProject} = useApp();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    title: project?.title || '', description: project?.description || '', role: project?.role || '',
    tech: project?.tech || '', github: project?.github || '', demo: project?.demo || '', video: project?.video || '',
  });
  const change = (key: keyof typeof form) => (value: string) => setForm(current => ({...current, [key]: value}));
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(Object.entries(form).map(([key, value]) => [key, value.trim()])) as typeof form;
    if (!values.title || !values.description || !values.role) return;
    if (saveProject(values, project?.id)) navigate('/projects');
  }
  return <section className="panel"><h2>{t(project ? 'プロジェクト編集' : '新しいプロジェクト')}</h2>
    <form className="form-grid" onSubmit={submit}>
      <Field name="title" label="プロジェクト名 *" value={form.title} onChange={change('title')} required full maxLength={150} />
      <Field name="description" label="内容・成果 *" value={form.description} onChange={change('description')} required multiline full maxLength={2000} placeholder="何を作りましたか。どんな問題を解決しましたか。" />
      <Field name="role" label="自分の役割 *" value={form.role} onChange={change('role')} required maxLength={200} placeholder="例: UI設計、API開発" />
      <Field name="tech" label="使った技術・スキル" value={form.tech} onChange={change('tech')} maxLength={300} placeholder="例: HTML, JavaScript" />
      <Field name="github" label="GitHub URL" value={form.github} onChange={change('github')} type="url" placeholder="https://..." />
      <Field name="demo" label="デモ URL" value={form.demo} onChange={change('demo')} type="url" placeholder="https://..." />
      <Field name="video" label="動画・紹介資料 URL" value={form.video} onChange={change('video')} type="url" full placeholder="https://..." />
      <div className="field full"><div className="form-actions"><button className="btn primary" type="submit">{t('保存する')}</button><ButtonLink to="/projects">{t('キャンセル')}</ButtonLink></div></div>
    </form>
  </section>;
}
