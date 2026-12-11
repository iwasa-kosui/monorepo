/**
 * 当たりの BGM。場末のスピーカーのファンファーレからせり上がり、澄んだエレクトロに抜ける。
 *
 * 作り方の方針は、中田ヤスタカ（capsule、Perfume）が語ってきた作り方を手がかりにしている。
 * 曲そのものを真似るのではなく、考え方を借りる。
 * - 展開はドラムのフィルや、せり上がる雑音で作らない。前の音を切り刻んで繰り返し、半拍の無音を挟む
 * - 声は鍵盤のように弾く。ピッチを音程に貼りつけるのは補正のためではなく、声をトラックに馴染ませるため
 * - 「デジタルがデジタルだと分かった頃のデジタル」の手触りを、今の澄んだ音で鳴らす（FM 合成の鐘やエレピ）
 * - 交差するシンセのメロディ。3つ刻みのフレーズを4拍子に重ね、小節の線をまたいで回す
 * - インストのパートを、サビのように作る
 */
import { pitch, type Synth, type Tone } from './synth.ts';

/** 後半を鳴らす舞台。系統ごとに音の通り道が違う */
export type Stage = {
  /** 場末のスピーカー */
  readonly shabby: Synth;
  /** 澄んで、左右に広い音 */
  readonly clean: Synth;
  /** キックのたびに沈む音。シンセの和音とベースを通す */
  readonly pumped: Synth;
  /** at で pumped を沈め、beat のうちに戻す */
  readonly duck: (at: number, beat: number) => void;
  /** at から length のあいだ、澄んだ音を全部止める */
  readonly silence: (at: number, length: number) => void;
};

/** 130BPM の4分音符 */
const BEAT = 60 / 130;
const SIXTEENTH = BEAT / 4;
const BAR = BEAT * 4;

/** コード。根音と、鳴らす音（C4 を 0 とした半音） */
type Chord = { readonly root: number; readonly tones: readonly number[] };

/**
 * 王道進行（IV - V - iii - vi）に、渋谷系のラウンジのような7度と9度を足す。
 * 懐かしさのある進行を、硬い音色で近未来に鳴らす
 */
const PROGRESSION: readonly Chord[] = [
  { root: 5, tones: [9, 12, 16, 19] }, // FM7(9)
  { root: 7, tones: [11, 14, 16, 21] }, // G6(9)
  { root: 4, tones: [7, 11, 14, 19] }, // Em7
  { root: 9, tones: [12, 16, 19, 23] }, // Am9
];

/** サビになるインストの主旋律。[16分の位置, 16分いくつ分, 音の高さ] を4小節分 */
const HOOK: readonly (readonly (readonly [number, number, number])[])[] = [
  [[0, 2, 16], [2, 2, 19], [4, 3, 21], [7, 1, 19], [8, 2, 16], [10, 2, 14], [12, 4, 12]],
  [[0, 2, 14], [2, 2, 16], [4, 4, 19], [8, 2, 17], [10, 2, 16], [12, 4, 14]],
  [[0, 2, 16], [2, 2, 19], [4, 3, 23], [7, 1, 21], [8, 2, 19], [10, 2, 16], [12, 2, 14], [14, 2, 16]],
  [[0, 4, 24], [4, 2, 23], [6, 2, 21], [8, 4, 19], [12, 4, 16]],
];

/** 母音の共鳴。ア、イ、ウ、オ */
const VOWELS = {
  a: [[800, 1], [1150, 0.6], [2900, 0.25]],
  i: [[300, 1], [2300, 0.5], [3000, 0.3]],
  u: [[325, 1], [700, 0.4], [2530, 0.12]],
  o: [[450, 1], [800, 0.5], [2830, 0.15]],
} as const satisfies Record<string, readonly (readonly [number, number])[]>;
type Vowel = keyof typeof VOWELS;

/**
 * 声。のこぎり波と矩形波を母音の共鳴に通す。
 * 出だしの一瞬だけ下から入り、すぐに音程へ貼りつく。ハスキーな声がシンセに溶ける
 */
