import {
  COMPLETE_CHORD_AT,
  COMPLETE_FREEZE_SECONDS,
  COMPLETE_SECOND_ROUND_AT,
  FANFARE_CHORD_AT,
  FANFARE_STEP,
  PAYOUT_STEP,
} from '../scene/timing.ts';

export type SoundName =
  | 'lever'
  | 'stop'
  | 'insert'
  | 'slam'
  | 'reach'
  | 'blackout'
  | 'freeze'
  | 'hit'
  | 'complete';

/** 発振器ひとつ分の音。voices を増やすと、少しずつずらして重ねた厚い音になる */
type Tone = {
  readonly frequency: number;
  /** length のあいだに、この高さまで滑らせる */
  readonly to?: number;
  readonly at?: number;
  readonly length: number;
  readonly wave?: OscillatorType;
  readonly gain?: number;
  /** 鳴り始めてから一番大きくなるまでの秒数 */
  readonly attack?: number;
  readonly voices?: number;
  /** 重ねた音どうしのずれ（セント） */
  readonly spread?: number;
  /** ローパスで角を落とす周波数 */
  readonly cutoff?: number;
  /** 吹き始めにローパスをここまで開き、cutoff へ戻す。金管の「パッ」という立ち上がり */
  readonly bright?: number;
  /** 揺らす幅（セント） */
  readonly vibrato?: number;
  /** 残響に送る量 */
  readonly wet?: number;
  /** 声の共鳴。[周波数, 大きさ] のバンドパスに通して、母音のように鳴らす */
  readonly formants?: readonly (readonly [number, number])[];
};

/** 白色雑音をフィルタに通した音。打楽器や機械の音に使う */
type Noise = {
  readonly at?: number;
  readonly length: number;
  readonly gain?: number;
  readonly attack?: number;
  readonly filter: BiquadFilterType;
  readonly frequency: number;
  readonly to?: number;
  readonly q?: number;
  readonly wet?: number;
};

type Synth = {
  readonly tone: (tone: Tone) => void;
  readonly noise: (noise: Noise) => void;
};

/** 音名から周波数。C4 = 261.63Hz を 0 とした半音の数 */
const pitch = (semitones: number): number => 261.63 * 2 ** (semitones / 12);

/**
 * 叩いた物の響き。雑音を一瞬だけ、鋭いバンドパスの束に通す。
 * 電子音ではなく、樹脂や金属の部品がぶつかった音になる
 */
const knock = (s: Synth, at: number, modes: readonly number[], gain: number, length = 0.06, q = 14): void => {
  modes.forEach((frequency, i) =>
    s.noise({
      at,
      length: length / (1 + i * 0.4),
      gain: gain * (1.6 - i * 0.3) * Math.sqrt(q) * 1.6,
      filter: 'bandpass',
      frequency,
      q,
    })
  );
};

/** メダルが当たって鳴る音。金属の、整数倍にならない倍音を短く重ねる */
const coin = (s: Synth, at: number, gain: number, shade = 0): void => {
  const base = 3900 + shade * 160;
  s.tone({ frequency: base, at, length: 0.16, wave: 'sine', gain: gain * 0.6, wet: 0.12 });
  s.tone({ frequency: base * 1.48, at, length: 0.11, wave: 'sine', gain: gain * 0.4, wet: 0.12 });
  s.tone({ frequency: base * 2.13, at, length: 0.06, wave: 'sine', gain: gain * 0.25 });
  s.noise({ at, length: 0.012, gain: gain * 1.4, filter: 'highpass', frequency: 6000 });
};

const kick = (s: Synth, at: number, gain = 0.8): void => {
  s.tone({ frequency: 150, to: 42, at, length: 0.16, wave: 'sine', gain });
  s.noise({ at, length: 0.015, gain: gain * 0.4, filter: 'lowpass', frequency: 2500 });
};

const snare = (s: Synth, at: number, gain = 0.3): void => {
  s.noise({ at, length: 0.12, gain, filter: 'bandpass', frequency: 1900, q: 0.8, wet: 0.2 });
  s.tone({ frequency: 220, to: 160, at, length: 0.06, wave: 'sine', gain: gain * 0.8 });
};

const crash = (s: Synth, at: number, gain = 0.22, length = 1.4): void =>
  s.noise({ at, length, gain, filter: 'highpass', frequency: 4500, wet: 0.5 });

/** 主旋律。ド ミ ソ ド ソ ド ミ ソ と駆け上がる */
const MELODY = [0, 4, 7, 12, 7, 12, 16, 19];

/** 金管の一音。のこぎり波を何本か重ね、吹き始めにローパスを開く */
const brass = (s: Synth, frequency: number, at: number, length: number, gain: number, more: Partial<Tone> = {}) =>
  s.tone({
    frequency,
    at,
    length,
    wave: 'sawtooth',
    gain,
    attack: 0.018,
    voices: 4,
    spread: 9,
    cutoff: frequency * 1.6,
    bright: Math.min(5200, frequency * 7),
    wet: 0.3,
    ...more,
  });

/**
 * ファンファーレ一回分。金管の主旋律と4度下のハモり、ベース、ドラム。
 * key は半音で、全社コンプリートの2回目は転調して上げる
 */
