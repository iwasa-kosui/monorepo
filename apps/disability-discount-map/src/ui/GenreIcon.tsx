import type { CategoryId } from '../domain/category.ts';
import type { GenreId } from '../domain/genre.ts';
import { GENRE_COLORS, genreIconSvg } from './genreIconSvg.ts';

/** 一覧で地図のマーカーと同じ見た目を出す。名前は隣のテキストで伝えるので装飾扱い。種類が分かればその絵にする */
export const GenreIcon = ({ genre, category }: Readonly<{ genre: GenreId; category?: CategoryId | undefined }>) => (
  <span
    aria-hidden='true'
    className='inline-grid size-5 shrink-0 place-items-center rounded-full text-white [&_svg]:size-3.5'
    style={{ backgroundColor: GENRE_COLORS[genre] }}
    // genreIconSvg は固定の SVG 文字列だけを返す（利用者の入力を含まない）
    dangerouslySetInnerHTML={{ __html: genreIconSvg(genre, category) }}
  />
);
