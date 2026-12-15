import { describe, expect, it } from 'vitest';

import { cycle, detailHeights, settle, snapHeights, splitDrag } from './sheet.ts';

const heights = snapHeights(800, 180);

describe('snapHeights', () => {
  it('peek・半分・全体の高さを出す', () => {
    expect(heights).toEqual({ peek: 180, half: 400, full: 800 });
  });
  it('peek が入れ物より高ければ入れ物に合わせる', () => {
    expect(snapHeights(150, 180)).toEqual({ peek: 150, half: 150, full: 150 });
  });
  it('半分が peek より低くならない', () => {
    expect(snapHeights(300, 200).half).toBe(200);
  });
});

describe('settle', () => {
  it('ゆっくり離したらいちばん近い位置', () => {
    expect(settle(heights, 250, 0)).toBe('peek');
    expect(settle(heights, 350, 0)).toBe('half');
    expect(settle(heights, 700, 0)).toBe('full');
  });
  it('上に払ったら次に広い位置', () => {
    expect(settle(heights, 200, 1)).toBe('half');
    expect(settle(heights, 420, 1)).toBe('full');
    expect(settle(heights, 800, 1)).toBe('full');
  });
  it('下に払ったら次に狭い位置', () => {
    expect(settle(heights, 780, -1)).toBe('half');
    expect(settle(heights, 380, -1)).toBe('peek');
    expect(settle(heights, 180, -1)).toBe('peek');
  });
});

describe('cycle', () => {
  it('広げていき、全体の次は畳む', () => {
    expect(cycle('peek')).toBe('half');
    expect(cycle('half')).toBe('full');
    expect(cycle('full')).toBe('peek');
  });
});

describe('detailHeights', () => {
  it('中身が短ければ、中身の高さで半分に出す', () => {
    expect(detailHeights(300, 800, 80)).toEqual({ peek: 0, half: 300, full: 720 });
  });
  it('中身が長ければ、入れ物の 6 割で止める', () => {
    expect(detailHeights(1200, 800, 80).half).toBe(480);
  });
  it('半分が広げきった高さを超えない', () => {
    expect(detailHeights(1200, 300, 200)).toEqual({ peek: 0, half: 100, full: 100 });
  });
  it('払って下げれば閉じる位置まで下がる', () => {
    expect(settle(detailHeights(300, 800, 80), 280, -1)).toBe('peek');
  });
});

describe('splitDrag', () => {
  const heights = snapHeights(800, 120);

  it('広げきるまでは、シートの高さだけを変える', () => {
    expect(splitDrag(heights, 500, 0)).toEqual({ height: 500, scroll: 0 });
  });

  it('広げきってもまだ引き上げているぶんは、一覧のスクロールに回す', () => {
    expect(splitDrag(heights, 950, 30)).toEqual({ height: 800, scroll: 180 });
  });

  it('下げきっても一覧はスクロールさせない', () => {
    expect(splitDrag(heights, 50, 30)).toEqual({ height: 120, scroll: 30 });
  });
});
