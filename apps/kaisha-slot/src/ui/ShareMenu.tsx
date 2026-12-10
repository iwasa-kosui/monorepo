import { type MouseEvent, useId } from 'react';

import { blueskyIntentUrl, xIntentUrl } from '../domain/share.ts';
import { canShareWithDevice, COPY_LABELS, useShare } from './useShare.ts';

type Props = {
  readonly text: string;
  /** シェアするページ */
  readonly url: string;
  /** 当たった直後なら目立たせる */
  readonly highlighted: boolean;
};

/** スマホでは端末の共有メニューを、使えなければ投稿先の一覧を出す。 */
export const ShareMenu = ({ text, url, highlighted }: Props) => {
  const menuId = useId();
  const share = useShare(text, url);

  const shareWithDevice = (event: MouseEvent<HTMLButtonElement>) => {
    if (!canShareWithDevice(share.data)) {
      // popovertarget で一覧が開く
      return;
    }
    event.preventDefault();
    share.shareWithDevice();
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
      <div id={menuId} className='share-menu' popover='auto' onToggle={share.resetCopy}>
        <p className='share-preview'>{text}</p>
        <a href={xIntentUrl(text, url)} target='_blank' rel='noopener noreferrer'>
          X で投稿
        </a>
        <a href={blueskyIntentUrl(text, url)} target='_blank' rel='noopener noreferrer'>
          Bluesky で投稿
        </a>
        <button type='button' onClick={share.copy}>
          {COPY_LABELS[share.copyState]}
        </button>
      </div>
    </>
  );
};