const fanfare = (s: Synth, offset: number, key: number): void => {
  MELODY.forEach((step, i) => {
    const at = offset + i * FANFARE_STEP;
    // 音を少し重ねて、切れ目なく吹く
    brass(s, pitch(key + step), at, FANFARE_STEP * 1.9, 0.2);
    brass(s, pitch(key + step - 5), at, FANFARE_STEP * 1.9, 0.08, { voices: 2 });
    if (i % 2 === 0) {
      const root = pitch(-24 + key + (i >= 4 ? 7 : 0));
      s.tone({ frequency: root, at, length: 0.2, wave: 'sawtooth', gain: 0.12, cutoff: 260, bright: 900 });
      s.tone({ frequency: root, at, length: 0.2, wave: 'sine', gain: 0.18 });
      kick(s, at, 0.6);
    } else {
      s.noise({ at, length: 0.04, gain: 0.06, filter: 'highpass', frequency: 7000 });
    }
    if (i >= 4) {
      snare(s, at + FANFARE_STEP / 2, 0.14 + i * 0.02);
    }
  });
};

/** 長く伸ばす和音。金管でドミソを重ね、シンバルとティンパニで鳴らす */
const chord = (s: Synth, at: number, key: number, length: number, gain: number): void => {
  for (const step of [-12, -5, 0, 4, 7, 12]) {
    brass(s, pitch(key + step), at, length, gain, { attack: 0.03, vibrato: 9, wet: 0.5 });
  }
  s.tone({
    frequency: pitch(-24 + key),
    at,
    length: length * 0.8,
    wave: 'sawtooth',
    gain: 0.12,
    cutoff: 280,
    bright: 800,
    wet: 0.2,
  });
  // ティンパニ
  s.tone({ frequency: pitch(-36 + key), to: pitch(-37 + key), at, length: 1.1, wave: 'sine', gain: 0.6, wet: 0.3 });
  s.noise({ at, length: 0.25, gain: 0.25, filter: 'lowpass', frequency: 400, wet: 0.3 });
  kick(s, at, 0.9);
  crash(s, at);
};

/** ボーナス中の曲のシンセのリード。のこぎり波を重ね、弾いた瞬間だけ明るくする */
const lead = (s: Synth, frequency: number, at: number, length: number, gain: number) =>
  s.tone({
    frequency,
    at,
    length,
    wave: 'sawtooth',
    gain,
    attack: 0.01,
    voices: 3,
    spread: 12,
    cutoff: frequency * 2.5,
    bright: Math.min(7000, frequency * 8),
    vibrato: length > 0.3 ? 12 : 0,
    wet: 0.3,
  });

/** エレピ。正弦波に三角波を少し混ぜた、丸く鳴ってすぐ消える和音 */
const epiano = (s: Synth, frequency: number, at: number, length: number, gain: number) => {
  s.tone({ frequency, at, length, wave: 'sine', gain, wet: 0.35 });
  s.tone({ frequency: frequency * 2, at, length: length * 0.4, wave: 'triangle', gain: gain * 0.35, wet: 0.35 });
};

/** シンセベース。のこぎり波をローパスで太くし、正弦波で底を支える */
const bass = (s: Synth, frequency: number, at: number, length: number) => {
  s.tone({ frequency, at, length, wave: 'sawtooth', gain: 0.13, cutoff: 320, bright: 1400 });
  s.tone({ frequency, at, length, wave: 'sine', gain: 0.2 });
};

/** 手拍子。雑音を3回、少しずつずらして叩く */
const clap = (s: Synth, at: number, gain = 0.18) => {
  for (const [i, offset] of [0, 0.011, 0.023].entries()) {
    s.noise({
      at: at + offset,
      length: i === 2 ? 0.14 : 0.02,
      gain,
      filter: 'bandpass',
      frequency: 1300,
      q: 1.2,
      wet: 0.3,
    });
  }
};

const hat = (s: Synth, at: number, gain = 0.05, length = 0.05) =>
  s.noise({ at, length, gain, filter: 'highpass', frequency: 7000 });

/** BGM のコード。根音と、裏拍で刻む3音 */
type Bar = {
  readonly root: number;
  readonly stab: readonly number[];
  /** 主旋律。[音の高さ, 8分音符いくつ分]。高さが undefined なら休み */
  readonly lead: readonly (readonly [number | undefined, number])[];
};

const C: Pick<Bar, 'root' | 'stab'> = { root: 0, stab: [4, 7, 12] };
const AM: Pick<Bar, 'root' | 'stab'> = { root: -3, stab: [4, 9, 12] };
const F: Pick<Bar, 'root' | 'stab'> = { root: 5, stab: [5, 9, 12] };
const G: Pick<Bar, 'root' | 'stab'> = { root: 7, stab: [2, 7, 11] };

/** ボーナス中の BGM。ハ長調で8小節、C Am F G を2回まわす、明るく跳ねるポップス */
const BONUS_TUNE: readonly Bar[] = [
  { ...C, lead: [[7, 1], [12, 1], [16, 2], [14, 1], [12, 1], [14, 2]] },
  { ...AM, lead: [[16, 1], [21, 1], [19, 2], [16, 2], [12, 2]] },
  { ...F, lead: [[17, 1], [16, 1], [17, 2], [21, 2], [24, 2]] },
  { ...G, lead: [[23, 2], [21, 1], [19, 1], [14, 2], [undefined, 2]] },
  { ...C, lead: [[7, 1], [12, 1], [16, 2], [14, 1], [12, 1], [14, 2]] },
  { ...AM, lead: [[16, 1], [21, 1], [24, 2], [23, 1], [21, 1], [19, 2]] },
  { ...F, lead: [[17, 1], [21, 1], [24, 2], [23, 1], [26, 1], [23, 2]] },
  { ...C, lead: [[24, 4], [19, 1], [16, 1], [12, 2]] },
];

