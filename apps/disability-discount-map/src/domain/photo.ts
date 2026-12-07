import { z } from 'zod';

/**
 * 場所の写真。Wikimedia Commons にある、出典を書けば使える写真だけを載せる。
 * 作者とライセンスは写真のそばに必ず出す
 */
const schema = z.object({
  /** 表示に使う画像の URL（Commons が作る、幅を抑えたもの） */
  url: z.url(),
  /** 一覧に出す小さい画像の URL */
  thumb: z.url(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  /** Commons の、その写真のページ。出典としてリンクする */
  page: z.url(),
  author: z.string().min(1),
  /** ライセンスの短い名前（CC BY-SA 4.0 など） */
  license: z.string().min(1),
});

export type Photo = Readonly<z.infer<typeof schema>>;

/** Commons が返す作者の欄（HTML が混ざる）を、表示できる短い文字列にする */
const cleanAuthor = (html: string): string => {
  const text = html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, '\'')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;|&#160;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > 60 ? `${text.slice(0, 59)}…` : text;
};

/** 出典の表示が要らない、または書式の決まったライセンスだけを載せる */
const ALLOWED_LICENSE = /^(CC BY(-SA)? \d|CC0|Public domain|PDM)/i;

export const Photo = {
  schema,
  cleanAuthor,
  isAllowedLicense: (license: string): boolean => ALLOWED_LICENSE.test(license),
  /** 写真のそばに出す出典 */
  credit: (photo: Photo): string => `写真: ${photo.author} / ${photo.license}`,
} as const;
