import { useId, useState } from 'react';

import { button } from './dads.ts';
import type { InstallPrompt } from './useInstallPrompt.ts';

/** iOS の共有ボタン（四角から上向きの矢印） */
const ShareIcon = () => (
  <svg aria-hidden='true' viewBox='0 0 24 24' className='inline size-5 -translate-y-0.5 fill-current'>
    <path d='M12 2.6 7.3 7.3l1.4 1.4L11 6.4V15h2V6.4l2.3 2.3 1.4-1.4zM5 10v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V10h-3v2h1v8H7v-8h1v-2z' />
  </svg>
);

/**
 * 「ホーム画面に追加」の案内。次からアプリのようにすぐ開けることを伝え、続けて使ってもらう。
 * Android や PC の Chrome ではブラウザの確認画面を出し、iPhone では共有メニューからの手順を見せる。
 */
export const InstallBanner = (
  { prompt, narrow }: Readonly<{ prompt: InstallPrompt; narrow: boolean }>,
) => {
  const headingId = useId();
  const [howTo, setHowTo] = useState(false);
  if (!prompt.visible) return null;
  const where = narrow ? 'ホーム画面' : 'パソコン';
  const showHowTo = prompt.method === 'ios' && (howTo || prompt.requested);

  return (
    <section
      aria-labelledby={headingId}
      className='mx-4 mt-3 rounded-8 border border-key-900 bg-key-50 px-4 py-3 md:mx-6'
    >
      <div className='flex items-start gap-3'>
        <img src='/icon-192.png' alt='' width='40' height='40' className='size-10 shrink-0 rounded-8' />
        <div className='min-w-0 flex-1'>
          <h2 id={headingId} className='text-std-16B-170 text-solid-gray-900'>
            {narrow ? 'ホーム画面に追加' : 'アプリとして追加'}
          </h2>
          <p className='text-dns-14N-130 text-solid-gray-800'>
            {where}のアイコンから、次からすぐに地図を開けます。
          </p>
        </div>
      </div>
      {showHowTo && (
        <ol className='mt-2 list-decimal space-y-1 pl-6 text-std-16N-170 text-solid-gray-800'>
          <li>
            画面の下（iPad は上）にある共有ボタン <ShareIcon /> を押す
          </li>
          <li>メニューから「ホーム画面に追加」を選ぶ</li>
          <li>右上の「追加」を押す</li>
        </ol>
      )}
      <div className='mt-2 flex flex-wrap justify-end gap-2'>
        <button type='button' onClick={prompt.dismiss} className={`${button.text} ${button.sm}`}>
          {showHowTo ? '閉じる' : '今はしない'}
        </button>
        {prompt.method === 'prompt' && (
          <button
            type='button'
            onClick={() => void prompt.install()}
            className={`${button.solid} ${button.sm}`}
          >
            追加する
          </button>
        )}
        {prompt.method === 'ios' && !showHowTo && (
          <button
            type='button'
            onClick={() => setHowTo(true)}
            className={`${button.solid} ${button.sm}`}
          >
            追加のしかた
          </button>
        )}
      </div>
    </section>
  );
};
