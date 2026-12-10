import { describe, expect, it } from 'vitest';

import { COMPANIES } from './company.ts';
import {
  balanceOf,
  BET,
  canSpin,
  COMPLETE_BONUS,
  CREDIT_MAX,
  initialSlotState,
  initialStateFor,
  justCompleted,
  LEND_UNIT,
  outcomeOf,
  PAYOUT,
  type SlotAction,
  slotReducer,
  type SlotState,
} from './slot.ts';

const run = (actions: readonly SlotAction[], from: SlotState = initialSlotState): SlotState =>
  actions.reduce(slotReducer, from);

describe('slotReducer', () => {
  it('レバーを引くと両方のリールが回る', () => {
    const state = run([{ type: 'pullLever' }]);
    expect(state.front.status).toBe('spinning');
    expect(state.back.status).toBe('spinning');
    expect(state.spinCount).toBe(1);
    expect(outcomeOf(state)).toEqual({ kind: 'spinning' });
  });

  it('回っている間はレバーを引いても回数が増えない', () => {
    const state = run([{ type: 'pullLever' }, { type: 'pullLever' }]);
    expect(state.spinCount).toBe(1);
  });

  it('止まっているリールは止められない', () => {
    const state = run([{ type: 'stopFront', symbol: 'カオ' }]);
    expect(state).toBe(initialSlotState);
  });

  it('実在する社名が揃うと当たりになり、図鑑に加わる', () => {
    const state = run([
      { type: 'pullLever' },
      { type: 'stopFront', symbol: 'カミ' },
      { type: 'stopBack', symbol: 'ナシ' },
    ]);
    const outcome = outcomeOf(state);
    expect(outcome.kind).toBe('hit');
    expect(state.collected.size).toBe(1);
  });

  it('揃わなければはずれになり、図鑑は増えない', () => {
    const state = run([
      { type: 'pullLever' },
      { type: 'stopBack', symbol: 'ハシ' },
      { type: 'stopFront', symbol: 'カミ' },
    ]);
    expect(outcomeOf(state)).toEqual({ kind: 'miss', name: 'カミハシ' });
    expect(state.collected.size).toBe(0);
    expect(state.hitsAt).toEqual([]);
  });

  it('同じ会社を二度当てても図鑑は増えない', () => {
    const hit: readonly SlotAction[] = [
      { type: 'pullLever' },
      { type: 'stopFront', symbol: 'カケ' },
      { type: 'stopBack', symbol: 'ハシ' },
    ];
    const state = run([...hit, ...hit]);
    expect(state.spinCount).toBe(2);
    expect(state.collected.size).toBe(1);
    expect(state.hitsAt).toEqual([1, 2]);
  });
});

describe('outcomeOf', () => {
  it('一度も回していなければ準備中', () => {
    expect(outcomeOf(initialSlotState)).toEqual({ kind: 'ready' });
  });
});

const miss: readonly SlotAction[] = [
  { type: 'pullLever' },
  { type: 'stopFront', symbol: 'カミ' },
  { type: 'stopBack', symbol: 'ハシ' },
];
const hit: readonly SlotAction[] = [
  { type: 'pullLever' },
  { type: 'stopFront', symbol: 'カケ' },
  { type: 'stopBack', symbol: 'ハシ' },
];
const repeat = (actions: readonly SlotAction[], times: number): readonly SlotAction[] =>
  Array.from({ length: times }, () => actions).flat();

describe('メダル', () => {
  it('最初は借りた50枚がクレジットにあり、収支は0', () => {
    expect(initialSlotState.credit).toBe(LEND_UNIT);
    expect(balanceOf(initialSlotState)).toBe(0);
  });

  it('1回転ごとに3枚賭ける', () => {
    const state = run(miss);
    expect(state.credit).toBe(LEND_UNIT - BET);
    expect(balanceOf(state)).toBe(-BET);
  });

  it('当たると40枚をクレジットに入れる', () => {
    const state = run(hit);
    expect(state.credit).toBe(LEND_UNIT - BET + PAYOUT);
    expect(state.tray).toBe(0);
    expect(balanceOf(state)).toBe(PAYOUT - BET);
  });

  it('クレジットは300枚まで。超えた分は下皿に出す', () => {
    const state = run(hit, { ...initialSlotState, credit: CREDIT_MAX - 10 });
    expect(state.credit).toBe(CREDIT_MAX);
    expect(state.tray).toBe(PAYOUT - BET - 10);
  });

  it('賭けられる枚数がなければ回らない', () => {
    const broke = run(repeat(miss, 16));
    expect(broke.credit).toBe(LEND_UNIT - BET * 16);
    expect(canSpin(broke)).toBe(false);
    expect(run([{ type: 'pullLever' }], broke)).toBe(broke);
  });

  it('投入口を押すと、下皿のメダルをクレジットの上限まで入れる', () => {
    const paid: SlotState = { ...initialSlotState, credit: CREDIT_MAX - 20, tray: 50 };
    const state = run([{ type: 'insert' }], paid);
    expect(state.credit).toBe(CREDIT_MAX);
    expect(state.tray).toBe(30);
    expect(balanceOf(state)).toBe(balanceOf(paid));
  });

  it('下皿が空でクレジットも足りなければ、50枚借りる', () => {
    const broke = run(repeat(miss, 16));
    const state = run([{ type: 'insert' }], broke);
    expect(state.credit).toBe(broke.credit + LEND_UNIT);
    expect(state.tray).toBe(0);
    expect(state.lent).toBe(LEND_UNIT * 2);
    expect(balanceOf(state)).toBe(balanceOf(broke));
  });

  it('まだ賭けられるうちは借りない', () => {
    const state = run(miss);
    expect(run([{ type: 'insert' }], state)).toBe(state);
  });
});

