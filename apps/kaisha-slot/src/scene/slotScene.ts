import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

import { angleOfSymbol, nextStopAngle, symbolIndexAt } from '../domain/reel.ts';
import {
  createCanvas,
  DISPLAY_FONT,
  DOT_FONT,
  drawBlurredStrip,
  drawLed,
  drawPaytable,
  drawReelStrip,
  drawTopPanel,
  LED_PIXELS,
} from './textures.ts';

export type ReelId = 'front' | 'back';
export type Mood = 'ready' | 'spinning' | 'reach' | 'hit' | 'miss';
export type PickTarget = 'lever' | ReelId;

export type SceneView = {
  readonly mood: Mood;
  readonly games: number;
  /** ドットLEDの中央に出す文言。全角5文字まで。 */
  readonly message: string;
  /** 当てた社名の、配当表での番号 */
  readonly found: ReadonlySet<number>;
};

export type SlotSceneOptions = {
  readonly symbols: Readonly<Record<ReelId, readonly string[]>>;
  readonly paytable: readonly string[];
  readonly onStopped: (reel: ReelId, index: number) => void;
};

export type SlotScene = {
  readonly spin: () => void;
  readonly stop: (reel: ReelId) => void;
  readonly show: (view: SceneView) => void;
  /** 画面上の位置にあるレバーかストップボタンを返す */
  readonly pick: (clientX: number, clientY: number) => PickTarget | undefined;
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
const PANEL_WIDTH = 7.5;
const TRAY_FLOOR = -5.45;
const COIN_COUNT = 160;
const PAYOUT = 40;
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
  const lookAt = new THREE.Vector3(0, (CABINET.top + CABINET.bottom) / 2, 0);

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

  // 筐体。リールの窓を残して、黒い箱で囲む。
  const body = new THREE.MeshStandardMaterial({ color: '#0b0b0e', metalness: 0.55, roughness: 0.28 });
  const chrome = new THREE.MeshStandardMaterial({ color: '#eef0f6', metalness: 1, roughness: 0.1 });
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

  const reelCanvases = (id: ReelId) => {
    const sharp = createCanvas(512, 2048);
    const blurred = createCanvas(512, 2048);
    const draw = (): void => {
      drawReelStrip(sharp, options.symbols[id]);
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

    const button = add(
      new THREE.Mesh(
        buttonGeometry,
        new THREE.MeshStandardMaterial({ color: '#d4001a', emissive: '#ff1a10', roughness: 0.3, metalness: 0.1 }),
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
      angle: angleOfSymbol(0, count),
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
  const paylineMaterial = new THREE.MeshBasicMaterial({ color: '#ff2030', transparent: true, opacity: 0.5 });
  const payline = add(new THREE.Mesh(new THREE.PlaneGeometry(WINDOW_HALF_WIDTH * 2, 0.03), paylineMaterial));
  payline.position.set(0, REEL_Y, CABINET.face - 0.05);

  // レバー。根元を軸に手前へ倒れる。
  const lever = add(new THREE.Group(), deck);
  lever.position.set(-3.65, 0.15, 0.75);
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

  // 看板、ドットLED、配当表
  const topCanvas = createCanvas(1024, 300);
  const topMaterial = new THREE.MeshBasicMaterial({ map: textureOf(topCanvas) });
  addPanel(topMaterial, PANEL_WIDTH, PANEL_WIDTH * (300 / 1024), 6.05);

  const ledCanvas = createCanvas(LED_PIXELS.width, LED_PIXELS.height);
  const ledTexture = textureOf(ledCanvas);
  addPanel(
    new THREE.MeshBasicMaterial({ map: ledTexture }),
    PANEL_WIDTH,
    PANEL_WIDTH * (LED_PIXELS.height / LED_PIXELS.width),
    1.2,
  );

  const paytableCanvas = createCanvas(1024, 440);
  const paytableTexture = textureOf(paytableCanvas);
  addPanel(new THREE.MeshBasicMaterial({ map: paytableTexture }), PANEL_WIDTH, PANEL_WIDTH * (440 / 1024), -2.65);

  // サイドランプとトップランプ
  const lampRows = Math.floor((7.4 - -4.0) / 0.57) + 1;
  const lamps = add(
    new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.42, 0.08), new THREE.MeshBasicMaterial(), lampRows * 2),
  );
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
  addBox(body, [-3.7, 3.7], [TRAY_FLOOR - 0.15, TRAY_FLOOR], [CABINET.face, 2.1]);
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
  let nextCoin = 0;
  let pendingCoins = 0;
  let coinTimer = 0;

  const keyLight = add(new THREE.DirectionalLight('#ffffff', 0.7));
  keyLight.position.set(-3, 8, 10);

  // 動きを減らす設定のときは、点滅をゆっくりにする
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let view: SceneView = { mood: 'ready', games: 0, message: '', found: new Set() };
  let disposed = false;

  const drawLedPanel = (): void => {
    drawLed(ledCanvas, { ...view, found: view.found.size, total: options.paytable.length });
    ledTexture.needsUpdate = true;
  };
  const drawPaytablePanel = (): void => {
    drawPaytable(paytableCanvas, options.paytable, view.found);
    paytableTexture.needsUpdate = true;
  };
  const drawAllText = (): void => {
    for (const id of REEL_IDS) {
      strips[id].draw();
      strips[id].sharp.needsUpdate = true;
      strips[id].blurred.needsUpdate = true;
    }
    drawTopPanel(topCanvas, options.paytable.length);
    if (topMaterial.map) {
      topMaterial.map.needsUpdate = true;
    }
    drawLedPanel();
    drawPaytablePanel();
  };
  drawAllText();
  // フォントを読み終えたら描き直す
  const allText = [
    ...options.symbols.front,
    ...options.symbols.back,
    ...options.paytable,
    '社名スロットではじまる会社全種',
  ].join('');
  void Promise.all([
    document.fonts.load(`64px ${DISPLAY_FONT}`, allText),
    document.fonts.load(`16px ${DOT_FONT}`, 'レバーオンネラエリーチハズレ0123456789G/'),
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
    const fitHeight = (CABINET.top - CABINET.bottom) / 2 + 0.5;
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
    const flash = view.mood === 'hit' ? 0.3 * Math.abs(Math.sin(time * (calm ? 2 : 10))) : 0;
    reel.material.emissiveIntensity = REEL_BACKLIGHT + flash;
    reel.mesh.rotation.x = reel.angle;

    reel.pressed += delta;
    reel.button.position.y = 0.28 - bump(reel.pressed / 0.15) * 0.1;
    reel.button.material.emissiveIntensity = reel.motion.kind === 'spinning' ? 1.5 : 0.08;
  };

  const lampColor = new THREE.Color();
  /** ランプ1個の色。row は上からの段。 */
  const lampAt = (row: number, time: number): THREE.Color => {
    switch (view.mood) {
      case 'ready':
        return lampColor.setRGB(1, 0.6, 0.12).multiplyScalar(0.35 + 0.5 * (0.5 + 0.5 * Math.sin(time * 1.6)));
      case 'spinning':
        return lampColor.setRGB(0.75, 0.9, 1).multiplyScalar((row - Math.floor(time * 16)) % 6 === 0 ? 2.2 : 0.12);
      case 'reach':
        return lampColor.setRGB(1, 0.04, 0.03).multiplyScalar(0.3 + 2 * Math.abs(Math.sin(time * (calm ? 2 : 8))));
      case 'hit':
        return lampColor.setHSL((row / lampRows + time * (calm ? 0.2 : 1.2)) % 1, 1, 0.55).multiplyScalar(2);
      case 'miss':
        return lampColor.setRGB(0.06, 0.06, 0.08);
    }
  };
  const updateLamps = (time: number): void => {
    for (let index = 0; index < lampRows * 2; index++) {
      lamps.setColorAt(index, lampAt(index % lampRows, time));
    }
    if (lamps.instanceColor) {
      lamps.instanceColor.needsUpdate = true;
    }
    topLampMaterial.color.copy(lampAt(0, time));
    backdropUniforms.uColor.value.copy(topLampMaterial.color);
    backdropUniforms.uPower.value = 0.035;
  };

  const launchCoin = (): void => {
    const coin = coins[nextCoin];
    nextCoin = (nextCoin + 1) % COIN_COUNT;
    if (!coin) {
      return;
    }
    coin.position.set((Math.random() - 0.5) * 2.2, -4.72, CABINET.face + 0.1);
    coin.velocity.set((Math.random() - 0.5) * 6, 0.6, 1.6 + Math.random() * 2.2);
    coin.spin.set(Math.random() * 14, Math.random() * 6, Math.random() * 14);
    coin.restHeight = 0.03 + Math.random() * 0.5;
    coin.state = 'flying';
  };
  const coinRotation = new THREE.Euler();
  const coinQuaternion = new THREE.Quaternion();
  const coinScale = new THREE.Vector3(1, 1, 1);
  const updateCoins = (delta: number, time: number): void => {
    coinTimer -= delta;
    while (pendingCoins > 0 && coinTimer <= 0) {
      launchCoin();
      pendingCoins -= 1;
      coinTimer += 0.055;
    }
    if (pendingCoins === 0) {
      coinTimer = 0;
    }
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

    leverPulled += delta;
    lever.rotation.x = bump(leverPulled / 0.35) * 0.75;
    paylineMaterial.opacity = view.mood === 'spinning' || view.mood === 'reach' ? 0.75 : 0.35;

    camera.position.set(Math.sin(time * 0.3) * 0.6, lookAt.y + 2.4, cameraDistance);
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
      if (next.mood === 'hit' && previous.mood !== 'hit') {
        pendingCoins += PAYOUT;
      }
      drawLedPanel();
      if (next.found.size !== previous.found.size) {
        drawPaytablePanel();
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
