export type Tone = 'problem' | 'ok';
export type Lane = { readonly id: string; readonly name: string; readonly kind: 'person' | 'system' | 'table' };
export type Callout = { readonly tone: Tone; readonly label: string; readonly text: string };
export type Step =
  | {
    readonly type: 'message';
    readonly from: string;
    readonly to: string;
    readonly text: string;
    readonly style?: 'call' | 'return' | 'fail';
    readonly callout?: Callout;
  }
  | { readonly type: 'note'; readonly lane: string; readonly text: string; readonly callout?: Callout }
  | { readonly type: 'divider'; readonly text: string };
export type Frame = { readonly label: string; readonly from: number; readonly to: number };
export type Sequence = {
  readonly id: string;
  readonly label: string;
  readonly lanes: readonly Lane[];
  readonly steps: readonly Step[];
  readonly frame?: Frame;
};

export const cancelInquirySequence: Sequence = {
  id: 'cancel-inquiry',
  label: '来院のキャンセルについての問い合わせに、回答できなかった流れの図',
  lanes: [
    { id: 'clinic', name: '動物病院', kind: 'person' },
    { id: 'support', name: 'カスタマーサポート', kind: 'person' },
    { id: 'app', name: '予約システム', kind: 'system' },
    { id: 'visits', name: '`visits` テーブル', kind: 'table' },
  ],
  steps: [
    {
      type: 'message',
      from: 'app',
      to: 'visits',
      text: '`cancelVisit` が `status` を `cancelled` に更新',
      style: 'call',
      callout: { tone: 'problem', label: '課題', text: 'キャンセルした人と理由を保存していない' },
    },
    { type: 'divider', text: '後日' },
    { type: 'message', from: 'clinic', to: 'support', text: '誰が、なぜキャンセルしたのか', style: 'call' },
    { type: 'message', from: 'support', to: 'app', text: '調査を依頼', style: 'call' },
    {
      type: 'message',
      from: 'visits',
      to: 'app',
      text: '`status` が `cancelled` であることだけ',
      style: 'return',
    },
    { type: 'message', from: 'support', to: 'clinic', text: '回答できない', style: 'fail' },
  ],
};

export const cancelDecisionSequence: Sequence = {
  id: 'cancel-decision',
  label: '来院の更新と、キャンセルの記録の追記を、同じトランザクションで実行する図',
  lanes: [
    { id: 'caller', name: '呼び出し元', kind: 'system' },
    { id: 'app', name: '`cancelVisit`', kind: 'system' },
    { id: 'visits', name: '`visits` テーブル', kind: 'table' },
    { id: 'records', name: '`visit_cancellations` テーブル', kind: 'table' },
  ],
  steps: [
    { type: 'message', from: 'caller', to: 'app', text: '理由と、キャンセルした人を渡す', style: 'call' },
    { type: 'message', from: 'app', to: 'visits', text: '`status` を `cancelled` に更新', style: 'call' },
    {
      type: 'message',
      from: 'app',
      to: 'records',
      text: '人、理由、日時を1行追記',
      style: 'call',
      callout: { tone: 'ok', label: '欠落しない', text: 'どちらかが失敗すると、両方をロールバックする' },
    },
  ],
  frame: { label: '同じトランザクション', from: 1, to: 2 },
};

export const cancelAppendInUpdateSequence: Sequence = {
  ...cancelDecisionSequence,
  id: 'cancel-append-in-update',
  steps: [
    ...cancelDecisionSequence.steps.map((step): Step => {
      if (step.type === 'divider') return step;
      const { callout: _callout, ...rest } = step;
      return rest;
    }),
    { type: 'note', lane: 'records', text: 'コミット' },
  ],
  frame: { label: 'トランザクション', from: 1, to: 3 },
};

