import { fromSave, toSave } from '../domain/save.ts';
import type { SlotState } from '../domain/slot.ts';

const KEY = 'kagatsuku:save';

/** セーブを読む。なければ、または読めなければ undefined */
export const loadGame = (): SlotState | undefined => {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw === null ? undefined : fromSave(JSON.parse(raw));
  } catch {
    // プライベートブラウズなどで localStorage が使えなくても遊べるようにする
    return undefined;
  }
};

/** 止まっているときだけ書く。回っている最中は、直前に止まったところが残る */
export const saveGame = (state: SlotState): void => {
  const data = toSave(state);
  if (data === undefined) {
    return;
  }
  try {
    window.localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // 書けなくても遊びは続ける
  }
};
