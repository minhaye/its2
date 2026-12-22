import {useEffect, useRef, useState, type FormEvent} from 'react';
import {Link, useNavigate, useSearchParams} from 'react-router-dom';
import PortfolioNav from '../components/PortfolioNav';
import {
  ButtonLink,
  Field,
  Heading,
  MonthOrDate,
  NotFound,
  PageState,
  SafeCoverPreview,
  SkillBadges,
} from '../components/ui';
import {isProjectEvidence, summarizeStudentSkillEvidence} from '../features/matching/engine';
import {getSkillLabel} from '../features/skills/catalog';
import type {AchievementModel, ProjectAttachment, ProjectModel} from '../features/types';
import type {DbAchievementCategory} from '../lib/database.types';
import {
  ATTACHMENT_TITLE_MAX_LENGTH,
  ATTACHMENT_URL_MAX_LENGTH,
  PROJECT_ATTACHMENTS_MAX,
  normalizeProjectAttachments,
  GALLERY_MAX_ITEMS,
  GALLERY_URL_MAX_LENGTH,
  isValidGallery,
  PROJECT_TECHNOLOGIES_MAX_LENGTH,
  TEAM_SIZE_MAX,
} from '../lib/domainRules';
import {useApp} from '../state/AppContext';

/** i18n keys of the project fields that are still empty (Task 06 ② / ⑦ guidance). */
function missingProjectFields(project: ProjectModel): string[] {
  const missing: string[] = [];
  if (!project.personalContribution.trim()) missing.push('portfolio.contribution');
  if (!project.impactOrOutcome.trim()) missing.push('portfolio.outcome');
  if (!project.skillIds.length) missing.push('portfolio.missing.skills');
  if (!project.githubUrl.trim() && !project.demoUrl.trim()) missing.push('portfolio.missing.links');
  if (!project.coverImageUrl.trim() && !(project.galleryUrls || []).length) missing.push('portfolio.missing.image');
  return missing;
}

function categoryKey(category: DbAchievementCategory): string {
  return `portfolio.cat${category.charAt(0).toUpperCase()}${category.slice(1)}`;
}

