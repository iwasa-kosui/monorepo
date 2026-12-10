import { type Back, COMPANIES, type Company, companyName, findCompany, type Front } from './company.ts';

/** 1回転に賭ける枚数 */
export const BET = 3;
/** 当たりの払い出し枚数 */
export const PAYOUT = 40;
/** 全社そろえたときのボーナス */
export const COMPLETE_BONUS = 200;
/** クレジットに貯められる上限。超えた分は下皿に出る */
export const CREDIT_MAX = 300;
/** 1回に借りる枚数 */
export const LEND_UNIT = 50;

export type Reel<T> =
  | { readonly status: 'spinning' }
  | { readonly status: 'stopped'; readonly symbol: T };

const stopped = <T>(symbol: T): Reel<T> => ({ status: 'stopped', symbol });

export type SlotState = {
  readonly front: Reel<Front>;
  readonly back: Reel<Back>;
  readonly spinCount: number;
  readonly collected: ReadonlySet<Company>;
  /** 当たったときの回転数を、古い順に並べたもの */
  readonly hitsAt: readonly number[];
  /** 台に貯まっているメダル */
  readonly credit: number;
  /** 下皿にあるメダル */
  readonly tray: number;
  /** これまでに借りたメダル */
  readonly lent: number;
  /** 直前の回転で初めて当てた会社。2回目以降の当たりや、はずれのときは undefined */
  readonly discovered: Company | undefined;
  /** 全社そろえたときの回転数。まだなら undefined */
  readonly completedAt: number | undefined;
  /** 台を叩いた回数 */
  readonly slams: number;
};

export type SlotAction =
  | { readonly type: 'pullLever' }
  /** 投入口。下皿のメダルを入れ、下皿もなければ借りる */
  | { readonly type: 'insert' }
  /** 台パン。何も起きないが、回数は残る */
  | { readonly type: 'slam' }
  /** 最初からやり直す。リールは止まっている場所のまま */
  | { readonly type: 'reset' }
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
  // 最初の50枚は借りたもの
  credit: LEND_UNIT,
  tray: 0,
  lent: LEND_UNIT,
  discovered: undefined,
  completedAt: undefined,
  slams: 0,
};

/** 共有されたページから来たときは、その会社がそろった台から始める。セーブがあれば、その続きから */
export const initialStateFor = (company: Company | undefined, base: SlotState = initialSlotState): SlotState =>
  company === undefined ? base : { ...base, front: stopped(company.front), back: stopped(company.back) };

/** 払い出しを、クレジットの上限まで入れて、あふれた分を下皿に出す */
const pay = (state: SlotState, medals: number): SlotState => {
  const credit = Math.min(CREDIT_MAX, state.credit + medals);
  return { ...state, credit, tray: state.tray + medals - (credit - state.credit) };
};

/** 両方のリールが止まったときに当たりなら、当たりの履歴と当てた会社に加える */
const settle = (state: SlotState): SlotState => {
  if (state.front.status !== 'stopped' || state.back.status !== 'stopped') {
    return state;
  }
  const company = findCompany(state.front.symbol, state.back.symbol);
  if (company === undefined) {
    return state;
  }
  const collected = new Set([...state.collected, company]);
  // この当たりで全社そろったら、ボーナスも払い出す
  const completes = state.completedAt === undefined && collected.size === COMPANIES.length;
  return pay(
    {
      ...state,
      collected,
      hitsAt: [...state.hitsAt, state.spinCount],
      discovered: state.collected.has(company) ? undefined : company,
      completedAt: completes ? state.spinCount : state.completedAt,
    },
    completes ? PAYOUT + COMPLETE_BONUS : PAYOUT,
  );
};

export const slotReducer = (state: SlotState, action: SlotAction): SlotState => {
  switch (action.type) {
    case 'pullLever': {
      if (!canSpin(state)) {
        return state;
      }
      return {
        ...state,
        front: { status: 'spinning' },
        back: { status: 'spinning' },
        spinCount: state.spinCount + 1,
        credit: state.credit - BET,
        discovered: undefined,
      };
    }
    case 'insert': {
      const room = CREDIT_MAX - state.credit;
      if (room === 0) {
        return state;
      }
      if (state.tray > 0) {
        const moved = Math.min(room, state.tray);
        return { ...state, credit: state.credit + moved, tray: state.tray - moved };
      }
      // 下皿が空のときだけ借りる。賭けられるうちは借りない
      if (state.credit >= BET) {
        return state;
      }
      return { ...pay(state, LEND_UNIT), lent: state.lent + LEND_UNIT };
    }
    case 'slam':
      return { ...state, slams: state.slams + 1 };
    case 'reset':
      if (state.front.status !== 'stopped' || state.back.status !== 'stopped') {
        return state;
      }
      return { ...initialSlotState, front: state.front, back: state.back };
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

export const canSpin = (state: SlotState): boolean => !isSpinning(state) && state.credit >= BET;

/** 手持ち（クレジットと下皿）から、借りた分を引いたもの */
export const balanceOf = (state: SlotState): number => state.credit + state.tray - state.lent;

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

/** 直前の回転で、全社そろった */
export const justCompleted = (state: SlotState): boolean =>
  state.completedAt !== undefined && state.completedAt === state.spinCount && !isSpinning(state);
