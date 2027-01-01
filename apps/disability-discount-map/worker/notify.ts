import type { Comment } from '../src/domain/comment.ts';
import { SITE_URL } from '../src/seo/url.ts';
import { placeUrl } from '../src/ui/share.ts';

type Mail = Readonly<{ subject: string; text: string; replyTo?: string }>;

/** Cloudflare Email Service の send_email バインディング（使う形だけ） */
type EmailBinding = Readonly<{
  send: (message: Mail & Readonly<{ from: Readonly<{ email: string; name: string }>; to: string }>) => Promise<unknown>;
}>;

export type NotifyEnv = Readonly<{
  EMAIL?: EmailBinding;
  /** 通知の宛先（wrangler secret put NOTIFY_TO）。Cloudflare で確認済みの宛先だけに送れる */
  NOTIFY_TO?: string;
}>;

/** 送信元。Email Service に登録したドメインのアドレスにする */
const FROM = { email: 'notify@disability.kosui.me', name: '障害者割引マップ' } as const;

/** 管理者にメールを送る。送れたら true。本文は利用者の書いたものなので、失敗してもログには残さない */
export const notify = async (env: NotifyEnv, mail: Mail): Promise<boolean> => {
  if (!env.EMAIL || !env.NOTIFY_TO) {
    console.error('メールの通知が設定されていません（EMAIL・NOTIFY_TO）');
    return false;
  }
  try {
    await env.EMAIL.send({ ...mail, from: FROM, to: env.NOTIFY_TO });
    return true;
  } catch (e) {
    const code = e instanceof Error && 'code' in e ? String(e.code) : 'unknown';
    console.error(`メールを送れませんでした: ${code}`);
    return false;
  }
};

export const commentMail = (comment: Comment): Mail => ({
  subject: '[障害者割引マップ] 新しいコメント',
  text: [
    comment.body,
    '',
    '----',
    `場所: ${placeUrl(comment.placeId, SITE_URL)}`,
    `日時: ${new Date(comment.createdAt).toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo' })}`,
    `コメントの id: ${comment.id}`,
  ].join('\n'),
});
