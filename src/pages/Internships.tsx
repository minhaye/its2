import {useEffect, useMemo, useRef, useState, type FormEvent} from 'react';
import {Link, useLocation, useNavigate, useParams} from 'react-router-dom';
import MatchBreakdown from '../components/MatchBreakdown';
import {
  Avatar,
  ButtonLink,
  DateOnly,
  DeadlineBadge,
  ExpandableText,
  ExternalLink,
  FieldError,
  Heading,
  NotFound,
  ScheduleDateTime,
  ScoreRing,
  SelectionFlow,
  SkillBadges,
  Status,
} from '../components/ui';
import {
  DEFAULT_INTERNSHIP_FILTERS,
  filterAndSortInternships,
  filtersFromSearchParams,
  filtersToSearchParams,
  type InternshipFilterCriteria,
} from '../features/internships/filters';
import {formatDesiredSalary, formatSalary, isValidSalaryAmount} from '../features/internships/salary';
import {computeMatch, isDeadlinePassed, isListingOpen} from '../features/matching/engine';
import type {InternshipModel} from '../features/types';
import {
  DURATION_OPTIONS,
  EXPERIENCE_OPTIONS,
  INDUSTRY_OPTIONS,
  LOCATION_OPTIONS,
  getDurationLabel,
  getCompanySizeLabel,
  getExperienceLabel,
  getIndustryLabel,
  getLocationLabel,
  groupBySkillCategory,
} from '../features/skills/catalog';
import Icon from '../components/Icon';
import {useUrlFilterState} from '../lib/urlState';
import {useApp} from '../state/AppContext';

const defaultFilters: InternshipFilterCriteria = DEFAULT_INTERNSHIP_FILTERS;

/** Bookmark button with a per-button pending state (prevents double submits). */
function BookmarkButton({internshipId, isSaved, small = false}: {internshipId: string; isSaved: boolean; small?: boolean}) {
  const {toggleSavedInternship, t} = useApp();
  const [pending, setPending] = useState(false);
  return (
    <button
      type="button"
      className={`btn${small ? ' small' : ''}${isSaved ? ' bookmarked' : ''}`}
      aria-pressed={isSaved}
      disabled={pending}
      onClick={() => {
        setPending(true);
        void toggleSavedInternship(internshipId).finally(() => setPending(false));
      }}
    >
      <Icon name="bookmark" size={16} className={isSaved ? 'icon-filled' : undefined} />
      <span>{t(isSaved ? 'search.savedBookmark' : 'search.saveBookmark')}</span>
    </button>
  );
}

function hoursLabel(internship: InternshipModel, t: (k: string, p?: Record<string, string | number>) => string) {
  if (internship.weeklyHoursMin != null && internship.weeklyHoursMax != null) {
    return t('common.hoursPerWeek', {min: internship.weeklyHoursMin, max: internship.weeklyHoursMax});
  }
  const single = internship.weeklyHoursMin ?? internship.weeklyHoursMax;
  return single != null ? t('common.hoursPerWeekSingle', {n: single}) : '';
}

