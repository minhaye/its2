import {useEffect, useState, type FormEvent} from 'react';
import {Navigate, useLocation, useNavigate} from 'react-router-dom';
import Icon, {type IconName} from '../components/Icon';
import {ScoreRing, Status} from '../components/ui';
import {ServiceError, type UserRole} from '../features/types';
import {DEMO_ACCOUNT_DIRECTORY} from '../lib/localSandbox';
import {useApp} from '../state/AppContext';

const LOGIN_FEATURES: Array<{key: string; icon: IconName}> = [
  {key: 'auth.feature.portfolio', icon: 'folder'},
  {key: 'auth.feature.matching', icon: 'target'},
  {key: 'auth.feature.connect', icon: 'chat'},
];

/** Skill names are product names (not translated); the preview is illustrative only. */
const HERO_PREVIEW_SKILLS = [
  {name: 'React', level: 82, evidenced: true},
  {name: 'TypeScript', level: 68, evidenced: true},
  {name: 'Figma', level: 46, evidenced: false},
];

/** i18n key for a login/register failure. ServiceError messages starting with 'auth.' are i18n keys. */
function authErrorKey(err: unknown): string {
  if (err instanceof ServiceError) {
    if (err.message.startsWith('auth.')) return err.message;
    return `errors.${err.code}`;
  }
  return 'errors.unknown';
}

/** Detects Supabase email-link failures returned as #error=...&error_code=... or ?error=... */
function hasAuthLinkError(location: {hash: string; search: string}): boolean {
  const hashParams = new URLSearchParams(location.hash.startsWith('#') ? location.hash.slice(1) : location.hash);
  const queryParams = new URLSearchParams(location.search);
  return [hashParams, queryParams].some(
    params => params.has('error') || params.has('error_code') || params.has('error_description'),
  );
}