/** 鉄琴。正弦波に、2.76倍の倍音を少しだけ足す */
const glockenspiel = (s: Synth, frequency: number, at: number, gain: number): void => {
  s.tone({ frequency, at, length: 0.9, wave: 'sine', gain, wet: 0.5 });
  s.tone({ frequency: frequency * 2.76, at, length: 0.25, wave: 'sine', gain: gain * 0.3, wet: 0.5 });
};

/** ストリングス。のこぎり波を何本も重ね、ゆっくり立ち上げて小節いっぱい伸ばす */
const strings = (s: Synth, frequency: number, at: number, length: number, gain: number) =>
  s.tone({
    frequency,
    at,
    length,
    wave: 'sawtooth',
    gain,
    attack: 0.12,
    voices: 4,
    spread: 16,
    cutoff: 2200,
    vibrato: 8,
    wet: 0.6,
  });

/** 金管の短い和音。小節の頭で「パッ」と鳴らす */
const brassHit = (s: Synth, at: number, key: number, bar: Bar, length: number, gain = 0.06) => {
  for (const step of [bar.root - 12, ...bar.stab]) {
    brass(s, pitch(key + step), at, length, gain, { voices: 3, wet: 0.4 });
  }
};

/** スネアを16分で畳みかけ、次の小節へつなぐ */
const fill = (s: Synth, at: number, sixteenth: number) => {
  for (let i = 0; i < 4; i++) {
    snare(s, at + i * sixteenth, 0.12 + i * 0.04);
  }
};

/** 母音の共鳴。ア、オ、イ */
const VOWELS = {
  a: [[800, 1], [1150, 0.6], [2900, 0.25]],
  o: [[450, 1], [800, 0.5], [2830, 0.15]],
  i: [[300, 1], [2300, 0.5], [3000, 0.3]],
} as const satisfies Record<string, readonly (readonly [number, number])[]>;

/**
 * 声を切り刻んだような「ア」。のこぎり波を母音の共鳴に通し、下からしゃくり上げて
 * 音程にぴたりと貼りつける。ピコピコした渋谷系のエレクトロの、ロボットのような声
 */
const chop = (s: Synth, frequency: number, at: number, length: number, gain: number, vowel: keyof typeof VOWELS) =>
  s.tone({
    frequency: frequency * 0.94,
    to: frequency,
    at,
    length,
    wave: 'sawtooth',
    gain,
    attack: 0.004,
    voices: 2,
    spread: 8,
    formants: VOWELS[vowel],
    wet: 0.3,
  });

/**
 * キックのたびに沈んで、拍の裏でふくらむシンセの和音。
 * 音を拍ごとに鳴らし直し、ゆっくり立ち上げて、キックに押しのけられるように聞かせる
 */
const pumpingChord = (s: Synth, at: number, key: number, bar: Bar, beat: number) => {
  for (let i = 0; i < 4; i++) {
    for (const step of bar.stab) {
      s.tone({
        frequency: pitch(key + step),
        at: at + i * beat,
        length: beat,
        wave: 'sawtooth',
        gain: 0.035,
        attack: beat * 0.55,
        voices: 3,
        spread: 25,
        cutoff: 3500,
        wet: 0.3,
      });
    }
  }
};

/** 次の展開へ向けて、雑音のフィルタを開きながらせり上げる */
const riser = (s: Synth, at: number, length: number) =>
  s.noise({
    at,
    length,
    attack: length * 0.95,
    gain: 0.25,
    filter: 'bandpass',
    frequency: 300,
    to: 9000,
    q: 3,
    wet: 0.4,
  });

/**
 * BGM を rounds 回まわし、和音で締める。eighth は8分音符の秒数。
 * 2回目からは全音上に転調し、ストリングスをやめて、キックに合わせてうねる
 * シンセの和音と、切り刻んだ声のエレクトロに変える。返り値は鳴り終わる時刻
 */
