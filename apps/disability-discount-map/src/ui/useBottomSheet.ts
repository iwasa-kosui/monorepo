import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';

import { settle, type Snap, snapHeights, splitDrag } from './sheet.ts';

/** Tailwind の md（48rem）より狭いとき true */
export const useIsNarrow = (): boolean => {
  const query = '(max-width: 47.98rem)';
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(query);
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
};

/** 縦か横か決めるまでに待つ指の移動量（px） */
const DECIDE = 6;

/** 指を離したあと一覧を惰性で送るとき、1 ミリ秒ごとに残す速さの割合 */
const FRICTION = 0.997;

type Gesture = {
  x0: number;
  y0: number;
  h0: number;
  inScroller: boolean;
  mode: 'undecided' | 'drag' | 'native';
  height: number;
  /** シートを動かし始めたときの一覧のスクロール量 */
  scroll0: number;
  /** 広げきったあと、指で一覧をスクロールさせたか */
  scrolled: boolean;
  lastY: number;
  lastT: number;
  velocity: number;
};

/**
 * スマホのボトムシート。シートを指で引き上げ・引き下げすると地図と一覧の見える量が変わる。
 * 一覧（scroller）は、いちばん広げたときだけ中身をスクロールでき、先頭で下に引くとシートが下がる。
 */
/**
 * @param topInset 入れ物の上端から、地図の上に浮かぶ検索バーの下までの高さ。広げきってもここまでは覆わない
 */
