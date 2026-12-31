export type DateRange = Readonly<{ from: string; to: string }>;

export type MonthTick = Readonly<{ date: string; month: number; position: number }>;

export type Span = Readonly<{ left: number; width: number }>;

const DAY = 24 * 60 * 60 * 1000;

const toUtc = (date: string): number => {
  const time = Date.parse(`${date}T00:00:00Z`);
  // Date.parse は 2 月 30 日を 3 月へ繰り上げるので、書き戻して突き合わせる
  if (Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== date) {
    throw new Error(`日付が不正です: ${date}`);
  }
  return time;
};

export const daysBetween = (start: string, end: string): number => {
  const days = (toUtc(end) - toUtc(start)) / DAY;
  if (days < 0) {
    throw new Error(`期間が逆転しています: ${start} - ${end}`);
  }
  return days;
};

export const positionOf = (date: string, { from, to }: DateRange): number => {
  const total = daysBetween(from, to);
  const offset = (toUtc(date) - toUtc(from)) / DAY;
  if (total === 0 || offset < 0 || offset > total) {
    throw new Error(`日付が軸の範囲外です: ${date}（${from} - ${to}）`);
  }
  return (offset / total) * 100;
};

export const spanOf = (start: string, end: string, range: DateRange): Span => {
  daysBetween(start, end);
  const left = positionOf(start, range);
  return { left, width: positionOf(end, range) - left };
};

export const monthTicks = (range: DateRange): readonly MonthTick[] => {
  daysBetween(range.from, range.to);
  const first = new Date(toUtc(range.from));
  const last = toUtc(range.to);
  const ticks: MonthTick[] = [];
  for (let offset = 0;; offset += 1) {
    const time = Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + offset, 1);
    if (time > last) return ticks;
    if (time < first.getTime()) continue;
    const date = new Date(time).toISOString().slice(0, 10);
    ticks.push({ date, month: new Date(time).getUTCMonth() + 1, position: positionOf(date, range) });
  }
};

export const formatMonthDay = (date: string): string => {
  const utc = new Date(toUtc(date));
  return `${utc.getUTCMonth() + 1}/${utc.getUTCDate()}`;
};
