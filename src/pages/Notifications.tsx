import {useState} from 'react';
import {Link, useNavigate, useParams} from 'react-router-dom';
import MatchBreakdown from '../components/MatchBreakdown';
import {ButtonLink, DateTime, DeadlineBadge, Heading, NotFound, Status} from '../components/ui';
import {computeMatch, isListingOpen} from '../features/matching/engine';
import type {ScoutModel} from '../features/types';
import {SCOUT_RESPONSE_MAX_LENGTH} from '../lib/domainRules';
import {useFormDraft} from '../lib/formUtils';
import {notificationTitleKey, translate} from '../lib/i18n';
import {useApp} from '../state/AppContext';

/** MVP修正方針 F4 ⑤: optional reply templates; the student can edit the text before sending. */
const SCOUT_REPLY_TEMPLATES = [
  {id: 'accept', kind: 'accepted', label: 'scouts.template.acceptLabel', text: 'scouts.template.accept'},
  {id: 'acceptQuestion', kind: 'accepted', label: 'scouts.template.acceptQuestionLabel', text: 'scouts.template.acceptQuestion'},
  {id: 'decline', kind: 'declined', label: 'scouts.template.declineLabel', text: 'scouts.template.decline'},
  {id: 'declineTiming', kind: 'declined', label: 'scouts.template.declineTimingLabel', text: 'scouts.template.declineTiming'},
] as const;

/**
 * Reply form of a pending scout. Keyed by the scout so a draft never moves to another scout.
 * MVP修正方針 F4 ②: accepting opens the conversation with the company right away.
 */
function ScoutReplyForm({scout}: {scout: ScoutModel}) {
  const navigate = useNavigate();
  const {user, replyScout, ensureConversation, t} = useApp();
  const draft = useFormDraft(`scout-reply:${scout.id}`, {responseMessage: ''});
  const [replying, setReplying] = useState(false);
  const responseMessage = draft.values.responseMessage;

  /** The answer a template was written for, when the text is still exactly that template. */
  function templateKindOf(text: string): 'accepted' | 'declined' | null {
    const trimmed = text.trim();
    if (!trimmed) return null;
    for (const language of ['ja', 'vi'] as const) {
      const match = SCOUT_REPLY_TEMPLATES.find(template => translate(template.text, language) === trimmed);
      if (match) return match.kind;
    }
    return null;
  }

  function applyTemplate(textKey: string) {
    const text = t(textKey);
    // Never overwrite what the student typed without asking.
    if (responseMessage.trim() && responseMessage !== text && templateKindOf(responseMessage) === null) {
      if (!window.confirm(t('scouts.templateReplaceConfirm'))) return;
    }
    draft.set('responseMessage', text);
  }

  // One reply at a time: a double click must not send a second (rejected) answer.
  async function reply(status: 'accepted' | 'declined') {
    if (replying || !user) return;
    // A decline template sent with an acceptance (or the reverse) would contradict the answer.
    const kind = templateKindOf(responseMessage);
    if (kind && kind !== status) {
      if (!window.confirm(t(status === 'accepted' ? 'scouts.acceptWithDeclineText' : 'scouts.declineWithAcceptText'))) return;
    }
    setReplying(true);
    try {
      const ok = await replyScout(scout.id, status, responseMessage.trim());
      if (!ok) return;
      draft.commit();
      if (status === 'accepted') {
        const conv = await ensureConversation(user.id, scout.companyId, scout.internshipId);
        if (conv) navigate(`/messages?thread=${encodeURIComponent(conv.id)}`);
      }
    } finally {
      setReplying(false);
    }
  }

  return (
    <>
      <p className="help">{t('scouts.chatAfterAccept')}</p>
      <div className="field">
        <label htmlFor="scout-reply-message">{t('scouts.replyMessage')}</label>
        <div className="template-row" role="group" aria-label={t('scouts.templates')}>
          <span className="tiny muted">
            {t('scouts.templates')}
            {t('app.colon')}
          </span>
          {SCOUT_REPLY_TEMPLATES.map(template => (
            <button
              key={template.id}
              type="button"
              className="btn small"
              disabled={replying}
              onClick={() => applyTemplate(template.text)}
            >
              {t(template.label)}
            </button>
          ))}
        </div>
        <textarea
          id="scout-reply-message"
          rows={5}
          maxLength={SCOUT_RESPONSE_MAX_LENGTH}
          value={responseMessage}
          aria-describedby="scout-reply-hint"
          disabled={replying}
          onChange={e => draft.set('responseMessage', e.target.value)}
        />
        <span className="tiny muted field-hint" id="scout-reply-hint">
          {t('scouts.replyMessageHint')}{t('app.progressSuffix', {count: responseMessage.length, max: SCOUT_RESPONSE_MAX_LENGTH})}
        </span>
        {draft.restored && <span className="tiny muted">{t('scouts.replyDraftRestored')}</span>}
      </div>
      <div className="button-row" style={{marginTop: '10px'}}>
        <button className="btn primary" type="button" disabled={replying} onClick={() => void reply('accepted')}>
          {t('承諾する')}
        </button>
        <button className="btn danger" type="button" disabled={replying} onClick={() => void reply('declined')}>
          {t('辞退する')}
        </button>
        <ButtonLink to="/notifications">{t('一覧に戻る')}</ButtonLink>
      </div>
    </>
  );
}

