import {useEffect, useMemo, useRef, useState, type FormEvent} from 'react';
import {Link, useNavigate, useSearchParams} from 'react-router-dom';
import {ButtonLink, DateTime, Heading, ScoreRing, SkillBadges, Status} from '../../components/ui';
import {computeMatch, isListingOpen} from '../../features/matching/engine';
import {isScoutableVisibility} from '../../lib/domainRules';
import {useApp} from '../../state/AppContext';

/**
 * Company scouts (Task 13): send an invitation for one of the company's OPEN listings
 * (Task 07 ⑥), with a reason and a message; follow the history and open the chat once
 * the student accepted (Task 13 ⑥ / Task 14 ①).
 */
export default function CompanyScouts() {
  const {user, internships, visibleStudents, scouts, applications, sendScout, ensureConversation, language, t} =
    useApp();
  const [query] = useSearchParams();
  const navigate = useNavigate();
  // Private students stay visible as applicants but cannot be scouted (isScoutableVisibility).
  const scoutableStudents = useMemo(
    () => visibleStudents.filter(s => isScoutableVisibility(s.profile.portfolioVisibility)),
    [visibleStudents],
  );

  const openListings = useMemo(
    () => internships.filter(j => j.companyId === user?.companyId && isListingOpen(j)),
    [internships, user?.companyId],
  );
  // Query values (from candidate search / portfolio) are only used when they are valid options;
  // otherwise the form would show one listing and send another.
  const [studentId, setStudentId] = useState(() => {
    const requested = query.get('student') || '';
    return scoutableStudents.some(s => s.profile.userId === requested)
      ? requested
      : scoutableStudents[0]?.profile.userId || '';
  });
  const [internshipId, setInternshipId] = useState(() => {
    const requested = query.get('internship') || '';
    return openListings.some(j => j.id === requested) ? requested : openListings[0]?.id || '';
  });
  const [selectionReason, setSelectionReason] = useState('');
  const [message, setMessage] = useState(() => t('scouts.defaultMessage'));
  const messageTouched = useRef(false);
  const [sending, setSending] = useState(false);
  const highlightId = query.get('id');

  useEffect(() => {
    if (!scoutableStudents.some(s => s.profile.userId === studentId) && scoutableStudents[0]) {
      setStudentId(scoutableStudents[0].profile.userId);
    }
    if (!openListings.some(j => j.id === internshipId) && openListings[0]) setInternshipId(openListings[0].id);
  }, [internshipId, openListings, studentId, scoutableStudents]);

  // The untouched default message follows the UI language; a typed draft is never replaced.
  useEffect(() => {
    if (!messageTouched.current) setMessage(t('scouts.defaultMessage'));
  }, [language, t]);

  useEffect(() => {
    if (highlightId) document.getElementById(`scout-${highlightId}`)?.scrollIntoView?.({block: 'center'});
  }, [highlightId]);

  const selectedBundle = scoutableStudents.find(s => s.profile.userId === studentId);
  const selectedListing = openListings.find(j => j.id === internshipId);
  const preview = useMemo(
    () =>
      selectedBundle && selectedListing
        ? computeMatch({
            student: selectedBundle.profile,
            studentSkills: selectedBundle.skills,
            projects: selectedBundle.projects,
            achievements: selectedBundle.achievements,
            internship: selectedListing,
          })
        : null,
    [selectedBundle, selectedListing],
  );

  if (!user || user.role !== 'company') return null;

  const studentMap = new Map(visibleStudents.map(s => [s.profile.userId, s.profile]));
  const internshipMap = new Map(internships.map(j => [j.id, j]));
  // Task 13 ⑤: one pending (or accepted) invitation per student and listing.
  const duplicate = scouts.find(
    s => s.studentId === studentId && s.internshipId === internshipId && s.status !== 'declined',
  );
  // The student already applied to this listing: the application is the channel (Task 12), not a scout.
  const activeApplication = applications.find(
    app =>
      app.studentId === studentId &&
      app.internshipId === internshipId &&
      ['submitted', 'reviewing', 'interview', 'accepted'].includes(app.status),
  );
  const blocked = Boolean(duplicate || activeApplication);
  const sortedScouts = [...scouts].sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0));

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (sending || blocked || !studentId || !internshipId || !message.trim() || !selectionReason.trim()) return;
    setSending(true);
    try {
      const ok = await sendScout({
        studentId,
        internshipId,
        selectionReason: selectionReason.trim(),
        message: message.trim(),
      });
      if (ok) setSelectionReason('');
    } finally {
      setSending(false);
    }
  }

  async function openThread(targetStudentId: string, targetInternshipId: string) {
    if (!user?.companyId) return;
    const conv = await ensureConversation(targetStudentId, user.companyId, targetInternshipId);
    if (conv) navigate(`/company/messages?thread=${encodeURIComponent(conv.id)}`);
  }

  return (
    <>
      <Heading title="スカウト作成・送信" description="企業が学生へ直接、実習の案内を送ります。">
        <ButtonLink to="/company/candidates">{t('nav.cCandidates')}</ButtonLink>
      </Heading>

      {!openListings.length ? (
        <div className="empty">
          <p>{t('candidates.noOpenListing')}</p>
          <ButtonLink to="/company/internships" primary>
            {t('nav.cInternships')}
          </ButtonLink>
        </div>
      ) : !scoutableStudents.length ? (
        <div className="empty">
          <p>{t('学生が見つかりません。')}</p>
        </div>
      ) : (
        <section className="panel">
          <h2>{t('スカウトを作成')}</h2>
          <form className="form-grid" onSubmit={submit}>
            <div className="field">
              <label htmlFor="scout-student">{t('送信先の学生 *')}</label>
              <select id="scout-student" value={studentId} onChange={e => setStudentId(e.target.value)}>
                {scoutableStudents.map(s => (
                  <option key={s.profile.userId} value={s.profile.userId}>
                    {s.profile.fullName}
                    {s.profile.major ? t('app.parenthetical', {text: s.profile.major}) : ''}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="scout-job">{t('募集ポジション *')}</label>
              <select id="scout-job" value={internshipId} onChange={e => setInternshipId(e.target.value)}>
                {openListings.map(job => (
                  <option key={job.id} value={job.id}>
                    {job.title}
                  </option>
                ))}
              </select>
            </div>

            {preview && selectedBundle && (
              <div className="field full">
                <div className="scout-preview">
                  <ScoreRing score={preview.score} label={t('matching.scoreLabel')} />
                  <div className="scout-preview-body">
                    <div className="tiny muted">{t('scouts.matchPreview')}</div>
                    <SkillBadges
                      skillIds={preview.matchedSkills.map(m => m.skillId)}
                      evidencedSet={new Set(preview.matchedSkills.filter(m => m.evidenced).map(m => m.skillId))}
                      emptyLabel="なし"
                    />
                    <Link
                      className="tiny"
                      to={`/portfolio?student=${encodeURIComponent(selectedBundle.profile.userId)}`}
                    >
                      {t('candidates.viewPortfolio')}
                    </Link>
                  </div>
                </div>
              </div>
            )}

            {duplicate && (
              <div className="field full">
                <div className="info" role="note">
                  {t('scouts.duplicateWarning')} <Status value={duplicate.status} context="scout" />
                </div>
              </div>
            )}

            {activeApplication && !duplicate && (
              <div className="field full">
                <div className="info" role="note">
                  {t('scouts.alreadyAppliedWarning')}{' '}
                  <Link to={`/company/applications?id=${encodeURIComponent(activeApplication.id)}`}>
                    {t('nav.cApplications')}
                  </Link>
                </div>
              </div>
            )}

            <div className="field full">
              <label htmlFor="scout-reason">{t('scouts.selectionReasonInput')}</label>
              <input
                id="scout-reason"
                required
                maxLength={500}
                value={selectionReason}
                onChange={e => setSelectionReason(e.target.value)}
                placeholder={t('scouts.reasonPlaceholder')}
              />
            </div>
            <div className="field full">
              <label htmlFor="scout-message">{t('メッセージ *')}</label>
              <textarea
                id="scout-message"
                required
                maxLength={2500}
                value={message}
                onChange={e => {
                  messageTouched.current = true;
                  setMessage(e.target.value);
                }}
              />
            </div>
            <div className="field full">
              <button type="submit" className="btn primary" disabled={sending || blocked}>
                {sending ? t('app.saving') : t('スカウトを送信する')}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="panel">
        <h2>
          {t('送信履歴')}{t('app.countSuffix', {count: scouts.length})}
        </h2>
        {sortedScouts.length ? (
          <div className="table-wrap stack-sm">
            <table className="scout-history-table">
              <thead>
                <tr>
                  <th>{t('学生')}</th>
                  <th>{t('募集')}</th>
                  <th>{t('送信日')}</th>
                  <th>{t('回答状態')}</th>
                  <th>{t('scouts.selectionReasonColumn')}</th>
                  <th>
                    <span className="visually-hidden">{t('messages.openChat')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {sortedScouts.map(scout => (
                  <tr key={scout.id} id={`scout-${scout.id}`} className={scout.id === highlightId ? 'row-highlight' : undefined}>
                    <td data-label={t('学生')}>
                      <Link to={`/portfolio?student=${encodeURIComponent(scout.studentId)}`}>
                        {studentMap.get(scout.studentId)?.fullName || t('scouts.unknownStudent')}
                      </Link>
                    </td>
                    <td data-label={t('募集')}>{internshipMap.get(scout.internshipId)?.title || '—'}</td>
                    <td data-label={t('送信日')}>
                      <DateTime value={scout.createdAt} />
                    </td>
                    <td data-label={t('回答状態')}>
                      <Status value={scout.status} context="scout" />
                      {scout.status !== 'pending' && (
                        <div className="tiny muted">
                          <DateTime value={scout.updatedAt} />
                        </div>
                      )}
                      {scout.responseMessage && (
                        <details className="scout-response">
                          <summary className="tiny">{t('scouts.studentReply')}</summary>
                          <p className="tiny text-pre">{scout.responseMessage}</p>
                        </details>
                      )}
                    </td>
                    <td className="tiny" data-label={t('scouts.selectionReasonColumn')}>
                      {scout.selectionReason || scout.message}
                    </td>
                    <td>
                      {scout.status === 'accepted' ? (
                        <button
                          type="button"
                          className="btn small"
                          onClick={() => void openThread(scout.studentId, scout.internshipId)}
                        >
                          {t('messages.openChat')}
                        </button>
                      ) : scout.status === 'pending' ? (
                        <span className="tiny muted">{t('scouts.chatAvailableAfterAccept')}</span>
                      ) : (
                        <span className="tiny muted">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted tiny">{t('スカウトはまだ送っていません。')}</p>
        )}
      </section>
    </>
  );
}
