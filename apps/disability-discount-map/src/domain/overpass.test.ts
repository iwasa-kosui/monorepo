import { describe, expect, it } from 'vitest';

import { incompleteReason } from './overpass.ts';

describe('incompleteReason', () => {
  it('remark があれば途中までの結果とみなす', () => {
    const json = { elements: [], remark: 'runtime error: Query timed out in "query" at line 3 after 121 seconds.' };
    expect(incompleteReason(json)).toMatch(/timed out/);
  });
  it('remark が無ければ完全な結果', () => {
    expect(incompleteReason({ elements: [] })).toBeUndefined();
    expect(incompleteReason({ elements: [], remark: '' })).toBeUndefined();
    expect(incompleteReason(null)).toBeUndefined();
  });
});
