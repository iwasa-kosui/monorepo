import { type RefObject, useEffect } from 'react';

/**
 * 入力欄の高さを、折り返した行数に合わせる。
 * 幅が変わると折り返しも変わるので、そのときも決め直す。
 * CSS で max-height を指定した入力欄は、その高さを超えた分を中でスクロールする。
 */
export const useAutoHeight = (ref: RefObject<HTMLTextAreaElement | null>, value: string): void => {
  useEffect(() => {
    const textarea = ref.current;
    if (textarea === null) {
      return;
    }
    const fit = () => {
      textarea.style.height = 'auto';
      textarea.style.height = `${textarea.scrollHeight}px`;
    };
    fit();
    if (typeof ResizeObserver === 'undefined') {
      return;
    }
    let width = textarea.clientWidth;
    const observer = new ResizeObserver(() => {
      if (textarea.clientWidth !== width) {
        width = textarea.clientWidth;
        fit();
      }
    });
    observer.observe(textarea);
    return () => observer.disconnect();
  }, [ref, value]);
};
