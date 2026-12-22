import {useId, useState, type ReactNode} from 'react';
import {Link} from 'react-router-dom';
import {isDeadlinePassed, localDateString} from '../features/matching/engine';
import {getSkillLabel, SKILL_GROUP_ORDER, skillGroupOf} from '../features/skills/catalog';
import type {StudentSkillItem} from '../features/types';
import {formatDateOnly, formatDateTime, formatSchedule} from '../lib/dateFormat';
import {videoEmbedSource} from '../lib/media';
import {useApp} from '../state/AppContext';
import Icon from './Icon';

export function FieldError({id, children}: {id: string; children: ReactNode}) {
  return (
    <span id={id} className="field-error tiny" role="alert">
      <Icon name="close" size={14} />
      {children}
    </span>
  );
}

export function Heading({
  title,
  rawTitle,
  description,
  rawDescription,
  children,
}: {
  title?: string;
  rawTitle?: string;
  description?: string;
  rawDescription?: string;
  children?: ReactNode;
}) {
  const {t} = useApp();
  const resolvedTitle = rawTitle ?? (title ? t(title) : '');
  const resolvedDesc = rawDescription ?? (description ? t(description) : undefined);
  return (
    <div className="page-head">
      <div>
        <h1>{resolvedTitle}</h1>
        {resolvedDesc && <p className="intro">{resolvedDesc}</p>}
      </div>
      {children}
    </div>
  );
}

export function ButtonLink({to, children, primary = false, small = false}: {
  to: string;
  children: ReactNode;
  primary?: boolean;
  small?: boolean;
}) {
  return (
    <Link className={`btn${primary ? ' primary' : ''}${small ? ' small' : ''}`} to={to}>
      {children}
    </Link>
  );
}

export function Tags({value}: {value: string}) {
  const {t} = useApp();
  const tags = String(value || '')
    .split(/[,，、;；\n]/)
    .map(item => item.trim())
    .filter(Boolean);
  return tags.length ? (
    <div className="tags">
      {tags.map((tag, index) => (
        <span className="tag" key={`${index}-${tag}`}>
          {t(tag)}
        </span>
      ))}
    </div>
  ) : (
    <span className="muted tiny">{t('未入力')}</span>
  );
}

export function SkillBadges({
  skillIds,
  evidencedSet,
  requiredSet,
  emptyLabel = '未入力',
}: {
  skillIds: string[];
  evidencedSet?: Set<string>;
  requiredSet?: Set<string>;
  emptyLabel?: string;
}) {
  const {language, skills, t} = useApp();
  if (!skillIds.length) return <span className="muted tiny">{t(emptyLabel)}</span>;
  return (
    <div className="tags">
      {skillIds.map(id => {
        const evidenced = evidencedSet?.has(id);
        const isReq = requiredSet?.has(id);
        return (
          <span
            key={id}
            className={`tag${evidenced ? ' tag-evidenced' : evidencedSet ? ' tag-declared' : ''}`}
            title={
              evidencedSet
                ? t(evidenced ? 'portfolio.evidencedSkill' : 'portfolio.declaredOnlySkill')
                : undefined
            }
          >
            {evidencedSet && <span className="tag-dot" aria-hidden="true">{evidenced ? '✓' : '○'}</span>}
            {getSkillLabel(id, language, skills)}
            {isReq !== undefined && (
              <span className="tag-role">{t(isReq ? '必須' : '歓迎')}</span>
            )}
          </span>
        );
      })}
    </div>
  );
}

const statusLabels: Record<string, string> = {
  pending: '未回答',
  accepted: 'applications.status.accepted',
  declined: '辞退',
  waiting: '未提出',
  submitted: 'applications.status.submitted',
  reviewing: 'applications.status.reviewing',
  interview: 'applications.status.interview',
  rejected: 'applications.status.rejected',
  withdrawn: 'applications.status.withdrawn',
  draft: 'company.statusDraft',
  published: 'company.statusPublished',
  closed: 'company.statusClosed',
};

