# domain_events の R2 退避 runbook

`iori` の D1 にある `domain_events` テーブルは、イベントが増え続けます。Worker は、7日より古い行を R2 に Parquet で退避し、退避した行を D1 から削除します。この runbook は、退避の仕組み、有効化の手順、件数の確認、退避したファイルの読み方を定めます。

## 1. 退避の仕組み

- Worker は、毎日 19:00 UTC に cron（`0 19 * * *`）で退避の処理を実行します。この処理は、`occurredAt` が実行時刻の7日前より古い行だけを対象にします。
- Worker は、行を `occurredAt` の古い順に最大 5,000 件ずつ取り出します。Worker は、`aggregate_state`、`event_payload`、`aggregate_id` の長さの累計が 16 MB（16 * 1024 * 1024）に達する手前で、取り出しを打ち切ります。先頭の1行は、16 MB を超えていても必ず取り出します。
- 1回の書き出しには、同じ UTC 日の行だけを入れます。
- Worker は、R2 への書き出しが成功した後に、書き出した範囲の行を D1 から削除します。書き出しに失敗した場合、Worker は D1 から行を削除しません。
- Worker は、actor の作成のイベント（`actor.created`）を D1 に残します。この行は、退避の対象にも削除の対象にもなりません。
- Worker は、秘密情報を含むイベント（鍵の作成、プッシュ購読の作成など）について、`aggregate_state` と `event_payload` の列を NULL にして書き出します。
- Worker は、X の投稿（情報源の kind が `x_user`）が 7 日で期限切れになるとき、その投稿を aggregate とする `feedEntry.collected`、`feedEntry.embedded`、`feedEntry.bookmarkCountUpdated` の行を、`feed_entries` の行の削除と同じバッチで D1 から削除します。この削除は `EVENT_ARCHIVE_ENABLED` の値に左右されません。`feedEntry.expired` の行は feedEntryId だけを持つので残します。RSS など x_user 以外の投稿のイベントは、この削除の対象外です。
- Worker は、X の投稿（情報源の kind が `x_user`）の本文とユーザー名を R2 に残しません。X の投稿は 7 日で消す決まりなので、次のイベントの `aggregate_state` と `event_payload` の列を NULL にして書き出します。
  - `feedEntry.collected`、`feedEntry.embedded`、`feedEntry.bookmarkCountUpdated`: これらのイベントは情報源の kind を持たず、x_user の投稿を見分けられません。このため、RSS など x_user 以外の情報源の分も NULL にします。
  - `feedSource.created`、`feedSource.fetched`、`feedSource.fetchFailed`、`feedSource.enabledChanged`: `aggregate_state` の `kind` が `x_user` の行だけ NULL にします。`kind` を読めない行も NULL にします。x_user 以外の情報源の行は、そのまま書き出します。
- Worker は、各バッチの書き出しと削除が終わるたびに、オブジェクトの鍵と件数を1行のログに出します。
- 1回の実行には、10分の時間の上限と、100バッチの上限があります。どちらかの上限に達した場合、残りの行は翌日の実行で退避します。

退避したファイルは、専用の R2 バケット `<イベント退避用 R2 バケットの名前>` に置きます。このバケットの名前は、配備の環境変数 `IORI_R2_EVENT_ARCHIVE_BUCKET_NAME` に設定した値です。このバケットは非公開です。公開アクセスもカスタムドメインも設定せず、期限での削除（ライフサイクル）も設定しません。ファイルは無期限で残ります。

オブジェクトの鍵は、次の形です。

```text
domain-events/v1/year=YYYY/month=MM/day=DD/<occurredAt>-<eventId>.parquet
```

- `YYYY`、`MM`、`DD` は、書き出した行の UTC 日付です。`<occurredAt>` と `<eventId>` は、そのファイルの先頭の行の値です。
- Worker は、同じ範囲を再実行した場合に、同じ鍵へ上書きします。書き出しの後、D1 の削除の前に失敗しても、次の実行は同じ鍵に同じ内容を書き直して、やり直せます。
- 同じイベントが複数のファイルに入る場合があります。読み取り側は、`event_id` で重複を除きます。

Parquet の列は、`event_id`、`aggregate_id`、`aggregate_name`、`aggregate_state`、`event_name`、`event_payload`、`occurred_at` です。

