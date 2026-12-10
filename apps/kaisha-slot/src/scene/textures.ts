import * as THREE from 'three';

export const DISPLAY_FONT = '"Dela Gothic One", "Hiragino Sans", "Noto Sans JP", sans-serif';

const context2d = (canvas: HTMLCanvasElement): CanvasRenderingContext2D => {
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('2D canvas is not available');
  }
  return context;
};

const toTexture = (canvas: HTMLCanvasElement): THREE.CanvasTexture => {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
};

type Gradient = readonly [top: string, middle: string, bottom: string];

/** 幅に収まるように縮めながら、縁取りつきの文字を中央に描く。塗りは上から下へのグラデーション。 */
const drawLabel = (
  context: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  maxWidth: number,
  colors: Gradient,
): void => {
  context.font = `${size}px ${DISPLAY_FONT}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const scale = Math.min(1, maxWidth / context.measureText(text).width);
  context.save();
  context.translate(x, y);
  context.scale(scale, 1);
  context.lineJoin = 'round';
  context.lineWidth = size * 0.16;
  context.strokeStyle = '#1a0508';
  context.strokeText(text, 0, 0);
  context.lineWidth = size * 0.06;
  context.strokeStyle = '#ffffff';
  context.strokeText(text, 0, 0);
  // translate のあとなので、文字の中心が原点になる
  const fill = context.createLinearGradient(0, -size * 0.4, 0, size * 0.4);
  fill.addColorStop(0, colors[0]);
  fill.addColorStop(0.5, colors[1]);
  fill.addColorStop(1, colors[2]);
  context.fillStyle = fill;
  context.fillText(text, 0, 0);
  context.restore();
};

const REEL_WIDTH = 512;
const REEL_HEIGHT = 2048;

export type ReelTextures = {
  readonly sharp: THREE.CanvasTexture;
  readonly blurred: THREE.CanvasTexture;
};

/** リールの帯。絵柄を上から順に縦に並べる。blurred は回転中に使う、縦に流したもの。 */
export const createReelTextures = (symbols: readonly string[]): ReelTextures => {
  const sharp = document.createElement('canvas');
  sharp.width = REEL_WIDTH;
  sharp.height = REEL_HEIGHT;
  const context = context2d(sharp);
  const cell = REEL_HEIGHT / symbols.length;

  symbols.forEach((symbol, index) => {
    const top = index * cell;
    const hue = (index * 137.5) % 360;
    const background = context.createLinearGradient(0, top, 0, top + cell);
    background.addColorStop(0, '#fff6dc');
    background.addColorStop(0.5, '#ffffff');
    background.addColorStop(1, '#ffe9b8');
    context.fillStyle = background;
    context.fillRect(0, top, REEL_WIDTH, cell);
    context.fillStyle = `hsl(${hue} 90% 50% / 0.22)`;
    context.fillRect(0, top + 6, REEL_WIDTH, cell - 12);

    const colors = [`hsl(${hue} 100% 66%)`, `hsl(${hue} 100% 46%)`, `hsl(${(hue + 30) % 360} 100% 30%)`] as const;
    drawLabel(context, symbol, REEL_WIDTH / 2, top + cell / 2, cell * 0.7, REEL_WIDTH * 0.84, colors);
  });

  const blurred = document.createElement('canvas');
  blurred.width = REEL_WIDTH;
  blurred.height = REEL_HEIGHT;
  const blurContext = context2d(blurred);
  const taps = 14;
  blurContext.globalAlpha = 1 / taps;
  for (let tap = 0; tap < taps; tap++) {
    const offset = (tap / (taps - 1) - 0.5) * cell * 0.9;
    for (const wrap of [-REEL_HEIGHT, 0, REEL_HEIGHT]) {
      blurContext.drawImage(sharp, 0, offset + wrap);
    }
  }
  // 重ねた分だけ薄くなるので、何度か重ねて不透明に近づける
  blurContext.globalAlpha = 1;
  blurContext.globalCompositeOperation = 'destination-over';
  blurContext.fillStyle = '#fff3cf';
  blurContext.fillRect(0, 0, REEL_WIDTH, REEL_HEIGHT);

  return { sharp: toTexture(sharp), blurred: toTexture(blurred) };
};

type PanelStyle = {
  readonly text: string;
  readonly colors: Gradient;
  readonly background: readonly [string, string];
};

/** 看板や下のパネルに貼る、文字だけの板 */
export const createPanelTexture = (width: number, height: number, style: PanelStyle): THREE.CanvasTexture => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = context2d(canvas);

  const background = context.createLinearGradient(0, 0, 0, height);
  background.addColorStop(0, style.background[0]);
  background.addColorStop(1, style.background[1]);
  context.fillStyle = background;
  context.fillRect(0, 0, width, height);

  // 放射状の光
  context.save();
  context.translate(width / 2, height / 2);
  context.globalAlpha = 0.16;
  context.fillStyle = '#ffffff';
  for (let ray = 0; ray < 24; ray++) {
    context.rotate((Math.PI * 2) / 24);
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(width, -width * 0.05);
    context.lineTo(width, width * 0.05);
    context.fill();
  }
  context.restore();

  drawLabel(context, style.text, width / 2, height / 2, height * 0.6, width * 0.88, style.colors);

  return toTexture(canvas);
};