export const externalCancelProblemSequence: Sequence = {
  id: 'external-cancel-problem',
  label: '予約サイトから届いたキャンセルを、予約システムが反映できなかった流れの図',
  lanes: [
    { id: 'owner', name: '飼い主', kind: 'person' },
    { id: 'site', name: '予約サイト', kind: 'system' },
    { id: 'app', name: '予約システム', kind: 'system' },
  ],
  steps: [
    { type: 'message', from: 'owner', to: 'site', text: '来院をキャンセル', style: 'call' },
    { type: 'note', lane: 'site', text: 'キャンセル済みになる' },
    { type: 'message', from: 'site', to: 'app', text: 'キャンセルを送信', style: 'call' },
    {
      type: 'note',
      lane: 'app',
      text: '診察が終わった来院なので、反映できない。診察済みのまま',
      callout: {
        tone: 'problem',
        label: '課題',
        text: '反映できなかったキャンセルを、届いていないキャンセルと区別できない',
      },
    },
    { type: 'divider', text: '後日' },
    { type: 'message', from: 'owner', to: 'app', text: 'キャンセルになっていない', style: 'call' },
    { type: 'message', from: 'app', to: 'owner', text: '届いたかどうかを回答できない', style: 'fail' },
  ],
};

export const externalCancelDecisionSequence: Sequence = {
  id: 'external-cancel-decision',
  label: '予約サイトから届いた事実と、取り込み結果を、同じトランザクションで記録する図',
  lanes: [
    { id: 'site', name: '予約サイト', kind: 'system' },
    { id: 'app', name: '予約システム', kind: 'system' },
    { id: 'events', name: '`business_events` テーブル', kind: 'table' },
    { id: 'visits', name: '`visits` テーブル', kind: 'table' },
  ],
  steps: [
    { type: 'message', from: 'site', to: 'app', text: 'キャンセルを送信', style: 'call' },
    {
      type: 'message',
      from: 'app',
      to: 'events',
      text: '`ExternalCancellationReceived`（届いた内容だけ）',
      style: 'call',
      callout: { tone: 'ok', label: '届いた事実', text: '反映できなくても、届いたことが残る' },
    },
    { type: 'divider', text: 'キャンセルできた場合' },
    { type: 'message', from: 'app', to: 'events', text: '`VisitCancelled`', style: 'call' },
    { type: 'message', from: 'app', to: 'visits', text: 'キャンセル済みに更新', style: 'call' },
    { type: 'divider', text: 'キャンセルできなかった場合' },
    {
      type: 'message',
      from: 'app',
      to: 'events',
      text: '`ExternalCancellationRejected`（理由）',
      style: 'call',
    },
    { type: 'note', lane: 'visits', text: '状態は変えない' },
  ],
  frame: { label: '同じトランザクション', from: 1, to: 7 },
};

export const externalImportRequestDecisionSequence: Sequence = {
  id: 'external-import-request-decision',
  label:
    '予約サイトから届いた内容を、検証する前に取り込み依頼の業務イベントとして記録し、別のトランザクションで検証して、取り込み結果を記録する図',
  lanes: externalCancelDecisionSequence.lanes,
  steps: [
    { type: 'message', from: 'site', to: 'app', text: 'キャンセルを送信', style: 'call' },
    {
      type: 'message',
      from: 'app',
      to: 'events',
      text: '`ImportRequestCreated`（届いたままの内容）',
      style: 'call',
      callout: { tone: 'ok', label: '届いた事実', text: '検証できなくても、届いたことが残る' },
    },
    { type: 'note', lane: 'events', text: '対象は、来院ではなく、取り込み依頼' },
    { type: 'note', lane: 'app', text: '届いた内容を検証する' },
    { type: 'divider', text: 'キャンセルできた場合' },
    { type: 'message', from: 'app', to: 'visits', text: 'キャンセル済みに更新', style: 'call' },
    { type: 'message', from: 'app', to: 'events', text: '`VisitCancelled`', style: 'call' },
    { type: 'message', from: 'app', to: 'events', text: '`ImportRequestApplied`', style: 'call' },
    { type: 'divider', text: '検証に失敗した場合、キャンセルできなかった場合' },
    {
      type: 'message',
      from: 'app',
      to: 'events',
      text: '`ImportRequestRejected`（理由）',
      style: 'call',
    },
    { type: 'note', lane: 'visits', text: '状態は変えない' },
  ],
  frame: { label: '別のトランザクション', from: 3, to: 10 },
};