const bonusTune = (s: Synth, offset: number, key: number, eighth: number, rounds: number): number => {
  const barLength = eighth * 8;
  for (let round = 0; round < rounds; round++) {
    const roundKey = key + round * 2;
    BONUS_TUNE.forEach((bar, index) => {
      const barAt = offset + (round * BONUS_TUNE.length + index) * barLength;
      const last = index === BONUS_TUNE.length - 1;
      // 主旋律。シンセのリードに金管を重ね、1オクターブ上で鉄琴がきらめく
      let position = 0;
      for (const [step, length] of bar.lead) {
        if (step !== undefined) {
          const at = barAt + position * eighth;
          const frequency = pitch(roundKey + step);
          lead(s, frequency, at, length * eighth * 0.95, 0.09);
          brass(s, frequency, at, length * eighth * 0.95, 0.05, { voices: 2 });
          glockenspiel(s, frequency * 2, at, 0.025);
        }
        position += length;
      }
      // 16分で和音をきらきら上下させ、カジノらしく飾る
      // BGM は鳴らす音が多いので、鉄琴は重ねずに軽くする
      twinkle(s, barAt, roundKey + 12, [bar.root, ...bar.stab], 16, eighth / 2, 0.018, false);
      const electro = round > 0;
      if (electro) {
        pumpingChord(s, barAt, roundKey, bar, eighth * 2);
        // 裏拍で声を刻み、4小節ごとの終わりは16分で畳みかけて上がっていく
        const top = bar.stab[bar.stab.length - 1] ?? 12;
        if (index % 4 === 3) {
          for (let i = 0; i < 8; i++) {
            chop(s, pitch(roundKey + top + i), barAt + eighth * 4 + i * (eighth / 2), eighth * 0.4, 0.07, 'a');
          }
        } else if (index % 2 === 1) {
          for (const i of [1, 3, 5, 7]) {
            chop(s, pitch(roundKey + top), barAt + i * eighth, eighth * 0.7, 0.07, i % 4 === 1 ? 'a' : 'o');
          }
        }
      } else {
        // 小節いっぱいのストリングス
        for (const step of [bar.root - 12, ...bar.stab]) {
          strings(s, pitch(roundKey + step), barAt, barLength, 0.025);
        }
        // 1回目の終わりで、次の転調に向けてせり上げる
        if (last && round + 1 < rounds) {
          riser(s, barAt, barLength);
        }
      }
      // 奇数小節の頭で金管が鳴り、区切りの小節ではシンバルを打つ
      if (index % 2 === 0) {
        brassHit(s, barAt, roundKey, bar, eighth * 1.5);
      }
      if (index % 4 === 0) {
        crash(s, barAt, 0.14, 1.6);
      }
      for (let i = 0; i < 8; i++) {
        const at = barAt + i * eighth;
        // ベースは根音とオクターブを行き来する
        const octave = [0, 12, 7, 12][i % 4] ?? 0;
        bass(s, pitch(-24 + roundKey + bar.root + octave), at, eighth * 0.85);
        // 4つ打ちのキック、2拍目と4拍目のスネア、裏拍のハイハットとエレピ
        if (i % 2 === 0) {
          kick(s, at, 0.55);
          hat(s, at, 0.025);
        } else {
          hat(s, at, 0.06, 0.09);
          for (const step of bar.stab) {
            epiano(s, pitch(roundKey + step - 12), at, eighth * 1.2, 0.04);
          }
        }
        if (i % 4 === 2 && !(index % 4 === 3 && i === 6)) {
          snare(s, at, 0.24);
          clap(s, at);
        }
      }
      // 4小節ごとの終わりはフィルでつなぎ、次の頭を金管で「パッパー」と先取りする
      if (index % 4 === 3) {
        fill(s, barAt + eighth * 6, eighth / 2);
        if (!last) {
          brassHit(s, barAt + eighth * 7, roundKey, BONUS_TUNE[index + 1] ?? bar, eighth * 0.5, 0.05);
        }
      }
    });
  }
  const end = offset + rounds * BONUS_TUNE.length * barLength;
  const finalKey = key + (rounds - 1) * 2;
  chord(s, end, finalKey, 2, 0.07);
  for (const step of [0, 4, 7, 12]) {
    strings(s, pitch(finalKey + step), end, 2.2, 0.03);
  }
  [0, 4, 7, 12, 16, 19, 24].forEach((step, i) => glockenspiel(s, pitch(finalKey + 12 + step), end + i * 0.05, 0.06));
  chop(s, pitch(finalKey + 12), end, 1.2, 0.06, 'a');
  return end + 2.2;
};

/** BGM を何回まわすか。次にレバーを引くと途中で止まる */
const BONUS_ROUNDS = 2;

/**
 * カジノの非常ベルのような、ジリリリと鳴り続けるベル。
 * 金属の打撃音を細かく繰り返す
 */
const alarmBell = (s: Synth, at: number, length: number, gain: number): void => {
  for (let t = 0; t < length; t += 0.034) {
    const fade = 1 - (t / length) * 0.5;
    for (const [ratio, share] of [[1, 1], [2.32, 0.6], [4.1, 0.35]] as const) {
      s.tone({ frequency: 1250 * ratio, at: at + t, length: 0.05, wave: 'sine', gain: gain * share * fade, wet: 0.25 });
    }
    s.noise({ at: at + t, length: 0.008, gain: gain * 0.8 * fade, filter: 'bandpass', frequency: 3000, q: 3 });
  }
};

/** 上がって下がるサイレン。のこぎり波を揺らしながら滑らせる */
const siren = (s: Synth, at: number, length: number, gain: number): void => {
  s.tone({
    frequency: pitch(0),
    to: pitch(24),
    at,
    length,
    wave: 'sawtooth',
    gain,
    attack: 0.05,
    voices: 3,
    spread: 20,
    cutoff: 3000,
    vibrato: 60,
    wet: 0.4,
  });
};

/** テロレロレロと、和音を細かく上下する。スロットの当たりらしい、けばけばしい飾り */
const twinkle = (
  s: Synth,
  at: number,
  key: number,
  steps: readonly number[],
  count: number,
  gap: number,
  gain: number,
  sparkle = true,
) => {
  for (let i = 0; i < count; i++) {
    const cycle = [...steps, ...steps.slice(1, -1).reverse()];
    const step = cycle[i % cycle.length] ?? 0;
    const frequency = pitch(key + step);
    // 矩形波だとファミコンのようになるので、のこぎり波の角を少し落として鳴らす
    s.tone({ frequency, at: at + i * gap, length: gap * 2, wave: 'sawtooth', gain, cutoff: 4000, wet: 0.3 });
    if (sparkle) {
      glockenspiel(s, frequency * 2, at + i * gap, gain * 0.6);
    }
  }
};

