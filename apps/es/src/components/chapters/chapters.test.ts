import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { projectFilesOf } from '../../lib/snapshots';
import { channelOfPost, openingChannel, typingStartMs } from '../../workspace/channel';
import { isMet, record } from '../../workspace/conditions';
import { type Post, type SignalName, signalNames, type WorkspaceScenario } from '../../workspace/scenario';
import { createScheduler } from '../../workspace/scheduler';
import { scenarioProblems } from '../../workspace/validate';
import {
  auditLogOptions,
  cancelRecordOptions,
  type ChoosableOption,
  externalSyncOptions,
  migrationOptions,
  recordTableOptions,
} from '../adr/adr-options';
import {
  cancelDecisionSequence,
  externalCancelDecisionSequence,
  externalImportRequestDecisionSequence,
} from '../figures/sequences';
import { evidenceScenario } from '../intro/evidence-scenario';
import { incidentScenario } from '../intro/incident-scenario';
import {
  type AdrReviews,
  auditLogReviews,
  cancelRecordReviews,
  externalSyncReviews,
  migrationReviews,
  recordTableReviews,
} from './adr-reviews';
import { adoptedOption } from './chapter-2';
import { devChannel, handsOnChannel, inquiryChannel } from './common';
import { lessonScenarios } from './index';

const entries = Object.entries(lessonScenarios);

const mdxOf = (id: string): string =>
  readFileSync(new URL(`../../content/chapters/${id}.mdx`, import.meta.url), 'utf8');

const adrOptionsSource = readFileSync(new URL('../adr/adr-options.ts', import.meta.url), 'utf8');

const textsOf = (scenario: WorkspaceScenario): string[] => [
  scenario.label,
  scenario.chat.workspace,
  scenario.chat.channel,
  scenario.chat.placeholder,
  ...scenario.chat.channels.map((channel) => channel.name),
  ...scenario.chat.buttons.map((button) => button.label),
  ...Object.values(scenario.actors).flatMap((actor) => [actor.name, actor.avatar]),
  ...scenario.history.map((post) => post.text),
  ...scenario.timeline.flatMap((event) => (event.kind === 'post' ? [event.post.text] : [])),
  ...(scenario.memo === undefined
    ? []
    : [scenario.memo.title, scenario.memo.unknown, ...scenario.memo.items.flatMap((item) => [item.label, item.text])]),
  ...(scenario.gates === undefined
    ? []
    : [
      ...scenario.gates.reply.requires.map((item) => item.reason),
      scenario.gates.reply.reasons.all,
      scenario.gates.reply.reasons.several,
    ]),
  ...(scenario.reply === undefined
    ? []
    : [...scenario.reply.lines.map((line) => line.text), ...scenario.reply.followUps.map((item) => item.text)]),
  ...scenario.tabs.flatMap((tab) => [tab.title, tab.label, tab.url, tab.note ?? '']),
  ...scenario.tabs.flatMap((tab) =>
    tab.kind === 'doc'
      ? [tab.config.title, tab.config.updatedBy ?? '']
      : tab.kind === 'pr'
      ? [tab.config.title, tab.config.owner, tab.config.name, tab.config.review?.pendingTitle ?? '']
      : tab.kind === 'editor'
      ? [tab.config.project, tab.config.branch, ...projectFilesOf(tab.config.snapshot)]
      : []
  ),
];

const postsOf = (scenario: WorkspaceScenario): Post[] => [
  ...scenario.history,
  ...scenario.timeline.flatMap((event) => (event.kind === 'post' ? [event.post] : [])),
];

const allScenarios: readonly (readonly [string, WorkspaceScenario])[] = [
  ...entries,
  ['intro/incident', incidentScenario],
  ['intro/evidence', evidenceScenario],
];

type Spoken = { readonly where: string; readonly actor: string; readonly text: string; readonly channel: string };

const spokenOf = (scenario: WorkspaceScenario): Spoken[] => [
  ...scenario.history.map((post, index) => ({
    where: `history[${index}]`,
    actor: post.actor,
    text: post.text,
    channel: channelOfPost(post, scenario.chat.channel),
  })),
  ...scenario.timeline.flatMap((event, index) =>
    event.kind === 'post'
      ? [{
        where: `timeline[${index}]`,
        actor: event.post.actor,
        text: event.post.text,
        channel: channelOfPost(event.post, scenario.chat.channel),
      }]
      : []
  ),
  ...(scenario.reply?.followUps ?? []).map((followUp, index) => ({
    where: `reply.followUps[${index}]`,
    actor: followUp.actor,
    text: followUp.text,
    channel: followUp.channel ?? scenario.chat.channel,
  })),
  ...(scenario.reply?.grounded === undefined ? [] : [{
    where: 'reply.grounded.challenge',
    actor: scenario.reply.grounded.challenge.actor,
    text: scenario.reply.grounded.challenge.text,
    channel: scenario.chat.channel,
  }]),
  ...(scenario.reply?.grounded?.incomplete === undefined ? [] : [{
    where: 'reply.grounded.incomplete.challenge',
    actor: scenario.reply.grounded.challenge.actor,
    text: scenario.reply.grounded.incomplete.challenge,
    channel: scenario.chat.channel,
  }]),
];

const channelProblems = (id: string, scenario: WorkspaceScenario): string[] => {
  const nameOf = (actor: string): string => scenario.actors[actor]?.name ?? actor;
  const expectedChannel = (actor: string): string =>
    nameOf(actor) === '同僚' ? devChannel : nameOf(actor) === 'kosui' ? handsOnChannel : scenario.chat.channel;
  const problems: string[] = [];
  for (const item of spokenOf(scenario)) {
    const head = `${id} ${item.where} ${nameOf(item.actor)}「${item.text.slice(0, 16)}」`;
    const expected = expectedChannel(item.actor);
    if (item.channel !== expected) problems.push(`${head}は「${item.channel}」にあるが、「${expected}」にあるべき`);
    if (item.channel === devChannel && nameOf(item.actor) !== '同僚') {
      problems.push(`${head}は「${devChannel}」にあるが、同僚以外の発言者である`);
    }
    if (item.channel === inquiryChannel && ['同僚', 'kosui'].includes(nameOf(item.actor))) {
      problems.push(`${head}は「${inquiryChannel}」にあるが、${nameOf(item.actor)}の発言である`);
    }
  }
  const hasColleague = spokenOf(scenario).some((item) => nameOf(item.actor) === '同僚');
  if (hasColleague && !scenario.chat.channels.some((channel) => channel.name === devChannel)) {
    problems.push(`${id} は同僚の発言があるが、chat.channels に「${devChannel}」がない`);
  }
  return problems;
};

const summary = (scenario: WorkspaceScenario): string[] =>
  scenario.tabs.map((tab) => `${tab.key}:${tab.kind}:${tab.title}`);

const inquiry = 'ポチちゃんの来院です（visit-pochi）。誰がいつなんでキャンセルしたか、わかりますか？';
const whyNotRecorded = 'なんで記録取ってないんですか';
const afterIncident = 'さっきの件、おつかれさまでした';
const ownQuestion =
  '仕事で「これ、誰がいつ変えたの？」「なんでこうなってるの？」と聞かれて、DB を見ても分からなかったことはありませんか？\nそのときにあなたが聞かれた質問を、下の入力欄に1つ書いて、送ってみてください。たとえば、こんなのです。';
const afterOwnQuestion =
  '質問を送れたら、次のことを考えてみてください。あなたが普段の業務で運用しているシステムは、あなたが書いた質問に答えるための情報を、データベースに保持していますか？\n質問を思いつかない人は、何も書かなくて大丈夫です。何も書かない人は、画面の上の右向きの矢印のボタンを押して、次のページへ進んでください。何も送らなかった人には、この後のページが、質問の代わりに、カスタマーサポートから届いた問い合わせを表示します。ポチの来院を、誰が、いつ、なぜキャンセルしたのかを尋ねる問い合わせです。';
const wantRecord = '再発防止で、キャンセルしたときに記録を残すようにしたいです';
const runTests = '先にテストを書いておいたので、まず流してみてください。いまは4件落ちるはずです';
const failedFour = '落ちた4件が、これから足すところです👍';
const prRequested =
  'キャンセルの記録をどう残すか、ADR にまとめてプルリクエストを出してもらえますか。叩き台は、コーディングエージェントに作らせて大丈夫です';
