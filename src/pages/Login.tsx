import {useEffect, useState, type FormEvent} from 'react';
import {Navigate, useLocation} from 'react-router-dom';
import {useApp} from '../state/AppContext';

export default function Login() {
  const {t, language, setLanguage, authenticated, login} = useApp();
  const location = useLocation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [registered, setRegistered] = useState(false);
  useEffect(() => { document.title = `${t(registering ? 'アカウント作成' : 'ログイン')} | ${t('インターンシップ・マッチング')}`; }, [language, t, registering]);
  useEffect(() => {
    if (!registered) return;
    const timer = window.setTimeout(() => setRegistered(false), 4000);
    return () => window.clearTimeout(timer);
  }, [registered]);
  const from = location.state?.from;
  if (authenticated) return <Navigate to={typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') && !from.startsWith('/login') ? from : '/'} replace />;
  function submit(event: FormEvent) {
    event.preventDefault();
    if (registering) {
      setRegistering(false);
      setDisplayName('');
      setEmail('');
      setUsername('');
      setPassword('');
      setError(false);
      setRegistered(true);
      return;
    }
    setError(!login(username, password));
  }
  function switchMode() {
    setRegistering(value => !value);
    setError(false);
    setRegistered(false);
    setPassword('');
  }
  return <div className="login-page">
    <header className="header"><div className="header-inner">
      <a href="/login" className="brand"><span className="brand-mark">IS</span><span>{t('インターンシップ・マッチング')}<small>UNIVERSITY PROJECT / MVP PHASE 1</small></span></a>
      <div className="lang-switch" role="group" aria-label="言語 / Ngôn ngữ">
        {(['ja', 'vi'] as const).map(value => <button key={value} className={`lang-btn${language === value ? ' active' : ''}`} type="button" aria-pressed={language === value} onClick={() => setLanguage(value)}>{value === 'ja' ? '日本語' : 'Tiếng Việt'}</button>)}
      </div>
    </div></header>
    <main className="login-main">
      <section className="login-intro">
        <span className="login-eyebrow">STUDENT PORTAL</span>
        <h1>{t('あなたの経験を、未来のチャンスへ。')}</h1>
      </section>
      <section className="login-card" aria-labelledby="login-title">
        <h2 id="login-title">{t(registering ? 'アカウント作成' : 'ログイン')}</h2>
        {!registering && <div className="info login-account">
          <strong>{t('閲覧用の共通アカウント')}</strong>
          <div>{t('ユーザー名')}: <code>gakusei</code></div>
          <div>{t('パスワード')}: <code>4444</code></div>
        </div>}
        <form onSubmit={submit}>
          {registering && <div className="field"><label htmlFor="display-name">{t('表示名')}</label><input id="display-name" autoComplete="nickname" required pattern=".*\S.*" value={displayName} onChange={event => setDisplayName(event.target.value)} /></div>}
          <div className="field"><label htmlFor="username">{t('ユーザー名')}</label><input id="username" autoComplete="username" required value={username} onChange={event => {setUsername(event.target.value); setError(false);}} /></div>
          {registering && <div className="field"><label htmlFor="email">Gmail</label><input id="email" type="email" autoComplete="email" required pattern="[^@\s]+@gmail\.com" placeholder="you@gmail.com" value={email} onChange={event => setEmail(event.target.value)} /></div>}
          <div className="field"><label htmlFor="password">{t('パスワード')}</label><input id="password" type="password" autoComplete={registering ? 'new-password' : 'current-password'} required value={password} onChange={event => {setPassword(event.target.value); setError(false);}} /></div>
          {error && <p className="login-error" role="alert">{t('ログインできませんでした。gakusei / 4444 を入力し、ブラウザの保存設定をご確認ください。')}</p>}
          <button className="btn primary login-submit" type="submit">{t(registering ? '登録する' : 'ログイン')}</button>
        </form>
        <div className="login-mode"><span>{t(registering ? 'すでにアカウントをお持ちですか？' : 'アカウントをお持ちでないですか？')}</span> <button type="button" className="login-mode-button" onClick={switchMode}>{t(registering ? 'ログインに戻る' : 'アカウント作成')}</button></div>
      </section>
    </main>
    {registered && <div className="registration-toast" role="status">{t('登録が完了しました！')}<button type="button" aria-label={t('閉じる')} onClick={() => setRegistered(false)}>×</button></div>}
  </div>;
}