export function Status({
  value,
  context,
  interviewAt,
}: {
  value: string;
  context?: 'scout' | 'task' | 'application' | 'listing';
  /** Application context only: refines "interview" into scheduling / scheduled / done. */
  interviewAt?: string;
}) {
  const {t} = useApp();
  let key = statusLabels[value] || value;
  if (context === 'scout' && value === 'accepted') key = '承諾';
  if (context === 'task' && value === 'submitted') key = '提出済み';
  if (context === 'application' && value === 'interview' && interviewAt !== undefined) {
    const at = interviewAt ? new Date(interviewAt).getTime() : Number.NaN;
    key = Number.isNaN(at)
      ? 'applications.status.interview.scheduling'
      : at > Date.now()
        ? 'applications.status.interview.scheduled'
        : 'applications.status.interview.done';
  }
  const cssClass = Object.hasOwn(statusLabels, value) ? value : '';
  return <span className={`status ${cssClass}`}>{t(key)}</span>;
}

/** Timestamp in the viewer's own time zone, with the zone label (e.g. "2026/12/22 14:00 JST"). */
export function DateTime({value}: {value: string}) {
  const {t, language} = useApp();
  if (!value) return <>{t('未設定')}</>;
  return <>{formatDateTime(value, language) ?? value}</>;
}

/**
 * Appointment time (interview, briefing, task deadline) in both Japan time and Vietnam time,
 * e.g. "2026/12/22(火) 14:00（日本時間） ／ 12:00（ベトナム時間）".
 */
export function ScheduleDateTime({value}: {value: string}) {
  const {t, language} = useApp();
  if (!value) return <>{t('未設定')}</>;
  const parts = formatSchedule(value, language);
  if (!parts) return <>{value}</>;
  return (
    <span className="schedule-time">
      {parts.primary}
      {t(`time.zone.${parts.primaryZone}`)}
      <span className="muted">
        {' ／ '}
        {parts.secondary}
        {t(`time.zone.${parts.secondaryZone}`)}
      </span>
    </span>
  );
}

export function DateOnly({value}: {value: string}) {
  const {t, language} = useApp();
  if (!value) return <>{t('未設定')}</>;
  return <>{formatDateOnly(value, language) ?? value}</>;
}

export function isSafeHttpUrl(url: string): boolean {
  return /^https?:\/\/[^\s]+$/i.test(String(url || '').trim());
}

/** MVP修正方針 F2 ②: selection steps in order, or 未公開 when the company entered none. */
export function SelectionFlow({steps}: {steps: string[]}) {
  const {t} = useApp();
  if (!steps.length) return <>{t('common.undisclosed')}</>;
  return (
    <ol className="selection-flow">
      {steps.map((step, index) => (
        <li key={`${index}-${step}`}>{step}</li>
      ))}
    </ol>
  );
}

