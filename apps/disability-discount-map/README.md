# 障害者割引マップ

自前の台帳（施設と割引の制度）に、Overture Maps の店舗・施設の情報を補って、障害者割引・無料の場所をジャンルごとに地図で探すサイト。

## 仕組み

- 地図に出す場所は、台帳から作る。OpenStreetMap（OSM）からは毎日は取らない（2026-12 に台帳へ移した）
  - **施設**（`src/data/facilities.ts`）: 割引のある施設。当たるルールを id で持ち、割引の中身はルールから作る（`src/domain/facility.ts`）
  - **ルール**（`src/domain/rules.ts`）: 公式に確かめた割引の制度。1 施設だけのルールには `location` を書く。台帳の施設に当たっていなければ、その位置に場所を出す（id は `rule/<ルールの id>`）
- GitHub Actions が毎日、Overture Maps の places（S3 の GeoParquet）を DuckDB で直接読み、台帳に当たりうる場所を取り出す（`pnpm overture`、`src/domain/overture.ts`）。`pnpm build:places` で `public/places.json` を作ってデプロイする
  - ルールの位置に出していた場所は、名前の合う Overture の施設の位置に直す
  - 台帳の施設とルールの施設に、足りない公式サイト・電話・住所を補う（台帳の情報は上書きしない）
  - チェーン: 台帳に無い店を `overture/<Overture の id>` の場所として足す。確からしさ（confidence）0.5 以上だけ。200m 以内に同じチェーンの場所があれば同じ店とみなす
  - 今配っている件数の 9 割より少なければ、取り出しの失敗を疑ってデプロイしない
- Cloudflare Workers の `/api/places` は `/places.json` を返す。無ければリポジトリに置いた予備の `public/places.snapshot.json` を返す
- API が使えないときは、画面も `public/places.snapshot.json` を読む
- 地図は Leaflet と OSM のタイル
- バスの路線は、点ではなく線で描く。形は OSM のリレーションから取って `src/data/place-routes.ts` に置く（`pnpm routes`）

## 情報の出どころ

- **制度**: `src/domain/rules.ts` の公式の割引ルール。公式ページで確かめ、`sourceUrl` と `checkedAt` を書く
  - 公式ページの該当する文を `evidence` に引用しておくと、あとで確かめ直しやすい
  - チェーン以外のルールは、`location` を書くか、台帳の施設に当てる（どちらも無いと地図に出ないので、テストで止める）
- **台帳の施設**: 2026-12 に OSM から移した（© OpenStreetMap contributors, ODbL 1.0）。施設の id は移す前の OSM の要素の id のまま。OSM のタグにしかなかった料金（`charge:disabled` など）も `osmDiscounts` に残した。新しく足す施設の id は `facility/<名前>` にする
- **Overture Maps**: 施設の位置・公式サイト・電話・住所と、チェーンの店。許諾は提供元ごとに CDLA Permissive 2.0・Apache 2.0・CC0（https://docs.overturemaps.org/attribution/#places）。画面と `places.json` の `attribution` に出典を書く
- **お問い合わせ**（`/contact/`、`worker/contact.ts`）: 内容を管理者にメールで送る。サイトには保存しないので、送れなければ画面にそう出す
- **メールの通知**（`worker/notify.ts`）: コメントとお問い合わせを Cloudflare Email Service で送る。送信元のドメイン `disability.kosui.me` を Email Sending に登録し、宛先を Cloudflare で確認済みにしたうえで `wrangler secret put NOTIFY_TO` で設定する
- **プライバシーポリシー**（`/privacy/`、`src/seo/privacy.ts`）: 保存する情報・外への通信・ログの設定を変えたら、ここも直す
- **コメント**: 地図の場所ごとに、利用者が書けるコメント（`src/domain/comment.ts`、`worker/comments.ts`）。割引の情報そのものにはせず、場所の詳細の下に「利用者のコメント（未確認）」として出す
  - Durable Object（SQLite）に保存する。URL は書けない。500 文字まで。同じ人は 1 日 20 件まで、1 分 5 件まで。別々の 3 人に通報されたら非表示。管理者は `wrangler secret put ADMIN_TOKEN` で設定したトークンで `DELETE /api/comments/:id` できる
  - 2026-12 に、場所と割引を足せる利用者の投稿をやめ、コメントに置き換えた。投稿の Durable Object（`SubmissionStore`）は名前を変えて（`CommentStore`）使っている。投稿の表（`submissions`・`reports`）は消さずに残してあるが、もう読み書きしない

