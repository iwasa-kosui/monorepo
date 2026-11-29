import {
  auditGenerateNowSequence,
  auditLogOnlySequence,
  auditSplitThenGenerateSequence,
  cancelAppendInUpdateSequence,
  cancelByDbFeatureSequence,
  cancelInVisitsSequence,
  cancelToLogSequence,
  externalImportRequestSequence,
  externalReceivedAndResultSequence,
  externalResultOnlySequence,
  migrateAsCancelledSequence,
  migrateAsMigratedSequence,
  migrateNothingSequence,
  rebuildCountsSequence,
  rebuildSystemSequence,
  recordInColumnPerValueSequence,
  recordInJsonPayloadSequence,
  recordInTablePerEventSequence,
  type Sequence,
} from '../figures/sequences';

export type Mark = '○' | '△' | '×';

export type AdrOption = {
  readonly id?: string;
  readonly name: string;
  readonly adopted?: boolean;
  readonly marks: readonly Mark[];
  readonly merit: string;
  readonly demerit: string;
  readonly sequence?: Sequence;
};

export type ChoosableOption = AdrOption & { readonly id: string; readonly sequence: Sequence };

export const cancelRecordCriteria: readonly string[] = [
  '人と理由を回答できる',
  '記録が欠落しない',
  '既存のデータモデルに影響を与えない',
];

export const cancelRecordOptions: readonly ChoosableOption[] = [
  {
    id: 'append-in-update',
    name: '更新処理の中で追記する',
    adopted: true,
    marks: ['○', '○', '○'],
    merit: '問い合わせに回答でき、記録が欠落しません。',
    demerit: '記録の保存に不具合があると、来院のキャンセルも失敗します。',
    sequence: cancelAppendInUpdateSequence,
  },
  {
    id: 'write-to-log',
    name: 'ログに出力する',
    marks: ['○', '×', '○'],
    merit: 'DB の変更が不要です。',
    demerit: 'ログの出力は来院の更新と同じトランザクションに含められないため、記録が欠落します。',
    sequence: cancelToLogSequence,
  },
  {
    id: 'add-visits-column',
    name: '`visits` に列を追加する',
    marks: ['△', '○', '×'],
    merit: 'テーブルが増えず、来院ごとのキャンセルが1回だけであれば十分です。',
    demerit: '同じ来院を再びキャンセルすると前回の人と理由を上書きし、`visits` テーブルの変更も必要です。',
    sequence: cancelInVisitsSequence,
  },
  {
    id: 'db-feature',
    name: 'DB の機能で自動的に記録する',
    marks: ['×', '○', '○'],
    merit: '更新処理ごとのコードの追加が不要で、SQL で直接 `UPDATE` した変更も記録されます。',
    demerit: '自動的に記録できるのは変更前後の値だけで、キャンセルした人と理由は記録できません。',
    sequence: cancelByDbFeatureSequence,
  },
  {
    id: 'rebuild-system',
    name: 'システム全体を作り直す',
    marks: ['○', '○', '×'],
    merit: '記録の実装が漏れる更新処理が無くなります。',
    demerit: '全機能を一度に移行するため、停止と不具合のリスクが大きくなります。',
    sequence: rebuildSystemSequence,
  },
];

export const recordTableCriteria: readonly string[] = [
  'テーブルと列が増えない',
  '値の有無を DB が検査できる',
  '外部キー制約を設定できる',
];

export const recordTableOptions: readonly ChoosableOption[] = [
  {
    id: 'json-payload',
    name: 'JSON にして `payload` の1列に保存する',
    adopted: true,
    marks: ['○', '×', '×'],
    merit: '記録する出来事を追加しても、テーブルも列も増えません。',
    demerit: 'DB が `payload` の中の値を検査せず、外部キー制約も設定できません。',
    sequence: recordInJsonPayloadSequence,
  },
  {
    id: 'table-per-event',
    name: '出来事ごとにテーブルを分けたままにする',
    marks: ['×', '○', '○'],
    merit: '値の有無を DB が列ごとに検査でき、外部キー制約も設定できます。',
    demerit: '記録する出来事を追加するたびに、テーブルと、それを読み取る SQL が増えます。',
    sequence: recordInTablePerEventSequence,
  },
  {
    id: 'column-per-value',
    name: '出来事ごとに異なる値を列にする',
    marks: ['×', '×', '△'],
    merit: 'JSON から取り出さずに値を読み取れます。',
    demerit: '操作した人や理由が無い出来事もあるため列を必須にできず、記録する出来事を追加するたびに列も増えます。',
    sequence: recordInColumnPerValueSequence,
  },
];

