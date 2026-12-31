import { mountShore } from '@shore/mount';
import { EYE_PATH, SHELL_PATH } from '@shore/shrimp';
import { useEffect, useRef } from 'react';

import type { RunState } from '../../shared/api.ts';

export const Shrimp = () => (
  <svg className='shrimp' aria-hidden viewBox='0 0 20 20' shapeRendering='crispEdges'>
    <path className='shrimp-shell' d={SHELL_PATH} />
    <path className='shrimp-eye' d={EYE_PATH} />
  </svg>
);

/** kosui.me と同じ波打ち際。WebGL が使えなければ、静止したエビだけが見える */
export const Shore = (props: Readonly<{ variant: 'home' | 'article' }>) => {
  const hero = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!hero.current || !canvas.current || !slot.current || !button.current) return undefined;
    return mountShore({ hero: hero.current, canvas: canvas.current, slot: slot.current, button: button.current });
  }, []);
  return (
    <div ref={hero} className='shore' data-variant={props.variant}>
      <canvas ref={canvas} aria-hidden />
      <div ref={slot} className='shore-slot'>
        <button ref={button} type='button' className='shore-shrimp' tabIndex={-1} aria-label='エビ'>
          <Shrimp />
        </button>
      </div>
    </div>
  );
};

/** 配備の進み具合。エビが波に運ばれて、終わると岸に着く */
export const Tide = (props: Readonly<{ state: RunState; label: string; logUrl: string | null }>) => (
  <div className='tide' data-state={props.state}>
    <div className='tide-water' aria-hidden>
      <span className='tide-shrimp'>
        <Shrimp />
      </span>
      <svg viewBox='0 0 400 24' preserveAspectRatio='none'>
        <path d='M0 9 Q25 1 50 9 T100 9 T150 9 T200 9 T250 9 T300 9 T350 9 T400 9 V24 H0Z' />
      </svg>
    </div>
    <p role='status'>
      {props.label}
      {props.state === 'failure' && props.logUrl !== null && (
        <>
          <a href={props.logUrl} target='_blank' rel='noreferrer'>ログを見る</a>
        </>
      )}
    </p>
  </div>
);
