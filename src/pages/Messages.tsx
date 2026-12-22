import {useEffect, useRef, useState, type FormEvent, type KeyboardEvent} from 'react';
import {Link, useNavigate, useSearchParams} from 'react-router-dom';
import {DateTime, Heading, ScheduleDateTime, Status} from '../components/ui';
import {applicationGuidanceKey, interviewInstant} from '../features/applications/interview';
import type {ApplicationModel, ConversationModel, MessageModel} from '../features/types';
import {notificationTitleKey} from '../lib/i18n';
import {INBOX_POLL_MS, useApp} from '../state/AppContext';

/** Company notifications shown before "show all". */
const NOTIF_PREVIEW = 6;

function sameMessages(a: MessageModel[], b: MessageModel[]): boolean {
  return a.length === b.length && a.every((msg, i) => msg.id === b[i].id && msg.readAt === b[i].readAt);
}

export default function Messages() {
  const [showAllNotifs, setShowAllNotifs] = useState(false);
  const {
    user,
    conversations,
    companies,
    internships,
    visibleStudents,
    studentBundle,
    applications,
    scouts,
    notifications,
    listMessages,
    sendMessage,
    markConversationRead,
    markNotificationRead,
    markAllNotificationsRead,
    t,
  } = useApp();
  const [query, setQuery] = useSearchParams();
  const navigate = useNavigate();

  const requestedId = query.get('thread') || '';
  const activeConv = conversations.find(c => c.id === requestedId) || conversations[0];
  const activeId = activeConv?.id || '';
  const role = user?.role;

  const [messages, setMessages] = useState<MessageModel[]>([]);
  const [loadedFor, setLoadedFor] = useState('');
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  // Drafts are kept per thread so switching threads never sends text to the wrong partner.
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  // Load the open thread; opening it marks the other side's messages (and their notifications) read.
  useEffect(() => {
    if (!activeId) {
      setMessages([]);
      setLoadedFor('');
      return;
    }
    let active = true;
    setLoadingMessages(true);
    setLoadFailed(false);
    listMessages(activeId)
      .then(list => {
        if (!active) return;
        setMessages(list);
        setLoadedFor(activeId);
        void markConversationRead(activeId);
      })
      .catch(() => {
        if (active) setLoadFailed(true);
      })
      .finally(() => {
        if (active) setLoadingMessages(false);
      });
    return () => {
      active = false;
    };
  }, [activeId, listMessages, markConversationRead, reloadKey]);

  // The context polls the inbox; message bodies of the open thread are polled here.
  useEffect(() => {
    if (!activeId) return;
    let active = true;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      listMessages(activeId)
        .then(list => {
          if (!active) return;
          setMessages(prev => (sameMessages(prev, list) ? prev : list));
          if (list.some(m => m.senderRole !== role && !m.readAt)) void markConversationRead(activeId);
        })
        .catch(() => undefined);
    }, INBOX_POLL_MS);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [activeId, listMessages, markConversationRead, role]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  if (!user) return null;

  const companyMap = new Map(companies.map(c => [c.id, c]));
  const studentMap = new Map(visibleStudents.map(s => [s.profile.userId, s.profile]));
  const internshipMap = new Map(internships.map(j => [j.id, j]));
  const draft = drafts[activeId] || '';

  function partnerLabel(conv: ConversationModel): string {
    if (user?.role === 'student') return companyMap.get(conv.companyId)?.name || conv.companyId;
    return studentMap.get(conv.studentId)?.fullName || conv.studentId;
  }

  function listingLabel(conv: ConversationModel): string {
    if (!conv.internshipId) return t('messages.noListing');
    return internshipMap.get(conv.internshipId)?.title || t('applications.unavailableListing');
  }

  /**
   * Interview 2 policy F4 ③: from the conversation, open the listing and what the student sent
   * (application with its selected projects, or the scout) without leaving the context.
   */
  function threadLinks(conv: ConversationModel): Array<{to: string; label: string}> {
    const links: Array<{to: string; label: string}> = [];
    const sameThread = (item: {studentId: string; companyId: string; internshipId: string}) =>
      item.studentId === conv.studentId && item.companyId === conv.companyId && item.internshipId === conv.internshipId;
    const app = applications.find(sameThread);
    const scout = scouts.find(sameThread);
    if (user?.role === 'student') {
      if (conv.internshipId && internshipMap.has(conv.internshipId)) {
        links.push({to: `/internships/${encodeURIComponent(conv.internshipId)}`, label: 'messages.viewListing'});
      }
      if (app) links.push({to: `/applications?id=${encodeURIComponent(app.id)}`, label: 'messages.viewApplication'});
      if (scout) links.push({to: `/invitations/${encodeURIComponent(scout.id)}`, label: 'messages.viewScout'});
    } else {
      links.push({to: `/portfolio?student=${encodeURIComponent(conv.studentId)}`, label: 'messages.viewPortfolio'});
      if (app) links.push({to: `/company/applications?id=${encodeURIComponent(app.id)}`, label: 'messages.viewApplication'});
      if (scout) links.push({to: `/company/scouts?id=${encodeURIComponent(scout.id)}`, label: 'messages.viewScout'});
    }
    return links;
  }

  /** MVP修正方針 F4 ④: the application of this thread, whose selection status is shown in the chat. */
  function threadApplication(conv: ConversationModel): ApplicationModel | undefined {
    return applications.find(
      item =>
        item.studentId === conv.studentId && item.companyId === conv.companyId && item.internshipId === conv.internshipId,
    );
  }

  /**
   * MVP修正方針 F4 ③: the projects the student sent with the application for this listing, so both
   * sides can open the submitted portfolio from the conversation. Removed projects are skipped.
   */
  function sentProjects(conv: ConversationModel): Array<{id: string; title: string}> {
    const app = applications.find(
      item =>
        item.studentId === conv.studentId && item.companyId === conv.companyId && item.internshipId === conv.internshipId,
    );
    if (!app || !app.selectedProjectIds.length) return [];
    const bundle =
      user?.role === 'student' ? studentBundle : visibleStudents.find(b => b.profile.userId === conv.studentId);
    const projects = bundle?.profile.userId === conv.studentId ? bundle.projects : [];
    return app.selectedProjectIds
      .map(pid => projects.find(p => p.id === pid))
      .filter((p): p is NonNullable<typeof p> => Boolean(p))
      .map(p => ({id: p.id, title: p.title}));
  }

  // Task 14 ①: sending needs an application to this listing (any status) or an accepted scout.
  function canSend(conv: ConversationModel): boolean {
    if (!conv.internshipId) return false;
    const sameThread = (item: {studentId: string; companyId: string; internshipId: string}) =>
      item.studentId === conv.studentId && item.companyId === conv.companyId && item.internshipId === conv.internshipId;
    return applications.some(sameThread) || scouts.some(s => sameThread(s) && s.status === 'accepted');
  }

  // Enter inserts a line break (Japanese business messages are multi-line); Ctrl/⌘ + Enter sends.
  // Never send while an IME is composing, so confirming a kana-kanji conversion is safe.
  function handleComposerKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.ctrlKey || event.metaKey) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }

  async function handleSend(event: FormEvent) {
    event.preventDefault();
    if (!activeConv || sending || !draft.trim()) return;
    const threadId = activeConv.id;
    setSending(true);
    try {
      const ok = await sendMessage(threadId, draft);
      if (ok) {
        setDrafts(prev => ({...prev, [threadId]: ''}));
        try {
          const refreshed = await listMessages(threadId);
          setMessages(refreshed);
          setLoadedFor(threadId);
        } catch {
          setLoadFailed(true);
        }
      }
    } finally {
      setSending(false);
    }
  }

  const unreadNotifs = notifications.filter(n => !n.isRead);
  // Unread first, then newest; the full history is one click away (Task 14 ⑥⑦).
  const orderedNotifs = [...notifications].sort((a, b) =>
    a.isRead !== b.isRead ? (a.isRead ? 1 : -1) : a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0,
  );
  const visibleNotifs = showAllNotifs ? orderedNotifs : orderedNotifs.slice(0, NOTIF_PREVIEW);
  const composerEnabled = activeConv ? canSend(activeConv) : false;
  const activeApp = activeConv ? threadApplication(activeConv) : undefined;
  const activeInterviewSet = Boolean(activeApp) && Number.isFinite(interviewInstant(activeApp?.interviewAt || ''));

  return (
    <>
      <Heading title="messages.title" description="messages.subtitle" />

      {user.role === 'company' && notifications.length > 0 && (
        <section className="panel">
          <div className="project-row-head">
            <h2>
              {t('notifications.title')}{t('app.countSuffix', {count: notifications.length})}
            </h2>
            {unreadNotifs.length > 0 && (
              <button type="button" className="btn small" onClick={() => void markAllNotificationsRead()}>
                {t('notifications.markAllRead')}
              </button>
            )}
          </div>
          <div className="table-wrap stack-sm">
            <table>
              <tbody>
                {visibleNotifs.map(notif => (
                  <tr key={notif.id}>
                    <td>
                      <span className={`status ${notif.isRead ? '' : 'pending'}`}>
                        {t(notif.isRead ? 'messages.readReceipt' : 'messages.unreadBadge')}
                      </span>
                    </td>
                    <td>
                      {t(notificationTitleKey(notif.titleKey, notif.params), notif.params)}
                      <div className="tiny muted">
                        <DateTime value={notif.createdAt} />
                      </div>
                    </td>
                    <td className="nowrap">
                      <button
                        type="button"
                        className="btn small"
                        onClick={() => {
                          void markNotificationRead(notif.id);
                          navigate(notif.linkPath || '/company');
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
          {orderedNotifs.length > NOTIF_PREVIEW && (
            <button type="button" className="btn small plain" onClick={() => setShowAllNotifs(v => !v)}>
              {showAllNotifs ? t('notifications.showLess') : t('notifications.showAll', {count: orderedNotifs.length})}
            </button>
          )}
        </section>
      )}

      {conversations.length && activeConv ? (
        <div className="chat-layout">
          <div className="chat-threads" aria-label={t('messages.threads')}>
            {conversations.map(conv => {
              const active = conv.id === activeConv.id;
              const unread = conv.unreadCount || 0;
              return (
                <button
                  key={conv.id}
                  type="button"
                  aria-current={active ? 'true' : undefined}
                  className={`chat-thread-btn${active ? ' active' : ''}${unread > 0 ? ' unread' : ''}`}
                  onClick={() => setQuery({thread: conv.id})}
                >
                  <span className="chat-thread-row">
                    <strong>{partnerLabel(conv)}</strong>
                    {unread > 0 && (
                      <span className="inline-badge">
                        <span aria-hidden="true">{unread}</span>
                        <span className="visually-hidden">{t('messages.unreadCount', {count: unread})}</span>
                      </span>
                    )}
                  </span>
                  <span className="tiny">{listingLabel(conv)}</span>
                  <span className="tiny muted">
                    <DateTime value={conv.updatedAt} />
                  </span>
                </button>
              );
            })}
          </div>
          <div className="chat-pane">
            <div className="chat-pane-head">
              {partnerLabel(activeConv)}
              <div className="tiny muted">{listingLabel(activeConv)}</div>
              {activeApp && (
                <p className="chat-thread-status tiny">
                  <span>
                    <span className="muted">
                      {t('messages.selectionStatus')}
                      {t('app.colon')}
                    </span>
                    <Status value={activeApp.status} context="application" interviewAt={activeApp.interviewAt} />
                  </span>
                  {activeInterviewSet && (
                    <span>
                      <span className="muted">
                        {t(
                          applicationGuidanceKey(activeApp) === 'applications.guidance.interview'
                            ? 'applications.interviewSchedule'
                            : 'applications.recordedInterview',
                        )}
                        {t('app.colon')}
                      </span>
                      <ScheduleDateTime value={activeApp.interviewAt} />
                    </span>
                  )}
                </p>
              )}
              {threadLinks(activeConv).length > 0 && (
                <nav className="chat-context-links" aria-label={t('messages.contextLinks')}>
                  {threadLinks(activeConv).map(link => (
                    <Link key={link.to} to={link.to} className="btn small">
                      {t(link.label)}
                    </Link>
                  ))}
                </nav>
              )}
              {sentProjects(activeConv).length > 0 && (
                <p className="chat-sent-projects tiny">
                  <span className="muted">
                    {t('messages.sentProjects')}
                    {t('app.colon')}
                  </span>
                  {sentProjects(activeConv).map((project, index) => (
                    <span key={project.id}>
                      {index > 0 && t('app.listSeparator')}
                      <Link
                        to={`/portfolio?student=${encodeURIComponent(activeConv.studentId)}&project=${encodeURIComponent(project.id)}`}
                      >
                        {project.title}
                      </Link>
                    </span>
                  ))}
                </p>
              )}
            </div>
            <div className="chat-messages" ref={listRef}>
              {loadFailed ? (
                <div role="alert">
                  <p className="tiny">{t('app.loadError')}</p>
                  <button type="button" className="btn small" onClick={() => setReloadKey(key => key + 1)}>
                    {t('app.retry')}
                  </button>
                </div>
              ) : loadingMessages && loadedFor !== activeConv.id ? (
                <p className="tiny muted" role="status">
                  {t('app.loading')}
                </p>
              ) : messages.length ? (
                messages.map(msg => {
                  const isMine = msg.senderRole === user.role;
                  return (
                    <div key={msg.id} className={`chat-bubble${isMine ? ' mine' : ''}`}>
                      <div className="text-pre">{msg.body}</div>
                      <div className="chat-bubble-meta">
                        <span>{isMine ? t('messages.you') : partnerLabel(activeConv)}</span>
                        <span>
                          <DateTime value={msg.createdAt} />
                        </span>
                        {isMine && msg.readAt && <span>{t('messages.readReceipt')}</span>}
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className="tiny muted">{t('messages.emptyThread')}</p>
              )}
            </div>
            {composerEnabled ? (
              <form className="chat-compose" onSubmit={handleSend}>
                <textarea
                  rows={3}
                  aria-label={t('messages.inputPlaceholder')}
                  aria-describedby="chat-compose-hint"
                  placeholder={t('messages.inputPlaceholder')}
                  value={draft}
                  maxLength={2000}
                  onKeyDown={handleComposerKey}
                  onChange={e => setDrafts(prev => ({...prev, [activeConv.id]: e.target.value}))}
                />
                <div className="chat-compose-actions">
                  <span id="chat-compose-hint" className="tiny muted">
                    {t('messages.sendShortcut')}
                  </span>
                  <button type="submit" className="btn primary small" disabled={sending || !draft.trim()}>
                    {t('messages.send')}
                  </button>
                </div>
              </form>
            ) : (
              <p className="chat-compose tiny muted">{t('messages.readOnly')}</p>
            )}
          </div>
        </div>
      ) : (
        <div className="empty">
          <p>{t('messages.noThreads')}</p>
        </div>
      )}
    </>
  );
}