export const migrationCriteria: readonly string[] = [
  'キャンセル数が正しいまま一致する',
  '理由と操作者を作らない',
  '導入の前後を区別できる',
];

export const migrationOptions: readonly ChoosableOption[] = [
  {
    id: 'import-as-migrated',
    name: '移行用のイベント `VisitMigrated` として取り込む',
    adopted: true,
    marks: ['○', '○', '○'],
    merit: '集計が数え直した値と一致し、導入の前後も区別できます。',
    demerit: '`business_events` テーブルの行が、導入する前からある来院の数だけ増えます。',
    sequence: migrateAsMigratedSequence,
  },
  {
    id: 'leave-as-is',
    name: '取り込まない',
    marks: ['×', '○', '○'],
    merit: '移行の作業が要りません。',
    demerit: '数え直した値が集計より少ないままになり、差の原因を区別できません。',
    sequence: migrateNothingSequence,
  },
  {
    id: 'rebuild-counts',
    name: 'キャンセル数を業務イベントから作り直す',
    marks: ['×', '○', '○'],
    merit: 'キャンセル数が、数え直した値と常に一致します。',
    demerit: '導入する前のキャンセルが消え、4月1日は正しい3件ではなく2件になります。',
    sequence: rebuildCountsSequence,
  },
  {
    id: 'import-as-cancelled',
    name: '`VisitCancelled` として取り込む',
    marks: ['○', '×', '×'],
    merit: 'キャンセル数を数え直す SQL を変えずに済みます。',
    demerit: '残っていない理由と操作者を空にするか作るかになり、導入した後のキャンセルと区別できません。',
    sequence: migrateAsCancelledSequence,
  },
];

export const externalSyncCriteria: readonly string[] = [
  '反映できなかったキャンセルを追える',
  '取り込み結果を計算し直せる',
  'エンティティを増やさない',
];

export const externalSyncOptions: readonly ChoosableOption[] = [
  {
    id: 'received-and-result',
    name: '届いた事実と取り込み結果を分けて記録する',
    adopted: true,
    marks: ['△', '○', '○'],
    merit:
      '診察が終わった来院に届いたキャンセルを理由と一緒に追え、業務のルールを変えた後に取り込み結果を計算し直せます。',
    demerit:
      '来院が見つからない場合や、届いた内容を検証できなかった場合は届いた事実が残らず、届いたキャンセル1件につき行が2行増えます。',
    sequence: externalReceivedAndResultSequence,
  },
  {
    id: 'result-only',
    name: '取り込み結果だけを記録する',
    marks: ['△', '×', '○'],
    merit: '届いたキャンセル1件につき1行で済みます。',
    demerit:
      '届いた内容が残らないため、業務のルールを変えた後に取り込み結果を計算し直せず、来院が見つからない場合や検証できなかった場合は、届いたことも残りません。',
    sequence: externalResultOnlySequence,
  },
  {
    id: 'import-request',
    name: '「取り込み依頼作成」イベントとして記録する',
    adopted: true,
    marks: ['○', '○', '×'],
    merit: '届いた内容を検証できなかった場合や、来院が見つからない場合も、届いたことと理由を残せます。',
    demerit: '予約システムが扱うエンティティに取り込み依頼が増え、届いたキャンセル1件につき行が2行か3行増えます。',
    sequence: externalImportRequestSequence,
  },
];

export const auditLogCriteria: readonly string[] = [
  '理由を答えられる',
  '業務イベントの無い変更も残せる',
  '業務イベントにそろえられる',
];

export const auditLogOptions: readonly ChoosableOption[] = [
  {
    id: 'split-then-generate',
    name: '過渡期は領域を分け、その後は監査ログを業務イベントから生成する',
    adopted: true,
    marks: ['○', '○', '○'],
    merit: '理由を回答でき、業務イベントを記録していない変更も監査ログに残ります。',
    demerit: '過渡期の間は、2つの記録の仕組みを保守する負担が続きます。',
    sequence: auditSplitThenGenerateSequence,
  },
  {
    id: 'audit-log-only',
    name: '監査ログだけで済ませる',
    marks: ['×', '○', '×'],
    merit: '記録の仕組みを変えずに済みます。',
    demerit: '監査ログは業務上の理由を持たないので、情シスの依頼に答えられません。',
    sequence: auditLogOnlySequence,
  },
  {
    id: 'generate-now',
    name: 'いますぐ監査ログを業務イベントから生成する',
    marks: ['○', '×', '○'],
    merit: '記録が業務イベントだけになります。',
    demerit: '診察の完了はまだ業務イベントを記録していないため、監査ログから診察の完了の変更が消えます。',
    sequence: auditGenerateNowSequence,
  },
];
