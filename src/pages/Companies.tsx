import {useMemo} from 'react';
import {Link, useParams} from 'react-router-dom';
import {
  Avatar,
  ButtonLink,
  DateOnly,
  DeadlineBadge,
  ExpandableText,
  ExternalLink,
  Heading,
  NotFound,
  SelectionFlow,
  SkillBadges,
  Status,
} from '../components/ui';
import {computeMatch, isListingOpen, type MatchResult} from '../features/matching/engine';
import {formatSalary} from '../features/internships/salary';
import {
  INDUSTRY_OPTIONS,
  LOCATION_OPTIONS,
  getCompanySizeLabel,
  getDurationLabel,
  getIndustryLabel,
  getLocationLabel,
} from '../features/skills/catalog';
import type {ApplicationModel, CompanyModel, InternshipModel} from '../features/types';
import {isContactReleasedToStudent} from '../lib/domainRules';
import {useUrlFilterState} from '../lib/urlState';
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

interface CompanyFilters {
  q: string;
  industry: string;
  location: string;
  open: boolean;
}

const EMPTY_COMPANY_FILTERS: CompanyFilters = {q: '', industry: '', location: '', open: false};

function readCompanyFilters(params: URLSearchParams): CompanyFilters {
  return {
    q: params.get('q') || '',
    industry: params.get('industry') || '',
    location: params.get('location') || '',
    open: params.get('open') === '1',
  };
}

function writeCompanyFilters(filters: CompanyFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.q) params.set('q', filters.q);
  if (filters.industry) params.set('industry', filters.industry);
  if (filters.location) params.set('location', filters.location);
  if (filters.open) params.set('open', '1');
  return params;
}

/** One open listing of a company, as shown on its card in the company list. */
interface ListingSummary {
  internship: InternshipModel;
  match?: MatchResult;
  application?: ApplicationModel;
}

/** Roles shown on a company card before "more listings". */
const CARD_LISTINGS_MAX = 3;

/** Student company directory: search by name/description, filter by industry/location. Filters live in the URL. */
export function CompaniesList() {
  const {companies, internships, applications, studentBundle, user, language, t} = useApp();
  // Mirrored to the URL; kept in React state so typing (including IME input) is never lost.
  const [filters, setFilters] = useUrlFilterState(readCompanyFilters, writeCompanyFilters);
  const {q: query, industry, location, open: onlyOpen} = filters;

  function update(key: 'q' | 'industry' | 'location' | 'open', value: string) {
    setFilters(prev => ({...prev, [key]: key === 'open' ? value === '1' : value}));
  }

  const openCountByCompany = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of internships) {
      if (isListingOpen(item)) counts.set(item.companyId, (counts.get(item.companyId) || 0) + 1);
    }
    return counts;
  }, [internships]);

  // MVP修正方針 UI ②: each card puts the open roles first, with pay, the student's match (the
  // same computeMatch as the search page) and the student's application status.
  const listingsByCompany = useMemo(() => {
    const byCompany = new Map<string, ListingSummary[]>();
    for (const internship of internships) {
      if (!isListingOpen(internship)) continue;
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
      const application = applications.find(a => a.internshipId === internship.id);
      const list = byCompany.get(internship.companyId) || [];
      list.push({internship, match, application});
      byCompany.set(internship.companyId, list);
    }
    for (const list of byCompany.values()) {
      list.sort((a, b) => (b.match?.score ?? -1) - (a.match?.score ?? -1));
    }
    return byCompany;
  }, [applications, internships, studentBundle, user]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return companies
      .filter(company => {
        if (industry && company.industry !== industry) return false;
        if (location && company.location !== location) return false;
        if (onlyOpen && !openCountByCompany.get(company.id)) return false;
        if (q) {
          const haystack =
            `${company.name} ${company.description} ${company.products} ${company.businessContent} ${company.workEnvironment} ${company.cultureTags.join(' ')}`.toLowerCase();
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
            <button type="button" className="btn small" onClick={() => setFilters(EMPTY_COMPANY_FILTERS)}>
              {t('search.resetFilters')}
            </button>
          </div>
          <strong className="tiny">{t('companies.resultsCount', {count: results.length})}</strong>
        </div>
      </section>

      {results.length ? (
        <div className="cards-grid">
          {results.map(company => (
            <CompanyCard
              key={company.id}
              company={company}
              openCount={openCountByCompany.get(company.id) || 0}
              listings={listingsByCompany.get(company.id) || []}
            />
          ))}
        </div>
      ) : (
        <div className="empty">
          <p>{t('companies.empty')}</p>
          <button type="button" className="btn" onClick={() => setFilters(EMPTY_COMPANY_FILTERS)}>
            {t('search.resetFilters')}
          </button>
        </div>
      )}
    </>
  );
}

function CompanyCard({
  company,
  openCount,
  listings,
}: {
  company: CompanyModel;
  openCount: number;
  listings: ListingSummary[];
}) {
  const {language, t, user} = useApp();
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
      {listings.length > 0 && (
        <div className="company-card-listings">
          <h4 className="tiny muted">{t('companies.openRolesHeading')}</h4>
          <ul className="plain-list">
            {listings.slice(0, CARD_LISTINGS_MAX).map(({internship, match, application}) => (
              <li key={internship.id} className="company-card-listing">
                <div className="company-card-listing-main">
                  <Link to={`/internships/${encodeURIComponent(internship.id)}`}>{internship.title}</Link>
                  <span className="tiny">
                    <span className="muted">
                      {t('salary.label')}
                      {t('app.colon')}
                    </span>
                    {formatSalary(internship, language, t)}
                  </span>
                </div>
                <div className="company-card-listing-side">
                  {match && match.score !== null && (
                    <span className={`match-pill score-${match.score >= 75 ? 'high' : match.score >= 50 ? 'mid' : 'low'}`}>
                      {t('companies.matchScore', {score: match.score})}
                    </span>
                  )}
                  {application ? (
                    <Status value={application.status} context="application" interviewAt={application.interviewAt} />
                  ) : (
                    user?.role === 'student' && <span className="tiny muted">{t('companies.notApplied')}</span>
                  )}
                </div>
              </li>
            ))}
          </ul>
          {listings.length > CARD_LISTINGS_MAX && (
            <Link className="tiny" to={path}>
              {t('companies.moreListings', {count: listings.length - CARD_LISTINGS_MAX})}
            </Link>
          )}
        </div>
      )}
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
        </dl>
      </section>

      {/* MVP修正方針 F2 ①②: what interns do and how selection works, in one organized panel. */}
      <section className="panel">
        <h2>{t('companies.internInfoHeading')}</h2>
        <dl className="kv">
          <dt>{t('company.products')}</dt>
          <dd className="text-pre">{company.products || t('common.undisclosed')}</dd>
          <dt>{t('company.businessContent')}</dt>
          <dd className="text-pre">{company.businessContent || t('common.undisclosed')}</dd>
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
          {t('companies.listingsHeading')}{t('app.countSuffix', {count: openListings.length})}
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
