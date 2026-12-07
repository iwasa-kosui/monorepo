import { z } from 'zod';

import type { GenreId } from './genre.ts';

/**
 * ジャンルより細かい施設の種類（例: 映画館、水族館、駐輪場）。
 * ジャンルは地図の色とチップに、カテゴリは検索と絞り込みに使う。
 */
export const CATEGORY_IDS = [
  'art_museum',
  'science',
  'museum',
  'castle',
  'temple',
  'historic',
  'botanical',
  'garden',
  'park',
  'zoo',
  'aquarium',
  'theme_park',
  'tower',
  'bowling',
  'farm',
  'nature',
  'cruise',
  'pool',
  'bath',
  'gym',
  'cinema',
  'theatre',
  'library',
  'karaoke',
  'bus',
  'train',
  'ferry',
  'ropeway',
  'parking',
  'bicycle_parking',
] as const;

const CategoryIdSchema = z.enum(CATEGORY_IDS);
export type CategoryId = z.infer<typeof CategoryIdSchema>;

type Tags = Readonly<Record<string, string>>;
type TagPredicate = (tags: Tags) => boolean;

type CategoryDef = Readonly<{
  id: CategoryId;
  label: string;
  genre: GenreId;
  /** このタグがあれば、名前に関わらずこのカテゴリにする */
  strong: TagPredicate | undefined;
  /** 名前から見分けるための文字 */
  name: RegExp | undefined;
  /** 名前で決まらなかったときに使う、広い意味のタグ */
  weak: TagPredicate | undefined;
  /** 検索で当てる別の言い方・読み */
  keywords: readonly string[];
}>;

const is = (key: string, ...values: string[]): TagPredicate => (tags) => {
  const v = tags[key];
  return v !== undefined && (values.length === 0 || values.includes(v));
};
const any = (...preds: TagPredicate[]): TagPredicate => (tags) => preds.some((p) => p(tags));

