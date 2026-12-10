/**
 * 使い込まれた台の汚れと傷。キャンバスに描いて、テクスチャとして筐体の各部に重ねる。
 * 乱数の種を固定しているので、何度描いても同じ汚れ方になる。
 */

export type Random = () => number;

/** 種から決まる乱数（Park–Miller） */
export const seeded = (seed: number): Random => {
  let state = seed % 2147483647 || 1;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
};

const between = (random: Random, min: number, max: number): number => min + random() * (max - min);

const context2d = (canvas: HTMLCanvasElement): CanvasRenderingContext2D => {
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('2D canvas is not available');
  }
  return context;
};

type Area = { readonly x: number; readonly y: number; readonly width: number; readonly height: number };

/** 細い引っかき傷。何本かずつ、ほぼ同じ向きでまとまってつく */
export const scratches = (
  context: CanvasRenderingContext2D,
  random: Random,
  area: Area,
  options: { readonly clusters: number; readonly color: string; readonly length: number; readonly alpha: number },
): void => {
  context.save();
  context.strokeStyle = options.color;
  context.lineCap = 'round';
  for (let cluster = 0; cluster < options.clusters; cluster++) {
    const cx = area.x + random() * area.width;
    const cy = area.y + random() * area.height;
    const angle = random() * Math.PI;
    const lines = 1 + Math.floor(random() * 6);
    for (let line = 0; line < lines; line++) {
      const length = options.length * between(random, 0.2, 1);
      const a = angle + between(random, -0.12, 0.12);
      const ox = cx + between(random, -6, 6);
      const oy = cy + between(random, -6, 6);
      context.globalAlpha = options.alpha * between(random, 0.3, 1);
      context.lineWidth = between(random, 0.5, 1.6);
      context.beginPath();
      context.moveTo(ox, oy);
      // 途中で少し曲がる
      const bend = between(random, -0.08, 0.08);
      context.quadraticCurveTo(
        ox + Math.cos(a + bend) * length * 0.5,
        oy + Math.sin(a + bend) * length * 0.5,
        ox + Math.cos(a) * length,
        oy + Math.sin(a) * length,
      );
      context.stroke();
    }
  }
  context.restore();
};

/** 手脂や拭きむらのくもり。ぼんやりした楕円を重ねる */
export const smudge = (
  context: CanvasRenderingContext2D,
  random: Random,
  x: number,
  y: number,
  radius: number,
  rgb: string,
  alpha: number,
): void => {
  context.save();
  for (let blob = 0; blob < 5; blob++) {
    const bx = x + between(random, -radius, radius) * 0.5;
    const by = y + between(random, -radius, radius) * 0.3;
    const r = radius * between(random, 0.4, 1);
    const gradient = context.createRadialGradient(bx, by, 0, bx, by, r);
    gradient.addColorStop(0, `rgb(${rgb} / ${alpha})`);
    gradient.addColorStop(1, `rgb(${rgb} / 0)`);
    context.fillStyle = gradient;
    context.beginPath();
    context.ellipse(bx, by, r, r * between(random, 0.4, 0.8), between(random, 0, Math.PI), 0, Math.PI * 2);
    context.fill();
  }
  context.restore();
};

/** 指紋。渦を細い弧で描く */
export const fingerprint = (
  context: CanvasRenderingContext2D,
  random: Random,
  x: number,
  y: number,
  size: number,
  rgb: string,
  alpha: number,
): void => {
  context.save();
  context.translate(x, y);
  context.rotate(between(random, -0.8, 0.8));
  context.scale(1, 1.35);
  context.strokeStyle = `rgb(${rgb} / ${alpha})`;
  context.lineWidth = Math.max(0.6, size / 26);
  for (let ring = 1; ring < 11; ring++) {
    const r = (ring / 11) * size;
    // ところどころ途切れる
    const start = between(random, 0, Math.PI * 2);
    context.beginPath();
    context.arc(between(random, -1, 1), between(random, -1, 1), r, start, start + between(random, 3.6, 5.8));
    context.stroke();
  }
  context.restore();
};

