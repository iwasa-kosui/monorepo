# iori の配備

この文書は、iori を自分の Cloudflare アカウントに配備するセルフホストの手順と、本番の配備の仕組み、戻し方を説明します。配備のコマンドは `pnpm --filter iori run deploy:cloudflare` です。このコマンドは、環境変数の検証、既存リソースの確認、D1 の migration、`wrangler deploy` を順に実行します。

## セルフホストの配備

### 前提

- Cloudflare のアカウントを持っていること。
- アカウントで R2 を有効にしていること。
- アカウントが Workers Paid プランであること。Free プランでは、サインインのパスワード検証が 1 リクエストあたり 10 ms の CPU 時間の上限を超えます。wrangler の設定が宣言する cron 式は 6 つで、Free プランのアカウントあたりの上限 5 も超えます。
- Node.js 24.12.0 と pnpm 10.12.4 を使うこと。`apps/iori/package.json` の `engines` が Node.js の版を、リポジトリのルートの `package.json` の `packageManager` が pnpm の版を指定します。
- このリポジトリを clone し、ルートで `pnpm install --frozen-lockfile` を実行済みであること。
- Cloudflare の API トークンを作成済みであること。配備のコマンドが使う操作と、必要な権限は次のとおりです。

| 操作                                                                      | 必要な権限                      |
| ------------------------------------------------------------------------- | ------------------------------- |
| `wrangler deploy`、`wrangler deployments list`                            | Workers Scripts の Edit         |
| `wrangler kv namespace list`                                              | Workers KV Storage の Read 以上 |
| `wrangler d1 list`、`wrangler d1 execute`、`wrangler d1 migrations apply` | D1 の Edit                      |
| R2 のバケットの存在確認                                                   | Workers R2 Storage の Read 以上 |
| `wrangler queues info`、consumer の登録                                   | Queues の Edit                  |

トークンの対象は、配備先のアカウントに絞ります。

### リソースを作る

配備のコマンドは、D1、KV、R2、Queue を作りません。次のコマンドで、先に作ります。`<...>` の部分は、利用者が決める名前に置き換えます。Queue と DLQ の名前は、Cloudflare のアカウント内で重複しない名前にします。

```bash
export CLOUDFLARE_API_TOKEN=<API トークン>
export CLOUDFLARE_ACCOUNT_ID=<アカウント ID>

pnpm --filter iori exec wrangler d1 create <D1 の名前>
pnpm --filter iori exec wrangler kv namespace create <KV の名前>
pnpm --filter iori exec wrangler r2 bucket create <アップロード用 R2 バケットの名前>
pnpm --filter iori exec wrangler r2 bucket create <イベント退避用 R2 バケットの名前>
pnpm --filter iori exec wrangler queues create <Queue の名前>
pnpm --filter iori exec wrangler queues create <DLQ の名前>
```

- アップロード用の R2 バケットは、利用者がアップロードしたファイルの保存先です。イベント退避用の R2 バケットは、`domain_events` の古い行の退避先です。
- KV は、`wrangler kv namespace create` の出力か `wrangler kv namespace list` で、title と id を確認します。次の節の `IORI_KV_NAMESPACE_TITLE` には、ここで確認した title をそのまま設定します。
- DLQ は、consumer が再試行を使い切ったメッセージの保存先です。

### 環境変数を設定する

配備のコマンドは、次の環境変数を読みます。シェルで `export` するか、CI の環境変数に設定します。

