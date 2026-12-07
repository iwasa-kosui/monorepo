import { Category } from '../domain/category.ts';
import type { Discount } from '../domain/discount.ts';
import { Genre } from '../domain/genre.ts';
import { Photo } from '../domain/photo.ts';
import { Place } from '../domain/place.ts';
import { sharePlace } from './share.ts';

const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<{ className: string; text: string }> = {},
  children: Node[] = [],
): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  if (props.className) node.className = props.className;
  if (props.text !== undefined) node.textContent = props.text;
  for (const child of children) node.append(child);
  return node;
};

const link = (href: string, text: string): HTMLAnchorElement => {
  const a = el('a', { text });
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
};

const button = (text: string, onClick: () => void, className = 'popup-button'): HTMLButtonElement => {
  const b = el('button', { text, className });
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
};

const WHEELCHAIR_LABEL: Record<string, string> = {
  yes: '車いすで利用できる',
  limited: '車いすで一部利用できる',
  no: '車いすでは利用しにくい',
};

export type PopupActions = Readonly<{
  /** この場所について投稿する */
  onPostHere: (place: Place) => void;
  /** 投稿を通報する */
  onReport: (place: Place) => Promise<void>;
  /** 投稿機能が使えるか */
  canPost: boolean;
}>;

const discountGroup = (origin: Discount['origin'], discounts: readonly Discount[]): HTMLElement => {
  const box = el('section', { className: `popup-group popup-group-${origin}` });
  // 確かめていない投稿だけは、そうと分かるように見出しを付ける
  if (origin === 'submission') box.append(el('h3', { className: 'popup-group-title', text: '利用者の投稿（未確認）' }));
  const list = el('ul', { className: 'popup-discounts' });
  for (const d of discounts) {
    const li = el('li');
    li.append(
      el('span', { className: 'popup-who', text: d.target === 'disabled' ? '本人' : '介助者' }),
      el('strong', { className: d.free ? 'popup-free' : '', text: d.label }),
    );
    if (d.residentsOnly) li.append(el('span', { className: 'popup-tag', text: '住民限定' }));
    list.append(li);
  }
  box.append(list);
  const sources = new Map<string, Discount>();
  for (const d of discounts) sources.set(`${d.source}|${d.sourceUrl ?? ''}|${d.note ?? ''}`, d);
  for (const d of sources.values()) {
    if (d.note) box.append(el('div', { className: 'popup-note', text: d.note }));
    // 出典のページがあるか、投稿の日付だけを出す（地図データのタグは利用者には意味が無いので出さない）
    if (d.sourceUrl) {
      const src = el('div', { className: 'popup-source' });
      src.append('出典: ', link(d.sourceUrl, d.source));
      box.append(src);
    } else if (origin === 'submission') {
      box.append(el('div', { className: 'popup-source', text: d.source }));
    }
  }
  return box;
};

/** 共有のあとに出す知らせ */
export const shareMessage = (result: Awaited<ReturnType<typeof sharePlace>>): string =>
  result === 'copied' ? 'リンクをコピーしました' : '';

/**
 * OSM や投稿の値はそのまま innerHTML に入れず、textContent で組み立てる
 * @param withShare 共有ボタンを入れるか（スマホの詳細パネルは自前で上端に出すので入れない）
 */
export const buildPopup = (place: Place, actions: PopupActions, withShare = true): HTMLElement => {
  const category = Category.of(place);
  const kind = category === undefined ? Genre.info(place.genre).label : Category.info(category).label;
  const root = el('div', { className: 'popup' });
  if (place.photo) {
    // 写真そのものは飾りではなく場所の様子を伝えるので、名前を代わりの文にする。出典はすぐ下に出す
    const figure = el('figure', { className: 'popup-photo' });
    const img = document.createElement('img');
    img.src = place.photo.url;
    img.alt = `${place.name}の写真`;
    img.width = place.photo.width;
    img.height = place.photo.height;
    img.loading = 'lazy';
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    // 読めなかった写真は、壊れた絵と出典を出さずに消す
    img.addEventListener('error', () => figure.remove());
    const caption = el('figcaption', { className: 'popup-photo-credit' });
    caption.append(link(place.photo.page, Photo.credit(place.photo)));
    figure.append(img, caption);
    root.append(figure);
  }
  root.append(el('div', { className: 'popup-genre', text: kind }));
  root.append(el('h2', { className: 'popup-name', text: place.name }));

  // 公式に案内された割引があれば、同じ施設の地図データの料金は重ねて出さない
  const verified = (['rule', 'osm'] as const)
    .map((o) => ({ o, ds: place.discounts.filter((d) => d.origin === o) }))
    .find(({ ds }) => ds.length > 0);
  if (verified) root.append(discountGroup(verified.o, verified.ds));
  const posted = place.discounts.filter((d) => d.origin === 'submission');
  if (posted.length > 0) root.append(discountGroup('submission', posted));

  const rows: [string, string | undefined][] = [
    ['通常料金', place.regularCharge],
    ['営業時間', place.openingHours],
    ['車いす', place.wheelchair ? (WHEELCHAIR_LABEL[place.wheelchair] ?? place.wheelchair) : undefined],
    ['住所', place.address],
  ];
  const dl = el('dl', { className: 'popup-meta' });
  for (const [k, v] of rows) {
    if (v === undefined) continue;
    dl.append(el('dt', { text: k }), el('dd', { text: v }));
  }
  if (place.phone) {
    // 電話はその場で掛けられるようにする（新しいタブは開かない）
    const tel = el('a', { text: place.phone });
    tel.href = `tel:${place.phone.replace(/[^0-9+]/g, '')}`;
    dl.append(el('dt', { text: '電話' }), el('dd', {}, [tel]));
  }
  if (dl.childNodes.length > 0) root.append(dl);

  const links = el('div', { className: 'popup-links' });
  if (place.website) links.append(link(place.website, '公式サイト'));
  const osm = Place.osmUrl(place);
  if (osm) links.append(link(osm, '地図データを直す'));
  if (links.childNodes.length > 0) root.append(links);

  const buttons = el('div', { className: 'popup-actions' });
  if (withShare) {
    const status = el('span', { className: 'popup-status' });
    status.setAttribute('role', 'status');
    buttons.append(
      button('共有', () => {
        sharePlace(place).then(
          (result) => {
            status.textContent = shareMessage(result);
          },
          () => {
            status.textContent = '共有できませんでした';
          },
        );
      }),
      status,
    );
  }
  const isSubmission = place.id.startsWith('submission/');
  if (actions.canPost && !isSubmission) {
    buttons.append(button('この場所の割引を投稿', () => actions.onPostHere(place)));
  }
  if (isSubmission) {
    const status = el('span', { className: 'popup-status' });
    status.setAttribute('role', 'status');
    const reportButton = button('間違い・不適切として通報', () => {
      if (!window.confirm('この投稿を通報しますか？ 何人かに通報されると表示されなくなります。')) return;
      reportButton.disabled = true;
      actions.onReport(place).then(
        () => {
          status.textContent = '通報しました';
        },
        (e: unknown) => {
          reportButton.disabled = false;
          status.textContent = e instanceof Error ? e.message : '通報できませんでした';
        },
      );
    }, 'popup-button popup-button-quiet');
    buttons.append(reportButton, status);
  }
  if (buttons.childNodes.length > 0) root.append(buttons);
  return root;
};
