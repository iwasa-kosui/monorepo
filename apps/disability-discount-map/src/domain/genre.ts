import { z } from 'zod';

export const GENRE_IDS = [
  'museum',
  'worship',
  'garden',
  'leisure',
  'sports',
  'culture',
  'transport',
  'parking',
  'toilets',
  'other',
] as const;

const GenreIdSchema = z.enum(GENRE_IDS);
export type GenreId = z.infer<typeof GenreIdSchema>;

export type GenreInfo = Readonly<{
  id: GenreId;
  label: string;
  emoji: string;
  color: string;
}>;

const GENRE_INFO: Readonly<Record<GenreId, GenreInfo>> = {
  museum: { id: 'museum', label: '博物館・美術館', emoji: '🏛️', color: '#7c3aed' },
  worship: { id: 'worship', label: '寺社・史跡', emoji: '⛩️', color: '#b91c1c' },
  garden: { id: 'garden', label: '公園・庭園', emoji: '🌳', color: '#15803d' },
  leisure: { id: 'leisure', label: '観光・レジャー', emoji: '🎡', color: '#c2410c' },
  sports: { id: 'sports', label: 'スポーツ・入浴', emoji: '🏊', color: '#0369a1' },
  culture: { id: 'culture', label: '劇場・映画・図書館', emoji: '🎭', color: '#be185d' },
  transport: { id: 'transport', label: 'バス・交通', emoji: '🚌', color: '#a16207' },
  parking: { id: 'parking', label: '駐車場', emoji: '🅿️', color: '#1d4ed8' },
  toilets: { id: 'toilets', label: 'トイレ', emoji: '🚻', color: '#0f766e' },
  other: { id: 'other', label: 'その他', emoji: '📍', color: '#475569' },
};

type Tags = Readonly<Record<string, string>>;

type Rule = Readonly<{ genre: GenreId; match: (tags: Tags) => boolean }>;

const is = (key: string, ...values: string[]) => (tags: Tags): boolean => {
  const v = tags[key];
  return v !== undefined && (values.length === 0 || values.includes(v));
};

const any = (...preds: ((tags: Tags) => boolean)[]) => (tags: Tags): boolean => preds.some((p) => p(tags));

// 上から順に評価する。例えば「清水寺」は amenity=place_of_worship と tourism=attraction を
// 両方持つので、寺社を観光より先に判定する。
const RULES: readonly Rule[] = [
  {
    genre: 'transport',
    match: any(
      is('type', 'route'),
      is('amenity', 'ferry_terminal', 'bus_station'),
      is('public_transport'),
      is('railway', 'station'),
    ),
  },
  { genre: 'parking', match: is('amenity', 'parking', 'parking_space', 'parking_entrance', 'bicycle_parking') },
  { genre: 'toilets', match: is('amenity', 'toilets') },
  { genre: 'museum', match: any(is('tourism', 'museum', 'gallery'), is('amenity', 'arts_centre', 'planetarium')) },
  { genre: 'worship', match: any(is('amenity', 'place_of_worship', 'monastery'), is('historic')) },
  { genre: 'garden', match: is('leisure', 'garden', 'park', 'nature_reserve') },
  {
    genre: 'sports',
    match: any(
      is('leisure', 'sports_centre', 'swimming_pool', 'fitness_centre', 'sauna', 'ice_rink', 'stadium', 'golf_course'),
      is('amenity', 'public_bath'),
    ),
  },
  {
    genre: 'culture',
    match: is('amenity', 'theatre', 'cinema', 'library', 'concert_hall', 'community_centre', 'events_venue'),
  },
  {
    genre: 'leisure',
    match: any(
      is('tourism', 'zoo', 'aquarium', 'theme_park', 'attraction', 'viewpoint', 'picnic_site'),
      is('leisure', 'water_park', 'beach_resort', 'resort', 'miniature_golf', 'amusement_arcade'),
    ),
  },
];

export const Genre = {
  ids: GENRE_IDS,
  schema: GenreIdSchema,
  info: (id: GenreId): GenreInfo => GENRE_INFO[id],
  all: (): readonly GenreInfo[] => GENRE_IDS.map((id) => GENRE_INFO[id]),
  classify: (tags: Tags): GenreId => RULES.find((rule) => rule.match(tags))?.genre ?? 'other',
} as const;
