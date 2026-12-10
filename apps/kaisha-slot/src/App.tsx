import { type MouseEvent, useEffect, useReducer, useState } from 'react';

import { BACKS, COMPANIES, companyName, FRONTS } from './domain/company.ts';
import { shareText } from './domain/share.ts';
import { initialSlotState, isSpinning, type Outcome, outcomeOf, slotReducer, type SlotState } from './domain/slot.ts';
import type { Mood, PickTarget, ReelId } from './scene/slotScene.ts';
import { ShareMenu } from './ui/ShareMenu.tsx';
import { createSound } from './ui/sound.ts';
import { useSlotScene } from './ui/useSlotScene.ts';

const SYMBOLS = { front: FRONTS, back: BACKS } as const;
const PAYTABLE = COMPANIES.map(companyName);

const moodOf = (state: SlotState): Mood => {
  const outcome = outcomeOf(state);
  if (outcome.kind !== 'spinning') {
    return outcome.kind;
  }
  return state.front.status === 'stopped' || state.back.status === 'stopped' ? 'reach' : 'spinning';
};

/** ドットLEDに出す文言 */
const messageOf = (outcome: Outcome, mood: Mood): string => {
  switch (outcome.kind) {
    case 'ready':
      return 'レバーオン';
    case 'spinning':
      return mood === 'reach' ? 'リーチ' : 'ネラエ';
    case 'hit':
      return companyName(outcome.company);
    case 'miss':
      return 'ハズレ';
  }
};

/** 読み上げ用の、いまの状況 */
const statusOf = (outcome: Outcome): string => {
  switch (outcome.kind) {
    case 'ready':
      return '';
    case 'spinning':
      return '回転中';
    case 'hit':
      return `当たり。${companyName(outcome.company)}`;
    case 'miss':
      return `はずれ。${outcome.name}`;
  }
};

const nextTarget = (state: SlotState): PickTarget => {
  if (!isSpinning(state)) {
    return 'lever';
  }
  return state.front.status === 'spinning' ? 'front' : 'back';
};

const TARGET_LABELS = {
  lever: 'レバーを引く',
  front: '左のリールを止める',
  back: '右のリールを止める',
} as const satisfies Record<PickTarget, string>;

export const App = () => {
  const [state, dispatch] = useReducer(slotReducer, initialSlotState);
  const [sound] = useState(createSound);
  const [muted, setMuted] = useState(false);
  const outcome = outcomeOf(state);
  const mood = moodOf(state);

  const scene = useSlotScene({
    symbols: SYMBOLS,
    paytable: PAYTABLE,
    onStopped: (reel, index) => {
      if (reel === 'front') {
        const symbol = FRONTS[index];
        if (symbol !== undefined) {
          dispatch({ type: 'stopFront', symbol });
        }
        return;
      }
      const symbol = BACKS[index];
      if (symbol !== undefined) {
        dispatch({ type: 'stopBack', symbol });
      }
    },
  });

  // 状態から決まる表示を、React の外にある WebGL のシーンに伝える
  const { show } = scene;
  useEffect(() => {
    const current = outcomeOf(state);
    show({
      mood: moodOf(state),
      games: state.spinCount,
      hitsAt: state.hitsAt,
      message: messageOf(current, moodOf(state)),
      found: new Set(COMPANIES.flatMap((company, index) => (state.collected.has(company) ? [index] : []))),
    });
  }, [state, show]);
  useEffect(() => {
    if (mood === 'reach' || mood === 'hit' || mood === 'miss') {
      sound.play(mood);
    }
  }, [mood, sound]);
  useEffect(() => () => sound.close(), [sound]);

  const pullLever = () => {
    if (isSpinning(state)) {
      return;
    }
    scene.spin();
    dispatch({ type: 'pullLever' });
    sound.play('lever');
  };
  const stop = (reel: ReelId) => {
    if (state[reel].status !== 'spinning') {
      return;
    }
    scene.stop(reel);
    sound.play('stop');
  };
  /** 筐体のレバーやボタンを押したらそれを、ほかの場所やキーボードなら次にやることをやる */
  const operate = (event: MouseEvent) => {
    const target = scene.pick(event.clientX, event.clientY) ?? nextTarget(state);
    if (target === 'lever') {
      pullLever();
    } else {
      stop(target);
    }
  };
  const share = shareText({
    hit: outcome.kind === 'hit' ? companyName(outcome.company) : undefined,
    games: state.spinCount,
    found: state.collected.size,
    total: COMPANIES.length,
  });
  const toggleMuted = () => {
    sound.setMuted(!muted);
    setMuted(!muted);
  };

  return (
    <main>
      <h1 className='visually-hidden'>社名スロット</h1>
      <button type='button' className='cabinet' aria-label={TARGET_LABELS[nextTarget(state)]} onClick={operate}>
        <canvas ref={scene.attach} />
      </button>
      <p className='visually-hidden' role='status'>{statusOf(outcome)}</p>
      <div className='toolbar'>
        <ShareMenu text={share} highlighted={outcome.kind === 'hit'} />
        <button type='button' className='mute' aria-pressed={muted} onClick={toggleMuted}>
          消音
        </button>
      </div>
    </main>
  );
};
