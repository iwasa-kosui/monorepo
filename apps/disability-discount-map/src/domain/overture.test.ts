import { describe, expect, it } from 'vitest';

import { Facility } from './facility.ts';
import { findLocated, formatAddress, formatPhone, matchesChain, Overture, type OverturePlace } from './overture.ts';
import { Place } from './place.ts';
import { Rule } from './rule.ts';

const museum = Rule.schema.parse({
  id: 'test-museum',
  title: 'テスト美術館の割引',
  genre: 'museum',
  disabled: '無料',
  assistant: '1名無料',
  conditions: '',
  sourceUrl: 'https://example.com/',
  checkedAt: '2026-12-07',
  match: { names: ['テスト市立美術館'], brands: [], osmFilter: null },
  location: { lat: 35.7, lon: 139.7 },
});
const karaoke = Rule.schema.parse({
  id: 'test-karaoke',
  title: 'テストカラオケの割引',
  genre: 'karaoke',
  disabled: '室料半額',
  assistant: null,
  conditions: '',
  sourceUrl: 'https://example.com/',
  checkedAt: '2026-12-07',
  match: { names: [], brands: ['ビッグエコー', 'BIG ECHO'], osmFilter: 'amenity=karaoke_box' },
});

let seq = 0;
const ov = (o: Partial<OverturePlace> & Pick<OverturePlace, 'name' | 'lat' | 'lon'>): OverturePlace => ({
  id: `00000000-0000-0000-0000-${String(++seq).padStart(12, '0')}`,
  confidence: 0.9,
  ...o,
});

describe('formatAddress', () => {
  it('都道府県が無ければ、地域のコードから足す', () => {
    expect(formatAddress({ address: '博多区那珂6-23-1', region: 'JP-40' })).toBe('福岡県博多区那珂6-23-1');
    expect(formatAddress({ address: '東京都中央区銀座4-2-17', region: 'JP-13' })).toBe('東京都中央区銀座4-2-17');
    expect(formatAddress({ address: '銀座4丁目2-17' })).toBe('銀座4丁目2-17');
    expect(formatAddress({})).toBeUndefined();
  });
});

describe('formatPhone', () => {
  it('+81 を 0 に直し、番号でないものは捨てる', () => {
    expect(formatPhone('+81335628331')).toBe('0335628331');
    expect(formatPhone('+81 3-5628-8331')).toBe('03-5628-8331');
    expect(formatPhone('03-5628-8331')).toBe('03-5628-8331');
    expect(formatPhone('電話なし')).toBeUndefined();
  });
});

describe('findLocated', () => {
  it('名前がそのまま同じものを、名前を含むだけのものより先に選ぶ', () => {
    const exact = ov({ name: 'テスト市立美術館', lat: 35.71, lon: 139.7, category: 'art_museum' });
    const annex = ov({ name: 'テスト市立美術館 別館', lat: 35.7, lon: 139.7, category: 'art_museum' });
    expect(findLocated(museum, [annex, exact])).toBe(exact);
  });
  it('名前を含むだけの館内の店や、ルールの位置から遠いものは選ばない', () => {
    const cafe = ov({ name: 'テスト市立美術館カフェ', lat: 35.7, lon: 139.7, category: 'cafe' });
    const far = ov({ name: 'テスト市立美術館', lat: 36.0, lon: 139.7 });
    expect(findLocated(museum, [cafe, far])).toBeUndefined();
  });
});

describe('matchesChain', () => {
  it('ブランドを含み、種類が合う店だけ', () => {
    expect(matchesChain(karaoke, ov({ name: 'ビッグエコー 新宿店', lat: 35, lon: 139, category: 'music_venue' })))
      .toBe(true);
    expect(matchesChain(karaoke, ov({ name: 'ビッグエコー 新宿店', lat: 35, lon: 139, category: 'restaurant' })))
      .toBe(false);
    expect(matchesChain(museum, ov({ name: 'テスト市立美術館', lat: 35.7, lon: 139.7 }))).toBe(false);
  });
});

