import { type ReactNode, useEffect, useId, useRef } from 'react';

import { Category, type CategoryId } from '../domain/category.ts';
import { Condition, type ConditionId } from '../domain/condition.ts';
import { Genre, type GenreId } from '../domain/genre.ts';
import { Prefecture } from '../domain/prefecture.ts';
import { button, focusRing, select } from './dads.ts';
import { GenreIcon } from './GenreIcon.tsx';

type Extra = Readonly<{ id: string; label: string; pressed: boolean; disabled: boolean; onToggle: () => void }>;

type Props = Readonly<{
  onClose: () => void;
  /** 今の条件に合う場所の数。閉じるボタンに出す */
  count: number;
  /** 外せる条件が 1 つでもあるか */
  anyFilter: boolean;
  onClear: () => void;
  conditions: ReadonlySet<ConditionId>;
  availableConditions: readonly ConditionId[];
  onToggleCondition: (id: ConditionId) => void;
  prefecture: Prefecture | undefined;
  prefectureCounts: ReadonlyMap<Prefecture, number>;
  onPrefecture: (prefecture: Prefecture | undefined) => void;
  genres: ReadonlySet<GenreId>;
  genreCounts: ReadonlyMap<GenreId, number>;
  onToggleGenre: (id: GenreId) => void;
  categories: ReadonlySet<CategoryId>;
  categoryCounts: ReadonlyMap<CategoryId, number>;
  onToggleCategory: (id: CategoryId) => void;
  extras: readonly Extra[];
}>;

const Check = () => (
  <svg aria-hidden='true' viewBox='0 0 24 24' className='size-4 shrink-0 fill-current'>
    <path d='M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z' />
  </svg>
);

/**
 * 升目に並べる選択肢。中身はチェックボックスなので、Tab と Space で操作でき、選んだかどうかも読み上げられる。
 * 選んだ升は、色だけでなく太い枠とチェックの印でも示す
 */
const Tile = (
  { checked, disabled = false, onChange, children }: Readonly<
    { checked: boolean; disabled?: boolean; onChange: () => void; children: ReactNode }
  >,
) => (
  <label className='relative block'>
    <input type='checkbox' checked={checked} disabled={disabled} onChange={onChange} className='peer sr-only' />
    <span
      className={`flex h-full min-h-14 cursor-pointer flex-col items-center justify-center gap-1 rounded-8 border px-1.5 py-2 text-center text-dns-14N-130 [word-break:auto-phrase] peer-focus-visible:outline peer-focus-visible:outline-4 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-black peer-focus-visible:ring-2 peer-focus-visible:ring-yellow-300 peer-disabled:cursor-default peer-disabled:opacity-60 ${
        checked
          ? 'border-2 border-key-900 bg-key-50 font-bold text-key-900'
          : 'border-solid-gray-420 bg-white text-solid-gray-800 hover:bg-solid-gray-50'
      }`}
    >
      {children}
    </span>
    {checked && (
      <span className='pointer-events-none absolute right-1 top-1 text-key-900'>
        <Check />
      </span>
    )}
  </label>
);

const Section = ({ title, hint, children }: Readonly<{ title: string; hint?: string; children: ReactNode }>) => (
  <fieldset className='min-w-0'>
    <legend className='mb-2 text-std-16B-170 text-solid-gray-900'>
      {title}
      {hint && <span className='ml-2 text-dns-14N-130 font-normal text-solid-gray-700'>{hint}</span>}
    </legend>
    {children}
  </fieldset>
);

/**
 * 絞り込みの条件を 1 枚にまとめた画面。スマホでは全面、PC では中央に出す。
 * 選ぶとすぐ地図と一覧に効き、下のボタンに件数が出る
 */