// 名前で見分けるときは上から順に試す。例えば「東京都庭園美術館」は庭園より先に美術館に当てる
const DEFS: readonly CategoryDef[] = [
  {
    id: 'bicycle_parking',
    label: '駐輪場',
    genre: 'parking',
    strong: is('amenity', 'bicycle_parking'),
    name: /駐輪場|自転車(?:等)?駐車場/,
    weak: undefined,
    keywords: ['ちゅうりんじょう', '自転車', 'バイク置き場'],
  },
  {
    id: 'parking',
    label: '駐車場',
    genre: 'parking',
    strong: is('amenity', 'parking', 'parking_space', 'parking_entrance'),
    name: /駐車場|パーキング/,
    weak: undefined,
    keywords: ['ちゅうしゃじょう', 'パーキング', '車'],
  },
  {
    id: 'karaoke',
    label: 'カラオケ',
    genre: 'karaoke',
    strong: is('amenity', 'karaoke_box'),
    name: /カラオケ/,
    weak: undefined,
    keywords: ['からおけ'],
  },
  {
    id: 'cinema',
    label: '映画館',
    genre: 'culture',
    strong: is('amenity', 'cinema'),
    name: /シネマ|映画|cinema/i,
    weak: undefined,
    keywords: ['えいが', '映画', 'シネマ', 'ムービー'],
  },
  {
    id: 'aquarium',
    label: '水族館',
    genre: 'leisure',
    strong: is('tourism', 'aquarium'),
    name: /水族館|水族園|アクアリウム|シーパラダイス|マリンワールド/,
    weak: undefined,
    keywords: ['すいぞくかん', '魚'],
  },
  {
    id: 'zoo',
    label: '動物園',
    genre: 'leisure',
    strong: undefined,
    name: /動物園|動物公園|サファリ|ズーラシア/,
    weak: is('tourism', 'zoo'),
    keywords: ['どうぶつえん', '動物'],
  },
  {
    id: 'botanical',
    label: '植物園',
    genre: 'garden',
    strong: is('garden:type', 'botanical'),
    name: /植物園|フラワーパーク|バラ園|ハーブ園|花園$/,
    weak: undefined,
    keywords: ['しょくぶつえん', '花', '温室'],
  },
  {
    id: 'science',
    label: '科学館・プラネタリウム',
    genre: 'museum',
    strong: any(is('amenity', 'planetarium'), is('museum', 'science')),
    name: /科学館|科学博物館|プラネタリウム|サイエンス|天文台/,
    weak: undefined,
    keywords: ['かがくかん', 'プラネタリウム', '星', '宇宙'],
  },
  {
    id: 'art_museum',
    label: '美術館',
    genre: 'museum',
    strong: any(is('tourism', 'gallery'), is('museum', 'art')),
    name: /美術館|ギャラリー|アートミュージアム|アートセンター/,
    weak: undefined,
    keywords: ['びじゅつかん', 'アート', '絵', 'ギャラリー'],
  },
  {
    id: 'museum',
    label: '博物館・資料館',
    genre: 'museum',
    strong: undefined,
    name: /博物館|資料館|記念館|文学館|歴史館|民俗|展示館|ミュージアム/,
    weak: any(is('tourism', 'museum'), is('amenity', 'arts_centre'), is('building', 'museum')),
    keywords: ['はくぶつかん', 'しりょうかん', 'ミュージアム', '記念館'],
  },
  {
    id: 'library',
    label: '図書館',
    genre: 'culture',
    strong: is('amenity', 'library'),
    name: /図書館/,
    weak: undefined,
    keywords: ['としょかん', '本'],
  },
  {
    id: 'pool',
    label: 'プール',
    genre: 'sports',
    strong: any(is('leisure', 'swimming_pool', 'water_park'), is('sport', 'swimming')),
    name: /プール|水泳場|スイミング/,
    weak: undefined,
    keywords: ['ぷーる', '水泳', 'スイミング'],
  },
  {
    id: 'bath',
    label: '温泉・銭湯',
    genre: 'sports',
    strong: any(is('amenity', 'public_bath'), is('leisure', 'sauna')),
    name: /温泉|銭湯|浴場|の湯$|サウナ|健康ランド|クアハウス|スパ/,
    weak: undefined,
    keywords: ['おんせん', 'せんとう', '風呂', 'ふろ', 'サウナ', 'スパ', '入浴'],
  },
  {
    id: 'castle',
    label: '城・城跡',
    genre: 'worship',
    strong: is('historic', 'castle'),
    name: /城$|城跡|城址|天守/,
    weak: undefined,
    keywords: ['しろ', '城', '天守閣'],
  },
  {
    id: 'temple',
    label: '寺・神社',
    genre: 'worship',
    strong: is('amenity', 'place_of_worship', 'monastery'),
    name: /寺$|神社|大社|神宮|八幡宮|天満宮|東照宮/,
    weak: undefined,
    keywords: ['てら', 'じんじゃ', '寺院', '神社', 'お寺'],
  },
  {
    id: 'bowling',
    label: 'ボウリング・アミューズメント',
    genre: 'leisure',
    strong: any(is('leisure', 'bowling_alley', 'amusement_arcade'), is('sport', '10pin')),
    name: /ボウリング|ボウル$|ラウンドワン|round\s?1/i,
    weak: undefined,
    keywords: ['ぼうりんぐ', 'ボーリング', 'ゲームセンター', 'スポッチャ'],
  },
  {
    id: 'farm',
    label: '牧場・農園',
    genre: 'leisure',
    strong: undefined,
    name: /牧場|ファーム|農園|果樹園|観光農場|ふれあい動物/,
    weak: undefined,
    keywords: ['ぼくじょう', '牧場', '体験', '収穫', 'いちご狩り'],
  },
  {
    id: 'nature',
    label: '自然・景勝地',
    genre: 'leisure',
    strong: is('natural', 'cave_entrance'),
    name: /鍾乳洞|洞窟|洞$|渓谷|峡$|の滝$|大滝$|湿原|自然園|フラワーランド|花畑/,
    weak: is('tourism', 'picnic_site'),
    keywords: ['しぜん', '洞窟', '滝', '渓谷', '景色', '絶景'],
  },
  {
    id: 'cruise',
    label: '遊覧船・クルーズ',
    genre: 'leisure',
    strong: undefined,
    name: /遊覧船|クルーズ|舟下り|川下り|ライン下り|屋形船|水上バス|海賊船/,
    weak: undefined,
    keywords: ['ゆうらんせん', '船', '舟', 'クルージング'],
  },
  {
    id: 'ropeway',
    label: 'ロープウェイ・ケーブルカー',
    genre: 'transport',
    strong: any(is('aerialway'), is('railway', 'funicular'), is('route', 'funicular')),
    name: /ロープウェ[イー]|ケーブルカー|ゴンドラ|リフト$/,
    weak: undefined,
    keywords: ['ろーぷうぇい', 'ロープウェー', 'ケーブルカー', 'リフト'],
  },
  {
    id: 'ferry',
    label: '船・フェリー',
    genre: 'transport',
    strong: any(is('amenity', 'ferry_terminal'), is('route', 'ferry')),
    name: /フェリー|汽船|渡船|航路|遊覧船|水上バス/,
    weak: undefined,
    keywords: ['ふね', '船', 'フェリー', '渡し船'],
  },
  {
    id: 'tower',
    label: '展望台・タワー',
    genre: 'leisure',
    strong: undefined,
    name: /タワー|展望|スカイツリー/,
    weak: any(is('tourism', 'viewpoint'), is('man_made', 'tower')),
    keywords: ['てんぼうだい', 'タワー', '夜景'],
  },
  {
    id: 'theme_park',
    label: '遊園地・テーマパーク',
    genre: 'leisure',
    strong: undefined,
    name: /遊園地|テーマパーク|ランド$|ディズニー|ユニバーサル/,
    weak: is('tourism', 'theme_park'),
    keywords: ['ゆうえんち', 'テーマパーク', 'アトラクション'],
  },
  {
    id: 'theatre',
    label: '劇場・ホール',
    genre: 'culture',
    strong: is('amenity', 'theatre', 'concert_hall'),
    name: /劇場|ホール|演芸場|能楽堂|文化会館|公会堂/,
    weak: is('amenity', 'events_venue', 'community_centre'),
    keywords: ['げきじょう', 'ホール', 'コンサート', '演劇', '舞台'],
  },
  {
    id: 'gym',
    label: '体育館・スポーツ施設',
    genre: 'sports',
    strong: undefined,
    name: /体育館|スポーツ|アリーナ|武道館|競技場|球場|運動場|スケート|トレーニング|テニス|グラウンド|ジム$/,
    weak: is(
      'leisure',
      'sports_centre',
      'sports_hall',
      'fitness_centre',
      'stadium',
      'ice_rink',
      'golf_course',
      'pitch',
      'track',
    ),
    keywords: ['たいいくかん', 'スポーツ', 'ジム', 'トレーニング', '運動'],
  },
  {
    id: 'garden',
    label: '庭園',
    genre: 'garden',
    strong: undefined,
    name: /庭園|御苑/,
    weak: is('leisure', 'garden'),
    keywords: ['ていえん', '日本庭園'],
  },
  {
    id: 'park',
    label: '公園',
    genre: 'garden',
    strong: undefined,
    name: /公園|緑地/,
    weak: is('leisure', 'park', 'nature_reserve'),
    keywords: ['こうえん'],
  },
  {
    id: 'historic',
    label: '史跡・文化財',
    genre: 'worship',
    strong: undefined,
    name: /史跡|遺跡|古墳|陣屋|本陣|武家屋敷|旧.+(?:邸|家|住宅)$/,
    weak: is('historic'),
    keywords: ['しせき', '文化財', '歴史', '建物'],
  },
  {
    id: 'bus',
    label: 'バス',
    genre: 'transport',
    strong: any(is('route', 'bus', 'trolleybus'), is('amenity', 'bus_station'), is('highway', 'bus_stop')),
    name: /バス|bus/i,
    weak: undefined,
    keywords: ['ばす', '路線バス'],
  },
  {
    id: 'train',
    label: '鉄道・モノレール',
    genre: 'transport',
    strong: any(
      is('route', 'train', 'subway', 'light_rail', 'monorail', 'tram'),
      is('railway', 'station', 'halt', 'tram_stop'),
    ),
    name: /鉄道|電鉄|モノレール|地下鉄/,
    weak: undefined,
    keywords: ['でんしゃ', '電車', '鉄道', '地下鉄', '駅'],
  },
];

