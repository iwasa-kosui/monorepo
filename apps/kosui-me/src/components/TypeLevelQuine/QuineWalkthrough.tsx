import { type ReactNode, useEffect, useMemo, useState } from 'react';

import { decompose } from './decompose';

interface QuineWalkthroughProps {
  /** 記事の Quine のソースコード。 */
  code: string;
}

const intervalMs = 2200;

// 断片ごとの色。Tailwind がクラスを拾えるように、文字列をそのまま書く。
const dClass = 'bg-[#db6d2855] text-[#ffa657]';
const sClass = 'bg-[#bb800933] text-[#e3b341]';
const literalClass = 'bg-[#388bfd33] text-[#79c0ff]';
const classOf = (key: string | null): string => (key === 'D' ? dClass : key === 'S' ? sClass : literalClass);
const fade = 'transition-opacity duration-500 motion-reduce:transition-none';

/** このアニメーションが説明できる、template literal type の断片の並び。null はそのまま記述された文字列。 */
const expectedKeys = [null, 'D', null, 'D', 'S', 'D', 'S'];

/** 連結を始める手順。この手順で 1 つ目の断片を置く。 */
const joinStart = 2;
const lastStep = joinStart + expectedKeys.length;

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

  const [dElement, sElement] = parts?.elements ?? [];
  if (
    parts === null
    || parts.elements.length !== 2
    || dElement === undefined
    || sElement === undefined
    || parts.pieces.length !== expectedKeys.length
    || !parts.pieces.every((piece, index) => piece.key === expectedKeys[index])
  ) {
    return null;
  }
  const [head, , between] = parts.pieces;

  const captions: ReactNode[] = [
    <>
      <Mono>Q</Mono> の定義です。評価は、先頭のタプルと <Mono>{'[`${infer D}`,`${infer S}`]'}</Mono>{' '}
      の照合から始まります。
    </>,
    <>
      タプルの前の要素が <Mono>D</Mono> に、後ろの要素が <Mono>S</Mono> になります。
    </>,
    <>
      ロジック部のtemplate literal typeを、先頭から順に連結します。最初は、そのまま記述された <Mono>{head?.text}</Mono>
      {' '}
      です。
    </>,
    <>
      <Mono>D</Mono>、つまり二重引用符です。
    </>,
    <>
      そのまま記述された <Mono>{between?.text}</Mono> です。
    </>,
    <>
      <Mono>S</Mono> を囲む、開きの二重引用符です。
    </>,
    <>
      <Mono>S</Mono> です。ここまでで、データ部の後ろの要素の中身までが再現されます。
    </>,
    <>閉じの二重引用符です。</>,
    <>
      もう一度 <Mono>S</Mono> です。タプルを閉じる <Mono>]</Mono> と、ロジック部が再現されます。
    </>,
    <>連結した結果は、ソースコードと一致します。</>,
  ];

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
            ? parts.pieces.map((piece, index) => <span key={index} className={classOf(piece.key)}>{piece.text}</span>)
            : (
              <>
                {code.slice(0, dElement.start)}
                <span className={step >= 1 ? dClass : undefined}>{dElement.value}</span>
                {code.slice(dElement.end, sElement.start)}
                <span className={step >= 1 ? sClass : undefined}>{sElement.value}</span>
                {code.slice(sElement.end)}
              </>
            )}
        </Row>

        <Row label={<Mono>D</Mono>} visible={step >= 1}>
          <span className={dClass}>{dElement.value}</span>
        </Row>

        <Row label={<Mono>S</Mono>} visible={step >= 1}>
          <span className={sClass}>{sElement.value}</span>
        </Row>

        <Row
          label={
            <>
              {parts.pieces.map((piece, index) => (
                <span
                  key={index}
                  className={`font-mono rounded-sm ${index < placed ? classOf(piece.key) : 'text-[#6e7681]'} ${
                    index === placed - 1 && !finished ? 'outline outline-1 outline-[#8b949e]' : ''
                  }`}
                >
                  {piece.key === null ? piece.text : `\${${piece.key}}`}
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
              className={`${fade} ${classOf(piece.key)} ${index < placed ? 'opacity-100' : 'opacity-0'}`}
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
