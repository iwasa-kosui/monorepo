import { describe, expect, it } from 'vitest';

import { type InstallMemory, installMethod, parseMemory, recordVisit, shouldOffer, SNOOZE_DAYS } from './install.ts';

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const IPAD =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
const ANDROID =
  'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36';
const env = { maxTouchPoints: 5, standalone: false, canPrompt: false };

describe('installMethod', () => {
  it('ブラウザが確認画面を出せるなら prompt', () => {
    expect(installMethod({ ...env, userAgent: ANDROID, canPrompt: true })).toBe('prompt');
  });
  it('iPhone と iPad は共有メニューから追加してもらう', () => {
    expect(installMethod({ ...env, userAgent: IPHONE })).toBe('ios');
    expect(installMethod({ ...env, userAgent: IPAD })).toBe('ios');
  });
  it('タッチできない Mac は ios ではない', () => {
    expect(installMethod({ ...env, userAgent: IPAD, maxTouchPoints: 0 })).toBe('none');
  });
  it('もうホーム画面から開いているなら勧めない', () => {
    expect(installMethod({ ...env, userAgent: IPHONE, standalone: true })).toBe('none');
    expect(installMethod({ ...env, userAgent: ANDROID, standalone: true, canPrompt: true })).toBe('none');
  });
  it('アプリ内ブラウザでは勧めない', () => {
    expect(installMethod({ ...env, userAgent: `${IPHONE} Line/14.0.0` })).toBe('none');
    expect(installMethod({ ...env, userAgent: `${IPHONE} Instagram 300.0` })).toBe('none');
  });
  it('確認画面を出せないほかのブラウザでは勧めない', () => {
    expect(installMethod({ ...env, userAgent: ANDROID })).toBe('none');
  });
});

describe('recordVisit', () => {
  const first = recordVisit({ visits: 0, installed: false }, new Date(2026, 11, 13, 9));
  it('来た日を数える', () => {
    expect(first).toEqual({ visits: 1, lastDay: '2026-12-13', installed: false });
  });
  it('同じ日に何度開いても 1 回', () => {
    expect(recordVisit(first, new Date(2026, 11, 13, 23))).toBe(first);
  });
  it('別の日に来たら増やす', () => {
    expect(recordVisit(first, new Date(2026, 11, 14, 0)).visits).toBe(2);
  });
});

describe('parseMemory', () => {
  it('保存が無い・壊れているときは最初から', () => {
    expect(parseMemory(null)).toEqual({ visits: 0, installed: false });
    expect(parseMemory('{')).toEqual({ visits: 0, installed: false });
    expect(parseMemory('{"visits":"x"}')).toEqual({ visits: 0, installed: false });
  });
  it('保存した内容を読む', () => {
    const memory: InstallMemory = { visits: 3, lastDay: '2026-12-01', dismissedAt: 1, installed: false };
    expect(parseMemory(JSON.stringify(memory))).toEqual(memory);
  });
});

describe('shouldOffer', () => {
  const now = new Date(2026, 11, 13);
  const base = { method: 'prompt' as const, engaged: false, now };
  const memory: InstallMemory = { visits: 1, installed: false };
  it('初めて来て、まだ何も見ていないうちは勧めない', () => {
    expect(shouldOffer({ ...base, memory })).toBe(false);
  });
  it('場所を開いたら勧める', () => {
    expect(shouldOffer({ ...base, memory, engaged: true })).toBe(true);
  });
  it('別の日にまた来たら勧める', () => {
    expect(shouldOffer({ ...base, memory: { ...memory, visits: 2 } })).toBe(true);
  });
  it('追加できない環境や、追加済みなら勧めない', () => {
    expect(shouldOffer({ ...base, method: 'none', memory: { ...memory, visits: 5 } })).toBe(false);
    expect(shouldOffer({ ...base, memory: { ...memory, visits: 5, installed: true } })).toBe(false);
  });
  it('「今はしない」から一定の日数は勧めない', () => {
    const day = 86_400_000;
    const dismissed = (daysAgo: number) => ({ ...memory, visits: 5, dismissedAt: now.getTime() - daysAgo * day });
    expect(shouldOffer({ ...base, memory: dismissed(SNOOZE_DAYS - 1) })).toBe(false);
    expect(shouldOffer({ ...base, memory: dismissed(SNOOZE_DAYS) })).toBe(true);
  });
});
