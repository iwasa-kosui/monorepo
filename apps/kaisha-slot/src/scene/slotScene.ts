import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

import { angleOfSymbol, nextStopAngle, symbolIndexAt } from '../domain/reel.ts';
import { createPanelTexture, createReelTextures, DISPLAY_FONT, type ReelTextures } from './textures.ts';

export type ReelId = 'front' | 'back';
export type Mood = 'ready' | 'spinning' | 'reach' | 'hit' | 'miss';

export type SlotSceneOptions = {
  readonly symbols: Readonly<Record<ReelId, readonly string[]>>;
  /** リールが止まりきったときに、止まった絵柄の番号とともに呼ばれる */
  readonly onStopped: (reel: ReelId, index: number) => void;
};

export type SlotScene = {
  readonly spin: () => void;
  readonly stop: (reel: ReelId) => void;
  readonly setMood: (mood: Mood) => void;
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
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  textures: ReelTextures;
  angle: number;
  velocity: number;
  motion: ReelMotion;
};

type Coin = {
  readonly position: THREE.Vector3;
  readonly velocity: THREE.Vector3;
  readonly spin: THREE.Vector3;
  life: number;
};

const REEL_IDS = ['front', 'back'] as const satisfies readonly ReelId[];
const REEL_X = { front: -1.78, back: 1.78 } as const satisfies Record<ReelId, number>;
const REEL_WIDTH = 3.3;
const REEL_RADIUS = 2.05;
const SPIN_VELOCITY = 4.6;
const WINDOW_HALF_HEIGHT = 1.4;
const CABINET = { halfWidth: 4.4, top: 4.7, bottom: -3.3 } as const;
const COIN_COUNT = 260;

const PANEL_STYLES = {
  ready: { text: 'レバーを引け', colors: ['#fff7b0', '#ffd21f', '#ff8a00'], background: ['#3a0008', '#12000a'] },
  spinning: { text: '狙え！', colors: ['#e8fbff', '#52d8ff', '#0a6bff'], background: ['#001a3d', '#00050f'] },
  reach: { text: 'リーチ！', colors: ['#fff0f0', '#ff3b3b', '#b00000'], background: ['#4a0000', '#140000'] },
  hit: { text: '大当たり！！', colors: ['#ffffff', '#fff04a', '#ff5a00'], background: ['#b0002a', '#3d0050'] },
  miss: { text: 'ざんねん…', colors: ['#e6e9ff', '#9aa3d8', '#4b5296'], background: ['#10122b', '#05060f'] },
} as const satisfies Record<Mood, Parameters<typeof createPanelTexture>[2]>;

