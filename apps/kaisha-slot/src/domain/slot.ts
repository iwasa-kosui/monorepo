import { type Back, type Company, companyName, findCompany, type Front } from './company.ts';

export type Reel<T> =
  | { readonly status: 'spinning' }
  | { readonly status: 'stopped'; readonly symbol: T };

export type SlotState = {
  readonly front: Reel<Front>;
  readonly back: Reel<Back>;
  readonly spinCount: number;
  readonly collected: ReadonlySet<Company>;
  /** 当たったときの回転数を、古い順に並べたもの */
  readonly hitsAt: readonly number[];
};

export type SlotAction =
  | { readonly type: 'pullLever' }
  | { readonly type: 'stopFront'; readonly symbol: Front }
  | { readonly type: 'stopBack'; readonly symbol: Back };

export type Outcome =
  | { readonly kind: 'ready' }
  | { readonly kind: 'spinning' }
  | { readonly kind: 'hit'; readonly company: Company }
  | { readonly kind: 'miss'; readonly name: string };

export const initialSlotState: SlotState = {
  front: { status: 'stopped', symbol: 'カケ' },
  back: { status: 'stopped', symbol: 'ハシ' },
  spinCount: 0,
  collected: new Set(),
  hitsAt: [],
};

const stopped = <T>(symbol: T): Reel<T> => ({ status: 'stopped', symbol });

/** 両方のリールが止まったときに当たりなら、当たりの履歴と当てた会社に加える */
const settle = (state: SlotState): SlotState => {
  if (state.front.status !== 'stopped' || state.back.status !== 'stopped') {
    return state;
  }
  const company = findCompany(state.front.symbol, state.back.symbol);
  if (company === undefined) {
    return state;
  }
  return {
    ...state,
    collected: new Set([...state.collected, company]),
    hitsAt: [...state.hitsAt, state.spinCount],
  };
};

export const slotReducer = (state: SlotState, action: SlotAction): SlotState => {
  switch (action.type) {
    case 'pullLever': {
      if (state.front.status === 'spinning' || state.back.status === 'spinning') {
        return state;
      }
      return {
        ...state,
        front: { status: 'spinning' },
        back: { status: 'spinning' },
        spinCount: state.spinCount + 1,
      };
    }
    case 'stopFront': {
      if (state.front.status !== 'spinning') {
        return state;
      }
      return settle({ ...state, front: stopped(action.symbol) });
    }
    case 'stopBack': {
      if (state.back.status !== 'spinning') {
        return state;
      }
      return settle({ ...state, back: stopped(action.symbol) });
    }
  }
};

export const isSpinning = (state: SlotState): boolean =>
  state.front.status === 'spinning' || state.back.status === 'spinning';

export const outcomeOf = (state: SlotState): Outcome => {
  if (state.spinCount === 0) {
    return { kind: 'ready' };
  }
  if (state.front.status !== 'stopped' || state.back.status !== 'stopped') {
    return { kind: 'spinning' };
  }
  const company = findCompany(state.front.symbol, state.back.symbol);
  if (company === undefined) {
    return { kind: 'miss', name: companyName({ front: state.front.symbol, back: state.back.symbol }) };
  }
  return { kind: 'hit', company };
};
