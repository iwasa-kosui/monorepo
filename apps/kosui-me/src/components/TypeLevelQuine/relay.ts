/**
 * リレーするプログラムの断片。
 * - text: そのまま表示する部分
 * - data: 文字列として保持されたロジック部
 * - logic: 実行されるロジック部のうち、次のプログラムを組み立てる template literal type 以外の部分
 * - template: 次のプログラムを組み立てる template literal type の中身
 */
export type RelaySegment =
  | { kind: 'text'; text: string }
  | { kind: 'data'; key: string; text: string }
  | { kind: 'logic'; key: string; text: string }
  | { kind: 'template'; key: string; text: string };

/**
 * リレーするプログラムを、頭の部分・データ・実行されるロジック部に分ける。
 * データは二重引用符で囲まれた文字列で、ロジック部はそのうちの 1 つと同じ内容になる。
 * 形が違うときは null を返す。
 */
export const relaySegments = (program: string): RelaySegment[] | null => {
  // 末尾の改行は、どの部分にも入らない。
  const source = program.endsWith('\n') ? program.slice(0, -1) : program;
  const quotes: number[] = [];
  for (let index = source.indexOf('"'); index !== -1; index = source.indexOf('"', index + 1)) {
    quotes.push(index);
  }
  // 最初の二重引用符は、'"' という要素の中身。残りは 2 つずつで、データを囲む。
  const [first, ...rest] = quotes;
  if (
    first === undefined || source[first - 1] !== '\'' || source[first + 1] !== '\'' || rest.length === 0
    || rest.length % 2 !== 0
  ) {
    return null;
  }
  const segments: RelaySegment[] = [];
  const data: string[] = [];
  let position = 0;
  for (let index = 0; index < rest.length; index += 2) {
    const open = rest[index] ?? 0;
    const close = rest[index + 1] ?? 0;
    const text = source.slice(open + 1, close);
    segments.push({ kind: 'text', text: source.slice(position, open + 1) }, {
      kind: 'data',
      key: `S${data.length + 1}`,
      text,
    });
    data.push(text);
    position = close;
  }
  const logic = source.slice(position + 1);
  const logicIndex = data.indexOf(logic);
  // 次のプログラムを組み立てる template literal type は、ロジック部の最後のバッククォートの組の中にある。
  const templateEnd = logic.lastIndexOf('`');
  const templateStart = logic.lastIndexOf('`', templateEnd - 1);
  if (logicIndex === -1 || templateStart === -1) {
    return null;
  }
  const key = `S${logicIndex + 1}`;
  segments.push(
    { kind: 'text', text: '"' },
    { kind: 'logic', key, text: logic.slice(0, templateStart + 1) },
    { kind: 'template', key, text: logic.slice(templateStart + 1, templateEnd) },
    { kind: 'logic', key, text: logic.slice(templateEnd) },
  );
  if (source !== program) {
    segments.push({ kind: 'text', text: '\n' });
  }
  return segments;
};
