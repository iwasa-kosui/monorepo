import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import typescriptCompiler from 'typescript';
import { describe, expect, it, vi } from 'vitest';

import { readPostFile } from '../TypePlayground/testSupport';
import { RelayPlayground } from './RelayPlayground';

// Worker の代わりに、同じ言語サービスをその場で呼ぶ。
vi.mock('../TypePlayground/typeClient', async () => {
  const { nodeBaseFiles } = await import('../TypePlayground/testSupport');
  const { createTypeService } = await import('../TypePlayground/typeService');
  const service = createTypeService(typescriptCompiler, nodeBaseFiles());
  return {
    evaluateInWorker: async (source: string, typeName: string) => {
      service.setFiles({ 'playground.ts': source });
      return {
        type: 'value',
        result: service.typeValue('playground.ts', typeName),
        problems: service.problems('playground.ts'),
        version: typescriptCompiler.version,
      };
    },
  };
});

// CodeMirror の代わりに、素の入力欄を使う。
vi.mock('../TypePlayground/CodeEditor', () => ({
  CodeEditor: ({ value, onChange, label }: { value: string; onChange?: (value: string) => void; label: string }) => (
    <textarea aria-label={label} value={value} onChange={(event) => onChange?.(event.target.value)} />
  ),
}));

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

const typescript = readPostFile('relay.ts.txt');
const javascript = readPostFile('relay.js.txt');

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
