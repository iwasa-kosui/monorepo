# kosui-me-cms

kosui.me の記事を、スマホや PC のブラウザで書いて公開する CMS。<https://cms.kosui.me> で動く。

## 仕組み

- 記事の正本は、これまでと同じ `apps/kosui-me/src/content/` の MDX。CMS は GitHub の API でそれを読み書きする
- 書きかけの記事は、Durable Object に非公開で保存する。リポジトリは公開なので、最初に push するまで Git には置かない
- 「push してプレビューを作る」は、`cms/` で始まるブランチに push して PR を作る。`preview-kosui-me.yml` が確認用の URL に配備する
- 「kosui.me に公開する」は、その PR を main に merge する。`deploy-kosui-me.yml` がサイトを更新する
- 一覧でブランチを選ぶと、開いている PR の記事を編集して、同じブランチに push できる
- push 先のブランチが決まっている記事（ブランチを選んで開いた記事と、一度 push した記事）は、書く手が止まって 30 秒たつと自動で push する。Durable Object のアラームで行うので、画面を閉じても進む。失敗は編集画面と一覧に出す
- push 済みの記事を開くと、ブランチにあるほかの場所での変更を取り込む

## MDX の扱い

- 本文はブロックごとに読み込み、編集しなかったブロックは元の書き方のまま書き戻す
- 編集画面で扱えない構文（コンポーネント、import、脚注など）は、元の MDX を持つブロックとして表示する
- 公開済みのすべての記事が壊れないことを、`src/markdown/document.test.ts` で確かめている

## 見た目

編集画面は、記事のページと同じ組み方にする。波打ち際は `apps/kosui-me/src/components/ShoreHero/` の実装をそのまま使い、本文の余白と文字の大きさは `global.css` の `.prose` に合わせる。

## ログイン

GitHub App の OAuth でログインする。使えるのは `wrangler.jsonc` の `OWNER_GITHUB_ID` のアカウントだけ。

App がまだないとき、または消してしまったときは、<https://cms.kosui.me/setup> で作る。ほかの人が作った App は登録されない。

## 開発

```bash
# 端末 1: 手元の記事を持つ、GitHub の代わりのサーバー
pnpm --filter kosui-me-cms run dev:github
# 端末 2: http://localhost:8788
pnpm --filter kosui-me-cms run dev
```

## 配備

main に入ると `deploy-kosui-me-cms.yml` が配備する。Cloudflare のトークンは、必要な権限が同じ disability-discount-map の `DISABILITY_DISCOUNT_MAP_CLOUDFLARE_DEPLOY_API_TOKEN` を使う（権限は `apps/disability-discount-map/README.md`）。このトークンを作り直すと、両方の配備に影響する。

手元から配備するときは `pnpm --filter kosui-me-cms run deploy` を使う。
