/** template literal type を構成する断片。key が null の断片は、そのまま記述された文字列。 */
export type Piece = { key: string | null; text: string };

/** データ部のタプルの要素。start と end は、引用符を除いた値の、ソースコード中の位置。 */
export type TupleElement = { value: string; start: number; end: number };

export type QuineParts = {
  elements: TupleElement[];
  /** `infer` で取得した型変数の名前と値。 */
  bindings: Record<string, string>;
  /** ロジック部の template literal type を、先頭から順に並べた断片。 */
  pieces: Piece[];
  /** 断片を連結した結果。型の評価結果にあたる。 */
  output: string;
};

const patternStart = ' extends [';

/** `['"',"..."]` の形のタプルを読み、要素と、タプルの直後の位置を返す。 */
const readTuple = (source: string): { elements: TupleElement[]; end: number } | null => {
  const open = source.indexOf('[');
  if (open === -1) {
    return null;
  }
  const elements: TupleElement[] = [];
  let position = open + 1;
  for (;;) {
    const quote = source[position];
    if (quote !== '\'' && quote !== '"') {
      return null;
    }
    const close = source.indexOf(quote, position + 1);
    if (close === -1) {
      return null;
    }
    elements.push({ value: source.slice(position + 1, close), start: position + 1, end: close });
    const next = source[close + 1];
    if (next === ']') {
      return { elements, end: close + 2 };
    }
    if (next !== ',') {
      return null;
    }
    position = close + 2;
  }
};

/**
 * 型の Quine を、型の評価と同じ手順で分解する。
 * 扱える形は `type Q=[要素,...] extends [パターン,...]?`template`:never` で、
 * パターンは `${infer X}`（文字列全体）か `${infer X}${infer Y}`（先頭の 1 文字と残り）に限る。
 * 形が違うときは null を返す。
 */
export const decompose = (source: string): QuineParts | null => {
  const tuple = readTuple(source);
  if (tuple === null || !source.startsWith(patternStart, tuple.end)) {
    return null;
  }
  const rest = source.slice(tuple.end + patternStart.length);
  const patternEnd = rest.indexOf(']?`');
  const templateEnd = rest.lastIndexOf('`');
  if (patternEnd === -1 || templateEnd <= patternEnd + 2) {
    return null;
  }

  const patterns = rest.slice(0, patternEnd).split(',');
  if (patterns.length !== tuple.elements.length) {
    return null;
  }
  const bindings: Record<string, string> = {};
  for (const [index, pattern] of patterns.entries()) {
    const names = [...pattern.matchAll(/\$\{infer (\w+)\}/g)].map((match) => match[1] ?? '');
    const value = tuple.elements[index]?.value ?? '';
    const [first, second] = names;
    if (names.length === 1 && first !== undefined) {
      bindings[first] = value;
    } else if (names.length === 2 && first !== undefined && second !== undefined && value !== '') {
      // 2 つの `infer` が並ぶと、前の `infer` は 1 文字だけを取得する。
      bindings[first] = value.slice(0, 1);
      bindings[second] = value.slice(1);
    } else {
      return null;
    }
  }

  const template = rest.slice(patternEnd + 3, templateEnd);
  const pieces: Piece[] = [];
  let position = 0;
  for (const match of template.matchAll(/\$\{(\w+)\}/g)) {
    const key = match[1] ?? '';
    const text = bindings[key];
    if (text === undefined) {
      return null;
    }
    if (match.index > position) {
      pieces.push({ key: null, text: template.slice(position, match.index) });
    }
    pieces.push({ key, text });
    position = match.index + match[0].length;
  }
  if (position < template.length) {
    pieces.push({ key: null, text: template.slice(position) });
  }

  return { elements: tuple.elements, bindings, pieces, output: pieces.map((piece) => piece.text).join('') };
};
