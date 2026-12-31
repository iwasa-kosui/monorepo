import { useState } from 'react';

import { type Collection, type Meta, sitePath, slugFor, THEMES, toJst } from '../../shared/content.ts';
import { messageOf } from '../api.ts';
import { Sheet } from './Sheet.tsx';

type Changes = { readonly [K in keyof Meta]?: Meta[K] | undefined };

const toLocal = (value: string | undefined): string => {
  const date = new Date(value ?? '');
  return Number.isNaN(date.getTime()) ? '' : toJst(date).slice(0, 16);
};
const fromLocal = (value: string): string => `${value.length === 16 ? `${value}:00` : value}+09:00`;

const orUndefined = (value: string): string | undefined => value === '' ? undefined : value;

export const MetaSheet = (
  props: Readonly<{
    collection: Collection;
    meta: Meta;
    /** まだ公開していない記事。URL と日付を変えられる */
    isNew: boolean;
    onChange: (changes: Changes) => void;
    onClose: () => void;
    onDiscard: (() => Promise<void>) | undefined;
  }>,
) => {
  const { meta, onChange, collection } = props;
  const [error, setError] = useState<string | null>(null);
  const slug = meta.slug ?? '';
  const name = slug.split('/').at(-1) ?? '';
  const themes = meta.themes ?? [];

  return (
    <Sheet title='記事の設定' onClose={props.onClose}>
      <label className='field'>
        説明
        <textarea
          rows={4}
          placeholder='検索結果と SNS に表示する文'
          value={meta.description ?? ''}
          onChange={(event) => onChange({ description: event.target.value.replaceAll('\n', '') })}
        />
      </label>
      {collection !== 'resume' && (
        <>
          <fieldset className='field'>
            <legend>テーマ</legend>
            <div className='chips'>
              {THEMES.map(({ value, label }) => (
                <button
                  key={value}
                  type='button'
                  aria-pressed={themes.includes(value)}
                  onClick={() => {
                    const next = themes.includes(value) ? themes.filter((t) => t !== value) : [...themes, value];
                    onChange({ themes: next.length > 0 ? next : undefined });
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
          <label className='field'>
            公開日時（日本時間）
            <input
              type='datetime-local'
              value={toLocal(meta.date)}
              onChange={(event) => {
                if (event.target.value === '') return;
                const date = fromLocal(event.target.value);
                onChange({ date, ...(props.isNew ? { slug: slugFor(collection, date, name) } : {}) });
              }}
            />
          </label>
          {props.isNew
            ? (
              <label className='field'>
                URL の末尾
                <input
                  type='text'
                  autoCapitalize='off'
                  autoCorrect='off'
                  spellCheck={false}
                  value={name}
                  onChange={(event) =>
                    onChange({
                      slug: slugFor(
                        collection,
                        meta.date ?? toJst(new Date()),
                        event.target.value.trim().replaceAll('/', '-'),
                      ),
                    })}
                />
                <span className='hint'>kosui.me{sitePath(collection, slug)}</span>
              </label>
            )
            : <p className='hint'>URL: kosui.me{sitePath(collection, slug)}</p>}
          <label className='field'>
            OGP 画像の中のタイトル
            <textarea
              rows={3}
              placeholder={meta.title ?? ''}
              value={meta.ogTitle ?? ''}
              onChange={(event) => onChange({ ogTitle: orUndefined(event.target.value) })}
            />
            <span className='hint'>改行した位置で、画像の中の文字も改行します。</span>
          </label>
          <label className='field'>
            関連記事
            <textarea
              rows={3}
              spellCheck={false}
              autoCapitalize='off'
              placeholder='posts/2026/03/03/service-based-architecture'
              defaultValue={(meta.related ?? []).join('\n')}
              onChange={(event) => {
                const related = event.target.value.split('\n').map((line) => line.trim()).filter((line) => line !== '');
                onChange({ related: related.length > 0 ? related : undefined });
              }}
            />
            <span className='hint'>1 行に 1 つずつ、記事の URL の kosui.me/ より後ろを書きます。</span>
          </label>
          <label className='switch'>
            <input
              type='checkbox'
              checked={meta.private === true}
              onChange={(event) => onChange({ private: event.target.checked ? true : undefined })}
            />
            <span>
              限定公開
              <small>一覧と検索結果に出さず、URL を知っている人だけが読めます</small>
            </span>
          </label>
          {collection === 'posts' && (
            <label className='switch'>
              <input
                type='checkbox'
                checked={meta.draft === true}
                onChange={(event) => onChange({ draft: event.target.checked ? true : undefined })}
              />
              <span>
                執筆中と表示する
                <small>公開しますが、執筆中の記事として扱います</small>
              </span>
            </label>
          )}
        </>
      )}
      {error !== null && <p className='field-error' role='alert'>{error}</p>}
      {props.onDiscard !== undefined && (
        <button
          type='button'
          className='quiet'
          onClick={() => {
            if (!window.confirm('この下書きを削除しますか？ push 済みのブランチと公開中の記事は残ります。')) return;
            props.onDiscard?.().catch((e: unknown) => setError(messageOf(e)));
          }}
        >
          下書きを削除
        </button>
      )}
    </Sheet>
  );
};
