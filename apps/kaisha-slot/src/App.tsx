import { type MouseEvent, useEffect, useReducer, useState } from 'react';

import { BACKS, COMPANIES, companyName, findCompanyBySlug, FRONTS } from './domain/company.ts';
import { shareText, shareUrl } from './domain/share.ts';
import {
  balanceOf,
  BET,
  canSpin,
  COMPLETE_BONUS,
  initialStateFor,
  isSpinning,
  justCompleted,
  type Outcome,
  outcomeOf,
  PAYOUT,
  type Reel,
  slotReducer,
  type SlotState,
} from './domain/slot.ts';
import type { Mood, PickTarget, ReelId } from './scene/slotScene.ts';
import { darkSecondsOf } from './scene/timing.ts';
import { HitSheet } from './ui/HitSheet.tsx';
import { loadGame, saveGame } from './ui/savedGame.ts';
import { ShareMenu } from './ui/ShareMenu.tsx';
import { createSound } from './ui/sound.ts';
import { useSlotScene } from './ui/useSlotScene.ts';

const SYMBOLS = { front: FRONTS, back: BACKS } as const;
const PAYTABLE = COMPANIES.map(companyName);

const READY: Outcome = { kind: 'ready' };

const moodOf = (state: SlotState, outcome: Outcome): Mood => {
  if (outcome.kind !== 'spinning') {
    return outcome.kind;
  }
  return state.front.status === 'stopped' || state.back.status === 'stopped' ? 'reach' : 'spinning';
};

/** ドットLEDに出す文言 */
const messageOf = (state: SlotState, outcome: Outcome, mood: Mood): string => {
  if (!isSpinning(state) && state.credit < BET) {
    return state.tray > 0 ? 'メダルヲイレテ' : 'メダルヲカリル';
  }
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
      return `当たり。${outcome.company.legalName}`;
    case 'miss':
      return `はずれ。${outcome.name}`;
  }
};

const nextTarget = (state: SlotState): PickTarget => {
  if (!isSpinning(state)) {
    return canSpin(state) ? 'lever' : 'insert';
  }
  return state.front.status === 'spinning' ? 'front' : 'back';
};

const TARGET_LABELS = {
  lever: 'レバーを引く',
  insert: 'メダルを入れる',
  front: '左のリールを止める',
  back: '右のリールを止める',
  slam: '台を叩く',
} as const satisfies Record<PickTarget, string>;

/** 止まっているリールの絵柄の番号。回っていれば先頭 */
const indexOnReel = <T,>(symbols: readonly T[], reel: Reel<T>): number =>
  reel.status === 'stopped' ? Math.max(0, symbols.indexOf(reel.symbol)) : 0;

/** シェアされた当たりのページ（/hit/<slug>/）から来たら、その会社をそろえた盤面で始める */
const arrivedCompany = () => {
  const match = /^\/hit\/([a-z]+)\/?$/.exec(window.location.pathname);
  return match?.[1] === undefined ? undefined : findCompanyBySlug(match[1]);
};

