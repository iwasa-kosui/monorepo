import { relaySegments } from './relay';

export interface RelayStage {
  /** この段階で使用する、型の機能の名前。 */
  label: string;
  /** この段階が、値をどのように取得するかの説明。 */
  description: string;
  /** 次のプログラムを得る操作。「評価」「実行」など。 */
  action: string;
  code: string;
}

interface RelayFigureProps {
  title: string;
  /** 評価の順に並べたプログラム。最後のプログラムを評価すると、最初のプログラムに戻る。 */
  stages: RelayStage[];
}

// Tailwind がクラスを拾えるように、文字列をそのまま書く。
const pillClass: Record<string, string> = {
  S1: 'border-[#388bfd80] bg-[#388bfd26] text-[#79c0ff]',
  S2: 'border-[#a371f780] bg-[#a371f726] text-[#d2a8ff]',
  S3: 'border-[#2ea04380] bg-[#2ea04326] text-[#7ee787]',
  S4: 'border-[#db61a280] bg-[#db61a226] text-[#f778ba]',
};
const tintClass: Record<string, string> = {
  S1: 'bg-[#388bfd26] text-[#79c0ff]',
  S2: 'bg-[#a371f726] text-[#d2a8ff]',
  S3: 'bg-[#2ea04326] text-[#7ee787]',
  S4: 'bg-[#db61a226] text-[#f778ba]',
};
const pill = 'inline-block rounded-md border px-1.5 font-sans text-[11px] font-bold leading-5 align-baseline';

/** リレーするプログラムを、同じデータと、次のプログラムを組み立てる部分を畳んだ形で並べて表示する。 */
export function RelayFigure({ title, stages }: RelayFigureProps) {
  const parsed = stages.map((stage) => ({ ...stage, segments: relaySegments(stage.code) }));
  if (parsed.some((stage) => stage.segments === null)) {
    return null;
  }
  const next = (index: number): number => ((index + 1) % parsed.length) + 1;
  return (
    <div className='my-4 rounded-2xl overflow-hidden border border-[#30363d]'>
      <div className='bg-[#161b22] px-4 py-2 text-xs text-[#8b949e] border-b border-[#30363d] flex flex-wrap items-center justify-between gap-x-4 gap-y-1'>
        <span>{title}</span>
        <span className='flex items-center gap-1.5'>
          {parsed.map((_, index) => (
            <span key={index} className={`${pill} ${pillClass[`S${index + 1}`]}`}>S{index + 1}</span>
          ))}
          <span>文字列にしたロジック部</span>
        </span>
      </div>
      <div role='list' className='bg-[#0d1117] p-4 flex flex-col gap-3'>
        {parsed.map((stage, index) => (
          <div key={index} role='listitem'>
            <div className='mb-1 flex items-center gap-2'>
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                  tintClass[`S${index + 1}`]
                }`}
              >
                {index + 1}
              </span>
              <span className='text-sm font-bold text-[#e6edf3]'>{stage.label}</span>
              <span className='text-[11px] tabular-nums text-[#8b949e]'>{stage.code.length}バイト</span>
            </div>
            <div className='mb-2 text-xs leading-relaxed text-[#8b949e]'>{stage.description}</div>
            <div className='rounded-lg border border-[#30363d] bg-[#161b22] px-3 py-2 font-mono text-[13px] leading-6 text-[#c9d1d9] whitespace-pre-wrap break-all'>
              {stage.segments?.map((segment, segmentIndex) => {
                if (segment.kind === 'text') {
                  return <span key={segmentIndex}>{segment.text}</span>;
                }
                if (segment.kind === 'data') {
                  return (
                    <span key={segmentIndex} className={`${pill} ${pillClass[segment.key]}`}>
                      {segment.key}
                    </span>
                  );
                }
                if (segment.kind === 'template') {
                  return (
                    <span
                      key={segmentIndex}
                      className='inline-block rounded-md border border-dashed border-[#6e7681] px-1.5 font-sans text-[11px] leading-5 text-[#8b949e] align-baseline'
                    >
                      {next(index)} を組み立てる
                    </span>
                  );
                }
                return (
                  <span key={segmentIndex} className={`rounded-sm ${tintClass[segment.key]}`}>
                    {segment.text}
                  </span>
                );
              })}
            </div>
            <div className='mt-3 flex items-center justify-center gap-1.5 text-[11px] text-[#8b949e]'>
              <svg width='12' height='12' viewBox='0 0 16 16' fill='currentColor' aria-hidden='true'>
                {index === parsed.length - 1
                  ? (
                    <path d='M8 2.5a5.5 5.5 0 1 0 5.3 7h-1.6A4 4 0 1 1 8 4c1.1 0 2.1.45 2.8 1.2L8.5 7.5H14v-5.5l-2.1 2.1A5.5 5.5 0 0 0 8 2.5Z' />
                  )
                  : <path d='M8.75 2v9.2l3.2-3.2 1.05 1.05L8 14 3 9.05 4.05 8l3.2 3.2V2h1.5Z' />}
              </svg>
              {index === parsed.length - 1
                ? `${stage.action}すると、1 に戻る`
                : `${stage.action}すると、${index + 2} になる`}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
