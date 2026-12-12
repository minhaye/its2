import {Link} from 'react-router-dom';
import {isProjectEvidence} from '../features/matching/engine';
import {useApp} from '../state/AppContext';

interface GuideStep {
  done: boolean;
  title: string;
  desc: string;
  to: string;
  cta: string;
  primary?: boolean;
}

function GuidePanel({
  title,
  desc,
  steps,
  onDismiss,
}: {
  title: string;
  desc: string;
  steps: GuideStep[];
  onDismiss: () => void;
}) {
  const {t} = useApp();
  const doneCount = steps.filter(step => step.done).length;
  return (
    <section className="panel onboarding-panel" aria-label={t(title)}>
      <div className="project-row-head">
        <div>
          <h2>{t(title)}</h2>
          <p className="muted tiny">{t(desc)}</p>
          <div className="onboarding-progress">
            <div className="progress-track" aria-hidden="true">
              <div className="progress-bar" style={{width: `${Math.round((doneCount / steps.length) * 100)}%`}} />
            </div>
            <span>{t('onboarding.progress', {done: doneCount, total: steps.length})}</span>
          </div>
        </div>
        <button type="button" className="btn small" onClick={onDismiss}>
          {t('onboarding.dismiss')}
        </button>
      </div>
      <div className="onboarding-grid">
        {steps.map((step, index) => (
          <div key={step.title} className={`onboarding-step${step.done ? ' done' : ''}`}>
            <strong>
              <span className="step-check" aria-hidden="true">
                {step.done ? '✓' : index + 1}
              </span>
              {t(step.title)}
            </strong>
            <p className="tiny muted">{t(step.desc)}</p>
            <Link className={`btn small${step.primary ? ' primary' : ''}`} to={step.to}>
              {t(step.cta)}
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}

/**
 * Three-step setup guide with progress (Task 04 ④). Hidden once dismissed or once every
 * step is done, unless `forceOpen` (the "show guide" button) reopens it locally;
 * dismissing a reopened guide just calls `onClose`.
 */
export default function OnboardingGuide({forceOpen = false, onClose}: {forceOpen?: boolean; onClose?: () => void}) {
  const {user, studentBundle, internships, companies, applications, scouts, completeOnboarding} = useApp();
  if (!user || (user.onboardingCompleted && !forceOpen)) return null;

  function dismiss() {
    if (user?.onboardingCompleted) {
      onClose?.();
      return;
    }
    void completeOnboarding().then(ok => {
      if (ok) onClose?.();
    });
  }

  let steps: GuideStep[];
  let title: string;
  let desc: string;
  if (user.role === 'student') {
    const hasProfile = Boolean(studentBundle?.profile.major && studentBundle?.skills.length);
    // Same evidence rule as matching (Task 06 ④): a skill-linked project with contribution and result.
    const hasEvidence = Boolean(studentBundle?.projects.some(p => p.skillIds.length > 0 && isProjectEvidence(p)));
    title = 'onboarding.studentTitle';
    desc = 'onboarding.studentDesc';
    steps = [
      {done: hasProfile, title: 'onboarding.step1Title', desc: 'onboarding.step1Desc', to: '/profile', cta: 'nav.sProfile'},
      {done: hasEvidence, title: 'onboarding.step2Title', desc: 'onboarding.step2Desc', to: '/projects', cta: 'nav.sProjects'},
      {
        done: applications.length > 0,
        title: 'onboarding.step3Title',
        desc: 'onboarding.step3Desc',
        to: '/internships',
        cta: 'nav.sInternships',
        primary: true,
      },
    ];
  } else {
    const company = companies.find(c => c.id === user.companyId);
    const hasCompanyProfile = Boolean(company?.industry && company?.description);
    const hasPublished = internships.some(i => i.companyId === user.companyId && i.status === 'published');
    const hasReachedOut = scouts.length > 0 || applications.length > 0;
    title = 'onboarding.companyTitle';
    desc = 'onboarding.companyDesc';
    steps = [
      {done: hasCompanyProfile, title: 'onboarding.cStep1Title', desc: 'onboarding.cStep1Desc', to: '/company/profile', cta: 'nav.cProfile'},
      {done: hasPublished, title: 'onboarding.cStep2Title', desc: 'onboarding.cStep2Desc', to: '/company/internships', cta: 'nav.cInternships'},
      {
        done: hasReachedOut,
        title: 'onboarding.cStep3Title',
        desc: 'onboarding.cStep3Desc',
        to: '/company/candidates',
        cta: 'nav.cCandidates',
        primary: true,
      },
    ];
  }

  // Every step done and not explicitly reopened: the guide gets out of the way.
  if (!forceOpen && steps.every(step => step.done)) return null;
  return <GuidePanel title={title} desc={desc} steps={steps} onDismiss={dismiss} />;
}
