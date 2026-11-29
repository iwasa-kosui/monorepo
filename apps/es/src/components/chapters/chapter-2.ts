import { sceneSteps } from '../../playground/scene-steps';
import type { Post, TabDefinition, WorkspaceScenario } from '../../workspace/scenario';
import { cancelRecordOptions, recordTableOptions } from '../adr/adr-options';
import { adoptedOf, type AdrPage, adrScenario, postsOfAdr } from './adr-page';
import { cancelRecordReviews, recordTableReviews } from './adr-reviews';
import { docTab, editorTab, inquiry, lessonScenario, opening, posts, thanks, whyNotRecorded } from './common';

const earlier: readonly Post[] = [
  inquiry,
  whyNotRecorded,
  posts.afterIncident,
  posts.ownQuestion,
  posts.afterOwnQuestion,
  posts.wantRecord,
  posts.runTests,
  posts.failedFour,
];

export const adoptedOption = adoptedOf(cancelRecordOptions);

const cancelRecordAdr: AdrPage = {
  id: 'chapter-2-explain',
  label: '更新処理の中で記録する方針',
  history: earlier,
  opened: posts.prRequested,
  number: 1,
  pull: 1,
  subject: 'キャンセルの記録を、どこに、どう残すか',
  decided: { 'append-in-update': 'キャンセルの記録を、来院の更新と同じトランザクションで追記する' },
  file: 'docs/adr/1-cancel-record.md',
  session: 'キャンセルの記録の ADR',
  request: 'キャンセルの記録をどう残すかを決めたいです。ADR の叩き台を作ってください。',
  presented: 'ADR の叩き台を作りました。記録の残し方の案は5つです。',
  options: cancelRecordOptions,
  reviews: cancelRecordReviews,
};

export const chapter2Explain: WorkspaceScenario = adrScenario(cancelRecordAdr);

const stepTab = (step: 1 | 2): TabDefinition =>
  editorTab('editor', 'visits.ts', { snapshot: sceneSteps[step].snapshot });

export const chapter2Step1: WorkspaceScenario = lessonScenario({
  id: 'chapter-2-step-1',
  label: `演習 ${sceneSteps[1].label}`,
  history: [inquiry],
  collapsed: true,
  done: 'tests:passed',
  tabs: [stepTab(1)],
});

const recordTableAdr: AdrPage = {
  id: 'chapter-2-table',
  label: '記録を1つのテーブルにまとめる',
  history: postsOfAdr(cancelRecordAdr),
  opened: posts.tablePrRequested,
  number: 2,
  pull: 2,
  subject: '出来事ごとの記録を、どのテーブルに、どう保存するか',
  decided: { 'json-payload': '出来事ごとの記録を、1つのテーブルにまとめる' },
  file: 'docs/adr/2-record-table.md',
  session: '記録のテーブルの ADR',
  request: 'キャンセル以外の出来事も記録するときに、テーブルをどう持つかを決めたいです。ADR の叩き台を作ってください。',
  presented: 'ADR の叩き台を作りました。テーブルの持ち方の案は3つです。',
  options: recordTableOptions,
  reviews: recordTableReviews,
  afterApproval: [docTab('explain', '3つの列を関数にたとえる', 'notes/columns-as-function')],
};

export const chapter2Table: WorkspaceScenario = adrScenario(recordTableAdr);

export const chapter2Step2: WorkspaceScenario = lessonScenario({
  id: 'chapter-2-step-2',
  label: `演習 ${sceneSteps[2].label}`,
  history: [inquiry],
  collapsed: true,
  timeline: [{ when: 'tests:passed', kind: 'post', post: thanks, delay: 0.6 }],
  done: 'tests:passed',
  tabs: [stepTab(2)],
});

export const chapter2Change: WorkspaceScenario = lessonScenario({
  id: 'chapter-2-change',
  label: '記録を足すと visits.ts は何行変わるか',
  history: [inquiry, thanks],
  timeline: opening(posts.prSeen, posts.prRemaining),
  tabs: [
    {
      key: 'pr',
      kind: 'pr',
      title: 'キャンセルの記録を足す',
      label: 'プルリクエスト',
      url: 'https://code.internal.example/clinic/clinic-api/pull/3',
      favicon: { tone: 'ink', shape: 'circle' },
      config: {
        owner: 'clinic',
        name: 'clinic-api',
        number: 3,
        title: 'キャンセルの記録を足す',
        status: 'Open',
        diff: { file: 'visits.ts', before: 'chapter-1-start', after: 'chapter-2-step-2', context: 3 },
      },
    },
  ],
});
