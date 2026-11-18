import {useEffect, useState, type FormEvent} from 'react';
import {Navigate, useLocation} from 'react-router-dom';
import {useApp} from '../state/AppContext';

export default function Login() {
  const {t, language, setLanguage, authenticated, login} = useApp();
  const location = useLocation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(false);
  useEffect(() => { document.title = `${t('ログイン')} | ${t('インターンシップ・マッチング')}`; }, [language, t]);
  const from = location.state?.from;
  if (authenticated) return <Navigate to={typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') && !from.startsWith('/login') ? from : '/'} replace />;
  function submit(event: FormEvent) {
    event.preventDefault();
    setError(!login(username, password));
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
        <p>{t('プロフィールとプロジェクトをまとめ、企業からの招待や実践課題をひとつの場所で管理しましょう。')}</p>
        <ul className="login-features">
          <li>{t('プロフィール・プロジェクト・実践課題')}</li>
          <li>{t('企業からの招待とお知らせ')}</li>
        </ul>
      </section>
      <section className="login-card" aria-labelledby="login-title">
        <h2 id="login-title">{t('ログイン')}</h2>
        <p>{t('学生アカウントで始めましょう。')}</p>
        <div className="info login-account">
          <strong>{t('閲覧用の共通アカウント')}</strong>
          <div>{t('ユーザー名')}: <code>gakusei</code></div>
          <div>{t('パスワード')}: <code>4444</code></div>
          <small>{t('誰でもこのアカウントでログインできます。実際の個人情報は入力しないでください。')}</small>
        </div>
        <form onSubmit={submit}>
          <div className="field"><label htmlFor="username">{t('ユーザー名')}</label><input id="username" autoComplete="username" required value={username} onChange={event => {setUsername(event.target.value); setError(false);}} /></div>
          <div className="field"><label htmlFor="password">{t('パスワード')}</label><input id="password" type="password" autoComplete="current-password" required value={password} onChange={event => {setPassword(event.target.value); setError(false);}} /></div>
          {error && <p className="login-error" role="alert">{t('ログインできませんでした。gakusei / 4444 を入力し、ブラウザの保存設定をご確認ください。')}</p>}
          <button className="btn primary login-submit" type="submit">{t('ログイン')}</button>
        </form>
        <p className="login-footnote">{t('このデバイスだけのデモデータです。共有・同期はされません。')}</p>
      </section>
    </main>
  </div>;
}
