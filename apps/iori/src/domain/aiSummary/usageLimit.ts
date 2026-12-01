import type { RA } from '@iwasa-kosui/result';

import { Instant } from '../instant/instant.ts';
import type { UserId } from '../user/userId.ts';

export const DAILY_SUMMARY_LIMIT = 20;

export type AiSummaryUsageReservation = Readonly<{ allowed: boolean; count: number }>;

export type AiSummaryUsageRecorder = Readonly<{
  reserve: (input: Readonly<{ userId: UserId; day: string; limit: number }>) => RA<AiSummaryUsageReservation, never>;
  read: (input: Readonly<{ userId: UserId; day: string }>) => RA<number, never>;
}>;

export const secondsUntilNextDay = (now: Instant, timeZone: string): number =>
  Math.ceil((Instant.startOfNextLocalDay(now, timeZone) - now) / 1000);
