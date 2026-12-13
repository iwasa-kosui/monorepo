import { z } from 'zod';

/**
 * 「ホーム画面に追加」を勧めるかどうかの判断。
 * ブラウザの API に触れる部分は useInstallPrompt に置き、ここは入力から結果を決めるだけにする。
 */

/** 追加のしかた。prompt はブラウザの確認画面を出せる、ios は共有メニューから追加してもらう */
export type InstallMethod = 'prompt' | 'ios' | 'none';

const IOS = /iPhone|iPad|iPod/;
// アプリ内ブラウザ（LINE・Facebook・Instagram）はホーム画面に追加できない
const IN_APP = /\bLine\/|FBAN|FBAV|Instagram/;

export const installMethod = (
  env: Readonly<{ userAgent: string; maxTouchPoints: number; standalone: boolean; canPrompt: boolean }>,
): InstallMethod => {
  if (env.standalone) return 'none';
  if (env.canPrompt) return 'prompt';
  if (IN_APP.test(env.userAgent)) return 'none';
  // iPadOS の Safari は Mac と同じ UA を名乗るので、タッチできるかで見分ける
  const ios = IOS.test(env.userAgent) || (env.userAgent.includes('Macintosh') && env.maxTouchPoints > 1);
  return ios ? 'ios' : 'none';
};

export const InstallMemory = z.object({
  /** 来た日の数（同じ日に何度開いても 1 回） */
  visits: z.number().int().nonnegative(),
  /** 最後に来た日（YYYY-MM-DD、端末の時刻で） */
  lastDay: z.string().optional(),
  /** 「今はしない」を選んだ時刻（ミリ秒） */
  dismissedAt: z.number().optional(),
  installed: z.boolean(),
});
export type InstallMemory = z.infer<typeof InstallMemory>;

const EMPTY: InstallMemory = { visits: 0, installed: false };

export const parseMemory = (raw: string | null): InstallMemory => {
  if (raw === null) return EMPTY;
  try {
    const parsed = InstallMemory.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : EMPTY;
  } catch {
    return EMPTY;
  }
};

const dayOf = (now: Date): string =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

/** 今日来たことを記録する。同じ日なら数は増やさない */
export const recordVisit = (memory: InstallMemory, now: Date): InstallMemory => {
  const day = dayOf(now);
  return memory.lastDay === day ? memory : { ...memory, visits: memory.visits + 1, lastDay: day };
};

/** 「今はしない」を選んでから、もう一度勧めるまでの日数 */
export const SNOOZE_DAYS = 30;

/**
 * 勧めるのは、別の日にもう一度来てくれたとき（続けて使いそうなとき）か、
 * 今回の訪問で場所を開いて中身を見たとき（役に立ったと分かったとき）。
 */
export const shouldOffer = (
  input: Readonly<{ method: InstallMethod; memory: InstallMemory; engaged: boolean; now: Date }>,
): boolean => {
  const { method, memory, engaged, now } = input;
  if (method === 'none' || memory.installed) return false;
  if (memory.dismissedAt !== undefined && now.getTime() - memory.dismissedAt < SNOOZE_DAYS * 86_400_000) {
    return false;
  }
  return memory.visits >= 2 || engaged;
};
