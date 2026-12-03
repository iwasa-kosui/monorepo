# Cloudflare 移行の実行手順

作業者はこの手順で認証と Environment を準備し、運用を [cutover runbook](./cloudflare-cutover-runbook.md)に従って進めます。public repository と GitHub-hosted `ubuntu-latest` を使います。以下のコマンドを一括実行せず、各段階の完了条件を確認して進めてください。ユーザーの判断により、今回の移行は staging を使わず production だけで行うため、この文書にある staging の手順は任意です。

以下は作業者のローカル Bash で行います。レビュー対象の checkout のルートへ移動し、同じシェルを使います。`iori_ops_dir` は repository 外の一時作業領域です。

```bash
umask 077
iori_ops_dir="$(mktemp -d "${TMPDIR:-/tmp}/iori-operator.XXXXXX")"
iori_repo='iwasa-kosui/monorepo'
export WRANGLER_SEND_METRICS=false
export WRANGLER_LOG_PATH="$iori_ops_dir/wrangler.log"
```

ディレクトリは mode `0700`、配下のファイルは `0600` で管理します。shell trace を有効にしません。作業終了時は必要な記録を承認済みの非公開保管先へ移し、この作業で作った一時領域だけを削除します。

## 1. Cloudflare の認証

1. 作業者が [Cloudflare Dashboard](https://dash.cloudflare.com/login) に既存アカウントでログインします。パスワードや token をチャットへ送る必要はありません。
2. 対象 account・zone、R2 の利用可否、担当者の作成権限を Dashboard で確認します。新しい課金契約が必要なら、その契約を承認してから進めます。この移行は Cloudflare Workers の有料プラン Workers Paid を前提とします。サインインで使う argon2 のハッシュ計算は、workerd 上のテスト `apps/iori/workerd-tests/worker.test.ts` で 1 回あたり約 2.1 秒の CPU 時間がかかりました。無料プランは 1 リクエストあたりの CPU 時間の上限が 10ms なので、サインインが失敗します。有料プランの既定の上限は 30 秒です。切替の前に、対象 account が Workers Paid であることを確認します。
3. ローカル CLI を使う場合は、repository の固定 Wrangler で OAuth 認証を行います。ブラウザーのログインと CLI の認証は別々に確認します。

```bash
pnpm --silent --filter iori exec wrangler login >"$iori_ops_dir/login.log" 2>&1
pnpm --silent --filter iori exec wrangler whoami >"$iori_ops_dir/whoami.log" 2>&1
```

ブラウザーで要求される権限を確認して認証を完了します。終了コードと非公開の `whoami.log` で対象 account への認証を確認し、公開記録には pass/fail だけを残します。認証 URL も公開しません。CLI の仕様は [Wrangler の認証コマンド](https://developers.cloudflare.com/workers/wrangler/commands/general/#login)を参照してください。

**完了条件:** 対象 account と実行に必要な認証が確認できる。ローカル OAuth の成功だけで Actions の role token が設定済みとは扱わない。

## 2. GitHub Environment の保護

`production` で、ユーザーが選択した `protected_branches` 方式を使います。staging を使う場合は、`staging` でも同じ方式を使います。2026-10-31 の API 読み戻しでは、`production` と `staging` の Environment が下表の Required reviewers、Prevent self-review、Deployment branches and tags、API の branch policy と一致しました。再開時は、この節のコマンドで同じ項目を再確認します。required reviewer の設定と、後続 job の実行承認も記録してください。

| 設定                         | 今回の設定案                                                |
| ---------------------------- | ----------------------------------------------------------- |
| Required reviewers           | User 1件                                                    |
| Wait timer                   | 0分                                                         |
| Prevent self-review          | 無効。起動者本人による承認を許可                            |
| Deployment branches and tags | Protected branches only                                     |
| API の branch policy         | `protected_branches: true`, `custom_branch_policies: false` |
| Repository の前提            | `main` に branch protection を設定                          |

設定を変更する場合は、GitHub repository の **Settings → Environments** で操作します。既に別の保護規則が追加されている場合は、この表で上書きせず差分を確認します。本人による承認を禁止する方針なら、別の承認者を決めてから設定案を変更します。

設定を変更した後と再開時に、`production` Environment の読み戻しを行います。staging を使う場合だけ、変数を `staging` に変更して Environment の確認を繰り返します。`main` の保護状態も確認します。

```bash
iori_environment=production
gh api "repos/$iori_repo/environments/$iori_environment" \
  --jq '{rules: [.protection_rules[] | {type, wait_timer, prevent_self_review, reviewers: [.reviewers[]? | .reviewer.login]}], policy: .deployment_branch_policy}'
gh api "repos/$iori_repo/branches/main" --jq '{name, protected}'
```

**完了条件:** `production` に required reviewer が存在し（staging を使う場合は `staging` にも存在し）、`protected_branches=true`、`custom_branch_policies=false`。`main` は branch protection が有効で、API の `protected` が `true`。個別の deployment branch policy は作成しません。

**2026-10-31 の結果:** `gh api` の読み戻しで、`production` は required reviewer が User 1件、`prevent_self_review=false`、`protected_branches=true`、`custom_branch_policies=false` でした。`staging` も同じ値でした。`staging` の確認が要るのは、staging を使う場合だけです。`main` は `protected=true` でした。

Environment は保護されたブランチを許可し、`main` だけに限定するものではありません。対象を `main` に固定するのは、Worker workflow の `GITHUB_REF=refs/heads/main` と最新 main SHA の一致検査です。この2つの制御を維持します。repository に branch protection rule が1件もない場合、Protected branches only でも全ブランチが許可されるため、Environment の設定だけで完了としません。[GitHub の deployment branch 制限](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments#deployment-branches-and-tags)

`main` への push で起動する配備は、Worker 配備の `.github/workflows/deploy-iori-worker-main.yml`（`Deploy iori Worker (main)`）です。この workflow は、本番の Worker の中身か配備に影響するファイルを変える push で `deploy-worker` を実行します。対象は、`apps/iori/src`（テストを除く）、`public`、`drizzle-d1`、`workers/iori/wrangler.template.jsonc`、`infra/cloudflare` の Terraform 定義、`scripts`（テストと型定義を除く）、依存とビルドの設定ファイル、`packages/result`、この workflow 自身です。docs とテストだけを変える push では、この workflow は起動しません。正確な一覧は workflow の `on.push.paths` にあります。environment は `production` 固定なので、push で起動した job も production の承認待ちになります。

2つの workflow（`Deploy iori Worker`、`Deploy iori Worker (main)`）は、concurrency group `deploy-iori-worker-production` を共有します。push で起動した `deploy-worker` が production の承認待ちの間は、その run がこの group を占有します。このため、dispatch の操作は、push で起動した run が終わるまで待たされます。dispatch の操作は、`deploy-iori-worker.yml` の各 operation です。GitHub は group ごとに待ちの run を1件しか保ちません。後から来た push の run が、待っている dispatch の run を取り消すことがあります。承認者は、push で起動した run を承認するか却下するかを速やかに決めます。dispatch の操作を先に通したいときは、承認者が push で起動した run を却下します。作業者は、dispatch した後に、その run が取り消されずに残っているかを確かめます。main に新しい配備の run が始まると、workflow「Cancel superseded iori deploys」が、まだ deploy-worker の job を開始していない古い run を自動で取り消します。Actions の履歴には、この run が cancelled と表示されます。

push で起動した run を承認者が却下した場合や、その run が取り消された場合は、本番の Worker が main より古いまま残ります。`Deploy iori Worker (main)` は配備の対象のファイルを変える push でしか起動しないので、docs やテストだけの push では本番は main に追いつきません。GitHub は push の差分の先頭300ファイルだけで paths を判定するので、大きな push では対象のファイルを変えていても起動しないことがあります。これらの場合、作業者は dispatch の操作を終えた後に、`deploy-iori-worker.yml` を `operation=deploy-worker`、`environment=production`、`main_sha=<最新の main の SHA>` と移行時の `generation`、`migration_run_id`、`migration_main_sha` で dispatch し、本番を main に合わせます。

Environment と `main` の保護は、2026-10-31 の読み戻しで有効を確認しました。**merge より前に、この保護が維持されていることを再確認してください。** Ready 化・merge は明示承認後に行い、承認者は、merge により起動した Worker 配備の job を、merge した変更を本番に出してよいと確かめてから承認します。

## 3. 移行先と Environment inputs の準備

### 3.1 用途別 credential

1. 稼働中の generation と移行時の run ID を、非公開の作業記録に固定します。generation は先頭が小文字英字の8〜20文字の小文字英数字、run ID は英数字・`_`・`-` の1〜80文字です。
2. [infra README](../../infra/cloudflare/README.md#environment-references)に従い、Cloudflare API token を用意します。`deploy-worker` と `put-worker-secrets` は、この token を `IORI_CLOUDFLARE_DEPLOY_API_TOKEN` として使います。

Cloudflare REST API token の実際の permission と readback API の適合も確認します。通常の広い token を全 role に流用して完了扱いにしません。

### 3.2 登録する参照名

値は GitHub の **Settings → Environments → 対象 Environment → Environment secrets** へ登録します。下表は全9名を網羅しています。

| 用途          | Secret 名                                                | 値の準備元                                                                 |
| ------------- | -------------------------------------------------------- | -------------------------------------------------------------------------- |
| 移行先        | `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_ZONE_ID`, `ORIGIN`  | 確認済み account・zone・canonical origin                                   |
| 実行 identity | `IORI_ADMISSION_IDENTITY`                                | 次項の同じ environment/generation/SHA/run と smoke の項目                  |
| API role      | `IORI_CLOUDFLARE_DEPLOY_API_TOKEN`                       | 第3.1節の token                                                            |
| Smoke         | `SMOKE_QUEUE_TOKEN`                                      | 16〜1,024文字のランダム ASCII。`put-worker-secrets` が入口で形を検査します |
| Web Push      | `VAPID_PRIVATE_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_SUBJECT` | 既存購読と対応する承認済み VAPID 設定                                      |

operation が使う参照名は、次のとおりです。

- `deploy-worker`: `CLOUDFLARE_ACCOUNT_ID`、`CLOUDFLARE_ZONE_ID`、`IORI_ADMISSION_IDENTITY`、`ORIGIN`、`VAPID_SUBJECT`、`IORI_CLOUDFLARE_DEPLOY_API_TOKEN`
- `put-worker-secrets`: `CLOUDFLARE_ACCOUNT_ID`、`IORI_ADMISSION_IDENTITY`、`IORI_CLOUDFLARE_DEPLOY_API_TOKEN`、`VAPID_PUBLIC_KEY`、`VAPID_PRIVATE_KEY`、`SMOKE_QUEUE_TOKEN`。任意の secret として `BLUESKY_IDENTIFIER` と `BLUESKY_APP_PASSWORD` も受け取ります
- `put-bluesky-secrets`: `CLOUDFLARE_ACCOUNT_ID`、`IORI_ADMISSION_IDENTITY`、`IORI_CLOUDFLARE_DEPLOY_API_TOKEN`、`BLUESKY_IDENTIFIER`、`BLUESKY_APP_PASSWORD`。任意の secret として `BLUESKY_CREDENTIAL_KEY` も受け取ります
- `delete-rehearsal-d1`: `CLOUDFLARE_ACCOUNT_ID`、`IORI_CLOUDFLARE_DEPLOY_API_TOKEN`
- `move-unfollowed-reposts-dry-run`、`move-unfollowed-reposts`、`delete-unfollowed-posts-dry-run`、`delete-unfollowed-posts`、`prune-federated-posts-dry-run`、`ensure-event-archive-bucket`、`x-data-stats`: `CLOUDFLARE_ACCOUNT_ID`、`IORI_CLOUDFLARE_DEPLOY_API_TOKEN`
- `delete-blocked-domain-posts-dry-run`、`delete-blocked-domain-posts`: `CLOUDFLARE_ACCOUNT_ID`、`IORI_CLOUDFLARE_DEPLOY_API_TOKEN`

プラグインのインスタンスの秘密値は、運用者が `PLUGIN_<ID>__<NAME>` の名前で Worker の secret に入れます。`<ID>` はプラグインの `id` を英大文字にし、ハイフンをアンダースコアに置き換えた値です。`<NAME>` はプラグインが宣言した秘密値の名前です。`put-worker-secrets` と `put-bluesky-secrets` は、この secret を入れません。この文書には、この secret を入れる operation がありません。

既存の `IORI_VAPID_*` と汎用 `CLOUDFLARE_API_TOKEN` は、新しい名前への自動マッピングではありません。VAPID については、下の「[VAPID 値の確認](#vapid-値の確認)」にユーザーの回答と自動の検査を書いています。GitHub API から secret 値を取り出すこともできません。既存の安全な保管元から適合する値を用意します。

### VAPID 値の確認

- 2026-11-01 にユーザーが回答しました。production Environment の旧名 `IORI_VAPID_*` と、repo レベルの `VAPID_*` は同じ鍵です。workflow は repo レベルの `VAPID_PUBLIC_KEY`、`VAPID_PRIVATE_KEY`、`VAPID_SUBJECT` を受け取ります。
- Worker の満たすべき条件は、移行前から使っている既存購読と同じ鍵を使うことです。
- `put-worker-secrets` は、Worker に値を送る前に、次の検査を自動で行います（`scripts/vapid-origin-check.mjs` の `vapidKeyPairMatches`）。
  - `VAPID_PRIVATE_KEY` から導いた公開鍵が、`VAPID_PUBLIC_KEY` と一致すること。
  - 2つの鍵が、パディングなしの base64url であること。秘密鍵は 32 byte、公開鍵は `0x04` で始まる 65 byte でなければなりません。Worker の Web Push の実装も、パディングなしの base64url しか受け付けません。
- どちらかの検査に失敗すると、`put-worker-secrets` は `stage=put-worker-secrets`、`reason=vapid-rejected` の `IORI_DIAG` の行を出して止まります。この時点で Worker の secret は変わっていません。
- `put-worker-secrets` は、`ORIGIN` の `/api/v1/push/vapid-public-key` が返す公開鍵との照合を行いません。
- `reason=vapid-rejected` で止まった場合、ユーザーが承認済みの保管元にある `VAPID_PUBLIC_KEY`、`VAPID_PRIVATE_KEY`、`VAPID_SUBJECT` を、production Environment の secret として標準入力で登録します。鍵は、末尾の `=` と改行を除いた base64url の値で登録します。パディングや改行が残っていると、同じ検査で再び失敗します。Environment secret は、同じ名前の repo レベル secret より優先されます。登録した後に、作業者が `put-worker-secrets` をやり直します。
- 切り替えは終わっています。workflow は旧名の `IORI_VAPID_*` と variable `IORI_VAPID_SUBJECT` を読まないので、削除してかまいません。

CLI で1件ずつ登録する場合は、値を command argument にせず、承認済みの mode `0600` ファイルを標準入力に渡します。これは登録例であり、全値を自動生成するコマンドではありません。

```bash
gh secret set IORI_CLOUDFLARE_DEPLOY_API_TOKEN \
  --repo "$iori_repo" --env "$iori_environment" \
  < "$iori_ops_dir/deploy-api-token"
gh secret list --repo "$iori_repo" --env "$iori_environment"
```

### 3.3 Identity の照合

`IORI_ADMISSION_IDENTITY` は JSON 内容を登録します。値は実データ・実リソースから選び、次の対応を検査します。

| JSON field                                                  | 対応する値                                                              |
| ----------------------------------------------------------- | ----------------------------------------------------------------------- |
| `environment`, `generation`, `runId`                        | workflow の `environment`, `generation`, `migration_run_id`             |
| `mainSha`                                                   | 移行に使うレビュー済み最新 main の40桁 SHA                              |
| `hostname`                                                  | `ORIGIN` の canonical hostname                                          |
| `workerHostname`                                            | 新 generation の確認済み workers.dev hostname                           |
| `smoke.username`, `smoke.uploadFilename`, `smoke.articleId` | schema が必須にしている項目。いまはどの operation も smoke を実行しない |

`smoke.*` の項目は `IORI_ADMISSION_IDENTITY` の schema が必須にしていますが、いまはどの operation も smoke を実行しません。どの operation も Worker の OGP 生成の経路を検証しません。作業者は、その経路を第4.2節の「production での OGP 確認」で確かめます。

fixture のゼロ UUID や仮の hostname を本番へ登録しません。identity は、稼働中の generation の途中で差し替えません。

**完了条件:** 参照名、対象、権限、鍵の対応、identity が揃う。各 role の実接続が検証できるまで credential 名だけで pass にしない。

## 4. Hosted workflow の実行

### 4.1 実行を固定する

この節は第1〜3節の該当する前提が揃い、PR のレビューと明示承認後の merge が完了してから使います。

```bash
iori_main_sha="$(gh api "repos/$iori_repo/commits/main" --jq .sha)"
iori_environment=production
iori_generation='<稼働中のgeneration>'
iori_migration_run_id='<移行時のrunID>'
```

この例は `production` で実行します。staging を使う場合だけ、`iori_environment` を `staging` に変更します。`iori_main_sha` をレビュー対象および Environment の identity と照合します。main が進んだら実行を止めて再レビューし、古い identity を黙って書き換えません。PR head をそのまま main SHA として使いません。

### 4.2 一段階ずつ dispatch する

次のコマンドで `deploy-worker` を dispatch します。`iori_operation` だけを変更すると、同じコマンドで `put-worker-secrets` も dispatch できます。

```bash
iori_operation=deploy-worker
gh workflow run deploy-iori-worker.yml --repo "$iori_repo" --ref main \
  -f main_sha="$iori_main_sha" \
  -f migration_main_sha='<移行時の main SHA>' \
  -f operation="$iori_operation" \
  -f environment="$iori_environment" \
  -f generation="$iori_generation" \
  -f migration_run_id="$iori_migration_run_id"
```

Actions が返した run を開き、対象 operation、environment、generation、run ID、event SHA を確認して Environment の pending deployment を承認します。承認を回避するために Environment 設定を緩めません。run の識別には dispatch 直後の一覧も使えますが、「最新の1件」だけで断定せず日時と入力を照合します。

```bash
gh run list --repo "$iori_repo" --workflow deploy-iori-worker.yml \
  --branch main --event workflow_dispatch --limit 10 \
  --json databaseId,headSha,status,conclusion,createdAt
iori_actions_run_id='<照合済みのActions run番号>'
gh run view "$iori_actions_run_id" --repo "$iori_repo" \
  --json status,conclusion,jobs
```

HTTP body や raw log を取得・公開せず、各 job の sanitized status を確認します。dispatch が成功しただけでは operation の成功ではありません。失敗・timeout・結果不明なら、新しい操作や再実行を始める前に第5節へ進みます。

`deploy-worker` は active generation の通常更新用です。`deploy-worker` は、`wrangler deploy` の前に、D1 のマイグレーションを本番の D1 に適用します。手動用の `d1:migrate:remote` は、基準の記録の判定を通らず、本番の D1 で 0000 を再実行して失敗するので、本番では使いません。`deploy-worker` は `main` への push でも `Deploy iori Worker (main)` として起動します。この起動では、generation、`migration_run_id`、`migration_main_sha` を入力で受け取らず、Environment secret の `IORI_ADMISSION_IDENTITY` から Node の処理が取り出します。取り出した値は公開ログに出しません。この workflow に `workflow_dispatch` はありません。手動で Worker を配備するときは、従来どおり `deploy-iori-worker.yml` の `deploy-worker` を dispatch します。dispatch 版と同じく、`deploy-worker` は smoke を実行しません。push 版では、この workflow が generation、`migration_run_id`、`migration_main_sha` を同じ secret `IORI_ADMISSION_IDENTITY` から取り出します。このため、admission の照合は自己比較になり、dispatch 版にある「操作者の入力と secret の突き合わせ」は働きません。`deploy-worker` は、Terraform の state と準備記録を読みません。`deploy-worker` は、D1、KV、Queue、DLQ、Queue の consumer の id を、`wrangler deploy` の前に Cloudflare API で名前から引きます。名前は generation から決まります。一致が0件か2件以上の場合、`deploy-worker` は `wrangler deploy` の前に止まります。安全性は、identity の中身の検査と、名前から引いた id による active な Worker とリソースの読み戻しの照合に頼ります。

**OGP 画像の生成:** 移行時に存在した記事の OGP 画像は、データ移行の backfill が Node で生成して R2 に保存しました。切替後に公開した記事の OGP 画像は、Worker が `/api/og/articles/<article-id>` への要求で生成します。Worker はこの要求で R2 の `og/<article-id>.png` を探し、あれば返します。無ければ、公開済みの記事に限り Worker が PNG を生成し、R2 の `og/<article-id>.png` に保存して返します。記事の公開時には生成しません。次の点に注意してください。

- 最初の要求では、Worker が生成を終えるまで応答が遅くなります。2 回目以降は、Worker が R2 の PNG をそのまま返します。
- 記事が無い場合と記事が未公開の場合、Worker は生成せず 404 を返します。
- R2 の読み取り、D1 の記事参照、フォント取得、描画のいずれかに失敗すると、Worker は 503 を返し、`Retry-After: 60` と `Cache-Control: public, max-age=60` を付けます。Worker は R2 に保存せず、失敗を Worker のログに記録します。
- Worker は、失敗した記事への要求に対して、失敗から 60 秒間は生成を試みず 503 を返します。この記録は Worker の isolate ごとのメモリにあり、isolate が変わると消えます。60 秒を過ぎた要求で、Worker が再び生成を試みます。
- 生成時に、Worker は Google Fonts の `fonts.googleapis.com` と `fonts.gstatic.com` から、タイトルの描画に必要な文字だけのフォントを取得します。Worker の外向きの通信先が増えます。
- 生成は Worker の CPU 時間を使います。`workers/iori/wrangler.template.jsonc` に `limits.cpu_ms` は無く、Worker は Workers Paid の既定値 30 秒の範囲で動く想定です。Workers Free の CPU 時間 10 ms には収まらない想定です。第1節のとおり、この移行は Workers Paid を前提とします。

**production での OGP 確認:** 次を確認します。

1. R2 に `og/<article-id>.png` が無い公開済みの記事を1件選びます。
2. その記事について `/api/og/articles/<article-id>` を1回要求します。ブラウザでこの URL を開き、PNG が表示されることも確かめます。
3. 応答が 200 で、`Content-Type` が `image/png` であることを確認します。
4. R2 に `og/<article-id>.png` が保存されたことを確認します。

記録には pass/fail だけを残します。

### 4.3 deploy-worker の失敗の行

`deploy-worker` が失敗すると、公開ログの `stage=hosted-operation` の行の前に、`IORI_DIAG stage=<段> program=none exit=none signal=none reason=<語>` の行が出ます。読み取りが `state-mismatch` で止まったときは、外れた条件を示す `resource-` で始まる行が最大8行出て、最後に分類の行が1行出ます。行には固定の語だけが入り、メッセージの本文や ID は入りません。`main` への push で起動する `Deploy iori Worker (main)` も同じ `deploy-worker` の処理を実行するので、失敗したときに同じ `deploy-worker-*` の行を出します。この起動では generation、`migration_run_id`、`migration_main_sha` を `IORI_ADMISSION_IDENTITY` から取り出し、行にも出しません。

| `stage`                 | operation と時点                                                                                                          |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `deploy-worker-before`  | deploy-worker で、レビュー済みの Worker の version の deploy を始める前                                                   |
| `deploy-worker-resolve` | deploy-worker で、`wrangler deploy` の前に、D1、KV、Queue、DLQ、consumer の id を Cloudflare API で名前から引いている途中 |
| `deploy-worker-migrate` | deploy-worker で、`wrangler deploy` の前に、D1 の基準の記録とマイグレーションを適用している途中                           |
| `deploy-worker-deploy`  | deploy-worker で、レビュー済みの Worker の version を deploy している途中                                                 |
| `deploy-worker-after`   | deploy-worker で、レビュー済みの Worker の version を deploy した後。deploy の後の Worker とリソースの読み直しを含みます  |
| `unclassified`          | 上のどれにも当たらない段                                                                                                  |

分類の行の `reason` には固定の語が出ます。固定の語に当たらない失敗では `unclassified` が出ます。`deploy-worker-after` で止まった場合は、Worker の新しい version が既に deploy されています。作業者は、Worker の version を記録して、レビューに戻します。`deploy-worker-deploy` で止まった場合は、Worker の新しい version が既に deploy されている可能性があります。作業者は、Worker の現在の version を読み取って記録し、レビューに戻します。

`deploy-worker` は、D1 のマイグレーションと `wrangler deploy` の前に、対象の環境で動いている現行の Worker の binding を検査します。現行の Worker に期待する binding がないと、`deploy-worker` は `stage=deploy-worker-before reason=worker-binding-missing` を出して止まり、環境は変わりません。binding を初めて足す PR は、同じ PR で、その名前を `apps/iori/scripts/update-active-worker.mjs` の `BINDINGS_ADDED_BY_THIS_RELEASE` に足します。既存の binding を、まだ持たない環境や世代に初めて入れる配備でも、作業者は配備の前に、この一覧に名前を足す PR を merge します。この一覧に名前がある binding に限り、配備前の検査は binding がないことを許します。一覧に名前があっても、現行の Worker にある binding の内容が期待と違うときは、`deploy-worker` は `worker-binding-mismatch` で止まります。配備後の検査は、全 binding を必須にします。binding を入れるすべての環境と世代で配備が成功したら、作業者は別の PR で、この一覧を `[]` に戻します。名前が一覧に残ると、binding が欠けた Worker も配備前の検査を通り、欠落は配備で環境が変わった後の検査で初めて見つかります。

`deploy-worker-before` と `deploy-worker-after` の読み取りが `state-mismatch` で止まったときは、外れた条件ごとに次の語の行が最大8行出ます。

| `reason`                     | 意味                                                                                   |
| ---------------------------- | -------------------------------------------------------------------------------------- |
| `resource-input`             | 読み取りに渡したリソースの ID の形が不正か、Queue と DLQ の ID が同じです。            |
| `resource-d1`                | D1 の uuid か名前が一致しません。                                                      |
| `resource-kv`                | KV の ID か title が一致しません。                                                     |
| `resource-r2`                | uploads、event-archive、transfer のどれかの bucket の名前が一致しません。              |
| `resource-queue-identity`    | Queue か DLQ の ID か名前が一致しません。                                              |
| `resource-queue-paused`      | Queue か DLQ の配送の一時停止の状態が期待と違います。                                  |
| `resource-queue-shape`       | Queue の応答の consumers、producers、件数の形が不正です。                              |
| `resource-queue-created`     | Queue の作成日時が無いか、日時の形ではありません。                                     |
| `resource-dlq-attached`      | DLQ に consumer か producer があります。                                               |
| `resource-consumer-count`    | Queue の consumer の件数が期待と違います。                                             |
| `resource-producer`          | Queue に、自分の Worker 以外の producer があります。                                   |
| `resource-consumer-type`     | consumer の種別が Worker ではありません。                                              |
| `resource-consumer-script`   | consumer の Worker 名が自分の Worker と一致しません。                                  |
| `resource-consumer-dlq`      | consumer の DLQ の名前が一致しません。                                                 |
| `resource-consumer-id`       | consumer の ID が無いか、形が不正です。                                                |
| `resource-consumer-settings` | consumer の batch size、待ち時間、再試行の回数、再試行の間隔のどれかが期待と違います。 |
| `resource-domain-public`     | transfer の bucket の r2.dev の公開 URL が無効になっていません。                       |

`deploy-worker-resolve` で止まると、`wrangler deploy` は実行されていません。この段は、Cloudflare に何も書き込みません。この段の失敗では、`IORI_DIAG` の行が2行出ます。1行目の `reason` は、どのリソースの id を引いている途中かを示す語です。2行目の `reason` は、止まった原因を示す語です。

| 1行目の `reason`   | 引いている途中のリソース |
| ------------------ | ------------------------ |
| `resolve-d1`       | D1 database              |
| `resolve-kv`       | KV namespace             |
| `resolve-queue`    | Queue                    |
| `resolve-dlq`      | dead letter queue        |
| `resolve-consumer` | Queue の consumer        |

| 2行目の `reason`     | 意味と作業者の判断                                                                                                                                 |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `resource-missing`   | generation の名前と一致するリソースが0件です。作業者は、`IORI_ADMISSION_IDENTITY` の generation が active な generation か、Dashboard で確かめます |
| `resource-ambiguous` | 一致するリソースが2件以上です。作業者は、名前の重複を Dashboard で確かめ、レビューに戻します                                                       |
| `api-forbidden`      | Cloudflare API が 401 か 403 を返しました。作業者は、`IORI_CLOUDFLARE_DEPLOY_API_TOKEN` の権限と有効期限を確かめます                               |
| `api-failed`         | 401 と 403 以外の API の失敗か、応答の形が想定と違います。一覧が20ページを超えた場合も、この語が出ます。作業者は、同じ commit で再実行してよいです |

出力の例は、次のとおりです。

```
IORI_DIAG stage=deploy-worker-resolve program=none exit=none signal=none reason=resolve-d1
IORI_DIAG stage=deploy-worker-resolve program=none exit=none signal=none reason=resource-missing
```

この行には、リソースの名前、id、応答の本文を出しません。

`reason` に `d1-baseline-mismatch` が出た場合、`deploy-worker-migrate` は D1 の読み取りと判定で止まっています。この語は、0000 の表が D1 に一部だけある場合か、読み取りの結果が想定と違う場合に出ます。この時点で、`deploy-worker-migrate` は D1 に書き込んでいません。

`deploy-worker-migrate` で止まった場合は、基準の記録かマイグレーションの一部が、本番の D1 に適用済みの可能性があります。Worker は deploy されていません。作業者は、`d1_migrations` の行と表の状態を読み取って記録し、レビューに戻します。

#### put-worker-secrets で Worker の secret を更新する

`put-worker-secrets` は、稼働中の Worker の secret の `VAPID_PUBLIC_KEY`、`VAPID_PRIVATE_KEY`、`SMOKE_QUEUE_TOKEN` と、任意の `BLUESKY_IDENTIFIER`、`BLUESKY_APP_PASSWORD` だけを更新する operation です。この operation は、Worker のコードも D1 も Terraform の状態も変えません。作業者は、これらの値を GitHub の secret で入れ替えた後に、この operation で Worker に反映します。

必須の secret は `VAPID_PUBLIC_KEY`、`VAPID_PRIVATE_KEY`、`SMOKE_QUEUE_TOKEN` の3つです。いずれかが未設定の場合、job は失敗します。`BLUESKY_IDENTIFIER` と `BLUESKY_APP_PASSWORD` は任意の secret です。job は、値が空でないものだけを put します。未設定でも job は失敗しません。Worker は、この2つを直接使いません。毎分の定期実行が、管理者の登録がまだ無いときだけ、この2つを管理者の Bluesky の登録情報として D1 に一度取り込み、既存の登録を上書きしません。運用者は、取り込みを本番で確認した後に、この2つの secret を削除する予定です。`BLUESKY_CREDENTIAL_KEY` は、Bluesky の登録情報とプラグインのアクターの秘密値を暗号化する鍵として引き続き必要です。投稿は `IORI_BLUESKY_CROSSPOST` が `enabled` のときだけ動き、取り込みは `IORI_BLUESKY_TIMELINE` が `enabled` のときだけ動きます。どちらも template の値は `enabled` です。production と staging は同じ template を使います。2つの機能は互いに独立しています。Bluesky の secret だけを入れるときは `put-bluesky-secrets` を使います。この operation は production だけを受け付けます。staging に入れると、staging の Worker が同じ Bluesky アカウントに送信するからです。`put-worker-secrets` は staging でも実行でき、リポジトリ単位の Bluesky の secret も staging の Worker に入れます。staging の Worker が同じ Bluesky アカウントに送信するので、作業者は staging で `put-worker-secrets` を実行しないでください。配備の直後から取り込みが終わるまでの最長1分間と、取り込みに失敗した場合の30分以上の間、Worker は管理者の投稿を Bluesky にクロスポストせず、後から再送もしません。作業者は、配備の後に Worker のログで `bluesky_credential_imported_from_env` を確認してから、管理者の投稿を再開します。

job が受け取る secret は、次の8つです。`STAGING_ACCESS_TOKEN` と Terraform の鍵は受け取りません。

| job の環境変数            | 元の GitHub secret                 |
| ------------------------- | ---------------------------------- |
| `CLOUDFLARE_ACCOUNT_ID`   | `CLOUDFLARE_ACCOUNT_ID`            |
| `IORI_ADMISSION_IDENTITY` | `IORI_ADMISSION_IDENTITY`          |
| `CLOUDFLARE_API_TOKEN`    | `IORI_CLOUDFLARE_DEPLOY_API_TOKEN` |
| `VAPID_PUBLIC_KEY`        | `VAPID_PUBLIC_KEY`                 |
| `VAPID_PRIVATE_KEY`       | `VAPID_PRIVATE_KEY`                |
| `SMOKE_QUEUE_TOKEN`       | `SMOKE_QUEUE_TOKEN`                |
| `BLUESKY_IDENTIFIER`      | `BLUESKY_IDENTIFIER`               |
| `BLUESKY_APP_PASSWORD`    | `BLUESKY_APP_PASSWORD`             |

手順は次のとおりです。

1. 作業者は、GitHub の対象の environment で、更新したい secret（`VAPID_PUBLIC_KEY`、`VAPID_PRIVATE_KEY`、`SMOKE_QUEUE_TOKEN`）を新しい値に更新します。必須の3つのうち更新しない secret にも、Worker に入れたい現在の値が入っていることを確かめます。operation は必須の3つを必ず put するからです。`BLUESKY_IDENTIFIER` と `BLUESKY_APP_PASSWORD` は、値が空でないものだけを put します。VAPID の鍵を入れ替えると、ブラウザが登録済みの push の購読は使えなくなります。利用者は、購読し直す必要があります。
2. 作業者は、`deploy-iori-worker.yml` を `operation=put-worker-secrets`、`environment`、`main_sha=<最新の main の SHA>` と、`deploy-worker` と同じ `generation`、`migration_run_id`、`migration_main_sha` で dispatch します。
3. production の場合、承認者は job の承認待ちを承認します。
4. job は、`IORI_ADMISSION_IDENTITY` の `environment`、`generation`、`runId`、`mainSha` が dispatch の入力と一致することを確かめます。
5. job は、`SMOKE_QUEUE_TOKEN` の形式と、`VAPID_PUBLIC_KEY` と `VAPID_PRIVATE_KEY` が対の鍵であることを確かめます。
6. job は、Cloudflare API で Worker `iori-<environment>-<generation>` の deployments を読み、Worker が存在することを確かめます。
7. job は、`wrangler secret bulk` を1回だけ実行します。job は、put する値を JSON にして標準入力だけで渡し、ファイルの引数は付けません。job は、wrangler が `<put した secret の数> secrets successfully uploaded` の行を出したことも、成功の条件にします。値は、コマンドの引数にも、ログにも、`IORI_DIAG` の行にも出ません。

`wrangler secret bulk` は、put する secret を1回の設定の更新で Worker に送ります。このため、put する secret のすべてに新しい値が反映されるか、どれも反映されないかのどちらかです。1回の `put-worker-secrets` で Worker の version は1つだけ増えます。作業者は、実行後に Worker の現在の version を記録します。失敗した場合は、どの secret も新しい値になっていません。作業者は、原因を直してから `put-worker-secrets` を dispatch し直します。

失敗した場合、job は `IORI_DIAG stage=<段> program=none exit=none signal=none reason=<語>` の行を1行出します。`stage` は次のとおりです。

| `stage`                   | 時点                                                                        |
| ------------------------- | --------------------------------------------------------------------------- |
| `put-worker-secrets`      | 入力の検査（identity、値の有無、`SMOKE_QUEUE_TOKEN`、VAPID の鍵の対）の途中 |
| `put-worker-secrets-read` | Worker の存在を Cloudflare API で確かめている途中                           |
| `put-worker-secrets-put`  | `wrangler secret bulk` を実行している途中                                   |

`reason` には、次の語が出ます。

| `reason`                                        | 意味                                                                                                                                                                                                                                                |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `identity-mismatch`                             | `IORI_ADMISSION_IDENTITY` が dispatch の入力と一致しない、または JSON として読めません                                                                                                                                                              |
| `credentials-missing`                           | account ID、API token、3つの値のどれかが空です                                                                                                                                                                                                      |
| `config-invalid`                                | `CLOUDFLARE_ACCOUNT_ID` の形式が正しくありません                                                                                                                                                                                                    |
| `smoke-token-empty` など `smoke-token-<区分>`   | `SMOKE_QUEUE_TOKEN` の形式が正しくありません。`<区分>` は `empty`（空）、`space`（先頭に空白があるか、値の途中に空白や改行がある）、`charset`（空白を含まない ASCII の表示文字以外を含む）、`short`（16文字未満）、`long`（1024文字超）のどれかです |
| `vapid-rejected`                                | `VAPID_PUBLIC_KEY` と `VAPID_PRIVATE_KEY` が対になっていません                                                                                                                                                                                      |
| `workers-http-404` など `workers-http-<status>` | Worker の deployments を読む API が、その status を返しました。404 は、Worker が存在しないことを示します                                                                                                                                            |
| `workers-request`、`workers-shape`              | API への要求が失敗したか、応答の形が想定と違います                                                                                                                                                                                                  |
| `command-failed`                                | `wrangler secret bulk` が失敗したか、成功を示す `3 secrets successfully uploaded` の行が出ませんでした                                                                                                                                              |
| `aborted`                                       | 時間切れか中断で止まりました                                                                                                                                                                                                                        |

#### put-bluesky-secrets で Bluesky の secret を入れる

`put-bluesky-secrets` は、稼働中の Worker に `BLUESKY_IDENTIFIER` と `BLUESKY_APP_PASSWORD` の2つを必ず入れ、任意の `BLUESKY_CREDENTIAL_KEY` を値があるときだけ入れる operation です。この operation は、`VAPID_PUBLIC_KEY`、`VAPID_PRIVATE_KEY`、`SMOKE_QUEUE_TOKEN` を読みません。作業者は、Bluesky の secret を入れるときにこの operation を使い、`put-worker-secrets` を使いません。`put-worker-secrets` は VAPID の鍵も入れ直し、鍵が入れ替わると既存の push の購読に届かなくなって戻せないからです。

この operation は production だけを受け付けます。`environment` が `production` 以外の場合、job は最初の step で失敗します。

作業者は、`deploy-iori-worker.yml` を `operation=put-bluesky-secrets`、`environment=production`、`main_sha=<最新の main の SHA>` と、`deploy-worker` と同じ `generation`、`migration_run_id`、`migration_main_sha` で dispatch します。`IORI_ADMISSION_IDENTITY` が dispatch の入力と一致しない場合、job は Worker に何も入れる前に止まります。`BLUESKY_IDENTIFIER` と `BLUESKY_APP_PASSWORD` のどちらかが空の場合、job は `reason=credentials-missing` で失敗します。`BLUESKY_CREDENTIAL_KEY` が空か未設定の場合、job は失敗せず、この secret だけを送りません。Worker にすでにある `BLUESKY_CREDENTIAL_KEY` の値は、そのまま残ります。

`BLUESKY_CREDENTIAL_KEY` は、Bluesky の資格情報に加えて、プラグインのアクターの秘密値も暗号化します。この鍵が未設定または不正な場合、プラグインのアクターの秘密値も使えません。アクターの秘密値の API は 503 を返し、プラグインはアクターの秘密値を読めません。作業者が鍵を作り直して入れ替えると、Worker は、D1 に保存済みの Bluesky の資格情報とプラグインのアクターの秘密値を復号できなくなります。

`put-bluesky-secrets` は、`wrangler secret bulk` を使いません。job は、Cloudflare の `PATCH .../workers/scripts/{worker}/secrets-bulk` API を直接呼びます。job は、`BLUESKY_IDENTIFIER` と `BLUESKY_APP_PASSWORD` の2つと、値が空でない場合の `BLUESKY_CREDENTIAL_KEY` だけを1回のリクエストで送ります。Cloudflare の API リファレンスは、リクエストに含めない secret は変わらないと明記しています。このため、`VAPID_PUBLIC_KEY`、`VAPID_PRIVATE_KEY`、`SMOKE_QUEUE_TOKEN` は、この operation で変わりません。Cloudflare の文書で確かめられた内容は、1回のリクエストで1つの version を作ることです。

書き込みの後、job は deployment の一覧を読み直します。job は、最新の deployment が100%で新しい version を指していることを確かめます。確かめられない場合、job は失敗します。job は、secret の値と API の応答本文をログに出しません。

失敗した場合、job は次の `reason` を出します。

- `secrets-bulk-forbidden`: API が 401 か 403 を返しました。Worker の secret は変わっていない見込みです。作業者は、配備用の token `IORI_CLOUDFLARE_DEPLOY_API_TOKEN` に Workers Scripts の書き込み権限があるかを確かめます。作業者は、権限を直してから `put-bluesky-secrets` を dispatch し直します。
- `secrets-bulk-failed`: API の呼び出しが失敗したか、成功の応答を確かめられませんでした。secret が反映されたかどうかは分かりません。作業者は、同じ値で `put-bluesky-secrets` を dispatch し直せます。
- `secrets-bulk-not-deployed`: 書き込みの後の読み直しで、新しい version が100%の deployment になっていませんでした。secret は新しい version にあり、まだ配信されていない可能性があります。作業者は、Cloudflare のダッシュボードか deployment の一覧で状態を確かめます。その結果をもとに、作業者は、新しい version を deploy するか、`put-bluesky-secrets` を dispatch し直すかを決めます。`IORI_BLUESKY_CROSSPOST` と `IORI_BLUESKY_TIMELINE` が `disabled` の場合、配信中の Worker の動作に影響しません。
- `workers-http-NNN`、`workers-request`、`workers-shape`、`aborted`（`stage` が `put-bluesky-secrets-put` のとき）: job は書き込みの後の確認で止まった場合があります。secret は新しい version にある可能性があります。作業者は、`secrets-bulk-not-deployed` と同じ手順で deployment の一覧を確かめます。

#### delete-rehearsal-d1 で予行演習の空の D1 を削除する

`delete-rehearsal-d1` は、予行演習で作った空の D1 データベース `iori-production-prdrehearse1` から `iori-production-prdrehearse5` までの5つだけを削除する operation です。この operation は、Worker のコードも、ほかの D1 も、Terraform の状態も変えません。対象の名前は workflow の入力から受け取らず、スクリプトの定数で固定しています。名前が完全に一致するデータベースだけを扱うため、`iori-production-prd20261102a` などの本番の D1 は対象になりません。

job が受け取る secret は、次の2つです。

| job の環境変数          | 元の GitHub secret                 |
| ----------------------- | ---------------------------------- |
| `CLOUDFLARE_ACCOUNT_ID` | `CLOUDFLARE_ACCOUNT_ID`            |
| `CLOUDFLARE_API_TOKEN`  | `IORI_CLOUDFLARE_DEPLOY_API_TOKEN` |

手順は次のとおりです。

1. 作業者は、`deploy-iori-worker.yml` を `operation=delete-rehearsal-d1`、`environment=production`、`main_sha=<最新の main の SHA>` で dispatch します。`generation` と `migration_run_id` は空にします。`migration_main_sha` は、空にするか `main_sha` と同じ値にします。`environment` が `production` 以外の場合、job は API を呼ばずに止まります。
2. 承認者は、job の承認待ちを承認します。
3. job は、Cloudflare API で D1 の一覧を `per_page=100` で全ページ読みます。一覧に同じ名前が2件ある場合、job はその名前を削除しません。
4. job は、対象の5つについて `present` か `absent` かを、`IORI_NOTICE` の行で出します。一覧に無い対象は、削除済みとして飛ばします。
5. job は、一覧にある対象ごとに、D1 の詳細を読んで名前が対象と一致することを確かめます。次に job は、テーブルが1つも無いことを `sqlite_master` への問い合わせで確かめます。SQLite 内部のテーブル（`sqlite_` で始まる名前）と D1 内部のテーブル（`_cf_` で始まる名前）は、数えません。
6. job は、空だった対象だけを削除します。1つの対象の削除が失敗しても、job はほかの対象の処理を続けます。テーブルがある対象、名前が不一致の対象、同名が2件ある対象を、job は削除しません。
7. job は、一覧を読み直して、対象が一覧に残っていないかを確かめ、`deleted` か `remaining` かを `IORI_NOTICE` の行で出します。
8. すべての対象が一覧から消えていれば、job は成功します。1つでも削除されなかった対象があれば、job は失敗します。

公開ログに出る `IORI_NOTICE` の行は、`IORI_NOTICE rehearsal-d1 name=<対象の名前> state=<状態>` の形です。`state` には、`present`、`absent`、`empty`、`not-empty`、`ambiguous`、`check-failed`、`deleted`、`delete-failed`、`remaining` のどれかが入ります。データベースの ID と、API token は、ログに出ません。

失敗した場合、job は `IORI_DIAG stage=<段> program=none exit=none signal=none reason=<語>` の行を、失敗の種類ごとに出します。`stage` は次のとおりです。

| `stage`                   | 時点                                                          |
| ------------------------- | ------------------------------------------------------------- |
| `rehearsal-delete`        | 入力の検査（`IORI_ENVIRONMENT`、account ID、API token）の途中 |
| `rehearsal-delete-list`   | D1 の一覧を読んでいる途中、または同名が2件ある場合            |
| `rehearsal-delete-check`  | 詳細の名前の確認と、空かどうかの検査の途中                    |
| `rehearsal-delete-remove` | D1 を削除している途中                                         |
| `rehearsal-delete-verify` | 削除後の一覧の読み直しの途中                                  |

`reason` には、次の語が出ます。

| `reason`                                     | 意味                                                                                            |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `config-invalid`                             | `IORI_ENVIRONMENT` が `production` ではないか、`CLOUDFLARE_ACCOUNT_ID` の形式が正しくありません |
| `credentials-missing`                        | account ID か API token が空です                                                                |
| `api-forbidden`                              | Cloudflare API が 401 か 403 を返しました。API token の権限を確かめます                         |
| `d1-http-<status>`、`d1-request`、`d1-shape` | API が `<status>` を返したか、要求が失敗したか、応答の形が想定と違います                        |
| `identity-mismatch`                          | D1 の詳細の名前が、対象の名前と一致しません                                                     |
| `resource-ambiguous`                         | 同じ名前の D1 が2件あります                                                                     |
| `rehearsal-d1-not-empty`                     | D1 にテーブルがあるか、問い合わせの結果の形が想定と違います                                     |
| `rehearsal-d1-remaining`                     | 削除した後も、D1 が一覧に残っています                                                           |
| `aborted`                                    | 時間切れか中断で止まりました                                                                    |

失敗した場合、削除できた D1 は戻りません。作業者は、`IORI_NOTICE` の行で残っている対象を確かめ、原因を直してから `delete-rehearsal-d1` を dispatch し直します。`absent` の対象は、再実行でも飛ばされます。

#### move-unfollowed-reposts でフォローしていない actor の repost を federated に移す

`move-unfollowed-reposts-dry-run` は、本番の D1 の `timeline_items` から、フォローしていない remote actor の repost（`createdAt` が `repost_created_before_ms` 以下で、まだ論理削除されていないもの）を数えます。この operation は、SELECT だけを実行し、`IORI_NOTICE move-unfollowed-reposts mode=dry-run targets=<N> posts=<N> already_federated=<N> to_create=<N> missing_posts=<N>` の行を出します。`move-unfollowed-reposts` は、同じ条件の repost について、federated の項目（relay は `https://relay.fedibird.com/actor` で、`accepted` のもの）と `federatedTimelineItem.created` のイベントを足し、`timelineItem.deleted` のイベントを足してから、`deletedAt` を立てます。この operation は `IORI_NOTICE move-unfollowed-reposts mode=apply created=<N> deleted=<N>` の行を出します。

対象の範囲は、次のとおりです。

- `posts` に無い `postId` を持つ repost は、federated の項目を作らずに、論理削除だけします。dry-run の `missing_posts` は、この repost の件数です。
- ローカルの投稿への boost は、対象にしません。フォローしていない remote actor が、ローカルの投稿を boost した repost も、移さず、論理削除もしません。
- relay が `accepted` になる前に、relay の actor 自身の Announce から作られた repost も、対象になります。この repost は、federated に移す先として正しいものです。
- apply が出す `created` と `deleted` は、その回の実行で足した件数です。前の実行で足した分は、含みません。

作業者は、どちらの operation も `environment=production`、`main_sha=<最新の main の SHA>`、対象の D1 の `generation`、`repost_created_before_ms=<ミリ秒の epoch。未来の時刻は不可>` で dispatch します。`migration_run_id` は空にします。作業者は、先に dry-run を dispatch し、件数を確かめてから、同じ入力で `move-unfollowed-reposts` を dispatch します。途中で失敗した場合も、同じ入力で `move-unfollowed-reposts` を dispatch し直せます。2回目以降は、すでに足した項目とイベントを足しません。

`move-unfollowed-reposts` は、複数の文を1回の `/query` で送ります。REST API がこの複数の文を1つのトランザクションとして扱うかどうかは、公式ドキュメントに記載がありません。途中で失敗しても、同じ入力で `move-unfollowed-reposts` を再実行すれば、最終状態はそろいます。

dry-run が遅いとき、または apply が時間切れで失敗したときは、作業者が `repost_created_before_ms` を古い時刻から段階的に大きくして、複数回に分けて dispatch します。`deletedAt` の条件があるので、段階的に実行しても、同じ repost を二重に処理しません。

#### delete-unfollowed-posts でフォローしていない actor の投稿を home から消す

`delete-unfollowed-posts-dry-run` は、本番の D1 の `timeline_items` から、フォローしていない remote actor の投稿（`type` が `post` で、`createdAt` が `repost_created_before_ms` 以下で、まだ論理削除されていないもの）を数えます。「フォローしていない」とは、ローカルの actor が1人もフォローしていないことです。投稿の actor がローカルの actor である行は、対象にしません。この operation は、SELECT だけを実行し、`IORI_NOTICE delete-unfollowed-posts mode=dry-run targets=<N> federated=<N>` の行を出します。`targets` は、対象の行の数です。`federated` は、対象の行が指す投稿のうち、`federated_timeline_items` に項目がある投稿の件数です。複数の行が同じ投稿を指す場合、この operation はその投稿を1件と数えます。`delete-unfollowed-posts` は、同じ条件の行について、`timelineItem.deleted` のイベントを足してから、`deletedAt` を立てます。この operation は `IORI_NOTICE delete-unfollowed-posts mode=apply deleted=<N>` の行を出します。

`delete-unfollowed-posts` は、論理削除だけをします。`move-unfollowed-reposts` と違い、federated の項目は足さず、`federatedTimelineItem.created` のイベントも足しません。repost の行（`type` が `repost`）は、対象にしません。

home の行と federated の項目の両方を持つ投稿は、いま `IORI_PRUNE_FEDERATED_POSTS` の Cron の削除から守られています。`delete-unfollowed-posts` が home の行に `deletedAt` を立てると、この保護が外れます。ほかの除外理由に当たらなければ、Cron は保持期間の後にその投稿を物理削除します。dry-run の `federated` は、この投稿の件数です。

作業者は、フォローしていない actor の Create から home の行を作らない修正の配備の後に、この operation を実行します。配備の前に同じ Create が再配送されると、新しい home の行が作られます。この行は home に出ず、再実行で消せます。

この operation は、フォローを外した actor の過去の行も対象にします。作業者が後でその actor をフォローし直しても、この operation が消した過去の投稿は home に戻りません。

作業者は、どちらの operation も `environment=production`、`main_sha=<最新の main の SHA>`、対象の D1 の `generation`、`repost_created_before_ms=<ミリ秒の epoch。未来の時刻は不可>` で dispatch します。`migration_run_id` は空にします。作業者は、先に dry-run を dispatch し、件数を確かめてから、同じ入力で `delete-unfollowed-posts` を dispatch します。

同じ入力で `delete-unfollowed-posts` を再実行しても安全です。`deletedAt` の条件があるので、削除済みの行は対象になりません。`timelineItem.deleted` のイベントは、同じ行にすでにあれば足しません。途中で失敗し、イベントだけが入って `deletedAt` が未設定の行が残った場合も、再実行がその行に `deletedAt` を立て、イベントは重複しません。apply が出す `deleted` は、その回の実行で `deletedAt` を立てた件数です。

`delete-unfollowed-posts` は、2つの文を1回の `/query` で送ります。REST API がこの2つの文を1つのトランザクションとして扱うかどうかは、公式ドキュメントに記載がありません。dry-run が遅いとき、または apply が時間切れで失敗したときは、作業者が `repost_created_before_ms` を古い時刻から段階的に大きくして、複数回に分けて dispatch します。

#### prune-federated-posts-dry-run で federated の古い remote 投稿の削除対象を数える

`prune-federated-posts-dry-run` は、本番の D1 に SELECT だけを送り、Worker の Cron が消す投稿の件数を事前に数える operation です。apply の operation はありません。削除は Worker の Cron が担当します。

Cron の削除は、Worker の環境変数 `IORI_PRUNE_FEDERATED_POSTS` が `enabled` のときだけ動きます。初期値は `disabled` です。値は `workers/iori/wrangler.template.jsonc` の `vars` にあります。削除を有効にするには、作業者が template の値を `enabled` に変える PR を作り、merge して配備します。ダッシュボードで変えた値は、次の配備が template の値で上書きします。

作業者は、`IORI_PRUNE_FEDERATED_POSTS` を `enabled` にする前に、dry-run が出す `candidates` と `to_delete` を確かめます。Cron が1日に消せる投稿は、最大8,000件です。federated で受け取る投稿が1日に8,000件を超えると、消し残しが溜まります。除外理由に当たる古い投稿は、消えずに残ります。Cron は、実行のたびにそれらの投稿を読み直します。このため、除外される件数が多いと、D1 の rows read が増えます。作業者は、有効にした後に、Cloudflare のダッシュボードで D1 の rows read を確かめます。

Cron は3時間ごとに動き、1回で最大1,000件を消します。内訳は、50件ずつ最大20回です。消す投稿は、federated で最後に受け取った時刻から7日より前のリモート投稿で、次の除外理由のどれにも当たらないものです。Cron は `domain_events` に書き込みません。

作業者は、`environment=production`、`main_sha=<最新の main の SHA>`、対象の D1 の `generation` で dispatch します。`migration_run_id` と `repost_created_before_ms` は空にします。

この operation は、次の形式の行を出します。

```text
IORI_NOTICE prune-federated-posts mode=dry-run candidates=<n> local_likes=<n> local_emoji=<n> home=<n> local_repost=<n> reply=<n> notification=<n> article=<n> to_delete=<n> cutoff_ms=<ms>
```

各ラベルの意味は、次のとおりです。

| ラベル         | 意味                                                                                                |
| -------------- | --------------------------------------------------------------------------------------------------- |
| `candidates`   | federated で最後に受け取った時刻が `cutoff_ms` より前のリモート投稿の件数。投稿の作成時刻は見ません |
| `local_likes`  | ローカルのユーザーがいいねした投稿の件数                                                            |
| `local_emoji`  | ローカルのユーザーが絵文字リアクションを付けた投稿の件数                                            |
| `home`         | ホームタイムラインに、論理削除されていない項目がある投稿の件数                                      |
| `local_repost` | ローカルのユーザーが repost した投稿の件数                                                          |
| `reply`        | ローカルの投稿がこの投稿に返信している投稿、またはこの投稿がローカルの投稿への返信である投稿の件数  |
| `notification` | 通知が指している投稿の件数                                                                          |
| `article`      | 記事のルートになっている投稿の件数                                                                  |
| `to_delete`    | どの除外理由にも当たらない投稿の件数。Cron が消す件数の見込みです                                   |
| `cutoff_ms`    | 実行時刻の7日前を示すミリ秒の epoch                                                                 |

`local_likes` から `article` までは、除外理由ごとの件数です。1件の投稿が複数の除外理由に当たる場合、operation はその投稿を当たる理由すべてで数えます。このため、除外理由の件数の合計は、`candidates` から `to_delete` を引いた値より大きくなることがあります。

#### x-data-stats で本番の D1 に残る X 連携のデータの件数を数える

`x-data-stats` は、本番の D1 に SELECT だけを送り、X 連携のデータの件数を数える operation です。この operation は、行を書き換えません。X のデータを削除する migration（`0079_delete_x_data`）の前と後に実行し、migration が消す対象の行が残っていないことを確かめるために使います。この migration は、本番の D1 に残っている対象だけを消します。対象は、X の取り込み元の `feedSource` の `domain_events`、`digest.xPostsRemoved` のイベント、`digest` の集約の X のキー、X の取り込み元とその記事とダイジェストの項目、`digest_x_posts`、`digests.xPostsPostId` です。migration は、投稿と、投稿に紐づく行と、`feedEntry` の `domain_events` を消しません。

作業者は、`Deploy iori Worker` を次の入力で dispatch します。

- `operation`: `x-data-stats`
- `environment`: `production`
- `main_sha`: 最新の main の SHA
- `generation`: 対象の D1 の世代
- `migration_run_id`、`migration_main_sha`、`repost_created_before_ms`: 空（`migration_main_sha` は `main_sha` と同じ値でもかまいません）

この operation は、公開ログに次の形式の行を、1つの数え方につき1行ずつ出します。

```text
IORI_NOTICE x-data-stats target=<数える対象> n=<件数>
```

行の値は、対象の名前と件数だけです。投稿の本文は出しません。数える対象は、次の5つに分かれます。

- X の節の投稿 ID（重複なし）の件数。ダイジェストが持つ X の節の投稿 ID を、`digests`、`digest.created` のイベントの状態、`digest.created` のイベントの内容から集めて、重複を除いた件数です。
- その投稿 ID に紐づく行の件数。投稿、いいね、通知、タイムラインの項目など、表ごとに1行です。
- `domain_events` の行の件数。post の集約、X の取り込み元の feedEntry と feedSource の集約、`digest.xPostsRemoved` のイベント、digest の集約で X のキーを持つ行などです。
- X の取り込み元の件数。`digest_items`、`feed_entries`、`feed_sources` の、種類が `x_user` の行と、`digest_x_posts` の全行、`digests.xPostsPostId` が NULL でない行です。
- 表ごとの全行の件数。`全行: posts`、`全行: local_posts`、`全行: timeline_items`、`全行: notifications`、`全行: likes`、`全行: domain_events` の6行です。X の節の投稿 ID を使わずに数えるので、migration の後でも意味を持ちます。

`FK 確認`、`JSON 確認`、`参考` で始まる行は、削除の対象ではありません。`FK 確認` の行は 0 であることを確かめるための行です。`JSON 確認` の行は、`digest.created` のイベントのうち、`aggregateState` か `eventPayload` が JSON として読めない行の件数です（NULL は数えません）。operation は、JSON として読めない行から投稿 ID を取り出さないので、この行が 0 でないときは、その行の投稿 ID が数えた件数に入っていません。`参考` の行は、消さずに残す返信の件数です。

各行は、数え方ごとの件数です。`domain_events` の行は、1つの行が複数の数え方に当たることがあるので、作業者は `domain_events` の行を合計しません。合計は、migration が削除する行の数と一致しません。

作業者は、migration の前の結果を保存してから、migration を流し、後の結果と比べます。後の結果の読み方は、次のとおりです。

- migration は、`digests.xPostsPostId` を NULL にし、`digest.created` のイベントから `xPostsPostId` を取り除きます。このため、migration の後は、X の節の投稿 ID が DB に残りません。X の節の投稿 ID の件数と、その投稿 ID に紐づく行の件数は、削除が漏れていても必ず 0 になります。作業者は、この 0 を、削除が成功した証拠として扱いません。
- 作業者は、migration の後に、X の節の投稿 ID の件数が 0 であることを確かめます。これに加えて、`全行: domain_events` について、前の件数から後の件数を引いた差が、前に数えた `domain_events` の次の2項目のうち大きいほうの件数以上になり、2項目の合計以下になることを確かめます。2項目は、`domain_events: feedSource（X の取り込み元）` と `domain_events: digest.xPostsRemoved` です。2つの項目は重なることがあるので、作業者は合計と一致することを求めません。
- migration は、投稿と、投稿に紐づく行（いいね、通知、タイムラインの項目など）と、`feedEntry` の `domain_events` を消しません。このため、作業者は、`全行: posts`、`全行: local_posts`、`全行: timeline_items`、`全行: notifications`、`全行: likes` が migration の前後で変わらないことを確かめます。これらの件数が減っているときは、migration 以外の削除が起きているので、作業者は相談します。
- 全行の件数は、operation を実行する間に、フィードの収集やタイムラインの処理が行を増やします。このため、差は前の件数と厳密には一致しません。増えた行の分だけ、差は前の件数より小さくなります。作業者は、差が前の件数を大きく下回っていないことを確かめます。差が前の件数を大きく下回るときは、削除が漏れている可能性があるので、作業者は相談します。差が前の件数を超えるときは、migration 以外の削除が起きているので、作業者は相談します。
- migration の後でも意味を持つ項目は、0 であることをそのまま確かめます。対象は、X の取り込み元（`feed_sources（X）`、`feed_entries（X の取り込み元）`、`digest_items（X の記事）`）、`digest_x_posts（全行）`、`digests.xPostsPostId（NULL にする行）`、`domain_events: feedSource` の行、`domain_events: digest.xPostsRemoved`、`domain_events: digest の集約で X のキーを取り除く行（UPDATE）` です。
- operation が D1 の制限時間を超えて失敗したときは、作業者は #1032 の migration を流さず、相談します。migration の `0079` が、`domain_events` に対して operation と同じ走査をするので、operation の失敗は、migration が失敗する危険を示すためです。

最後の行は、D1 がクエリの実行にかかった時間です。文ごとの D1 の応答の `meta.duration`（ミリ秒）を合計して、次の形式で出します。失敗した文の時間は含みません。成功した文の応答に1件でも `meta.duration` がないときは、`不明` と出します。作業者は、migration を流す前に、同じ表を走査する SQL の所要時間を見積もるために、この値を使います。

```text
IORI_NOTICE x-data-stats duration_ms=<ミリ秒、または不明>
```

この operation は、結果の全体を JSON（`generatedAt`、`durationMs`、`rows`）にして標準出力へも書きます。`durationMs` は、`meta.duration` がないとき null です。標準出力は、job の非公開ログに残り、job の終了時に消えます。

D1 が 200 以外を返して operation が失敗したとき、operation は、公開ログの `reason=d1-http-<status>` の行の前に、`reason=d1-error-<分類>` の行を1行出します。`<分類>` は、operation が D1 の応答のエラーメッセージを読んで決めた値で、`malformed-json`（JSON として読めない値がある）、`no-such-table`、`no-such-column`、`syntax-error`、`compound-select-limit`（1つの文の複合 SELECT の項数が、D1 の上限の5を超えた）、`overloaded`（D1 が、10秒の間に使える資源を超えたと答えた。HTTP の状態は 429）、`other`（それ以外か、応答の本文が読めない）のどれかです。operation は、エラーメッセージそのものを公開ログに出しません。

operation は、D1 の上限を超えないように、数える対象ごとに独立した SELECT の文を作り、D1 に1件ずつ順に送ります。ある文が失敗しても、operation は残りの文を送り続け、成功した文の `IORI_NOTICE` の行を出して、最後に失敗で終わります。ただし、`api-forbidden` と、やり直しても続く過負荷のときは、本番のサイトへの影響を避けるために、operation は残りの文を送らずに打ち切ります。operation は、失敗した文を、分類の行（`reason=d1-error-<分類>`）の直後の `reason=statement-<番号>` の行で示します。`<番号>` は、上に並べた出力の順序での1始まりの位置で、公開ログの形式の制約により、対象の名前の代わりに番号を出します。

operation は、D1 を過負荷にしないために、文と文の間に待ち時間を置きます。待ち時間は、10秒に直前の文の `meta.duration`（ミリ秒）を足した時間で、上限は30秒です。D1 が 429 を返したとき、operation は、15秒、30秒、60秒と待って、同じ文を最大3回までやり直します。3回やり直しても 429 のとき、operation は、その文を失敗として扱い、残りの文を送らずに、`reason=d1-error-overloaded` の行を出して終わります。この場合、作業者は、数分待ってから operation を実行し直します。

`IORI_DIAG` に出る失敗の行は最大8行です。operation は、先頭に各分類の行とその分類で最初に失敗した文の番号を並べ、残りの番号をその後に並べるので、残りの番号は切り捨てられることがあります。

#### IORI_BLOCK_AI_CRAWLERS を切り替える

Worker の環境変数 `IORI_BLOCK_AI_CRAWLERS` は、AI クローラーを拒否する方針を決めます。値は `images` と `off` の2つです。`images` は初期値で、AI クローラーによる画像の取得だけを、robots.txt の Disallow と 403 の応答で拒否します。`off` は、AI クローラーを拒否せず、robots.txt に AI クローラーの記述を出しません。Worker は、未設定の場合と、この2つ以外の値の場合を、`images` として扱います。運用者は、`workers/iori/wrangler.template.jsonc` の `vars` で値を変えます。

#### IORI_BLUESKY_CROSSPOST と IORI_BLUESKY_TIMELINE を切り替える

`IORI_BLUESKY_CROSSPOST` は iori の投稿を Bluesky に送る機能を、`IORI_BLUESKY_TIMELINE` は Bluesky の home タイムラインを取り込む機能を切り替えます。どちらも Worker の環境変数で、template の値は `enabled` です。production と staging は同じ template を使います。値は `workers/iori/wrangler.template.jsonc` の `vars` にあります。2つの機能は独立しているので、作業者は片方だけを有効にできます。

作業者は、機能を動かす前に、`BLUESKY_CREDENTIAL_KEY` を Worker に入れます。`BLUESKY_CREDENTIAL_KEY` が空または不正な場合、環境変数を `enabled` にしても、Bluesky の機能は全員分動きません。`BLUESKY_CREDENTIAL_KEY` がある場合、各ユーザーの機能は、そのユーザーが設定画面で Bluesky のアカウントを連携しているときだけ動きます。この鍵は、プラグインのアクターの秘密値の暗号化にも使います。空または不正な場合は、プラグインのアクターの秘密値も使えません。

値を変えるには、作業者が template の対象の値を変える PR を作り、merge して配備します。ダッシュボードで変えた値は、次の配備が template の値で上書きします。

`IORI_BLUESKY_TIMELINE` を有効にすると、Worker は1分ごとの Cron で Bluesky の home タイムラインを取り込み、D1 の `bluesky_timeline_items` に保存します。3時間ごとの別のタスクが、30日より古い行を消します。取り込んだ投稿は、Web UI のホームタイムラインに表示されます。

取り込みのログインが失敗すると、Cron の取り込みは30分のあいだログインを試みません。

`IORI_BLUESKY_TIMELINE` を `enabled` にすると、Worker はタイムラインの取り込みに加えて、1分ごとに Bluesky の通知を取得します。通知のための専用の環境変数はありません。

Worker は、取得した Bluesky の通知を iori の通知に保存し、新しい通知ごとに所有者へ Web Push を送ります。ただし、Worker は最初の取り込みでは Web Push を送らず、15分より古い通知の Web Push も送りません。Worker は、1回の実行で Web Push を個別に最大5件送り、残りを1件にまとめて送ります。

Worker は、最初の取り込みで、過去30日以内の通知を最大500件保存します。通知画面の既読位置をまだ保存していない所有者では、最初の取り込みの後に未読数が一度に増えます。

staging に同じ Secret を設定すると、staging の Worker も同じアカウントの通知を取得します。staging の所有者が Web Push を購読していれば、staging からも Web Push が届きます。

#### ensure-event-archive-bucket でドメインイベント退避用の R2 バケットを作る

`ensure-event-archive-bucket` は、ドメインイベントの退避先になる非公開の R2 バケット `iori-<environment>-<generation>-event-archive` を、まだ無いときだけ作る operation です。Terraform の定義にこのバケットを足す変更は、すでにある generation にバケットを作りません。このため、その変更を配備すると、`deploy-worker` の読み戻しがバケットの不在で止まります。作業者は、この operation で先にバケットを作ります。

この operation は、バケットを作る以外のことをしません。バケットの削除も、公開設定も、カスタムドメインも、Worker のコードも、D1 も、Terraform の状態も変えません。作成の要求は、バケット名だけを送ります。`location` と `jurisdiction` は送りません。Terraform の `cloudflare_r2_bucket` も名前だけを指定するので、この operation は同じ指定に合わせています。

job が受け取る secret は、次の2つです。

| job の環境変数          | 元の GitHub secret                 |
| ----------------------- | ---------------------------------- |
| `CLOUDFLARE_ACCOUNT_ID` | `CLOUDFLARE_ACCOUNT_ID`            |
| `CLOUDFLARE_API_TOKEN`  | `IORI_CLOUDFLARE_DEPLOY_API_TOKEN` |

作業者は、dispatch する前に、`IORI_CLOUDFLARE_DEPLOY_API_TOKEN` に R2 の書き込み権限があることを確かめます。権限が無い token では、バケットの作成が 403 で失敗します。

手順は次のとおりです。

1. 作業者は、`deploy-iori-worker.yml` を `operation=ensure-event-archive-bucket`、`environment=<production か staging>`、`main_sha=<最新の main の SHA>`、対象の `generation` で dispatch します。`migration_run_id` と `repost_created_before_ms` は空にします。`migration_main_sha` は、空にするか `main_sha` と同じ値にします。
2. 承認者は、job の承認待ちを承認します。
3. `environment` が `staging` の場合、job は D1 の一覧から `iori-staging-<generation>` を探します。見つからなければ、job は何も作らずに `state=staging-not-running` を出して成功します。同じ名前が2件あれば、job は失敗します。`environment` が `production` の場合、job は同じ一覧から `iori-production-<generation>` を探します。見つからなければ、job は何も作らずに `reason=resource-missing` で失敗します。同じ名前が2件あっても、job は失敗します。D1 がちょうど1件あるときだけ、job は次へ進みます。
4. job は、Cloudflare API でバケットを読みます。バケットがあれば `state=exists` を出します。バケットが無ければ（404）、job はバケットを作って `state=created` を出します。作成の要求が 409 を返した場合、同じ名前のバケットがすでにあるので、job は `state=create-conflict` を出して続けます。
5. job は、もう一度バケットを読み、名前が期待どおりであることを確かめます。一致すれば `state=verified` を出して成功します。

同じ入力で何度でも dispatch し直せます。バケットがあれば、job は書き込みを送りません。

公開ログに出る `IORI_NOTICE` の行は、`IORI_NOTICE event-archive-bucket environment=<production か staging> state=<状態>` の形です。`state` には、`exists`、`created`、`create-conflict`、`verified`、`staging-not-running`、`event-archive-bucket-forbidden` のどれかが入ります。

`event-archive-bucket-forbidden` は、Cloudflare API が、バケットの読み取りか作成の要求に 401 か 403 を返したことを示します。この語が出たとき、作業者は、`IORI_CLOUDFLARE_DEPLOY_API_TOKEN` の権限を確かめます。具体的には、token に R2 の書き込み権限があるか、token が有効かを見ます。権限を足した後に、同じ入力で dispatch し直します。

失敗した場合、job は `IORI_DIAG stage=<段> program=none exit=none signal=none reason=<語>` の行を出します。`stage` は次のとおりです。

| `stage`                  | 時点                                                    |
| ------------------------ | ------------------------------------------------------- |
| `archive-bucket`         | 入力の検査（environment、account ID、generation）の途中 |
| `archive-bucket-resolve` | D1 を一覧で探している途中                               |
| `archive-bucket-read`    | 最初にバケットを読んでいる途中                          |
| `archive-bucket-create`  | バケットを作っている途中                                |
| `archive-bucket-verify`  | 作成後にバケットを読み戻している途中                    |

`reason` には、次の語が出ます。

| `reason`                                     | 意味                                                                                          |
| -------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `config-invalid`                             | `IORI_ENVIRONMENT`、`CLOUDFLARE_ACCOUNT_ID`、`IORI_GENERATION` の形式が正しくありません       |
| `credentials-missing`                        | account ID か API token が空です                                                              |
| `api-forbidden`                              | Cloudflare API が 401 か 403 を返しました。API token の権限を確かめます                       |
| `r2-http-<status>`、`r2-request`、`r2-shape` | API が `<status>` を返したか、要求が失敗したか、応答の形が想定と違います                      |
| `resource-ambiguous`                         | 同じ名前の D1 が2件あります                                                                   |
| `resource-missing`                           | production の D1 が見つかりません。または、作成した後に読み戻しても、バケットが見つかりません |
| `identity-mismatch`                          | 読み戻したバケットの名前が、期待する名前と一致しません                                        |
| `aborted`                                    | 時間切れか中断で止まりました                                                                  |

この operation は、バケットを足す Terraform の変更を merge する前に実行します。作業者は、対象にするすべての generation で `state=verified` を確かめてから、その変更を merge します。順序は、この operation の PR を merge し、operation を dispatch し、その後で Terraform の変更を merge する流れです。

#### delete-blocked-domain-posts でブロックしたドメインの保存済みの投稿を消す

`delete-blocked-domain-posts-dry-run` は、本番の D1 から、ブロックしたドメイン `baraag.net`（とそのサブドメイン）の actor が書いた投稿を数えます。この operation は、SELECT だけを実行し、`IORI_NOTICE delete-blocked-domain-posts mode=dry-run domain=baraag.net posts=<N> remote_posts=<N> timeline_items=<N> federated_items=<N> reposts=<N> likes=<N> emoji_reacts=<N> notifications=<N> orphan_repost_notifications=<N> images=<N> articles_skipped=<N> actors=<N> follows_out=<N> follows_in=<N> mutes=<N>` の行を出します。`delete-blocked-domain-posts` は、同じ条件の投稿と、投稿に付く行を消します。この operation は `IORI_NOTICE delete-blocked-domain-posts mode=apply deleted_posts=<N> deleted_timeline_items=<N>` の行を出します。対象のドメインは、スクリプトの定数で固定しています。workflow の入力では指定しません。

対象の範囲は、次のとおりです。

- 対象の投稿は、`actors.uri` のホストが `baraag.net` か `*.baraag.net` の actor が書いた `posts` の行です。`notbaraag.net` と `baraag.net.example` は対象になりません。`local_actors` に行がある actor は対象にしません。
- `articles.rootPostId` から参照される投稿は、対象にしません。dry-run の `articles_skipped` は、この投稿の件数です。
- dry-run の `remote_posts` は、対象の投稿のうち `remote_posts` に行がある投稿の件数です。`posts` との差を見るために出します。
- actor（`actors`、`remote_actors`）と `follows` の行は、消しません。dry-run の `actors`、`follows_out`（ローカルの actor がフォローしている行）、`follows_in`（ローカルの actor がフォローされている行）、`mutes` は、残る行の件数を確かめるために出します。
- apply が出す `deleted_posts` と `deleted_timeline_items` は、その回の実行で足した `post.deleted` のイベントと論理削除の件数です。前の実行で消した分は、含みません。

apply は、受信した Delete の処理（`onDelete`）と各 D1 ストアにそろえて、次の順で文を実行します。

1. 対象の投稿を指す `timeline_items` に `timelineItem.deleted` のイベントを足し、`deletedAt` を立てます。
2. 対象の投稿に付く通知（like、emojiReact、reply、repost）を消します。通知の種類ごとの表を先に、`notifications` を後に消します。like、emojiReact、reply の通知には、削除のイベントを足します。repost の通知には、ドメインに削除のイベントが無いため、イベントを足しません。
3. `reposts`、`likes`（`local_likes` と `remote_likes` が先）、`emoji_reacts`、`federated_timeline_items` のうち、対象の投稿を指す行を、各削除のイベントを足してから消します。
4. `post_images`、`post_quotes`、`local_posts`、`remote_post_recipients`、`remote_posts`、`posts` の順に消します。`posts` を消す前に `post.deleted` のイベントを足します。`post_translations` と `link_previews` は、外部キーの cascade で消えます。

作業者は、どちらの operation も `environment=production`、`main_sha=<最新の main の SHA>`、対象の D1 の `generation` で dispatch します。`migration_run_id` と `repost_created_before_ms` は空にします。作業者は、先に dry-run を dispatch し、件数を確かめてから、同じ入力で `delete-blocked-domain-posts` を dispatch します。

`delete-blocked-domain-posts` は、複数の文を1回の `/query` で送ります。REST API がこの複数の文を1つのトランザクションとして扱うかどうかは、公式ドキュメントに記載がありません。どの文も、対象を毎回 actor から引き直し、足したイベントの有無を確かめます。このため、途中で失敗しても、同じ入力で `delete-blocked-domain-posts` を再実行すれば、最終状態はそろいます。ただし、`/query` が全文を1つのトランザクションで実行する場合は、時間切れのたびに全体が巻き戻ります。apply が同じ失敗を繰り返すとき、作業者は再実行を続けず、文を分けて送る変更を検討します。

## 5. 中断と引き継ぎ

`reconcile-resources` と `replace-queue-consumer` は現行 workflow が権限使用前に拒否する保守用の未提供操作です。復旧の代用として dispatch しません。

実行者は「最後に成功した段階」「確認済みの現在状態」「次の操作」「必要な承認」を残し、次の担当者が同じ run の続行と新規移行を取り違えないようにします。