| 変数名                              | 必須                         | 意味                                                                        |
| ----------------------------------- | ---------------------------- | --------------------------------------------------------------------------- |
| `CLOUDFLARE_API_TOKEN`              | 必須                         | 前提で作成した API トークン                                                 |
| `CLOUDFLARE_ACCOUNT_ID`             | 必須                         | 配備先のアカウント ID                                                       |
| `IORI_WORKER_NAME`                  | 必須                         | Worker の名前。利用者が決める                                               |
| `ORIGIN`                            | 必須                         | 公開する URL の origin。`https://` で始め、パスと末尾のスラッシュを付けない |
| `IORI_D1_DATABASE_NAME`             | 必須                         | `wrangler d1 create` で作った D1 の名前                                     |
| `IORI_R2_BUCKET_NAME`               | 必須                         | アップロード用 R2 バケットの名前                                            |
| `IORI_R2_EVENT_ARCHIVE_BUCKET_NAME` | 必須                         | イベント退避用 R2 バケットの名前                                            |
| `IORI_QUEUE_NAME`                   | 必須                         | Queue の名前                                                                |
| `VAPID_SUBJECT`                     | 必須                         | Web Push の VAPID の連絡先。`mailto:` か `https:` の URL                    |
| `DEFAULT_TIME_ZONE`                 | 必須                         | Worker が既定で使うタイムゾーン。`Asia/Tokyo` のような名前                  |
| `IORI_KV_NAMESPACE_TITLE`           | この行と次の行のいずれか必須 | KV namespace の title                                                       |
| `IORI_KV_NAMESPACE_ID`              | この行と前の行のいずれか必須 | KV namespace の id。設定すると、title での検索を省く                        |
| `IORI_D1_DATABASE_ID`               | 任意                         | D1 の id。設定すると、D1 の名前での検索を省く                               |
| `IORI_DLQ_NAME`                     | 任意                         | DLQ の名前                                                                  |
| `IORI_QUEUE_CONSUMER`               | 任意                         | `false` のときだけ、consumer を wrangler の設定に書かない                   |
| `IORI_REQUIRE_EXISTING_WORKER`      | 任意                         | `true` のときだけ、既存の Worker を要求する                                 |
| `IORI_INTEREST_FEED_URL`            | 任意                         | ダイジェストの推薦に使う興味の情報源にするフィードの URL。`https` で始める  |

必須の変数が1つでも無いか空のとき、配備のコマンドは Cloudflare に触る前に失敗します。空白だけの値も、空として扱います。

`DEFAULT_TIME_ZONE` は、値が無いとき、空のとき、`Intl.DateTimeFormat` が受け付けるタイムゾーンの名前でないときに、配備が Cloudflare に触る前に失敗します。`ORIGIN` も、`https` の origin でないときに、同じタイミングで失敗します。どちらの失敗でも、Cloudflare のリソースは変わりません。

任意の変数の扱いは、次のとおりです。

- `IORI_QUEUE_CONSUMER`: 既定では、配備のコマンドが consumer を wrangler の設定に書きます。`false` 以外の値は、既定と同じ扱いです。
- `IORI_DLQ_NAME`: 設定すると、配備のコマンドが DLQ の存在を確認します。consumer を書くときは、consumer の `dead_letter_queue` に、この名前を指定します。
- `IORI_REQUIRE_EXISTING_WORKER`: `true` のとき、配備のコマンドは `wrangler deployments list` で `IORI_WORKER_NAME` の Worker に配備の履歴があることを確認します。履歴が無いとき、配備のコマンドは失敗します。Worker の名前の誤りから、意図しない新しい Worker を作らないための設定です。セルフホストの最初の配備では、Worker がまだ無いので設定しません。
- `IORI_INTEREST_FEED_URL`: 設定すると、Worker の変数 `IORI_INTEREST_FEED_URL` に書きます。値は「興味の情報源のフィード」の節で説明します。`https` の URL でないときは、配備のコマンドが Cloudflare に触る前に失敗します。
- `IORI_D1_DATABASE_ID`、`IORI_KV_NAMESPACE_ID`: 設定すると、配備のコマンドは対応するリソースの一覧を取得せず、渡された id をそのまま wrangler の設定に書きます。設定しない場合、配備のコマンドは名前か title が一致するリソースがちょうど1件あることを要求します。

### 配備する

