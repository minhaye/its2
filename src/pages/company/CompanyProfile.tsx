import {useState, type FormEvent} from 'react';
import {Avatar, ButtonLink, Field, Heading, PageState} from '../../components/ui';
import {COMPANY_SIZE_OPTIONS, INDUSTRY_OPTIONS, LOCATION_OPTIONS} from '../../features/skills/catalog';
import type {CompanyModel} from '../../features/types';
import {
  COMPANY_ADDRESS_MAX_LENGTH,
  COMPANY_BUSINESS_CONTENT_MAX_LENGTH,
  COMPANY_CONTACT_METHOD_MAX_LENGTH,
  COMPANY_MENTOR_SYSTEM_MAX_LENGTH,
  COMPANY_PRODUCTS_MAX_LENGTH,
  SELECTION_STEPS_MAX,
  SELECTION_STEP_MAX_LENGTH,
  isValidOptionalImageUrl,
} from '../../lib/domainRules';
import {useApp} from '../../state/AppContext';

/** MVP修正方針 F2 ②: one selection step per line. */
function splitSteps(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map(step => step.trim())
    .filter(Boolean);
}

export default function CompanyProfile() {
  const {user, companies, loadError, retryLoad} = useApp();
  const company = companies.find(c => c.id === user?.companyId);
  if (!user || user.role !== 'company') return null;
  // Task 04 ⑦: never a blank page — explain a failed load or a missing company membership.
  if (!company) {
    return loadError ? (
      <PageState title="company.profileTitle" message="app.loadError" onRetry={() => void retryLoad()} />
    ) : (
      <PageState title="company.profileTitle" message="errors.noCompanyMembership" />
    );
  }
  return <CompanyProfileForm key={company.id} company={company} />;
}