/** ほこりの粒 */
export const dust = (
  context: CanvasRenderingContext2D,
  random: Random,
  area: Area,
  count: number,
  rgb: string,
): void => {
  context.save();
  for (let grain = 0; grain < count; grain++) {
    context.fillStyle = `rgb(${rgb} / ${between(random, 0.08, 0.35)})`;
    const size = between(random, 0.6, 2.2);
    context.fillRect(area.x + random() * area.width, area.y + random() * area.height, size, size);
  }
  context.restore();
};

/** たばこの焦げ跡。茶色いしみに、黒く焦げた芯と、溶けて盛り上がった縁 */
export const burn = (context: CanvasRenderingContext2D, random: Random, x: number, y: number, length: number): void => {
  context.save();
  context.translate(x, y);
  context.rotate(between(random, -0.6, 0.6));
  const halo = context.createRadialGradient(0, 0, 0, 0, 0, length);
  halo.addColorStop(0, 'rgb(40 18 6 / 0.85)');
  halo.addColorStop(0.45, 'rgb(90 45 15 / 0.55)');
  halo.addColorStop(1, 'rgb(120 70 30 / 0)');
  context.fillStyle = halo;
  context.beginPath();
  context.ellipse(0, 0, length, length * 0.38, 0, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = 'rgb(12 6 2 / 0.9)';
  context.beginPath();
  context.ellipse(-length * 0.15, 0, length * 0.42, length * 0.14, 0, 0, Math.PI * 2);
  context.fill();
  context.restore();
};

/** 印刷物の経年。全体の黄ばみ、まだらのしみ、擦れ、角のはがれ */
export const age = (canvas: HTMLCanvasElement, seed: number, strength: number): void => {
  const context = context2d(canvas);
  const random = seeded(seed);
  const { width, height } = canvas;
  context.save();
  context.globalCompositeOperation = 'multiply';
  context.fillStyle = `rgb(255 ${Math.round(255 - 22 * strength)} ${Math.round(255 - 70 * strength)})`;
  context.fillRect(0, 0, width, height);
  for (let stain = 0; stain < 6; stain++) {
    smudge(
      context,
      random,
      random() * width,
      random() * height,
      between(random, 0.08, 0.25) * width,
      '200 170 120',
      0.35 * strength,
    );
  }
  context.restore();

  // 擦れて色が抜けたところ
  context.save();
  context.globalCompositeOperation = 'screen';
  scratches(context, random, { x: 0, y: 0, width, height }, {
    clusters: Math.round(6 * strength),
    color: '#b8b0a0',
    length: width * 0.08,
    alpha: 0.5,
  });
  context.restore();

  // 角の印刷がはげて、紙の白が出ている
  context.save();
  context.fillStyle = 'rgb(235 228 210 / 0.85)';
  for (const [cx, cy] of [[0, 0], [width, 0], [0, height], [width, height]] as const) {
    if (random() > 0.55) {
      continue;
    }
    context.beginPath();
    const r = between(random, 6, 18) * strength;
    for (let step = 0; step <= 8; step++) {
      const a = (step / 8) * Math.PI * 2;
      const rr = r * between(random, 0.5, 1.3);
      context.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
    context.fill();
  }
  context.restore();
};

/** 表面の質感の地図。緑が粗さ、青が金属らしさ（three.js の roughnessMap と metalnessMap の読み方） */
const surface = (roughness: number, metalness: number): string =>
  `rgb(0 ${Math.round(roughness * 255)} ${Math.round(metalness * 255)})`;

export type DeckSpot = { readonly u: number; readonly v: number; readonly radius: number };

/**
 * 操作台の天面。赤い塗装が、手の触れるところからはげて下地の金属が出ている。
 * u は左から右、v は奥から手前（どちらも 0〜1）。
 */
export const drawDeckWear = (
  color: HTMLCanvasElement,
  finish: HTMLCanvasElement,
  buttons: readonly DeckSpot[],
): void => {
  const paint = context2d(color);
  const map = context2d(finish);
  const random = seeded(731);
  const { width, height } = color;

  paint.fillStyle = '#b40016';
  paint.fillRect(0, 0, width, height);
  map.fillStyle = surface(0.38, 0.25);
  map.fillRect(0, 0, width, height);

  // 塗装のむら
  for (let patch = 0; patch < 40; patch++) {
    smudge(paint, random, random() * width, random() * height, between(random, 20, 90), '90 0 10', 0.12);
  }

  /** 塗装がはげた形。ぎざぎざの縁で、下地は鈍い銀色 */
  const chip = (x: number, y: number, radius: number): void => {
    const points = 14;
    const path = new Path2D();
    for (let step = 0; step <= points; step++) {
      const a = (step / points) * Math.PI * 2;
      const r = radius * between(random, 0.45, 1.25);
      path.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.7);
    }
    paint.fillStyle = 'rgb(70 0 8 / 0.9)';
    paint.save();
    paint.translate(1.5, 1.5);
    paint.fill(path);
    paint.restore();
    paint.fillStyle = `rgb(${Math.round(between(random, 120, 165))} ${Math.round(between(random, 118, 150))} ${
      Math.round(between(random, 115, 140))
    })`;
    paint.fill(path);
    map.fillStyle = surface(0.32, 0.9);
    map.fill(path);
  };

  // 手前の縁は手のひらが乗るので、横に長くはげる
  for (let step = 0; step < 70; step++) {
    const x = between(random, 0.12, 0.88) * width;
    const y = height - between(random, 0, 0.08) * height;
    chip(x, y, between(random, 3, 12));
  }
  // ストップボタンのまわりは、指の当たるところが輪になってはげる
  for (const button of buttons) {
    const cx = button.u * width;
    const cy = button.v * height;
    const radius = button.radius * width;
    smudge(paint, random, cx, cy + radius * 0.4, radius * 1.9, '40 0 5', 0.35);
    for (let step = 0; step < 34; step++) {
      // 手前側（v が大きい側）ほど多くはげる
      const a = between(random, -0.3, Math.PI + 0.3);
      const r = radius * between(random, 1.0, 1.45);
      chip(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.7, between(random, 2, 7));
    }
    map.fillStyle = surface(0.2, 0.25);
    map.beginPath();
    map.ellipse(cx, cy + radius * 0.5, radius * 1.6, radius * 0.9, 0, 0, Math.PI * 2);
    map.fill();
  }

  // メダルを滑らせた擦り傷と、たばこの焦げ跡
  scratches(paint, random, { x: 0, y: 0, width, height }, {
    clusters: 18,
    color: '#ffb3b3',
    length: width * 0.05,
    alpha: 0.45,
  });
  scratches(paint, random, { x: 0, y: 0, width, height }, {
    clusters: 10,
    color: '#2a0004',
    length: width * 0.03,
    alpha: 0.5,
  });
  burn(paint, random, width * 0.28, height * 0.86, width * 0.03);
  burn(paint, random, width * 0.83, height * 0.9, width * 0.022);
  map.fillStyle = surface(0.9, 0);
  map.beginPath();
  map.ellipse(width * 0.28, height * 0.86, width * 0.02, width * 0.008, 0, 0, Math.PI * 2);
  map.ellipse(width * 0.83, height * 0.9, width * 0.015, width * 0.006, 0, 0, Math.PI * 2);
  map.fill();

  // 手脂でてかったところ
  for (let print = 0; print < 14; print++) {
    fingerprint(
      paint,
      random,
      random() * width,
      between(random, 0.4, 1) * height,
      between(random, 10, 18),
      '255 200 200',
      0.1,
    );
  }
};

/** ストップボタン。天面の中央は指で磨かれてつやが出て、縁は欠けている */
export const drawButtonWear = (color: HTMLCanvasElement, finish: HTMLCanvasElement, seed: number): void => {
  const paint = context2d(color);
  const map = context2d(finish);
  const random = seeded(seed);
  const { width, height } = color;
  paint.fillStyle = '#d4001a';
  paint.fillRect(0, 0, width, height);
  map.fillStyle = surface(0.42, 0.05);
  map.fillRect(0, 0, width, height);
  const cx = width / 2;
  const cy = height / 2;
  // 指の当たる中央は少し色があせて、つやがある
  smudge(paint, random, cx, cy, width * 0.3, '255 120 120', 0.35);
  const polish = map.createRadialGradient(cx, cy, 0, cx, cy, width * 0.32);
  polish.addColorStop(0, surface(0.12, 0.05));
  polish.addColorStop(1, surface(0.42, 0.05));
  map.fillStyle = polish;
  map.fillRect(0, 0, width, height);
  scratches(paint, random, { x: 0, y: 0, width, height }, {
    clusters: 6,
    color: '#ffd0d0',
    length: width * 0.15,
    alpha: 0.4,
  });
  // 縁の欠け
  for (let step = 0; step < 9; step++) {
    const a = random() * Math.PI * 2;
    const r = width * between(random, 0.42, 0.49);
    paint.fillStyle = 'rgb(240 230 230 / 0.8)';
    paint.beginPath();
    paint.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, between(random, 1.5, 4), 0, Math.PI * 2);
    paint.fill();
  }
};

