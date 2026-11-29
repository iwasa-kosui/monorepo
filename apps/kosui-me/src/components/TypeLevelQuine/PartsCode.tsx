import type { Part, Segment } from './segments';

interface PartsCodeProps {
  /** データ部とロジック部に分けたソースコード。 */
  segments: Segment[] | null;
  title?: string;
}

// Tailwind がクラスを拾えるように、文字列をそのまま書く。
const partClass: Record<Part, string> = {
  data: 'bg-[#bb800933] text-[#e3b341]',
  logic: 'bg-[#39c5cf2b] text-[#56d4dd]',
};
const swatchClass: Record<Part, string> = { data: 'bg-[#e3b341]', logic: 'bg-[#56d4dd]' };
const partLabel: Record<Part, string> = { data: 'データ部', logic: 'ロジック部' };
const parts: Part[] = ['data', 'logic'];

/** ソースコードを、データ部とロジック部で色分けして表示する。 */
export function PartsCode({ segments, title }: PartsCodeProps) {
  if (segments === null) {
    return null;
  }
  return (
    <div className='my-4 rounded-2xl overflow-hidden border border-[#30363d]'>
      <div className='bg-[#161b22] px-4 py-2 text-xs text-[#8b949e] border-b border-[#30363d] flex flex-wrap items-center justify-between gap-x-4 gap-y-1'>
        <span>{title ?? 'ソースコード'}</span>
        <span className='flex items-center gap-3'>
          {parts.map((part) => (
            <span key={part} className='flex items-center gap-1.5'>
              <span className={`inline-block h-3 w-3 rounded-sm ${swatchClass[part]}`} aria-hidden='true' />
              <span className={partClass[part].split(' ')[1]}>{partLabel[part]}</span>
            </span>
          ))}
        </span>
      </div>
      <div className='bg-[#0d1117] px-4 py-4 font-mono text-sm text-[#c9d1d9] whitespace-pre-wrap break-all'>
        {segments.map((segment, index) => (
          <span
            key={index}
            className={segment.part === undefined ? undefined : partClass[segment.part]}
            title={segment.part === undefined ? undefined : partLabel[segment.part]}
          >
            {segment.text}
          </span>
        ))}
      </div>
    </div>
  );
}
