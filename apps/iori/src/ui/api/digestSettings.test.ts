import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  addDigestTopic,
  changeDigestTopicEnabled,
  fetchDigestSubscriptionOrThrow,
  formatDeliveryHour,
  saveDigestSubscription,
  timeZoneOptions,
} from './digestSettings.ts';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('formatDeliveryHour', () => {
  it.each([
    [0, '0:30'],
    [6, '6:30'],
    [23, '23:30'],
  ])('配信時刻 %i 時を、毎時30分の配信に合わせて %s と書く', (hour, expected) => {
    expect(formatDeliveryHour(hour)).toBe(expected);
  });
});

describe('timeZoneOptions', () => {
  it('現在の値が一覧にないときは、先頭に足して選択を保つ', () => {
    expect(timeZoneOptions(['Asia/Tokyo'], 'UTC')).toEqual(['UTC', 'Asia/Tokyo']);
  });

  it('一覧を取得できない環境でも、現在の値だけを並べる', () => {
    expect(timeZoneOptions([], 'Asia/Tokyo')).toEqual(['Asia/Tokyo']);
  });

  it('インスタンスに従う設定のときは、一覧をそのまま返す', () => {
    expect(timeZoneOptions(['Asia/Tokyo'], null)).toEqual(['Asia/Tokyo']);
  });
});

describe('saveDigestSubscription', () => {
  const subscription = { enabled: true, deliveryHour: 6, timeZone: null } as const;

  it.each([
    [400, '入力内容が正しくありません'],
    [403, '権限がありません'],
    [500, '保存できませんでした'],
  ])('HTTP %i の失敗を、読める説明にして返す', async (status, expected) => {
    vi.stubGlobal('fetch', async () => new Response('{}', { status }));

    const outcome = await saveDigestSubscription(subscription);

    expect(!outcome.ok && outcome.message).toContain(expected);
  });

  it('入れ子の応答から購読の設定を取り出す', async () => {
    vi.stubGlobal(
      'fetch',
      async () => new Response('{"subscription":{"enabled":true,"deliveryHour":6,"timeZone":null}}', { status: 200 }),
    );

    const saved = await saveDigestSubscription(subscription);
    const fetched = await fetchDigestSubscriptionOrThrow();

    expect(saved.ok && saved.value).toEqual(subscription);
    expect(fetched).toEqual(subscription);
  });

  it('通信に失敗しても、例外を投げずに失敗を返す', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('network');
    });

    const outcome = await saveDigestSubscription(subscription);

    expect(outcome.ok).toBe(false);
  });
});

describe('addDigestTopic', () => {
  it.each([
    [400, '名前と説明を入力'],
    [403, '権限がありません'],
    [500, '追加できませんでした'],
  ])('HTTP %i の失敗を、読める説明にして返す', async (status, expected) => {
    vi.stubGlobal('fetch', async () => new Response('{}', { status }));

    const outcome = await addDigestTopic({ name: 'Rust', description: 'Rust の話題' });

    expect(!outcome.ok && outcome.message).toContain(expected);
  });
});

describe('changeDigestTopicEnabled', () => {
  it.each([
    [404, '見つかりません'],
    [403, '権限がありません'],
    [500, '変更できませんでした'],
  ])('HTTP %i の失敗を、読める説明にして返す', async (status, expected) => {
    vi.stubGlobal('fetch', async () => new Response('{}', { status }));

    const outcome = await changeDigestTopicEnabled('rust', false);

    expect(!outcome.ok && outcome.message).toContain(expected);
  });

  it('トピックのキーに含まれる記号を、パスの区切りとして解釈させない', async () => {
    const requested: string[] = [];
    vi.stubGlobal('fetch', async (input: string) => {
      requested.push(input);
      return new Response('{"topic":{"topicKey":"a/b","name":"n","description":"d","enabled":false}}');
    });

    const outcome = await changeDigestTopicEnabled('a/b', false);

    expect(requested).toEqual(['/api/iori/v1/digest-topics/a%2Fb']);
    expect(outcome.ok && outcome.value.enabled).toBe(false);
  });
});
