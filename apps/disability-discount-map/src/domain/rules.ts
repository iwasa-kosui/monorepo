import { Rule } from './rule.ts';
import { CHAIN_RULES } from './rules/chains.ts';
import { CHAIN_02_RULES } from './rules/chains-02.ts';
import { KANSAI_EXTRA_RULES } from './rules/kansai-extra.ts';
import { KANSAI_EXTRA_2_RULES } from './rules/kansai-extra-2.ts';
import { KANSAI_HYOGO_RULES } from './rules/kansai-hyogo.ts';
import { KANSAI_KYOTO_RULES } from './rules/kansai-kyoto.ts';
import { KANSAI_NARA_SHIGA_WAKAYAMA_RULES } from './rules/kansai-nara-shiga-wakayama.ts';
import { KANSAI_OSAKA_CITY_RULES } from './rules/kansai-osaka-city.ts';
import { KANSAI_OSAKA_EXTRA_RULES } from './rules/kansai-osaka-extra.ts';
import { KANSAI_OSAKA_OTHER_RULES } from './rules/kansai-osaka-other.ts';
import { KANTO_CHIBA_RULES } from './rules/kanto-chiba.ts';
import { KANTO_GUNMA_RULES } from './rules/kanto-gunma.ts';
import { KANTO_IBARAKI_RULES } from './rules/kanto-ibaraki.ts';
import { KANTO_KANAGAWA_OTHER_RULES } from './rules/kanto-kanagawa-other.ts';
import { KANTO_KANAGAWA_YOKOHAMA_KAWASAKI_RULES } from './rules/kanto-kanagawa-yokohama-kawasaki.ts';
import { KANTO_PUBLIC_RULES } from './rules/kanto-public.ts';
import { KANTO_SAITAMA_RULES } from './rules/kanto-saitama.ts';
import { KANTO_TOCHIGI_RULES } from './rules/kanto-tochigi.ts';
import { KANTO_TOKYO_23KU_RULES } from './rules/kanto-tokyo-23ku.ts';
import { KANTO_TOKYO_TAMA_RULES } from './rules/kanto-tokyo-tama.ts';
import { KYUSHU_EXTRA_RULES } from './rules/kyushu-extra.ts';
import { KYUSHU_FUKUOKA_RULES } from './rules/kyushu-fukuoka.ts';
import { KYUSHU_SOUTH_RULES } from './rules/kyushu-south.ts';
import { KYUSHU_WEST_RULES } from './rules/kyushu-west.ts';
import { NATIONWIDE_01_RULES } from './rules/nationwide-01.ts';
import { NATIONWIDE_02_RULES } from './rules/nationwide-02.ts';
import { NATIONWIDE_03_RULES } from './rules/nationwide-03.ts';
import { NATIONWIDE_04_RULES } from './rules/nationwide-04.ts';
import { NATIONWIDE_05_RULES } from './rules/nationwide-05.ts';
import { NATIONWIDE_06_RULES } from './rules/nationwide-06.ts';
import { NATIONWIDE_07_RULES } from './rules/nationwide-07.ts';
import { REGIONAL_SIGHT_RULES } from './rules/regional-sights.ts';
import { SURVEY_GIFU_SHIZUOKA_RULES } from './rules/survey-gifu-shizuoka.ts';
import { SURVEY_HIROSHIMA_YAMAGUCHI_RULES } from './rules/survey-hiroshima-yamaguchi.ts';
import { SURVEY_HOKKAIDO_RULES } from './rules/survey-hokkaido.ts';
import { SURVEY_HOKURIKU_RULES } from './rules/survey-hokuriku.ts';
import { SURVEY_KOSHIN_RULES } from './rules/survey-koshin.ts';
import { SURVEY_OKINAWA_MIE_RULES } from './rules/survey-okinawa-mie.ts';
import { SURVEY_SANIN_OKAYAMA_RULES } from './rules/survey-sanin-okayama.ts';
import { SURVEY_SHIKOKU_RULES } from './rules/survey-shikoku.ts';
import { SURVEY_TOHOKU_NORTH_RULES } from './rules/survey-tohoku-north.ts';
import { SURVEY_TOHOKU_SOUTH_RULES } from './rules/survey-tohoku-south.ts';
import { THEME_PARK_RULES } from './rules/theme-parks.ts';
import { TOKAI_AICHI_OTHER_RULES } from './rules/tokai-aichi-other.ts';
import { TOKAI_EXTRA_RULES } from './rules/tokai-extra.ts';
import { TOKAI_NAGOYA_RULES } from './rules/tokai-nagoya.ts';
import { TOKYO_MUNICIPAL_RULES } from './rules/tokyo-municipal.ts';
import { ZOO_AQUARIUM_RULES } from './rules/zoo-aquarium.ts';

