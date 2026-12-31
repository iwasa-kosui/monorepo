import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { type Draft, pushErrorOf } from '../../shared/api.ts';
import type { Collection } from '../../shared/content.ts';
import { api, ApiError, messageOf } from '../api.ts';

/** 編集を始めたときの状態。下書きは、最初に変更したときに作る */
export type Start =
  | Readonly<{ kind: 'draft'; draft: Draft }>
  | Readonly<
    { kind: 'article'; collection: Collection; path: string; branch: string | null; sha: string; source: string }
  >
  | Readonly<{ kind: 'new'; collection: Collection; branch: string | null; source: string }>;

export type SaveState =
  | Readonly<{ kind: 'saved' | 'dirty' | 'saving' }>
  | Readonly<{ kind: 'error'; message: string; stale: boolean }>;

const backupKey = (start: Start): string =>
  `cms:backup:${
    start.kind === 'draft'
      ? start.draft.id
      : start.kind === 'article'
      ? `${start.path}@${start.branch ?? ''}`
      : `new:${start.collection}`
  }`;

export const sourceOf = (start: Start): string => start.kind === 'draft' ? start.draft.source : start.source;

/** 前回、サーバーに保存できないまま閉じた内容 */
export const readBackup = (start: Start): string | null => {
  const backup = localStorage.getItem(backupKey(start));
  return backup === sourceOf(start) ? null : backup;
};
export const clearBackup = (start: Start): void => localStorage.removeItem(backupKey(start));

const createSaver = (start: Start, onChange: (state: SaveState, draft: Draft | null) => void) => {
  let draft = start.kind === 'draft' ? start.draft : null;
  let saved = sourceOf(start);
  let pull: (() => string) | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running: Promise<void> | null = null;
  let stale = false;

  const run = async (): Promise<void> => {
    while (pull !== null) {
      const source = pull();
      pull = null;
      if (source === saved) continue;
      // 通信できなくても失わないよう、先にこの端末へ書く
      try {
        localStorage.setItem(backupKey(start), source);
      } catch {
        // 容量が足りないときは、サーバーへの保存だけに頼る
      }
      onChange({ kind: 'saving' }, draft);
      try {
        draft = draft === null
          ? await api.createDraft(
            start.kind === 'article'
              ? { collection: start.collection, path: start.path, branch: start.branch, baseSha: start.sha, source }
              : start.kind === 'new'
              ? { collection: start.collection, path: null, branch: start.branch, baseSha: null, source }
              : (() => {
                throw new Error('下書きがありません');
              })(),
          )
          : await api.saveDraft(draft.id, { source, rev: draft.rev });
        saved = source;
        clearBackup(start);
      } catch (error) {
        pull ??= () => source;
        stale = error instanceof ApiError && error.code === 'stale_draft';
        onChange({ kind: 'error', message: messageOf(error), stale }, draft);
        throw error;
      }
    }
    onChange({ kind: 'saved' }, draft);
  };

  const flush = (): Promise<void> => {
    clearTimeout(timer);
    running ??= run().finally(() => {
      running = null;
    });
    return running;
  };

  return {
    /** 変更を知らせる。文字列への変換は重いので、保存するときに 1 回だけ行う */
    change: (getSource: () => string): void => {
      pull = getSource;
      if (stale) return;
      onChange({ kind: 'dirty' }, draft);
      clearTimeout(timer);
      timer = setTimeout(() => void flush().catch(() => {}), 1000);
    },
    flush: async (): Promise<Draft | null> => {
      // 保存している間に変更されていれば、もう一度保存する
      do await flush(); while (pull !== null);
      return draft;
    },
    replaceDraft: (next: Draft): void => {
      draft = next;
      onChange({ kind: pull === null ? 'saved' : 'dirty' }, draft);
    },
    /** 自動 push の結果を反映する。編集中の内容と rev は変えない */
    pushed: ({ path, branch, pushedRev, created, pushError }: Draft): void => {
      if (draft === null || running !== null) return;
      draft = { ...draft, path, branch, pushedRev, created, pushError };
      onChange({ kind: pull === null ? 'saved' : 'dirty' }, draft);
    },
    pending: (): boolean => pull !== null || running !== null,
    stop: (): void => {
      pull = null;
      clearTimeout(timer);
    },
  };
};

export const useDraft = (start: Start) => {
  const [state, setState] = useState<SaveState>({ kind: 'saved' });
  const [draft, setDraft] = useState<Draft | null>(start.kind === 'draft' ? start.draft : null);
  const listener = useRef((next: SaveState, nextDraft: Draft | null) => {
    setState(next);
    setDraft(nextDraft);
  });
  const saver = useMemo(() => createSaver(start, (...args) => listener.current(...args)), [start]);

  useEffect(() => {
    // スマホでは、アプリを切り替えたまま閉じられることが多い
    const onHide = () => {
      if (document.visibilityState === 'hidden' && saver.pending()) void saver.flush().catch(() => {});
    };
    const onOnline = () => {
      if (saver.pending()) void saver.flush().catch(() => {});
    };
    const onUnload = (event: BeforeUnloadEvent) => {
      if (saver.pending()) event.preventDefault();
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('online', onOnline);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, [saver]);

  // push はサーバーが行うので、終わるまで結果を取りに行く
  const error = draft === null ? null : pushErrorOf(draft);
  const waiting = draft !== null && draft.branch !== null && draft.pushedRev !== draft.rev && state.kind === 'saved'
    && (error === null || error.retryAt !== null);
  const draftId = draft?.id;
  useEffect(() => {
    if (!waiting || draftId === undefined) return undefined;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') api.draftState(draftId).then(saver.pushed, () => {});
    }, 5000);
    return () => clearInterval(timer);
  }, [waiting, draftId, saver]);

  const discard = useCallback(async () => {
    saver.stop();
    clearBackup(start);
    if (draft) await api.deleteDraft(draft.id);
  }, [saver, start, draft]);

  return { state, draft, saver, discard };
};
