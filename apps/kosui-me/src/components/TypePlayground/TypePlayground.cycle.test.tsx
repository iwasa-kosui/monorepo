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

const cycle = readFileSync(
  join(process.cwd(), 'src/content/posts/2026-11-30-type-level-quine.cycle.quine.ts.txt'),
  'utf8',
);

describe('TypePlayground の applyResult', () => {
  it('循環する Quine は、評価結果を 3 回ソースコードにすると最初に戻る', async () => {
    render(<TypePlayground code={cycle} applyResult />);
    const textarea = screen.getByLabelText<HTMLTextAreaElement>('TypeScriptのソースコード');
    const apply = screen.getByRole<HTMLButtonElement>('button', { name: '型をソースコードにする' });
    const seen = [textarea.value];

    for (let count = 1; count <= 3; count += 1) {
      await waitFor(() => expect(apply.disabled).toBe(false));
      fireEvent.click(apply);
      seen.push(textarea.value);
    }

    expect(seen[1]).not.toBe(cycle);
    expect(seen[2]).not.toBe(cycle);
    expect(seen[1]).not.toBe(seen[2]);
    expect(seen[3]).toBe(cycle);
    expect(await screen.findByText('3回で、最初のソースコードに戻りました')).toBeTruthy();
  });
});
