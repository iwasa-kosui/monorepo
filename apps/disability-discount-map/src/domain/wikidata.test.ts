import { describe, expect, it } from 'vitest';

import { parseEntity, pickNearby, sameName } from './wikidata.ts';

describe('parseEntity', () => {
  it('座標と画像を取り出す', () => {
    expect(parseEntity('Q1', {
      P625: [{ mainsnak: { datavalue: { value: { latitude: 35.7, longitude: 139.7 } } } }],
      P18: [{ mainsnak: { datavalue: { value: 'Museum.jpg' } } }],
    })).toEqual({ id: 'Q1', coordinate: { lat: 35.7, lon: 139.7 }, image: 'Museum.jpg' });
    expect(parseEntity('Q2', undefined)).toEqual({ id: 'Q2', coordinate: undefined, image: undefined });
  });
});

describe('pickNearby', () => {
  const at = { lat: 35.7, lon: 139.7 };
  it('近くにあり画像のある項目のうち、いちばん近いものを選ぶ', () => {
    const near = { id: 'Q1', coordinate: { lat: 35.701, lon: 139.7 }, image: 'a.jpg' };
    const nearer = { id: 'Q2', coordinate: { lat: 35.7001, lon: 139.7 }, image: 'b.jpg' };
    expect(pickNearby(at, [near, nearer])?.id).toBe('Q2');
  });
  it('遠い項目・座標の無い項目・画像の無い項目は選ばない', () => {
    expect(pickNearby(at, [
      { id: 'Q1', coordinate: { lat: 34.7, lon: 135.5 }, image: 'a.jpg' },
      { id: 'Q2', image: 'b.jpg' },
      { id: 'Q3', coordinate: { lat: 35.7, lon: 139.7 } },
    ])).toBeUndefined();
  });
});

describe('sameName', () => {
  it('ラベルか別名が名前と同じ結果だけを残す', () => {
    expect(sameName('あしかがフラワーパーク', { label: 'あしかがフラワーパーク' })).toBe(true);
    expect(sameName('ホキ美術館', { label: 'Hoki Museum', match: { text: 'ホキ 美術館' } })).toBe(true);
    expect(sameName('あしかがフラワーパーク', { label: 'あしかがフラワーパーク駅' })).toBe(false);
  });
});