ルートで、次のコマンドを順に実行します。最初の2つは、Worker が使うワークスペースのパッケージをビルドします。3つ目は、`ASSETS` が配信する静的ファイルを `apps/iori/dist` に出力します。

```bash
pnpm --filter result run build
pnpm --filter @iwasa-kosui/iori-plugin-api run build
pnpm --filter iori run build:client
pnpm --filter iori run deploy:cloudflare
```

`pnpm deploy` は pnpm の組み込みコマンドです。`run` を省かないでください。

`deploy:cloudflare` は、次の順に処理します。

1. 環境変数を検証します。
2. D1 の id と KV namespace の id を、名前か title から取得します。
3. `IORI_REQUIRE_EXISTING_WORKER=true` のとき、Worker の存在を確認します。
4. 2つの R2 バケットと、Queue と DLQ の存在を確認します。
5. `apps/iori/workers/iori/wrangler.deploy.template.jsonc` から、`apps/iori/workers/iori/.generated/wrangler.deploy.jsonc` を描画します。
6. D1 の状態を読み、初期 migration と照合します。D1 に初期 migration の表がすべてあり、migration の記録が無いときは、初期 migration を適用済みとして記録します。
7. 本体の migration を適用します。
8. プラグインの migration があるとき、本体の migration の後に適用します。
9. `wrangler deploy` を実行します。

描画する設定は、次の内容を持ちます。

- binding は、D1 の `DB`、R2 の `UPLOADS` と `EVENT_ARCHIVE`、KV の `FEDIFY_KV`、Queue の producer の `FEDIFY_QUEUE`、静的ファイルの `ASSETS`、Workers AI の `AI` です。
- cron は、毎分を含む6つです。
- `workers_dev` は有効です。Worker は `workers.dev` のサブドメインでも公開されます。
- 機能の切り替えの変数は、テンプレートに固定の値で書かれています。値を変えるときは、テンプレートを編集して、もう一度配備します。ダッシュボードで変えた値は、次の配備が上書きします。

### secret を登録する

`wrangler secret put` で登録する secret は、`apps/iori/src/workerEnv.ts` が Worker に渡す値のうち、wrangler の設定に値を書かないものです。最初の配備の時点では Worker がまだ無いので、secret は配備の後に登録します。登録した secret は、次の配備でも残ります。

| 名前                     | 必須                                                     | 意味と形式                                                                                                                                                       |
| ------------------------ | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `VAPID_PUBLIC_KEY`       | Web Push を使うとき必須                                  | VAPID の公開鍵。パディングなしの base64url で、65 byte の非圧縮形式の P-256 の鍵                                                                                 |
| `VAPID_PRIVATE_KEY`      | Web Push を使うとき必須                                  | VAPID の秘密鍵。パディングなしの base64url で、32 byte。公開鍵と対の値                                                                                           |
| `IORI_OWNER_INVITE_CODE` | 最初の管理者を登録するとき必須                           | 最初の管理者を登録するときに入力するコード。URL に使える文字だけの、128 文字以内の乱数                                                                           |
| `BLUESKY_CREDENTIAL_KEY` | Bluesky 連携とプラグインのアクターの秘密値を使うとき必須 | Bluesky の資格情報とプラグインのアクターの秘密値を D1 に保存するときの暗号鍵。32 byte の値を、パディング付きの base64 にした文字列                               |
| `BLUESKY_IDENTIFIER`     | 任意                                                     | 管理者の Bluesky の識別子                                                                                                                                        |
| `BLUESKY_APP_PASSWORD`   | 任意                                                     | 管理者の Bluesky のアプリパスワード                                                                                                                              |
| `PLUGIN_<ID>__<NAME>`    | プラグインが宣言したとき必須                             | プラグインのインスタンスの秘密値。`<ID>` はプラグインの `id` を英大文字にし、ハイフンをアンダースコアに置き換えた値。`<NAME>` はプラグインが宣言した秘密値の名前 |

