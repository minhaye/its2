import {Link} from 'react-router-dom';
import type {
  MatchNextAction,
  MatchReason,
  MatchResult,
  SkillEvidenceStatus,
} from '../features/matching/engine';
import {getSkillLabel} from '../features/skills/catalog';
import type {AchievementModel, ProjectModel} from '../features/types';
import {useApp} from '../state/AppContext';
import {ButtonLink, ProgressBar, ScoreRing, SkillBadges} from './ui';

export function MatchFitBadges({match}: {match: MatchResult}) {
  const {t} = useApp();
  const open = match.eligibility !== 'ineligible';
  const unchecked = match.reasons.some(reason => reason.code === 'conditions_not_set');
  const conditionKey = !match.conditionsSatisfied ? 'warning' : unchecked ? 'unchecked' : 'aligned';
  return (
    <>
      <span className={`status ${open ? 'accepted' : 'declined'}`}>
        {t(open ? 'applications.open' : 'applications.closed')}
      </span>
      <span className={`status ${conditionKey === 'aligned' ? 'accepted' : 'pending'}`}>
        {t(`matching.fit.${conditionKey}`)}
      </span>
    </>
  );
}

export function ApplicationActionLink({match, small = false}: {match: MatchResult; small?: boolean}) {
  const {applications, t} = useApp();
  const existing = applications.find(app => app.internshipId === match.internshipId);
  if (!existing && match.eligibility === 'ineligible') return null;
  return (
    <ButtonLink
      to={existing ? `/applications?id=${encodeURIComponent(existing.id)}` : `/internships/${encodeURIComponent(match.internshipId)}#apply`}
      primary={!small}
      small={small}
    >
      {t(existing ? 'applications.viewProgress' : 'dashboard.applyNow')}
    </ButtonLink>
  );
}

const SKILL_STATUS_VIEW: Record<SkillEvidenceStatus, {css: string; mark: string}> = {
  evidenced: {css: 'tag-evidenced', mark: '✓'},
  declared: {css: 'tag-declared', mark: '○'},
  missing: {css: 'tag-missing', mark: '✕'},
};

/** Task 10 ②: evidenced / self-declared only / missing, distinguished by color, mark and text. */
export function SkillStatusTag({status}: {status: SkillEvidenceStatus}) {
  const {t} = useApp();
  const view = SKILL_STATUS_VIEW[status];
  return (
    <span className={`tag ${view.css}`}>
      <span className="tag-dot" aria-hidden="true">
        {view.mark}
      </span>
      {t(`matching.skillStatus.${status}`)}
    </span>
  );
}

/** Who reads a match result: the student it describes, or a company looking at that student. */
export type MatchAudience = 'student' | 'company';

/** Reasons whose student wording addresses the student directly ("your interest"). */
const COMPANY_REASON_CODES = new Set<MatchReason['code']>([
  'industry_interest_match',
  'desired_role_match',
  'conditions_not_set',
]);

/** Translates an engine reason code (with its count) to a short localized sentence. */
export function useReasonText(audience: MatchAudience = 'student') {
  const {t} = useApp();
  return (reason: MatchReason) => {
    const prefix = audience === 'company' && COMPANY_REASON_CODES.has(reason.code) ? 'matching.reasonCompany' : 'matching.reason';
    return t(`${prefix}.${reason.code}`, {count: reason.count ?? 0});
  };
}

/** Task 10 ⑦: "not enough data" notice worded for the reader (students are told what to add). */
export function insufficientKey(match: MatchResult, audience: MatchAudience = 'student'): string {
  const reason = match.insufficientReason || 'no_profile_skills';
  return audience === 'company' ? `matching.insufficientCompany.${reason}` : `matching.insufficient.${reason}`;
}

