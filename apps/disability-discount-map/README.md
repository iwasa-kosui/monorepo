# 障害者割引マップ

OpenStreetMap（OSM）に登録された障害者割引・無料の情報を、ジャンルごとに地図で探すサイト。

## 仕組み

- Cloudflare Workers の `/api/places` が Overpass API から日本周辺の該当データを取り、エッジにキャッシュする（6 時間で取り直し、失敗したら古いデータを返す）
- API が使えないときは、画面がビルド時の `public/places.snapshot.json` を読む
- 地図は Leaflet と OSM のタイル

## 情報の出どころ

- **OSM**: 施設ごとに OSM に登録された料金（下の表のタグ）
- **制度**: `src/domain/rules.ts` の公式の割引ルールを、OSM の施設の名前・ブランドに当てはめたもの。ルールは公式ページで確かめ、`sourceUrl` と `checkedAt` を書く
  - 1 施設だけのルールには `location`（緯度経度）を書く。書いたルールはその近く（2km 以内）の OSM の施設にだけ当てるので、同じ名前の別の土地の施設や移転前の古い点には当たらない
  - 近くに当たる OSM の施設が無ければ、`location` の位置に場所を出す（id は `rule/<ルールの id>`）。OSM に無い施設や、名前・種類が違う施設も地図に出せる
- **投稿**: 利用者の投稿。Durable Object（SQLite）に保存する。URL は書けない。同じ人は 1 日 10 件まで、1 分 5 件まで。別々の 3 人に通報されたら非表示。管理者は `wrangler secret put ADMIN_TOKEN` で設定したトークンで `DELETE /api/submissions/:id` できる

## URL

正式な URL は https://disability.kosui.me/ （`wrangler.jsonc` の custom domain）。
移る前の `disability-discount-map.kosui.workers.dev` へのリクエストは、Worker が正式な URL へ 301（GET・HEAD 以外は 308）で転送する（`src/seo/url.ts`）。
転送のため静的ファイルも Worker を通す（`run_worker_first: true`）。

## 検索エンジンと AI 向け（SEO / AIEO）

地図は JavaScript で描くので、JS を動かさないクローラーには中身が見えない。そこで `scripts/seo-plugin.ts` がビルド時に次を書き出す（中身は `src/seo/site.ts`）。

- `/discounts/`: 制度（`src/domain/rules.ts`）をジャンルごとに並べた静的な HTML。出典と確認日つき
- `/llms.txt`・`/llms-full.txt`: AI 向けの案内と、制度をすべて Markdown にしたもの（[llms.txt](https://llmstxt.org/)）
- `/robots.txt`・`/sitemap.xml`: AI のクローラーも含めて許可する。利用者の投稿の API だけ拾わせない
- `index.html` に構造化データ（WebSite・WebApplication・Dataset・FAQPage）と、JS なしで読める本文（React が描くと置き換わる）

## 拾う OSM タグ

| タグ                                                      | 意味                 |
| --------------------------------------------------------- | -------------------- |
| `charge:disabled=*`                                       | 障害者の料金         |
| `fee:disabled=no`                                         | 障害者は無料         |
| `charge:conditional=* @ (disabled)`                       | 条件付きの障害者料金 |
| `fee:conditional=no @ (disabled)`                         | 条件付きで無料       |
| `discount:disabled=yes`                                   | 割引あり             |
| `charge:disabled_assistant` / `fee:disabled_assistant=no` | 介助者の料金・無料   |

`fee:disabled=yes` だけの場所は割引とみなさない。

## 開発

```bash
pnpm dev          # 画面だけ（API はスナップショットに落ちる）
pnpm dev:worker   # Worker 込み
pnpm snapshot     # スナップショットを取り直す
pnpm deploy       # wrangler deploy
```

main に入ると `.github/workflows/deploy-disability-discount-map.yml` がデプロイする。
リポジトリのシークレット `DISABILITY_DISCOUNT_MAP_CLOUDFLARE_DEPLOY_API_TOKEN`（アカウントの Workers Scripts の編集と、`kosui.me` ゾーンの Workers Routes の編集・DNS の編集・ゾーンの読み取りの権限。custom domain を作るのに要る）と `CLOUDFLARE_ACCOUNT_ID` が要る。
