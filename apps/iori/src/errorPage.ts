import type { InstanceLocale } from './domain/instanceSettings/instanceSettings.ts';
import { createTranslator } from './i18n/translator.ts';
import { layoutStyle, tailwindConfigScript } from './layoutAssets.ts';

const escapeHtml = (value: string): string =>
  value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

export const renderErrorPage = (siteName: string, locale: InstanceLocale): string => {
  const t = createTranslator(locale);
  return `<!doctype html>
<html lang="${locale}">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <meta name="color-scheme" content="light dark">
    <title>${t('errorPage.title')} | ${escapeHtml(siteName)}</title>
    <meta name="robots" content="noindex">
    <script src="https://cdn.tailwindcss.com"></script>
    <style>${layoutStyle}</style>
    <script>${tailwindConfigScript}</script>
  </head>
  <body class="bg-clay-bg dark:bg-gray-900 min-h-screen text-charcoal dark:text-gray-100">
    <main class="max-w-2xl mx-auto px-6 py-8 relative">
      <h1>${t('errorPage.title')}</h1>
      <p>${t('errorPage.retryHint')}</p>
      <p>
        <a href="">${t('errorPage.reload')}</a>
        <a href="/">${t('errorPage.home')}</a>
      </p>
    </main>
  </body>
</html>`;
};
