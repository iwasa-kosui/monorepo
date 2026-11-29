export type Part = 'data' | 'logic';

/** ソースコードの断片。part がない断片は、データ部にもロジック部にも入らない。 */
export type Segment = { text: string; part?: Part };

/**
 * 型の Quine を、データ部（先頭のタプル）とロジック部（その後ろ）に分ける。
 * 形が想定と違うときは null を返す。
 */
export const typeQuineSegments = (source: string): Segment[] | null => {
  const start = source.indexOf('[');
  // タプルの後ろの要素を囲む二重引用符を探す。この文字列は二重引用符を含まないので、
  // 開きの引用符の次に現れる二重引用符が、閉じの引用符になる。
  const open = start === -1 ? -1 : source.indexOf('"', source.indexOf(',', start));
  const close = open === -1 ? -1 : source.indexOf('"', open + 1);
  if (close === -1 || source[close + 1] !== ']') {
    return null;
  }
  const end = close + 2;
  return [
    { text: source.slice(0, start) },
    { text: source.slice(start, end), part: 'data' },
    { text: source.slice(end), part: 'logic' },
  ];
};

/** 2 行の JavaScript の Quine を、1 行目のデータ部と 2 行目のロジック部に分ける。 */
export const jsQuineSegments = (source: string): Segment[] => {
  const [first = '', ...rest] = source.trimEnd().split('\n');
  return [
    { text: first, part: 'data' },
    { text: '\n' },
    { text: rest.join('\n'), part: 'logic' },
  ];
};
