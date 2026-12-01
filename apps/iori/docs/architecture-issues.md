# iori（庵）アーキテクチャ課題一覧

**作成日**: 2026-01-24
**更新日**: 2026-12-01
**バージョン**: 1.1

---

## 概要

本ドキュメントでは、CLAUDE.mdで定義された開発方針と現在の実装状況を照らし合わせ、アーキテクチャ上の課題を重要度順に整理します。未実装機能ではなく、**既存コードの設計・実装品質**に焦点を当てています。

解消済みの課題は削除し、未解消の2件だけを残しています。

---

## 課題サマリー

|   重要度   | 課題ID  | 課題                           | カテゴリ   | 影響範囲          |
| :--------: | ------- | ------------------------------ | ---------- | ----------------- |
|  **High**  | ARCH-03 | 通知テーブルの外部キー制約欠如 | スキーマ   | データ整合性      |
| **Medium** | ARCH-06 | ストアインターフェースの不統一 | 型システム | Image/LinkPreview |

---

## High（早期対応推奨）

データ整合性やエラー処理に影響する問題。

### ARCH-03: 通知テーブルの外部キー制約欠如

**カテゴリ**: スキーマ
**影響範囲**: データ整合性

#### 現状

`notificationLikesTable`および`notificationRepliesTable`で、投稿への外部キー制約が欠落している。

**ファイル位置**:

- `src/adaptor/d1/schema.ts:313-317` (notificationLikesTable)
- `src/adaptor/d1/schema.ts:400-408` (notificationRepliesTable)

#### 問題のコード

```typescript
// notificationLikesTable
likedPostId: text('likedPostId').notNull(),  // ← .references(() => postsTable.postId) がない

// notificationRepliesTable
replyPostId: text('replyPostId').notNull(),     // ← 同上
originalPostId: text('originalPostId').notNull(),  // ← 同上
```

#### 問題点

1. **孤立レコード**: 投稿削除時に参照先が存在しないレコードが残る
2. **データベース整合性**: RDBMS本来の参照整合性が機能しない
3. **デバッグ困難**: 存在しない投稿IDを持つ通知を検出しにくい

#### 推奨対応

1. スキーマに外部キー制約を追加
2. マイグレーションで既存の孤立レコードをクリーンアップ
3. `ON DELETE CASCADE`または`ON DELETE SET NULL`を設定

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

## 改訂履歴

| 日付       | バージョン | 変更内容                                           |
| ---------- | ---------- | -------------------------------------------------- |
| 2026-01-24 | 1.0        | 初版作成                                           |
| 2026-12-01 | 1.1        | 解消済みの課題を削除し、ARCH-03とARCH-06だけを残す |
