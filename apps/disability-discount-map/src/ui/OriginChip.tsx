import { type Origin, originLabel } from '../domain/origin.ts';

const STYLE: Readonly<Record<Origin, string>> = {
  rule: 'border-blue-700 bg-blue-50 text-blue-800',
  osm: 'border-solid-gray-700 bg-solid-gray-50 text-solid-gray-800',
  submission: 'border-yellow-1000 bg-yellow-50 text-yellow-1100 border-dashed',
};

/** DADS のチップラベル（filled-1）で情報源を示す */
export const OriginChip = ({ origin }: Readonly<{ origin: Origin }>) => (
  <span className={`inline-flex items-center rounded-4 border px-1.5 py-0.5 text-dns-14N-120 ${STYLE[origin]}`}>
    {originLabel(origin)}
    {origin === 'submission' && '・未確認'}
  </span>
);