/** Reasons for a match result (Task 10 ⑤ / Task 15 ④) as compact chips. */
export function ReasonList({
  reasons,
  limit,
  audience = 'student',
}: {
  reasons: MatchReason[];
  limit?: number;
  audience?: MatchAudience;
}) {
  const reasonText = useReasonText(audience);
  const shown = limit ? reasons.slice(0, limit) : reasons;
  if (!shown.length) return null;
  return (
    <ul className="reason-list">
      {shown.map((reason, idx) => (
        <li key={`${reason.code}-${idx}`}>{reasonText(reason)}</li>
      ))}
    </ul>
  );
}

/** Route for a student next action, pointing at the concrete page that resolves it. */
export function nextActionPath(action: MatchNextAction, internshipId?: string): string {
  switch (action.code) {
    case 'add_project_evidence':
      return action.skillIds?.length
        ? `/projects?new=1&skill=${encodeURIComponent(action.skillIds[0])}`
        : '/projects?new=1';
    case 'complete_project_details':
      return action.projectIds?.length ? `/projects?edit=${encodeURIComponent(action.projectIds[0])}` : '/projects';
    case 'ready_to_apply':
    case 'apply_with_learning_plan':
      return internshipId ? `/internships/${encodeURIComponent(internshipId)}#apply` : '/internships';
    default:
      // complete_profile, build_missing_skills, raise_skill_level, review_conditions
      return '/profile';
  }
}