/** メダルがジャラジャラとこぼれ落ちる */
const coinShower = (s: Synth, at: number, count: number, gain: number): void => {
  for (let i = 0; i < count; i++) {
    coin(s, at + i * 0.028 + Math.random() * 0.02, gain * (1 - (i / count) * 0.5), i % 5);
  }
};

/**
 * 場末のアンプの電源のうなりと、スピーカーのバチバチ。曲が流れているあいだ鳴らす
 */
const shabby = (s: Synth, length: number): void => {
  s.tone({ frequency: 50, length, attack: 0.3, wave: 'sawtooth', gain: 0.022, cutoff: 450 });
  s.tone({ frequency: 100, length, attack: 0.3, wave: 'sine', gain: 0.012 });
  for (let at = Math.random() * 0.3; at < length; at += 0.05 + Math.random() * 0.25) {
    s.noise({
      at,
      length: 0.004 + Math.random() * 0.01,
      gain: 0.15 + Math.random() * 0.3,
      filter: 'bandpass',
      frequency: 1500 + Math.random() * 3000,
      q: 2,
    });
  }
};

/**
 * ボタンを押したときの飾り。金管の和音を「ジャン」と鳴らし、鉄琴で駆け上がる。
 * key で高さを変え、続けて押すほど上がっていくようにする
 */
const flourish = (s: Synth, at: number, key: number, gain: number): void => {
  for (const step of [0, 4, 7, 12]) {
    brass(s, pitch(key + step), at, 0.22, gain, { voices: 3, wet: 0.45 });
  }
  s.tone({ frequency: pitch(key - 12), at, length: 0.25, wave: 'sine', gain: gain * 3 });
  [12, 16, 19, 24].forEach((step, i) => glockenspiel(s, pitch(key + step), at + 0.03 + i * 0.035, gain * 0.9));
  s.noise({ at, length: 0.5, gain: gain * 1.2, filter: 'highpass', frequency: 6000, wet: 0.5 });
  twinkle(s, at + 0.05, key + 12, [0, 4, 7, 12], 8, 0.03, gain * 0.5);
};

/** 何番目の停止ボタンか。2つ目は4度上で鳴らす */
const STOP_KEYS = [0, 5] as const;

/**
 * 曲や飾りは s（場末のスピーカー）で、レバーやメダルのような台そのものの音は m（素の音）で鳴らす
 */
const SCORES: Record<SoundName, (s: Synth, count: number, m: Synth) => void> = {
  // レバーを叩いた、ばねの効いたガチャン。リールが回り出すのに合わせて、風を切ってせり上がる
  lever: (s, _, m) => {
    m.noise({ length: 0.05, gain: 1.6 * MECHANICAL, filter: 'lowpass', frequency: 260 });
    knock(m, 0, [380, 1040, 2470], 0.22 * MECHANICAL, 0.07);
    // 戻ったレバーが当たる、二度目の軽い音
    knock(m, 0.05, [620, 1730, 3900], 0.12 * MECHANICAL, 0.05);
    s.noise({ length: 0.35, attack: 0.25, gain: 0.25, filter: 'bandpass', frequency: 800, to: 6000, q: 2, wet: 0.3 });
    brass(s, pitch(-5), 0.02, 0.35, 0.1, { to: pitch(7), voices: 4, wet: 0.4 });
    siren(s, 0.02, 0.4, 0.05);
    alarmBell(s, 0.02, 0.12, 0.05);
    kick(s, 0, 0.8);
  },
  // 停止ボタン。歯切れよく、カコッと止まって、金管が「ジャン」と鳴る
  stop: (s, count, m) => {
    knock(m, 0, [900, 2280, 3600], 0.25 * MECHANICAL, 0.045, 10);
    m.noise({ length: 0.06, gain: 1.5 * MECHANICAL, filter: 'lowpass', frequency: 220 });
    kick(s, 0, 0.9);
    flourish(s, 0.01, STOP_KEYS[Math.min(count, STOP_KEYS.length - 1)] ?? 0, 0.09);
    coinShower(m, 0.02, 4, 0.12);
  },
  // メダルが投入口を転がり落ちて、鉄琴が鳴る
  insert: (s, _, m) => {
    [0, 0.07, 0.115, 0.15].forEach((at, i) => coin(m, at, (0.16 - i * 0.03) * MECHANICAL, i));
    twinkle(s, 0.05, 12, [7, 12, 16, 19], 8, 0.03, 0.05);
  },
  // 台パン。鈍い響き、筐体のがたつき、下皿のメダルが跳ねる音
  slam: (_, __, m) => {
    m.tone({ frequency: 72, to: 36, length: 0.5, wave: 'sine', gain: 1 });
    m.noise({ length: 0.2, gain: 0.7, filter: 'lowpass', frequency: 900, wet: 0.1 });
    m.noise({ at: 0.03, length: 0.09, gain: 0.25, filter: 'bandpass', frequency: 1200, q: 4 });
    [0.05, 0.08, 0.12, 0.15, 0.2].forEach((at, i) => coin(m, at, 0.07, i));
  },
  // リーチ。風を切ってせり上がり、鉄琴で知らせる
  reach: (s) => {
    s.noise({
      length: 0.45,
      attack: 0.35,
      gain: 0.3 * MECHANICAL,
      filter: 'bandpass',
      frequency: 500,
      to: 5000,
      q: 2,
      wet: 0.3,
    });
    [0, 4, 7, 12].forEach((step, i) => glockenspiel(s, pitch(12 + step), 0.4 + i * 0.06, 0.09 * MECHANICAL));
  },
  // 当たりが決まって、台の電源が落ちる。ブツッという音と、沈む低音
  blackout: (_, __, m) => {
    m.noise({ length: 0.05, gain: 0.7 * MECHANICAL, filter: 'lowpass', frequency: 300 });
    knock(m, 0, [140, 520], 0.2 * MECHANICAL, 0.08, 6);
    m.tone({ frequency: 110, to: 28, length: 0.32, wave: 'sine', gain: 0.6 * MECHANICAL });
  },
  // 全社コンプリートの溜め。地鳴りとティンパニのロールが、暗闇の中でせり上がる
  freeze: (s) => {
    const length = COMPLETE_FREEZE_SECONDS;
    s.noise({ length, attack: length - 0.08, gain: 0.5, filter: 'lowpass', frequency: 90, to: 700, wet: 0.3 });
    s.tone({ frequency: 38, to: 98, length, attack: length - 0.08, wave: 'sawtooth', gain: 0.25, cutoff: 400 });
    for (let at = 0.2; at < length - 0.05; at += 0.12 - at * 0.04) {
      s.tone({ frequency: 73, to: 70, at, length: 0.2, wave: 'sine', gain: 0.15 + (at / length) * 0.45 });
    }
  },
  // 当たり。ファンファーレのあと、ボーナス中の BGM を流す
  hit: (s) => {
    crash(s, 0, 0.2, 1.2);
    alarmBell(s, 0, 1.6, 0.06);
    siren(s, 0, 0.7, 0.05);
    fanfare(s, 0, 0);
    chord(s, FANFARE_CHORD_AT, 0, 1.1, 0.07);
    shabby(s, bonusTune(s, FANFARE_CHORD_AT + 1.1, 0, 0.2, BONUS_ROUNDS));
  },
  // 全社コンプリート。ファンファーレを2回、2回目は4度上に転調し、BGM も転調して少し速く流す
  complete: (s) => {
    crash(s, 0, 0.3, 1.4);
    alarmBell(s, 0, 2.4, 0.07);
    siren(s, 0, 0.8, 0.06);
    siren(s, COMPLETE_SECOND_ROUND_AT, 0.8, 0.06);
    fanfare(s, 0, 0);
    fanfare(s, COMPLETE_SECOND_ROUND_AT, 5);
    chord(s, COMPLETE_CHORD_AT, 5, 1.4, 0.08);
    [0, 4, 7, 12, 16, 19, 24].forEach((step, i) =>
      glockenspiel(s, pitch(17 + step), COMPLETE_CHORD_AT + 0.15 + i * 0.08, 0.08)
    );
    shabby(s, bonusTune(s, COMPLETE_CHORD_AT + 1.4, 5, 0.18, BONUS_ROUNDS));
  },
};

