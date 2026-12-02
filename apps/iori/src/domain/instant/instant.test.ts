import { describe, expect, it } from 'vitest';

import { Instant } from './instant.ts';

const at = (...parts: Parameters<typeof Date.UTC>) => Instant.orThrow(Date.UTC(...parts));

describe('Instant.toLocalDate', () => {
  it('Asia/Tokyo では UTC 14:59:59.999 は同じ日、UTC 15:00:00.000 は翌日の日付にする', () => {
    expect(Instant.toLocalDate(at(2026, 10, 4, 14, 59, 59, 999), 'Asia/Tokyo')).toBe('2026-11-04');
    expect(Instant.toLocalDate(at(2026, 10, 4, 15, 0, 0, 0), 'Asia/Tokyo')).toBe('2026-11-05');
  });

  it('Asia/Tokyo で月末と年末の境目をまたぐ', () => {
    expect(Instant.toLocalDate(at(2026, 11, 31, 15, 0), 'Asia/Tokyo')).toBe('2027-01-01');
    expect(Instant.toLocalDate(at(2028, 1, 28, 15, 0), 'Asia/Tokyo')).toBe('2028-02-29');
  });

  it('UTC では UTC 0 時で日付が変わる', () => {
    expect(Instant.toLocalDate(at(2026, 10, 4, 23, 59, 59, 999), 'UTC')).toBe('2026-11-04');
    expect(Instant.toLocalDate(at(2026, 10, 5, 0, 0, 0, 0), 'UTC')).toBe('2026-11-05');
  });

  it('America/New_York では夏時間の前後で日付が変わる時刻がずれる', () => {
    expect(Instant.toLocalDate(at(2026, 0, 15, 4, 59, 59, 999), 'America/New_York')).toBe('2026-01-14');
    expect(Instant.toLocalDate(at(2026, 0, 15, 5, 0, 0, 0), 'America/New_York')).toBe('2026-01-15');
    expect(Instant.toLocalDate(at(2026, 5, 15, 3, 59, 59, 999), 'America/New_York')).toBe('2026-06-14');
    expect(Instant.toLocalDate(at(2026, 5, 15, 4, 0, 0, 0), 'America/New_York')).toBe('2026-06-15');
  });
});

describe('Instant.addDaysToLocalDate', () => {
  it('日数を引いて、月と年をまたぐ', () => {
    expect(Instant.addDaysToLocalDate('2026-11-09', -13)).toBe('2026-10-27');
    expect(Instant.addDaysToLocalDate('2027-01-02', -2)).toBe('2026-12-31');
    expect(Instant.addDaysToLocalDate('2028-03-01', -1)).toBe('2028-02-29');
  });

  it('0 日ならそのままで、正の日数なら進める', () => {
    expect(Instant.addDaysToLocalDate('2026-11-09', 0)).toBe('2026-11-09');
    expect(Instant.addDaysToLocalDate('2026-12-31', 1)).toBe('2027-01-01');
  });
});

describe('Instant.toLocalDateTime', () => {
  it('Asia/Tokyo の日付と時刻を返し、0 時は 24 時にしない', () => {
    expect(Instant.toLocalDateTime(at(2026, 10, 4, 0, 0), 'Asia/Tokyo')).toBe('2026-11-04 09:00');
    expect(Instant.toLocalDateTime(at(2026, 10, 4, 1, 30), 'Asia/Tokyo')).toBe('2026-11-04 10:30');
    expect(Instant.toLocalDateTime(at(2026, 10, 4, 15, 0), 'Asia/Tokyo')).toBe('2026-11-05 00:00');
  });

  it('UTC と America/New_York の日付と時刻を返す', () => {
    expect(Instant.toLocalDateTime(at(2026, 10, 4, 0, 0), 'UTC')).toBe('2026-11-04 00:00');
    expect(Instant.toLocalDateTime(at(2026, 6, 4, 16, 5), 'America/New_York')).toBe('2026-07-04 12:05');
    expect(Instant.toLocalDateTime(at(2026, 0, 4, 16, 5), 'America/New_York')).toBe('2026-01-04 11:05');
  });
});