/** 下皿の底。メダルが擦れた細かい傷と、布で拭いたぐるぐるの跡 */
export const drawTrayWear = (color: HTMLCanvasElement, finish: HTMLCanvasElement): void => {
  const paint = context2d(color);
  const map = context2d(finish);
  const random = seeded(404);
  const { width, height } = color;
  paint.fillStyle = '#9a9ca3';
  paint.fillRect(0, 0, width, height);
  map.fillStyle = surface(0.35, 1);
  map.fillRect(0, 0, width, height);
  for (let swirl = 0; swirl < 26; swirl++) {
    const cx = random() * width;
    const cy = random() * height;
    const r = between(random, 15, 60);
    paint.strokeStyle = `rgb(220 222 228 / ${between(random, 0.08, 0.2)})`;
    paint.lineWidth = 1;
    for (let ring = 0; ring < 6; ring++) {
      paint.beginPath();
      paint.ellipse(cx, cy, r - ring * 3, (r - ring * 3) * 0.6, random(), 0, Math.PI * 1.6);
      paint.stroke();
    }
  }
  scratches(paint, random, { x: 0, y: 0, width, height }, {
    clusters: 35,
    color: '#e8eaf0',
    length: width * 0.04,
    alpha: 0.5,
  });
  scratches(paint, random, { x: 0, y: 0, width, height }, {
    clusters: 14,
    color: '#3a3b40',
    length: width * 0.03,
    alpha: 0.5,
  });
  // 奥の隅にたまった黒い汚れ
  const grime = paint.createLinearGradient(0, 0, 0, height * 0.25);
  grime.addColorStop(0, 'rgb(20 18 15 / 0.6)');
  grime.addColorStop(1, 'rgb(20 18 15 / 0)');
  paint.fillStyle = grime;
  paint.fillRect(0, 0, width, height);
  for (let spot = 0; spot < 30; spot++) {
    const x = random() * width;
    const y = random() * height;
    map.fillStyle = surface(between(random, 0.5, 0.85), 0.8);
    map.beginPath();
    map.arc(x, y, between(random, 4, 22), 0, Math.PI * 2);
    map.fill();
  }
};

