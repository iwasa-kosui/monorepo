import { z } from 'zod';

export const CONTACT_KINDS = {
  info: '割引の情報の誤り・追加',
  bug: 'サイトの不具合',
  comment: 'コメントの削除・個人情報',
  other: 'その他',
} as const;
export type ContactKind = keyof typeof CONTACT_KINDS;

export const CONTACT_MAX_LENGTH = 2000;

export const ContactInputSchema = z.object({
  kind: z.enum(Object.keys(CONTACT_KINDS) as [ContactKind, ...ContactKind[]]),
  body: z
    .string()
    // 改行は残し、ほかの制御文字だけ空白にする
    .transform((s) => s.replace(/\r\n?/g, '\n').replace(/[^\P{Cc}\n]/gu, ' ').trim())
    .pipe(
      z.string()
        .min(1, '内容を書いてください')
        .max(CONTACT_MAX_LENGTH, `内容は${CONTACT_MAX_LENGTH}文字までにしてください`),
    ),
  /** 返信先。返信が要らなければ空 */
  email: z
    .string()
    .trim()
    .max(254, 'メールアドレスが正しくありません')
    .pipe(z.union([z.literal(''), z.email()], 'メールアドレスが正しくありません'))
    .default(''),
  /** 人には見えない欄。埋まっていれば自動の投稿とみなす */
  website: z.string().default(''),
});
export type ContactInput = z.infer<typeof ContactInputSchema>;
