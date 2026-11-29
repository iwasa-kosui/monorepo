import type { Post, TabDefinition, TableInfo, WorkspaceScenario } from '../../workspace/scenario';
import { auditLogOptions, externalSyncOptions, migrationOptions } from '../adr/adr-options';
import { type AdrPage, adrScenario, postsOfAdr } from './adr-page';
import { auditLogReviews, externalSyncReviews, migrationReviews } from './adr-reviews';
import { docTab, editorTab, introDocTab, lessonScenario, opening, posts, replyButton } from './common';

const overviewPosts: readonly Post[] = [
  posts.otherTeams,
  posts.threeConsultations,
  posts.pastExperience,
  posts.closestQuestion,
];

const businessEvents: TableInfo = {
  name: 'business_events',
  columns: [
    { name: 'event_id', type: 'INTEGER' },
    { name: 'event_at', type: 'TEXT' },
    { name: 'event_name', type: 'TEXT' },
    { name: 'payload', type: 'TEXT' },
    { name: 'target_id', type: 'TEXT' },
    { name: 'target_type', type: 'TEXT' },
    { name: 'target_state', type: 'TEXT' },
  ],
};

const visitsWithoutDate: TableInfo = {
  name: 'visits',
  columns: [
    { name: 'id', type: 'TEXT' },
    { name: 'pet_name', type: 'TEXT' },
    { name: 'status', type: 'TEXT' },
  ],
};

const summaryTableSql = `SELECT
  c.visit_date,
  c.cancelled_count AS recorded_count,
  (
    SELECT count(*) FROM business_events AS e
    WHERE e.event_name = 'VisitCancelled' AND e.target_state ->> '$.visit_date' = c.visit_date
  ) AS recalculated_count
FROM daily_cancellation_counts AS c;`;

const externalSyncSql = `SELECT
  created.payload ->> '$.visitId' AS visit_id,
  created.event_at AS received_at,
  created.payload ->> '$.operatedAt' AS operated_at,
  created.payload ->> '$.reason' AS cancel_reason,
  outcome.event_name AS result,
  outcome.payload ->> '$.reason' AS rejected_reason
FROM business_events AS created
JOIN business_events AS outcome
  ON outcome.target_type = 'ImportRequest'
  AND outcome.target_id = created.target_id
  AND outcome.event_name IN ('ImportRequestApplied', 'ImportRequestRejected')
WHERE created.event_name = 'ImportRequestCreated'
ORDER BY created.event_id;`;

const auditLogSql = `SELECT
  a.id AS audit_log_id,
  a.row_id,
  a.old_value,
  a.new_value,
  a.operated_by,
  a.operated_at
FROM audit_logs AS a
LEFT JOIN business_events AS e ON e.payload ->> '$.auditLogId' = a.id
WHERE e.event_id IS NULL
ORDER BY a.id;`;

type Pattern = {
  readonly exercise: string;
  readonly script: string;
  readonly storageId: string;
  readonly initialSql: string;
  readonly tables: readonly TableInfo[];
};

const consoleTab = (pattern: Pattern): TabDefinition => ({
  key: 'console',
  kind: 'console',
  title: 'DB Console',
  label: 'DB コンソール',
  url: 'https://db.internal.example/console',
  favicon: { tone: 'teal', shape: 'circle' },
  config: {
    storageId: pattern.storageId,
    initialSql: pattern.initialSql,
    connection: { name: 'clinic_production（read-write）', engine: 'SQLite' },
    setup: { kind: 'script', exercise: pattern.exercise, entry: pattern.script, tables: pattern.tables },
    controls: true,
  },
});

const replyReason = 'DB コンソールで SQL を実行すると返信できます。';