/** めっきの金属。くすみと点さび（粗さの地図だけ） */
export const drawChromeFinish = (finish: HTMLCanvasElement): void => {
  const map = context2d(finish);
  const random = seeded(99);
  const { width, height } = finish;
  map.fillStyle = surface(0.14, 1);
  map.fillRect(0, 0, width, height);
  for (let spot = 0; spot < 90; spot++) {
    map.fillStyle = surface(between(random, 0.25, 0.6), 1);
    map.globalAlpha = between(random, 0.3, 0.9);
    map.beginPath();
    map.arc(random() * width, random() * height, between(random, 2, 30), 0, Math.PI * 2);
    map.fill();
  }
  map.globalAlpha = 1;
  for (let pit = 0; pit < 400; pit++) {
    map.fillStyle = surface(0.9, 0.5);
    map.fillRect(random() * width, random() * height, 2, 2);
  }
};

/** 黒い塗装の粗さのむら。拭いたところだけつやがある */
export const drawPaintFinish = (finish: HTMLCanvasElement, seed: number): void => {
  const map = context2d(finish);
  const random = seeded(seed);
  const { width, height } = finish;
  map.fillStyle = surface(0.42, 0.45);
  map.fillRect(0, 0, width, height);
  for (let wipe = 0; wipe < 30; wipe++) {
    map.strokeStyle = surface(between(random, 0.15, 0.3), 0.5);
    map.globalAlpha = between(random, 0.3, 0.7);
    map.lineWidth = between(random, 10, 40);
    map.beginPath();
    const x = random() * width;
    const y = random() * height;
    map.arc(x, y, between(random, 30, 120), random() * 6, random() * 6 + 2);
    map.stroke();
  }
  map.globalAlpha = 1;
};

