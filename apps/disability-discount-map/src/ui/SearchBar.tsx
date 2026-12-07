import { type FormEvent, type KeyboardEvent, type Ref, useId, useRef, useState } from 'react';

import { Category } from '../domain/category.ts';
import { Place } from '../domain/place.ts';
import type { Suggestion } from '../domain/search.ts';
import { summarize } from '../domain/summary.ts';
import { button, focusRing, input, label } from './dads.ts';
import { GenreIcon } from './GenreIcon.tsx';

type Props = Readonly<{
  id: string;
  keyword: string;
  onKeyword: (keyword: string) => void;
  /** 入力の途中で出す候補（種類・地域・施設） */
  suggestions: readonly Suggestion[];
  onPick: (suggestion: Suggestion) => void;
  /** 候補を選ばずに確定したとき */
  onSearch: () => void;
  /** スマホ向けの見た目（地図の上に浮かぶ検索バー）にする */
  narrow: boolean;
  onFocus: () => void;
  /** スマホで一覧を広げているときだけ渡す。検索バーの左端が「地図に戻る」になる */
  onBack: (() => void) | undefined;
  post: Readonly<{ onClick: () => void; disabled: boolean; pressed: boolean }>;
  ref?: Ref<HTMLFormElement>;
}>;

const SearchIcon = ({ className }: Readonly<{ className: string }>) => (
  <svg aria-hidden='true' viewBox='0 0 24 24' className={`fill-current ${className}`}>
    <path d='M15.5 14h-.79l-.28-.27a6.5 6.5 0 1 0-.7.7l.27.28v.79l5 4.99L20.49 19zm-6 0a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9' />
  </svg>
);

const ClearIcon = () => (
  <svg aria-hidden='true' viewBox='0 0 24 24' className='size-6 fill-current'>
    <path d='M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z' />
  </svg>
);

const suggestionKey = (s: Suggestion): string =>
  s.kind === 'category' ? `category/${s.category}` : s.kind === 'area' ? `area/${s.label}` : s.place.id;

const PinIcon = () => (
  <span aria-hidden='true' className='inline-grid size-5 shrink-0 place-items-center text-solid-gray-700'>
    <svg viewBox='0 0 24 24' className='size-5 fill-current'>
      <path d='M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7m0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5' />
    </svg>
  </span>
);

const SuggestionRow = ({ suggestion: s }: Readonly<{ suggestion: Suggestion }>) => {
  if (s.kind === 'category') {
    return (
      <>
        <GenreIcon genre={Category.info(s.category).genre} category={s.category} />
        <span className='min-w-0 flex-1 truncate text-std-16B-170'>{s.label}</span>
        <span className='shrink-0 text-dns-14N-130 text-solid-gray-700'>種類・{s.count}件</span>
      </>
    );
  }
  if (s.kind === 'area') {
    return (
      <>
        <PinIcon />
        <span className='min-w-0 flex-1 truncate text-std-16B-170'>{s.label}</span>
        <span className='shrink-0 text-dns-14N-130 text-solid-gray-700'>地域・{s.count}件</span>
      </>
    );
  }
  const d = summarize(s.place).disabled;
  return (
    <>
      <GenreIcon genre={s.place.genre} category={Category.of(s.place)} />
      <span className='min-w-0 flex-1'>
        <span className='block truncate text-std-16B-170'>{s.place.name}</span>
        {s.place.area && (
          <span className='block truncate text-dns-14N-130 text-solid-gray-700'>{Place.areaLabel(s.place.area)}</span>
        )}
      </span>
      {d && <span className='shrink-0 text-dns-14N-130 text-solid-gray-700'>本人 {d.label.slice(0, 8)}</span>}
    </>
  );
};

/**
 * 施設名・地名・種類の検索。入力の途中で候補を出す（コンボボックス）。
 * - スマホ: Google マップのように地図の上に浮かぶ丸い検索バー。右に投稿ボタンを並べる
 * - PC: 左のパネルの先頭に、見出し付きの入力欄を置く（投稿ボタンはヘッダーにある）
 */