describe('Instant.startOfNextLocalDay', () => {
  it('Asia/Tokyo では UTC 15:00 に次の日が始まる', () => {
    expect(Instant.startOfNextLocalDay(at(2026, 10, 4, 14, 59, 59, 999), 'Asia/Tokyo')).toBe(at(2026, 10, 4, 15, 0));
    expect(Instant.startOfNextLocalDay(at(2026, 10, 4, 15, 0), 'Asia/Tokyo')).toBe(at(2026, 10, 5, 15, 0));
  });

  it('UTC では UTC 0 時に次の日が始まる', () => {
    expect(Instant.startOfNextLocalDay(at(2026, 10, 4, 23, 59, 59, 999), 'UTC')).toBe(at(2026, 10, 5, 0, 0));
    expect(Instant.startOfNextLocalDay(at(2026, 10, 5, 0, 0), 'UTC')).toBe(at(2026, 10, 6, 0, 0));
  });

  it('America/New_York の通常の日は 24 時間後の現地 0 時に次の日が始まる', () => {
    expect(Instant.startOfNextLocalDay(at(2026, 0, 15, 12, 0), 'America/New_York')).toBe(at(2026, 0, 16, 5, 0));
    expect(Instant.startOfNextLocalDay(at(2026, 5, 15, 12, 0), 'America/New_York')).toBe(at(2026, 5, 16, 4, 0));
  });

  it('America/New_York の夏時間が始まる 23 時間の日は、UTC 5:00 に始まって UTC 4:00 に終わる', () => {
    expect(Instant.startOfNextLocalDay(at(2026, 2, 8, 5, 0), 'America/New_York')).toBe(at(2026, 2, 9, 4, 0));
    expect(Instant.startOfNextLocalDay(at(2026, 2, 8, 12, 0), 'America/New_York')).toBe(at(2026, 2, 9, 4, 0));
  });

  it('America/New_York の夏時間が終わる 25 時間の日は、UTC 4:00 に始まって UTC 5:00 に終わる', () => {
    expect(Instant.startOfNextLocalDay(at(2026, 10, 1, 4, 0), 'America/New_York')).toBe(at(2026, 10, 2, 5, 0));
    expect(Instant.startOfNextLocalDay(at(2026, 10, 1, 12, 0), 'America/New_York')).toBe(at(2026, 10, 2, 5, 0));
  });

  it('求めた時刻の 1 ミリ秒前は元の日、その時刻は次の日の日付になる', () => {
    for (const timeZone of ['Asia/Tokyo', 'UTC', 'America/New_York', 'Australia/Lord_Howe']) {
      for (const instant of [at(2026, 2, 8, 12, 0), at(2026, 10, 1, 12, 0), at(2026, 3, 5, 15, 0)]) {
        const next = Instant.startOfNextLocalDay(instant, timeZone);
        expect(Instant.toLocalDate(Instant.addDuration(next, -1), timeZone)).toBe(
          Instant.toLocalDate(instant, timeZone),
        );
        expect(Instant.toLocalDate(next, timeZone) > Instant.toLocalDate(instant, timeZone)).toBe(true);
      }
    }
  });
});

