import {useEffect, useState, type FormEvent} from 'react';
import {Link, useSearchParams} from 'react-router-dom';
import {ButtonLink, DateTime, ExternalLink, Field, Heading, ScheduleDateTime, Status} from '../../components/ui';
import {viewerZoneLabel} from '../../lib/dateFormat';
import {TASK_CRITERIA_MAX_LENGTH, isTaskClosed} from '../../lib/domainRules';
import {localInputToIso} from '../../lib/formUtils';
import {useApp} from '../../state/AppContext';

export default function CompanyTasksAndEvals() {
  const {
    user,
    internships,
    visibleStudents,
    applications,
    scouts,
    tasks,
    evaluations,
    createPracticalTask,
    savePracticalTaskFeedback,
    saveEvaluation,
    setNotice,
    t,
  } = useApp();
  const [query] = useSearchParams();

  const myListings = internships.filter(j => j.companyId === user?.companyId);
  // Tasks and evaluations are only for students in an active selection with this company:
  // an application that is not withdrawn or rejected, or an accepted scout (the server also
  // requires an application or scout connection). Each student maps to those listings.
  const connections = new Map<string, Set<string>>();
  const connect = (sid: string, iid: string) => {
    if (!connections.has(sid)) connections.set(sid, new Set());
    connections.get(sid)!.add(iid);
  };
  for (const app of applications) {
    if (app.companyId === user?.companyId && app.status !== 'withdrawn' && app.status !== 'rejected') {
      connect(app.studentId, app.internshipId);
    }
  }
  for (const scout of scouts) {
    if (scout.companyId === user?.companyId && scout.status === 'accepted') connect(scout.studentId, scout.internshipId);
  }
  const connectedStudents = visibleStudents.filter(s => connections.has(s.profile.userId));
  const listingsFor = (sid: string) => myListings.filter(j => connections.get(sid)?.has(j.id));

  const queryStudent = query.get('student') || '';
  const [studentId, setStudentId] = useState(
    connections.has(queryStudent) ? queryStudent : connectedStudents[0]?.profile.userId || '',
  );
  const studentListings = listingsFor(studentId);
  const queryInternship = query.get('internship') || '';
  const [internshipId, setInternshipId] = useState(
    studentListings.some(j => j.id === queryInternship) ? queryInternship : studentListings[0]?.id || '',
  );

  // Task form state
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskResource, setTaskResource] = useState('');
  // MVP修正方針 実践課題 ①: submission deadline (local wall-clock input) and evaluation criteria.
  const [taskDueAt, setTaskDueAt] = useState('');
  const [taskCriteria, setTaskCriteria] = useState('');
  const [feedbackDrafts, setFeedbackDrafts] = useState<Record<string, string>>({});

  // Evaluation form state
  const existingEval = evaluations.find(
    e => e.studentId === studentId && e.internshipId === internshipId,
  );
  const [practicalSkill, setPracticalSkill] = useState(existingEval?.practicalSkill || 3);
  const [problemSolving, setProblemSolving] = useState(existingEval?.problemSolving || 3);
  const [learningDrive, setLearningDrive] = useState(existingEval?.learningDrive || 3);
  const [communication, setCommunication] = useState(existingEval?.communication || 3);
  const [evalComment, setEvalComment] = useState(existingEval?.comment || '');

  // Data can arrive after the first render; keep the selection on a connected student and
  // one of that student's listings.
  const firstConnectedId = connectedStudents[0]?.profile.userId || '';
  const studentListingIds = studentListings.map(j => j.id).join(',');
  useEffect(() => {
    if (!connections.has(studentId) && firstConnectedId) setStudentId(firstConnectedId);
    const ids = studentListingIds ? studentListingIds.split(',') : [];
    if (!ids.includes(internshipId)) setInternshipId(ids[0] || '');
  }, [firstConnectedId, studentId, studentListingIds, internshipId]);

  // Switching to another student/listing pair loads its evaluation, or a blank form when
  // there is none (never carries the previous pair's scores over).
  useEffect(() => {
    setPracticalSkill(existingEval?.practicalSkill || 3);
    setProblemSolving(existingEval?.problemSolving || 3);
    setLearningDrive(existingEval?.learningDrive || 3);
    setCommunication(existingEval?.communication || 3);
    setEvalComment(existingEval?.comment || '');
  }, [existingEval, studentId, internshipId]);

  if (!user || user.role !== 'company') return null;

  const studentMap = new Map(visibleStudents.map(s => [s.profile.userId, s.profile]));
  const internshipMap = new Map(myListings.map(j => [j.id, j]));

  async function handleSendTask(event: FormEvent) {
    event.preventDefault();
    if (!studentId || !internshipId || !taskTitle.trim() || !taskDesc.trim()) return;
    const dueAt = taskDueAt ? localInputToIso(taskDueAt) : '';
    if (taskDueAt && (!dueAt || Date.parse(dueAt) <= Date.now())) {
      setNotice('errors.task_due_past', 'error');
      document.getElementById('task-due-at')?.focus();
      return;
    }
    const ok = await createPracticalTask({
      studentId,
      internshipId,
      title: taskTitle.trim(),
      description: taskDesc.trim(),
      resourceUrl: taskResource.trim(),
      dueAt,
      evaluationCriteria: taskCriteria.trim(),
    });
    if (ok) {
      setTaskTitle('');
      setTaskDesc('');
      setTaskResource('');
      setTaskDueAt('');
      setTaskCriteria('');
    }
  }

  async function handleSaveEval(event: FormEvent) {
    event.preventDefault();
    if (!studentId || !internshipId) return;
    await saveEvaluation({
      studentId,
      internshipId,
      practicalSkill,
      problemSolving,
      learningDrive,
      communication,
      comment: evalComment.trim(),
    });
  }

  return (
    <>
      <Heading
        title="nav.cTasks"
        description="短い課題を送り、提出内容にコメントできます。"
      />

      {!myListings.length ? (
        <div className="empty">
          <p>{t('先に募集情報を登録してください。')}</p>
          <ButtonLink to="/company/internships?new=1" primary>
            {t('company.createListing')}
          </ButtonLink>
        </div>
      ) : !connectedStudents.length ? (
        <div className="empty">
          <p>{t('tasks.company.noConnectedStudents')}</p>
          <ButtonLink to="/company/candidates" primary>
            {t('nav.cCandidates')}
          </ButtonLink>
        </div>
      ) : (
        <>
          <section className="panel">
            <h2>{t('課題を送る（任意）')}</h2>
            <p className="help">{t('tasks.company.connectionRule')}</p>
            <form className="form-grid" onSubmit={handleSendTask}>
              <div className="field">
                <label htmlFor="task-student">{t('学生 *')}</label>
                <select
                  id="task-student"
                  value={studentId}
                  onChange={e => setStudentId(e.target.value)}
                >
                  {connectedStudents.map(s => (
                    <option key={s.profile.userId} value={s.profile.userId}>
                      {s.profile.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="task-job">{t('募集ポジション *')}</label>
                <select
                  id="task-job"
                  value={internshipId}
                  onChange={e => setInternshipId(e.target.value)}
                >
                  {studentListings.map(j => (
                    <option key={j.id} value={j.id}>
                      {j.title}
                    </option>
                  ))}
                </select>
              </div>
              <Field
                name="taskTitle"
                label="課題名 *"
                value={taskTitle}
                onChange={setTaskTitle}
                required
                full
                maxLength={150}
              />
              <Field
                name="taskDesc"
                label="課題内容 *"
                value={taskDesc}
                onChange={setTaskDesc}
                required
                multiline
                full
                maxLength={2000}
              />
              <Field
                name="taskResource"
                label="参考資料 URL"
                type="url"
                value={taskResource}
                onChange={setTaskResource}
                full
                placeholder="https://..."
              />
              <Field
                name="taskDueAt"
                inputId="task-due-at"
                label="tasks.dueAt"
                type="datetime-local"
                value={taskDueAt}
                onChange={setTaskDueAt}
                hint={`${t('tasks.dueAtHint')} ${t('time.inputZoneHint', {zone: viewerZoneLabel()})}`}
              />
              <Field
                name="taskCriteria"
                label="tasks.evaluationCriteria"
                value={taskCriteria}
                onChange={setTaskCriteria}
                multiline
                full
                maxLength={TASK_CRITERIA_MAX_LENGTH}
                placeholder="tasks.evaluationCriteriaPlaceholder"
              />
              <div className="field full">
                <button type="submit" className="btn primary">
                  {t('課題を送る')}
                </button>
              </div>
            </form>
          </section>

          <section className="panel">
            <h2>
              {t('送った課題')}{t('app.countSuffix', {count: tasks.length})}
            </h2>
            {tasks.length ? (
              tasks.map(task => (
                <div className="task-entry" key={task.id}>
                  <div className="project-row-head">
                    <div>
                      <h3>{task.title}</h3>
                      <span className="tiny muted">
                        {studentMap.get(task.studentId)?.fullName || task.studentId} /{' '}
                        {internshipMap.get(task.internshipId)?.title || '—'}
                      </span>
                    </div>
                    <div className="heading-badges">
                      {isTaskClosed(task) && task.status === 'waiting' && (
                        <span className="status rejected">{t('tasks.closed')}</span>
                      )}
                      <Status value={task.status} context="task" />
                    </div>
                  </div>
                  <p className="text-pre">{task.description}</p>
                  <dl className="kv">
                    <dt>{t('tasks.dueAt')}</dt>
                    <dd>{task.dueAt ? <ScheduleDateTime value={task.dueAt} /> : t('tasks.noDueAt')}</dd>
                    <dt>{t('tasks.evaluationCriteria')}</dt>
                    <dd className="text-pre">{task.evaluationCriteria || t('common.undisclosed')}</dd>
                    <dt>{t('tasks.submissionLabel')}</dt>
                    <dd>
                      {task.submission || task.submissionUrl ? (
                        <>
                          {task.submission && <span className="text-pre">{task.submission}</span>}
                          {task.submissionUrl && (
                            <div>
                              <ExternalLink url={task.submissionUrl}>{t('tasks.openDeliverable')}</ExternalLink>
                            </div>
                          )}
                          {task.submittedAt && (
                            <div className="tiny muted">
                              {t('tasks.submittedAt')}
                              {t('app.colon')}
                              <DateTime value={task.submittedAt} />
                            </div>
                          )}
                        </>
                      ) : (
                        <span className="muted">{t('未提出')}</span>
                      )}
                    </dd>
                  </dl>
                  <form
                    onSubmit={e => {
                      e.preventDefault();
                      void savePracticalTaskFeedback(
                        task.id,
                        feedbackDrafts[task.id] ?? task.feedback,
                      );
                    }}
                  >
                    <Field
                      name={`feedback-${task.id}`}
                      label="企業からのフィードバック"
                      value={feedbackDrafts[task.id] ?? task.feedback}
                      onChange={val => setFeedbackDrafts(prev => ({...prev, [task.id]: val}))}
                      multiline
                      maxLength={1500}
                    />
                    <button type="submit" className="btn small">
                      {t('コメントを保存')}
                    </button>
                  </form>
                </div>
              ))
            ) : (
              <p className="muted tiny">{t('送った課題はありません。')}</p>
            )}
          </section>

          <section className="panel">
            <h2>{t('評価を入力・編集')}</h2>
            <p className="help">{t('tasks.company.evaluationPrivate')}</p>
            <form className="form-grid" onSubmit={handleSaveEval} style={{marginTop: '12px'}}>
              {(
                [
                  ['実践スキル（1〜5）', practicalSkill, setPracticalSkill],
                  ['問題解決力（1〜5）', problemSolving, setProblemSolving],
                  ['学習意欲（1〜5）', learningDrive, setLearningDrive],
                  ['説明力（1〜5）', communication, setCommunication],
                ] as const
              ).map(([label, val, setter]) => (
                <div className="field" key={label}>
                  <label>{t(label)}</label>
                  <select value={val} onChange={e => setter(Number(e.target.value))}>
                    {[1, 2, 3, 4, 5].map(n => (
                      <option key={n} value={n}>
                        {n} / 5
                      </option>
                    ))}
                  </select>
                </div>
              ))}
              <Field
                name="evalComment"
                label="コメント"
                value={evalComment}
                onChange={setEvalComment}
                multiline
                full
                maxLength={2000}
              />
              <div className="field full">
                <button type="submit" className="btn primary">
                  {t('評価を保存する')}
                </button>
              </div>
            </form>

            {evaluations.length > 0 && (
              <div className="table-wrap" style={{marginTop: '14px'}}>
                <table>
                  <thead>
                    <tr>
                      <th>{t('学生')}</th>
                      <th>{t('募集')}</th>
                      <th>{t('平均')}</th>
                      <th>{t('コメント')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {evaluations.map(ev => (
                      <tr key={ev.id}>
                        <td>
                          <Link to={`/portfolio?student=${encodeURIComponent(ev.studentId)}`}>
                            {studentMap.get(ev.studentId)?.fullName || ev.studentId}
                          </Link>
                        </td>
                        <td>{internshipMap.get(ev.internshipId)?.title || '—'}</td>
                        <td>
                          {(
                            (ev.practicalSkill +
                              ev.problemSolving +
                              ev.learningDrive +
                              ev.communication) /
                            4
                          ).toFixed(1)}{' '}
                          / 5
                        </td>
                        <td className="tiny">{ev.comment || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </>
  );
}