export const App = () => {
  const [arrived] = useState(arrivedCompany);
  const [start] = useState(() => initialStateFor(arrived, loadGame()));
  const [state, dispatch] = useReducer(slotReducer, start);
  /** 開いてからまだレバーを引いていない。セーブの続きでも、最後の当たりを光らせ直さない */
  const resumed = state.spinCount === start.spinCount;
  /** 当たりのパネルを閉じたときの回転数。次に当てるまで出さない */
  const [closedAt, setClosedAt] = useState<number | undefined>(undefined);
  const [sound] = useState(createSound);
  const [muted, setMuted] = useState(false);
  const outcome = resumed ? READY : outcomeOf(state);
  const mood = moodOf(state, outcome);

  const scene = useSlotScene({
    symbols: SYMBOLS,
    paytable: PAYTABLE,
    initial: { front: indexOnReel(FRONTS, state.front), back: indexOnReel(BACKS, state.back) },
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
    const current = resumed ? READY : outcomeOf(state);
    // シェアされた当たりのページから来たら、最初のレバーまで当たりの光り方で迎える
    const welcome = arrived !== undefined && resumed;
    const lit = welcome ? arrived : current.kind === 'hit' ? current.company : undefined;
    const completeNow = !resumed && justCompleted(state);
    const currentMood = moodOf(state, current);
    show({
      palette: completeNow ? COMPANIES.map((company) => company.colors[0]) : lit?.colors ?? [],
      complete: completeNow,
      mood: welcome ? 'hit' : currentMood,
      games: state.spinCount,
      hitsAt: state.hitsAt,
      message: welcome ? companyName(arrived) : completeNow ? 'コンプリート' : messageOf(state, current, currentMood),
      found: new Set(COMPANIES.flatMap((company, index) => (state.collected.has(company) ? [index] : []))),
      credit: state.credit,
      tray: state.tray,
    });
  }, [state, show, arrived, resumed]);
  // 止まるたびに localStorage へ残し、次に開いたときに続きから遊べるようにする
  useEffect(() => saveGame(state), [state]);
  const complete = !resumed && justCompleted(state);
  useEffect(() => {
    if (mood === 'hit') {
      // 明かりが落ちて、戻った瞬間にファンファーレ。メダルも1枚ずつ払い出す
      const dark = darkSecondsOf(complete);
      sound.play('blackout');
      if (complete) {
        sound.play('freeze');
      }
      sound.play(complete ? 'complete' : 'hit', dark);
      sound.payout(complete ? PAYOUT + COMPLETE_BONUS : PAYOUT, dark);
    } else if (mood === 'reach') {
      sound.play(mood);
    }
  }, [mood, complete, sound]);
  // 回っているリールの数だけ、モーターが鳴る
  const spinningReels = [state.front, state.back].filter((reel) => reel.status === 'spinning').length;
  useEffect(() => sound.setSpinning(spinningReels), [spinningReels, sound]);
  useEffect(() => () => sound.close(), [sound]);

  const pullLever = () => {
    if (!canSpin(state)) {
      return;
    }
    scene.spin();
    dispatch({ type: 'pullLever' });
    sound.stopMusic();
    sound.play('lever');
  };
  const stop = (reel: ReelId) => {
    if (state[reel].status !== 'spinning') {
      return;
    }
    scene.stop(reel);
    sound.play('stop');
  };
  const insert = () => {
    const next = slotReducer(state, { type: 'insert' });
    if (next === state) {
      return;
    }
    dispatch({ type: 'insert' });
    sound.play('insert');
  };
  const slam = () => {
    dispatch({ type: 'slam' });
    scene.slam(state.slams + 1);
    sound.play('slam');
  };
  /** 筐体のレバーやボタンを押したらそれを、ほかの場所やキーボードなら次にやることをやる */
  const operate = (event: MouseEvent) => {
    const target = scene.pick(event.clientX, event.clientY) ?? nextTarget(state);
    switch (target) {
      case 'lever':
        pullLever();
        break;
      case 'insert':
        insert();
        break;
      case 'slam':
        slam();
        break;
      case 'front':
      case 'back':
        stop(target);
        break;
    }
  };
  const hit = outcome.kind === 'hit' ? outcome.company : undefined;
  const share = shareText({
    hit,
    games: state.spinCount,
    found: state.collected.size,
    total: COMPANIES.length,
    balance: balanceOf(state),
    slams: state.slams,
    complete,
  });
  /** 集めた会社もメダルも消えるので、確かめてから最初に戻す */
  const reset = () => {
    if (isSpinning(state) || !window.confirm('最初からやり直しますか？集めた会社とメダルは消えます。')) {
      return;
    }
    dispatch({ type: 'reset' });
    sound.stopMusic();
  };
  /** 当たりのパネル。開いているあいだは、シェアをパネルのキーに任せる */
  const sheetOpen = hit !== undefined && closedAt !== state.spinCount;
  const toggleMuted = () => {
    sound.setMuted(!muted);
    setMuted(!muted);
  };

  return (
    <main>
      <h1 className='visually-hidden'>カガツク</h1>
      <button type='button' className='cabinet' aria-label={TARGET_LABELS[nextTarget(state)]} onClick={operate}>
        <canvas ref={scene.attach} />
      </button>
      <p className='visually-hidden' role='status'>{statusOf(outcome)}</p>
      <p className='visually-hidden'>
        クレジット{state.credit}枚、下皿{state.tray}枚、収支{balanceOf(state)}枚
      </p>
      {sheetOpen && (
        <HitSheet
          key={state.spinCount}
          company={hit}
          firstTime={state.discovered === hit}
          complete={complete}
          text={share}
          url={shareUrl({ hit })}
          onClose={() => setClosedAt(state.spinCount)}
        />
      )}
      <div className='housing toolbar'>
        {!sheetOpen && <ShareMenu text={share} url={shareUrl({ hit })} />}
        <button type='button' className='key' aria-pressed={muted} onClick={toggleMuted}>
          <span className={muted ? 'key-lamp' : 'key-lamp key-lamp-on'} aria-hidden='true' />
          <svg className='key-icon' viewBox='0 0 20 20' aria-hidden='true'>
            <path d='M3 7.5h3l4-3.5v12l-4-3.5H3z' />
            {muted
              ? <path className='key-icon-stroke' d='M13 7.5l5 5m0-5l-5 5' />
              : <path className='key-icon-stroke' d='M13 7a4 4 0 0 1 0 6m2.5-8.5a7.5 7.5 0 0 1 0 11' />}
          </svg>
          消音
        </button>
        <button type='button' className='key' disabled={isSpinning(state)} onClick={reset}>
          <svg className='key-icon' viewBox='0 0 20 20' aria-hidden='true'>
            <path className='key-icon-stroke' d='M4.5 10a5.5 5.5 0 1 0 1.8-4.1' />
            <path d='M3 3.5v5h5z' />
          </svg>
          リセット
        </button>
      </div>
    </main>
  );
};
