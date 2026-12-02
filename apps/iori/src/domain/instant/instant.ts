import z from 'zod/v4';

import { Schema } from '../../helper/schema.ts';

export const InstantSym = Symbol('Instant');
const zodType = z.number().int().nonnegative().brand(InstantSym).describe('Instant');
const schema = Schema.create<z.output<typeof zodType>, number>(zodType);

/**
 * Instant は、1970年1月1日00:00:00 UTC からの経過ミリ秒数を表す整数です。
 */
export type Instant = z.output<typeof zodType>;

const now = (): Instant => Date.now() as Instant;
const addDuration = (instant: Instant, durationMs: number): Instant => (instant + durationMs) as Instant;

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * Instantを相対時間文字列にフォーマットする
 * @param instant フォーマット対象のInstant
 * @param locale ロケール（デフォルト: 'ja-JP'）
 * @returns 相対時間文字列（例: 「3分前」「2時間前」「昨日」）
 */
const formatRelative = (instant: Instant, locale: string = 'ja-JP'): string => {
  const nowMs = Date.now();
  const diff = nowMs - instant;

  // 未来の日時の場合は絶対時刻を表示
  if (diff < 0) {
    return new Date(instant).toLocaleDateString(locale);
  }

  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });

  if (diff < MINUTE) {
    return rtf.format(0, 'second'); // "たった今" or "now"
  }
  if (diff < HOUR) {
    const minutes = Math.floor(diff / MINUTE);
    return rtf.format(-minutes, 'minute');
  }
  if (diff < DAY) {
    const hours = Math.floor(diff / HOUR);
    return rtf.format(-hours, 'hour');
  }
  if (diff < 7 * DAY) {
    const days = Math.floor(diff / DAY);
    return rtf.format(-days, 'day');
  }

  // 7日以上前は日付を表示
  return new Date(instant).toLocaleDateString(locale);
};

const formatters = new Map<string, Intl.DateTimeFormat>();

const formatterFor = (timeZone: string): Intl.DateTimeFormat => {
  const cached = formatters.get(timeZone);
  if (cached !== undefined) return cached;
  const created = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
  formatters.set(timeZone, created);
  return created;
};

const localParts = (instant: number, timeZone: string): Readonly<{ date: string; time: string }> => {
  const parts = new Map(formatterFor(timeZone).formatToParts(instant).map((part) => [part.type, part.value]));
  return {
    date: `${parts.get('year')}-${parts.get('month')}-${parts.get('day')}`,
    time: `${parts.get('hour')}:${parts.get('minute')}`,
  };
};

const wallClockMs = (instant: number, timeZone: string): number => {
  const parts = new Map(formatterFor(timeZone).formatToParts(instant).map((part) => [part.type, Number(part.value)]));
  return Date.UTC(
    parts.get('year')!,
    parts.get('month')! - 1,
    parts.get('day')!,
    parts.get('hour')!,
    parts.get('minute')!,
  );
};

const offsetMs = (instant: number, timeZone: string): number =>
  wallClockMs(instant, timeZone) - Math.floor(instant / MINUTE) * MINUTE;

const localDateTimePattern = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/;

const fromLocalDateTime = (value: string, timeZone: string): Instant | undefined => {
  const match = localDateTimePattern.exec(value);
  if (match === null) return undefined;
  const [year, month, day, hour, minute, second] = [1, 2, 3, 4, 5, 6].map((index) => Number(match[index] ?? 0));
  const milliseconds = match[7] === undefined ? 0 : Number(match[7].padEnd(3, '0'));
  const wall = Date.UTC(year!, month! - 1, day!, hour!, minute!, second!, milliseconds);
  const calendar = new Date(wall);
  if (
    calendar.getUTCFullYear() !== year || calendar.getUTCMonth() !== month! - 1 || calendar.getUTCDate() !== day
    || hour! > 23 || minute! > 59 || second! > 59
  ) return undefined;
  const offsetBefore = offsetMs(wall - DAY, timeZone);
  const offsetAfter = offsetMs(wall + DAY, timeZone);
  const candidates = [offsetBefore, offsetAfter]
    .map((offset) => wall - offset)
    .filter((candidate) => wallClockMs(candidate, timeZone) === Math.floor(wall / MINUTE) * MINUTE);
  const resolved = candidates.length === 0 ? wall - offsetBefore : Math.min(...candidates);
  return resolved < 0 ? undefined : resolved as Instant;
};

const toLocalDate = (instant: Instant, timeZone: string): string => localParts(instant, timeZone).date;

const addDaysToLocalDate = (date: string, days: number): string => {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year!, month! - 1, day! + days)).toISOString().slice(0, 10);
};

const toLocalDateTime = (instant: Instant, timeZone: string): string => {
  const { date, time } = localParts(instant, timeZone);
  return `${date} ${time}`;
};

const MAX_LOCAL_DAY_LENGTH = 26 * HOUR;

const startOfNextLocalDay = (instant: Instant, timeZone: string): Instant => {
  const today = toLocalDate(instant, timeZone);
  let before: number = instant;
  let after: number = instant + MAX_LOCAL_DAY_LENGTH;
  while (after - before > 1) {
    const middle = before + Math.floor((after - before) / 2);
    if (localParts(middle, timeZone).date > today) {
      after = middle;
    } else {
      before = middle;
    }
  }
  return after as Instant;
};

const toHourInTimeZone = (instant: Instant, timeZone: string): number => {
  const hour = new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', hourCycle: 'h23' })
    .formatToParts(new Date(instant))
    .find((part) => part.type === 'hour');
  if (hour === undefined) throw new Error(`could not resolve the hour in ${timeZone}`);
  return Number(hour.value);
};

export const Instant = {
  ...schema,
  now,
  addDuration,
  toDate: (instant: Instant): Date => new Date(instant),
  formatRelative,
  toLocalDate,
  addDaysToLocalDate,
  toLocalDateTime,
  fromLocalDateTime,
  startOfNextLocalDay,
  toHourInTimeZone,
} as const;
