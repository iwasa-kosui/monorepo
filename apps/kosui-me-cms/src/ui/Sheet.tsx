import { X } from 'lucide-react';
import { type ReactNode, useEffect, useRef } from 'react';

/** 画面の下から出す。閉じたら中身ごと消えるように、開いている間だけ描画する */
export const Sheet = (props: Readonly<{ title: string; onClose: () => void; children: ReactNode }>) => {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className='sheet'
      aria-label={props.title}
      onCancel={(event) => {
        event.preventDefault();
        props.onClose();
      }}
      onClick={(event) => {
        if (event.target === ref.current) props.onClose();
      }}
    >
      <div className='sheet-body'>
        <header className='sheet-header'>
          <h2>{props.title}</h2>
          <button type='button' className='icon-button' aria-label='閉じる' onClick={props.onClose}>
            <X />
          </button>
        </header>
        {props.children}
      </div>
    </dialog>
  );
};