const reviewCommented = 'プルリクエストにコメントしました。見てもらえますか';
const reviewApproved = 'プルリクエストを Approve しました。この案で進めます';
const agreed = '同じ意見です。この案で進めます';
const cancelRecordComments: AdrReviews = {
  'append-in-update': [
    agreed,
    'この案にも欠点があって、記録の保存に不具合があると、来院のキャンセルも失敗します。それでも、問い合わせに答えられることと、記録を取りこぼさないことを優先しました',
  ],
  'write-to-log': [
    'ログに出力する案ですね。DB の変更が不要なのは、この案の利点だと思います',
    'ただ、ログの出力は、来院の更新と同じトランザクションに入れられません。更新だけが成功して、記録が残らないことがあります',
  ],
  'add-visits-column': [
    'visits テーブルに列を追加する案ですね。テーブルが増えませんし、来院ごとのキャンセルが1回だけなら、これで足ります',
    'ただ、同じ来院をもう一度キャンセルすると、前回の人と理由が上書きされます。visits テーブルの変更も必要になります',
  ],
  'db-feature': [
    'DB の機能で自動的に記録する案ですね。更新処理ごとにコードを足さなくて済みますし、SQL で直接 UPDATE した変更も記録できます',
    'ただ、自動で記録できるのは、変更の前後の値だけです。今回の問い合わせで聞かれた、キャンセルした人と理由は記録できません',
  ],
  'rebuild-system': [
    'システム全体を作り直す案ですね。記録の実装が漏れる更新処理が無くなるのは、この案の利点だと思います',
    'ただ、全機能を一度に移行するので、停止と不具合のリスクが大きくなります',
  ],
};
const recordTableComments: AdrReviews = {
  'json-payload': [
    agreed,
    'この案にも欠点があって、payload の中の値を DB が検査しませんし、外部キー制約も設定できません。それでも、記録する出来事を追加しても、運用の負荷が高くならないことを優先しました',
  ],
  'table-per-event': [
    '出来事ごとにテーブルを分けたままにする案ですね。値の有無を DB が列ごとに検査できますし、外部キー制約も設定できます',
    'ただ、記録する出来事を追加するたびに、テーブルが増えます。それを読み取る SQL も増えるので、運用の負荷が高くなります',
  ],
  'column-per-value': [
    '出来事ごとに異なる値を列にする案ですね。JSON から取り出さなくても値を読み取れるのは、この案の利点だと思います',
    'ただ、操作した人や理由が無い出来事もあるので、列を必須にできません。記録する出来事を追加するたびに、列も増えます',
  ],
};
const migrationComments: AdrReviews = {
  'import-as-migrated': [
    agreed,
    'この案にも欠点があって、business_events テーブルの行が、導入する前からある来院の数だけ増えます。それでも、集計が数え直した値と一致することと、導入の前後を区別できることを優先しました',
  ],
  'leave-as-is': [
    '取り込まない案ですね。移行の作業が要らないのは、この案の利点だと思います',
    'ただ、数え直した値が、集計より少ないままになります。差が出たときに、導入する前のキャンセルなのか、キャンセル数の書き換えなのかを区別できません',
  ],
  'rebuild-counts': [
    'キャンセル数を業務イベントから作り直す案ですね。キャンセル数が、数え直した値といつも一致するようになります',
    'ただ、導入する前のキャンセルが、キャンセル数から消えます。4月1日は、正しい3件ではなく2件になってしまいます',
  ],
  'import-as-cancelled': [
    'VisitCancelled として取り込む案ですね。キャンセル数を数え直す SQL を変えなくて済むのは、この案の利点だと思います',
    'ただ、導入する前のキャンセルは、理由と操作者が残っていません。空にするか作るかになりますし、導入した後のキャンセルと区別できなくなります',
  ],
};
const externalSyncComments: AdrReviews = {
  'received-and-result': [
    agreed,
    'この案にも欠点があって、来院が見つからないときや、届いた内容を検証できなかったときは、届いたことが残りません。それでも、エンティティを増やさずに、業務のルールを変えた後に取り込み結果を計算し直せることを優先しました',
  ],
  'result-only': [
    '取り込み結果だけを記録する案ですね。届いたキャンセル1件ごとに1行で済むのは、この案の利点だと思います',
    'ただ、予約サイトから届いた内容が残りません。業務のルールを変えた後に、取り込み結果を計算し直せなくなります',
  ],
  'import-request': [
    agreed,
    'この案にも欠点があって、予約システムが扱うエンティティに、取り込み依頼が増えます。それでも、届いた内容を検証できなかったときも、届いたことと理由を残せることを優先しました',
  ],
};
const auditLogComments: AdrReviews = {
  'split-then-generate': [
    agreed,
    'この案にも欠点があって、過渡期の間は、監査ログと業務イベントの2つの仕組みを保守し続けることになります。それでも、理由を回答できることと、業務イベントを記録していない変更が監査ログから消えないことを優先しました',
  ],
  'audit-log-only': [
    '監査ログだけで済ませる案ですね。記録の仕組みを変えなくて済むのは、この案の利点だと思います',
    'ただ、監査ログが持つのは、変更前後の値と操作者だけです。情シスから聞かれた業務上の理由は、回答できないままです',
  ],
  'generate-now': [
    'いますぐ監査ログを業務イベントから生成する案ですね。記録が業務イベントだけになって、仕組みがシンプルになります',
    'ただ、診察の完了は、まだ業務イベントを記録していません。いま切り替えると、診察の完了の変更が監査ログから消えます',
  ],
};

const tablePrRequested =
  'キャンセル以外の出来事も記録するときに、テーブルをどう持つか、ADR にまとめてプルリクエストを出してもらえますか。叩き台は、今回もコーディングエージェントに作らせて大丈夫です';
const prSeen = 'PR 見ました！差分、思ったより小さいですね';
const prRemaining = '足したあとに残る作業も書いておきます';
const thanks = 'わー、ありがとうございます！これで次からは答えられますね🙏';
const otherClinicFirst = 'お疲れ様です！別の病院さんから、また同じ問い合わせが来てて…';
const otherClinicSecond = 'ポチちゃんの来院（visit-pochi）、なんでキャンセルになってるか分かりますか？';
const staffReply = '受付スタッフが、飼い主の都合でキャンセルしてます';
const answeredThanks = 'はやっ！ありがとうございます、病院さんに伝えます🙏';
const tamaAsked = 'あと、タマちゃん（visit-tama）の方もキャンセルの理由わかりますか？';
const tamaAnswer = 'タマの方は、記録を足す前のキャンセルなので、理由は残ってないです…';
const tamaAcknowledged = 'そうなんですね…了解です';
const cancelledLine = '{operated_by}が、{reason}でキャンセルしてます（{event_at}）';
const noRecord = 'この行には、キャンセルの記録が残ってないです…';
const askedPochiRow = 'それはポチ（visit-pochi）の来院の行ですか？ id の列を見てもらえると助かります';
const askedTamaRow = 'それはポチの来院の記録ではないですか？ タマ（visit-tama）の方を知りたいです';
const askedWhoWhy = '誰がなぜキャンセルしたかを知りたいです。その行から分かりますか？';
const selectRowReason = '結果の表から、根拠にする行を選択すると返信できます。';
const otherTeams = '記録の話、ほかのチームからも相談が来てます';
const threeConsultations = '3つあるので順番に見ていきましょう';
const pastExperience =
  '医療SaaSの共通基盤で、既存の顧客基盤に最新状態しか残っておらず、過去のユーザー、店舗、端末、ライセンスの変化を追うことが難しかった経験があります';
const closestQuestion = '普段の業務で運用しているシステムに近いのはどれか、考えながら見てもらえると';
const financeGreeting = 'お疲れ様です。4月1日の診察のキャンセル件数の件で質問です';
const financeAsked = '集計だと3件なんですが、一覧で数えると2件しかなくて…どっちが正しいですか？';
const financeAnswer =
  '集計の3件が正しいと思います。ただ、業務イベントで内訳まで確かめられるのは2件で、残りの1件は業務イベントを入れる前のキャンセルなので確かめられません。業務イベントから正しい件数を出すには、集計に入るキャンセルがすべて業務イベントとして残っている必要があります';
const financeThanks = 'なるほど、助かります！';
const migrateOldData =
  '業務イベントを入れる前のキャンセルが、数え直した件数に入っていませんね。古いデータをどう扱うか、決めておいた方がいいですよ';
const migrationPrRequested =
  '業務イベントを入れる前のデータをどう扱うか、ADR にまとめてプルリクエストを出してもらえますか。叩き台は、今回もコーディングエージェントに作らせて大丈夫です';
const secondConsultation = '2つ目は、カスタマーサポートからの相談です';
const siteGreeting = 'すみません、また1件お願いします🙏';
const siteAsked =
  'コタロウの飼い主さんから、予約サイトではキャンセルになってるのに、こっちでは診察済みになってるって連絡があって…どっちが正しいですか？';
const siteAnswer =
  'こっちの診察済みが正しいです。予約サイトのキャンセルは届いていて、記録に残ってます。ただ、診察が終わった来院だったので、状態は変えていません';
const siteThanks = 'ありがとうございます、飼い主さんにそう伝えます！';
const externalSyncMigration =
  '導入前に予約サイトから届いたキャンセルは、取り込みの記録に出てきません。ADR 3 のとおり VisitMigrated で取り込んでも、予約サイトから来たのか、いつ届いたのかは分からないままです';
const externalSyncPrRequested =
  '予約サイトから届いたキャンセルをどう記録するか、ほかの案とも比べて、ADR にまとめてプルリクエストを出してもらえますか。叩き台は、今回もコーディングエージェントに作らせて大丈夫です';
const thirdConsultation = '3つ目は、情シスからの相談です';
const auditGreeting = 'お疲れ様です、監査対応で確認させてください';
const auditAsked = '監査ログに reserved → cancelled の変更は残ってるんですが、理由が載ってなくて。分かりますか？';
const auditAnswer = '監査ログと記録を突き合わせると、理由が分かる変更と、分からない変更があります。一覧を出しました';
const auditThanks = 'ありがとうございます。理由が無い分は別途確認します';
const auditLogMigration =
  '導入前の監査ログの変更は、業務イベントが無いので理由が分かりません。ADR 3 のとおり VisitMigrated で取り込んでも、監査ログに無い理由は埋まりません';
const auditLogPrRequested =
  '監査ログと業務イベントの役割をどう分けるか、ほかの案とも比べて、ADR にまとめてプルリクエストを出してもらえますか。叩き台は、今回もコーディングエージェントに作らせて大丈夫です';
const comparisonMade = '3つを同じ軸で並べた表を作りました';
const chooseOne = 'あなたが普段の業務で運用しているシステムに近いパターンを、1つ選んでみてください';
const takeHome = '時間の関係で、実装は持ち帰りにします';
const startingCodes = '開始コードを3つ置いておくので、選んだパターンで試してみてください';
const goodWork = 'おつかれさまでした！';
const todayMemo = '今日やったことを設計メモにまとめました';
const decideLast =
  '最後に、あなたが普段の業務で運用しているシステムの更新処理から、記録を足す更新処理を1つ決めて、下の入力欄に書いて、送ってみてください';
const skipIfNone = '答えたい質問が特に無ければ、足さなくて大丈夫です';

type AdrCase = {
  readonly id: string;
  readonly number: number;
  readonly pull: number;
  readonly requested: string;
  readonly subject: string;
  readonly decided: Readonly<Record<string, string>>;
  readonly file: string;
  readonly session: string;
  readonly ask: string;
  readonly presented: string;
  readonly options: readonly ChoosableOption[];
  readonly optionsName: string;
  readonly reviews: AdrReviews;
  readonly comments: AdrReviews;
  readonly adopted: readonly string[];
  readonly sections: readonly (readonly [string, boolean])[];
  readonly concealed: readonly string[];
  readonly later: readonly (readonly [string, string])[];
};

