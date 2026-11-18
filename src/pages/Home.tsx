import {Link} from 'react-router-dom';
import {ButtonLink, Heading, Tags} from '../components/ui';
import {useApp} from '../state/AppContext';
import {InvitationTable} from './Notifications';

export default function Home() {
  const {db, student, t} = useApp();
  const projects = db.projects.filter(item => item.studentId === student.id);
  const invitations = db.invitations.filter(item => item.studentId === student.id).reverse();
  const tasks = db.tasks.filter(item => item.studentId === student.id && item.status === 'waiting');
  return <>
    <Heading title="学生ホーム" description={`${student.name} さん、こんにちは。`}><ButtonLink to="/profile">{t('プロフィールを編集')}</ButtonLink></Heading>
    <div className="summary-bar">
      {[[projects.length, '登録したプロジェクト', '/projects'], [invitations.length, '届いたスカウト', '/notifications'], [tasks.length, '未提出の実践課題', '/tasks']].map(([count, label, path]) => <div className="summary-item" key={label}><Link to={String(path)}><b>{count}</b><span>{t(String(label))}</span></Link></div>)}
    </div>
    <section className="panel"><h2>{t('プロフィール')}</h2>
      <dl className="kv"><dt>{t('専攻・学年')}</dt><dd>{t(student.major || '未入力')} / {t(student.year || '未入力')}</dd><dt>{t('スキル')}</dt><dd><Tags value={student.skills} /></dd><dt>{t('希望する仕事')}</dt><dd className="text-pre">{t(student.goal || '未入力')}</dd></dl>
      <div className="button-row"><ButtonLink to={`/portfolio?student=${encodeURIComponent(student.id)}`}>{t('公開プロフィールを見る')}</ButtonLink><ButtonLink to="/projects">{t('プロジェクトを管理')}</ButtonLink></div>
    </section>
    <section className="panel"><h2>{t('最近のスカウト')}</h2>
      <InvitationTable invitations={invitations.slice(0, 4)} />
      <Link to="/notifications">{t('お知らせ・依頼をすべて見る')}</Link>
    </section>
  </>;
}