- `VAPID_PUBLIC_KEY` と `VAPID_PRIVATE_KEY` が無いとき、Worker は Web Push を送れません。
- `IORI_OWNER_INVITE_CODE` が無い、または空白だけのとき、管理者がいない Worker は、どのアカウントの登録も受け付けません。管理者が1人いる間、この値は使われません。128 文字を超えるコードは、登録の画面が受け付けません。
- `BLUESKY_CREDENTIAL_KEY` が無いか不正なとき、Bluesky 連携は動きません。プラグインのアクターの秘密値も使えません。
- `BLUESKY_IDENTIFIER` と `BLUESKY_APP_PASSWORD` は、毎分の定期実行が、次の条件がすべて揃ったときに1度だけ D1 に取り込みます。取り込んだ後の登録は、この2つの secret に依存しません。
  - 2つの secret が、どちらも空でないこと。
  - `BLUESKY_CREDENTIAL_KEY` が有効であること。無効なとき、取り込みは何もせずに終わります。
  - 管理者の利用者が D1 にいること。管理者がいないとき、取り込みは何もせずに終わります。管理者は、後述の最初のアカウントの作成で作ります。
  - 管理者の Bluesky の登録が、まだ保存されていないこと。

VAPID の鍵の対は、次のコマンドで作れます。コマンドは `VAPID_PUBLIC_KEY=<値>` と `VAPID_PRIVATE_KEY=<値>` の2行を出力します。`wrangler secret put` が入力を求めたときに貼るのは、`=` より後ろの値だけです。

```bash
node -e "const { privateKey } = require('node:crypto').generateKeyPairSync('ec', { namedCurve: 'prime256v1' }); const jwk = privateKey.export({ format: 'jwk' }); const b = (s) => Buffer.from(s, 'base64url'); console.log('VAPID_PUBLIC_KEY=' + Buffer.concat([Buffer.from([4]), b(jwk.x), b(jwk.y)]).toString('base64url')); console.log('VAPID_PRIVATE_KEY=' + jwk.d)"
```

`BLUESKY_CREDENTIAL_KEY` の値は、次のコマンドで作れます。

```bash
openssl rand -base64 32
```

`IORI_OWNER_INVITE_CODE` の値は、次のコマンドで作れます。コマンドは 64 文字の 16 進数を出力します。出力は URL にそのまま使えます。

```bash
openssl rand -hex 32
```

secret は、1つずつ登録します。コマンドは値の入力を求めます。

```bash
pnpm --filter iori exec wrangler secret put IORI_OWNER_INVITE_CODE --name <Worker の名前>
pnpm --filter iori exec wrangler secret put VAPID_PUBLIC_KEY --name <Worker の名前>
pnpm --filter iori exec wrangler secret put VAPID_PRIVATE_KEY --name <Worker の名前>
pnpm --filter iori exec wrangler secret put BLUESKY_CREDENTIAL_KEY --name <Worker の名前>
```

`wrangler secret put` は、既存の Worker に secret を追加して、新しい版を配備します。登録の後に、再配備は要りません。

`BLUESKY_CREDENTIAL_KEY` は、手動の `wrangler secret put` の代わりに、GitHub Actions の workflow `Put iori Bluesky credential key` でも登録できます。リポジトリの書き込み権限を持つ人が、main の ref を指定して、この workflow を手動で実行します。workflow は承認を待たずに 32 byte の鍵を生成して、値をログに出さずに `wrangler secret put` で本番の Worker に登録します。Environment `production` は main からの実行だけを受け付けるので、main 以外の ref では workflow は本番の secret を使えません。鍵の控えは、どこにも残りません。

本番の Worker に `BLUESKY_CREDENTIAL_KEY` が既にあるとき、workflow は上書きせずに失敗します。鍵を変えると、既存の登録を復号できなくなるためです。鍵を失ったときは、鍵を作り直して、各利用者が設定画面で Bluesky を連携し直します。

