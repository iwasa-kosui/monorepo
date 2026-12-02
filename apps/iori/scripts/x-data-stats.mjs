import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { withCliSignal } from './cli-lifetime.mjs';
import { fail, GENERATION, openD1Query } from './move-unfollowed-reposts.mjs';
import { operationFailureLines } from './operation-diagnostics.mjs';
import { parseWorkflowInvocation, workflowTimeBudget } from './workflow-context.mjs';

export const xDataSql = [
  `WITH xp(postId) AS (SELECT xPostsPostId AS postId FROM digests WHERE xPostsPostId IS NOT NULL UNION SELECT CASE WHEN json_valid(aggregateState) THEN json_extract(aggregateState, '$.xPostsPostId') END FROM domain_events WHERE eventName = 'digest.created' AND CASE WHEN json_valid(aggregateState) THEN json_extract(aggregateState, '$.xPostsPostId') END IS NOT NULL UNION SELECT CASE WHEN json_valid(eventPayload) THEN json_extract(eventPayload, '$.xPostsPostId') END FROM domain_events WHERE eventName = 'digest.created' AND CASE WHEN json_valid(eventPayload) THEN json_extract(eventPayload, '$.xPostsPostId') END IS NOT NULL)`,
  `SELECT 'X の節の投稿 ID（重複なし）' AS target, count(*) AS n FROM xp`,
  `UNION ALL SELECT 'posts' AS target, count(*) AS n FROM posts WHERE postId IN (SELECT postId FROM xp)`,
  `UNION ALL SELECT 'remote_posts' AS target, count(*) AS n FROM remote_posts WHERE postId IN (SELECT postId FROM xp)`,
  `UNION ALL SELECT 'local_posts' AS target, count(*) AS n FROM local_posts WHERE postId IN (SELECT postId FROM xp)`,
  `UNION ALL SELECT 'remote_post_polls' AS target, count(*) AS n FROM remote_post_polls WHERE postId IN (SELECT postId FROM xp)`,
  `UNION ALL SELECT 'remote_post_poll_votes' AS target, count(*) AS n FROM remote_post_poll_votes WHERE postId IN (SELECT postId FROM xp)`,
  `UNION ALL SELECT 'remote_post_recipients' AS target, count(*) AS n FROM remote_post_recipients WHERE postId IN (SELECT postId FROM xp)`,
  `UNION ALL SELECT 'direct_post_participants' AS target, count(*) AS n FROM direct_post_participants WHERE postId IN (SELECT postId FROM xp)`,
  `UNION ALL SELECT 'likes' AS target, count(*) AS n FROM likes WHERE postId IN (SELECT postId FROM xp)`,
  `UNION ALL SELECT 'bookmarks' AS target, count(*) AS n FROM bookmarks WHERE postId IN (SELECT postId FROM xp)`,
  `UNION ALL SELECT 'reposts' AS target, count(*) AS n FROM reposts WHERE postId IN (SELECT postId FROM xp)`,
  `UNION ALL SELECT 'emoji_reacts' AS target, count(*) AS n FROM emoji_reacts WHERE postId IN (SELECT postId FROM xp)`,
  `UNION ALL SELECT 'federated_timeline_items' AS target, count(*) AS n FROM federated_timeline_items WHERE postId IN (SELECT postId FROM xp)`,
  `UNION ALL SELECT 'post_images' AS target, count(*) AS n FROM post_images WHERE postId IN (SELECT postId FROM xp)`,
  `UNION ALL SELECT 'post_translations' AS target, count(*) AS n FROM post_translations WHERE postId IN (SELECT postId FROM xp)`,
  `UNION ALL SELECT 'link_previews' AS target, count(*) AS n FROM link_previews WHERE postId IN (SELECT postId FROM xp)`,
  `UNION ALL SELECT 'timeline_items' AS target, count(*) AS n FROM timeline_items WHERE postId IN (SELECT postId FROM xp)`,
  `UNION ALL SELECT 'bluesky_crossposts' AS target, count(*) AS n FROM bluesky_crossposts WHERE postId IN (SELECT postId FROM xp)`,
  `UNION ALL SELECT 'ai_agent_bot_triggers' AS target, count(*) AS n FROM ai_agent_bot_triggers WHERE postId IN (SELECT postId FROM xp)`,
  `UNION ALL SELECT 'ai_agent_bot_followups' AS target, count(*) AS n FROM ai_agent_bot_followups WHERE postId IN (SELECT postId FROM xp)`,
  `UNION ALL SELECT 'local_likes' AS target, count(*) AS n FROM local_likes WHERE likeId IN (SELECT likeId FROM likes WHERE postId IN (SELECT postId FROM xp))`,
  `UNION ALL SELECT 'remote_likes' AS target, count(*) AS n FROM remote_likes WHERE likeId IN (SELECT likeId FROM likes WHERE postId IN (SELECT postId FROM xp))`,
  `UNION ALL SELECT 'post_quotes' AS target, count(*) AS n FROM post_quotes WHERE postId IN (SELECT postId FROM xp) OR quoteUri IN (SELECT uri FROM remote_posts WHERE postId IN (SELECT postId FROM xp)) OR EXISTS (SELECT 1 FROM (SELECT postId FROM xp) x WHERE post_quotes.quoteUri LIKE '%/posts/' || x.postId)`,
  `UNION ALL SELECT 'notification_likes' AS target, count(*) AS n FROM notification_likes WHERE likedPostId IN (SELECT postId FROM xp)`,
  `UNION ALL SELECT 'notification_emoji_reacts' AS target, count(*) AS n FROM notification_emoji_reacts WHERE reactedPostId IN (SELECT postId FROM xp)`,
  `UNION ALL SELECT 'notification_replies' AS target, count(*) AS n FROM notification_replies WHERE replyPostId IN (SELECT postId FROM xp) OR originalPostId IN (SELECT postId FROM xp)`,
  `UNION ALL SELECT 'notification_mentions' AS target, count(*) AS n FROM notification_mentions WHERE mentionPostId IN (SELECT postId FROM xp)`,
  `UNION ALL SELECT 'notification_reposts' AS target, count(*) AS n FROM notification_reposts WHERE repostedPostId IN (SELECT postId FROM xp)`,
  `UNION ALL SELECT 'notification_bluesky' AS target, count(*) AS n FROM notification_bluesky WHERE targetPostId IN (SELECT postId FROM xp)`,
  `UNION ALL SELECT 'notifications（詳細表の合計から重複を除いた数）' AS target, count(*) AS n FROM (SELECT notificationId FROM notification_likes WHERE likedPostId IN (SELECT postId FROM xp) UNION SELECT notificationId FROM notification_emoji_reacts WHERE reactedPostId IN (SELECT postId FROM xp) UNION SELECT notificationId FROM notification_replies WHERE replyPostId IN (SELECT postId FROM xp) OR originalPostId IN (SELECT postId FROM xp) UNION SELECT notificationId FROM notification_mentions WHERE mentionPostId IN (SELECT postId FROM xp) UNION SELECT notificationId FROM notification_reposts WHERE repostedPostId IN (SELECT postId FROM xp) UNION SELECT notificationId FROM notification_bluesky WHERE targetPostId IN (SELECT postId FROM xp))`,
  `UNION ALL SELECT 'domain_events: post の集約（X の節の投稿）' AS target, count(*) AS n FROM domain_events WHERE aggregateName = 'post' AND aggregateId IN (SELECT postId FROM (SELECT postId FROM xp) UNION ALL SELECT '"' || postId || '"' FROM (SELECT postId FROM xp))`,
  `UNION ALL SELECT 'domain_events: feedEntry（state の feedSourceId が X）' AS target, count(*) AS n FROM domain_events WHERE aggregateName = 'feedEntry' AND CASE WHEN json_valid(aggregateState) THEN json_extract(aggregateState, '$.feedSourceId') END IN (SELECT feedSourceId FROM feed_sources WHERE kind = 'x_user')`,
  `UNION ALL SELECT 'domain_events: feedEntry（aggregateId が X の記事）' AS target, count(*) AS n FROM domain_events WHERE aggregateName = 'feedEntry' AND aggregateId IN (SELECT '{"feedEntryId":"' || feedEntryId || '"}' FROM feed_entries WHERE feedSourceId IN (SELECT feedSourceId FROM feed_sources WHERE kind = 'x_user'))`,
  `UNION ALL SELECT 'domain_events: feedSource（X の取り込み元）' AS target, count(*) AS n FROM domain_events WHERE aggregateName = 'feedSource' AND (aggregateId IN (SELECT '{"feedSourceId":"' || feedSourceId || '"}' FROM feed_sources WHERE kind = 'x_user') OR CASE WHEN json_valid(aggregateState) THEN json_extract(aggregateState, '$.kind') END = 'x_user')`,
  `UNION ALL SELECT 'domain_events: digest.xPostsRemoved' AS target, count(*) AS n FROM domain_events WHERE eventName = 'digest.xPostsRemoved'`,
  `UNION ALL SELECT 'domain_events: digest の集約で X のキーを取り除く行（UPDATE）' AS target, count(*) AS n FROM domain_events WHERE aggregateName = 'digest' AND (aggregateState LIKE '%xPostsPostId%' OR aggregateState LIKE '%xPostFeedEntryIds%' OR eventPayload LIKE '%xPostsPostId%' OR eventPayload LIKE '%xPostFeedEntryIds%')`,
  `UNION ALL SELECT 'domain_events: post と digest 以外の集約で X の投稿 ID を含む行' AS target, count(*) AS n FROM domain_events WHERE aggregateName NOT IN ('post', 'digest') AND EXISTS (SELECT 1 FROM (SELECT postId FROM xp) x WHERE instr(domain_events.aggregateState, x.postId) > 0 OR instr(domain_events.eventPayload, x.postId) > 0)`,
  `UNION ALL SELECT 'digest_items（X の記事）' AS target, count(*) AS n FROM digest_items WHERE feedEntryId IN (SELECT feedEntryId FROM feed_entries WHERE feedSourceId IN (SELECT feedSourceId FROM feed_sources WHERE kind = 'x_user'))`,
  `UNION ALL SELECT 'digest_x_posts（全行）' AS target, count(*) AS n FROM digest_x_posts`,
  `UNION ALL SELECT 'digests.xPostsPostId（NULL にする行）' AS target, count(*) AS n FROM digests WHERE xPostsPostId IS NOT NULL`,
  `UNION ALL SELECT 'feed_entries（X の取り込み元）' AS target, count(*) AS n FROM feed_entries WHERE feedSourceId IN (SELECT feedSourceId FROM feed_sources WHERE kind = 'x_user')`,
  `UNION ALL SELECT 'feed_sources（X）' AS target, count(*) AS n FROM feed_sources WHERE kind = 'x_user'`,
  `UNION ALL SELECT 'FK 確認: articles.rootPostId が X の節の投稿（0 であること）' AS target, count(*) AS n FROM articles WHERE rootPostId IN (SELECT postId FROM xp)`,
  `UNION ALL SELECT 'JSON 確認: digest.created の aggregateState が JSON として読めない行（消さない）' AS target, count(*) AS n FROM domain_events WHERE eventName = 'digest.created' AND aggregateState IS NOT NULL AND json_valid(aggregateState) = 0`,
  `UNION ALL SELECT 'JSON 確認: digest.created の eventPayload が JSON として読めない行（消さない）' AS target, count(*) AS n FROM domain_events WHERE eventName = 'digest.created' AND eventPayload IS NOT NULL AND json_valid(eventPayload) = 0`,
  `UNION ALL SELECT '参考: digests.postId が X の節の投稿（0 であること）' AS target, count(*) AS n FROM digests WHERE postId IN (SELECT postId FROM xp)`,
  `UNION ALL SELECT '参考: X の節の投稿への返信（local_posts.inReplyToUri、消さない）' AS target, count(*) AS n FROM local_posts WHERE EXISTS (SELECT 1 FROM (SELECT postId FROM xp) x WHERE local_posts.inReplyToUri LIKE '%/posts/' || x.postId)`,
  `UNION ALL SELECT '参考: X の節の投稿への返信（remote_posts.inReplyToUri、消さない）' AS target, count(*) AS n FROM remote_posts WHERE inReplyToUri IN (SELECT uri FROM remote_posts WHERE postId IN (SELECT postId FROM xp))`,
  `UNION ALL SELECT '全行: posts' AS target, count(*) AS n FROM posts`,
  `UNION ALL SELECT '全行: local_posts' AS target, count(*) AS n FROM local_posts`,
  `UNION ALL SELECT '全行: timeline_items' AS target, count(*) AS n FROM timeline_items`,
  `UNION ALL SELECT '全行: notifications' AS target, count(*) AS n FROM notifications`,
  `UNION ALL SELECT '全行: likes' AS target, count(*) AS n FROM likes`,
  `UNION ALL SELECT '全行: domain_events' AS target, count(*) AS n FROM domain_events`,
].join('\n');
export const xDataTargets = Object.freeze([...xDataSql.matchAll(/'([^']+)' AS target/g)].map((match) => match[1]));

const defaultNotice = (line) => process.stderr.write(`${line}\n`);
const defaultOutput = (text) => process.stdout.write(`${text}\n`);
const invalid = () => fail('x-data-stats-query', 'result-invalid', 'D1 query result is invalid.');

export const buildRows = (results) => {
  if (!Array.isArray(results) || results.length !== 1 || !Array.isArray(results[0]?.results)) throw invalid();
  const rows = results[0].results;
  if (rows.length !== xDataTargets.length) throw invalid();
  return rows.map((row, index) => {
    if (row?.target !== xDataTargets[index] || !Number.isSafeInteger(row.n) || row.n < 0) throw invalid();
    return { target: row.target, n: row.n };
  });
};

export const durationOf = (results) => {
  const duration = results?.[0]?.meta?.duration;
  return typeof duration === 'number' && Number.isFinite(duration) && duration >= 0
    ? Math.round(duration * 1000) / 1000
    : null;
};

export const noticeLines = (rows, durationMs = null) => [
  ...rows.map((row) => `IORI_NOTICE x-data-stats target=${row.target} n=${row.n}`),
  `IORI_NOTICE x-data-stats duration_ms=${durationMs ?? '不明'}`,
];

export const xDataStats = async ({
  env,
  signal,
  fetchRequest = fetch,
  notice = defaultNotice,
  output = defaultOutput,
  now = Date.now(),
}) => {
  if (env.IORI_ENVIRONMENT !== 'production') {
    throw fail('x-data-stats', 'config-invalid', 'X data statistics require production.');
  }
  if (!env.CLOUDFLARE_ACCOUNT_ID || !env.CLOUDFLARE_API_TOKEN) {
    throw fail('x-data-stats', 'credentials-missing', 'Cloudflare credentials are required.');
  }
  if (!/^[a-f0-9]{32}$/.test(env.CLOUDFLARE_ACCOUNT_ID) || !GENERATION.test(env.IORI_GENERATION ?? '')) {
    throw fail('x-data-stats', 'config-invalid', 'X data statistics inputs are invalid.');
  }
  const { query } = await openD1Query({ env, signal, fetchRequest, prefix: 'x-data-stats', classifyHttpError: true });
  const results = await query('x-data-stats-query', xDataSql);
  const rows = buildRows(results);
  const durationMs = durationOf(results);
  output(JSON.stringify({ generatedAt: new Date(now).toISOString(), durationMs, rows }));
  for (const line of noticeLines(rows, durationMs)) notice(line);
};
export const xDataStatsFailureLines = (error) => operationFailureLines(error?.stage ?? 'x-data-stats', error);
const main = async (cliSignal) => {
  const invocation = parseWorkflowInvocation(process.env);
  if (invocation.operation !== 'x-data-stats') throw new Error('Invalid X data statistics operation.');
  const { remainingMs } = workflowTimeBudget(Number(process.env.IORI_JOB_STARTED_AT));
  const signal = AbortSignal.any([cliSignal, AbortSignal.timeout(remainingMs)]);
  await xDataStats({ env: process.env, signal });
};
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  withCliSignal(signal => main(signal)).then(() => console.log('X data statistics completed.')).catch(
    (error) => {
      try {
        process.stderr.write(`${xDataStatsFailureLines(error).join('\n')}\n`);
      } catch {}
      console.error('X data statistics failed.');
      process.exitCode = 1;
    },
  );
}
