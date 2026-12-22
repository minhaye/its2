import {useEffect, useMemo, useState} from 'react';
import {Link, useSearchParams} from 'react-router-dom';
import PortfolioNav from '../components/PortfolioNav';
import MatchBreakdown from '../components/MatchBreakdown';
import {
  Avatar,
  ButtonLink,
  DateOnly,
  ExternalLink,
  Heading,
  MonthOrDate,
  NotFound,
  PageState,
  SafeCoverPreview,
  SafeGallery,
  SkillBadges,
  SkillLevelChart,
  VideoEmbed,
  isSafeHttpUrl,
} from '../components/ui';
import {
  computeMatch,
  isListingOpen,
  isProjectEvidence,
  summarizeStudentSkillEvidence,
} from '../features/matching/engine';
import Icon from '../components/Icon';
import {formatDesiredSalary} from '../features/internships/salary';
import {getDurationLabel, getLocationLabel, getSkillLabel} from '../features/skills/catalog';
import {getRoleLabel} from '../features/students/roles';
import type {DbAchievementCategory, DbPortfolioVisibility} from '../lib/database.types';
import type {ProjectModel, StudentPortfolioBundle} from '../features/types';
import {isScoutableVisibility} from '../lib/domainRules';
import {useApp} from '../state/AppContext';

const VISIBILITY_KEYS: Record<DbPortfolioVisibility, string> = {
  private: 'profile.visPrivate',
  companies: 'profile.visCompanies',
  public: 'profile.visPublic',
};

function categoryKey(category: DbAchievementCategory): string {
  return `portfolio.cat${category.charAt(0).toUpperCase()}${category.slice(1)}`;
}

function ProjectDetail({project, highlight}: {project: ProjectModel; highlight: boolean}) {
  const {t} = useApp();
  // Task 06 ④: a project is skill evidence only with both a contribution and a result.
  const isEvidence = isProjectEvidence(project);
  const links = [
    [project.githubUrl, 'GitHub'],
    [project.demoUrl, 'デモを見る'],
    [project.videoUrl, '紹介動画・資料'],
  ];
  return (
    <div id={`proj-${project.id}`} className={`project-row anchor-target${highlight ? ' highlight' : ''}`}>
      <div className="project-row-head">
        <div>
          <h3>{project.title}</h3>
          {project.summary && <p className="tiny muted">{project.summary}</p>}
        </div>
        {project.isFeatured && <span className="status accepted">{t('portfolio.featured')}</span>}
      </div>
      <SafeCoverPreview url={project.coverImageUrl} alt={project.title} />
      <VideoEmbed url={project.videoUrl} title={`${t('portfolio.videoTitle')}${t('app.colon')}${project.title}`} />
      <p className="text-pre">{project.description}</p>
      <dl className="project-meta">
        <dt>{t('担当した役割')}</dt>
        <dd>
          {project.role || t('未設定')}
          {project.teamSize > 1 ? t('portfolio.teamSizeInline', {n: project.teamSize}) : ''}
          {project.periodLabel ? ` · ${project.periodLabel}` : ''}
        </dd>
        <dt>{t('portfolio.contribution')}</dt>
        <dd className="text-pre contribution-highlight">{project.personalContribution || t('未入力')}</dd>
        <dt>{t('portfolio.outcome')}</dt>
        <dd className="text-pre">{project.impactOrOutcome || t('未入力')}</dd>
        {project.technologies && (
          <>
            <dt>{t('portfolio.technologies')}</dt>
            <dd>{project.technologies}</dd>
          </>
        )}
        <dt>{t('技術・スキル')}</dt>
        <dd>
          <SkillBadges skillIds={project.skillIds} evidencedSet={new Set(isEvidence ? project.skillIds : [])} />
          {!isEvidence && project.skillIds.length > 0 && (
            <span className="tiny muted">{t('portfolio.notEvidenceYet')}</span>
          )}
        </dd>
        <dt>{t('関連資料')}</dt>
        <dd className="button-row">
          {links.some(([url]) => isSafeHttpUrl(url)) ? (
            links.map(([url, label]) => (
              <ExternalLink key={label} url={url}>
                {t(label)}
              </ExternalLink>
            ))
          ) : (
            <span className="muted">{t('リンクなし')}</span>
          )}
        </dd>
        {(project.attachments || []).some(item => isSafeHttpUrl(item.url)) && (
          <>
            <dt>{t('portfolio.attachments')}</dt>
            <dd>
              <ul className="plain-list attachment-list">
                {project.attachments
                  .filter(item => isSafeHttpUrl(item.url))
                  .map(item => (
                    <li key={item.url}>
                      <Icon name="file" size={16} />
                      <ExternalLink url={item.url}>{item.title}</ExternalLink>
                    </li>
                  ))}
              </ul>
            </dd>
          </>
        )}
      </dl>
      {(project.galleryUrls || []).length > 0 && (
        <>
          <h4 className="subhead">{t('portfolio.galleryTitle')}</h4>
          <SafeGallery urls={project.galleryUrls} alt={project.title} />
        </>
      )}
    </div>
  );
}