const adrCases: readonly AdrCase[] = [
  {
    id: 'chapter-2/01',
    number: 1,
    pull: 1,
    requested: prRequested,
    subject: 'キャンセルの記録を、どこに、どう残すか',
    decided: { 'append-in-update': 'キャンセルの記録を、来院の更新と同じトランザクションで追記する' },
    file: 'docs/adr/1-cancel-record.md',
    session: 'キャンセルの記録の ADR',
    ask: 'キャンセルの記録をどう残すかを決めたいです。ADR の叩き台を作ってください。',
    presented: 'ADR の叩き台を作りました。記録の残し方の案は5つです。',
    options: cancelRecordOptions,
    optionsName: 'cancelRecordOptions',
    reviews: cancelRecordReviews,
    comments: cancelRecordComments,
    adopted: ['append-in-update'],
    sections: [['背景', false], ['決定', true], ['結果', true], ['検討した案', false]],
    concealed: ['トランザクション', '追記', 'record-in'],
    later: [],
  },
  {
    id: 'chapter-2/03',
    number: 2,
    pull: 2,
    requested: tablePrRequested,
    subject: '出来事ごとの記録を、どのテーブルに、どう保存するか',
    decided: { 'json-payload': '出来事ごとの記録を、1つのテーブルにまとめる' },
    file: 'docs/adr/2-record-table.md',
    session: '記録のテーブルの ADR',
    ask: 'キャンセル以外の出来事も記録するときに、テーブルをどう持つかを決めたいです。ADR の叩き台を作ってください。',
    presented: 'ADR の叩き台を作りました。テーブルの持ち方の案は3つです。',
    options: recordTableOptions,
    optionsName: 'recordTableOptions',
    reviews: recordTableReviews,
    comments: recordTableComments,
    adopted: ['json-payload'],
    sections: [['背景', false], ['決定', true], ['列の対応', true], ['結果', true], ['検討した案', false]],
    concealed: ['1つのテーブル', '業務イベント', 'business_events'],
    later: [['explain', '3つの列を関数にたとえる']],
  },
  {
    id: 'chapter-4/03',
    number: 3,
    pull: 4,
    requested: migrationPrRequested,
    subject: '業務イベントを導入する前のデータを、どう扱うか',
    decided: { 'import-as-migrated': '業務イベントを導入する前のデータを、移行用のイベントとして取り込む' },
    file: 'docs/adr/3-existing-data.md',
    session: '導入する前のデータの ADR',
    ask: '業務イベントを導入する前のデータをどう扱うかを決めたいです。ADR の叩き台を作ってください。',
    presented: 'ADR の叩き台を作りました。導入する前のデータの扱いの案は4つです。',
    options: migrationOptions,
    optionsName: 'migrationOptions',
    reviews: migrationReviews,
    comments: migrationComments,
    adopted: ['import-as-migrated'],
    sections: [['背景', false], ['決定', true], ['結果', true], ['検討した案', false]],
    concealed: ['移行', '取り込', 'migrat', 'VisitMigrated'],
    later: [],
  },
  {
    id: 'chapter-4/06',
    number: 4,
    pull: 5,
    requested: externalSyncPrRequested,
    subject: '予約サイトから届いたキャンセルを、どう記録するか',
    decided: {
      'received-and-result': '予約サイトから届いた事実と、取り込み結果を分けて記録する',
      'import-request': '予約サイトから届いた内容を、「取り込み依頼作成」イベントとして記録する',
    },
    file: 'docs/adr/4-external-cancellation.md',
    session: '予約サイトのキャンセルの ADR',
    ask: '予約サイトから届いたキャンセルをどう記録するかを決めたいです。ADR の叩き台を作ってください。',
    presented: 'ADR の叩き台を作りました。記録の方法の案は3つです。',
    options: externalSyncOptions,
    optionsName: 'externalSyncOptions',
    reviews: externalSyncReviews,
    comments: externalSyncComments,
    adopted: ['received-and-result', 'import-request'],
    sections: [['背景', false], ['決定', true], ['結果', true], ['決定', true], ['結果', true], ['検討した案', false]],
    concealed: ['分けて', '取り込み結果', 'separate', '取り込み依頼'],
    later: [],
  },
  {
    id: 'chapter-4/09',
    number: 5,
    pull: 6,
    requested: auditLogPrRequested,
    subject: '監査ログと業務イベントの役割を、どう分けるか',
    decided: { 'split-then-generate': '監査ログで足りる領域と、業務イベントで残す領域を分ける' },
    file: 'docs/adr/5-audit-log-and-events.md',
    session: '監査ログの ADR',
    ask: '監査ログと業務イベントの役割をどう分けるかを決めたいです。ADR の叩き台を作ってください。',
    presented: 'ADR の叩き台を作りました。役割の分け方の案は3つです。',
    options: auditLogOptions,
    optionsName: 'auditLogOptions',
    reviews: auditLogReviews,
    comments: auditLogComments,
    adopted: ['split-then-generate'],
    sections: [['背景', false], ['決定', true], ['結果', true], ['検討した案', false]],
    concealed: ['足りる領域', '過渡期', 'split'],
    later: [],
  },
];
const answered: readonly (readonly [string, string])[] = [
  ['support', inquiry],
  ['support', whyNotRecorded],
  ['support', otherClinicFirst],
  ['support', otherClinicSecond],
  ['you', staffReply],
  ['support', answeredThanks],
];
const earlier: readonly (readonly [string, string])[] = [
  ['support', inquiry],
  ['support', whyNotRecorded],
  ['colleague', afterIncident],
  ['kosui', ownQuestion],
  ['kosui', afterOwnQuestion],
  ['colleague', wantRecord],
  ['colleague', runTests],
  ['colleague', failedFour],
];

const chapter4Texts = [
  otherTeams,
  threeConsultations,
  pastExperience,
  closestQuestion,
  financeGreeting,
  financeAsked,
  financeAnswer,
  financeThanks,
  migrateOldData,
  migrationPrRequested,
  secondConsultation,
  siteGreeting,
  siteAsked,
  siteAnswer,
  siteThanks,
  externalSyncMigration,
  externalSyncPrRequested,
  thirdConsultation,
  auditGreeting,
  auditAsked,
  auditAnswer,
  auditThanks,
  auditLogMigration,
  auditLogPrRequested,
  comparisonMade,
  chooseOne,
  takeHome,
  startingCodes,
  goodWork,
  todayMemo,
  decideLast,
  skipIfNone,
];

const pairs = (scenario: WorkspaceScenario): (readonly [string, string])[] =>
  postsOf(scenario).map((post) => [post.actor, post.text] as const);

const opened = (scenario: WorkspaceScenario): (readonly [string, string])[] =>
  scenario.timeline.flatMap((
    event,
  ) => (event.at !== undefined && event.kind === 'post' ? [[event.post.actor, event.post.text] as const] : []));

const openedAt = (scenario: WorkspaceScenario): (number | undefined)[] =>
  scenario.timeline.flatMap((event) => (event.at !== undefined && event.kind === 'post' ? [event.at] : []));

const timedPostsOf = (scenario: WorkspaceScenario): { readonly at: number; readonly channel: string }[] =>
  scenario.timeline.flatMap((event) =>
    event.at !== undefined && event.kind === 'post'
      ? [{ at: event.at, channel: event.post.channel ?? scenario.chat.channel }]
      : []
  );