/**
 * 筐体の正面にかぶせる汚れの層。透明な地に、傷・手脂・ほこり・シール跡を描く。
 * toCanvas は筐体の座標（x は左右、y は上下）を、キャンバスの位置に直す。
 */
export const drawFrontGrime = (
  canvas: HTMLCanvasElement,
  toCanvas: (x: number, y: number) => readonly [number, number],
  scale: number,
  holes: readonly { readonly left: number; readonly right: number; readonly bottom: number; readonly top: number }[],
): void => {
  const context = context2d(canvas);
  const random = seeded(2024);
  const { width, height } = canvas;
  context.clearRect(0, 0, width, height);

  // 下ほど、隅ほど黒ずむ
  const bottom = context.createLinearGradient(0, height * 0.55, 0, height);
  bottom.addColorStop(0, 'rgb(25 20 12 / 0)');
  bottom.addColorStop(1, 'rgb(25 20 12 / 0.35)');
  context.fillStyle = bottom;
  context.fillRect(0, 0, width, height);
  for (const side of [0, width] as const) {
    const edge = context.createLinearGradient(side, 0, side === 0 ? width * 0.08 : width * 0.92, 0);
    edge.addColorStop(0, 'rgb(25 20 12 / 0.3)');
    edge.addColorStop(1, 'rgb(25 20 12 / 0)');
    context.fillStyle = edge;
    context.fillRect(0, 0, width, height);
  }

  // 上の段にはほこりがたまる
  const [, topY] = toCanvas(0, 7.9);
  const [, signBottom] = toCanvas(0, 4.9);
  dust(context, random, { x: 0, y: topY, width, height: signBottom - topY }, 2600, '200 195 185');
  dust(context, random, { x: 0, y: 0, width, height }, 1800, '190 185 175');

  // 細かい擦り傷は全体に、手の届く高さに多く
  scratches(context, random, { x: 0, y: 0, width, height }, {
    clusters: 14,
    color: '#a8a8ae',
    length: 9 * scale,
    alpha: 0.13,
  });
  const [, deckTop] = toCanvas(0, 1.8);
  const [, trayTop] = toCanvas(0, -6);
  scratches(context, random, { x: 0, y: deckTop, width, height: trayTop - deckTop }, {
    clusters: 22,
    color: '#b0b0b6',
    length: 7 * scale,
    alpha: 0.16,
  });

  // 手脂のくもりと指紋。リール窓の下、配当表、下皿のまわり
  for (
    const [x, y, r] of [[-2.6, 1.5, 0.9], [2.4, 1.3, 1], [0, -1.6, 1.4], [-2, -3.5, 1], [2.8, -4.4, 0.8], [
      0,
      -4.9,
      1.6,
    ]] as const
  ) {
    const [cx, cy] = toCanvas(x, y);
    smudge(context, random, cx, cy, r * 40 * scale, '210 205 195', 0.05);
  }
  for (let print = 0; print < 26; print++) {
    const [cx, cy] = toCanvas(between(random, -3.8, 3.8), between(random, -5.2, 1.6));
    fingerprint(context, random, cx, cy, between(random, 4, 6) * scale, '200 196 188', 0.05);
  }

  // はがしたシールの跡。白い紙が少し残り、のりの跡がほこりで黒ずんでいる
  const sticker = (x: number, y: number, w: number, h: number): void => {
    const [left, top] = toCanvas(x, y);
    const [right, lower] = toCanvas(x + w, y - h);
    context.save();
    context.fillStyle = 'rgb(60 55 45 / 0.22)';
    context.fillRect(left, top, right - left, lower - top);
    context.fillStyle = 'rgb(205 200 185 / 0.45)';
    for (let shred = 0; shred < 5; shred++) {
      context.beginPath();
      const sx = left + random() * (right - left);
      const sy = top + random() * (lower - top);
      for (let step = 0; step < 6; step++) {
        context.lineTo(sx + between(random, -3, 3) * scale, sy + between(random, -2, 2) * scale);
      }
      context.fill();
    }
    context.restore();
  };
  sticker(-4.1, -4.4, 0.9, 0.45);
  sticker(3.0, 7.85, 0.7, 0.3);

  // 窓やLEDの上は空けておく（そこには別の汚れを重ねる）
  for (const hole of holes) {
    const [left, top] = toCanvas(hole.left, hole.top);
    const [right, lower] = toCanvas(hole.right, hole.bottom);
    context.clearRect(left, top, right - left, lower - top);
  }
};

