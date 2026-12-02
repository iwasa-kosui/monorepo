import { describe, expect, it } from 'vitest';

import { Instant } from '../../instant/instant.ts';
import { secondsUntilNextDay } from '../usageLimit.ts';

const at = (...parts: Parameters<typeof Date.UTC>) => Instant.orThrow(Date.UTC(...parts));

describe('secondsUntilNextDay', () => {
  describe('Asia/Tokyo', () => {
    const timeZone = 'Asia/Tokyo';

    it('日本時間の 0 時ちょうどは 24 時間後を返す', () => {
      expect(secondsUntilNextDay(at(2026, 10, 3, 15, 0, 0, 0), timeZone)).toBe(86_400);
    });

    it('日本時間の 23:59:59.500 は 1 秒に切り上げる', () => {
      expect(secondsUntilNextDay(at(2026, 10, 4, 14, 59, 59, 500), timeZone)).toBe(1);
    });

    it('日本時間の正午は 12 時間後を返す', () => {
      expect(secondsUntilNextDay(at(2026, 10, 4, 3, 0, 0, 0), timeZone)).toBe(12 * 60 * 60);
    });

    it('UTC の 0 時は日本時間の 9 時なので 15 時間後を返す', () => {
      expect(secondsUntilNextDay(at(2026, 10, 4, 0, 0, 0, 0), timeZone)).toBe(15 * 60 * 60);
    });
  });

  describe('UTC', () => {
    it('UTC の 0 時ちょうどは 24 時間後、23:59:59.500 は 1 秒を返す', () => {
      expect(secondsUntilNextDay(at(2026, 10, 4, 0, 0, 0, 0), 'UTC')).toBe(86_400);
      expect(secondsUntilNextDay(at(2026, 10, 4, 23, 59, 59, 500), 'UTC')).toBe(1);
    });
  });

  describe('America/New_York', () => {
    const timeZone = 'America/New_York';

    it('冬は UTC 5:00、夏は UTC 4:00 に切り替わる', () => {
      expect(secondsUntilNextDay(at(2026, 0, 15, 4, 59, 59, 500), timeZone)).toBe(1);
      expect(secondsUntilNextDay(at(2026, 5, 15, 3, 59, 59, 500), timeZone)).toBe(1);
    });

    it('夏時間が始まる日は 23 時間、終わる日は 25 時間ある', () => {
      expect(secondsUntilNextDay(at(2026, 2, 8, 5, 0, 0, 0), timeZone)).toBe(23 * 60 * 60);
      expect(secondsUntilNextDay(at(2026, 10, 1, 4, 0, 0, 0), timeZone)).toBe(25 * 60 * 60);
    });
  });
});
