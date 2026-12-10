import { type MouseEvent, useId, useState } from 'react';

import { blueskyIntentUrl, plainShareText, xIntentUrl } from '../domain/share.ts';

type Props = {
  readonly text: string;
  /** シェアするページ */
  readonly url: string;
  /** 当たった直後なら目立たせる */
  readonly highlighted: boolean;
};

type CopyState = 'idle' | 'copied' | 'failed';

const COPY_LABELS = {
  idle: 'リンクをコピー',
  copied: 'コピーしました',
  failed: 'コピーできませんでした',
} as const satisfies Record<CopyState, string>;

/** スマホでは端末の共有メニューを、使えなければ投稿先の一覧を出す。 */
export const ShareMenu = ({ text, url, highlighted }: Props) => {
  const menuId = useId();
  const [copyState, setCopyState] = useState<CopyState>('idle');

  const shareWithDevice = (event: MouseEvent<HTMLButtonElement>) => {
    const data: ShareData = { title: 'カガツク', text: plainShareText(text, url), url };
    if (typeof navigator.share !== 'function' || !navigator.canShare(data)) {
      // popovertarget で一覧が開く
      return;
    }
    event.preventDefault();
    // 閉じられたときも reject になるが、何もしなくてよい
    navigator.share(data).catch(() => undefined);
  };

  const copy = () => {
    navigator.clipboard.writeText(plainShareText(text, url)).then(
      () => setCopyState('copied'),
      () => setCopyState('failed'),
    );
  };

  return (
    <>
      <button
        type='button'
        className={highlighted ? 'key key-highlighted' : 'key'}
        popoverTarget={menuId}
        onClick={shareWithDevice}
      >
        <span className={highlighted ? 'key-lamp key-lamp-blink' : 'key-lamp'} aria-hidden='true' />
        <svg className='key-icon' viewBox='0 0 20 20' aria-hidden='true'>
          <path className='key-icon-stroke' d='M10 13V3m-4 4l4-4 4 4M4 11v6h12v-6' />
        </svg>
        {highlighted ? '当たりをシェア' : 'シェア'}
      </button>
      <div id={menuId} className='share-menu' popover='auto' onToggle={() => setCopyState('idle')}>
        <p className='share-preview'>{text}</p>
        <a href={xIntentUrl(text, url)} target='_blank' rel='noopener noreferrer'>
          X で投稿
        </a>
        <a href={blueskyIntentUrl(text, url)} target='_blank' rel='noopener noreferrer'>
          Bluesky で投稿
        </a>
        <button type='button' onClick={copy}>
          {COPY_LABELS[copyState]}
        </button>
      </div>
    </>
  );
};
