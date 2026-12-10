/**
 * 実在する「カ」で始まる社名を、スロットのリール用に前半と後半に分けたもの。
 * 社名と事業内容は公開情報をもとにした概要で、最新の正式名称は各社の公式サイトで確認すること。
 */
export const FRONTS = [
  'カケ',
  'カオ',
  'カミ',
  'カウ',
  'カラ',
  'カチ',
  'カク',
  'カン',
  'カブ',
  'カナ',
  'カヤ',
] as const;

export type Front = (typeof FRONTS)[number];

export const BACKS = [
  'ハシ',
  'ナビ',
  'ナシ',
  'シェ',
  'クリ',
  'タス',
  'ヤス',
  'ネット',
  'ム',
  'リー',
  'ク',
  'ック',
] as const;

export type Back = (typeof BACKS)[number];

export type Company = {
  readonly front: Front;
  readonly back: Back;
  readonly business: string;
};

export const COMPANIES = [
  { front: 'カケ', back: 'ハシ', business: '薬局向けのシステム' },
  { front: 'カオ', back: 'ナビ', business: 'タレントマネジメント' },
  { front: 'カミ', back: 'ナシ', business: '現場の業務のデジタル化' },
  { front: 'カウ', back: 'シェ', business: '共同購入型のEC' },
  { front: 'カラ', back: 'クリ', business: 'カスタマーサポート向けのAI' },
  { front: 'カチ', back: 'タス', business: '中古住宅の買取・再生・販売' },
  { front: 'カク', back: 'ヤス', business: '酒類の宅配・販売' },
  { front: 'カウ', back: 'ネット', business: 'オフィス用品の通販' },
  { front: 'カン', back: 'ム', business: 'プリペイドカードの発行' },
  { front: 'カン', back: 'リー', business: '店舗の情報の一括管理' },
  { front: 'カブ', back: 'ク', business: '製造業向けのデジタル製造' },
  { front: 'カナ', back: 'リー', business: '不動産の物件探しアプリ' },
  { front: 'カヤ', back: 'ック', business: 'Web サービス・ゲーム' },
] as const satisfies readonly Company[];

export const companyName = (parts: { readonly front: Front; readonly back: Back }): string =>
  `${parts.front}${parts.back}`;

export const findCompany = (front: Front, back: Back): Company | undefined =>
  COMPANIES.find((company) => company.front === front && company.back === back);