describe('Instant.fromLocalDateTime', () => {
  it('Asia/Tokyo の壁時計の時刻を、9 時間前の UTC にする', () => {
    expect(Instant.fromLocalDateTime('2026-01-01T09:00', 'Asia/Tokyo')).toBe(at(2026, 0, 1, 0, 0));
    expect(Instant.fromLocalDateTime('2026-01-01T09:00:30', 'Asia/Tokyo')).toBe(at(2026, 0, 1, 0, 0, 30));
    expect(Instant.fromLocalDateTime('2026-01-01T09:00:30.5', 'Asia/Tokyo')).toBe(at(2026, 0, 1, 0, 0, 30, 500));
  });

  it('UTC の壁時計の時刻は、そのまま UTC にする', () => {
    expect(Instant.fromLocalDateTime('2026-11-04T23:59', 'UTC')).toBe(at(2026, 10, 4, 23, 59));
  });

  it('America/New_York では、冬は UTC-5、夏は UTC-4 で読む', () => {
    expect(Instant.fromLocalDateTime('2026-01-15T12:00', 'America/New_York')).toBe(at(2026, 0, 15, 17, 0));
    expect(Instant.fromLocalDateTime('2026-06-15T12:00', 'America/New_York')).toBe(at(2026, 5, 15, 16, 0));
  });

  it('夏時間が始まる日の存在しない時刻は、空いた時間の分だけ後ろにずらす', () => {
    expect(Instant.fromLocalDateTime('2026-03-08T01:59', 'America/New_York')).toBe(at(2026, 2, 8, 6, 59));
    expect(Instant.fromLocalDateTime('2026-03-08T02:00', 'America/New_York')).toBe(at(2026, 2, 8, 7, 0));
    expect(Instant.fromLocalDateTime('2026-03-08T02:30', 'America/New_York')).toBe(at(2026, 2, 8, 7, 30));
    expect(Instant.fromLocalDateTime('2026-03-08T03:00', 'America/New_York')).toBe(at(2026, 2, 8, 7, 0));
  });

  it('夏時間が終わる日の重複する時刻は、先に来る方（夏時間の側）にする', () => {
    expect(Instant.fromLocalDateTime('2026-11-01T00:59', 'America/New_York')).toBe(at(2026, 10, 1, 4, 59));
    expect(Instant.fromLocalDateTime('2026-11-01T01:00', 'America/New_York')).toBe(at(2026, 10, 1, 5, 0));
    expect(Instant.fromLocalDateTime('2026-11-01T01:30', 'America/New_York')).toBe(at(2026, 10, 1, 5, 30));
    expect(Instant.fromLocalDateTime('2026-11-01T02:00', 'America/New_York')).toBe(at(2026, 10, 1, 7, 0));
  });

  it('求めた時刻は、同じタイムゾーンの壁時計に戻すと入力と同じになる', () => {
    for (const timeZone of ['Asia/Tokyo', 'UTC', 'America/New_York', 'Australia/Lord_Howe']) {
      for (const value of ['2026-01-01T09:00', '2026-03-08T12:15', '2026-11-01T12:15', '2026-04-05T03:45']) {
        const instant = Instant.fromLocalDateTime(value, timeZone)!;
        expect(Instant.toLocalDateTime(instant, timeZone).replace(' ', 'T')).toBe(value);
      }
    }
  });

  it.each([
    '',
    'not a date',
    '2026-01-01',
    '2026-01-01 09:00',
    '2026-13-01T09:00',
    '2026-02-30T09:00',
    '2026-01-01T24:00',
    '2026-01-01T09:60',
  ])(
    '読めない値 %j は undefined にする',
    (value) => {
      expect(Instant.fromLocalDateTime(value, 'Asia/Tokyo')).toBeUndefined();
    },
  );
});

describe('Instant.toHourInTimeZone', () => {
  it('同じ瞬間を、タイムゾーンごとの時（0 から 23）にする', () => {
    const instant = Instant.orThrow(Date.UTC(2026, 10, 4, 21, 30));

    expect(Instant.toHourInTimeZone(instant, 'Asia/Tokyo')).toBe(6);
    expect(Instant.toHourInTimeZone(instant, 'UTC')).toBe(21);
    expect(Instant.toHourInTimeZone(instant, 'America/New_York')).toBe(16);
  });

  it('現地の 0 時は 24 ではなく 0 にする', () => {
    expect(Instant.toHourInTimeZone(Instant.orThrow(Date.UTC(2026, 10, 4, 15, 0)), 'Asia/Tokyo')).toBe(0);
  });

  it('夏時間の切り替えの前後で、現地の時を返す', () => {
    expect(Instant.toHourInTimeZone(Instant.orThrow(Date.UTC(2026, 0, 15, 12, 0)), 'America/New_York')).toBe(7);
    expect(Instant.toHourInTimeZone(Instant.orThrow(Date.UTC(2026, 6, 15, 12, 0)), 'America/New_York')).toBe(8);
  });
});