/** リール窓のガラス。指でさした跡と拭きむら */
export const drawGlassGrime = (canvas: HTMLCanvasElement): void => {
  const context = context2d(canvas);
  const random = seeded(77);
  const { width, height } = canvas;
  context.clearRect(0, 0, width, height);
  for (let wipe = 0; wipe < 8; wipe++) {
    smudge(context, random, random() * width, random() * height, between(random, 40, 120), '255 255 255', 0.05);
  }
  // 「これ！」と絵柄を指でさした跡は、中段と下のほうに集まる
  for (let print = 0; print < 16; print++) {
    fingerprint(
      context,
      random,
      random() * width,
      between(random, 0.4, 0.95) * height,
      between(random, 10, 15),
      '255 255 255',
      between(random, 0.12, 0.25),
    );
  }
  scratches(context, random, { x: 0, y: 0, width, height }, {
    clusters: 5,
    color: '#ffffff',
    length: width * 0.06,
    alpha: 0.25,
  });
  dust(context, random, { x: 0, y: 0, width, height: height * 0.12 }, 300, '255 255 255');
};

/** なめらかな乱れ（value noise）。0〜1 を返す */
const noiseField = (random: Random, width: number, height: number, cell: number, cellY = cell) => {
  const columns = Math.ceil(width / cell) + 2;
  const rows = Math.ceil(height / cellY) + 2;
  const grid = Float32Array.from({ length: columns * rows }, () => random());
  const at = (column: number, row: number): number => grid[row * columns + column] ?? 0;
  const smooth = (t: number): number => t * t * (3 - 2 * t);
  return (x: number, y: number): number => {
    const gx = x / cell;
    const gy = y / cellY;
    const column = Math.floor(gx);
    const row = Math.floor(gy);
    const tx = smooth(gx - column);
    const ty = smooth(gy - row);
    const top = at(column, row) + (at(column + 1, row) - at(column, row)) * tx;
    const bottom = at(column, row + 1) + (at(column + 1, row + 1) - at(column, row + 1)) * tx;
    return top + (bottom - top) * ty;
  };
};

export type PeelOptions = {
  /** 0 で新品、1 でかなりはげる */
  readonly strength: number;
  /** インクが取れたところに出る下地の色 */
  readonly base: readonly [number, number, number];
  /** 手や指がよく触れて、特にはげるところ（キャンバスの割合で） */
  readonly rubbed?: readonly { readonly x: number; readonly y: number; readonly radius: number }[];
};

/**
 * 印刷のはげ。インクが欠けて下地が出る。欠けの縁は硬く、まわりに細かい点状のはげが散る。
 * 地の色と同じところは変わらないので、文字や柄だけがはげて見える。
 */
export const peel = (canvas: HTMLCanvasElement, seed: number, options: PeelOptions): void => {
  const context = context2d(canvas);
  const random = seeded(seed);
  const { width, height } = canvas;
  const scale = width / 512;
  const large = noiseField(random, width, height, 70 * scale);
  // 布や手で横にこすった跡なので、横に長い
  const middle = noiseField(random, width, height, 34 * scale, 9 * scale);
  const fine = noiseField(random, width, height, 4 * scale);
  const image = context.getImageData(0, 0, width, height);
  const { data } = image;
  const [baseR, baseG, baseB] = options.base;
  const rubbed = (options.rubbed ?? []).map((spot) => ({
    x: spot.x * width,
    y: spot.y * height,
    radius: spot.radius * width,
  }));
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let wear = large(x, y) * 0.3 + middle(x, y) * 0.42 + fine(x, y) * 0.28;
      // 縁ほど欠けやすい
      const edge = Math.min(x, y, width - x, height - y) / (width * 0.04);
      if (edge < 1) {
        wear += (1 - edge) * 0.16;
      }
      for (const spot of rubbed) {
        const distance = Math.hypot(x - spot.x, y - spot.y) / spot.radius;
        if (distance < 1) {
          wear += (1 - distance) * 0.16;
        }
      }
      const threshold = 1 - options.strength * 0.37;
      let mask = Math.min(1, Math.max(0, (wear - threshold) / 0.025));
      // インクの細かい抜け
      if (random() < options.strength * 0.025) {
        mask = Math.max(mask, between(random, 0.5, 1));
      }
      if (mask === 0) {
        continue;
      }
      const index = (y * width + x) * 4;
      // 下地も少しくすむ
      const grime = between(random, 0.86, 1);
      data[index] = (data[index] ?? 0) * (1 - mask) + baseR * grime * mask;
      data[index + 1] = (data[index + 1] ?? 0) * (1 - mask) + baseG * grime * mask;
      data[index + 2] = (data[index + 2] ?? 0) * (1 - mask) + baseB * grime * mask;
    }
  }
  context.putImageData(image, 0, 0);
};

