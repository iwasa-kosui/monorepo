/**
 * Cloudflare Web Analytics のビーコン（訪問数・流入元・端末・表示の速さ）。Cookie は使わない。
 * トークンはビルド時の環境変数 CF_WEB_ANALYTICS_TOKEN で渡す。無ければ何も入れない
 */
export const beaconScript = (token: string | undefined): string => {
  if (token === undefined || token === '') return '';
  // HTML にそのまま書くので、形の合わない値は入れない
  if (!/^[0-9a-f]{32}$/.test(token)) throw new Error('CF_WEB_ANALYTICS_TOKEN は 32 桁の 16 進数で指定してください');
  return `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "${token}"}'></script>`;
};

/** HTML の </body> の前にビーコンを入れる */
export const withBeacon = (html: string, token: string | undefined): string => {
  const script = beaconScript(token);
  return script === '' ? html : html.replace('</body>', `  ${script}\n  </body>`);
};
