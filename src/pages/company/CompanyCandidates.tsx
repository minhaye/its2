import {useEffect, useMemo, useState} from 'react';
import {Link, useSearchParams} from 'react-router-dom';
import {insufficientKey, ReasonList} from '../../components/MatchBreakdown';
import {Avatar, ButtonLink, Heading, ScoreRing, SkillBadges, Status} from '../../components/ui';
import {isListingOpen, rankCandidates, computeMatch, type MatchResult} from '../../features/matching/engine';
import {getSkillLabel} from '../../features/skills/catalog';
import type {StudentPortfolioBundle} from '../../features/types';
import {isScoutableVisibility} from '../../lib/domainRules';
import {useApp} from '../../state/AppContext';

type Candidate = {bundle: StudentPortfolioBundle; match: MatchResult};

/**
 * Company candidate search (Task 11): pick one of the company's OPEN listings, score every
 * searchable student with the shared matching engine, rank by score (no-score candidates in a
 * separate group) and explain each result. The score is reference only (Task 12 ⑧).
 */
export default function CompanyCandidates() {
  const {user, language, skills, internships, visibleStudents, applications, scouts, t} = useApp();
  const [query] = useSearchParams();
  const myListings = useMemo(
    () => internships.filter(j => j.companyId === user?.companyId),
    [internships, user?.companyId],
  );
  // Task 11 ① / Task 07 ⑥: only listings that are published and before their deadline.
  const openListings = useMemo(() => myListings.filter(j => isListingOpen(j)), [myListings]);

  const [selectedInternshipId, setSelectedInternshipId] = useState(() => {
    const requested = query.get('internship') || '';
    return openListings.some(j => j.id === requested) ? requested : openListings[0]?.id || '';
  });
  const [searchText, setSearchText] = useState('');
  const [minScore, setMinScore] = useState(0);
  const [evidencedOnly, setEvidencedOnly] = useState(false);
  const [conditionsOnly, setConditionsOnly] = useState(false);

  useEffect(() => {
    if (openListings.length > 0 && !openListings.some(j => j.id === selectedInternshipId)) {
      setSelectedInternshipId(openListings[0].id);
    }
  }, [openListings, selectedInternshipId]);

  const activeListing = openListings.find(j => j.id === selectedInternshipId);

  const {ranked, insufficientData} = useMemo(() => {
    if (!activeListing) return {ranked: [] as Candidate[], insufficientData: [] as Candidate[]};
    const q = searchText.trim().toLowerCase();
    const candidates: Candidate[] = visibleStudents
      .map(bundle => ({
        bundle,
        match: computeMatch({
          student: bundle.profile,
          studentSkills: bundle.skills,
          projects: bundle.projects,
          achievements: bundle.achievements,
          internship: activeListing,
        }),
      }))
      .filter(({bundle, match}) => {
        if (minScore > 0 && (match.score === null || match.score < minScore)) return false;
        if (evidencedOnly && !match.matchedSkills.some(m => m.evidenced)) return false;
        if (conditionsOnly && !match.conditionsSatisfied) return false;
        if (q) {
          const skillMap = new Map(skills.map(s => [s.id, s]));
          const skillNames = [
            ...bundle.skills.map(s => s.skillId),
            ...bundle.projects.flatMap(p => p.skillIds),
            ...bundle.achievements.flatMap(a => a.skillIds),
          ]
            .map(id => {
              const sk = skillMap.get(id);
              return sk
                ? `${sk.slug} ${sk.labelJa} ${sk.labelVi} ${sk.aliases.join(' ')}`
                : getSkillLabel(id, language, skills);
            })
            .join(' ');
          const projNames = bundle.projects.map(p => p.title).join(' ');
          const achNames = bundle.achievements.map(a => a.title).join(' ');
          const haystack =
            `${bundle.profile.fullName} ${bundle.profile.university} ${bundle.profile.major} ${skillNames} ${projNames} ${achNames}`.toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      });
    return rankCandidates(candidates, item => item.match);
  }, [activeListing, conditionsOnly, evidencedOnly, language, minScore, searchText, skills, visibleStudents]);

  if (!user || user.role !== 'company') return null;

  const hasFilters = Boolean(searchText.trim()) || minScore > 0 || evidencedOnly || conditionsOnly;
  const clearFilters = () => {
    setSearchText('');
    setMinScore(0);
    setEvidencedOnly(false);
    setConditionsOnly(false);
  };

  function renderCard({bundle, match}: Candidate) {
    const {profile} = bundle;
    const evidencedSet = new Set(match.matchedSkills.filter(m => m.evidenced).map(m => m.skillId));
    // Evidence projects that back the matched skills (Task 11 ⑤), not just any project.
    const evidenceProjectIds = new Set(match.matchedSkills.flatMap(m => m.projectIds));
    const evidenceProjects = bundle.projects.filter(p => evidenceProjectIds.has(p.id));
    const conditions = match.unmetConditions.filter(c => c !== 'insufficient_profile_data');
    const listingId = activeListing!.id;
    const application = applications.find(a => a.studentId === profile.userId && a.internshipId === listingId);
    const activeScout = scouts.find(
      s => s.studentId === profile.userId && s.internshipId === listingId && s.status !== 'declined',
    );
    const portfolioPath = `/portfolio?student=${encodeURIComponent(profile.userId)}`;
    return (
      <article className="card-item" key={profile.userId}>
        <div className="card-item-head">
          <div className="card-title-logo">
            <Avatar url={profile.avatarUrl} name={profile.fullName} className="avatar logo-sm" />
            <div>
              <h3>
                <Link to={portfolioPath}>{profile.fullName}</Link>
              </h3>
              <span className="tiny muted">
                {[profile.university, profile.major, profile.academicYear && t(profile.academicYear)]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </div>
          </div>
          <ScoreRing score={match.score} label={t('matching.scoreLabel')} />
        </div>

        {(application || activeScout) && (
          <div className="heading-badges">
            {application && (
              <span className="tiny muted">
                {t('candidates.applied')} <Status value={application.status} context="application" />
              </span>
            )}
            {activeScout && (
              <span className="tiny muted">
                {t('candidates.scouted')} <Status value={activeScout.status} context="scout" />
              </span>
            )}
          </div>
        )}

        {profile.careerGoal && <p className="tiny muted candidate-goal">{profile.careerGoal}</p>}

        {match.score === null ? (
          <p className="tiny muted">{t(insufficientKey(match, 'company'))}</p>
        ) : (
          <ReasonList reasons={match.reasons} limit={3} audience="company" />
        )}

        <div>
          <div className="tiny muted">{t('matching.matchedSkills')}</div>
          <SkillBadges
            skillIds={match.matchedSkills.map(m => m.skillId)}
            evidencedSet={evidencedSet}
            emptyLabel="なし"
          />
        </div>

        {match.missingRequiredSkillIds.length > 0 && (
          <div>
            <div className="tiny muted">{t('matching.missingRequired')}</div>
            <SkillBadges skillIds={match.missingRequiredSkillIds} />
          </div>
        )}
        {match.missingPreferredSkillIds.length > 0 && (
          <div>
            <div className="tiny muted">{t('matching.missingPreferred')}</div>
            <SkillBadges skillIds={match.missingPreferredSkillIds} />
          </div>
        )}

        {evidenceProjects.length > 0 && (
          <div>
            <div className="tiny muted">{t('portfolio.linkedEvidence')}</div>
            <div className="evidence-links">
              {evidenceProjects.slice(0, 3).map(proj => (
                <Link key={proj.id} to={`${portfolioPath}&project=${encodeURIComponent(proj.id)}`}>
                  {proj.title}
                </Link>
              ))}
            </div>
          </div>
        )}

        {conditions.length > 0 && (
          <div>
            <div className="tiny muted">{t('matching.unmetConditions')}</div>
            <ul className="check-list tiny">
              {conditions.map(cond => (
                <li key={cond}>{t(`matching.cond.${cond}`)}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="button-row">
          <ButtonLink to={portfolioPath} small>
            {t('candidates.viewPortfolio')}
          </ButtonLink>
          {!activeScout && isScoutableVisibility(profile.portfolioVisibility) && (
            <ButtonLink
              to={`/company/scouts?student=${encodeURIComponent(profile.userId)}&internship=${encodeURIComponent(listingId)}`}
              primary
              small
            >
              {t('candidates.sendScout')}
            </ButtonLink>
          )}
          {!activeScout && !isScoutableVisibility(profile.portfolioVisibility) && (
            <span className="tiny muted">{t('candidates.scoutUnavailablePrivate')}</span>
          )}
        </div>
      </article>
    );
  }

  return (
    <>
      <Heading title="candidates.title" description="candidates.subtitle" />

      {!openListings.length ? (
        <div className="empty">
          <p>{t(myListings.length ? 'candidates.noOpenListing' : '先に募集情報を登録してください。')}</p>
          <ButtonLink to={myListings.length ? '/company/internships' : '/company/internships?new=1'} primary>
            {t(myListings.length ? 'nav.cInternships' : 'company.createListing')}
          </ButtonLink>
        </div>
      ) : (
        <>
          <section className="panel">
            <div className="filter-panel">
              <div className="field">
                <label htmlFor="cand-listing">{t('candidates.selectListing')}</label>
                <select
                  id="cand-listing"
                  value={selectedInternshipId}
                  onChange={e => setSelectedInternshipId(e.target.value)}
                >
                  {openListings.map(item => (
                    <option key={item.id} value={item.id}>
                      {item.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="cand-search">{t('学生を検索')}</label>
                <input
                  id="cand-search"
                  type="search"
                  placeholder={t('名前・専攻・スキルを入力')}
                  value={searchText}
                  onChange={e => setSearchText(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="cand-min-score">{t('candidates.minScore')}</label>
                <select id="cand-min-score" value={minScore} onChange={e => setMinScore(Number(e.target.value))}>
                  <option value={0}>{t('candidates.anyScore')}</option>
                  <option value={40}>40%+</option>
                  <option value={60}>60%+</option>
                  <option value={80}>80%+</option>
                </select>
              </div>
            </div>
            <div className="filter-meta-row">
              <div className="chip-grid">
                <label className={`chip-toggle${evidencedOnly ? ' selected' : ''}`}>
                  <input type="checkbox" checked={evidencedOnly} onChange={e => setEvidencedOnly(e.target.checked)} />
                  {t('candidates.evidencedOnly')}
                </label>
                <label className={`chip-toggle${conditionsOnly ? ' selected' : ''}`}>
                  <input type="checkbox" checked={conditionsOnly} onChange={e => setConditionsOnly(e.target.checked)} />
                  {t('candidates.conditionsOnly')}
                </label>
                {hasFilters && (
                  <button type="button" className="btn small plain" onClick={clearFilters}>
                    {t('candidates.clearFilters')}
                  </button>
                )}
              </div>
              <strong className="tiny">
                {t('search.resultsCount', {count: ranked.length + insufficientData.length})}
              </strong>
            </div>
          </section>

          <p className="tiny muted">{t('matching.disclaimer')}</p>

          {ranked.length ? (
            <div className="cards-grid">{ranked.map(renderCard)}</div>
          ) : (
            <div className="empty">
              <p>{t('学生が見つかりません。')}</p>
              {hasFilters && (
                <button type="button" className="btn small" onClick={clearFilters}>
                  {t('candidates.clearFilters')}
                </button>
              )}
            </div>
          )}

          {insufficientData.length > 0 && (
            <section className="candidate-group">
              <h2 className="section-title">
                {t('candidates.insufficientGroup')}{t('app.countSuffix', {count: insufficientData.length})}
              </h2>
              {activeListing && activeListing.skills.length === 0 ? (
                // Task 10 ⑦: the listing, not the students, is missing the data; point to the fix.
                <p className="tiny muted">
                  {t('candidates.noListingSkillsDesc')}{' '}
                  <Link to={`/company/internships?edit=${encodeURIComponent(activeListing.id)}`}>
                    {t('matching.addListingSkillsCta')}
                  </Link>
                </p>
              ) : (
                <p className="tiny muted">{t('candidates.insufficientGroupDesc')}</p>
              )}
              <div className="cards-grid">{insufficientData.map(renderCard)}</div>
            </section>
          )}
        </>
      )}
    </>
  );
}
