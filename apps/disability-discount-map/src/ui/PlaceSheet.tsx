import { type Ref, useEffect, useRef } from 'react';

import type { Place } from '../domain/place.ts';
import { focusRing } from './dads.ts';
import { buildPopup, type PopupActions } from './popup.ts';

type Props = Readonly<{
  ref: Ref<HTMLElement>;
  place: Place;
  actions: PopupActions;
  onClose: () => void;
}>;

/**
 * スマホで選んだ場所の詳しい情報を、地図の吹き出しの代わりに画面の下に出す。
 * 中身は PC の吹き出しと同じ buildPopup で組み立てる。
 */
export const PlaceSheet = ({ ref, place, actions, onClose }: Props) => {
  const bodyRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    body.replaceChildren(buildPopup(place, actions));
    body.scrollTop = 0;
  }, [place, actions]);

  // 開いた場所を読み上げで伝え、キーボードでもすぐ中を操作できるようにする
  useEffect(() => {
    panelRef.current?.focus({ preventScroll: true });
  }, [place.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <section
      ref={(node) => {
        panelRef.current = node;
        if (typeof ref === 'function') ref(node);
        else if (ref) ref.current = node;
      }}
      tabIndex={-1}
      aria-label={`${place.name}の詳細`}
      className='absolute inset-x-0 bottom-0 z-[750] flex max-h-[60%] flex-col rounded-t-16 bg-white shadow-[0_-2px_12px_rgb(0_0_0/0.18)] outline-none'
    >
      <button
        type='button'
        onClick={onClose}
        aria-label='詳細を閉じる'
        className={`absolute right-3 top-3 z-10 grid size-11 place-items-center rounded-full bg-solid-gray-50 text-solid-gray-900 hover:bg-solid-gray-100 ${focusRing}`}
      >
        <svg aria-hidden='true' viewBox='0 0 24 24' className='size-6 fill-current'>
          <path d='M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4l5.6 5.6L5 17.6 6.4 19l5.6-5.6 5.6 5.6 1.4-1.4-5.6-5.6z' />
        </svg>
      </button>
      <div ref={bodyRef} className='place-sheet-body min-h-0 overflow-y-auto overscroll-contain px-5 pb-5 pt-4' />
    </section>
  );
};
