import type ts from 'typescript';

type Ts = typeof ts;

export type TypeProblem = {
  /** 問題のあるファイルの名前。 */
  file: string;
  /** 問題のある範囲。ファイルの先頭から数えた文字の位置。 */
  from: number;
  to: number;
  line: number;
  column: number;
  message: string;
};

export type TypeResult =
  /** 文字列リテラル型。value は引用符もエスケープも付かない、型の値そのもの。 */
  | { kind: 'string'; value: string }
  /** 文字列リテラル型以外。text は省略なしの表示。 */
  | { kind: 'other'; text: string }
  /** 指定した名前の型エイリアスがない。 */
  | { kind: 'missing' };

/** `test(...)` 1 つ分の結果。errors が空なら成功。 */
export type TypeTest = { name: string; line: number; errors: TypeProblem[] };

export type TypeTestRun = {
  tests: TypeTest[];
  /** どのテストにも入らない位置の問題。テストファイル以外のファイルの問題も含む。 */
  otherProblems: TypeProblem[];
};

export type QuickInfo = { from: number; to: number; text: string };

export type TypeService = {
  /** 型検査するファイルを、渡した内容に置き換える。名前は `quine.ts` のように書く。 */
  setFiles: (files: Readonly<Record<string, string>>) => void;
  problems: (file: string) => TypeProblem[];
  quickInfo: (file: string, position: number) => QuickInfo | null;
  typeValue: (file: string, typeName: string) => TypeResult;
  /** テストファイルの `test(...)` と `it(...)` を集め、その範囲にある問題を失敗として割り当てる。 */
  runTypeTests: (testFile: string) => TypeTestRun;
};

const root = '/';
const defaultLib = 'lib.es5.d.ts';
const testFunctions = new Set(['test', 'it']);

/**
 * 仮想のファイルを型検査する言語サービスを作る。
 * baseFiles は、lib や型定義など、編集しないファイルの `/lib.es5.d.ts` のようなパスから中身への対応。
 */
