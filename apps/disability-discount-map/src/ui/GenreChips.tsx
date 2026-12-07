import { type Ref, useCallback, useEffect, useRef, useState } from 'react';

import { Genre, type GenreId } from '../domain/genre.ts';
import { GenreIcon } from './GenreIcon.tsx';

type Props = Readonly<{
  selected: ReadonlySet<GenreId>;
  /** 読み込みが終わるまでは渡さない（「0件」と誤解されるため） */
  counts: ReadonlyMap<GenreId, number> | undefined;
  onToggle: (id: GenreId) => void;
  onClear: () => void;
  /** スマホ向け（検索バーの下に浮かせる）か、PC 向け（地図の上端に浮かせる）か */
  narrow: boolean;
  ref?: Ref<HTMLFieldSetElement>;
}>;

const chip = (checked: boolean, floating: boolean) =>
  `flex min-h-10 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border py-1 pr-3 pl-1.5 text-dns-14N-130 peer-focus-visible:outline peer-focus-visible:outline-4 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-black peer-focus-visible:ring-2 peer-focus-visible:ring-yellow-300 ${
    checked
      ? 'border-key-900 bg-key-50 font-bold text-key-900'
      : `${
        floating ? 'border-transparent' : 'border-solid-gray-420'
      } bg-white text-solid-gray-800 hover:bg-solid-gray-50`
  } ${floating ? 'shadow-1' : ''}`;

const Arrow = ({ dir, onClick }: Readonly<{ dir: 'left' | 'right'; onClick: () => void }>) => (
  // マウスで送るための補助。キーボードでは各ジャンルに Tab で移れば自然に送られるので、読み上げと Tab からは外す
  <button
    type='button'
    tabIndex={-1}
    aria-hidden='true'
    onClick={onClick}
    className={`pointer-events-auto absolute top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white text-solid-gray-800 shadow-2 hover:bg-solid-gray-50 ${
      dir === 'left' ? 'left-2' : 'right-2'
    }`}
  >
    <svg viewBox='0 0 24 24' className={`size-6 fill-current ${dir === 'left' ? 'rotate-180' : ''}`}>
      <path d='M8.59 16.59 13.17 12 8.59 7.41 10 6l6 6-6 6z' />
    </svg>
  </button>
);

/**
 * ジャンルの絞り込み。Google マップのように地図の上に浮かせ、横 1 列に並べてスクロールさせる。
 * - スマホ: 検索バーのすぐ下。指で横に送る。場所を取らないよう件数は出さない
 * - PC: 地図の上端。左右の矢印とマウスホイールで送れる
 */
export const GenreChips = ({ selected, counts, onToggle, onClear, narrow, ref }: Props) => {
  const rowRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  // 矢印とホイールでの送りは PC だけ
  const floating = !narrow;

  const syncEdges = useCallback(() => {
    const row = rowRef.current;
    if (!row) return;
    setEdges({ left: row.scrollLeft > 1, right: row.scrollLeft + row.clientWidth < row.scrollWidth - 1 });
  }, []);

  useEffect(() => {
    const row = rowRef.current;
    if (!floating || !row) return;
    syncEdges();
    const observer = new ResizeObserver(syncEdges);
    observer.observe(row);
    // 縦のホイールでも横に送れるようにする
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault();
      row.scrollLeft += e.deltaY;
    };
    row.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      observer.disconnect();
      row.removeEventListener('wheel', onWheel);
    };
  }, [floating, syncEdges, counts]);

  const page = (dir: 1 | -1) => {
    const row = rowRef.current;
    row?.scrollBy({ left: dir * row.clientWidth * 0.7, behavior: 'smooth' });
  };

  return (
    <fieldset
      ref={ref}
      className={floating
        ? 'pointer-events-none absolute left-[26rem] right-0 top-0 z-[650] min-w-0'
        : 'pointer-events-none absolute inset-x-0 top-[4.25rem] z-[790] min-w-0'}
    >
      <legend className='sr-only'>ジャンル（いくつでも選べます）</legend>
      <div className='relative'>
        <div
          ref={rowRef}
          onScroll={floating ? syncEdges : undefined}
          // 横に送る入れ物そのものも操作を受けるようにする。iPhone の Safari は、pointer-events: none の入れ物を
          // 指で横にスクロールしないため（中のチップだけを押せるようにしても送れない）
          className={`pointer-events-auto flex touch-pan-x gap-2 overflow-x-auto overscroll-x-contain [scrollbar-width:none] ${
            floating ? 'px-3 py-3' : 'px-3 pb-2 pt-1'
          }`}
        >
          {selected.size > 0 && (
            <button type='button' onClick={onClear} className={`shrink-0 ${chip(false, true)} pl-3 underline`}>
              選択を解除（{selected.size}）
            </button>
          )}
          {Genre.all().map((g) => {
            const checked = selected.has(g.id);
            return (
              <label key={g.id} className='relative shrink-0'>
                <input type='checkbox' checked={checked} onChange={() => onToggle(g.id)} className='peer sr-only' />
                <span className={chip(checked, true)}>
                  <GenreIcon genre={g.id} />
                  {g.label}
                  {counts && floating && <span className='text-dns-14N-130'>{counts.get(g.id) ?? 0}</span>}
                  {checked && (
                    <svg aria-hidden='true' viewBox='0 0 24 24' className='size-4 fill-current'>
                      <path d='M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z' />
                    </svg>
                  )}
                </span>
              </label>
            );
          })}
        </div>
        {floating && edges.left && <Arrow dir='left' onClick={() => page(-1)} />}
        {floating && edges.right && <Arrow dir='right' onClick={() => page(1)} />}
      </div>
    </fieldset>
  );
};
