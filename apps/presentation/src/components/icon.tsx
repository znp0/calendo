export type IconName =
  | 'previous'
  | 'next'
  | 'menu'
  | 'close'
  | 'book'
  | 'external'
  | 'check'
  | 'calendar'
  | 'play'
  | 'return';

const paths: Record<IconName, string> = {
  previous: 'm14 6-6 6 6 6',
  next: 'm10 6 6 6-6 6',
  menu: 'M4 6h16M4 12h16M4 18h16',
  close: 'm6 6 12 12M6 18 18 6',
  book: 'M12 6c-3-3-7-3-10-2v15c3-1 7-1 10 2m0-15c3-3 7-3 10-2v15c-3-1-7-1-10 2V6',
  external: 'M14 3h7v7m0-7L10 14M10 3H3v18h18v-7',
  check: 'm5 12 4 4L19 6',
  calendar: 'M8 2v4m8-4v4M3 10h18M3 4h18v18H3V4m4 10h3m4 0h3m-10 4h3',
  play: 'm8 4 12 8-12 8V4Z',
  return: 'm9 4-6 6 6 6m-6-6h11a6 6 0 0 1 0 12',
};

export function Icon({ name }: { name: IconName }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