/** Student-facing next actions rendered as links to the page that resolves each one (Task 10 ⑥). */
export function NextActionList({
  actions,
  internshipId,
  projects = [],
}: {
  actions: MatchNextAction[];
  internshipId?: string;
  projects?: ProjectModel[];
}) {
  const {applications, language, skills, t} = useApp();
  const alreadyApplied = applications.some(app => app.internshipId === internshipId);
  const visibleActions = alreadyApplied
    ? actions.filter(action => action.code !== 'ready_to_apply' && action.code !== 'apply_with_learning_plan')
    : actions;
  if (!visibleActions.length) return null;
  const projectMap = new Map(projects.map(p => [p.id, p]));
  return (
    <ul className="action-list">
      {visibleActions.map((act, idx) => (
        <li key={`${act.code}-${idx}`} className={act.priority === 'high' ? 'high' : undefined}>
          <Link to={nextActionPath(act, internshipId)}>{t(`matching.action.${act.code}`)}</Link>
          {act.code === 'complete_project_details' && act.projectIds?.length ? (
            <>
              {t('app.colon')}
              {act.projectIds.map((pid, i) => (
                <span key={pid}>
                  {i > 0 ? t('app.listSeparator') : ''}
                  <Link to={`/projects?edit=${encodeURIComponent(pid)}`}>{projectMap.get(pid)?.title || pid}</Link>
                </span>
              ))}
            </>
          ) : act.skillIds?.length ? (
            <>
              {t('app.colon')}
              {act.code === 'add_project_evidence'
                ? act.skillIds.map((id, i) => (
                    <span key={id}>
                      {i > 0 ? t('app.listSeparator') : ''}
                      <Link to={`/projects?new=1&skill=${encodeURIComponent(id)}`}>
                        {getSkillLabel(id, language, skills)}
                      </Link>
                    </span>
                  ))
                : act.skillIds.map(id => getSkillLabel(id, language, skills)).join(t('app.listSeparator'))}
            </>
          ) : act.conditions?.length ? (
            <>
              {t('app.colon')}
              {act.conditions.map(c => t(`matching.cond.${c}`)).join(' / ')}
            </>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export default function MatchBreakdown({
  match,
  projects,
  achievements = [],
  studentId,
  showActions = true,
  internshipId,
  audience = 'student',
}: {
  match: MatchResult;
  projects: ProjectModel[];
  achievements?: AchievementModel[];
  studentId: string;
  /** Student view: next actions and edit links. Company view passes false. */
  showActions?: boolean;
  /** Listing id used by "apply" next-action links (student) or the "add skill requirements" link (company). */
  internshipId?: string;
  /** Company viewers get company wording for reasons and the no-data notice. */
  audience?: MatchAudience;
}) {
  const {applications, language, skills, t} = useApp();
  const listingId = internshipId || match.internshipId;
  const alreadyApplied = applications.some(app => app.internshipId === listingId);
  const nextActions = alreadyApplied
    ? match.nextActions.filter(action => action.code !== 'ready_to_apply' && action.code !== 'apply_with_learning_plan')
    : match.nextActions;
  const projectMap = new Map(projects.map(p => [p.id, p]));
  const achievementMap = new Map(achievements.map(a => [a.id, a]));
  const matchedById = new Map(match.matchedSkills.map(m => [m.skillId, m]));
  const portfolioBase = `/portfolio?student=${encodeURIComponent(studentId)}`;
  const belowMin = match.belowMinLevelSkills || [];
  const noProfileData = match.insufficientReason === 'no_profile_skills';
  // 'insufficient_profile_data' is not a listing condition; the no-score notice covers it.
  const conditions = match.unmetConditions.filter(c => c !== 'insufficient_profile_data');
  const reasonText = useReasonText(audience);
  // With no unmet condition, say whether the conditions were compared at all (the engine reports
  // 'conditions_not_set' when the student entered no internship conditions).
  const conditionsReason: MatchReason = {
    code: match.reasons.some(r => r.code === 'conditions_not_set') ? 'conditions_not_set' : 'conditions_aligned',
  };
  const number = new Intl.NumberFormat(language === 'vi' ? 'vi-VN' : 'ja-JP', {maximumFractionDigits: 1});
  const skillLabel = (id: string) => getSkillLabel(id, language, skills);

  return (
    <div className="match-breakdown">
      <div className="match-header">
        <ScoreRing score={match.score} label={t('matching.scoreLabel')} />
        <div className="match-summary-meta">
          <div className="match-title-row">
            <strong>{t('matching.scoreLabel')}</strong>
            <MatchFitBadges match={match} />
          </div>
          <p className="tiny muted">{t('matching.disclaimer')}</p>
          <p className="tiny muted">{t('matching.referenceOnly')}</p>
        </div>
      </div>

      {match.score === null ? (
        // Task 10 ⑦: no score or advice without data; guide the user to add information.
        <div className="info">
          {t(insufficientKey(match, audience))}
          {audience === 'company' && match.insufficientReason === 'no_listing_skills' && internshipId && (
            <div style={{marginTop: '8px'}}>
              <Link className="btn small" to={`/company/internships?edit=${encodeURIComponent(internshipId)}`}>
                {t('matching.addListingSkillsCta')}
              </Link>
            </div>
          )}
          {noProfileData && showActions && audience === 'student' && (
            <div style={{marginTop: '8px'}}>
              <Link className="btn small primary" to="/profile">
                {t('matching.addSkillsCta')}
              </Link>
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="match-bars match-bars-two">
            <ProgressBar
              value={match.score}
              label={t('matching.skillScore')}
              sublabel={t('matching.earnedOf', {
                score: match.score,
                earned: number.format(match.earnedWeight),
                total: number.format(match.totalWeight),
              })}
            />
            <ProgressBar value={match.evidenceRatio} label={t('matching.evidenceRatio')} />
          </div>
          <p className="tiny muted">{t('matching.formulaNote')}</p>
        </>
      )}

      {!noProfileData && match.reasons.length > 0 && (
        <div>
          <strong className="tiny">{t('matching.reasons')}</strong>
          <ReasonList reasons={match.reasons} audience={audience} />
        </div>
      )}

      {match.skillBreakdown.length > 0 ? (
        <div className="match-box">
          <h4>{t('matching.skillBreakdown')}</h4>
          <div className="table-wrap">
            <table className="skill-breakdown">
              <thead>
                <tr>
                  <th>{t('matching.colSkill')}</th>
                  <th>{t('matching.colImportance')}</th>
                  <th>{t('matching.colStatus')}</th>
                  <th className="nowrap">{t('matching.colPoints')}</th>
                </tr>
              </thead>
              <tbody>
                {match.skillBreakdown.map(item => {
                  const detail = matchedById.get(item.skillId);
                  return (
                    <tr key={item.skillId}>
                      <td>{skillLabel(item.skillId)}</td>
                      <td className="nowrap">{t(item.importance === 'required' ? '必須' : '歓迎')}</td>
                      <td>
                        <SkillStatusTag status={item.status} />
                        {detail && (
                          <span className="evidence-links">
                            {detail.projectIds.map(pid => {
                              const proj = projectMap.get(pid);
                              return proj ? (
                                <Link key={pid} to={`${portfolioBase}&project=${encodeURIComponent(pid)}`}>
                                  {proj.title}
                                </Link>
                              ) : null;
                            })}
                            {!detail.evidenced &&
                              detail.incompleteProjectIds.map(pid => {
                                const proj = projectMap.get(pid);
                                if (!proj) return null;
                                return showActions ? (
                                  <Link key={pid} to={`/projects?edit=${encodeURIComponent(pid)}`}>
                                    {proj.title}
                                    {t('app.parenthetical', {text: t('matching.needsProjectDetails')})}
                                  </Link>
                                ) : (
                                  <span key={pid} className="muted">
                                    {proj.title}
                                    {t('app.parenthetical', {text: t('matching.needsProjectDetails')})}
                                  </span>
                                );
                              })}
                            {detail.achievementIds.map(aid => {
                              const ach = achievementMap.get(aid);
                              return ach ? (
                                <Link key={aid} to={`${portfolioBase}&achievement=${encodeURIComponent(aid)}`}>
                                  {ach.title}
                                </Link>
                              ) : null;
                            })}
                          </span>
                        )}
                        {detail?.belowMinLevel && detail.selfLevel != null && detail.minLevel != null && (
                          <div className="tiny muted">
                            {t('matching.levelGap', {self: detail.selfLevel, min: detail.minLevel})}
                          </div>
                        )}
                      </td>
                      <td className="nowrap">
                        {number.format(item.points)} × {item.weight}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : match.missingRequiredSkillIds.length + match.missingPreferredSkillIds.length > 0 ? (
        <div className="match-box">
          <h4>{t('matching.listingSkills')}</h4>
          <SkillBadges
            skillIds={[...match.missingRequiredSkillIds, ...match.missingPreferredSkillIds]}
            requiredSet={new Set(match.missingRequiredSkillIds)}
          />
        </div>
      ) : null}

      <div className="match-columns">
        {!noProfileData && (
          <div className="match-box">
            <h4>{t('matching.unmetRequirements')}</h4>
            <SkillBadges skillIds={match.missingRequiredSkillIds} emptyLabel="なし" />
            {belowMin.length > 0 && (
              <>
                <h4 className="subhead">{t('matching.belowMinLevel')}</h4>
                <ul className="check-list">
                  {belowMin.map(item => (
                    <li key={item.skillId} className="tiny">
                      {skillLabel(item.skillId)}
                      {t('app.parenthetical', {text: t(item.importance === 'required' ? '必須' : '歓迎')})}
                      {t('app.colon')}
                      {t('matching.levelGap', {self: item.selfLevel, min: item.minLevel})}
                    </li>
                  ))}
                </ul>
              </>
            )}
            <h4 className="subhead">{t('matching.missingPreferred')}</h4>
            <SkillBadges skillIds={match.missingPreferredSkillIds} emptyLabel="なし" />
          </div>
        )}
        <div className="match-box">
          <h4>{t('matching.unmetConditions')}</h4>
          {conditions.length ? (
            <ul className="check-list">
              {conditions.map(cond => (
                <li key={cond} className="tiny">
                  {t(`matching.cond.${cond}`)}
                </li>
              ))}
            </ul>
          ) : (
            <p className="tiny muted">{reasonText(conditionsReason)}</p>
          )}
        </div>
      </div>

      {showActions && nextActions.length > 0 && (
        <div className="match-actions">
          <strong>{t('dashboard.nextActions')}</strong>
          <NextActionList
            actions={nextActions}
            internshipId={listingId}
            projects={projects}
          />
        </div>
      )}
    </div>
  );
}
