import { type ReactNode, useEffect, useMemo, useState } from 'react';

import { decompose, type PieceKey } from './decompose';

interface QuineWalkthroughProps {
  /** 記事の Quine のソースコード。 */
  code: string;
}

const intervalMs = 2200;

// 断片ごとの色。Tailwind がクラスを拾えるように、文字列をそのまま書く。
const pieceClass: Record<PieceKey, string> = {
  A: 'bg-[#388bfd33] text-[#79c0ff]',
  B: 'bg-[#a371f733] text-[#d2a8ff]',
  C: 'bg-[#2ea04333] text-[#7ee787]',
  D: 'bg-[#db6d2855] text-[#ffa657]',
  S: 'bg-[#bb800933] text-[#e3b341]',
};
const markerClass = 'bg-[#f8514940] text-[#ff7b72]';
const fade = 'transition-opacity duration-500 motion-reduce:transition-none';

function Mono({ children }: { children: ReactNode }) {
  return <span className='font-mono text-[#e6edf3]'>{children}</span>;
}

function Row({ label, visible, children }: { label: ReactNode; visible: boolean; children: ReactNode }) {
  return (
    <div className={`${fade} ${visible ? 'opacity-100' : 'opacity-0'}`} aria-hidden={!visible}>
      <div className='mb-1 text-xs text-[#8b949e]'>{label}</div>
      <div className='font-mono text-sm text-[#c9d1d9] whitespace-pre-wrap break-all'>{children}</div>
    </div>
  );
}

const captions: ReactNode[] = [
  <>
    <Mono>Q</Mono> の定義です。評価は、先頭のタプルと <Mono>[infer D extends string,infer S extends string]</Mono>{' '}
    の照合から始まります。
  </>,
  <>
    タプルの前の要素が <Mono>D</Mono> に、後ろの要素が <Mono>S</Mono> になります。
  </>,
  <>
    <Mono>S</Mono> を、最初の <Mono>#</Mono> と、その後の最初の <Mono>@</Mono> の位置で、<Mono>A</Mono>、<Mono>
      B
    </Mono>、<Mono>C</Mono> に分割します。
  </>,
  <>
    分割した結果を <Mono>{'`${A}${D}${B}${D}${S}${D}${C}`'}</Mono> の順に連結します。最初は <Mono>A</Mono> です。
  </>,
  <>
    <Mono>#</Mono> があった位置に、<Mono>D</Mono>、つまり二重引用符が挿入されます。
  </>,
  <>
    続いて <Mono>B</Mono> です。
  </>,
  <>
    <Mono>@</Mono> があった位置には、二重引用符で囲んだ <Mono>S</Mono> が挿入されます。最初に、開きの二重引用符です。
  </>,
  <>
    <Mono>S</Mono> の全体です。<Mono>S</Mono> の中の <Mono>#</Mono> と <Mono>@</Mono> は、記号のまま残ります。
  </>,
  <>閉じの二重引用符です。</>,
  <>
    最後に <Mono>C</Mono> です。
  </>,
  <>連結した結果は、ソースコードと一致します。</>,
];

const lastStep = captions.length - 1;
/** 連結を始める手順。この手順で 1 つ目の断片を置く。 */
const joinStart = 3;

