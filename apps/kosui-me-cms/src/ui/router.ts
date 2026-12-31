import { useSyncExternalStore } from 'react';

const subscribe = (listener: () => void) => {
  window.addEventListener('popstate', listener);
  return () => window.removeEventListener('popstate', listener);
};

export const useUrl = (): URL => new URL(useSyncExternalStore(subscribe, () => window.location.href));

export const navigate = (to: string, options: Readonly<{ replace?: boolean }> = {}): void => {
  if (options.replace) window.history.replaceState(null, '', to);
  else window.history.pushState(null, '', to);
  window.dispatchEvent(new PopStateEvent('popstate'));
};

export const editUrl = (path: string, branch: string | null): string =>
  `/edit?${new URLSearchParams({ path, ...(branch ? { branch } : {}) }).toString()}`;
