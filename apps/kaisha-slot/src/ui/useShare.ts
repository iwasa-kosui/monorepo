import { useState } from 'react';

import { plainShareText } from '../domain/share.ts';

export type CopyState = 'idle' | 'copied' | 'failed';

export const COPY_LABELS = {
  idle: 'リンクをコピー',
  copied: 'コピーしました',
  failed: 'コピーできませんでした',
} as const satisfies Record<CopyState, string>;

/** 端末の共有メニューが使えるか。使えなければ、投稿先を並べる */
export const canShareWithDevice = (data: ShareData): boolean =>
  typeof navigator.share === 'function' && navigator.canShare(data);

export const useShare = (text: string, url: string) => {
  const [copyState, setCopyState] = useState<CopyState>('idle');
  // url を別に渡すと、iOS から X などに送ったときに本文が落ちて URL だけになる。
  // 本文の中に URL を入れて、テキストだけを渡す（X もリンクのカードを出す）
  const data: ShareData = { text: plainShareText(text, url) };
  return {
    data,
    copyState,
    resetCopy: () => setCopyState('idle'),
    copy: () => {
      navigator.clipboard.writeText(plainShareText(text, url)).then(
        () => setCopyState('copied'),
        () => setCopyState('failed'),
      );
    },
    /** 端末の共有メニューを出す。閉じられたときも reject になるが、何もしなくてよい */
    shareWithDevice: () => {
      navigator.share(data).catch(() => undefined);
    },
  };
};