export const auditReasonSequence: Sequence = {
  id: 'audit-reason',
  label: '監査ログに残っている変更の理由を、回答できない流れの図',
  lanes: [
    { id: 'it', name: '情シス', kind: 'person' },
    { id: 'dev', name: '開発者', kind: 'person' },
    { id: 'audit', name: '`audit_logs` テーブル', kind: 'table' },
    { id: 'events', name: '`business_events` テーブル', kind: 'table' },
  ],
  steps: [
    { type: 'message', from: 'it', to: 'dev', text: 'この変更の理由を確認したい', style: 'call' },
    { type: 'message', from: 'dev', to: 'audit', text: '変更を参照', style: 'call' },
    {
      type: 'message',
      from: 'audit',
      to: 'dev',
      text: '変更前後の値と操作者',
      style: 'return',
      callout: { tone: 'problem', label: '課題', text: '業務上の理由は持たない' },
    },
    { type: 'message', from: 'dev', to: 'events', text: '理由を参照', style: 'call' },
    {
      type: 'message',
      from: 'events',
      to: 'dev',
      text: '来院のキャンセルの理由だけ',
      style: 'return',
      callout: { tone: 'problem', label: '課題', text: '診察の完了は、まだ記録していない' },
    },
  ],
};

export const cancelToLogSequence: Sequence = {
  id: 'cancel-to-log',
  label: '来院の更新をトランザクションの中でコミットし、キャンセルした人と理由をトランザクションの外でログに出力する図',
  lanes: [
    { id: 'caller', name: '呼び出し元', kind: 'system' },
    { id: 'app', name: '`cancelVisit`', kind: 'system' },
    { id: 'visits', name: '`visits` テーブル', kind: 'table' },
    { id: 'log', name: 'ログ', kind: 'system' },
  ],
  steps: [
    { type: 'message', from: 'caller', to: 'app', text: '理由と、キャンセルした人を渡す', style: 'call' },
    { type: 'message', from: 'app', to: 'visits', text: '`status` を `cancelled` に更新', style: 'call' },
    { type: 'note', lane: 'visits', text: 'コミット' },
    { type: 'divider', text: 'トランザクションの外' },
    { type: 'message', from: 'app', to: 'log', text: 'キャンセルした人と理由を出力', style: 'call' },
  ],
  frame: { label: 'トランザクション', from: 1, to: 2 },
};

export const cancelInVisitsSequence: Sequence = {
  id: 'cancel-in-visits',
  label: '来院の行の状態と、同じ行のキャンセルした人と理由の列を、1つのトランザクションで更新する図',
  lanes: [
    { id: 'caller', name: '呼び出し元', kind: 'system' },
    { id: 'app', name: '`cancelVisit`', kind: 'system' },
    { id: 'visits', name: '`visits` テーブル', kind: 'table' },
  ],
  steps: [
    { type: 'message', from: 'caller', to: 'app', text: '理由と、キャンセルした人を渡す', style: 'call' },
    {
      type: 'message',
      from: 'app',
      to: 'visits',
      text: '`status` を `cancelled` に更新し、同じ行のキャンセルした人と理由の列も更新',
      style: 'call',
    },
    { type: 'note', lane: 'visits', text: 'コミット' },
  ],
  frame: { label: 'トランザクション', from: 1, to: 2 },
};

export const cancelByDbFeatureSequence: Sequence = {
  id: 'cancel-by-db-feature',
  label: 'アプリケーションは来院を更新するだけで、DB の機能が変更前後の値を自動で記録する図',
  lanes: [
    { id: 'caller', name: '呼び出し元', kind: 'system' },
    { id: 'app', name: '`cancelVisit`', kind: 'system' },
    { id: 'visits', name: '`visits` テーブル', kind: 'table' },
    { id: 'dbfeature', name: 'DB の機能', kind: 'system' },
  ],
  steps: [
    { type: 'message', from: 'caller', to: 'app', text: 'キャンセルを依頼', style: 'call' },
    { type: 'message', from: 'app', to: 'visits', text: '`status` を `cancelled` に更新', style: 'call' },
    { type: 'note', lane: 'app', text: '記録のコードは持たない' },
    { type: 'message', from: 'visits', to: 'dbfeature', text: '変更前後の値を自動で記録', style: 'call' },
  ],
};