function CompanyProfileForm({company}: {company: CompanyModel}) {
  const {language, saveCompanyProfile, setNotice, t} = useApp();
  const [name, setName] = useState(company.name);
  const [logoUrl, setLogoUrl] = useState(company.logoUrl || '');
  const [industry, setIndustry] = useState(company.industry);
  const [sizeBand, setSizeBand] = useState(company.sizeBand);
  const [location, setLocation] = useState(company.location);
  const [address, setAddress] = useState(company.address || '');
  const [websiteUrl, setWebsiteUrl] = useState(company.websiteUrl);
  const [description, setDescription] = useState(company.description);
  const [workEnvironment, setWorkEnvironment] = useState(company.workEnvironment);
  const [cultureTagsText, setCultureTagsText] = useState(company.cultureTags.join(t('app.listSeparator')));
  const [contactPerson, setContactPerson] = useState(company.contactPerson || '');
  const [contactEmail, setContactEmail] = useState(company.contactEmail || '');
  // MVP修正方針 F2 ①②: public company information for students ('' is shown as 未公開).
  const [products, setProducts] = useState(company.products || '');
  const [businessContent, setBusinessContent] = useState(company.businessContent || '');
  const [mentorSystem, setMentorSystem] = useState(company.mentorSystem || '');
  const [selectionStepsText, setSelectionStepsText] = useState((company.selectionSteps || []).join('\n'));
  const [contactMethod, setContactMethod] = useState(company.contactMethod || '');
  const [saving, setSaving] = useState(false);
  const steps = splitSteps(selectionStepsText);
  const stepsInvalid = steps.length > SELECTION_STEPS_MAX || steps.some(step => step.length > SELECTION_STEP_MAX_LENGTH);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving || !name.trim()) return;
    const trimmedLogo = logoUrl.trim();
    if (!isValidOptionalImageUrl(trimmedLogo)) {
      setNotice('errors.image_url_invalid', 'error');
      return;
    }
    if (stepsInvalid) {
      setNotice('errors.selection_steps_invalid', 'error');
      document.getElementById('comp-selection-steps')?.focus();
      return;
    }
    setSaving(true);
    try {
      await saveCompanyProfile({
        name: name.trim(),
        // Task 07 ①: optional logo (http/https image URL).
        logoUrl: trimmedLogo,
        industry,
        sizeBand: sizeBand.trim(),
        location,
        // Task 07 ①: office address (free text).
        address: address.trim(),
        websiteUrl: websiteUrl.trim(),
        description: description.trim(),
        workEnvironment: workEnvironment.trim(),
        cultureTags: cultureTagsText
          .split(/[,，、;；]/)
          .map(s => s.trim())
          .filter(Boolean),
        products: products.trim(),
        businessContent: businessContent.trim(),
        mentorSystem: mentorSystem.trim(),
        selectionSteps: steps,
        contactMethod: contactMethod.trim(),
        contactPerson: contactPerson.trim(),
        contactEmail: contactEmail.trim(),
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Heading title="company.profileTitle">
        <ButtonLink to="/company/internships">{t('nav.cInternships')}</ButtonLink>
      </Heading>

      <section className="panel">
        <form className="form-grid" onSubmit={submit}>
          <Field
            name="name"
            label="企業名 *"
            value={name}
            onChange={setName}
            required
            maxLength={120}
          />
          <div className="field full avatar-field">
            <Avatar url={logoUrl} name={name || company.name} />
            <div className="avatar-field-input">
              <Field
                name="logoUrl"
                label="company.logoUrl"
                type="url"
                value={logoUrl}
                onChange={setLogoUrl}
                maxLength={2000}
                placeholder="https://..."
              />
              <p className="help">{t('company.logoHelp')}</p>
            </div>
          </div>
          <div className="field">
            <label htmlFor="comp-industry">{t('company.industry')}</label>
            <select
              id="comp-industry"
              value={industry}
              onChange={e => setIndustry(e.target.value)}
            >
              <option value="">{t('選択してください')}</option>
              {INDUSTRY_OPTIONS.map(opt => (
                <option key={opt.value} value={opt.value}>
                  {language === 'vi' ? opt.labelVi : opt.labelJa}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="comp-size">{t('company.sizeBand')}</label>
            <select id="comp-size" value={sizeBand} onChange={e => setSizeBand(e.target.value)}>
              <option value="">{t('選択してください')}</option>
              {COMPANY_SIZE_OPTIONS.map(opt => (
                <option key={opt.value} value={opt.value}>
                  {language === 'vi' ? opt.labelVi : opt.labelJa}
                </option>
              ))}
              {/* A free-text value saved before the list existed stays selectable until changed. */}
              {company.sizeBand && !COMPANY_SIZE_OPTIONS.some(opt => opt.value === company.sizeBand) && (
                <option value={company.sizeBand}>{company.sizeBand}</option>
              )}
            </select>
          </div>
          <div className="field">
            <label htmlFor="comp-location">{t('company.location')}</label>
            <select
              id="comp-location"
              value={location}
              onChange={e => setLocation(e.target.value)}
            >
              <option value="">{t('選択してください')}</option>
              {LOCATION_OPTIONS.map(opt => (
                <option key={opt.value} value={opt.value}>
                  {language === 'vi' ? opt.labelVi : opt.labelJa}
                </option>
              ))}
            </select>
          </div>
          <Field
            name="address"
            label="company.address"
            value={address}
            onChange={setAddress}
            maxLength={COMPANY_ADDRESS_MAX_LENGTH}
            placeholder="company.addressPlaceholder"
          />
          <Field
            name="websiteUrl"
            label="company.website"
            type="url"
            value={websiteUrl}
            onChange={setWebsiteUrl}
            placeholder="https://..."
            full
          />
          <Field
            name="description"
            label="company.description"
            value={description}
            onChange={setDescription}
            multiline
            full
            maxLength={1500}
          />
          <Field
            name="workEnvironment"
            label="company.workEnvironment"
            value={workEnvironment}
            onChange={setWorkEnvironment}
            multiline
            full
            maxLength={1000}
          />
          <Field
            name="cultureTags"
            label="company.cultureTags"
            value={cultureTagsText}
            onChange={setCultureTagsText}
            full
            maxLength={300}
          />
          <h2 className="field full form-section-title">{t('company.internInfoSection')}</h2>
          <p className="field full help">{t('company.internInfoHelp')}</p>
          <Field
            name="products"
            label="company.products"
            value={products}
            onChange={setProducts}
            multiline
            full
            maxLength={COMPANY_PRODUCTS_MAX_LENGTH}
            placeholder="company.productsPlaceholder"
          />
          <Field
            name="businessContent"
            label="company.businessContent"
            value={businessContent}
            onChange={setBusinessContent}
            multiline
            full
            maxLength={COMPANY_BUSINESS_CONTENT_MAX_LENGTH}
            placeholder="company.businessContentPlaceholder"
          />
          <Field
            name="mentorSystem"
            label="company.mentorSystem"
            value={mentorSystem}
            onChange={setMentorSystem}
            multiline
            full
            maxLength={COMPANY_MENTOR_SYSTEM_MAX_LENGTH}
            placeholder="company.mentorSystemPlaceholder"
          />
          <div className="field full">
            <label htmlFor="comp-selection-steps">{t('company.selectionSteps')}</label>
            <textarea
              id="comp-selection-steps"
              rows={5}
              value={selectionStepsText}
              maxLength={(SELECTION_STEP_MAX_LENGTH + 1) * SELECTION_STEPS_MAX}
              aria-invalid={stepsInvalid ? true : undefined}
              aria-describedby="comp-selection-steps-hint"
              placeholder={t('company.selectionStepsPlaceholder')}
              onChange={e => setSelectionStepsText(e.target.value)}
            />
            <span className={`tiny field-hint${stepsInvalid ? ' field-error' : ' muted'}`} id="comp-selection-steps-hint">
              {t('company.selectionStepsHint', {max: SELECTION_STEPS_MAX, chars: SELECTION_STEP_MAX_LENGTH})}
              {t('app.progressSuffix', {count: steps.length, max: SELECTION_STEPS_MAX})}
            </span>
            <div className="button-row">
              <button
                type="button"
                className="btn small"
                onClick={() => setSelectionStepsText(t('company.selectionStepsTemplate'))}
              >
                {t('company.selectionStepsUseTemplate')}
              </button>
            </div>
            {steps.length > 0 && (
              <ol className="selection-flow" aria-label={t('company.selectionStepsPreview')}>
                {steps.map((step, index) => (
                  <li key={`${index}-${step}`}>{step}</li>
                ))}
              </ol>
            )}
          </div>
          <Field
            name="contactMethod"
            label="company.contactMethod"
            value={contactMethod}
            onChange={setContactMethod}
            multiline
            full
            maxLength={COMPANY_CONTACT_METHOD_MAX_LENGTH}
            placeholder="company.contactMethodPlaceholder"
            hint="company.contactMethodHint"
          />
          <Field
            name="contactPerson"
            label="company.contactPerson"
            value={contactPerson}
            onChange={setContactPerson}
            maxLength={100}
          />
          <Field
            name="contactEmail"
            label="company.contactEmail"
            type="email"
            value={contactEmail}
            onChange={setContactEmail}
            maxLength={150}
          />
          <div className="field full">
            <div className="form-actions">
              <button type="submit" className="btn primary" disabled={saving}>
                {t('保存する')}
              </button>
              <ButtonLink to="/company">{t('一覧に戻る')}</ButtonLink>
            </div>
          </div>
        </form>
      </section>
    </>
  );
}