### Queue consumer の扱い

既定では、配備のコマンドが Queue の consumer を wrangler の設定に書きます。設定は、`max_batch_size` が 1、`max_batch_timeout` が 1、`max_retries` が 3、`retry_delay` が 30 です。セルフホストでは、consumer のための追加の操作は要りません。`IORI_QUEUE_CONSUMER` を設定しないでください。

1つの Queue に登録できる consumer は1つです。同じ Queue に別の consumer を登録しないでください。

### 独自ドメインを付ける

wrangler の設定は、route もカスタムドメインも書きません。Worker は、`workers.dev` のサブドメインでだけ公開されます。独自ドメインで公開するときは、最初の配備の後に、Cloudflare のダッシュボードで Worker にカスタムドメインを付けます。ダッシュボードの操作は、Workers & Pages で対象の Worker を開き、Settings の Domains & Routes から行います。

`ORIGIN` には、公開する独自ドメインの origin を設定します。Worker は `ORIGIN` を、ActivityPub の URL の基準と、パスキーの relying party の ID に使います。relying party の ID は、`ORIGIN` のホスト名です。最初の配備から、`ORIGIN` に独自ドメインの origin を設定できます。`ORIGIN` を後から変えたときは、もう一度配備します。

配備のコマンドは、ダッシュボードで付けた route とカスタムドメインを変えません。

### 失敗したときの対応

配備のコマンドは、失敗の理由を標準エラー出力に出して、終了コード 1 で終わります。次の失敗では、Worker は更新されません。

- 環境変数の不足か不正: 出力は `Missing environment variables: ...`、`DEFAULT_TIME_ZONE must be an IANA time zone name ...`、`ORIGIN must be an https origin ...`、`IORI_INTEREST_FEED_URL must be an https URL.` のいずれかです。Cloudflare には何も触れていません。環境変数を直して、再実行します。
- D1 か KV namespace が見つからない、または2件以上ある: 出力は `Expected exactly one ... named "...", but found N.` です。名前か title を直すか、`IORI_D1_DATABASE_ID` か `IORI_KV_NAMESPACE_ID` で id を直接渡します。
- Worker が無い: `IORI_REQUIRE_EXISTING_WORKER=true` のとき、出力は `The Worker "..." does not exist or has no deployment.` です。`IORI_WORKER_NAME` を直します。
- リソースが無い: 出力は `These Cloudflare resources do not exist, and deploy does not create them: ...` です。出力に挙がった R2 バケットか Queue を作ります。Queue の確認は `wrangler queues info` が失敗したすべての場合を「無い」に分類します。このため、API トークンに Queues の権限が無いときと、通信が失敗したときも、同じ出力になります。出力に Queue が挙がったときは、Queue が実在するかと、API トークンに Queues の権限があるかの両方を確認します。
- リソースを確認できない: 出力は `These Cloudflare resources could not be checked: ...` です。R2 のバケットの確認は、API トークンの権限か Cloudflare の API の状態で失敗します。括弧の中の HTTP のステータスを確認して、トークンの権限を直すか、時間を置いて再実行します。
- D1 の状態が初期 migration と合わない: 出力は `D1 baseline mismatch: ...` です。D1 に初期 migration の表の一部だけがあるときに出ます。D1 に書き込む前に止まります。`IORI_D1_DATABASE_NAME` が別のデータベースを指していないか確認します。
- プラグインの migration が不正: 出力は `Plugin migration is invalid.` です。出力に挙がった内容を直します。
- migration の失敗: 出力は `D1 migration failed` か `Plugin D1 migration failed` です。Worker は更新されません。適用済みの migration は D1 に残ります。wrangler は適用済みの migration を記録するので、原因を直して再実行すると、未適用の migration から続きます。

`wrangler deploy` が失敗したときは、migration が適用済みで、Worker が前の版のまま残ります。原因を直して再実行します。

### 最初のアカウントを作る

