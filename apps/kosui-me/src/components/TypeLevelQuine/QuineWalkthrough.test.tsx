import { fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { QuineWalkthrough } from './QuineWalkthrough';

const quine = readFileSync(
  join(process.cwd(), 'src/content/posts/2026-11-30-type-level-quine.quine.ts.txt'),
  'utf8',
);

describe('QuineWalkthrough', () => {
  it('最後の手順まで進めると、ソースコードと一致することを表示する', () => {
    render(<QuineWalkthrough code={quine} />);
    fireEvent.click(screen.getByRole('button', { name: '一時停止' }));
    const next = screen.getByRole<HTMLButtonElement>('button', { name: '次へ' });
    while (!next.disabled) {
      fireEvent.click(next);
    }
    expect(screen.getByText('11 / 11')).toBeTruthy();
    expect(screen.getByText('連結した結果は、ソースコードと一致します。')).toBeTruthy();
    expect(screen.getByText(`ソースコードと一致しています（${quine.length}文字）`).getAttribute('aria-hidden')).toBe(
      'false',
    );
  });

  it('分解できないソースコードでは何も表示しない', () => {
    const { container } = render(<QuineWalkthrough code='type Q = 1' />);
    expect(container.innerHTML).toBe('');
  });
});
