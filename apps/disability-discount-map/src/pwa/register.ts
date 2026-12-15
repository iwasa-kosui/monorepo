/** Service Worker を登録する。開発中（pnpm dev）は古い画面が残って紛らわしいので登録しない */
export const registerServiceWorker = () => {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // 登録できなくても、ふつうのサイトとして使える
    });
  });
};
