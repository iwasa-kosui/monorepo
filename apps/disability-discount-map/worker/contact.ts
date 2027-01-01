import { CONTACT_KINDS, ContactInputSchema } from '../src/domain/contact.ts';
import { hashIp, isSameOrigin, json, type RateLimit } from './http.ts';
import { notify, type NotifyEnv } from './notify.ts';

export type ContactEnv = NotifyEnv & Readonly<{ COMMENT_RATE_LIMIT?: RateLimit }>;

const MAX_BODY_BYTES = 16_384;

/**
 * POST /api/contact: お問い合わせを管理者にメールで送る。
 * サイトには保存しないので、送れなかったら成功と返さず、送った人に伝える
 */
export const handleContact = async (request: Request, env: ContactEnv): Promise<Response> => {
  if (request.method !== 'POST') return json({ error: 'method not allowed' }, 405, { allow: 'POST' });
  if (!isSameOrigin(request)) return json({ error: 'forbidden' }, 403);
  const key = `contact:${await hashIp(request)}`;
  if (env.COMMENT_RATE_LIMIT && !(await env.COMMENT_RATE_LIMIT.limit({ key })).success) {
    return json({ error: '短い時間に送りすぎです。少し待ってください' }, 429);
  }
  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > MAX_BODY_BYTES) return json({ error: '長すぎます' }, 413);
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return json({ error: '入力が正しくありません' }, 400);
  }
  const parsed = ContactInputSchema.safeParse(raw);
  if (!parsed.success) return json({ error: parsed.error.issues[0]?.message ?? '入力が正しくありません' }, 400);
  const { kind, body, email, website } = parsed.data;
  // 自動の投稿には、送れたように見せて捨てる
  if (website !== '') return json({ ok: true });
  const sent = await notify(env, {
    subject: `[障害者割引マップ] お問い合わせ（${CONTACT_KINDS[kind]}）`,
    text: [body, '', '----', `返信先: ${email === '' ? 'なし（返信不要）' : email}`].join('\n'),
    ...(email === '' ? {} : { replyTo: email }),
  });
  return sent ? json({ ok: true }) : json({ error: '送信できませんでした。時間をおいて、もう一度お試しください' }, 502);
};
