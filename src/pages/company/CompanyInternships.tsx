import {useRef, useState, type FormEvent} from 'react';
import {useNavigate, useSearchParams} from 'react-router-dom';
import {
  ButtonLink,
  DateOnly,
  DeadlineBadge,
  Field,
  FieldError,
  Heading,
  NotFound,
  SkillBadges,
  Status,
} from '../../components/ui';
import {
  CURRENCIES,
  SALARY_TYPES,
  formatSalary,
  isPaidSalaryType,
  isValidSalaryAmount,
  parseSalaryAmount,
} from '../../features/internships/salary';
import {localDateString} from '../../features/matching/engine';
import {
  DURATION_OPTIONS,
  EXPERIENCE_OPTIONS,
  INDUSTRY_OPTIONS,
  LOCATION_OPTIONS,
} from '../../features/skills/catalog';
import type {Currency, InternshipModel, InternshipSkillReq, SalaryType} from '../../features/types';
import type {
  DbExperienceRequirement,
  DbInternshipDuration,
  DbInternshipStatus,
  DbWorkMode,
} from '../../lib/database.types';
import {useApp} from '../../state/AppContext';
import {isoToLocalInput, localInputToIso} from '../../lib/formUtils';
import {viewerZoneLabel} from '../../lib/dateFormat';

export default function CompanyInternships() {
  const {user, language, internships, deleteInternship, t} = useApp();
  const [query] = useSearchParams();

  if (!user || user.role !== 'company') return null;
  const myListings = internships.filter(j => j.companyId === user.companyId);
  const editing = myListings.find(j => j.id === query.get('edit'));

  if (query.has('edit') && !editing) return <NotFound to="/company/internships" />;

  return (
    <>
      <Heading title="company.listingsTitle" description="募集情報・評価基準">
        <ButtonLink to="/company/internships?new=1" primary>
          {t('company.createListing')}
        </ButtonLink>
      </Heading>

      {(query.has('new') || editing) && (
        <InternshipForm key={`${user.companyId}-${editing?.id || 'new'}`} listing={editing} />
      )}

      <section className="panel">
        <h2>
          {t('登録した募集')}{t('app.countSuffix', {count: myListings.length})}
        </h2>
        {myListings.length ? (
          myListings.map(item => {
            const requiredSet = new Set(
              item.skills.filter(s => s.importance === 'required').map(s => s.skillId),
            );
            return (
              <div className="project-row" key={item.id}>
                <div className="project-row-head">
                  <div>
                    <h3>{item.title}</h3>
                    <span className="tiny muted">
                      {t(
                        item.workMode === 'online'
                          ? 'オンライン'
                          : item.workMode === 'offline'
                            ? '対面'
                            : 'オンライン＋対面',
                      )}{' '}
                      · {t('company.deadline')}
                      {t('app.colon')}
                      <DateOnly value={item.applicationDeadline} />
                    </span>
                    <p className="card-salary listing-salary">
                      <span className="muted">
                        {t('salary.label')}
                        {t('app.colon')}
                      </span>
                      <strong>{formatSalary(item, language, t)}</strong>
                    </p>
                    {item.allowanceInfo && (
                      <p className="card-allowance tiny muted">
                        {t('company.allowance')}
                        {t('app.colon')}
                        {item.allowanceInfo}
                      </p>
                    )}
                  </div>
                  <div className="btn-group">
                    <Status value={item.status} context="listing" />
                    {item.status === 'published' && <DeadlineBadge deadline={item.applicationDeadline} />}
                    <ButtonLink to={`/company/candidates?internship=${encodeURIComponent(item.id)}`}>
                      {t('nav.cCandidates')}
                    </ButtonLink>
                    <ButtonLink to={`/company/internships?edit=${encodeURIComponent(item.id)}`}>
                      {t('編集')}
                    </ButtonLink>
                    <button
                      type="button"
                      className="btn danger small"
                      onClick={() => {
                        if (window.confirm(t('app.deleteNamedConfirm', {title: item.title}))) {
                          void deleteInternship(item.id);
                        }
                      }}
                    >
                      {t('削除')}
                    </button>
                  </div>
                </div>
                <p className="text-pre">{item.description}</p>
                <SkillBadges
                  skillIds={item.skills.map(s => s.skillId)}
                  requiredSet={requiredSet}
                />
              </div>
            );
          })
        ) : (
          <div className="empty">
            <p>{t('まだ募集はありません。募集情報を追加してください。')}</p>
            <ButtonLink to="/company/internships?new=1" primary>
              {t('company.createListing')}
            </ButtonLink>
          </div>
        )}
      </section>
    </>
  );
}

