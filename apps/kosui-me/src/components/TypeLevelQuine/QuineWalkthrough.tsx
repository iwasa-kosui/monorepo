import { type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { decompose, type Piece } from './decompose';

interface QuineWalkthroughProps {
  /** 記事の Quine のソースコード。 */
  code: string;
}

type Kind = 'literal' | 'D' | 'S';

const intervalMs = 2200;
const flightMs = 520;

/** このアニメーションが説明できる、template literal type の断片の並び。null はそのまま記述された文字列。 */
const expectedKeys = [null, 'D', null, 'D', 'S', 'D', 'S'];
/** 連結を始める手順。この手順で 1 つ目の断片を置く。 */
const joinStart = 2;
const lastStep = joinStart + expectedKeys.length;

// Tailwind がクラスを拾えるように、文字列をそのまま書く。
const kindClass: Record<Kind, string> = {
  literal: 'border-[#388bfd80] bg-[#388bfd26] text-[#79c0ff]',
  D: 'border-[#db6d28b3] bg-[#db6d2840] text-[#ffa657]',
  S: 'border-[#bb8009b3] bg-[#bb800930] text-[#e3b341]',
};
const chipBase = 'inline-block max-w-full rounded-md border px-1.5 py-0.5 align-top font-mono text-[13px] leading-5';
const fade = 'transition-opacity duration-300 motion-reduce:transition-none';

const kindOf = (piece: Piece): Kind => (piece.key === 'D' ? 'D' : piece.key === 'S' ? 'S' : 'literal');

function Mono({ children }: { children: ReactNode }) {
  return <span className='font-mono text-[#e6edf3]'>{children}</span>;
}

const captions: ReactNode[] = [
  <>
    ソースコードを構成要素に分けて表示します。長い <Mono>S</Mono> は畳んでいます。
  </>,
  <>
    データ部のタプルから、<Mono>D</Mono> と <Mono>S</Mono> を取得します。
  </>,
  <>
    テンプレートを先頭から連結します。最初は <Mono>type Q=['</Mono> です。
  </>,
  <>
    <Mono>{'${D}'}</Mono> は二重引用符になります。
  </>,
  <>
    そのまま記述された <Mono>',</Mono> です。
  </>,
  <>
    <Mono>S</Mono> を囲む、開きの二重引用符です。
  </>,
  <>
    1回目の <Mono>S</Mono> です。文字列の中身として使用されます。
  </>,
  <>閉じの二重引用符です。</>,
  <>
    2回目の <Mono>S</Mono> です。<Mono>]</Mono> とロジック部として使用されます。
  </>,
  <>連結した結果は、ソースコードと一致します。</>,
];

/** 断片 1 つ。長い S は、畳んでいる間は先頭だけを表示する。 */
function Chip(
  { piece, expanded, chipRef, className = '' }: {
    piece: Piece;
    expanded: boolean;
    chipRef?: (element: HTMLSpanElement | null) => void;
    className?: string;
  },
) {
  const kind = kindOf(piece);
  if (kind === 'S' && !expanded) {
    return (
      <span ref={chipRef} className={`${chipBase} ${kindClass.S} whitespace-nowrap ${className}`}>
        <span className='mr-1 font-sans text-[11px] font-bold'>S</span>
        <span className='opacity-80'>{piece.text.slice(0, 9)}…</span>
      </span>
    );
  }
  return (
    <span
      ref={chipRef}
      className={`${chipBase} ${kindClass[kind]} ${
        kind === 'S' ? 'whitespace-pre-wrap break-all' : 'whitespace-pre'
      } ${className}`}
    >
      {piece.text}
    </span>
  );
}

function Lane({ label, visible = true, children }: { label: ReactNode; visible?: boolean; children: ReactNode }) {
  return (
    <div className={`${fade} ${visible ? 'opacity-100' : 'opacity-0'}`} aria-hidden={!visible}>
      <div className='mb-1.5 text-[11px] font-medium tracking-wide text-[#8b949e]'>{label}</div>
      {children}
    </div>
  );
}

export function QuineWalkthrough({ code }: QuineWalkthroughProps) {
  const parts = useMemo(() => decompose(code), [code]);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const sourceRefs = useRef<(HTMLElement | null)[]>([]);
  const slotRefs = useRef<(HTMLElement | null)[]>([]);
  const resultRefs = useRef<(HTMLElement | null)[]>([]);
  const dValueRef = useRef<HTMLElement | null>(null);
  const sValueRef = useRef<HTMLElement | null>(null);
  const previousStepRef = useRef(0);

  // 動きを減らす設定の環境では、自動で再生しない。
  useEffect(() => {
    if (typeof window.matchMedia !== 'function' || !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPlaying(true);
    }
  }, []);

  useEffect(() => {
    if (!playing) {
      return;
    }
    if (step >= lastStep) {
      setPlaying(false);
      return;
    }
    const timer = setTimeout(() => setStep((current) => Math.min(current + 1, lastStep)), intervalMs);
    return () => clearTimeout(timer);
  }, [playing, step]);

  // 1 つ先の手順へ進んだときだけ、値が移る動きを付ける。
  useLayoutEffect(() => {
    const previous = previousStepRef.current;
    previousStepRef.current = step;
    const root = rootRef.current;
    if (
      root === null
      || step !== previous + 1
      || typeof root.animate !== 'function'
      || (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    ) {
      return;
    }

    const cleanups: (() => void)[] = [];
    const pulse = (element: HTMLElement, delay = 0): void => {
      const animation = element.animate(
        [{ filter: 'brightness(1.9)', transform: 'scale(1.08)' }, { filter: 'brightness(1)', transform: 'scale(1)' }],
        { duration: 420, delay, easing: 'ease-out' },
      );
      cleanups.push(() => animation.cancel());
    };
    // origin の位置から target の位置へ、target と同じ見た目の複製を移動させる。
    const fly = (origin: HTMLElement | null | undefined, target: HTMLElement | null | undefined): void => {
      if (!origin || !target) {
        return;
      }
      const rootRect = root.getBoundingClientRect();
      const from = origin.getBoundingClientRect();
      const to = target.getBoundingClientRect();
      const ghost = target.cloneNode(true) as HTMLElement;
      ghost.setAttribute('aria-hidden', 'true');
      Object.assign(ghost.style, {
        position: 'absolute',
        left: `${to.left - rootRect.left}px`,
        top: `${to.top - rootRect.top}px`,
        width: `${to.width}px`,
        margin: '0',
        opacity: '1',
        pointerEvents: 'none',
        zIndex: '10',
        boxShadow: '0 4px 16px rgba(0, 0, 0, 0.5)',
      });
      root.append(ghost);
      target.style.visibility = 'hidden';
      pulse(origin);
      const animation = ghost.animate(
        [
          { transform: `translate(${from.left - to.left}px, ${from.top - to.top}px)`, opacity: 0.4 },
          { transform: 'translate(0, 0)', opacity: 1 },
        ],
        { duration: flightMs, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
      );
      const land = (): void => {
        ghost.remove();
        target.style.visibility = '';
      };
      animation.addEventListener('finish', () => {
        land();
        pulse(target);
      });
      cleanups.push(() => {
        animation.cancel();
        land();
      });
    };

    if (step === 1) {
      fly(sourceRefs.current[1], dValueRef.current);
      fly(sourceRefs.current[4], sValueRef.current);
    } else if (step >= joinStart && step < lastStep) {
      const index = step - joinStart;
      const key = expectedKeys[index];
      fly(
        key === 'D' ? dValueRef.current : key === 'S' ? sValueRef.current : slotRefs.current[index],
        resultRefs.current[index],
      );
    } else if (step === lastStep) {
      // 評価結果とソースコードを、同じ位置どうしで順に光らせる。
      expectedKeys.forEach((_, index) => {
        for (const element of [sourceRefs.current[index], resultRefs.current[index]]) {
          if (element) {
            pulse(element, index * 110);
          }
        }
      });
    }
    return () => {
      for (const cleanup of cleanups) {
        cleanup();
      }
    };
  }, [step]);

  if (
    parts === null
    || parts.elements.length !== 2
    || parts.pieces.length !== expectedKeys.length
    || !parts.pieces.every((piece, index) => piece.key === expectedKeys[index])
  ) {
    return null;
  }
  const d: Piece = { key: 'D', text: parts.bindings.D ?? '' };
  const s: Piece = { key: 'S', text: parts.bindings.S ?? '' };

  const placed = Math.max(0, Math.min(step - joinStart + 1, parts.pieces.length));
  const finished = step === lastStep;
  const matches = parts.output === code;

  const move = (next: number) => {
    setPlaying(false);
    setStep(Math.max(0, Math.min(next, lastStep)));
  };
  const togglePlay = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (finished) {
      setStep(0);
    }
    setPlaying(true);
  };

  const buttonClass =
    'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#30363d] text-[#c9d1d9] hover:bg-[#21262d] disabled:opacity-40 disabled:cursor-not-allowed transition-colors';
  const laneBox = 'flex flex-wrap items-start gap-1';

  return (
    <div ref={rootRef} className='relative my-4 rounded-2xl overflow-hidden border border-[#30363d]'>
      <div className='bg-[#161b22] px-4 py-2 text-xs text-[#8b949e] border-b border-[#30363d] flex items-center justify-between gap-4'>
        <span>評価の流れ</span>
        <button
          type='button'
          className='shrink-0 rounded-md border border-[#30363d] px-2 py-0.5 text-[11px] text-[#c9d1d9] hover:bg-[#21262d] transition-colors'
          aria-pressed={expanded}
          onClick={() => setExpanded((current) => !current)}
        >
          {expanded ? 'S を畳む' : 'S を全文で表示'}
        </button>
      </div>

      <div className='bg-[#0d1117] px-4 py-4 flex flex-col gap-4'>
        <div className='flex items-start gap-2 min-h-[2.9rem]'>
          <span className='mt-0.5 shrink-0 rounded-full bg-[#1f6feb] px-2 py-0.5 text-[11px] font-bold tabular-nums text-white'>
            {step + 1}/{captions.length}
          </span>
          <div className='text-sm leading-snug text-[#c9d1d9]' aria-live={playing ? 'off' : 'polite'}>
            {captions[step]}
          </div>
        </div>

        <Lane label='ソースコード'>
          <div className={laneBox}>
            {parts.pieces.map((piece, index) => (
              <Chip
                key={index}
                piece={piece}
                expanded={expanded}
                chipRef={(element) => {
                  sourceRefs.current[index] = element;
                }}
                className={step === 1 && (index === 1 || index === 4) ? 'ring-2 ring-[#e6edf3]' : ''}
              />
            ))}
          </div>
        </Lane>

        <Lane label='タプルから取得した値' visible={step >= 1}>
          <div className='flex items-stretch gap-2'>
            <div className='shrink-0 rounded-lg border border-[#30363d] bg-[#161b22] px-2.5 py-1.5'>
              <div className='mb-1 font-mono text-[11px] text-[#8b949e]'>D</div>
              <Chip
                piece={d}
                expanded={expanded}
                chipRef={(element) => {
                  dValueRef.current = element;
                }}
              />
            </div>
            <div className='min-w-0 flex-1 rounded-lg border border-[#30363d] bg-[#161b22] px-2.5 py-1.5'>
              <div className='mb-1 font-mono text-[11px] text-[#8b949e]'>S</div>
              <span
                ref={(element) => {
                  sValueRef.current = element;
                }}
                className={`${chipBase} ${kindClass.S} ${
                  expanded ? 'whitespace-pre-wrap break-all' : 'block truncate whitespace-pre'
                }`}
              >
                {s.text}
              </span>
            </div>
          </div>
        </Lane>

        <Lane label='ロジック部のテンプレート' visible={step >= joinStart}>
          <div className={laneBox}>
            {parts.pieces.map((piece, index) => (
              <span
                key={index}
                ref={(element) => {
                  slotRefs.current[index] = element;
                }}
                className={`${chipBase} whitespace-pre ${fade} ${
                  index < placed ? kindClass[kindOf(piece)] : 'border-[#30363d] bg-transparent text-[#6e7681]'
                } ${index === placed - 1 && !finished ? 'ring-2 ring-[#e6edf3]' : ''}`}
              >
                {piece.key === null ? piece.text : `\${${piece.key}}`}
              </span>
            ))}
          </div>
        </Lane>

        <Lane label='評価結果' visible={step >= joinStart}>
          <div className={laneBox}>
            {parts.pieces.map((piece, index) => (
              <Chip
                key={index}
                piece={piece}
                expanded={expanded}
                chipRef={(element) => {
                  resultRefs.current[index] = element;
                }}
                className={index < placed ? '' : 'invisible'}
              />
            ))}
          </div>
        </Lane>

        <div
          className={`${fade} flex items-center gap-1.5 text-xs font-medium ${finished ? 'opacity-100' : 'opacity-0'} ${
            matches ? 'text-[#3fb950]' : 'text-[#f85149]'
          }`}
          aria-hidden={!finished}
        >
          {matches && (
            <svg width='14' height='14' viewBox='0 0 16 16' fill='currentColor' aria-hidden='true'>
              <path d='M13.78 4.22a.75.75 0 0 1 0 1.06l-7.25 7.25a.75.75 0 0 1-1.06 0L2.22 9.28a.75.75 0 1 1 1.06-1.06L6 10.94l6.72-6.72a.75.75 0 0 1 1.06 0Z' />
            </svg>
          )}
          {matches ? `ソースコードと一致しています（${code.length}文字）` : 'ソースコードと一致していません'}
        </div>
      </div>

      <div className='bg-[#161b22] px-4 py-2.5 border-t border-[#30363d] flex flex-col gap-2.5'>
        <div className='flex gap-1' role='group' aria-label='手順'>
          {captions.map((_, index) => (
            <button
              key={index}
              type='button'
              aria-label={`手順 ${index + 1}`}
              aria-current={index === step ? 'step' : undefined}
              onClick={() => move(index)}
              className='group h-4 flex-1 flex items-center'
            >
              <span
                className={`block h-1 w-full rounded-full transition-colors ${
                  index === step
                    ? 'bg-[#1f6feb]'
                    : index < step
                    ? 'bg-[#1f6feb66]'
                    : 'bg-[#30363d] group-hover:bg-[#484f58]'
                }`}
              />
            </button>
          ))}
        </div>
        <div className='flex items-center gap-2'>
          <button type='button' className={buttonClass} onClick={() => move(step - 1)} disabled={step === 0}>
            前へ
          </button>
          <button type='button' className={buttonClass} onClick={togglePlay}>
            <svg width='10' height='10' viewBox='0 0 10 10' fill='currentColor' aria-hidden='true'>
              {playing ? <path d='M1 0h3v10H1zM6 0h3v10H6z' /> : <path d='M1 0l9 5-9 5z' />}
            </svg>
            {playing ? '一時停止' : finished ? '最初から再生' : '再生'}
          </button>
          <button type='button' className={buttonClass} onClick={() => move(step + 1)} disabled={finished}>
            次へ
          </button>
        </div>
      </div>
    </div>
  );
}
