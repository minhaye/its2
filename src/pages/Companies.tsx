import {useMemo} from 'react';
import {Link, useParams, useSearchParams} from 'react-router-dom';
import {
  Avatar,
  ButtonLink,
  DateOnly,
  DeadlineBadge,
  ExpandableText,
  ExternalLink,
  Heading,
  NotFound,
  SkillBadges,
} from '../components/ui';
import {isListingOpen} from '../features/matching/engine';
import {
  INDUSTRY_OPTIONS,
  LOCATION_OPTIONS,
  getCompanySizeLabel,
  getDurationLabel,
  getIndustryLabel,
  getLocationLabel,
} from '../features/skills/catalog';
import type {CompanyModel} from '../features/types';
import {isContactReleasedToStudent} from '../lib/domainRules';
import {useApp} from '../state/AppContext';

function CultureTags({tags}: {tags: string[]}) {
  // Culture tags are company-authored content: shown as typed, never translated.
  if (!tags.length) return null;
  return (
    <div className="tags">
      {tags.map((tag, index) => (
        <span className="tag" key={`${index}-${tag}`}>
          {tag}
        </span>
      ))}
    </div>
  );
}

/** Student company directory: search by name/description, filter by industry/location. Filters live in the URL. */
export function CompaniesList() {
  const {companies, internships, language, t} = useApp();
  const [params, setParams] = useSearchParams();
  const query = params.get('q') || '';
  const industry = params.get('industry') || '';
  const location = params.get('location') || '';
  const onlyOpen = params.get('open') === '1';

  function update(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, {replace: true});
  }

  const openCountByCompany = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of internships) {
      if (isListingOpen(item)) counts.set(item.companyId, (counts.get(item.companyId) || 0) + 1);
    }
    return counts;
  }, [internships]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return companies
      .filter(company => {
        if (industry && company.industry !== industry) return false;
        if (location && company.location !== location) return false;
        if (onlyOpen && !openCountByCompany.get(company.id)) return false;
        if (q) {
          const haystack =
            `${company.name} ${company.description} ${company.workEnvironment} ${company.cultureTags.join(' ')}`.toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort(
        (a, b) =>
          (openCountByCompany.get(b.id) || 0) - (openCountByCompany.get(a.id) || 0) ||
          (a.name < b.name ? -1 : a.name > b.name ? 1 : 0),
      );
  }, [companies, industry, location, onlyOpen, openCountByCompany, query]);

  return (
    <>
      <Heading title="companies.title" description="companies.subtitle">
        <ButtonLink to="/internships">{t('nav.sInternships')}</ButtonLink>
      </Heading>

      <section className="panel">
        <div className="filter-panel">
          <div className="field">
            <label htmlFor="company-keyword">{t('companies.keyword')}</label>
            <input id="company-keyword" type="search" value={query} onChange={e => update('q', e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="company-industry">{t('company.industry')}</label>
            <select id="company-industry" value={industry} onChange={e => update('industry', e.target.value)}>
              <option value="">{t('search.allIndustries')}</option>
              {INDUSTRY_OPTIONS.map(opt => (
                <option key={opt.value} value={opt.value}>
                  {language === 'vi' ? opt.labelVi : opt.labelJa}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="company-location">{t('company.location')}</label>
            <select id="company-location" value={location} onChange={e => update('location', e.target.value)}>
              <option value="">{t('search.allLocations')}</option>
              {LOCATION_OPTIONS.map(opt => (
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
              <input type="checkbox" checked={onlyOpen} onChange={e => update('open', e.target.checked ? '1' : '')} />
              {t('companies.onlyOpen')}
            </label>
            <button type="button" className="btn small" onClick={() => setParams(new URLSearchParams(), {replace: true})}>
              {t('search.resetFilters')}
            </button>
          </div>
          <strong className="tiny">{t('companies.resultsCount', {count: results.length})}</strong>
        </div>
      </section>

      {results.length ? (
        <div className="cards-grid">
          {results.map(company => (
            <CompanyCard key={company.id} company={company} openCount={openCountByCompany.get(company.id) || 0} />
          ))}
        </div>
      ) : (
        <div className="empty">
          <p>{t('companies.empty')}</p>
          <button type="button" className="btn" onClick={() => setParams(new URLSearchParams(), {replace: true})}>
            {t('search.resetFilters')}
          </button>
        </div>
      )}
    </>
  );
}

function CompanyCard({company, openCount}: {company: CompanyModel; openCount: number}) {
  const {language, t} = useApp();
  const path = `/companies/${encodeURIComponent(company.id)}`;
  return (
    <article className="card-item">
      <div className="card-item-head">
        <div className="card-title-logo">
          <Avatar url={company.logoUrl} name={company.name} className="avatar logo-sm" />
          <div>
            <h3>
              <Link to={path}>{company.name}</Link>
            </h3>
            <span className="tiny muted">
              {getIndustryLabel(company.industry, language)} / {getLocationLabel(company.location, language)}
            </span>
          </div>
        </div>
        <span className={`status ${openCount ? 'accepted' : ''}`}>
          {openCount ? t('companies.openListings', {count: openCount}) : t('company.statusClosed')}
        </span>
      </div>
      <ExpandableText text={company.description} />
      <CultureTags tags={company.cultureTags} />
      <div className="button-row">
        <ButtonLink to={path} small primary>
          {t('companies.viewCompany')}
        </ButtonLink>
      </div>
    </article>
  );
}

export function CompanyPublicDetail() {
  const {id} = useParams();
  const {companies, internships, applications, scouts, user, language, t} = useApp();
  const company = companies.find(item => item.id === id);
  const openListings = useMemo(
    () =>
      internships
        .filter(item => item.companyId === id && isListingOpen(item))
        .sort((a, b) => (a.applicationDeadline || '9999') < (b.applicationDeadline || '9999') ? -1 : 1),
    [id, internships],
  );

  if (!company) return <NotFound message="companies.notFound" to="/companies" />;
  // Without an email, tell "not released to you yet" apart from "the company has not entered one".
  const contactReleased = user ? isContactReleasedToStudent(company.id, user.id, applications, scouts) : false;

  return (
    <>
      <Heading rawTitle={company.name} rawDescription={getIndustryLabel(company.industry, language)}>
        <ButtonLink to="/companies">{t('companies.backToList')}</ButtonLink>
      </Heading>

      <section className="panel">
        <div className="person-header">
          <Avatar url={company.logoUrl} name={company.name} />
          <p className="muted">
            {getIndustryLabel(company.industry, language)} / {getLocationLabel(company.location, language)}
          </p>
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
          <dt>{t('companies.culture')}</dt>
          <dd>{company.cultureTags.length ? <CultureTags tags={company.cultureTags} /> : t('common.undisclosed')}</dd>
          {company.websiteUrl && (
            <>
              <dt>{t('company.website')}</dt>
              <dd>
                <ExternalLink url={company.websiteUrl}>{company.websiteUrl}</ExternalLink>
              </dd>
            </>
          )}
          {/* Task 07 ①: contact details, only present when the backend released them to this student. */}
          {company.contactPerson || company.contactEmail ? (
            <>
              {company.contactPerson && (
                <>
                  <dt>{t('company.contactPerson')}</dt>
                  <dd>{company.contactPerson}</dd>
                </>
              )}
              <dt>{t('company.contactEmail')}</dt>
              {company.contactEmail ? (
                <dd>{company.contactEmail}</dd>
              ) : (
                <dd className="tiny muted">{t('company.contactEmailNotProvided')}</dd>
              )}
            </>
          ) : (
            <>
              <dt>{t('company.contactEmail')}</dt>
              <dd className="tiny muted">{t(contactReleased ? 'company.contactNotProvided' : 'company.contactHidden')}</dd>
            </>
          )}
        </dl>
      </section>

      <section className="panel">
        <h2>
          {t('companies.listingsHeading')} ({openListings.length})
        </h2>
        {openListings.length ? (
          openListings.map(item => {
            const requiredSet = new Set(item.skills.filter(s => s.importance === 'required').map(s => s.skillId));
            return (
              <div className="project-row" key={item.id}>
                <div className="project-row-head">
                  <div>
                    <h3>
                      <Link to={`/internships/${encodeURIComponent(item.id)}`}>{item.title}</Link>
                    </h3>
                    <span className="tiny muted">
                      {getLocationLabel(item.location, language)} · {getDurationLabel(item.duration, language)} ·{' '}
                      {t('company.deadline')}
                      {t('app.colon')}
                      <DateOnly value={item.applicationDeadline} />
                    </span>
                  </div>
                  <DeadlineBadge deadline={item.applicationDeadline} status={item.status} />
                </div>
                <SkillBadges skillIds={item.skills.map(s => s.skillId)} requiredSet={requiredSet} />
              </div>
            );
          })
        ) : (
          <div className="empty">
            <p>{t('companies.noListings')}</p>
            <ButtonLink to="/companies">{t('companies.backToList')}</ButtonLink>
          </div>
        )}
      </section>
    </>
  );
}
