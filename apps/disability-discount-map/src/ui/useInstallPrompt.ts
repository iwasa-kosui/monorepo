import { useCallback, useEffect, useState } from 'react';

import {
  type InstallMemory,
  type InstallMethod,
  installMethod,
  parseMemory,
  recordVisit,
  shouldOffer,
} from './install.ts';

/** Chromium 系のブラウザが出す、インストールの確認画面を後から開くためのイベント（標準の型には無い） */
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

const STORAGE_KEY = 'disability-discount-map:install';

const load = (): InstallMemory => {
  try {
    return parseMemory(localStorage.getItem(STORAGE_KEY));
  } catch {
    return parseMemory(null);
  }
};

const save = (memory: InstallMemory) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(memory));
  } catch {
    // 保存できない（プライベートブラウズなど）ときは、毎回初めての訪問として扱う
  }
};

const isStandalone = (): boolean =>
  window.matchMedia('(display-mode: standalone)').matches
  || (navigator as Navigator & { standalone?: boolean }).standalone === true;

export type InstallPrompt = Readonly<{
  method: InstallMethod;
  /** 案内を出すか（自動で勧める時期か、利用者が自分で開いたか） */
  visible: boolean;
  /** 利用者が自分で開いたか。iPhone では最初から手順を見せる */
  requested: boolean;
  /** 利用者が自分で案内を開く */
  open: () => void;
  /** ブラウザの確認画面を出す（prompt のときだけ） */
  install: () => Promise<void>;
  /** 「今はしない」 */
  dismiss: () => void;
}>;

/**
 * 「ホーム画面に追加」を勧める。
 * @param engaged 今回の訪問で場所を開いて中身を見たか
 */
export const useInstallPrompt = (engaged: boolean): InstallPrompt => {
  const [memory, setMemory] = useState(() => recordVisit(load(), new Date()));
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | undefined>(undefined);
  const [requested, setRequested] = useState(false);
  const [standalone, setStandalone] = useState(isStandalone);

  useEffect(() => save(memory), [memory]);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      // ブラウザが勝手に出す案内は止め、こちらの案内から開く
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setDeferred(undefined);
      setRequested(false);
      setMemory((m) => ({ ...m, installed: true }));
    };
    const media = window.matchMedia('(display-mode: standalone)');
    const onMode = () => setStandalone(isStandalone());
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    media.addEventListener('change', onMode);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
      media.removeEventListener('change', onMode);
    };
  }, []);

  const method = installMethod({
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints,
    standalone,
    canPrompt: deferred !== undefined,
  });
  const offer = shouldOffer({ method, memory, engaged, now: new Date() });

  const dismiss = useCallback(() => {
    setRequested(false);
    setMemory((m) => ({ ...m, dismissedAt: Date.now() }));
  }, []);

  const install = useCallback(async () => {
    if (!deferred) return;
    // 確認画面は 1 つのイベントで 1 回しか出せない
    setDeferred(undefined);
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    setRequested(false);
    if (outcome === 'accepted') setMemory((m) => ({ ...m, installed: true }));
    else setMemory((m) => ({ ...m, dismissedAt: Date.now() }));
  }, [deferred]);

  const open = useCallback(() => setRequested(true), []);

  return { method, visible: method !== 'none' && (offer || requested), requested, open, install, dismiss };
};