describe('Overture.candidateTest', () => {
  it('チェーンのブランドと、位置のあるルールの近くの名前の部分一致を残す', () => {
    const test = Overture.candidateTest([museum, karaoke]);
    expect(test({ name: 'ビッグエコー 札幌店', lat: 43, lon: 141 })).toBe(true);
    expect(test({ name: 'テスト市立美術館 別館', lat: 35.71, lon: 139.7 })).toBe(true);
    expect(test({ name: 'テスト市立美術館 別館', lat: 34, lon: 135 })).toBe(false);
    expect(test({ name: 'ほかの店', lat: 35.7, lon: 139.7 })).toBe(false);
  });
});

describe('Overture.supplement', () => {
  it('名前の合う台帳の施設に、近くの Overture の施設の情報を補う（チェーンの店は除く）', () => {
    const [plain] = Facility.toPlaces([{
      id: 'node/5',
      name: 'テスト民家園',
      lat: 35.6,
      lon: 139.5,
      genre: 'museum',
      osmDiscounts: [{ target: 'disabled', free: true, label: '無料', source: 'fee:disabled=no', origin: 'osm' }],
    }], []) as [Place];
    const near = ov({ name: '川崎市立テスト民家園', lat: 35.601, lon: 139.5, phone: '0441234567' });
    const far = ov({ name: 'テスト民家園', lat: 35.7, lon: 139.5, phone: '0449999999' });
    expect(Overture.supplement([plain], [far, near], [])[0]?.phone).toBe('0441234567');
  });
  it('ルールの位置に出していた場所を、Overture の施設の位置に直し、情報を補う', () => {
    const base = Place.fromRuleLocations([museum], []);
    const o = ov({
      name: 'テスト市立美術館',
      lat: 35.705,
      lon: 139.702,
      website: 'example.com/museum',
      phone: '+81312345678',
      address: '東京都テスト区1-1',
    });
    const [p] = Overture.supplement(base, [o], [museum]);
    expect(p).toMatchObject({
      id: 'rule/test-museum',
      lat: 35.705,
      lon: 139.702,
      website: 'https://example.com/museum',
      phone: '0312345678',
      address: '東京都テスト区1-1',
    });
  });
  it('台帳の施設の情報は上書きせず、足りないものだけ補う', () => {
    const [osm] = Facility.toPlaces([{
      id: 'node/1',
      name: 'テスト市立美術館',
      lat: 35.7,
      lon: 139.7,
      genre: 'museum',
      rules: [museum.id],
      website: 'https://osm.example/',
    }], [museum]) as [Place];
    const o = ov({
      name: 'テスト市立美術館',
      lat: 35.7,
      lon: 139.7,
      website: 'https://ov.example/',
      phone: '0312345678',
    });
    const [p] = Overture.supplement([osm], [o], [museum]);
    expect(p).toMatchObject({ id: 'node/1', lat: 35.7, website: 'https://osm.example/', phone: '0312345678' });
  });
  it('台帳に無いチェーンの店を足し、近くの同じ店や確からしさの低い店は足さない', () => {
    const [osm] = Facility.toPlaces(
      [{ id: 'node/2', name: 'ビッグエコー', lat: 35.69, lon: 139.7, genre: 'karaoke', rules: [karaoke.id] }],
      [karaoke],
    ) as [Place];
    const nearOsm = ov({ name: 'ビッグエコー 新宿店', lat: 35.6905, lon: 139.7, category: 'music_venue' });
    const fresh = ov({ name: 'ビッグエコー 渋谷店', lat: 35.66, lon: 139.7, category: 'music_venue' });
    const dupOfFresh = ov({
      name: 'ビッグエコー渋谷店',
      lat: 35.6601,
      lon: 139.7,
      category: 'music_venue',
      confidence: 0.6,
    });
    const doubtful = ov({
      name: 'ビッグエコー 池袋店',
      lat: 35.73,
      lon: 139.71,
      category: 'music_venue',
      confidence: 0.3,
    });
    const out = Overture.supplement([osm], [nearOsm, fresh, dupOfFresh, doubtful], [karaoke]);
    expect(out.map((p) => p.id)).toEqual(['node/2', `overture/${fresh.id}`]);
    expect(out[1]).toMatchObject({ name: 'ビッグエコー 渋谷店', genre: 'karaoke', chain: true });
  });
});