export const rebuildSystemSequence: Sequence = {
  id: 'rebuild-system',
  label: '予約、受付、診察の完了、キャンセルのすべての更新処理を、記録を残す新しい実装に一度に置き換える図',
  lanes: [
    { id: 'caller', name: '呼び出し元', kind: 'system' },
    { id: 'current', name: '現在の実装', kind: 'system' },
    { id: 'next', name: '記録を残す新しい実装', kind: 'system' },
  ],
  steps: [
    { type: 'message', from: 'caller', to: 'current', text: '予約、受付、診察の完了、キャンセルの更新', style: 'call' },
    { type: 'divider', text: 'すべての更新処理を、一度に置き換える' },
    { type: 'message', from: 'caller', to: 'next', text: '予約の更新', style: 'call' },
    { type: 'message', from: 'caller', to: 'next', text: '受付の更新', style: 'call' },
    { type: 'message', from: 'caller', to: 'next', text: '診察の完了の更新', style: 'call' },
    { type: 'message', from: 'caller', to: 'next', text: 'キャンセルの更新', style: 'call' },
    { type: 'note', lane: 'next', text: '更新のたびに、記録を残す' },
  ],
};

const withoutCallouts = (steps: readonly Step[]): Step[] =>
  steps.map((step): Step => {
    if (step.type === 'divider') return step;
    const { callout: _callout, ...rest } = step;
    return rest;
  });

const recordWriters: readonly Lane[] = [
  { id: 'cancel', name: '`cancelVisit`', kind: 'system' },
  { id: 'complete', name: '`completeVisit`', kind: 'system' },
];

export const recordInJsonPayloadSequence: Sequence = {
  id: 'record-in-json-payload',
  label: '来院のキャンセルと診察の完了が、出来事ごとに異なる値を JSON にして、1つのテーブルの payload の列に保存する図',
  lanes: [...recordWriters, { id: 'records', name: '記録のテーブル', kind: 'table' }],
  steps: [
    {
      type: 'message',
      from: 'cancel',
      to: 'records',
      text: 'キャンセルした人と理由を、JSON にして `payload` に保存',
      style: 'call',
    },
    {
      type: 'message',
      from: 'complete',
      to: 'records',
      text: '診察の完了の値を、JSON にして `payload` に保存',
      style: 'call',
    },
    { type: 'note', lane: 'records', text: 'テーブルは1つ。値の列は `payload` の1つ' },
  ],
};

export const recordInTablePerEventSequence: Sequence = {
  id: 'record-in-table-per-event',
  label: '来院のキャンセルと診察の完了が、出来事ごとに別のテーブルへ記録を追記する図',
  lanes: [
    ...recordWriters,
    { id: 'cancellations', name: '`visit_cancellations` テーブル', kind: 'table' },
    { id: 'completions', name: '診察の完了を記録するテーブル', kind: 'table' },
  ],
  steps: [
    { type: 'message', from: 'cancel', to: 'cancellations', text: '人、理由、日時を1行追記', style: 'call' },
    { type: 'message', from: 'complete', to: 'completions', text: '診察の完了の値を1行追記', style: 'call' },
    { type: 'note', lane: 'completions', text: '記録する出来事ごとに、テーブルを作る' },
  ],
};

export const recordInColumnPerValueSequence: Sequence = {
  id: 'record-in-column-per-value',
  label: '来院のキャンセルと診察の完了が、出来事ごとに異なる値を、1つのテーブルの別々の列に保存する図',
  lanes: [...recordWriters, { id: 'records', name: '記録のテーブル', kind: 'table' }],
  steps: [
    {
      type: 'message',
      from: 'cancel',
      to: 'records',
      text: 'キャンセルした人と理由を、それぞれの列に保存',
      style: 'call',
    },
    {
      type: 'message',
      from: 'complete',
      to: 'records',
      text: '診察の完了の値を、診察の完了の列に保存',
      style: 'call',
    },
    { type: 'note', lane: 'records', text: 'テーブルは1つ。値の列は、出来事ごとに持つ' },
  ],
};