export default function Portfolio() {
  const {
    user,
    language,
    skills: skillCatalog,
    studentBundle,
    visibleStudents,
    internships,
    getPortfolioBundle,
    t,
  } = useApp();
  const [query] = useSearchParams();
  const targetStudentId = query.get('student') || (user?.role === 'student' ? user.id : '');
  const projectParam = query.get('project') || '';
  const achievementParam = query.get('achievement') || '';

  const cachedBundle =
    user?.role === 'student' && targetStudentId === user.id
      ? studentBundle
      : visibleStudents.find(s => s.profile.userId === targetStudentId) || null;

  const [fetchedBundle, setFetchedBundle] = useState<StudentPortfolioBundle | null>(null);
  const [loadingBundle, setLoadingBundle] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedInternshipId, setSelectedInternshipId] = useState('');

  useEffect(() => {
    if (cachedBundle || !targetStudentId) return;
    let active = true;
    setLoadingBundle(true);
    setLoadFailed(false);
    getPortfolioBundle(targetStudentId)
      .then(result => {
        if (active) setFetchedBundle(result);
      })
      .catch(() => {
        // A failed request is an error state with retry, not "private / not found" (#83, #127).
        if (active) {
          setFetchedBundle(null);
          setLoadFailed(true);
        }
      })
      .finally(() => {
        if (active) setLoadingBundle(false);
      });
    return () => {
      active = false;
    };
  }, [cachedBundle, getPortfolioBundle, targetStudentId, reloadKey]);

  const bundle =
    cachedBundle || (fetchedBundle && fetchedBundle.profile.userId === targetStudentId ? fetchedBundle : null);

  const companyListings = useMemo(
    () =>
      user?.role === 'company'
        ? internships.filter(j => j.companyId === user.companyId && isListingOpen(j))
        : [],
    [internships, user],
  );

  useEffect(() => {
    if (companyListings.length > 0 && !selectedInternshipId) {
      setSelectedInternshipId(companyListings[0].id);
    }
  }, [companyListings, selectedInternshipId]);

  // Evidence links point at ?project= / ?achievement=: scroll the item into view (#94).
  const bundleUserId = bundle?.profile.userId;
  useEffect(() => {
    if (!bundleUserId) return;
    const anchor = projectParam ? `proj-${projectParam}` : achievementParam ? `ach-${achievementParam}` : '';
    if (anchor) document.getElementById(anchor)?.scrollIntoView?.({block: 'start'});
  }, [bundleUserId, projectParam, achievementParam]);

  if (!bundle && loadingBundle) {
    return (
      <div className="panel" role="status">
        {t('app.loading')}
      </div>
    );
  }

  if (!bundle && loadFailed) {
    return (
      <PageState
        title="公開プロフィール・プロジェクト詳細"
        message="app.loadError"
        onRetry={() => setReloadKey(key => key + 1)}
      />
    );
  }

  if (!bundle) {
    return (
      <NotFound
        message="この学生のポートフォリオは非公開、または見つかりません。"
        to={user?.role === 'company' ? '/company/candidates' : '/'}
      />
    );
  }

  const {profile, skills: studentSkills, projects, achievements} = bundle;
  const isSelf = user?.id === profile.userId;
  const evidence = summarizeStudentSkillEvidence(studentSkills, projects, achievements);
  const evidencedSet = new Set(evidence.evidencedSkillIds);
  const projectMap = new Map(projects.map(p => [p.id, p]));
  const achievementMap = new Map(achievements.map(a => [a.id, a]));
  const portfolioBase = `/portfolio?student=${encodeURIComponent(profile.userId)}`;
  // Featured projects first; otherwise keep the backend order (#87).
  const orderedProjects = projects
    .map((project, index) => ({project, index}))
    .sort((a, b) => Number(b.project.isFeatured) - Number(a.project.isFeatured) || a.index - b.index)
    .map(entry => entry.project);
  const selectedInternship = companyListings.find(j => j.id === selectedInternshipId);
  const companyMatch =
    user?.role === 'company' && selectedInternship
      ? computeMatch({
          student: profile,
          studentSkills,
          projects,
          achievements,
          internship: selectedInternship,
        })
      : null;

  return (
    <>
      {isSelf && <PortfolioNav />}
      <Heading
        title="公開プロフィール・プロジェクト詳細"
        description="CVや職歴を必須にしない、学習内容を中心としたプロフィールです。"
      >
        {isSelf && <ButtonLink to="/profile">{t('プロフィールを編集')}</ButtonLink>}
      </Heading>

      <section className="panel">
        <div className="person-header">
          <Avatar url={profile.avatarUrl} name={profile.fullName} />
          <div>
            <h2>{profile.fullName}</h2>
            <p>
              {profile.university ? `${profile.university} · ` : ''}
              {/* Major is free text (user-authored): never dictionary-translated. */}
              {profile.major || t('専攻未設定')} / {t(profile.academicYear || '学年未設定')}
            </p>
          </div>
          {isSelf && (
            <span className="status" title={t('profile.visibility')}>
              {t('portfolio.visibilityStatus')}: {t(VISIBILITY_KEYS[profile.portfolioVisibility])}
            </span>
          )}
        </div>
        <dl className="kv">
          <dt>{t('希望する実習')}</dt>
          <dd className="text-pre">{profile.careerGoal || t('未入力')}</dd>
          <dt>{t('自己紹介')}</dt>
          <dd className="text-pre">{profile.bio || t('未入力')}</dd>
          <dt>{t('profile.desiredRoles')}</dt>
          <dd>
            {profile.desiredRoles.length
              ? profile.desiredRoles.map(role => getRoleLabel(role, language)).join(t('app.listSeparator'))
              : t('未設定')}
          </dd>
          <dt>{t('profile.preferredWorkModes')}</dt>
          <dd>
            {profile.preferredWorkModes.length
              ? profile.preferredWorkModes
                  .map(m => t(m === 'online' ? 'オンライン' : m === 'offline' ? '対面' : 'オンライン＋対面'))
                  .join(t('app.listSeparator'))
              : t('未設定')}
          </dd>
          <dt>{t('profile.preferredLocations')}</dt>
          <dd>
            {profile.preferredLocations.length
              ? profile.preferredLocations.map(loc => getLocationLabel(loc, language)).join(t('app.listSeparator'))
              : t('未設定')}
          </dd>
          <dt>{t('profile.durationPreference')}</dt>
          <dd>{profile.durationPreference ? getDurationLabel(profile.durationPreference, language) : t('未設定')}</dd>
          {formatDesiredSalary(profile, language, t) && (
            <>
              <dt>{t('profile.desiredSalary')}</dt>
              <dd>{formatDesiredSalary(profile, language, t)}</dd>
            </>
          )}
          {profile.weeklyHours ? (
            <>
              <dt>{t('portfolio.weeklyHours')}</dt>
              <dd>{t('common.hoursPerWeekSingle', {n: profile.weeklyHours})}</dd>
            </>
          ) : null}
          {profile.availableFrom ? (
            <>
              <dt>{t('profile.availableFrom')}</dt>
              <dd>
                <DateOnly value={profile.availableFrom} />
              </dd>
            </>
          ) : null}
          {profile.scheduleNotes && (
            <>
              <dt>{t('profile.scheduleNotes')}</dt>
              <dd className="text-pre">{profile.scheduleNotes}</dd>
            </>
          )}
        </dl>
      </section>

      <section className="panel">
        <h2>{t('portfolio.skillChart')}</h2>
        <p className="tiny muted">{t('portfolio.skillChartDesc')}</p>
        <SkillLevelChart items={studentSkills} evidencedSet={evidencedSet} grouped />
      </section>

      <section className="panel">
        <h2>{t('portfolio.verifiedSummary')}</h2>
        <p className="tiny muted">{t('portfolio.evidenceRuleSummary')}</p>
        <div className="cols">
          <div>
            <h3>{t('portfolio.evidencedSkill')}</h3>
            {evidence.evidencedSkillIds.length ? (
              <ul className="evidence-list">
                {evidence.evidencedSkillIds.map(sid => (
                  <li key={sid}>
                    <span className="tag tag-evidenced">
                      <span className="tag-dot" aria-hidden="true">
                        ✓
                      </span>
                      {getSkillLabel(sid, language, skillCatalog)}
                    </span>
                    <span className="evidence-links">
                      {(evidence.projectIdsBySkill[sid] || []).map(pid => {
                        const p = projectMap.get(pid);
                        return p ? (
                          <Link key={pid} to={`${portfolioBase}&project=${encodeURIComponent(pid)}`}>
                            {p.title}
                          </Link>
                        ) : null;
                      })}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="tiny muted">{t('未入力')}</p>
            )}
          </div>
          <div>
            <h3>{t('portfolio.declaredOnlySkill')}</h3>
            {evidence.declaredOnlySkillIds.length ? (
              <ul className="evidence-list">
                {evidence.declaredOnlySkillIds.map(sid => {
                  const incomplete = evidence.incompleteProjectIdsBySkill[sid] || [];
                  const related = evidence.achievementIdsBySkill[sid] || [];
                  return (
                    <li key={sid}>
                      <span className="tag tag-declared">
                        <span className="tag-dot" aria-hidden="true">
                          ○
                        </span>
                        {getSkillLabel(sid, language, skillCatalog)}
                      </span>
                      {(incomplete.length > 0 || related.length > 0 || isSelf) && (
                        <span className="evidence-links">
                          {incomplete.map(pid => {
                            const p = projectMap.get(pid);
                            return p ? (
                              <Link
                                key={pid}
                                to={
                                  isSelf
                                    ? `/projects?edit=${encodeURIComponent(pid)}`
                                    : `${portfolioBase}&project=${encodeURIComponent(pid)}`
                                }
                              >
                                {p.title}
                                {t('app.parenthetical', {text: t('matching.needsProjectDetails')})}
                              </Link>
                            ) : null;
                          })}
                          {related.map(aid => {
                            const a = achievementMap.get(aid);
                            return a ? (
                              <Link
                                key={aid}
                                to={`${portfolioBase}&achievement=${encodeURIComponent(aid)}`}
                                title={t('portfolio.relatedAchievements')}
                              >
                                {a.title}
                              </Link>
                            ) : null;
                          })}
                          {isSelf && incomplete.length === 0 && (
                            <Link to={`/projects?new=1&skill=${encodeURIComponent(sid)}`}>
                              {t('portfolio.addEvidenceFor', {skill: getSkillLabel(sid, language, skillCatalog)})}
                            </Link>
                          )}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="tiny muted">{t('なし')}</p>
            )}
            {isSelf && evidence.declaredOnlySkillIds.length > 0 && (
              <p className="tiny muted" style={{marginTop: '8px'}}>
                {t('portfolio.evidencePrompt')} <Link to="/projects">{t('nav.sProjects')}</Link>
              </p>
            )}
          </div>
        </div>
      </section>

      <section className="panel">
        <h2>
          {t('プロジェクト')}{t('app.countSuffix', {count: projects.length})}
        </h2>
        {orderedProjects.length ? (
          orderedProjects.map(project => (
            <ProjectDetail key={project.id} project={project} highlight={project.id === projectParam} />
          ))
        ) : (
          <p className="muted">{t('登録されたプロジェクトはありません。')}</p>
        )}
        {isSelf && (
          <div style={{marginTop: '14px'}}>
            <ButtonLink to="/projects?new=1">{t('プロジェクトを追加')}</ButtonLink>
          </div>
        )}
      </section>

      <section className="panel">
        <h2>
          {t('portfolio.achievementsTitle')}{t('app.countSuffix', {count: achievements.length})}
        </h2>
        {achievements.length ? (
          achievements.map(ach => (
            <div
              className={`project-row anchor-target${ach.id === achievementParam ? ' highlight' : ''}`}
              id={`ach-${ach.id}`}
              key={ach.id}
            >
              <h3>{ach.title}</h3>
              <span className="tiny muted">
                {t(categoryKey(ach.category))}
                {ach.issuer ? ` · ${ach.issuer}` : ''}
                {ach.achievedAt ? (
                  <>
                    {' · '}
                    <MonthOrDate value={ach.achievedAt} />
                  </>
                ) : null}
              </span>
              {ach.description && <p className="text-pre">{ach.description}</p>}
              <SkillBadges skillIds={ach.skillIds} evidencedSet={evidencedSet} />
              {isSafeHttpUrl(ach.evidenceUrl) && (
                <div style={{marginTop: '6px'}}>
                  <ExternalLink url={ach.evidenceUrl}>{t('portfolio.evidenceUrl')}</ExternalLink>
                </div>
              )}
            </div>
          ))
        ) : (
          <p className="muted tiny">{t('未入力')}</p>
        )}
      </section>

      {user?.role === 'company' && (
        <section className="panel">
          <h2>{t('portfolio.companyActions')}</h2>
          {companyListings.length > 0 && (
            <div className="field" style={{maxWidth: '420px', marginBottom: '12px'}}>
              <label htmlFor="portfolio-match-listing">{t('candidates.selectListing')}</label>
              <select
                id="portfolio-match-listing"
                value={selectedInternshipId}
                onChange={e => setSelectedInternshipId(e.target.value)}
              >
                {companyListings.map(item => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
              </select>
            </div>
          )}
          {companyMatch && (
            <MatchBreakdown
              match={companyMatch}
              projects={projects}
              achievements={achievements}
              studentId={profile.userId}
              showActions={false}
              audience="company"
              internshipId={selectedInternshipId}
            />
          )}
          <div className="button-row" style={{marginTop: '12px'}}>
            {isScoutableVisibility(profile.portfolioVisibility) ? (
              <ButtonLink
                to={`/company/scouts?student=${encodeURIComponent(profile.userId)}&internship=${encodeURIComponent(selectedInternshipId)}`}
                primary
              >
                {t('スカウトを送る')}
              </ButtonLink>
            ) : (
              <span className="tiny muted">{t('candidates.scoutUnavailablePrivate')}</span>
            )}
            <ButtonLink to={`/company/tasks?student=${encodeURIComponent(profile.userId)}`}>{t('nav.cTasks')}</ButtonLink>
            <ButtonLink to="/company/candidates">{t('一覧に戻る')}</ButtonLink>
          </div>
        </section>
      )}
    </>
  );
}