export const FilterDialog = (props: Props) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const prefectureId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const categories = Category.all().filter((c) =>
    props.categories.has(c.id) || (props.categoryCounts.get(c.id) ?? 0) > 0
  );

  return (
    <dialog
      ref={dialogRef}
      onClose={props.onClose}
      // 外側（背景）を押したら閉じる
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
      aria-labelledby={titleId}
      className='m-auto h-[min(46rem,calc(100dvh-4rem))] w-[min(34rem,calc(100vw-2rem))] overflow-hidden rounded-16 p-0 font-sans text-solid-gray-800 shadow-4 backdrop:bg-opacity-gray-500 max-md:m-0 max-md:h-dvh max-md:max-h-none max-md:w-screen max-md:max-w-none max-md:rounded-none'
    >
      <div className='flex h-full flex-col'>
        <header className='flex items-center justify-between gap-3 border-b border-solid-gray-200 py-2 pl-5 pr-3'>
          <h2 id={titleId} className='text-std-20B-150 text-solid-gray-900'>絞り込み</h2>
          <button
            type='button'
            onClick={() => dialogRef.current?.close()}
            aria-label='絞り込みを閉じる'
            className={`grid size-11 place-items-center rounded-full bg-solid-gray-50 text-solid-gray-900 hover:bg-solid-gray-100 ${focusRing}`}
          >
            <svg aria-hidden='true' viewBox='0 0 24 24' className='size-6 fill-current'>
              <path d='M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z' />
            </svg>
          </button>
        </header>

        <div className='min-h-0 flex-1 space-y-7 overflow-y-auto overscroll-contain px-5 py-5'>
          <Section title='割引の条件'>
            <div className='grid grid-cols-2 gap-2'>
              {props.availableConditions.map((id) => {
                const info = Condition.info(id);
                return (
                  <Tile key={id} checked={props.conditions.has(id)} onChange={() => props.onToggleCondition(id)}>
                    <span className='text-dns-16N-130'>{info.label}</span>
                    <span className='text-dns-14N-130 font-normal text-solid-gray-700'>{info.description}</span>
                  </Tile>
                );
              })}
            </div>
          </Section>

          <div>
            <label htmlFor={prefectureId} className='mb-2 block text-std-16B-170 text-solid-gray-900'>都道府県</label>
            <select
              id={prefectureId}
              value={props.prefecture ?? ''}
              onChange={(e) => props.onPrefecture(Prefecture.is(e.target.value) ? e.target.value : undefined)}
              className={select}
            >
              <option value=''>すべて</option>
              {Prefecture.all.filter((p) => p === props.prefecture || (props.prefectureCounts.get(p) ?? 0) > 0).map((
                p,
              ) => <option key={p} value={p}>{p}（{props.prefectureCounts.get(p) ?? 0}）</option>)}
            </select>
          </div>

          <Section title='ジャンル' hint='いくつでも選べます'>
            <div className='grid grid-cols-3 gap-2 sm:grid-cols-4'>
              {Genre.all().map((g) => (
                <Tile
                  key={g.id}
                  checked={props.genres.has(g.id)}
                  onChange={() => props.onToggleGenre(g.id)}
                >
                  <GenreIcon genre={g.id} />
                  <span>{g.label}</span>
                  <span className='text-dns-14N-130 font-normal text-solid-gray-700'>
                    {props.genreCounts.get(g.id) ?? 0}件
                  </span>
                </Tile>
              ))}
            </div>
          </Section>

          {categories.length > 0 && (
            <Section title='種類' hint='いくつでも選べます'>
              <div className='grid grid-cols-3 gap-2 sm:grid-cols-4'>
                {categories.map((c) => (
                  <Tile
                    key={c.id}
                    checked={props.categories.has(c.id)}
                    onChange={() => props.onToggleCategory(c.id)}
                  >
                    <GenreIcon genre={c.genre} category={c.id} />
                    <span>{c.label}</span>
                    <span className='text-dns-14N-130 font-normal text-solid-gray-700'>
                      {props.categoryCounts.get(c.id) ?? 0}件
                    </span>
                  </Tile>
                ))}
              </div>
            </Section>
          )}

          <Section
            title='表示するもの'
            hint={props.extras.some((e) => e.disabled)
              ? 'ジャンルや種類、キーワードで探している間は、いつも表示します'
              : undefined}
          >
            <div className='grid grid-cols-2 gap-2'>
              {props.extras.map((e) => (
                <Tile key={e.id} checked={e.pressed} disabled={e.disabled} onChange={e.onToggle}>
                  <span className='text-dns-16N-130'>{e.label}</span>
                </Tile>
              ))}
            </div>
          </Section>
        </div>

        <footer className='flex gap-3 border-t border-solid-gray-200 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]'>
          <button
            type='button'
            onClick={props.onClear}
            disabled={!props.anyFilter}
            className={`${button.outline} ${button.md} flex-1 rounded-full`}
          >
            クリア
          </button>
          <button
            type='button'
            onClick={() => dialogRef.current?.close()}
            className={`${button.solid} ${button.md} flex-[1.4] rounded-full`}
          >
            <span aria-live='polite'>{props.count}件を表示</span>
          </button>
        </footer>
      </div>
    </dialog>
  );
};
