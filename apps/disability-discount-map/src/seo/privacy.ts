import {
  absolute,
  breadcrumbHtml,
  breadcrumbJsonLd,
  CONTACT_PATH,
  FOOTER_HTML,
  pageHtml,
  PRIVACY_PATH,
  SITE_NAME,
} from './layout.ts';

/** 最後に改定した日。内容を変えたら書き換える */
export const PRIVACY_UPDATED_AT = '2027-01-01';

/**
 * プライバシーポリシーのページ（/privacy/）。
 * 実際の動きをそのまま書く。保存する情報・外への通信・ログの設定（wrangler.jsonc）を変えたら、ここも直す
 */
export const privacyHtml = (): string => {
  const title = `プライバシーポリシー | ${SITE_NAME}`;
  const description = `${SITE_NAME}が扱う情報と、その使い道、外部のサービスへの通信について説明します。`;
  const crumbs = [{ name: 'プライバシーポリシー', path: PRIVACY_PATH }];
  const ext = (href: string, text: string) => `<a href="${href}" target="_blank" rel="noopener noreferrer">${text}</a>`;
  return pageHtml({
    path: PRIVACY_PATH,
    title,
    description,
    jsonLd: [
      {
        '@type': 'WebPage',
        '@id': absolute(PRIVACY_PATH),
        url: absolute(PRIVACY_PATH),
        name: title,
        inLanguage: 'ja',
        dateModified: PRIVACY_UPDATED_AT,
      },
      breadcrumbJsonLd(crumbs),
    ],
    main: `${breadcrumbHtml(crumbs)}
<h1>プライバシーポリシー</h1>
<p>${SITE_NAME}（以下「本サイト」）は、kosui が個人で運営しています。本サイトは会員登録なしで使えます。広告は載せておらず、アクセス解析のサービスも使っていません。</p>

<h2>現在地</h2>
<p>「現在地から探す」を押し、ブラウザで許可したときだけ、現在地を使います。現在地は近い順の並べ替えと地図の移動のために端末の中で使い、本サイトのサーバーには送りません。ただし、地図を表示するため、表示している範囲は下の「外部のサービス」に伝わります。</p>

<h2>コメント</h2>
<p>コメントを送ると、次の情報を保存します。</p>
<ul>
<li>コメントの本文、対象の施設、日時（誰でも見られます。日時は日付だけを表示します）</li>
<li>IP アドレスをハッシュ化した値（公開しません。短い時間の連続した投稿を防ぐために使います）</li>
</ul>
<p>コメントを通報したときは、通報したコメント、日時、IP アドレスをハッシュ化した値を保存します。同じ人の通報を重ねて数えないために使います。</p>
<p>新しいコメントの内容は、確認のため運営者にメールで届きます。これらの情報は、コメントを削除するまで保存します。</p>
<p>2026年12月に終了した「場所と割引の投稿」で送られた内容と、IP アドレスをハッシュ化した値も、公開しない形で残っています。</p>

<h2>お問い合わせ</h2>
<p>お問い合わせのフォームで送られた内容とメールアドレスは、運営者にメールで届きます。お問い合わせへの対応と返信だけに使い、本サイトのデータベースには保存しません。連続した送信を防ぐため、IP アドレスをハッシュ化した値を一時的に使います。</p>

<h2>アクセスの記録</h2>
<p>不具合の調査と不正な利用の防止のため、日時、URL（検索した語を含むことがあります）、ブラウザの種類、IP アドレスなどが、配信に使っている Cloudflare に記録されます。運営者が見られる記録は、最長 7 日で消えます。</p>

<h2>端末に保存する情報</h2>
<p>本サイトは Cookie を使いません。ただし、Cloudflare が不正なアクセスを防ぐために Cookie を使うことがあります。次の情報は、ブラウザの中に保存します。ブラウザの設定から消せます。</p>
<ul>
<li>ホーム画面への追加の案内を出すかどうかを決めるための、訪問と操作の記録</li>
<li>電波の弱い場所でも使えるようにするための、画面、施設のデータ、表示した地図の画像</li>
</ul>

<h2>外部のサービス</h2>
<p>本サイトを使うと、次のサービスにブラウザから直接つながり、IP アドレスやブラウザの種類などが伝わります。</p>
<ul>
<li>OpenStreetMap（地図の画像）: 表示している地図の範囲も伝わります。${
      ext('https://osmfoundation.org/wiki/Privacy_Policy', 'OpenStreetMap Foundation のプライバシーポリシー')
    }</li>
<li>Wikimedia Commons（施設の写真）: ${
      ext('https://foundation.wikimedia.org/wiki/Policy:Privacy_policy', 'Wikimedia Foundation のプライバシーポリシー')
    }</li>
</ul>
<p>本サイトの配信、コメントの保存、メールの送信には Cloudflare を、メールの受信には Google のサービスを使っています。</p>
<ul>
<li>${ext('https://www.cloudflare.com/privacypolicy/', 'Cloudflare のプライバシーポリシー')}</li>
<li>${ext('https://policies.google.com/privacy', 'Google のプライバシーポリシー')}</li>
</ul>

<h2>第三者への提供</h2>
<p>上に書いたサービスを使う場合と、法令に基づく場合を除き、本人の同意なしに個人情報を第三者に提供しません。</p>

<h2>削除や開示の依頼</h2>
<p>コメントの削除や、保存している個人情報の開示、訂正、削除は、<a href="${CONTACT_PATH}">お問い合わせ</a>からご依頼ください。コメントについては、施設名とコメントの内容を書いてください。本人の情報かどうかを確かめられないときは、応じられないことがあります。</p>

<h2>改定</h2>
<p>本ポリシーを変えるときは、このページに載せます。</p>
<p>制定日: 2027年1月1日</p>
${FOOTER_HTML}`,
  });
};
