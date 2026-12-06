import type { Discount } from './discount.ts';

export type Origin = Discount['origin'];

export const ORIGINS: readonly Readonly<{ id: Origin; label: string; description: string }>[] = [
  {
    id: 'rule',
    label: '公式の制度',
    description: '国立施設や映画館チェーンなどが公式に案内している割引を、施設に当てはめたもの',
  },
  {
    id: 'osm',
    label: 'OpenStreetMap',
    description: 'OpenStreetMap の有志が施設ごとに登録した料金',
  },
  {
    id: 'submission',
    label: '利用者の投稿',
    description: 'このサイトの利用者が投稿したもの。内容は確認していません',
  },
];

export const originLabel = (id: Origin): string => ORIGINS.find((o) => o.id === id)?.label ?? id;
