/** 発振器ひとつ分の音。voices を増やすと、少しずつずらして重ねた厚い音になる */
export type Tone = {
  readonly frequency: number;
  /** length のあいだに、この高さまで滑らせる */
  readonly to?: number;
  readonly at?: number;
  readonly length: number;
  readonly wave?: OscillatorType;
  readonly gain?: number;
  /** 鳴り始めてから一番大きくなるまでの秒数 */
  readonly attack?: number;
  /** 減衰させずに鳴らし続け、length の終わりでぶつっと切る。DAW で切り貼りした音になる */
  readonly gate?: boolean;
  readonly voices?: number;
  /** 重ねた音どうしのずれ（セント） */
  readonly spread?: number;
  /** 重ねた音を左右に広げる幅。0 で真ん中、1 で両端まで */
  readonly width?: number;
  /** 左右の位置。-1 が左、1 が右 */
  readonly pan?: number;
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
  /**
   * FM 合成。ratio 倍の正弦波で周波数を揺らし、index の深さから decay 秒で浅くする。
   * デジタルのシンセがデジタルだと分かった頃の、硬くきらびやかな音になる
   */
  readonly fm?: { readonly ratio: number; readonly index: number; readonly decay: number };
};

/** 白色雑音をフィルタに通した音。打楽器や機械の音に使う */
export type Noise = {
  readonly at?: number;
  readonly length: number;
  readonly gain?: number;
  readonly attack?: number;
  readonly filter: BiquadFilterType;
  readonly frequency: number;
  readonly to?: number;
  readonly q?: number;
  readonly pan?: number;
  readonly wet?: number;
};

export type Synth = {
  readonly tone: (tone: Tone) => void;
  readonly noise: (noise: Noise) => void;
};

/** 音名から周波数。C4 = 261.63Hz を 0 とした半音の数 */
export const pitch = (semitones: number): number => 261.63 * 2 ** (semitones / 12);
