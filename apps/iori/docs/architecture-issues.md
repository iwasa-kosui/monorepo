# iori（庵）アーキテクチャ課題一覧

**作成日**: 2026-01-24
**更新日**: 2026-12-01
**バージョン**: 1.1

---

## 概要

本ドキュメントでは、CLAUDE.mdで定義された開発方針と現在の実装状況を照らし合わせ、アーキテクチャ上の課題を重要度順に整理します。未実装機能ではなく、**既存コードの設計・実装品質**に焦点を当てています。

この文書から、解消済みの課題を削除しました。一部だけが残る課題（ARCH-02、ARCH-07、ARCH-09）は、残っている範囲に絞って書き直しました。通知テーブルの外部キーは [ADR-002](adr/002-aggregate-independence-no-cascade-delete.md) の決定により付けないので、課題から外しました。

---

## 課題サマリー

|    重要度    | 課題ID  | 課題                           | カテゴリ       | 影響範囲          |
| :----------: | ------- | ------------------------------ | -------------- | ----------------- |
| **Critical** | ARCH-02 | 同時いいねの競合               | 並行性         | エンゲージメント  |
|  **Medium**  | ARCH-06 | ストアインターフェースの不統一 | 型システム     | Image/LinkPreview |
|  **Medium**  | ARCH-07 | 削除処理のパフォーマンス問題   | パフォーマンス | 手記の削除        |
|   **Low**    | ARCH-09 | イベント記録順序の問題         | イベント駆動   | 障害復旧          |

---

## Critical（即時対応推奨）

システムの整合性に直接影響する重大な問題。

### ARCH-02: 同時いいねの競合

**カテゴリ**: 並行性
**影響範囲**: エンゲージメント統計

#### 現状

`likes`テーブルの一意制約`like_actor_post_unique`（actorId と postId の組）が、同じ投稿への重複したいいねを防ぐ。しかし、いいねのストアは一意制約違反を捕捉しない。同じアクターが同じ投稿に同時にいいねを送ると、`AlreadyLikedError`ではなくD1の例外が上がる。

**ファイル位置**:

- `src/adaptor/d1/schema.ts:215` (`like_actor_post_unique`)
- `src/adaptor/d1/like/localLikeCreatedStore.ts:9-22`
- `src/adaptor/d1/like/remoteLikeCreatedStore.ts:8-32`

ブックマークのストアは、同じ種類の違反をドメインのエラーに変換している。

- `src/adaptor/d1/bookmark/bookmarkCreatedStore.ts:24-28`

#### 問題点

1. **エラー型の不一致**: 呼び出し側は`AlreadyLikedError`を処理するが、競合したときはこのエラーが返らない
2. **処理の不統一**: ブックマークのストアは違反を変換するが、いいねのストアは変換しない

#### 推奨対応

いいねのストアでも、一意制約違反を捕捉して`AlreadyLikedError`に変換する。

---

## Medium（計画的対応）

保守性やパフォーマンスに影響する問題。

### ARCH-06: ストアインターフェースの不統一

**カテゴリ**: 型システム
**影響範囲**: Image、LinkPreview集約

#### 現状

ほとんどのストアは`Agg.Store<T>`インターフェースに従っているが、`PostImageCreatedStore`、`LinkPreviewCreatedStore`、`LinkPreviewsDeletedStore`は独自の型定義を使用。

**ファイル位置**:

- `src/domain/image/image.ts:21-23`
- `src/domain/linkPreview/linkPreview.ts:24-30`

```typescript
// 標準パターン（他の集約）
type Store<T extends DomainEvent> = Readonly<{
  store: (...events: readonly T[]) => ResultAsync<void, never>;
}>;

// 非標準パターン（Image）
export type PostImageCreatedStore = {
  store: (images: PostImage[]) => Promise<void>; // ← ResultAsyncではなくPromise
};
```

#### 問題点

1. **一貫性の欠如**: 呼び出し側で異なるエラーハンドリングが必要
2. **テストの複雑化**: モック作成時に異なるインターフェースを考慮
3. **拡張性の低下**: 将来的なエラー型追加が困難

#### 推奨対応

`PostImageCreatedStore`、`LinkPreviewCreatedStore`、`LinkPreviewsDeletedStore`を標準パターンに統一。

---

### ARCH-07: 削除処理のパフォーマンス問題

**カテゴリ**: パフォーマンス
**影響範囲**: 手記の削除

#### 現状

`articleDeletedStore`が、イベントごとにループの中で`db.batch`を呼ぶ。1回の`db.batch`は、1件の削除と1件のイベント記録を含む。

**ファイル位置**:

- `src/adaptor/d1/article/articleDeletedStore.ts:11-16`

```typescript
for (const event of events) {
  await db.batch([
    db.delete(articlesTable).where(
      eq(articlesTable.articleId, event.eventPayload.articleId),
    ),
    db.insert(domainEventsTable).values(toD1DomainEventRow(event)),
  ]);
}
```

#### 問題点

1. **往復回数の増加**: N件の削除に対して、D1への往復がN回かかる
2. **原子性の欠如**: 途中の`db.batch`が失敗すると、それ以前のイベントの削除だけが確定する

#### 推奨対応

全イベントの削除とイベント記録を、1回の`db.batch`にまとめる。

---

## Low（将来的改善）

現時点では影響が小さいが、将来的に問題となる可能性がある。

### ARCH-09: イベント記録順序の問題

**カテゴリ**: イベント駆動
**影響範囲**: 障害復旧、監査

#### 現状

`webAuthnChallengeConsumer`が、challenge の削除とは別のステートメントで、ドメインイベントを記録する。

**ファイル位置**:

- `src/adaptor/d1/passkey/webAuthnChallengeConsumer.ts:11-24`

```typescript
const [row] = await db.delete(webauthnChallengesTable)
  .where(eq(webauthnChallengesTable.challengeId, challengeId))
  .returning();
// ...
await db.insert(domainEventsTable).values(
  toD1DomainEventRow(WebAuthnChallenge.consume(now)(challenge)),
);
```

#### 問題点

1. **障害時の整合性**: 削除の後でイベントの記録が失敗すると、challenge は消えているのにイベントが残らない
2. **リプレイ不可**: イベントログから状態を復元すると、消費された challenge が欠ける

#### 推奨対応

challenge の削除とイベントの記録を、同じ`db.batch`に入れる。

---

## 改訂履歴

| 日付       | バージョン | 変更内容                                                                                      |
| ---------- | ---------- | --------------------------------------------------------------------------------------------- |
| 2026-01-24 | 1.0        | 初版作成                                                                                      |
| 2026-12-01 | 1.1        | 解消済みの課題を削除し、ARCH-02、06、07、09を残す。ARCH-03は ADR-002 の決定により課題から外す |
