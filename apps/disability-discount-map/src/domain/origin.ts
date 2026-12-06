import type { Discount } from './discount.ts';

export type Origin = Discount['origin'];

export const ORIGINS: readonly Readonly<{ id: Origin; label: string; short: string; description: string }>[] = [
  {
    id: 'osm',
    label: 'OSM の登録情報',
    short: 'OSM',
    description: 'OpenStreetMap で施設ごとに登録された料金',
  },
  {
    id: 'rule',
    label: '制度・チェーン共通',
    short: '制度',
    description: '国立施設や映画館チェーンなどの公式の割引ルールを当てはめたもの',
  },
  {
    id: 'submission',
    label: '利用者の投稿',
    short: '投稿・未確認',
    description: 'このサイトの利用者が投稿したもの。内容は確認していません',
  },
];
