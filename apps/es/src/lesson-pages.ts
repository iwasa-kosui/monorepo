export const pageFlows = {
  problem: '課題',
  explain: '説明',
  try: 'やってみる',
  exercise: '演習',
  demo: '実演',
  recap: 'まとめ',
} as const;

export type PageFlow = keyof typeof pageFlows;

export type LessonMode = 'listen' | 'do';

export type LessonPage = {
  readonly flow: PageFlow;
  readonly mode: LessonMode;
  readonly role: string;
};

export const lessonPages: Readonly<Record<string, LessonPage>> = {
  'intro/01': {
    flow: 'problem',
    mode: 'listen',
    role: 'ミッションクリティカルな領域において求められる品質',
  },
  'intro/02': {
    flow: 'try',
    mode: 'do',
    role: 'カスタマーサポートから届いた連絡に対応して、キャンセルの理由を調べる',
  },
  'intro/03': {
    flow: 'problem',
    mode: 'listen',
    role: '求められる品質',
  },
  'intro/04': {
    flow: 'explain',
    mode: 'listen',
    role: 'イベントソーシング',
  },
  'intro/05': {
    flow: 'problem',
    mode: 'listen',
    role: 'イベントソーシングが敬遠される理由',
  },
  'intro/06': {
    flow: 'problem',
    mode: 'listen',
    role: '段階的な適用とこのハンズオンの目的',
  },
  'intro/07': {
    flow: 'problem',
    mode: 'listen',
    role: 'コードを見ない開発と品質の保証',
  },
  'chapter-1/01': {
    flow: 'try',
    mode: 'do',
    role: 'アクセスログとDBバックアップで、3ヶ月前のポチの受付を調べる',
  },
  'chapter-1/02': {
    flow: 'problem',
    mode: 'do',
    role: '運用しているシステムで、DB を見ても分からなかった質問を1つ書いて送る',
  },
  'chapter-1/03': {
    flow: 'try',
    mode: 'do',
    role: 'テストを実行し、4件が失敗することを確かめる',
  },
  'chapter-2/01': {
    flow: 'try',
    mode: 'do',
    role: 'ADR（設計上の決定を残す文書）で、キャンセルの記録の残し方を決める',
  },
  'chapter-2/02': {
    flow: 'exercise',
    mode: 'do',
    role: '来院のキャンセルを `visit_cancellations` に記録する',
  },
  'chapter-2/03': {
    flow: 'try',
    mode: 'do',
    role: 'ADR 2 で、出来事ごとの記録を保存するテーブルの持ち方を決める',
  },
  'chapter-2/04': {
    flow: 'exercise',
    mode: 'do',
    role: '来院のキャンセルを業務イベントとして記録する',
  },
  'chapter-2/05': {
    flow: 'explain',
    mode: 'listen',
    role: 'プルリクエストで、記録を足すと `visits.ts` が何行変わるかを読む',
  },
  'chapter-3/01': {
    flow: 'try',
    mode: 'do',
    role: 'SQL の結果から根拠にする行を選択して、問い合わせに返信する',
  },
  'chapter-3/02': {
    flow: 'explain',
    mode: 'listen',
    role: '`who-cancelled.ts` の SELECT を読む',
  },
  'chapter-3/03': {
    flow: 'try',
    mode: 'listen',
    role: '`visit-pochi` の問い合わせに、誰が、いつ、何を、なぜで答える',
  },
  'chapter-3/04': {
    flow: 'problem',
    mode: 'do',
    role: '記録を足す前にキャンセルされた来院には、今も答えられないことを確かめる',
  },
  'chapter-4/01': {
    flow: 'explain',
    mode: 'listen',
    role: '経理からの問い合わせと、いまのデータでは回答できない点を読む',
  },
  'chapter-4/02': {
    flow: 'demo',
    mode: 'do',
    role: '集計テーブルの値と、業務イベントから再計算した値の差を確かめる',
  },
  'chapter-4/03': {
    flow: 'try',
    mode: 'do',
    role: 'ADR 3 で、業務イベントを導入する前のデータの扱いを決める',
  },
  'chapter-4/04': {
    flow: 'explain',
    mode: 'listen',
    role: 'カスタマーサポートからの問い合わせと、いまのデータでは回答できない点を読む',
  },
  'chapter-4/05': {
    flow: 'demo',
    mode: 'do',
    role: '予約サイトから届いたキャンセルを、業務イベントに残す方法を確かめる',
  },
  'chapter-4/06': {
    flow: 'try',
    mode: 'do',
    role: 'ADR 4 で、予約サイトから届いたキャンセルの記録の方法を決める',
  },
  'chapter-4/07': {
    flow: 'explain',
    mode: 'listen',
    role: '情シスからの問い合わせと、いまのデータでは回答できない点を読む',
  },
  'chapter-4/08': {
    flow: 'demo',
    mode: 'do',
    role: '監査ログで足りる領域と、イベントで残す領域を分ける方法を確かめる',
  },
  'chapter-4/09': {
    flow: 'try',
    mode: 'do',
    role: 'ADR 5 で、監査ログと業務イベントの役割の分け方を決める',
  },
  'chapter-4/10': {
    flow: 'try',
    mode: 'do',
    role: '3つのパターンを比べ、運用しているシステムに近いパターンを1つ選ぶ',
  },
  'chapter-4/11': {
    flow: 'recap',
    mode: 'listen',
    role: '選んだパターンを自分で実装する、持ち帰りの手順を読む',
  },
  'summary/01': {
    flow: 'recap',
    mode: 'listen',
    role: '今日使ったイベントソーシングの考え方と、使わなかったことを振り返る',
  },
  'summary/02': {
    flow: 'recap',
    mode: 'do',
    role: '運用しているシステムで、記録を足す更新処理を1つ書いて送る',
  },
};

export const lessonPageOf = (id: string): LessonPage => {
  const page = lessonPages[id];
  if (page === undefined) {
    throw new Error(`lesson-pages.ts にページがありません: ${id}`);
  }
  return page;
};