const migrationLanes = {
  migrator: { id: 'migrator', name: '移行の処理', kind: 'system' },
  visits: { id: 'visits', name: '`visits` テーブル', kind: 'table' },
  events: { id: 'events', name: '`business_events` テーブル', kind: 'table' },
  recount: { id: 'recount', name: '数え直す SQL', kind: 'system' },
} as const satisfies Record<string, Lane>;

const recountDivider: Step = { type: 'divider', text: 'キャンセル数を数え直すとき' };

export const migrateAsMigratedSequence: Sequence = {
  id: 'migrate-as-migrated',
  label:
    '業務イベントを導入する前からある来院を VisitMigrated として追記し、数え直すときに、キャンセル済みの来院の VisitMigrated も数える図',
  lanes: [migrationLanes.migrator, migrationLanes.visits, migrationLanes.events, migrationLanes.recount],
  steps: [
    {
      type: 'message',
      from: 'migrator',
      to: 'visits',
      text: '業務イベントを導入する前からある来院を参照',
      style: 'call',
    },
    {
      type: 'message',
      from: 'migrator',
      to: 'events',
      text: '来院ごとに `VisitMigrated` を1行追記（移行した時点の状態だけ）',
      style: 'call',
    },
    recountDivider,
    {
      type: 'message',
      from: 'recount',
      to: 'events',
      text: '`VisitCancelled` と、キャンセル済みの来院の `VisitMigrated` を数える',
      style: 'call',
    },
  ],
};

export const migrateNothingSequence: Sequence = {
  id: 'migrate-nothing',
  label: '業務イベントを導入する前からある来院を取り込まず、数え直すときに、導入した後の VisitCancelled だけを数える図',
  lanes: [migrationLanes.visits, migrationLanes.events, migrationLanes.recount],
  steps: [
    { type: 'note', lane: 'visits', text: '業務イベントを導入する前からある来院は、そのまま' },
    { type: 'note', lane: 'events', text: '導入した後の業務イベントだけ' },
    recountDivider,
    { type: 'message', from: 'recount', to: 'events', text: '`VisitCancelled` を数える', style: 'call' },
  ],
};

export const rebuildCountsSequence: Sequence = {
  id: 'rebuild-counts',
  label: '業務イベントの VisitCancelled を来院の日ごとに数え、数えた値でキャンセル数を上書きする図',
  lanes: [
    { id: 'rebuilder', name: '作り直す処理', kind: 'system' },
    migrationLanes.events,
    { id: 'counts', name: '`daily_cancellation_counts` テーブル', kind: 'table' },
  ],
  steps: [
    {
      type: 'message',
      from: 'rebuilder',
      to: 'events',
      text: '`VisitCancelled` を、来院の日ごとに数える',
      style: 'call',
    },
    { type: 'message', from: 'rebuilder', to: 'counts', text: '数えた値で、キャンセル数を上書き', style: 'call' },
  ],
};

export const migrateAsCancelledSequence: Sequence = {
  id: 'migrate-as-cancelled',
  label:
    '業務イベントを導入する前にキャンセルされた来院を VisitCancelled として追記し、数え直すときに、これまでと同じ SQL で数える図',
  lanes: [migrationLanes.migrator, migrationLanes.visits, migrationLanes.events, migrationLanes.recount],
  steps: [
    {
      type: 'message',
      from: 'migrator',
      to: 'visits',
      text: '導入する前にキャンセルされた来院を参照',
      style: 'call',
    },
    {
      type: 'message',
      from: 'migrator',
      to: 'events',
      text: '来院ごとに `VisitCancelled` を1行追記',
      style: 'call',
    },
    { type: 'note', lane: 'events', text: '`VisitCancelled` の `payload` は、理由と操作者を持つ' },
    recountDivider,
    {
      type: 'message',
      from: 'recount',
      to: 'events',
      text: 'これまでと同じ SQL で、`VisitCancelled` を数える',
      style: 'call',
    },
  ],
};