## 検索と絞り込み

- **キーワード**（`src/domain/search.ts`）: 空白で区切った語すべてに当たる場所を出す。施設名のほか、地域、種類（「えいが」「映画」でも映画館）、条件（「上野 無料」）にも当てる。入力の途中で、種類・地域・施設の候補を出す
- **ジャンルと種類**: ジャンル（`genre.ts`、地図の色とチップ）の下に、細かい種類（`category.ts`、映画館・水族館・駐輪場など）を持つ。種類は台帳の施設の `category` か名前から決め、決まらないときだけルールに `category` を書く
- **条件**（`condition.ts`）: 本人無料・介助者も無料・ミライロID可・受給者証や難病も可・住民以外も対象。ルールの `conditions` の文面から読み取る
- **都道府県**: `src/data/place-areas.ts` の地域から求める。位置を書いたルールの地域も `pnpm areas` が求める
- **住民限定**: その自治体に住む人だけが対象の割引は、ルールに `eligibility: 'residents'` を書く。一覧と詳細に「住民限定」と出し、「住民以外も対象」で外せる
- 一覧には地図の外の場所も出し、現在地（無ければ地図の中心）から近い順に並べる
- 条件は URL に映る（`?q=…&genre=…&category=…&cond=…&pref=…`）ので、絞り込んだ地図をそのまま渡せる
- 画面では、公式の制度と台帳に移した OSM の料金を区別して見せない。確かめていない利用者のコメントは、割引とは分けて「未確認」と分かるようにする

## PWA

ホーム画面に追加でき（`public/manifest.webmanifest`、案内は `src/ui/InstallBanner.tsx`）、電波の弱い場所でも開ける。

- Service Worker（`src/pwa/sw.ts`）はビルドで `dist/sw.js` に書き出す（`scripts/sw-plugin.ts`）。手元に置くファイルの一覧と版はビルドの出力から埋める
- 画面の HTML・JS・CSS・アイコンはインストールのときに手元に置く。画面はネットを先に見て、つながらなければ手元のものを出す
- 場所のデータ（`/api/places`）はつながらないときだけ前に取ったものを出し、画面に「（保存データ）」と出す
- 見たことのある地図のタイルを 600 枚まで、7 日間残す（OSM のタイルの配信の決まりに合わせ、先回りして取ることはしない）
- コメントの API は Service Worker を通さない
- 取り方の決まりは `src/pwa/cache-policy.ts`。`pnpm dev` では登録しない

## URL

正式な URL は https://disability.kosui.me/ （`wrangler.jsonc` の custom domain）。
移る前の `disability-discount-map.kosui.workers.dev` へのリクエストは、Worker が正式な URL へ 301（GET・HEAD 以外は 308）で転送する（`src/seo/url.ts`）。
転送のため静的ファイルも Worker を通す（`run_worker_first: true`）。

## 検索エンジンと AI 向け（SEO / AIEO）

地図は JavaScript で描くので、JS を動かさないクローラーには中身が見えない。そこで `scripts/seo-plugin.ts` がビルド時に次を書き出す（中身は `src/seo/site.ts`）。

- `/discounts/`: 制度（`src/domain/rules.ts`）をジャンルごとに並べた静的な HTML。出典と確認日つき
- `/prefectures/<ローマ字>/`・`/categories/<種類>/`: 都道府県別・種類別のページ（`src/seo/pages.ts`）。「東京都 障害者手帳 割引」「水族館 障害者割引」のような検索の入口にする
  - 場所のデータ（API の索引）から作る。場所が 3 件より少ないページは作らない
  - 先頭に、件数と主な施設を書いた要約を置く（AI が答えに引きやすいように）。施設ごとに本人・介助者の料金、条件、出典、地図のリンク
  - チェーンの店は 1 店ずつ並べず、制度ごとに店の数をまとめる
  - 構造化データ（CollectionPage・BreadcrumbList・ItemList・FAQPage）と、同じ内容の Markdown（`index.md`）