`wrangler secret put IORI_OWNER_INVITE_CODE` で、十分に長い乱数のコードを登録します。ブラウザで `<ORIGIN>/sign-up?invite=<コード>` を開き、ユーザー名とパスワードを入力して、最初のアカウントを作ります。管理者が1人もいない間にコードで作ったアカウントは、登録方式の設定にかかわらず管理者になります。コードが未設定のとき、管理者がいない Worker は登録を受け付けません。コードが違うと、登録の画面は招待が無効だと表示します。公開した URL に誰でも届くので、配備の直後に自分で作ります。最初の管理者を作った後、このコードは使われません。secret は削除してかまいません。

2人目以降の登録方式は、`admin_created`、`invite`、`open` の3つです。既定は `invite` で、管理者が発行した招待の URL からだけ登録できます。`open` は、誰でも登録できます。`admin_created` は、`/sign-up` からの登録を受け付けません。管理者は、登録方式を設定画面から変えられます。

`/readyz` は、VAPID の2つの secret が無いと 503 を返します。secret を登録する前の `/readyz` の 503 は、この不足でも起こります。

## 本番の配備

本番の配備は、`.github/workflows/deploy-iori.yml` が実行します。起動する契機は、次の2つです。

- main への push。`apps/iori` の実装、静的ファイル、D1 の migration、`scripts`、依存の定義と、`apps/iori/workers/iori/wrangler.deploy.template.jsonc` と、この workflow のファイル自身を変える push が対象です。ドキュメントとテストだけを変える push では起動しません。正確な対象は、workflow の `on.push.paths` に書かれています。
- 手動の起動。`gh workflow run deploy-iori.yml --ref main` を実行します。`--ref` には必ず `main` を指定します。push で起動しなかった変更を本番に合わせるときに使います。

job は GitHub Actions の Environment `production` で動きます。この Environment に必須のレビュアーはありません。このため、main への merge の直後に、配備が始まります。配備の前に止める承認の段階はないので、merge の前のレビューが唯一の確認です。

同じ concurrency group `deploy-iori` の job は、同時に動きません。後から起動した job は、前の job が終わるまで待ちます。実行中の job は取り消されません。

job は、依存のインストール、`result` と `iori-plugin-api` のビルド、`build:client` を実行した後に、`pnpm --filter iori run deploy:cloudflare` を実行します。

Environment `production` に登録する値は、次のとおりです。

| 種類     | 名前                                | 渡し先の環境変数                    |
| -------- | ----------------------------------- | ----------------------------------- |
| variable | `IORI_WORKER_NAME`                  | `IORI_WORKER_NAME`                  |
| variable | `IORI_D1_DATABASE_NAME`             | `IORI_D1_DATABASE_NAME`             |
| variable | `IORI_KV_NAMESPACE_TITLE`           | `IORI_KV_NAMESPACE_TITLE`           |
| variable | `IORI_QUEUE_NAME`                   | `IORI_QUEUE_NAME`                   |
| variable | `IORI_R2_BUCKET_NAME`               | `IORI_R2_BUCKET_NAME`               |
| variable | `IORI_R2_EVENT_ARCHIVE_BUCKET_NAME` | `IORI_R2_EVENT_ARCHIVE_BUCKET_NAME` |
| variable | `DEFAULT_TIME_ZONE`                 | `DEFAULT_TIME_ZONE`                 |
| variable | `IORI_INTEREST_FEED_URL`            | `IORI_INTEREST_FEED_URL`            |
| variable | `IORI_QUEUE_CONSUMER`               | `IORI_QUEUE_CONSUMER`               |
| variable | `IORI_REQUIRE_EXISTING_WORKER`      | `IORI_REQUIRE_EXISTING_WORKER`      |
| secret   | `CLOUDFLARE_ACCOUNT_ID`             | `CLOUDFLARE_ACCOUNT_ID`             |
| secret   | `IORI_CLOUDFLARE_DEPLOY_API_TOKEN`  | `CLOUDFLARE_API_TOKEN`              |
| secret   | `ORIGIN`                            | `ORIGIN`                            |
| secret   | `VAPID_SUBJECT`                     | `VAPID_SUBJECT`                     |