/** 残響。減衰する雑音を、そのままインパルス応答に使う */
const createReverb = (audio: AudioContext, seconds = 1.8): ConvolverNode => {
  const impulse = audio.createBuffer(2, Math.floor(audio.sampleRate * seconds), audio.sampleRate);
  for (let channel = 0; channel < impulse.numberOfChannels; channel++) {
    const data = impulse.getChannelData(channel);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
    }
  }
  const reverb = audio.createConvolver();
  reverb.buffer = impulse;
  return reverb;
};

const createNoiseBuffer = (audio: AudioContext): AudioBuffer => {
  const buffer = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
};

/** 機械の音（レバー、停止ボタン、メダル）を、ファンファーレや BGM に負けない大きさにする */
const MECHANICAL = 2.6;
/** 全体の音量。飽和させた後なので、1を超えることはない */
const VOLUME = 0.97;
/** コンプレッサーの後で持ち上げる倍率 */
const DRIVE = 2.6;
/** 柔らかく頭を丸める飽和の曲線。tanh で、どれだけ大きくても ±1 に収める */
const SATURATION = (() => {
  const curve = new Float32Array(2048);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * 2.2) / Math.tanh(2.2);
  }
  return curve;
})();

/** 音の送り先。素の音と、残響に送る音 */
type Bus = {
  readonly dry: AudioNode;
  readonly reverb: AudioNode;
};

type Mixer = Bus & {
  /** 場末のスピーカー。曲や飾りの音はここを通す */
  readonly speaker: Bus;
  readonly audio: AudioContext;
  readonly master: GainNode;
  readonly noise: AudioBuffer;
};

/** 鳴らし始めてから attack で gain まで上げ、length の終わりに向けて減衰させる */
const envelope = (mixer: Mixer, bus: Bus, start: number, length: number, gain: number, attack: number, wet: number) => {
  const node = mixer.audio.createGain();
  node.gain.setValueAtTime(0.0001, start);
  node.gain.linearRampToValueAtTime(gain, start + attack);
  node.gain.exponentialRampToValueAtTime(0.0001, start + length);
  node.connect(bus.dry);
  if (wet > 0) {
    const send = mixer.audio.createGain();
    send.gain.value = wet;
    node.connect(send).connect(bus.reverb);
  }
  return node;
};

