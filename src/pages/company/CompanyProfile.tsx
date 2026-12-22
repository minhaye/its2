import {useState, type FormEvent} from 'react';
import {Avatar, ButtonLink, Field, Heading, PageState} from '../../components/ui';
import {COMPANY_SIZE_OPTIONS, INDUSTRY_OPTIONS, LOCATION_OPTIONS} from '../../features/skills/catalog';
import type {CompanyModel} from '../../features/types';
import {COMPANY_ADDRESS_MAX_LENGTH, isValidOptionalImageUrl} from '../../lib/domainRules';
import {useApp} from '../../state/AppContext';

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
  const [cultureTagsText, setCultureTagsText] = useState(company.cultureTags.join(', '));
  const [contactPerson, setContactPerson] = useState(company.contactPerson || '');
  const [contactEmail, setContactEmail] = useState(company.contactEmail || '');
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving || !name.trim()) return;
    const trimmedLogo = logoUrl.trim();
    if (!isValidOptionalImageUrl(trimmedLogo)) {
      setNotice('errors.image_url_invalid', 'error');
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
