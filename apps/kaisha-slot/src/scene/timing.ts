/**
 * 当たりの演出の時間割。光（slotScene）と音（sound）が同じ数字を使い、拍をそろえる。
 * 秒はどれも、当たりが決まった瞬間から数える。
 */

/** 当たりが決まったら、まず台の明かりを全部落とす秒数 */
export const HIT_BLACKOUT_SECONDS = 0.35;
/** 全社コンプリートは、真っ暗なまま止まって見せる（フリーズ） */
export const COMPLETE_FREEZE_SECONDS = 1.6;

/** 払い出しを1枚数える間隔。7セグの数字とメダルの音がこの速さで進む */
export const PAYOUT_STEP = 0.045;

/** ファンファーレの音の間隔 */
export const FANFARE_STEP = 0.09;
/** ファンファーレの音の数 */
export const FANFARE_LENGTH = 8;
/** ファンファーレの最後の和音 */
export const FANFARE_CHORD_AT = 0.74;
/** 全社コンプリートは、ファンファーレを2回鳴らす。2回目の始まり */
export const COMPLETE_SECOND_ROUND_AT = 0.8;
/** 全社コンプリートの最後の和音 */
export const COMPLETE_CHORD_AT = 1.65;

const fanfare = (offset: number): number[] =>
  Array.from({ length: FANFARE_LENGTH }, (_, index) => offset + index * FANFARE_STEP);

/** 明かりが戻ってから、音が鳴る時刻。ランプはこの拍で光る */
export const HIT_BEATS: readonly number[] = [...fanfare(0), FANFARE_CHORD_AT];
export const COMPLETE_BEATS: readonly number[] = [
  ...fanfare(0),
  ...fanfare(COMPLETE_SECOND_ROUND_AT),
  COMPLETE_CHORD_AT,
];

/** 当たりが決まってから、明かりと音が戻るまでの秒数 */
export const darkSecondsOf = (complete: boolean): number => complete ? COMPLETE_FREEZE_SECONDS : HIT_BLACKOUT_SECONDS;

/** いまの時刻での拍の強さ。音が鳴った瞬間に 1、すぐに落ちる */
export const beatAt = (beats: readonly number[], seconds: number): number => {
  let strongest = 0;
  for (const beat of beats) {
    if (beat <= seconds) {
      strongest = Math.max(strongest, Math.exp(-(seconds - beat) * 14));
    }
  }
  return strongest;
};