const voice = (s: Synth, semitones: number, at: number, length: number, gain: number, vowel: Vowel, pan = 0) => {
  const frequency = pitch(semitones);
  s.tone({
    frequency: frequency * 0.97,
    to: frequency,
    at,
    length: Math.min(length, 0.03),
    wave: 'sawtooth',
    gain,
    voices: 2,
    spread: 6,
    formants: VOWELS[vowel],
    pan,
    wet: 0.25,
  });
  s.tone({
    frequency,
    at: at + 0.02,
    length: Math.max(length - 0.02, 0.02),
    wave: 'sawtooth',
    gain,
    attack: 0.006,
    voices: 2,
    spread: 6,
    formants: VOWELS[vowel],
    pan,
    wet: 0.25,
  });
  s.tone({ frequency, at, length, wave: 'square', gain: gain * 0.12, cutoff: 2400, pan });
};

/** FM の鐘。整数倍でない比で揺らし、硬く澄んだ金属の音にする */
const bell = (s: Synth, semitones: number, at: number, gain: number, pan = 0) =>
  s.tone({
    frequency: pitch(semitones),
    at,
    length: 0.7,
    wave: 'sine',
    gain,
    fm: { ratio: 3.5, index: 2.4, decay: 0.35 },
    pan,
    wet: 0.35,
  });

/** FM のエレピ。叩いた瞬間だけきらめき、丸く残る */
const electricPiano = (s: Synth, semitones: number, at: number, length: number, gain: number) =>
  s.tone({
    frequency: pitch(semitones),
    at,
    length,
    wave: 'sine',
    gain,
    fm: { ratio: 1, index: 1.6, decay: 0.12 },
    wet: 0.3,
  });

/** 7本ずらして左右いっぱいに広げた、のこぎり波の和音 */
const supersaw = (s: Synth, semitones: number, at: number, length: number, gain: number, more: Partial<Tone> = {}) =>
  s.tone({
    frequency: pitch(semitones),
    at,
    length,
    wave: 'sawtooth',
    gain,
    attack: 0.01,
    voices: 7,
    spread: 22,
    width: 1,
    cutoff: 5200,
    wet: 0.3,
    ...more,
  });

/** 弾いた瞬間だけフィルタが開いて、すぐ閉じる和音 */
const pluck = (s: Synth, semitones: number, at: number, gain: number) =>
  s.tone({
    frequency: pitch(semitones),
    at,
    length: 0.16,
    wave: 'sawtooth',
    gain,
    voices: 3,
    spread: 14,
    width: 0.7,
    cutoff: 500,
    bright: 7000,
    attack: 0.002,
    wet: 0.25,
  });

/** 胸に来るキック。高いところから一気に落とし、頭にクリックを付ける */
const kick = (s: Synth, at: number, gain = 0.9) => {
  s.tone({ frequency: 190, to: 46, at, length: 0.26, wave: 'sine', gain });
  s.noise({ at, length: 0.006, gain: gain * 0.6, filter: 'highpass', frequency: 3000 });
};

const clap = (s: Synth, at: number, gain = 0.22) => {
  for (const [i, offset] of [0, 0.009, 0.019].entries()) {
    s.noise({
      at: at + offset,
      length: i === 2 ? 0.16 : 0.015,
      gain,
      filter: 'bandpass',
      frequency: 1500,
      q: 1.4,
      wet: 0.35,
    });
  }
  s.noise({ at, length: 0.1, gain: gain * 0.6, filter: 'highpass', frequency: 3500 });
};

const hat = (s: Synth, at: number, gain: number, length: number, pan = 0) =>
  s.noise({ at, length, gain, filter: 'highpass', frequency: 8000, pan });

/**
 * 声を切り刻む。同じ音を、16分、32分、64分と細かくしながら鳴らし直す。
 * 音程は上げない。せり上げるのではなく、編集で切ったように同じ音を繰り返す
 */
const stutter = (s: Synth, semitones: number, at: number, length: number, vowel: Vowel, gain = 0.08) => {
  const stages = [SIXTEENTH, SIXTEENTH / 2, SIXTEENTH / 4];
  let t = 0;
  while (t < length - 0.005) {
    const stage = Math.min(stages.length - 1, Math.floor((t / length) * stages.length));
    const gap = stages[stage] ?? SIXTEENTH;
    voice(s, semitones, at + t, gap * 0.9, gain, vowel);
    t += gap;
  }
};

/** ビルドアップの長さ。場末のスピーカーのうなりを、ここまで鳴らす */
/** 切り刻んだ音が鳴っている長さ。そのあと半拍だけ無音にして、ドロップに入る */
export const CUT_UP_SECONDS = BAR - BEAT / 2;

/** 前の音の一切れを、at から length だけ鳴らす */
export type Slice = (s: Synth, at: number, length: number) => void;

