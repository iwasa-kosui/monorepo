import { fireEvent, render, screen } from '@testing-library/react';
import typescriptCompiler from 'typescript';
import { describe, expect, it, vi } from 'vitest';

import { readPostFile } from './testSupport';
import { TypeTestWorkbench } from './TypeTestWorkbench';

// Worker の代わりに、同じ言語サービスをその場で呼ぶ。
vi.mock('./typeClient', async () => {
  const { nodeBaseFiles } = await import('./testSupport');
  const { createTypeService } = await import('./typeService');
  const service = createTypeService(typescriptCompiler, nodeBaseFiles());
  return {
    checkInWorker: async (
      files: Record<string, string>,
      testFile: string,
      valueOf: { file: string; typeName: string },
    ) => {
      service.setFiles(files);
      return {
        type: 'check',
        run: service.runTypeTests(testFile),
        problems: Object.fromEntries(Object.keys(files).map((file) => [file, service.problems(file)])),
        value: service.typeValue(valueOf.file, valueOf.typeName),
        version: typescriptCompiler.version,
      };
    },
    quickInfoInWorker: async () => null,
  };
});

// CodeMirror の代わりに、素の入力欄を使う。
vi.mock('./CodeEditor', () => ({
  CodeEditor: (
    { value, onChange, label, readOnly }: {
      value: string;
      onChange?: (value: string) => void;
      label: string;
      readOnly?: boolean;
    },
  ) => (
    <textarea
      aria-label={label}
      value={value}
      readOnly={readOnly}
      onChange={(event) => onChange?.(event.target.value)}
    />
  ),
}));

const quine = readPostFile('quine.ts.txt');

describe('TypeTestWorkbench', () => {
  it('記事の Quine は、型のテストに成功する', async () => {
    render(<TypeTestWorkbench code={quine} />);
    expect(await screen.findByText('✓ テスト成功')).toBeTruthy();
    // Test Files と Tests の 2 行に出る。
    expect(screen.getAllByText('1 passed')).toHaveLength(2);
    expect(screen.getByText('no errors')).toBeTruthy();
    expect(screen.getByText('問題 0')).toBeTruthy();
  });

  it('テストファイルは、ソースコードを文字列リテラル型として埋め込む', () => {
    render(<TypeTestWorkbench code={quine} />);
    fireEvent.click(screen.getByRole('tab', { name: /quine\.test-d\.ts/ }));
    const editor = screen.getByLabelText<HTMLTextAreaElement>('quine.test-d.ts');
    expect(editor.readOnly).toBe(true);
    expect(editor.value).toContain(`type Source = ${JSON.stringify(quine)};`);
    expect(editor.value).toContain('expectTypeOf<Q>().toEqualTypeOf<Source>();');
  });

  it('ソースコードを書き換えるとテストが失敗し、元に戻すと成功する', async () => {
    render(<TypeTestWorkbench code={quine} />);
    await screen.findByText('✓ テスト成功');

    fireEvent.change(screen.getByLabelText('quine.ts'), { target: { value: quine.replace('type Q=', 'type Q= ') } });
    expect(await screen.findByText('× テスト失敗')).toBeTruthy();
    expect(screen.getByText('FAIL')).toBeTruthy();
    expect(screen.getByText(/TypeCheckError: /)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: '元に戻す' }));
    expect(await screen.findByText('✓ テスト成功')).toBeTruthy();
  });

  it('ソースコードに型エラーがあると、テストの失敗とあわせて表示する', async () => {
    render(<TypeTestWorkbench code={quine} />);
    await screen.findByText('✓ テスト成功');

    fireEvent.change(screen.getByLabelText('quine.ts'), { target: { value: `${quine}x` } });
    expect(await screen.findByText('× テスト失敗')).toBeTruthy();
    expect(screen.getByText('FAIL')).toBeTruthy();
    expect(screen.getByText('ERROR')).toBeTruthy();
    expect(screen.getByText('1 error')).toBeTruthy();
  });

  it('パネルを切り替えると、型の評価結果を表示する', async () => {
    render(<TypeTestWorkbench code={quine} />);
    await screen.findByText('✓ テスト成功');
    fireEvent.click(screen.getByRole('tab', { name: 'Q の型' }));
    expect(screen.getByText(quine, { selector: 'pre' })).toBeTruthy();
  });
});
