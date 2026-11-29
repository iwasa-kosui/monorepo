import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import typescript from 'typescript';
import { describe, expect, it, vi } from 'vitest';

import { createTypeEvaluator } from './evaluateType';
import { TypePlayground } from './TypePlayground';

// Worker の代わりに、同じ評価の処理をその場で呼ぶ。
vi.mock('./typeClient', async () => {
  const libDirectory = dirname(createRequire(import.meta.url).resolve('typescript'));
  const libFiles = new Map(
    readdirSync(libDirectory)
      .filter((name) => /^lib\.(es5|decorators|decorators\.legacy)\.d\.ts$/.test(name))
      .map((name): [string, string] => [`/${name}`, readFileSync(join(libDirectory, name), 'utf8')]),
  );
  const evaluate = createTypeEvaluator(typescript, libFiles);
  return {
    evaluateInWorker: (source: string, typeName: string) =>
      Promise.resolve({ evaluation: evaluate(source, typeName), version: typescript.version }),
  };
});

const relay = [1, 2, 3, 4].map((stage) =>
  readFileSync(
    join(process.cwd(), 'src/content/posts', `2026-11-30-type-level-quine.relay-${stage}.quine.ts.txt`),
    'utf8',
  )
);
const stages = ['conditional type', 'mapped type', '型引数', 'タプル型'].map((label, index) => ({
  label,
  code: relay[index] ?? '',
}));

describe('TypePlayground の applyResult', () => {
  it('循環する Quine は、評価結果を 4 回ソースコードにすると最初に戻る', async () => {
    render(<TypePlayground code={relay[0] ?? ''} applyResult stages={stages} />);
    const textarea = screen.getByLabelText<HTMLTextAreaElement>('TypeScriptのソースコード');
    const apply = screen.getByRole<HTMLButtonElement>('button', { name: '型をソースコードにする' });
    const current = () => document.querySelector('[aria-current="step"]')?.textContent;
    const seen = [textarea.value];
    const labels = [current()];

    for (let count = 1; count <= 4; count += 1) {
      await waitFor(() => expect(apply.disabled).toBe(false));
      fireEvent.click(apply);
      seen.push(textarea.value);
      labels.push(current());
    }

    expect(seen).toEqual([relay[0], relay[1], relay[2], relay[3], relay[0]]);
    expect(labels).toEqual([
      '1. conditional type',
      '2. mapped type',
      '3. 型引数',
      '4. タプル型',
      '1. conditional type',
    ]);
    expect(await screen.findByText('4回で、最初のソースコードに戻りました')).toBeTruthy();
  });
});
