import { ExternalLink } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

import {
  type DeployStatus,
  type Draft,
  type PreviewStatus,
  type PublishResult,
  pushErrorOf,
  type RunState,
} from '../../shared/api.ts';
import { type Collection, type Meta, sitePath, toJst, validateMeta } from '../../shared/content.ts';
import { api, ApiError, messageOf } from '../api.ts';
import { navigate } from './router.ts';
import { Sheet } from './Sheet.tsx';
import { Tide } from './Shore.tsx';
import type { Start, useDraft } from './useDraft.ts';

type Action = 'push' | 'publish';
const POLL_MS = 8000;

/** 終わるまで、間を置いて状態を取り直す */
const usePoll = <T,>(key: string | null, load: () => Promise<T>, isDone: (value: T) => boolean): T | null => {
  const [result, setResult] = useState<Readonly<{ key: string; value: T }> | null>(null);
  useEffect(() => {
    if (key === null) return undefined;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      let done = false;
      try {
        const value = await load();
        if (!active) return;
        setResult({ key, value });
        done = isDone(value);
      } catch {
        // 一時的な失敗は、次の回で取り直す
      }
      if (active && !done) timer = setTimeout(() => void tick(), POLL_MS);
    };
    void tick();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [key]);
  return result !== null && result.key === key ? result.value : null;
};

const isFinished = (state: RunState | undefined): boolean => state === 'success' || state === 'failure';

const Published = (props: Readonly<{ result: PublishResult; path: string }>) => {
  const { sha, pull } = props.result;
  const status = usePoll<DeployStatus>(sha, () => api.deploy(sha), (s) => isFinished(s.state));
  const state = status?.state ?? 'waiting';
  return (
    <>
      <Tide
        state={state}
        logUrl={status?.logUrl ?? null}
        label={state === 'success'
          ? 'サイトに反映しました'
          : state === 'failure'
          ? 'サイトへの反映に失敗しました。公開中のサイトは前のままです'
          : 'サイトに反映しています。数分かかります'}
      />
      <a className='primary' href={`https://kosui.me${props.path}`} target='_blank' rel='noreferrer'>
        記事を開く <ExternalLink aria-hidden />
      </a>
      <p className='hint'>
        <a href={pull.url} target='_blank' rel='noreferrer'>PR #{pull.number}</a>{' '}
        を merge しました。閉じても反映は続きます。
      </p>
    </>
  );
};

