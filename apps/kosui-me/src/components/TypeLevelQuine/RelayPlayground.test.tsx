import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import typescriptCompiler from 'typescript';
import { describe, expect, it, vi } from 'vitest';

import { createTypeEvaluator } from '../TypePlayground/evaluateType';
import { RelayPlayground } from './RelayPlayground';

// Worker の代わりに、同じ評価の処理をその場で呼ぶ。
vi.mock('../TypePlayground/typeClient', async () => {
  const libDirectory = dirname(createRequire(import.meta.url).resolve('typescript'));
  const libFiles = new Map(
    readdirSync(libDirectory)
      .filter((name) => /^lib\.(es5|decorators|decorators\.legacy)\.d\.ts$/.test(name))
      .map((name): [string, string] => [`/${name}`, readFileSync(join(libDirectory, name), 'utf8')]),
  );
  const evaluate = createTypeEvaluator(typescriptCompiler, libFiles);
  return {
    evaluateInWorker: (source: string, typeName: string) =>
      Promise.resolve({ evaluation: evaluate(source, typeName), version: typescriptCompiler.version }),
  };
});

// QuickJS の代わりに、その場で実行して console.log の出力を集める。
vi.mock('../CodePlayground/useQuickJS', () => {
  const evalCode = async (code: string) => {
    const logs: string[] = [];
    try {
      new Function('console', code)({ log: (...parts: unknown[]) => logs.push(parts.join(' ')) });
      return { logs, error: null };
    } catch (error) {
      return { logs, error: String(error) };
    }
  };
  return { useQuickJS: () => ({ ready: true, loading: false, evalCode, initialize: async () => {} }) };
});

const read = (name: string): string =>
  readFileSync(join(process.cwd(), 'src/content/posts', `2026-11-30-type-level-quine.${name}`), 'utf8');
const typescript = read('relay.ts.txt');
const javascript = read('relay.js.txt');

describe('RelayPlayground', () => {
  it('型の評価結果を実行すると、2 回で最初のソースコードに戻る', async () => {
    render(<RelayPlayground typescript={typescript} javascript={javascript} />);
    const textarea = screen.getByLabelText<HTMLTextAreaElement>('リレーするソースコード');
    const apply = screen.getByRole<HTMLButtonElement>('button', { name: '結果をソースコードにする' });
    const current = () => document.querySelector('[aria-current="step"]')?.textContent;

    expect(textarea.value).toBe(typescript);
    expect(current()).toBe('TypeScriptの型');
    expect(await screen.findByText('評価結果は、JavaScriptのプログラムです')).toBeTruthy();

    await waitFor(() => expect(apply.disabled).toBe(false));
    fireEvent.click(apply);
    expect(textarea.value).toBe(javascript);
    expect(current()).toBe('JavaScript');
    expect(await screen.findByText('実行結果は、最初のTypeScriptのソースコードです')).toBeTruthy();

    await waitFor(() => expect(apply.disabled).toBe(false));
    fireEvent.click(apply);
    expect(textarea.value).toBe(typescript);
    expect(current()).toBe('TypeScriptの型');
    expect(await screen.findByText('2回で、最初のソースコードに戻りました')).toBeTruthy();
  });
});
