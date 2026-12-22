/**
 * Small inline SVG icon set (stroke icons, 24px grid) used by navigation and cards.
 * Decorative only: always rendered with aria-hidden, so labels must come from text.
 */
const PATHS: Record<string, string> = {
  home: 'M3 10.5 12 3l9 7.5M5 9.5V21h5v-6h4v6h5V9.5',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 9a7 7 0 0 1 14 0',
  folder: 'M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2.5h8.5A1.5 1.5 0 0 1 21 9v9.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5Z',
  idcard: 'M3 5h18v14H3ZM7 15.5a2 2 0 0 1 4 0M9 12a1.6 1.6 0 1 0 0-3.2A1.6 1.6 0 0 0 9 12Zm5-2h4m-4 3.5h3',
  search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13Zm4.6-1.9L21 21',
  building: 'M4 21V4h10v17M14 9h6v12M2 21h20M7.5 8h3m-3 4h3m-3 4h3m6.5-3h1m-1 4h1',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-4.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Zm0-3.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z',
  send: 'M21 3 10 14M21 3l-7 18-4-7-7-4Z',
  bell: 'M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15ZM10 20.5a2 2 0 0 0 4 0',
  chat: 'M4 5h16v11H9l-5 4Z',
  clipboard: 'M9 4h6v3H9Zm-3 1.5h3m6 0h3V21H6V5.5M9 12h6m-6 4h4',
  briefcase: 'M3 8h18v12H3ZM9 8V5h6v3M3 13h18',
  users: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm-6 9a6 6 0 0 1 12 0m1-9.5a3 3 0 1 0 0-6m2 15.5h3a5 5 0 0 0-4-5',
  inbox: 'M3 13l3-8h12l3 8v6H3Zm0 0h5l1.5 2.5h5L16 13h5',
  logout: 'M15 4h4v16h-4M10 16l-4-4 4-4M6 12h10',
  menu: 'M4 6.5h16M4 12h16M4 17.5h16',
  close: 'M6 6l12 12M18 6 6 18',
  refresh: 'M20 11a8 8 0 0 0-14.3-4.5L4 8.5M4 4v4.5h4.5M4 13a8 8 0 0 0 14.3 4.5l1.7-2M20 20v-4.5h-4.5',
  check: 'M5 12.5 10 17.5 19.5 7',
  bookmark: 'M6.5 3.5h11V21L12 17l-5.5 4Z',
  chevron: 'M9.5 6l6 6-6 6',
  calendar: 'M4 6h16v14H4ZM4 10h16M8 3.5V7m8-3.5V7',
  shield: 'M12 3 5 6v5.5c0 4.3 3 8 7 9.5 4-1.5 7-5.2 7-9.5V6Z',
  spark:'M12 3v4m0 10v4M3 12h4m10 0h4M6 6l2.5 2.5m7 7L18 18M6 18l2.5-2.5m7-7L18 6',
  file: 'M6 3h8l4 4v14H6ZM14 3v4h4M9 12.5h6m-6 4h6',
};

export type IconName = keyof typeof PATHS;

export default function Icon({name, size = 18, className}: {name: IconName; size?: number; className?: string}) {
  return (
    <svg
      className={`icon${className ? ` ${className}` : ''}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={PATHS[name] || ''} />
    </svg>
  );
}