このうち `IORI_INTEREST_FEED_URL`、`IORI_QUEUE_CONSUMER`、`IORI_REQUIRE_EXISTING_WORKER` は任意の variable です。この workflow を自分のリポジトリで使うときは、次のように設定します。

- `IORI_QUEUE_CONSUMER`: 未設定のときは `false` を渡します。`false` を渡すと、配備のコマンドは consumer を wrangler の設定に書かず、Queue と Worker に以前から存在する consumer と route を使い続けます。wrangler の設定に書かれていない consumer と route は、`wrangler deploy` が変えません。以前から存在する consumer と route が無く、配備のコマンドに consumer を書かせるときは、`true` を設定します。`false` 以外の値は、consumer を書く扱いです。
- `IORI_REQUIRE_EXISTING_WORKER`: 未設定のときは `true` を渡します。`true` を渡すと、`IORI_WORKER_NAME` の誤りで、`wrangler deploy` が新しい Worker を作らないようにします。Worker が無いとき、配備は Cloudflare を変更する前に失敗します。Worker をまだ配備していない最初の配備では、`false` を設定します。
- `IORI_INTEREST_FEED_URL`: 未設定のときは空を渡し、フィードの同期は動きません。使うときは、フィードの URL を設定します。

workflow は、Worker の secret を登録も変更もしません。Worker の secret を変えるときは、`wrangler secret put` を使います。

## 戻し方

配備を戻すときは、Worker と D1 を別々に戻します。

Worker は、次のどちらかで戻します。

- `wrangler rollback` で、前の版に戻します。版の ID は `wrangler deployments list --name <Worker の名前>` で確認します。

```bash
pnpm --filter iori exec wrangler deployments list --name <Worker の名前>
pnpm --filter iori exec wrangler rollback <バージョン ID> --name <Worker の名前>
```

- コードを前の状態に戻して、もう一度配備します。
  - セルフホストでは、戻したい版の commit を checkout して、「配備する」の手順を実行します。
  - 本番では、問題の変更を取り消す revert の PR を作り、レビューを受けて main に merge します。merge の後に、`deploy-iori.yml` が配備します。手元から本番の値で配備しません。

D1 は、Time Travel で、配備の直前の時刻に戻します。配備の直前の時刻は、GitHub Actions の run の開始時刻から決めます。`time-travel info` は、D1 の現在の bookmark を表示します。`time-travel restore` は、指定した時刻の状態に D1 を戻します。

```bash
pnpm --filter iori exec wrangler d1 time-travel info <D1 の名前>
pnpm --filter iori exec wrangler d1 time-travel restore <D1 の名前> --timestamp=<配備の直前の時刻>
```

次の点に注意します。

- `wrangler rollback` と再配備は、D1 の migration を戻しません。migration は revert では戻りません。migration で表や列が変わった D1 に、前の版の Worker を組み合わせると、Worker が動かないことがあります。このときは、D1 も Time Travel で戻します。
- Time Travel は、指定した時刻より後に D1 へ書き込まれた行をすべて失います。配備の後に、利用者が投稿した内容も含みます。戻す前に、失ってよい範囲かを確認します。

## 運用の設定と監視

### AI クローラーの拒否

変数 `IORI_BLOCK_AI_CRAWLERS` は、AI クローラーを拒否する方針を決めます。値は `images` と `off` の2つです。

- `images`: AI クローラーによる画像の取得だけを、`robots.txt` の `Disallow` と 403 の応答で拒否します。
- `off`: AI クローラーを拒否せず、`robots.txt` に AI クローラーの記述を出しません。

