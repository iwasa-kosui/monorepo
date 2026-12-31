import { Category } from '../domain/category.ts';

/**
 * 静的な一覧のページ（/discounts/・都道府県別・種類別）を、その場で絞り込む検索欄。
 * JS が動かなければ欄は出ず、一覧はそのまま読める。検索の語は ?q= に映し、そのまま共有できる。
 * 語の区切り方と文字の正規化は、地図の検索（src/domain/search.ts）と同じにする。
 */
/** 種類の名前 → 読みや別の呼び方。「すいぞくかん」でも水族館に当てる */
const KEYWORDS = Object.fromEntries(
  Category.ids.map((id) => Category.info(id)).filter((c) => c.keywords.length > 0).map((c) => [
    c.label,
    c.keywords.join(' '),
  ]),
);

const SCRIPT = `(() => {
const keywords = ${JSON.stringify(KEYWORDS)};
const form = document.getElementById('list-search');
const input = form.elements.q;
const status = document.getElementById('list-search-status');
const none = document.getElementById('list-search-none');
const map = none.querySelector('a');
const norm = (s) => s.normalize('NFKC').toLowerCase().replace(/[\\u3041-\\u3096]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 96)).replace(/[\\s\\u30fb\\uff65]/g, '');
// 種類は、題のすぐ下（.meta の先頭）か、最初の dd に書いてある
const readings = (el) => {
  const kind = el.querySelector('.meta, dd')?.textContent ?? '';
  return Object.entries(keywords).filter(([label]) => kind === label || kind.startsWith(label + '・')).map(([, k]) => k).join(' ');
};
const sections = [...document.querySelectorAll('ul.rules')].map((ul) => ({ el: ul.closest('section'), items: [...ul.children].map((el) => ({ el, text: '' })) }));
const all = sections.reduce((n, s) => n + s.items.length, 0);
const apply = () => {
  const q = input.value.trim();
  const tokens = q.normalize('NFKC').split(/\\s+/).map(norm).filter(Boolean);
  let count = 0;
  for (const s of sections) {
    let shown = 0;
    for (const i of s.items) {
      if (tokens.length > 0) i.text ||= norm(i.el.textContent + ' ' + readings(i.el));
      const hit = tokens.every((t) => i.text.includes(t));
      i.el.hidden = !hit;
      if (hit) shown++;
    }
    s.el.hidden = shown === 0;
    count += shown;
  }
  const searching = tokens.length > 0;
  for (const el of document.querySelectorAll('[data-hide-on-search]')) el.hidden = searching;
  status.textContent = searching ? all + ' 件のうち ' + count + ' 件' : '';
  none.hidden = count > 0;
  map.href = '/?q=' + encodeURIComponent(q);
  const url = new URL(location.href);
  if (searching) url.searchParams.set('q', q);
  else url.searchParams.delete('q');
  if (url.href !== location.href) history.replaceState(null, '', url);
};
let timer;
input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(apply, 150); });
form.addEventListener('submit', (e) => { e.preventDefault(); clearTimeout(timer); apply(); });
form.hidden = false;
input.value = new URLSearchParams(location.search).get('q') ?? '';
if (input.value) apply();
})();`;

/** 検索欄。一覧（ul.rules）より前に置く */
export const LIST_SEARCH_HTML = `<form id="list-search" role="search" hidden>
<label for="q">この一覧から探す（施設名・地名・種類・条件）</label>
<input id="q" name="q" type="search" autocomplete="off" enterkeyhint="search" placeholder="例: 水族館、上野 無料" />
<p id="list-search-status" role="status"></p>
<p id="list-search-none" hidden>この一覧には見つかりませんでした。<a href="/">地図で探す</a></p>
</form>`;

/** 検索欄を動かすスクリプト。一覧より後に置く */
export const LIST_SEARCH_SCRIPT = `<script>${SCRIPT}</script>`;