export const PublishSheet = (
  props: Readonly<{
    collection: Collection;
    start: Start;
    meta: Meta;
    draft: Draft | null;
    saver: ReturnType<typeof useDraft>['saver'];
    onMeta: (changes: Partial<Meta>) => void;
    onEditMeta: () => void;
    onClose: () => void;
  }>,
) => {
  const { meta, draft, saver, collection } = props;
  const [busy, setBusy] = useState<Action | null>(null);
  const [error, setError] = useState<Readonly<{ action: Action; message: string; conflict: boolean }> | null>(null);
  const [published, setPublished] = useState<PublishResult | null>(null);
  const [revised, setRevised] = useState(false);

  const isExisting = props.start.kind === 'article'
    || (props.start.kind === 'draft' && props.start.draft.path !== null);
  const path = sitePath(collection, meta.slug ?? '');
  const problems = validateMeta(collection, meta);
  const branch = draft?.branch ?? (props.start.kind === 'draft' ? null : props.start.branch);
  const pushed = draft !== null && draft.pushedRev !== null;
  const pushError = draft === null ? null : pushErrorOf(draft);
  const dirty = draft !== null && draft.pushedRev !== draft.rev;

  const status = usePoll<PreviewStatus>(
    branch === null || published !== null ? null : `${branch}@${draft?.pushedRev ?? 0}`,
    () => api.preview(branch ?? ''),
    (s) => s.pull === null || isFinished(s.preview?.state),
  );
  const pull = status?.pull ?? null;
  const preview = status?.preview ?? null;
  const ownBranch = branch === null || branch.startsWith('cms/');

  const run = useCallback(async (action: Action, overwrite: boolean) => {
    setBusy(action);
    setError(null);
    try {
      if (action === 'publish' && revised) props.onMeta({ updatedDate: toJst(new Date()) });
      const saved = await saver.flush();
      if (saved === null) throw new Error('まだ何も変更していません');
      const input = { rev: saved.rev, overwrite };
      if (action === 'push') saver.replaceDraft((await api.push(saved.id, input)).draft);
      else setPublished(await api.publish(saved.id, input));
    } catch (e) {
      setError({ action, message: messageOf(e), conflict: e instanceof ApiError && e.code === 'conflict' });
      // merge に失敗しても push は済んでいることがあるので、下書きを読み直す
      const current = draft === null ? null : await api.draft(draft.id).catch(() => null);
      if (current !== null) saver.replaceDraft(current);
    } finally {
      setBusy(null);
    }
  }, [saver, revised, props, draft]);

  if (published !== null) {
    return (
      <Sheet title='公開しました' onClose={() => navigate('/')}>
        <Published result={published} path={path} />
        <button type='button' className='quiet' onClick={() => navigate('/')}>一覧に戻る</button>
      </Sheet>
    );
  }

  return (
    <Sheet title='公開' onClose={props.onClose}>
      {problems.length > 0 && (
        <div className='notice'>
          {problems.map((problem) => <p key={problem}>{problem}</p>)}
          <button type='button' onClick={props.onEditMeta}>記事の設定を開く</button>
        </div>
      )}
      {error !== null && (
        <div className='notice' role='alert'>
          <p>{error.message}</p>
          {error.conflict && draft !== null && draft.path !== null && (
            <button
              type='button'
              onClick={() =>
                window.confirm('別の場所での変更を、この下書きで上書きしますか？') && void run(error.action, true)}
            >
              この下書きで上書きする
            </button>
          )}
        </div>
      )}

      {error === null && pushError !== null && problems.length === 0 && (
        <div className='notice' role='alert'>
          <p>自動で push できませんでした。{pushError.message}</p>
        </div>
      )}

      <div className='destination'>
        <p>{meta.title || '無題'}</p>
        <small>kosui.me{path}</small>
      </div>

      {preview !== null && (
        <Tide
          state={preview.state}
          logUrl={preview.logUrl}
          label={preview.state === 'success'
            ? dirty && pushed ? 'プレビューがあります。そのあとの変更は入っていません' : 'プレビューができました'
            : preview.state === 'failure'
            ? 'プレビューを作れませんでした'
            : 'プレビューを作っています。数分かかります'}
        />
      )}
      {preview !== null && preview.url !== null && preview.state === 'success' && (
        <a className='secondary' href={`${preview.url}${path}`} target='_blank' rel='noreferrer'>
          プレビューを開く <ExternalLink aria-hidden />
        </a>
      )}
      {!(pushed && !dirty) && (
        <button
          type='button'
          className='secondary'
          disabled={busy !== null || problems.length > 0}
          onClick={() => void run('push', false)}
        >
          {busy === 'push' ? 'push しています' : branch === null ? 'push してプレビューを作る' : '今すぐ push する'}
        </button>
      )}
      <p className='hint'>
        {branch === null
          ? 'ブランチに push して PR を作ります。リポジトリは公開されているので、push した内容は誰でも見られます。そのあとの変更は、自動で同じブランチに push します。'
          : (
            <>
              <code>{branch}</code>
              {pull !== null && (
                <>
                  （<a href={pull.url} target='_blank' rel='noreferrer'>PR #{pull.number}</a>）
                </>
              )} 書く手が止まると、変更を自動で push します。
            </>
          )}
      </p>

      <div className='departure'>
        {!ownBranch && (
          <p className='notice'>
            {pull !== null ? `PR #${pull.number}「${pull.title}」` : `ブランチ ${branch}`}
            を main に merge します。この記事のほかに変更があれば、それも一緒に入ります。
          </p>
        )}
        {isExisting && collection !== 'resume' && (
          <label className='switch'>
            <input type='checkbox' checked={revised} onChange={(event) => setRevised(event.target.checked)} />
            <span>記事に更新日を付ける</span>
          </label>
        )}
        <button
          type='button'
          className='primary'
          disabled={busy !== null || problems.length > 0}
          onClick={() => void run('publish', false)}
        >
          {busy === 'publish' ? '公開しています' : 'kosui.me に公開する'}
        </button>
      </div>
    </Sheet>
  );
};
