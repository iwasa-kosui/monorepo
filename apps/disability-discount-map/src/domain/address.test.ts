import { describe, expect, it } from 'vitest';

import { completeAddress } from './address.ts';

describe('completeAddress', () => {
  it.each([
    ['市の名前が抜けている', '東京都東1-15-30', '東京都国立市 東一丁目', '東京都国立市東1-15-30'],
    ['都道府県も市も抜けている', '浜町2丁目1-1', '千葉県船橋市 浜町二丁目', '千葉県船橋市浜町2丁目1-1'],
    ['都道府県だけ抜けている', '小田原市栄町2-3-9', '神奈川県小田原市 栄町二丁目', '神奈川県小田原市栄町2-3-9'],
    [
      '政令指定都市の市が抜けている',
      '中央区下通1丁目12-27',
      '熊本県熊本市中央区 下通一丁目',
      '熊本県熊本市中央区下通1丁目12-27',
    ],
  ])('%s', (_, address, area, expected) => {
    expect(completeAddress(address, area)).toBe(expected);
  });

  it.each([
    ['欠けていない', '東京都 台東区 上野公園 13 9', '東京都台東区 上野公園'],
    ['町名が座標と食い違う', '東京都西1-2-3', '東京都国立市 東一丁目'],
    ['ローマ字で書かれている', '1 Chome-30-3 Higashiikebukuro', '東京都豊島区 東池袋一丁目'],
    ['郡が書かれている', '群馬県多野郡上野村大字川和', '群馬県上野村 大字川和'],
    ['番地しか無い', '1丁目18-19', '東京都千代田区 外神田一丁目'],
  ])('%sときは変えない', (_, address, area) => {
    expect(completeAddress(address, area)).toBe(address);
  });
});
