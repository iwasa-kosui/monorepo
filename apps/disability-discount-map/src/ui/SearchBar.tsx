import { type FormEvent, type Ref, useRef } from 'react';

import { button, focusRing, input, label } from './dads.ts';

type Props = Readonly<{
  id: string;
  keyword: string;
  onKeyword: (keyword: string) => void;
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

/**
 * 施設名・地名の検索。
 * - スマホ: Google マップのように地図の上に浮かぶ丸い検索バー。右に投稿ボタンを並べる
 * - PC: 左のパネルの先頭に、見出し付きの入力欄を置く（投稿ボタンはヘッダーにある）
 */
export const SearchBar = ({ id, keyword, onKeyword, narrow, onFocus, onBack, post, ref }: Props) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const clear = () => {
    onKeyword('');
    inputRef.current?.focus();
  };
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    // スマホでは確定したらキーボードを閉じて、結果の一覧を見せる
    if (narrow) inputRef.current?.blur();
  };

  if (!narrow) {
    return (
      <form ref={ref} role='search' onSubmit={onSubmit} className='space-y-2 px-6 pb-4 pt-5'>
        <label htmlFor={id} className={label}>施設名・地名</label>
        <div className='relative'>
          <SearchIcon className='pointer-events-none absolute left-3 top-1/2 size-6 -translate-y-1/2 text-solid-gray-700' />
          <input
            ref={inputRef}
            id={id}
            type='search'
            value={keyword}
            onChange={(e) => onKeyword(e.target.value)}
            onFocus={onFocus}
            placeholder='例: 立川、美術館、上野'
            className={`${input} pl-11 pr-12 [&::-webkit-search-cancel-button]:hidden`}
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
        <label htmlFor={id} className='sr-only'>施設名・地名</label>
        <input
          ref={inputRef}
          id={id}
          type='search'
          enterKeyHint='search'
          value={keyword}
          onChange={(e) => onKeyword(e.target.value)}
          onFocus={onFocus}
          placeholder='施設名・地名で探す'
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
    </form>
  );
};
