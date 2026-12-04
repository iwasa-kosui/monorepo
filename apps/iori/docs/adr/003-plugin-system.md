# ADR-003: プラグイン機能の設計 - ビルド時の取り込みとイベントの発信箱

## ステータス

提案中（Proposed）

## 日付

2026-12-01

## コンテキスト

### 背景

ユーザーは 2026-12-01 に、iori は何よりもカスタマイズ可能であるべきで、持続可能なプラグイン機能を提供するべきだと決めた。iori は MIT ライセンスで iwasa-kosui/iori として公開する予定である。公開後は、運用者が本体のコードを書き換えずに機能を足せる必要がある。

### 現状の問題

パスは `apps/iori` からの相対パスである。

- Bluesky 連携、ダイジェスト、エージェント、関心ソースが本体に直接書かれている。コアの投稿処理が Bluesky 専用の処理を呼んでいる。具体的には、`src/useCase/createPost.ts` が投稿の作成後に Bluesky のクロスポストの予約を呼ぶ。
- ダイジェストの宛先と関心ソースが、利用者 `kosui` に決め打ちされている。根拠は `src/scheduled/digestTasks.ts` の `DAILY_DIGEST_USERNAME` である。
- 機能の有効と無効は、wrangler の vars である `IORI_BLUESKY_CROSSPOST`、`IORI_BLUESKY_TIMELINE`、`IORI_AI_AGENT_BOT` で切り替える。このためインスタンス全体で1つの状態しか選べず、変更のたびに再配備が要る。
- 定期実行は、7 つの cron 式を `src/scheduled/scheduledTasks.ts` の表でタスクに引いている。同じ cron 式のタスクは、1回の呼び出しの中で `Promise.allSettled` により並行に動く。1つのタスクが CPU 時間を使い切ると、同じ呼び出しのほかのタスクも止まる。
- ドメインイベントは、各ストアが集約の状態と一緒に `domain_events` へ1回の `db.batch` で書く。ただし、イベントを購読する仕組みは無い。`domain_events` には `(occurredAt, eventId)` の索引がある。アーカイブ処理の `src/domain/domainEvent/domainEventArchive.ts` は、秘密を含むイベントを伏せ字にしている。

### Cloudflare Workers の制約

調査日は 2026-12-01 である。

- リクエストの処理中は、`eval()` と `new Function` が禁止されている。
- 動的 `import()` が読めるモジュールは、配備時にアップロードしたものだけである。
- CPU 時間の上限は、Workers Free が1回の呼び出しあたり 10 ms である。Workers Paid は、HTTP リクエスト、Queue consumer、間隔が1時間未満の Cron Trigger で、既定が 30 秒、最大が 5 分である。wrangler の `limits.cpu_ms` で、最大 300,000 ms まで変更できる。間隔が1時間以上の Cron Trigger は、最大 15 分である。
- Worker Loader（Dynamic Workers）は 2026-03-24 に open beta として発表され、Workers Paid だけで使える。2026-12-01 の時点で、正式提供を告げる公式の発表は見つからなかった。
- Queues は、2026-02-04 から Workers Free でも使える。Workers Free は1日 10,000 operations までである。Workers Paid は月 1,000,000 operations を含み、超過分に課金される。
- Cron Trigger の上限は、アカウントあたり Free で 5、Paid で 1,000 である。
- サブリクエストの上限は、1回の呼び出しあたり Free で 50、Paid で 10,000 である。
- D1 の束縛は、1文あたり 100 個までである。

## 決定

### 方針

1. プラグインは npm パッケージとして配布する。運用者が `iori.config.ts` に列挙し、ビルド時に静的 import で本体へ取り込む。
2. プラグイン API は本体と別のパッケージにし、semver で版を管理する。npm の名前空間は `@iwasa-kosui` に決まり、パッケージ名は `@iwasa-kosui/iori-plugin-api` とする。
3. プラグインは、`domain_events` を発信箱として、プラグインのハンドラごとのカーソルでイベントを読む。
4. 外部への出口は、同梱プラグインの1つとして Webhook で提供する。Webhook の同梱プラグインは B27 である。
5. ローカルアクターごとに、プラグインの有効と無効と設定を持つ。

### プラグインの宣言

プラグインは `definePlugin` で宣言を書く。

```ts
import { definePlugin, z } from '@iwasa-kosui/iori-plugin-api';

export default definePlugin({
  id: 'rss-interest-source',
  apiVersion: '^0.1.0',
  scope: 'actor', // 'instance' | 'actor'
  capabilities: ['fetch'],
  settings: {
    instance: z.object({}),
    actor: z.object({ feedUrls: z.array(z.string().url()).max(20) }),
  },
  secrets: { instance: [], actor: [] },
  migrations: './migrations',
  extensions: {
    interestSources: [/* ... */],
    scheduled: [/* ... */],
  },
});
```

| 項目           | 内容                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`           | インスタンスの中で一意にする。プラグインのテーブル名の接頭辞 `plugin_<id の - を _ に置き換えたもの>__` と、秘密値の名前の接頭辞にも使う。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `apiVersion`   | プラグインが動くプラグイン API の版の範囲を、`^X.Y.Z` の形で書く。caret 形式以外は受け付けない。本体の `PLUGIN_API_VERSION`（最初の値は `0.1.0`）がこの範囲に入らないとき、登録表はそのプラグインを除外する。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `scope`        | `instance` のプラグインは、インスタンス全体で1つの設定で動く。`actor` のプラグインは、ローカルアクターごとに有効化と設定を持つ。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `capabilities` | プラグインが使うコアの窓口を、文字列の配列で宣言する。0.1.9 の語彙は `'fetch'`、`'db'`、`'core.read'` である。宣言の検証は、未知の値と重複を拒否する。窓口を足すたびに、語彙に値を足す。値を足すことは、互換を保つ変更である。宣言していない窓口を呼ぶと、実行時に例外になる。`ctx.fetch` は常に `ctx` にあり、`'fetch'` を宣言していないプラグインが呼ぶと、`PluginFetchError`（`reason` は `capability_missing`）を投げる。`ctx.db` も常に `ctx` にあり、`'db'` を宣言していないプラグインがプロパティを読むと、`PluginDbError`（`reason` は `capability_missing`）を投げる。`ctx.core` も常に `ctx` にあり、`'core.read'` を宣言していないプラグインがプロパティを読むと、`PluginCoreError`（`reason` は `capability_missing`）を投げる。コアの書き込みの窓口（`'core.write'`）は作らないことが、2026-12-02 のユーザーの決定で決まった。プラグインには、コアの書き込みの操作を開かない。 |
| `settings`     | `{ instance?, actor? }` の形で、Zod の object を宣言する。`actor` は `scope` が `actor` のプラグインだけが宣言できる。コアは、スキーマを JSON Schema に変換して設定画面を描画し、保存時に設定値を検証する。描画できるスキーマの形は、後ろの小節「設定のスキーマの形」に書く。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `secrets`      | `{ instance?, actor? }` の形で、プラグインが読む秘密値の名前の配列を宣言する。`actor` は `scope` が `actor` のプラグインだけが宣言できる。名前の規則は、後ろの節「設定値と秘密値」に書く。`definePlugin` は、同じ配列の中の重複と、`instance` と `actor` の間の重複を拒否する。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `migrations`   | プラグイン専用の D1 の移行ファイルを置いたディレクトリを、文字列で指定する。`iori.config.ts` のあるディレクトリから見た相対パスか、絶対パスで書く。プラグインのパッケージの置き場所を決める B19 で、パッケージ自身から見たパスにするかを見直す。詳細は、後ろの節「プラグインの移行ファイル」に書く。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `schema`       | プラグインのテーブルを、drizzle の `sqliteTable` で作ったテーブルのレコードとして宣言する。任意のフィールドである。`definePlugin` は、各テーブル名が `pluginTablePrefix(id)` で始まることと、`schema` を宣言したプラグインが `capabilities` に `'db'` を宣言していることを検査する。詳細は、後ろの小節「`ctx.db` の規則」に書く。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `extensions`   | 拡張点へ登録する。宣言は静的なオブジェクトにし、ビルドが cron とルートを実行前に集められるようにする。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |

`capabilities` の宣言は、審査と管理画面での表示のためのものであり、隔離の仕組みではない。プラグインは本体と同じ isolate で動く。このため、運用者は信頼できるプラグインだけを入れる。

運用者が `iori.config.ts` にプラグインを列挙することを、コアは、そのプラグインが宣言した `capabilities` への同意とみなす。承認のための列や画面は作らない。管理者向けとアクター向けのプラグインの一覧は、`capabilities` を、利用者に分かる言葉で表示する。`'fetch'` は「外部への HTTP リクエスト」と表示する。`'db'` は「iori のデータベースの読み書き」と表示する。`'core.read'` は「iori の投稿とタイムラインの読み取り」と表示する。

プラグインは本体と同じ Worker で動くため、`cloudflare:workers` の `env` を import して、すべての binding と秘密値を読める。`secrets` の宣言と `ctx.secrets` の制限は、審査と誤用の防止のためのものであり、安全の境界ではない。

### 拡張点の一覧

| 拡張点                                          | 登録の形                                                                                                                                                            | 呼び出し方                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | 失敗したときのコアの振る舞い                                                     | 最初に使う項目           |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ------------------------ |
| `events`（ドメインイベントの購読）              | `{ name, events: ['post.created'], handle(event, ctx) }`                                                                                                            | コアは、Queue のメッセージとして非同期に呼ぶ。コアは少なくとも1回届けるので、プラグインはハンドラを冪等に書く。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | コアは失敗をプラグインの失敗として記録する。この失敗は、コアの処理に影響しない。 | B18                      |
| `scheduled`（定期実行）                         | `{ name, slot: 'everyMinute' \| 'hourly' \| 'every3Hours', perActor?: boolean, run(ctx) }`<br>`{ name, slot: 'daily', hour: number, perActor?: boolean, run(ctx) }` | プラグインは任意の cron 式を書けず、コアが用意した4つの枠から選ぶ。`daily` のタスクは、実行する時（0〜23 の整数）を `hour` で必ず指定する。`daily` 以外の枠のタスクは、`hour` を受け付けない。`perActor: true` のときは、そのプラグインを有効にしたローカルアクターごとに1回呼ぶ。コアは、`perActor` の値によらず、Queue のメッセージとして別の呼び出しで動かす。`daily` の判定は、後ろの小節「`daily` の判定と cron 式の総数」に書く。                                                                                                                                                                                                                                                             | コアは失敗をプラグインの失敗として記録する。                                     | B17（3つ目と4つ目の PR） |
| `routes`（HTTP ルート）                         | `{ method, path, auth: 'public' \| 'actor' \| 'admin', handle(request, ctx) }`                                                                                      | プラグインは、パスを `/plugins/<id>/` の下に限る。コアは、入場判定（`admitWorkerRequest`）の内側でルートを動かし、`auth` の区分に従って認証する。区分の詳細は、後ろの小節「ルートの認証」に書く。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | コアは、そのリクエストだけを 500 にする。                                        | B17                      |
| `interestSources`（関心ソース）                 | `{ kind, settings, collect(ctx) => InterestItem[] }`                                                                                                                | コアが関心ソースの収集時に呼ぶ。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | コアは失敗をプラグインの失敗として記録する。                                     | B19                      |
| `digest.materials`（ダイジェストの素材）        | `{ name, collect(ctx, window) => Material[] }`                                                                                                                      | 複数を登録でき、コアが結果を結合する。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | コアは、1つの素材が失敗しても、ほかの素材でダイジェストを作る。                  | B21                      |
| `digest.ranker`（順位）                         | `{ rank(ctx, materials, interests) => RankedItem[] }`                                                                                                               | ローカルアクターは、プラグインを1つ選ぶ。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | コアは既定の順位付けを使う。                                                     | B21                      |
| `digest.summarizer`（要約）                     | `{ summarize(ctx, item, { deadline }) => Summary }`                                                                                                                 | ローカルアクターは、プラグインを1つ選ぶ。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | コアは要約なしで項目を載せる。                                                   | B21                      |
| `digest.renderer`（描画）                       | `{ render(ctx, digest) => { html, text } }`                                                                                                                         | ローカルアクターは、プラグインを1つ選ぶ。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | コアは既定の描画を使う。                                                         | B21                      |
| `digest.delivery`（配送）                       | `{ deliver(ctx, rendered, recipient) }`                                                                                                                             | ローカルアクターは、プラグインを1つ以上選ぶ。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | コアは配送の失敗として記録し、次の毎時の枠で、最大 3 回まで再送する。            | B21                      |
| `agent.chatModels`（エージェントのモデル）      | `{ id, chat(messages, tools, options) }`                                                                                                                            | エージェントのプラグインが、設定で1つを選ぶ。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | コアはその回の応答をスキップする。                                               | B22                      |
| `agent.tools`（エージェントのツール）           | `{ name, description, kind: 'read' \| 'action', input: ZodSchema, run(input, ctx) }`                                                                                | エージェントのループが、モデルの要求に応じて呼ぶ。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | コアは失敗をツールのエラーとしてモデルに返す。                                   | B22                      |
| `activityPub.inbox`（受信した Activity の観察） | `{ name, types, observe(activity, ctx) }`                                                                                                                           | Fedify は Queue を持つので、コアの listener は、HTTP の応答（202）を返した後に、Queue の consumer の中で呼ばれる。コアは、種類ごとのコアの listener が例外なく終わった後に、プラグイン用のメッセージを `FEDIFY_QUEUE` に積む。プラグインは、そのメッセージを処理する別の呼び出しで動く。コアは Fedify の型を渡さず、受信した Activity の JSON-LD を `PluginInboxActivity`（`Readonly<Record<string, unknown>>`）として `activity` に渡す。`types` は、Create、Update、Follow、Accept、Reject、Undo、Like、EmojiReact、Announce の9種類から選ぶ。v1 では観察だけができ、受信処理の結果を変えられない。プラグインはハンドラを冪等に書く。詳細は、後ろの小節「`activityPub.inbox` の呼び出し」に書く。 | コアは失敗をプラグインの失敗として記録する。                                     | B17（8つ目の PR）        |

連携先（Bluesky など）は、単独の拡張点にしない。連携先は、アクターごとの設定と秘密値、`events` での投稿イベントの購読、`scheduled` での取り込み、コアの取り込み窓口を組み合わせて作る。

記事の描画と、画面の部品（UI コンポーネント）の差し込みは、v1 の対象外にする。画面の部品はクライアントのバンドルとコアの画面の構造に依存するので、互換を保つ範囲が広くなりすぎるためである。設定画面だけは、Zod のスキーマからコアが描画する。

#### `daily` の判定と cron 式の総数

`daily` の枠は、独立した cron 式を持たない。毎時の枠の配送処理が、1時間前の現地の時から現在の現地の時までの間に、プラグインの設定した時（`hour`）をまたいだ `daily` のタスクを、メッセージとして送る。判定の粒度は1時間である。`perActor: false` の `daily` は、インスタンス設定のタイムゾーン（B05）で判定する。

`daily` のタスクは、実行する時を `hour`（0〜23 の整数）で必ず指定する。`daily` 以外の枠のタスクは、`hour` を受け付けない。コアは、`hour` の既定値を設けない。

4つ目の PR は、`perActor` の値によらず、`daily` の判定にインスタンス設定のタイムゾーンを使う。アクター単位のタイムゾーンがまだ無いためである。並行する PR #1029 が入れるタイムゾーンは、ダイジェストの購読テーブル `digest_subscriptions` の列であり、アクター全体の設定ではない。アクター全体のタイムゾーンが入った時点で、コアは、`perActor: true` の `daily` を、アクターのタイムゾーンでの判定に切り替える。

コアは、1時間前の現地の時から現在の現地の時までの間に `hour` をまたいだときに、`daily` のタスクを送る。このため、夏時間で時が飛ぶ日は、コアが、飛んだ直後の時に `daily` を1回送る。時が重なる日は、コアが、2回目の時に `daily` を送らない。

コア自身の時刻を指定したタスク（ダイジェストの作成、ドメインイベントのアーカイブなど）も、毎時の枠で時刻を判定する方式に移す。移行後の cron 式は、毎分、毎時、3時間ごとの3つになる。

#### ルートの path と照合

ルートの `path` は、次の規則に従う。

- `path` は、`/plugins/<id>` の後ろにつく相対パスである。コアは、`/plugins/<id>` と `path` をつなげた URL でルートを公開する。
- `path` は `/` で始める。
- `path` の各セグメントは、`[A-Za-z0-9._~-]+` に一致させる。
- `.` と `..` のセグメント、空のセグメント、末尾のスラッシュを使わない。ただし、`path` を `/` ちょうどにする場合は、この規則の例外とする。
- `path` を `/` ちょうどにしたルートは、`/plugins/<id>` で公開する。末尾にスラッシュを付けた `/plugins/<id>/` では公開しない。`/` ちょうど以外の末尾のスラッシュは使わない。

コアは、リクエストのプラグイン id、`path`、`method` のどれかが登録されたルートに一致しないとき、404 を返す。コアは、管理者がインスタンスで無効にしたプラグインのルートにも、認証の結果によらず 404 を返す。

#### ルートの認証

ルートは `auth: 'public' | 'actor' | 'admin'` を宣言する。

- `actor` のルートは、ブラウザのセッション（sessionId cookie）だけを受け付ける。コアは、OAuth の Bearer トークンで呼ばれたリクエストに 401 を返す。
- 書き込みの method の `actor` のルートは、コアの既存の同一オリジン検査を通す。
- コアは、セッションのローカルアクターを `ctx.actor` にする。`scope: 'actor'` のプラグインについて、そのアクターがプラグインを有効にしていなければ、コアは 404 を返し、`handle` を呼ばない。
- `admin` のルートは、管理者（B01）のセッションだけを通す。コアは、管理者以外に 403 を返し、`ctx.actor` を渡さない。
- `public` のルートは、認証の処理を通さない。コアは、リクエストがログイン済みでも `ctx.actor` を渡さない。外部からの呼び出しを受けるプラグインは、署名の検証などをプラグイン自身が行う。

### プラグインに渡す窓口（ctx）

プラグインには、生の `env` と D1 のハンドルを渡さない。次の窓口だけを渡す。

| 窓口                    | 内容                                                                                                                                                                                                                                                                                                          |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ctx.plugin`            | プラグインの id と版を返す。                                                                                                                                                                                                                                                                                  |
| `ctx.actor`             | `scope: 'actor'` の呼び出しで、対象のローカルアクターの id、ユーザー名、タイムゾーンを返す。                                                                                                                                                                                                                  |
| `ctx.settings`          | `{ instance, actor? }` の形で、検証済みの設定値（`default` を埋めた値）を返す。`actor` は、アクターを特定できる ctx（認証が `actor` のルートと `perActor: true` のタスク）だけが持つ。型は、宣言したスキーマから導く。                                                                                        |
| `ctx.secrets.get(name)` | `Promise<string                                                                                                                                                                                                                                                                                               |
| `ctx.db`                | `definePlugin` の `schema` を型に持つ drizzle のデータベースである。コアは、`ctx` ごとに `D1Database` を包み、文を実行する前に数える。1回の呼び出しあたり 200 文を超える呼び出しを、コアは実行せずに `PluginDbError`（`reason` は `limit_exceeded`）で拒否する。規則は、後ろの小節「`ctx.db` の規則」に書く。 |
| `ctx.core`              | コアの投稿とタイムラインを読み取る窓口である。窓口は `getPosts`、`getThread`、`getHomeTimeline` の3つである。`capabilities` に `'core.read'` を宣言したプラグインだけが使える。書き込みの窓口は無く、作らないことが決まっている（2026-12-02 ユーザー決定）。規則は、後ろの小節「`ctx.core` の規則」に書く。   |
| `ctx.fetch`             | `ctx.fetch(url, init?)` は、標準の `Response` を返す。タイムアウト、本文の大きさ、リダイレクト、回数に上限を付ける。内部の宛先を拒否する。規則は、後ろの小節「`ctx.fetch` の規則」に書く。                                                                                                                    |
| `ctx.ai`                | Workers AI を呼ぶ。`capabilities` に `ai` を宣言したときだけ使える。                                                                                                                                                                                                                                          |
| `ctx.log`               | プラグイン id を付けて記録するロガーである。                                                                                                                                                                                                                                                                  |

最初の PR の `ctx` は、`ctx.plugin`、`ctx.actor`、`ctx.log` だけを持つ。5つ目の PR で `ctx.settings` を足した。6つ目の PR で `ctx.secrets` を足した。9つ目の PR で `ctx.fetch` を足した。10個目の PR で `ctx.db` を足した。11個目の PR で、読み取り専用の `ctx.core` を足した。ほかの窓口は、後続の PR で足す。`routes`、`scheduled`、`activityPub.inbox` の `ctx` は、コアの1つの関数が組み立てる。`ctx.fetch` の回数のカウンタ、`ctx.db` の文の数のカウンタ、`ctx.core` の呼び出しの回数のカウンタは、いずれも `ctx` ごとに独立する。

#### `ctx.fetch` の規則

- 形。`ctx.fetch(url, init?)` は、標準の `Response` を返す。`init` は、`method`（`GET`、`HEAD`、`POST`、`PUT`、`PATCH`、`DELETE`）、`headers`、文字列の `body` を受け付ける。4xx と 5xx の応答は、例外にせず、`Response` として返す。
- 失敗。取得に失敗したとき、`ctx.fetch` は `PluginFetchError` を投げる。`reason` は、`capability_missing`、`limit_exceeded`、`invalid_url`、`blocked_url`、`too_many_redirects`、`too_large`、`timeout`、`network` のいずれかである。
- 上限。1回の取得は 10 秒、本文は 2MB、リダイレクトは 3回までである。リダイレクトを追うのは `GET` と `HEAD` だけであり、ほかのメソッドは 3xx の応答をそのまま返す。回数は、Queue のメッセージ1通、またはルートのリクエスト1回につき 50 回までである。
- 内部の宛先の拒否。コアは、最初の URL とリダイレクトの各ホップの両方を検査する。コアは、次のものを拒否する。
  - `https` 以外のスキーム
  - ユーザー情報付きの URL
  - IP リテラル（URL の正規化の後の数値の表記を含む）
  - `localhost`、`.localhost`、`.local`、`.internal`（末尾のドットの付いた形を含む）
  - iori 自身のオリジンのホストと、そのサブドメイン
  - `workers.dev` とそのサブドメイン
- `workers.dev` を拒否する理由。iori は wrangler の設定で `workers_dev` を有効にしており、`<worker>.<account>.workers.dev` でも届く。コアはそのホスト名を知らない。Cloudflare が同じアカウントの `workers.dev` への fetch を拒否することは、公式ドキュメントで確認できなかった。このため、コアは `workers.dev` 全体を拒否する。第三者の `workers.dev` を使いたいプラグインが出たら、許可するホストを設定で渡す方法を、後続の PR で検討する。
- コアは、DNS 名の解決先を検査しない。本番の Workers の fetch がプライベートのアドレス（RFC 1918 など）に届かないことは、公式ドキュメントでは確認できていない。公式ドキュメントに書かれているのは、IP アドレスを直接指定した fetch ができないことだけである（根拠 https://developers.cloudflare.com/workers/platform/known-issues/ ）。`wrangler dev` などのローカル環境は、プライベートのアドレスに届く。
- 同じゾーンへの fetch。iori は `global_fetch_strictly_public` を有効にしていない。このため、Worker が自分のゾーンのホスト名に fetch すると、リクエストは Worker を通らずにゾーンのオリジンに届き、Cloudflare のセキュリティ設定も通らない（根拠 https://developers.cloudflare.com/workers/configuration/compatibility-flags/ の「Global fetch() strictly public」）。コアは iori 自身のオリジンを拒否するので、プラグインはこの経路を使えない。このフラグを有効にする変更は、自分自身へのループの可能性があるので、この拒否の規則を見直してから行う。
- リダイレクトと応答。別のオリジンへのリダイレクトでは、コアが `Authorization`、`Cookie`、`Proxy-Authorization` を外して送る。応答の `status` が 200〜599 の外のとき、`ctx.fetch` は `PluginFetchError`（`reason` は `network`）を投げる。`Location` の無い 3xx の応答は、`ctx.fetch` が `Response` としてそのまま返す。
- `User-Agent`。コアは `iori/1.0 (+<origin>) plugin/<id>` を付ける。プラグインは、この値を上書きできない。

#### `ctx.db` の規則

- 宣言。`definePlugin` は、任意のフィールド `schema` を受け付ける。値は、drizzle の `sqliteTable` で作ったテーブルのレコードである。`definePlugin` は、各テーブル名が `pluginTablePrefix(id)` で始まることを検査する。`definePlugin` は、`schema` を宣言したプラグインが `capabilities` に `'db'` を宣言していることも検査する。`definePlugin` は、drizzle の `alias()` で作った別名を `schema` に入れることを拒否する。別名のテーブル名は接頭辞の検査を通っても、生成される SQL が元のテーブルに届くためである。
- 型。`ctx.db` の型は、その `schema` を持つ drizzle のデータベースである。
- 依存。plugin-api は、`drizzle-orm` を `peerDependencies` に足す。版の範囲は `^0.45.4` である。plugin-api は、実行時に `drizzle-orm` を import しない。plugin-api は、テーブル名と列を `Symbol.for('drizzle:Name')` と `Symbol.for('drizzle:Columns')` で読む。plugin-api は Node のビルドスクリプトからも読み込まれる。drizzle のコピーが2つあると、クラスによる判定が外れるためである。plugin-api が依存するのは、`drizzle-orm` の型と `Symbol.for` のキーだけである。`ctx.db` を使わないプラグインも、`definePlugin` の型のために `drizzle-orm` を入れる必要がある。
- 文の数え方。コアは、`ctx` ごとに `D1Database` を包み、文を実行する前に数える。準備済みの文の `first`、`all`、`run`、`raw` は、1文として数える。`batch` は、渡した文の数で数える。
- 上限と失敗。コアは、1回の呼び出しあたり 200 文を超える呼び出しを、実行せずに `PluginDbError`（`reason` は `limit_exceeded`）で拒否する。1回の呼び出しは、route の1リクエスト、または Queue の1メッセージである。上限を超える呼び出しを、コアは実行せず、カウンタも進めない。コアは、`batch` を、渡した文の数でまとめて判定する。コアは、`exec` と `dump` を、`PluginDbError`（`reason` は `unsupported_operation`）の reject で拒否する。`withSession` は、呼んだ時点で同じ例外を同期で投げる。`exec` は、文の数を数えられないためである。drizzle が返すデータベースの `$client` から `dump` と `withSession` を呼ぶと、コアが文を数えずに実行できてしまうためである。`'db'` を宣言していないプラグインの `ctx.db` は、どのプロパティを読んでも `PluginDbError`（`reason` は `capability_missing`）を投げる。
- 例外の受け取り方。drizzle 0.45 は、`select`、`insert`、`update`、`delete`、`run` などのクエリの例外を `DrizzleQueryError` で包み、`PluginDbError` を `cause` に入れる。`ctx.db.batch` と `$client` の呼び出しの例外は、drizzle が包まないので、プラグインは `PluginDbError` を直接受け取る。plugin-api は、両方を1つの判定で扱う補助関数 `pluginDbErrorOf(error)` を提供する。この関数は、`error` が `PluginDbError` なら `error` を返し、`error.cause` が `PluginDbError` ならその `cause` を返し、どちらでもなければ `undefined` を返す。
- トランザクション。drizzle の D1 の `transaction()` は `BEGIN` を送る。D1 は SQL の `BEGIN` を受け付けないので、`transaction()` は失敗する。プラグインは、複数の文を原子的に書くときに `ctx.db.batch` を使う。
- route の数え方。route も、同じ 200 文で数える。route の DB は、SELECT の再試行の層の外側で数える。このため、再試行は文の数に入らない。
- 複数行の insert。plugin-api は、補助関数 `chunkInsertRows(table, rows)` を提供する。この関数は、テーブルの列数 n に対して、`floor(100 / n)` 行ずつに分ける。D1 の束縛が1文あたり 100 個までだからである。プラグインは、分けた insert を `ctx.db.batch` に渡す。`chunkInsertRows` は、列数だけで束縛の数を見積もる。`onConflictDoUpdate` の `set` の値と、`onUpdateFn` を持つ列は、行とは別に束縛を足す。プラグインは、`onConflictDoUpdate` と併用するときに、`set` の値の数を見込んで、1回に渡す行を減らす。
- 隔離。`ctx.db` は D1 全体に届く。プラグインは、drizzle の `sql` テンプレートを使うと、`schema` に無い本体のテーブルも読み書きできる。`schema` の型と接頭辞の検査は、誤りを防ぐためのものであり、隔離の仕組みではない。運用者は、`'db'` を宣言したプラグインを審査してから `iori.config.ts` に書く。実行時に SQL の表名を検査する案は、採らない。理由は、後ろの「案8」に書く。
- 移行ファイルとの対応。コアは、移行ファイルの SQL と `schema` の食い違いを検査しない。プラグインの作者が、両方をそろえる。

#### `ctx.core` の規則

- 宣言。`definePlugin` は、`capabilities` に `'core.read'` を宣言できる。`'core.read'` を宣言していないプラグインの `ctx.core` は、どのプロパティを読んでも `PluginCoreError`（`reason` は `capability_missing`）を投げる。
- 窓口。`ctx.core` は、`getPosts(postIds)`、`getThread(postId)`、`getHomeTimeline({ limit, olderThan })` の3つを持つ。`getPosts` は、閲覧者に見えない投稿と存在しない投稿を、結果に含めない。コアは、この2つを区別しない。`getHomeTimeline` は、投稿を新しい順に返す。各項目の `cursor` を `olderThan` に渡すと、`getHomeTimeline` は次のページを返す。
- 閲覧者。コアが閲覧者を決める。プラグインは、閲覧者を指定できない。`scope` が `'actor'` のプラグインが `ctx.actor` のある呼び出しで読むと、コアは `ctx.actor` 本人が見られる範囲だけを返す。それ以外の呼び出しでは、コアは、ログインしていない閲覧者と同じく、公開と未収載の投稿だけを返す。それ以外の呼び出しは、`scope` が `'instance'` のプラグインの呼び出しと、`ctx.actor` の無い呼び出しである。
- 「アクセスできるデータの範囲」との対応。この小節の「閲覧者」の項目は、後ろの小節「アクセスできるデータの範囲」の最初の2項目にある、`scope` ごとの読み取りの範囲を具体化する。
- 匿名の絞り込み。コアの読み取りの仕組みは、閲覧者を指定しないと、公開範囲で絞らない。このため、コアは、結果を取得した後に、公開と未収載の投稿だけに絞る。この判定は、Mastodon API の匿名の読み取りと同じである。
- ホームタイムライン。`getHomeTimeline` は、閲覧者がいる呼び出しだけで使える。閲覧者がいない呼び出しでは、`getHomeTimeline` は `PluginCoreError`（`reason` は `actor_required`）を投げる。対象は、閲覧者自身の投稿と、閲覧者がフォローしているアクターの投稿である。コアは、閲覧者がミュートしたアクターと、閲覧者がブロックしたアクターの投稿を除く。
- 返す型。`PluginPost` は、`id`、`actorId`、`uri`、`url`、`content`（HTML）、`visibility`、`summary`、`sensitive`、`createdAt`、`editedAt`、`inReplyToUri`、`author`（`actorId`、`uri`、`acct`、`username`）、`images`、`likeCount`、`repostCount` を持つ。コアは、内部のユーザーの ID、閲覧者ごとの値（いいね済みかどうか）、リアクション、リンクのプレビューを `PluginPost` に入れない。`getThread` は、`{ post, ancestors, descendants }` を返す。起点の投稿が閲覧者に見えないとき、`post` は `null` になり、`ancestors` と `descendants` は空になる。閲覧者がいるとき、`getThread` は、閲覧者がミュートまたはブロックしたアクターの投稿を `ancestors` と `descendants` から除く。`getThread` は、起点の投稿を除かない。この扱いは、Mastodon API のスレッドの取得と同じである。`getPosts` は、ミュートとブロックで投稿を除かない。`PluginTimelineItem` は、2種類ある。`type` が `'post'` の項目は、`cursor` と `post` を持つ。`type` が `'repost'` の項目は、`cursor`、`post`、`repostedBy`（`actorId`、`uri`、`acct`、`username`）を持つ。`author` と `repostedBy` の `uri` は、アクターの ActivityPub の id である。`uri` は、すべてのアクターが持ち、アクターごとに一意である。`acct` は、「名前@サーバー名」の形の文字列である。ローカルのアクターの `acct` は、名前だけである。コアは、リモートのアクターの名前かサーバー名を取得できていないとき、`acct` を `null` にする。プラグインは、アクターを区別するときに `uri` を使う。`acct` は表示用である。コアは、リモートのアクターの `acct` のサーバー名を、アクターの `url` のホストから作り、`url` が無いときは `uri` のホストから作る。このため、`acct` のサーバー名は、WebFinger の `acct` のドメインと異なることがある。ドメインを分けた Mastodon のサーバーのアクターと、Bridgy Fed のアクターが、この例である。プラグインは、アクターの照合にも `uri` を使う。プラグインは、名前の有無を `acct` が `null` かどうかで判定する。`'unknown'` という名前の実在するアクターがいるので、`author.username` が `'unknown'` かどうかでは判定しない。`username` は、ドメインを含まない名前である。コアは、名前を取得できていないリモートのアクターについて、`author.username` を `'unknown'` にし、`repostedBy.username` を `null` にする。`getPosts`、`getThread`、`getHomeTimeline` は、名前の無いリモートのアクターに対して、どれも例外を投げず、この値を渡す。
- 上限。`ctx.core` は、1回の呼び出しあたり 50 回まで呼べる。50 回を超える呼び出しに対して、`ctx.core` は `PluginCoreError`（`reason` は `limit_exceeded`）を投げる。`getPosts` は、1回に 40 件まで受け付ける。41 件以上を渡すと、`getPosts` は `PluginCoreError`（`reason` は `limit_exceeded`）を投げる。`getHomeTimeline` の `limit` は、既定が 20、最大が 40 である。`limit` に 40 を超える値を渡すと、コアは 40 に丸める。`limit` が有限の数でないとき、`getHomeTimeline` は既定の 20 件を使う。

#### アクセスできるデータの範囲

- `scope: 'actor'` のプラグインの `ctx.core` は、`ctx.actor` のローカルアクター本人が画面で見られるデータだけを読める。公開範囲の判定は、コアの既存の規則を使う。`ctx.core` に書き込みの窓口は無いので、プラグインは `ctx.core` を通してコアに書き込めない。ほかのアクターの非公開のデータは読めない。
- `scope: 'instance'` のプラグインの `ctx.core` は、公開と未収載の投稿だけを読める。プロフィールを読む窓口は、後続の PR で足す。インスタンスのプラグインは、どのローカルアクターとしても書き込めない。`ctx.core` に書き込みの窓口は作らないことが決まっている（2026-12-02 ユーザー決定）。
- コアは、インスタンスのプラグイン（B27 の Webhook を含む）には、公開と未収載の投稿と、公開のプロフィールに関するイベントだけを届ける。フォロワー限定の投稿、DM、アカウントの設定に関するイベントは、コアが、本人が有効にした `scope: 'actor'` のプラグインにだけ届ける。ただし、アクターの削除のイベントは、この規則の例外であり、コアは、有効化の判定によらず、そのイベントを購読するすべてのプラグインに届ける。
- ローカル同士のフォロー、返信、DM のように、2人以上のローカルアクターに関わるイベントは、関わるローカルアクターの id の一覧を持つ。配送処理は、関わるローカルアクターのうち、プラグインを有効にしたアクターごとに1回ずつイベントを届け、`ctx.actor` をそのアクターにする。プラグインは、そのアクター本人が見られる範囲でイベントを扱う。
- DM の投稿のイベントは、この予告の範囲に含まれる。コアは、ローカルのアクターが書いた DM の `post.created` と `post.updated` を、投稿者に加えて、宛先のローカルのアクターにも届ける。コアは、宛先を、ドメインイベントの payload の `participantActorUris` から読む。受け手は、プラグインを有効にしていて、投稿者をブロックしていない宛先のローカルのアクターである。`scope` が `instance` のプラグインには、コアは DM を届けない。受け手の詳細は、後ろの「イベントカタログ」の小節に書く。
- エージェントの bot のように、プラグインが所有するアカウントの扱いは、B22 で決める。

### プラグインの読み込み

運用者は `iori.config.ts` にプラグインを列挙する。

```ts
import { defineConfig } from '@iwasa-kosui/iori-plugin-api';
import rssInterestSource from '@iwasa-kosui/iori-plugin-rss-interest-source';
import bluesky from '@iwasa-kosui/iori-plugin-bluesky';
import webhook from '@iwasa-kosui/iori-plugin-webhook';

