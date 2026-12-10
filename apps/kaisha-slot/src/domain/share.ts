export const SITE_URL = 'https://slot.kosui.me/';
export const HASHTAG = '社名スロット';

export type ShareSnapshot = {
  /** 直前の回転で当たった社名。当たっていなければ undefined */
  readonly hit: string | undefined;
  readonly games: number;
  readonly found: number;
  readonly total: number;
};

/** 投稿する本文。URL とハッシュタグは含めない（投稿先ごとに付け方が違うため）。 */
export const shareText = ({ hit, games, found, total }: ShareSnapshot): string => {
  if (hit !== undefined) {
    return `株式会社${hit}が${games}回転目でそろった（${found}/${total}社）`;
  }
  if (found > 0) {
    return `社名スロットで${found}/${total}社そろえた（${games}回転）`;
  }
  return '「カ」ではじまる実在の社名をそろえるスロット';
};

/** X の投稿画面。本文・URL・ハッシュタグを別々に渡す。 */
export const xIntentUrl = (text: string): string => {
  const params = new URLSearchParams({ text, url: SITE_URL, hashtags: HASHTAG });
  return `https://x.com/intent/tweet?${params.toString()}`;
};

/** Bluesky の投稿画面。本文に URL とハッシュタグも入れる。 */
export const blueskyIntentUrl = (text: string): string => {
  const params = new URLSearchParams({ text: `${text}\n#${HASHTAG}\n${SITE_URL}` });
  return `https://bsky.app/intent/compose?${params.toString()}`;
};

/** 端末の共有メニューとクリップボードに渡す文。 */
export const plainShareText = (text: string): string => `${text} #${HASHTAG} ${SITE_URL}`;