export default function Login() {
  const {
    mode,
    t,
    language,
    setLanguage,
    authenticated,
    user,
    login,
    register,
    loading,
    loadError,
    reloadAll,
    notice,
    canResendConfirmation,
    resendConfirmation,
  } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  /** i18n key of the current error (translated at render so language switching applies). */
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showResend, setShowResend] = useState(false);
  const [resending, setResending] = useState(false);

  const [registering, setRegistering] = useState(false);
  const [role, setRole] = useState<UserRole>('student');
  const [displayName, setDisplayName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [email, setEmail] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    document.title = `${t(registering ? 'auth.registerTitle' : 'auth.loginTitle')} | ${t('app.title')}`;
  }, [language, t, registering]);

  // Surface failed/expired email confirmation links, then drop the params from the URL.
  useEffect(() => {
    if (!hasAuthLinkError(location)) return;
    setError('auth.confirmLinkInvalid');
    setShowResend(true);
    navigate({pathname: location.pathname, search: '', hash: ''}, {replace: true, state: location.state});
    // Only on first render: the URL is cleaned right away.
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const from = (location.state as {from?: string} | null)?.from;
  if (authenticated && user) {
    const defaultHome = user.role === 'company' ? '/company' : '/';
    const isCompanyRoute =
      typeof from === 'string' &&
      (from === '/company' || from.startsWith('/company/') || from.startsWith('/company?'));
    const isCompanyPortfolioRoute =
      typeof from === 'string' && /^\/portfolio\?(?:.*&)?student=[^&]+/.test(from);
    const safeTarget =
      typeof from === 'string' &&
      from.startsWith('/') &&
      !from.startsWith('//') &&
      !from.startsWith('/login') &&
      ((user.role === 'company' && (isCompanyRoute || isCompanyPortfolioRoute)) ||
        (user.role === 'student' && !isCompanyRoute))
        ? from
        : defaultHome;
    return <Navigate to={safeTarget} replace />;
  }

  // Wait for the initial session check so the form is not submitted while a session is being restored.
  if (loading) {
    return (
      <div className="loading-shell" role="status">
        <p>{t('app.loading')}</p>
      </div>
    );
  }

  async function resend() {
    const target = (registering ? email : identifier).trim();
    if (!target || !target.includes('@')) {
      setError('auth.resendNeedEmail');
      return;
    }
    setResending(true);
    setError(null);
    try {
      await resendConfirmation(target);
      setToastMessage(t('auth.resendSent'));
    } catch (err) {
      setError(authErrorKey(err));
    } finally {
      setResending(false);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;
    setError(null);
    if (registering) {
      if (!displayName.trim() || (role === 'company' && !companyName.trim()) || !email.trim() || !password) {
        setError('errors.required_fields');
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        setError('auth.invalidEmail');
        return;
      }
      const minLen = supabaseMode ? 6 : 4;
      if (password.length < minLen) {
        setError(supabaseMode ? 'auth.weakPassword' : 'auth.passwordTooShort');
        return;
      }
    } else if (!identifier.trim() || !password) {
      setError('errors.required_fields');
      return;
    } else if (supabaseMode && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier.trim())) {
      setError('auth.invalidEmail');
      return;
    }
    setSubmitting(true);

    try {
      if (registering) {
        const result = await register({
          role,
          displayName,
          email,
          password,
          companyName: role === 'company' ? companyName : undefined,
          language,
        });
        if (result.needsEmailConfirmation) {
          setRegistering(false);
          setPassword('');
          setIdentifier(email);
          setShowResend(true);
          setToastMessage(t('auth.confirmEmailNotice'));
        } else if (result.user) {
          setToastMessage(t('auth.registerSuccess'));
        }
        return;
      }

      const ok = await login({identifier, password});
      if (!ok) {
        setError('auth.invalidLogin');
      }
    } catch (err) {
      const key = authErrorKey(err);
      setError(key);
      if (key === 'auth.emailNotConfirmed') setShowResend(true);
    } finally {
      setSubmitting(false);
    }
  }

  function switchMode() {
    setRegistering(value => !value);
    setError(null);
    setToastMessage(null);
    setPassword('');
  }

  const supabaseMode = mode === 'supabase';

  return (
    <div className="login-page">
      <header className="header">
        <div className="header-inner">
          <a href="/login" className="brand">
            <span className="brand-mark">IS</span>
            <span>
              {t('app.title')}
              <small>{t('app.subtitle')}</small>
            </span>
          </a>
          <div className="header-tools">
            <span className="demo-chip">
              {t(mode === 'supabase' ? 'app.supabaseBadge' : 'app.demoBadge')}
            </span>
            <div className="lang-switch" role="group" aria-label="言語 / Ngôn ngữ">
              {(['ja', 'vi'] as const).map(value => (
                <button
                  key={value}
                  className={`lang-btn${language === value ? ' active' : ''}`}
                  type="button"
                  aria-pressed={language === value}
                  onClick={() => setLanguage(value)}
                >
                  {value === 'ja' ? '日本語' : 'Tiếng Việt'}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>
      <main className="login-main">
        <section className="login-intro">
          <span className="login-eyebrow">{t('auth.heroEyebrow')}</span>
          <h1>{t('auth.heroTitle')}</h1>
          <p className="intro">{t('auth.heroDesc')}</p>
          <ul className="login-features">
            {LOGIN_FEATURES.map(item => (
              <li key={item.key}>
                <span className="feature-icon">
                  <Icon name={item.icon} />
                </span>
                {t(item.key)}
              </li>
            ))}
          </ul>
          {/* Decorative product preview: how a matching card reads (evidenced vs declared skills). */}
          <div className="hero-preview" aria-hidden="true">
            <div className="hp-card">
              <div className="hp-head">
                <span className="hp-avatar">IS</span>
                <span className="hp-title">
                  <b>{t('matching.scoreLabel')}</b>
                  <small>{t('auth.preview.role')}</small>
                </span>
                <ScoreRing score={92} />
              </div>
              <ul className="hp-bars">
                {HERO_PREVIEW_SKILLS.map(skill => (
                  <li key={skill.name}>
                    <span className="hp-skill">{skill.name}</span>
                    <span className="hp-track">
                      <span className={`hp-fill${skill.evidenced ? ' evidenced' : ''}`} style={{width: `${skill.level}%`}} />
                    </span>
                    <span className={`hp-state${skill.evidenced ? ' evidenced' : ''}`}>
                      {t(skill.evidenced ? 'matching.skillStatus.evidenced' : 'matching.skillStatus.declared')}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="hp-chip">
              <Icon name="calendar" />
              <Status value="interview" context="application" />
            </div>
          </div>
        </section>
        <section className="login-card" aria-labelledby="login-title">
          <h2 id="login-title">{t(registering ? 'auth.registerTitle' : 'auth.loginTitle')}</h2>

          {loadError && (
            <div className="info" role="alert">
              {t(loadError)}{' '}
              <button type="button" className="btn small" onClick={() => void reloadAll()}>
                {t('app.retry')}
              </button>
            </div>
          )}
          {notice && (
            <div className="notice" role="status">
              {t(notice)}
            </div>
          )}

          {!registering && mode === 'demo' && (
            <div className="info login-account">
              <strong>{t('auth.demoDirectoryTitle')}</strong>
              <ul className="demo-account-list">
                {DEMO_ACCOUNT_DIRECTORY.map(acc => (
                  <li key={acc.username}>
                    <span>
                      <code>{acc.username}</code> — {language === 'vi' ? acc.labelVi : acc.labelJa}
                    </span>
                    <button
                      type="button"
                      className="btn small"
                      onClick={() => {
                        setIdentifier(acc.username);
                        setPassword(acc.passwordHint);
                        setError(null);
                      }}
                    >
                      {t('auth.demoQuickFill')}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <form onSubmit={submit} noValidate>
            {registering && (
              <>
                <div className="field">
                  <label htmlFor="register-role">{t('auth.selectRole')}</label>
                  <select
                    id="register-role"
                    value={role}
                    onChange={event => setRole(event.target.value as UserRole)}
                  >
                    <option value="student">{t('app.roleStudent')}</option>
                    <option value="company">{t('app.roleCompany')}</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="display-name">{t('auth.displayName')}</label>
                  <input
                    id="display-name"
                    autoComplete="name"
                    required
                    pattern=".*\S.*"
                    value={displayName}
                    onChange={event => setDisplayName(event.target.value)}
                  />
                </div>
                {role === 'company' && (
                  <div className="field">
                    <label htmlFor="company-name">{t('auth.companyName')}</label>
                    <input
                      id="company-name"
                      required
                      pattern=".*\S.*"
                      value={companyName}
                      onChange={event => setCompanyName(event.target.value)}
                    />
                  </div>
                )}
                <div className="field">
                  <label htmlFor="email">{t('auth.email')}</label>
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    required
                    placeholder="you@example.com"
                    value={email}
                    onChange={event => setEmail(event.target.value)}
                  />
                </div>
              </>
            )}
            {!registering && (
              <div className="field">
                <label htmlFor="identifier">{t(supabaseMode ? 'auth.email' : 'auth.identifier')}</label>
                <input
                  id="identifier"
                  type={supabaseMode ? 'email' : 'text'}
                  autoComplete={supabaseMode ? 'email' : 'username'}
                  required
                  value={identifier}
                  onChange={event => {
                    setIdentifier(event.target.value);
                    setError(null);
                  }}
                />
              </div>
            )}
            <div className="field">
              <label htmlFor="password">{t('auth.password')}</label>
              <input
                id="password"
                type="password"
                autoComplete={registering ? 'new-password' : 'current-password'}
                required
                minLength={registering && supabaseMode ? 6 : 4}
                value={password}
                onChange={event => {
                  setPassword(event.target.value);
                  setError(null);
                }}
              />
            </div>
            {registering && !supabaseMode && (
              <p className="muted tiny">{t('auth.demoRegisterPasswordNote')}</p>
            )}
            {error && (
              <p className="login-error" role="alert">
                {t(error)}
              </p>
            )}
            {showResend && canResendConfirmation && (
              <button
                type="button"
                className="btn small"
                disabled={resending}
                onClick={() => void resend()}
              >
                {t('auth.resendConfirmation')}
              </button>
            )}
            <button className="btn primary login-submit" type="submit" disabled={submitting}>
              {t(registering ? 'auth.registerBtn' : 'auth.loginBtn')}
            </button>
          </form>
          <div className="login-mode">
            <span>{t(registering ? 'auth.switchToLogin' : 'auth.switchToRegister')}</span>{' '}
            <button type="button" className="login-mode-button" onClick={switchMode}>
              {t(registering ? 'auth.backToLogin' : 'auth.registerTitle')}
            </button>
          </div>
        </section>
      </main>
      {toastMessage && (
        <div className="registration-toast" role="status">
          {toastMessage}
          <button type="button" aria-label={t('閉じる')} onClick={() => setToastMessage(null)}>
            ×
          </button>
        </div>
      )}
    </div>
  );
}
