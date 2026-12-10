import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

import { angleOfSymbol, nextStopAngle, symbolIndexAt } from '../domain/reel.ts';
import { BET, COMPLETE_BONUS, PAYOUT } from '../domain/slot.ts';
import {
  createCanvas,
  DISPLAY_FONT,
  DOT_FONT,
  drawBlurredStrip,
  drawCounter,
  drawGrille,
  drawLed,
  drawPaytable,
  drawReelStrip,
  drawStatus,
  drawTopPanel,
  LED_PIXELS,
} from './textures.ts';
import { beatAt, COMPLETE_BEATS, darkSecondsOf, HIT_BEATS, PAYOUT_STEP } from './timing.ts';
import {
  age,
  drawButtonWear,
  drawChromeFinish,
  drawDeckWear,
  drawFrontGrime,
  drawGlassCrack,
  drawGlassGrime,
  drawPaintFinish,
  drawTrayWear,
  peel,
} from './wear.ts';

export type ReelId = 'front' | 'back';
export type Mood = 'ready' | 'spinning' | 'reach' | 'hit' | 'miss';
/** slam は台パン（筐体の本体を叩く） */
export type PickTarget = 'lever' | 'insert' | 'slam' | ReelId;

export type SceneView = {
  readonly mood: Mood;
  readonly games: number;
  /** 当たったときの回転数。古い順。 */
  readonly hitsAt: readonly number[];
  /** ドットLEDに出す文言。全角8文字まで。 */
  readonly message: string;
  /** 当てた社名の、配当表での番号 */
  readonly found: ReadonlySet<number>;
  readonly credit: number;
  /** 下皿にあるメダルの枚数 */
  readonly tray: number;
  /** 当たりのときにランプを光らせる色。当てた会社のコーポレートカラー */
  readonly palette: readonly string[];
  /** この当たりで全社そろった。ランプをいちばん派手に光らせる */
  readonly complete: boolean;
};

export type SlotSceneOptions = {
  readonly symbols: Readonly<Record<ReelId, readonly string[]>>;
  readonly paytable: readonly string[];
  /** 最初に中段に見せる絵柄の番号 */
  readonly initial: Readonly<Record<ReelId, number>>;
  readonly onStopped: (reel: ReelId, index: number) => void;
};

export type SlotScene = {
  readonly spin: () => void;
  readonly stop: (reel: ReelId) => void;
  readonly show: (view: SceneView) => void;
  /** 画面上の位置にあるレバー・ストップボタン・投入口を返す */
  readonly pick: (clientX: number, clientY: number) => PickTarget | undefined;
  /** 台パン。count は叩いた回数の合計 */
  readonly slam: (count: number) => void;
  readonly dispose: () => void;
};

type ReelMotion =
  | { readonly kind: 'idle' }
  | { readonly kind: 'spinning' }
  | {
    readonly kind: 'stopping';
    readonly from: number;
    readonly to: number;
    readonly duration: number;
    elapsed: number;
  };

type ReelBody = {
  readonly id: ReelId;
  readonly count: number;
  readonly material: THREE.MeshStandardMaterial;
  readonly mesh: THREE.Mesh;
  readonly sharp: THREE.CanvasTexture;
  readonly blurred: THREE.CanvasTexture;
  readonly button: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  angle: number;
  velocity: number;
  motion: ReelMotion;
  /** ボタンを押してからの秒数 */
  pressed: number;
};

type Coin = {
  readonly position: THREE.Vector3;
  readonly velocity: THREE.Vector3;
  readonly spin: THREE.Vector3;
  restHeight: number;
  state: 'hidden' | 'flying' | 'resting';
};

const REEL_IDS = ['front', 'back'] as const satisfies readonly ReelId[];
const REEL_X = { front: -1.78, back: 1.78 } as const satisfies Record<ReelId, number>;
const REEL_Y = 3.2;
const REEL_WIDTH = 3.3;
const REEL_RADIUS = 2.05;
const SPIN_VELOCITY = 4.6;
const WINDOW_HALF_HEIGHT = 1.35;
const WINDOW_HALF_WIDTH = REEL_X.back + REEL_WIDTH / 2 + 0.08;
const CABINET = { halfWidth: 4.4, top: 7.9, bottom: -5.8, face: 0.3 } as const;
/** データカウンターの上から、台を載せる島の下まで */
const SCENE = { top: 9.7, bottom: -7 } as const;
const PANEL_WIDTH = 7.5;
const TRAY_FLOOR = -5.45;
const COIN_COUNT = 160;
/** 当たりのあと、ランプを点けっぱなしにしておく秒数 */
const HIT_STEADY_SECONDS = 3;
/** 台パンの後、LED に文句を出しておく秒数 */
const SLAM_MESSAGE_SECONDS = 1.6;

/** 叩いた回数に応じた、台の文句。LED は8文字まで */
const slamMessageOf = (count: number): string =>
  count < 5 ? 'ダイパンキンシ' : count < 10 ? 'ヤメテクダサイ' : count < 20 ? 'テンインヨビマス' : 'デキンデス';
const REEL_BACKLIGHT = 0.12;

const BACKDROP_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/** 暗いホールの壁に、筐体のランプの色がにじむ */
const BACKDROP_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  uniform vec3 uColor;
  uniform float uPower;
  void main() {
    float glow = smoothstep(0.2, 0.0, length(vUv - 0.5));
    gl_FragColor = vec4(vec3(0.012, 0.012, 0.016) + uColor * glow * uPower, 1.0);
  }
`;

/** リールの上下を暗くして、円筒の奥行きを出す */
const GLASS_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    gl_FragColor = vec4(0.0, 0.0, 0.0, pow(abs(vUv.y - 0.5) * 2.0, 2.2) * 0.85);
  }
`;

/** ガラスに映る、斜めの淡い光の帯 */
const SHINE_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    float across = vUv.x * 0.8 + vUv.y * 0.35;
    float wide = smoothstep(0.16, 0.0, abs(across - 0.38));
    float thin = smoothstep(0.025, 0.0, abs(across - 0.62));
    gl_FragColor = vec4(1.0, 1.0, 1.0, wide * 0.07 + thin * 0.05);
  }