/**
 * ドロップの前の1小節。せり上がる雑音も、上がっていく音程も、強まるキックも使わない。
 * 直前に伸ばしていた音を、8分、16分、32分と細かく切り刻んで繰り返し、
 * 唐突に半拍の無音を置いて、ドロップに切り替える。返り値はドロップの頭の時刻
 */
const cutUp = (stage: Stage, at: number, slice: Slice): number => {
  const pieces = [2, 2, 2, 2, 1, 1, 1, 1, 0.5, 0.5, 0.5, 0.5];
  let t = 0;
  for (const piece of pieces) {
    const length = piece * SIXTEENTH;
    slice(stage.shabby, at + t, length * 0.9);
    t += length;
  }
  return at + BAR;
};

/**
 * ドロップ。16小節のインストのサビ。前半は声が主旋律を弾き、後半はシンセの主旋律に声が応える。
 * 3つ刻みの鐘が小節をまたいで回り、4小節ごとに声の切り刻みで、8小節目は半拍の無音で展開する
 */
const drop = (stage: Stage, at: number, key: number): number => {
  const { clean, pumped } = stage;
  const bars = 16;
  for (let index = 0; index < bars; index++) {
    const barAt = at + index * BAR;
    const chord = PROGRESSION[index % PROGRESSION.length] ?? { root: 0, tones: [] };
    const hook = HOOK[index % HOOK.length] ?? [];
    const secondHalf = index >= 8;
    const turn = index % 4 === 3;
    const beforeBreak = index === 7;
    /** 小節の最後の拍を、切り刻みや無音に使うか */
    const lastBeatFree = turn;
    const beats = lastBeatFree ? 3 : 4;

    // 和音とベース。キックのたびに沈む
    for (const tone of chord.tones) {
      supersaw(pumped, key + tone, barAt, BAR, 0.024);
    }
    for (let beat = 0; beat < 4; beat++) {
      const beatAt = barAt + beat * BEAT;
      if (beat < beats) {
        stage.duck(beatAt, BEAT);
        kick(clean, beatAt);
        // ベースは表で低く支え、裏でオクターブ上を弾ませる
        pumped.tone({
          frequency: pitch(key + chord.root - 24),
          at: beatAt,
          length: BEAT * 0.9,
          wave: 'sine',
          gain: 0.3,
        });
        clean.tone({
          frequency: pitch(key + chord.root - 12),
          at: beatAt + BEAT / 2,
          length: BEAT * 0.4,
          wave: 'sawtooth',
          gain: 0.12,
          cutoff: 250,
          bright: 2400,
          fm: { ratio: 1, index: 0.8, decay: 0.08 },
        });
        hat(clean, beatAt + BEAT / 2, 0.08, 0.1);
        if (beat % 2 === 1) {
          clap(clean, beatAt);
        }
        for (let i = 0; i < 4; i++) {
          hat(clean, beatAt + i * SIXTEENTH, i % 2 === 0 ? 0.02 : 0.035, 0.03, i % 2 === 0 ? -0.4 : 0.4);
        }
      }
    }
    // 裏で刻む和音。エレピとプラックを交互に置く
    for (const step of [2, 6, 7, 10]) {
      if (step / 4 < beats) {
        for (const tone of chord.tones.slice(0, 3)) {
          pluck(clean, key + tone, barAt + step * SIXTEENTH, 0.022);
          electricPiano(clean, key + tone - 12, barAt + step * SIXTEENTH, 0.3, 0.03);
        }
      }
    }
    // 3つ刻みの鐘。16分3つごとに和音の3音を回し、4拍子の線をまたいでいく
    for (let step = 0; step < 16; step++) {
      const global = index * 16 + step;
      if (global % 3 === 0 && step / 4 < beats) {
        const tone = chord.tones[(global / 3) % 3] ?? 12;
        bell(clean, key + tone + 12, barAt + step * SIXTEENTH, 0.05, ((global / 3) % 2) * 1.2 - 0.6);
      }
    }
    // 主旋律
    for (const [position, length, tone] of hook) {
      if (position / 4 >= beats) {
        continue;
      }
      const noteAt = barAt + position * SIXTEENTH;
      const noteLength = Math.min(length, beats * 4 - position) * SIXTEENTH * 0.92;
      if (secondHalf) {
        // シンセの主旋律。矩形波とのこぎり波を重ね、付点8分で左右に返す
        for (const [delay, level, pan] of [[0, 1, 0], [3, 0.35, -0.6], [6, 0.18, 0.6]] as const) {
          clean.tone({
            frequency: pitch(key + tone),
            at: noteAt + delay * SIXTEENTH,
            length: noteLength,
            wave: 'square',
            gain: 0.05 * level,
            voices: 2,
            spread: 8,
            cutoff: 2800,
            bright: 6000,
            vibrato: noteLength > BEAT ? 14 : 0,
            pan,
            wet: 0.3,
          });
        }
        bell(clean, key + tone + 12, noteAt, 0.025);
        // 声が、主旋律の休みに3度下で応える
        if (position >= 8) {
          voice(clean, key + tone - 3, noteAt + SIXTEENTH * 2, SIXTEENTH * 1.5, 0.035, 'u', 0.4);
        }
      } else {
        const vowels: readonly Vowel[] = ['a', 'i', 'a', 'o', 'u'];
        voice(clean, key + tone, noteAt, noteLength, 0.07, vowels[position % vowels.length] ?? 'a');
      }
    }
    if (index % 8 === 0) {
      clean.noise({ at: barAt, length: 2, gain: 0.2, filter: 'highpass', frequency: 5000, wet: 0.5 });
    }
    // 展開。4小節ごとの最後の拍は声を切り刻み、8小節目は最後の半拍を無音にする
    if (lastBeatFree) {
      const tone = hook[hook.length - 1]?.[2] ?? 12;
      const beatAt = barAt + BEAT * 3;
      stutter(clean, key + tone, beatAt, beforeBreak ? BEAT / 2 : BEAT, beforeBreak ? 'a' : 'i');
      if (beforeBreak) {
        stage.silence(beatAt + BEAT / 2, BEAT / 2);
      }
    }
  }
  return at + bars * BAR;
};