export function QuineWalkthrough({ code }: QuineWalkthroughProps) {
  const parts = useMemo(() => decompose(code), [code]);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);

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

  if (parts === null) {
    return null;
  }

  const placed = Math.max(0, Math.min(step - joinStart + 1, parts.pieces.length));
  const finished = step === lastStep;
  const matches = parts.pieces.map((piece) => piece.text).join('') === code;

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
    'px-3 py-1 text-xs font-medium rounded-md border border-[#30363d] text-[#c9d1d9] hover:bg-[#21262d] disabled:opacity-40 disabled:cursor-not-allowed transition-colors';

  return (
    <div className='my-4 rounded-2xl overflow-hidden border border-[#30363d]'>
      <div className='bg-[#161b22] px-4 py-2 text-xs text-[#8b949e] border-b border-[#30363d] flex items-center justify-between gap-4'>
        <span>評価の流れ</span>
        <span className='text-[#6e7681] shrink-0'>
          {step + 1} / {captions.length}
        </span>
      </div>

      <div className='bg-[#0d1117] px-4 py-4 flex flex-col gap-4'>
        <div
          className='min-h-[6.5em] sm:min-h-[3.3em] text-sm leading-relaxed text-[#c9d1d9]'
          aria-live={playing ? 'off' : 'polite'}
        >
          {captions[step]}
        </div>

        <Row label='ソースコード' visible>
          {finished
            ? parts.pieces.map((piece, index) => <span key={index} className={pieceClass[piece.key]}>{piece.text}
            </span>)
            : (
              <>
                {parts.head}
                <span className={step >= 1 ? pieceClass.D : undefined}>{parts.d}</span>
                {parts.between}
                <span className={step >= 1 ? pieceClass.S : undefined}>{parts.s}</span>
                {parts.tail}
              </>
            )}
        </Row>

        <Row label={<Mono>D</Mono>} visible={step >= 1}>
          <span className={pieceClass.D}>{parts.d}</span>
        </Row>

        <Row label={<Mono>S</Mono>} visible={step >= 1}>
          {step >= 2
            ? (
              <>
                <span className={pieceClass.A}>{parts.a}</span>
                <span className={markerClass}>#</span>
                <span className={pieceClass.B}>{parts.b}</span>
                <span className={markerClass}>@</span>
                <span className={pieceClass.C}>{parts.c}</span>
              </>
            )
            : <span className={pieceClass.S}>{parts.s}</span>}
        </Row>

        <Row
          label={
            <>
              {parts.pieces.map((piece, index) => (
                <span
                  key={index}
                  className={`font-mono rounded-sm ${index < placed ? pieceClass[piece.key] : 'text-[#6e7681]'} ${
                    index === placed - 1 && !finished ? 'outline outline-1 outline-[#8b949e]' : ''
                  }`}
                >
                  {`\${${piece.key}}`}
                </span>
              ))}
              <span className='ml-2'>の連結</span>
            </>
          }
          visible={step >= joinStart}
        >
          {parts.pieces.map((piece, index) => (
            <span
              key={index}
              className={`${fade} ${pieceClass[piece.key]} ${index < placed ? 'opacity-100' : 'opacity-0'}`}
            >
              {piece.text}
            </span>
          ))}
        </Row>

        <div
          className={`${fade} text-xs ${finished ? 'opacity-100' : 'opacity-0'} ${
            matches ? 'text-[#3fb950]' : 'text-[#f85149]'
          }`}
          aria-hidden={!finished}
        >
          {matches
            ? `ソースコードと一致しています（${code.length}文字）`
            : 'ソースコードと一致していません'}
        </div>
      </div>

      <div className='bg-[#161b22] px-4 py-2 border-t border-[#30363d] flex flex-wrap items-center gap-2'>
        <button type='button' className={buttonClass} onClick={() => move(step - 1)} disabled={step === 0}>
          前へ
        </button>
        <button type='button' className={buttonClass} onClick={togglePlay}>
          {playing ? '一時停止' : finished ? '最初から再生' : '再生'}
        </button>
        <button type='button' className={buttonClass} onClick={() => move(step + 1)} disabled={finished}>
          次へ
        </button>
        <div
          className='ml-auto h-1 w-24 rounded-full bg-[#30363d] overflow-hidden'
          role='progressbar'
          aria-label='評価の流れの進行状況'
          aria-valuemin={1}
          aria-valuemax={captions.length}
          aria-valuenow={step + 1}
        >
          <div
            className='h-full bg-[#1f6feb] transition-[width] duration-300 motion-reduce:transition-none'
            style={{ width: `${((step + 1) / captions.length) * 100}%` }}
          />
        </div>
      </div>
    </div>
  );
}
