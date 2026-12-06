import { Genre } from '../domain/genre.ts';
import { Place } from '../domain/place.ts';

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

const WHEELCHAIR_LABEL: Record<string, string> = {
  yes: '車いすで利用できる',
  limited: '車いすで一部利用できる',
  no: '車いすでは利用しにくい',
};

/** OSM の値はそのまま innerHTML に入れず、textContent で組み立てる */
export const buildPopup = (place: Place): HTMLElement => {
  const info = Genre.info(place.genre);
  const root = el('div', { className: 'popup' });
  root.append(el('div', { className: 'popup-genre', text: `${info.emoji} ${info.label}` }));
  root.append(el('div', { className: 'popup-name', text: place.name }));

  const list = el('ul', { className: 'popup-discounts' });
  for (const d of place.discounts) {
    const who = d.target === 'disabled' ? '障害者' : '介助者';
    list.append(el('li', { text: `${who}: ${d.label}` }));
  }
  root.append(list);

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
  links.append(link(Place.osmUrl(place), 'OSMで見る・直す'));
  root.append(links);
  return root;
};
