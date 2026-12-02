import type { Status } from '../../adaptor/mastodon/entities.ts';
import { Instant } from '../../domain/instant/instant.ts';

export type SummaryCitation = Readonly<{ n: number; status: Status }>;

export type SummarySegment =
  | Readonly<{ type: 'text'; text: string }>
  | Readonly<{ type: 'link'; n: number; status: Status }>;

const headingMarker = /^#{1,6}[ \t]+/;
const bulletMarker = /^[ \t]*[*+-][ \t]/;

const normalizeSummaryLine = (line: string): string => {
  const heading = headingMarker.exec(line);
  const headingText = heading === null ? '' : line.slice(heading[0].length);
  const converted = heading !== null
    ? (headingText.trim() === '' ? '' : headingText.startsWith('【') ? headingText : `【${headingText}】`)
    : line.replace(bulletMarker, '・');
  return converted.replaceAll('**', '');
};

export const normalizeSummaryMarkdown = (summary: string): string =>
  summary.split('\n').map(normalizeSummaryLine).join('\n');

const citationGroup = /\[(\d+(?:\s*[,、]\s*\d+)*)\]/g;

export const splitSummaryCitations = (
  summary: string,
  citations: readonly SummaryCitation[],
): readonly SummarySegment[] => {
  const statusByNumber = new Map(citations.map((citation) => [citation.n, citation.status]));
  const segments: SummarySegment[] = [];
  const pushText = (text: string) => {
    if (text === '') return;
    const last = segments[segments.length - 1];
    if (last?.type === 'text') {
      segments[segments.length - 1] = { type: 'text', text: last.text + text };
    } else {
      segments.push({ type: 'text', text });
    }
  };
  let cursor = 0;
  for (const match of summary.matchAll(citationGroup)) {
    const group = match[1] ?? '';
    pushText(summary.slice(cursor, match.index));
    pushText('[');
    let separatorStart = 0;
    for (const number of group.matchAll(/\d+/g)) {
      pushText(group.slice(separatorStart, number.index));
      const status = statusByNumber.get(Number(number[0]));
      if (status === undefined) {
        pushText(number[0]);
      } else {
        segments.push({ type: 'link', n: Number(number[0]), status });
      }
      separatorStart = number.index + number[0].length;
    }
    pushText(']');
    cursor = match.index + match[0].length;
  }
  pushText(summary.slice(cursor));
  return segments;
};

export type SummaryRequestInput = Readonly<{
  query: string;
  since: string;
  until: string;
  timeZone: string | undefined;
}>;

export type SummaryRequestBody = Readonly<{ q?: string; since?: string; until?: string }>;

export type SummaryRequestResult =
  | Readonly<{ ok: true; body: SummaryRequestBody }>
  | Readonly<{ ok: false; message: string }>;

const toIso = (value: string, timeZone: string | undefined): string | undefined => {
  const time = timeZone === undefined ? new Date(value).getTime() : Instant.fromLocalDateTime(value, timeZone);
  return time === undefined || Number.isNaN(time) ? undefined : new Date(time).toISOString();
};

export const summaryPeriodLabel = (name: '開始' | '終了', timeZone: string | undefined): string =>
  timeZone === undefined ? name : `${name}（${timeZone}）`;

export const buildSummaryRequest = ({ query, since, until, timeZone }: SummaryRequestInput): SummaryRequestResult => {
  const q = query.trim();
  const sinceIso = since === '' ? undefined : toIso(since, timeZone);
  const untilIso = until === '' ? undefined : toIso(until, timeZone);
  if ((since !== '' && sinceIso === undefined) || (until !== '' && untilIso === undefined)) {
    return { ok: false, message: '期間の日時を確かめてください。' };
  }
  if (q !== '') {
    return {
      ok: true,
      body: {
        q,
        ...(sinceIso === undefined ? {} : { since: sinceIso }),
        ...(untilIso === undefined ? {} : { until: untilIso }),
      },
    };
  }
  if (sinceIso === undefined || untilIso === undefined) {
    return { ok: false, message: '検索語がないときは、期間の開始と終了の両方を入力してください。' };
  }
  return { ok: true, body: { since: sinceIso, until: untilIso } };
};

export const summaryTargetLabel = (searchedQuery: string): string => {
  const q = searchedQuery.trim();
  return q === '' ? '開始から終了までの期間を要約します' : `検索語『${q}』の結果を要約します`;
};

export const summaryResultLabel = (target: string): string =>
  target === '' ? '期間の要約です' : `検索語『${target}』の結果の要約です`;

export const SUMMARY_DAILY_LIMIT = 20;

const dateTimeIn = (timeZone: string | undefined) =>
  new Intl.DateTimeFormat('ja-JP', {
    timeZone,
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

export const summaryErrorMessage = (
  status: number | undefined,
  retryAfterSeconds: number | undefined,
  now: Date,
  timeZone: string | undefined,
): string => {
  switch (status) {
    case 422:
      return '入力を確かめてください（検索語は 200 文字まで、期間は 7 日以内、終了は現在より前）';
    case 429: {
      const limit = `今日の要約の回数（${SUMMARY_DAILY_LIMIT} 回）を使い切りました。`;
      if (retryAfterSeconds === undefined) return limit;
      const availableAt = new Date(now.getTime() + retryAfterSeconds * 1000);
      return Number.isFinite(availableAt.getTime())
        ? `${limit}${dateTimeIn(timeZone).format(availableAt)} から使えます。`
        : limit;
    }
    case 502:
      return '要約を作れませんでした。時間をおいて試してください。';
    default:
      return '要約に失敗しました。時間をおいて試してください。';
  }
};
