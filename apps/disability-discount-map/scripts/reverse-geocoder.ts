// 座標から「都道府県市区町村 町名」を、国土地理院の逆ジオコーダで求める。
const REVERSE_URL = 'https://mreversegeocoder.gsi.go.jp/reverse-geocoder/LonLatToAddress';
const MUNI_URL = 'https://maps.gsi.go.jp/js/muni.js';
/** 国土地理院のサーバーに負担をかけないよう、1 件ずつ間をあける */
const INTERVAL_MS = 200;
/** 続けてこの数だけ失敗したら、サーバーが止まっているとみなして残りを諦める */
const MAX_FAILURES = 5;

export type Point = Readonly<{ id: string; lat: number; lon: number }>;

/** 市区町村コード → 「都道府県市区町村」。muni.js の行: GSI.MUNI_ARRAY["13202"] = '13,東京都,13202,立川市'; */
const fetchMunicipalities = async (): Promise<Map<string, string>> => {
  const res = await fetch(MUNI_URL, { signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`muni.js を読めない: HTTP ${res.status}`);
  const municipalities = new Map<string, string>();
  for (const m of (await res.text()).matchAll(/MUNI_ARRAY\["(\d+)"\]\s*=\s*'\d+,([^,]+),\d+,([^']+)'/g)) {
    const [, code, pref, city] = m as unknown as [string, string, string, string];
    municipalities.set(code, `${pref}${city.replace(/\s+/g, '')}`);
  }
  if (municipalities.size < 1000) throw new Error(`muni.js の読み込みに失敗した（${municipalities.size} 件）`);
  return municipalities;
};

/** 地域を求める。海外や海上の点と、問い合わせに失敗した点は結果に入らない */
export const reverseGeocode = async (points: readonly Point[]): Promise<Record<string, string>> => {
  const areas: Record<string, string> = {};
  if (points.length === 0) return areas;
  const municipalities = await fetchMunicipalities();
  let failures = 0;
  for (const [i, p] of points.entries()) {
    try {
      const res = await fetch(`${REVERSE_URL}?lat=${p.lat}&lon=${p.lon}`, { signal: AbortSignal.timeout(20_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as { results?: { muniCd?: string; lv01Nm?: string } };
      const code = json.results?.muniCd?.replace(/^0+/, '');
      const muni = code === undefined ? undefined : municipalities.get(code);
      if (muni !== undefined) {
        const town = json.results?.lv01Nm;
        areas[p.id] = town && town !== '－' ? `${muni} ${town}` : muni;
      }
      failures = 0;
    } catch (e) {
      console.error(`${p.id}: ${e instanceof Error ? e.message : String(e)}`);
      if (++failures >= MAX_FAILURES) {
        console.error(`続けて ${failures} 件失敗したので、残りの ${points.length - i - 1} 件を諦める`);
        break;
      }
    }
    if ((i + 1) % 50 === 0) console.log(`${i + 1} / ${points.length}`);
    await new Promise((r) => setTimeout(r, INTERVAL_MS));
  }
  return areas;
};
