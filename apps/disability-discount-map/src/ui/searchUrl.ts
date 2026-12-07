import { Category, type CategoryId } from '../domain/category.ts';
import { Condition, type ConditionId } from '../domain/condition.ts';
import { Genre, type GenreId } from '../domain/genre.ts';
import { Prefecture } from '../domain/prefecture.ts';

/** URL に映す検索の条件。条件を付けた地図をそのまま人に渡せるようにする */
export type SearchState = Readonly<{
  keyword: string;
  genres: ReadonlySet<GenreId>;
  categories: ReadonlySet<CategoryId>;
  conditions: ReadonlySet<ConditionId>;
  prefecture: Prefecture | undefined;
  /** 最初は外してある、チェーンの店と駐車場を出すか */
  showChains: boolean;
  showParking: boolean;
}>;

const PARAMS = {
  keyword: 'q',
  genres: 'genre',
  categories: 'category',
  conditions: 'cond',
  prefecture: 'pref',
  show: 'show',
} as const;

const pick = <T extends string>(params: URLSearchParams, key: string, allowed: readonly T[]): Set<T> =>
  new Set((params.get(key) ?? '').split(',').filter((v): v is T => (allowed as readonly string[]).includes(v)));

/** URL の検索パラメーターから条件を読む。知らない値は捨てる */
export const searchFromUrl = (href: string): SearchState => {
  const params = new URL(href).searchParams;
  const prefecture = params.get(PARAMS.prefecture) ?? '';
  const show = pick(params, PARAMS.show, ['chain', 'parking'] as const);
  return {
    keyword: params.get(PARAMS.keyword) ?? '',
    genres: pick(params, PARAMS.genres, Genre.ids),
    categories: pick(params, PARAMS.categories, Category.ids),
    conditions: pick(params, PARAMS.conditions, Condition.ids),
    prefecture: Prefecture.is(prefecture) ? prefecture : undefined,
    showChains: show.has('chain'),
    showParking: show.has('parking'),
  };
};

/** 条件を検索パラメーターに入れた URL。ほかのパラメーター（選んだ場所など）は残す */
export const searchUrl = (state: SearchState, base: string): string => {
  const url = new URL(base);
  const set = (key: string, value: string) => {
    if (value === '') url.searchParams.delete(key);
    else url.searchParams.set(key, value);
  };
  set(PARAMS.keyword, state.keyword.trim());
  // 並びを決めておき、同じ条件なら同じ URL になるようにする
  set(PARAMS.genres, Genre.ids.filter((id) => state.genres.has(id)).join(','));
  set(PARAMS.categories, Category.ids.filter((id) => state.categories.has(id)).join(','));
  set(PARAMS.conditions, Condition.ids.filter((id) => state.conditions.has(id)).join(','));
  set(PARAMS.prefecture, state.prefecture ?? '');
  set(PARAMS.show, [state.showChains ? 'chain' : '', state.showParking ? 'parking' : ''].filter(Boolean).join(','));
  return url.toString();
};

/** アドレスバーの URL を今の条件に合わせる（履歴は増やさない） */
export const syncSearchUrl = (state: SearchState): void => {
  const href = searchUrl(state, window.location.href);
  if (href !== window.location.href) window.history.replaceState(window.history.state, '', href);
};
