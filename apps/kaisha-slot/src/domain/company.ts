/**
 * 実在する「カ」で始まる社名を、スロットのリール用に前半と後半に分けたもの。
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
};

export const COMPANIES = [
  { front: 'カケ', back: 'ハシ' },
  { front: 'カオ', back: 'ナビ' },
  { front: 'カミ', back: 'ナシ' },
  { front: 'カウ', back: 'シェ' },
  { front: 'カラ', back: 'クリ' },
  { front: 'カチ', back: 'タス' },
  { front: 'カク', back: 'ヤス' },
  { front: 'カウ', back: 'ネット' },
  { front: 'カン', back: 'ム' },
  { front: 'カン', back: 'リー' },
  { front: 'カブ', back: 'ク' },
  { front: 'カナ', back: 'リー' },
  { front: 'カヤ', back: 'ック' },
] as const satisfies readonly Company[];

export const companyName = (parts: { readonly front: Front; readonly back: Back }): string =>
  `${parts.front}${parts.back}`;

export const findCompany = (front: Front, back: Back): Company | undefined =>
  COMPANIES.find((company) => company.front === front && company.back === back);