export const createTypeService = (typescript: Ts, baseFiles: ReadonlyMap<string, string>): TypeService => {
  const options: ts.CompilerOptions = {
    strict: true,
    noEmit: true,
    target: typescript.ScriptTarget.ESNext,
    module: typescript.ModuleKind.ESNext,
    moduleResolution: typescript.ModuleResolutionKind.Bundler,
    lib: [defaultLib],
    types: [],
    skipLibCheck: true,
  };
  const userFiles = new Map<string, { text: string; version: number }>();
  const pathOf = (file: string): string => `${root}${file}`;
  const textOf = (path: string): string | undefined => userFiles.get(path)?.text ?? baseFiles.get(path);
  const directoryExists = (directory: string): boolean => {
    const prefix = directory.endsWith('/') ? directory : `${directory}/`;
    for (const path of [...userFiles.keys(), ...baseFiles.keys()]) {
      if (path.startsWith(prefix)) {
        return true;
      }
    }
    return false;
  };

  const host: ts.LanguageServiceHost = {
    getCompilationSettings: () => options,
    getScriptFileNames: () => [...userFiles.keys()],
    getScriptVersion: (path) => String(userFiles.get(path)?.version ?? 0),
    getScriptSnapshot: (path) => {
      const text = textOf(path);
      return text === undefined ? undefined : typescript.ScriptSnapshot.fromString(text);
    },
    getCurrentDirectory: () => root,
    getDefaultLibFileName: () => `${root}${defaultLib}`,
    fileExists: (path) => textOf(path) !== undefined,
    readFile: textOf,
    directoryExists,
    getDirectories: () => [],
  };
  const service = typescript.createLanguageService(host, typescript.createDocumentRegistry());

  const toProblem = (diagnostic: ts.Diagnostic, fallback: string): TypeProblem => {
    const sourceFile = diagnostic.file;
    const from = diagnostic.start ?? 0;
    const position = sourceFile?.getLineAndCharacterOfPosition(from) ?? { line: 0, character: 0 };
    return {
      file: sourceFile === undefined ? fallback : sourceFile.fileName.slice(root.length),
      from,
      to: from + (diagnostic.length ?? 0),
      line: position.line + 1,
      column: position.character + 1,
      message: typescript.flattenDiagnosticMessageText(diagnostic.messageText, '\n'),
    };
  };

  const problems = (file: string): TypeProblem[] => {
    const path = pathOf(file);
    if (!userFiles.has(path)) {
      return [];
    }
    return [...service.getSyntacticDiagnostics(path), ...service.getSemanticDiagnostics(path)].map((diagnostic) =>
      toProblem(diagnostic, file)
    );
  };

  return {
    setFiles: (files) => {
      const next = new Map(Object.entries(files).map(([file, text]): [string, string] => [pathOf(file), text]));
      for (const path of [...userFiles.keys()]) {
        if (!next.has(path)) {
          userFiles.delete(path);
        }
      }
      for (const [path, text] of next) {
        const current = userFiles.get(path);
        if (current === undefined) {
          userFiles.set(path, { text, version: 1 });
        } else if (current.text !== text) {
          userFiles.set(path, { text, version: current.version + 1 });
        }
      }
    },

    problems,

    quickInfo: (file, position) => {
      const info = service.getQuickInfoAtPosition(pathOf(file), position);
      if (info === undefined) {
        return null;
      }
      return {
        from: info.textSpan.start,
        to: info.textSpan.start + info.textSpan.length,
        text: typescript.displayPartsToString(info.displayParts),
      };
    },

    typeValue: (file, typeName) => {
      const program = service.getProgram();
      const sourceFile = program?.getSourceFile(pathOf(file));
      const alias = sourceFile?.statements.find((statement): statement is ts.TypeAliasDeclaration =>
        typescript.isTypeAliasDeclaration(statement) && statement.name.text === typeName
      );
      if (program === undefined || alias === undefined) {
        return { kind: 'missing' };
      }
      const checker = program.getTypeChecker();
      const type = checker.getTypeAtLocation(alias.name);
      if (type.isStringLiteral()) {
        return { kind: 'string', value: type.value };
      }
      const text = checker.typeToString(
        type,
        undefined,
        typescript.TypeFormatFlags.NoTruncation | typescript.TypeFormatFlags.InTypeAlias,
      );
      return { kind: 'other', text };
    },

    runTypeTests: (testFile) => {
      const sourceFile = service.getProgram()?.getSourceFile(pathOf(testFile));
      const ranges: { test: TypeTest; from: number; to: number }[] = [];
      const visit = (node: ts.Node): void => {
        if (
          typescript.isCallExpression(node)
          && typescript.isIdentifier(node.expression)
          && testFunctions.has(node.expression.text)
        ) {
          const [name] = node.arguments;
          if (name !== undefined && typescript.isStringLiteralLike(name) && sourceFile !== undefined) {
            ranges.push({
              test: {
                name: name.text,
                line: sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1,
                errors: [],
              },
              from: node.getStart(sourceFile),
              to: node.getEnd(),
            });
            return;
          }
        }
        typescript.forEachChild(node, visit);
      };
      if (sourceFile !== undefined) {
        visit(sourceFile);
      }

      // テストファイルより先に、ほかのファイルの問題を並べる。
      const otherProblems: TypeProblem[] = [];
      for (const path of userFiles.keys()) {
        const file = path.slice(root.length);
        if (file !== testFile) {
          otherProblems.push(...problems(file));
        }
      }
      for (const problem of problems(testFile)) {
        const range = ranges.find((candidate) => candidate.from <= problem.from && problem.from < candidate.to);
        (range?.test.errors ?? otherProblems).push(problem);
      }
      return { tests: ranges.map((range) => range.test), otherProblems };
    },
  };
};