export default defineConfig({
  plugins: [rssInterestSource(), bluesky(), webhook()],
});
```

最初の PR は、ビルドの前処理を持たない。`src/worker.ts` が `iori.config.ts` を直接 import し、起動時に宣言を検証する。静的 import を並べた登録表のモジュールは生成しない。検証は、次の2つの段階で行う。

- `definePlugin` は、宣言の形が Zod の検証に通らないとき、例外を投げる。本体が知らない項目と拡張点のキーを持つ宣言も、不正として扱い、例外を投げる。`settings` のスキーマが、設定画面で描画できる形でないときも、`definePlugin` は例外を投げる。プラグインのモジュールを import した時点で処理が止まるので、形の不正はビルドとテストで見つかる。
- 登録表は、次のいずれかに当たるプラグインを除外し、除外した理由をログに出す。本体は止まらない。
  - `apiVersion` が `PLUGIN_API_VERSION` と互換しない。
  - route の `path` が、「ルートの path と照合」の規則に合わない。
  - 同じプラグインの中で、route の `method` と `path` の組が重複している。プラグインごとに接頭辞 `/plugins/<id>` が違うので、プラグインの間では組が重複しない。
  - `id` が重複している。登録表は、`iori.config.ts` に先に書いたプラグインを残す。
  - `scope: 'instance'` のプラグインが、`auth: 'actor'` の route を持つ。
  - 宣言が、本体が知らない項目か、本体が知らない拡張点のキーを持つ。登録表は、未知の拡張点を黙って無視しないために、この宣言を不正として扱い除外する。

検証の失敗でビルドを失敗させる代わりに、vitest のテストが、`iori.config.ts` に書いたプラグインのうち登録表が除外したものが 0 件であることを確かめる。CI がこのテストを動かす。

ビルドの前処理は、プラグインの移行ファイルの収集が必要になる7つ目の PR で入れた。7つ目の PR の前処理が行うのは、移行ファイルの収集と検査だけである。前処理が宣言全体の検証まで受け持つかは、後続の PR で決める。7つ目の PR の時点で、ビルドは次の順に進む。

1. 宣言の検証は、最初の PR と同じ方法で行う。`src/worker.ts` が `iori.config.ts` を直接 import し、起動時に宣言を検証する。CI のテストが、登録表の除外したプラグインが 0 件であることを確かめる。前処理は、宣言を検証せず、静的 import を並べた登録表のモジュールも生成しない。
2. 前処理（`apps/iori/scripts/plugin-migrations.mjs`）が、プラグインの移行ファイルを検査し、`workers/iori/.generated/plugin-migrations/` に集める。本体の移行ファイルのディレクトリには置かない。検査に失敗したら、前処理はビルドを失敗させる。詳細は、後ろの節「プラグインの移行ファイル」に書く。
3. 前処理は、wrangler の設定を生成するスクリプト（`scripts/render-worker-config.mjs`）へ、プラグインの秘密値の名前を渡さない。インスタンスの秘密値は、運用者が `wrangler secret put` で Worker に登録し、wrangler の設定に名前を書かなくても Worker から読めるためである。cron 式はコアの毎分、毎時、3時間ごとの3つに固定されているので、プラグインを足しても cron 式は増えない。

実行時は、コアが起動時に登録表を読む。コアは、保存済みのインスタンス設定がスキーマに通らないプラグインを、インスタンスで無効として扱う。本体は動き続ける。扱いの詳細は、後ろの小節「保存済みの値がスキーマに通らないとき」に書く。

同梱プラグインと第三者のプラグインは、同じ仕組みで読み込む。同梱プラグインは、iori のリポジトリの workspace のパッケージとして置く。置き場所のディレクトリは、最初の同梱プラグインを入れる B19 で決める。

`iori.config.ts` には秘密値を書かない。`iori.config.ts` に書いた値はバンドルに入るためである。

### 設定値と秘密値

設定値と秘密値は、次の4つの層に分ける。

| 層               | 置き場所                                                                                                                                                                    | 変更する人                                                                                           | 変更に再配備が要るか                                                                                                               |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| ビルド時の値     | `iori.config.ts` のプラグイン関数の引数に置く。秘密値は書かない。                                                                                                           | 運用者が書く。                                                                                       | 再配備が要る。                                                                                                                     |
| インスタンス設定 | D1 の `plugin_installations` の設定列（JSON）に置く。保存時に、コアがスキーマで検証する。                                                                                   | 管理者（B01）が管理画面で変更する。                                                                  | 再配備は要らない。                                                                                                                 |
| アクター設定     | D1 の `plugin_actor_settings` の設定列（JSON）に置く。保存時に、コアがスキーマで検証する。                                                                                  | ローカルアクター本人が設定画面で変更する。                                                           | 再配備は要らない。                                                                                                                 |
| 秘密値           | インスタンスの秘密値は、Workers の secrets に `PLUGIN_<ID>__<NAME>` の名前で置く。アクターの秘密値は、`plugin_actor_settings` の `secrets` 列に、AES-GCM で暗号化して置く。 | インスタンスの秘密値は運用者が登録する。アクターの秘密値はローカルアクター本人が設定画面で登録する。 | インスタンスの秘密値の変更に、コードの再配備は要らない（`wrangler secret put` で反映される）。アクターの秘密値は再配備が要らない。 |

アクターの秘密値の例は、Bluesky のアプリパスワードである。暗号鍵はインスタンスに1本の secret とする。6つ目の PR は、既存の `BLUESKY_CREDENTIAL_KEY` をそのまま使う。本番の Worker に新しい secret を登録せずに入れるためである。追加認証データ（AAD）が、Bluesky の資格情報（`bluesky_credentials:...`）とプラグインの秘密値を分ける。`BLUESKY_CREDENTIAL_KEY` をこの鍵に一般化して名前を変える作業は、後続の PR に残す。名前を変えるには、新しい名前の secret の登録と、既存の暗号文の扱いが要るためである。秘密値は、ドメインイベントのペイロードに平文でも暗号文でも書かない。

`id` と秘密値の名前は、次の規則に従う。

- `id` は、英小文字・数字・ハイフンだけで作り、ハイフンを連続させない。
- `@iwasa-kosui/iori-plugin-api` が、`id` の規則を Zod のスキーマとして持つ。正規表現は `^[a-z0-9]+(?:-[a-z0-9]+)*$` である。`definePlugin` と登録表の検証は、同じスキーマを使う。
- 秘密値の名前は、英大文字・数字・アンダースコアだけで作り、アンダースコアを連続させない。
- `id` の先頭と末尾にハイフンを置かない。
- 秘密値の名前の先頭と末尾にアンダースコアを置かない。
- `definePlugin` は、この規則に合わない秘密値の名前を見つけたら、例外を投げる。同じ配列の中の重複と、`instance` と `actor` の間の重複も、例外にする。
- Workers の secrets の名前は `PLUGIN_<ID>__<NAME>` にする。`<ID>` は `id` を英大文字にし、ハイフンをアンダースコアに置き換えたものである。区切りを2つのアンダースコアにするので、異なるプラグインの秘密値の名前は衝突しない。
- ビルドの前処理は、この規則に合わない名前を見つけたら、ビルドを失敗させる。

#### 設定のスキーマの形

`definePlugin` の `settings` は `{ instance?, actor? }` の形であり、どちらも Zod の object である。`actor` は、`scope` が `actor` のプラグインだけが宣言できる。

コアは、宣言したスキーマを `z.toJSONSchema` で JSON Schema に変換する。設定画面は、この JSON Schema から項目を描画する。設定画面がプラグインのコードを持たずに、どのプラグインの設定も描画できるようにするためである。

`definePlugin` は、設定画面が描画できる形のスキーマだけを受け付ける。

- 最上位は object にする。
- 各項目は、次のいずれかにする。
  - 文字列。長さ、`format`、`pattern`、列挙を指定できる。
  - 数値と整数。最小と最大（排他的な指定を含む）を指定できる。
  - 真偽値。
  - 文字列の配列。
- 入れ子の object、union、nullable、record、`transform` による変換のどれかを含むスキーマは、`definePlugin` が例外を投げて拒否する。

#### 設定の保存と API

- 保存先は、`plugin_installations.settings` と `plugin_actor_settings.settings` である。どちらも既存の列であり、移行ファイルを足さない。
- コアは、保存時にスキーマで設定値を検証する。スキーマに通らない値は、コアが保存しない。API は、400 と問題の一覧を返す。
- コアが保存する値は、`default` を埋めた後の値である。
- コアは、設定の変更を、ドメインイベント `pluginInstallation.settingsChanged` と `pluginActorSetting.settingsChanged` として `domain_events` に記録する。
- 設定値は、利用者が入力した任意の文字列を含みうる。このため、ドメインイベントのアーカイブは、この2つのイベントの状態とペイロードを伏せる。
- 管理者向けの API は、`GET` と `PUT` の `/api/iori/v1/admin/plugins/:pluginId/settings` である。
- ローカルアクター本人向けの API は、`GET` と `PUT` の `/api/iori/v1/plugins/:pluginId/actor-settings` である。
- 2つの API の応答は、JSON Schema、保存済みの値、検証の問題の一覧を返す。

`ctx.settings` は、`{ instance, actor? }` の形で、検証済みの値（`default` を埋めた値）を渡す。`actor` は、アクターを特定できる ctx だけが持つ。この ctx は、認証が `actor` のルートと、`perActor: true` のタスクの ctx である。`ctx.settings` の型は、宣言したスキーマから導く。

#### 保存済みの値がスキーマに通らないとき

スキーマを変更したときと、必須の項目が未保存のときに、保存済みの値がスキーマに通らなくなる。コアは、次のとおり振る舞う。

- インスタンス設定が通らないとき、コアは、そのプラグインをインスタンスで無効として扱う。ルートは 404 を返す。`scheduled` のタスクは実行しない。この不実行は、失敗の回数に数えない。
- アクター設定が通らないとき、コアは、そのアクターについてプラグインを無効として扱う。
- 設定画面は、プラグインが止まっていることを表示する。
- 行が無いとき、コアは、空のオブジェクトをスキーマで検証する。

#### インスタンスの秘密値

- 運用者は、Worker の secret に `PLUGIN_<ID>__<NAME>` の名前で値を入れる。
- コアは、`env` からこの名前の値を読む。空文字は未設定として扱う。
- 配備後の binding の照合（`target-control-plane.mjs`）は、この形の名前で型が `secret_text` の binding を許す。同じ名前で型が `plain_text` の binding は、照合が失敗させる。
- 管理者向けの `GET /api/iori/v1/admin/plugins/:pluginId/secrets` は、各秘密値の名前、secret の名前、設定済みかどうかだけを返す。値は返さない。

#### アクターの秘密値

- 保存先は、`plugin_actor_settings` の列 `secrets`（JSON）である。コアは、秘密値の名前ごとに、AES-GCM の暗号文、IV、鍵の版を置く。
- AAD は `plugin_actor_settings:<pluginId>:<actorId>:<name>:v1` である。別のアクターや別のプラグインの暗号文を復号できないようにするためである。
- ローカルアクター本人は、`GET /api/iori/v1/plugins/:pluginId/actor-secrets` で、秘密値が設定済みかどうかを見る。設定と削除は、`PUT` と `DELETE` の `/api/iori/v1/plugins/:pluginId/actor-secrets/:name` で行う。どの API も、値を返さない。
- 値の長さの上限は 4096 文字である。
- コアは、設定と削除を、ドメインイベント `pluginActorSetting.secretSet` と `pluginActorSetting.secretDeleted` として `domain_events` に記録する。イベントには、平文も暗号文も載せない。ドメインイベントのアーカイブは、この2つのイベントの状態とペイロードを伏せる。
- 暗号鍵が未設定または不正のとき、アクターの秘密値の API は 503 を返す。`ctx.secrets.get` は、アクターの秘密値に `undefined` を返す。

### プラグインの移行ファイル

プラグインは、自分のテーブルを作る D1 の移行ファイルを持てる。プラグインは、宣言の `migrations` に、移行ファイルを置いたディレクトリを指定する。

#### 移行ファイルの名前と置き方

- `migrations` の値は、`iori.config.ts` のあるディレクトリから見た相対パス、または絶対パスの文字列である。プラグインのパッケージの置き場所を決める B19 で、パッケージ自身から見たパスにするかを見直す。
- 移行ファイルの名前は `<4桁の番号>_<小文字・数字・_>.sql` にする。
- 前処理は、指定されたディレクトリの直下だけを読む。サブディレクトリは読まない。
- 移行ファイルのディレクトリを `apps/iori/src` の外に置くと、そのディレクトリは deploy の workflow の `paths` に入らない。この場合、移行ファイルだけを変更しても、本番の deploy は起動しない。`paths` は、B19 で見直す。
- 前処理は、`<4桁の番号>_<置き換えた id>__<元の残り>.sql` の名前で、`workers/iori/.generated/plugin-migrations/` に移行ファイルを集める。`<置き換えた id>` は、`id` の `-` を `_` に置き換えたものである。`<元の残り>` は、元のファイル名から先頭の `<4桁の番号>_` を除いた部分である。
- 集めたファイルの名前は、`iori.config.ts` に書いたプラグインの並び順に依存しない。wrangler は、適用済みかどうかをファイル名で判定するためである。並び順で名前が変わると、wrangler は、適用済みの移行ファイルを別のファイルとして扱う。

#### テーブル名の接頭辞

- プラグインのテーブルと索引の名前は、接頭辞 `plugin_<id の - を _ に置き換えたもの>__` で始める。区切りは2つのアンダースコアである。プラグイン API は、この接頭辞を返す `pluginTablePrefix(id)` を提供する。
- 区切りを1つのアンダースコアにすると、名前が衝突する。id `a` のテーブル `b_x` と、id `a-b` のテーブル `x` は、どちらも `plugin_a_b_x` になる。
- `id` はハイフンを連続させない。このため、置き換えた `id` は `__` を含まず、名前の中の最初の `__` が `id` の終わりを示す。
- 本体の `plugin_installations` と `plugin_actor_settings` は `__` を含まない。このため、プラグインのテーブルと衝突しない。

#### 検査

- 前処理は、移行ファイルの SQL を文に分ける。
- 前処理は、`CREATE TABLE`、`CREATE INDEX`（`UNIQUE` を含む）、`ALTER TABLE`、`DROP TABLE`、`DROP INDEX`、`INSERT`、`UPDATE`、`DELETE` だけを許可する。トリガー、ビュー、`PRAGMA` など、それ以外の文は拒否する。
- 前処理は、次の名前がすべて接頭辞の内側にあることを検査する。
  - 文の対象の表と索引
  - `CREATE INDEX` の `ON` の表
  - `ALTER TABLE` の `RENAME TO` の新しい名前
  - `REFERENCES` の参照先
- 検査に失敗したら、`apps/iori` の build と deploy が失敗する。
- 検査の対象は、書き込み先の表だけである。`CREATE TABLE ... AS SELECT` や `INSERT ... SELECT` が本体の表を読むことは、検査では防がない。検査は安全の境界ではない。プラグインが本体の表を誤って変えることを防ぐためのものである。
- drizzle-kit が出力する移行ファイルは、検査に通らない場合がある。drizzle-kit は、表を作り直すときに `__new_<表名>` の表と `PRAGMA foreign_keys` を出力する。検査は、この2つをどちらも拒否する。drizzle-kit の出力の扱いは、プラグインのパッケージの置き場所を決める B19 で決める。
- CI は、`iori.config.ts` のプラグインの移行ファイルが検査を通ることを、テストで確かめる。

#### 適用

- 本体の drizzle-d1 と、記録テーブル `d1_migrations` は変えない。
- deploy の処理は、前処理（検査と収集）を、本体の migration より前に実行する。検査に失敗したら、deploy の処理は、本体の migration も適用せずに止まる。
- deploy の処理は、本体の migration を適用した後、`wrangler deploy` の前に、2回目の `wrangler d1 migrations apply` を実行する。2回目は、`migrations_dir` を `workers/iori/.generated/plugin-migrations/` に、`migrations_table` を `plugin_d1_migrations` にした設定で実行する。集めた移行ファイルが0件のとき、deploy の処理は2回目の apply を実行しない。
- 2回目の apply が失敗したら、deploy の処理は Worker を更新しない。本体の migration は適用済みのまま残り、前の版の Worker が動き続ける。
- ローカルの `d1:migrate:local` と `d1:migrate:remote` も、同じ順で適用する。`d1:migrate:remote` の2回目の apply は、実行して確認していない。手順書（`apps/iori/docs/operations/cloudflare-execution-guide.md`）のとおり、本番では `d1:migrate:remote` を使わない。
- workerd のテストは、本体の移行ファイルの後に、プラグインの移行ファイルを並べて適用する。

#### 却下した案

- 本体とプラグインの移行ファイルを、1つのディレクトリに並べる案。本体の deploy は、0000 で始まるファイルが1つだけという前提を要求する。テストの読み込み元も変える必要がある。本体の経路を変える範囲が広いため、選ばなかった。
- 自作の記録テーブルと `wrangler d1 execute` で適用する案。wrangler の `migrations_table` で同じことができる。記録の仕組みを自作する必要がないため、選ばなかった。

### ローカルアクターごとの有効と無効

次の4つのテーブルを定義する。最初の PR で入れたのは `plugin_actor_settings` である。2つ目の PR で `plugin_installations` の最初の列を入れた。ほかの2つのテーブルと `plugin_installations` の残りの列は後続の PR で入れ、列の型の細部もその PR で決める。

- `plugin_installations`: 主キーは `plugin_id` である。最終的には、インスタンスで有効かどうか、削除済みかどうか、インスタンス設定、導入された版、連続の失敗回数、停止の期限、無効にした理由を持つ。2つ目の PR の列は、`plugin_id`、`enabled`（boolean）、`settings`（JSON。既定は `'{}'`）、`updated_at` である。3つ目の PR で、`consecutive_failures`（整数。既定は 0。null にしない）と `suspended_until`（日時。null にできる）を足した。この2つの列を足す移行は、列を足すだけであり、既存の行のデータを変えない。削除済みと導入された版の列は、後続の PR で足す。`settings` の列は、3つ目の PR でも、コアが読み書きしない。5つ目の PR で、コアが `settings` の列を読み書きする。
- `plugin_actor_settings`: 主キーは `(plugin_id, actor_id)` である。最初の PR の列は、`plugin_id`、`actor_id`（`local_actors` の `actorId`）、`enabled`、`settings`（JSON。既定は `'{}'`）、`updated_at` である。`actor_id` に索引を張る。`settings` の列は、5つ目の PR で、コアが読み書きする。6つ目の PR で、列 `secrets`（JSON。既定は `'{}'`）を足した。`secrets` の列は、秘密値の名前ごとに、AES-GCM の暗号文、IV、鍵の版を持つ。
- `plugin_event_cursors`: 主キーは `(plugin_id, handler_name)` である。ハンドラごとに、送信済みの位置と確定した位置の2つと、送信の世代番号を持つ。2つの位置は、どちらも `(occurredAt, eventId)` の組である。
- `plugin_failures`: アーカイブ処理が読み飛ばしたイベントの範囲を記録する。B18 の分割の3つ目の PR で作った。列は、プラグイン、ハンドラ、記録の理由、読み飛ばした範囲の始まり、読み飛ばした範囲の終わり、記録した時刻である。再試行のための列は、試行回数、最後のエラー、次の試行時刻、再試行を諦めたかどうかである。コアは、再試行のための列を、イベントごとの再試行を入れる後続の変更で足す。3つ目の PR の D1 の migration は、この表を足す1本だけであり、既存の表を変えない。

規則は次のとおりである。

- `scope: 'actor'` のプラグインは、インスタンスで有効であり、かつアクターが有効にしたときだけ、そのアクターのために動く。
- アクターの有効化の既定はオフ（オプトイン）にする。この既定は、エージェントを共有の bot 1体にして各アクターがオプトインで使うという 2026-12-01 の決定とそろえる。
- 有効化と設定の変更は集約として扱い、変更を `domain_events` に記録する。最初の PR は、有効化と無効化を、ドメインイベント `pluginActorSetting.enabled` と `pluginActorSetting.disabled` として記録する。すでにその状態にあるアクターが同じ状態への変更を求めたときは、イベントを残さない。
- `plugin_installations` に行が無いプラグインを、コアは、インスタンスで有効なものとして扱う。既定は有効である。運用者が `iori.config.ts` にプラグインを書いたことを、導入の意思とみなすためである。`iori.config.ts` に書かれていないプラグイン、または登録表の検証で除外されたプラグインを、コアは、行の有無によらず、インスタンスで有効なものとして扱わない。
- 管理者は、`plugin_installations` の `enabled` を変更して、プラグインをインスタンスで有効または無効にする。コアは、この変更を集約として扱い、ドメインイベント `pluginInstallation.enabled` と `pluginInstallation.disabled` として `domain_events` に記録する。集約 ID は `pluginId` である。すでにその状態にあるプラグインが同じ状態への変更を求められたとき、コアは、行を作らず、イベントも残さない。
- インスタンスで無効にしたプラグインについて、コアは次のとおり振る舞う。
  - コアは、`/plugins/<id>/*` のすべてのルート（`public`、`actor`、`admin`）に 404 を返し、`handle` を呼ばない。コアは、認証の処理より前にこの判定を行うので、未認証のリクエストにも 401 ではなく 404 を返す。
  - コアは、`GET /api/iori/v1/plugins`（アクター向けの一覧）に、そのプラグインを出さない。
  - コアは、`PUT /api/iori/v1/plugins/:pluginId/actor-setting` に 404 を返す。
  - コアは、`plugin_actor_settings` の行を消さない。管理者が再び有効にしたとき、各アクターの選択が戻る。

#### 最初の PR の API

最初の PR は、アクターごとの有効と無効のために、次の2つの API を持つ。

- `GET /api/iori/v1/plugins`: `scope` が `actor` のプラグインの一覧と、それぞれの有効状態を返す。
- `PUT /api/iori/v1/plugins/:pluginId/actor-setting`: リクエストの body は `{ enabled: boolean }` である。指定したプラグインの有効状態を変更する。

2つの API は、既存の API と同じく、OAuth のトークンかブラウザのセッションで認証する。`GET` は `read` のスコープを要し、`PUT` は `write` のスコープを要する。コアは、次のとおり応答する。

- 未認証のリクエストに、401 を返す。
- 登録表にない `pluginId` に、404 を返す。
- `scope` が `instance` のプラグインの `pluginId` に、404 を返す。
- ローカルアクターを持たないユーザーに、422 を返す。

設定画面は、この2つの API を使って、`scope` が `actor` のプラグインの有効と無効を切り替える。

#### 管理者によるプラグインの管理

2つ目の PR は、管理者がインスタンスでのプラグインの有効と無効を切り替えるために、次の2つの API を持つ。パスは、既存の管理者向けの API（`/api/iori/v1/admin/registration` など）の命名に合わせる。

- `GET /api/iori/v1/admin/plugins`: 登録表のすべてのプラグインを `plugins`（`id`、`scope`、インスタンスで有効かどうかの `enabled`）として返す。登録表が除外したプラグインを `rejected`（`id` と、除外した理由の配列 `reasons`）として返す。
- `PUT /api/iori/v1/admin/plugins/:pluginId/installation`: リクエストの body は `{ enabled: boolean }` である。指定したプラグインのインスタンスでの有効状態を変更し、`id`、`scope`、`enabled` を返す。

2つの API は、既存の管理者向けの API と同じく、OAuth のトークンかブラウザのセッションで認証する。`GET` は `read` のスコープを要し、`PUT` は `write` のスコープを要する。コアは、次のとおり応答する。

- 未認証のリクエストに、401 を返す。
- 管理者（B01）ではないユーザーに、403 を返す。
- 登録表にない、または登録表が除外した `pluginId` に、404 を返す。
- 不正な body に、422 を返す。

設定画面は、管理者にだけ、この2つの API を使うセクションを出す。このセクションは、登録表のプラグインを並べてインスタンスでの有効と無効を切り替え、除外されたプラグインとその理由を表示する。登録表のプラグインも除外されたプラグインも0件のとき、このセクションを描画しない。

#### アクターとプラグインの削除

- 最初の PR では、アカウントの退役の既存の処理が、そのアクターの `plugin_actor_settings` の行を削除する。アクターの削除イベントの発行は、イベント発信箱の PR（B18）で入れる。
- ローカルアクターを削除したとき、コアは、そのアクターの `plugin_actor_settings` の行（暗号化した秘密値を含む）を削除し、カタログのイベントとしてアクターの削除を発行する。プラグインは、そのイベントを購読して、自分のテーブルにあるそのアクターのデータを削除する。コアは、アクターの削除のイベントを、アクターごとの有効化の判定によらず、そのイベントを購読するすべてのプラグインに届ける。プラグインは、そのアクターのデータを持っていなければ何もしない。カスケード削除を使わない理由は ADR-002 と同じである。
- 運用者がプラグインを `iori.config.ts` から外したとき、コアは、`plugin_installations` の行を削除済みにし、そのプラグインの `plugin_actor_settings` の行（暗号化した秘密値を含む）を削除する。この処理は、2つ目の PR では入れていない。後続の PR で、削除済みの列とあわせて入れる。コアは、プラグインのテーブルを自動では削除しない。テーブルの削除は戻せない操作なので、管理者が明示的に実行する。テーブルを削除する手段は、7つ目の PR でも決めておらず、B17 の後続の PR で決める。Workers の secrets にあるインスタンスの秘密値は、運用者が削除する。

### イベントの発信箱とカーソル

コアは、プラグインに公開するイベントの一覧（イベントカタログ）を、プラグイン API のパッケージで Zod のスキーマとして公開する。カタログに無い内部のイベントは、プラグインに届けない。この区別により、コアは内部のイベントを自由に変更でき、カタログのイベントだけが互換の対象になる。

カタログのイベントは、ローカルアクターに関わるものなら、関わるローカルアクターの id の一覧を持つ。配送処理は、その一覧のうち、プラグインを有効にしたアクターごとにイベントを届ける。届ける範囲は、「アクセスできるデータの範囲」の小節に従う。

いまのカタログは、アーカイブ処理が伏せ字にしないイベントだけを載せる。伏せ字にするイベントをカタログに載せるときは、コアは、プラグインにも同じ伏せ字で届ける。

1つのイベントは、主体の集約を1つだけ持つ。ほかの集約は、ID の参照か付随する情報として持ってよい。判定の基準は、そのイベントが記録する事実の主体がどの集約か、である。たとえば、受け取ったいいねのイベント（`like.receivedLikeCreated`）の主体は Like である。投稿と反応したアクターは、Like が参照する集約の付随する情報である。2026-12-05 に、ユーザーが、この原則の解釈の判断を管理役に任せ、管理役が推奨案で決めた。

- 原則の対象は、ドメインイベントとカタログのイベント（`events` 拡張点）である。ドメインイベントは、型の上で集約を1つだけ持つ。
- 既存のカタログのイベントは、この原則に合っている。コアは、既存のイベントを変えない。主体の集約以外の情報を、ID の参照を除いて1つも持たせない解釈は採らない。この解釈を採ると、`post` の中に投稿者の情報を持つ既存のイベントの形を変えることになり、既存のプラグインを壊すためである。
- `activityPub.inbox` は、原則の対象外である。`activityPub.inbox` は、受信した Activity の JSON-LD を加工せずにプラグインへ渡す拡張点であり、1通が受信した Activity 1つに対応する。
- フォローのイベントは、この原則に沿って、本人の側のイベントと受け取った側のイベントに分ける。どちらのイベントも、主体を Follow にし、相手のアクターを1人だけ付随する情報として持つ。コアは、本人の側の3つと受け取った側の4つを合わせた7つのイベントを、コアの記録を直す PR の後の PR で入れた。受け手と名前は、「イベントカタログ」の小節に書く。

`plugin_event_cursors` は、ハンドラごとに2つの位置と、送信の世代番号と、確定した位置の次のイベントの連続失敗回数と、処理中のメッセージを送った時刻を持つ。送信済みの位置は、配送処理が Queue に送ったメッセージの最後のイベントである。確定した位置は、consumer がハンドラの呼び出しに成功した最後のイベントである。送信の世代番号は、配送処理がメッセージを送るときと送信済みの位置を巻き戻すときに、1つ増やす整数である。連続失敗回数は、確定した位置が進むと 0 に戻る。処理中のメッセージを送った時刻は、配送処理がメッセージを送るときに書き、consumer がメッセージの処理を終えるときに消す。

送信済みの位置が確定した位置より先にあるハンドラは、処理中のメッセージを持つ。配送処理は、処理中のメッセージを持たず、インスタンスで有効で、停止中でないハンドラを、送信できる状態のハンドラとして扱う。

配送は次の流れで進む。

1. 毎分の枠の配送処理が、送信できる状態のハンドラごとに、そのハンドラの送信済みの位置より後で、そのハンドラが購読するイベント名のイベントを、`(occurredAt, eventId)` の順に 100 件まで読む。
2. 配送処理が、読んだイベントが1件以上あるハンドラについて、プラグイン用の Queue に、そのハンドラのメッセージを1つ入れる。読んだイベントが0件のハンドラには、配送処理はメッセージを送らない。このとき配送処理は、そのハンドラの送信済みの位置と確定した位置を、両方とも、読み取りの上端に進める。上端は、現在から 60 秒前の時刻であり、eventId は空文字である。読み取りは上端より前のイベントだけを読むので、配送処理は上端より前を読み終えている。この処理は、購読するイベントがしばらく無いハンドラで、毎分の読み取りの範囲が広がり続けることを防ぐ。世代番号は増やさない。
3. 配送処理が、メッセージを送るときに、そのハンドラの世代番号を1つ増やし、増やした世代番号をメッセージに書き込む。
4. 配送処理が、メッセージを Queue に送れたら、そのハンドラの送信済みの位置を、メッセージの最後のイベントまで進める。
5. Queue の consumer が、メッセージの世代番号をカーソルの現在の世代番号と比べる。一致したとき、consumer は、メッセージの中のイベントを順に1件ずつハンドラに渡し、1件成功するごとに確定した位置を進める。

配送処理は、処理中のメッセージを持つハンドラと、停止中のハンドラについては、読み取りをしない。このため、1つのハンドラの遅れや停止は、ほかのハンドラへの配送に影響しない。また、同じ範囲を毎分入れ直すことがなくなり、ハンドラはイベントを順に受け取る。停止が解けたハンドラは、確定した位置から読み直して追いつく。

D1 への読み取りの回数は、毎分、送信できる状態のハンドラの数と同じになる。この負荷は、後ろの「CPU 時間と D1 の負荷の上限」の表の配送の行に書く。

`occurredAt` はアプリが D1 への書き込み前に決める。このため、書き込みの順と `occurredAt` の順が入れ替わる可能性がある。この時刻の揺れに備えて、配送処理は、現在時刻から 60 秒より新しいイベントを読まない。

Queue がメッセージを再配送したとき、または同じ世代番号のメッセージを重複して届けたとき、consumer は、メッセージの処理の開始時にカーソルの確定した位置を読み、確定した位置以下のイベントを飛ばす。このため、部分的に成功したメッセージでも、処理を終えたメッセージでも、成功したイベントを再びハンドラに渡さない。consumer は、同じ世代番号のメッセージが重複して届いても、世代番号の照合だけでは重複を見分けられないので、確定した位置との比較で見分ける。確定した位置の更新は、新しい位置が現在の確定した位置より後のときだけ書き込む。このため、確定した位置は後ろに戻らない。2つの consumer が同じ世代番号のメッセージを並行して処理したときは、先に確定した位置を進めた consumer が勝つ。後の consumer は、ハンドラを呼んだ後に確定した位置を更新できず、そこで処理をやめる。このとき、後の consumer は処理中の印を外さず、送信済みの位置も戻さない。処理中の印は、先に確定した位置を進めた consumer が処理を終えたときに外す。このため、同じイベントが重複してハンドラに届くのは、最大1件である。プラグインは、この1件の重複に備えて `event.id` で重複を除く。後の consumer のハンドラが重複したイベントで失敗したときは、後の consumer は連続失敗回数を1増やすことがある。このとき、読み飛ばしの記録は、確定した位置との照合で止まる。

プラグインのイベントのメッセージは、`FEDIFY_QUEUE` を共用し、`type` が `iori-plugin-event` のメッセージとして Fedify のメッセージと見分ける。consumer は、`scheduled` と `activityPub.inbox` と同じく、Queue の再試行を使わず、成功と失敗のどちらでも必ずメッセージを ack する。

1件のイベントの失敗は、次のとおり扱う。

- consumer は、失敗したイベントで確定した位置を進めず、カーソルの連続失敗回数を1増やす。
- consumer は、そのメッセージの残りのイベントを処理しない。
- consumer は、メッセージの処理を終えるとき、成功でも失敗でも、送信済みの位置を確定した位置に合わせ、処理中のメッセージを送った時刻を消す。このため、毎分の配送処理は、次の枠で、そのハンドラのイベントを確定した位置から送り直せる。
- 同じイベントで連続 5 回失敗したとき、コアはそのイベントを飛ばして確定した位置を進め、失敗を記録する。1件のイベントがプラグインの処理全体を止めないようにするためである。
- consumer が1件のイベントを処理している途中で例外が出たときも、コアは、そのイベントの失敗として、カーソルの連続失敗回数を数え、上限の 5 回に達したときに、ハンドラの失敗と同じく、そのイベントを飛ばして確定した位置を進める。コアは、この例外を、プラグイン単位の停止の失敗回数に数えない。コアの不具合や D1 の障害で、プラグインを停止しないためである。コアは、イベントを読む段階の例外と、打ち切りを数えない。イベントを読む段階の例外は、メッセージのイベントを ID で読む処理（`readByIds`）と、メッセージ全体の投稿をまとめて引く処理（`postsResolver.resolve`）の例外である。この段階の例外では、コアは連続失敗回数を数えないので、例外が続く間、毎分の送り直しが上限なしに続く。この決定は、「後続の PR に回すもの」の consumer の例外の項目に書く。
- コアは、連続失敗でイベントを飛ばしたとき、`plugin_failures` に理由 `skippedAfterConsecutiveFailures` で、飛ばす前の確定した位置から飛ばしたイベントの位置までを記録する。コアは、この記録とカーソルの前進を1回の batch で行う。管理画面の読み飛ばしの記録は、アーカイブによる読み飛ばしと連続失敗による読み飛ばしの両方を出す。2026-12-05 に、管理役が推奨案で決めた。

consumer は、1通のメッセージの締め切りまでの残り時間が 5 秒を下回ると、次のハンドラを呼ばずに処理を終える。consumer は、この打ち切りを失敗として数えない。次の枠の配送処理が、確定した位置から送り直す。

最初の PR は、イベントの失敗を、ほかの拡張点と同じプラグインの失敗の数え方（連続の失敗での停止）とログに記録する。表 `plugin_failures` は、最初の PR では作らない。

管理者が管理画面から再実行できるようにする。この手段は、B18 の分割の4つ目の4本目の PR で入れる。

Queue の再試行で 5 回を数えない理由は、本番の `FEDIFY_QUEUE` の consumer の `max_retries` が 3 で、DLQ を共有しているためである。Queue の再試行では、同じイベントの失敗を 5 回まで数えられない。専用の Queue を作ると、新しい Cloudflare のリソース、Terraform の手作業の apply、deploy の読み戻し検査の変更が要る。

consumer が処理を終えられなかったときのために、10 分の巻き戻しを残す。処理を終えられないときとは、例外や壁時計の上限で打ち切られたときを指す。処理中のメッセージを送った時刻から 10 分を過ぎても処理中のままのときは、配送処理が送信済みの位置を確定した位置まで戻し、世代番号を1つ増やし、同じ範囲を送り直す。この規則は、Queue のメッセージが失われた場合にも、配送を再開する。

consumer は、メッセージの世代番号がカーソルの現在の世代番号と一致しないとき、そのメッセージを処理せずに成功として Queue に返す。この規則によって、巻き戻しの後に古いメッセージが再配送されても、同じハンドラのメッセージが2つ並行して動かない。

カーソルの初期値と、ハンドラの状態ごとの扱いは、次のとおりである。

- プラグインを導入したとき、またはハンドラを足したとき、コアは両方の位置を、その時点の最新のイベントに設定する。導入前のイベントは届けない。
- インスタンスで無効にしたプラグインのハンドラは、カーソルを進めない。このハンドラはカーソルの行が無いので、アーカイブ処理がカーソルを進める対象にならない。再び有効にしたとき、コアは両方の位置をその時点の最新のイベントに設定し、無効だった期間のイベントは届けない。
- 連続の失敗で停止中のプラグインのハンドラは、カーソルを保つ。このハンドラは、確定した位置が 7 日前の時刻の位置より前になれば、アーカイブ処理がカーソルを進める対象になる。停止の期限が過ぎたら、配送処理は送信済みの位置を確定した位置まで戻し、世代番号を1つ増やし、確定した位置から読み直して配送を再開する。7 日の保持期間の規則は、停止中のハンドラにも適用する。

アーカイブ処理は、7 日より古い `domain_events` の行だけを削除する。アーカイブ処理は、行を削除する前に、確定した位置が 7 日前の時刻の位置より前にあるハンドラのカーソルを、7 日前の時刻の位置へ進める。このとき、アーカイブ処理は、送信済みの位置と確定した位置の両方を進め、世代番号を1つ増やし、処理中の状態を解き、連続の失敗の回数を 0 に戻す。アーカイブ処理が世代番号を増やすので、処理中だった古いメッセージの consumer の書き込みは効かない。確定した位置が 7 日前の時刻の位置より後ろにあるハンドラの未確定の行について、アーカイブ処理は、その行を削除しない。7 日より新しいためである。アーカイブ処理は、確定した位置の最小値で削除の範囲を絞らない。

アーカイブ処理は、カーソルを進めたハンドラごとに、読み飛ばした範囲を表 `plugin_failures` に1行記録する。範囲の始まりは進める前の確定した位置で、範囲の終わりは 7 日前の時刻の位置である。アーカイブ処理は、カーソルの行をすべて対象にするので、`iori.config.ts` から外したハンドラの行も進める。配送処理は、`iori.config.ts` から外したハンドラのカーソルの行を消さない。このため、アーカイブ処理は、外したハンドラのカーソルを毎回進め、表 `plugin_failures` に毎回1行を記録する。表 `plugin_failures` には保持期間が無い。外したハンドラのカーソルの行の掃除と、表 `plugin_failures` の保持期間は、後続の変更で扱う。無効にしたプラグインのハンドラは、カーソルの行が無いので、対象にならない。アーカイブ処理は、カーソルを進める処理が失敗したとき、その回の行を削除しない。表 `plugin_failures` は、アーカイブ処理との連動を入れた、B18 の分割の3つ目の PR で作った。

B18 の3つ目の PR で、アーカイブ処理とこの連動を入れた。プラグインの処理が 7 日（`domain_events` の保持期間）より遅れたとき、プラグインは、読み飛ばした範囲のイベントを受け取れない。コアは、その範囲を `plugin_failures` に記録する。B18 の最初の PR は、アーカイブ処理とこの連動を入れなかった。この PR は、plugin-api の版を変えない。プラグインに渡す型を変えないからである。

#### イベントカタログ

コアは、カタログのイベントごとに、プラグインに渡す項目を決める。どのイベントにも、`id`、`name`、`occurredAt` を付ける。フォローのイベントを入れた PR の時点のカタログは、次の18個である。

| 名前                             | プラグインに渡す項目                             | instance のプラグインの受け手                  | actor のプラグインの受け手                                                                                                                  |
| -------------------------------- | ------------------------------------------------ | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `post.created`                   | `post`（`PluginPost`）                           | 投稿が公開か未収載のとき。アクターなし         | 投稿者のローカルアクターが有効にしているとき。DM では、宛先のローカルのアクターが有効にしていて、投稿者をブロックしていないときも           |
| `post.updated`                   | `post`（`PluginPost`）                           | 投稿が公開か未収載のとき。アクターなし         | 投稿者のローカルアクターが有効にしているとき。DM では、宛先のローカルのアクターが有効にしていて、投稿者をブロックしていないときも           |
| `post.deleted`                   | `postId`、`actorId`、`visibility`                | 削除した投稿が公開か未収載のとき。アクターなし | 削除した投稿の投稿者のローカルアクターが有効にしているとき                                                                                  |
| `like.localLikeCreated`          | `post`（`PluginPost`）                           | 届けない                                       | いいねしたローカルアクターが有効にしていて、そのアクターが投稿を見られるとき                                                                |
| `repost.repostCreated`           | `post`（`PluginPost`）                           | 届けない                                       | リポストしたアクターがローカルで、有効にしていて、投稿を見られるとき                                                                        |
| `like.localLikeDeleted`          | `postId`                                         | 届けない                                       | 取り消したローカルアクターが有効にしているとき                                                                                              |
| `repost.repostDeleted`           | `postId`                                         | 届けない                                       | 取り消したローカルアクターが有効にしているとき                                                                                              |
| `like.receivedLikeCreated`       | `post`（`PluginPost`）、`actor`（`PluginActor`） | 届けない                                       | 対象がローカルの投稿で、投稿者が有効にしていて、反応したアクターをブロックしていないとき                                                    |
| `repost.receivedRepostCreated`   | `post`（`PluginPost`）、`actor`（`PluginActor`） | 届けない                                       | 対象がローカルの投稿で、投稿者が有効にしていて、反応したアクターをブロックしていないとき                                                    |
| `like.receivedLikeDeleted`       | `postId`、`actor`（`PluginActor`）               | 届けない                                       | 対象がローカルの投稿で、投稿者が有効にしていて、取り消したアクターをブロックしていないとき                                                  |
| `repost.receivedRepostDeleted`   | `postId`、`actor`（`PluginActor`）               | 届けない                                       | 対象がローカルの投稿で、投稿者が有効にしていて、取り消したアクターをブロックしていないとき                                                  |
| `follow.localFollowRequested`    | `actor`（`PluginActor`）                         | 届けない                                       | `follow.followRequested` の follower がローカルのアクターで、有効にしているとき。`actor` は following                                       |
| `follow.receivedFollowRequested` | `actor`（`PluginActor`）                         | 届けない                                       | `follow.followRequested` の following がローカルのアクターで、有効にしていて、follower をブロックしていないとき。`actor` は follower        |
| `follow.localFollowAccepted`     | `actor`（`PluginActor`）                         | 届けない                                       | `follow.followAccepted` の following がローカルのアクターで、有効にしているとき。`actor` は follower                                        |
| `follow.receivedFollowAccepted`  | `actor`（`PluginActor`）                         | 届けない                                       | `follow.followAccepted` の follower がローカルのアクターで、有効にしていて、following をブロックしていないとき。`actor` は following        |
| `follow.receivedFollowRejected`  | `actor`（`PluginActor`）                         | 届けない                                       | `follow.followRejected` の follower がローカルのアクターで、有効にしていて、following をブロックしていないとき。`actor` は following        |
| `follow.localFollowUndone`       | `actor`（`PluginActor`）                         | 届けない                                       | `follow.undoFollowingProcessed` の follower がローカルのアクターで、有効にしているとき。`actor` は following                                |
| `follow.receivedFollowUndone`    | `actor`（`PluginActor`）                         | 届けない                                       | `follow.undoFollowingProcessed` の following がローカルのアクターで、有効にしていて、follower をブロックしていないとき。`actor` は follower |

- `post.updated` の payload。コアは、`post.updated` のイベントを配送する時点の投稿をプラグインに渡し、イベントが起きた時点の投稿は渡さない。投稿を短い間に複数回編集したとき、コアは、どの `post.updated` にも配送の時点の最新の投稿を載せて届ける。
- `post.deleted` の payload。コアは、削除のイベントの payload に、投稿者の `actorId`、`visibility`、投稿の種別（`type`）を書く。投稿の行は、削除と同じ処理で消える。このため、コアは `post.deleted` で投稿を引かず、payload の値を使う。
- 古い行とリモートの投稿。payload にこれらの項目が無い古い行と、リモートの投稿の削除を、コアは届けずに、確定した位置を進める。コアは、既存の行を書き換えない。
- 受け手の規則。`post.updated` と `post.deleted` の受け手の規則は、投稿者について、`post.created` と同じである。`scope` が `instance` のプラグインは、公開と未収載の投稿だけを、アクターなしで受け取る。`scope` が `actor` のプラグインは、投稿者のローカルアクターがそのプラグインを有効にしているときに、そのアクターの `ctx` で受け取る。DM の宛先にも届くのは、`post.created` と `post.updated` だけである。コアは、`post.deleted` を、DM の宛先に届けず、投稿者にだけ届ける。
- DM の宛先の受け手。2026-12-05 に、管理役が、`post.updated` の受け手にも宛先を含めることを、推奨案で決めた。コアは、ローカルのアクターが書いた DM、つまり `visibility` が `direct` の投稿の `post.created` と `post.updated` を、投稿者に加えて、宛先のローカルのアクターにも届ける。対象は `scope` が `actor` のプラグインだけであり、コアは、`scope` が `instance` のプラグインに DM を届けない。受け手は、DM の宛先のうち、ローカルのアクターで、そのプラグインを有効にしていて、投稿者をブロックしていないアクターである。コアは、ミュートでは止めない。宛先の一覧に投稿者が含まれていても、コアは、投稿者に1回だけ届ける。コアは、リモートの宛先に届けない。コアは、宛先を、`post.created` と `post.updated` のドメインイベントの payload の `participantActorUris` から読む。コアは、宛先の URI を配送の判定に使うだけであり、プラグインに渡さない。payload に宛先の無い古い行の DM は、コアが投稿者にだけ届ける。この配送は、「アクセスできるデータの範囲」の小節が予告していた、関わるローカルアクターごとの配送に当たる。
- いいねとリポストを instance のプラグインに届けない理由。いいねとリポストは、アクター本人の行為である。このため、コアは、`like.localLikeCreated` と `repost.repostCreated` を、本人が有効にした `scope` が `actor` のプラグインにだけ渡す。管理役は、2026-12-03 にこの扱いを了承した。
- 受け取った反応の受け手。2026-12-04 に、ユーザーが決めた。コアは、`like.receivedLikeCreated`、`like.receivedLikeDeleted`、`repost.receivedRepostCreated`、`repost.receivedRepostDeleted` を、対象の投稿の投稿者であるローカルのアクターにだけ届ける。受け手は、そのアクターが有効にした `scope` が `actor` のプラグインだけである。コアは、`scope` が `instance` のプラグインに届けない。対象は、ローカルの投稿だけである。リモートの投稿への反応では、投稿者がローカルのアクターではないので、コアは、この4つのイベントを届けない。本人への `like.localLikeCreated` などは、リモートの投稿への反応にも届く。反応したアクターは、リモートのアクターでも、このサーバーのローカルのアクターでもよい。投稿者が自分の投稿への反応を受け取るので、コアは可視性を判定しない。コアは、反応したアクターが投稿者本人のとき、この4つのイベントを投稿者に届けない。既存の通知が自分への反応を通知しないのと同じ扱いである。コアは、本人への `like.localLikeCreated` などの既存のイベントを、この場合も届ける。
- 受け手が2人になるときの配送。ローカルのアクターがローカルの投稿にした反応では、1件のドメインイベントの受け手が、反応した本人と投稿者の2人になることがある。本人には `like.localLikeCreated` などで届き、投稿者には `like.receivedLikeCreated` などで届く。ドメインイベントの行は、受け手の一覧を持たない。コアは、配送のときに、反応したアクターと投稿の投稿者から受け手を決める。このため、いいねとリポストは、関わるローカルアクターの id の一覧を持つイベントに当たらない。コアは、受け手を本人、投稿者の順に配送する。2026-12-04 に、管理役が、片方への配送が失敗したときの数え方を推奨案で決めた。後から変更できる判断である。コアは、どちらかへの配送が失敗したとき、そのイベント全体を失敗として数え、確定した位置を進めず、次の実行で両方に配送し直す。コアが本人に届けた後に残り時間が足りずに配送を打ち切ったときも、コアは、失敗として数えず、確定した位置を進めず、次の実行で両方に配送し直す。コアが連続失敗の上限でそのイベントを飛ばすときは、本人と投稿者の両方に対して飛ばす。先に成功した受け手は同じイベントをもう一度受け取ることがあるので、プラグインは `event.id` で重複を除く。この規則は、DM の宛先への配送にも当てはまる。コアは、DM の `post.created` と `post.updated` の受け手を、投稿者、宛先の順に配送する。宛先は、payload に並ぶ順である。配送の失敗、残り時間が足りない場合の打ち切り、連続失敗の上限で飛ばす場合の扱いは、上の反応の配送と同じである。
- プラグインのイベントの2系統。2026-12-04 に、ユーザーが決めた。コアは、反応のプラグインのイベントを2系統に分ける。1つ目は、本人がした反応を本人に届けるイベントであり、`like.localLikeCreated` などの既存のイベントである。2つ目は、自分の投稿が受けた反応を投稿者に届けるイベントであり、`like.receivedLikeCreated` などである。プラグインの作者は、どちらを購読するかを選べる。2系統に分ける決定は、既存のプラグインに届くイベントを変えない。
- 受け取った反応で渡す項目。作成のイベントは、`post`（`PluginPost`）と、反応したアクター `actor` を持つ。取り消しのイベントは、`postId` と `actor` を持つ。`actor` は、`actorId`、`username`、`uri`、`acct` を持つ。`actor` の形は、タイムラインの `repostedBy` と同じであり、型名は `PluginActor` である。コアは、名前を取得できていないリモートのアクターの `username` を `null` にする。
- プラグインのイベント名の読み替え。コアは、リモートのアクターのいいねを、`like.remoteLikeCreated` と `like.remoteLikeDeleted` のドメインイベントで記録する。コアは、ローカルのアクターのいいねを、`like.localLikeCreated` と `like.localLikeDeleted` のドメインイベントで記録する。コアは、リモートのアクターのリポストを、ローカルのアクターのリポストと同じ `repost.repostCreated` と `repost.repostDeleted` のドメインイベントで記録する。コアは、配送で、ドメインイベントの名前をプラグインのイベント名に読み替える。いいねでは、コアは、`like.remoteLikeCreated` と `like.localLikeCreated` の両方を `like.receivedLikeCreated` に、`like.remoteLikeDeleted` と `like.localLikeDeleted` の両方を `like.receivedLikeDeleted` に読み替える。ローカルのアクターのいいねでは、コアは、同じドメインイベントを、本人に `like.localLikeCreated` と `like.localLikeDeleted` のプラグインのイベントとしても届ける。リポストでは、コアは、反応したアクターがリモートのとき、`repost.repostCreated` を `repost.receivedRepostCreated` に、`repost.repostDeleted` を `repost.receivedRepostDeleted` に読み替える。反応したアクターがローカルのとき、コアは、`repost.repostCreated` と `repost.repostDeleted` を、本人に同じ名前のプラグインのイベントとして届け、投稿者に `repost.receivedRepostCreated` と `repost.receivedRepostDeleted` として届ける。コアは、既存の `repost.repostCreated` と `repost.repostDeleted` のプラグインのイベントに、リモートのアクターのリポストを混ぜない。理由は、既存のプラグインに届くイベントを変えると、呼び出しの意味の変更になり、互換を壊すためである。このため、いいねでは、プラグインのイベント名とドメインイベントの名前が異なり、`like.receivedLikeCreated` と `like.receivedLikeDeleted` には、それぞれ2つのドメインイベントが対応する。リポストでは、1つのドメインイベントの名前が、反応したアクターがローカルかリモートかによって、2つのプラグインのイベント名に分かれる。
- リモートのアクターの反応が届かない受信。既存のリポストの行があって、通知だけを作る受信の経路は、ドメインイベントを出さない。このため、この経路の反応は、プラグインに届かない。Misskey 形式の絵文字リアクションは、対象にしない。
- いいねとリポストで渡さない項目。コアは、本人のいいね・リポスト（`like.localLikeCreated`、`repost.repostCreated`）で、`likeId`、`repostId`、`likeActivityUri`、`announceActivityUri`、いいねまたはリポストをした本人のアクターの id を渡さない。プラグインは、本人を `ctx.actor` で知れる。受け取った反応は、「受け取った反応の受け手」の項目と「受け取った反応で渡す項目」の項目に従う。
- いいねとリポストを届けない場合。コアは、次の場合にイベントを届けず、確定した位置を進める。`repost.repostCreated` で、リモートのアクターのリポスト。`type` が local でないいいね。本人が投稿を見られないとき（DM やフォロワー限定で、本人に見えない投稿）。投稿が消えているとき。コアは、以前、リモートの投稿への本人の反応を届けなかった。理由は、リモートの投稿の `PluginPost` では、`author.username` がドメインを含まず、username が無いときは `'unknown'` になり、プラグインが別のサーバーの同名のアクターと取り違えるためだった。#1058 が、2026-12-04 の決定で、`author` に `uri` と `acct` を足し、この理由は解消した。コアは、2026-12-04 の決定で、本人のいいねとリポストを、対象がリモートの投稿のときも本人に届けるようにした。作成のイベントは、本人に見える投稿のときだけ届ける。受け取った反応のイベントは、リモートの投稿の投稿者がローカルのアクターではないので、リモートの投稿には届けない。リモートのアクターの反応は、2026-12-04 の決定で入れた。受け手と名前は、上の2つの項目に書く。コアは、リモートのアクターの作成の反応で、反応したアクターの行が見つからないときも、イベントを届けず、確定した位置を進める。反応したローカルのアクターのユーザーが見つからないときも、コアは、投稿者への受け取った反応のイベントを届けず、警告のログを出す。リモートのアクターのいいねは、`like.remoteLikeCreated` という別のドメインイベントで書かれ、`like.localLikeCreated` には混ざらない。コアが `like.localLikeCreated` の `type` を確かめるのは、壊れた行に備えるためである。リモートのアクターのリポストは、ローカルのアクターのリポストと同じ `repost.repostCreated` のドメインイベントで書かれる。このため、コアは、反応したアクターがローカルかを調べ、リモートのアクターのリポストを `repost.repostCreated` のプラグインのイベントとして届けない。コアは、リモートのアクターのリポストを、`repost.receivedRepostCreated` に読み替えて届ける。コアは、本人が投稿を見られるかどうかを、投稿の公開範囲、フォローの関係、DM の宛先で判定する。コアは、本人のいいねとリポストでは、ブロックとミュートを判定しない。理由は、次の「ブロックとミュートの扱い」に書く。コアは、反応したアクターが投稿者本人のとき、投稿者への `like.receivedLikeCreated` と `repost.receivedRepostCreated` を届けず、確定した位置を進める。この場合も、コアは、本人への `like.localLikeCreated` と `repost.repostCreated` を届ける。
- ブロックとミュートの扱い。コアは、本人が行ったいいね・リポスト（`like.localLikeCreated`、`repost.repostCreated`）と、その取り消し（`like.localLikeDeleted`、`repost.repostDeleted`）を、ブロックとミュートで止めない。本人が投稿者をブロックまたはミュートしている場合も、投稿者が本人をブロックまたはミュートしている場合も、止めない。管理役に報告し、2026-12-03 に推奨案で決めた。理由は次のとおりである。
  - 既存の画面と API が、ブロックとミュートで止める本人の行為は、引用の作成とフォローである。本人がミュートまたはブロックした相手の投稿を引用すると、Mastodon API は 422 を返す。ブロックは、フォローの拒否（`onFollow.ts`、`workerCoreUseCases.ts`）と、リモートの取得の拒否（`isBlockedActorUri.ts`）にも使う。
  - 既存の画面と API が、ブロックとミュートで表示を絞る対象は、タイムライン、スレッド、引用である。この3つは、ブロックとミュートの両方で絞る。通知はブロックだけで絞り、ミュートでは絞らない（`notFromBlockedActor.ts`）。
  - いいね・リポストを実行するかどうかの判定（`sendLike`、`sendRepost`、Mastodon API の `favourite` と `reblog`）は、ブロックとミュートを見ない。このため、本人は、ブロックやミュートの関係にある相手の投稿にも、いいね・リポストができる。
  - コアがプラグインにだけ届けないと、プラグインが持つ本人の状態（いいねの一覧など）が、画面とずれる。
  - コアが配送の時点でブロックを判定すると、本人がいいねした後にブロックしたとき、作成は届かず、取り消しだけが届く組が増える。
  - `scope` が `instance` のプラグインは、アクターなしで呼ばれる。このため、ブロックとミュートの主体になるアクターがおらず、判定は当てはまらない。
  - ブロックとミュートの主体は、どちらもローカルのユーザーである。どちらも一方向の表である。ミュートには、期限も、通知だけを止める種類も無い。
  - プラグインの inbox の配送（`activityPub.inbox`）は、投稿者をブロックしているローカルのアクターに、その投稿者の投稿を届けない。この判定は、`withPluginInboxDelivery.ts` の `withoutActorsBlockingAuthor` が行う。events の本人のいいね・リポストの経路は、ブロックを判定せずに届ける。このため、経路ごとに扱いが分かれる。扱いが違う理由は、inbox の配送が他人の投稿の受信であり、events の本人のいいね・リポストが本人の行為であることである。events の受け取った反応は、他人の行為なので、inbox の配送と同じ側に入る。
- 受け取った反応のブロックとミュートの扱い。2026-12-04 に、ユーザーが決めた。コアは、投稿者が反応したアクターをブロックしているとき、`like.receivedLikeCreated`、`like.receivedLikeDeleted`、`repost.receivedRepostCreated`、`repost.receivedRepostDeleted` を届けず、確定した位置を進める。コアは、ブロックを、反応した時点ではなく配送する時点の状態で判定する。このため、作成を届けた後に投稿者がブロックすると、プラグインは対応する取り消しを受け取らないことがある。コアは、ミュートでは止めない。ローカルのアクターの反応では、このブロックの判定は投稿者への received のイベントだけに働き、本人への既存のイベントを止めない。本人の行為と他人の行為で扱いが分かれる理由は、次のとおりである。
  - 本人のいいね・リポストは、本人の行為である。ブロックとミュートで止めると、プラグインが持つ本人の状態が画面とずれる。このため、コアは、本人の行為の決定を変えない。
  - 受け取った反応は、リモートのアクターの反応も、ローカルのアクターの反応も、他人の行為を投稿者に届けるものである。
  - 既存の通知は、同じ判定をしている。通知は、ブロックだけで絞り、ミュートでは絞らない（`notFromBlockedActor.ts`）。
  - 他人の行為を受け手に届ける点で、プラグインの inbox の配送と同じ扱いになる。inbox の配送は、投稿者をブロックしているローカルのアクターに、その投稿者の投稿を届けない。
- DM の宛先のブロックとミュートの扱い。コアは、DM の `post.created` と `post.updated` を、宛先のローカルのアクターが投稿者をブロックしているとき、その宛先に届けない。コアは、ミュートでは止めない。ブロックの判定は、宛先への配送だけに働き、投稿者への配送を止めない。DM の宛先への配送は、他人の投稿を受け手に届けるので、受け取った反応と同じく、ブロックで止め、ミュートで止めない。
- いいねとリポストの投稿の引き方。この2つのイベントの aggregateId は、投稿の id ではない。このため、配送処理は、payload の `postId` から投稿を引く。
- 取り消しの payload の拡張。コアは、`like.localLikeDeleted` と `repost.repostDeleted` の payload に、削除するいいねまたはリポストの `actorId` と `postId` を書く。コアは、既存の行を書き換えず、migration も入れない。これらの項目が無い古い行を、コアは届けずに、確定した位置を進める。
- リモートのアクターの取り消しの payload。`like.remoteLikeDeleted` の payload の `actorId` と `postId` は、#1061 で足した。#1061 より前に書かれた行は、この2項目を持たない。コアは、その行を届けず、確定した位置を進める。
- 取り消しで渡す項目と渡さない項目。コアは、本人の取り消し（`like.localLikeDeleted`、`repost.repostDeleted`）で、`id`、`name`、`occurredAt`、`postId` だけを渡す。`postId` は、作成のイベントで渡す `post` の id と同じ値である。コアは、投稿の本文、`likeId`、`repostId`、`actorId` を渡さない。プラグインは、本人を `ctx.actor` で知れる。受け取った反応の取り消しは、「受け取った反応の受け手」の項目と「受け取った反応で渡す項目」の項目に従う。
- 取り消しの受け手。本人の取り消し（`like.localLikeDeleted`、`repost.repostDeleted`）では、取り消した本人がローカルのアクターで、そのアクターが `scope` が `actor` のプラグインを有効にしていて、対象の投稿が残っているとき、コアは、その本人にだけ届ける。対象の投稿は、ローカルの投稿でも、リモートの投稿でもよい。コアは、`scope` が `instance` のプラグインに届けない。コアは、対応する作成のイベントを届けたかどうかを確認しない。このため、プラグインは、作成のイベントを受け取っていない投稿の取り消しを受け取ることがある。たとえば、アクターがいいねの後にプラグインを有効にしたときと、コアが作成のイベントを連続5回の失敗で飛ばしたときである。受け取った反応の取り消しは、「受け取った反応の受け手」の項目と「受け取った反応の取り消しの受け手」の項目に従う。
- 受け取った反応の取り消しの受け手。受け手は、対象の投稿の投稿者であるローカルのアクターで、そのアクターが `scope` が `actor` のプラグインを有効にしているときだけである。コアは、本人の取り消しと同じく、対応する作成のイベントを届けたかどうかを確認しない。コアは、リモートのアクターのリポストの取り消しでも `repost.repostDeleted` を書く。コアは、`repost.repostDeleted` のプラグインのイベントとしては、この取り消しを届けず、`repost.receivedRepostDeleted` に読み替えて届ける。ローカルのアクターのリポストの取り消しでは、コアは、取り消した本人に `repost.repostDeleted` で届け、投稿者に `repost.receivedRepostDeleted` で届ける。コアは、いいねの取り消しを、`like.remoteLikeDeleted` と `like.localLikeDeleted` の両方のドメインイベントから `like.receivedLikeDeleted` に読み替えて届ける。
- フォローのイベントと、ドメインイベントとの対応。コアは、フォローのドメインイベントを、次の7つのプラグインのイベントに読み替えて届ける。どのイベントも、`ctx.actor` が受け手のローカルのアクターであり、payload は、相手のアクター `actor` を1人だけ持つ。イベントの主体は Follow であり、相手のアクターは付随する情報である。プラグインは、受け手本人を `ctx.actor` で知れる。
  - `follow.localFollowRequested`。`follow.followRequested` の follower がローカルのアクターのとき、follower に届ける。相手は following である。
  - `follow.receivedFollowRequested`。`follow.followRequested` の following がローカルのアクターのとき、following に届ける。相手は follower である。
  - `follow.localFollowAccepted`。`follow.followAccepted` の following がローカルのアクターのとき、following に届ける。相手は follower である。
  - `follow.receivedFollowAccepted`。`follow.followAccepted` の follower がローカルのアクターのとき、follower に届ける。相手は following である。
  - `follow.receivedFollowRejected`。`follow.followRejected` の follower がローカルのアクターのとき、follower に届ける。相手は following である。
  - `follow.localFollowUndone`。`follow.undoFollowingProcessed` の follower がローカルのアクターのとき、follower に届ける。相手は following である。
  - `follow.receivedFollowUndone`。`follow.undoFollowingProcessed` の following がローカルのアクターのとき、following に届ける。相手は follower である。
- フォローのイベントの受け手。コアは、`scope` が `actor` のプラグインにだけ、そのアクターがプラグインを有効にしているときに届ける。コアは、`scope` が `instance` のプラグインに届けない。follower と following の両方がローカルのアクターのとき、1件のドメインイベントの受け手は2人になる。このとき、コアは、本人の側のイベント、受け取った側のイベントの順に、両方へ届ける。
- フォローする側とフォローされる側が同じアクターのとき、コアは、本人の側のイベントだけを届け、受け取った側のイベントを届けない。いまのコアは、フォローの依頼の処理が、ローカルのアクターの自分自身へのフォローを拒否する。リモートからのフォローでは、follower がリモートのアクターなので、この場面は起きない。コアは、防御としてこの規則を置く。この扱いは、反応で、反応したアクターが投稿者本人のとき、投稿者への受け取った反応のイベントを届けず、本人への既存のイベントを届ける規則と同じである。2026-12-05 に、管理役が推奨案で決めた。
- フォローのイベントのブロックの扱い。コアは、受け取った側の4つのイベント（`follow.receivedFollowRequested`、`follow.receivedFollowAccepted`、`follow.receivedFollowRejected`、`follow.receivedFollowUndone`）を、受け手が相手のアクターをブロックしているとき届けず、確定した位置を進める。コアは、ブロックを配送する時点の状態で判定し、ミュートでは止めない。この扱いは、受け取った反応と同じである。本人の側の3つのイベントは、ブロックで止めない。この扱いも、本人の反応と同じである。
- フォローのイベントを届けない場合。コアは、次の場合にイベントを届けず、確定した位置を進める。1つ目は、ブロックによるフォローの解除（`follow.followRemovedByBlock`）である。コアは、これを解除のイベントとして届けない。2つ目は、2026-12-04T17:23:49Z より前のフォローのドメインイベントである。この時刻は、#1071 の配備（run 47386365182）のステップ「Migrate D1 and deploy Worker」の完了時刻である。それより前の行は、ブロックによる解除と本人の解除の区別が無く、受けたフォローの依頼の記録も無い。また、本人の側の拒否のイベント（`follow.localFollowRejected`）は、ローカルのアクターがフォローの依頼を拒否する機能（手動承認）が無いので、カタログに無い。コアは、この機能ができたときに足す。さらに、コアは、ドメインイベントの payload を読めないときも、イベントを届けず、確定した位置を進める。相手のアクターの行が見つからないときも、コアは、イベントを届けず、確定した位置を進める。相手がローカルのアクターで、そのユーザーが見つからないときも、コアは、イベントを届けず、確定した位置を進める。
- 取り消しを届けない場合。コアは、次の場合にイベントを届けず、確定した位置を進める。`like.localLikeDeleted` と `repost.repostDeleted` のプラグインのイベントとしての、リモートのアクターの取り消し。項目の無い古い行。壊れた payload。投稿が消えているとき。コアは、投稿の削除を `post.deleted` で投稿者に届ける。リモートのアクターの取り消しで、反応したアクターの行が見つからないとき。取り消したアクターが投稿者本人のときの、投稿者への `like.receivedLikeDeleted` と `repost.receivedRepostDeleted`。コアは、この場合も、本人への `like.localLikeDeleted` と `repost.repostDeleted` を届ける。
- 取り消しで可視性を判定しない理由。コアは、取り消しに投稿の本文を渡さない。このため、コアは、本人が投稿を見られるかを判定しない。
- `delete-blocked-domain-posts.mjs` の扱い。このスクリプトは、取り消しの payload を SQL で、actorId と postId の無い古い形のまま書く。コアは、この payload の取り消しを届けずに、確定した位置を進める。スクリプトは投稿を消すので、投稿が残っているという、取り消しを届ける条件も満たさない。したがって害は無い。`post.deleted` のときと同じ扱いである。
- ハンドラの型の補助関数。1つの `definePlugin` に複数のハンドラを並べると、`event` の型は、全ハンドラの `events` の名前の和になる。`defineEventHandler` でハンドラを作ると、`event` の型は、そのハンドラの `events` の名前に絞られる。`defineEventHandler` は、settings と secrets の型を `definePlugin` の宣言から導かない。`ctx` に型が要るとき、プラグインの作者は型引数を書く。`handle` は、メソッドの形で宣言する。補助関数で作った、`events` の違うハンドラを、同じ配列に並べられるようにするためである。
- 渡さない項目。コアは、ドメインイベントの JSON をプラグインにそのまま渡さず、カタログごとに決めた項目だけを写す。コアは、内部のユーザーの ID、投稿の元のテキスト、宛先の URI、内部の id を渡さない。コアは、DM の宛先の URI を、配送の受け手を判定するために使うだけである。
- カタログに載せる名前。いまのカタログは、アーカイブ処理が伏せ字にしないイベントだけを載せる。伏せ字にするイベントをカタログに載せるときは、コアは、プラグインにも同じ伏せ字で届ける。

### 持続可能性の方針

#### 版の付け方

プラグイン API のパッケージは semver に従う。主版が 1 以降のとき、互換を壊す変更は主版を上げる。主版が 0 の間の規則は、後ろの段落に書く。コアは、最新の主版の API だけを実装する。プラグイン API のパッケージは、1つ前の主版のプラグインの宣言と `ctx` を最新の主版に変換する適合層を同梱する。ビルドは、1つ前の主版を宣言したプラグインを、適合層を通して登録する。1つ前の主版は、新しい主版のリリースから少なくとも 12 か月受け付ける。

互換を壊す変更は、次のものである。

- 公開している型と関数の削除と名前の変更
- `ctx` の窓口の削除と引数の変更
- カタログのイベントのスキーマにおける、項目の削除と型の変更。プラグインが受け取る型に項目を足す変更は、互換を壊す変更に含めない
- 拡張点の呼び出しの時機と回数の意味の変更

主版が 1 以降のとき、任意の項目の追加と、プラグインが受け取る型への項目の追加と、新しい拡張点と窓口の追加は、副版で行う。

主版が 0 の間は、主版が 1 以降の規則の代わりに、次の規則を使う。

- 互換を壊す変更で、副版を上げる。
- 拡張点や窓口の追加など、互換を保つ変更で、修正版を上げる。
- プラグインが受け取る型（`PluginPost` などのイベントや `ctx.core` の戻り値）に項目を足す変更は、互換を保つ変更として、修正版を上げる。項目を消す変更と、既存の項目の型や値の意味を変える変更は、互換を壊す変更として扱う。プラグインの作者は、知らない項目を受け取っても動くように書く。プラグインの作者がテストで受け取る型の値を自分で組み立てるとき、項目の追加によって、そのコードが型検査に失敗することがある。
- `activityPub.inbox` の `types` に指定できる種類を足す変更は、拡張点への追加にあたる。この変更は、修正版を上げる。プラグインは、宣言した `types` の種類だけを受け取る。このため、既存のプラグインが宣言していない種類の Activity は、そのプラグインに届かない。この変更で、既存のプラグインに届くものは増えない。
- `^0.1.0` は、0.1.0 以上 0.2.0 未満の版に一致する。このため、`^0.1.0` を宣言したプラグインは、拡張点を足した 0.1.x の本体でも動く。
- 前主版を 12 か月受け付ける規則は、主版が 1 以降のときに適用する。主版が 0 の間は、本体は1つの副版だけを受け付ける。
- 主版が 0 の間に、この ADR があらかじめ予告していたイベントの範囲の拡大は、修正版で出す。既存のプラグインに届くイベントが増える変更は、拡張点の呼び出しの時機と回数の意味の変更に当たり、本来は互換を壊す変更である。ユーザーは、2026-12-04 に、この ADR が予告していた範囲の拡大に限り、例外として修正版で出すと決めた。理由は、プラグインの作者が、拡大を ADR で事前に知れるためである。この例外の最初の適用は、リモートの投稿への本人の反応を、本人に届ける変更である。この ADR は、この反応を `author` の表し方が決まるまで届けず、B18 の後続の変更で扱うと書いていた。経緯は「B18 の分割」の節に書いた。plugin-api の版は、0.1.15 から 0.1.16 に上がる。この例外の2つ目の適用は、DM の宛先のローカルのアクターに、DM の `post.created` と `post.updated` を届ける変更である。この変更は、既存のプラグインに届くイベントを増やすので、本来は互換を壊す変更である。ただし、この ADR は、DM のように2人以上のローカルアクターに関わるイベントを、関わるローカルアクターごとに届けると予告していた。この変更は、その予告の範囲の拡大に当たる。2026-12-05 に、管理役が、この変更を修正版で出すと、推奨案で決めた。もう1つの理由は、plugin-api を npm に公開しておらず、後から版を付け直せることである。plugin-api の版は、0.1.16 から 0.1.17 に上がる。この ADR が予告していない範囲の拡大は、上の規則のとおり、互換を壊す変更として扱い、副版を上げる。

主版を 1 にした後は、上の 0 の間の規則をやめ、互換を壊す変更で主版を上げ、追加で副版を上げる規則に従う。

イベントのスキーマは版を持つ。カタログのイベントの互換を壊すときは、新しい版のイベントを足し、非推奨の期間は古い版と新しい版の両方を届ける。

#### 外部ライブラリの型の扱い

プラグイン API のパッケージは、Zod と Drizzle を peerDependencies にする。プラグイン API の公開する型が Zod と Drizzle の型を含むため、Zod か Drizzle の主版を上げる変更は、プラグイン API の主版を上げる変更として扱う。

`activityPub.inbox` には Fedify の型を渡さず、受信した Activity の JSON-LD を、型 `PluginInboxActivity`（`Readonly<Record<string, unknown>>`）として渡す。Fedify の型をプラグイン API から外すためである。

#### 非推奨の期間

非推奨にした API には、型に `@deprecated` を付け、実行時にプラグイン id 付きの警告を記録し、変更履歴に書く。非推奨にした API は、次の主版まで残し、少なくとも 6 か月は残す。

#### 互換の検査

プラグイン API のパッケージは、契約テストの道具として、偽の `ctx` とカタログのイベントの生成器を提供する。同梱プラグインは、本体の CI で workerd のテストを動かし、読み込みと拡張点の呼び出しを検査する。

#### プラグインの失敗が本体を止めない仕組み

最初の PR の `routes` は、失敗したリクエストだけを 500 にする。3つ目の PR は、`scheduled` を Queue のメッセージとして別の呼び出しで動かす分離と、連続の失敗によるプラグインの停止を入れた。8つ目の PR は、`activityPub.inbox` を同じ方式で分離した。イベントのハンドラの分離は、後続の PR で入れる。

- コアの投稿処理などの書き込みの経路は、プラグインを同期で呼ばない。コアはドメインイベントを書くだけであり、プラグインはイベントを非同期に受け取る。
- 同期で呼ぶ拡張点は、ダイジェストの各段、エージェントのツールとモデル、ルートだけである。コアは、これらを呼ぶごとに例外を捕まえ、時間の上限を付け、失敗時に拡張点の表に書いた既定の振る舞いへ切り替える。
- プラグインのイベントのハンドラ、`activityPub.inbox`、`scheduled` は、`perActor` の値によらず、Queue のメッセージとして別の呼び出しで動かす。`activityPub.inbox` は、種類ごとのコアの listener が例外なく終わった後に、コアがメッセージを積む。この listener は、HTTP の応答を返した後に、Queue の consumer の中で動く。Workers の CPU 時間の上限は呼び出しごとに数えられる。このため、1つのプラグインが CPU 時間を使い切っても、コアの cron のタスクとほかのプラグインは止まらない。
- 連続して 10 回失敗したプラグインは、1 時間停止する。コアは、停止と再開を記録し、管理画面に表示する。コアは、再開のドメインイベントを、B18 の分割の4つ目の3本目の PR で足した。期限が過ぎて自然に再開したとき、コアは、このイベントを書かない。管理者が停止を手動で解除したとき、コアは、このイベントを書く。イベントの名前は `pluginInstallation.resumed` である。payload は、`pluginId`、解除した管理者の `resumedBy`、解除した時刻の `resumedAt`、解除する前の停止の期限の `previousSuspendedUntil` を持つ。管理者は、`POST /api/iori/v1/admin/plugins/:pluginId/installation/resume` を呼んで、停止を解除する。コアは、停止中でないプラグインへのこの呼び出しを 409 で拒否する。3つ目の PR の数え方は、後ろの小節「`scheduled` の Queue と失敗の数え方」に書く。
- プラグインは本体と同じ isolate で動くので、同期の無限ループのような失敗は完全には隔離できない。この限界があるため、信頼できるプラグインだけを入れる前提とする。

#### `scheduled` の Queue と失敗の数え方

3つ目の PR は、`scheduled` のために新しい Queue を作らない。コアは、Fedify の配送と Bluesky の同期が使っている既存の Queue（`FEDIFY_QUEUE`）を使い回し、メッセージの `type`（`iori-plugin-scheduled`）で Fedify のメッセージと見分ける。Bluesky の同期（`type` は `iori-bluesky-sync`）が同じ方式を使っている。

Queue を使い回す理由は、新しい Queue を足すと、Terraform の apply が保護 workflow の外の手作業になり、deploy-worker の読み戻しの検査が Queue 1本の前提で書かれているためである。B18 の最初の PR でも、同じ理由で `FEDIFY_QUEUE` を共用して始める。専用の Queue は、共用で足りないと分かったときに、承認を得て、別の PR で入れる。そのときに、この判断を見直す。

最初から専用の Queue を作る案は、再試行の回数と順番をプラグインのメッセージだけで管理でき、Fedify の配送の遅れがプラグインに及ばない利点を持つ。この案は、新しい Cloudflare のリソースと、Terraform の手作業の apply と、deploy の読み戻し検査の変更を、共用で足りるかが分からない段階で先に払う費用が大きいので、採らない。

使い回した結果として、次の3点が決まる。

- consumer は、成功と失敗のどちらでも必ずメッセージを ack し、Queue の再試行を使わない。再試行の代わりに、次の枠の配送が新しいメッセージを送る。イベントのメッセージも同じである。
- `scheduled` のメッセージは、Fedify の配送と同じ Queue で順番を共有する。Fedify の配送が詰まると、`scheduled` のメッセージも遅れる。遅れたメッセージは、後ろの「古いメッセージの扱い」の規則で捨てる。
- 既存の consumer は `batch_size` が 1 なので、1回の呼び出しは1メッセージだけを処理する。この設定は、「CPU 時間と D1 の負荷の上限」の表の `max_batch_size` の規則と同じ結果になる。

配送（Queue への送信）は、既存の cron の枠で動くコアのタスクが行う。`* * * * *` の枠が `everyMinute` のタスクを、`0 0,3,6,9,12,15,18,21 * * *` の枠が `every3Hours` のタスクを配送する。この2つの枠では、cron 式は増えない。4つ目の PR は、毎時の cron 式 `0 * * * *` を足す。この cron の配送処理は、`hourly` のタスクと、1時間前の現地の時から現在の現地の時までの間に `hour` をまたいだ `daily` のタスクを Queue に送る。配送処理は、次の規則に従う。

- 配送処理は、登録表にあり、インスタンスで有効で、停止中でないプラグインだけを配送する。停止中とは、`suspended_until` が現在時刻より後であることを指す。
- `perActor: false` のタスクは、1通のメッセージを送る。`perActor: true` のタスクは、そのプラグインを有効にしたローカルアクターごとに1通のメッセージを送る。
- メッセージの形は `{ type: 'iori-plugin-scheduled', pluginId, taskName, actorId?, scheduledTime }` である。`actorId` は `perActor: true` のメッセージだけが持つ。
- 配送処理は、メッセージを 100 件ずつ `sendBatch` で送る。

処理（consumer）は、メッセージごとに次の順で進む。

1. consumer は、`type` で `scheduled` のメッセージを抜き取り、Fedify の処理へ渡さない。
2. consumer は、プラグインの登録表、インスタンスでの有効状態、停止中ではないこと、`perActor` のタスクではアクターの有効化をもう一度確かめる。1つでも満たさないとき、consumer は、プラグインを呼ばずに ack する。配送から処理までの間に、管理者が無効にした場合と、停止した場合に備えるためである。
3. consumer は、`run` を壁時計 30 秒の上限つきで呼ぶ。`ctx.actor` のユーザー名は、既存のアクターとユーザーの resolver で引く。
4. consumer は、`run` が例外を投げたとき、または 30 秒を過ぎたときを、失敗として数える。

古いメッセージの扱い: consumer は、`scheduledTime` から次の時間を超えたメッセージを、処理せずに捨てて ack する。`everyMinute` は 60 秒、`hourly` は 30 分、`every3Hours` は 1 時間、`daily` は 60 分である。Queue が詰まって遅れたメッセージが、次の枠のメッセージと重なって動くことを防ぐためである。

失敗の数え方は次のとおりである。

- コアは、失敗をプラグインの単位で数える。同じプラグインのタスクとアクターの失敗は、1つのカウンタ（`plugin_installations` の `consecutive_failures`）に足す。
- コアは、成功したときにカウンタを 0 に戻す。失敗したときに 1 増やす。
- カウンタが 10 に達したとき、コアは、`suspended_until` を現在から 1 時間後にし、カウンタを 0 に戻し、ドメインイベント `pluginInstallation.suspended` を `domain_events` に記録する。イベントの payload は、`suspendedUntil` と、最後のエラーの要約を持つ。要約は 300 文字までに切る。
- コアは、`run` が時間切れになった後も、プラグインの処理を止められない。このため、コアが時間切れを失敗として数えた後も、プラグインの副作用が続きうる。`ctx` に `AbortSignal` を渡す変更は、後続の PR で検討する。
- コアは、`consecutive_failures` が 10 以上の行だけを条件つきで更新し、更新できたときだけ停止のイベントを記録する。並行に処理した2件の失敗が 10 をまたいでも、停止のイベントは1件になる。
- コアは、失敗のたびのカウンタの更新をドメインイベントにしない。カウンタは運用の状態であり、コアは `plugin_installations` の行を直接更新する。記録するのは停止だけである。
- `plugin_installations` に行が無いプラグインが失敗したとき、コアは、`enabled` が真の行を作ってから数える。コアは、既存の行の `enabled` と `settings` を上書きしない。
- 停止の期限が過ぎたプラグインは、次の枠の配送から再び配送される。コアは、期限が過ぎた後も、`suspended_until` の古い値を消さない。管理者向けの一覧 API は、期限が現在時刻より後のときだけ、`suspendedUntil` を返す。
- コアは、失敗をプラグイン id とタスク名を付けてログに出す。

管理者向けの一覧 API（`GET /api/iori/v1/admin/plugins`）は、各プラグインの `consecutiveFailures`（整数）と `suspendedUntil`（ISO 8601 の文字列。停止中でなければ null）を返す。設定画面の管理者向けのセクションは、停止中のプラグインに停止の期限を表示する。

#### `activityPub.inbox` の呼び出し

8つ目の PR は、`activityPub.inbox` を、`scheduled` と同じ Queue と同じ失敗の規則で動かす。

宣言の規則は次のとおりである。

- `extensions.activityPub.inbox` は、`{ name, types, observe(activity, ctx) }` の配列である。
- `types` は、`'Create'`、`'Update'`、`'Follow'`、`'Accept'`、`'Reject'`、`'Undo'`、`'Like'`、`'EmojiReact'`、`'Announce'`、`'Delete'` の10種類から選ぶ。1個以上を書き、重複させない。`'Block'` は選べない。
- コアは、Update を object の種類で絞らない。object がどの種類でも、Update の受け手の規則は Create と同じである。
- `ctx.activityType` の型は、`definePlugin` が、1つのプラグインの inbox のハンドラ全体の `types` から、1つの型として推論する。この方式は、`events` の `TEventName` と同じである。`definePlugin` の中にハンドラを直接書いたプラグインでは、Create のハンドラだけを持つ限り、`ctx.activityType` の型が `'Create'` のままである。型引数を書かない `PluginInboxContext` と `PluginInboxHandler` では、`activityType` の型が、指定できる10種類すべての union に広がる。このため、ハンドラを `PluginInboxHandler` 型の変数として別に定義したプラグインでは、`ctx.activityType` の型が広がる。同じプラグインに Create のハンドラと Update のハンドラを置いたときは、どちらのハンドラの `ctx.activityType` も `'Create' | 'Update'` になる。
- `name` は、`scheduled` の `name` と同じ規則に従う。同じプラグインの中で、`name` を重複させない。
- `activity` の型名は `PluginInboxActivity` である。受信した Activity の JSON-LD（Fedify の `toJsonLd()` の結果）を、`Readonly<Record<string, unknown>>` として渡す。
- `ctx` は、`plugin`、`actor?`、`settings`、`secrets`、`log`、`activityType`、`receivedAt` を持つ。

呼ぶ時機は次のとおりである。

- Fedify は Queue を持つ。このため、コアの listener は、HTTP の応答（202）を返した後に、Queue の consumer の中で呼ばれる。
- コアは、種類ごとのコアの listener が例外なく終わった後に、プラグイン用のメッセージ（`type` は `iori-plugin-inbox`）を `FEDIFY_QUEUE` に積む。プラグインは、そのメッセージを処理する別の呼び出しで動く。
- コアの listener が例外を投げたとき、コアはメッセージを積まない。
- コアの listener が投稿を保存せずに終わった Create も、コアはプラグインに渡す。例は、フォローしていない投稿者の Create と、object が Note でない Create である。
- Update も同じである。コアの Update の listener は、Note、Article、Question 以外の object（アクターの更新など）を処理せずに終わる。コアは、listener が例外を投げずに終わった Update を、プラグインに渡す。
- コアの Update の listener は、actor が無い Update、actor が object の `attributedTo` と違う Update、actor と object の origin が違う Update を、例外を投げずに無視して終わる。コアは、listener が無視したこれらの Update も、プラグインに渡す。このため、プラグインは、object の作者と Activity の actor が一致するかを、プラグイン自身で確認する。コアの Create の listener も、同様の Create を例外を投げずに無視し、コアは、その Create もプラグインに渡す。
- Create と Update 以外の種類も、コアの listener が例外なく終わった後に、コアがメッセージを積む。EmojiReact は、これまで汎用の Activity の listener で処理していた。コアは、EmojiReact 専用の登録を足し、同じ listener を包んだ。コアの EmojiReact の処理は変わらない。Misskey 形式の絵文字付きの Like は、種類 Like として届く。
- メッセージを積む処理が失敗しても、コアはログに出すだけにする。この失敗は、コアの受信処理の結果に影響しない。

渡す相手は次のとおりである。

- コアは、Create と Update の公開範囲を、コアの受信処理と同じ方法で求める。object に宛先があれば object の宛先から求め、object に宛先が無ければ Activity の宛先から求める。
- `scope: 'instance'` のプラグインには、コアが匿名の閲覧者に見せる公開範囲の Create と Update だけを、アクターなしで1通渡す。判定は、コアの `Visibility.isVisibleToAnonymous` と同じである。この判定は public と unlisted を真とするので、インスタンスのプラグインには public と unlisted の Create と Update を渡し、private と direct の Create と Update は渡さない。
- `scope: 'actor'` のプラグインには、次のローカルアクターごとに1通渡す。
  - 宛先（公開範囲を求めたのと同じ object か Activity の `to`、`cc`、`bto`、`bcc`、`audience`）に含まれるローカルアクター。
  - 公開範囲が public、unlisted、private のとき、投稿者をフォローしているローカルアクター。公開範囲が direct のとき、コアはフォロワーには渡さない。投稿者のフォロワーのコレクションの ID が取れないときも、コアはフォロワーには渡さない。
  - 上の2つのうち、そのプラグインを有効にし、投稿者をブロックしていないアクターだけに渡す。
- インスタンスで無効なプラグインと、停止中のプラグインには、渡さない。
- この規則は、小節「アクセスできるデータの範囲」に書いたイベントの公開範囲の規則と同じ考え方に立つ。
- インスタンスのドメインブロックの対象は、HTTP の受信の段階で拒否される。このため、プラグインにも届かない。

上限と失敗は次のとおりである。

- Activity の JSON が UTF-8 で 100,000 バイトを超えたとき、コアは警告を出し、配送しない。Queue の1メッセージの上限 128KB に収めるためである。
- `sendBatch` の1回の合計は 256KB までである。このため、コアは、メッセージを 100 件ずつ、かつ JSON の合計が 200,000 バイトを超えないように分けて積む。
- コアの listener の後に行う配送の処理は、10 秒で打ち切る。10 秒を超えたとき、コアは警告を出し、配送を諦める。
- consumer は、受信から1時間より古いメッセージを、処理せずに捨てて ack する。
- 1メッセージの壁時計の上限は、`scheduled` と同じ 30 秒である。
- 例外と時間切れは、プラグインの失敗として数える。連続の失敗で停止する規則は、`scheduled` と同じである。
- consumer は、Queue の再試行を使わず、必ずメッセージを ack する。
- `activityPub.inbox` の配送は、カーソルを持たない。コアは、プラグインが停止中または無効の間に届いた Activity を、プラグインに渡さず捨てる。
- B18 の分割の4つ目の巻き戻しと再配送は、`activityPub.inbox` を対象にしない。`activityPub.inbox` の配送にはカーソルが無く、戻す位置が無いためである。
- `activityPub.inbox` の停止は、プラグイン単位の停止である。管理者は、B18 の分割の4つ目の3本目の PR の操作で、この停止を解除できる。
- 冪等性は、Fedify の冪等キー（origin と `activity.id`）に任せる。コアは、メッセージに重複を弾く仕組みを足さない。プラグインは、ハンドラを冪等に書く。

Create と Update 以外の種類の受け手の決め方は、次のとおりである。この決め方は、B18 の分割の5つ目の2本目の PR で入れた。Delete の決め方は、3本目の PR で入れた。

- コアの listener は、不正な Activity や処理しない Activity でも、例外を投げずに終わる。このため、コアは、受け手を求めるときに、送り主と対象の一致を自分で検査する。
- コアは、Create と Update 以外の種類では、受け手を、コアの listener を実行する前に求めて保持する。コアは、listener が例外なく終わった後に、保持した受け手にメッセージを積む。理由は、コアの listener が、Reject を受けたときにフォローの行を消すので、listener の後ではフォローの行を引けないためである。
- コアは、ブロック、有効化、停止、`scope: 'instance'` の判定を、listener の後に行う。
- その種類を宣言したハンドラが1つも無いとき、コアは、listener の前の受け手の解決を行わない。
- 受け手の解決は、listener の前に、打ち切り時間（10 秒）まで時間を使いうる。この時間だけ、コアの受信の処理が遅れうる。
- Follow の受け手は、Activity の object がローカルのアクターのとき、そのアクター1人である。
- Accept と Reject の受け手は、コアが object の Follow を取得し、次の条件をすべて満たすとき、その Follow の actor であるローカルのアクター1人である。
  - その Follow の actor が、ローカルのアクターである。
  - その Follow の object が、Accept または Reject の actor と一致する。
  - そのローカルのアクターから、Accept または Reject の actor へのフォローが、コアに記録されている。
- Accept と Reject の object が URI だけで、その URI が自サーバーのものであるとき、コアは、取得せずに、受け手なしとする。自サーバーの Follow には取得できる文書が無く、取得が自分自身へのリクエストになるためである。このため、URI だけの Accept と Reject は、プラグインに届かない。
- Undo の受け手は、コアが object を取得して決める。object の actor が Undo の actor と一致しないとき、受け手はいない。
  - object が Follow のとき、その Follow の object がローカルのアクターなら、そのアクター1人である。
  - object が Like、EmojiReact、Announce のとき、その対象の投稿がローカルの投稿なら、その投稿者1人である。
  - object が Block のときと、それ以外のとき、受け手はいない。
- Like、EmojiReact、Announce の受け手は、object の投稿がローカルの投稿のとき、その投稿者1人である。リモートの投稿のときと、投稿が存在しないときは、受け手はいない。
- 受け手の解決が失敗したとき、または打ち切り時間（10 秒）を超えたとき、コアは警告のログを出し、受け手なしとして扱い、メッセージを積まない。object の取得の失敗は、この失敗に含む。コアは、この失敗を listener に伝えず、listener を実行する。
- 受け手が `scope: 'actor'` のプラグインを有効にしていること、受け手が Activity の actor をブロックしていないこと、無効なプラグインと停止中のプラグインに渡さないことは、Create と同じである。サイズの上限、配送の処理の打ち切り、古さの上限、コアの listener が例外なく終わった後にだけ積む規則も、Create と同じである。
- `scope: 'instance'` のプラグインには、Create と Update 以外の種類では、コアが Activity 自身の `to` と `cc` だけから公開範囲を求める。コアは、匿名の閲覧者に見える公開範囲のものだけを、アクターなしで渡す。Like、EmojiReact、Announce と、それらの Undo では、対象がローカルの投稿のとき、コアは、その投稿の公開範囲も匿名の閲覧者に見えることを、条件に加える。宛先が無い Activity は、公開範囲を求められないので、届かない。Follow、Accept、Reject、Like の多くが、宛先を持たない。
- Block は、入れていない。コアは、リモートからのブロックを、本人に知らせない。Block をプラグインに届けると、本人が入れたプラグインが「だれにブロックされたか」を外部に送れるようになる。これは、コアの UI が隠している情報が外に出る経路になる。2026-12-05 に、レビューの指摘を受けて、作業セッションが推奨案で決めた。Block を入れるかどうかは、ユーザーの判断が要る。
- Delete は、3本目の PR で入れた。2026-12-05 に、管理役が推奨案で決めた。決めた内容は、次の項目に分けて書く。
  - 届ける対象。コアは、リモートの投稿の Delete だけをプラグインに届ける。コアの listener は、アクターの Delete とローカルの投稿の Delete を処理しない。このため、コアは、この2つの Delete もプラグインに届けない。ローカルの投稿の削除は、events の `post.deleted` が扱う。
  - 受け手。Delete の受け手は、Create と同じ規則で決める。受け手は、宛先に載ったローカルのアクターと、公開範囲が public、unlisted、private のときの投稿者のローカルのフォロワーである。Delete は、Create と Update 以外の種類の受け手を1人にする規則の例外である。理由は、Delete を受けたプラグインが、Create と Update で受けた投稿を、自分のデータから消せるようにするためである。
  - 受け手の求め方。コアの listener は、投稿の行を消す。このため、コアは、listener を実行する前に、受け手を DB から求め直す。コアは、宛先に載ったローカルのアクターを、`remote_post_recipients` から求める。コアは、フォロワーを、Delete を受けた時点のフォロー関係から求める。コアは、Delete の Activity 自身の宛先を使わない。Delete の Activity 自身の宛先は、元の投稿の宛先と一致する保証が無いためである。保存した投稿の公開範囲が無いとき、コアは、投稿者のフォロワーを受け手に足さず、instance のプラグインにも Delete を届けない。Create でも、公開範囲を決められない投稿はフォロワーに届けないためである。
  - 送り主の検査。コアは、listener の前に、object の投稿を引く。コアは、投稿者の URI と Delete の送り主が一致したときだけ、Delete を届ける。コアは、投稿を引けなかったときに、Delete を届けない。
  - instance のプラグインへの配送。コアは、`scope: 'instance'` のプラグインには、listener の前に引いた投稿の公開範囲が public か unlisted のときだけ、Delete を届ける。コアは、Delete の Activity 自身の `to` と `cc` を使わない。この点が、Activity 自身の宛先から公開範囲を求めるほかの種類の規則と異なる。理由は、Delete の宛先が元の投稿の宛先と一致する保証が無く、Activity 自身の宛先を使うと、フォロワー限定やダイレクトの投稿の Delete が instance のプラグインに届くおそれがあるためである。コアは、送り主と投稿者が一致しないときと、投稿を引けなかったときに、instance のプラグインにも Delete を届けない。
  - 届かない場合がある。コアは、Create のときの受け手を保存するテーブルを作らない。このため、Delete は、必ず届くものではない。プラグインは、Delete が届かない場合があることと、持っていない投稿の Delete が届く場合があることを、前提にする。受け手が食い違う場面は、次の5つである。
    - Create の後にフォロー関係が変わったとき。
    - Update で公開範囲がダイレクトに狭まったとき。
    - Update で宛先から外されたローカルのアクターのとき。コアは、Update を保存するときに `remote_post_recipients` の行を新しい宛先で置き換える。このため、コアは、そのアクターに Update と Delete を届けない。
    - コアが Create を保存しなかった投稿と、刈り込まれた投稿のとき。
    - Create の後に、受け手が投稿者をブロックしたとき。
  - 外に出る情報。プラグインに渡す情報は、Delete の JSON-LD である。object は URI か Tombstone で、投稿の本文は載らない。プラグインが知れる内容は、受け手が見られた投稿が消えたことだけである。Block と違い、Delete は、本人が知らなかった他人の行動が外に出る経路にならない。
  - 却下した案その1は、Delete を届けない案である。この案には、受け手の規則の例外も、listener の前に投稿を引く処理も要らないという利点がある。却下した理由は、プラグインがリモートの投稿の削除を知れず、プラグインが受けた内容が残り続けることである。
  - 却下した案その2は、受け手を Create のときに保存する案である。この案には、Delete の受け手が Create の受け手と完全に一致するという利点がある。却下した理由は、新しいテーブルと書き込みが要ることと、Update の受け手を受けた時点で求め直している既存の規則と食い違うことである。

Queue は、専用のものを入れず、`FEDIFY_QUEUE` を共用する。専用の Queue は、B18 の最初の PR でも入れない。共用で足りないと分かったときに、承認を得て、別の PR で入れる。この決定は、`scheduled` と同じである。

`scheduled` と `activityPub.inbox` は、有効か、停止中か、設定の検証、実行と失敗の記録の処理を共有する。共有の処理は `apps/iori/src/plugin/pluginInvocation.ts` に置く。

#### CPU 時間と D1 の負荷の上限

| 対象                             | 上限                                                                                                                                | 理由                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1つの Queue メッセージの処理時間 | 壁時計で 30 秒                                                                                                                      | 現在のダイジェストの要約の時間予算である、定期実行での 30 秒にそろえるため。                                                                                                                                                                                                                                                                                                                                                                                                           |
| `ctx.fetch` の1回                | 10 秒                                                                                                                               | 現在のフィード取得のタイムアウトにそろえるため。                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `ctx.fetch` の本文               | 2MB                                                                                                                                 | 1回の取得でメモリに載せる量に上限を置くため。                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `ctx.fetch` のリダイレクト       | 3回                                                                                                                                 | リダイレクトの循環と連鎖を止めるため。`GET` と `HEAD` だけが追い、ほかのメソッドは 3xx の応答をそのまま返す。                                                                                                                                                                                                                                                                                                                                                                          |
| `ctx.fetch` の回数               | 1つの Queue メッセージ、またはルートのリクエスト1回あたり 50 回                                                                     | Workers Free のサブリクエストの上限と同じ値にし、Paid の上限 10,000 から十分に離すため。Workers はサブリクエストの上限を1回の呼び出しで数え、Queue consumer の1回の呼び出しは1バッチである。プラグイン用の Queue の consumer は `max_batch_size` を 1 にし、1回の呼び出しで1メッセージだけを処理する。この設定によって、「1メッセージあたり 50 回」が1回の呼び出しあたりの数と一致する。ルートは、リクエスト1回を1回の呼び出しとして数え、同じ 50 回の上限を当てる。                   |
| `ctx.db` の文の数                | 1つの Queue メッセージ、またはルートのリクエスト1回あたり 200 文                                                                    | 1回の処理が D1 に与える負荷に上限を置くため。束縛の数は D1 の上限 100 個に従う。plugin-api は、複数行の insert を分ける補助関数 `chunkInsertRows(table, rows)` を提供する。この関数は、テーブルの列数 n に対して `floor(100 / n)` 行ずつに分け、プラグインは、分けた insert を `ctx.db.batch` に渡す。ルートも同じ 200 文で数える。ルートの DB は、SELECT の再試行の層の外側で数えるので、再試行は文の数に入らない。                                                                   |
| `ctx.core` の呼び出し            | 1つの Queue メッセージ、またはルートのリクエスト1回あたり 50 回。`getPosts` は1回 40 件まで。`getHomeTimeline` の `limit` は最大 40 | 1回の処理がコアの D1 に送るクエリの数と、1回に返すデータの量に上限を置くため。                                                                                                                                                                                                                                                                                                                                                                                                         |
| イベントの配送                   | 1メッセージあたり 100 件                                                                                                            | 配送処理は、1メッセージの処理時間を上の 30 秒の中に収めるため、ハンドラごとの1回の読み取りを 100 件までにする。D1 への読み取りの回数は、毎分、送信できる状態のハンドラの数と同じになる。consumer は、失敗したイベントで確定した位置を進めず、そのメッセージの残りのイベントを処理しない。毎分の配送処理は、確定した位置から送り直し、同じイベントで連続 5 回失敗したときに、そのイベントを飛ばす。この負荷は、B18 の実装で計測し、ハンドラが多いときに読み取りをまとめるかを判断する。 |

上の数値は既定値であり、B17 と B18 の実装で計測して見直す。

- プラグインの Queue メッセージは1回の呼び出しとして処理されるため、Workers Paid の Queue consumer の既定の上限である CPU 時間 30 秒が、メッセージごとに適用される。3つ目の PR は、壁時計 30 秒の上限だけを入れ、CPU 時間は計測していない。実際のプラグインを入れる PR で計測し、wrangler の `limits.cpu_ms` を変更する必要があるかを判断する。
- 3つ目の PR は、`ctx.fetch`、`ctx.db`、`ctx.core` を渡さないので、この表の `ctx.fetch`、`ctx.db`、`ctx.core` の上限を実装していない。`ctx.fetch` の上限は、9つ目の PR で実装した。`ctx.db` の上限は、10個目の PR で実装した。`ctx.core`（読み取り）の上限は、11個目の PR で実装した。
- Queue consumer の CPU 時間が Workers Free でどう扱われるかは、公式ドキュメントに記載が見つからず、未確認である。

### 同梱プラグインへの移行の順序

| 順序 | バックログ | 内容                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | 依存                                    |
| ---- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| 1    | B17        | プラグイン API のパッケージ、`iori.config.ts`、宣言の検証と登録表、拡張点 `routes`、`plugin_actor_settings` とアクターごとの有効と無効を最初の PR で作り、`plugin_installations` の最初の列と管理者によるプラグインの管理を2つ目の PR で作る。3つ目の PR で、`scheduled`（`everyMinute` と `every3Hours`）、Queue による分離、失敗の隔離を作る。4つ目の PR で、`scheduled` の枠 `hourly` と `daily`、毎時の cron 式、`daily` の判定を作る。5つ目の PR で、`settings`（設定のスキーマ、保存、API、`ctx.settings`）を作る。6つ目の PR で、`secrets`（宣言、`ctx.secrets`、インスタンスの秘密値、アクターの秘密値の暗号化と API）を作る。7つ目の PR で、`migrations`（宣言、テーブル名の接頭辞、ビルドの前処理と検査、deploy・ローカル・テストでの適用）を作る。8つ目の PR で、`activityPub.inbox`（種類は `Create` だけ）を作る。9つ目の PR で、`capabilities`（語彙は `'fetch'` だけ）と `ctx.fetch` を作る。10個目の PR で、`'db'`、`schema`、`ctx.db`、`chunkInsertRows` を作る。11個目の PR で、`'core.read'` と読み取り専用の `ctx.core` を作る。Create 以外の種類の `activityPub.inbox` は後続の PR で作る。`ctx.core` の書き込み（`'core.write'`）は作らない（2026-12-02 ユーザー決定）。内訳は「B17 の分割」に書く。 | B01（管理者）と B05（インスタンス設定） |
| 2    | B19        | B07 の RSS の関心ソースを、最初の同梱プラグインにする。設定、アクターごとの有効化、定期実行、移行ファイル、`interestSources` を一通り使うので、API の検証に向く。`kosui` の固定 URL の関心ソースは、アクター設定のフィードの URL に置き換える。B19 は、B17 の後続の PR のうち、`scheduled`、プラグインの移行ファイル、Zod のスキーマから設定画面を描画する仕組みを入れる PR の後に始める。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | B07 と B17                              |
| 3    | B18        | イベントの発信箱、カーソル、イベントカタログを作る。`FEDIFY_QUEUE` を共用して始め、専用の Queue は、共用で足りないときに、承認を得てから入れる。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | B17                                     |
| 4    | B20        | コアの `createPost`、`sendReply`、`deletePost` から Bluesky 専用の引数を外し、クロスポストを投稿イベントの購読に置き換える。そのあとで、Bluesky 連携を同梱プラグインにする。vars の `IORI_BLUESKY_CROSSPOST` と `IORI_BLUESKY_TIMELINE` は、プラグインのインスタンスでの有効化に置き換える。資格情報はアクターの秘密値に移す。既存の Bluesky のテーブルは、同梱プラグインに限り、接頭辞の規則の例外として既存の名前のまま所有を宣言できるようにする。14 個のテーブルの名前を変える移行は、費用に見合わないためである。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | B10 と B18                              |
| 5    | B21        | ダイジェストの生成（`src/useCase/createDailyDigest.ts`）を、素材・順位・要約・描画・配送の5段に分け、各段を拡張点にする。ダイジェストの集約、配信時刻の判定、5段の呼び出し順はコアに残す。現在の各段の実装は、同梱プラグインの既定の実装に移す。宛先の決め打ちは、プラグインを有効にしたアクターに置き換える。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | B11 と B17                              |
| 6    | B22        | エージェントを同梱プラグインにする。bot のアカウント、メンションの受け付け、エージェントのループをプラグインに移し、モデルとツールは `agent.chatModels` と `agent.tools` で登録する。Workers AI のモデルは、同梱のモデルのプラグインとして登録する。vars の `IORI_AI_AGENT_BOT` は、プラグインのインスタンスでの有効化に置き換える。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | B12 と B17                              |
| 7    | B27        | Webhook の同梱プラグインを作る。カタログのイベントを、署名を付けた HTTP の POST で外部に通知する。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | B18                                     |

B17、B18、B20、B21、B22 は同じファイルに触れるので、並行させない。B19 を B18 より先にするのは、B19 がイベントの購読を使わずに API の大半を検証できるためである。Webhook の同梱プラグインは B27 として B18 の後に作る。

### B17 の分割

B17 を複数の PR に分ける。

#### 最初の PR に入れるもの

- プラグイン API のパッケージ。`packages/iori-plugin-api` に置く。パッケージ名は `@iwasa-kosui/iori-plugin-api` とする。中身は、`definePlugin`、`defineConfig`、`PLUGIN_API_VERSION = '0.1.0'`、caret 形式（`^X.Y.Z`）だけを受け付ける版の互換判定である。
- `iori.config.ts`。
- 宣言の検証と登録表。
- 拡張点 `routes`。
- `plugin_actor_settings` と、アクターごとの有効と無効の API と設定画面。
- テスト用のプラグイン。テストのフィクスチャとしてだけ置く。本番の `iori.config.ts` には入れない。

#### 2つ目の PR に入れるもの

- `plugin_installations` の最初の列（`plugin_id`、`enabled`、`settings`、`updated_at`）と、ドメインイベント `pluginInstallation.enabled`・`pluginInstallation.disabled`。
- 行が無いプラグインをインスタンスで有効として扱う規則。
- インスタンスで無効にしたプラグインの振る舞い。全ルートに 404 を返し、アクター向けの一覧に出さず、`plugin_actor_settings` の行を消さない。
- 管理者向けの API（`GET /api/iori/v1/admin/plugins` と `PUT /api/iori/v1/admin/plugins/:pluginId/installation`）と、設定画面の管理者向けのセクション。

#### 3つ目の PR に入れるもの

- 拡張点 `scheduled`。枠は `everyMinute` と `every3Hours` の2つだけである。`perActor` を指定できる。`PluginScheduledContext` は、プラグインの id、対象のアクター（`perActor: true` のとき）、`scheduledTime`、ロガーだけを持ち、生の `env` と D1 のハンドルを渡さない。
- `PLUGIN_API_VERSION` を `0.1.1` に上げる。主版が 0 の間は、互換を保つ拡張点の追加で修正版を上げるためである。`^0.1.0` を宣言したプラグインは、そのまま動く。
- 登録表の検証の追加。同じプラグインの中で `scheduled` の `name` が重複したとき、または `scope` が `instance` のプラグインが `perActor: true` のタスクを持つとき、登録表はそのプラグインを除外する。
- 既存の Queue（`FEDIFY_QUEUE`）を使い回した、`scheduled` の配送と処理。配送処理は、既存の2つの cron の枠に、コアのタスクとして足す。consumer は `type` で抜き取り、必ず ack する。
- `plugin_installations` の列 `consecutive_failures` と `suspended_until`、プラグイン単位の失敗の数え方、10 回の連続の失敗による 1 時間の停止、ドメインイベント `pluginInstallation.suspended`。
- 管理者向けの一覧 API の応答への `consecutiveFailures` と `suspendedUntil` の追加と、設定画面の管理者向けのセクションでの停止の期限の表示。

3つ目の PR は、Terraform、wrangler の設定、配備のスクリプトを変えない。

#### 4つ目の PR に入れるもの

- `scheduled` の枠 `hourly` と `daily`。`daily` のタスクは、実行する時（0〜23 の整数）を `hour` で必ず指定する。`daily` 以外の枠のタスクは `hour` を受け付けない。`hour` の既定値は設けない。
- 毎時の cron 式 `0 * * * *`。この cron の配送処理が、`hourly` のタスクと、1時間前の現地の時から現在の現地の時までの間に `hour` をまたいだ `daily` のタスクを Queue に送る。
- `daily` の判定。当面は、`perActor` の値によらず、インスタンス設定のタイムゾーンで判定する。アクター全体のタイムゾーンが入ったときに、`perActor: true` の `daily` をアクターのタイムゾーンでの判定に切り替える。コアは、1時間前の現地の時から現在の現地の時までの間に `hour` をまたいだときに、`daily` を送る。このため、夏時間で時が飛ぶ日は、コアが、飛んだ直後の時に `daily` を1回送る。時が重なる日は、コアが、2回目の時に `daily` を送らない。
- メッセージの古さの上限。`hourly` は 30 分、`daily` は 60 分とする。
- `PLUGIN_API_VERSION` を `0.1.2` に上げる。互換を保つ追加なので、修正版を上げる。

#### 5つ目の PR に入れるもの

この PR は、設定を入れる。秘密値と移行ファイルは含まない。

- `definePlugin` の `settings`。形は `{ instance?, actor? }` であり、どちらも Zod の object である。`actor` は、`scope` が `actor` のプラグインだけが宣言できる。
- 設定のスキーマの形の検証。`definePlugin` は、最上位が object で、各項目が文字列、数値、整数、真偽値、文字列の配列のいずれかであるスキーマだけを受け付ける。入れ子の object、union、nullable、record、`transform` による変換を含むスキーマは拒否する。
- `z.toJSONSchema` によるスキーマの JSON Schema への変換と、JSON Schema からの設定画面の描画。
- `plugin_installations.settings` と `plugin_actor_settings.settings` への保存。既存の列を使い、移行ファイルは足さない。保存時にコアがスキーマで検証し、通らない値は保存しない。API は 400 と問題の一覧を返す。保存する値は、`default` を埋めた後の値である。
- ドメインイベント `pluginInstallation.settingsChanged` と `pluginActorSetting.settingsChanged`。ドメインイベントのアーカイブは、この2つのイベントの状態とペイロードを伏せる。
- 管理者向けの `GET` と `PUT` の `/api/iori/v1/admin/plugins/:pluginId/settings` と、ローカルアクター本人向けの `GET` と `PUT` の `/api/iori/v1/plugins/:pluginId/actor-settings`。
- `ctx.settings`。形は `{ instance, actor? }` であり、検証済みの値を渡す。型は、宣言したスキーマから導く。
- 保存済みの値がスキーマに通らないときの扱い。インスタンス設定が通らなければ、コアはそのプラグインをインスタンスで無効として扱う。アクター設定が通らなければ、コアはそのアクターについてプラグインを無効として扱う。設定画面は、止まっていることを表示する。
- `PLUGIN_API_VERSION` を `0.1.3` に上げる。互換を保つ追加なので、修正版を上げる。

#### 6つ目の PR に入れるもの

この PR は、秘密値を入れる。移行ファイルとビルドの前処理は含まない。

- `definePlugin` の `secrets`。形は `{ instance?, actor? }` であり、どちらも秘密値の名前の配列である。名前は、英大文字・数字・アンダースコアだけで作り、先頭と末尾のアンダースコアと連続のアンダースコアを禁止する。`definePlugin` は、同じ配列の中の重複と、`instance` と `actor` の間の重複を拒否する。`actor` は、`scope` が `actor` のプラグインだけが宣言できる。
- `ctx.secrets.get(name)`。戻り値は `Promise<string | undefined>` である。宣言していない名前には `undefined` を返す。インスタンスの秘密値はすべての ctx で読め、アクターの秘密値はアクターを特定できる ctx だけで読める。型は、宣言した名前から導く。
- インスタンスの秘密値。運用者が Worker の secret に `PLUGIN_<ID>__<NAME>` の名前で入れる。コアは env から読み、空文字を未設定として扱う。配備後の binding の照合は、この形の名前で型が `secret_text` の binding を許し、同じ名前の `plain_text` の binding を失敗させる。管理者向けの `GET /api/iori/v1/admin/plugins/:pluginId/secrets` は、名前、secret の名前、設定済みかどうかだけを返す。
- アクターの秘密値。`plugin_actor_settings` に列 `secrets`（JSON。既定は `'{}'`）を足し、AES-GCM で暗号化して保存する。AAD は `plugin_actor_settings:<pluginId>:<actorId>:<name>:v1` である。ローカルアクター本人向けの `GET /api/iori/v1/plugins/:pluginId/actor-secrets` と、`PUT` と `DELETE` の `/api/iori/v1/plugins/:pluginId/actor-secrets/:name`。値の長さの上限は 4096 文字である。
- ドメインイベント `pluginActorSetting.secretSet` と `pluginActorSetting.secretDeleted`。イベントには平文も暗号文も載せない。ドメインイベントのアーカイブは、この2つのイベントの状態とペイロードを伏せる。
- 暗号鍵は、既存の `BLUESKY_CREDENTIAL_KEY` をそのまま使う。本番の Worker に新しい secret を登録せずに入れるためである。AAD が、Bluesky の資格情報とプラグインの秘密値を分ける。鍵が未設定または不正のとき、アクターの秘密値の API は 503 を返し、`ctx.secrets.get` はアクターの秘密値に `undefined` を返す。
- `PLUGIN_API_VERSION` を `0.1.4` に上げる。互換を保つ追加なので、修正版を上げる。

この PR は、wrangler の設定を生成するスクリプト（`scripts/render-worker-config.mjs`）へ、プラグインの秘密値の名前を渡さない。wrangler の設定に secret の宣言を書かなくても Worker は secret を読め、ビルドの前処理もまだ無いためである。前処理は、7つ目の PR で入れた。7つ目の PR の前処理も、wrangler の設定に秘密値の名前を渡さない。インスタンスの秘密値は、運用者が `wrangler secret put` で Worker に登録し、wrangler の設定に名前を書かなくても Worker から読めるためである。

#### 7つ目の PR に入れるもの

この PR は、プラグインの移行ファイルを入れる。`ctx.db`、テーブルの削除の手段、`capabilities` は含まない。

- `definePlugin` の `migrations`。値は、`iori.config.ts` のあるディレクトリから見た相対パス、または絶対パスの文字列である。
- テーブル名の接頭辞を `plugin_<id の - を _ に置き換えたもの>__` に変える。プラグイン API は、この接頭辞を返す `pluginTablePrefix(id)` を提供する。
- ビルドの前処理（`apps/iori/scripts/plugin-migrations.mjs`）。前処理は、プラグインの移行ファイルを検査し、`workers/iori/.generated/plugin-migrations/` に集める。
- 移行ファイルの検査。許可する文を限り、テーブルと索引の名前が接頭辞の内側にあることを確かめる。検査に失敗したら、`apps/iori` の build と deploy が失敗する。CI は、`iori.config.ts` のプラグインの移行ファイルが検査を通ることを、テストで確かめる。
- deploy、ローカルの `d1:migrate:local` と `d1:migrate:remote`、workerd のテストでの適用。本体の drizzle-d1 と記録テーブル `d1_migrations` は変えない。
- deploy の workflow（`.github/workflows/deploy-iori-worker-main.yml`）の起動条件の `paths` に、`apps/iori/iori.config.ts` を足す。あわせて、`.github/workflows/cancel-superseded-iori-deploys.yml` の `paths` にも、`apps/iori/iori.config.ts` を足す。プラグインのパッケージの `paths` は、パッケージの置き場所を決める B19 で足す。
- `PLUGIN_API_VERSION` とパッケージの版を `0.1.5` に上げる。`migrations` と `pluginTablePrefix` を足す、互換を保つ変更のためである。

#### 8つ目の PR に入れるもの

この PR は、拡張点 `activityPub.inbox` を入れる。種類は `Create` だけである。

- `extensions.activityPub.inbox`。値は `{ name, types, observe(activity, ctx) }` の配列である。`types` は、`'Create'` を1個以上、重複なしで書く。`name` は、`scheduled` の `name` と同じ規則に従い、同じプラグインの中で重複させない。
- `activity` の型 `PluginInboxActivity`。受信した Activity の JSON-LD（Fedify の `toJsonLd()` の結果）を、`Readonly<Record<string, unknown>>` として渡す。
- `ctx` の項目。`plugin`、`actor?`、`settings`、`secrets`、`log`、`activityType`、`receivedAt` を持つ。
- 呼ぶ時機。コアの Create の listener が例外なく終わった後に、コアがメッセージ（`type` は `iori-plugin-inbox`）を `FEDIFY_QUEUE` に積み、プラグインは別の呼び出しで動く。専用の Queue は入れない。
- 渡す相手。公開範囲は、コアの受信処理と同じく、object に宛先があれば object の宛先から、無ければ Activity の宛先から求める。`scope: 'instance'` のプラグインには、コアが匿名の閲覧者に見せる公開範囲（コアの `Visibility.isVisibleToAnonymous` と同じ判定）の Create だけを、アクターなしで1通渡す。この判定は public と unlisted を真とするので、インスタンスのプラグインには public と unlisted の Create を渡し、private と direct の Create は渡さない。`scope: 'actor'` のプラグインには、宛先（公開範囲を求めたのと同じ object か Activity の `to`、`cc`、`bto`、`bcc`、`audience`）に含まれるローカルアクターに渡す。公開範囲が public、unlisted、private のときは、投稿者をフォローしているローカルアクターにも渡す。direct のときと、投稿者のフォロワーのコレクションの ID が取れないときは、フォロワーには渡さない。どちらの場合も、そのプラグインを有効にし、投稿者をブロックしていないアクターごとに1通渡す。
- 上限と失敗。Activity の JSON が UTF-8 で 100,000 バイトを超えたら配送しない。`sendBatch` には、100 件ずつ、かつ JSON の合計が 200,000 バイトを超えないように分けて積む。コアの listener の後の配送の処理は、10 秒で打ち切る。受信から1時間より古いメッセージは捨てる。壁時計の上限は 30 秒である。失敗は、`scheduled` と同じ規則で数え、連続の失敗でプラグインを停止する。
- 有効か、停止中か、設定の検証、実行と失敗の記録の処理を、`scheduled` と共有する。共有の処理は `apps/iori/src/plugin/pluginInvocation.ts` に置く。
- `PLUGIN_API_VERSION` とパッケージの版を `0.1.6` に上げる。`activityPub.inbox` を足す、互換を保つ変更のためである。

#### 9つ目の PR に入れるもの

この PR は、`capabilities` と `ctx.fetch` を入れる。`ctx.db` と `ctx.core` は含まない。

- `definePlugin` の `capabilities`。値は文字列の配列である。`0.1.7` の語彙は `'fetch'` だけである。宣言の検証は、未知の値と重複を拒否する。
- 承認と表示。運用者が `iori.config.ts` にプラグインを列挙することを、宣言した `capabilities` への同意とみなす。承認のための列や画面は作らない。管理者向けとアクター向けのプラグインの一覧に、`capabilities` を表示する。`'fetch'` は「外部への HTTP リクエスト」と表示する。
- `ctx.fetch(url, init?)`。標準の `Response` を返す。`'fetch'` を宣言していないプラグインが呼ぶと、`PluginFetchError`（`reason` は `capability_missing`）を投げる。
- 上限。1回の取得は 10 秒、本文は 2MB、リダイレクトは 3回、回数は Queue のメッセージ1通、またはルートのリクエスト1回につき 50 回である。
- 内部の宛先の拒否。最初の URL とリダイレクトの各ホップを検査し、`https` 以外、ユーザー情報付きの URL、IP リテラル、`localhost`、`.localhost`、`.local`、`.internal`、iori 自身のオリジンのホストとそのサブドメイン、`workers.dev` とそのサブドメインを拒否する。コアは DNS 名の解決先を検査しない。本番の Workers の fetch がプライベートのアドレスに届かないことは、公式ドキュメントでは確認できていない。`global_fetch_strictly_public` は有効にしないので、iori 自身のオリジンの拒否が、同じゾーンへの fetch がセキュリティ設定を通らずにオリジンへ届く経路を塞ぐ。別のオリジンへのリダイレクトでは、`Authorization`、`Cookie`、`Proxy-Authorization` を外す。応答の `status` が 200〜599 の外なら `PluginFetchError`（`reason` は `network`）を投げる。`Location` の無い 3xx は `Response` としてそのまま返す。
- `User-Agent` に `iori/1.0 (+<origin>) plugin/<id>` を付ける。プラグインは上書きできない。
- `routes`、`scheduled`、`activityPub.inbox` の `ctx` を、コアの1つの関数で組み立てる。`ctx.fetch` の回数のカウンタは、`ctx` ごとに独立する。
- `PLUGIN_API_VERSION` とパッケージの版を `0.1.7` に上げる。`capabilities` と `ctx.fetch` を足す、互換を保つ変更のためである。

#### 10個目の PR に入れるもの

この PR は、`ctx.db` を入れる。`ctx.core` は含まない。

- `capabilities` の `'db'`。`0.1.8` の語彙は `'fetch'` と `'db'` である。管理者向けとアクター向けのプラグインの一覧に、`'db'` を「iori のデータベースの読み書き」と表示する。
- `definePlugin` の `schema`。値は、drizzle の `sqliteTable` で作ったテーブルのレコードである。各テーブル名が `pluginTablePrefix(id)` で始まることと、`schema` を宣言したプラグインが `capabilities` に `'db'` を宣言していることを検査する。drizzle の `alias()` で作った別名を `schema` に入れることは拒否する。別名のテーブル名は接頭辞の検査を通っても、生成される SQL が元のテーブルに届くためである。
- `ctx.db`。型は、その `schema` を持つ drizzle のデータベースである。コアは、`ctx` ごとに `D1Database` を包み、文を実行する前に数える。準備済みの文の `first`、`all`、`run`、`raw` は1文、`batch` は渡した文の数で数える。1回の呼び出し（route の1リクエスト、Queue の1メッセージ）あたり 200 文を超える呼び出しを、実行せずに拒否する。route の DB は SELECT の再試行の層の外側で数えるので、再試行は文の数に入らない。
- `chunkInsertRows(table, rows)`。テーブルの列数 n に対して `floor(100 / n)` 行ずつに分ける。プラグインは、分けた insert を `ctx.db.batch` に渡す。
- `drizzle-orm` を plugin-api の `peerDependencies` に足す。版の範囲は `^0.45.4` である。plugin-api は `drizzle-orm` の型と `Symbol.for` のキーだけに依存するが、`ctx.db` を使わないプラグインも、`definePlugin` の型のために `drizzle-orm` を入れる必要がある。plugin-api は、実行時に `drizzle-orm` を import せず、`Symbol.for('drizzle:Name')` と `Symbol.for('drizzle:Columns')` でテーブル名と列を読む。
- `PluginDbError`。`reason` は、`capability_missing`、`limit_exceeded`、`unsupported_operation` のいずれかである。上限を超える呼び出しは、実行せず、カウンタも進めない。`batch` は、渡した文の数でまとめて判定する。`exec` と `dump` は、`unsupported_operation` の reject で拒否し、`withSession` は、呼んだ時点で同じ例外を同期で投げる。`exec` は文の数を数えられず、drizzle が返すデータベースの `$client` から `dump` と `withSession` を呼ぶと、コアが文を数えずに実行できてしまうためである。drizzle 0.45 は、`select`、`insert`、`update`、`delete`、`run` などのクエリの例外を `DrizzleQueryError` で包み、`PluginDbError` を `cause` に入れる。`ctx.db.batch` と `$client` の呼び出しの例外は包まないので、プラグインは `PluginDbError` を直接受け取る。plugin-api は、両方を1つの判定で扱う補助関数 `pluginDbErrorOf(error)` を提供する。この関数は、`error` が `PluginDbError` なら `error` を、`error.cause` が `PluginDbError` ならその `cause` を、どちらでもなければ `undefined` を返す。
- 隔離の限界。`ctx.db` は D1 全体に届き、drizzle の `sql` テンプレートで `schema` に無い本体のテーブルも読み書きできる。運用者は、`'db'` を宣言したプラグインを審査してから `iori.config.ts` に書く。移行ファイルの SQL と `schema` の食い違いは、コアが検査せず、プラグインの作者がそろえる。
- `PLUGIN_API_VERSION` とパッケージの版を `0.1.8` に上げる。`'db'`、`schema`、`ctx.db`、`chunkInsertRows` を足す、互換を保つ変更のためである。

#### 11個目の PR に入れるもの

この PR は、読み取り専用の `ctx.core` を入れる。書き込み（`'core.write'`）は含まない。2026-12-02 に、ユーザーが `'core.write'` を作らないと決めた。

- `capabilities` の `'core.read'`。`0.1.9` の語彙は `'fetch'`、`'db'`、`'core.read'` である。管理者向けとアクター向けのプラグインの一覧に、`'core.read'` を「iori の投稿とタイムラインの読み取り」と表示する。
- `ctx.core` の3つの窓口。`getPosts(postIds)`、`getThread(postId)`、`getHomeTimeline({ limit, olderThan })` である。
- 閲覧者の固定と匿名の絞り込み。コアが閲覧者を決め、プラグインは閲覧者を指定できない。閲覧者がいない呼び出しでは、コアは取得した結果を公開と未収載の投稿だけに絞る。この判定は、Mastodon API の匿名の読み取りと同じである。
- `PluginPost` と `PluginTimelineItem` の型。`PluginPost` は、内部のユーザーの ID、閲覧者ごとの値、リアクション、リンクのプレビューを持たない。`PluginPost` の `author` は、`actorId`、`uri`、`acct`、`username` を持つ。`PluginTimelineItem` の `repostedBy` も、同じ4項目を持つ。
- `PluginCoreError`。`reason` に `capability_missing`、`actor_required`、`limit_exceeded` を使う。
- 上限。1回の呼び出しあたり 50 回、`getPosts` は1回 40 件まで、`getHomeTimeline` の `limit` は既定が 20 で最大が 40 である。
- `PLUGIN_API_VERSION` とパッケージの版を `0.1.9` に上げる。`'core.read'` と `ctx.core` を足す、互換を保つ変更のためである。

#### 後続の PR に回すもの

- `plugin_installations` の残りの列（削除済み、導入された版）。
- プラグインを `iori.config.ts` から外したときに `plugin_installations` の行を削除済みにする処理と、そのときの `plugin_actor_settings` の行の削除。
- コア自身の時刻指定のタスク（ダイジェストの作成、ドメインイベントのアーカイブ、`kosui` の関心ソースの同期、週次の radar の検知）を毎時の枠の判定へ移すことと、cron 式を毎分、毎時、3時間ごとの3つに整理すること。4つ目の PR には含めない。オープン中の PR #1029 と #1032 が `scheduledTasks.ts` と `digestTasks.ts` を変更しており、4つ目の PR が同じファイルを変えると衝突するためである。4つ目の PR を merge した後、cron 式は一時的に7本になる。移し替えの PR が、cron 式の本数を減らす。
- プラグイン専用の Queue。B18 の分割の6つ目の PR で扱う。共用で足りないと分かったときだけ、承認を得てから入れ、Terraform の apply と deploy-worker の読み戻しの検査を、2本の Queue に合わせて変える。
- Delete の `activityPub.inbox`。B18 の分割の5つ目の3本目の PR で入れた。2026-12-05 に、管理役が推奨案で決めた。Follow、Accept、Reject、Undo、Like、EmojiReact、Announce の `activityPub.inbox` は、5つ目の2本目の PR で入れた。
- Block の `activityPub.inbox`。入れるかどうかは、ユーザーの判断が要る。コアがリモートからのブロックを本人に知らせないので、Block を届けると、コアの UI が隠している情報が外に出る経路になる。理由は、「`activityPub.inbox` の呼び出し」の小節に書く。受け手の規則は、「`activityPub.inbox` の呼び出し」の小節に書く。
- `ctx.core` の書き込み（`'core.write'`）は作らない（2026-12-02 ユーザー決定）。プラグインには、コアの書き込みの操作を開かない。
- `ctx.core` の検索、通知、プロフィールの読み取り。
- `BLUESKY_CREDENTIAL_KEY` を、Bluesky の資格情報とプラグインの秘密値に共通の鍵の名前へ変える作業。名前を変えるには、新しい名前の secret の登録と、既存の暗号文の扱いが要る。
- ルートの壁時計の上限。`ctx.fetch` の1回の時間、本文、リダイレクト、回数の上限は、9つ目の PR で入れた。ほかの窓口の上限は、その窓口を入れる PR で決める。

最初の PR の `routes` は、本体のリクエストの処理時間の上限（Workers の上限）だけに従う。

### B18 の分割

B18 を複数の PR に分ける。

#### 分割の案

1. 1つ目の PR は、`post.created` だけを購読できる拡張点 `events` を入れる。
2. 2つ目の PR は、`post.updated` と `post.deleted` を入れる。いいね、リポスト、フォローは、受け手の算出に追加の読み取りが要るので、この PR に入れない。
   - 2つ目の続きの PR は、ローカルのアクターのいいね（`like.localLikeCreated`）とリポスト（`repost.repostCreated`）を入れる。対象は、ローカルの投稿へのいいねとリポストだけである。受け手は、いいねまたはリポストをした本人だけである。コアは、この2つのイベントを `scope` が `instance` のプラグインに届けない。フォローと、受け手が2人になるイベントは、この PR に入れない。
   - 2つ目の続きの次の PR は、ローカルのアクターのいいねとリポストの取り消し（`like.localLikeDeleted`、`repost.repostDeleted`）を入れる。受け手は、取り消した本人だけである。コアは、この2つのイベントを `scope` が `instance` のプラグインに届けない。
   - 2つ目の続きの次の次の PR は、いいね・リポストとその取り消しを、ブロックとミュートで止めないと決める。この PR は、その決定を ADR に書き、決定を固定するテストを足し、情報モデルのいいねと絵文字リアクションのイベント名を、実装に合わせて直す。
   - 2つ目の続きの次の次の次の PR は、リモートのアクターのいいねとリポストと、その取り消し（`like.receivedLikeCreated`、`like.receivedLikeDeleted`、`repost.receivedRepostCreated`、`repost.receivedRepostDeleted`）を入れる。2026-12-04 に、ユーザーが決めた。受け手は、対象のローカルの投稿の投稿者だけである。コアは、この4つのイベントを `scope` が `instance` のプラグインに届けない。plugin-api の版は、0.1.14 から 0.1.15 に上げる。イベントと型を足す、互換を保つ変更だからである。このサーバーのローカルのアクターの反応と、受け手が2人になるイベントは、この PR に入れず、次の PR で入れる。
   - 2つ目の続きの次の次の次の次の PR は、このサーバーのローカルのアクターがローカルの投稿にしたいいね・リポストとその取り消しを、`like.receivedLikeCreated`、`like.receivedLikeDeleted`、`repost.receivedRepostCreated`、`repost.receivedRepostDeleted` で投稿者にも届ける。ローカルのアクターの反応は、本人と投稿者の2人に届く。本人には `like.localLikeCreated` などで届き、投稿者には `like.receivedLikeCreated` などで届く。コアは、受け手を本人、投稿者の順に配送する。反応したアクターが投稿者本人のとき、コアは、投稿者への received のイベントを届けず、本人への既存のイベントを届ける。2人のうち片方への配送が失敗したときは、コアは、そのイベント全体を失敗として数え、確定した位置を進めず、次の実行で両方に配送し直す。連続失敗の上限で飛ばすときは、本人と投稿者の両方に対して飛ばす。先に成功した受け手は同じイベントをもう一度受け取ることがあるので、プラグインは `event.id` で重複を除く。この数え方は、2026-12-04 に、管理役が推奨案で決めた。後から変更できる判断である。plugin-api の版は、0.1.15 のまま上げない。この PR の変更は、未リリースの #1063 と同じ 0.1.15 に含める。
   - 2つ目の続きの次の次の次の次の次の PR は、このサーバーのローカルのアクターがリモートの投稿にしたいいね・リポストとその取り消しを、本人に届ける。2026-12-04 に、ユーザーが決めた。イベントは、`like.localLikeCreated`、`repost.repostCreated`、`like.localLikeDeleted`、`repost.repostDeleted` である。受け手は、本人だけである。コアは、作成のイベントを、本人に見える投稿のときだけ届け、取り消しのイベントを、投稿が残っているときに届ける。コアは、`like.receivedLikeCreated` などの受け取った反応のイベントを、リモートの投稿の投稿者がローカルのアクターではないので、届けない。コアは、この4つのイベントを `scope` が `instance` のプラグインに届けない。plugin-api の版は、0.1.15 から 0.1.16 に上げる。既存のプラグインに届くイベントが増えるので、本来は互換を壊す変更である。ただし、この ADR は、リモートの投稿への本人の反応を、`author` の表し方が決まるまで届けず、B18 の後続の変更で扱うと書いていた。2026-12-04 に、ユーザーが、既存のイベントで届けると決めた。この ADR が扱うと書いていた範囲の拡大に当たるので、「版の付け方」の例外として、修正版で出す。
   - 2つ目の続きの次の次の次の次の次の次の PR は、このサーバーのローカルのアクターが書いた DM の `post.created` と `post.updated` を、投稿者に加えて、宛先のローカルのアクターにも届ける。2026-12-05 に、管理役が、`post.updated` の受け手にも宛先を含めることと、版を修正版の例外にすることを、推奨案で決めた。受け手は、`scope` が `actor` のプラグインを有効にしていて、投稿者をブロックしていない宛先のローカルのアクターである。コアは、ミュートでは止めず、リモートの宛先に届けず、`scope` が `instance` のプラグインに DM を届けない。コアは、宛先を、ドメインイベントの payload の `participantActorUris` から読み、プラグインに渡さない。payload に宛先の無い古い行の DM は、コアが投稿者にだけ届ける。配送の順序は、投稿者、宛先の順である。宛先は、payload に並ぶ順である。失敗、時間切れ、上限で飛ばすときの規則は、受け手が2人になる反応の配送と同じである。コアは、`post.deleted` を変えない。plugin-api の版は、0.1.16 から 0.1.17 に上げる。既存のプラグインに届くイベントが増えるので、本来は互換を壊す変更である。ただし、この ADR は、DM のように2人以上のローカルアクターに関わるイベントを、関わるローカルアクターごとに届けると予告していた。この変更は、その予告の範囲の拡大に当たる。plugin-api を npm に公開しておらず、後から版を付け直せることも理由なので、「版の付け方」の例外として、修正版で出す。
   - フォローのイベントは、プラグインに届ける前に、コアの記録を直す PR を先に出す。2026-12-05 に、管理役が推奨案で決めた。理由は、コアの記録から、だれがフォローを解除したかと、フォローの依頼を受けたことが読み取れないためである。コアの記録を直す PR は、ブロックによるフォローの解除を、解除と別のドメインイベント `follow.followRemovedByBlock` で記録し、リモートからのフォローとローカル同士のフォローでも、承認の前に `follow.followRequested` を記録する。コアの記録を直す PR（#1071）は、プラグインにイベントを届けず、プラグイン API も変えなかった。次の PR が、フォローのイベントを7つ届ける。受け手と名前は、「イベントカタログ」の小節に書く。経緯は、「後続の PR に回すもの」のフォローの項目に書く。plugin-api の版は、0.1.18 から 0.1.19 に上げる。理由は2つある。1つ目は、この変更が `events` に新しいイベントの名前と型を足すだけだからである。主版が 0 の間の規則は、拡張点や窓口の追加などの互換を保つ変更で、修正版を上げると書いている。2つ目は、既存のプラグインが宣言していないイベントは、そのプラグインに届かないからである。このため、既存のプラグインに届くイベントは増えず、「版の付け方」の例外には当たらない。同じ理由で、受け取った反応のイベントを足した変更も、0.1.14 から 0.1.15 の修正版で出した。
3. 3つ目の PR は、アーカイブ処理との連動を入れた。アーカイブ処理は、7 日より古い行を削除する前に、確定した位置が 7 日前の時刻の位置より前にあるハンドラのカーソルを、7 日前の時刻の位置へ進め、読み飛ばした範囲を表 `plugin_failures` に記録する。この PR は、表 `plugin_failures` を作る。plugin-api の版は、上げない。プラグインに渡す型を変えないからである。
4. 4つ目の PR は、処理中のメッセージの巻き戻しの運用、停止中のハンドラの再開、管理画面での運用状態の表示を入れる。2026-12-05 に、管理役が、4つ目を次の4本の PR に分けると、推奨案で決めた。
   - 1本目の PR は、配送の規則を決める。consumer の例外の扱いを決め、`activityPub.inbox` を対象外と明示する。
   - 2本目の PR は、運用状態を表示する。読み取り専用の管理 API と管理画面の表示を入れる。コアは、ハンドラごとに、確定した位置、遅れ、連続失敗回数、処理中の状態、最近の読み飛ばしの記録を出す。この PR に、D1 の migration と書き込みは無い。
   - 3本目の PR は、停止を手動で解除する操作を入れた。管理 API と管理画面の操作で、停止の期限と連続失敗回数を消す。この PR は、再開のドメインイベントを足した。
   - 4本目の PR は、巻き戻しと再配送を入れる。確定した位置を後ろへ戻す操作である。巻き戻しの意味と戻せる範囲は、4本目に着手する前に、ADR で決める。本番で巻き戻しや再配送を実行するときは、ユーザーの承認が要る。
5. 5つ目の PR は、Create 以外の `activityPub.inbox` を入れる。受け手の決め方を、先に ADR に書く。2026-12-05 に、管理役が、5つ目を次の3本の PR に分けると、推奨案で決めた。どの PR も、単独で merge と配備ができる。
   - 1本目の PR は、ADR に Create 以外の受け手の規則を書き、Update を加える。Update の受け手の規則は、Create と同じである。コアは、Update を object の種類で絞らない。`ctx.activityType` の型は、プラグインのハンドラ全体の `types` から推論する。`definePlugin` の中にハンドラを直接書いたプラグインでは、Create のハンドラだけを持つ限り、型は `'Create'` のままである。型引数を書かない `PluginInboxContext` と `PluginInboxHandler` では、`activityType` の型が `'Create' | 'Update'` に広がるので、ハンドラを `PluginInboxHandler` 型の変数として別に定義したプラグインでは、型が広がる。plugin-api の版は、0.1.17 から 0.1.18 に上げる。`types` に指定できる種類を足す変更は、拡張点への追加にあたり、修正版を上げる。宣言していない種類は届かないので、既存のプラグインに届くものは増えない。
   - 2本目の PR は、対象のローカルのアクターか投稿が決まる種類を加えた。対象は、Follow、Accept、Reject、Undo、Like、EmojiReact、Announce である。Delete と Block は足していない。Block は、コアがリモートからのブロックを本人に知らせないので、2026-12-05 に、レビューの指摘を受けて、作業セッションが推奨案で外した。受け手の規則は、「`activityPub.inbox` の呼び出し」の小節に書く。plugin-api の版は、0.1.19 から 0.1.20 に上げる。`types` に指定できる種類を足す変更は、拡張点への追加にあたり、主版が 0 の間の規則で修正版を上げる。宣言していない種類は届かないので、既存のプラグインに届くものは増えない。
   - 3本目の PR は、Delete を加えた。2026-12-05 に、管理役が推奨案で決めた。Delete は、コアの listener が投稿の行を消す前に、受け手を求め直し、投稿者と送り主の一致を検査する。コアは、リモートの投稿の Delete だけを届ける。受け手の規則は、「`activityPub.inbox` の呼び出し」の小節に書く。plugin-api の版は、0.1.20 から 0.1.21 に上げる。`types` に指定できる種類を足す変更は、拡張点への追加にあたり、主版が 0 の間の規則で修正版を上げる。宣言していない種類は届かないので、既存のプラグインに届くものは増えない。
6. 6つ目の PR は、プラグイン専用の Queue を入れる。共用の `FEDIFY_QUEUE` で足りないときだけ、承認を得てから入れる。

#### 最初の PR に入れるもの

- plugin-api の `extensions.events`。値は `{ name, events, handle }` の配列である。
- イベントカタログ。最初の PR は `post.created` だけを含む。
- `PluginEvent`。`id`、`name`、`occurredAt`、`post` を持つ。`post` は、`ctx.core` の `PluginPost` と同じ形である。`post.author` は、`actorId`、`uri`、`acct`、`username` を持つ。
- `PLUGIN_API_VERSION` とパッケージの版を `0.1.10` に上げる。
- 表 `plugin_event_cursors` を足す migration。
- 毎分の配送タスク。コアは、ハンドラが0件のとき、D1 を読まない。
- `type` が `iori-plugin-event` のメッセージと、その consumer。
- 受け手の規則。`scope` が `instance` のプラグインは、公開と未収載の投稿だけを、アクターなしで受け取る。`scope` が `actor` のプラグインは、投稿者のローカルアクターがそのプラグインを有効にしているときに、そのアクターの `ctx` で受け取る。DM の宛先のローカルのアクターにも届ける変更は、2026-12-05 に管理役が推奨案で決め、2つ目の続きの次の次の次の次の次の次の PR で入れた。
- 投稿が消えているとき、コアはイベントを届けず、確定した位置を進める。ただし、2つ目の PR で足す `post.deleted` は例外であり、コアは、削除のイベントの payload の値で届ける。

#### 2つ目の PR に入れるもの

- イベントカタログへの `post.updated` と `post.deleted` の追加。
- `PluginEvent`。`post.created` と `post.updated` は、`post`（`PluginPost`）を持つ。`post.deleted` は、`postId`、`actorId`、`visibility` を持つ。
- 削除のイベントの payload の拡張。コアは、投稿者の `actorId`、`visibility`、投稿の種別（`type`）を payload に書く。コアは、既存の行を書き換えない。
- `post.deleted` の配送。コアは、投稿を引かず、payload の値を使って届ける。payload にこれらの項目が無い古い行と、リモートの投稿の削除を、コアは届けずに、確定した位置を進める。
- 受け手の規則。`post.updated` と `post.deleted` の規則は、`post.created` と同じである。DM の宛先のローカルのアクターにも届ける変更は、`post.created` と `post.updated` について、2026-12-05 に管理役が推奨案で決め、2つ目の続きの次の次の次の次の次の次の PR で入れた。`post.deleted` は変えていない。
- ドメインイベントの JSON をそのまま渡さず、カタログごとに決めた項目だけを写す変換。コアは、内部のユーザーの ID、投稿の元のテキスト、宛先の URI、内部の id を渡さない。
- `PLUGIN_API_VERSION` とパッケージの版を `0.1.11` に上げる。

#### 後続の PR に回すもの

- 上の分割の案の3つ目から6つ目までの PR。
- ローカルのいいねを `scope` が `instance` のプラグインに届けるかどうか。2つ目の続きの PR で、「届けない」に決めた。理由は、イベントカタログの小節に書く。
- DM の宛先のローカルアクターに届けるかどうか。2026-12-05 に、管理役が推奨案で決め、2つ目の続きの次の次の次の次の次の次の PR で入れた。「アクセスできるデータの範囲」の小節は、2人以上のローカルアクターに関わるイベントを、関わるローカルアクターごとに届けると予告していた。最初の PR の受け手の規則は、投稿者のローカルアクターだけに届けるものだった。受け手が2人になるときの配送と失敗の数え方は、#1064 で入れた。#1064 は、DM の宛先に投稿のイベントを届けるかどうかを決めていなかった。決めた内容は次のとおりである。コアは、ローカルのアクターが書いた DM の `post.created` と `post.updated` を、投稿者に加えて、宛先のローカルのアクターにも届ける。受け手は、宛先のうち、ローカルのアクターで、プラグインを有効にしていて、投稿者をブロックしていないアクターである。コアは、ミュートでは止めない。コアは、`scope` が `actor` のプラグインにだけ届け、`scope` が `instance` のプラグインに DM を届けない。コアは、宛先を payload の `participantActorUris` から読み、プラグインに渡さない。`post.updated` の受け手にも宛先を含めることは、2026-12-05 に、管理役が推奨案で決めた。
- リモートのアクターのいいねとリポストと、その取り消し。2026-12-04 に決め、2つ目の続きの次の次の次の PR で入れた。受け手は、ローカルの投稿者である。リモートのアクターの `username` は、名前を取得できていないとき `null` で渡す。
- リモートの投稿へのローカルのアクターのいいね・リポスト。2026-12-04 に、ユーザーが、`PluginPost` の `author` でリモートのアクターを表す方法を決めた。`author` に、アクターの ActivityPub の id である `uri`（全アクターにあり、一意）と、「名前@サーバー名」の `acct` を足す。ローカルのアクターの `acct` は、名前だけである。タイムラインのリポストの `repostedBy` にも、同じ `uri` と `acct` を足す。コアは、リモートのアクターの名前かサーバー名を取得できていないとき、`acct` を `null` にする。プラグインは、アクターを `uri` で区別する。`acct` は表示用である。コアは、サーバー名を `url` か `uri` のホストから作るので、`acct` は WebFinger の `acct` と異なることがある。プラグインは、アクターの照合にも `uri` を使い、名前の有無を `acct` が `null` かどうかで判定する。`'unknown'` という名前の実在するアクターと区別するためである。`username` は、ドメインを含まない名前である。名前を取得できていないリモートのアクターでは、`author.username` が `'unknown'` になり、`repostedBy.username` が `null` になる。これまで、`getPosts` と `getThread` は、名前の無いリモートのアクターに `'unknown'` を渡し、`getHomeTimeline` は例外を投げていた。この変更で、`getHomeTimeline` も、例外を投げずに `'unknown'` と `acct: null` を渡し、3つの窓口の扱いをそろえる。既存のプラグインは、そのまま動く。`PluginPost` などの受け取る型に項目を足す変更は、互換を保つ変更として扱うので、plugin-api の版は 0.1.13 から 0.1.14 になる。リモートの投稿への反応を届ける変更は、2026-12-04 の決定で、2つ目の続きの次の次の次の次の次の PR で入れた。plugin-api の版は 0.1.16 である。リモートのアクターの反応を届ける変更は、2026-12-04 の決定で入れた。
- 受け手が2人になるイベント。ローカルのアクターがローカルの投稿にした反応を、本人の `like.localLikeCreated` などに加えて、投稿者にも `like.receivedLikeCreated` などで届ける。2026-12-04 に、管理役が、2人のうち片方への配送が失敗したときの数え方を推奨案で決めた。後から変更できる判断である。コアは、そのイベント全体を失敗として数え、次の実行で両方に配送し直す。先に成功した受け手は同じイベントをもう一度受け取ることがあるので、プラグインは `event.id` で重複を除く。2つ目の続きの次の次の次の次の PR で入れた。
- いいねとリポストの取り消し。ローカルのアクターの取り消しだけを、2つ目の続きの次の PR で入れた。
- フォロー。この項目を書いた時点では、コアは承認と拒否をイベントで区別できなかった。`follow.followAccepted` は3つの場面で書かれていた。拒否とブロックによる解除は、`follow.undoFollowingProcessed` と同じ名前だった。2026-12-05 に、管理役が推奨案で、フォローの拒否を解除と別のドメインイベント `follow.followRejected` に分けると決めた。コアは、リモートのアクターがローカルのアクターのフォローの依頼を拒否したとき、`follow.undoFollowingProcessed` ではなく `follow.followRejected` を書く。表 `follows` に状態の列が無いので、承認済みのフォローを相手が Reject で外した場合も、コアは `follow.followRejected` を書く。ブロックによる解除、本人の解除、リモートのアクターの Undo は、この変更の後も、コアが `follow.undoFollowingProcessed` として書く。この変更は、プラグインにフォローのイベントを届けない。コアは、プラグインへの配送を後続の PR で入れる。コアは、拒否と解除が混ざった過去の `follow.undoFollowingProcessed` の行を、プラグインに届けない。2026-12-05 に、管理役が、フォローのイベントをプラグインに届ける前に、コアの記録を直す PR を先に出すと、推奨案で決めた。理由は、コアの記録から、だれがフォローを解除したかと、フォローの依頼を受けたことが読み取れないためである。コアの記録を直す PR は、ブロックによるフォローの解除を、解除と別のドメインイベント `follow.followRemovedByBlock` で記録する。主体の集約は Follow である。対象は、ローカルのアクターがブロックした場面と、リモートからブロックを受けた場面の両方である。このため、上に書いた「ブロックによる解除は `follow.undoFollowingProcessed` として書く」は、拒否を分けた PR の時点の記述である。コアの記録を直す PR の後は、本人の解除とリモートのアクターの Undo だけを、コアが `follow.undoFollowingProcessed` として書く。同じ PR は、リモートからのフォローとローカル同士のフォローでも、承認の前に `follow.followRequested` を記録する。コアは、`follow.followRequested` と `follow.followAccepted` を1つの batch で書く。コアの記録を直す PR は、プラグインにイベントを届けず、プラグイン API も変えない。コアの記録を直す PR は、#1071 で入れた。次の PR が、フォローのイベントを7つ届けた。本人の側は依頼、承認、解除の3つで、受け取った側は依頼、承認、拒否、解除の4つである。コアは、ブロックによる解除（`follow.followRemovedByBlock`）を、解除のイベントとして届けない。本人の側の拒否（`follow.localFollowRejected`）は、ローカルのアクターがフォローの依頼を拒否する機能（手動承認）ができたときに足す。コアは、#1071 の配備の完了時刻である 2026-12-04T17:23:49Z より前のフォローのドメインイベントを届けず、確定した位置を進める。この時刻は、#1071 の配備（run 47386365182）のステップ「Migrate D1 and deploy Worker」の完了時刻である。それより前の行は、ブロックによる解除と本人の解除の区別が無く、受けたフォローの依頼の記録も無いためである。受け手と名前は、「イベントカタログ」の小節に書く。plugin-api の版は、0.1.18 から 0.1.19 に上がる。
- ブロックとミュートの関係にある投稿へのいいね・リポストを届けるかどうか。2026-12-03 に「届ける」に決めた。理由は、イベントカタログの小節の「ブロックとミュートの扱い」に書く。
- consumer が例外（D1 のエラーなど）で止まったときの連続失敗回数。2026-12-05 に、管理役が、B18 の分割の4つ目の1本目の PR で、推奨案で決めた。この決定の前は、consumer が例外で止まったとき、連続失敗回数を数えなかった。同じイベントで決まって例外が出ると、5 回で飛ばす規則が働かず、毎分の送り直しが続いた。決めた内容は次のとおりである。
  - consumer が1件のイベントを処理している途中で例外が出たとき、コアは、そのイベントの失敗として、カーソルの連続失敗回数を数える。連続失敗回数が上限の 5 回に達したとき、コアは、ハンドラの失敗と同じく、そのイベントを飛ばして失敗を記録し、確定した位置を進める。理由は、決まって例外が出るイベントで、毎分の送り直しが続くことを防ぐためである。
  - コアは、この例外を、プラグイン単位の停止の失敗回数に数えない。理由は、コアの不具合や D1 の障害で、プラグインを停止しないためである。
  - コアは、イベントを読む段階の例外と、打ち切りを数えない。イベントを読む段階の例外は、メッセージのイベントを ID で読む処理（`readByIds`）と、メッセージ全体の投稿をまとめて引く処理（`postsResolver.resolve`）の例外である。この段階の例外では、コアは連続失敗回数を数えないので、例外が続く間、毎分の送り直しが上限なしに続く。
  - 却下した案の1つ目は、例外を数えない案である。これは決定前の扱いである。プラグインの外の一時的な障害で、イベントを飛ばさない利点がある。却下した理由は、決まって例外が出るイベントで送り直しが止まらず、後ろのイベントがプラグインに届かなくなることである。
  - 却下した案の2つ目は、例外をプラグイン単位の停止の失敗回数にも数える案である。障害が続くときに、プラグインの呼び出しを止められる利点がある。却下した理由は、プラグインに原因が無い障害でプラグインが停止し、停止の表示が利用者に、プラグインの不具合だと誤解させることである。
- 連続失敗の読み飛ばしの記録。2026-12-05 に、管理役が推奨案で決めた。コアは、連続失敗でイベントを飛ばしたとき、`plugin_failures` に理由 `skippedAfterConsecutiveFailures` で、飛ばす前の確定した位置から飛ばしたイベントの位置までを記録する。コアは、この記録とカーソルの前進を1回の batch で行う。管理画面の読み飛ばしの記録は、アーカイブによる読み飛ばしと連続失敗による読み飛ばしの両方を出す。
- `iori.config.ts` から外したハンドラのカーソルの行の掃除と、表 `plugin_failures` の保持期間。配送処理は、外したハンドラのカーソルの行を消さない。このため、アーカイブ処理は、外したハンドラのカーソルを毎回進め、表 `plugin_failures` に毎回1行を記録する。表 `plugin_failures` には保持期間が無い。この2つは、後続の変更で扱う。

## 結果

### メリット

- Workers の制約の内側で動く。`eval` も動的 import も使わず、ビルド時に静的 import で取り込むためである。
- 型でプラグインの互換を検査できる。プラグインは、プラグイン API のパッケージの型に対してビルドされる。
- 実行時の追加の費用がない。Worker Loader のような実行時の読み込みの仕組みを使わない。
- コアの書き込みの経路が、プラグインの失敗に影響されない。コアはプラグインを同期で呼ばず、ドメインイベントを書くだけである。
- ローカルアクターごとに機能を選べる。

### デメリット

- プラグインの追加と更新のたびに、ビルドと再配備が要る。
- プラグインは本体と同じ権限で動くので、信頼できるコードに限られる。
- プラグイン用の Queue が増える。Queues は Workers Free でも使える。現在の iori は cron 式を 7 つ使っており、Workers Free のアカウントあたりの上限 5 を超えている。ただし、移行後の cron 式は毎分、毎時、3時間ごとの3つになり、Workers Free の上限 5 に収まる。cron 式の数は移行前だけの理由であり、移行後に Workers Paid が要る理由は、Workers Free の1日 10,000 operations と CPU 時間 10 ms である。また iori はすでに Fedify の配送に Queue を使っている。さらに Workers Free の1日 10,000 operations は、毎分の配送処理がハンドラごとにメッセージを送り受け取ると不足するおそれがある。また Workers Free の CPU 時間 10 ms は、プラグインの処理に足りない。この ADR は Workers Paid を仮の前提にしている。Workers Paid を前提にするかは、ユーザーの判断待ちである。
- イベントの購読は、正常時に最大で 1〜2 分遅れる。ハンドラのメッセージを処理中の間は、配送処理が新しいメッセージを送らない。再試行中は、遅れがさらに延びる。

## 代替案

### 案1: 実行時にプラグインを読み込む

外部 URL からの動的 import、`eval`、Worker Loader で、実行時にプラグインを読み込む案である。

利点は、再配備なしでプラグインを足せることである。Worker Loader は、渡した binding だけに触れる隔離を提供する。

選ばなかった理由は、次のとおりである。`eval` と `new Function` はリクエストの処理中に禁止されている。動的 import は、配備したモジュールしか読めない。Worker Loader は open beta で Workers Paid 限定であり、2026-12-01 の時点で正式提供を告げる公式の発表が見つからなかった。Worker Loader が正式提供になったら、第三者のプラグインの隔離のために再検討する。

### 案2: プラグインを別の Worker にし、Service bindings の RPC で呼ぶ

利点は、プラグインが渡された binding にしか触れず、別に配備できることである。RPC に追加のリクエスト課金はない。

選ばなかった理由は、運用者がプラグインごとに Worker の設定と配備を管理する必要があるためである。D1 のテーブルの移行の責任も Worker ごとに分かれる。セルフホストの運用者の負担が大きい。

### 案3: Webhook だけを拡張の手段にする

利点は、プラグインの言語と置き場所を問わず、第三者のコードを本体の外に置けることである。

選ばなかった理由は、遅延と可用性が外部に依存し、ダイジェストの各段や設定画面のように本体のデータと描画に触れる拡張に使えないためである。Webhook は、決定のとおり、同梱プラグインの1つとして提供する。実装は B27 である。

### 案4: ストアの書き込み時に、同じ処理の中でプラグインのハンドラを同期で呼ぶ

利点は、遅延がなく、カーソルの表が要らないことである。

選ばなかった理由は、プラグインの失敗と遅延が、コアの書き込みとリクエストの応答時間に直接影響するためである。処理が途中で止まると、イベントがプラグインに届かない。

### 案5: ストアの書き込み時に Queue へ直接イベントを送る

利点は、毎分の読み取りが要らず、遅延が小さいことである。

選ばなかった理由は、D1 の書き込みと Queue への送信が1つのトランザクションにならないためである。片方だけが成功すると、イベントが失われるか、書き込まれていないイベントが届く。

### 案6: プラグインが任意の cron 式を登録する

利点は、プラグインが実行時刻を細かく選べることである。

選ばなかった理由は、プラグインごとに wrangler の cron 式が増え、Free のアカウントあたりの上限 5 にすぐ届くためである。ローカルアクターのタイムゾーンに合わせた配信は、cron 式では表せない。

### 案7: 現在のように wrangler の vars で機能を切り替える

利点は、仕組みが単純で、追加の表が要らないことである。

選ばなかった理由は、インスタンス全体で1つしか選べず、ローカルアクターごとの有効化ができないためである。変更のたびに再配備が要る。

### 案8: 実行時に SQL の表名を検査して、プラグインが自分のテーブルにだけ届くようにする

利点は、プラグインが本体のテーブルを読み書きできなくなり、`ctx.db` の隔離が強まることである。

選ばなかった理由は、SQL の解析が不完全になるためである。drizzle の `sql` テンプレートは、任意の SQL の断片を受け付ける。サブクエリ、WITH 句、別名、コメントを含む SQL から、コアが表名を漏れなく取り出すことは難しい。取り出しに漏れがあると、検査を通った SQL が本体のテーブルに届く。この場合、隔離しているという誤った安心を運用者に与える。このため、`ctx.db` は D1 全体に届くものとして扱い、運用者が `'db'` を宣言したプラグインを審査する。

## 未決事項

- Workers Paid を前提にするか。この ADR は Workers Paid を仮の前提にしている。Queues は Workers Free でも使える。しかし現在の iori は cron 式を 7 つ使っており、Workers Free のアカウントあたりの上限 5 を超えている。ただし、移行後の cron 式は毎分、毎時、3時間ごとの3つになり、Workers Free の上限 5 に収まる。cron 式の数は移行前だけの理由であり、移行後に Workers Paid が要る理由は、Workers Free の1日 10,000 operations と CPU 時間 10 ms である。また iori はすでに Fedify の配送に Queue を使っている。Workers Free の1日 10,000 operations と CPU 時間 10 ms は、プラグインの処理に不足するおそれがある。ユーザーの判断を待っている。
- Worker Loader の正式提供と、Workers Free での Queue consumer の CPU 時間。Worker Loader は、2026-12-01 の時点で、正式提供を告げる公式の発表が見つからなかった。正式提供になったら、案1を再検討する。Workers Free での Queue consumer の CPU 時間は、未確認である。
- `activityPub.inbox` と `scheduled` の consumer の処理時間。consumer は、メッセージを順に処理し、1通ごとに最大 30 秒かかる。成功するが遅いハンドラでは、1回の呼び出しの壁時計の上限に近づく。メッセージの処理の並列化か、バッチの件数の調整を、後続の PR で決める。

## 参考資料

- `docs/adr/002-aggregate-independence-no-cascade-delete.md`（集約の独立性）
- `src/scheduled/scheduledTasks.ts`（定期実行の表）
- `src/adaptor/d1/schema.ts`（`domain_events` と `local_actors` のスキーマ）
- `src/domain/domainEvent/domainEventArchive.ts`（アーカイブの伏せ字）
- `src/useCase/createDailyDigest.ts`（ダイジェストの生成）
- `src/useCase/aiAgent/agentTools.ts`（エージェントのツール）
- `src/workerEnv.ts`（env の型）
- https://developers.cloudflare.com/workers/platform/limits/
- https://developers.cloudflare.com/workers/platform/pricing/
- https://developers.cloudflare.com/queues/platform/limits/
- https://developers.cloudflare.com/queues/platform/pricing/
- https://developers.cloudflare.com/changelog/2026-02-04-queues-free-plan/
- https://developers.cloudflare.com/changelog/post/2026-03-24-dynamic-workers-open-beta
- https://developers.cloudflare.com/dynamic-workers/pricing

## 追記（2026-12-03）

配備の仕組みが、世代と受け入れ段階を前提にした仕組みから、単純な配備に変わった。この ADR の本文は、変わる前の仕組みの名前で書かれている。本文は書き換えず、この節で変更点を記録する。

- deploy-worker の読み戻しと、Terraform の apply はなくなった。配備は、`apps/iori/scripts/deploy.ts` が実行する。
- プラグインの migration を、本体の migration の後に適用する順序は、`deploy.ts` に引き継いだ。
- 本番の deploy の workflow は、`deploy-iori.yml` になった。
- 本文が参照する workflow `deploy-iori-worker-main.yml` と `cancel-superseded-iori-deploys.yml` も削除した。
- 本文が参照する手順書 `cloudflare-execution-guide.md` は削除した。配備の手順は `docs/operations/deploy.md` に書いている。
- Queue を足すときは、wrangler の設定のテンプレート `apps/iori/workers/iori/wrangler.deploy.template.jsonc` に、producer と consumer を書く。

## 追記（2026-12-04）

scripts の `.mjs` を `.ts` に書き換えた。本文は書き換えず、この節で変更点を記録する。

- 本文が参照するビルドの前処理 `apps/iori/scripts/plugin-migrations.mjs` は、`apps/iori/scripts/plugin-migrations.ts` になった。
- 本文が参照する wrangler の設定を生成するスクリプト `scripts/render-worker-config.mjs` は、配備の仕組みの変更で削除した。wrangler の設定は `apps/iori/scripts/deploy.ts` がテンプレートから生成する。
