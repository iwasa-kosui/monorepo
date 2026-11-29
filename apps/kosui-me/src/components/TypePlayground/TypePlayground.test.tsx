import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { firstDifference, TypePlayground } from './TypePlayground';

describe('firstDifference', () => {
  it('同じ文字列なら null を返す', () => {
    expect(firstDifference('abc', 'abc')).toBeNull();
  });

  it('最初に異なる位置を 1 から数えて返す', () => {
    expect(firstDifference('abc', 'abd')).toBe(3);
  });

  it('片方がもう片方の先頭部分なら、短いほうの次の位置を返す', () => {
    expect(firstDifference('abc\n', 'abc')).toBe(4);
  });
});

describe('TypePlayground', () => {
  it('渡したコードを、そのまま入力欄に表示する', () => {
    const code = 'type Q=[\'"\',"`${1}`"]';
    render(<TypePlayground code={code} />);
    expect(screen.getByLabelText<HTMLTextAreaElement>('TypeScriptのソースコード').value).toBe(code);
  });

  it('Worker が使えない環境では、読み込めなかったことを表示する', async () => {
    render(<TypePlayground code='type Q = 1' />);
    expect(await screen.findByText('TypeScriptを読み込めませんでした')).toBeTruthy();
  });
});
