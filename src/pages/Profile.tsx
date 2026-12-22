import {useMemo, useState, type FormEvent} from 'react';
import {useNavigate} from 'react-router-dom';
import PortfolioNav from '../components/PortfolioNav';
import {Avatar, ButtonLink, Field, Heading, PageState, ProgressBar} from '../components/ui';
import {
  DURATION_OPTIONS,
  INDUSTRY_OPTIONS,
  LOCATION_OPTIONS,
  getSkillLabel,
  groupBySkillCategory,
} from '../features/skills/catalog';
import {
  CURRENCIES,
  EMPTY_DESIRED_SALARY,
  SALARY_UNITS,
  formatDesiredSalary,
  isValidSalaryAmount,
  parseSalaryAmount,
} from '../features/internships/salary';
import {ROLE_OPTIONS, combineRoles, splitStoredRoles} from '../features/students/roles';
import {computeStudentCompleteness, PROFILE_TEMPLATES, type ProfileTemplate} from '../features/students/templates';
import type {AuthSessionUser, Currency, SalaryUnit, StudentProfileModel, StudentSkillItem} from '../features/types';
import type {DbDurationPreference, DbPortfolioVisibility, DbWorkMode} from '../lib/database.types';
import {
  isValidOptionalImageUrl,
  isValidWeeklyHours,
  PRACTICE_MONTHS_MAX,
  WEEKLY_HOURS_MAX,
  WEEKLY_HOURS_MIN,
} from '../lib/domainRules';
import {useFormDraft} from '../lib/formUtils';
import {useApp} from '../state/AppContext';

/** Empty profile used when the account has no student_profiles row yet (saving creates it). */
function emptyProfile(user: AuthSessionUser): StudentProfileModel {
  return {
    userId: user.id,
    fullName: user.displayName,
    avatarUrl: '',
    university: '',
    major: '',
    academicYear: '',
    careerGoal: '',
    bio: '',
    desiredRoles: [],
    desiredIndustries: [],
    preferredLocations: [],
    preferredWorkModes: [],
    availableFrom: '',
    durationPreference: '',
    weeklyHours: null,
    scheduleNotes: '',
    ...EMPTY_DESIRED_SALARY,
    portfolioVisibility: 'companies',
    templateUsed: '',
    updatedAt: '',
  };
}

export default function Profile() {
  const {studentBundle, user, loadError, retryLoad} = useApp();
  if (!user || user.role !== 'student') return null;
  // A failed load must never fall back to an empty form (saving it would overwrite the real profile).
  if (!studentBundle && loadError) {
    return <PageState title="プロフィール編集" message="app.loadError" onRetry={() => void retryLoad()} />;
  }
  return (
    <ProfileForm
      key={user.id}
      initialProfile={studentBundle?.profile || emptyProfile(user)}
      initialSkills={studentBundle?.skills || []}
      isNew={!studentBundle}
    />
  );
}

const LEVELS = [1, 2, 3, 4, 5] as const;
/** Chips shown per skill category before "show all" (interview 2, F1 ②④). */
const SKILL_PREVIEW_PER_CATEGORY = 6;