/**
 * 制度・チェーン単位の障害者割引のルール。
 * 公式ページで確かめたものだけを入れ、sourceUrl と checkedAt を必ず書く。
 * names は OSM の name タグの完全一致、brands は brand / operator / name の部分一致に使う。
 */
const RAW_RULES: unknown[] = [
  {
    id: 'national-art-museums',
    title: '国立美術館の所蔵作品展',
    genre: 'museum',
    disabled: '無料',
    assistant: '1名無料',
    conditions: '障害者手帳の提示。所蔵作品展（国立映画アーカイブは展示と所蔵作品上映）が対象。企画展・特別展は別料金',
    sourceUrl: 'https://www.artmuseums.go.jp/2026/09/13310.html',
    checkedAt: '2026-12-06',
    match: {
      names: [
        '東京国立近代美術館',
        '国立工芸館',
        '京都国立近代美術館',
        '国立映画アーカイブ',
        '国立西洋美術館',
        '国立国際美術館',
      ],
      brands: [],
      osmFilter: null,
    },
  },
  {
    id: 'tokyo-national-museum',
    title: '東京国立博物館の東博コレクション展（平常展）',
    genre: 'museum',
    disabled: '無料',
    assistant: '1名無料',
    conditions: '障害者手帳等の提示。特別展は別料金',
    sourceUrl: 'https://www.tnm.jp/modules/r_free_page/index.php?id=113',
    checkedAt: '2026-12-06',
    match: { names: ['東京国立博物館'], brands: [], osmFilter: null },
  },
  {
    id: 'kyoto-national-museum',
    title: '京都国立博物館の名品ギャラリー（平常展示）',
    genre: 'museum',
    disabled: '無料',
    assistant: '1名無料',
    conditions: '障害者手帳等の提示。特別展は展覧会ごとに確認',
    sourceUrl: 'https://www.kyohaku.go.jp/jp/visit/info/',
    checkedAt: '2026-12-06',
    match: { names: ['京都国立博物館'], brands: [], osmFilter: null },
  },
  {
    id: 'nara-national-museum',
    title: '奈良国立博物館の名品展',
    genre: 'museum',
    disabled: '無料',
    assistant: '1名無料',
    conditions: '障害者手帳またはミライロIDの提示。特別展は無料指定券の予約が必要な場合あり',
    sourceUrl: 'https://www.narahaku.go.jp/info/fee/',
    checkedAt: '2026-12-06',
    match: { names: ['奈良国立博物館'], brands: [], osmFilter: null },
  },
  {
    id: 'kyushu-national-museum',
    title: '九州国立博物館',
    genre: 'museum',
    disabled: '無料',
    assistant: '1名無料',
    conditions: '障害者手帳等（ミライロID可）の提示。文化交流展（平常展）も特別展も対象',
    sourceUrl: 'https://www.kyuhaku.jp/visit/visit_top.html',
    checkedAt: '2026-12-06',
    match: { names: ['九州国立博物館'], brands: [], osmFilter: null },
  },
  {
    id: 'national-museum-of-nature-and-science',
    title: '国立科学博物館（上野本館・筑波実験植物園・附属自然教育園）',
    genre: 'museum',
    disabled: '無料',
    assistant: '1名無料',
    conditions: '障害者手帳等（アプリ可）の提示。上野本館の特別展は別料金',
    sourceUrl: 'https://www.kahaku.go.jp/riyou/nyukan-annai/index.html',
    checkedAt: '2026-12-06',
    match: {
      names: [
        '国立科学博物館',
        '筑波実験植物園',
        '国立科学博物館筑波実験植物園',
        '自然教育園',
        '国立科学博物館附属自然教育園',
        '独立行政法人国立科学博物館附属自然教育園',
        '国立科学博物館 自然教育園',
      ],
      brands: [],
      osmFilter: null,
    },
  },
  {
    id: 'national-government-parks',
    title: '国営公園（有料の公園）',
    genre: 'garden',
    disabled: '無料',
    assistant: '1名無料',
    conditions: '障害者手帳（ミライロID可）の提示。入園料が対象。園内の乗り物などは別',
    sourceUrl: 'https://www.showakinen-koen.jp/park-information/barrier-free/',
    checkedAt: '2026-12-06',
    match: {
      names: [
        '国営昭和記念公園',
        '国営ひたち海浜公園',
        '国営常陸海浜公園',
        '国営みちのく杜の湖畔公園',
        '国営明石海峡公園',
        '国営越後丘陵公園',
        '国営備北丘陵公園',
      ],
      brands: [],
      osmFilter: null,
    },
  },
  {
    id: 'tokyo-metropolitan-zoos',
    title: '東京都の動物園・水族園',
    genre: 'leisure',
    disabled: '無料',
    assistant: '1名無料',
    conditions: '身体障害者手帳・愛の手帳・療育手帳・精神障害者保健福祉手帳の提示（付添は原則1名）',
    sourceUrl: 'https://www.tokyo-zoo.net/ueno/visitor-info/tickets/index.html',
    checkedAt: '2026-12-06',
    match: {
      names: [
        '恩賜上野動物園',
        '上野動物園',
        '恩賜上野動物園（東園）',
        '恩賜上野動物園（西園）',
        '多摩動物公園',
        '葛西臨海水族園',
        '井の頭自然文化園',
      ],
      brands: [],
      osmFilter: null,
    },
  },
  {
    id: 'tokyo-metropolitan-gardens',
    title: '東京都立の文化財庭園',
    genre: 'garden',
    disabled: '無料',
    assistant: '1名無料',
    conditions: '障害者手帳の提示（付添は原則1名）。旧古河庭園の洋館は別料金',
    sourceUrl: 'https://www.tokyo-park.or.jp/park/rikugien/',
    checkedAt: '2026-12-06',
    match: {
      names: [
        '浜離宮恩賜庭園',
        '旧芝離宮恩賜庭園',
        '小石川後楽園',
        '六義園',
        '旧岩崎邸庭園',
        '向島百花園',
        '清澄庭園',
        '旧古河庭園',
        '殿ヶ谷戸庭園',
      ],
      brands: [],
      osmFilter: null,
    },
  },
  {
    id: 'jindai-botanical-gardens',
    title: '神代植物公園',
    genre: 'garden',
    disabled: '無料',
    assistant: '1名無料',
    conditions: '障害者手帳（ミライロID可）の提示（付添は原則1名まで）',
    sourceUrl: 'https://www.tokyo-park.or.jp/park/jindai/',
    checkedAt: '2026-12-06',
    match: { names: ['神代植物公園', '都立神代植物公園'], brands: [], osmFilter: null },
  },
  {
    id: 'kyoto-city-zoo',
    title: '京都市動物園',
    genre: 'leisure',
    disabled: '無料',
    assistant: '1名無料',
    conditions: '障害者手帳・福祉乗車証等の原本の提示',
    sourceUrl: 'https://zoo.city.kyoto.lg.jp/zoo/visitor/passport/',
    checkedAt: '2026-12-06',
    match: { names: ['京都市動物園'], brands: [], osmFilter: null },
  },
  {
    id: 'nijo-castle',
    title: '元離宮二条城',
    genre: 'worship',
    disabled: '無料',
    assistant: '1名無料',
    conditions: '障害者手帳等の提示。本丸御殿は事前予約が必要。夜間イベントなどは別料金',
    sourceUrl: 'https://nijo-jocastle.city.kyoto.lg.jp/admission/fee/',
    checkedAt: '2026-12-06',
    match: { names: ['元離宮二条城', '二条城'], brands: [], osmFilter: null },
  },
  {
    id: 'kyoto-city-kyocera-museum',
    title: '京都市京セラ美術館のコレクションルーム',
    genre: 'museum',
    disabled: '無料',
    assistant: '1名無料',
    conditions: '障害者手帳・福祉乗車証等の提示。市の単独主催展以外は展覧会ごとに異なる',
    sourceUrl: 'https://kyotocity-kyocera.museum/info',
    checkedAt: '2026-12-06',
    match: { names: ['京都市京セラ美術館'], brands: [], osmFilter: null },
    // 京都市左京区岡崎円勝寺町124
    location: { lat: 35.0128, lon: 135.7826 },
  },
  {
    id: 'tennoji-zoo',
    title: '天王寺動物園',
    genre: 'leisure',
    disabled: '無料',
    assistant: '1名無料（介助者が2名必要なら2名）',
    conditions: '日本で交付された障がい者手帳（ミライロID可）の原本の提示',
    sourceUrl: 'https://www.tennojizoo.jp/info/outline/',
    checkedAt: '2026-12-06',
    match: { names: ['天王寺動物園'], brands: [], osmFilter: null },
  },
  {
    id: 'higashiyama-zoo-botanical-gardens',
    title: '東山動植物園',
    genre: 'leisure',
    disabled: '無料',
    assistant: '2名まで無料',
    conditions: '障害者手帳（ミライロID可、コピー不可）を改札で提示',
    sourceUrl: 'https://www.higashiyama.city.nagoya.jp/01_annai/01_01kaien/01_01-02.html',
    checkedAt: '2026-12-06',
    match: { names: ['東山動植物園', '東山動物園', '東山植物園'], brands: [], osmFilter: null },
  },
  {
    id: 'nagoya-castle',
    title: '名古屋城',
    genre: 'worship',
    disabled: '無料',
    assistant: '必要に応じて2名まで無料',
    conditions: '手帳・受給者証を改札で提示',
    sourceUrl: 'https://www.nagoyajo.city.nagoya.jp/info/fee/',
    checkedAt: '2026-12-06',
    match: { names: ['名古屋城'], brands: [], osmFilter: null },
  },
  {
    id: 'toho-cinemas',
    title: 'TOHOシネマズの障がい者割引',
    genre: 'culture',
    disabled: '1000円',
    assistant: '1名まで同料金（1000円）',
    conditions: '障がい者手帳・指定難病受給者証等・ミライロIDの提示。3D 等の追加料金は別',
    sourceUrl: 'https://help.tohotheater.jp/faq/show/1739?site_domain=default',
    checkedAt: '2026-12-06',
    match: { names: [], brands: ['TOHOシネマズ', 'TOHO CINEMAS', 'TOHOシネマ'], osmFilter: 'amenity=cinema' },
  },
  {
    id: 'aeon-cinema',
    title: 'イオンシネマの障がい者割引',
    genre: 'culture',
    disabled: '1000円',
    assistant: '2名まで同料金（1000円）',
    conditions: '障がい者手帳・登録者証・受給者証（ミライロID可）。一部対象外の作品・追加料金あり',
    sourceUrl: 'https://faq.aeoncinema.com/207',
    checkedAt: '2026-12-06',
    match: { names: [], brands: ['イオンシネマ', 'AEON CINEMA'], osmFilter: 'amenity=cinema' },
  },
  {
    id: '109-cinemas',
    title: '109シネマズの障がい者割引',
    genre: 'culture',
    disabled: '1000円',
    assistant: '2名まで同料金（1000円）',
    conditions: '障がい者手帳・ミライロIDの提示。プレミアム新宿は料金体系が別',
    sourceUrl: 'https://109cinemas.net/futakotamagawa/prices.html',
    checkedAt: '2026-12-06',
    match: { names: [], brands: ['109シネマズ', '109 CINEMAS', '109CINEMAS'], osmFilter: 'amenity=cinema' },
  },
  {
    id: 'united-cinemas',
    title: 'ユナイテッド・シネマの障がい者割引',
    genre: 'culture',
    disabled: '1000円',
    assistant: '1名まで同料金（1000円）',
    conditions: '障がい者手帳（ミライロID可）の提示。他の割引と併用不可。特別興行は対象外の場合あり',
    sourceUrl: 'https://www.unitedcinemas.jp/toyosu/price6.html',
    checkedAt: '2026-12-06',
    match: {
      names: [],
      brands: ['ユナイテッド・シネマ', 'ユナイテッドシネマ', 'UNITED CINEMAS'],
      osmFilter: 'amenity=cinema',
    },
  },
  {
    id: 'smt-cinemas',
    title: '松竹マルチプレックスシアターズ（MOVIX・ピカデリー）の障がい者手帳割引',
    genre: 'culture',
    disabled: '1000円',
    assistant: '2名まで同料金（1000円）',
    conditions: '障がい者手帳・指定難病等の受給者証・ミライロIDを持参',
    sourceUrl: 'https://www.smt-cinema.com/site/shinjuku/service.html',
    checkedAt: '2026-12-06',
    // 「ピカデリー」だけだと他社の館（例: ソウルの CGV ピカデリー）に当たるので、館名で当てる
    match: {
      names: ['新宿ピカデリー', '丸の内ピカデリー'],
      brands: ['MOVIX', '松竹マルチプレックスシアターズ'],
      osmFilter: 'amenity=cinema',
    },
  },
  {
    id: 't-joy',
    title: 'T・ジョイの障がい者割引',
    genre: 'culture',
    disabled: '1000円',
    assistant: '1名まで同料金（1000円）',
    conditions: '障がい者手帳・受給者証・登録者証・ミライロIDの原本を入場時に提示。同じ上映回に限る',
    sourceUrl: 'https://help.tjoy.jp/faq/show/124?category_id=2&site_domain=default',
    checkedAt: '2026-12-06',
    match: { names: [], brands: ['T・ジョイ', 'Tジョイ', 'T-JOY', 'T・JOY'], osmFilter: 'amenity=cinema' },
  },
  {
    id: 'kino-cinema',
    title: 'kino cinémaのハンディキャップ割引',
    genre: 'culture',
    disabled: '1000円',
    assistant: '付添1名まで（料金は館で確認）',
    conditions: '障がい者手帳の提示。特別上映は別料金の場合あり',
    sourceUrl: 'https://kinocinema.jp/shinjuku/price/',
    checkedAt: '2026-12-06',
    match: { names: [], brands: ['kino cinéma', 'kino cinema', 'キノシネマ'], osmFilter: 'amenity=cinema' },
  },
];