/** 締め。I の和音に9度を足して伸ばし、声が一音だけ残る */
const ending = (stage: Stage, at: number, key: number): number => {
  const { clean } = stage;
  for (const tone of [0, 4, 7, 14, 16]) {
    supersaw(clean, key + tone, at, 2.6, 0.03, { attack: 0.02 });
    bell(clean, key + tone + 12, at + tone * 0.012, 0.04);
  }
  clean.tone({ frequency: pitch(key - 24), at, length: 1.6, wave: 'sine', gain: 0.4 });
  kick(clean, at);
  clap(clean, at, 0.3);
  clean.noise({ at, length: 2.4, gain: 0.22, filter: 'highpass', frequency: 4500, wet: 0.6 });
  voice(clean, key + 16, at, 1.4, 0.06, 'a');
  return at + 2.8;
};

/** 後半をまとめて鳴らす。返り値は鳴り終わる時刻 */
export const electro = (stage: Stage, at: number, key: number, slice: Slice): number =>
  ending(stage, drop(stage, cutUp(stage, at, slice), key), key);

/*
 * ボタンの音。台の機械の音（ガチャン、カコッ、メダル）に、短く歯切れのいいデジタルの音を一つだけ重ねる。
 * 音色はドロップと同じものを使い、ボタンを押すたびに曲の手触りを少しだけ先に聞かせる
 */

/** レバー。締まったキックと、短く息を吸うような雑音。音程は滑らせない */
export const leverCue = (s: Synth): void => {
  kick(s, 0, 0.7);
  s.noise({ length: 0.12, attack: 0.1, gain: 0.12, filter: 'bandpass', frequency: 2500, to: 7000, q: 1.5 });
  hat(s, 0.12, 0.05, 0.04);
};

/**
 * 停止ボタン。count 番目に押したボタンで、王道進行の和音を一つずつ進める。
 * 1つ目は IVM7、2つ目は V の響きになり、止めるたびに和声が前へ動く
 */
export const stopCue = (s: Synth, count: number): void => {
  const chord = PROGRESSION[count % PROGRESSION.length] ?? { root: 0, tones: [] };
  for (const tone of chord.tones.slice(0, 3)) {
    pluck(s, tone, 0, 0.03);
  }
  bell(s, (chord.tones[chord.tones.length - 1] ?? 12) + 12, 0.005, 0.05);
  s.tone({ frequency: pitch(chord.root - 24), length: 0.12, wave: 'sine', gain: 0.25 });
};

/** メダルの投入。FM の鐘で、5度上へ2音「ピロン」と鳴らす */
export const insertCue = (s: Synth): void => {
  bell(s, 28, 0.04, 0.045, -0.2);
  bell(s, 35, 0.1, 0.04, 0.2);
};
