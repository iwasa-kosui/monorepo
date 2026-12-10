import { useReducer } from 'react';

import { BACKS, FRONTS } from './domain/company.ts';
import { pickRandom, type RandomSource } from './domain/random.ts';
import { initialSlotState, isSpinning, outcomeOf, slotReducer } from './domain/slot.ts';
import { CollectionView } from './ui/CollectionView.tsx';
import { OutcomeView } from './ui/OutcomeView.tsx';
import { ReelView } from './ui/ReelView.tsx';

type Props = {
  readonly random?: RandomSource;
};

export const App = ({ random = Math.random }: Props) => {
  const [state, dispatch] = useReducer(slotReducer, initialSlotState);
  const outcome = outcomeOf(state);

  return (
    <main className='app'>
      <h1>社名スロット</h1>
      <div className={`machine machine-${outcome.kind}`}>
        <div className='plate'>株式会社</div>
        <div className='reels'>
          <ReelView
            label='社名の前半'
            symbols={FRONTS}
            reel={state.front}
            onStop={() => dispatch({ type: 'stopFront', symbol: pickRandom(FRONTS, random) })}
          />
          <ReelView
            label='社名の後半'
            symbols={BACKS}
            reel={state.back}
            onStop={() => dispatch({ type: 'stopBack', symbol: pickRandom(BACKS, random) })}
          />
        </div>
        <OutcomeView outcome={outcome} />
        <button
          type='button'
          className='lever'
          onClick={() => dispatch({ type: 'pullLever' })}
          disabled={isSpinning(state)}
        >
          レバーを引く
        </button>
        <p className='count'>{state.spinCount} 回目</p>
      </div>
      <CollectionView collected={state.collected} />
      <p className='note'>
        収録している社名は実在する会社です。事業の説明は概要なので、正確な情報は各社の公式サイトで確認してください。
      </p>
    </main>
  );
};
