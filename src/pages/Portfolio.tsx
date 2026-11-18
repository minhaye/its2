import {useSearchParams} from 'react-router-dom';
import {ButtonLink, ExternalLink, Heading, NotFound, Tags} from '../components/ui';
import {useApp} from '../state/AppContext';
import type {Project} from '../types';

function ProjectDetail({project, highlight}: {project: Project; highlight: boolean}) {
  const {t} = useApp();
  const links = [[project.github, 'GitHub'], [project.demo, 'デモを見る'], [project.video, '紹介動画・資料']];
  return <div className={`project-row${highlight ? ' highlight' : ''}`}>
    <h3>{t(project.title)}</h3><p className="text-pre">{t(project.description)}</p>
    <dl className="project-meta"><dt>{t('担当した役割')}</dt><dd>{t(project.role || '未設定')}</dd><dt>{t('技術・スキル')}</dt><dd><Tags value={project.tech} /></dd><dt>{t('関連資料')}</dt><dd className="button-row">
      {links.some(([url]) => /^https?:\/\/[^\s]+$/i.test(url)) ? links.map(([url, label]) => <ExternalLink key={label} url={url}>{t(label)}</ExternalLink>) : <span className="muted">{t('リンクなし')}</span>}
    </dd></dl>
  </div>;
}

export default function Portfolio() {
  const {db, student, t} = useApp();
  const [query] = useSearchParams();
  const person = query.has('student') ? db.students.find(item => item.id === query.get('student')) : student;
  if (!person) return <NotFound message="学生が見つかりません。" />;
  const isSelf = person.id === student.id;
  const projects = db.projects.filter(item => item.studentId === person.id);
  return <>
    <Heading title="公開プロフィール・プロジェクト詳細" description="CVや職歴を必須にしない、学習内容を中心としたプロフィールです。">{isSelf && <ButtonLink to="/profile">{t('プロフィールを編集')}</ButtonLink>}</Heading>
    <section className="panel">
      <div className="person-header"><div className="avatar" aria-hidden="true">{person.name.charAt(0)}</div><div><h2>{person.name}</h2><p>{t(person.major || '専攻未設定')} / {t(person.year || '学年未設定')}</p></div></div>
      <dl className="kv"><dt>{t('スキル')}</dt><dd><Tags value={person.skills} /></dd><dt>{t('希望する実習')}</dt><dd className="text-pre">{t(person.goal || '未入力')}</dd><dt>{t('自己紹介')}</dt><dd className="text-pre">{t(person.about || '未入力')}</dd></dl>
    </section>
    <section className="panel"><h2>{t('プロジェクト')} ({projects.length})</h2>
      {projects.length ? projects.map(project => <ProjectDetail key={project.id} project={project} highlight={project.id === query.get('project')} />) : <p className="muted">{t('登録されたプロジェクトはありません。')}</p>}
      {isSelf && <ButtonLink to="/projects?new=1">{t('プロジェクトを追加')}</ButtonLink>}
    </section>
  </>;
}