describe('第1章から第4章とまとめの筋書き', () => {
  it('24 ページ分あり、章のページと同じ ID を持つ', () => {
    expect(Object.keys(lessonScenarios)).toEqual([
      'chapter-1/02',
      'chapter-1/03',
      'chapter-2/01',
      'chapter-2/02',
      'chapter-2/03',
      'chapter-2/04',
      'chapter-2/05',
      'chapter-3/01',
      'chapter-3/02',
      'chapter-3/03',
      'chapter-3/04',
      'chapter-4/01',
      'chapter-4/02',
      'chapter-4/03',
      'chapter-4/04',
      'chapter-4/05',
      'chapter-4/06',
      'chapter-4/07',
      'chapter-4/08',
      'chapter-4/09',
      'chapter-4/10',
      'chapter-4/11',
      'summary/01',
      'summary/02',
    ]);
    expect(new Set(entries.map(([, scenario]) => scenario.id)).size).toBe(24);
  });

  it.each(entries)('%s は、検査に通り、時計の無い筋書きで、MDX のスロットと対応している', (id, scenario) => {
    expect(scenarioProblems(scenario)).toEqual([]);
    expect(scenario.mode).toBe('untimed');
    const source = mdxOf(id);
    expect(source).toContain(`scenario={`);
    const slots = [...source.matchAll(/<Fragment slot="([^"]+)">/g)].map((match) => match[1]);
    const slotted = scenario.tabs.filter((tab) => tab.kind !== 'console' && tab.kind !== 'agent').map((tab) => tab.key);
    expect(slots.sort()).toEqual(slotted.sort());
  });

  it('どのページも「# ハンズオン」で参加者がメッセージを送れて、送った内容を残すのは問いを書く 2 ページだけである', () => {
    for (const [id, scenario] of entries) {
      expect(scenario.chat.live?.channel, id).toBe(handsOnChannel);
    }
    const saving = entries.flatMap(([id, scenario]) =>
      scenario.chat.live?.saveAs === undefined ? [] : [[id, scenario.chat.live.saveAs, scenario.done]]
    );
    expect(saving).toEqual([
      ['chapter-1/02', 'chapter-1', 'question:written'],
      ['summary/02', 'summary-update', 'question:written'],
    ]);
  });

  it('発言者は、カスタマーサポート、あなた、同僚、経理、情シス、kosui の 6 人で、頭文字と色が異なる', () => {
    for (const [, scenario] of entries) {
      const actors = Object.values(scenario.actors);
      expect(actors.map((actor) => [actor.name, actor.avatar, actor.tone])).toEqual([
        ['カスタマーサポート', 'カ', 'rose'],
        ['あなた', 'あ', 'blue'],
        ['同僚', '同', 'violet'],
        ['経理', '経', 'green'],
        ['情シス', '情', 'amber'],
        ['kosui', 'k', 'slate'],
      ]);
      expect(new Set(actors.map((actor) => actor.avatar)).size).toBe(6);
      expect(new Set(actors.map((actor) => actor.tone)).size).toBe(6);
      expect(Object.values(scenario.actors).filter((actor) => actor.self === true).map((actor) => actor.name)).toEqual([
        'あなた',
      ]);
    }
  });

  it('導入の 2 つの筋書きの発言者は、表示名で固定する', () => {
    expect(Object.values(incidentScenario.actors).map((actor) => actor.name)).toEqual(['カスタマーサポート', 'あなた']);
    expect(Object.values(evidenceScenario.actors).map((actor) => actor.name)).toEqual([
      'カスタマーサポート',
      'あなた',
      '同僚',
      '経理',
      '情シス',
      'kosui',
    ]);
  });

  it('導入の発言者の名前と頭文字を引き継ぐ', () => {
    const [, first] = entries[0] ?? [];
    expect(first?.actors['support']).toEqual(incidentScenario.actors['support']);
    expect(first?.actors['you']).toEqual(incidentScenario.actors['you']);
  });

  it('既定のチャンネルは「# 問い合わせ対応」で、一覧の末尾に「# ハンズオン」がある', () => {
    for (const [, scenario] of entries) {
      expect(scenario.chat.channel).toBe('# 問い合わせ対応');
      expect(scenario.chat.channels.map((channel) => channel.name).at(-1)).toBe('# ハンズオン');
    }
  });

  it('同僚の発言は「# dev」、kosui の発言は「# ハンズオン」、他の発言者の発言は既定のチャンネルに出る', () => {
    expect(allScenarios.flatMap(([id, scenario]) => channelProblems(id, scenario))).toEqual([]);
  });

  describe('発言のチャンネルの検査は、誤った筋書きを検出する', () => {
    const base = lessonScenarios['chapter-3/01'];
    if (base === undefined) throw new Error('筋書きがありません');
    const followUp = { actor: 'support', delay: 1.2, text: answeredThanks };

    it('返信の発言者が同僚だと、既定のチャンネルに出てしまうので検出する', () => {
      const wrong: WorkspaceScenario = {
        ...base,
        reply: { lines: [], followUps: [{ ...followUp, actor: 'colleague' }] },
      };
      const problems = channelProblems('wrong', wrong);
      expect(problems).toHaveLength(2);
      expect(problems[0]).toBe(
        `wrong reply.followUps[0] 同僚「${
          answeredThanks.slice(0, 16)
        }」は「${inquiryChannel}」にあるが、「${devChannel}」にあるべき`,
      );
    });

    it('同僚の発言がチャンネルを指定していないと、検出する', () => {
      const wrong: WorkspaceScenario = { ...base, history: [{ actor: 'colleague', text: afterIncident }] };
      expect(channelProblems('wrong', wrong)[0]).toContain(
        `wrong history[0] 同僚「${afterIncident}」は「${inquiryChannel}」にある`,
      );
    });

    it('同僚以外の発言が「# dev」にあると、検出する', () => {
      const wrong: WorkspaceScenario = { ...base, history: [{ actor: 'support', channel: devChannel, text: inquiry }] };
      expect(channelProblems('wrong', wrong)).toHaveLength(2);
    });

    it('同僚の発言があるのに、チャンネルの一覧に「# dev」がないと、検出する', () => {
      const wrong: WorkspaceScenario = {
        ...base,
        history: [{ actor: 'colleague', channel: devChannel, text: afterIncident }],
        chat: { ...base.chat, channels: base.chat.channels.filter((channel) => channel.name !== devChannel) },
      };
      expect(channelProblems('wrong', wrong)).toEqual([
        `wrong は同僚の発言があるが、chat.channels に「${devChannel}」がない`,
      ]);
    });
  });

  it('開いた時点で届く発言があるページは、開いた時点のチャンネルがその最初の発言のチャンネルである', () => {
    for (const [id, scenario] of allScenarios) {
      const first = timedPostsOf(scenario).find((post) => post.at === 0);
      expect(openingChannel(scenario.timeline, scenario.chat.channel), id).toBe(
        first === undefined ? scenario.chat.channel : first.channel,
      );
    }
  });

  it('第1章 3 ページ目は、同僚の発言で始まるので、開いた時点のチャンネルが「# dev」である', () => {
    const scenario = lessonScenarios['chapter-1/03'];
    if (scenario === undefined) throw new Error('筋書きがありません');
    expect(openingChannel(scenario.timeline, scenario.chat.channel)).toBe(devChannel);
  });

  it('参加者への問いかけ 6 件と、第4章の経験の 1 件だけが kosui の発言である', () => {
    const asked = new Set([
      ownQuestion,
      afterOwnQuestion,
      pastExperience,
      closestQuestion,
      chooseOne,
      decideLast,
      skipIfNone,
    ]);
    const found = new Set<string>();
    for (const [, scenario] of entries) {
      for (const post of postsOf(scenario)) {
        if (asked.has(post.text)) found.add(post.text);
        expect(post.actor === 'kosui', post.text).toBe(asked.has(post.text));
      }
    }
    expect(found).toEqual(asked);
  });

  it('折りたたむのは、演習の 2 ページと、タブが文書だけのページと、ADR の 5 ページである', () => {
    const docsOnly = entries
      .filter(([, scenario]) => scenario.tabs.every((tab) => tab.kind === 'doc'))
      .map(([id]) => id);
    expect(docsOnly).toEqual([
      'chapter-1/02',
      'chapter-3/02',
      'chapter-3/03',
      'chapter-4/01',
      'chapter-4/04',
      'chapter-4/07',
      'chapter-4/10',
      'summary/01',
      'summary/02',
    ]);
    expect(entries.filter(([, scenario]) => scenario.chat.collapsed === true).map(([id]) => id).sort()).toEqual(
      ['chapter-2/02', 'chapter-2/04', ...adrCases.map((item) => item.id), ...docsOnly].sort(),
    );
  });

  it('返信の後のカスタマーサポートの発言は 0.6 秒で届き、経理と情シスの発言は 1.2 秒で届く', () => {
    const followUpDelays = (id: string): (number | undefined)[] =>
      lessonScenarios[id]?.reply?.followUps.map((item) => item.delay) ?? [];
    for (const id of ['chapter-3/01', 'chapter-3/04']) {
      expect(followUpDelays(id), id).toEqual([0.6]);
    }
    expect(followUpDelays('chapter-4/05')).toEqual([0.6, 4.5]);
    expect(followUpDelays('chapter-4/08')).toEqual([1.2, 4.5]);
    expect(followUpDelays('chapter-4/02')).toEqual([1.2, 4.5]);
  });

  it('テストが通った後のカスタマーサポートの発言は 0.6 秒で届く', () => {
    const posted = lessonScenarios['chapter-2/04']?.timeline.filter(
      (event) => event.kind === 'post' && event.when === 'tests:passed',
    );
    expect(posted).toHaveLength(1);
    expect(posted?.[0]?.kind === 'post' && posted[0].delay).toBe(0.6);
  });

  it('投稿の文は、定めた文だけである', () => {
    const allowed = new Set([
      inquiry,
      whyNotRecorded,
      afterIncident,
      ownQuestion,
      afterOwnQuestion,
      wantRecord,
      runTests,
      failedFour,
      prRequested,
      reviewCommented,
      reviewApproved,
      tablePrRequested,
      prSeen,
      prRemaining,
      thanks,
      otherClinicFirst,
      otherClinicSecond,
      staffReply,
      answeredThanks,
      tamaAsked,
      tamaAnswer,
      tamaAcknowledged,
      ...chapter4Texts,
    ]);
    for (const [id, scenario] of entries) {
      for (const post of postsOf(scenario)) {
        expect(allowed.has(post.text), `${id}: ${post.text}`).toBe(true);
      }
    }
  });

  it('返信の文と聞き返しの文は、定めた文だけである', () => {
    const allowed = new Set([
      cancelledLine,
      noRecord,
      askedPochiRow,
      askedTamaRow,
      askedWhoWhy,
      tamaAnswer,
      answeredThanks,
      tamaAcknowledged,
    ]);
    for (const [id, scenario] of entries) {
      const reply = scenario.reply;
      if (reply === undefined || reply.grounded === undefined) continue;
      const texts = [
        ...reply.lines.map((line) => line.text),
        reply.grounded.line,
        reply.grounded.missing,
        reply.grounded.challenge.text,
        ...(reply.grounded.incomplete === undefined ? [] : [reply.grounded.incomplete.challenge]),
        ...reply.followUps.map((item) => item.text),
      ];
      for (const text of texts) expect(allowed.has(text), `${id}: ${text}`).toBe(true);
    }
  });

  it('投稿の文に、教材の本文の文をそのまま使わない', () => {
    for (const [id, scenario] of entries) {
      const source = mdxOf(id);
      const sentences = source.split(/[。\n]/).map((line) => line.trim()).filter((line) => line.length >= 12);
      for (const post of postsOf(scenario)) {
        for (const text of [post.text, ...(post.list ?? [])]) {
          for (const sentence of sentences) {
            expect(text, `${id}: ${sentence}`).not.toContain(sentence);
          }
        }
      }
    }
  });

  it('投稿に使う絵文字は、定めた文面のものだけである', () => {
    const emoji = /\p{Extended_Pictographic}/u;
    for (const [id, scenario] of entries) {
      for (const post of postsOf(scenario)) {
        if (emoji.test(post.text)) {
          expect([failedFour, thanks, answeredThanks, siteGreeting], id).toContain(post.text);
        }
      }
    }
  });

  it('開いた時点の投稿は、同じチャンネルでは 2 秒おき、チャンネルが変わるときは 4.5 秒おきに 1 件ずつ届く', () => {
    for (const [id, scenario] of entries) {
      const timed = timedPostsOf(scenario);
      const expected = timed.reduce<number[]>((times, item, index) => {
        const previous = index === 0 ? item.channel : timed[index - 1]?.channel;
        const gap = item.channel === previous ? 2 : 4.5;
        const last = times[index - 1];
        return [...times, last === undefined ? (gap === 2 ? 0 : gap) : last + gap];
      }, []);
      expect(openedAt(scenario), id).toEqual(expected);
    }
  });

  it('チャンネルが切り替わる前の発言は、表示されてから 3 秒以上見える', () => {
    for (const [id, scenario] of entries) {
      const timed = timedPostsOf(scenario);
      timed.forEach((item, index) => {
        const previous = timed[index - 1];
        if (previous === undefined || previous.channel === item.channel) return;
        expect(typingStartMs(item.at) - previous.at * 1000, `${id}[${index}]`).toBeGreaterThanOrEqual(3000);
      });
    }
  });

  describe('第1章', () => {
    it('2 ページ目は、導入のやり取りを履歴に持ち、開いた時点で同僚が 1 件、kosui が 2 件投稿する', () => {
      const scenario = lessonScenarios['chapter-1/02'];
      expect(scenario).toBeDefined();
      if (scenario === undefined) return;
      expect(scenario.history.map((post) => [post.actor, post.text])).toEqual([
        ['support', inquiry],
        ['support', whyNotRecorded],
      ]);
      expect(opened(scenario)).toEqual([
        ['colleague', afterIncident],
        ['kosui', ownQuestion],
        ['kosui', afterOwnQuestion],
      ]);
      expect(summary(scenario)).toEqual(['memo:doc:データ変更の記録について']);
      const question = postsOf(scenario).find((post) => post.text === ownQuestion);
      expect(question?.list).toEqual([
        'この予約は、誰がキャンセルしましたか。',
        'この金額は、いつ変わりましたか。なぜ変わりましたか。',
        'このアカウントは、なぜ止まっていますか。',
        '先月末の時点では、どうなっていましたか。',
      ]);
    });

    it('3 ページ目は、2 ページ目の投稿を履歴に持ち、テスト実行の合図で投稿する', () => {
      const scenario = lessonScenarios['chapter-1/03'];
      if (scenario === undefined) throw new Error('筋書きがありません');
      expect(scenario.history.map((post) => [post.actor, post.text])).toEqual([
        ['support', inquiry],
        ['support', whyNotRecorded],
        ['colleague', afterIncident],
        ['kosui', ownQuestion],
        ['kosui', afterOwnQuestion],
      ]);
      expect(opened(scenario)).toEqual([['colleague', wantRecord], ['colleague', runTests]]);
      const waiting = scenario.timeline.flatMap((event) => (event.when === undefined ? [] : [event]));
      expect(waiting).toMatchObject([{
        when: 'tests:ran',
        kind: 'post',
        post: { actor: 'colleague', text: failedFour },
      }]);
      expect(summary(scenario)).toEqual(['editor:editor:visits.test.ts — clinic-api', 'guide:doc:テストの読み方']);
    });
  });

  describe('第2章', () => {
    it('ADR の 2 ページは、それまでの投稿を履歴に持ち、同僚が1件投稿する', () => {
      const expected: [string, readonly (readonly [string, string])[], string][] = [
        ['chapter-2/01', earlier, prRequested],
        ['chapter-2/03', [...earlier, ['colleague', prRequested]], tablePrRequested],
      ];
      for (const [id, history, post] of expected) {
        const scenario = lessonScenarios[id];
        if (scenario === undefined) throw new Error(id);
        expect(scenario.history.map((item) => [item.actor, item.text]), id).toEqual(history);
        expect(opened(scenario), id).toEqual([['colleague', post]]);
      }
    });

    describe.each(adrCases)(
      'ADR $number は、参加者がエージェントと対話して案を決め、プルリクエストを提出して、同僚のレビューを受ける',
      (item) => {
        const scenario = lessonScenarios[item.id];
        if (scenario === undefined) throw new Error('筋書きがありません');
        const source = mdxOf(item.id);
        const optionIds = item.options.map((option) => option.id);
        const others = optionIds.filter((id) => !item.adopted.includes(id));

        it('完了条件は、採用案のどれかのレビューが Approved になったことで、別の案のレビューでは満たさない', () => {
          expect(scenario.done).toEqual({ any: item.adopted.map((key) => ({ name: 'option:reviewed', key })) });
          for (const adopted of item.adopted) {
            const fired = new Map<SignalName, Set<string>>();
            record(fired, 'option:reviewed', others[0] ?? '');
            expect(isMet(fired, scenario.done ?? 'workspace:started'), adopted).toBe(false);
            record(fired, 'option:reviewed', adopted);
            expect(isMet(fired, scenario.done ?? 'workspace:started'), adopted).toBe(true);
          }
        });

        it('開いた時点で、同僚が「# dev」に、ADR のプルリクエストの依頼を 1 件投稿する', () => {
          expect(opened(scenario)).toEqual([['colleague', item.requested]]);
          const post = scenario.timeline.flatMap((
            event,
          ) => (event.at !== undefined && event.kind === 'post' ? [event.post] : []));
          expect(post.map((first) => first.channel)).toEqual([devChannel]);
          expect(scenario.chat.buttons).toEqual([]);
          expect(scenario.reply).toBeUndefined();
        });

        it('タブは、最初から表示するエージェントと、後から追加するプルリクエストと文書で、チャットは畳まれる', () => {
          expect(scenario.tabs.map((tab) => [tab.key, tab.kind, tab.initial])).toEqual([
            ['agent', 'agent', undefined],
            ['memo', 'pr', false],
            ...item.later.map(([key]) => [key, 'doc', false]),
          ]);
          expect(scenario.tabs.slice(2).map((tab) => tab.title)).toEqual(item.later.map(([, title]) => title));
          expect(scenario.chat.collapsed).toBe(true);
        });

        it('エージェントのタブは、導入の障害対応のエージェントのタブと同じ表題、ラベル、URL の形式、ファビコンを持つ', () => {
          const intro = incidentScenario.tabs.find((tab) => tab.kind === 'agent');
          const agent = scenario.tabs[0];
          if (intro === undefined || agent === undefined) throw new Error('エージェントのタブがありません');
          expect([agent.title, agent.label, agent.url, agent.favicon]).toEqual([
            intro.title,
            intro.label,
            intro.url,
            intro.favicon,
          ]);
          expect(scenario.agent?.brand).toBe(incidentScenario.agent?.brand);
          expect(scenario.agent?.session).toBe(item.session);
        });

        it('プルリクエストのタブは、表題と番号と作成者と、Approved の前後の ADR の表題を持つ', () => {
          const tab = scenario.tabs[1];
          if (tab?.kind !== 'pr') throw new Error('プルリクエストのタブがありません');
          expect(tab.title).toBe(`ADR ${item.number}: ${item.subject}`);
          expect(tab.config.title).toBe(tab.title);
          expect(tab.url).toBe(`https://code.internal.example/clinic/clinic-api/pull/${item.pull}`);
          expect([tab.config.owner, tab.config.name, tab.config.number, tab.config.status]).toEqual([
            'clinic',
            'clinic-api',
            item.pull,
            'Open',
          ]);
          expect(tab.config.review).toMatchObject({
            file: item.file,
            author: 'you',
            reviewer: 'colleague',
            pendingTitle: item.subject,
            documentTitles: Object.fromEntries(
              item.adopted.map((id) => [id, `ADR ${item.number}: ${item.decided[id]}`]),
            ),
            draftLabel: 'コーディングエージェントが作成した叩き台',
            description: '決定は「{name}」です。',
            comments: item.reviews,
          });
        });

        it('Approved の前に表示する文は、決定の内容を含まない', () => {
          const decision = scenario.agent?.decision;
          const shown = [
            item.requested,
            item.subject,
            item.file,
            item.session,
            decision?.request ?? '',
            decision?.presented.text ?? '',
          ];
          for (const word of item.concealed) {
            for (const text of shown) expect(text, word).not.toContain(word);
          }
        });

        it('エージェントの対話の設定は、依頼の文と発言と、案と採用案を持つ', () => {
          const decision = scenario.agent?.decision;
          if (decision === undefined) throw new Error('対話の設定がありません');
          expect(scenario.agent?.stepDelayMs).toBe(incidentScenario.agent?.stepDelayMs);
          expect(decision.request).toBe(item.ask);
          expect(decision.presented).toEqual({ tools: [{ name: 'Write', target: item.file }], text: item.presented });
          expect(item.presented).toContain(`案は${optionIds.length}つです`);
          expect(decision.question).toEqual({
            first: 'どの案にしますか？',
            again: '別の案を選んでください。どの案にしますか？',
          });
          expect(decision.choose).toBe('この案にする');
          expect(decision.first).toEqual({
            tools: [{ name: 'Edit', target: item.file }, { name: 'Bash', target: 'gh pr create' }],
            text: '「{name}」で ADR を書き、プルリクエストを作成しました。',
          });
          expect(decision.again).toEqual({
            tools: [{ name: 'Edit', target: item.file }, { name: 'Bash', target: 'git push' }],
            text: '決定を「{name}」に書き換え、プルリクエストを更新しました。',
          });
          expect(decision.changesRequested).toBe('プルリクエストが Changes requested になりました。');
          expect(decision.approved).toEqual({
            tools: [{ name: 'Edit', target: item.file }],
            text: 'プルリクエストが Approved になりました。ADR に決定と結果を追記しました。',
          });
          expect(decision.options.map((option) => option.id)).toEqual(optionIds);
          expect(decision.adopted).toEqual(item.adopted);
          expect(Object.keys(item.decided)).toEqual(item.adopted);
        });

        it('案のデータは、文書とエージェントの画面で同じものを参照し、評価と採用はエージェントの案に含まない', () => {
          const decision = scenario.agent?.decision;
          if (decision === undefined) throw new Error('対話の設定がありません');
          expect(decision.options).toEqual(item.options.map(({ id, name, merit, demerit, sequence }) => ({
            id,
            name,
            merit,
            demerit,
            ...(sequence === undefined ? {} : { sequence }),
          })));
          for (const option of decision.options) {
            expect(Object.keys(option), option.id).not.toContain('marks');
            expect(Object.keys(option), option.id).not.toContain('adopted');
          }
        });

        it('プルリクエストのタブは、案を選んだ合図で追加し、別の案のレビューの合図では、エージェントのタブに未読の表示を付ける', () => {
          const waiting = scenario.timeline.flatMap((event) => (event.when === undefined ? [] : [event]));
          const tabEvents = waiting.flatMap((event) => (event.kind === 'tab' ? [event] : []));
          expect(
            tabEvents.filter((event) => event.when === 'option:chosen').map((
              event,
            ) => [event.key, event.tab, event.action]),
          )
            .toEqual(optionIds.map((id) => [id, 'memo', 'open']));
          expect(
            tabEvents.filter((event) => event.when === 'option:reviewed').map((
              event,
            ) => [event.key, event.tab, event.action]),
          )
            .toEqual(
              optionIds.flatMap((id) =>
                item.adopted.includes(id) ? item.later.map(([key]) => [id, key, 'add']) : [[id, 'agent', 'unseen']]
              ),
            );
        });

        it('レビューが表示されたとき、同僚が「# dev」に、採用案には承認の発言を、別の案にはコメントした発言を、案ごとの合図で 1 件ずつ出す', () => {
          const waiting = scenario.timeline.flatMap((
            event,
          ) => (event.when === undefined || event.kind !== 'post' ? [] : [event]));
          expect(waiting).toHaveLength(optionIds.length);
          expect(waiting.map((event) => event.key)).toEqual(optionIds);
          for (const event of waiting) {
            expect(event.when).toBe('option:reviewed');
            expect(event.post.actor).toBe('colleague');
            expect(event.post.channel).toBe(devChannel);
            expect(event.post.text).toBe(item.adopted.includes(event.key ?? '') ? reviewApproved : reviewCommented);
          }
        });

        it('合図のキーが一致する案のときだけ、対応する発言を出す', () => {
          const cases: readonly (readonly [string, string])[] = [
            ...item.adopted.map((id) => [id, reviewApproved] as const),
            [others[0] ?? '', reviewCommented],
          ];
          for (const [key, text] of cases) {
            const posted: string[] = [];
            const scheduler = createScheduler({ now: () => 0 });
            scheduler.start(
              [],
              scenario.timeline.flatMap((event) =>
                event.when === undefined || event.kind !== 'post'
                  ? []
                  : [{ when: event.when, key: event.key, run: () => posted.push(event.post.text) }]
              ),
            );
            scheduler.signal('option:reviewed', key);
            expect(posted).toEqual([text]);
            scheduler.signal('option:chosen', key);
            expect(posted).toEqual([text]);
          }
        });

        it('採用案も別の案も、それぞれ 2 つのコメントを持ち、「もう一度選んでもらえますか」の段落を含まない', () => {
          expect(Object.keys(item.reviews)).toEqual(optionIds);
          expect(item.reviews).toEqual(item.comments);
          for (const id of optionIds) {
            expect(item.reviews[id], id).toHaveLength(2);
            expect(item.reviews[id]?.join(''), id).not.toContain('もう一度選んで');
          }
        });

        it('採用案のコメントは、同じ意見であることと、欠点と、それでも優先したことを述べる', () => {
          for (const id of item.adopted) {
            const [first, second] = item.reviews[id] ?? [];
            expect(first, id).toBe(agreed);
            expect(second, id).toMatch(/^この案にも欠点があって、.+。それでも、.+を優先しました$/);
          }
        });

        it('別の案のコメントは、案の名前を受けてから、「ただ、」で不足する点を述べる', () => {
          for (const id of others) {
            const [first, second] = item.reviews[id] ?? [];
            expect(first, id).toMatch(/案ですね。/);
            expect(second, id).toMatch(/^ただ、/);
          }
        });

        it('レビューのコメントは、MDX と案のデータの本文の文をそのまま含めない', () => {
          const sentences = `${source}\n${adrOptionsSource}`.split(/[。\n]/).map((line) => line.trim()).filter((line) =>
            line.length >= 12
          );
          for (const paragraph of Object.values(item.reviews).flat()) {
            for (const sentence of sentences) expect(paragraph, sentence).not.toContain(sentence);
          }
        });

        it('案のデータは、採用する案を決め、MDX は案を選べる形で、節を縦に並べて部品を使う', () => {
          expect(item.options.filter((option) => option.adopted === true).map((option) => option.id)).toEqual(
            item.adopted,
          );
          expect(source).toMatch(/<AdrOptions\n\s+choosable\n/);
          expect(source).toContain(`options={${item.optionsName}}`);
          expect(source).not.toContain('AdrTabs');
          const headings = [...source.matchAll(/<AdrPanel heading="([^"]+)"( locked)?/g)].map((match) => [
            match[1],
            match[2] !== undefined,
          ]);
          expect(headings).toEqual(item.sections);
        });

        it('採用案が 2 つ以上ある ADR だけ、「決定」と「結果」の節を採用案ごとに持つ', () => {
          const perOption = [...source.matchAll(/<AdrPanel heading="([^"]+)" locked adopted="([^"]+)"/g)].map((
            match,
          ) => [match[2], match[1]]);
          expect(perOption).toEqual(
            item.adopted.length === 1 ? [] : item.adopted.flatMap((id) => [[id, '決定'], [id, '結果']]),
          );
        });
      },
    );

    describe('ADR の案とレビュー', () => {
      const optionsSource = adrOptionsSource;

      it('ADR 1 の採用案は、更新処理の中で追記する案である', () => {
        expect(adoptedOption).toEqual(['append-in-update']);
      });

      it('ADR 1 の 5 つの案すべてに図があり、採用案の図は決定の節の図とは別の、吹き出しのない図である', () => {
        const sequenceIds = cancelRecordOptions.map((option) => option.sequence.id);
        expect(new Set(sequenceIds).size).toBe(cancelRecordOptions.length);
        expect(cancelRecordOptions[0]?.sequence).not.toBe(cancelDecisionSequence);
        expect(mdxOf('chapter-2/01')).toContain('sequence={cancelDecisionSequence}');
      });

      it('ADR 1 から ADR 5 のすべての案が図を持ち、図は案ごとに異なり、欠点や評価を示す吹き出しを含まない', () => {
        const options = adrCases.flatMap((item) => item.options);
        expect(options).toHaveLength(18);
        expect(new Set(options.map((option) => option.sequence.id)).size).toBe(options.length);
        for (const option of options) {
          expect(option.sequence.label, option.id).not.toBe('');
          for (const step of option.sequence.steps) {
            if (step.type === 'divider') continue;
            expect(step.callout, option.id).toBeUndefined();
          }
        }
      });

      it('ADR 4 の 2 つの採用案の図は、それぞれの決定の節の図と同じ流れで、吹き出しと枠のラベルだけが異なる', () => {
        const decisions = [
          ['received-and-result', 'externalCancelDecisionSequence', externalCancelDecisionSequence],
          ['import-request', 'externalImportRequestDecisionSequence', externalImportRequestDecisionSequence],
        ] as const;
        expect(externalSyncOptions.filter((option) => option.adopted === true).map((option) => option.id)).toEqual(
          decisions.map(([id]) => id),
        );
        for (const [id, name, decision] of decisions) {
          const adopted = externalSyncOptions.find((option) => option.id === id)?.sequence;
          if (adopted === undefined) throw new Error('採用案がありません');
          expect(adopted.lanes, id).toEqual(decision.lanes);
          expect(adopted.steps.map((step) => [step.type, step.text]), id).toEqual(
            decision.steps.map((step) => [step.type, step.text]),
          );
          expect(decision.steps.some((step) => step.type !== 'divider' && step.callout !== undefined), id).toBe(true);
          expect(mdxOf('chapter-4/06')).toContain(`sequence={${name}}`);
        }
        expect(externalSyncOptions[0]?.sequence.frame?.label).toBe('トランザクション');
      });

      it('ADR 4 の「取り込み依頼作成」の案の図は、取り込み結果の記録を描き、図のイベント名は実演のコードにある', () => {
        const names = externalImportRequestDecisionSequence.steps.flatMap((step) =>
          [...step.text.matchAll(/`([A-Z][A-Za-z]+)`/g)].map((match) => match[1] ?? '')
        );
        expect(names).toEqual([
          'ImportRequestCreated',
          'VisitCancelled',
          'ImportRequestApplied',
          'ImportRequestRejected',
        ]);
        const code = readFileSync(
          new URL('../../../exercises/chapter-4-external-sync-done/visits.ts', import.meta.url),
          'utf8',
        );
        for (const name of names) expect(code, name).toContain(`'${name}'`);
        expect(code).toContain('from \'zod/mini\'');
        const frame = externalImportRequestDecisionSequence.frame;
        expect(frame?.label).toBe('別のトランザクション');
        expect(frame?.from).toBeGreaterThan(
          externalImportRequestDecisionSequence.steps.findIndex((step) => step.text.includes('ImportRequestCreated')),
        );
      });

      it('ADR 2 の案の図は、Approved の前に、決定の節で定義する語を含まない', () => {
        for (const option of recordTableOptions) {
          const texts = [
            option.sequence.label,
            ...option.sequence.lanes.map((lane) => lane.name),
            ...option.sequence.steps.map((step) => step.text),
          ];
          for (const text of texts) {
            expect(text, option.id).not.toContain('業務イベント');
            expect(text, option.id).not.toContain('business_events');
          }
        }
      });

      it('レビューのコメントが対象にする案の識別子は、案のデータの識別子と一致する', () => {
        const ids = [...optionsSource.matchAll(/id: '([a-z-]+)',/g)].map((match) => match[1]);
        expect(adrCases.flatMap((item) => Object.keys(item.reviews))).toEqual(ids);
        expect(new Set(ids).size).toBe(ids.length);
      });

      it('プルリクエストの番号は、ADR 1、ADR 2、コードの変更、ADR 3、ADR 4、ADR 5 の順に 1 から並ぶ', () => {
        const code = lessonScenarios['chapter-2/05']?.tabs[0];
        if (code?.kind !== 'pr') throw new Error('プルリクエストのタブがありません');
        expect([...adrCases.slice(0, 2).map((item) => item.pull), code.config.number]).toEqual([1, 2, 3]);
        expect(adrCases.slice(2).map((item) => item.pull)).toEqual([4, 5, 6]);
      });

      it('ADR 2 の「3つの列を関数にたとえる」の文書は、採用案のレビューの後に追加する', () => {
        const scenario = lessonScenarios['chapter-2/03'];
        const explain = scenario?.tabs.find((tab) => tab.key === 'explain');
        expect(explain?.initial).toBe(false);
        expect(mdxOf('chapter-2/03')).toMatch(/<AdrRemark text="`target_state` を持つかどうかは、/);
      });

      it('ADR 以外のページは、案を選ぶ形にしない', () => {
        const adrIds = new Set(adrCases.map((item) => item.id));
        for (const [id, other] of entries) {
          if (adrIds.has(id)) continue;
          expect(other.agent?.decision, id).toBeUndefined();
          expect(mdxOf(id), id).not.toContain('choosable');
          expect(mdxOf(id), id).not.toContain('AdrTabs');
        }
      });
    });

    it('タブの種類と名前', () => {
      expect(summary(lessonScenarios['chapter-2/01'] as WorkspaceScenario)).toEqual([
        'agent:agent:Coding Agent',
        'memo:pr:ADR 1: キャンセルの記録を、どこに、どう残すか',
      ]);
      expect(summary(lessonScenarios['chapter-2/02'] as WorkspaceScenario)).toEqual([
        'editor:editor:visits.ts — clinic-api',
      ]);
      expect(summary(lessonScenarios['chapter-2/03'] as WorkspaceScenario)).toEqual([
        'agent:agent:Coding Agent',
        'memo:pr:ADR 2: 出来事ごとの記録を、どのテーブルに、どう保存するか',
        'explain:doc:3つの列を関数にたとえる',
      ]);
      expect(summary(lessonScenarios['chapter-2/04'] as WorkspaceScenario)).toEqual([
        'editor:editor:visits.ts — clinic-api',
      ]);
      expect(summary(lessonScenarios['chapter-2/05'] as WorkspaceScenario)).toEqual([
        'pr:pr:キャンセルの記録を足す',
      ]);
    });

    it('演習の 2 ページは、導入の問い合わせを履歴に持ち、ステップ2だけテスト成功の合図で礼を投稿する', () => {
      const step1 = lessonScenarios['chapter-2/02'];
      const step2 = lessonScenarios['chapter-2/04'];
      if (step1 === undefined || step2 === undefined) throw new Error('筋書きがありません');
      expect(pairs(step1)).toEqual([['support', inquiry]]);
      expect(step1.timeline).toEqual([]);
      expect(step2.history.map((post) => [post.actor, post.text])).toEqual([['support', inquiry]]);
      expect(step2.timeline).toMatchObject([{
        when: 'tests:passed',
        kind: 'post',
        post: { actor: 'support', text: thanks },
      }]);
    });

    it('演習のエディタは、ステップ1が開始コード、ステップ2がテーブルを作り直した後のコードを開く', () => {
      const snapshots = ['chapter-2/02', 'chapter-2/04'].map((id) => {
        const tab = lessonScenarios[id]?.tabs[0];
        if (tab?.kind !== 'editor') throw new Error('エディタのタブがありません');
        return [tab.config.snapshot, tab.config.active, projectFilesOf(tab.config.snapshot)];
      });
      const files = ['db.ts', 'show-visits.ts', 'visits.test.ts', 'visits.ts', 'who-cancelled.ts'];
      expect(snapshots).toEqual([
        ['chapter-1-start', 'visits.ts', files],
        ['chapter-2-step-2-start', 'visits.ts', files],
      ]);
    });

    it('業務イベントの語は、定義を読む 3 ページ目より前の画面の文に含まない', () => {
      for (const id of ['chapter-2/01', 'chapter-2/02']) {
        for (const text of textsOf(lessonScenarios[id] as WorkspaceScenario)) {
          for (const word of ['業務イベント', 'business_events', 'target_']) {
            expect(text, id).not.toContain(word);
          }
        }
      }
    });

    it('5 ページ目は、プルリクエストの差分の設定を持つ', () => {
      const scenario = lessonScenarios['chapter-2/05'];
      const tab = scenario?.tabs[0];
      if (tab?.kind !== 'pr') throw new Error('プルリクエストのタブがありません');
      expect(tab.config.diff).toEqual({
        file: 'visits.ts',
        before: 'chapter-1-start',
        after: 'chapter-2-step-2',
        context: 3,
      });
      expect(tab.config.status).toBe('Open');
      expect(tab.config.number).toBe(3);
      expect(opened(scenario as WorkspaceScenario)).toEqual([['colleague', prSeen], ['colleague', prRemaining]]);
    });
  });

  describe('第3章', () => {
    it('1 ページ目は、問い合わせの履歴と、開いた時点の投稿と、調査メモと返信の設定を持つ', () => {
      const scenario = lessonScenarios['chapter-3/01'];
      if (scenario === undefined) throw new Error('筋書きがありません');
      expect(scenario.history.map((post) => [post.actor, post.text])).toEqual([
        ['support', inquiry],
        ['support', whyNotRecorded],
      ]);
      expect(opened(scenario)).toEqual([['support', otherClinicFirst], ['support', otherClinicSecond]]);
      expect(summary(scenario)).toEqual(['console:console:DB Console', 'guide:doc:SQL の実行手順']);
      expect(scenario.memo?.unknown).toBe('結果の表から行を選択してください');
      expect(scenario.memo?.items.map((item) => [item.label, item.read?.field, item.read?.absent])).toEqual([
        ['誰が', 'operated_by', '記録なし'],
        ['いつ', 'event_at', '記録なし'],
        ['何を', 'event_name', '記録なし'],
        ['なぜ', 'reason', '記録なし'],
      ]);
      expect(scenario.reply?.followUps.map((item) => [item.actor, item.text])).toEqual([['support', answeredThanks]]);
      expect(scenario.reply?.lines).toEqual([{ text: cancelledLine }]);
      expect(scenario.chat.buttons.map((button) => button.label)).toEqual(['調査結果を返信する']);
      expect(scenario.gates?.reply.requires).toEqual([{ signal: 'sql:row-selected', reason: selectRowReason }]);
      expect(scenario.done).toEqual({ name: 'chat:replied', key: 'grounded' });
      expect(scenario.reply?.grounded).toMatchObject({
        signal: 'sql:row-selected',
        column: 'id',
        target: 'visit-pochi',
        line: cancelledLine,
        missing: noRecord,
        challenge: { actor: 'support', delay: 0.6, text: askedPochiRow },
      });
      const console = scenario.tabs[0];
      if (console?.kind !== 'console') throw new Error('DB Console のタブがありません');
      expect(console.config.storageId).toBe('chapter-3-who-cancelled');
      expect(console.config.setup).toMatchObject({
        kind: 'script',
        exercise: 'chapter-2-step-2',
        entry: 'who-cancelled.ts',
        own: { exercise: 'step-2', file: 'visits.ts', testFile: 'visits.test.ts' },
      });
      expect(console.config.selectRows).toBe(true);
      expect(console.config.target).toBeUndefined();
    });

    it('2 と 3 ページ目は、履歴だけで投稿が無い', () => {
      for (const id of ['chapter-3/02', 'chapter-3/03']) {
        const scenario = lessonScenarios[id];
        if (scenario === undefined) throw new Error(id);
        expect(pairs(scenario), id).toEqual(answered);
        expect(scenario.timeline, id).toEqual([]);
      }
      expect(summary(lessonScenarios['chapter-3/02'] as WorkspaceScenario)).toEqual([
        'memo:doc:who-cancelled.ts の SELECT',
      ]);
      expect(summary(lessonScenarios['chapter-3/03'] as WorkspaceScenario)).toEqual(['memo:doc:実行結果の読み方']);
    });

    it('4 ページ目は、タマの問い合わせが届き、結果の表から行を選択すると返信できる', () => {
      const scenario = lessonScenarios['chapter-3/04'];
      const answer = lessonScenarios['chapter-3/01'];
      if (scenario === undefined || answer === undefined) throw new Error('筋書きがありません');
      expect(opened(scenario)).toEqual([['support', tamaAsked]]);
      expect(scenario.gates?.reply.requires).toEqual([{ signal: 'sql:row-selected', reason: selectRowReason }]);
      expect(scenario.done).toEqual({ name: 'chat:replied', key: 'grounded' });
      expect(scenario.reply).toMatchObject({
        lines: [{ text: tamaAnswer }],
        grounded: {
          signal: 'sql:row-selected',
          column: 'id',
          target: 'visit-tama',
          line: cancelledLine,
          missing: noRecord,
          challenge: { actor: 'support', delay: 0.6, text: askedTamaRow },
        },
        followUps: [{ actor: 'support', text: tamaAcknowledged, addTab: 'memo' }],
      });
      expect(scenario.chat.buttons.map((button) => button.label)).toEqual(['返信する']);
      expect(scenario.memo).toEqual(answer.memo);
    });

    it('4 ページ目は、ポチの場面と同じ結果の DB コンソールを別の保存先で持ち、図の文書は返信の後に追加する', () => {
      const scenario = lessonScenarios['chapter-3/04'];
      const answer = lessonScenarios['chapter-3/01'];
      if (scenario === undefined || answer === undefined) throw new Error('筋書きがありません');
      expect(summary(scenario)).toEqual([
        'console:console:DB Console',
        'guide:doc:SQL の実行手順',
        'memo:doc:記録を足す前に起きたこと',
      ]);
      expect(scenario.tabs.map((tab) => tab.initial)).toEqual([undefined, undefined, false]);
      const console = scenario.tabs[0];
      const pochi = answer.tabs[0];
      if (console?.kind !== 'console' || pochi?.kind !== 'console') throw new Error('DB Console のタブがありません');
      expect(console.config.storageId).toBe('chapter-3-who-cancelled-tama');
      expect({ ...console.config, storageId: '' }).toEqual({ ...pochi.config, storageId: '' });
    });

    it('4 ページ目の MDX は、答えを説明する文と図を、返信の後に追加するタブにだけ置く', () => {
      const source = mdxOf('chapter-3/04');
      const guide = source.slice(source.indexOf('<Fragment slot="guide">'), source.indexOf('<Fragment slot="memo">'));
      const memo = source.slice(source.indexOf('<Fragment slot="memo">'));
      expect(guide).toContain(
        'タマの来院（`visit-tama`）の問い合わせにも、結果の表から根拠にする行を選択して返信します。',
      );
      for (const part of ['なので、この来院の問い合わせには今も答えられません', 'BeforeRecordFigure', '<Quote']) {
        expect(guide).not.toContain(part);
        expect(memo).toContain(part);
      }
    });
  });

  describe('第4章', () => {
    const history = (id: string): (readonly [string, string])[] => {
      const scenario = lessonScenarios[id];
      if (scenario === undefined) throw new Error(id);
      return scenario.history.map((post) => [post.actor, post.text] as const);
    };

    it('1 ページ目は、第3章 4 ページ目の最後のやり取りを履歴に持ち、開いた時点で同僚が 2 件、kosui が 2 件投稿する', () => {
      const scenario = lessonScenarios['chapter-4/01'];
      if (scenario === undefined) throw new Error('筋書きがありません');
      expect(history('chapter-4/01')).toEqual([
        ['support', tamaAsked],
        ['you', tamaAnswer],
        ['support', tamaAcknowledged],
      ]);
      expect(opened(scenario)).toEqual([
        ['colleague', otherTeams],
        ['colleague', threeConsultations],
        ['kosui', pastExperience],
        ['kosui', closestQuestion],
      ]);
      expect(summary(scenario)).toEqual(['memo:doc:相談1: 経理からの問い合わせ']);
      expect(scenario.chat.buttons).toEqual([]);
      expect(scenario.timeline.flatMap((event) => (event.when === undefined ? [] : [event]))).toEqual([]);
    });

    it.each(
      [
        {
          id: 'chapter-4/04',
          opened: secondConsultation,
          title: '相談2: カスタマーサポートからの問い合わせ',
          history: [
            ['colleague', otherTeams],
            ['colleague', threeConsultations],
            ['kosui', pastExperience],
            ['kosui', closestQuestion],
            ['finance', financeGreeting],
            ['finance', financeAsked],
            ['you', financeAnswer],
            ['finance', financeThanks],
            ['colleague', migrateOldData],
            ['colleague', migrationPrRequested],
          ],
        },
        {
          id: 'chapter-4/07',
          opened: thirdConsultation,
          title: '相談3: 情シスからの問い合わせ',
          history: [
            ['colleague', otherTeams],
            ['colleague', threeConsultations],
            ['kosui', pastExperience],
            ['kosui', closestQuestion],
            ['finance', financeGreeting],
            ['finance', financeAsked],
            ['you', financeAnswer],
            ['finance', financeThanks],
            ['colleague', migrateOldData],
            ['colleague', migrationPrRequested],
            ['colleague', secondConsultation],
            ['support', siteGreeting],
            ['support', siteAsked],
            ['you', siteAnswer],
            ['support', siteThanks],
            ['colleague', externalSyncMigration],
            ['colleague', externalSyncPrRequested],
          ],
        },
      ] as const,
    )(
      '$id は、直前のやり取りを履歴に持ち、開いた時点で同僚が 1 件「# dev」に投稿し、文書のタブだけを持ち、ボタンを持たない',
      (item) => {
        const scenario = lessonScenarios[item.id];
        if (scenario === undefined) throw new Error('筋書きがありません');
        expect(history(item.id)).toEqual(item.history);
        expect(opened(scenario)).toEqual([['colleague', item.opened]]);
        const post = scenario.timeline.flatMap((event) => (event.kind === 'post' ? [event.post] : []));
        expect(post.map((opened) => opened.channel)).toEqual([devChannel]);
        expect(summary(scenario)).toEqual([`memo:doc:${item.title}`]);
        expect(scenario.chat.buttons).toEqual([]);
        expect(scenario.reply).toBeUndefined();
        expect(scenario.timeline.flatMap((event) => (event.when === undefined ? [] : [event]))).toEqual([]);
      },
    );

    const migrationAdrHistory = [
      ['colleague', otherTeams],
      ['colleague', threeConsultations],
      ['kosui', pastExperience],
      ['kosui', closestQuestion],
      ['finance', financeGreeting],
      ['finance', financeAsked],
      ['you', financeAnswer],
      ['finance', financeThanks],
      ['colleague', migrateOldData],
    ] as const;
    const externalSyncAdrHistory = [
      ...migrationAdrHistory,
      ['colleague', migrationPrRequested],
      ['colleague', secondConsultation],
      ['support', siteGreeting],
      ['support', siteAsked],
      ['you', siteAnswer],
      ['support', siteThanks],
      ['colleague', externalSyncMigration],
    ] as const;
    const auditLogAdrHistory = [
      ...externalSyncAdrHistory,
      ['colleague', externalSyncPrRequested],
      ['colleague', thirdConsultation],
      ['it', auditGreeting],
      ['it', auditAsked],
      ['you', auditAnswer],
      ['it', auditThanks],
      ['colleague', auditLogMigration],
    ] as const;

    const consultations = [
      {
        id: 'chapter-4/02',
        history: [['colleague', otherTeams], ['colleague', threeConsultations], ['kosui', pastExperience], [
          'kosui',
          closestQuestion,
        ]],
        opened: [['finance', financeGreeting], ['finance', financeAsked]],
        answer: financeAnswer,
        follows: [['finance', financeThanks], ['colleague', migrateOldData]],
        tabs: [
          'editor:editor:visits.ts — clinic-api',
          'console:console:DB Console',
        ],
        waiting: [],
        storageId: 'chapter-4-summary-table',
        exercise: 'chapter-4-summary-table-done',
        entry: 'why-this-count.ts',
        sqlHead: 'SELECT\n  c.visit_date,',
      },
      {
        id: 'chapter-4/05',
        history: [...migrationAdrHistory, ['colleague', migrationPrRequested], ['colleague', secondConsultation]],
        opened: [['support', siteGreeting], ['support', siteAsked]],
        answer: siteAnswer,
        follows: [['support', siteThanks], ['colleague', externalSyncMigration]],
        tabs: [
          'memo:doc:相談2: 予約サイトのキャンセルが反映されたか分からない',
          'editor:editor:visits.ts — clinic-api',
          'console:console:DB Console',
        ],
        storageId: 'chapter-4-external-sync',
        exercise: 'chapter-4-external-sync-done',
        entry: 'what-was-imported.ts',
        sqlHead: 'SELECT\n  created.payload ->> \'$.visitId\' AS visit_id,',
        waiting: [],
      },
      {
        id: 'chapter-4/08',
        history: [...externalSyncAdrHistory, ['colleague', externalSyncPrRequested], ['colleague', thirdConsultation]],
        opened: [['it', auditGreeting], ['it', auditAsked]],
        answer: auditAnswer,
        follows: [['it', auditThanks], ['colleague', auditLogMigration]],
        tabs: [
          'memo:doc:相談3: 監査ログに理由がない',
          'editor:editor:visits.ts — clinic-api',
          'console:console:DB Console',
        ],
        storageId: 'chapter-4-audit-log',
        exercise: 'chapter-4-audit-log-done',
        entry: 'why-changed.ts',
        sqlHead: 'SELECT\n  a.id AS audit_log_id,',
        waiting: [],
      },
    ] as const;

    it.each(consultations)(
      '$id は、直前のやり取りを履歴に持ち、相手が 2 件投稿し、SQL を実行した合図の後に返信できる',
      (item) => {
        const scenario = lessonScenarios[item.id];
        if (scenario === undefined) throw new Error('筋書きがありません');
        expect(history(item.id)).toEqual(item.history);
        expect(opened(scenario)).toEqual(item.opened);
        expect(summary(scenario)).toEqual(item.tabs);
        expect(scenario.chat.buttons.map((button) => [button.name, button.label])).toEqual([['reply', '返信する']]);
        expect(scenario.gates?.reply.requires.map((requirement) => requirement.signal)).toEqual(['sql:executed']);
        expect(scenario.reply?.lines).toEqual([{ text: item.answer }]);
        expect(scenario.reply?.followUps.map((followUp) => [followUp.actor, followUp.text])).toEqual(item.follows);
        expect(scenario.timeline.flatMap((event) => (event.when === undefined ? [] : [event]))).toEqual(item.waiting);
      },
    );

    it.each(consultations)(
      '$id の DB Console は、これまでの SQL の欄と同じ保存キー、実行する演習、初期の SQL を持つ',
      (item) => {
        const scenario = lessonScenarios[item.id];
        const console = scenario?.tabs.find((tab) => tab.kind === 'console');
        if (console?.kind !== 'console') throw new Error('DB Console のタブがありません');
        expect(console.config.storageId).toBe(item.storageId);
        expect(console.config.setup).toMatchObject({ kind: 'script', exercise: item.exercise, entry: item.entry });
        expect(console.config.initialSql.startsWith(item.sqlHead)).toBe(true);
        expect(console.config.controls).toBe(true);
        const editor = scenario?.tabs.find((tab) => tab.kind === 'editor');
        if (editor?.kind !== 'editor') throw new Error('エディタのタブがありません');
        expect(editor.config.snapshot).toBe(item.exercise);
        expect(projectFilesOf(editor.config.snapshot)).toEqual(['db.ts', 'visits.test.ts', 'visits.ts', item.entry]);
      },
    );

    it('chapter-4/02 の返信の後の同僚の発言は、「# dev」に届く', () => {
      const scenario = lessonScenarios['chapter-4/02'];
      if (scenario === undefined) throw new Error('筋書きがありません');
      const channels = (scenario.reply?.followUps ?? []).map((followUp) => [followUp.text, followUp.channel]);
      expect(channels).toEqual([[financeThanks, undefined], [migrateOldData, devChannel]]);
      expect(scenario.tabs.map((tab) => tab.key)).toEqual(['editor', 'console']);
    });

    it.each(
      [
        ['chapter-4/05', siteThanks, externalSyncMigration],
        ['chapter-4/08', auditThanks, auditLogMigration],
      ] as const,
    )('%s の返信の後の同僚の発言は、「# dev」に届く', (id, thanks, migration) => {
      const scenario = lessonScenarios[id];
      if (scenario === undefined) throw new Error('筋書きがありません');
      const channels = (scenario.reply?.followUps ?? []).map((followUp) => [followUp.text, followUp.channel]);
      expect(channels).toEqual([[thanks, undefined], [migration, devChannel]]);
    });

    it.each(
      [
        { id: 'chapter-4/03', history: migrationAdrHistory },
        { id: 'chapter-4/06', history: externalSyncAdrHistory },
        { id: 'chapter-4/09', history: auditLogAdrHistory },
      ] as const,
    )('$id は、直前のやり取りを履歴に持ち、エージェントとプルリクエストのタブを持つ', (item) => {
      const scenario = lessonScenarios[item.id];
      const adr = adrCases.find((page) => page.id === item.id);
      if (scenario === undefined || adr === undefined) throw new Error('筋書きがありません');
      expect(history(item.id)).toEqual(item.history);
      expect(summary(scenario)).toEqual(['agent:agent:Coding Agent', `memo:pr:ADR ${adr.number}: ${adr.subject}`]);
    });

    it('10 ページ目は、ADR 5 のページまでのやり取りを履歴に持ち、開いた時点で同僚と kosui が 1 件ずつ投稿する', () => {
      const scenario = lessonScenarios['chapter-4/10'];
      if (scenario === undefined) throw new Error('筋書きがありません');
      expect(history('chapter-4/10')).toEqual([...auditLogAdrHistory, ['colleague', auditLogPrRequested]]);
      expect(opened(scenario)).toEqual([['colleague', comparisonMade], ['kosui', chooseOne]]);
      expect(summary(scenario)).toEqual(['memo:doc:3つのパターンの比較']);
    });

    it('11 ページ目は、文書を最初のタブにし、3 つの開始コードを別々のエディタのタブにする', () => {
      const scenario = lessonScenarios['chapter-4/11'];
      if (scenario === undefined) throw new Error('筋書きがありません');
      expect(history('chapter-4/11')).toEqual([['colleague', comparisonMade], ['kosui', chooseOne]]);
      expect(opened(scenario)).toEqual([['colleague', takeHome], ['colleague', startingCodes]]);
      expect(summary(scenario)).toEqual([
        'guide:doc:持ち帰りの演習',
        'summary-table:editor:集計テーブル（chapter-4-summary-table-start）',
        'external-sync:editor:外部システム同期（chapter-4-external-sync-start）',
        'audit-log:editor:既存の監査ログ（chapter-4-audit-log-start）',
      ]);
      expect(scenario.tabs.every((tab) => tab.initial !== false)).toBe(true);
    });
  });

  describe('まとめ', () => {
    it('1 ページ目は、第4章 11 ページ目の同僚の 2 件を履歴に持ち、開いた時点で同僚が 2 件投稿する', () => {
      const scenario = lessonScenarios['summary/01'];
      if (scenario === undefined) throw new Error('筋書きがありません');
      expect(pairs({ ...scenario, timeline: [] })).toEqual([['colleague', takeHome], ['colleague', startingCodes]]);
      expect(opened(scenario)).toEqual([['colleague', goodWork], ['colleague', todayMemo]]);
      expect(summary(scenario)).toEqual(['memo:doc:本日の実施内容']);
    });

    it('2 ページ目は、1 ページ目の同僚の 2 件を履歴に持ち、開いた時点で kosui が 2 件投稿し、入力欄と文書だけを持つ', () => {
      const scenario = lessonScenarios['summary/02'];
      if (scenario === undefined) throw new Error('筋書きがありません');
      expect(pairs({ ...scenario, timeline: [] })).toEqual([['colleague', goodWork], ['colleague', todayMemo]]);
      expect(opened(scenario)).toEqual([['kosui', decideLast], ['kosui', skipIfNone]]);
      expect(summary(scenario)).toEqual(['memo:doc:持ち帰る手順']);
      expect(scenario.chat.buttons).toEqual([]);
      expect(scenario.chat.live).toEqual({
        channel: handsOnChannel,
        saveAs: 'summary-update',
        label: '選んだ更新処理と、記録する内容（誰が、いつ、何を）と変更理由（なぜ）',
        showLabel: true,
      });
    });

    it('第4章 10 ページ目で選んだパターンを入力欄に書き、まとめの 2 ページ目がその内容を表示する', () => {
      expect(mdxOf('chapter-4/10')).toContain('<OwnQuestion id="chapter-4"');
      expect(mdxOf('summary/02')).toContain('<OwnQuestionView id="chapter-4"');
    });

    it('実行基盤を使うタブ（console、editor）を置かない', () => {
      for (const id of ['summary/01', 'summary/02']) {
        const scenario = lessonScenarios[id];
        expect(scenario?.tabs.map((tab) => tab.kind), id).toEqual(['doc']);
      }
    });
  });

  it('待つ合図は、すべて決まった合図の名前である', () => {
    for (const [id, scenario] of entries) {
      for (const event of scenario.timeline) {
        if (event.when !== undefined) expect(signalNames, id).toContain(event.when);
      }
    }
  });

  it('使わない語を、画面の文に含まない', () => {
    for (const [id, scenario] of entries) {
      for (const text of textsOf(scenario)) {
        for (
          const word of [
            'Slack',
            'Datadog',
            'GitHub',
            'Claude',
            ['ドメイン', 'イベント'].join(''),
            ['D', 'D', 'D'].join(''),
            ['イベント', 'ソーシング'].join(''),
          ]
        ) {
          expect(text, `${id}`).not.toContain(word);
        }
      }
    }
  });

  it('第1章までは、業務イベント、business_events、target_ を文面に含まない', () => {
    for (const [id, scenario] of entries.filter(([id]) => id.startsWith('chapter-1/'))) {
      for (const text of textsOf(scenario)) {
        for (const word of ['業務イベント', 'business_events', 'target_']) {
          expect(text, `${id}`).not.toContain(word);
        }
      }
    }
  });
});
