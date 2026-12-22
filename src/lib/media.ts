/**
 * Interview 2 policy F1 ⑤: a project's demo video should be watchable on the portfolio itself.
 * Only well-known players are embedded (privacy-enhanced YouTube, Vimeo) or direct video files;
 * any other URL stays a plain link.
 */
export type VideoEmbedSource = {kind: 'iframe' | 'video'; src: string};

export function videoEmbedSource(url: string): VideoEmbedSource | null {
  const raw = String(url || '').trim();
  if (!/^https?:\/\/[^\s]+$/i.test(raw)) return null;
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return null;
  }
  const host = parsed.hostname.toLowerCase().replace(/^(?:www|m)\./, '');
  let youtubeId = '';
  if (host === 'youtu.be') {
    youtubeId = parsed.pathname.slice(1).split('/')[0] || '';
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (parsed.pathname === '/watch') youtubeId = parsed.searchParams.get('v') || '';
    else youtubeId = parsed.pathname.match(/^\/(?:embed|shorts|live)\/([^/?#]+)/)?.[1] || '';
  }
  if (youtubeId) {
    return /^[\w-]{6,20}$/.test(youtubeId)
      ? {kind: 'iframe', src: `https://www.youtube-nocookie.com/embed/${youtubeId}`}
      : null;
  }
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const id = parsed.pathname.match(/^\/(?:video\/)?(\d{5,12})(?:[/?#]|$)/)?.[1];
    return id ? {kind: 'iframe', src: `https://player.vimeo.com/video/${id}`} : null;
  }
  if (/\.(?:mp4|webm|ogg)$/i.test(parsed.pathname)) return {kind: 'video', src: parsed.href};
  return null;
}