const synthAt = (mixer: Mixer, start: number, bus: Bus = mixer): Synth => ({
  tone: (
    {
      frequency,
      to,
      at = 0,
      length,
      wave = 'sine',
      gain = 0.1,
      attack = 0.002,
      voices = 1,
      spread = 0,
      cutoff,
      bright,
      vibrato = 0,
      wet = 0,
      formants,
    },
  ) => {
    const begin = start + at;
    const out = envelope(mixer, bus, begin, length, gain / Math.sqrt(voices), attack, wet);
    let input: AudioNode = out;
    if (formants !== undefined) {
      const voice = mixer.audio.createGain();
      for (const [center, level] of formants) {
        const band = mixer.audio.createBiquadFilter();
        band.type = 'bandpass';
        band.frequency.value = center;
        band.Q.value = 7;
        const amount = mixer.audio.createGain();
        amount.gain.value = level * 4;
        voice.connect(band).connect(amount).connect(out);
      }
      input = voice;
    } else if (cutoff !== undefined) {
      const filter = mixer.audio.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(cutoff, begin);
      if (bright !== undefined) {
        filter.frequency.linearRampToValueAtTime(bright, begin + attack + 0.02);
        filter.frequency.exponentialRampToValueAtTime(cutoff, begin + length);
      }
      filter.connect(out);
      input = filter;
    }
    for (let voice = 0; voice < voices; voice++) {
      const oscillator = mixer.audio.createOscillator();
      oscillator.type = wave;
      oscillator.frequency.setValueAtTime(frequency, begin);
      if (to !== undefined) {
        oscillator.frequency.exponentialRampToValueAtTime(to, begin + length);
      }
      oscillator.detune.value = (voice - (voices - 1) / 2) * spread;
      if (vibrato > 0) {
        // 伸ばした音だけ、少し遅れて揺らし始める
        const lfo = mixer.audio.createOscillator();
        lfo.frequency.value = 5.2 + voice * 0.3;
        const depth = mixer.audio.createGain();
        depth.gain.setValueAtTime(0, begin);
        depth.gain.linearRampToValueAtTime(vibrato, begin + 0.4);
        lfo.connect(depth).connect(oscillator.detune);
        lfo.start(begin);
        lfo.stop(begin + length + 0.02);
      }
      oscillator.connect(input);
      oscillator.start(begin);
      oscillator.stop(begin + length + 0.02);
    }
  },
  noise: ({ at = 0, length, gain = 0.2, attack = 0.001, filter: type, frequency, to, q = 1, wet = 0 }) => {
    const begin = start + at;
    const out = envelope(mixer, bus, begin, length, gain, attack, wet);
    const filter = mixer.audio.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(frequency, begin);
    if (to !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(to, begin + length);
    }
    const source = mixer.audio.createBufferSource();
    source.buffer = mixer.noise;
    source.loop = true;
    source.connect(filter).connect(out);
    source.start(begin, Math.random() * 0.5);
    source.stop(begin + length + 0.02);
  },
});

/** 角を潰す、左右非対称の歪み。安いアンプが音割れしかけたときの、ジリジリした音 */
const CRUNCH = (() => {
  const curve = new Float32Array(1024);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    curve[i] = x >= 0 ? Math.tanh(x * 3) : Math.tanh(x * 1.6) * 0.8;
  }
  return curve;
})();

/**
 * 場末のスピーカー。テープのように音程が揺れ、低音も高音も出ず、
 * 中域だけが鼻をつまんだように張り出し、少し歪む。鳴った音はタイル張りの広間に響く
 */
const createSpeaker = (audio: AudioContext, out: AudioNode, hall: AudioNode): Bus => {
  const input = audio.createGain();
  // 回転むらのように、ゆっくりした揺れと細かい揺れで音程をよれさせる
  const wobble = audio.createDelay(0.05);
  wobble.delayTime.value = 0.012;
  for (const [rate, depth] of [[0.55, 0.0016], [6.3, 0.0002]] as const) {
    const lfo = audio.createOscillator();
    lfo.frequency.value = rate;
    const amount = audio.createGain();
    amount.gain.value = depth;
    lfo.connect(amount).connect(wobble.delayTime);
    lfo.start();
  }
  const low = audio.createBiquadFilter();
  low.type = 'highpass';
  low.frequency.value = 280;
  const honk = audio.createBiquadFilter();
  honk.type = 'peaking';
  honk.frequency.value = 1600;
  honk.Q.value = 1.1;
  honk.gain.value = 8;
  const push = audio.createGain();
  push.gain.value = 1.8;
  const crunch = audio.createWaveShaper();
  crunch.curve = CRUNCH;
  const high = audio.createBiquadFilter();
  high.type = 'lowpass';
  high.frequency.value = 4200;
  high.Q.value = 1.4;
  const output = audio.createGain();
  output.gain.value = 0.5;
  input.connect(wobble).connect(low).connect(honk).connect(push).connect(crunch).connect(high).connect(output);
  output.connect(out);
  const toHall = audio.createGain();
  toHall.gain.value = 0.35;
  output.connect(toHall).connect(hall);
  // 残響に送った音も、同じスピーカーから鳴る
  const wet = audio.createGain();
  wet.connect(createReverb(audio, 0.8)).connect(input);
  return { dry: input, reverb: wet };
};

const createMixer = (): Mixer => {
  const audio = new AudioContext();
  // 大きな音が重なっても割れないように、最後にコンプレッサーを通す
  const compressor = audio.createDynamicsCompressor();
  compressor.threshold.value = -26;
  compressor.knee.value = 4;
  compressor.ratio.value = 10;
  compressor.attack.value = 0.002;
  compressor.release.value = 0.12;
  // 潰した音を持ち上げ、飽和させて音圧を稼ぐ。パチンコ屋のスピーカーのような、張り付いた音になる
  const drive = audio.createGain();
  drive.gain.value = DRIVE;
  const saturator = audio.createWaveShaper();
  saturator.curve = SATURATION;
  saturator.oversample = 'none';
  const master = audio.createGain();
  master.gain.value = VOLUME;
  compressor.connect(drive).connect(saturator).connect(master).connect(audio.destination);
  const reverb = createReverb(audio);
  const reverbLevel = audio.createGain();
  reverbLevel.gain.value = 0.5;
  reverb.connect(reverbLevel).connect(compressor);
  return {
    audio,
    master,
    dry: compressor,
    reverb,
    speaker: createSpeaker(audio, compressor, reverb),
    noise: createNoiseBuffer(audio),
  };
};