NULL にした行も、`event_id`、`aggregate_id`、`aggregate_name`、`event_name`、`occurred_at` は残ります。`feedEntry.*` と `feedSource.*` の `aggregate_id` は ID だけで、URL やユーザー名を含みません。

機微な列のうち、`session.started` の `aggregate_id` は、元の値を `sha256:<16進>` に置き換えて書きます。

## 2. 有効化の手順

退避の処理は、環境変数 `EVENT_ARCHIVE_ENABLED` が文字列の `true` のときだけ動きます。`apps/iori/workers/iori/wrangler.deploy.template.jsonc` の既定値は `"false"` です。最初の配備は、無効のまま行います。

1. 作業者は、`wrangler r2 bucket create <イベント退避用 R2 バケットの名前>` でバケットを先に作ります。配備のコマンドは、バケットを作らず、バケットが無いと失敗するためです。作業者は、配備の環境変数 `IORI_R2_EVENT_ARCHIVE_BUCKET_NAME` に、このバケットの名前を設定します。
2. 作業者は、[配備の文書](./deploy.md)に従って、無効のまま Worker を配備します。この配備は、`EVENT_ARCHIVE` の R2 バインディングと、`0 19 * * *` の cron を Worker に反映します。
3. 作業者は、後述の SQL で件数を確認して、退避前の件数を記録します。作業者は、次の2点も確かめます。
   - `max_bytes` と `avg_bytes` が、バイトの予算 16 MB に対して十分に小さいことを確かめます。`max_bytes` が 16 MB に近い場合、作業者は有効化を止めて、原因を調べます。
   - `created_at_skew_actors` が 0 であることを確かめます。この値は、`actor.created` のイベントより古いイベントを持つ actor、または `actor.created` のイベントを持たない actor の数です。0 でない場合、退避の後にアカウントの作成日時（`createdAt`）が、現在の値からずれます。作業者は、有効化を止めて、原因を調べます。
4. 作業者は、`wrangler.deploy.template.jsonc` の `EVENT_ARCHIVE_ENABLED` を `"true"` に変える PR を作ります。レビューを受けて main に merge すると、配備が始まります。
5. 作業者は、翌日の 19:00 UTC より後に、後述の SQL を再実行します。`older_than_7d` が減ったことを確かめます。作業者は、次の2つの方法で、R2 にオブジェクトが増えたことも確かめます。
   - Cloudflare ダッシュボードの「R2 オブジェクト ストレージ」を開き、バケット `<イベント退避用 R2 バケットの名前>` を選びます。作業者は、「オブジェクト」の画面で `domain-events/` を開き、`v1/` の下に `year=`、`month=`、`day=` の順でフォルダが増えていることを確かめます。
   - Cloudflare ダッシュボードの「Workers & Pages」で Worker `<Worker の名前>` を開き、「Observability」の「ログ」を選びます。作業者は、時間の範囲を実行時刻（19:00 UTC）の前後に絞り、`iori domain events archive: batch archived.` を検索します。各ログの `key` と `count` が、バッチごとのオブジェクトの鍵と件数です。最後に `iori domain events archived.` のログが出れば、その実行は終わっています。

退避を止める場合は、`EVENT_ARCHIVE_ENABLED` を `"false"` に戻す PR を作り、merge して配備します。R2 のファイルと、D1 から削除済みの行は、元に戻りません。

## 3. SQL で件数を確認する

作業者は、`wrangler d1 execute <D1 の名前> --remote --command "<SQL>"` で、本番の D1 に SELECT だけを送ります。この SQL は、行を書き換えません。次の4つの SQL を、1つずつ実行します。

- 総件数、最古と最新の `occurredAt`、7日より古い件数（`older_than_7d`）、1行の平均と最大のサイズ（`avg_bytes`、`max_bytes`）。サイズは、各列の UTF-8 のバイト数を足した概算です。