const BY_ID: ReadonlyMap<CategoryId, CategoryDef> = new Map(DEFS.map((d) => [d.id, d]));

export type CategoryInfo = Readonly<{ id: CategoryId; label: string; genre: GenreId; keywords: readonly string[] }>;

type ClassifyInput = Readonly<{
  /** OSM のタグ。分からなければ空にする */
  tags: Tags;
  name: string;
  /** その場所のジャンル。名前で見分けるとき、同じジャンルのカテゴリを先に試す */
  genre: GenreId;
}>;

const classify = ({ tags, name, genre }: ClassifyInput): CategoryId | undefined => {
  const strong = DEFS.find((d) => d.strong?.(tags));
  if (strong) return strong.id;
  const named = (d: CategoryDef) => d.name?.test(name) === true;
  const sameGenre = DEFS.filter((d) => d.genre === genre);
  return (
    sameGenre.find(named)
      ?? DEFS.find((d) => d.weak?.(tags))
      ?? (genre === 'other' ? DEFS.find(named) : undefined)
      // ジャンルにカテゴリが 1 つしかなければ、それに決まる（例: カラオケ）
      ?? (sameGenre.length === 1 ? sameGenre[0] : undefined)
  )?.id;
};

export const Category = {
  ids: CATEGORY_IDS,
  schema: CategoryIdSchema,
  info: (id: CategoryId): CategoryInfo => BY_ID.get(id) as CategoryDef,
  all: (): readonly CategoryInfo[] => CATEGORY_IDS.map((id) => BY_ID.get(id) as CategoryDef),
  ofGenre: (genre: GenreId): readonly CategoryInfo[] => Category.all().filter((c) => c.genre === genre),
  classify,
  /**
   * 場所のカテゴリ。データに入っていなければ（古いデータや投稿）、名前とジャンルから見分ける
   */
  of: (place: Readonly<{ category?: CategoryId | undefined; name: string; genre: GenreId }>): CategoryId | undefined =>
    place.category ?? classify({ tags: {}, name: place.name, genre: place.genre }),
} as const;