/**
 * 叩かれたガラスのひび。level が上がるほど、同じ点から割れが伸びて枝分かれする。
 * 何度描いても同じ level なら同じ形になる。
 */
export const drawGlassCrack = (canvas: HTMLCanvasElement, level: number): void => {
  if (level <= 0) {
    return;
  }
  const context = context2d(canvas);
  const random = seeded(4649);
  const { width, height } = canvas;
  // 割れの起点は、拳が当たりやすい右下寄り
  const originX = width * 0.71;
  const originY = height * 0.78;
  const rays = 11;
  context.save();
  context.lineJoin = 'round';
  // 起点の白い欠け
  context.fillStyle = `rgb(235 240 245 / ${Math.min(0.55, 0.15 * level)})`;
  context.beginPath();
  for (let step = 0; step < 10; step++) {
    const a = (step / 10) * Math.PI * 2;
    const r = (3 + Math.min(level, 6) * 1.6) * between(random, 0.5, 1.4);
    context.lineTo(originX + Math.cos(a) * r, originY + Math.sin(a) * r);
  }
  context.fill();

  const stroke = (points: readonly (readonly [number, number])[]): void => {
    // 割れ目の影と、光を返す縁
    for (
      const [color, offset, lineWidth] of [['rgb(10 12 14 / 0.45)', 1, 2.2], ['rgb(240 245 250 / 0.7)', 0, 1]] as const
    ) {
      context.strokeStyle = color;
      context.lineWidth = lineWidth;
      context.beginPath();
      for (const [x, y] of points) {
        context.lineTo(x + offset, y + offset);
      }
      context.stroke();
    }
  };

  for (let ray = 0; ray < rays; ray++) {
    const angle = (ray / rays) * Math.PI * 2 + between(random, -0.25, 0.25);
    const maxLength = width * between(random, 0.12, 0.42);
    // 叩くたびに、伸びる割れが増え、長くなる
    const grown = Math.min(1, Math.max(0, (level - (ray % 4)) / 7));
    const length = maxLength * grown;
    const points: [number, number][] = [[originX, originY]];
    let x = originX;
    let y = originY;
    let a = angle;
    for (let travelled = 0; travelled < length;) {
      const step = between(random, 8, 22);
      a += between(random, -0.35, 0.35);
      x += Math.cos(a) * step;
      y += Math.sin(a) * step;
      travelled += step;
      points.push([x, y]);
      // 途中から枝が出る
      if (random() < 0.12 && level > 3) {
        const branch: [number, number][] = [[x, y]];
        let bx = x;
        let by = y;
        const ba = a + between(random, 0.5, 1.1) * (random() < 0.5 ? -1 : 1);
        for (let b = 0; b < 4; b++) {
          bx += Math.cos(ba + between(random, -0.3, 0.3)) * between(random, 6, 14);
          by += Math.sin(ba + between(random, -0.3, 0.3)) * between(random, 6, 14);
          branch.push([bx, by]);
        }
        stroke(branch);
      }
    }
    if (points.length > 1) {
      stroke(points);
    }
  }
  // 強く叩き続けると、起点のまわりに輪のような割れが入る
  for (let ring = 0; ring < Math.min(3, level - 5); ring++) {
    const r = width * (0.03 + ring * 0.035);
    const start = random() * Math.PI * 2;
    const points: [number, number][] = [];
    for (let step = 0; step <= 14; step++) {
      const a = start + (step / 14) * between(random, 1.6, 3.4);
      const rr = r * between(random, 0.9, 1.1);
      points.push([originX + Math.cos(a) * rr, originY + Math.sin(a) * rr]);
    }
    stroke(points);
  }
  context.restore();
};
