import type { Place } from './place.ts';

/** 割引の条件での絞り込み */
export const CONDITION_IDS = ['free', 'assistantFree', 'mirairo', 'certificate', 'openToAll'] as const;
export type ConditionId = (typeof CONDITION_IDS)[number];

export type ConditionInfo = Readonly<{
  id: ConditionId;
  /** チップに出す短い名前 */
  label: string;
  description: string;
  /** 検索で当てる別の言い方 */
  keywords: readonly string[];
}>;

const INFO: Readonly<Record<ConditionId, ConditionInfo>> = {
  free: { id: 'free', label: '本人無料', description: '手帳を持つ本人が無料', keywords: ['無料', 'むりょう', 'タダ'] },
  assistantFree: {
    id: 'assistantFree',
    label: '介助者も無料',
    description: '付き添いの人が無料',
    keywords: ['介助者無料', '付添無料', '付き添い無料', '同伴者無料'],
  },
  mirairo: {
    id: 'mirairo',
    label: 'ミライロID可',
    description: '手帳の代わりにミライロIDのアプリを見せられる',
    keywords: ['ミライロ', 'ミライロID', 'アプリ'],
  },
  certificate: {
    id: 'certificate',
    label: '受給者証・難病も可',
    description: '障害者手帳のほか、受給者証や指定難病の証明でも割引になる',
    keywords: ['受給者証', '難病', '特定疾患'],
  },
  openToAll: {
    id: 'openToAll',
    label: '住民以外も対象',
    description: 'その自治体に住んでいなくても割引になる',
    keywords: ['誰でも', '市外', '区外'],
  },
};

const text = (place: Place): string => place.discounts.map((d) => `${d.label} ${d.note ?? ''}`).join(' ');

// 「受給者証は対象外」のような打ち消しは、割引の対象に数えない
const CERTIFICATE = /受給者証|難病|特定疾患/;
const CERTIFICATE_DENIED = /(?:受給者証|難病|特定疾患)[^。、・]{0,12}(?:対象外|不可|除く|使えません|利用できません)/;

// 「ミライロIDは不可」も同じく数えない。「被爆者健康手帳はミライロIDの対象外」は手帳のほうの話なので、打ち消しとはみなさない
const MIRAIRO = /ミライロ/;
const MIRAIRO_DENIED =
  /ミライロ(?:ID)?(?:アプリ)?(?:の(?:提示|利用|使用))?[はも]?(?:不可|対象外|非対応|使えない|使えません|利用できない|利用できません)/;

const TESTS: Readonly<Record<ConditionId, (place: Place) => boolean>> = {
  free: (p) => p.discounts.some((d) => d.target === 'disabled' && d.free),
  assistantFree: (p) => p.discounts.some((d) => d.target === 'assistant' && d.free),
  // 制度が複数あるときは、どれか 1 つで使えればよいので、割引ごとに見る
  mirairo: (p) =>
    p.discounts.some((d) => {
      const t = `${d.label} ${d.note ?? ''}`;
      return MIRAIRO.test(t) && !MIRAIRO_DENIED.test(t);
    }),
  certificate: (p) => {
    const t = text(p);
    return CERTIFICATE.test(t) && !CERTIFICATE_DENIED.test(t);
  },
  openToAll: (p) => p.discounts.some((d) => d.residentsOnly !== true),
};

export const Condition = {
  ids: CONDITION_IDS,
  info: (id: ConditionId): ConditionInfo => INFO[id],
  all: (): readonly ConditionInfo[] => CONDITION_IDS.map((id) => INFO[id]),
  matches: (place: Place, id: ConditionId): boolean => TESTS[id](place),
  /** その場所が満たす条件 */
  of: (place: Place): ConditionId[] => CONDITION_IDS.filter((id) => TESTS[id](place)),
  /** 住民だけが対象の割引しかない場所か */
  residentsOnly: (place: Place): boolean => !TESTS.openToAll(place),
} as const;