export function ExternalLink({url, children}: {url: string; children: ReactNode}) {
  if (!isSafeHttpUrl(url)) return null;
  return (
    <a href={url.trim()} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

export function SafeCoverPreview({url, alt}: {url: string; alt: string}) {
  if (!isSafeHttpUrl(url)) return null;
  // Keyed by URL so a corrected URL gets a fresh load attempt after a broken one.
  return <SafeImage key={url.trim()} url={url.trim()} alt={alt} className="cover-preview" />;
}

function SafeImage({url, alt, className}: {url: string; alt: string; className: string}) {
  const {t} = useApp();
  const [broken, setBroken] = useState(false);
  return (
    <div className={className}>
      {broken ? (
        <div className="image-fallback" role="img" aria-label={`${alt}: ${t('portfolio.imageUnavailable')}`}>
          {t('portfolio.imageUnavailable')}
        </div>
      ) : (
        <img src={url} alt={alt} loading="lazy" onError={() => setBroken(true)} />
      )}
    </div>
  );
}

/**
 * Student avatar (Task 05 ②) or company logo (Task 07 ①). Only safe http(s) URLs are
 * loaded; a missing or broken image falls back to the first character of the name.
 */
export function Avatar({url, name, className = 'avatar'}: {url?: string; name: string; className?: string}) {
  const safe = url && isSafeHttpUrl(url) ? url.trim() : '';
  // Keyed by URL so a corrected URL gets a fresh load attempt after a broken one.
  return <AvatarImage key={safe} url={safe} name={name} className={className} />;
}

function AvatarImage({url, name, className}: {url: string; name: string; className: string}) {
  const [broken, setBroken] = useState(false);
  const initial = Array.from((name || '').trim())[0] || '?';
  if (!url || broken) {
    return (
      <div className={className} aria-hidden="true">
        {initial}
      </div>
    );
  }
  return (
    <div className={`${className} has-image`}>
      <img src={url} alt="" loading="lazy" onError={() => setBroken(true)} />
    </div>
  );
}

/** D9 gallery: renders only safe http(s) URLs, each with a broken-image fallback. */
export function SafeGallery({urls, alt}: {urls: string[]; alt: string}) {
  const {t} = useApp();
  const safe = urls.map(url => url.trim()).filter(isSafeHttpUrl);
  if (!safe.length) return null;
  return (
    <div className="gallery-grid">
      {safe.map((url, index) => (
        <SafeImage
          key={`${index}-${url}`}
          url={url}
          alt={`${alt} — ${t('portfolio.imageN', {n: index + 1})}`}
          className="gallery-item"
        />
      ))}
    </div>
  );
}

/** Deadline badge for listings: closed status, passed deadline, or deadline within `soonDays` days (local date). */
export function DeadlineBadge({
  deadline,
  status,
  soonDays = 14,
}: {
  deadline: string;
  status?: string;
  soonDays?: number;
}) {
  const {t} = useApp();
  if (status && status !== 'published') return <Status value={status} context="listing" />;
  if (!deadline) return null;
  const today = localDateString();
  if (isDeadlinePassed({applicationDeadline: deadline}, today)) {
    return <span className="status declined">{t('listing.deadlinePassed')}</span>;
  }
  const days = Math.round(
    (Date.parse(`${deadline.slice(0, 10)}T00:00:00`) - Date.parse(`${today}T00:00:00`)) / 86_400_000,
  );
  if (Number.isNaN(days) || days > soonDays) return null;
  return (
    <span className="status pending">
      {days <= 0 ? t('listing.deadlineToday') : t('listing.deadlineSoon', {days})}
    </span>
  );
}

/** Shows "YYYY-MM" as a localized month, full dates as DateOnly, anything else as typed (user content). */
export function MonthOrDate({value}: {value: string}) {
  const {language} = useApp();
  const ym = /^(\d{4})-(\d{2})$/.exec(value || '');
  if (ym) {
    const date = new Date(Number(ym[1]), Number(ym[2]) - 1, 1);
    return (
      <>
        {new Intl.DateTimeFormat(language === 'vi' ? 'vi-VN' : 'ja-JP', {year: 'numeric', month: 'short'}).format(
          date,
        )}
      </>
    );
  }
  if (/^\d{4}-\d{2}-\d{2}/.test(value || '')) return <DateOnly value={value} />;
  return <>{value}</>;
}

/**
 * Accessible skill visualization (no chart library): one horizontal bar per skill,
 * length = self level (1-5), with practice months and an evidence marker as text.
 */
export function SkillLevelChart({
  items,
  evidencedSet,
  limit,
  grouped = false,
}: {
  items: StudentSkillItem[];
  evidencedSet: Set<string>;
  limit?: number;
  /** Interview 2 (F1 ②): show hard and soft skills as two labelled lists. */
  grouped?: boolean;
}) {
  const {language, skills, t} = useApp();
  if (!items.length) return <p className="tiny muted">{t('portfolio.noSkills')}</p>;
  const sorted = [...items].sort(
    (a, b) =>
      b.selfLevel - a.selfLevel ||
      Number(evidencedSet.has(b.skillId)) - Number(evidencedSet.has(a.skillId)) ||
      b.practiceMonths - a.practiceMonths ||
      (a.skillId < b.skillId ? -1 : a.skillId > b.skillId ? 1 : 0),
  );
  const shown = limit ? sorted.slice(0, limit) : sorted;
  if (grouped) {
    const categoryById = new Map(skills.map(skill => [skill.id, skill.category]));
    const sections = SKILL_GROUP_ORDER.map(group => ({
      group,
      items: shown.filter(item => skillGroupOf(categoryById.get(item.skillId)) === group),
    })).filter(section => section.items.length > 0);
    return (
      <div className="skill-chart-groups">
        {sections.map(section => (
          <div className="skill-chart-group" key={section.group}>
            <p className="skill-picker-title">{t(`skills.group.${section.group}`)}</p>
            <SkillLevelChart items={section.items} evidencedSet={evidencedSet} />
          </div>
        ))}
      </div>
    );
  }
  return (
    <ul className="skill-chart" aria-label={t('portfolio.skillChart')}>
      {shown.map(item => {
        const evidenced = evidencedSet.has(item.skillId);
        const level = Math.max(1, Math.min(5, item.selfLevel));
        const evidenceLabel = t(evidenced ? 'portfolio.evidencedSkill' : 'portfolio.declaredOnlySkill');
        return (
          <li key={item.skillId} className="skill-chart-row">
            <span className="skill-chart-label">
              <span className={`tag-dot${evidenced ? ' ok' : ''}`} aria-hidden="true">
                {evidenced ? '✓' : '○'}
              </span>
              {getSkillLabel(item.skillId, language, skills)}
            </span>
            <span className="skill-chart-track" aria-hidden="true">
              <span
                className={`skill-chart-bar${evidenced ? ' evidenced' : ''}`}
                style={{width: `${(level / 5) * 100}%`}}
              />
            </span>
            <span className="skill-chart-meta tiny">
              {t('portfolio.levelOf', {level})}
              {item.practiceMonths > 0 ? ` · ${t('portfolio.practiceMonthsShort', {n: item.practiceMonths})}` : ''}
              <span className="visually-hidden"> · {evidenceLabel}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Empty / error state for a page whose data is missing after loading finished. */
export function PageState({
  title,
  message,
  actionTo,
  actionLabel,
  onRetry,
}: {
  title?: string;
  message: string;
  actionTo?: string;
  actionLabel?: string;
  onRetry?: () => void;
}) {
  const {t} = useApp();
  return (
    <>
      {title && <Heading title={title} />}
      <div className="empty" role={onRetry ? 'alert' : undefined}>
        <p>{t(message)}</p>
        <div className="button-row" style={{justifyContent: 'center'}}>
          {onRetry && (
            <button type="button" className="btn" onClick={onRetry}>
              {t('app.retry')}
            </button>
          )}
          {actionTo && actionLabel && (
            <ButtonLink to={actionTo} primary>
              {t(actionLabel)}
            </ButtonLink>
          )}
        </div>
      </div>
    </>
  );
}

/** Demo video played on the page (YouTube / Vimeo / direct file); other URLs render nothing. */
export function VideoEmbed({url, title}: {url: string; title: string}) {
  const source = videoEmbedSource(url);
  if (!source) return null;
  return (
    <div className="video-embed">
      {source.kind === 'iframe' ? (
        <iframe
          src={source.src}
          title={title}
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          allow="encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
        />
      ) : (
        <video src={source.src} controls preload="metadata" aria-label={title} />
      )}
    </div>
  );
}

/** Long user text clamped to three lines in cards, with an accessible expand/collapse toggle. */
export function ExpandableText({text, className = 'tiny'}: {text: string; className?: string}) {
  const {t} = useApp();
  const [open, setOpen] = useState(false);
  const id = useId();
  if (!text) return null;
  const long = text.length > 80 || text.includes('\n');
  return (
    <div className="expandable">
      <p id={id} className={`${className} text-pre${long && !open ? ' clamp-3' : ''}`}>
        {text}
      </p>
      {long && (
        <button
          type="button"
          className="link-btn"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(value => !value)}
        >
          {t(open ? 'app.showLess' : 'app.showMore')}
        </button>
      )}
    </div>
  );
}

/** Secondary card details behind a toggle (interview 2 policy: cards with expandable details). */
export function Disclosure({
  label,
  children,
  defaultOpen = false,
}: {
  label: string;
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  const {t} = useApp();
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <div className={`disclosure${open ? ' open' : ''}`}>
      <button
        type="button"
        className="disclosure-toggle"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(value => !value)}
      >
        <Icon name="chevron" className="disclosure-icon" />
        <span>{t(label)}</span>
      </button>
      <div id={id} className="disclosure-body" hidden={!open}>
        {children}
      </div>
    </div>
  );
}

export function ScoreRing({score, label}: {score: number | null; label?: string}) {
  const {t} = useApp();
  const display = score === null ? '—' : `${score}%`;
  const pct = score === null ? 0 : Math.max(0, Math.min(100, score));
  const r = 24;
  const c = 2 * Math.PI * r;
  const offset = c - (pct / 100) * c;
  const tone =
    score === null ? 'neutral' : score >= 75 ? 'high' : score >= 50 ? 'mid' : 'low';
  return (
    <div className={`score-ring score-${tone}`} aria-label={`${label || t('matching.scoreLabel')}: ${display}`}>
      <svg viewBox="0 0 60 60" width="60" height="60" aria-hidden="true">
        <circle className="score-track" cx="30" cy="30" r={r} strokeWidth="5" fill="none" />
        <circle
          className="score-fill"
          cx="30"
          cy="30"
          r={r}
          strokeWidth="5"
          fill="none"
          strokeDasharray={c}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform="rotate(-90 30 30)"
        />
      </svg>
      <span className="score-ring-val">{display}</span>
    </div>
  );
}

export function ProgressBar({value, label, sublabel}: {value: number; label: string; sublabel?: string}) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className="progress-block">
      <div className="progress-head">
        <span>{label}</span>
        <strong>{sublabel || `${pct}%`}</strong>
      </div>
      <div className="progress-track" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <div className="progress-bar" style={{width: `${pct}%`}} />
      </div>
    </div>
  );
}

export function Field({
  label,
  name,
  value = '',
  required = false,
  multiline = false,
  maxLength = 500,
  type = 'text',
  full = false,
  placeholder,
  min,
  max,
  step,
  inputId,
  hint,
  onChange,
}: {
  label: string;
  name: string;
  value?: string;
  required?: boolean;
  multiline?: boolean;
  maxLength?: number;
  type?: string;
  full?: boolean;
  placeholder?: string;
  min?: number;
  max?: number;
  step?: number;
  inputId?: string;
  /** Help text under the input (an i18n key), linked with aria-describedby. */
  hint?: string;
  onChange: (value: string) => void;
}) {
  const {t} = useApp();
  const generatedId = useId();
  const id = inputId || generatedId;
  const hintId = `${id}-hint`;
  const props = {
    id,
    name,
    value,
    required,
    maxLength,
    placeholder: placeholder ? t(placeholder) : undefined,
    'aria-describedby': hint ? hintId : undefined,
  };
  return (
    <div className={`field${full ? ' full' : ''}`}>
      <label htmlFor={id}>{t(label)}</label>
      {multiline ? (
        <textarea {...props} onChange={event => onChange(event.target.value)} />
      ) : (
        <input
          {...props}
          type={type}
          min={min}
          max={max}
          step={step}
          onChange={event => onChange(event.target.value)}
        />
      )}
      {hint && (
        <span className="tiny muted field-hint" id={hintId}>
          {t(hint)}
        </span>
      )}
    </div>
  );
}

export function NotFound({message = '情報が見つかりません', to = '/'}: {message?: string; to?: string}) {
  const {t} = useApp();
  return (
    <Heading title="情報が見つかりません" description={message}>
      <ButtonLink to={to}>{t('一覧に戻る')}</ButtonLink>
    </Heading>
  );
}
