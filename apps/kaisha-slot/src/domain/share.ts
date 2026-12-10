export const SITE_URL = 'https://slot.kosui.me/';
export const HASHTAG = 'カガツク';

export type ShareSnapshot = {
  /** 直前の回転で当たった社名。当たっていなければ undefined */
  readonly hit: { readonly legalName: string; readonly slug: string } | undefined;
  readonly games: number;
  readonly found: number;
  readonly total: number;
  /** メダルの収支 */
  readonly balance: number;
  /** 台パンの回数 */
  readonly slams: number;
  /** この当たりで全社そろった */
  readonly complete: boolean;
};

const signed = (value: number): string => (value > 0 ? `+${value}` : value < 0 ? `${value}` : '±0');

/** 投稿する本文。URL とハッシュタグは含めない（投稿先ごとに付け方が違うため）。 */
export const shareText = ({ hit, games, found, total, balance, slams, complete }: ShareSnapshot): string => {
  const slammed = slams > 0 ? `、台パン${slams}回` : '';
  if (hit !== undefined && complete) {
    return `カガツクで全${total}社コンプリート！最後は${hit.legalName}（${games}回転、収支${
      signed(balance)
    }枚${slammed}）`;
  }
  if (hit !== undefined) {
    return `${hit.legalName}が${games}回転目でそろった（${found}/${total}社、収支${signed(balance)}枚${slammed}）`;
  }
  if (found > 0) {
    return `カガツクで${found}/${total}社そろえた（${games}回転、収支${signed(balance)}枚${slammed}）`;
  }
  if (slams > 0) {
    return `カガツクで台パン${slams}回（${games}回転、収支${signed(balance)}枚）`;
  }
  return '「カ」ではじまる実在の社名をそろえるスロット';
};

/** 当たった社名ごとのページ。カードの画像がその社名になる。 */
export const hitPageUrl = (slug: string): string => `${SITE_URL}hit/${slug}/`;

/** シェアするページ。当たった直後なら、その社名のページ */
export const shareUrl = ({ hit }: Pick<ShareSnapshot, 'hit'>): string =>
  hit === undefined ? SITE_URL : hitPageUrl(hit.slug);

/** X の投稿画面。本文・URL・ハッシュタグを別々に渡す。 */
export const xIntentUrl = (text: string, url: string): string => {
  const params = new URLSearchParams({ text, url, hashtags: HASHTAG });
  return `https://x.com/intent/tweet?${params.toString()}`;
};

/** Bluesky の投稿画面。本文に URL とハッシュタグも入れる。 */
export const blueskyIntentUrl = (text: string, url: string): string => {
  const params = new URLSearchParams({ text: `${text}\n#${HASHTAG}\n${url}` });
  return `https://bsky.app/intent/compose?${params.toString()}`;
};

/** 端末の共有メニューとクリップボードに渡す文。 */
export const plainShareText = (text: string, url: string): string => `${text} #${HASHTAG} ${url}`;
