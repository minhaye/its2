import {Link, useParams} from 'react-router-dom';
import {ButtonLink, DateTime, Heading, NotFound, Status, Tags} from '../components/ui';
import {useApp} from '../state/AppContext';
import type {Invitation} from '../types';

export function InvitationTable({invitations}: {invitations: Invitation[]}) {
  const {db, t} = useApp();
  if (!invitations.length) return <p className="muted">{t('まだスカウトは届いていません。')}</p>;
  return <div className="table-wrap"><table><thead><tr><th>{t('企業・募集')}</th><th>{t('受信日')}</th><th>{t('状態')}</th><th aria-label={t('詳細')} /></tr></thead>
    <tbody>{invitations.map(invitation => <tr key={invitation.id}>
      <td>{t(db.companies.find(item => item.id === invitation.companyId)?.name || '未設定')}<br /><span className="muted tiny">{t(db.jobs.find(item => item.id === invitation.jobId)?.title || '未設定')}</span></td>
      <td><DateTime value={invitation.createdAt} /></td><td><Status value={invitation.status} /></td><td><Link to={`/invitations/${encodeURIComponent(invitation.id)}`}>{t('詳細')}</Link></td>
    </tr>)}</tbody></table></div>;
}

export function Notifications() {
  const {db, student, t} = useApp();
  const invitations = db.invitations.filter(item => item.studentId === student.id).reverse();
  const tasks = db.tasks.filter(item => item.studentId === student.id).reverse();
  return <>
    <Heading title="お知らせ・依頼一覧" description="企業からのスカウトと実践課題を確認できます。" />
    <section className="panel"><h2>{t('スカウト')} ({invitations.length})</h2><InvitationTable invitations={invitations} /></section>
    <section className="panel"><h2>{t('実践課題')} ({tasks.length})</h2>
      {tasks.length ? <div className="table-wrap"><table><thead><tr><th>{t('課題')}</th><th>{t('企業')}</th><th>{t('提出状態')}</th><th aria-label={t('確認')} /></tr></thead>
        <tbody>{tasks.map(task => <tr key={task.id}><td>{t(task.title)}</td><td>{t(db.companies.find(item => item.id === task.companyId)?.name || '未設定')}</td><td><Status value={task.status} /></td><td><Link to={`/tasks?id=${encodeURIComponent(task.id)}`}>{t('確認')}</Link></td></tr>)}</tbody></table></div> : <p className="muted">{t('実践課題はまだありません。')}</p>}
    </section>
  </>;
}

export function InvitationDetail() {
  const {id} = useParams();
  const {db, student, t, reply} = useApp();
  const invitation = db.invitations.find(item => item.id === id && item.studentId === student.id);
  if (!invitation) return <NotFound message="スカウトが見つかりません。" to="/notifications" />;
  const job = db.jobs.find(item => item.id === invitation.jobId);
  return <>
    <Heading title="スカウト詳細" /><p className="muted"><DateTime value={invitation.createdAt} /></p>
    <section className="panel"><div className="project-row-head"><h2>{t(job?.title || '募集情報')}</h2><Status value={invitation.status} /></div>
      <dl className="kv"><dt>{t('企業')}</dt><dd>{t(db.companies.find(item => item.id === invitation.companyId)?.name || '未設定')}</dd><dt>{t('募集ポジション')}</dt><dd><Link to={`/jobs/${encodeURIComponent(invitation.jobId)}`}>{t(job?.title || '募集情報')}</Link></dd><dt>{t('企業からのメッセージ')}</dt><dd className="text-pre">{t(invitation.message)}</dd></dl>
      <h3>{t('回答する')}</h3><p className="help">{t('「承諾」または「辞退」を選んで回答できます。後から変更できます。')}</p>
      <div className="button-row"><button className="btn primary" onClick={() => reply(invitation.id, 'accepted')}>{t('承諾する')}</button><button className="btn danger" onClick={() => reply(invitation.id, 'declined')}>{t('辞退する')}</button><ButtonLink to="/notifications">{t('一覧に戻る')}</ButtonLink></div>
    </section>
  </>;
}

export function JobDetail() {
  const {id} = useParams();
  const {db, t} = useApp();
  const job = db.jobs.find(item => item.id === id);
  if (!job) return <NotFound message="募集が見つかりません。" to="/notifications" />;
  const modes = {online: 'オンライン', offline: '対面', hybrid: 'オンライン＋対面'};
  return <>
    <Heading title="募集情報" description="応募条件と企業の評価基準を確認できます。" />
    <section className="panel"><h2>{t(job.title)}</h2><p className="muted">{t(db.companies.find(item => item.id === job.companyId)?.name || '未設定')}</p>
      <dl className="kv"><dt>{t('仕事内容')}</dt><dd className="text-pre">{t(job.description)}</dd><dt>{t('希望するスキル')}</dt><dd><Tags value={job.skills} /></dd><dt>{t('評価基準')}</dt><dd className="text-pre">{t(job.criteria)}</dd><dt>{t('発表方法')}</dt><dd>{t(modes[job.mode] || '未設定')}</dd>
        {job.mode !== 'online' && <><dt>{t('対面発表')}</dt><dd><DateTime value={job.showDate} /><br />{t(job.showLocation || '場所未設定')}</dd></>}
      </dl><ButtonLink to="/notifications">{t('一覧に戻る')}</ButtonLink>
    </section>
  </>;
}
