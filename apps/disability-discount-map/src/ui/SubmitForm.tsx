import { type FormEvent, useEffect, useRef, useState } from 'react';

import { Genre, type GenreId } from '../domain/genre.ts';
import { Submission, type SubmissionInput } from '../domain/submission.ts';
import { postSubmission } from './api.ts';
import { button, checkbox, input, label, select, textarea } from './dads.ts';

export type SubmitDraft = Readonly<{
  lat: number;
  lon: number;
  name: string;
  genre: GenreId;
  osmId: string | undefined;
}>;

type Props = Readonly<{
  draft: SubmitDraft;
  onClose: () => void;
  onSubmitted: () => void;
}>;

export const SubmitForm = ({ draft, onClose, onSubmitted }: Props) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(draft.name);
  const [genre, setGenre] = useState<GenreId>(draft.genre);
  const [target, setTarget] = useState<SubmissionInput['target']>('disabled');
  const [discount, setDiscount] = useState('');
  const [note, setNote] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState<string | undefined>(undefined);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(undefined);
    const parsed = Submission.parseInput({
      name,
      genre,
      lat: draft.lat,
      lon: draft.lon,
      target,
      discount,
      note,
      osmId: draft.osmId,
    });
    if (!parsed.success) {
      setError(
        parsed.error.issues
          .map((i) => {
            const field = { name: '場所の名前', discount: '料金', note: '補足' }[String(i.path[0])]
              ?? String(i.path[0]);
            return `${field}: ${i.message === 'URL は書けません' ? i.message : '入力を確かめてください'}`;
          })
          .join(' / '),
      );
      return;
    }
    setSending(true);
    try {
      await postSubmission(parsed.data);
      onSubmitted();
    } catch (err) {
      setError(err instanceof Error ? err.message : '投稿できませんでした');
    } finally {
      setSending(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      className='m-auto w-[min(36rem,calc(100vw-2rem))] rounded-8 p-0 font-sans text-solid-gray-800 shadow-4 backdrop:bg-opacity-gray-500'
      aria-labelledby='submit-title'
    >
      <form onSubmit={submit} className='space-y-6 p-6'>
        <h2 id='submit-title' className='text-std-22B-150 text-solid-gray-900'>割引情報を投稿する</h2>
        <p className='text-std-16N-170'>
          投稿はすぐ地図に「利用者の投稿（未確認）」として載ります。ほかの人が見て役立つよう、実際に使えた割引を書いてください。
        </p>
        <label className='block'>
          <span className={label}>場所の名前</span>
          <input
            required
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={`mt-2 ${input}`}
            placeholder='例: ○○市立美術館'
          />
        </label>
        <label className='block'>
          <span className={label}>ジャンル</span>
          <select
            value={genre}
            onChange={(e) => setGenre(Genre.schema.parse(e.target.value))}
            className={`mt-2 ${select}`}
          >
            {Genre.all().map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
          </select>
        </label>
        <fieldset>
          <legend className={label}>だれの割引か</legend>
          <div className='mt-2 flex flex-wrap gap-x-6 gap-y-1'>
            {([['disabled', '本人'], ['assistant', '介助者'], ['both', '本人と介助者']] as const).map(([v, text]) => (
              <label key={v} className='flex items-center gap-2 py-1 text-std-16N-170'>
                <input
                  type='radio'
                  name='target'
                  value={v}
                  checked={target === v}
                  onChange={() => setTarget(v)}
                  className={checkbox}
                />
                {text}
              </label>
            ))}
          </div>
        </fieldset>
        <label className='block'>
          <span className={label}>割引後の料金</span>
          <input
            required
            maxLength={30}
            value={discount}
            onChange={(e) => setDiscount(e.target.value)}
            className={`mt-2 ${input}`}
            placeholder='例: 無料、500円、半額'
          />
        </label>
        <label className='block'>
          <span className={label}>条件・補足（任意）</span>
          <textarea
            maxLength={200}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            className={`mt-2 ${textarea}`}
            placeholder='例: 障害者手帳の提示が必要。特別展は対象外。2026年12月に利用'
          />
        </label>
        <p className='text-dns-14N-130 text-solid-gray-700'>
          位置: {draft.lat.toFixed(5)}, {draft.lon.toFixed(5)}
          {draft.osmId ? `（OSM: ${draft.osmId}）` : ''}
        </p>
        <label className='flex items-start gap-3 text-std-16N-170'>
          <input
            type='checkbox'
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className={`${checkbox} mt-0.5`}
          />
          <span>
            個人名や連絡先、URL は書きません。投稿は誰でも見られ、通報が重なると非表示になることに同意します。
          </span>
        </label>
        {error && (
          <p
            className='rounded-8 border border-error-1 bg-red-50 px-4 py-3 text-std-16N-170 text-red-1000'
            role='alert'
          >
            {error}
          </p>
        )}
        <div className='flex flex-wrap justify-end gap-3'>
          <button
            type='button'
            onClick={() => dialogRef.current?.close()}
            className={`${button.outline} ${button.md}`}
          >
            やめる
          </button>
          <button
            type='submit'
            disabled={!agreed || sending}
            className={`${button.solid} ${button.md}`}
          >
            {sending ? '送信中…' : '投稿する'}
          </button>
        </div>
      </form>
    </dialog>
  );
};
