import { useId, useState } from 'react';

import { button, focusRing } from './dads.ts';
import type { InstallPrompt } from './useInstallPrompt.ts';

/** iOS の共有ボタン（四角から上向きの矢印） */
const ShareIcon = () => (
  <svg aria-hidden='true' viewBox='0 0 24 24' className='inline size-5 -translate-y-0.5 fill-current'>
    <path d='M12 2.6 7.3 7.3l1.4 1.4L11 6.4V15h2V6.4l2.3 2.3 1.4-1.4zM5 10v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V10h-3v2h1v8H7v-8h1v-2z' />
  </svg>
);

/**
 * 「ホーム画面に追加」の案内。次からすぐ開けることを伝え、続けて使ってもらう。
 * 一覧の邪魔をしないよう、地図の上に小さく浮かせる（置き場所は呼ぶ側が className で決める）。
 * Android や PC の Chrome ではブラウザの確認画面を出し、iPhone では共有メニューからの手順を見せる。
 */
export const InstallBanner = (
  { prompt, narrow, className }: Readonly<{ prompt: InstallPrompt; narrow: boolean; className: string }>,
) => {
  const textId = useId();
  const [howTo, setHowTo] = useState(false);
  if (!prompt.visible) return null;
  const showHowTo = prompt.method === 'ios' && (howTo || prompt.requested);

  return (
    <section
      aria-labelledby={textId}
      className={`rounded-8 border border-solid-gray-420 bg-white py-2 pl-2 pr-1 shadow-2 ${className}`}
    >
      <div className='flex items-center gap-2'>
        <img src='/icon-192.png' alt='' width='32' height='32' className='size-8 shrink-0 rounded-6' />
        <p id={textId} className='min-w-0 flex-1 text-dns-14N-130 text-solid-gray-900'>
          {narrow ? 'ホーム画面' : 'パソコン'}に追加して、次からすぐ開く
        </p>
        {prompt.method === 'prompt' && (
          <button
            type='button'
            onClick={() => void prompt.install()}
            className={`${button.solid} ${button.sm} shrink-0`}
          >
            追加
          </button>
        )}
        {prompt.method === 'ios' && !showHowTo && (
          <button
            type='button'
            onClick={() => setHowTo(true)}
            className={`${button.outline} ${button.sm} shrink-0`}
          >
            方法
          </button>
        )}
        <button
          type='button'
          onClick={prompt.dismiss}
          aria-label='閉じる'
          className={`grid size-9 shrink-0 place-items-center rounded-full text-solid-gray-700 hover:bg-solid-gray-50 ${focusRing}`}
        >
          <svg aria-hidden='true' viewBox='0 0 24 24' className='size-5 fill-current'>
            <path d='M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4l5.6 5.6L5 17.6 6.4 19l5.6-5.6 5.6 5.6 1.4-1.4-5.6-5.6z' />
          </svg>
        </button>
      </div>
      {showHowTo && (
        <ol className='mt-1 list-decimal space-y-0.5 pl-8 pr-2 text-dns-14N-130 text-solid-gray-800'>
          <li>
            共有ボタン <ShareIcon /> を押す
          </li>
          <li>「ホーム画面に追加」を選ぶ</li>
          <li>「追加」を押す</li>
        </ol>
      )}
    </section>
  );
};
