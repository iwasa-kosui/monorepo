import { describe, expect, it } from 'vitest';

import { COMPANIES } from './company.ts';
import { fromSave, toSave } from './save.ts';
import { initialSlotState, slotReducer, type SlotState } from './slot.ts';

const [first, second] = COMPANIES;
if (first === undefined || second === undefined) {
  throw new Error('会社が足りない');
}

const played: SlotState = {
  ...initialSlotState,
  front: { status: 'stopped', symbol: second.front },
  back: { status: 'stopped', symbol: second.back },
  spinCount: 12,
  collected: new Set([first, second]),
  hitsAt: [3, 12],
  credit: 41,
  tray: 7,
  lent: 100,
  slams: 4,
};

/** JSON を通して読み戻す */
const roundTrip = (state: SlotState) => fromSave(JSON.parse(JSON.stringify(toSave(state))));

describe('セーブ', () => {
  it('止まっている台は、そのまま読み戻せる', () => {
    expect(roundTrip(played)).toEqual(played);
  });

  it('全社そろえた回転数も残る', () => {
    const completed = { ...played, completedAt: 12 };
    expect(roundTrip(completed)).toEqual(completed);
  });

  it('初めて当てた会社は残さない。読み戻しても説明は出ない', () => {
    expect(roundTrip({ ...played, discovered: second })?.discovered).toBeUndefined();
  });

  it('回っている最中はセーブしない', () => {
    expect(toSave(slotReducer(played, { type: 'pullLever' }))).toBeUndefined();
  });

  it.each([
    ['空', null],
    ['版がちがう', { ...toSave(played), version: 0 }],
    ['ない絵柄', { ...toSave(played), front: 'アイ' }],
    ['ない会社', { ...toSave(played), collected: ['nowhere'] }],
    ['負のメダル', { ...toSave(played), credit: -1 }],
    ['上限を超えたクレジット', { ...toSave(played), credit: 999 }],
    ['回転数より後の当たり', { ...toSave(played), hitsAt: [13] }],
  ])('%sのセーブは読まない', (_, data) => {
    expect(fromSave(data)).toBeUndefined();
  });
});
