export const legacyRoutes: Record<string, string> = {
  S01: '/', S02: '/profile', S03: '/projects', S04: '/notifications',
  S05: '/invitations', S06: '/jobs', S07: '/tasks', P01: '/portfolio',
};

export function legacyDestination(hash: string): string | null {
  if (!/^#[A-Z]\d{2}(?:\?|$)/.test(hash)) return null;
  const [screen, query = ''] = hash.slice(1).split('?');
  const params = new URLSearchParams(query);
  const path = legacyRoutes[screen] || '/';
  if (screen === 'S05') return params.get('id') ? `/invitations/${encodeURIComponent(params.get('id')!)}` : '/notifications';
  if (screen === 'S06') return params.get('job') ? `/jobs/${encodeURIComponent(params.get('job')!)}` : '/notifications';
  if (screen === 'S07' && params.get('id')) return `/tasks?${params}`;
  if (path === '/') return '/';
  return path + (query ? `?${params}` : '');
}
