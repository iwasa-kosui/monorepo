import { CONTACT_KINDS, CONTACT_MAX_LENGTH } from '../domain/contact.ts';
import {
  absolute,
  breadcrumbHtml,
  breadcrumbJsonLd,
  CONTACT_PATH,
  escapeHtml,
  FOOTER_HTML,
  pageHtml,
  PRIVACY_PATH,
  SITE_NAME,
} from './layout.ts';

const SCRIPT = `(() => {
const form = document.getElementById('contact');
const status = document.getElementById('contact-status');
const button = form.querySelector('button');
form.hidden = false;
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  button.disabled = true;
  status.textContent = '送信しています';
  let message = '送信できませんでした。通信の状態を確かめて、もう一度お試しください';
  try {
    const res = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(Object.fromEntries(new FormData(form))),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      form.reset();
      message = '送信しました。ありがとうございます。';
    } else if (data.error) message = data.error;
  } catch {}
  status.textContent = message;
  button.disabled = false;
});
})();`;

const X_LINK = `<a href="https://x.com/kosui_me" target="_blank" rel="noopener noreferrer">X（kosui_me）</a>`;

/** お問い合わせのページ（/contact/） */
export const contactHtml = (): string => {
  const title = `お問い合わせ | ${SITE_NAME}`;
  const description =
    `${SITE_NAME}へのお問い合わせのフォームです。割引の情報の誤りや追加、サイトの不具合、コメントの削除などをお送りください。`;
  const crumbs = [{ name: 'お問い合わせ', path: CONTACT_PATH }];
  return pageHtml({
    path: CONTACT_PATH,
    title,
    description,
    jsonLd: [
      {
        '@type': 'ContactPage',
        '@id': absolute(CONTACT_PATH),
        url: absolute(CONTACT_PATH),
        name: title,
        inLanguage: 'ja',
      },
      breadcrumbJsonLd(crumbs),
    ],
    main: `${breadcrumbHtml(crumbs)}
<h1>お問い合わせ</h1>
<p>割引の情報の誤りや追加、サイトの不具合、コメントの削除などをお送りください。個人で運営しているため、返信に時間がかかる場合や、返信できない場合があります。</p>
<p>施設の予約や、割引を使えるかどうかの確認は、施設に直接お問い合わせください。</p>
<form id="contact" class="form" hidden>
<p><label for="kind">種類</label><select id="kind" name="kind">${
      Object.entries(CONTACT_KINDS).map(([id, label]) => `<option value="${id}">${escapeHtml(label)}</option>`).join('')
    }</select></p>
<p><label for="body">内容（必須、${CONTACT_MAX_LENGTH}文字まで）</label><textarea id="body" name="body" rows="8" required maxlength="${CONTACT_MAX_LENGTH}" aria-describedby="body-help"></textarea><span id="body-help" class="meta">施設についてのお知らせには、施設名と、分かれば公式ページの URL を書いてください。障害の内容や手帳の番号は書かないでください。</span></p>
<p><label for="email">メールアドレス（返信が必要なときだけ）</label><input id="email" name="email" type="email" autocomplete="email" maxlength="254" /></p>
<p class="trap" aria-hidden="true"><label for="website">この欄には何も書かないでください</label><input id="website" name="website" tabindex="-1" autocomplete="off" /></p>
<p>送信した内容は、<a href="${PRIVACY_PATH}">プライバシーポリシー</a>に沿って扱います。</p>
<p><button type="submit" class="cta">送信する</button></p>
<p id="contact-status" role="status"></p>
</form>
<p>フォームを使えないときは、${X_LINK}へご連絡ください。</p>
${FOOTER_HTML}
<script>${SCRIPT}</script>`,
  });
};