- `Accept` で Markdown を HTML より好むリクエスト（AI のエージェント）には、そのページの Markdown 版を返す（`src/seo/negotiation.ts`。トップは `llms.txt`、`/discounts/` は `llms-full.txt`）
- `/changelog/`: 更新履歴。利用者に分かる変化があったら `src/data/changelog.ts` の先頭に書く
- `/llms.txt`・`/llms-full.txt`: AI 向けの案内と、制度をすべて Markdown にしたもの（[llms.txt](https://llmstxt.org/)）。llms.txt には都道府県別・種類別のページの Markdown 版も並べる
- `/robots.txt`・`/sitemap.xml`: AI のクローラーも含めて許可する。利用者のコメントの API と、API が読む索引だけ拾わせない。Content-Signal で、検索と AI の回答には使ってよく、AI の学習には使わないでほしいことを示す（`ai-train=no`）
- `index.html` に `<link rel="service-desc">` で OpenAPI の定義を示す
- `index.html` に構造化データ（WebSite・WebApplication・Dataset・FAQPage）と、JS なしで読める本文（React が描くと置き換わる）

## LLM 向けの API

LLM やエージェントが、条件に合う場所だけを取れるようにする読み取り専用の API（`worker/llm-api.ts`）。認証は無く、CORS を許可している。
使い方は `/llms.txt` の「API」と `/openapi.json` に書く。利用者のコメント（未確認）は返さない。

- `GET /api/v1/places`: キーワード（`q`）・位置（`near` か `lat`・`lon`、`radius_km`）・ジャンル・種類・都道府県・条件で探す。`format=markdown` で LLM の文脈に入れやすい短い文章で返す
- `GET /api/v1/places/{id}`: 1 件の詳細
- `GET /api/v1/filters`: 絞り込みに使える id と件数
- `POST /mcp`: MCP サーバー（Streamable HTTP、状態なし）。ツールは `search_places`・`get_place`・`list_filters`
- 検索の条件は `src/api/place-query.ts` の Zod スキーマ 1 つで、REST・MCP の入力の確かめと、OpenAPI・MCP の入力スキーマを作る。返す形は `src/api/schema.ts`
- `places.json`（7MB ほど）を Worker で毎回読むと重いので、`scripts/api-plugin.ts` がビルド時に索引（`/data/place-index.json`）を作る。検索に使う名前・地域を正規化し、都道府県・条件を求め、チェーンで同じになる割引をまとめておく。Worker は isolate ごとに一度だけ読む
  - 索引は `public/places.json`（GitHub Actions がビルドの前に作る）から作る。無ければ予備のスナップショットから作る
  - キーワードの当て方は画面の検索（`src/domain/search.ts`）と同じ

## 開発

```bash
pnpm dev          # 画面だけ（API はスナップショットに落ちる）
pnpm dev:worker   # Worker 込み
pnpm overture <out.json>  # Overture Maps の places から、台帳に当たりうる日本の場所を取り出す（1〜2 分）
pnpm build:places --overture <out.json>  # 台帳と Overture から場所のデータを作る
pnpm snapshot     # 作ったデータを予備のスナップショットに写す
pnpm areas        # 新しい場所の市区町村を国土地理院の逆ジオコーダで求める
pnpm photos       # 台帳の施設の写真を Wikimedia Commons から集める（Wikidata の項目の画像）
pnpm routes       # 台帳のバスの路線の形を OpenStreetMap から取る（地図に線で描くため）
pnpm deploy       # wrangler deploy
```

main に入ると `.github/workflows/deploy-disability-discount-map.yml` がデプロイする。
リポジトリのシークレット `DISABILITY_DISCOUNT_MAP_CLOUDFLARE_DEPLOY_API_TOKEN`（アカウントの Workers Scripts の編集と、`kosui.me` ゾーンの Workers Routes の編集・DNS の編集・ゾーンの読み取りの権限。custom domain を作るのに要る）と `CLOUDFLARE_ACCOUNT_ID` が要る。