export const SearchBar = (
  { id, keyword, onKeyword, suggestions, onPick, onSearch, narrow, onFocus, onBack, post, ref }: Props,
) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const [focused, setFocused] = useState(false);
  // 候補を閉じた（Esc・確定・選択）あとは、次に入力するまで出さない
  const [dismissed, setDismissed] = useState(false);
  const [active, setActive] = useState(-1);
  const open = focused && !dismissed && suggestions.length > 0;
  const activeSuggestion = open ? suggestions[active] : undefined;

  const change = (value: string) => {
    onKeyword(value);
    setDismissed(false);
    setActive(-1);
  };
  const clear = () => {
    change('');
    inputRef.current?.focus();
  };
  const pick = (s: Suggestion) => {
    setDismissed(true);
    setActive(-1);
    onPick(s);
    if (narrow) inputRef.current?.blur();
  };
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (activeSuggestion) {
      pick(activeSuggestion);
      return;
    }
    setDismissed(true);
    onSearch();
    // スマホでは確定したらキーボードを閉じて、結果の一覧を見せる
    if (narrow) inputRef.current?.blur();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    // 日本語の変換中のキーは候補の操作に使わない
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (suggestions.length === 0) return;
      e.preventDefault();
      setDismissed(false);
      const step = e.key === 'ArrowDown' ? 1 : -1;
      // 端からもう 1 つ進むと、入力欄（選んでいない状態）に戻る
      setActive((i) => ((open ? i : -1) + 1 + step + suggestions.length + 1) % (suggestions.length + 1) - 1);
    } else if (e.key === 'Escape' && open) {
      e.preventDefault();
      setDismissed(true);
      setActive(-1);
    }
  };

  const comboProps = {
    role: 'combobox',
    'aria-autocomplete': 'list',
    'aria-expanded': open,
    'aria-controls': listId,
    'aria-activedescendant': activeSuggestion ? `${listId}-${active}` : undefined,
    autoComplete: 'off',
    onKeyDown,
    onBlur: () => setFocused(false),
  } as const;
  const focus = () => {
    setFocused(true);
    onFocus();
  };

  const listbox = (
    <ul
      id={listId}
      role='listbox'
      aria-label='検索の候補'
      hidden={!open}
      className={`absolute inset-x-0 top-full z-[900] mt-1 max-h-[60dvh] overflow-y-auto border border-solid-gray-420 bg-white py-1 shadow-2 ${
        narrow ? 'rounded-16' : 'rounded-8'
      }`}
    >
      {open && suggestions.map((s, i) => (
        <li
          key={suggestionKey(s)}
          id={`${listId}-${i}`}
          role='option'
          aria-selected={i === active}
          // 押した瞬間に入力欄のフォーカスが外れて候補が消えないようにする
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => pick(s)}
          className={`flex min-h-12 cursor-pointer items-center gap-3 px-4 py-2 text-solid-gray-900 ${
            i === active ? 'bg-key-50 outline outline-2 -outline-offset-2 outline-key-900' : 'hover:bg-solid-gray-50'
          }`}
        >
          <SuggestionRow suggestion={s} />
        </li>
      ))}
    </ul>
  );

  if (!narrow) {
    return (
      <form ref={ref} role='search' onSubmit={onSubmit} className='space-y-2 px-6 pb-4 pt-5'>
        <label htmlFor={id} className={label}>施設名・地名・種類</label>
        <div className='relative'>
          <SearchIcon className='pointer-events-none absolute left-3 top-1/2 size-6 -translate-y-1/2 text-solid-gray-700' />
          <input
            ref={inputRef}
            id={id}
            type='search'
            value={keyword}
            onChange={(e) => change(e.target.value)}
            onFocus={focus}
            placeholder='例: 立川、映画館、上野 無料'
            className={`${input} pl-11 pr-12 [&::-webkit-search-cancel-button]:hidden`}
            {...comboProps}
          />
          {keyword && (
            <button
              type='button'
              onClick={clear}
              aria-label='入力を消す'
              className={`absolute right-1 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-6 text-solid-gray-700 hover:bg-solid-gray-50 ${focusRing}`}
            >
              <ClearIcon />
            </button>
          )}
          {listbox}
        </div>
      </form>
    );
  }

  return (
    <form ref={ref} role='search' onSubmit={onSubmit} className='absolute inset-x-3 top-3 z-[800] flex gap-2'>
      <div className='flex h-12 min-w-0 flex-1 items-center rounded-full bg-white shadow-2 focus-within:outline focus-within:outline-4 focus-within:outline-offset-2 focus-within:outline-black focus-within:ring-2 focus-within:ring-yellow-300'>
        {onBack
          ? (
            <button
              type='button'
              onClick={onBack}
              aria-label='地図に戻る'
              className='ml-1 grid size-11 shrink-0 place-items-center rounded-full text-solid-gray-800 focus-visible:bg-yellow-300'
            >
              <svg aria-hidden='true' viewBox='0 0 24 24' className='size-6 fill-current'>
                <path d='M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20z' />
              </svg>
            </button>
          )
          : <SearchIcon className='ml-4 size-6 shrink-0 text-solid-gray-700' />}
        <label htmlFor={id} className='sr-only'>施設名・地名・種類</label>
        <input
          ref={inputRef}
          id={id}
          type='search'
          enterKeyHint='search'
          value={keyword}
          onChange={(e) => change(e.target.value)}
          onFocus={focus}
          {...comboProps}
          placeholder='施設名・地名・種類で探す'
          className='h-full min-w-0 flex-1 bg-transparent px-2 text-oln-16N-100 text-solid-gray-800 outline-none placeholder:text-solid-gray-536 [&::-webkit-search-cancel-button]:hidden'
        />
        {keyword && (
          <button
            type='button'
            onClick={clear}
            aria-label='入力を消す'
            className='mr-1 grid size-11 shrink-0 place-items-center rounded-full text-solid-gray-700 focus-visible:bg-yellow-300'
          >
            <ClearIcon />
          </button>
        )}
      </div>
      <button
        type='button'
        onClick={post.onClick}
        disabled={post.disabled}
        aria-pressed={post.pressed}
        aria-label='割引情報を投稿'
        className={`${button.outline} grid size-12 shrink-0 place-items-center rounded-full border-0 shadow-2 aria-pressed:bg-key-900 aria-pressed:text-white`}
      >
        <svg aria-hidden='true' viewBox='0 0 24 24' className='size-6 fill-current'>
          <path d='M3 17.25V21h3.75L17.81 9.94l-3.75-3.75zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75z' />
        </svg>
      </button>
      {listbox}
    </form>
  );
};
