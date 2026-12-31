import type { Context } from 'hono';
import { html } from 'hono/html';

import type { Env } from './env.ts';

type C = Context<{ Bindings: Env; Variables: never }> | Context;

const layout = (title: string, body: ReturnType<typeof html>) =>
  html`<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${title}</title>
<style>
body { margin: 0; min-height: 100dvh; display: grid; place-items: center; background: #f3e4da; color: #1f2740; font: 16px/1.8 system-ui, sans-serif; }
main { max-width: 30rem; margin: 1rem; padding: 1.75rem; background: #fff; border-radius: 16px; box-sizing: border-box; }
h1 { margin: 0 0 .75rem; font-size: 1.25rem; }
p, ol { margin: 0 0 1rem; } ol { padding-left: 1.25rem; }
button, .button { display: block; width: 100%; box-sizing: border-box; padding: .8rem; border: 0; border-radius: 20px; background: #1f2740; color: #fffaf8; font: inherit; font-weight: 500; text-align: center; text-decoration: none; }
@media (prefers-color-scheme: dark) { body { background: #2b3147; color: #e6e6ec; } main { background: #1f2435; } button, .button { background: #f3f1ee; color: #181d2c; } }
</style>
</head>
<body><main>${body}</main></body>
</html>`;

const withPolicy = (c: C, formAction: string) =>
  c.header(
    'content-security-policy',
    `default-src 'none'; style-src 'unsafe-inline'; form-action ${formAction}; frame-ancestors 'none'; base-uri 'none'`,
  );

export const setupPage = (c: C, action: string, manifest: string) => {
  withPolicy(c, `'self' ${new URL(action).origin}`);
  return c.html(layout(
    'CMS の設定',
    html`<h1>CMS と GitHub をつなぐ</h1>
<p>最初の 1 回だけ、この CMS 専用の GitHub App を作ります。設定は入力済みです。</p>
<ol>
<li>次の画面で「Create GitHub App」を押す</li>
<li>「Only select repositories」で monorepo を選び、「Install」を押す</li>
<li>「Authorize」を押すと、CMS が開きます</li>
</ol>
<form method="post" action="${action}"><input type="hidden" name="manifest" value="${manifest}"><button>GitHub App を作る</button></form>`,
  ));
};

export const messagePage = (c: C, message: string, status: number) => {
  withPolicy(c, '\'none\'');
  c.status(status as 400);
  return c.html(
    layout('エラー', html`<h1>続けられませんでした</h1><p>${message}</p><a class="button" href="/">CMS に戻る</a>`),
  );
};