/** 音楽を流す系統。止めるときは、素の音と残響の両方を絞る */
type MusicBus = Bus & { readonly levels: readonly GainNode[] };

const createMusicBus = (mixer: Mixer): MusicBus => {
  const dry = mixer.audio.createGain();
  dry.connect(mixer.speaker.dry);
  const reverb = mixer.audio.createGain();
  reverb.connect(mixer.speaker.reverb);
  return { dry, reverb, levels: [dry, reverb] };
};

/** 回っているリールのモーター音。のこぎり波と雑音を、絵柄が流れる速さで揺らす */
const createMotor = (mixer: Mixer): GainNode => {
  const { audio } = mixer;
  const level = audio.createGain();
  level.gain.value = 0;
  const filter = audio.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 520;
  const flutter = audio.createGain();
  flutter.gain.value = 0.7;
  const lfo = audio.createOscillator();
  lfo.frequency.value = 15;
  const depth = audio.createGain();
  depth.gain.value = 0.3;
  lfo.connect(depth).connect(flutter.gain);
  const hum = audio.createOscillator();
  hum.type = 'sawtooth';
  hum.frequency.value = 52;
  const whir = audio.createBufferSource();
  whir.buffer = mixer.noise;
  whir.loop = true;
  const whirLevel = audio.createGain();
  whirLevel.gain.value = 0.5;
  hum.connect(filter);
  whir.connect(whirLevel).connect(filter);
  filter.connect(flutter).connect(level).connect(mixer.dry);
  hum.start();
  whir.start();
  lfo.start();
  return level;
};

export type Sound = {
  /** delay 秒あとに鳴らす */
  readonly play: (name: SoundName, delay?: number) => void;
  /** 払い出しのメダルを count 枚、1枚ずつ鳴らす。台の数字と同じ速さで数える */
  readonly payout: (count: number, delay: number) => void;
  /** 当たりのファンファーレと BGM を止める。次のゲームを始めるとき */
  readonly stopMusic: () => void;
  /** 回っているリールの数。モーター音の大きさになる */
  readonly setSpinning: (reels: number) => void;
  readonly setMuted: (muted: boolean) => void;
  readonly close: () => void;
};

/** 効果音。AudioContext はクリックなどの操作の中で初めて作る。 */
export const createSound = (): Sound => {
  let mixer: Mixer | undefined;
  let motor: GainNode | undefined;
  let music: MusicBus | undefined;
  /** レバーを引いてから押した停止ボタンの数 */
  let stops = 0;
  let muted = false;
  const mixerNow = (): Mixer => {
    mixer ??= createMixer();
    return mixer;
  };
  const startOf = (current: Mixer, delay: number) => current.audio.currentTime + 0.01 + delay;
  /** 予約した音はもう取り消せないので、系統ごと音量を絞って外す */
  const stopMusic = () => {
    if (mixer === undefined || music === undefined) {
      return;
    }
    const { audio } = mixer;
    const { levels } = music;
    for (const level of levels) {
      level.gain.setTargetAtTime(0, audio.currentTime, 0.04);
    }
    setTimeout(() => levels.forEach((level) => level.disconnect()), 400);
    music = undefined;
  };

  return {
    setMuted: (next) => {
      muted = next;
      if (next) {
        stopMusic();
      }
      // 鳴っている途中の払い出しやモーターも、すぐに止める
      mixer?.master.gain.setTargetAtTime(next ? 0 : VOLUME, mixer.audio.currentTime, 0.02);
    },
    play: (name, delay = 0) => {
      const count = stops;
      if (name === 'lever') {
        stops = 0;
      } else if (name === 'stop') {
        stops += 1;
      }
      if (muted) {
        return;
      }
      const current = mixerNow();
      const start = startOf(current, delay);
      const machine = synthAt(current, start);
      if (name === 'hit' || name === 'complete') {
        stopMusic();
        music = createMusicBus(current);
        SCORES[name](synthAt(current, start, music), count, machine);
        return;
      }
      SCORES[name](synthAt(current, start, current.speaker), count, machine);
    },
    stopMusic,
    payout: (count, delay) => {
      if (muted) {
        return;
      }
      const current = mixerNow();
      const s = synthAt(current, startOf(current, delay));
      for (let i = 0; i < count; i++) {
        coin(s, i * PAYOUT_STEP, 0.16, i % 3);
        coin(s, i * PAYOUT_STEP + PAYOUT_STEP / 2, 0.07, (i + 1) % 5);
      }
    },
    setSpinning: (reels) => {
      if (mixer === undefined && reels === 0) {
        return;
      }
      const current = mixerNow();
      motor ??= createMotor(current);
      motor.gain.setTargetAtTime(reels * 0.016, current.audio.currentTime, reels > 0 ? 0.08 : 0.03);
    },
    close: () => {
      music = undefined;
      void mixer?.audio.close();
      mixer = undefined;
      motor = undefined;
    },
  };
};