export const useBottomSheet = (enabled: boolean, topInset: number) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLElement>(null);
  const peekRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLUListElement>(null);
  const [snap, setSnap] = useState<Snap>('half');
  const [container, setContainer] = useState(0);
  const [peek, setPeek] = useState(0);
  const [dragHeight, setDragHeight] = useState<number | undefined>(undefined);
  const heights = snapHeights(container - topInset, peek);

  const latest = useRef({ snap, heights });
  latest.current = { snap, heights };

  // 入れ物の高さと、peek で見せる高さ（シートの上端から peekRef の下端まで）を測る
  useLayoutEffect(() => {
    if (!enabled) return;
    const measure = () => {
      const c = containerRef.current;
      const s = sheetRef.current;
      const p = peekRef.current;
      if (!c || !s || !p) return;
      setContainer(c.clientHeight);
      setPeek(Math.ceil(p.getBoundingClientRect().bottom - s.getBoundingClientRect().top) + 12);
    };
    measure();
    const observer = new ResizeObserver(measure);
    if (containerRef.current) observer.observe(containerRef.current);
    if (peekRef.current) observer.observe(peekRef.current);
    return () => observer.disconnect();
  }, [enabled]);

  // 入れ物ははみ出しを隠しているだけでスクロールさせない。画面の外の要素にフォーカスが移ると、
  // ブラウザが入れ物ごとずらして地図と検索バーが上に消えるので、すぐ戻す
  useEffect(() => {
    const c = containerRef.current;
    if (!enabled || !c) return;
    const pin = () => {
      if (c.scrollTop !== 0 || c.scrollLeft !== 0) c.scrollTo(0, 0);
    };
    c.addEventListener('scroll', pin);
    return () => c.removeEventListener('scroll', pin);
  }, [enabled]);

  // 指の操作。スクロールを止めるために passive: false で受ける
  useEffect(() => {
    const sheet = sheetRef.current;
    if (!enabled || !sheet) return;
    let g: Gesture | undefined;
    let glide = 0;
    const stopGlide = () => {
      cancelAnimationFrame(glide);
      glide = 0;
    };
    // 指を離したあとも、払った勢いで一覧を少し送る（ブラウザのスクロールの惰性の代わり）
    const startGlide = (scroller: HTMLElement, velocity: number) => {
      let v = velocity;
      let last = performance.now();
      const step = (now: number) => {
        const dt = now - last;
        last = now;
        const before = scroller.scrollTop;
        scroller.scrollTop = before + v * dt;
        v *= FRICTION ** dt;
        glide = Math.abs(v) > 0.02 && scroller.scrollTop !== before ? requestAnimationFrame(step) : 0;
      };
      glide = requestAnimationFrame(step);
    };

    const start = (e: TouchEvent) => {
      stopGlide();
      const t = e.touches[0];
      if (e.touches.length !== 1 || !t) {
        g = undefined;
        return;
      }
      const { snap: s, heights: h } = latest.current;
      const scroller = scrollerRef.current;
      g = {
        x0: t.clientX,
        y0: t.clientY,
        h0: h[s],
        inScroller: scroller !== null && e.target instanceof Node && scroller.contains(e.target),
        mode: 'undecided',
        height: h[s],
        scroll0: scroller?.scrollTop ?? 0,
        scrolled: false,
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
        const atTop = (scrollerRef.current?.scrollTop ?? 0) <= 0;
        // 広げきった一覧の中は、先頭で下に引いたときだけシートを動かし、それ以外はふつうにスクロールさせる
        const drag = vertical && (latest.current.snap !== 'full' || !g.inScroller || (atTop && dy > 0));
        g.mode = drag ? 'drag' : 'native';
        g.scroll0 = scrollerRef.current?.scrollTop ?? 0;
        g.y0 = t.clientY;
        g.lastY = t.clientY;
        g.lastT = performance.now();
      }
      if (g.mode !== 'drag') return;
      if (e.cancelable) e.preventDefault();
      const { height, scroll } = splitDrag(latest.current.heights, g.h0 - (t.clientY - g.y0), g.scroll0);
      g.height = height;
      // 一覧の中から引き上げてシートを広げきったら、そのまま一覧をスクロールさせる。
      // ここで止めると、指を離すまで一覧もシートも動かなくなる
      const scroller = scrollerRef.current;
      if (g.inScroller && scroller) {
        scroller.scrollTop = scroll;
        g.scrolled = scroller.scrollTop !== g.scroll0;
      }
      const dt = performance.now() - g.lastT;
      if (dt > 0) g.velocity = 0.8 * ((g.lastY - t.clientY) / dt) + 0.2 * g.velocity;
      g.lastY = t.clientY;
      g.lastT = performance.now();
      setDragHeight(g.height);
    };

    const end = () => {
      if (g?.mode === 'drag') {
        // 一覧をスクロールさせていたら、シートは広げきったまま、払った勢いで一覧を送る
        const scroller = scrollerRef.current;
        if (g.scrolled && scroller) {
          setSnap('full');
          if (g.velocity > 0) startGlide(scroller, g.velocity);
        } else {
          setSnap(settle(latest.current.heights, g.height, g.velocity));
        }
        setDragHeight(undefined);
      }
      g = undefined;
    };

    sheet.addEventListener('touchstart', start, { passive: true });
    sheet.addEventListener('touchmove', move, { passive: false });
    sheet.addEventListener('touchend', end);
    sheet.addEventListener('touchcancel', end);
    return () => {
      stopGlide();
      sheet.removeEventListener('touchstart', start);
      sheet.removeEventListener('touchmove', move);
      sheet.removeEventListener('touchend', end);
      sheet.removeEventListener('touchcancel', end);
    };
  }, [enabled]);

  const visible = dragHeight ?? heights[snap];
  return {
    snap,
    setSnap,
    dragging: dragHeight !== undefined,
    /** 地図のうちシートに隠れている高さ（px）。狭い画面でなければ 0 */
    coveredHeight: enabled && snap !== 'full' ? heights[snap] : 0,
    container,
    sheetStyle: enabled ? { height: heights.full, transform: `translateY(${container - visible}px)` } : undefined,
    refs: { containerRef, sheetRef, peekRef, scrollerRef },
  };
};

/**
 * 地図の上に重ねた部品の下端（offsetParent の上端から、px）。部品が無ければ 0。
 * @param layout 部品の置き方が変わったら（スマホと PC の切り替えなど）測り直すための値
 */
export const useOverlayBottom = <T extends HTMLElement>(layout: unknown) => {
  const ref = useRef<T>(null);
  const [bottom, setBottom] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) {
      setBottom(0);
      return;
    }
    const measure = () => setBottom(el.offsetTop + el.offsetHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [layout]);
  return [ref, bottom] as const;
};
