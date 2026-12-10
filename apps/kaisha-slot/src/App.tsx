import { useEffect, useReducer, useState } from 'react';

import { BACKS, FRONTS } from './domain/company.ts';
import { initialSlotState, isSpinning, outcomeOf, slotReducer, type SlotState } from './domain/slot.ts';
import type { Mood, ReelId } from './scene/slotScene.ts';
import { CollectionView } from './ui/CollectionView.tsx';
import { OutcomeView } from './ui/OutcomeView.tsx';
import { createSound } from './ui/sound.ts';
import { useSlotScene } from './ui/useSlotScene.ts';

const SYMBOLS = { front: FRONTS, back: BACKS } as const;

const moodOf = (state: SlotState): Mood => {
  const outcome = outcomeOf(state);
  if (outcome.kind !== 'spinning') {
    return outcome.kind;
  }
  return state.front.status === 'stopped' || state.back.status === 'stopped' ? 'reach' : 'spinning';
};

export const App = () => {
  const [state, dispatch] = useReducer(slotReducer, initialSlotState);
  const [sound] = useState(createSound);
  const [muted, setMuted] = useState(false);
  const outcome = outcomeOf(state);
  const mood = moodOf(state);

  const scene = useSlotScene({
    symbols: SYMBOLS,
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

  // 状態から決まる演出を、React の外にある WebGL のシーンと効果音に伝える
  const { setMood } = scene;
  useEffect(() => {
    setMood(mood);
    if (mood === 'reach' || mood === 'hit' || mood === 'miss') {
      sound.play(mood);
    }
  }, [mood, setMood, sound]);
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
  const toggleMuted = () => {
    sound.setMuted(!muted);
    setMuted(!muted);
  };
  /** 画面を押したときは、次にやることをやる */
  const advance = () => {
    if (!isSpinning(state)) {
      pullLever();
    } else if (state.front.status === 'spinning') {
      stop('front');
    } else {
      stop('back');
    }
  };

  return (
    <main className='app'>
      <h1 className='visually-hidden'>社名スロット</h1>
      <canvas
        ref={scene.attach}
        className='stage'
        role='img'
        aria-label='社名スロットの筐体。2つのリールが並んでいる'
        onClick={advance}
      />
      <div className='controls'>
        <button
          type='button'
          className='stop'
          onClick={() => stop('front')}
          disabled={state.front.status !== 'spinning'}
        >
          左ストップ
        </button>
        <button type='button' className='lever' onClick={pullLever} disabled={isSpinning(state)}>
          レバー
        </button>
        <button type='button' className='stop' onClick={() => stop('back')} disabled={state.back.status !== 'spinning'}>
          右ストップ
        </button>
      </div>
      <OutcomeView outcome={outcome} />
      <p className='meta'>
        <span>{state.spinCount} 回転</span>
        <button type='button' className='mute' aria-pressed={muted} onClick={toggleMuted}>
          {muted ? '音を出す' : '音を消す'}
        </button>
      </p>
      <CollectionView collected={state.collected} />
      <p className='note'>
        収録している社名は実在する会社です。事業の説明は概要なので、正確な情報は各社の公式サイトで確認してください。
      </p>
    </main>
  );
};