type Consultation = {
  readonly id: string;
  readonly label: string;
  readonly history: readonly Post[];
  readonly opened: readonly Post[];
  readonly answer: Post;
  readonly thanks: Post;
  readonly doc?: { readonly title: string; readonly path: string };
  readonly pattern: Pattern;
  readonly thanksDelay?: number;
  readonly laterPosts?: readonly { readonly post: Post; readonly delay: number; readonly addTab?: string }[];
  readonly extraTabs?: readonly TabDefinition[];
};

const consultation = (options: Consultation): WorkspaceScenario =>
  lessonScenario({
    id: options.id,
    label: options.label,
    history: options.history,
    timeline: opening(...options.opened),
    buttons: replyButton('返信する'),
    gates: {
      reply: {
        requires: [{ signal: 'sql:executed', reason: replyReason }],
        reasons: { all: replyReason, several: replyReason },
      },
    },
    reply: {
      lines: [{ text: options.answer.text }],
      followUps: [
        { actor: options.thanks.actor, delay: options.thanksDelay ?? 1.2, text: options.thanks.text },
        ...(options.laterPosts ?? []).map(({ post, delay, addTab }) => ({
          actor: post.actor,
          delay,
          text: post.text,
          ...(post.channel === undefined ? {} : { channel: post.channel }),
          ...(addTab === undefined ? {} : { addTab }),
        })),
      ],
    },
    tabs: [
      ...(options.doc === undefined ? [] : [docTab('memo', options.doc.title, options.doc.path)]),
      editorTab('editor', 'visits.ts', { snapshot: options.pattern.exercise }),
      consoleTab(options.pattern),
      ...(options.extraTabs ?? []),
    ],
  });

const postsOfConsultation = (options: Consultation): readonly Post[] => [
  ...options.history,
  ...options.opened,
  options.answer,
  options.thanks,
  ...(options.laterPosts ?? []).map(({ post }) => post),
];

type IntroPage = {
  readonly id: string;
  readonly label: string;
  readonly history: readonly Post[];
  readonly opened: Post;
  readonly doc: { readonly title: string; readonly path: string };
};

const introPage = (options: IntroPage): WorkspaceScenario =>
  lessonScenario({
    id: options.id,
    label: options.label,
    history: options.history,
    timeline: opening(options.opened),
    tabs: [introDocTab('memo', options.doc.title, options.doc.path)],
  });

const summaryTable: Pattern = {
  exercise: 'chapter-4-summary-table-done',
  script: 'why-this-count.ts',
  storageId: 'chapter-4-summary-table',
  initialSql: summaryTableSql,
  tables: [
    {
      name: 'visits',
      columns: [
        { name: 'id', type: 'TEXT' },
        { name: 'pet_name', type: 'TEXT' },
        { name: 'status', type: 'TEXT' },
        { name: 'visit_date', type: 'TEXT' },
      ],
    },
    businessEvents,
    {
      name: 'daily_cancellation_counts',
      columns: [
        { name: 'visit_date', type: 'TEXT' },
        { name: 'cancelled_count', type: 'INTEGER' },
      ],
    },
  ],
};

const externalSync: Pattern = {
  exercise: 'chapter-4-external-sync-done',
  script: 'what-was-imported.ts',
  storageId: 'chapter-4-external-sync',
  initialSql: externalSyncSql,
  tables: [visitsWithoutDate, businessEvents],
};

const auditLog: Pattern = {
  exercise: 'chapter-4-audit-log-done',
  script: 'why-changed.ts',
  storageId: 'chapter-4-audit-log',
  initialSql: auditLogSql,
  tables: [
    visitsWithoutDate,
    businessEvents,
    {
      name: 'audit_logs',
      columns: [
        { name: 'id', type: 'INTEGER' },
        { name: 'table_name', type: 'TEXT' },
        { name: 'row_id', type: 'TEXT' },
        { name: 'column_name', type: 'TEXT' },
        { name: 'old_value', type: 'TEXT' },
        { name: 'new_value', type: 'TEXT' },
        { name: 'operated_by', type: 'TEXT' },
        { name: 'operated_at', type: 'TEXT' },
      ],
    },
  ],
};

