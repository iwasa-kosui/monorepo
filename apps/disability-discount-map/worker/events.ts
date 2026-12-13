import { AnalyticsEventSchema, type DataPoint, toDataPoint } from '../src/analytics/event.ts';
import { hashIp, isSameOrigin } from './submissions.ts';

export type EventsEnv = Readonly<{
  /** Workers Analytics Engine のデータセット（wrangler.jsonc の analytics_engine_datasets） */
  EVENTS?: Readonly<{ writeDataPoint: (point: DataPoint) => void }>;
  EVENT_RATE_LIMIT?: Readonly<{ limit: (opts: { key: string }) => Promise<{ success: boolean }> }>;
}>;

const MAX_BODY_BYTES = 2048;

const empty = (status: number, headers: Record<string, string> = {}): Response =>
  new Response(null, { status, headers: { 'cache-control': 'no-store', ...headers } });

/**
 * 画面の操作の記録を受けて、Analytics Engine に書く。
 * IP は回数の制限のためにハッシュにして使うだけで、記録には残さない
 */
export const handleEvents = async (request: Request, env: EventsEnv): Promise<Response> => {
  if (request.method !== 'POST') return empty(405, { allow: 'POST' });
  if (!isSameOrigin(request)) return empty(403);
  if (env.EVENT_RATE_LIMIT && !(await env.EVENT_RATE_LIMIT.limit({ key: await hashIp(request) })).success) {
    return empty(429);
  }
  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > MAX_BODY_BYTES) return empty(413);
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return empty(400);
  }
  const parsed = AnalyticsEventSchema.safeParse(raw);
  if (!parsed.success) return empty(400);
  env.EVENTS?.writeDataPoint(toDataPoint(parsed.data));
  return empty(204);
};
