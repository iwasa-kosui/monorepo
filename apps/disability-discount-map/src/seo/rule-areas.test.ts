import { describe, expect, it } from 'vitest';

import type { PlaceIndex } from '../api/place-index.ts';
import { ruleAreas } from './rule-areas.ts';

const index = (areas: readonly (readonly [string, string])[]) =>
  ({
    discounts: [{ origin: 'rule', source: '制度' }],
    places: areas.map(([prefecture, area]) => ({ prefecture, area, discounts: [0] })),
  }) as unknown as PlaceIndex;

describe('ruleAreas', () => {
  it('市区町村を重ねずに並べる', () => {
    expect(ruleAreas(index([['東京都', '東京都台東区 上野公園'], ['東京都', '東京都台東区 池之端']])).get('制度')).toBe(
      '東京都台東区',
    );
  });

  it('1 か所だけなら町名まで出し、場所のデータに無ければルールの位置の地域を使う', () => {
    expect(ruleAreas(index([['東京都', '東京都台東区 上野公園']])).get('制度')).toBe('東京都台東区 上野公園');
    const rules = [{ id: 'x', title: '別の制度' }];
    expect(ruleAreas(index([]), rules, { 'rule/x': '大阪府堺市 百舌鳥' }).get('別の制度')).toBe('大阪府堺市 百舌鳥');
  });

  it('市区町村が多ければ都道府県にまとめ、都道府県も多ければ載せない', () => {
    const tokyo = ['港区', '台東区', '北区', '足立区'].map((c) => ['東京都', `東京都${c} 町`] as const);
    expect(ruleAreas(index(tokyo)).get('制度')).toBe('東京都');
    const many = ['東京都', '千葉県', '埼玉県', '茨城県'].map((p) => [p, `${p}市 町`] as const);
    expect(ruleAreas(index(many)).has('制度')).toBe(false);
  });
});