const comparisonPosts: readonly Post[] = [posts.comparisonMade, posts.chooseOne];

export const chapter4SummaryTableIntro: WorkspaceScenario = lessonScenario({
  id: 'chapter-4-summary-table-intro',
  label: '経理から、集計の件数について問い合わせが届く',
  history: [posts.tamaAsked, posts.tamaAnswer, posts.tamaAcknowledged],
  timeline: opening(...overviewPosts),
  tabs: [introDocTab('memo', '相談1: 経理からの問い合わせ', 'consultations/1-finance')],
});

const summaryTableConsultation: Consultation = {
  id: 'chapter-4-summary-table',
  label: '集計の件数と、記録から数えた件数が合わない',
  history: overviewPosts,
  opened: [posts.financeGreeting, posts.financeAsked],
  answer: posts.financeAnswer,
  thanks: posts.financeThanks,
  pattern: summaryTable,
  laterPosts: [{ post: posts.migrateOldData, delay: 4.5 }],
};

export const chapter4SummaryTable: WorkspaceScenario = consultation(summaryTableConsultation);

const migrationAdr: AdrPage = {
  id: 'chapter-4-migration-adr',
  label: '業務イベントを導入する前のデータの扱い',
  history: postsOfConsultation(summaryTableConsultation),
  opened: posts.migrationPrRequested,
  number: 3,
  pull: 4,
  subject: '業務イベントを導入する前のデータを、どう扱うか',
  decided: { 'import-as-migrated': '業務イベントを導入する前のデータを、移行用のイベントとして取り込む' },
  file: 'docs/adr/3-existing-data.md',
  session: '導入する前のデータの ADR',
  request: '業務イベントを導入する前のデータをどう扱うかを決めたいです。ADR の叩き台を作ってください。',
  presented: 'ADR の叩き台を作りました。導入する前のデータの扱いの案は4つです。',
  options: migrationOptions,
  reviews: migrationReviews,
};

export const chapter4MigrationAdr: WorkspaceScenario = adrScenario(migrationAdr);

export const chapter4ExternalSyncIntro: WorkspaceScenario = introPage({
  id: 'chapter-4-external-sync-intro',
  label: 'カスタマーサポートから、予約サイトのキャンセルについて問い合わせが届く',
  history: postsOfAdr(migrationAdr),
  opened: posts.secondConsultation,
  doc: { title: '相談2: カスタマーサポートからの問い合わせ', path: 'consultations/2-support' },
});

const externalSyncConsultation: Consultation = {
  id: 'chapter-4-external-sync',
  label: '予約サイトのキャンセルが反映されたか分からない',
  history: [...postsOfAdr(migrationAdr), posts.secondConsultation],
  opened: [posts.siteGreeting, posts.siteAsked],
  answer: posts.siteAnswer,
  thanks: posts.siteThanks,
  doc: { title: '相談2: 予約サイトのキャンセルが反映されたか分からない', path: 'consultations/external-sync' },
  pattern: externalSync,
  thanksDelay: 0.6,
  laterPosts: [{ post: posts.externalSyncMigration, delay: 4.5 }],
};

export const chapter4ExternalSync: WorkspaceScenario = consultation(externalSyncConsultation);

const externalSyncAdr: AdrPage = {
  id: 'chapter-4-external-sync-adr',
  label: '予約サイトから届いたキャンセルの記録の方法',
  history: postsOfConsultation(externalSyncConsultation),
  opened: posts.externalSyncPrRequested,
  number: 4,
  pull: 5,
  subject: '予約サイトから届いたキャンセルを、どう記録するか',
  decided: {
    'received-and-result': '予約サイトから届いた事実と、取り込み結果を分けて記録する',
    'import-request': '予約サイトから届いた内容を、「取り込み依頼作成」イベントとして記録する',
  },
  file: 'docs/adr/4-external-cancellation.md',
  session: '予約サイトのキャンセルの ADR',
  request: '予約サイトから届いたキャンセルをどう記録するかを決めたいです。ADR の叩き台を作ってください。',
  presented: 'ADR の叩き台を作りました。記録の方法の案は3つです。',
  options: externalSyncOptions,
  reviews: externalSyncReviews,
};

