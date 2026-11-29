export type PieceKey = 'A' | 'B' | 'C' | 'D' | 'S';

export type Piece = { key: PieceKey; text: string };

export type QuineParts = {
  /** 先頭のタプルより前の部分。`type Q=['` にあたる。 */
  head: string;
  /** タプルの前の要素の値。二重引用符 1 文字。 */
  d: string;
  /** タプルの 2 つの要素の間。`',"` にあたる。 */
  between: string;
  /** タプルの後ろの要素の値。 */
  s: string;
  /** タプルの後ろの要素より後の部分。 */
  tail: string;
  /** `S` の、最初の `#` より前。 */
  a: string;
  /** `S` の、最初の `#` と、その後の最初の `@` の間。 */
  b: string;
  /** `S` の、その `@` より後。 */
  c: string;
  /** `${A}${D}${B}${D}${S}${D}${C}` の順に並べた断片。 */
  pieces: Piece[];
};

/**
 * 記事の Quine を、型の評価と同じ手順で分解する。
 * 形が想定と違って分解できないときは null を返す。
 */
export const decompose = (source: string): QuineParts | null => {
  const tupleStart = source.indexOf('[\'');
  if (tupleStart === -1) {
    return null;
  }
  const dStart = tupleStart + 2;
  const sQuote = dStart + 3;
  if (source.slice(dStart + 1, sQuote + 1) !== '\',"') {
    return null;
  }
  const sStart = sQuote + 1;
  const sEnd = source.indexOf('"', sStart);
  if (sEnd === -1) {
    return null;
  }
  const d = source.slice(dStart, dStart + 1);
  const s = source.slice(sStart, sEnd);

  // template literal type の推論と同じく、左から順に、区切りが最初に現れる位置で分割する。
  const hash = s.indexOf('#');
  const at = hash === -1 ? -1 : s.indexOf('@', hash + 1);
  if (hash === -1 || at === -1) {
    return null;
  }
  const a = s.slice(0, hash);
  const b = s.slice(hash + 1, at);
  const c = s.slice(at + 1);

  return {
    head: source.slice(0, dStart),
    d,
    between: source.slice(dStart + 1, sStart),
    s,
    tail: source.slice(sEnd),
    a,
    b,
    c,
    pieces: [
      { key: 'A', text: a },
      { key: 'D', text: d },
      { key: 'B', text: b },
      { key: 'D', text: d },
      { key: 'S', text: s },
      { key: 'D', text: d },
      { key: 'C', text: c },
    ],
  };
};
