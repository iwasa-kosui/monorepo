import type { GenreId } from '../domain/genre.ts';

// 24x24 の viewBox に収まる、塗りつぶしの単色アイコン
// 多くは Material Icons（Apache License 2.0）の形を使い、寺社の鳥居だけ自作している
const PATHS: Readonly<Record<GenreId, string>> = {
  museum: 'M4 10v7h3v-7H4zm6 0v7h3v-7h-3zM2 22h19v-3H2v3zm14-12v7h3v-7h-3zm-4.5-9L2 6v2h19V6l-9.5-5z',
  worship:
    'M2 3.5c3 .9 6.5 1.3 10 1.3s7-.4 10-1.3V6.6c-.6.2-1.3.3-2 .4V9h-2V7.3c-.7.1-1.3.1-2 .2V9h2v2h-2v10h-2.5V11h-3v10H8V11H6V9h2V7.5c-.7-.1-1.3-.1-2-.2V9H4V7c-.7-.1-1.4-.2-2-.4zM10.5 7.7V9h3V7.7z',
  garden: 'M17 12h2L12 2 5.05 12H7l-3.9 6h6.92v4h3.96v-4H21z',
  leisure: 'M14.4 6L14 4H5v17h2v-7h5.6l.4 2h7V6z',
  sports:
    'M20.57 14.86L22 13.43 20.57 12 17 15.57 8.43 7 12 3.43 10.57 2 9.14 3.43 7.71 2 5.57 4.14 4.14 2.71 2.71 4.14l1.43 1.43L2 7.71l1.43 1.43L2 10.57 3.43 12 7 8.43 15.57 17 12 20.57 13.43 22l1.43-1.43L16.29 22l2.14-2.14 1.43 1.43 1.43-1.43-1.43-1.43L22 16.29z',
  culture:
    'M18 4l2 4h-3l-2-4h-2l2 4h-3l-2-4H8l2 4H7L5 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V4h-4z',
  karaoke:
    'M12 14c1.66 0 2.99-1.34 2.99-3L15 5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z',
  transport:
    'M4 16c0 .88.39 1.67 1 2.22V20c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h8v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1.78c.61-.55 1-1.34 1-2.22V6c0-3.5-3.58-4-8-4s-8 .5-8 4v10zm3.5 1c-.83 0-1.5-.67-1.5-1.5S6.67 14 7.5 14s1.5.67 1.5 1.5S8.33 17 7.5 17zm9 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm1.5-6H6V6h12v5z',
  parking: 'M13 3H6v18h4v-6h3c3.31 0 6-2.69 6-6s-2.69-6-6-6zm.2 8H10V7h3.2c1.1 0 2 .9 2 2s-.9 2-2 2z',
  toilets:
    'M5.5 22v-7.5H4V9c0-1.1.9-2 2-2h3c1.1 0 2 .9 2 2v5.5H9.5V22h-4zM18 22v-6h3l-2.54-7.63C18.18 7.55 17.42 7 16.56 7h-.12c-.86 0-1.63.55-1.9 1.37L12 16h3v6h3zM7.5 6c1.11 0 2-.89 2-2s-.89-2-2-2-2 .89-2 2 .89 2 2 2zm9 0c1.11 0 2-.89 2-2s-.89-2-2-2-2 .89-2 2 .89 2 2 2z',
  other: 'M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z',
};

// ジャンルの色。DADS の共通カラーから、白いアイコンとのコントラストが 4.5:1 以上のものを選んでいる
export const GENRE_COLORS: Readonly<Record<GenreId, string>> = {
  museum: '#5c10be', // purple-800
  worship: '#a90000', // red-1000
  garden: '#197a4b', // green-800
  leisure: '#ac3e00', // orange-900
  sports: '#006f83', // cyan-900
  culture: '#8b008b', // magenta-900
  karaoke: '#507500', // lime-900
  transport: '#0017c1', // blue-900
  parking: '#6e5600', // yellow-1100
  toilets: '#0066be', // light-blue-800
  other: '#4d4d4d', // solid-gray-700
};

/** 装飾用の SVG。名前は呼び出し側で別に伝える */
export const genreIconSvg = (genre: GenreId): string =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="${PATHS[genre]}"/></svg>`;
