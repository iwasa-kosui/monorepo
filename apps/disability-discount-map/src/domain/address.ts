import { Prefecture } from './prefecture.ts';

const compact = (s: string): string => s.normalize('NFKC').replace(/\s/g, '');

/**
 * 都道府県や市区町村の抜けた住所に、座標から求めた地域（「東京都国立市 東一丁目」）の分を足す。
 * 「東京都東1-15-30」→「東京都国立市東1-15-30」。
 * 住所の続きが、その地域の市区町村・区・町名のどれかで始まるときだけ足す。食い違うときや読めないときは、そのまま返す
 */
export const completeAddress = (address: string, area: string): string => {
  const [whole = '', town = ''] = area.split(' ');
  const prefecture = Prefecture.of(whole);
  const text = address.trim();
  if (prefecture === undefined || compact(text).startsWith(whole)) return address;
  const municipality = whole.slice(prefecture.length);
  const rest = (text.startsWith(prefecture) ? text.slice(prefecture.length) : text).trim();
  const head = compact(rest);
  if (head.startsWith(municipality)) return `${prefecture}${rest}`;
  // 政令指定都市の市が抜けて、区から始まるもの
  const [, city = '', ward = ''] = /^(.+?市)(.+区)$/.exec(municipality) ?? [];
  if (ward !== '' && head.startsWith(ward)) return `${prefecture}${city}${rest}`;
  const townName = town.replace(/[一二三四五六七八九十]+丁目$/, '');
  return townName !== '' && head.startsWith(townName) ? `${whole}${rest}` : address;
};
