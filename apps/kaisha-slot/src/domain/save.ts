import { BACKS, type Company, findCompanyBySlug, FRONTS } from './company.ts';
import { CREDIT_MAX, isSpinning, type SlotState } from './slot.ts';

/** 形が変わったら上げる。合わないセーブは読まずに捨てる */
const VERSION = 1;

/** localStorage に置く形。会社は slug で持つ */
export type SaveData = {
  readonly version: typeof VERSION;
  readonly front: string;
  readonly back: string;
  readonly spinCount: number;
  readonly collected: readonly string[];
  readonly hitsAt: readonly number[];
  readonly credit: number;
  readonly tray: number;
  readonly lent: number;
  readonly completedAt: number | null;
  readonly slams: number;
};

/** 回っている最中は残さない。止まったところだけをセーブする */
export const toSave = (state: SlotState): SaveData | undefined => {
  if (isSpinning(state) || state.front.status !== 'stopped' || state.back.status !== 'stopped') {
    return undefined;
  }
  return {
    version: VERSION,
    front: state.front.symbol,
    back: state.back.symbol,
    spinCount: state.spinCount,
    collected: [...state.collected].map((company) => company.slug),
    hitsAt: state.hitsAt,
    credit: state.credit,
    tray: state.tray,
    lent: state.lent,
    completedAt: state.completedAt ?? null,
    slams: state.slams,
  };
};

const isCount = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

const oneOf = <T extends string>(choices: readonly T[], value: unknown): T | undefined =>
  choices.find((choice) => choice === value);

/** セーブを読む。壊れていたり古かったりしたら undefined */
export const fromSave = (data: unknown): SlotState | undefined => {
  if (!isRecord(data) || data['version'] !== VERSION) {
    return undefined;
  }
  const front = oneOf(FRONTS, data['front']);
  const back = oneOf(BACKS, data['back']);
  const { spinCount, collected, hitsAt, credit, tray, lent, completedAt, slams } = data;
  if (
    front === undefined
    || back === undefined
    || !isCount(spinCount)
    || !Array.isArray(collected)
    || !Array.isArray(hitsAt)
    || !hitsAt.every((at): at is number => isCount(at) && at <= spinCount)
    || !isCount(credit)
    || credit > CREDIT_MAX
    || !isCount(tray)
    || !isCount(lent)
    || !isCount(slams)
    || !(completedAt === null || (isCount(completedAt) && completedAt <= spinCount))
  ) {
    return undefined;
  }
  const companies = collected.map((slug) => (typeof slug === 'string' ? findCompanyBySlug(slug) : undefined));
  if (!companies.every((company): company is Company => company !== undefined)) {
    return undefined;
  }
  return {
    front: { status: 'stopped', symbol: front },
    back: { status: 'stopped', symbol: back },
    spinCount,
    collected: new Set(companies),
    hitsAt,
    credit,
    tray,
    lent,
    discovered: undefined,
    completedAt: completedAt ?? undefined,
    slams,
  };
};
