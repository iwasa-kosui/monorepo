# 障害者割引マップ

OpenStreetMap（OSM）に登録された障害者割引・無料の情報を、ジャンルごとに地図で探すサイト。

## 仕組み

- GitHub Actions が毎日、Geofabrik の日本全体の OSM のデータ（.osm.pbf）を落とし、`pnpm build:places` で `public/places.json` を作ってデプロイする。Overpass API には頼らない
  - osmium で施設・割引のタグ・ルールの種類の要素に絞り、名前とブランドでルールの候補を選んでから照らす（`src/domain/osm-extract.ts`）
  - あわせて Overture Maps の places（S3 の GeoParquet）を DuckDB で直接読み、台帳に当たりうる場所を取り出す（`pnpm overture`、`src/domain/overture.ts`）
    - 位置のあるルールの施設: OSM に無くルールの位置に出していた場所は、Overture の施設の位置に直す。どの場所にも、足りない公式サイト・電話・住所を補う（OSM の情報は上書きしない）
    - チェーン: OSM に無い店を `overture/<Overture の id>` の場所として足す。確からしさ（confidence）0.5 以上だけ。200m 以内に同じチェーンの場所があれば同じ店とみなす
  - 今配っている件数の 9 割より少なければ、取り出しの失敗を疑ってデプロイしない
- Cloudflare Workers の `/api/places` は `/places.json` を返す。無ければリポジトリに置いた予備の `public/places.snapshot.json` を返す
- API が使えないときは、画面も `public/places.snapshot.json` を読む
- 地図は Leaflet と OSM のタイル

## 情報の出どころ

- **OSM**: 施設ごとに OSM に登録された料金（下の表のタグ）
- **制度**: `src/domain/rules.ts` の公式の割引ルールを、OSM の施設の名前・ブランドに当てはめたもの。ルールは公式ページで確かめ、`sourceUrl` と `checkedAt` を書く
  - 1 施設だけのルールには `location`（緯度経度）を書く。書いたルールはその近く（2km 以内）の OSM の施設にだけ当てるので、同じ名前の別の土地の施設や移転前の古い点には当たらない
  - 公式ページの該当する文を `evidence` に引用しておくと、あとで確かめ直しやすい
  - 近くに当たる OSM の施設が無ければ、`location` の位置に場所を出す（id は `rule/<ルールの id>`）。OSM に無い施設や、名前・種類が違う施設も地図に出せる
- **Overture Maps**: 台帳の施設の位置・公式サイト・電話・住所と、OSM に無いチェーンの店。許諾は提供元ごとに CDLA Permissive 2.0・Apache 2.0・CC0（https://docs.overturemaps.org/attribution/#places）。画面と `places.json` の `attribution` に出典を書く
- **投稿**: 利用者の投稿。Durable Object（SQLite）に保存する。URL は書けない。同じ人は 1 日 10 件まで、1 分 5 件まで。別々の 3 人に通報されたら非表示。管理者は `wrangler secret put ADMIN_TOKEN` で設定したトークンで `DELETE /api/submissions/:id` できる

## 検索と絞り込み

- **キーワード**（`src/domain/search.ts`）: 空白で区切った語すべてに当たる場所を出す。施設名のほか、地域、種類（「えいが」「映画」でも映画館）、条件（「上野 無料」）にも当てる。入力の途中で、種類・地域・施設の候補を出す
- **ジャンルと種類**: ジャンル（`genre.ts`、地図の色とチップ）の下に、細かい種類（`category.ts`、映画館・水族館・駐輪場など）を持つ。種類は OSM のタグと名前から決め、決まらないときだけルールに `category` を書く
- **条件**（`condition.ts`）: 本人無料・介助者も無料・ミライロID可・受給者証や難病も可・住民以外も対象。ルールの `conditions` の文面から読み取る
- **都道府県**: `src/data/place-areas.ts` の地域から求める。位置を書いたルールの地域も `pnpm areas` が求める
- **住民限定**: その自治体に住む人だけが対象の割引は、ルールに `eligibility: 'residents'` を書く。一覧と詳細に「住民限定」と出し、「住民以外も対象」で外せる
- 一覧には地図の外の場所も出し、現在地（無ければ地図の中心）から近い順に並べる
- 条件は URL に映る（`?q=…&genre=…&category=…&cond=…&pref=…`）ので、絞り込んだ地図をそのまま渡せる
- 画面では、公式の制度と OSM の料金を区別して見せない。確かめていない「利用者の投稿」だけ、そうと分かるようにする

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
pnpm overture <out.json>  # Overture Maps の places から、台帳に当たりうる日本の場所を取り出す（1〜2 分）
pnpm build:places <japan-latest.osm.pbf> --overture <out.json>  # 場所のデータを作る（osmium が要る）
pnpm snapshot     # 作ったデータを予備のスナップショットに写す
pnpm areas        # 新しい場所の市区町村を国土地理院の逆ジオコーダで求める
pnpm photos -- --elements <file>  # 写真を Wikimedia Commons から集める（build:places --elements で書いた要素を使う）
pnpm deploy       # wrangler deploy
```

main に入ると `.github/workflows/deploy-disability-discount-map.yml` がデプロイする。
リポジトリのシークレット `DISABILITY_DISCOUNT_MAP_CLOUDFLARE_DEPLOY_API_TOKEN`（アカウントの Workers Scripts の編集と、`kosui.me` ゾーンの Workers Routes の編集・DNS の編集・ゾーンの読み取りの権限。custom domain を作るのに要る）と `CLOUDFLARE_ACCOUNT_ID` が要る。