export default function Projects() {
  const {user, studentBundle, language, skills, loadError, retryLoad, t, deleteProject, deleteAchievement} = useApp();
  const [query] = useSearchParams();
  if (!user) return null;
  if (!studentBundle) {
    return loadError ? (
      <PageState title="プロジェクト管理" message="app.loadError" onRetry={() => void retryLoad()} />
    ) : (
      <PageState
        title="プロジェクト管理"
        message="app.profileMissing"
        actionTo="/profile"
        actionLabel="app.createProfile"
      />
    );
  }

  const projects = studentBundle.projects;
  const achievements = studentBundle.achievements;
  const editingProject = projects.find(item => item.id === query.get('edit'));
  const editingAch = achievements.find(item => item.id === query.get('editAchievement'));

  if (query.has('edit') && !editingProject) return <NotFound to="/projects" />;
  if (query.has('editAchievement') && !editingAch) return <NotFound to="/projects" />;

  const evidence = summarizeStudentSkillEvidence(studentBundle.skills, projects, achievements);
  const evidencedSet = new Set(evidence.evidencedSkillIds);
  const projectMap = new Map(projects.map(p => [p.id, p]));
  const preselectSkill = query.get('skill') || '';

  return (
    <>
      <PortfolioNav />
      <Heading title="プロジェクト管理" description="授業の課題や個人制作も紹介できます。">
        <div className="btn-group">
          <ButtonLink to="/projects?newAchievement=1">{t('portfolio.addAchievement')}</ButtonLink>
          <ButtonLink to="/projects?new=1" primary>
            {t('プロジェクトを追加')}
          </ButtonLink>
        </div>
      </Heading>

      {evidence.declaredOnlySkillIds.length > 0 && (
        <section className="panel">
          <h2>{t('portfolio.verifiedSummary')}</h2>
          <p className="tiny muted">{t('portfolio.evidencePrompt')}</p>
          <SkillBadges skillIds={evidence.declaredSkillIds} evidencedSet={evidencedSet} />
          <ul className="action-list">
            {evidence.declaredOnlySkillIds.map(skillId => {
              const incomplete = evidence.incompleteProjectIdsBySkill[skillId] || [];
              return (
                <li key={skillId}>
                  {incomplete.length ? (
                    incomplete.map((pid, i) => (
                      <span key={pid}>
                        {i > 0 ? t('app.listSeparator') : ''}
                        <Link to={`/projects?edit=${encodeURIComponent(pid)}`}>
                          {t('portfolio.completeProject')}
                          {t('app.colon')}
                          {projectMap.get(pid)?.title || pid}
                        </Link>
                      </span>
                    ))
                  ) : (
                    <Link to={`/projects?new=1&skill=${encodeURIComponent(skillId)}`}>
                      {t('portfolio.addEvidenceFor', {skill: getSkillLabel(skillId, language, skills)})}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {(query.has('new') || editingProject) && (
        <ProjectForm
          key={`${user.id}-${editingProject?.id || `new-${preselectSkill}`}`}
          project={editingProject}
          preselectSkill={preselectSkill}
        />
      )}

      {(query.has('newAchievement') || editingAch) && (
        <AchievementForm key={`${user.id}-ach-${editingAch?.id || 'new'}`} achievement={editingAch} />
      )}

      <section className="panel">
        <h2>
          {t('登録済みのプロジェクト')}{t('app.countSuffix', {count: projects.length})}
        </h2>
        {projects.length ? (
          projects.map(project => {
            const missing = missingProjectFields(project);
            const isEvidence = isProjectEvidence(project);
            return (
              <div className="project-row" key={project.id}>
                <div className="project-row-head">
                  <div>
                    <h3>
                      {project.title}
                      {project.isFeatured && (
                        <span className="status accepted" style={{marginLeft: '8px'}}>
                          {t('portfolio.featured')}
                        </span>
                      )}
                    </h3>
                    <span className="muted tiny">
                      {project.role}
                      {project.periodLabel ? ` · ${project.periodLabel}` : ''}
                    </span>
                  </div>
                  <div className="btn-group">
                    <ButtonLink
                      to={`/portfolio?student=${encodeURIComponent(user.id)}&project=${encodeURIComponent(project.id)}`}
                    >
                      {t('公開表示')}
                    </ButtonLink>
                    <ButtonLink to={`/projects?edit=${encodeURIComponent(project.id)}`}>{t('編集')}</ButtonLink>
                    <button
                      className="btn danger small"
                      type="button"
                      onClick={() => {
                        // Task 06 ⑦: say which skills lose their only project evidence.
                        const remaining = summarizeStudentSkillEvidence(
                          studentBundle.skills,
                          projects.filter(p => p.id !== project.id),
                          achievements,
                        );
                        const stillEvidenced = new Set(remaining.evidencedSkillIds);
                        const losing = project.skillIds.filter(id => evidencedSet.has(id) && !stillEvidenced.has(id));
                        const warning = losing.length
                          ? `

${t('projects.deleteLosesEvidence', {
                              skills: losing.map(id => getSkillLabel(id, language, skills)).join(t('app.listSeparator')),
                            })}`
                          : '';
                        if (window.confirm(`${t('app.deleteNamedConfirm', {title: project.title})}${warning}`)) {
                          void deleteProject(project.id);
                        }
                      }}
                    >
                      {t('削除')}
                    </button>
                  </div>
                </div>
                <p className="text-pre">{project.description}</p>
                <SkillBadges
                  skillIds={project.skillIds}
                  evidencedSet={new Set(isEvidence ? project.skillIds : [])}
                />
                {project.skillIds.length > 0 && (
                  <p className={`tiny ${isEvidence ? 'muted' : 'missing-list'}`}>
                    {t(isEvidence ? 'portfolio.isEvidence' : 'portfolio.notEvidenceYet')}
                  </p>
                )}
                {missing.length ? (
                  <p className="missing-list">
                    {t('portfolio.missingFields')}
                    {t('app.colon')}
                    {missing.map(key => t(key)).join(t('app.listSeparator'))}{' '}
                    <Link to={`/projects?edit=${encodeURIComponent(project.id)}`}>{t('portfolio.completeProject')}</Link>
                  </p>
                ) : (
                  <p className="tiny muted">{t('portfolio.projectComplete')}</p>
                )}
              </div>
            );
          })
        ) : (
          <div className="empty">
            <p>{t('まだプロジェクトがありません。')}</p>
            <ButtonLink to="/projects?new=1" primary>
              {t('最初のプロジェクトを登録')}
            </ButtonLink>
          </div>
        )}
      </section>

      <section className="panel">
        <h2>
          {t('portfolio.achievementsTitle')}{t('app.countSuffix', {count: achievements.length})}
        </h2>
        {achievements.length ? (
          achievements.map(ach => (
            <div className="project-row" key={ach.id}>
              <div className="project-row-head">
                <div>
                  <h3>{ach.title}</h3>
                  <span className="muted tiny">
                    {t(categoryKey(ach.category))}
                    {ach.issuer ? ` · ${ach.issuer}` : ''}
                    {ach.achievedAt ? (
                      <>
                        {' · '}
                        <MonthOrDate value={ach.achievedAt} />
                      </>
                    ) : null}
                  </span>
                </div>
                <div className="btn-group">
                  <ButtonLink to={`/projects?editAchievement=${encodeURIComponent(ach.id)}`}>{t('編集')}</ButtonLink>
                  <button
                    className="btn danger small"
                    type="button"
                    onClick={() => {
                      if (window.confirm(t('app.deleteNamedConfirm', {title: ach.title}))) {
                        void deleteAchievement(ach.id);
                      }
                    }}
                  >
                    {t('削除')}
                  </button>
                </div>
              </div>
              {ach.description && <p className="text-pre">{ach.description}</p>}
              <SkillBadges skillIds={ach.skillIds} evidencedSet={evidencedSet} />
            </div>
          ))
        ) : (
          <div className="empty">
            <p className="tiny muted">{t('未入力')}</p>
            <ButtonLink to="/projects?newAchievement=1">{t('portfolio.addAchievement')}</ButtonLink>
          </div>
        )}
      </section>
    </>
  );
}

function ProjectForm({project, preselectSkill}: {project?: ProjectModel; preselectSkill: string}) {
  const {t, language, skills, saveProject, setNotice} = useApp();
  const navigate = useNavigate();
  const sectionRef = useRef<HTMLElement>(null);
  const [title, setTitle] = useState(project?.title || '');
  const [summary, setSummary] = useState(project?.summary || '');
  const [description, setDescription] = useState(project?.description || '');
  const [role, setRole] = useState(project?.role || '');
  const [teamSize, setTeamSize] = useState(String(project?.teamSize || 1));
  const [periodLabel, setPeriodLabel] = useState(project?.periodLabel || '');
  const [personalContribution, setPersonalContribution] = useState(project?.personalContribution || '');
  const [impactOrOutcome, setImpactOrOutcome] = useState(project?.impactOrOutcome || '');
  const [technologies, setTechnologies] = useState(project?.technologies || '');
  const [githubUrl, setGithubUrl] = useState(project?.githubUrl || '');
  const [demoUrl, setDemoUrl] = useState(project?.demoUrl || '');
  const [videoUrl, setVideoUrl] = useState(project?.videoUrl || '');
  const [coverImageUrl, setCoverImageUrl] = useState(project?.coverImageUrl || '');
  const [galleryUrls, setGalleryUrls] = useState<string[]>(project?.galleryUrls || []);
  // MVP修正方針 F1 ⑤: links to files (slides, documents); no upload in the MVP (DEC-009).
  const [attachments, setAttachments] = useState<ProjectAttachment[]>(project?.attachments || []);
  const [isFeatured, setIsFeatured] = useState(project?.isFeatured ?? false);
  // "Add evidence for skill X" links open a new project with that skill preselected (#82).
  const [skillIds, setSkillIds] = useState<string[]>(
    project?.skillIds ||
      (preselectSkill && skills.some(sk => sk.id === preselectSkill) ? [preselectSkill] : []),
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    sectionRef.current?.scrollIntoView?.({block: 'start'});
  }, []);

  function toggleSkill(skillId: string) {
    setSkillIds(prev => (prev.includes(skillId) ? prev.filter(id => id !== skillId) : [...prev, skillId]));
  }

  function updateGallery(index: number, value: string) {
    setGalleryUrls(prev => prev.map((url, i) => (i === index ? value : url)));
  }

  function updateAttachment(index: number, patch: Partial<ProjectAttachment>) {
    setAttachments(prev => prev.map((item, i) => (i === index ? {...item, ...patch} : item)));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    if (!title.trim() || !description.trim() || !role.trim()) {
      setNotice('errors.required_fields', 'error');
      return;
    }
    const gallery = galleryUrls.map(url => url.trim()).filter(Boolean);
    if (!isValidGallery(gallery)) {
      setNotice('errors.gallery_invalid', 'error');
      return;
    }
    let cleanAttachments: ProjectAttachment[];
    try {
      cleanAttachments = normalizeProjectAttachments(attachments);
    } catch {
      setNotice('errors.attachments_invalid', 'error');
      return;
    }
    setSaving(true);
    try {
      const ok = await saveProject(
        {
          title: title.trim(),
          summary: summary.trim(),
          description: description.trim(),
          role: role.trim(),
          teamSize: Math.min(TEAM_SIZE_MAX, Math.max(1, Math.round(Number(teamSize)) || 1)),
          periodLabel: periodLabel.trim(),
          personalContribution: personalContribution.trim(),
          impactOrOutcome: impactOrOutcome.trim(),
          technologies: technologies.trim(),
          githubUrl: githubUrl.trim(),
          demoUrl: demoUrl.trim(),
          videoUrl: videoUrl.trim(),
          coverImageUrl: coverImageUrl.trim(),
          galleryUrls: gallery,
          attachments: cleanAttachments,
          isFeatured,
          skillIds,
        },
        project?.id,
      );
      if (ok) navigate('/projects');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="panel" ref={sectionRef}>
      <h2>{t(project ? 'プロジェクト編集' : '新しいプロジェクト')}</h2>
      <form className="form-grid" onSubmit={submit} noValidate>
        <Field name="title" label="プロジェクト名 *" value={title} onChange={setTitle} required full maxLength={150} />
        <Field name="summary" label="portfolio.summary" value={summary} onChange={setSummary} full maxLength={240} />
        <Field
          name="description"
          label="内容・成果 *"
          value={description}
          onChange={setDescription}
          required
          multiline
          full
          maxLength={2000}
          placeholder="何を作りましたか。どんな問題を解決しましたか。"
        />
        <Field
          name="role"
          label="自分の役割 *"
          value={role}
          onChange={setRole}
          required
          maxLength={200}
          placeholder="例：UI設計、API開発"
        />
        <Field
          name="periodLabel"
          label="portfolio.period"
          value={periodLabel}
          onChange={setPeriodLabel}
          maxLength={80}
          placeholder="2026-09 〜 2026-11"
        />
        <Field
          name="teamSize"
          label="portfolio.teamSize"
          type="number"
          value={teamSize}
          onChange={setTeamSize}
          min={1}
          max={TEAM_SIZE_MAX}
          step={1}
        />
        <div className="field">
          <label htmlFor="project-featured">{t('portfolio.featured')}</label>
          <label className="chip-toggle" style={{width: 'fit-content'}}>
            <input
              id="project-featured"
              type="checkbox"
              checked={isFeatured}
              onChange={e => setIsFeatured(e.target.checked)}
            />
            {t('portfolio.featured')}
          </label>
        </div>
        <p className="help grid-full">{t('portfolio.evidenceRuleHelp')}</p>
        <Field
          name="personalContribution"
          label="portfolio.contribution"
          value={personalContribution}
          onChange={setPersonalContribution}
          multiline
          full
          maxLength={1000}
        />
        <Field
          name="impactOrOutcome"
          label="portfolio.outcome"
          value={impactOrOutcome}
          onChange={setImpactOrOutcome}
          multiline
          full
          maxLength={1000}
        />
        <Field
          name="technologies"
          label="portfolio.technologies"
          value={technologies}
          onChange={setTechnologies}
          full
          maxLength={PROJECT_TECHNOLOGIES_MAX_LENGTH}
          placeholder="portfolio.technologiesPlaceholder"
        />

        <div className="field full">
          <label>{t('portfolio.linkedSkills')}</label>
          <div className="chip-grid">
            {skills.map(sk => {
              const selected = skillIds.includes(sk.id);
              return (
                <button
                  key={sk.id}
                  type="button"
                  aria-pressed={selected}
                  className={`chip-toggle${selected ? ' selected' : ''}`}
                  onClick={() => toggleSkill(sk.id)}
                >
                  {language === 'vi' ? sk.labelVi : sk.labelJa}
                </button>
              );
            })}
          </div>
        </div>

        <Field
          name="github"
          label="GitHub URL"
          value={githubUrl}
          onChange={setGithubUrl}
          type="url"
          placeholder="https://..."
        />
        <Field
          name="demo"
          label="portfolio.demoUrl"
          value={demoUrl}
          onChange={setDemoUrl}
          type="url"
          placeholder="https://..."
        />
        <Field
          name="video"
          label="動画・紹介資料 URL"
          value={videoUrl}
          onChange={setVideoUrl}
          type="url"
          placeholder="https://..."
        />
        <div className="field">
          <Field
            name="coverImage"
            label="portfolio.coverImage"
            value={coverImageUrl}
            onChange={setCoverImageUrl}
            type="url"
            placeholder="https://..."
          />
          <SafeCoverPreview url={coverImageUrl} alt={title || t('portfolio.coverImage')} />
        </div>

        <fieldset className="field full gallery-fieldset">
          <legend>{t('portfolio.gallery')}</legend>
          <p className="help">{t('portfolio.galleryHelp')}</p>
          <div className="gallery-editor">
            {galleryUrls.map((url, index) => (
              <div className="gallery-editor-row" key={index}>
                <input
                  type="url"
                  value={url}
                  maxLength={GALLERY_URL_MAX_LENGTH}
                  placeholder="https://..."
                  aria-label={t('portfolio.imageN', {n: index + 1})}
                  onChange={e => updateGallery(index, e.target.value)}
                />
                <button
                  type="button"
                  className="btn danger small"
                  aria-label={t('portfolio.galleryRemove', {n: index + 1})}
                  onClick={() => setGalleryUrls(prev => prev.filter((_, i) => i !== index))}
                >
                  {t('削除')}
                </button>
                <SafeCoverPreview url={url} alt={t('portfolio.imageN', {n: index + 1})} />
              </div>
            ))}
          </div>
          <div className="button-row" style={{marginTop: '8px'}}>
            <button
              type="button"
              className="btn small"
              disabled={galleryUrls.length >= GALLERY_MAX_ITEMS}
              onClick={() => setGalleryUrls(prev => [...prev, ''])}
            >
              + {t('portfolio.galleryAdd')}{t('app.progressSuffix', {count: galleryUrls.length, max: GALLERY_MAX_ITEMS})}
            </button>
          </div>
        </fieldset>

        <fieldset className="field full gallery-fieldset">
          <legend>{t('portfolio.attachments')}</legend>
          <p className="help">{t('portfolio.attachmentsHelp')}</p>
          <div className="gallery-editor">
            {attachments.map((item, index) => (
              <div className="attachment-editor-row" key={index}>
                <input
                  type="text"
                  value={item.title}
                  maxLength={ATTACHMENT_TITLE_MAX_LENGTH}
                  placeholder={t('portfolio.attachmentTitlePlaceholder')}
                  aria-label={t('portfolio.attachmentTitleN', {n: index + 1})}
                  onChange={e => updateAttachment(index, {title: e.target.value})}
                />
                <input
                  type="url"
                  value={item.url}
                  maxLength={ATTACHMENT_URL_MAX_LENGTH}
                  placeholder="https://..."
                  aria-label={t('portfolio.attachmentUrlN', {n: index + 1})}
                  onChange={e => updateAttachment(index, {url: e.target.value})}
                />
                <button
                  type="button"
                  className="btn danger small"
                  aria-label={t('portfolio.attachmentRemove', {n: index + 1})}
                  onClick={() => setAttachments(prev => prev.filter((_, i) => i !== index))}
                >
                  {t('削除')}
                </button>
              </div>
            ))}
          </div>
          <div className="button-row" style={{marginTop: '8px'}}>
            <button
              type="button"
              className="btn small"
              disabled={attachments.length >= PROJECT_ATTACHMENTS_MAX}
              onClick={() => setAttachments(prev => [...prev, {title: '', url: ''}])}
            >
              + {t('portfolio.attachmentAdd')}{t('app.progressSuffix', {count: attachments.length, max: PROJECT_ATTACHMENTS_MAX})}
            </button>
          </div>
        </fieldset>

        <div className="field full">
          <div className="form-actions">
            <button className="btn primary" type="submit" disabled={saving}>
              {t(saving ? 'app.saving' : '保存する')}
            </button>
            <ButtonLink to="/projects">{t('キャンセル')}</ButtonLink>
          </div>
        </div>
      </form>
    </section>
  );
}

function AchievementForm({achievement}: {achievement?: AchievementModel}) {
  const {t, language, skills, saveAchievement, setNotice} = useApp();
  const navigate = useNavigate();
  const [title, setTitle] = useState(achievement?.title || '');
  const [category, setCategory] = useState<DbAchievementCategory>(achievement?.category || 'award');
  const [issuer, setIssuer] = useState(achievement?.issuer || '');
  const [achievedAt, setAchievedAt] = useState(achievement?.achievedAt || '');
  const [description, setDescription] = useState(achievement?.description || '');
  const [evidenceUrl, setEvidenceUrl] = useState(achievement?.evidenceUrl || '');
  const [skillIds, setSkillIds] = useState<string[]>(achievement?.skillIds || []);
  const [saving, setSaving] = useState(false);

  function toggleSkill(skillId: string) {
    setSkillIds(prev => (prev.includes(skillId) ? prev.filter(id => id !== skillId) : [...prev, skillId]));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    if (!title.trim()) {
      setNotice('errors.required_fields', 'error');
      return;
    }
    setSaving(true);
    try {
      const ok = await saveAchievement(
        {
          title: title.trim(),
          category,
          issuer: issuer.trim(),
          achievedAt: achievedAt.trim(),
          description: description.trim(),
          evidenceUrl: evidenceUrl.trim(),
          skillIds,
        },
        achievement?.id,
      );
      if (ok) navigate('/projects');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="panel">
      <h2>{t(achievement ? 'portfolio.editAchievement' : 'portfolio.addAchievement')}</h2>
      <form className="form-grid" onSubmit={submit} noValidate>
        <Field name="achTitle" label="タイトル *" value={title} onChange={setTitle} required full maxLength={150} />
        <div className="field">
          <label htmlFor="ach-category">{t('portfolio.achievementCategory')}</label>
          <select id="ach-category" value={category} onChange={e => setCategory(e.target.value as DbAchievementCategory)}>
            <option value="award">{t('portfolio.catAward')}</option>
            <option value="certification">{t('portfolio.catCertification')}</option>
            <option value="hackathon">{t('portfolio.catHackathon')}</option>
            <option value="coursework">{t('portfolio.catCoursework')}</option>
            <option value="activity">{t('portfolio.catActivity')}</option>
          </select>
        </div>
        <Field name="issuer" label="portfolio.issuer" value={issuer} onChange={setIssuer} maxLength={120} />
        <Field
          name="achievedAt"
          label="portfolio.achievedAt"
          value={achievedAt}
          onChange={setAchievedAt}
          placeholder="2026-10"
          maxLength={40}
        />
        <Field
          name="evidenceUrl"
          label="portfolio.evidenceUrl"
          type="url"
          value={evidenceUrl}
          onChange={setEvidenceUrl}
          placeholder="https://..."
        />
        <Field
          name="achDesc"
          label="説明"
          value={description}
          onChange={setDescription}
          multiline
          full
          maxLength={1000}
        />
        <div className="field full">
          <label>{t('portfolio.achievementSkills')}</label>
          <div className="chip-grid">
            {skills.map(sk => {
              const selected = skillIds.includes(sk.id);
              return (
                <button
                  key={sk.id}
                  type="button"
                  aria-pressed={selected}
                  className={`chip-toggle${selected ? ' selected' : ''}`}
                  onClick={() => toggleSkill(sk.id)}
                >
                  {language === 'vi' ? sk.labelVi : sk.labelJa}
                </button>
              );
            })}
          </div>
        </div>
        <div className="field full">
          <div className="form-actions">
            <button className="btn primary" type="submit" disabled={saving}>
              {t(saving ? 'app.saving' : '保存する')}
            </button>
            <ButtonLink to="/projects">{t('キャンセル')}</ButtonLink>
          </div>
        </div>
      </form>
    </section>
  );
}
