/**
 * デジタル庁デザインシステム（DADS）の部品のクラス。
 * digital-go-jp/design-system-example-components の Button / Input / Select / Checkbox / Link に合わせている。
 */

export const focusRing =
  'focus-visible:outline focus-visible:outline-4 focus-visible:outline-black focus-visible:outline-offset-[calc(2/16*1rem)] focus-visible:ring-[calc(2/16*1rem)] focus-visible:ring-yellow-300';

const buttonBase =
  `inline-flex items-center justify-center gap-x-1 max-w-full underline-offset-[calc(3/16*1rem)] ${focusRing} disabled:pointer-events-none`;

export const button = {
  solid:
    `${buttonBase} border-4 border-double border-transparent bg-key-900 text-white hover:bg-key-1000 hover:underline active:bg-key-1200 disabled:bg-solid-gray-300 disabled:text-solid-gray-50`,
  outline:
    `${buttonBase} border border-current bg-white text-key-900 hover:bg-key-200 hover:text-key-1000 hover:underline active:bg-key-300 disabled:text-solid-gray-300`,
  text:
    `${buttonBase} text-key-900 underline hover:bg-key-50 hover:text-key-1000 hover:decoration-[calc(3/16*1rem)] active:bg-key-100 focus-visible:bg-yellow-300 disabled:text-solid-gray-300`,
  md: 'min-h-12 rounded-8 px-4 py-2 text-oln-16B-100',
  sm: 'min-h-9 rounded-6 px-3 py-0.5 text-oln-16B-100',
} as const;

const fieldFocus =
  'focus:outline focus:outline-4 focus:outline-black focus:outline-offset-[calc(2/16*1rem)] focus:ring-[calc(2/16*1rem)] focus:ring-yellow-300';

export const input =
  `h-12 w-full rounded-8 border border-solid-gray-600 bg-white px-4 text-oln-16N-100 text-solid-gray-800 placeholder:text-solid-gray-536 hover:border-black ${fieldFocus}`;

export const select =
  `h-12 w-full appearance-none rounded-8 border border-solid-gray-600 bg-white pl-4 pr-10 text-oln-16N-100 text-solid-gray-800 hover:border-black ${fieldFocus} bg-[url("data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='0%200%2024%2024'%3E%3Cpath%20fill='%231a1a1a'%20d='M12%2017.1%203%208l1-1%208%208%208-8%201%201z'/%3E%3C/svg%3E")] bg-no-repeat bg-[length:1rem_1rem] bg-[position:right_1rem_center] forced-colors:appearance-auto forced-colors:bg-none`;

export const textarea =
  `w-full rounded-8 border border-solid-gray-600 bg-white px-4 py-3 text-std-16N-170 text-solid-gray-800 placeholder:text-solid-gray-536 hover:border-black ${fieldFocus}`;

/** チェックボックスとラジオボタン（ネイティブの部品にキーカラーと DADS のフォーカスを当てる） */
export const checkbox = `size-6 shrink-0 accent-key-900 ${fieldFocus}`;

export const link =
  'text-blue-1000 underline underline-offset-[calc(3/16*1rem)] visited:text-magenta-900 hover:decoration-[calc(3/16*1rem)] focus-visible:rounded-4 focus-visible:outline focus-visible:outline-4 focus-visible:outline-black focus-visible:outline-offset-[calc(2/16*1rem)] focus-visible:bg-yellow-300 focus-visible:ring-[calc(2/16*1rem)] focus-visible:ring-yellow-300';

export const label = 'block text-std-16B-170 text-solid-gray-800';