export const RULES: readonly Rule[] = [
  ...RAW_RULES,
  ...ZOO_AQUARIUM_RULES,
  ...REGIONAL_SIGHT_RULES,
  ...KANTO_PUBLIC_RULES,
  ...CHAIN_RULES,
  ...THEME_PARK_RULES,
  ...NATIONWIDE_01_RULES,
  ...NATIONWIDE_02_RULES,
  ...NATIONWIDE_03_RULES,
  ...NATIONWIDE_04_RULES,
  ...NATIONWIDE_05_RULES,
  ...NATIONWIDE_06_RULES,
  ...NATIONWIDE_07_RULES,
  ...TOKYO_MUNICIPAL_RULES,
  ...CHAIN_02_RULES,
  ...KANTO_CHIBA_RULES,
  ...KANTO_GUNMA_RULES,
  ...KANTO_IBARAKI_RULES,
  ...KANTO_KANAGAWA_OTHER_RULES,
  ...KANTO_KANAGAWA_YOKOHAMA_KAWASAKI_RULES,
  ...KANTO_SAITAMA_RULES,
  ...KANTO_TOCHIGI_RULES,
  ...KANTO_TOKYO_23KU_RULES,
  ...KANTO_TOKYO_TAMA_RULES,
  ...KANSAI_HYOGO_RULES,
  ...KANSAI_KYOTO_RULES,
  ...KANSAI_NARA_SHIGA_WAKAYAMA_RULES,
  ...KANSAI_OSAKA_CITY_RULES,
  ...KANSAI_OSAKA_OTHER_RULES,
  ...KYUSHU_FUKUOKA_RULES,
  ...KYUSHU_SOUTH_RULES,
  ...KYUSHU_WEST_RULES,
  ...TOKAI_AICHI_OTHER_RULES,
  ...TOKAI_NAGOYA_RULES,
  ...KANSAI_EXTRA_RULES,
  ...KANSAI_OSAKA_EXTRA_RULES,
  ...KYUSHU_EXTRA_RULES,
  ...TOKAI_EXTRA_RULES,
  ...KANSAI_EXTRA_2_RULES,
  ...SURVEY_GIFU_SHIZUOKA_RULES,
  ...SURVEY_HIROSHIMA_YAMAGUCHI_RULES,
  ...SURVEY_HOKKAIDO_RULES,
  ...SURVEY_HOKURIKU_RULES,
  ...SURVEY_KOSHIN_RULES,
  ...SURVEY_OKINAWA_MIE_RULES,
  ...SURVEY_SANIN_OKAYAMA_RULES,
  ...SURVEY_SHIKOKU_RULES,
  ...SURVEY_TOHOKU_NORTH_RULES,
  ...SURVEY_TOHOKU_SOUTH_RULES,
].map((r) => Rule.schema.parse(r));
