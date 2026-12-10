import type { Mood } from './slotScene.ts';

export const DISPLAY_FONT = '"Dela Gothic One", "Hiragino Sans", "Noto Sans JP", sans-serif';
export const DOT_FONT = '"DotGothic16", monospace';

const context2d = (canvas: HTMLCanvasElement): CanvasRenderingContext2D => {
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) {
    throw new Error('2D canvas is not available');
  }
  return context;
};

export const createCanvas = (width: number, height: number): HTMLCanvasElement => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
};

/** 幅に収まるように横だけ縮めて、文字を中央に描く */
const fitText = (
  context: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
): void => {
  const scale = Math.min(1, maxWidth / context.measureText(text).width);
  context.save();
  context.translate(x, y);
  context.scale(scale, 1);
  context.fillText(text, 0, 0);
  context.restore();
};

const INKS = ['#d4001a', '#0b3db8', '#141414'] as const;

/** リールの帯。白地に、赤・青・黒の3色で絵柄を上から順に刷る。 */
export const drawReelStrip = (canvas: HTMLCanvasElement, symbols: readonly string[]): void => {
  const context = context2d(canvas);
  const cell = canvas.height / symbols.length;
  context.fillStyle = '#f7f5ee';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.font = `${cell * 0.66}px ${DISPLAY_FONT}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  symbols.forEach((symbol, index) => {
    context.fillStyle = INKS[index % INKS.length] ?? INKS[0];
    fitText(context, symbol, canvas.width / 2, (index + 0.5) * cell, canvas.width * 0.86);
  });
  // 帯の両端の、縁の影
  for (const [from, to] of [[0, 26], [canvas.width, canvas.width - 26]] as const) {
    const shade = context.createLinearGradient(from, 0, to, 0);
    shade.addColorStop(0, 'rgb(0 0 0 / 0.35)');
    shade.addColorStop(1, 'rgb(0 0 0 / 0)');
    context.fillStyle = shade;
    context.fillRect(Math.min(from, to), 0, 26, canvas.height);
  }
};

/** 回転中に見せる、縦に流れた帯 */
export const drawBlurredStrip = (canvas: HTMLCanvasElement, sharp: HTMLCanvasElement, symbolCount: number): void => {
  const context = context2d(canvas);
  const reach = (canvas.height / symbolCount) * 0.8;
  const taps = 16;
  context.globalAlpha = 1;
  context.fillStyle = '#f7f5ee';
  context.fillRect(0, 0, canvas.width, canvas.height);
  for (let tap = 0; tap < taps; tap++) {
    // n 枚目を 1/n の濃さで重ねると、全部の平均になる
    context.globalAlpha = 1 / (tap + 1);
    const offset = (tap / (taps - 1) - 0.5) * reach;
    for (const wrap of [-canvas.height, 0, canvas.height]) {
      context.drawImage(sharp, 0, offset + wrap);
    }
  }
  context.globalAlpha = 1;
};

const SANS = '"Hiragino Sans", "Noto Sans JP", sans-serif';

export const drawTopPanel = (canvas: HTMLCanvasElement, companyCount: number): void => {
  const context = context2d(canvas);
  const { width, height } = canvas;
  context.fillStyle = '#c40018';
  context.fillRect(0, 0, width, height);

  // 右下へ向けて大きくなる網点
  context.fillStyle = '#e8302a';
  const pitch = 16;
  for (let row = 0; row * pitch < height; row++) {
    for (let column = 0; column * pitch < width; column++) {
      const x = (column + (row % 2) / 2) * pitch;
      const y = row * pitch;
      const radius = pitch * 0.55 * ((x / width) * 0.6 + (y / height) * 0.4);
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fill();
    }
  }

  const band = height * 0.2;
  context.fillStyle = '#ffe100';
  context.fillRect(0, height - band, width, band);
  context.fillStyle = '#1a0004';
  context.fillRect(0, height - band - 6, width, 6);

  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = `${height * 0.5}px ${DISPLAY_FONT}`;
  // 版ずれのような、ぼかさない影
  context.fillStyle = '#1a0004';
  fitText(context, '社名スロット', width / 2 + 9, height * 0.41 + 9, width * 0.88);
  context.fillStyle = '#ffe100';
  fitText(context, '社名スロット', width / 2, height * 0.41, width * 0.88);

  context.fillStyle = '#1a0004';
  context.font = `${band * 0.56}px ${DISPLAY_FONT}`;
  context.textAlign = 'left';
  context.fillText('2リール 目押し式', 36, height - band / 2);
  context.textAlign = 'right';
  context.fillText(`カではじまる会社 全${companyCount}種`, width - 36, height - band / 2);

  // 二重の罫
  context.strokeStyle = '#1a0004';
  context.lineWidth = 10;
  context.strokeRect(5, 5, width - 10, height - 10);
  context.strokeStyle = '#ffe100';
  context.lineWidth = 3;
  context.strokeRect(16, 16, width - 32, height - band - 38);
};

/** 筐体に刷ってある配当表。当てた社名はランプが点く。 */
export const drawPaytable = (
  canvas: HTMLCanvasElement,
  names: readonly string[],
  found: ReadonlySet<number>,
  payout: number,
): void => {
  const context = context2d(canvas);
  const { width, height } = canvas;
  context.fillStyle = '#0d0d10';
  context.fillRect(0, 0, width, height);
  context.strokeStyle = '#ffe100';
  context.lineWidth = 6;
  context.strokeRect(14, 14, width - 28, height - 28);

  const header = 64;
  context.fillStyle = '#ffe100';
  context.fillRect(14, 14, width - 28, header);
  context.fillStyle = '#0d0d10';
  context.textBaseline = 'middle';
  context.textAlign = 'left';
  context.font = `40px ${DISPLAY_FONT}`;
  context.fillText('配当表', 40, 14 + header / 2 + 2);
  context.textAlign = 'right';
  context.font = `600 22px ${SANS}`;
  context.fillText('左右のリールで実在の社名がそろうと当たり', width - 40, 14 + header / 2 + 2);

  const columns = 3;
  const rows = Math.ceil(names.length / columns);
  const top = 14 + header + 14;
  const cellWidth = (width - 80) / columns;
  const cellHeight = (height - top - 30) / rows;
  names.forEach((name, index) => {
    const lit = found.has(index);
    const x = 40 + (index % columns) * cellWidth;
    const y = top + (Math.floor(index / columns) + 0.5) * cellHeight;

    // ランプ。点いているときは芯を明るくする。
    context.beginPath();
    context.arc(x + 18, y, 14, 0, Math.PI * 2);
    context.fillStyle = '#2a2a30';
    context.fill();
    context.beginPath();
    context.arc(x + 18, y, 10, 0, Math.PI * 2);
    context.fillStyle = lit ? '#ff2a1a' : '#3a1512';
    context.fill();
    if (lit) {
      context.beginPath();
      context.arc(x + 15, y - 3, 4, 0, Math.PI * 2);
      context.fillStyle = '#ffd0c8';
      context.fill();
    }

    context.textAlign = 'left';
    context.font = `${cellHeight * 0.56}px ${DISPLAY_FONT}`;
    context.fillStyle = lit ? '#ffe100' : '#a3a3aa';
    const nameWidth = Math.min(context.measureText(name).width, cellWidth - 150);
    context.save();
    context.translate(x + 46, y);
    context.scale(nameWidth / context.measureText(name).width, 1);
    context.fillText(name, 0, 0);
    context.restore();

    // 社名から枚数までの点線
    context.strokeStyle = '#55555c';
    context.lineWidth = 3;
    context.setLineDash([3, 9]);
    context.beginPath();
    context.moveTo(x + 46 + nameWidth + 12, y + 10);
    context.lineTo(x + cellWidth - 86, y + 10);
    context.stroke();
    context.setLineDash([]);

    context.textAlign = 'right';
    context.font = `700 26px ${SANS}`;
    context.fillStyle = lit ? '#ffe100' : '#a3a3aa';
    context.fillText(`${payout}枚`, x + cellWidth - 24, y);
  });
};

export const LED_DOTS = { x: 128, y: 16 } as const;
const DOT_SIZE = 8;

export type LedView = {
  readonly message: string;
  readonly mood: Mood;
};

const LED_COLORS = {
  ready: '#ffb000',
  spinning: '#ffb000',
  reach: '#ff2a1a',
  hit: '#fff36b',
  miss: '#7a8cff',
} as const satisfies Record<Mood, string>;

/** ドットLEDの表示。文言を中央に出す。 */
export const drawLed = (canvas: HTMLCanvasElement, view: LedView): void => {
  const dots = createCanvas(LED_DOTS.x, LED_DOTS.y);
  const dotContext = context2d(dots);
  dotContext.font = `16px ${DOT_FONT}`;
  dotContext.textBaseline = 'top';
  dotContext.textAlign = 'center';
  dotContext.fillStyle = '#ffffff';
  dotContext.fillText(view.message, LED_DOTS.x / 2, 0);
  const { data } = dotContext.getImageData(0, 0, LED_DOTS.x, LED_DOTS.y);

  const context = context2d(canvas);
  context.fillStyle = '#080403';
  context.fillRect(0, 0, canvas.width, canvas.height);
  for (let dot = 0; dot < LED_DOTS.x * LED_DOTS.y; dot++) {
    context.beginPath();
    context.arc(
      ((dot % LED_DOTS.x) + 0.5) * DOT_SIZE,
      (Math.floor(dot / LED_DOTS.x) + 0.5) * DOT_SIZE,
      3,
      0,
      Math.PI * 2,
    );
    context.fillStyle = (data[dot * 4 + 3] ?? 0) > 110 ? LED_COLORS[view.mood] : '#24100a';
    context.fill();
  }
};

export const LED_PIXELS = { width: LED_DOTS.x * DOT_SIZE, height: LED_DOTS.y * DOT_SIZE } as const;

// 7セグメントの点灯パターン。上・右上・右下・下・左下・左上・中の順。
const SEGMENTS: Readonly<Record<string, string>> = {
  '0': '1111110',
  '1': '0110000',
  '2': '1101101',
  '3': '1111001',
  '4': '0110011',
  '5': '1011011',
  '6': '1011111',
  '7': '1110000',
  '8': '1111111',
  '9': '1111011',
  ' ': '0000000',
};

/** 7セグメントの数字を、左上を (x, y) として並べて描く。消えているセグメントも薄く見せる。 */
const drawSevenSegment = (
  context: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  height: number,
  color: string,
): void => {
  const width = height * 0.52;
  const thickness = height * 0.12;
  const half = height / 2;
  // 各セグメントの [x, y, 幅, 高さ]
  const bars = [
    [thickness, 0, width - thickness * 2, thickness],
    [width - thickness, thickness, thickness, half - thickness * 1.5],
    [width - thickness, half + thickness / 2, thickness, half - thickness * 1.5],
    [thickness, height - thickness, width - thickness * 2, thickness],
    [0, half + thickness / 2, thickness, half - thickness * 1.5],
    [0, thickness, thickness, half - thickness * 1.5],
    [thickness, half - thickness / 2, width - thickness * 2, thickness],
  ] as const;
  [...text].forEach((character, position) => {
    const pattern = SEGMENTS[character] ?? SEGMENTS[' '] ?? '';
    context.save();
    // 少し右に傾ける
    context.transform(1, 0, -0.08, 1, x + position * width * 1.32 + height * 0.08, y);
    bars.forEach(([barX, barY, barWidth, barHeight], segment) => {
      context.fillStyle = pattern[segment] === '1' ? color : '#2a0b08';
      context.fillRect(barX, barY, barWidth, barHeight);
    });
    context.restore();
  });
};

const sevenSegmentWidth = (digits: number, height: number): number => digits * height * 0.52 * 1.32;

export type StatusView = {
  readonly credit: number;
  readonly payout: number;
  readonly bet: boolean;
};

/** リールの下の表示。クレジット、BET ランプ、払い出し枚数。 */
export const drawStatus = (canvas: HTMLCanvasElement, view: StatusView): void => {
  const context = context2d(canvas);
  const { width, height } = canvas;
  context.fillStyle = '#131316';
  context.fillRect(0, 0, width, height);

  const digitHeight = height * 0.62;
  const digitY = (height - digitHeight) / 2;
  const windowWidth = sevenSegmentWidth(2, digitHeight) + 24;
  const drawCounter = (label: string, value: number, left: number): void => {
    context.fillStyle = '#c8c8ce';
    context.font = `700 ${height * 0.28}px ${SANS}`;
    context.textAlign = 'left';
    context.textBaseline = 'middle';
    context.fillText(label, left, height / 2);
    const windowLeft = left + context.measureText(label).width + 16;
    context.fillStyle = '#050202';
    context.fillRect(windowLeft, digitY - 8, windowWidth, digitHeight + 16);
    drawSevenSegment(
      context,
      String(Math.min(value, 99)).padStart(2, ' '),
      windowLeft + 10,
      digitY,
      digitHeight,
      '#ff2a1a',
    );
  };
  drawCounter('CREDIT', view.credit, 36);
  context.font = `700 ${height * 0.28}px ${SANS}`;
  drawCounter('PAYOUT', view.payout, width - 36 - context.measureText('PAYOUT').width - 16 - windowWidth);

  // BET ランプ
  context.textAlign = 'center';
  [1, 2, 3].forEach((bet, index) => {
    const x = width / 2 + (index - 1) * 74;
    context.beginPath();
    context.arc(x, height / 2, height * 0.3, 0, Math.PI * 2);
    context.fillStyle = view.bet ? '#ffb000' : '#3a2a08';
    context.fill();
    context.fillStyle = view.bet ? '#1a0e00' : '#8a7a58';
    context.font = `700 ${height * 0.32}px ${SANS}`;
    context.fillText(String(bet), x, height / 2 + 1);
  });
};

export type CounterView = {
  readonly total: number;
  readonly hits: number;
  /** 最後の当たりからの回転数 */
  readonly current: number;
  /** 当たりまでにかかった回転数。新しいものが先頭。 */
  readonly history: readonly number[];
};

const HISTORY_SLOTS = 6;
const HISTORY_SCALE = 30;

/** 筐体の上のデータカウンター。回転数と当たりの回数、当たりまでの回転数の履歴。 */
export const drawCounter = (canvas: HTMLCanvasElement, view: CounterView): void => {
  const context = context2d(canvas);
  const { width, height } = canvas;
  context.fillStyle = '#060607';
  context.fillRect(0, 0, width, height);

  const digitHeight = height * 0.44;
  const digitY = height * 0.4;
  const groups = [
    { label: '当たり', value: view.hits, digits: 2, color: '#ff2a1a' },
    { label: '現在の回転', value: view.current, digits: 3, color: '#35e04a' },
    { label: '総回転', value: view.total, digits: 4, color: '#ffb000' },
  ] as const;
  let left = 28;
  context.textBaseline = 'middle';
  for (const group of groups) {
    context.fillStyle = '#c8c8ce';
    context.font = `700 ${height * 0.14}px ${SANS}`;
    context.textAlign = 'left';
    context.fillText(group.label, left, height * 0.2);
    const limit = 10 ** group.digits - 1;
    drawSevenSegment(
      context,
      String(Math.min(group.value, limit)).padStart(group.digits, ' '),
      left,
      digitY,
      digitHeight,
      group.color,
    );
    left += sevenSegmentWidth(group.digits, digitHeight) + 34;
  }

  // 履歴の棒。1目盛りは HISTORY_SCALE / 10 回転。
  const barWidth = (width - left - 28) / HISTORY_SLOTS;
  const steps = 10;
  const stepHeight = (height * 0.7) / steps;
  for (let slot = 0; slot < HISTORY_SLOTS; slot++) {
    const games = view.history[slot];
    const filled = games === undefined ? 0 : Math.max(1, Math.min(steps, Math.ceil((games / HISTORY_SCALE) * steps)));
    for (let step = 0; step < steps; step++) {
      context.fillStyle = step < filled ? (step >= 7 ? '#ff2a1a' : '#35e04a') : '#1c2a1c';
      context.fillRect(left + slot * barWidth, height * 0.86 - (step + 1) * stepHeight, barWidth - 8, stepHeight - 3);
    }
  }
};

/** スピーカーの網。黒い板に穴を並べる。 */
export const drawGrille = (canvas: HTMLCanvasElement): void => {
  const context = context2d(canvas);
  context.fillStyle = '#2c2c32';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#020203';
  const pitch = 12;
  for (let row = 0; (row + 0.5) * pitch < canvas.height; row++) {
    for (let column = 0; (column + 0.5) * pitch < canvas.width; column++) {
      context.beginPath();
      context.arc((column + 0.5 + (row % 2) / 2) * pitch, (row + 0.5) * pitch, 3.4, 0, Math.PI * 2);
      context.fill();
    }
  }
};