describe('初めて当てた会社', () => {
  it('初めて当てたときだけ discovered に入る', () => {
    const first = run(hit);
    expect(first.discovered).toMatchObject({ front: 'カケ', back: 'ハシ' });
    const second = run([...hit, ...hit]);
    expect(second.discovered).toBeUndefined();
  });

  it('次にレバーを引くと消える', () => {
    expect(run([...hit, { type: 'pullLever' }]).discovered).toBeUndefined();
  });

  it('はずれでは入らない', () => {
    expect(run(miss).discovered).toBeUndefined();
  });
});

describe('initialStateFor', () => {
  it('会社を渡すと、その社名がそろった台から始まる', () => {
    const company = COMPANIES[4];
    if (company === undefined) {
      throw new Error('会社が足りない');
    }
    const state = initialStateFor(company);
    expect(state.front).toEqual({ status: 'stopped', symbol: company.front });
    expect(state.back).toEqual({ status: 'stopped', symbol: company.back });
    // まだ回していないので、当たりにも図鑑にも数えない
    expect(outcomeOf(state)).toEqual({ kind: 'ready' });
    expect(state.collected.size).toBe(0);
  });

  it('会社がなければ、ふつうの最初の状態', () => {
    expect(initialStateFor(undefined)).toBe(initialSlotState);
  });

  it('セーブがあれば、その続きで会社をそろえる', () => {
    const company = COMPANIES[2];
    if (company === undefined) {
      throw new Error('会社が足りない');
    }
    const saved = { ...initialSlotState, spinCount: 30, credit: 12, slams: 2 };
    expect(initialStateFor(company, saved)).toMatchObject({ spinCount: 30, credit: 12, slams: 2 });
    expect(initialStateFor(undefined, saved)).toBe(saved);
  });
});

describe('リセット', () => {
  it('集めた会社もメダルも回数も、最初に戻す', () => {
    const company = COMPANIES[0];
    if (company === undefined) {
      throw new Error('会社が足りない');
    }
    const played: SlotState = {
      ...initialSlotState,
      front: { status: 'stopped', symbol: 'カヤ' },
      back: { status: 'stopped', symbol: 'ナビ' },
      spinCount: 20,
      collected: new Set([company]),
      hitsAt: [5],
      credit: 3,
      tray: 30,
      lent: 150,
      completedAt: 20,
      slams: 9,
    };
    expect(run([{ type: 'reset' }], played)).toEqual({ ...initialSlotState, front: played.front, back: played.back });
  });

  it('回っている最中はやり直せない', () => {
    const spinning = run([{ type: 'pullLever' }]);
    expect(run([{ type: 'reset' }], spinning)).toBe(spinning);
  });
});

describe('台パン', () => {
  it('叩いた回数だけが増え、メダルもリールも変わらない', () => {
    const state = run([{ type: 'pullLever' }]);
    const slammed = run([{ type: 'slam' }, { type: 'slam' }], state);
    expect(slammed).toEqual({ ...state, slams: 2 });
  });
});

describe('全社コンプリート', () => {
  const hitOf = (company: (typeof COMPANIES)[number]): SlotAction[] => [
    { type: 'pullLever' },
    { type: 'stopFront', symbol: company.front },
    { type: 'stopBack', symbol: company.back },
  ];
  const [last, ...rest] = [...COMPANIES].reverse();

  it('最後の1社をそろえた回転で、ボーナスも払い出す', () => {
    if (last === undefined) {
      throw new Error('会社がない');
    }
    const before = run(rest.flatMap(hitOf));
    expect(before.completedAt).toBeUndefined();
    expect(justCompleted(before)).toBe(false);

    const after = run(hitOf(last), before);
    expect(after.completedAt).toBe(COMPANIES.length);
    expect(justCompleted(after)).toBe(true);
    expect(balanceOf(after) - balanceOf(before)).toBe(PAYOUT + COMPLETE_BONUS - BET);
  });

  it('そろったあとの当たりでは、ボーナスも演出も出ない', () => {
    const completed = run(COMPANIES.flatMap(hitOf));
    const again = run(hitOf(COMPANIES[0]), completed);
    expect(again.completedAt).toBe(completed.completedAt);
    expect(justCompleted(again)).toBe(false);
    expect(balanceOf(again) - balanceOf(completed)).toBe(PAYOUT - BET);
  });
});
