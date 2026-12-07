import type { Discount } from '../domain/discount.ts';
import { Genre } from '../domain/genre.ts';
import { ORIGINS } from '../domain/origin.ts';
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
  const info = ORIGINS.find((o) => o.id === origin);
  const box = el('section', { className: `popup-group popup-group-${origin}` });
  box.append(
    el('h3', {
      className: 'popup-group-title',
      text: origin === 'submission' ? `${info?.label ?? origin}（未確認）` : (info?.label ?? origin),
    }),
  );
  const list = el('ul', { className: 'popup-discounts' });
  for (const d of discounts) {
    const li = el('li');
    li.append(
      el('span', { className: 'popup-who', text: d.target === 'disabled' ? '本人' : '介助者' }),
      el('strong', { className: d.free ? 'popup-free' : '', text: d.label }),
    );
    list.append(li);
  }
  box.append(list);
  const sources = new Map<string, Discount>();
  for (const d of discounts) sources.set(`${d.source}|${d.sourceUrl ?? ''}|${d.note ?? ''}`, d);
  for (const d of sources.values()) {
    if (d.note) box.append(el('div', { className: 'popup-note', text: d.note }));
    const src = el('div', { className: 'popup-source' });
    if (d.sourceUrl) {
      src.append('出典: ', link(d.sourceUrl, d.source));
    } else {
      src.append(origin === 'osm' ? `タグ: ${d.source}` : d.source);
    }
    box.append(src);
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
  const info = Genre.info(place.genre);
  const root = el('div', { className: 'popup' });
  root.append(el('div', { className: 'popup-genre', text: info.label }));
  root.append(el('h2', { className: 'popup-name', text: place.name }));

  for (const o of ORIGINS) {
    const ds = place.discounts.filter((d) => d.origin === o.id);
    if (ds.length > 0) root.append(discountGroup(o.id, ds));
  }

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
  if (dl.childNodes.length > 0) root.append(dl);

  const links = el('div', { className: 'popup-links' });
  if (place.website) links.append(link(place.website, '公式サイト'));
  const osm = Place.osmUrl(place);
  if (osm) links.append(link(osm, 'OSMで見る・直す'));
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
