import {useMemo} from 'react';
import {Link, useSearchParams} from 'react-router-dom';
import MatchBreakdown, {EligibilityBadge} from '../components/MatchBreakdown';
import {ButtonLink, Heading, PageState, ScoreRing} from '../components/ui';
import {computeMatch, hasSkillData} from '../features/matching/engine';
import {computeInternshipRecommendations} from '../features/recommendations/engine';
import {useApp} from '../state/AppContext';

/**
 * Task 10: per-listing match analysis. Lists open listings (published, not expired) in the
 * shared recommendation order; a listing passed as ?internship= is shown even when it is no
 * longer open (e.g. from application history), flagged as not accepting applications.
 */
export default function Matching() {
  const {studentBundle, internships, companies, loadError, retryLoad, t} = useApp();
  const [params, setParams] = useSearchParams();
  const requestedId = params.get('internship') || '';

  const matches = useMemo(() => {
    if (!studentBundle) return [];
    return computeInternshipRecommendations({
      student: studentBundle.profile,
      studentSkills: studentBundle.skills,
      projects: studentBundle.projects,
      achievements: studentBundle.achievements,
      internships,
      companies,
    });
  }, [companies, internships, studentBundle]);

  const requestedClosed = useMemo(() => {
    if (!studentBundle || !requestedId || matches.some(m => m.internship.id === requestedId)) return null;
    const internship = internships.find(item => item.id === requestedId);
    if (!internship) return null;
    return {
      internship,
      company: companies.find(c => c.id === internship.companyId),
      match: computeMatch({
        student: studentBundle.profile,
        studentSkills: studentBundle.skills,
        projects: studentBundle.projects,
        achievements: studentBundle.achievements,
        internship,
      }),
    };
  }, [companies, internships, matches, requestedId, studentBundle]);

  if (!studentBundle) {
    return loadError ? (
      <PageState title="matching.title" message="app.loadError" onRetry={() => void retryLoad()} />
    ) : (
      <PageState
        title="matching.title"
        message="app.profileMissing"
        actionTo="/profile"
        actionLabel="app.createProfile"
      />
    );
  }

  const hasData = hasSkillData(studentBundle.skills, studentBundle.projects, studentBundle.achievements);
  const activeEntry = requestedClosed || matches.find(m => m.internship.id === requestedId) || matches[0];

  function select(id: string) {
    setParams({internship: id}, {replace: true});
  }

  return (
    <>
      <Heading title="matching.title" description="matching.subtitle">
        <ButtonLink to="/projects">{t('nav.sProjects')}</ButtonLink>
      </Heading>

      <div className="info tiny">{t('matching.disclaimer')}</div>

      {!hasData && (
        <div className="info">
          {t('matching.noSkillData')}{' '}
          <Link to="/profile">{t('matching.addSkillsCta')}</Link>
        </div>
      )}

      {activeEntry ? (
        <>
          <section className="panel">
            <div className="field" style={{maxWidth: '460px'}}>
              <label htmlFor="match-select">{t('candidates.selectListing')}</label>
              <select id="match-select" value={activeEntry.internship.id} onChange={e => select(e.target.value)}>
                {requestedClosed && (
                  <option value={requestedClosed.internship.id}>
                    {requestedClosed.company?.name} — {requestedClosed.internship.title}
                  </option>
                )}
                {matches.map(entry => (
                  <option key={entry.internship.id} value={entry.internship.id}>
                    {entry.company.name} — {entry.internship.title} (
                    {entry.match.score === null ? '—' : `${entry.match.score}%`})
                  </option>
                ))}
              </select>
            </div>
            {activeEntry === requestedClosed && (
              <p className="tiny muted" role="note">
                {t('matching.notOpenSelected')}
              </p>
            )}
            <MatchBreakdown
              match={activeEntry.match}
              projects={studentBundle.projects}
              achievements={studentBundle.achievements}
              studentId={studentBundle.profile.userId}
              internshipId={activeEntry.internship.id}
            />
            <div className="button-row" style={{marginTop: '12px'}}>
              <ButtonLink to={`/internships/${encodeURIComponent(activeEntry.internship.id)}#apply`} primary>
                {t('applications.applyHeading')}
              </ButtonLink>
              <ButtonLink to="/profile">{t('プロフィールを編集')}</ButtonLink>
              <ButtonLink to="/projects?new=1">{t('プロジェクトを追加')}</ButtonLink>
            </div>
          </section>

          {matches.length > 0 && (
            <section className="panel">
              <h2>{t('dashboard.recommendedListings')}</h2>
              <p className="tiny muted">{t('dashboard.recommendedListingsDesc')}</p>
              <div className="cards-grid">
                {matches.map(entry => (
                  <div className="card-item" key={entry.internship.id}>
                    <div className="card-item-head">
                      <div>
                        <h3>{entry.internship.title}</h3>
                        <span className="tiny muted">{entry.company.name}</span>
                      </div>
                      <ScoreRing score={entry.match.score} label={t('matching.scoreLabel')} />
                    </div>
                    <div className="heading-badges">
                      <EligibilityBadge eligibility={entry.match.eligibility} />
                    </div>
                    <div className="button-row">
                      <button
                        type="button"
                        className="btn small"
                        aria-pressed={entry.internship.id === activeEntry.internship.id}
                        onClick={() => select(entry.internship.id)}
                      >
                        {t('詳細を見る')}
                      </button>
                      <ButtonLink to={`/internships/${encodeURIComponent(entry.internship.id)}#apply`} primary small>
                        {t('applications.applyHeading')}
                      </ButtonLink>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      ) : (
        <div className="empty">
          <p>{t('dashboard.noRecommendations')}</p>
          <ButtonLink to="/internships">{t('nav.sInternships')}</ButtonLink>
        </div>
      )}
    </>
  );
}