Worker は、未設定の場合と、この2つ以外の値の場合を、`images` として扱います。`wrangler.deploy.template.jsonc` の `vars` に、`images` が書かれています。

### Bluesky 連携

変数 `IORI_BLUESKY_CROSSPOST` と `IORI_BLUESKY_TIMELINE` は、Bluesky 連携の2つの機能を切り替えます。`wrangler.deploy.template.jsonc` の `vars` に、どちらも `enabled` と書かれています。2つの機能は独立しているので、片方だけを有効にできます。値を変えるときは、テンプレートを編集して、もう一度配備します。

どちらの機能も、`BLUESKY_CREDENTIAL_KEY` が有効なときだけ動きます。

- `IORI_BLUESKY_CROSSPOST`: `enabled` のとき、iori の投稿を Bluesky に送ります。送信に失敗した投稿は、3時間ごとの定期実行が再送します。
- `IORI_BLUESKY_TIMELINE`: `enabled` のとき、毎分の定期実行が、Bluesky の home タイムラインを取り込みます。取り込んだ行は、D1 の `bluesky_timeline_items` に保存します。3時間ごとの定期実行が、30日より古い行を削除します。

通知の取り込みに、専用の変数はありません。`IORI_BLUESKY_TIMELINE` が `enabled` のとき、毎分の定期実行が Bluesky の通知も取得して、iori の通知に保存します。

- 最初の取り込みでは、過去30日以内の通知を、最大500件（1ページ100件、最大5ページ）保存します。最初の取り込みでは、Web Push を送りません。
- 2回目以降の取り込みでは、15分より古い通知の Web Push を送りません。1回の実行で個別に送る Web Push は、最大5件です。

### 興味の情報源のフィード

変数 `IORI_INTEREST_FEED_URL` は、ダイジェストの推薦に使う興味の情報源にするフィードの URL を決めます。RSS か Atom の URL を `https` で書きます。

毎日 21:00 UTC の定期実行が、このフィードを取得して、管理者の興味の情報源として保存します。記事の URL がフィードと同じ origin のとき、その URL に `.md` を付けた URL から本文を取得して、推薦の材料にします。取得できないときは、フィードの description を使います。

未設定か空のとき、定期実行はフィードを取得せず、何も保存しません。配備のコマンドは、この変数を Worker の変数に書きます。

### 監視

次の項目を、Cloudflare のダッシュボードで監視します。

- Worker のエラー率と `/readyz`: `/readyz` は、D1、R2、KV、静的ファイルを実際に読み、Queue の `send` と VAPID の2つの secret の有無を確認します。すべて成功すると 200、1つでも失敗すると 503 を返します。レスポンスの `bindings` に、項目ごとの成否が入ります。503 のときは、`bindings` で失敗した項目を確認します。直前の配備が原因なら、「戻し方」に従って戻します。
- Queue の再試行と DLQ: 再試行の増加、DLQ への到達、consumer の失敗が対象です。consumer の失敗と配送の失敗の件数を確認します。
- D1: クエリのエラー率が閾値を超えたときに、D1 の可用性と migration の状態を確認します。
- R2: get と put の失敗が対象です。バケットの名前と失敗の件数を確認します。
- ActivityPub の配送: 配送の失敗の件数が増えたときに、Queue と DLQ の状態を確認します。
- Web Push: 送信の失敗の件数が増えたときに、VAPID の2つの secret が登録されているかを確認します。
- 日次のデータの件数: 通常の利用で説明できない件数の変化があるときに、現在の利用状況と照合します。

### 公開する場所に書く内容

公開リポジトリ、workflow の summary、Issue、PR、公開ログに書いてよい値は、リソースの論理名、件数、時刻、成否だけです。次の値は書きません。

- アカウント ID、D1 の ID、KV namespace の ID
- Workers の URL
- secret の値
- 描画した wrangler の設定（`apps/iori/workers/iori/.generated` の中のファイル）
- SQL とエクスポートの内容
- HTTP の応答本文
