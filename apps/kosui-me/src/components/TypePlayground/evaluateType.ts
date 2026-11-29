import type ts from 'typescript';

type Ts = typeof ts;

export type TypeProblem = { line: number; column: number; message: string };

export type TypeResult =
  /** 文字列リテラル型。value は引用符もエスケープも付かない、型の値そのもの。 */
  | { kind: 'string'; value: string }
  /** 文字列リテラル型以外。text は省略なしの表示。 */
  | { kind: 'other'; text: string }
  /** 指定した名前の型エイリアスがない。 */
  | { kind: 'missing' };

export type TypeEvaluation = { result: TypeResult; problems: TypeProblem[] };

export type TypeEvaluator = (source: string, typeName: string) => TypeEvaluation;

const fileName = '/playground.ts';
const libLocation = '/';
const defaultLib = 'lib.es5.d.ts';

/**
 * ソースコードを型検査して、型エイリアスの評価結果を取り出す関数を作る。
 * libFiles は `/lib.es5.d.ts` のようなパスから中身への対応。
 */
export const createTypeEvaluator = (typescript: Ts, libFiles: ReadonlyMap<string, string>): TypeEvaluator => {
  const options: ts.CompilerOptions = {
    strict: true,
    noEmit: true,
    target: typescript.ScriptTarget.ESNext,
    lib: [defaultLib],
    types: [],
  };
  // lib の構文木は書き換わらないので、評価のたびに作り直さない。
  const libSources = new Map<string, ts.SourceFile>();
  let previous: ts.Program | undefined;

  return (source, typeName) => {
    const host: ts.CompilerHost = {
      fileExists: (path) => path === fileName || libFiles.has(path),
      readFile: (path) => (path === fileName ? source : libFiles.get(path)),
      getSourceFile: (path, languageVersion) => {
        if (path === fileName) {
          return typescript.createSourceFile(path, source, languageVersion, true);
        }
        const cached = libSources.get(path);
        if (cached !== undefined) {
          return cached;
        }
        const text = libFiles.get(path);
        if (text === undefined) {
          return undefined;
        }
        const created = typescript.createSourceFile(path, text, languageVersion, true);
        libSources.set(path, created);
        return created;
      },
      getDefaultLibFileName: () => `${libLocation}${defaultLib}`,
      getDefaultLibLocation: () => libLocation,
      writeFile: () => {},
      getCurrentDirectory: () => libLocation,
      getCanonicalFileName: (path) => path,
      useCaseSensitiveFileNames: () => true,
      getNewLine: () => '\n',
    };
    const program = typescript.createProgram([fileName], options, host, previous);
    previous = program;

    const sourceFile = program.getSourceFile(fileName);
    if (sourceFile === undefined) {
      return { result: { kind: 'missing' }, problems: [] };
    }

    const problems = [...program.getSyntacticDiagnostics(sourceFile), ...program.getSemanticDiagnostics(sourceFile)]
      .map((diagnostic): TypeProblem => {
        const position = sourceFile.getLineAndCharacterOfPosition(diagnostic.start ?? 0);
        return {
          line: position.line + 1,
          column: position.character + 1,
          message: typescript.flattenDiagnosticMessageText(diagnostic.messageText, '\n'),
        };
      });

    const alias = sourceFile.statements.find((statement): statement is ts.TypeAliasDeclaration =>
      typescript.isTypeAliasDeclaration(statement) && statement.name.text === typeName
    );
    if (alias === undefined) {
      return { result: { kind: 'missing' }, problems };
    }

    const checker = program.getTypeChecker();
    const type = checker.getTypeAtLocation(alias.name);
    if (type.isStringLiteral()) {
      return { result: { kind: 'string', value: type.value }, problems };
    }
    const text = checker.typeToString(
      type,
      undefined,
      typescript.TypeFormatFlags.NoTruncation | typescript.TypeFormatFlags.InTypeAlias,
    );
    return { result: { kind: 'other', text }, problems };
  };
};
