import { pluginEventNames } from '@iwasa-kosui/iori-plugin-api';
import { describe, expect, it } from 'vitest';

import { ARCHIVE_PLAIN_EVENT_NAMES } from '../domain/domainEvent/domainEventArchive.ts';

describe('プラグインのイベントのカタログ', () => {
  it('カタログの名前はすべて、アーカイブで伏せ字にしない名前に含まれる', () => {
    const plain: readonly string[] = ARCHIVE_PLAIN_EVENT_NAMES;

    expect(pluginEventNames.filter((name) => !plain.includes(name))).toEqual([]);
  });
});
