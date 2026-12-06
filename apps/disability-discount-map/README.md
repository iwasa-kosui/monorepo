# 障害者割引マップ

OpenStreetMap（OSM）に登録された障害者割引・無料の情報を、ジャンルごとに地図で探すサイト。

## 仕組み

- Cloudflare Workers の `/api/places` が Overpass API から日本周辺の該当データを取り、エッジにキャッシュする（6 時間で取り直し、失敗したら古いデータを返す）
- API が使えないときは、画面がビルド時の `public/places.snapshot.json` を読む
- 地図は Leaflet と OSM のタイル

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
pnpm snapshot     # スナップショットを取り直す
pnpm deploy       # wrangler deploy
```

main に入ると `.github/workflows/deploy-disability-discount-map.yml` がデプロイする。
リポジトリのシークレット `DISABILITY_DISCOUNT_MAP_CLOUDFLARE_DEPLOY_API_TOKEN`（Workers Scripts の編集権限）と `CLOUDFLARE_ACCOUNT_ID` が要る。
