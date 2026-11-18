import {useId, type ReactNode} from 'react';
import {Link} from 'react-router-dom';
import {useApp} from '../state/AppContext';

export function Heading({title, description, children}: {title: string; description?: string; children?: ReactNode}) {
  const {t} = useApp();
  return <div className="page-head"><div><h1>{t(title)}</h1>{description && <p className="intro">{t(description)}</p>}</div>{children}</div>;
}

export function ButtonLink({to, children, primary = false}: {to: string; children: ReactNode; primary?: boolean}) {
  return <Link className={`btn${primary ? ' primary' : ''}`} to={to}>{children}</Link>;
}

export function Tags({value}: {value: string}) {
  const {t} = useApp();
  const tags = String(value || '').split(/[,，、;；\n]/).map(item => item.trim()).filter(Boolean);
  return tags.length ? <div className="tags">{tags.map((tag, index) => <span className="tag" key={`${index}-${tag}`}>{t(tag)}</span>)}</div> : <span className="muted tiny">{t('未入力')}</span>;
}

const statusLabels: Record<string, string> = {pending: '未回答', accepted: '承諾', declined: '辞退', waiting: '未提出', submitted: '提出済み'};
export function Status({value}: {value: string}) {
  const {t} = useApp();
  return <span className={`status ${Object.hasOwn(statusLabels, value) ? value : ''}`}>{t(statusLabels[value] || value)}</span>;
}

export function DateTime({value}: {value: string}) {
  const {t, language} = useApp();
  const date = new Date(value);
  return <>{!value ? t('未設定') : Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(language === 'vi' ? 'vi-VN' : 'ja-JP', {dateStyle: 'short', timeStyle: 'short'}).format(date)}</>;
}

export function ExternalLink({url, children}: {url: string; children: ReactNode}) {
  if (!/^https?:\/\/[^\s]+$/i.test(String(url || '').trim())) return null;
  return <a href={url.trim()} target="_blank" rel="noopener noreferrer">{children}</a>;
}

export function Field({label, name, value = '', required = false, multiline = false, maxLength = 500, type = 'text', full = false, placeholder, onChange}: {
  label: string; name: string; value?: string; required?: boolean; multiline?: boolean;
  maxLength?: number; type?: string; full?: boolean; placeholder?: string; onChange: (value: string) => void;
}) {
  const {t} = useApp();
  const id = useId();
  const props = {id, name, value, required, maxLength, placeholder: placeholder ? t(placeholder) : undefined};
  return <div className={`field${full ? ' full' : ''}`}>
    <label htmlFor={id}>{t(label)}</label>
    {multiline ? <textarea {...props} onChange={event => onChange(event.target.value)} /> : <input {...props} type={type} onChange={event => onChange(event.target.value)} />}
  </div>;
}

export function NotFound({message = '情報が見つかりません', to = '/'}: {message?: string; to?: string}) {
  const {t} = useApp();
  return <Heading title="情報が見つかりません" description={message}><ButtonLink to={to}>{t('一覧に戻る')}</ButtonLink></Heading>;
}
