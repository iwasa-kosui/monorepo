# Cloudflare cutover runbook

`iori` は Cloudflare Workers、D1、R2、KV、Queues で稼働しています。Lightsail と PostgreSQL からの移行は完了しています。旧環境（Lightsail、PostgreSQL、nginx、AWS のリソース）の撤去も完了しているため、旧環境へ戻す手順はありません。この runbook は、移行時の bundle の保持、運用 signal、Terraform と Wrangler の分担を定めます。

作業を再開する場合は、[Cloudflare 移行の実行手順](./cloudflare-execution-guide.md)から始めてください。認証と Environment の設定、secret の準備元、workflow dispatch と中断時の対応をまとめています。

## 移行後の構成

| 対象                          | 移行先                                                                                                       |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------ |
| HTTP、ActivityPub、Web Push   | Hono/Fedify を実行する Cloudflare Worker                                                                     |
| アプリケーションデータ        | D1 と SQLite/Drizzle schema                                                                                  |
| 投稿画像と OGP PNG            | R2                                                                                                           |
| クライアント静的ファイル      | Workers Assets                                                                                               |
| Fedify の再構築できる一時状態 | Workers KV                                                                                                   |
| 非同期配送と失敗配送          | Queues と dead-letter queue。Fedify 用の Queue は、Bluesky 同期のメッセージ `iori-bluesky-sync` も運びます。 |

公開リポジトリ、workflow summary、Issue、PR、terminal log に残す証跡は、論理リソース名、件数、timestamp、pass/fail に限定します。account ID、database ID、namespace ID、Workers URL、secret、Terraform state、rendered Wrangler config、export/SQL/manifest の内容、HTTP response body は公開しません。

## 1. 移行時の bundle の保持

移行時に保存した bundle は、非公開 R2 に残っています。bundle を検証する operation と削除する operation は、現在ありません。bundle は cutover 完了から少なくとも 14 日間保持し、削除は承認後に行います。削除してよいのは bundle の object だけです。transfer bucket は、`deploy-worker` が readback で名前を検査するので残します。

## 2. 運用 signal、alert、ownership

運用 owner は Cloudflare deploy on-call とする。alert は aggregate count と論理リソース名だけで通知し、on-call は Cloudflare dashboard/secure runner で詳細を確認する。Issue、PR、workflow summary に詳細 payload を転記しない。

| Signal                                 | Alert / daily review                               | Initial response                                                                                   |
| -------------------------------------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Worker request/error rate と `/readyz` | readiness failure または error-rate threshold 超過 | Worker runtime と binding readiness を確認し、必要なら maintenance/rollback runbook に従う         |
| Queue retry/DLQ                        | retry 増加、DLQ 到達、consumer failure             | Queue consumer と delivery failure aggregate を確認し、DLQ replay は reviewed procedure だけで行う |
| D1                                     | query/error-rate threshold 超過                    | D1 availability と migration status を確認する。SQL や row payload は summary に出さない           |
| R2                                     | get/put/object retrieval failure                   | logical bucket と failure aggregate を確認する。object key や checksum は出さない                  |
| ActivityPub delivery                   | failed delivery aggregate 増加                     | Queue/DLQ と federation delivery aggregate を確認する                                              |
| Web Push                               | failed send aggregate 増加                         | Worker secret availability と provider response category を secure runner で確認する               |
| Daily data count                       | 正常な更新で説明できない件数の変化                 | 現在の利用状況と secure な運用記録を照合し、公開記録には count/pass-fail のみ残す                  |

アラート設定の変更、threshold、DLQ replay は production environment approval を必要とする。手順を実施した on-call は timestamp、logical resource、aggregate count、pass/fail、次の owner だけを redacted summary に記録する。

## 3. Terraform/Wrangler ownership と最終受入れ

Terraform の管理対象は D1、R2、KV、Queue、DLQ、Queue consumer、route に限定します。Worker version/deployment/binding/secret は state に含めず、Wrangler が Worker version と producer binding を管理します。Wrangler config に Queue consumer 定義を置きません。Terraform は CI の validate（`terraform fmt`、`terraform init -backend=false`、`terraform validate`）だけで使い、保護 workflow は Terraform を実行しません。state/plan/config の生データは公開しません。

以下の CLI は Node 24.12.0 で `apps/iori` から実行します。workflow が各 job の private input と権限を用意し、任意の module や remote command は受け付けません。

| CLI                                | 役割                                                                                                            |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `scripts/deploy-active-worker.mjs` | 現在 active の同じ generation へ reviewed code を一度 deploy し、version・route・Queue 設定を更新前後で照合する |

