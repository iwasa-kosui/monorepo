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

export const drawTopPanel = (canvas: HTMLCanvasElement, companyCount: number): void => {
  const context = context2d(canvas);
  const { width, height } = canvas;
  context.fillStyle = '#c40018';
  context.fillRect(0, 0, width, height);
  context.fillStyle = '#ffe100';
  context.fillRect(0, height * 0.8, width, height * 0.2);

  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = `${height * 0.5}px ${DISPLAY_FONT}`;
  // 版ずれのような、ぼかさない影
  context.fillStyle = '#1a0004';
  fitText(context, '社名スロット', width / 2 + 9, height * 0.42 + 9, width * 0.9);
  context.fillStyle = '#ffe100';
  fitText(context, '社名スロット', width / 2, height * 0.42, width * 0.9);

  context.font = `${height * 0.12}px ${DISPLAY_FONT}`;
  context.fillStyle = '#1a0004';
  fitText(context, `カではじまる会社 全${companyCount}種`, width / 2, height * 0.9, width * 0.9);
};

/** 筐体に刷ってある配当表。当てた社名はランプが点く。 */
export const drawPaytable = (canvas: HTMLCanvasElement, names: readonly string[], found: ReadonlySet<number>): void => {
  const context = context2d(canvas);
  const { width, height } = canvas;
  context.fillStyle = '#0d0d10';
  context.fillRect(0, 0, width, height);
  context.strokeStyle = '#ffe100';
  context.lineWidth = 6;
  context.strokeRect(14, 14, width - 28, height - 28);

  const columns = 3;
  const rows = Math.ceil(names.length / columns);
  const cellWidth = (width - 80) / columns;
  const cellHeight = (height - 70) / rows;
  context.textAlign = 'left';
  context.textBaseline = 'middle';
  context.font = `${cellHeight * 0.52}px ${DISPLAY_FONT}`;
  names.forEach((name, index) => {
    const lit = found.has(index);
    const x = 40 + (index % columns) * cellWidth;
    const y = 35 + (Math.floor(index / columns) + 0.5) * cellHeight;
    context.beginPath();
    context.arc(x + 20, y, 13, 0, Math.PI * 2);
    context.fillStyle = lit ? '#ff2a1a' : '#3a1512';
    context.fill();
    context.fillStyle = lit ? '#ffe100' : '#a3a3aa';
    const scale = Math.min(1, (cellWidth - 70) / context.measureText(name).width);
    context.save();
    context.translate(x + 50, y);
    context.scale(scale, 1);
    context.fillText(name, 0, 0);
    context.restore();
  });
};

export const LED_DOTS = { x: 160, y: 16 } as const;
const DOT_SIZE = 8;

export type LedView = {
  readonly games: number;
  readonly message: string;
  readonly found: number;
  readonly total: number;
  readonly mood: Mood;
};

const LED_COLORS = {
  ready: '#ffb000',
  spinning: '#ffb000',
  reach: '#ff2a1a',
  hit: '#fff36b',
  miss: '#7a8cff',
} as const satisfies Record<Mood, string>;

/** ドットLEDの表示。左に回転数、中央に文言、右に当てた数。 */
export const drawLed = (canvas: HTMLCanvasElement, view: LedView): void => {
  const dots = createCanvas(LED_DOTS.x, LED_DOTS.y);
  const dotContext = context2d(dots);
  dotContext.font = `16px ${DOT_FONT}`;
  dotContext.textBaseline = 'top';
  const segments = [
    { text: `${String(view.games).padStart(3, '0')}G`, align: 'left', x: 1, color: '#ffb000' },
    { text: view.message, align: 'center', x: LED_DOTS.x / 2, color: LED_COLORS[view.mood] },
    { text: `${view.found}/${view.total}`, align: 'right', x: LED_DOTS.x - 1, color: '#ffb000' },
  ] as const;

  const context = context2d(canvas);
  context.fillStyle = '#080403';
  context.fillRect(0, 0, canvas.width, canvas.height);
  const lit = new Map<number, string>();
  for (const segment of segments) {
    dotContext.clearRect(0, 0, LED_DOTS.x, LED_DOTS.y);
    dotContext.textAlign = segment.align;
    dotContext.fillStyle = '#ffffff';
    dotContext.fillText(segment.text, segment.x, 0);
    const { data } = dotContext.getImageData(0, 0, LED_DOTS.x, LED_DOTS.y);
    for (let dot = 0; dot < LED_DOTS.x * LED_DOTS.y; dot++) {
      if ((data[dot * 4 + 3] ?? 0) > 110) {
        lit.set(dot, segment.color);
      }
    }
  }
  for (let dot = 0; dot < LED_DOTS.x * LED_DOTS.y; dot++) {
    context.beginPath();
    context.arc(
      ((dot % LED_DOTS.x) + 0.5) * DOT_SIZE,
      (Math.floor(dot / LED_DOTS.x) + 0.5) * DOT_SIZE,
      3,
      0,
      Math.PI * 2,
    );
    context.fillStyle = lit.get(dot) ?? '#24100a';
    context.fill();
  }
};

export const LED_PIXELS = { width: LED_DOTS.x * DOT_SIZE, height: LED_DOTS.y * DOT_SIZE } as const;