export function InvitationTable({scouts}: {scouts: ScoutModel[]}) {
  const {companies, internships, t} = useApp();
  if (!scouts.length) return <p className="muted">{t('まだスカウトは届いていません。')}</p>;
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>{t('企業・募集')}</th>
            <th>{t('受信日')}</th>
            <th>{t('状態')}</th>
            <th aria-label={t('詳細')} />
          </tr>
        </thead>
        <tbody>
          {scouts.map(scout => {
            const listing = internships.find(item => item.id === scout.internshipId);
            return (
            <tr key={scout.id}>
              <td>
                {companies.find(item => item.id === scout.companyId)?.name || t('未設定')}
                <br />
                <span className="muted tiny">{listing?.title || t('applications.unavailableListing')}</span>{' '}
                {listing && !isListingOpen(listing) && (
                  <DeadlineBadge deadline={listing.applicationDeadline} status={listing.status} />
                )}
              </td>
              <td>
                <DateTime value={scout.createdAt} />
              </td>
              <td>
                <Status value={scout.status} context="scout" />
              </td>
              <td>
                <Link to={`/invitations/${encodeURIComponent(scout.id)}`}>{t('詳細')}</Link>
              </td>
            </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function Notifications() {
  const {
    scouts,
    tasks,
    companies,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    t,
  } = useApp();
  const navigate = useNavigate();

  const unreadCount = notifications.filter(n => !n.isRead).length;

  return (
    <>
      <Heading
        title="お知らせ・依頼一覧"
        description="企業からのスカウトと実践課題を確認できます。"
      />

      <section className="panel">
        <div className="project-row-head">
          <h2>
            {t('notifications.title')}{t('app.countSuffix', {count: notifications.length})}
          </h2>
          {unreadCount > 0 && (
            <button
              type="button"
              className="btn small"
              onClick={() => void markAllNotificationsRead()}
            >
              {t('notifications.markAllRead')}
            </button>
          )}
        </div>
        {notifications.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t('状態')}</th>
                  <th>{t('お知らせ・依頼')}</th>
                  <th>{t('受信日')}</th>
                  <th aria-label={t('詳細')} />
                </tr>
              </thead>
              <tbody>
                {notifications.map(notif => (
                  <tr key={notif.id}>
                    <td>
                      <span className={`status ${notif.isRead ? '' : 'pending'}`}>
                        {t(notif.isRead ? 'messages.readReceipt' : 'messages.unreadBadge')}
                      </span>
                    </td>
                    <td>{t(notificationTitleKey(notif.titleKey, notif.params), notif.params)}</td>
                    <td>
                      <DateTime value={notif.createdAt} />
                    </td>
                    <td className="nowrap">
                      <button
                        type="button"
                        className="btn small"
                        onClick={() => {
                          void markNotificationRead(notif.id);
                          navigate(notif.linkPath || '/');
                        }}
                      >
                        {t('詳細')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted tiny">{t('notifications.empty')}</p>
        )}
      </section>

      <section className="panel">
        <h2>
          {t('notifications.scoutsHeading')}{t('app.countSuffix', {count: scouts.length})}
        </h2>
        <InvitationTable scouts={scouts} />
      </section>

      <section className="panel">
        <h2>
          {t('実践課題')}{t('app.countSuffix', {count: tasks.length})}
        </h2>
        {tasks.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t('課題')}</th>
                  <th>{t('企業')}</th>
                  <th>{t('提出状態')}</th>
                  <th aria-label={t('確認')} />
                </tr>
              </thead>
              <tbody>
                {tasks.map(task => (
                  <tr key={task.id}>
                    <td>{task.title}</td>
                    <td>{companies.find(item => item.id === task.companyId)?.name || t('未設定')}</td>
                    <td>
                      <Status value={task.status} context="task" />
                    </td>
                    <td>
                      <Link to={`/tasks?id=${encodeURIComponent(task.id)}`}>{t('確認')}</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted">{t('実践課題はまだありません。')}</p>
        )}
      </section>
    </>
  );
}

export function InvitationDetail() {
  const {id} = useParams();
  const navigate = useNavigate();
  const {user, studentBundle, scouts, companies, internships, ensureConversation, t} = useApp();

  const scout = scouts.find(item => item.id === id && item.studentId === user?.id);
  if (!scout) return <NotFound message="スカウトが見つかりません。" to="/notifications" />;

  const company = companies.find(item => item.id === scout.companyId);
  const job = internships.find(item => item.id === scout.internshipId);
  const match =
    studentBundle && job
      ? computeMatch({
          student: studentBundle.profile,
          studentSkills: studentBundle.skills,
          projects: studentBundle.projects,
          achievements: studentBundle.achievements,
          internship: job,
        })
      : null;

  async function openChat() {
    if (!user) return;
    const conv = await ensureConversation(user.id, scout!.companyId, scout!.internshipId);
    if (conv) navigate(`/messages?thread=${encodeURIComponent(conv.id)}`);
  }

  return (
    <>
      <Heading title="スカウト詳細" />
      <p className="muted">
        {t('受信日')}
        {t('app.colon')}
        <DateTime value={scout.createdAt} />
        {scout.status !== 'pending' && (
          <>
            {' · '}
            {t('scouts.repliedAt')}
            {t('app.colon')}
            <DateTime value={scout.updatedAt} />
          </>
        )}
      </p>
      <section className="panel">
        <div className="project-row-head">
          <h2>{job?.title || t('募集情報')}</h2>
          <div className="heading-badges">
            {job && !isListingOpen(job) && <DeadlineBadge deadline={job.applicationDeadline} status={job.status} />}
            <Status value={scout.status} context="scout" />
          </div>
        </div>
        <dl className="kv">
          <dt>{t('企業')}</dt>
          <dd>{company?.name || t('未設定')}</dd>
          <dt>{t('募集ポジション')}</dt>
          <dd>
            <Link to={`/internships/${encodeURIComponent(scout.internshipId)}`}>
              {job?.title || t('募集情報')}
            </Link>
          </dd>
          {scout.selectionReason && (
            <>
              <dt>{t('scouts.selectionReason')}</dt>
              <dd className="text-pre">{scout.selectionReason}</dd>
            </>
          )}
          <dt>{t('企業からのメッセージ')}</dt>
          <dd className="text-pre">{scout.message}</dd>
          {scout.status !== 'pending' && (
            <>
              <dt>{t('scouts.yourReply')}</dt>
              <dd className="text-pre">{scout.responseMessage || t('scouts.noReplyMessage')}</dd>
            </>
          )}
        </dl>

        {match && studentBundle && (
          <MatchBreakdown
            match={match}
            projects={studentBundle.projects}
            achievements={studentBundle.achievements}
            studentId={studentBundle.profile.userId}
            showActions={false}
          />
        )}

        <h3>{t('回答する')}</h3>
        <p className="help">{t('scouts.replyNote')}</p>
        {scout.status === 'pending' ? (
          <ScoutReplyForm key={scout.id} scout={scout} />
        ) : (
          <div className="button-row" style={{marginTop: '10px'}}>
            {scout.status === 'accepted' && (
              <button type="button" className="btn primary" onClick={() => void openChat()}>
                {t('messages.openChat')}
              </button>
            )}
            <ButtonLink to="/notifications">{t('一覧に戻る')}</ButtonLink>
          </div>
        )}
      </section>
    </>
  );
}
