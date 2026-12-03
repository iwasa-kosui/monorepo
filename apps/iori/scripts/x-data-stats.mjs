import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { withCliSignal } from './cli-lifetime.mjs';
import { fail, GENERATION, openD1Query } from './move-unfollowed-reposts.mjs';
import { operationFailureLines } from './operation-diagnostics.mjs';
import { isPreparationReason } from './target-preparation-diagnostics.mjs';
import { parseWorkflowInvocation, workflowTimeBudget } from './workflow-context.mjs';

const xpCte =
  `WITH xp(postId) AS (SELECT xPostsPostId AS postId FROM digests WHERE xPostsPostId IS NOT NULL UNION SELECT CASE WHEN json_valid(aggregateState) THEN json_extract(aggregateState, '$.xPostsPostId') END FROM domain_events WHERE eventName = 'digest.created' AND CASE WHEN json_valid(aggregateState) THEN json_extract(aggregateState, '$.xPostsPostId') END IS NOT NULL UNION SELECT CASE WHEN json_valid(eventPayload) THEN json_extract(eventPayload, '$.xPostsPostId') END FROM domain_events WHERE eventName = 'digest.created' AND CASE WHEN json_valid(eventPayload) THEN json_extract(eventPayload, '$.xPostsPostId') END IS NOT NULL)`;
