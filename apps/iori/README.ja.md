# iori（庵）

Fediverseに接続された個人向けナレッジ管理プラットフォーム

> **庵（いおり）** — 静かに思索し、知を紡ぎ、世界と繋がる小さな隠れ家

## コンセプト

ioriは、日々の思考を記録・整理するだけでなく、Fediverseを通じて**他者の知識を収集**し、自分の知識を**発信**もできる「**集合知に接続されたセカンドブレイン**」を提供します。

### なぜ作るのか

- 大規模プラットフォームに依存せず、**自分だけの知識基盤**を持ちたい
- 思考を流さず、**蓄積・整理・体系化**したい
- Fediverseから**他者の知識を収集**し、自分の知識と融合させたい
- 必要に応じて、蓄積した知識を**発信・共有**したい

## 主要機能

### 知識の収集

| 機能                | 説明                                             | 状態   |
| ------------------- | ------------------------------------------------ | ------ |
| フォロー            | 興味のあるユーザーを購読し、継続的にノートを受信 | 実装済 |
| ブックマーク        | 有用なノートを保存し、後で参照・整理             | 実装済 |
| 引用                | 他者のノートに自分の思考を加えて取り込み         | 実装済 |
| Blueskyタイムライン | Blueskyのタイムラインを取り込み                  | 実装済 |
| タイムライン要約    | AIでタイムラインを要約                           | 実装済 |
| 翻訳                | AIでノートを翻訳                                 | 実装済 |
| 日次ダイジェスト    | AIで日次ダイジェストを生成                       | 実装済 |

### 知識の蓄積・整理

| 機能     | 説明                             | 状態   |
| -------- | -------------------------------- | ------ |
| ノート   | 思いつきの記録、メモ（短文）     | 実装済 |
| スレッド | ノートへのリプライで思考を展開   | 実装済 |
| 手記     | スレッドをまとめた長文コンテンツ | 実装済 |
| 検索     | 投稿本文を部分一致で検索         | 実装済 |
| タグ     | ノート・手記をタグで分類         | 未実装 |

### 知識の発信

| 機能               | 説明                                         | 状態   |
| ------------------ | -------------------------------------------- | ------ |
| ActivityPub連携    | Mastodon、Misskeyなどと相互運用              | 実装済 |
| いいね・リポスト   | 他者のノートに反応                           | 実装済 |
| 絵文字リアクション | カスタム絵文字で反応                         | 実装済 |
| 通知               | フォロー・いいね・リプライ通知、Web Push対応 | 実装済 |
| Bluesky同時投稿    | ノートをBlueskyへ同時に投稿                  | 実装済 |
| Mastodon互換API    | Mastodon用クライアントアプリから利用可能     | 実装済 |
| AI bot             | メンションにAIが答える                       | 実装済 |

### アカウントと安全

| 機能         | 説明                           | 状態   |
| ------------ | ------------------------------ | ------ |
| パスキー認証 | パスキーでログイン             | 実装済 |
| ミュート     | ユーザーの投稿を非表示にする   | 実装済 |
| ブロック     | ユーザーとのやり取りを拒否する | 実装済 |

## 技術スタック

| カテゴリ        | 技術                                                     |
| --------------- | -------------------------------------------------------- |
| Runtime         | Cloudflare Workers                                       |
| Framework       | [Hono](https://hono.dev/)                                |
| Federation      | [Fedify](https://fedify.dev/)                            |
| Database        | Cloudflare D1 + [Drizzle ORM](https://orm.drizzle.team/) |
| Storage / Queue | Cloudflare R2, KV, Queues                                |
| AI              | Workers AI                                               |
| Validation      | [Zod](https://zod.dev/)                                  |
| Build           | [Vite](https://vite.dev/)                                |

## セットアップ

### 必要環境

- Node.js 24.x
- pnpm

ローカルの Worker は、`wrangler dev` が提供するローカルの D1、R2、KV、Queues のエミュレーションで動作します。Cloudflare アカウントと外部のデータベースは必要ありません。

### インストール

以下のコマンドは `apps/iori` ディレクトリで実行します。

1. 依存関係をインストール

```bash
pnpm install
```

2. ワークスペースパッケージ `result` をビルド

```bash
pnpm --filter result run build
```

3. ローカルの D1 に D1 マイグレーションを適用

```bash
pnpm d1:migrate:local
```

このコマンドは、`drizzle-d1/` のマイグレーションをローカルの D1 データベース `iori-local` に適用します。

4. ローカルの Worker を起動

```bash
pnpm dev:worker
```

このコマンドは、クライアントのアセットをビルドしてから、`workers/iori/wrangler.local.jsonc` を指定して `wrangler dev` を起動します。ローカル用の設定では、`ORIGIN` を `http://localhost:8787` にしています。

5. 最初のアカウントを登録

ブラウザで `http://localhost:8787/sign-up?invite=local-dev-owner-invite-code` を開き、ユーザー名とパスワードを入力します。`local-dev-owner-invite-code` は、`workers/iori/wrangler.local.jsonc` の `IORI_OWNER_INVITE_CODE` の値です。最初のアカウントは管理者になります。このコードはローカルの開発だけに使います。

## 開発

```bash
# ローカルの Worker を起動
pnpm dev:worker

# ローカルの D1 にマイグレーションを適用
pnpm d1:migrate:local

# result ワークスペースパッケージをビルド
pnpm --filter result run build

# Pull Request を出す前に実行するチェック
pnpm typecheck
pnpm lint
pnpm format:check
pnpm test:ci
pnpm test:workerd
pnpm build
```

Lint とフォーマットのエラーは、`pnpm lint:fix` と `pnpm format` で直せます。

自分の Cloudflare アカウントに iori を配備する手順は、[iori の配備](docs/operations/deploy.md)を参照してください。

## アーキテクチャ

```
src/
├── adaptor/       # インフラ層（ルーティング、DB、フェデレーション）
├── domain/        # ドメインモデル、ビジネスロジック
├── useCase/       # アプリケーションユースケース
├── ui/            # UIコンポーネント、ページ
├── federation.ts  # ActivityPub設定
└── worker.ts      # Worker のエントリポイント
```

## ドキュメント

詳細なドキュメントは `docs/` ディレクトリを参照してください。

### RDRA（要件定義）

| ドキュメント                                          | 内容                                     |
| ----------------------------------------------------- | ---------------------------------------- |
| [System Value](docs/rdra/system-value.md)             | プロダクトビジョン、アクター、要求・要件 |
| [System Environment](docs/rdra/system-environment.md) | 利用シーン、ビジネスユースケース         |
| [Information Model](docs/rdra/information-model.md)   | ドメインモデル、集約、イベント           |
| [State Model](docs/rdra/state-model.md)               | 状態遷移、ビジネスルール                 |

### 開発者向け

| ドキュメント     | 内容                   |
| ---------------- | ---------------------- |
| [ADR](docs/adr/) | アーキテクチャ決定記録 |

## 用語集

| 用語         | 定義                                 |
| ------------ | ------------------------------------ |
| **ノート**   | 日々の思考を記録する短いテキスト     |
| **スレッド** | ノートへのリプライの連鎖。思考の展開 |
| **手記**     | スレッドをまとめたもの。思考の軌跡   |

## ライセンス

iori は [MIT License](LICENSE) で公開しています。同梱している第三者の著作物は [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) を参照してください。

脆弱性の報告は [SECURITY.md](SECURITY.md) を、貢献の方法は [CONTRIBUTING.md](CONTRIBUTING.md) を参照してください。
