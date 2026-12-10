import type { Reel } from '../domain/slot.ts';

type Props<T extends string> = {
  readonly label: string;
  readonly symbols: readonly T[];
  readonly reel: Reel<T>;
  readonly onStop: () => void;
};

export const ReelView = <T extends string>({ label, symbols, reel, onStop }: Props<T>) => (
  <div className='reel'>
    <div className='reel-window' aria-label={label} aria-busy={reel.status === 'spinning'}>
      {reel.status === 'spinning'
        ? (
          // 同じ並びを2回繰り返し、半分だけ流すと継ぎ目なく回って見える
          <div className='reel-strip' aria-hidden='true'>
            {[...symbols, ...symbols].map((symbol, i) => <span key={i}>{symbol}</span>)}
          </div>
        )
        : <span className='reel-symbol'>{reel.symbol}</span>}
    </div>
    <button
      type='button'
      className='stop-button'
      onClick={onStop}
      disabled={reel.status !== 'spinning'}
    >
      ストップ
    </button>
  </div>
);