function ProfileForm({
  initialProfile,
  initialSkills,
  isNew,
}: {
  initialProfile: StudentProfileModel;
  initialSkills: StudentSkillItem[];
  isNew: boolean;
}) {
  const {t, language, skills: skillCatalog, saveStudentProfile, setNotice} = useApp();
  const navigate = useNavigate();

  // AGENTS.md: unsaved input survives navigation and reloads (sessionStorage draft per account;
  // cleared on save, on "discard" and on logout).
  const [draftBase] = useState(() => ({
    fullName: initialProfile.fullName,
    avatarUrl: initialProfile.avatarUrl || '',
    university: initialProfile.university,
    major: initialProfile.major,
    academicYear: initialProfile.academicYear,
    careerGoal: initialProfile.careerGoal,
    bio: initialProfile.bio,
    // Predefined role keys are chips; anything else is the free "other roles" text.
    desiredRoleKeys: splitStoredRoles(initialProfile.desiredRoles).keys,
    desiredRolesText: splitStoredRoles(initialProfile.desiredRoles).custom.join(language === 'vi' ? ', ' : '、'),
    desiredIndustries: initialProfile.desiredIndustries as string[],
    preferredLocations: initialProfile.preferredLocations as string[],
    preferredWorkModes: initialProfile.preferredWorkModes as DbWorkMode[],
    availableFrom: initialProfile.availableFrom,
    durationPreference: initialProfile.durationPreference as DbDurationPreference,
    weeklyHours: initialProfile.weeklyHours != null ? String(initialProfile.weeklyHours) : '',
    scheduleNotes: initialProfile.scheduleNotes,
    // MVP修正方針 F1 ③: optional desired pay (amount as typed, unit and currency as selects).
    desiredSalaryMin: initialProfile.desiredSalaryMin != null ? String(initialProfile.desiredSalaryMin) : '',
    desiredSalaryUnit: initialProfile.desiredSalaryUnit as SalaryUnit,
    desiredSalaryCurrency: initialProfile.desiredSalaryCurrency as Currency,
    portfolioVisibility: initialProfile.portfolioVisibility as DbPortfolioVisibility,
    templateUsed: initialProfile.templateUsed,
    studentSkills: initialSkills,
  }));
  const draft = useFormDraft(`student-profile:${initialProfile.userId}`, draftBase);
  const {
    fullName,
    avatarUrl,
    university,
    major,
    academicYear,
    careerGoal,
    bio,
    desiredRoleKeys,
    desiredRolesText,
    desiredIndustries,
    preferredLocations,
    preferredWorkModes,
    availableFrom,
    durationPreference,
    weeklyHours,
    scheduleNotes,
    desiredSalaryMin,
    desiredSalaryUnit,
    desiredSalaryCurrency,
    portfolioVisibility,
    templateUsed,
    studentSkills,
  } = draft.values;
  type DraftValues = typeof draftBase;
  const setter =
    <K extends keyof DraftValues>(field: K) =>
    (value: DraftValues[K]) =>
      draft.set(field, value);
  const setFullName = setter('fullName');
  const setAvatarUrl = setter('avatarUrl');
  const setUniversity = setter('university');
  const setMajor = setter('major');
  const setAcademicYear = setter('academicYear');
  const setCareerGoal = setter('careerGoal');
  const setBio = setter('bio');
  const setDesiredRolesText = setter('desiredRolesText');
  const setDesiredRoleKeys = setter('desiredRoleKeys');
  const setDesiredIndustries = setter('desiredIndustries');
  const setPreferredLocations = setter('preferredLocations');
  const setPreferredWorkModes = setter('preferredWorkModes');
  const setAvailableFrom = setter('availableFrom');
  const setDurationPreference = setter('durationPreference');
  const setWeeklyHours = setter('weeklyHours');
  const setScheduleNotes = setter('scheduleNotes');
  const setDesiredSalaryMin = setter('desiredSalaryMin');
  const setDesiredSalaryUnit = setter('desiredSalaryUnit');
  const setDesiredSalaryCurrency = setter('desiredSalaryCurrency');
  const parsedDesiredSalary = parseSalaryAmount(desiredSalaryMin);
  const desiredSalaryPreview = formatDesiredSalary(
    {
      desiredSalaryMin: isValidSalaryAmount(parsedDesiredSalary) ? parsedDesiredSalary : null,
      desiredSalaryUnit,
      desiredSalaryCurrency,
    },
    language,
    t,
  );
  const setPortfolioVisibility = setter('portfolioVisibility');
  const setTemplateUsed = setter('templateUsed');
  const setStudentSkills = (next: StudentSkillItem[] | ((prev: StudentSkillItem[]) => StudentSkillItem[])) =>
    draft.update(prev => ({...prev, studentSkills: typeof next === 'function' ? next(prev.studentSkills) : next}));
  const [skillFilter, setSkillFilter] = useState('');
  const [showAllSkills, setShowAllSkills] = useState(false);
  const [saving, setSaving] = useState(false);

  const completeness = useMemo(
    () =>
      computeStudentCompleteness({
        profile: {
          ...initialProfile,
          fullName,
          avatarUrl,
          university,
          major,
          academicYear,
          careerGoal,
          bio,
          desiredRoles: combineRoles(desiredRoleKeys, desiredRolesText),
          desiredIndustries,
          preferredLocations,
          preferredWorkModes,
          availableFrom,
          durationPreference,
          weeklyHours: weeklyHours.trim() && !Number.isNaN(Number(weeklyHours)) ? Number(weeklyHours) : null,
          scheduleNotes,
        },
        skills: studentSkills,
      }),
    [
      academicYear,
      availableFrom,
      avatarUrl,
      bio,
      careerGoal,
      desiredIndustries,
      desiredRoleKeys,
      desiredRolesText,
      durationPreference,
      fullName,
      initialProfile,
      major,
      preferredLocations,
      preferredWorkModes,
      scheduleNotes,
      studentSkills,
      university,
      weeklyHours,
    ],
  );

  function toggleValue<T extends string>(list: T[], val: T, setter: (next: T[]) => void) {
    setter(list.includes(val) ? list.filter(item => item !== val) : [...list, val]);
  }

  const hasDraftContent = Boolean(
    major.trim() ||
      careerGoal.trim() ||
      bio.trim() ||
      desiredRolesText.trim() ||
      desiredRoleKeys.length ||
      studentSkills.length,
  );

  function applyTemplate(tpl: ProfileTemplate) {
    // Templates replace the main text fields and the whole skill list: confirm before overwriting.
    if (hasDraftContent && !window.confirm(t('profile.templateConfirm'))) return;
    setMajor(language === 'vi' ? tpl.majorVi : tpl.majorJa);
    setCareerGoal(language === 'vi' ? tpl.careerGoalVi : tpl.careerGoalJa);
    setBio(language === 'vi' ? tpl.bioVi : tpl.bioJa);
    const templateRoles = splitStoredRoles(tpl.desiredRoles);
    setDesiredRoleKeys(templateRoles.keys);
    setDesiredRolesText(templateRoles.custom.join(t('app.listSeparator')));
    setDesiredIndustries(tpl.desiredIndustries);
    setPreferredWorkModes(tpl.preferredWorkModes);
    setDurationPreference(tpl.durationPreference);
    setWeeklyHours(String(tpl.weeklyHours));
    setTemplateUsed(tpl.id);
    setStudentSkills(
      tpl.skills.map(s => ({
        studentId: initialProfile.userId,
        skillId: s.skillId,
        selfLevel: s.selfLevel,
        practiceMonths: s.practiceMonths,
        note: s.note,
      })),
    );
    // Templates never set locations or a start date; point the student at them (#66).
    if (!preferredLocations.length || !availableFrom) {
      setNotice('profile.templatePickLocation');
      const target = document.getElementById(!preferredLocations.length ? 'profile-locations' : 'profile-available-from');
      const focusable = target instanceof HTMLInputElement ? target : target?.querySelector<HTMLElement>('button');
      target?.scrollIntoView?.({block: 'center'});
      focusable?.focus({preventScroll: true});
    } else {
      setNotice('profile.templateApplied');
    }
  }

  function addSkill(skillId: string) {
    if (studentSkills.some(s => s.skillId === skillId)) return;
    setStudentSkills(prev => [
      ...prev,
      {
        studentId: initialProfile.userId,
        skillId,
        selfLevel: 2,
        practiceMonths: 3,
        note: '',
      },
    ]);
  }

  function updateSkillItem(skillId: string, patch: Partial<StudentSkillItem>) {
    setStudentSkills(prev =>
      prev.map(item => (item.skillId === skillId ? {...item, ...patch} : item)),
    );
  }

  function removeSkill(skillId: string) {
    setStudentSkills(prev => prev.filter(item => item.skillId !== skillId));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const trimmedName = fullName.trim();
    const trimmedMajor = major.trim();
    if (!trimmedName || !trimmedMajor) {
       setNotice('profile.requiredMissing', 'error');
      return;
    }
    const parsedHours = weeklyHours.trim() ? Number(weeklyHours) : null;
    if (parsedHours !== null && (Number.isNaN(parsedHours) || !isValidWeeklyHours(parsedHours))) {
       setNotice('profile.weeklyHoursInvalid', 'error');
      return;
    }
    const trimmedAvatar = avatarUrl.trim();
    if (!isValidOptionalImageUrl(trimmedAvatar)) {
       setNotice('errors.image_url_invalid', 'error');
      return;
    }
    if (parsedDesiredSalary !== null && !isValidSalaryAmount(parsedDesiredSalary)) {
      setNotice('errors.salary_invalid', 'error');
      document.getElementById('profile-salary-min')?.focus();
      return;
    }
    setSaving(true);
    try {
      const desiredRoles = combineRoles(desiredRoleKeys, desiredRolesText);
      const ok = await saveStudentProfile(
        {
          fullName: trimmedName,
          avatarUrl: trimmedAvatar,
          university: university.trim(),
          major: trimmedMajor,
          academicYear,
          careerGoal: careerGoal.trim(),
          bio: bio.trim(),
          desiredRoles,
          desiredIndustries,
          preferredLocations,
          preferredWorkModes,
          availableFrom,
          durationPreference,
          weeklyHours: parsedHours,
          scheduleNotes: scheduleNotes.trim(),
          desiredSalaryMin: parsedDesiredSalary,
          desiredSalaryUnit,
          desiredSalaryCurrency,
          portfolioVisibility,
          templateUsed,
        },
        studentSkills,
      );
      if (ok) {
        draft.commit();
        navigate(`/portfolio?student=${encodeURIComponent(initialProfile.userId)}`);
      }
    } finally {
      setSaving(false);
    }
  }

  const searchingSkills = skillFilter.trim().length > 0;
  const categoryById = new Map(skillCatalog.map(sk => [sk.id, sk.category]));
  const filteredCatalog = skillCatalog.filter(sk => {
    if (studentSkills.some(s => s.skillId === sk.id)) return false;
    const q = skillFilter.trim().toLowerCase();
    if (!q) return true;
    return (
      sk.slug.toLowerCase().includes(q) ||
      sk.labelJa.toLowerCase().includes(q) ||
      sk.labelVi.toLowerCase().includes(q) ||
      sk.aliases.some(a => a.toLowerCase().includes(q))
    );
  });

  return (
    <>
      <PortfolioNav />
      <Heading
        title="プロフィール編集"
        description="経験がなくても登録できます。得意なことや学びたいことを紹介しましょう。"
      >
        <ButtonLink to={`/portfolio?student=${encodeURIComponent(initialProfile.userId)}`}>
          {t('公開プロフィールを確認')}
        </ButtonLink>
      </Heading>

      {isNew && <div className="info">{t('app.profileMissing')}</div>}
      {draft.restored && (
        <div className="info" role="status">
          {t('form.draftRestored')}{' '}
          <button type="button" className="btn small" onClick={draft.discard}>
            {t('form.discardDraft')}
          </button>
        </div>
      )}

      <section className="panel">
        <h2>{t('dashboard.completeness')}</h2>
        <p className="tiny muted">{t('profile.completenessHint')}</p>
        <ProgressBar
          value={completeness.percent}
          label={t('dashboard.completeness')}
          sublabel={`${completeness.percent}%${t('app.progressSuffix', {count: completeness.doneCount, max: completeness.totalCount})}`}
        />
        <ul className="completeness-list">
          {completeness.checklist.map(item => (
            <li key={item.id} className={item.done ? 'done' : undefined}>
              <span className={`tag-dot${item.done ? ' ok' : ''}`} aria-hidden="true">
                {item.done ? '✓' : '○'}
              </span>
              <strong>{t(`onboarding.check.${item.id}`)}</strong>
              {!item.done && <span className="tiny muted"> — {t(`onboarding.hint.${item.id}`)}</span>}
            </li>
          ))}
        </ul>
      </section>

      <section className="panel">
        <h2>{t('profile.templatesTitle')}</h2>
        <p className="tiny muted">{t('profile.templatesDesc')}</p>
        <div className="info tiny">{t('profile.guideTip')}</div>
        <p className="tiny muted">{t('profile.templateLanguageNote')}</p>
        <div className="cards-grid">
          {PROFILE_TEMPLATES.map(tpl => (
            <div className="card-item" key={tpl.id}>
              <div>
                <h3>{language === 'vi' ? tpl.titleVi : tpl.titleJa}</h3>
                <p className="tiny muted">{language === 'vi' ? tpl.summaryVi : tpl.summaryJa}</p>
              </div>
              <div className="button-row">
                <button
                  type="button"
                  className="btn small"
                  onClick={() => applyTemplate(tpl)}
                >
                  {t('profile.applyTemplate')}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="panel">
        <form className="form-grid" onSubmit={submit} noValidate>
          <Field
            name="name"
            label="名前 *"
            value={fullName}
            onChange={setFullName}
            required
            maxLength={60}
          />
          <Field
            name="university"
            label="profile.university"
            value={university}
            onChange={setUniversity}
            maxLength={100}
          />
          <div className="field full avatar-field">
            <Avatar url={avatarUrl} name={fullName} />
            <div className="avatar-field-input">
              <Field
                name="avatarUrl"
                label="profile.avatarUrl"
                type="url"
                value={avatarUrl}
                onChange={setAvatarUrl}
                maxLength={2000}
                placeholder="https://..."
              />
              <p className="help">{t('profile.avatarHelp')}</p>
            </div>
          </div>
          <Field
            name="major"
            label="専攻 *"
            value={major}
            onChange={setMajor}
            required
            maxLength={100}
          />
          <div className="field">
            <label htmlFor="profile-year">{t('学年')}</label>
            <select
              id="profile-year"
              name="year"
              value={academicYear}
              onChange={event => setAcademicYear(event.target.value)}
            >
              {['', '1年', '2年', '3年', '4年', '修士1年', '修士2年'].map(value => (
                <option key={value} value={value}>
                  {t(value || '選択してください')}
                </option>
              ))}
            </select>
          </div>

          <div className="field full">
            <label id="profile-roles-label">{t('profile.desiredRoles')}</label>
            <div className="chip-grid" role="group" aria-labelledby="profile-roles-label">
              {ROLE_OPTIONS.map(role => {
                const selected = desiredRoleKeys.includes(role.value);
                return (
                  <button
                    key={role.value}
                    type="button"
                    aria-pressed={selected}
                    className={`chip-toggle${selected ? ' selected' : ''}`}
                    onClick={() => toggleValue(desiredRoleKeys, role.value, setDesiredRoleKeys)}
                  >
                    {language === 'vi' ? role.labelVi : role.labelJa}
                  </button>
                );
              })}
            </div>
          </div>

          <Field
            name="desiredRoles"
            label="profile.desiredRolesOther"
            value={desiredRolesText}
            onChange={setDesiredRolesText}
            maxLength={250}
            placeholder="profile.desiredRolesOtherPlaceholder"
          />

          <div className="field">
            <label htmlFor="profile-visibility">{t('profile.visibility')}</label>
            <select
              id="profile-visibility"
              value={portfolioVisibility}
              onChange={event => setPortfolioVisibility(event.target.value as DbPortfolioVisibility)}
            >
              <option value="companies">{t('profile.visCompanies')}</option>
              <option value="public">{t('profile.visPublic')}</option>
              <option value="private">{t('profile.visPrivate')}</option>
            </select>
          </div>

          <div className="field full">
            <label>{t('profile.desiredIndustries')}</label>
            <div className="chip-grid">
              {INDUSTRY_OPTIONS.map(opt => {
                const selected = desiredIndustries.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={selected}
                    className={`chip-toggle${selected ? ' selected' : ''}`}
                    onClick={() => toggleValue(desiredIndustries, opt.value, setDesiredIndustries)}
                  >
                    {language === 'vi' ? opt.labelVi : opt.labelJa}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="field full">
            <label>{t('profile.preferredLocations')}</label>
            <div className="chip-grid" id="profile-locations">
              {LOCATION_OPTIONS.map(opt => {
                const selected = preferredLocations.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={selected}
                    className={`chip-toggle${selected ? ' selected' : ''}`}
                    onClick={() => toggleValue(preferredLocations, opt.value, setPreferredLocations)}
                  >
                    {language === 'vi' ? opt.labelVi : opt.labelJa}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="field full">
            <label>{t('profile.preferredWorkModes')}</label>
            <div className="chip-grid">
              {(['online', 'hybrid', 'offline'] as const).map(modeVal => {
                const selected = preferredWorkModes.includes(modeVal);
                const labelKey =
                  modeVal === 'online'
                    ? 'オンライン'
                    : modeVal === 'offline'
                      ? '対面'
                      : 'オンライン＋対面';
                return (
                  <button
                    key={modeVal}
                    type="button"
                    aria-pressed={selected}
                    className={`chip-toggle${selected ? ' selected' : ''}`}
                    onClick={() => toggleValue(preferredWorkModes, modeVal, setPreferredWorkModes)}
                  >
                    {t(labelKey)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="field">
            <label htmlFor="profile-duration">{t('profile.durationPreference')}</label>
            <select
              id="profile-duration"
              value={durationPreference}
              onChange={event => setDurationPreference(event.target.value as DbDurationPreference)}
            >
              <option value="">{t('選択してください')}</option>
              {DURATION_OPTIONS.map(opt => (
                <option key={opt.value} value={opt.value}>
                  {language === 'vi' ? opt.labelVi : opt.labelJa}
                </option>
              ))}
            </select>
          </div>

          <Field
            name="weeklyHours"
            label="profile.weeklyHours"
            type="number"
            value={weeklyHours}
            onChange={setWeeklyHours}
            min={WEEKLY_HOURS_MIN}
            max={WEEKLY_HOURS_MAX}
            step={1}
            placeholder="24"
          />

          <Field
            name="availableFrom"
            label="profile.availableFrom"
            type="date"
            inputId="profile-available-from"
            value={availableFrom}
            onChange={setAvailableFrom}
          />

          <Field
            name="scheduleNotes"
            label="profile.scheduleNotes"
            value={scheduleNotes}
            onChange={setScheduleNotes}
            maxLength={400}
          />

          <fieldset className="field full salary-fieldset">
            <legend>{t('profile.desiredSalary')}</legend>
            <div className="salary-inputs">
              <div className="field">
                <label htmlFor="profile-salary-unit">{t('salary.unit')}</label>
                <select
                  id="profile-salary-unit"
                  value={desiredSalaryUnit}
                  onChange={event => setDesiredSalaryUnit(event.target.value as SalaryUnit)}
                >
                  {SALARY_UNITS.map(unit => (
                    <option key={unit} value={unit}>
                      {t(`salary.type.${unit}`)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="profile-salary-min">{t('profile.desiredSalaryMin')}</label>
                <input
                  id="profile-salary-min"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={13}
                  value={desiredSalaryMin}
                  placeholder={t('profile.desiredSalaryPlaceholder')}
                  aria-describedby="profile-salary-hint"
                  onChange={event => setDesiredSalaryMin(event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="profile-salary-currency">{t('salary.currency')}</label>
                <select
                  id="profile-salary-currency"
                  value={desiredSalaryCurrency}
                  onChange={event => setDesiredSalaryCurrency(event.target.value as Currency)}
                >
                  {CURRENCIES.map(currency => (
                    <option key={currency} value={currency}>
                      {t(`salary.currency.${currency}`)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <span className="tiny muted field-hint" id="profile-salary-hint" aria-live="polite">
              {t('profile.desiredSalaryHint')}
              {desiredSalaryPreview && (
                <>
                  {' '}
                  {t('salary.preview')}
                  {t('app.colon')}
                  <strong>{desiredSalaryPreview}</strong>
                </>
              )}
            </span>
          </fieldset>

          <div className="field full">
            <label>{t('profile.skillsManager')}</label>
            <p className="help">{t('profile.skillsEvidenceHint')}</p>
            <input
              type="search"
              placeholder={t('profile.skillSearch')}
              aria-label={t('profile.skillSearch')}
              value={skillFilter}
              onChange={event => setSkillFilter(event.target.value)}
            />
            {(() => {
              const sections = groupBySkillCategory(filteredCatalog, sk => sk.category);
              let hiddenCount = 0;
              const limited = sections.map(section => ({
                ...section,
                categories: section.categories.map(entry => {
                  const shown = searchingSkills || showAllSkills ? entry.items : entry.items.slice(0, SKILL_PREVIEW_PER_CATEGORY);
                  hiddenCount += entry.items.length - shown.length;
                  return {...entry, shown};
                }),
              }));
              return (
                <div className="skill-picker">
                  {limited.length === 0 ? (
                    <p className="tiny muted">{t(searchingSkills ? 'skills.noMatch' : 'skills.allAdded')}</p>
                  ) : (
                    limited.map(section => (
                      <div className="skill-picker-group" key={section.group}>
                        <p className="skill-picker-title">{t(`skills.group.${section.group}`)}</p>
                        {section.categories.map(entry => (
                          <div className="skill-picker-row" key={entry.category}>
                            <span className="skill-picker-category">{t(`skills.category.${entry.category}`)}</span>
                            <div className="chip-grid">
                              {entry.shown.map(sk => (
                                <button
                                  key={sk.id}
                                  type="button"
                                  className="chip-toggle"
                                  onClick={() => addSkill(sk.id)}
                                >
                                  + {language === 'vi' ? sk.labelVi : sk.labelJa}
                                </button>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    ))
                  )}
                  {!searchingSkills && (hiddenCount > 0 || showAllSkills) && (
                    <button
                      type="button"
                      className="link-btn"
                      aria-expanded={showAllSkills}
                      onClick={() => setShowAllSkills(value => !value)}
                    >
                      {showAllSkills ? t('skills.showFewer') : t('skills.showAll', {n: hiddenCount})}
                    </button>
                  )}
                </div>
              );
            })()}
            {studentSkills.length > 0 && (
              <div className="skill-editor-list">
                {groupBySkillCategory(studentSkills, item => categoryById.get(item.skillId)).map(section => (
                  <div className="skill-editor-group" key={section.group}>
                    <p className="skill-picker-title">{t(`skills.group.${section.group}`)}</p>
                {section.categories.flatMap(entry => entry.items).map(item => (
                  <div className="skill-editor-row" key={item.skillId}>
                    <strong>{getSkillLabel(item.skillId, language, skillCatalog)}</strong>
                    <select
                      aria-label={t('profile.selfLevel')}
                      value={item.selfLevel}
                      onChange={e =>
                        updateSkillItem(item.skillId, {
                          selfLevel: Number(e.target.value) as 1 | 2 | 3 | 4 | 5,
                        })
                      }
                    >
                      {LEVELS.map(lvl => (
                        <option key={lvl} value={lvl}>
                          {lvl} / 5 — {t(`profile.level${lvl}`)}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={0}
                      max={PRACTICE_MONTHS_MAX}
                      step={1}
                      aria-label={t('profile.practiceMonths')}
                      title={t('profile.practiceMonths')}
                      value={item.practiceMonths}
                      onChange={e =>
                        updateSkillItem(item.skillId, {
                          practiceMonths: Math.min(
                            PRACTICE_MONTHS_MAX,
                            Math.max(0, Math.round(Number(e.target.value) || 0)),
                          ),
                        })
                      }
                      placeholder={t('profile.practiceMonths')}
                    />
                    <button
                      type="button"
                      className="btn danger small"
                      onClick={() => removeSkill(item.skillId)}
                    >
                      {t('削除')}
                    </button>
                    <input
                      className="skill-note-input"
                      type="text"
                      maxLength={200}
                      aria-label={`${getSkillLabel(item.skillId, language, skillCatalog)} — ${t('profile.skillNote')}`}
                      placeholder={t('profile.skillNote')}
                      value={item.note}
                      onChange={e => updateSkillItem(item.skillId, {note: e.target.value})}
                    />
                  </div>
                ))}
                  </div>
                ))}
              </div>
            )}
          </div>

          <Field
            name="goal"
            label="希望する実習・将来の目標"
            value={careerGoal}
            onChange={setCareerGoal}
            multiline
            full
            maxLength={1000}
            placeholder="どんな仕事を学びたいですか"
          />
          <Field
            name="about"
            label="自己紹介"
            value={bio}
            onChange={setBio}
            multiline
            full
            maxLength={1500}
            placeholder="授業や興味のあることを書いてください"
          />

          <div className="field full">
            <div className="form-actions">
              <button className="btn primary" type="submit" disabled={saving}>
                {t(saving ? 'app.saving' : '保存する')}
              </button>
              <ButtonLink to={`/portfolio?student=${encodeURIComponent(initialProfile.userId)}`}>
                {t('公開プロフィールを確認')}
              </ButtonLink>
            </div>
          </div>
        </form>
      </section>
    </>
  );
}