function InternshipForm({listing}: {listing?: InternshipModel}) {
  const {language, skills: skillCatalog, companies, user, saveInternship, setNotice, t} = useApp();
  const navigate = useNavigate();
  const company = companies.find(c => c.id === user?.companyId);

  const [title, setTitle] = useState(listing?.title || '');
  const [industry, setIndustry] = useState(listing?.industry || company?.industry || 'web_software');
  const [description, setDescription] = useState(listing?.description || '');
  const [responsibilities, setResponsibilities] = useState(listing?.responsibilities || '');
  const [evaluationCriteria, setEvaluationCriteria] = useState(listing?.evaluationCriteria || '');
  const [experienceRequirement, setExperienceRequirement] = useState<DbExperienceRequirement>(
    listing?.experienceRequirement || 'none',
  );
  const [workMode, setWorkMode] = useState<DbWorkMode>(listing?.workMode || 'hybrid');
  const [location, setLocation] = useState(listing?.location || company?.location || 'hanoi');
  const [duration, setDuration] = useState<DbInternshipDuration>(listing?.duration || '3months');
  const [weeklyHoursMin, setWeeklyHoursMin] = useState(
    listing?.weeklyHoursMin != null ? String(listing.weeklyHoursMin) : '16',
  );
  const [weeklyHoursMax, setWeeklyHoursMax] = useState(
    listing?.weeklyHoursMax != null ? String(listing.weeklyHoursMax) : '32',
  );
  const [scheduleNotes, setScheduleNotes] = useState(listing?.scheduleNotes || '');
  const [benefits, setBenefits] = useState(listing?.benefits || '');
  const [allowanceInfo, setAllowanceInfo] = useState(listing?.allowanceInfo || '');
  // MVP修正方針 F2 ③: pay is its own field (type, amount range, currency).
  const [salaryType, setSalaryType] = useState<SalaryType>(listing?.salaryType || 'undisclosed');
  const [salaryMin, setSalaryMin] = useState(listing?.salaryMin != null ? String(listing.salaryMin) : '');
  const [salaryMax, setSalaryMax] = useState(listing?.salaryMax != null ? String(listing.salaryMax) : '');
  const [salaryCurrency, setSalaryCurrency] = useState<Currency>(listing?.salaryCurrency || 'VND');
  const [salaryError, setSalaryError] = useState<'min' | 'max'>();
  const salaryMinInput = useRef<HTMLInputElement>(null);
  const salaryMaxInput = useRef<HTMLInputElement>(null);
  const paid = isPaidSalaryType(salaryType);
  const parsedMin = parseSalaryAmount(salaryMin);
  const parsedMax = parseSalaryAmount(salaryMax);
  const salaryPreview = formatSalary(
    {
      salaryType,
      salaryMin: paid && isValidSalaryAmount(parsedMin) ? parsedMin : null,
      salaryMax: paid && isValidSalaryAmount(parsedMax) ? parsedMax : null,
      salaryCurrency,
    },
    language,
    t,
  );
  const [applicationDeadline, setApplicationDeadline] = useState(
    listing ? listing.applicationDeadline || '' : localDateString(new Date(Date.now() + 30 * 86_400_000)),
  );
  // datetime-local holds local wall-clock time; convert to/from the stored UTC ISO value.
  const [presentationDate, setPresentationDate] = useState(isoToLocalInput(listing?.presentationDate));
  const [presentationLocation, setPresentationLocation] = useState(
    listing?.presentationLocation || '',
  );
  const [status, setStatus] = useState<DbInternshipStatus>(listing?.status || 'published');

  const [requiredIds, setRequiredIds] = useState<string[]>(
    listing?.skills.filter(s => s.importance === 'required').map(s => s.skillId) || [],
  );
  const [preferredIds, setPreferredIds] = useState<string[]>(
    listing?.skills.filter(s => s.importance === 'preferred').map(s => s.skillId) || [],
  );
  const [saving, setSaving] = useState(false);

  function toggleRequired(skillId: string) {
    if (requiredIds.includes(skillId)) {
      setRequiredIds(prev => prev.filter(id => id !== skillId));
    } else {
      setRequiredIds(prev => [...prev, skillId]);
      setPreferredIds(prev => prev.filter(id => id !== skillId));
    }
  }

  function togglePreferred(skillId: string) {
    if (preferredIds.includes(skillId)) {
      setPreferredIds(prev => prev.filter(id => id !== skillId));
    } else {
      setPreferredIds(prev => [...prev, skillId]);
      setRequiredIds(prev => prev.filter(id => id !== skillId));
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving || !title.trim() || !description.trim()) return;
    if (paid && !isValidSalaryAmount(parsedMin)) {
      setSalaryError('min');
      salaryMinInput.current?.focus();
      return;
    }
    if (paid && parsedMax !== null && (!isValidSalaryAmount(parsedMax) || parsedMax < (parsedMin as number))) {
      setSalaryError('max');
      salaryMaxInput.current?.focus();
      return;
    }
    // Task 07 ③⑤: an open (published) listing needs an application deadline that has not passed.
    if (status === 'published' && (!applicationDeadline || applicationDeadline.slice(0, 10) < localDateString())) {
      setNotice('company.deadlineRequired', 'error');
      return;
    }
    setSaving(true);
    try {
      const skillsReq: InternshipSkillReq[] = [
        ...requiredIds.map(skillId => ({skillId, importance: 'required' as const, minLevel: 2})),
        ...preferredIds.map(skillId => ({skillId, importance: 'preferred' as const, minLevel: 1})),
      ];
      const ok = await saveInternship(
        {
          title: title.trim(),
          industry,
          description: description.trim(),
          responsibilities: responsibilities.trim(),
          evaluationCriteria: evaluationCriteria.trim(),
          experienceRequirement,
          workMode,
          location,
          duration,
          weeklyHoursMin: weeklyHoursMin.trim() ? Number(weeklyHoursMin) : null,
          weeklyHoursMax: weeklyHoursMax.trim() ? Number(weeklyHoursMax) : null,
          scheduleNotes: scheduleNotes.trim(),
          benefits: benefits.trim(),
          salaryType,
          salaryMin: paid ? (parsedMin as number) : null,
          salaryMax: paid ? parsedMax : null,
          salaryCurrency,
          allowanceInfo: allowanceInfo.trim(),
          applicationDeadline,
          presentationDate: workMode === 'online' ? '' : localInputToIso(presentationDate),
          presentationLocation: workMode === 'online' ? '' : presentationLocation.trim(),
          status,
          skills: skillsReq,
        },
        listing?.id,
      );
      if (ok) navigate('/company/internships');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="panel">
      <h2>{t(listing ? '募集情報を編集' : 'company.createListing')}</h2>
      <form className="form-grid" onSubmit={submit}>
        <Field
          name="title"
          label="インターンシップのポジション *"
          value={title}
          onChange={setTitle}
          required
          full
          maxLength={150}
        />
        <div className="field">
          <label htmlFor="job-industry">{t('company.industry')}</label>
          <select id="job-industry" value={industry} onChange={e => setIndustry(e.target.value)}>
            {INDUSTRY_OPTIONS.map(opt => (
              <option key={opt.value} value={opt.value}>
                {language === 'vi' ? opt.labelVi : opt.labelJa}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="job-status">{t('company.status')}</label>
          <select
            id="job-status"
            value={status}
            onChange={e => setStatus(e.target.value as DbInternshipStatus)}
          >
            <option value="published">{t('company.statusPublished')}</option>
            <option value="draft">{t('company.statusDraft')}</option>
            <option value="closed">{t('company.statusClosed')}</option>
          </select>
        </div>

        <Field
          name="description"
          label="仕事内容 *"
          value={description}
          onChange={setDescription}
          required
          multiline
          full
          maxLength={2000}
        />
        <Field
          name="responsibilities"
          label="company.responsibilities"
          value={responsibilities}
          onChange={setResponsibilities}
          multiline
          full
          maxLength={1500}
        />
        <Field
          name="evaluationCriteria"
          label="評価基準"
          value={evaluationCriteria}
          onChange={setEvaluationCriteria}
          multiline
          full
          maxLength={800}
        />

        <div className="field full">
          <label>{t('company.requiredSkills')}</label>
          <div className="chip-grid">
            {skillCatalog.map(sk => {
              const selected = requiredIds.includes(sk.id);
              return (
                <button
                  key={sk.id}
                  type="button"
                  aria-pressed={selected}
                  className={`chip-toggle${selected ? ' selected' : ''}`}
                  onClick={() => toggleRequired(sk.id)}
                >
                  {language === 'vi' ? sk.labelVi : sk.labelJa}
                </button>
              );
            })}
          </div>
        </div>

        <div className="field full">
          <label>{t('company.preferredSkills')}</label>
          <div className="chip-grid">
            {skillCatalog.map(sk => {
              const selected = preferredIds.includes(sk.id);
              return (
                <button
                  key={sk.id}
                  type="button"
                  aria-pressed={selected}
                  className={`chip-toggle${selected ? ' selected' : ''}`}
                  onClick={() => togglePreferred(sk.id)}
                >
                  {language === 'vi' ? sk.labelVi : sk.labelJa}
                </button>
              );
            })}
          </div>
        </div>

        <div className="field">
          <label htmlFor="job-exp">{t('company.experienceReq')}</label>
          <select
            id="job-exp"
            value={experienceRequirement}
            onChange={e => setExperienceRequirement(e.target.value as DbExperienceRequirement)}
          >
            {EXPERIENCE_OPTIONS.map(opt => (
              <option key={opt.value} value={opt.value}>
                {language === 'vi' ? opt.labelVi : opt.labelJa}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="job-mode">{t('company.workMode')}</label>
          <select
            id="job-mode"
            value={workMode}
            onChange={e => setWorkMode(e.target.value as DbWorkMode)}
          >
            <option value="online">{t('オンライン')}</option>
            <option value="hybrid">{t('オンライン＋対面')}</option>
            <option value="offline">{t('対面')}</option>
          </select>
        </div>

        <div className="field">
          <label htmlFor="job-location">{t('company.location')}</label>
          <select id="job-location" value={location} onChange={e => setLocation(e.target.value)}>
            {LOCATION_OPTIONS.map(opt => (
              <option key={opt.value} value={opt.value}>
                {language === 'vi' ? opt.labelVi : opt.labelJa}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="job-duration">{t('company.duration')}</label>
          <select
            id="job-duration"
            value={duration}
            onChange={e => setDuration(e.target.value as DbInternshipDuration)}
          >
            {DURATION_OPTIONS.map(opt => (
              <option key={opt.value} value={opt.value}>
                {language === 'vi' ? opt.labelVi : opt.labelJa}
              </option>
            ))}
          </select>
        </div>

        <Field
          name="hoursMin"
          label="company.hoursMin"
          type="number"
          value={weeklyHoursMin}
          onChange={setWeeklyHoursMin}
        />
        <Field
          name="hoursMax"
          label="company.hoursMax"
          type="number"
          value={weeklyHoursMax}
          onChange={setWeeklyHoursMax}
        />
        <Field
          name="deadline"
          label="company.deadline"
          type="date"
          value={applicationDeadline}
          onChange={setApplicationDeadline}
        />
        <fieldset className="field full salary-fieldset">
          <legend>{t('salary.label')}</legend>
          <div className="salary-inputs">
            <div className="field">
              <label htmlFor="job-salary-type">{t('salary.type')}</label>
              <select
                id="job-salary-type"
                value={salaryType}
                onChange={e => {
                  setSalaryType(e.target.value as SalaryType);
                  setSalaryError(undefined);
                }}
              >
                {SALARY_TYPES.map(value => (
                  <option key={value} value={value}>
                    {t(`salary.type.${value}`)}
                  </option>
                ))}
              </select>
            </div>
            {paid && (
              <>
                <div className="field">
                  <label htmlFor="job-salary-min">{t('salary.min')}</label>
                  <input
                    id="job-salary-min"
                    ref={salaryMinInput}
                    inputMode="numeric"
                    autoComplete="off"
                    required
                    maxLength={13}
                    value={salaryMin}
                    aria-invalid={salaryError === 'min' ? true : undefined}
                    aria-describedby={salaryError === 'min' ? 'job-salary-error' : 'job-salary-preview'}
                    onChange={e => {
                      setSalaryMin(e.target.value);
                      setSalaryError(undefined);
                    }}
                  />
                </div>
                <div className="field">
                  <label htmlFor="job-salary-max">{t('salary.max')}</label>
                  <input
                    id="job-salary-max"
                    ref={salaryMaxInput}
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={13}
                    value={salaryMax}
                    aria-invalid={salaryError === 'max' ? true : undefined}
                    aria-describedby={salaryError === 'max' ? 'job-salary-error' : 'job-salary-preview'}
                    onChange={e => {
                      setSalaryMax(e.target.value);
                      setSalaryError(undefined);
                    }}
                  />
                </div>
                <div className="field">
                  <label htmlFor="job-salary-currency">{t('salary.currency')}</label>
                  <select
                    id="job-salary-currency"
                    value={salaryCurrency}
                    onChange={e => setSalaryCurrency(e.target.value as Currency)}
                  >
                    {CURRENCIES.map(value => (
                      <option key={value} value={value}>
                        {t(`salary.currency.${value}`)}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}
          </div>
          <p className="tiny muted" id="job-salary-preview" aria-live="polite">
            {t('salary.preview')}
            {t('app.colon')}
            <strong>{salaryPreview}</strong>
          </p>
          {salaryError && (
            <FieldError id="job-salary-error">
              {t(salaryError === 'min' ? 'errors.salary_min_required' : 'errors.salary_max_invalid')}
            </FieldError>
          )}
        </fieldset>
        <Field
          name="allowance"
          label="company.allowance"
          value={allowanceInfo}
          onChange={setAllowanceInfo}
          placeholder="company.allowancePlaceholder"
          maxLength={200}
        />
        <Field
          name="scheduleNotes"
          label="profile.scheduleNotes"
          value={scheduleNotes}
          onChange={setScheduleNotes}
          full
          maxLength={300}
        />
        <Field
          name="benefits"
          label="company.benefits"
          value={benefits}
          onChange={setBenefits}
          multiline
          full
          maxLength={800}
        />

        {workMode !== 'online' && (
          <>
            <Field
              name="presentationDate"
              label="対面発表の日時"
              type="datetime-local"
              value={presentationDate}
              onChange={setPresentationDate}
              hint={t('time.inputZoneHint', {zone: viewerZoneLabel()})}
            />
            <Field
              name="presentationLocation"
              label="対面発表の場所"
              value={presentationLocation}
              onChange={setPresentationLocation}
              maxLength={200}
            />
          </>
        )}

        <div className="field full">
          <div className="form-actions">
            <button type="submit" className="btn primary" disabled={saving}>
              {t('保存する')}
            </button>
            <ButtonLink to="/company/internships">{t('キャンセル')}</ButtonLink>
          </div>
        </div>
      </form>
    </section>
  );
}
