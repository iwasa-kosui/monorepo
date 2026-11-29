/** テストファイルが import する `vitest` の、型のテストに必要な部分だけの型定義。 */
const vitestDeclaration = `export { expectTypeOf } from 'expect-type';
export declare const test: (name: string, fn: () => void) => void;
export declare const it: typeof test;
export declare const describe: (name: string, fn: () => void) => void;
`;

/**
 * 型検査の対象から import できる、仮想の node_modules を作る。
 * expectTypeFiles は、expect-type の dist にある型定義の、ファイル名から中身への対応。
 */
export const virtualModules = (expectTypeFiles: Readonly<Record<string, string>>): Map<string, string> =>
  new Map([
    ['/node_modules/vitest/package.json', '{"name":"vitest","types":"index.d.ts"}'],
    ['/node_modules/vitest/index.d.ts', vitestDeclaration],
    ['/node_modules/expect-type/package.json', '{"name":"expect-type","types":"dist/index.d.ts"}'],
    ...Object.entries(expectTypeFiles).map(([name, text]): [string, string] => [
      `/node_modules/expect-type/dist/${name}`,
      text,
    ]),
  ]);

/** ソースコードを文字列リテラル型として埋め込んだ、vitest の型のテストを作る。 */
export const typeTestFor = (sourceFile: string, typeName: string, source: string): string =>
  `import { expectTypeOf, test } from "vitest";

// ${sourceFile} の内容を、文字列リテラル型にしたもの
type Source = ${JSON.stringify(source)};

test("型 ${typeName} は、${sourceFile} のソースコードと一致する", () => {
  expectTypeOf<${typeName}>().toEqualTypeOf<Source>();
});
`;