const BACKDROP_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const BACKDROP_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  uniform float uTime;
  uniform float uPower;
  uniform float uRainbow;

  vec3 hsv(float h, float s, float v) {
    vec3 k = abs(fract(h + vec3(0.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0) - 1.0;
    return v * mix(vec3(1.0), clamp(k, 0.0, 1.0), s);
  }

  void main() {
    vec2 p = vUv - 0.5;
    float radius = length(p);
    float angle = atan(p.y, p.x);
    float rays = pow(abs(sin(angle * 9.0 + uTime * (0.4 + uPower))), 6.0);
    float rings = 0.5 + 0.5 * sin(radius * 60.0 - uTime * (2.0 + 6.0 * uPower));
    vec3 warm = mix(vec3(0.35, 0.0, 0.05), vec3(1.0, 0.62, 0.08), rays);
    vec3 rainbow = hsv(angle / 6.2832 + uTime * 0.25 + radius, 0.85, 1.0) * (0.4 + rays);
    vec3 color = mix(warm, rainbow, uRainbow);
    float glow = smoothstep(0.75, 0.0, radius);
    color *= glow * (0.12 + uPower * 0.55) * (0.75 + 0.25 * rings);
    gl_FragColor = vec4(color, 1.0);
  }
`;

/** リールの上下を暗くして、円筒の奥行きを出す */
const GLASS_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    float edge = pow(abs(vUv.y - 0.5) * 2.0, 2.2);
    gl_FragColor = vec4(0.0, 0.0, 0.0, edge * 0.8);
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

/** 筐体のふちに沿って電球を並べる位置 */
const bulbPositions = (): readonly THREE.Vector3[] => {
  const inset = 0.3;
  const left = -CABINET.halfWidth + inset;
  const right = CABINET.halfWidth - inset;
  const top = CABINET.top - inset;
  const bottom = CABINET.bottom + inset;
  const corners = [
    new THREE.Vector3(left, bottom, 0.68),
    new THREE.Vector3(left, top, 0.68),
    new THREE.Vector3(right, top, 0.68),
    new THREE.Vector3(right, bottom, 0.68),
  ];
  return corners.flatMap((corner, index) => {
    const next = corners[(index + 1) % corners.length] ?? corner;
    const count = Math.round(corner.distanceTo(next) / 0.52);
    return Array.from({ length: count }, (_, step) => corner.clone().lerp(next, step / count));
  });
};

const easeOutBack = (t: number): number => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
};

const disposeObject = (root: THREE.Object3D): void => {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) {
      return;
    }
    object.geometry.dispose();
    const materials: readonly THREE.Material[] = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      material.dispose();
    }
  });
};

export const createSlotScene = (canvas: HTMLCanvasElement, options: SlotSceneOptions): SlotScene => {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#050005');
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = environment;
  scene.environmentIntensity = 0.4;

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  const lookAt = new THREE.Vector3(0, (CABINET.top + CABINET.bottom) / 2, 0);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.3, 0.4, 1.15);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const textures: THREE.Texture[] = [environment];
  const track = <T extends THREE.Texture>(texture: T): T => {
    textures.push(texture);
    return texture;
  };

  // 背景
  const uniforms = { uTime: { value: 0 }, uPower: { value: 0.2 }, uRainbow: { value: 0 } };
  const backdropMaterial = new THREE.ShaderMaterial({
    vertexShader: BACKDROP_VERTEX,
    fragmentShader: BACKDROP_FRAGMENT,
    uniforms,
    toneMapped: false,
  });
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), backdropMaterial);
  backdrop.position.set(0, lookAt.y, -8);
  scene.add(backdrop);

  // リール
  const reelGeometry = createReelGeometry();
  const createReel = (id: ReelId): ReelBody => {
    const symbols = options.symbols[id];
    const reelTextures = createReelTextures(symbols);
    const material = new THREE.MeshStandardMaterial({
      map: reelTextures.sharp,
      emissiveMap: reelTextures.sharp,
      emissive: new THREE.Color('#ffffff'),
      color: new THREE.Color('#e6e6e6'),
      emissiveIntensity: 0.3,
      roughness: 0.7,
      metalness: 0,
    });
    const mesh = new THREE.Mesh(reelGeometry, material);
    mesh.position.set(REEL_X[id], 0, -REEL_RADIUS + 0.05);
    scene.add(mesh);
    return {
      id,
      count: symbols.length,
      mesh,
      textures: reelTextures,
      angle: angleOfSymbol(0, symbols.length),
      velocity: 0,
      motion: { kind: 'idle' },
    };
  };
  const reels = { front: createReel('front'), back: createReel('back') } satisfies Record<ReelId, ReelBody>;

  // 筐体
  const lacquer = new THREE.MeshStandardMaterial({ color: '#b00014', metalness: 0.45, roughness: 0.3 });
  const gold = new THREE.MeshStandardMaterial({ color: '#ffc531', metalness: 1, roughness: 0.16 });
  const chrome = new THREE.MeshStandardMaterial({ color: '#f4f6ff', metalness: 1, roughness: 0.08 });
  const addBox = (
    material: THREE.Material,
    [left, right]: readonly [number, number],
    [bottom, top]: readonly [number, number],
    depth: number,
    z: number,
  ): void => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(right - left, top - bottom, depth), material);
    mesh.position.set((left + right) / 2, (bottom + top) / 2, z);
    scene.add(mesh);
  };
  const windowHalfWidth = REEL_X.back + REEL_WIDTH / 2 + 0.08;
  addBox(lacquer, [-CABINET.halfWidth, CABINET.halfWidth], [WINDOW_HALF_HEIGHT, CABINET.top], 0.7, 0.3);
  addBox(lacquer, [-CABINET.halfWidth, CABINET.halfWidth], [CABINET.bottom, -WINDOW_HALF_HEIGHT], 0.7, 0.3);
  addBox(lacquer, [-CABINET.halfWidth, -windowHalfWidth], [-WINDOW_HALF_HEIGHT, WINDOW_HALF_HEIGHT], 0.7, 0.3);
  addBox(lacquer, [windowHalfWidth, CABINET.halfWidth], [-WINDOW_HALF_HEIGHT, WINDOW_HALF_HEIGHT], 0.7, 0.3);
  addBox(chrome, [-0.13, 0.13], [-WINDOW_HALF_HEIGHT, WINDOW_HALF_HEIGHT], 0.5, 0.3);
  // 窓のふちの金の枠
  addBox(
    gold,
    [-windowHalfWidth - 0.14, windowHalfWidth + 0.14],
    [WINDOW_HALF_HEIGHT, WINDOW_HALF_HEIGHT + 0.14],
    0.8,
    0.32,
  );
  addBox(
    gold,
    [-windowHalfWidth - 0.14, windowHalfWidth + 0.14],
    [-WINDOW_HALF_HEIGHT - 0.14, -WINDOW_HALF_HEIGHT],
    0.8,
    0.32,
  );
  addBox(gold, [-windowHalfWidth - 0.14, -windowHalfWidth], [-WINDOW_HALF_HEIGHT, WINDOW_HALF_HEIGHT], 0.8, 0.32);
  addBox(gold, [windowHalfWidth, windowHalfWidth + 0.14], [-WINDOW_HALF_HEIGHT, WINDOW_HALF_HEIGHT], 0.8, 0.32);
  // 筐体の外枠
  addBox(gold, [-CABINET.halfWidth - 0.12, CABINET.halfWidth + 0.12], [CABINET.top, CABINET.top + 0.12], 0.9, 0.3);
  addBox(
    gold,
    [-CABINET.halfWidth - 0.12, CABINET.halfWidth + 0.12],
    [CABINET.bottom - 0.12, CABINET.bottom],
    0.9,
    0.3,
  );
  addBox(gold, [-CABINET.halfWidth - 0.12, -CABINET.halfWidth], [CABINET.bottom, CABINET.top], 0.9, 0.3);
  addBox(gold, [CABINET.halfWidth, CABINET.halfWidth + 0.12], [CABINET.bottom, CABINET.top], 0.9, 0.3);

  // 当たりの線
  const paylineMaterial = new THREE.MeshBasicMaterial({
    color: '#ff2030',
    transparent: true,
    opacity: 0.55,
    toneMapped: false,
  });
  const payline = new THREE.Mesh(new THREE.PlaneGeometry(windowHalfWidth * 2, 0.035), paylineMaterial);
  payline.position.set(0, 0, 0.2);
  scene.add(payline);

  // 窓のガラスの映り込み
  const glassMaterial = new THREE.ShaderMaterial({
    vertexShader: BACKDROP_VERTEX,
    fragmentShader: GLASS_FRAGMENT,
    transparent: true,
    depthWrite: false,
  });
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(windowHalfWidth * 2, WINDOW_HALF_HEIGHT * 2), glassMaterial);
  glass.position.set(0, 0, 0.5);
  scene.add(glass);

  // 看板と下のパネル
  const marqueeStyle = {
    text: '社名スロット',
    colors: ['#fffbd0', '#ffd21f', '#ff7a00'],
    background: ['#6a0016', '#1a0010'],
  } as const;
  const marqueeMaterial = new THREE.MeshBasicMaterial({
    map: track(createPanelTexture(1024, 320, marqueeStyle)),
    toneMapped: false,
  });
  const marquee = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 2.3), marqueeMaterial);
  marquee.position.set(0, 3.0, 0.66);
  scene.add(marquee);

  const createMoodTextures = (): Record<Mood, THREE.CanvasTexture> => ({
    ready: createPanelTexture(1024, 180, PANEL_STYLES.ready),
    spinning: createPanelTexture(1024, 180, PANEL_STYLES.spinning),
    reach: createPanelTexture(1024, 180, PANEL_STYLES.reach),
    hit: createPanelTexture(1024, 180, PANEL_STYLES.hit),
    miss: createPanelTexture(1024, 180, PANEL_STYLES.miss),
  });
  let moodTextures = createMoodTextures();
  const panelMaterial = new THREE.MeshBasicMaterial({ map: moodTextures.ready, toneMapped: false });
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 1.3), panelMaterial);
  panel.position.set(0, -2.32, 0.66);
  scene.add(panel);

  // 電球
  const bulbPoints = bulbPositions();
  const bulbs = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.13, 16, 12),
    new THREE.MeshBasicMaterial({ toneMapped: false }),
    bulbPoints.length,
  );
  const matrix = new THREE.Matrix4();
  bulbPoints.forEach((point, index) => {
    bulbs.setMatrixAt(index, matrix.makeTranslation(point.x, point.y, point.z));
  });
  scene.add(bulbs);

  // コイン
  const coinMesh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.24, 0.24, 0.05, 20),
    new THREE.MeshStandardMaterial({
      color: '#ffcc33',
      metalness: 1,
      roughness: 0.2,
      emissive: '#ff9a00',
      emissiveIntensity: 0.5,
    }),
    COIN_COUNT,
  );
  coinMesh.frustumCulled = false;
  const coins: Coin[] = Array.from({ length: COIN_COUNT }, () => ({
    position: new THREE.Vector3(),
    velocity: new THREE.Vector3(),
    spin: new THREE.Vector3(),
    life: 0,
  }));
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  coins.forEach((_, index) => coinMesh.setMatrixAt(index, hidden));
  scene.add(coinMesh);

  // 色つきの照明
  const spotLeft = new THREE.PointLight('#ff3060', 6, 20);
  spotLeft.position.set(-5, 3, 5);
  const spotRight = new THREE.PointLight('#30a0ff', 6, 20);
  spotRight.position.set(5, -2, 5);
  scene.add(spotLeft, spotRight);

  // 動きを減らす設定のときは、点滅・画面の揺れ・強い光をやめる
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let mood: Mood = 'ready';
  let moodTime = 0;
  let flash = 0;
  let power = 0.2;
  let rainbow = 0;
  let disposed = false;

  // フォントを読み終えたら、文字の入ったテクスチャを描き直す
  const allText = [
    ...options.symbols.front,
    ...options.symbols.back,
    marqueeStyle.text,
    ...Object.values(PANEL_STYLES).map((style) => style.text),
  ].join('');
  void document.fonts.load(`64px ${DISPLAY_FONT}`, allText).then(() => {
    if (disposed) {
      return;
    }
    for (const id of REEL_IDS) {
      const reel = reels[id];
      const old = reel.textures;
      reel.textures = createReelTextures(options.symbols[id]);
      old.sharp.dispose();
      old.blurred.dispose();
    }
    marqueeMaterial.map?.dispose();
    marqueeMaterial.map = createPanelTexture(1024, 320, marqueeStyle);
    const oldMoodTextures = moodTextures;
    moodTextures = createMoodTextures();
    panelMaterial.map = moodTextures[mood];
    for (const texture of Object.values(oldMoodTextures)) {
      texture.dispose();
    }
  });

  let cameraDistance = 20;
  const resize = (): void => {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width === 0 || height === 0) {
      return;
    }
    renderer.setSize(width, height, false);
    composer.setSize(width, height);
    camera.aspect = width / height;
    const halfFov = THREE.MathUtils.degToRad(camera.fov / 2);
    const fitHeight = (CABINET.top - CABINET.bottom) / 2 + 0.7;
    const fitWidth = CABINET.halfWidth + 0.6;
    cameraDistance = Math.max(fitHeight / Math.tan(halfFov), fitWidth / (Math.tan(halfFov) * camera.aspect));
    camera.updateProjectionMatrix();
  };
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);
  resize();

  const updateReel = (reel: ReelBody, delta: number): void => {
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
    const texture = reel.motion.kind === 'spinning' && reel.velocity > SPIN_VELOCITY * 0.6
      ? reel.textures.blurred
      : reel.textures.sharp;
    reel.mesh.material.map = texture;
    reel.mesh.material.emissiveMap = texture;
    reel.mesh.rotation.x = reel.angle;
  };

  const bulbColor = new THREE.Color();
  const updateBulbs = (time: number): void => {
    const total = bulbPoints.length;
    for (let index = 0; index < total; index++) {
      switch (mood) {
        case 'ready': {
          const on = (index + Math.floor(time * 5)) % 3 === 0;
          bulbColor.setRGB(1, 0.72, 0.2).multiplyScalar(on ? 2.2 : 0.2);
          break;
        }
        case 'spinning': {
          const on = (index + Math.floor(time * 18)) % 4 < 2;
          bulbColor.setHSL(index % 2 === 0 ? 0.12 : 0.55, 1, 0.6).multiplyScalar(on ? 2.4 : 0.15);
          break;
        }
        case 'reach':
          bulbColor.setRGB(1, 0.05, 0.05).multiplyScalar(
            0.25 + 2.6 * Math.abs(Math.sin(time * 9 + (index % 2) * 1.57)),
          );
          break;
        case 'hit': {
          const strobe = calm || Math.sin(time * 30 + index) > -0.3 ? 2.8 : 0.5;
          bulbColor.setHSL((index / total + time * 1.4) % 1, 1, 0.55).multiplyScalar(strobe);
          break;
        }
        case 'miss':
          bulbColor.setRGB(0.25, 0.3, 0.9).multiplyScalar(0.35 + 0.15 * Math.sin(time * 2 + index * 0.4));
          break;
      }
      bulbs.setColorAt(index, bulbColor);
    }
    if (bulbs.instanceColor) {
      bulbs.instanceColor.needsUpdate = true;
    }
  };

  const coinRotation = new THREE.Euler();
  const coinQuaternion = new THREE.Quaternion();
  const coinScale = new THREE.Vector3(1, 1, 1);
  const updateCoins = (delta: number): void => {
    coins.forEach((coin, index) => {
      if (coin.life <= 0) {
        return;
      }
      coin.life -= delta;
      coin.velocity.y -= 16 * delta;
      coin.position.addScaledVector(coin.velocity, delta);
      if (coin.life <= 0 || coin.position.y < -9) {
        coin.life = 0;
        coinMesh.setMatrixAt(index, hidden);
        return;
      }
      coinRotation.set(coin.spin.x * coin.life, coin.spin.y * coin.life, coin.spin.z * coin.life);
      coinMesh.setMatrixAt(index, matrix.compose(coin.position, coinQuaternion.setFromEuler(coinRotation), coinScale));
    });
    coinMesh.instanceMatrix.needsUpdate = true;
  };

  const burstCoins = (): void => {
    for (const coin of coins) {
      const side = Math.random() < 0.5 ? -1 : 1;
      coin.position.set(side * (2 + Math.random() * 3), -5.5 - Math.random() * 2, 1.2 + Math.random() * 2.5);
      coin.velocity.set(-side * Math.random() * 4.5, 13 + Math.random() * 9, (Math.random() - 0.5) * 2);
      coin.spin.set(Math.random() * 12, Math.random() * 12, Math.random() * 12);
      coin.life = 2.5 + Math.random() * 2.5;
    }
  };

  const clock = new THREE.Clock();
  let frame = 0;
  const render = (): void => {
    frame = requestAnimationFrame(render);
    const delta = Math.min(clock.getDelta(), 0.05);
    const time = clock.elapsedTime;
    moodTime += delta;

    for (const id of REEL_IDS) {
      updateReel(reels[id], delta);
    }
    updateBulbs(time);
    updateCoins(delta);

    const hit = mood === 'hit';
    const targetPower = { ready: 0.2, spinning: 0.45, reach: 0.7, hit: 1, miss: 0.08 }[mood];
    power += (targetPower - power) * Math.min(1, delta * 5);
    rainbow += ((hit ? 1 : 0) - rainbow) * Math.min(1, delta * 5);
    flash = Math.max(0, flash - delta * 1.6);
    uniforms.uTime.value = time;
    uniforms.uPower.value = power;
    uniforms.uRainbow.value = rainbow;

    const pulse = 0.5 + 0.5 * Math.sin(time * (hit && !calm ? 22 : 3));
    marqueeMaterial.color.setScalar(hit ? 0.9 + pulse * 0.7 : 0.8 + pulse * 0.2);
    panelMaterial.color.setScalar(hit || mood === 'reach' ? 0.8 + pulse * 0.7 : 0.85);
    paylineMaterial.opacity = mood === 'spinning' || mood === 'reach' ? 0.5 + 0.4 * pulse : 0.35;
    for (const id of REEL_IDS) {
      reels[id].mesh.material.emissiveIntensity = hit ? 0.45 + 0.5 * Math.abs(Math.sin(time * (calm ? 2 : 12))) : 0.3;
    }
    spotLeft.color.setHSL((time * 0.1) % 1, 1, 0.55);
    spotRight.color.setHSL((time * 0.1 + 0.5) % 1, 1, 0.55);
    spotLeft.position.x = -5 + Math.sin(time * 1.3) * 3;
    spotRight.position.x = 5 + Math.cos(time * 1.1) * 3;

    renderer.toneMappingExposure = 0.9 + flash * 1.2;
    bloom.strength = 0.4 + power * 0.35 + flash * 0.6;

    const shake = hit && !calm ? Math.max(0, 1 - moodTime / 1.2) * 0.12 : 0;
    camera.position.set(
      Math.sin(time * 0.5) * 0.5 + (Math.random() - 0.5) * shake,
      lookAt.y + Math.sin(time * 0.37) * 0.25 + (Math.random() - 0.5) * shake,
      cameraDistance,
    );
    camera.lookAt(lookAt);

    composer.render(delta);
  };
  render();

  return {
    spin: () => {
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
      const to = nextStopAngle(reel.angle, reel.count);
      // easeOutBack の出だしの速さ（距離/時間 × 4.7）を、いまの回転の速さに合わせる
      const duration = Math.max(0.16, ((to - reel.angle) * 4.7) / Math.max(reel.velocity, 1));
      reel.motion = { kind: 'stopping', from: reel.angle, to, duration, elapsed: 0 };
    },
    setMood: (next) => {
      if (next === mood) {
        return;
      }
      mood = next;
      moodTime = 0;
      panelMaterial.map = moodTextures[next];
      if (next === 'hit') {
        flash = calm ? 0 : 1;
        burstCoins();
      }
    },
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      disposeObject(scene);
      for (const texture of [...textures, ...Object.values(moodTextures)]) {
        texture.dispose();
      }
      marqueeMaterial.map?.dispose();
      for (const id of REEL_IDS) {
        reels[id].textures.sharp.dispose();
        reels[id].textures.blurred.dispose();
      }
      pmrem.dispose();
      composer.dispose();
      renderer.dispose();
    },
  };
};
