import { type ReactNode, useEffect, useId, useRef } from 'react';

import { focusRing } from './dads.ts';
import { FaqList } from './SiteLinks.tsx';

const LINKS = [
  { href: '/discounts/', label: '障害者割引一覧' },
  { href: '/discounts/#prefectures', label: '都道府県から探す' },
  { href: '/discounts/#categories', label: '施設の種類から探す' },
  { href: '/changelog/', label: '更新履歴' },
  { href: '/contact/', label: 'お問い合わせ' },
  { href: '/privacy/', label: 'プライバシーポリシー' },
] as const;

const row =
  `flex min-h-12 w-full cursor-pointer items-center px-5 py-2 text-std-16B-170 text-solid-gray-900 hover:bg-solid-gray-50 hover:underline focus-visible:-outline-offset-4 focus-visible:outline focus-visible:outline-4 focus-visible:outline-black focus-visible:bg-yellow-300`;
const detailsBody = 'space-y-3 px-5 pb-4 text-std-16N-170';

/** スマホのメニュー。フッターは検索結果の最後にあって届きにくいので、検索バーからほかのページを開けるようにする */
export const MenuDialog = ({ about, onClose }: Readonly<{ about: ReactNode; onClose: () => void }>) => {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      // 外側（背景）を押したら閉じる
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
      aria-labelledby={titleId}
      className='mx-auto mb-auto mt-3 max-h-[calc(100dvh-1.5rem)] w-[calc(100vw-1.5rem)] max-w-md overflow-y-auto overscroll-contain rounded-16 p-0 font-sans text-solid-gray-800 shadow-4 backdrop:bg-opacity-gray-500'
    >
      <header className='flex items-center justify-between py-2 pl-5 pr-3'>
        <h2 id={titleId} className='text-std-20B-150 text-solid-gray-900'>メニュー</h2>
        <button
          type='button'
          onClick={() => ref.current?.close()}
          aria-label='メニューを閉じる'
          className={`grid size-11 place-items-center rounded-full bg-solid-gray-50 text-solid-gray-900 hover:bg-solid-gray-100 ${focusRing}`}
        >
          <svg aria-hidden='true' viewBox='0 0 24 24' className='size-6 fill-current'>
            <path d='M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z' />
          </svg>
        </button>
      </header>
      <ul className='divide-y divide-solid-gray-200 border-t border-solid-gray-200 pb-2'>
        {LINKS.map((l) => (
          <li key={l.href}>
            <a href={l.href} className={row}>{l.label}</a>
          </li>
        ))}
        <li>
          <details>
            <summary className={`${row} list-item leading-8`}>よくある質問</summary>
            <div className={detailsBody}>
              <FaqList />
            </div>
          </details>
        </li>
        <li>
          <details>
            <summary className={`${row} list-item leading-8`}>このサイトについて</summary>
            <div className={detailsBody}>{about}</div>
          </details>
        </li>
      </ul>
    </dialog>
  );
};