`;

/** 軸が X 方向の円筒。v が円周に沿うので、縦長のテクスチャをそのまま巻ける。 */
const createReelGeometry = (): THREE.BufferGeometry => {
  const segments = 72;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let segment = 0; segment <= segments; segment++) {
    const ratio = segment / segments;
    const theta = ratio * Math.PI * 2;
    const y = Math.sin(theta);
    const z = Math.cos(theta);
    for (const side of [0, 1]) {
      positions.push((side - 0.5) * REEL_WIDTH, y * REEL_RADIUS, z * REEL_RADIUS);
      normals.push(0, y, z);
      uvs.push(side, ratio);
    }
    if (segment < segments) {
      const base = segment * 2;
      indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
};

const easeOutBack = (t: number): number => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
};

/** 0 から 1 の間だけ山になる、押して戻る動き */
const bump = (progress: number): number => (progress < 1 ? Math.sin(progress * Math.PI) : 0);

const toTexture = (canvas: HTMLCanvasElement): THREE.CanvasTexture => {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
};

export const createSlotScene = (canvas: HTMLCanvasElement, options: SlotSceneOptions): SlotScene => {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = environment;
  scene.environmentIntensity = 0.45;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 120);
  const lookAt = new THREE.Vector3(0, (SCENE.top + SCENE.bottom) / 2, 0);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.3, 0.35, 1.3);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const textures: THREE.Texture[] = [environment];
  const textureOf = (source: HTMLCanvasElement): THREE.CanvasTexture => {
    const texture = toTexture(source);
    textures.push(texture);
    return texture;
  };

  const add = <T extends THREE.Object3D>(object: T, parent: THREE.Object3D = scene): T => {
    parent.add(object);
    return object;
  };
  const addBox = (
    material: THREE.Material,
    [left, right]: readonly [number, number],
    [bottom, top]: readonly [number, number],
    [back, front]: readonly [number, number],
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(right - left, top - bottom, front - back), material);
    mesh.position.set((left + right) / 2, (bottom + top) / 2, (back + front) / 2);
    return add(mesh);
  };
  const addPanel = (material: THREE.Material, width: number, height: number, y: number): THREE.Mesh => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
    mesh.position.set(0, y, CABINET.face + 0.012);
    return add(mesh);
  };

  const backdropUniforms = { uColor: { value: new THREE.Color() }, uPower: { value: 0 } };
  const backdrop = add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(90, 90),
      new THREE.ShaderMaterial({
        vertexShader: BACKDROP_VERTEX,
        fragmentShader: BACKDROP_FRAGMENT,
        uniforms: backdropUniforms,
      }),
    ),
  );
  backdrop.position.set(0, lookAt.y, -6);

  /** 質感の地図（粗さと金属らしさ）。色は持たないので、色空間は変えない */
  const finishOf = (canvas: HTMLCanvasElement, repeat = 1): THREE.CanvasTexture => {
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeat, repeat);
    textures.push(texture);
    return texture;
  };
  const paintFinishCanvas = createCanvas(512, 512);
  drawPaintFinish(paintFinishCanvas, 11);
  const paintFinish = finishOf(paintFinishCanvas);
  const chromeFinishCanvas = createCanvas(512, 512);
  drawChromeFinish(chromeFinishCanvas);
  const chromeFinish = finishOf(chromeFinishCanvas);

  // 筐体。リールの窓を残して、黒い箱で囲む。
  const body = new THREE.MeshStandardMaterial({
    color: '#0b0b0e',
    metalness: 1,
    roughness: 1,
    roughnessMap: paintFinish,
    metalnessMap: paintFinish,
  });
  const chrome = new THREE.MeshStandardMaterial({
    color: '#dfe1e7',
    metalness: 1,
    roughness: 1,
    roughnessMap: chromeFinish,
    metalnessMap: chromeFinish,
  });
  const red = new THREE.MeshStandardMaterial({ color: '#b40016', metalness: 0.3, roughness: 0.35 });
  const depth = [-3.2, CABINET.face] as const;
  const windowY = [REEL_Y - WINDOW_HALF_HEIGHT, REEL_Y + WINDOW_HALF_HEIGHT] as const;
  addBox(body, [-CABINET.halfWidth, CABINET.halfWidth], [windowY[1], CABINET.top], depth);
  addBox(body, [-CABINET.halfWidth, CABINET.halfWidth], [CABINET.bottom, windowY[0]], depth);
  addBox(body, [-CABINET.halfWidth, -WINDOW_HALF_WIDTH], windowY, depth);
  addBox(body, [WINDOW_HALF_WIDTH, CABINET.halfWidth], windowY, depth);
  addBox(chrome, [-0.12, 0.12], windowY, [-0.2, CABINET.face]);
  const bezel = 0.1;
  const bezelDepth = [CABINET.face, CABINET.face + 0.08] as const;
  addBox(chrome, [-WINDOW_HALF_WIDTH - bezel, WINDOW_HALF_WIDTH + bezel], [windowY[1], windowY[1] + bezel], bezelDepth);
  addBox(chrome, [-WINDOW_HALF_WIDTH - bezel, WINDOW_HALF_WIDTH + bezel], [windowY[0] - bezel, windowY[0]], bezelDepth);
  addBox(chrome, [-WINDOW_HALF_WIDTH - bezel, -WINDOW_HALF_WIDTH], windowY, bezelDepth);
  addBox(chrome, [WINDOW_HALF_WIDTH, WINDOW_HALF_WIDTH + bezel], windowY, bezelDepth);

  // 筐体の両端の金属の柱と、サイドランプの受け
  const dark = new THREE.MeshStandardMaterial({ color: '#1d1d22', metalness: 0.8, roughness: 0.35 });
  for (const side of [-1, 1]) {
    const edge = [side * CABINET.halfWidth - 0.05, side * CABINET.halfWidth + 0.05] as const;
    addBox(chrome, edge, [CABINET.bottom, CABINET.top], [CABINET.face - 0.1, CABINET.face + 0.05]);
    addBox(dark, [side * 4.12 - 0.2, side * 4.12 + 0.2], [-4.3, 7.7], [CABINET.face, CABINET.face + 0.02]);
    // 当たりの線の位置を示す三角
    const marker = add(
      new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.2, 3), new THREE.MeshBasicMaterial({ color: '#ff2030' })),
    );
    marker.position.set(side * (WINDOW_HALF_WIDTH + 0.05), REEL_Y, CABINET.face + 0.1);
    marker.rotation.z = side * (Math.PI / 2);
  }
  addBox(dark, [-2.75, 2.75], [7.3, 7.76], [CABINET.face, CABINET.face + 0.03]);

  // リール
  const reelGeometry = createReelGeometry();
  const buttonGeometry = new THREE.CylinderGeometry(0.46, 0.5, 0.26, 32);
  const hitProxy = new THREE.MeshBasicMaterial({ visible: false });
  const pickTargets = new Map<THREE.Object3D, PickTarget>();

  // 操作台。手前に傾いた棚に、レバーとストップボタンが載る。
  const deck = add(new THREE.Group());
  deck.position.set(0, 0.25, CABINET.face);
  deck.rotation.x = 0.62;
  const shelf = add(new THREE.Mesh(new THREE.BoxGeometry(CABINET.halfWidth * 2, 0.3, 1.5), red), deck);
  shelf.position.set(0, 0, 0.75);
  // 天面だけは、塗装のはげた板を上に貼る。奥が v = 1、手前が v = 0
  const deckColor = createCanvas(2048, 352);
  const deckFinish = createCanvas(2048, 352);
  const deckWidth = CABINET.halfWidth * 2;
  drawDeckWear(
    deckColor,
    deckFinish,
    REEL_IDS.map((id) => ({ u: (REEL_X[id] + CABINET.halfWidth) / deckWidth, v: 0.5, radius: 0.62 / deckWidth })),
  );
  const deckFinishTexture = finishOf(deckFinish);
  const deckTop = add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(deckWidth, 1.5),
      new THREE.MeshStandardMaterial({
        map: textureOf(deckColor),
        roughness: 1,
        metalness: 1,
        roughnessMap: deckFinishTexture,
        metalnessMap: deckFinishTexture,
      }),
    ),
    deck,
  );
  deckTop.rotation.x = -Math.PI / 2;
  deckTop.position.set(0, 0.152, 0.75);
  const trim = add(new THREE.Mesh(new THREE.BoxGeometry(CABINET.halfWidth * 2 + 0.1, 0.36, 0.07), chrome), deck);
  trim.position.set(0, 0, 1.52);
  // MAX BET ボタン。回せるあいだ光る。
  const betMaterial = new THREE.MeshStandardMaterial({ color: '#ffb000', emissive: '#ff9a00', roughness: 0.35 });
  const betButton = add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.16, 0.46), betMaterial), deck);
  betButton.position.set(-2.92, 0.2, 0.78);
  const betBase = add(new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.06, 0.6), chrome), deck);
  betBase.position.set(-2.92, 0.17, 0.78);
  // メダルの投入口
  // メダルが足りないときは、投入口のまわりを光らせて促す
  const slotPlateMaterial = new THREE.MeshStandardMaterial({
    color: '#eef0f6',
    metalness: 1,
    roughness: 0.1,
    emissive: '#ffb000',
  });
  const slotPlate = add(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.06, 0.8), slotPlateMaterial), deck);
  slotPlate.position.set(3.6, 0.17, 0.75);
  const slot = add(
    new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, 0.5), new THREE.MeshBasicMaterial({ color: '#000000' })),
    deck,
  );
  slot.position.set(3.6, 0.18, 0.75);
  // 押しやすいよう、投入口の判定は見た目より大きくとる
  const insertProxy = add(new THREE.Mesh(new THREE.SphereGeometry(0.7), hitProxy), deck);
  insertProxy.position.set(3.6, 0.2, 0.75);
  pickTargets.set(insertProxy, 'insert');
  /** 投入口を押してからの秒数 */
  let inserted = 9;

  const reelCanvases = (id: ReelId) => {
    const sharp = createCanvas(512, 2048);
    const blurred = createCanvas(512, 2048);
    const draw = (): void => {
      drawReelStrip(sharp, options.symbols[id]);
      // 窓から日が当たり続けた帯は、左右で焼け方が違う
      age(sharp, id === 'front' ? 31 : 37, id === 'front' ? 0.55 : 0.75);
      peel(sharp, id === 'front' ? 53 : 59, { strength: id === 'front' ? 0.75 : 0.9, base: [236, 228, 208] });
      drawBlurredStrip(blurred, sharp, options.symbols[id].length);
    };
    draw();
    return { sharp: textureOf(sharp), blurred: textureOf(blurred), draw };
  };
  const strips = { front: reelCanvases('front'), back: reelCanvases('back') } satisfies Record<ReelId, unknown>;

  const createReel = (id: ReelId): ReelBody => {
    const count = options.symbols[id].length;
    const { sharp, blurred } = strips[id];
    const material = new THREE.MeshStandardMaterial({
      map: sharp,
      emissiveMap: sharp,
      color: new THREE.Color('#c9c9c9'),
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: REEL_BACKLIGHT,
      roughness: 0.75,
      metalness: 0,
    });
    const mesh = add(new THREE.Mesh(reelGeometry, material));
    mesh.position.set(REEL_X[id], REEL_Y, -REEL_RADIUS + 0.05);

    const buttonColor = createCanvas(256, 256);
    const buttonFinish = createCanvas(256, 256);
    drawButtonWear(buttonColor, buttonFinish, id === 'front' ? 5 : 6);
    const buttonFinishTexture = finishOf(buttonFinish);
    const button = add(
      new THREE.Mesh(
        buttonGeometry,
        new THREE.MeshStandardMaterial({
          map: textureOf(buttonColor),
          emissive: '#ff1a10',
          roughness: 1,
          metalness: 1,
          roughnessMap: buttonFinishTexture,
          metalnessMap: buttonFinishTexture,
        }),
      ),
      deck,
    );
    button.position.set(REEL_X[id], 0.28, 0.75);
    const ring = add(new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.62, 0.1, 32), chrome), deck);
    ring.position.set(REEL_X[id], 0.2, 0.75);
    const proxy = add(new THREE.Mesh(new THREE.SphereGeometry(0.85), hitProxy), deck);
    proxy.position.copy(button.position);
    pickTargets.set(proxy, id);

    return {
      id,
      count,
      material,
      mesh,
      sharp,
      blurred,
      button,
      angle: angleOfSymbol(options.initial[id], count),
      velocity: 0,
      motion: { kind: 'idle' },
      pressed: 9,
    };
  };
  const reels = { front: createReel('front'), back: createReel('back') } satisfies Record<ReelId, ReelBody>;

  const glass = add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(WINDOW_HALF_WIDTH * 2, WINDOW_HALF_HEIGHT * 2),
      new THREE.ShaderMaterial({
        vertexShader: BACKDROP_VERTEX,
        fragmentShader: GLASS_FRAGMENT,
        transparent: true,
        depthWrite: false,
      }),
    ),
  );
  glass.position.set(0, REEL_Y, CABINET.face);
  const shine = add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(WINDOW_HALF_WIDTH * 2, WINDOW_HALF_HEIGHT * 2),
      new THREE.ShaderMaterial({
        vertexShader: BACKDROP_VERTEX,
        fragmentShader: SHINE_FRAGMENT,
        transparent: true,
        depthWrite: false,
      }),
    ),
  );
  shine.position.set(0, REEL_Y, CABINET.face + 0.01);
  const glassGrimeCanvas = createCanvas(1024, 400);
  drawGlassGrime(glassGrimeCanvas);
  const glassGrimeTexture = textureOf(glassGrimeCanvas);
  const glassGrime = add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(WINDOW_HALF_WIDTH * 2, WINDOW_HALF_HEIGHT * 2),
      new THREE.MeshBasicMaterial({ map: glassGrimeTexture, transparent: true, depthWrite: false }),
    ),
  );
  /** ガラスのひびは、叩いた回数が5回を超えてから入る */
  const crackGlass = (count: number): void => {
    drawGlassGrime(glassGrimeCanvas);
    drawGlassCrack(glassGrimeCanvas, count - 4);
    glassGrimeTexture.needsUpdate = true;
  };

  // 台パンを受ける、見えない板。操作台の下の正面と、操作台そのもの
  const slamFront = add(new THREE.Mesh(new THREE.BoxGeometry(CABINET.halfWidth * 2, 5.2, 0.05), hitProxy));
  slamFront.position.set(0, -2.6, CABINET.face + 0.06);
  pickTargets.set(slamFront, 'slam');
  glassGrime.position.set(0, REEL_Y, CABINET.face + 0.015);
  // 当たりのときに中段だけを照らす光
  const rowFlashMaterial = new THREE.MeshBasicMaterial({
    color: '#ffe9a0',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const rowFlash = add(new THREE.Mesh(new THREE.PlaneGeometry(WINDOW_HALF_WIDTH * 2, 1.05), rowFlashMaterial));
  rowFlash.position.set(0, REEL_Y, CABINET.face - 0.02);
  const paylineMaterial = new THREE.MeshBasicMaterial({ color: '#ff2030', transparent: true, opacity: 0.5 });
  const payline = add(new THREE.Mesh(new THREE.PlaneGeometry(WINDOW_HALF_WIDTH * 2, 0.03), paylineMaterial));
  payline.position.set(0, REEL_Y, CABINET.face - 0.05);

  // レバー。根元を軸に手前へ倒れる。
  const lever = add(new THREE.Group(), deck);
  lever.position.set(-3.85, 0.15, 0.75);
  const stick = add(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.9, 16), chrome), lever);
  stick.position.y = 0.45;
  const knob = add(
    new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 32, 24),
      new THREE.MeshStandardMaterial({ color: '#101014', metalness: 0.4, roughness: 0.2 }),
    ),
    lever,
  );
  knob.position.y = 1;
  const leverProxy = add(new THREE.Mesh(new THREE.SphereGeometry(0.95), hitProxy), lever);
  leverProxy.position.y = 0.7;
  pickTargets.set(leverProxy, 'lever');
  let leverPulled = 9;
  /** 台パンしてからの秒数と、その強さ（叩くほど強くなる） */
  let slammed = 9;
  let slamPower = 1;
  let slamMessage = '';

  // 看板、ドットLED、配当表
  const topCanvas = createCanvas(1024, 300);
  const topMaterial = new THREE.MeshBasicMaterial({ map: textureOf(topCanvas) });
  addPanel(topMaterial, PANEL_WIDTH, PANEL_WIDTH * (300 / 1024), 6.05);

  const ledCanvas = createCanvas(LED_PIXELS.width, LED_PIXELS.height);
  const ledTexture = textureOf(ledCanvas);
  const ledWidth = 6.2;
  addPanel(
    new THREE.MeshBasicMaterial({ map: ledTexture }),
    ledWidth,
    ledWidth * (LED_PIXELS.height / LED_PIXELS.width),
    0.8,
  );
  addBox(dark, [-ledWidth / 2 - 0.08, ledWidth / 2 + 0.08], [0.36, 1.24], [CABINET.face, CABINET.face + 0.008]);

  const statusCanvas = createCanvas(1024, 68);
  const statusTexture = textureOf(statusCanvas);
  addPanel(new THREE.MeshBasicMaterial({ map: statusTexture }), PANEL_WIDTH, PANEL_WIDTH * (68 / 1024), 1.47);

  // データカウンター。筐体の上に載っている。
  const counterCanvas = createCanvas(720, 180);
  const counterTexture = textureOf(counterCanvas);
  addBox(dark, [-0.7, 0.7], [CABINET.top, 8.2], [-1, -0.2]);
  addBox(body, [-2.65, 2.65], [8.15, 9.55], [-1.3, 0.1]);
  const counterFace = add(
    new THREE.Mesh(new THREE.PlaneGeometry(5, 1.25), new THREE.MeshBasicMaterial({ map: counterTexture })),
  );
  counterFace.position.set(0, 8.85, 0.112);

  // 台を載せる島と、両隣の台
  const island = new THREE.MeshStandardMaterial({ color: '#2a1c14', metalness: 0.1, roughness: 0.6 });
  addBox(island, [-40, 40], [SCENE.bottom - 3, CABINET.bottom], [-3.4, 2.7]);
  addBox(chrome, [-40, 40], [CABINET.bottom - 0.12, CABINET.bottom], [2.7, 2.76]);
  const dimPanel = new THREE.MeshBasicMaterial({ color: '#2a0508' });
  const dimWindow = new THREE.MeshBasicMaterial({ color: '#3a3a3c' });
  for (const side of [-1, 1]) {
    const x = side * (CABINET.halfWidth * 2 + 0.5);
    addBox(body, [x - CABINET.halfWidth, x + CABINET.halfWidth], [CABINET.bottom, CABINET.top], depth);
    addBox(dimPanel, [x - 3.75, x + 3.75], [4.95, 7.15], [CABINET.face, CABINET.face + 0.01]);
    addBox(dimWindow, [x - WINDOW_HALF_WIDTH, x + WINDOW_HALF_WIDTH], windowY, [CABINET.face, CABINET.face + 0.01]);
    addBox(red, [x - CABINET.halfWidth, x + CABINET.halfWidth], [-0.6, 0.3], [CABINET.face, 1.5]);
    addBox(body, [x - 2.65, x + 2.65], [8.15, 9.55], [-1.3, 0.1]);
  }

  // スピーカーの網と、扉の鍵穴
  const grilleCanvas = createCanvas(256, 56);
  drawGrille(grilleCanvas);
  const grilleMaterial = new THREE.MeshBasicMaterial({ map: textureOf(grilleCanvas) });
  for (const side of [-1, 1]) {
    const grille = addPanel(grilleMaterial, 1.7, 1.7 * (56 / 256), -4.72);
    grille.position.x = side * 2.4;
  }
  const lock = add(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.1, 24), chrome));
  lock.rotation.x = Math.PI / 2;
  lock.position.set(3.62, -4.72, CABINET.face + 0.05);
  addBox(new THREE.MeshBasicMaterial({ color: '#000000' }), [3.6, 3.64], [-4.8, -4.64], [
    CABINET.face + 0.1,
    CABINET.face + 0.105,
  ]);

  const paytableCanvas = createCanvas(1024, 440);
  const paytableTexture = textureOf(paytableCanvas);
  addPanel(new THREE.MeshBasicMaterial({ map: paytableTexture }), PANEL_WIDTH, PANEL_WIDTH * (440 / 1024), -2.65);

  // サイドランプとトップランプ
  const lampRows = Math.floor((7.4 - -4.0) / 0.57) + 1;
  /** 球の切れたランプと、接触の悪いランプ */
  const DEAD_LAMP = 6;
  const FLICKERING_LAMP = lampRows + 13;
  const lamps = add(
    new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.42, 0.08), new THREE.MeshBasicMaterial(), lampRows * 2),
  );
  // 当たりのときだけ光る面。ランプの裏の帯、リール窓の枠。会社の色で、足し算で重ねる
  const glowMaterial = new THREE.MeshBasicMaterial({
    color: '#000000',
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const lampTop = 7.4 + 0.3;
  const lampBottom = 7.4 - (lampRows - 1) * 0.57 - 0.3;
  for (const side of [-1, 1]) {
    const bar = add(new THREE.Mesh(new THREE.PlaneGeometry(0.62, lampTop - lampBottom), glowMaterial));
    bar.position.set(side * 4.12, (lampTop + lampBottom) / 2, CABINET.face + 0.005);
  }
  const rim = 0.2;
  for (
    const [x, y, w, h] of [
      [0, REEL_Y + WINDOW_HALF_HEIGHT + rim / 2 + 0.02, WINDOW_HALF_WIDTH * 2 + rim * 2, rim],
      [0, REEL_Y - WINDOW_HALF_HEIGHT - rim / 2 - 0.02, WINDOW_HALF_WIDTH * 2 + rim * 2, rim],
      [-WINDOW_HALF_WIDTH - rim / 2 - 0.02, REEL_Y, rim, WINDOW_HALF_HEIGHT * 2],
      [WINDOW_HALF_WIDTH + rim / 2 + 0.02, REEL_Y, rim, WINDOW_HALF_HEIGHT * 2],
    ] as const
  ) {
    const edge = add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), glowMaterial));
    // めっきの縁より手前に出す
    edge.position.set(x, y, CABINET.face + 0.14);
  }

  const matrix = new THREE.Matrix4();
  for (let index = 0; index < lampRows * 2; index++) {
    const side = index < lampRows ? -1 : 1;
    lamps.setMatrixAt(index, matrix.makeTranslation(side * 4.12, 7.4 - (index % lampRows) * 0.57, CABINET.face + 0.04));
  }
  const topLampMaterial = new THREE.MeshBasicMaterial();
  addBox(topLampMaterial, [-2.6, 2.6], [7.38, 7.68], [CABINET.face, CABINET.face + 0.12]);

  // 下皿。払い出し口から出たメダルがたまる。
  const chute = addPanel(new THREE.MeshBasicMaterial({ color: '#000000' }), 2.6, 0.34, -4.72);
  chute.position.z = CABINET.face + 0.012;
  addBox(chrome, [-1.4, 1.4], [-4.52, -4.46], [CABINET.face, CABINET.face + 0.12]);
  addBox(chrome, [-1.4, -1.3], [-4.92, -4.46], [CABINET.face, CABINET.face + 0.12]);
  addBox(chrome, [1.3, 1.4], [-4.92, -4.46], [CABINET.face, CABINET.face + 0.12]);
  // 皿の底の溝
  for (let rib = 0; rib < 15; rib++) {
    const x = -3.5 + rib * 0.5;
    addBox(dark, [x - 0.04, x + 0.04], [TRAY_FLOOR, TRAY_FLOOR + 0.025], [CABINET.face + 0.1, 1.95]);
  }
  addBox(body, [-3.7, 3.7], [TRAY_FLOOR - 0.15, TRAY_FLOOR], [CABINET.face, 2.1]);
  const trayColor = createCanvas(1024, 256);
  const trayFinish = createCanvas(1024, 256);
  drawTrayWear(trayColor, trayFinish);
  const trayFinishTexture = finishOf(trayFinish);
  const trayFloor = add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(7.4, 2.0 - CABINET.face),
      new THREE.MeshStandardMaterial({
        map: textureOf(trayColor),
        roughness: 1,
        metalness: 1,
        roughnessMap: trayFinishTexture,
        metalnessMap: trayFinishTexture,
      }),
    ),
  );
  trayFloor.rotation.x = -Math.PI / 2;
  trayFloor.position.set(0, TRAY_FLOOR + 0.002, (CABINET.face + 2.0) / 2);

  // 筐体の正面にかぶせる汚れの層。窓のところは空けて、ガラスには別の汚れを重ねる
  const grimeCanvas = createCanvas(1024, 1600);
  const grimeHeight = CABINET.top - CABINET.bottom;
  const toGrime = (x: number, y: number): readonly [number, number] => [
    ((x + CABINET.halfWidth) / (CABINET.halfWidth * 2)) * grimeCanvas.width,
    ((CABINET.top - y) / grimeHeight) * grimeCanvas.height,
  ];
  drawFrontGrime(grimeCanvas, toGrime, grimeCanvas.width / (CABINET.halfWidth * 2) / 40, [
    { left: -WINDOW_HALF_WIDTH, right: WINDOW_HALF_WIDTH, bottom: windowY[0], top: windowY[1] },
  ]);
  const grime = add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(CABINET.halfWidth * 2, grimeHeight),
      new THREE.MeshStandardMaterial({
        map: textureOf(grimeCanvas),
        transparent: true,
        depthWrite: false,
        roughness: 0.9,
        metalness: 0,
      }),
    ),
  );
  grime.position.set(0, (CABINET.top + CABINET.bottom) / 2, CABINET.face + 0.02);
  addBox(chrome, [-3.7, 3.7], [TRAY_FLOOR - 0.15, TRAY_FLOOR + 0.14], [2.0, 2.1]);
  addBox(body, [-3.8, -3.7], [TRAY_FLOOR - 0.15, TRAY_FLOOR + 0.6], [CABINET.face, 2.1]);
  addBox(body, [3.7, 3.8], [TRAY_FLOOR - 0.15, TRAY_FLOOR + 0.6], [CABINET.face, 2.1]);

  const coinMesh = add(
    new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.26, 0.26, 0.05, 24),
      new THREE.MeshStandardMaterial({ color: '#f1f2f6', metalness: 1, roughness: 0.3, emissive: '#3a3a40' }),
      COIN_COUNT,
    ),
  );
  coinMesh.frustumCulled = false;
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  const coins: Coin[] = Array.from({ length: COIN_COUNT }, (_, index) => {
    coinMesh.setMatrixAt(index, hidden);
    return {
      position: new THREE.Vector3(),
      velocity: new THREE.Vector3(),
      spin: new THREE.Vector3(),
      restHeight: 0,
      state: 'hidden',
    };
  });
  /** 下皿にあるコインの番号。落とした順。 */
  const trayCoins: number[] = [];

  // 当たりのときに、会社の色で筐体の正面と床を照らす光
  const hitLights = [-1, 1].map((side) => {
    const light = add(new THREE.PointLight('#ffffff', 0, 0, 1));
    light.position.set(side * 6, -2, 3);
    return light;
  });
  const keyLight = add(new THREE.DirectionalLight('#ffffff', 0.7));
  keyLight.position.set(-3, 8, 10);

  // 動きを減らす設定のときは、点滅をゆっくりにする
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let view: SceneView = {
    mood: 'ready',
    palette: [],
    complete: false,
    games: 0,
    hitsAt: [],
    message: '',
    found: new Set(),
    credit: 0,
    tray: 0,
  };
  /** 7セグに出しているクレジット。1枚ずつ view.credit に近づける */
  let shownCredit = 0;
  let shown = false;
  /** いまの当たりで払い出した枚数。1枚ずつ数える */
  let paidOut = 0;
  let payoutTarget = 0;
  let countTimer = 0;
  let disposed = false;
  /** 当たりになってからの秒数 */
  let hitClock = 99;
  /** 明かりが戻ってからの秒数。暗転（全社コンプリートはフリーズ）のあいだは負 */
  const litSeconds = (): number => hitClock - darkSecondsOf(view.complete);
  /** 当たりが決まって、台の明かりを落としているところ */
  const blackedOut = (): boolean => view.mood === 'hit' && !calm && litSeconds() < 0;
  /** ファンファーレの拍の強さ */
  const beatNow = (): number => beatAt(view.complete ? COMPLETE_BEATS : HIT_BEATS, litSeconds());

  const drawLedPanel = (): void => {
    drawLed(
      ledCanvas,
      blackedOut()
        ? { message: '', mood: view.mood }
        : slammed < SLAM_MESSAGE_SECONDS
        ? { message: slamMessage, mood: 'reach' }
        : view,
    );
    ledTexture.needsUpdate = true;
  };
  const drawStatusPanel = (): void => {
    drawStatus(statusCanvas, {
      credit: shownCredit,
      payout: paidOut,
      bet: view.mood === 'spinning' || view.mood === 'reach',
    });
    statusTexture.needsUpdate = true;
  };
  const drawCounterPanel = (): void => {
    const { games, hitsAt } = view;
    drawCounter(counterCanvas, {
      total: games,
      hits: hitsAt.length,
      current: games - (hitsAt.at(-1) ?? 0),
      history: hitsAt.map((at, index) => at - (hitsAt[index - 1] ?? 0)).reverse(),
    });
    counterTexture.needsUpdate = true;
  };
  const drawPaytablePanel = (): void => {
    drawPaytable(paytableCanvas, options.paytable, view.found, PAYOUT);
    peel(paytableCanvas, 61, {
      strength: 0.72,
      base: [70, 66, 58],
      // 台に手をつく手前の段がいちばんはげている
      rubbed: [{ x: 0.2, y: 1, radius: 0.16 }, { x: 0.78, y: 1, radius: 0.12 }],
    });
    age(paytableCanvas, 43, 0.9);
    paytableTexture.needsUpdate = true;
  };
  const drawAllText = (): void => {
    for (const id of REEL_IDS) {
      strips[id].draw();
      strips[id].sharp.needsUpdate = true;
      strips[id].blurred.needsUpdate = true;
    }
    drawTopPanel(topCanvas);
    peel(topCanvas, 67, {
      strength: 0.85,
      base: [214, 206, 190],
      // 拭き掃除で何度もこすられる真ん中
      rubbed: [{ x: 0.45, y: 0.55, radius: 0.2 }],
    });
    age(topCanvas, 47, 1);
    if (topMaterial.map) {
      topMaterial.map.needsUpdate = true;
    }
    drawLedPanel();
    drawStatusPanel();
    drawCounterPanel();
    drawPaytablePanel();
  };
  drawAllText();
  // フォントを読み終えたら描き直す
  const allText = [
    ...options.symbols.front,
    ...options.symbols.back,
    ...options.paytable,
    'カガツクではじまる会社全種',
  ].join('');
  void Promise.all([
    document.fonts.load(`64px ${DISPLAY_FONT}`, allText),
    document.fonts.load(`16px ${DOT_FONT}`, 'レバーオンネラエリーチハズレ'),
  ]).then(() => {
    if (!disposed) {
      drawAllText();
    }
  });

  let cameraDistance = 30;
  const resize = (): void => {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width === 0 || height === 0) {
      return;
    }
    renderer.setSize(width, height, false);
    composer.setSize(width, height);
    camera.aspect = width / height;
    const halfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const fitHeight = (SCENE.top - SCENE.bottom) / 2 + 0.2;
    const fitWidth = CABINET.halfWidth + 0.3;
    cameraDistance = Math.max(fitHeight / halfFov, fitWidth / (halfFov * camera.aspect));
    camera.updateProjectionMatrix();
  };
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);
  resize();

  const updateReel = (reel: ReelBody, delta: number, time: number): void => {
    const { motion } = reel;
    switch (motion.kind) {
      case 'idle':
        break;
      case 'spinning':
        reel.velocity = Math.min(SPIN_VELOCITY, reel.velocity + delta * 30);
        reel.angle += reel.velocity * delta;
        break;
      case 'stopping': {
        motion.elapsed += delta;
        const progress = Math.min(1, motion.elapsed / motion.duration);
        reel.angle = motion.from + (motion.to - motion.from) * easeOutBack(progress);
        if (progress >= 1) {
          reel.velocity = 0;
          reel.motion = { kind: 'idle' };
          options.onStopped(reel.id, symbolIndexAt(reel.angle, reel.count));
        }
        break;
      }
    }
    const strip = reel.motion.kind === 'spinning' && reel.velocity > SPIN_VELOCITY * 0.6 ? reel.blurred : reel.sharp;
    reel.material.map = strip;
    reel.material.emissiveMap = strip;
    // 当たりのときはバックライトを明滅させる
    if (view.mood === 'hit') {
      // 当たりのあいだは、リールの裏の光を会社の色にして、拍に合わせて強める。暗転のあいだは消す
      reel.material.emissive.copy(paletteColor(0));
      reel.material.emissiveIntensity = blackedOut()
        ? 0
        : 0.35 + 0.5 * beatNow() + 0.1 * Math.abs(Math.sin(time * (calm ? 2 : 10)));
    } else {
      reel.material.emissive.setRGB(1, 1, 1);
      reel.material.emissiveIntensity = REEL_BACKLIGHT;
    }
    // 叩かれると、止まっているリールもがたつく
    reel.mesh.rotation.x = reel.angle + Math.sin(slammed * 70) * Math.exp(-slammed * 9) * 0.035 * slamPower;

    reel.pressed += delta;
    reel.button.position.y = 0.28 - bump(reel.pressed / 0.15) * 0.1;
    reel.button.material.emissiveIntensity = reel.motion.kind === 'spinning' ? 1.5 : 0.08;
  };

  const lampColor = new THREE.Color();
  const hsl = { h: 0, s: 0, l: 0 };
  /** ランプで光らせる色。暗い色や淡い色も、色味を残したまま光って見える明るさと鮮やかさにする */
  const lampTone = (hex: string): THREE.Color => {
    const color = new THREE.Color(hex);
    color.getHSL(hsl);
    const gray = hsl.s < 0.12;
    return color.setHSL(hsl.h, gray ? hsl.s : Math.max(hsl.s, 0.85), THREE.MathUtils.clamp(hsl.l, 0.5, 0.62));
  };
  const paletteColors: THREE.Color[] = [];
  /** 当たりの色を順に返す。色がなければ虹色 */
  const paletteColor = (index: number): THREE.Color => {
    const color = paletteColors[((index % paletteColors.length) + paletteColors.length) % paletteColors.length];
    return color ? lampColor.copy(color) : lampColor.setHSL((index * 0.13) % 1, 1, 0.55);
  };
  /** 段と時刻から決まる、ばらついた 0〜1 の値（きらめき用） */
  const sparkle = (row: number, side: number, tick: number): number => {
    const x = Math.sin(row * 12.9898 + side * 78.233 + tick * 37.719) * 43758.5453;
    return x - Math.floor(x);
  };
  /**
   * 当たりのランプ。瞬間に白く強く光り、しばらくは会社の色で点けっぱなしにする。
   * そのあと明るい帯を上下に流して、ところどころ白くきらめかせる
   */
  const hitLampAt = (row: number, side: number): THREE.Color => {
    const t = litSeconds();
    const fast = view.complete ? 1.6 : 1;
    if (blackedOut()) {
      return lampColor.setRGB(0.008, 0.008, 0.008);
    }
    if (!calm && t < 0.15) {
      return lampColor.setRGB(1, 1, 1).multiplyScalar(5);
    }
    if (calm) {
      return paletteColor(Math.floor(row / 3 + t)).multiplyScalar(2);
    }
    // 全社コンプリートは、ときどき全部を白く飛ばす
    if (view.complete && t > HIT_STEADY_SECONDS && t % 0.9 < 0.07) {
      return lampColor.setRGB(1, 1, 1).multiplyScalar(5);
    }
    if (t < HIT_STEADY_SECONDS * (view.complete ? 1.4 : 1)) {
      // 色が何色かある会社は、段ごとに色を分けて点ける。ファンファーレの拍で強く光る
      return paletteColor(Math.floor(row / 4) + side).multiplyScalar(1.6 + 2.4 * beatNow());
    }
    if (sparkle(row, side, Math.floor(t * 14 * fast)) < (view.complete ? 0.14 : 0.07)) {
      return lampColor.setRGB(1, 1, 1).multiplyScalar(2.3);
    }
    // 左右で逆向きに流れる帯
    const flow = side === 0 ? row - t * 16 * fast : -row - t * 16 * fast;
    const band = ((flow % 7) + 7) % 7;
    const color = paletteColor(Math.floor(flow / 7));
    return band < 2 ? color.multiplyScalar(2.3) : color.multiplyScalar(0.9 + 0.5 * Math.sin(t * 20 + row));
  };
  /** ランプ1個の色。row は上からの段、side は左が 0、右が 1 */
  const lampAt = (row: number, time: number, side = 0): THREE.Color => {
    switch (view.mood) {
      case 'ready':
        return lampColor.setRGB(1, 0.6, 0.12).multiplyScalar(0.35 + 0.5 * (0.5 + 0.5 * Math.sin(time * 1.6)));
      case 'spinning':
        return lampColor.setRGB(0.75, 0.9, 1).multiplyScalar((row - Math.floor(time * 16)) % 6 === 0 ? 2.2 : 0.12);
      case 'reach':
        return lampColor.setRGB(1, 0.04, 0.03).multiplyScalar(0.3 + 2 * Math.abs(Math.sin(time * (calm ? 2 : 8))));
      case 'hit':
        return hitLampAt(row, side);
      case 'miss':
        return lampColor.setRGB(0.06, 0.06, 0.08);
    }
  };
  const updateLamps = (time: number): void => {
    for (let index = 0; index < lampRows * 2; index++) {
      if (index === DEAD_LAMP) {
        // 球が切れたまま。交換されずに何年も経っている
        lamps.setColorAt(index, lampColor.setRGB(0.05, 0.04, 0.035));
        continue;
      }
      const color = lampAt(index % lampRows, time, index < lampRows ? 0 : 1);
      // 叩いた瞬間、配線がゆるんで一瞬消える
      if (slammed < 0.09 + (index % 3) * 0.03) {
        color.multiplyScalar(0.05);
      }
      if (index === FLICKERING_LAMP && Math.sin(time * 23) * Math.sin(time * 3.7) > 0.35) {
        // 接触の悪いソケット。ときどき落ちる
        color.multiplyScalar(0.08);
      }
      lamps.setColorAt(index, color);
    }
    if (lamps.instanceColor) {
      lamps.instanceColor.needsUpdate = true;
    }
    topLampMaterial.color.copy(lampAt(0, time));
    if (blackedOut()) {
      backdropUniforms.uPower.value = 0;
    } else if (view.mood === 'hit') {
      // 当たりのあいだは、ホールの奥まで会社の色に染める
      const lit = litSeconds();
      backdropUniforms.uColor.value.copy(paletteColor(Math.floor(lit * 2)));
      backdropUniforms.uPower.value = (view.complete ? 0.3 : 0.18) + (calm ? 0 : 1.2 * Math.exp(-lit * 6));
    } else {
      backdropUniforms.uColor.value.copy(topLampMaterial.color);
      backdropUniforms.uPower.value = 0.035;
    }
  };

  /** 払い出し口からコインを1枚落とす */
  const dropCoin = (): void => {
    const index = coins.findIndex((coin) => coin.state === 'hidden');
    const coin = coins[index];
    if (!coin) {
      return;
    }
    coin.position.set((Math.random() - 0.5) * 2.2, -4.72, CABINET.face + 0.1);
    coin.velocity.set((Math.random() - 0.5) * 6, 0.6, 1.6 + Math.random() * 2.2);
    coin.spin.set(Math.random() * 14, Math.random() * 6, Math.random() * 14);
    coin.restHeight = 0.03 + Math.random() * 0.5;
    coin.state = 'flying';
    trayCoins.push(index);
  };
  /** 下皿から、最後に落ちたコインを1枚取る */
  const takeCoin = (): void => {
    const index = trayCoins.pop();
    const coin = index === undefined ? undefined : coins[index];
    if (index === undefined || !coin) {
      return;
    }
    coin.state = 'hidden';
    coinMesh.setMatrixAt(index, hidden);
  };
  /** 7セグの数字と下皿のコインを、1枚ずつ状態に近づける */
  const updateCounts = (delta: number): void => {
    countTimer -= delta;
    // 暗転のあいだは、数字もメダルも止めておく
    if (countTimer > 0 || blackedOut()) {
      return;
    }
    countTimer = PAYOUT_STEP;
    let changed = false;
    if (paidOut < payoutTarget) {
      paidOut += 1;
      changed = true;
    }
    if (shownCredit !== view.credit) {
      shownCredit += Math.sign(view.credit - shownCredit);
      changed = true;
    }
    // 見せられるコインの数には上限がある
    const coinTarget = Math.min(view.tray, COIN_COUNT);
    if (trayCoins.length < coinTarget) {
      dropCoin();
    } else if (trayCoins.length > coinTarget) {
      takeCoin();
    }
    if (changed) {
      drawStatusPanel();
    }
  };
  const coinRotation = new THREE.Euler();
  const coinQuaternion = new THREE.Quaternion();
  const coinScale = new THREE.Vector3(1, 1, 1);
  const updateCoins = (delta: number, time: number): void => {
    updateCounts(delta);
    coins.forEach((coin, index) => {
      if (coin.state !== 'flying') {
        return;
      }
      coin.velocity.y -= 22 * delta;
      coin.position.addScaledVector(coin.velocity, delta);
      coin.position.x = THREE.MathUtils.clamp(coin.position.x, -3.45, 3.45);
      coin.position.z = Math.min(coin.position.z, 1.78);
      if (coin.position.y <= TRAY_FLOOR + coin.restHeight) {
        coin.position.y = TRAY_FLOOR + coin.restHeight;
        coin.state = 'resting';
        coinRotation.set((Math.random() - 0.5) * 0.5, Math.random() * 6, (Math.random() - 0.5) * 0.5);
      } else {
        coinRotation.set(coin.spin.x * time, coin.spin.y * time, coin.spin.z * time);
      }
      coinMesh.setMatrixAt(index, matrix.compose(coin.position, coinQuaternion.setFromEuler(coinRotation), coinScale));
    });
    coinMesh.instanceMatrix.needsUpdate = true;
  };

  const clock = new THREE.Clock();
  let frame = 0;
  const render = (): void => {
    frame = requestAnimationFrame(render);
    const delta = Math.min(clock.getDelta(), 0.05);
    const time = clock.elapsedTime;

    for (const id of REEL_IDS) {
      updateReel(reels[id], delta, time);
    }
    updateLamps(time);
    updateCoins(delta, time);

    const wasShowingSlam = slammed < SLAM_MESSAGE_SECONDS;
    slammed += delta;
    if (wasShowingSlam && slammed >= SLAM_MESSAGE_SECONDS) {
      drawLedPanel();
    }
    leverPulled += delta;
    lever.rotation.x = bump(leverPulled / 0.35) * 0.75;
    inserted += delta;
    const needsMedals = view.credit < BET && view.mood !== 'spinning' && view.mood !== 'reach';
    slotPlateMaterial.emissiveIntensity = Math.max(
      bump(inserted / 0.3) * 1.2,
      needsMedals ? 0.6 * (0.5 + 0.5 * Math.sin(time * (calm ? 2 : 6))) : 0,
    );
    paylineMaterial.opacity = view.mood === 'spinning' || view.mood === 'reach' ? 0.75 : 0.35;
    const wasDark = blackedOut();
    hitClock += delta;
    const dark = blackedOut();
    if (wasDark !== dark) {
      drawLedPanel();
    }
    // 暗転のあいだは、当たりの光をすべて止める
    const hit = view.mood === 'hit' && !dark;
    const lit = litSeconds();
    const beat = hit ? beatNow() : 0;
    // 明かりが戻った瞬間に一度だけ、全部を強く光らせてすぐ引く
    const impact = hit && !calm ? Math.exp(-lit * (view.complete ? 4 : 6)) : 0;
    const pulse = Math.abs(Math.sin(time * (calm ? 2 : 10)));
    rowFlashMaterial.color.copy(hit ? paletteColor(Math.floor(lit * 3)) : lampColor.setRGB(1, 0.91, 0.63));
    rowFlashMaterial.opacity = hit ? 0.06 + 0.1 * pulse : 0;
    // 当たりのあいだは光のにじみを強くする。全社コンプリートはさらに強く
    bloom.strength = dark ? 0.15 : hit ? (view.complete ? 0.8 : 0.55) + 0.4 * beat + 3 * impact : 0.3;
    // 光る面と看板の裏の光。点けっぱなしのあいだは明滅させない
    const steady = lit < HIT_STEADY_SECONDS * (view.complete ? 1.4 : 1);
    const breathe = steady ? 0.8 + 0.6 * beat : 0.55 + 0.45 * pulse;
    glowMaterial.color.copy(paletteColor(steady ? 0 : Math.floor(lit * 6))).multiplyScalar(
      hit ? (view.complete ? 2.2 : 1.7) * breathe + 6 * impact : 0,
    );
    // 暗転のあいだは看板の明かりも落とす
    topMaterial.color.setScalar(dark ? 0.12 : hit ? 1 + 0.6 * breathe + 2 * impact : 1);
    hitLights.forEach((light, side) => {
      light.color.copy(paletteColor(Math.floor(lit * 4) + side));
      light.intensity = hit ? (view.complete ? 3 : 2) * (0.4 + 0.6 * (steady ? beat : pulse)) + 25 * impact : 0;
    });
    betMaterial.emissiveIntensity = view.mood === 'spinning' || view.mood === 'reach' ? 0.05 : 0.9;

    // 叩いた衝撃と、当たった瞬間の突き上げで、見ている側も揺れる
    const shake = Math.exp(-slammed * 10) * 0.22 * slamPower * (calm ? 0.2 : 1)
      + (hit && !calm ? Math.exp(-lit * 7) * (view.complete ? 0.4 : 0.25) : 0);
    camera.position.set(
      Math.sin(time * 0.3) * 0.6 + Math.sin(time * 83) * shake,
      lookAt.y + 2.4 + Math.cos(time * 67) * shake * 0.7,
      cameraDistance,
    );
    camera.lookAt(lookAt);
    composer.render(delta);
  };
  render();

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const proxies = [...pickTargets.keys()];

  return {
    spin: () => {
      leverPulled = 0;
      paidOut = 0;
      payoutTarget = 0;
      for (const id of REEL_IDS) {
        const reel = reels[id];
        if (reel.motion.kind === 'idle') {
          reel.motion = { kind: 'spinning' };
        }
      }
    },
    stop: (id) => {
      const reel = reels[id];
      if (reel.motion.kind !== 'spinning') {
        return;
      }
      reel.pressed = 0;
      const to = nextStopAngle(reel.angle, reel.count);
      // easeOutBack の出だしの速さ（距離/時間 × 4.7）を、いまの回転の速さに合わせる
      const duration = Math.max(0.16, ((to - reel.angle) * 4.7) / Math.max(reel.velocity, 1));
      reel.motion = { kind: 'stopping', from: reel.angle, to, duration, elapsed: 0 };
    },
    show: (next) => {
      const previous = view;
      view = next;
      if (next.palette !== previous.palette) {
        paletteColors.splice(0, paletteColors.length, ...next.palette.map(lampTone));
      }
      // 開いたときのクレジットは数え上げずに、そのまま出す
      if (!shown) {
        shown = true;
        shownCredit = next.credit;
      }
      // 回していない当たり（シェアされたページで見せるもの）は払い出さない
      if (next.mood === 'hit' && previous.mood !== 'hit') {
        hitClock = 0;
      }
      if (next.mood === 'hit' && previous.mood !== 'hit' && next.games > 0) {
        payoutTarget = next.complete ? PAYOUT + COMPLETE_BONUS : PAYOUT;
      }
      if (next.tray < previous.tray || next.credit > previous.credit + (next.mood === 'hit' ? PAYOUT : 0)) {
        inserted = 0;
      }
      drawLedPanel();
      drawStatusPanel();
      drawCounterPanel();
      if (next.found.size !== previous.found.size) {
        drawPaytablePanel();
      }
    },
    slam: (count) => {
      slammed = 0;
      slamPower = Math.min(2.2, 1 + count * 0.06);
      slamMessage = slamMessageOf(count);
      drawLedPanel();
      if (count > 4) {
        crackGlass(count);
      }
      // 下皿のメダルが跳ねる
      for (const index of trayCoins) {
        const coin = coins[index];
        if (!coin || coin.state !== 'resting' || Math.random() < 0.3) {
          continue;
        }
        coin.velocity.set(
          (Math.random() - 0.5) * 1.2,
          1.5 + Math.random() * 2.5 * slamPower,
          (Math.random() - 0.5) * 0.8,
        );
        coin.spin.set(Math.random() * 10, Math.random() * 4, Math.random() * 10);
        coin.state = 'flying';
      }
    },
    pick: (clientX, clientY) => {
      const rect = canvas.getBoundingClientRect();
      pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObjects(proxies, false)[0];
      return hit ? pickTargets.get(hit.object) : undefined;
    },
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          const materials: readonly THREE.Material[] = Array.isArray(object.material)
            ? object.material
            : [object.material];
          materials.forEach((material) => material.dispose());
        }
      });
      textures.forEach((texture) => texture.dispose());
      pmrem.dispose();
      composer.dispose();
      renderer.dispose();
    },
  };
};