export function InternshipsSearch() {
  const {
    user,
    language,
    skills,
    studentBundle,
    companies,
    internships,
    savedInternshipIds,
    applications,
    toggleSavedInternship,
    t,
  } = useApp();

  // Filters are mirrored to the URL so they survive opening a detail page and coming back (#6).
  // They live in React state: a search box bound to the URL loses keystrokes and IME input.
  const [filters, setFilters] = useUrlFilterState(filtersFromSearchParams, filtersToSearchParams);
  const companyMap = useMemo(() => new Map(companies.map(c => [c.id, c])), [companies]);
  const savedSet = useMemo(() => new Set(savedInternshipIds), [savedInternshipIds]);
  const appliedMap = useMemo(
    () => new Map(applications.map(a => [a.internshipId, a])),
    [applications],
  );

  const enriched = useMemo(() => {
    return internships
      .filter(i => isListingOpen(i))
      .map(internship => {
        const company = companyMap.get(internship.companyId);
        const match =
          user?.role === 'student' && studentBundle
            ? computeMatch({
                student: studentBundle.profile,
                studentSkills: studentBundle.skills,
                projects: studentBundle.projects,
                achievements: studentBundle.achievements,
                internship,
              })
            : undefined;
        return {
          internship,
          company,
          match,
          isSaved: savedSet.has(internship.id),
        };
      });
  }, [companyMap, internships, savedSet, studentBundle, user]);

  const desiredSalary = user?.role === 'student' ? studentBundle?.profile : undefined;
  const hasDesiredSalary = isValidSalaryAmount(desiredSalary?.desiredSalaryMin);
  const results = useMemo(
    () => filterAndSortInternships(enriched, filters, skills, undefined, desiredSalary),
    [enriched, filters, skills, desiredSalary],
  );
  // MVP修正方針 F2 ④: skill filter options, grouped like the profile skill picker.
  const skillSections = useMemo(() => groupBySkillCategory(skills, s => s.category), [skills]);

  // Saved listings that are closed/draft/expired cannot appear in search; list them separately so they can be unsaved (#3).
  const savedUnavailable = useMemo(
    () =>
      savedInternshipIds
        .map(id => internships.find(i => i.id === id))
        .filter((item): item is InternshipModel => Boolean(item) && !isListingOpen(item!)),
    [internships, savedInternshipIds],
  );
  const savedMissingIds = useMemo(
    () => savedInternshipIds.filter(id => !internships.some(i => i.id === id)),
    [internships, savedInternshipIds],
  );
  const listQuery = filtersToSearchParams(filters).toString();

  return (
    <>
      <Heading title="search.title" description="search.subtitle">
        <ButtonLink to="/companies">{t('nav.sCompanies')}</ButtonLink>
      </Heading>

      <section className="panel">
        <div className="filter-panel">
          <div className="field">
            <label htmlFor="search-keyword">{t('search.keyword')}</label>
            <input
              id="search-keyword"
              type="search"
              value={filters.query}
              onChange={e => setFilters(prev => ({...prev, query: e.target.value}))}
              placeholder="React, Python, Sakura..."
            />
          </div>
          <div className="field">
            <label htmlFor="filter-industry">{t('company.industry')}</label>
            <select
              id="filter-industry"
              value={filters.industry}
              onChange={e => setFilters(prev => ({...prev, industry: e.target.value}))}
            >
              <option value="">{t('search.allIndustries')}</option>
              {INDUSTRY_OPTIONS.map(opt => (
                <option key={opt.value} value={opt.value}>
                  {language === 'vi' ? opt.labelVi : opt.labelJa}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="filter-location">{t('company.location')}</label>
            <select
              id="filter-location"
              value={filters.location}
              onChange={e => setFilters(prev => ({...prev, location: e.target.value}))}
            >
              <option value="">{t('search.allLocations')}</option>
              {LOCATION_OPTIONS.map(opt => (
                <option key={opt.value} value={opt.value}>
                  {language === 'vi' ? opt.labelVi : opt.labelJa}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="filter-mode">{t('company.workMode')}</label>
            <select
              id="filter-mode"
              value={filters.workMode}
              onChange={e => setFilters(prev => ({...prev, workMode: e.target.value}))}
            >
              <option value="">{t('search.allModes')}</option>
              <option value="online">{t('オンライン')}</option>
              <option value="hybrid">{t('オンライン＋対面')}</option>
              <option value="offline">{t('対面')}</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="filter-duration">{t('company.duration')}</label>
            <select
              id="filter-duration"
              value={filters.duration}
              onChange={e => setFilters(prev => ({...prev, duration: e.target.value}))}
            >
              <option value="">{t('search.allDurations')}</option>
              {DURATION_OPTIONS.map(opt => (
                <option key={opt.value} value={opt.value}>
                  {language === 'vi' ? opt.labelVi : opt.labelJa}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="filter-skill">{t('search.skill')}</label>
            <select
              id="filter-skill"
              value={filters.skillId}
              onChange={e => setFilters(prev => ({...prev, skillId: e.target.value}))}
            >
              <option value="">{t('search.allSkills')}</option>
              {skillSections.flatMap(section =>
                section.categories.map(category => (
                  <optgroup key={category.category} label={t(`skills.category.${category.category}`)}>
                    {category.items.map(skill => (
                      <option key={skill.id} value={skill.id}>
                        {language === 'vi' ? skill.labelVi : skill.labelJa}
                      </option>
                    ))}
                  </optgroup>
                )),
              )}
            </select>
          </div>
          <div className="field">
            <label htmlFor="filter-salary">{t('salary.label')}</label>
            <select
              id="filter-salary"
              value={filters.salary === 'desired' && !hasDesiredSalary ? '' : filters.salary}
              aria-describedby="filter-salary-hint"
              onChange={e =>
                setFilters(prev => ({...prev, salary: e.target.value as InternshipFilterCriteria['salary']}))
              }
            >
              <option value="">{t('search.salaryAny')}</option>
              <option value="paid">{t('search.salaryPaid')}</option>
              {user?.role === 'student' && (
                <option value="desired" disabled={!hasDesiredSalary}>
                  {hasDesiredSalary
                    ? t('search.salaryDesired', {amount: formatDesiredSalary(desiredSalary!, language, t)})
                    : t('search.salaryDesiredUnset')}
                </option>
              )}
            </select>
            <span className="tiny muted field-hint" id="filter-salary-hint">
              {user?.role === 'student' && !hasDesiredSalary ? (
                <>
                  {t('search.salaryDesiredHint')} <Link to="/profile">{t('search.salaryDesiredLink')}</Link>
                </>
              ) : (
                t('search.salaryNote')
              )}
            </span>
          </div>
          <div className="field">
            <label htmlFor="filter-exp">{t('company.experienceReq')}</label>
            <select
              id="filter-exp"
              value={filters.experienceRequirement}
              onChange={e => setFilters(prev => ({...prev, experienceRequirement: e.target.value}))}
            >
              <option value="">{t('search.allExp')}</option>
              {EXPERIENCE_OPTIONS.map(opt => (
                <option key={opt.value} value={opt.value}>
                  {language === 'vi' ? opt.labelVi : opt.labelJa}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="filter-meta-row">
          <div className="button-row">
            <label className="chip-toggle">
              <input
                type="checkbox"
                checked={filters.onlySaved}
                onChange={e => setFilters(prev => ({...prev, onlySaved: e.target.checked}))}
              />
              {t('search.onlySaved')}
            </label>
            <select
              aria-label={t('search.sortBy')}
              value={filters.sortBy}
              onChange={e =>
                setFilters(prev => ({
                  ...prev,
                  sortBy: e.target.value as InternshipFilterCriteria['sortBy'],
                }))
              }
            >
              <option value="match">{t('search.sortMatch')}</option>
              <option value="newest">{t('search.sortNewest')}</option>
              <option value="deadline">{t('search.sortDeadline')}</option>
            </select>
            <button
              type="button"
              className="btn small"
              onClick={() => setFilters(defaultFilters)}
            >
              {t('search.resetFilters')}
            </button>
          </div>
          <strong className="tiny">
            {t('search.resultsCount', {count: results.length})}
          </strong>
        </div>
        <p className="tiny muted">{t('search.openOnlyNote')}</p>
      </section>

      {filters.onlySaved && (savedUnavailable.length > 0 || savedMissingIds.length > 0) && (
        <section className="panel">
          <h2>{t('search.savedClosed')}</h2>
          <p className="tiny muted">{t('search.savedClosedDesc')}</p>
          {savedUnavailable.map(item => (
            <div className="project-row" key={item.id}>
              <div className="project-row-head">
                <div>
                  <h3>
                    <Link to={`/internships/${encodeURIComponent(item.id)}`}>{item.title}</Link>
                  </h3>
                  <span className="tiny muted">{companyMap.get(item.companyId)?.name || '—'}</span>
                </div>
                <div className="button-row">
                  <DeadlineBadge deadline={item.applicationDeadline} status={item.status} />
                  <button type="button" className="btn small" onClick={() => void toggleSavedInternship(item.id)}>
                    {t('search.removeBookmark')}
                  </button>
                </div>
              </div>
            </div>
          ))}
          {savedMissingIds.map(id => (
            <div className="project-row" key={id}>
              <div className="project-row-head">
                <span className="muted">{t('applications.unavailableListing')}</span>
                <button type="button" className="btn small" onClick={() => void toggleSavedInternship(id)}>
                  {t('search.removeBookmark')}
                </button>
              </div>
            </div>
          ))}
        </section>
      )}

      {results.length ? (
        <div className="cards-grid">
          {results.map(({internship, company, match, isSaved}) => {
            const existingApp = appliedMap.get(internship.id);
            const requiredSet = new Set(
              internship.skills.filter(s => s.importance === 'required').map(s => s.skillId),
            );
            return (
              <article className="card-item" key={internship.id}>
                <div className="card-item-head">
                  <div>
                    <h3>
                      <Link
                        to={`/internships/${encodeURIComponent(internship.id)}`}
                        state={{fromSearch: listQuery}}
                      >
                        {internship.title}
                      </Link>
                    </h3>
                    <span className="tiny muted">
                      {company ? (
                        <Link to={`/companies/${encodeURIComponent(company.id)}`}>{company.name}</Link>
                      ) : (
                        '—'
                      )}{' '}
                      · {getIndustryLabel(internship.industry, language)}
                    </span>
                  </div>
                  <div className="card-head-side">
                    {match && <ScoreRing score={match.score} label={t('matching.scoreLabel')} />}
                    {existingApp && (
                      <Status value={existingApp.status} context="application" interviewAt={existingApp.interviewAt} />
                    )}
                  </div>
                </div>
                <p className="card-salary">
                  <span className="muted">
                    {t('salary.label')}
                    {t('app.colon')}
                  </span>
                  <strong>{formatSalary(internship, language, t)}</strong>
                </p>
                {internship.allowanceInfo && (
                  <p className="card-allowance tiny muted">
                    {t('company.allowance')}
                    {t('app.colon')}
                    {internship.allowanceInfo}
                  </p>
                )}
                <ExpandableText text={internship.description} />
                <SkillBadges
                  skillIds={internship.skills.map(s => s.skillId)}
                  requiredSet={requiredSet}
                />
                <div className="tiny muted">
                  {t(
                    internship.workMode === 'online'
                      ? 'オンライン'
                      : internship.workMode === 'offline'
                        ? '対面'
                        : 'オンライン＋対面',
                  )}{' '}
                  · {getLocationLabel(internship.location, language)} ·{' '}
                  {getDurationLabel(internship.duration, language)} ·{' '}
                  {getExperienceLabel(internship.experienceRequirement, language)}
                </div>
                <div className="tiny muted heading-badges">
                  <span>
                    {t('company.deadline')}
                    {t('app.colon')}
                    <DateOnly value={internship.applicationDeadline} />
                  </span>
                  <DeadlineBadge deadline={internship.applicationDeadline} />
                </div>
                <div className="button-row">
                  <ButtonLink to={`/internships/${encodeURIComponent(internship.id)}`} primary small>
                    {t('詳細を見る')}
                  </ButtonLink>
                  {user?.role === 'student' && (
                    <BookmarkButton internshipId={internship.id} isSaved={isSaved} small />
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="empty">
          <p>{t('search.emptyTitle')}</p>
          <button type="button" className="btn" onClick={() => setFilters(defaultFilters)}>
            {t('search.resetFilters')}
          </button>
        </div>
      )}
    </>
  );
}

export function InternshipDetail() {
  const {id} = useParams();
  const {
    user,
    language,
    studentBundle,
    companies,
    internships,
    savedInternshipIds,
    applications,
    createApplication,
    ensureConversation,
    t,
  } = useApp();
  const location = useLocation();
  const navigate = useNavigate();

  const internship = internships.find(item => item.id === id);
  const [selectedProjects, setSelectedProjects] = useState<string[]>([]);
  const [coverMessage, setCoverMessage] = useState('');
  const [coverError, setCoverError] = useState(false);
  const coverInput = useRef<HTMLTextAreaElement>(null);
  const [submitting, setSubmitting] = useState(false);

  // "#apply" links (from next actions) scroll to the application section once it exists.
  useEffect(() => {
    if (location.hash === '#apply' && internship) {
      document.getElementById('apply')?.scrollIntoView?.({block: 'start'});
    }
  }, [location.hash, internship]);

  if (!internship) {
    return (
      <NotFound
        message="募集が見つかりません。"
        to={user?.role === 'company' ? '/company/internships' : '/internships'}
      />
    );
  }

  const company = companies.find(c => c.id === internship.companyId);
  const isSaved = savedInternshipIds.includes(internship.id);
  const isPublished = internship.status === 'published';
  const deadlinePassed = isDeadlinePassed(internship);
  const backSearch = (location.state as {fromSearch?: string} | null)?.fromSearch;
  const backTo =
    user?.role === 'company' ? '/company/internships' : `/internships${backSearch ? `?${backSearch}` : ''}`;
  const existingApp = applications.find(a => a.internshipId === internship.id);
  const requiredSet = new Set(
    internship.skills.filter(s => s.importance === 'required').map(s => s.skillId),
  );

  const match =
    user?.role === 'student' && studentBundle
      ? computeMatch({
          student: studentBundle.profile,
          studentSkills: studentBundle.skills,
          projects: studentBundle.projects,
          achievements: studentBundle.achievements,
          internship,
        })
      : null;

  function toggleProjectSelection(projectId: string) {
    setSelectedProjects(prev =>
      prev.includes(projectId) ? prev.filter(item => item !== projectId) : [...prev, projectId],
    );
  }

  async function submitApplication(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;
    if (!coverMessage.trim()) {
      setCoverError(true);
      coverInput.current?.focus();
      return;
    }
    setSubmitting(true);
    try {
      const ok = await createApplication({
        internshipId: internship!.id,
        selectedProjectIds: selectedProjects,
        coverMessage: coverMessage.trim(),
      });
      if (ok) {
        setCoverMessage('');
        // MVP修正方針 F4 ②: after applying, go straight to the conversation with the company. If it
        // cannot be opened, the page shows the application status and the chat button instead.
        const conv = user ? await ensureConversation(user.id, internship!.companyId, internship!.id) : null;
        if (conv) navigate(`/messages?thread=${encodeURIComponent(conv.id)}`);
      }
    } finally {
      setSubmitting(false);
    }
  }

  const modes = {online: 'オンライン', offline: '対面', hybrid: 'オンライン＋対面'};

  return (
    <>
      <Heading rawTitle={internship.title} rawDescription={company?.name || ''}>
        <div className="btn-group">
          {user?.role === 'student' && (isSaved || isPublished) && (
            <BookmarkButton internshipId={internship.id} isSaved={isSaved} />
          )}
          <ButtonLink to={backTo}>{t('一覧に戻る')}</ButtonLink>
        </div>
      </Heading>

      <section className="panel">
        <div className="project-row-head">
          <h2>{t('募集情報')}</h2>
          <div className="heading-badges">
            <Status value={internship.status} context="listing" />
            {isPublished && <DeadlineBadge deadline={internship.applicationDeadline} />}
          </div>
        </div>
        <dl className="kv">
          <dt>{t('仕事内容')}</dt>
          <dd className="text-pre">{internship.description}</dd>
          {internship.responsibilities && (
            <>
              <dt>{t('company.responsibilities')}</dt>
              <dd className="text-pre">{internship.responsibilities}</dd>
            </>
          )}
          <dt>{t('internship.requiredSkills')}</dt>
          <dd>
            <SkillBadges
              skillIds={internship.skills.map(s => s.skillId)}
              requiredSet={requiredSet}
            />
          </dd>
          <dt>{t('評価基準')}</dt>
          <dd className="text-pre">{internship.evaluationCriteria || t('common.undisclosed')}</dd>
          <dt>{t('company.experienceReq')}</dt>
          <dd>{getExperienceLabel(internship.experienceRequirement, language)}</dd>
          <dt>{t('company.workMode')}</dt>
          <dd>
            {t(modes[internship.workMode])} · {getLocationLabel(internship.location, language)}
          </dd>
          <dt>{t('company.duration')}</dt>
          <dd>
            {getDurationLabel(internship.duration, language)}
            {hoursLabel(internship, t) ? t('app.parenthetical', {text: hoursLabel(internship, t)}) : ''}
            {internship.scheduleNotes ? ` · ${internship.scheduleNotes}` : ''}
          </dd>
          <dt>{t('salary.label')}</dt>
          <dd>
            <strong>{formatSalary(internship, language, t)}</strong>
          </dd>
          <dt>{t('company.allowance')}</dt>
          <dd className="text-pre">{internship.allowanceInfo || t('common.undisclosed')}</dd>
          <dt>{t('company.benefits')}</dt>
          <dd className="text-pre">{internship.benefits || t('common.undisclosed')}</dd>
          <dt>{t('company.deadline')}</dt>
          <dd>
            <DateOnly value={internship.applicationDeadline} />
            {internship.applicationDeadline && <span className="tiny muted">{t('time.deadlineZone')}</span>}
          </dd>
          {internship.workMode !== 'online' && internship.presentationLocation && (
            <>
              <dt>{t('対面発表')}</dt>
              <dd>
                <ScheduleDateTime value={internship.presentationDate} />
                <br />
                {internship.presentationLocation}
              </dd>
            </>
          )}
        </dl>
      </section>

      {company && (
        <section className="panel">
          <div className="card-title-logo" style={{marginBottom: '14px'}}>
            <Avatar url={company.logoUrl} name={company.name} className="avatar logo-sm" />
            <h2 style={{margin: 0}}>
              {user?.role === 'student' ? (
                <Link to={`/companies/${encodeURIComponent(company.id)}`}>{company.name}</Link>
              ) : (
                company.name
              )}
            </h2>
          </div>
          <dl className="kv">
            <dt>{t('company.industry')}</dt>
            <dd>{getIndustryLabel(company.industry, language)}</dd>
            <dt>{t('company.location')}</dt>
            <dd>{getLocationLabel(company.location, language)}</dd>
            {company.address && (
              <>
                <dt>{t('company.address')}</dt>
                <dd>{company.address}</dd>
              </>
            )}
            <dt>{t('company.sizeBand')}</dt>
            <dd>{company.sizeBand ? getCompanySizeLabel(company.sizeBand, language) : t('common.undisclosed')}</dd>
            <dt>{t('company.description')}</dt>
            <dd className="text-pre">{company.description || t('common.undisclosed')}</dd>
            <dt>{t('company.workEnvironment')}</dt>
            <dd className="text-pre">{company.workEnvironment || t('common.undisclosed')}</dd>
            <dt>{t('company.mentorSystem')}</dt>
            <dd className="text-pre">{company.mentorSystem || t('common.undisclosed')}</dd>
            <dt>{t('company.selectionStepsLabel')}</dt>
            <dd>
              <SelectionFlow steps={company.selectionSteps} />
            </dd>
            <dt>{t('company.contactMethod')}</dt>
            <dd className="text-pre">{company.contactMethod || t('common.undisclosed')}</dd>
            {company.cultureTags.length > 0 && (
              <>
                <dt>{t('companies.culture')}</dt>
                <dd>
                  <div className="tags">
                    {company.cultureTags.map((tag, index) => (
                      <span className="tag" key={`${index}-${tag}`}>
                        {tag}
                      </span>
                    ))}
                  </div>
                </dd>
              </>
            )}
            {company.websiteUrl && (
              <>
                <dt>{t('company.website')}</dt>
                <dd>
                  <ExternalLink url={company.websiteUrl}>{company.websiteUrl}</ExternalLink>
                </dd>
              </>
            )}
            {company.contactEmail && (
              <>
                <dt>{t('company.contactEmail')}</dt>
                <dd>
                  {company.contactPerson}
                  {t('app.parenthetical', {text: company.contactEmail})}
                </dd>
              </>
            )}
          </dl>
        </section>
      )}

      {match && studentBundle && (
        <section className="panel">
          <h2>{t('matching.title')}</h2>
          <MatchBreakdown
            match={match}
            projects={studentBundle.projects}
            achievements={studentBundle.achievements}
            studentId={studentBundle.profile.userId}
            internshipId={internship.id}
          />
        </section>
      )}

      {user?.role === 'student' && studentBundle && (
        <section className="panel" id="apply">
          <h2>{t('applications.applyHeading')}</h2>
          {existingApp ? (
            <div className="info">
              <strong>{t('applications.alreadyApplied')}</strong> —{' '}
              <Status value={existingApp.status} context="application" />
              <div style={{marginTop: '8px'}}>
                <div className="button-row">
                  <button
                    type="button"
                    className="btn primary"
                    onClick={() => {
                      if (!user) return;
                      void ensureConversation(user.id, internship.companyId, internship.id).then(conv => {
                        if (conv) navigate(`/messages?thread=${encodeURIComponent(conv.id)}`);
                      });
                    }}
                  >
                    {t('messages.openChat')}
                  </button>
                  <ButtonLink to={`/applications?id=${encodeURIComponent(existingApp.id)}`}>
                    {t('applications.viewProgress')}
                  </ButtonLink>
                </div>
              </div>
            </div>
          ) : !isPublished || deadlinePassed ? (
            <div className="info" role="status">
              <strong>{t(!isPublished ? 'applications.notOpen' : 'applications.deadlinePassed')}</strong>
              <div style={{marginTop: '8px'}}>
                <ButtonLink to="/internships">{t('applications.findOthers')}</ButtonLink>
              </div>
            </div>
          ) : (
            <>
            <p className="tiny muted">{t('applications.openExplanation')}</p>
            <form onSubmit={submitApplication} className="form-grid" noValidate>
              <div className="field full">
                <label>{t('applications.selectProjects')}</label>
                {studentBundle.projects.length ? (
                  <div className="chip-grid">
                    {studentBundle.projects.map(p => {
                      const selected = selectedProjects.includes(p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          aria-pressed={selected}
                          className={`chip-toggle${selected ? ' selected' : ''}`}
                          onClick={() => toggleProjectSelection(p.id)}
                        >
                          {p.title}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="tiny muted">
                    {t('まだプロジェクトがありません。')}{' '}
                    <Link to="/projects?new=1">{t('プロジェクトを追加')}</Link>
                  </p>
                )}
              </div>
              <div className="field full">
                <label htmlFor="cover-message">{t('applications.coverMessage')}</label>
                <textarea
                  id="cover-message"
                  ref={coverInput}
                  required
                  aria-invalid={coverError ? true : undefined}
                  aria-describedby={coverError ? 'cover-message-error' : undefined}
                  maxLength={2000}
                  value={coverMessage}
                  onChange={e => {
                    setCoverMessage(e.target.value);
                    setCoverError(false);
                  }}
                />
                {coverError && <FieldError id="cover-message-error">{t('errors.cover_required')}</FieldError>}
              </div>
              <div className="field full">
                <button className="btn primary" type="submit" disabled={submitting}>
                  {t('applications.submitBtn')}
                </button>
              </div>
            </form>
            </>
          )}
        </section>
      )}
    </>
  );
}
