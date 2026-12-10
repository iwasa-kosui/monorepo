import { COMPLETE_CHORD_AT, COMPLETE_SECOND_ROUND_AT, FANFARE_CHORD_AT, FANFARE_STEP } from '../scene/timing.ts';

export type SoundName =
  | 'lever'
  | 'stop'
  | 'insert'
  | 'slam'
  | 'reach'
  | 'blackout'
  | 'hit'
  | 'complete'
  | 'miss';

type Note = {
  readonly frequency: number;
  readonly at: number;
  readonly length: number;
  readonly wave: OscillatorType;
  readonly gain: number;
};

const note = (frequency: number, at: number, length: number, wave: OscillatorType = 'square', gain = 0.12): Note => ({
  frequency,
  at,
  length,
  wave,
  gain,
});

const FANFARE = [523, 659, 784, 1047, 784, 1047, 1319, 1568];

const SCORES = {
  lever: [note(180, 0, 0.08, 'sawtooth'), note(360, 0.06, 0.1, 'sawtooth'), note(720, 0.12, 0.14, 'square', 0.08)],
  stop: [note(140, 0, 0.07, 'square', 0.2), note(90, 0.03, 0.09, 'triangle', 0.25)],
  // メダルが投入口を転がる音
  insert: [0, 1, 2].map((i) => note(2400 - i * 300, i * 0.05, 0.05, 'triangle', 0.1)),
  // 台パン。鈍い響きと、筐体のがたつきと、下皿のメダルが跳ねる音
  slam: [
    note(62, 0, 0.32, 'sine', 0.7),
    note(41, 0, 0.4, 'triangle', 0.6),
    note(118, 0.004, 0.07, 'square', 0.18),
    note(96, 0.05, 0.05, 'square', 0.1),
    ...[0, 1, 2, 3, 4].map((i) => note(2900 + ((i * 523) % 1300), 0.04 + i * 0.03, 0.035, 'triangle', 0.05)),
  ],
  reach: [0, 1, 2, 3].flatMap((i) => [note(880, i * 0.16, 0.07), note(1175, i * 0.16 + 0.08, 0.07)]),
  hit: [
    ...FANFARE.map((frequency, i) => note(frequency, i * FANFARE_STEP, 0.16)),
    ...FANFARE.map((frequency, i) => note(frequency / 2, i * FANFARE_STEP, 0.16, 'sawtooth', 0.08)),
    note(2093, FANFARE_CHORD_AT, 0.7, 'triangle', 0.16),
    note(1568, FANFARE_CHORD_AT, 0.7, 'triangle', 0.12),
  ],
  // 全社コンプリート。ファンファーレを2回、2回目は1オクターブ上で鳴らし、長い和音で締める
  complete: [
    ...[0, 1].flatMap((round) =>
      FANFARE.flatMap((frequency, i) => [
        note(frequency * (round + 1), round * COMPLETE_SECOND_ROUND_AT + i * FANFARE_STEP, 0.16),
        note(
          (frequency * (round + 1)) / 2,
          round * COMPLETE_SECOND_ROUND_AT + i * FANFARE_STEP,
          0.16,
          'sawtooth',
          0.08,
        ),
      ])
    ),
    ...[1047, 1319, 1568, 2093].map((frequency, i) =>
      note(frequency, COMPLETE_CHORD_AT + i * 0.06, 1.6, 'triangle', 0.12)
    ),
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) =>
      note(2637 + (i % 2) * 500, COMPLETE_CHORD_AT + 0.05 + i * 0.12, 0.08, 'square', 0.04)
    ),
  ],
  // 台の明かりが落ちる音。電源が切れたような、短く低い音
  blackout: [note(70, 0, 0.12, 'square', 0.18), note(45, 0.01, 0.25, 'sine', 0.3)],
  miss: [note(220, 0, 0.14, 'triangle', 0.16), note(165, 0.12, 0.24, 'triangle', 0.16)],
} as const satisfies Record<SoundName, readonly Note[]>;

export type Sound = {
  /** delay 秒あとに鳴らす */
  readonly play: (name: SoundName, delay?: number) => void;
  readonly setMuted: (muted: boolean) => void;
  readonly close: () => void;
};

/** 効果音。AudioContext はクリックなどの操作の中で初めて作る。 */
export const createSound = (): Sound => {
  let context: AudioContext | undefined;
  let muted = false;

  return {
    setMuted: (next) => {
      muted = next;
    },
    play: (name, delay = 0) => {
      if (muted) {
        return;
      }
      context ??= new AudioContext();
      const audio = context;
      const start = audio.currentTime + 0.01 + delay;
      for (const { frequency, at, length, wave, gain } of SCORES[name]) {
        const oscillator = audio.createOscillator();
        const envelope = audio.createGain();
        oscillator.type = wave;
        oscillator.frequency.value = frequency;
        envelope.gain.setValueAtTime(gain, start + at);
        envelope.gain.exponentialRampToValueAtTime(0.0001, start + at + length);
        oscillator.connect(envelope).connect(audio.destination);
        oscillator.start(start + at);
        oscillator.stop(start + at + length);
      }
    },
    close: () => {
      void context?.close();
      context = undefined;
    },
  };
};