```bash
pnpm --filter iori exec wrangler d1 execute <D1 の名前> --remote --command "SELECT COUNT(*) AS total, MIN(occurredAt) AS oldest, MAX(occurredAt) AS newest, COALESCE(SUM(CASE WHEN occurredAt < (CAST(strftime('%s', 'now') AS INTEGER) - 604800) * 1000 THEN 1 ELSE 0 END), 0) AS older_than_7d, AVG(row_bytes) AS avg_bytes, MAX(row_bytes) AS max_bytes FROM (SELECT occurredAt, length(CAST(eventId AS BLOB)) + length(CAST(aggregateId AS BLOB)) + length(CAST(aggregateName AS BLOB)) + length(CAST(eventName AS BLOB)) + COALESCE(length(CAST(aggregateState AS BLOB)), 0) + COALESCE(length(CAST(eventPayload AS BLOB)), 0) + 8 AS row_bytes FROM domain_events)"
```

- `createdAt` がずれる actor の数（`created_at_skew_actors`）。

```bash
pnpm --filter iori exec wrangler d1 execute <D1 の名前> --remote --command "SELECT COUNT(*) AS created_at_skew_actors FROM (SELECT MIN(e.occurredAt) AS first_at, MIN(CASE WHEN e.eventName = 'actor.created' THEN e.occurredAt END) AS created_at FROM actors a LEFT JOIN domain_events e ON e.aggregateId IN (a.actorId, char(34) || a.actorId || char(34)) GROUP BY a.actorId) WHERE created_at IS NULL OR first_at < created_at"
```

- 直近 30 日の UTC 日別の件数。

```bash
pnpm --filter iori exec wrangler d1 execute <D1 の名前> --remote --command "SELECT strftime('%Y-%m-%d', occurredAt / 1000, 'unixepoch') AS day, COUNT(*) AS n FROM domain_events WHERE occurredAt >= (CAST(strftime('%s', 'now', 'start of day') AS INTEGER) - 29 * 86400) * 1000 GROUP BY day ORDER BY day"
```

- `eventName` 別の件数の上位 30。

```bash
pnpm --filter iori exec wrangler d1 execute <D1 の名前> --remote --command "SELECT eventName, COUNT(*) AS n FROM domain_events GROUP BY eventName ORDER BY n DESC, eventName LIMIT 30"
```

## 4. DuckDB で退避したファイルを読む

作業者は、DuckDB の `httpfs` 拡張から、R2 の S3 互換 API を使って Parquet を読みます。

### 読み取り専用の token を作る

1. 作業者は、Cloudflare ダッシュボードの R2 の「API トークンを管理」を開き、「API トークンを作成」を選びます。
2. 作業者は、権限を「オブジェクトの読み取りのみ」にします。対象は、退避用のバケット `<イベント退避用 R2 バケットの名前>` だけに絞ります。
3. 作業者は、表示された Access Key ID と Secret Access Key を、パスワードマネージャーなどの安全な保管元に保存します。この値は、リポジトリ、Issue、PR、チャットに貼りません。
4. 作業者は、S3 互換 API のエンドポイント `https://<アカウント ID>.r2.cloudflarestorage.com` の `<アカウント ID>` を控えます。

### 読み取りの手順

DuckDB の対話シェルに、次の SQL を入力します。`<...>` の部分は、作業者が自分の値に置き換えます。値はシェルの履歴やファイルに残さないでください。

```sql
INSTALL httpfs;
LOAD httpfs;

CREATE SECRET iori_archive (
  TYPE r2,
  KEY_ID '<Access Key ID>',
  SECRET '<Secret Access Key>',
  ACCOUNT_ID '<アカウント ID>'
);

SELECT event_name, count(*) AS n
FROM read_parquet('r2://<バケット>/domain-events/v1/**/*.parquet', hive_partitioning = true)
GROUP BY event_name
ORDER BY n DESC;
```

`hive_partitioning = true` を指定すると、鍵の `year=`、`month=`、`day=` が列として読めます。期間を絞るときは、`WHERE year = 2026 AND month = 11` のように、この列を条件にします。

同じイベントが複数のファイルに入る場合があるので、集計の前に `event_id` で重複を除きます。

```sql
SELECT *
FROM read_parquet('r2://<バケット>/domain-events/v1/**/*.parquet', hive_partitioning = true)
QUALIFY row_number() OVER (PARTITION BY event_id ORDER BY occurred_at) = 1;
```

D1 に残っているイベント（7日以内の行と、`actor.created`）は、R2 にありません。全期間を見る場合は、R2 の結果と D1 の結果を、作業者が合わせて確認します。
