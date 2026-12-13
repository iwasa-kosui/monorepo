import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import type { Place } from '../domain/place.ts';
import { focusRing } from './dads.ts';
import { buildPopup, type PopupActions, shareMessage } from './popup.ts';
import { sharePlace } from './share.ts';
import { detailHeights, settle } from './sheet.ts';

type Props = Readonly<{
  place: Place;
  actions: PopupActions;
  onClose: () => void;
  /** 入れ物（地図）の高さ（px） */
  container: number;
  /** 広げきっても覆わない、入れ物の上端からの高さ（検索バーの下まで） */
  topInset: number;
  /** 地図のうち、このパネルで隠れている高さ。広げきったときは地図を動かしても見えないので 0 */
  onCoveredChange: (height: number) => void;
}>;

const iconButton =
  `grid size-11 place-items-center rounded-full bg-solid-gray-50 text-solid-gray-900 hover:bg-solid-gray-100 ${focusRing}`;

/** 縦か横か決めるまでに待つ指の移動量（px） */
const DECIDE = 6;

type Gesture = {
  x0: number;
  y0: number;
  h0: number;
  inBody: boolean;
  mode: 'undecided' | 'drag' | 'native';
  height: number;
  lastY: number;
  lastT: number;
  velocity: number;
};

/**
 * スマホで選んだ場所の詳しい情報を、地図の吹き出しの代わりに画面の下に出す。
 * 中身は PC の吹き出しと同じ buildPopup で組み立てる。
 * 指で引き上げると画面いっぱいに広がり、引き下げると半分に戻る。半分から払い下げると閉じる。
 */
