import { describe, expect, it } from 'vitest';

import { initialSlotState, outcomeOf, type SlotAction, slotReducer, type SlotState } from './slot.ts';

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
