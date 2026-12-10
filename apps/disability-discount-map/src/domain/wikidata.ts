import { distanceKm, type LatLon } from './geo.ts';

const normalize = (s: string): string => s.normalize('NFKC').toLowerCase().replace(/[\s・･]/g, '');

/**
 * 名前で探した結果（wbsearchentities）が、その名前の項目か。ラベルか、当たった別名が名前と同じものだけ。
 * 「〇〇駅」「〇〇前」のような、名前を含むだけの近くの別の項目を除く
 */
export const sameName = (name: string, result: Readonly<{ label?: string; match?: { text?: string } }>): boolean => {
  const n = normalize(name);
  return [result.label, result.match?.text].some((t) => t !== undefined && normalize(t) === n);
};

/** 名前で探した Wikidata の項目を、その場所のものとみなす距離（km）。広い公園や城の中心のずれも入るように */
export const WIKIDATA_NEAR_KM = 1.5;

/** Wikidata の項目のうち、写真を探すのに使うところ */
export type WikidataEntity = Readonly<{
  id: string;
  /** 座標（P625）。無ければ undefined */
  coordinate?: LatLon | undefined;
  /** 画像（P18）の Commons のファイル名。無ければ undefined */
  image?: string | undefined;
}>;

type Claims = Readonly<Record<string, readonly { mainsnak?: { datavalue?: { value?: unknown } } }[] | undefined>>;

/** wbgetentities の claims から、座標と画像を取り出す */
export const parseEntity = (id: string, claims: Claims | undefined): WikidataEntity => {
  const coord = claims?.['P625']?.[0]?.mainsnak?.datavalue?.value as
    | { latitude?: unknown; longitude?: unknown }
    | undefined;
  const image = claims?.['P18']?.[0]?.mainsnak?.datavalue?.value;
  return {
    id,
    coordinate: typeof coord?.latitude === 'number' && typeof coord.longitude === 'number'
      ? { lat: coord.latitude, lon: coord.longitude }
      : undefined,
    image: typeof image === 'string' ? image : undefined,
  };
};

/**
 * 名前で探した項目のうち、その場所の近くにあり、画像のあるものを選ぶ（いちばん近いもの）。
 * 座標の無い項目は、同じ名前の別の施設かもしれないので選ばない
 */
export const pickNearby = (
  at: LatLon,
  entities: readonly WikidataEntity[],
  withinKm = WIKIDATA_NEAR_KM,
): WikidataEntity | undefined =>
  entities
    .flatMap((e) => {
      if (e.coordinate === undefined || e.image === undefined) return [];
      const d = distanceKm(at, e.coordinate);
      return d <= withinKm ? [{ e, d }] : [];
    })
    .sort((a, b) => a.d - b.d)[0]?.e;
