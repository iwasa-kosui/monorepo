# monorepo

pnpm workspaces を使用したモノレポプロジェクトです。

## プロジェクト構造

```
.
├── apps/
├── deploy/
│   └── iori/        # blog.kosui.me に配備する iori のコミット
├── packages/
│   ├── pipe/        # パイプユーティリティ
│   └── result/      # Result 型ライブラリ
└── talks/           # プレゼンテーション資料
```

## 必要条件

- Node.js 24.12.0
- pnpm 10.12.4

## セットアップ

```bash
# 依存関係のインストール
pnpm install

# packages/result のビルド（他のパッケージが依存）
pnpm run build --filter @iwasa-kosui/result
```

## 開発コマンド

各パッケージのディレクトリで以下のコマンドを実行できます。

```bash
# 型チェック
pnpm exec tsc --noEmit

# テスト
pnpm test

# 開発サーバー起動
pnpm dev
```

## パッケージ詳細

### @iwasa-kosui/result

Railway Oriented Programming をサポートする Result 型ライブラリです。neverthrow に似た API を提供します。

### @iwasa-kosui/pipe

関数合成のためのパイプユーティリティです。

### iori

[Fedify](https://fedify.dev/) を使用した ActivityPub 対応のマイクロブログアプリケーションです。コードは [iwasa-kosui/iori](https://github.com/iwasa-kosui/iori) で開発しています。このリポジトリは、`deploy/iori/source.json` が指すコミットを blog.kosui.me に配備します。

## 開発方針

開発方針の詳細は [CLAUDE.md](./CLAUDE.md) を参照してください。

- Schema-Driven Development with Zod
- Always-Valid Domain Model
- Railway Oriented Programming with neverthrow
- Event-Driven Design

## CI/CD

- GitHub Actions による自動テスト・型チェック
- blog.kosui.me への iori の自動デプロイ（`deploy/iori/source.json` の変更時）

## ライセンス

ISC