export const externalReceivedAndResultSequence: Sequence = {
  ...externalCancelDecisionSequence,
  id: 'external-received-and-result',
  steps: withoutCallouts(externalCancelDecisionSequence.steps),
  frame: { label: 'トランザクション', from: 1, to: 7 },
};

export const externalResultOnlySequence: Sequence = {
  id: 'external-result-only',
  label: '予約サイトから届いた内容は記録せず、取り込み結果だけを業務イベントとして記録する図',
  lanes: externalCancelDecisionSequence.lanes,
  steps: [
    { type: 'message', from: 'site', to: 'app', text: 'キャンセルを送信', style: 'call' },
    { type: 'note', lane: 'app', text: '届いた内容は記録しない' },
    { type: 'divider', text: 'キャンセルできた場合' },
    { type: 'message', from: 'app', to: 'events', text: '`VisitCancelled`', style: 'call' },
    { type: 'message', from: 'app', to: 'visits', text: 'キャンセル済みに更新', style: 'call' },
    { type: 'divider', text: 'キャンセルできなかった場合' },
    {
      type: 'message',
      from: 'app',
      to: 'events',
      text: '`ExternalCancellationRejected`（理由）',
      style: 'call',
    },
    { type: 'note', lane: 'visits', text: '状態は変えない' },
  ],
  frame: { label: 'トランザクション', from: 1, to: 7 },
};

export const externalImportRequestSequence: Sequence = {
  ...externalImportRequestDecisionSequence,
  id: 'external-import-request',
  steps: withoutCallouts(externalImportRequestDecisionSequence.steps),
  frame: { label: 'トランザクション', from: 3, to: 10 },
};

const auditLanes: readonly Lane[] = [
  { id: 'writer', name: '更新処理', kind: 'system' },
  { id: 'audit', name: '`audit_logs` テーブル', kind: 'table' },
  { id: 'events', name: '`business_events` テーブル', kind: 'table' },
];

const writeAuditLog: Step = {
  type: 'message',
  from: 'writer',
  to: 'audit',
  text: 'すべての変更の、変更前後の値と操作者',
  style: 'call',
};

const generateAuditLog: readonly Step[] = [
  { type: 'message', from: 'writer', to: 'events', text: '業務上の理由と、変更の内容', style: 'call' },
  { type: 'message', from: 'events', to: 'audit', text: '監査ログを生成', style: 'call' },
];

export const auditSplitThenGenerateSequence: Sequence = {
  id: 'audit-split-then-generate',
  label: '過渡期は、値と操作者を監査ログに、理由を業務イベントに残し、その後は、監査ログを業務イベントから生成する図',
  lanes: auditLanes,
  steps: [
    { type: 'divider', text: '過渡期' },
    writeAuditLog,
    {
      type: 'message',
      from: 'writer',
      to: 'events',
      text: '業務イベントを記録する変更の、業務上の理由と、監査ログの ID',
      style: 'call',
    },
    { type: 'divider', text: 'すべての変更が業務イベントを記録した後' },
    ...generateAuditLog,
  ],
};

export const auditLogOnlySequence: Sequence = {
  id: 'audit-log-only',
  label: '更新処理が変更前後の値と操作者を監査ログに記録し、変更について確認されたときに、監査ログだけを参照する図',
  lanes: [
    { id: 'writer', name: '更新処理', kind: 'system' },
    { id: 'audit', name: '`audit_logs` テーブル', kind: 'table' },
    { id: 'dev', name: '開発者', kind: 'person' },
  ],
  steps: [
    writeAuditLog,
    { type: 'divider', text: '変更について確認されたとき' },
    { type: 'message', from: 'dev', to: 'audit', text: '変更を参照', style: 'call' },
    { type: 'message', from: 'audit', to: 'dev', text: '変更前後の値と操作者', style: 'return' },
  ],
};

export const auditGenerateNowSequence: Sequence = {
  id: 'audit-generate-now',
  label: '更新処理が監査ログへの直接の書き込みをやめ、いますぐ監査ログを業務イベントから生成する図',
  lanes: auditLanes,
  steps: [
    { type: 'note', lane: 'writer', text: '監査ログには、直接書き込まない' },
    ...generateAuditLog,
  ],
};