const countTargets = [
  ['X の節の投稿 ID（重複なし）', `FROM xp`],
  ['posts', `FROM posts WHERE postId IN (SELECT postId FROM xp)`],
  ['remote_posts', `FROM remote_posts WHERE postId IN (SELECT postId FROM xp)`],
  ['local_posts', `FROM local_posts WHERE postId IN (SELECT postId FROM xp)`],
  ['remote_post_polls', `FROM remote_post_polls WHERE postId IN (SELECT postId FROM xp)`],
  ['remote_post_poll_votes', `FROM remote_post_poll_votes WHERE postId IN (SELECT postId FROM xp)`],
  ['remote_post_recipients', `FROM remote_post_recipients WHERE postId IN (SELECT postId FROM xp)`],
  ['direct_post_participants', `FROM direct_post_participants WHERE postId IN (SELECT postId FROM xp)`],
  ['likes', `FROM likes WHERE postId IN (SELECT postId FROM xp)`],
  ['bookmarks', `FROM bookmarks WHERE postId IN (SELECT postId FROM xp)`],
  ['reposts', `FROM reposts WHERE postId IN (SELECT postId FROM xp)`],
  ['emoji_reacts', `FROM emoji_reacts WHERE postId IN (SELECT postId FROM xp)`],
  ['federated_timeline_items', `FROM federated_timeline_items WHERE postId IN (SELECT postId FROM xp)`],
  ['post_images', `FROM post_images WHERE postId IN (SELECT postId FROM xp)`],
  ['post_translations', `FROM post_translations WHERE postId IN (SELECT postId FROM xp)`],
  ['link_previews', `FROM link_previews WHERE postId IN (SELECT postId FROM xp)`],
  ['timeline_items', `FROM timeline_items WHERE postId IN (SELECT postId FROM xp)`],
  ['bluesky_crossposts', `FROM bluesky_crossposts WHERE postId IN (SELECT postId FROM xp)`],
  ['ai_agent_bot_triggers', `FROM ai_agent_bot_triggers WHERE postId IN (SELECT postId FROM xp)`],
  ['ai_agent_bot_followups', `FROM ai_agent_bot_followups WHERE postId IN (SELECT postId FROM xp)`],
  [
    'local_likes',
    `FROM local_likes WHERE likeId IN (SELECT likeId FROM likes WHERE postId IN (SELECT postId FROM xp))`,
  ],
  [
    'remote_likes',
    `FROM remote_likes WHERE likeId IN (SELECT likeId FROM likes WHERE postId IN (SELECT postId FROM xp))`,
  ],
  [
    'post_quotes',
    `FROM post_quotes WHERE postId IN (SELECT postId FROM xp) OR quoteUri IN (SELECT uri FROM remote_posts WHERE postId IN (SELECT postId FROM xp)) OR EXISTS (SELECT 1 FROM (SELECT postId FROM xp) x WHERE post_quotes.quoteUri LIKE '%/posts/' || x.postId)`,
  ],
  ['notification_likes', `FROM notification_likes WHERE likedPostId IN (SELECT postId FROM xp)`],
  ['notification_emoji_reacts', `FROM notification_emoji_reacts WHERE reactedPostId IN (SELECT postId FROM xp)`],
  [
    'notification_replies',
    `FROM notification_replies WHERE replyPostId IN (SELECT postId FROM xp) OR originalPostId IN (SELECT postId FROM xp)`,
  ],
  ['notification_mentions', `FROM notification_mentions WHERE mentionPostId IN (SELECT postId FROM xp)`],
  ['notification_reposts', `FROM notification_reposts WHERE repostedPostId IN (SELECT postId FROM xp)`],
  ['notification_bluesky', `FROM notification_bluesky WHERE targetPostId IN (SELECT postId FROM xp)`],
  [
    'notifications（詳細表の合計から重複を除いた数）',
    `FROM (SELECT notificationId FROM (SELECT notificationId FROM notification_likes WHERE likedPostId IN (SELECT postId FROM xp) UNION SELECT notificationId FROM notification_emoji_reacts WHERE reactedPostId IN (SELECT postId FROM xp) UNION SELECT notificationId FROM notification_replies WHERE replyPostId IN (SELECT postId FROM xp) OR originalPostId IN (SELECT postId FROM xp)) UNION SELECT notificationId FROM (SELECT notificationId FROM notification_mentions WHERE mentionPostId IN (SELECT postId FROM xp) UNION SELECT notificationId FROM notification_reposts WHERE repostedPostId IN (SELECT postId FROM xp) UNION SELECT notificationId FROM notification_bluesky WHERE targetPostId IN (SELECT postId FROM xp)))`,
  ],
  [
    'domain_events: post の集約（X の節の投稿）',
    `FROM domain_events WHERE aggregateName = 'post' AND aggregateId IN (SELECT postId FROM (SELECT postId FROM xp) UNION ALL SELECT '"' || postId || '"' FROM (SELECT postId FROM xp))`,
  ],
  [
    'domain_events: feedEntry（state の feedSourceId が X）',
    `FROM domain_events WHERE aggregateName = 'feedEntry' AND CASE WHEN json_valid(aggregateState) THEN json_extract(aggregateState, '$.feedSourceId') END IN (SELECT feedSourceId FROM feed_sources WHERE kind = 'x_user')`,
  ],
  [
    'domain_events: feedEntry（aggregateId が X の記事）',
    `FROM domain_events WHERE aggregateName = 'feedEntry' AND aggregateId IN (SELECT '{"feedEntryId":"' || feedEntryId || '"}' FROM feed_entries WHERE feedSourceId IN (SELECT feedSourceId FROM feed_sources WHERE kind = 'x_user'))`,
  ],
  [
    'domain_events: feedSource（X の取り込み元）',
    `FROM domain_events WHERE aggregateName = 'feedSource' AND (aggregateId IN (SELECT '{"feedSourceId":"' || feedSourceId || '"}' FROM feed_sources WHERE kind = 'x_user') OR CASE WHEN json_valid(aggregateState) THEN json_extract(aggregateState, '$.kind') END = 'x_user')`,
  ],
  ['domain_events: digest.xPostsRemoved', `FROM domain_events WHERE eventName = 'digest.xPostsRemoved'`],
  [
    'domain_events: digest の集約で X のキーを取り除く行（UPDATE）',
    `FROM domain_events WHERE aggregateName = 'digest' AND (aggregateState LIKE '%xPostsPostId%' OR aggregateState LIKE '%xPostFeedEntryIds%' OR eventPayload LIKE '%xPostsPostId%' OR eventPayload LIKE '%xPostFeedEntryIds%')`,
  ],
  [
    'domain_events: post と digest 以外の集約で X の投稿 ID を含む行',
    `FROM domain_events WHERE aggregateName NOT IN ('post', 'digest') AND EXISTS (SELECT 1 FROM (SELECT postId FROM xp) x WHERE instr(domain_events.aggregateState, x.postId) > 0 OR instr(domain_events.eventPayload, x.postId) > 0)`,
  ],
  [
    'digest_items（X の記事）',
    `FROM digest_items WHERE feedEntryId IN (SELECT feedEntryId FROM feed_entries WHERE feedSourceId IN (SELECT feedSourceId FROM feed_sources WHERE kind = 'x_user'))`,
  ],
  ['digest_x_posts（全行）', `FROM digest_x_posts`],
  ['digests.xPostsPostId（NULL にする行）', `FROM digests WHERE xPostsPostId IS NOT NULL`],
  [
    'feed_entries（X の取り込み元）',
    `FROM feed_entries WHERE feedSourceId IN (SELECT feedSourceId FROM feed_sources WHERE kind = 'x_user')`,
  ],
  ['feed_sources（X）', `FROM feed_sources WHERE kind = 'x_user'`],
  [
    'FK 確認: articles.rootPostId が X の節の投稿（0 であること）',
    `FROM articles WHERE rootPostId IN (SELECT postId FROM xp)`,
  ],
  [
    'JSON 確認: digest.created の aggregateState が JSON として読めない行（消さない）',
    `FROM domain_events WHERE eventName = 'digest.created' AND aggregateState IS NOT NULL AND json_valid(aggregateState) = 0`,
  ],
  [
    'JSON 確認: digest.created の eventPayload が JSON として読めない行（消さない）',
    `FROM domain_events WHERE eventName = 'digest.created' AND eventPayload IS NOT NULL AND json_valid(eventPayload) = 0`,
  ],
  ['参考: digests.postId が X の節の投稿（0 であること）', `FROM digests WHERE postId IN (SELECT postId FROM xp)`],
  [
    '参考: X の節の投稿への返信（local_posts.inReplyToUri、消さない）',
    `FROM local_posts WHERE EXISTS (SELECT 1 FROM (SELECT postId FROM xp) x WHERE local_posts.inReplyToUri LIKE '%/posts/' || x.postId)`,
  ],
  [
    '参考: X の節の投稿への返信（remote_posts.inReplyToUri、消さない）',
    `FROM remote_posts WHERE inReplyToUri IN (SELECT uri FROM remote_posts WHERE postId IN (SELECT postId FROM xp))`,
  ],
  ['全行: posts', `FROM posts`],
  ['全行: local_posts', `FROM local_posts`],
  ['全行: timeline_items', `FROM timeline_items`],
  ['全行: notifications', `FROM notifications`],
  ['全行: likes', `FROM likes`],
  ['全行: domain_events', `FROM domain_events`],
];
export const xDataStatements = Object.freeze(
  countTargets.map(([target, from]) =>
    `${/\bxp\b/.test(from) ? `${xpCte} ` : ''}SELECT '${target}' AS target, count(*) AS n ${from}`
  ),
);
export const xDataTargets = Object.freeze(countTargets.map(([target]) => target));