export const PlaceSheet = ({ place, actions, onClose, container, topInset, onCoveredChange }: Props) => {
  const panelRef = useRef<HTMLElement>(null);
  const handleRef = useRef<HTMLButtonElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [content, setContent] = useState<number | undefined>(undefined);
  const [dragHeight, setDragHeight] = useState<number | undefined>(undefined);
  const [shareStatus, setShareStatus] = useState('');
  const share = () => {
    sharePlace(place).then(
      (result) => setShareStatus(shareMessage(result)),
      () => setShareStatus('共有できませんでした'),
    );
  };
  const heights = detailHeights(content ?? 0, container, topInset);

  const latest = useRef({ expanded, heights, onClose });
  latest.current = { expanded, heights, onClose };

  // 中身を組み立て、すべて見せるのに要る高さ（取っ手 + 中身 + 余白）を測る
  useLayoutEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    const popup = buildPopup(place, actions, false);
    body.replaceChildren(popup);
    const measure = () => {
      const style = getComputedStyle(body);
      const padding = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
      setContent(Math.ceil((handleRef.current?.offsetHeight ?? 0) + popup.offsetHeight + padding));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(popup);
    return () => observer.disconnect();
  }, [place, actions]);

  // コピーしたことの知らせは、少し経ったら消す
  useEffect(() => {
    if (shareStatus === '') return;
    const timer = setTimeout(() => setShareStatus(''), 3000);
    return () => clearTimeout(timer);
  }, [shareStatus]);

  // 別の場所を選んだら、半分の高さで先頭から見せる
  useEffect(() => {
    setExpanded(false);
    setShareStatus('');
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
    // 開いた場所を読み上げで伝え、キーボードでもすぐ中を操作できるようにする
    panelRef.current?.focus({ preventScroll: true });
  }, [place.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const covered = content === undefined || expanded ? 0 : heights.half;
  useEffect(() => onCoveredChange(covered), [covered, onCoveredChange]);
  useEffect(() => () => onCoveredChange(0), [onCoveredChange]);

  // 指の操作。スクロールを止めるために passive: false で受ける
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    let g: Gesture | undefined;

    const start = (e: TouchEvent) => {
      const t = e.touches[0];
      if (e.touches.length !== 1 || !t) {
        g = undefined;
        return;
      }
      const { expanded: ex, heights: h } = latest.current;
      const body = bodyRef.current;
      const h0 = ex ? h.full : h.half;
      g = {
        x0: t.clientX,
        y0: t.clientY,
        h0,
        inBody: body !== null && e.target instanceof Node && body.contains(e.target),
        mode: 'undecided',
        height: h0,
        lastY: t.clientY,
        lastT: performance.now(),
        velocity: 0,
      };
    };

    const move = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!g || !t) return;
      if (g.mode === 'undecided') {
        const dx = t.clientX - g.x0;
        const dy = t.clientY - g.y0;
        if (Math.abs(dx) + Math.abs(dy) < DECIDE) return;
        const vertical = Math.abs(dy) > Math.abs(dx);
        const atTop = (bodyRef.current?.scrollTop ?? 0) <= 0;
        // 広げきった中身は、先頭で下に引いたときだけパネルを動かし、それ以外はふつうにスクロールさせる
        const drag = vertical && (!latest.current.expanded || !g.inBody || (atTop && dy > 0));
        g.mode = drag ? 'drag' : 'native';
        g.y0 = t.clientY;
        g.lastY = t.clientY;
        g.lastT = performance.now();
      }
      if (g.mode !== 'drag') return;
      if (e.cancelable) e.preventDefault();
      g.height = Math.min(Math.max(g.h0 - (t.clientY - g.y0), 0), latest.current.heights.full);
      const dt = performance.now() - g.lastT;
      if (dt > 0) g.velocity = 0.8 * ((g.lastY - t.clientY) / dt) + 0.2 * g.velocity;
      g.lastY = t.clientY;
      g.lastT = performance.now();
      setDragHeight(g.height);
    };

    const end = () => {
      if (g?.mode === 'drag') {
        const snap = settle(latest.current.heights, g.height, g.velocity);
        if (snap === 'peek') latest.current.onClose();
        else setExpanded(snap === 'full');
        setDragHeight(undefined);
      }
      g = undefined;
    };

    panel.addEventListener('touchstart', start, { passive: true });
    panel.addEventListener('touchmove', move, { passive: false });
    panel.addEventListener('touchend', end);
    panel.addEventListener('touchcancel', end);
    return () => {
      panel.removeEventListener('touchstart', start);
      panel.removeEventListener('touchmove', move);
      panel.removeEventListener('touchend', end);
      panel.removeEventListener('touchcancel', end);
    };
  }, []);

  const measured = content !== undefined;
  const height = dragHeight ?? (expanded ? heights.full : heights.half);

  return (
    <section
      ref={panelRef}
      tabIndex={-1}
      aria-label={`${place.name}の詳細`}
      // 測り終えるまでは高さを決めず、6 割までに収める
      style={measured ? { height } : undefined}
      className={`absolute inset-x-0 bottom-0 z-[750] flex flex-col bg-white shadow-[0_-2px_12px_rgb(0_0_0/0.18)] outline-none ${
        measured ? '' : 'max-h-[60%]'
      } ${expanded && dragHeight === undefined ? 'rounded-none' : 'rounded-t-16'} ${
        dragHeight === undefined ? 'transition-[height] duration-300 ease-out motion-reduce:transition-none' : ''
      }`}
    >
      <button
        ref={handleRef}
        type='button'
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        aria-label={expanded ? '詳細を縮めて地図を表示' : '詳細を画面いっぱいに広げる'}
        className={`flex w-full shrink-0 justify-center pb-1 pt-2.5 ${focusRing}`}
      >
        <span className='h-1.5 w-10 rounded-full bg-solid-gray-420' />
      </button>
      <div className='absolute right-3 top-3 z-10 flex gap-2'>
        <button
          type='button'
          onClick={share}
          aria-label={`${place.name}を共有`}
          className={iconButton}
        >
          <svg aria-hidden='true' viewBox='0 0 24 24' className='size-6 fill-current'>
            <path d='M16 5 14.6 6.4 13 4.8V16h-2V4.8L9.4 6.4 8 5l4-4zm6 5v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2h3v2H4v11h16V10h-3V8h3a2 2 0 0 1 2 2' />
          </svg>
        </button>
        <button
          type='button'
          onClick={onClose}
          aria-label='詳細を閉じる'
          className={iconButton}
        >
          <svg aria-hidden='true' viewBox='0 0 24 24' className='size-6 fill-current'>
            <path d='M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4l5.6 5.6L5 17.6 6.4 19l5.6-5.6 5.6 5.6 1.4-1.4-5.6-5.6z' />
          </svg>
        </button>
      </div>
      <p role='status' className='sr-only'>{shareStatus}</p>
      {shareStatus && (
        <p
          aria-hidden='true'
          className='pointer-events-none absolute right-3 top-16 z-10 rounded-6 bg-solid-gray-900 px-3 py-1 text-dns-14N-130 text-white'
        >
          {shareStatus}
        </p>
      )}
      {
        /* 半分のときは中身をスクロールさせず、指の動きはパネルの上げ下げに使う。
          コメントを書き始めたら、キーボードに入力欄が隠れないよう画面いっぱいに広げる */
      }
      <div
        ref={bodyRef}
        onFocus={(e) => {
          if (e.target instanceof HTMLTextAreaElement) setExpanded(true);
        }}
        className={`place-sheet-body min-h-0 flex-1 overscroll-contain px-5 pb-5 pt-1 ${
          expanded ? 'overflow-y-auto' : 'touch-none overflow-y-hidden'
        }`}
      />
    </section>
  );
};