`IORI_ENVIRONMENT`、`IORI_GENERATION`、`MAIN_SHA`、`IORI_MIGRATION_RUN_ID` と admission identity を同じ実行へ固定します。generation は先頭が小文字英字、残りが小文字英数字の 8〜20 文字です。run ID は英数字・underscore・hyphen の 1〜80 文字です。旧リソースの adoption、state move、destroy はこの経路に含めません。

各 job の最初の step で記録する `IORI_JOB_STARTED_AT` を期限の起点とし、checkout・setup・build も 5 時間 45 分の予算に含めます。期限や OS signal による中断は内部の command に伝え、その終了と cleanup を待ちます。

Wrangler の raw output は private file に捕捉します。公開出力の guard と実コマンドの終了 status を別々に確認し、失敗を成功へ変換しません。

各 job に渡す権限は役割ごとに分けます。API token は用途を限定し、存在する Environment 名だけを保護設定の完了とみなしません。

| 役割                                                                                                                                                                                                                                                                                                | 必要な権限・入力                                                                                                                                                                                       |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 通常 Worker 更新                                                                                                                                                                                                                                                                                    | Cloudflare API による D1/KV/Queue/DLQ/consumer の id の名前引き、現在の generation の route/Queue の読み取り、Worker と既存 Queue producer の deploy。移行時の identity と現在の code SHA を別々に指定 |
| 現行 tracked tree は public artifact gate で安全化する。過去の公開 history に残る旧 production identifier は credential として扱わないが、必要に応じて credential rotation と approved history purge を別途 reviewed change で実施する。この移行変更では destructive history rewrite を実行しない。 |                                                                                                                                                                                                        |

`IORI_ADMISSION_IDENTITY` の schema は smoke の項目を必須にしていますが、smoke を実行する operation は現在ありません。`deploy-worker` も smoke を実行しません。作業者は、公開先の確認を `/readyz` などの手動の確認で行います。fixture のユーザー名やゼロ UUID は `IORI_ADMISSION_IDENTITY` に登録しません。

切替前の workers.dev と切替後の custom domain は、別々の確認済み hostname として管理します。作業者は、`IORI_ADMISSION_IDENTITY` の `workerHostname` と `hostname` に、それぞれの hostname を登録します。

切替後の `deploy-worker` は、現在 `active` の同じ generation への通常更新に限定します。`MAIN_SHA` は今回の checkout/build を制御する reviewed current-main SHA、`IORI_MIGRATION_MAIN_SHA` は移行時から不変の admission `mainSha` です。run ID と generation も元の移行から保持します。準備記録や署名済み target を新しいコード SHA に合わせて書き換えず、更新後の live data を移行時の manifest と比較しません。

`deploy-worker` は、Terraform の state も準備記録も読みません。`deploy-worker` は、D1、KV、Queue、DLQ、consumer の id を、Cloudflare API で名前から引きます。名前に一致するリソースが0件か2件以上のとき、または Cloudflare API が失敗したとき（401 と 403 を含む）は、`deploy-worker` が `stage=deploy-worker-resolve` の `IORI_DIAG` 行を出し、`wrangler deploy` の前に止まります。job が受け取る secret は、`CLOUDFLARE_ACCOUNT_ID`、`CLOUDFLARE_ZONE_ID`、`IORI_ADMISSION_IDENTITY`、`ORIGIN`、`VAPID_SUBJECT`、`IORI_CLOUDFLARE_DEPLOY_API_TOKEN` の6つです。

通常更新では backend、binding、canonical route、consumer、main Queue の配送中状態、DLQ の配送停止状態を更新前後で照合します。secret 更新、Terraform apply、データ import は含めません。Wrangler は producer の Queue API を呼ぶ場合があるため、設定が変わらないことを実 readback で確認します。不確かな失敗後に自動 redeploy や producer 復元は行いません。

`reconcile-resources` と `replace-queue-consumer` は、別の保守手順をレビューするまで権限を使う前に明示的に停止します。移行の再実行や consumer の置換に流用しません。基礎 API は保持しますが、この runbook はその保守操作を承認するものではありません。

final acceptance は次をすべて満たすまで完了としない。

- public tracked files、workflow logs、workflow summaries、artifacts が secret、ID、state、export、SQL、manifest、payload を含まない。`cloudflare:public-artifacts:check` を通す。
- Worker graph が Cloudflare-safe で、`/readyz` と custom domain の手動の確認、D1/R2/OGP aggregate count が pass する。
- ActivityPub と Web Push が機能し、Queue retry/DLQ、D1/R2 failure、delivery failure を上記 signal で観測できる。
- Terraform/Wrangler ownership boundary が確認済みである。