const STATEMENT_GAP_BASE_MS = 10_000;
const STATEMENT_GAP_MAX_MS = 30_000;
const OVERLOAD_RETRY_WAITS_MS = Object.freeze([15_000, 30_000, 60_000]);
export const statementGapMs = (durationMs) => Math.min(STATEMENT_GAP_BASE_MS + (durationMs ?? 0), STATEMENT_GAP_MAX_MS);
const defaultSleep = (ms, signal) =>
  new Promise((resolve) => {
    if (signal?.aborted) return resolve();
    const done = () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal?.addEventListener('abort', done, { once: true });
  });
const isOverloaded = (error) => error?.diagnostic?.reason === 'd1-http-429';

const defaultNotice = (line) => process.stderr.write(`${line}\n`);
const defaultOutput = (text) => process.stdout.write(`${text}\n`);
const invalid = () => fail('x-data-stats-query', 'result-invalid', 'D1 query result is invalid.');

export const buildRow = (results, target) => {
  if (!Array.isArray(results) || results.length !== 1 || !Array.isArray(results[0]?.results)) throw invalid();
  const rows = results[0].results;
  const row = rows[0];
  if (rows.length !== 1 || row?.target !== target || !Number.isSafeInteger(row.n) || row.n < 0) throw invalid();
  return { target: row.target, n: row.n };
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

const failedStatements = (failures) => {
  const groups = new Map();
  for (const { index, error } of failures) {
    const key = error?.diagnostic?.details?.[0] || error?.diagnostic?.reason || '';
    groups.set(key, [...(groups.get(key) ?? []), `statement-${index + 1}`]);
  }
  const entries = [...groups].map(([key, statements]) => ({
    heading: isPreparationReason(key) ? [key] : [],
    statements,
  }));
  return [
    ...entries.flatMap(({ heading, statements }) => [...heading, statements[0]]),
    ...entries.flatMap(({ statements }) => statements.slice(1)),
  ];
};

export const xDataStats = async ({
  env,
  signal,
  fetchRequest = fetch,
  notice = defaultNotice,
  output = defaultOutput,
  now = Date.now(),
  sleep = defaultSleep,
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
  const rows = [];
  const durations = [];
  const failures = [];
  let aborted;
  let previousDuration = null;
  for (const [index, sql] of xDataStatements.entries()) {
    if (index > 0) await sleep(statementGapMs(previousDuration), signal);
    previousDuration = null;
    try {
      let results;
      for (let attempt = 0;; attempt += 1) {
        try {
          results = await query('x-data-stats-query', sql);
          break;
        } catch (error) {
          if (!isOverloaded(error) || attempt === OVERLOAD_RETRY_WAITS_MS.length) throw error;
          await sleep(OVERLOAD_RETRY_WAITS_MS[attempt], signal);
        }
      }
      rows.push(buildRow(results, xDataTargets[index]));
      previousDuration = durationOf(results);
      durations.push(previousDuration);
    } catch (error) {
      if (signal?.aborted || error?.diagnostic?.reason === 'aborted') {
        aborted = error;
        break;
      }
      failures.push({ index, error });
      if (error?.diagnostic?.reason === 'api-forbidden' || isOverloaded(error)) break;
    }
  }
  const durationMs = durations.length === 0 || durations.includes(null)
    ? null
    : Math.round(durations.reduce((sum, duration) => sum + duration, 0) * 1000) / 1000;
  for (const line of noticeLines(rows, durationMs)) notice(line);
  if (aborted !== undefined) throw aborted;
  if (failures.length > 0) {
    const error = fail(
      'x-data-stats-query',
      failures[0].error?.diagnostic?.reason ?? 'result-invalid',
      'D1 query failed.',
    );
    error.diagnostic.details = failedStatements(failures);
    throw error;
  }
  output(JSON.stringify({ generatedAt: new Date(now).toISOString(), durationMs, rows }));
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