export const chapter4ExternalSyncAdr: WorkspaceScenario = adrScenario(externalSyncAdr);

export const chapter4AuditLogIntro: WorkspaceScenario = introPage({
  id: 'chapter-4-audit-log-intro',
  label: '情シスから、監査ログについて問い合わせが届く',
  history: postsOfAdr(externalSyncAdr),
  opened: posts.thirdConsultation,
  doc: { title: '相談3: 情シスからの問い合わせ', path: 'consultations/3-it' },
});

const auditLogConsultation: Consultation = {
  id: 'chapter-4-audit-log',
  label: '監査ログに変更の理由がない',
  history: [...postsOfAdr(externalSyncAdr), posts.thirdConsultation],
  opened: [posts.auditGreeting, posts.auditAsked],
  answer: posts.auditAnswer,
  thanks: posts.auditThanks,
  doc: { title: '相談3: 監査ログに理由がない', path: 'consultations/audit-log' },
  pattern: auditLog,
  laterPosts: [{ post: posts.auditLogMigration, delay: 4.5 }],
};

export const chapter4AuditLog: WorkspaceScenario = consultation(auditLogConsultation);

const auditLogAdr: AdrPage = {
  id: 'chapter-4-audit-log-adr',
  label: '監査ログと業務イベントの役割の分け方',
  history: postsOfConsultation(auditLogConsultation),
  opened: posts.auditLogPrRequested,
  number: 5,
  pull: 6,
  subject: '監査ログと業務イベントの役割を、どう分けるか',
  decided: { 'split-then-generate': '監査ログで足りる領域と、業務イベントで残す領域を分ける' },
  file: 'docs/adr/5-audit-log-and-events.md',
  session: '監査ログの ADR',
  request: '監査ログと業務イベントの役割をどう分けるかを決めたいです。ADR の叩き台を作ってください。',
  presented: 'ADR の叩き台を作りました。役割の分け方の案は3つです。',
  options: auditLogOptions,
  reviews: auditLogReviews,
};

export const chapter4AuditLogAdr: WorkspaceScenario = adrScenario(auditLogAdr);

export const chapter4Compare: WorkspaceScenario = lessonScenario({
  id: 'chapter-4-compare',
  label: '3つのパターンを表で比べて、普段の業務で運用しているシステムに近いものを1つ選ぶ',
  history: postsOfAdr(auditLogAdr),
  timeline: opening(...comparisonPosts),
  tabs: [docTab('memo', '3つのパターンの比較', 'consultations/comparison')],
});

const startTab = (key: string, exercise: string, title: string): TabDefinition =>
  editorTab(key, 'visits.ts', { snapshot: exercise }, { title, directory: `clinic-api/${exercise}` });

export const chapter4Takeaway: WorkspaceScenario = lessonScenario({
  id: 'chapter-4-takeaway',
  label: '選んだパターンを持ち帰って実装する',
  history: comparisonPosts,
  timeline: opening(posts.takeHome, posts.startingCodes),
  tabs: [
    docTab('guide', '持ち帰りの演習', 'guides/takeaway'),
    startTab(
      'summary-table',
      'chapter-4-summary-table-start',
      '集計テーブル（chapter-4-summary-table-start）',
    ),
    startTab(
      'external-sync',
      'chapter-4-external-sync-start',
      '外部システム同期（chapter-4-external-sync-start）',
    ),
    startTab(
      'audit-log',
      'chapter-4-audit-log-start',
      '既存の監査ログ（chapter-4-audit-log-start）',
    ),
  ],
});
