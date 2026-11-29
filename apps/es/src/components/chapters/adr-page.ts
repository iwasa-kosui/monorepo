import type { AgentOption, Post, TabDefinition, TimelineEvent, WorkspaceScenario } from '../../workspace/scenario';
import type { ChoosableOption } from '../adr/adr-options';
import type { AdrReviews } from './adr-reviews';
import { agentTab, lessonScenario, opening, posts } from './common';

const agentTabKey = 'agent';
const prTabKey = 'memo';

export type AdrPage = {
  readonly id: string;
  readonly label: string;
  readonly history: readonly Post[];
  readonly opened: Post;
  readonly number: number;
  readonly pull: number;
  readonly subject: string;
  readonly decided: string;
  readonly file: string;
  readonly session: string;
  readonly request: string;
  readonly presented: string;
  readonly options: readonly ChoosableOption[];
  readonly reviews: AdrReviews;
  readonly afterApproval?: readonly TabDefinition[];
};

export const adoptedOf = (options: readonly ChoosableOption[]): string => {
  const adopted = options.filter((option) => option.adopted === true);
  const [only] = adopted;
  if (only === undefined || adopted.length !== 1) throw new Error('採用する案は、1つだけにします');
  return only.id;
};

export const postsOfAdr = (page: Pick<AdrPage, 'history' | 'opened'>): readonly Post[] => [
  ...page.history,
  page.opened,
];

const agentOptionOf = ({ id, name, merit, demerit, sequence }: ChoosableOption): AgentOption => ({
  id,
  name,
  merit,
  demerit,
  ...(sequence === undefined ? {} : { sequence }),
});

export const adrScenario = (page: AdrPage): WorkspaceScenario => {
  const adopted = adoptedOf(page.options);
  const title = `ADR ${page.number}: ${page.subject}`;
  const later = page.afterApproval ?? [];

  const reviewEvents = page.options.flatMap(({ id }): TimelineEvent[] => [
    { when: 'option:chosen', key: id, kind: 'tab', tab: prTabKey, action: 'open' },
    {
      when: 'option:reviewed',
      key: id,
      kind: 'post',
      post: id === adopted ? posts.reviewApproved : posts.reviewCommented,
    },
    ...(id === adopted
      ? later.map((tab): TimelineEvent => ({
        when: 'option:reviewed',
        key: id,
        kind: 'tab',
        tab: tab.key,
        action: 'add',
      }))
      : [
        { when: 'option:reviewed', key: id, kind: 'tab', tab: agentTabKey, action: 'unseen' } satisfies TimelineEvent,
      ]),
  ]);

  return lessonScenario({
    id: page.id,
    label: page.label,
    history: page.history,
    collapsed: true,
    done: { name: 'option:reviewed', key: adopted },
    timeline: [...opening(page.opened), ...reviewEvents],
    tabs: [
      agentTab(agentTabKey),
      {
        key: prTabKey,
        kind: 'pr',
        title,
        label: 'プルリクエスト',
        url: `https://code.internal.example/clinic/clinic-api/pull/${page.pull}`,
        favicon: { tone: 'ink', shape: 'circle' },
        initial: false,
        config: {
          owner: 'clinic',
          name: 'clinic-api',
          number: page.pull,
          title,
          status: 'Open',
          review: {
            file: page.file,
            author: 'you',
            reviewer: 'colleague',
            documentTitle: `ADR ${page.number}: ${page.decided}`,
            pendingTitle: page.subject,
            draftLabel: 'コーディングエージェントが作成した叩き台',
            description: '決定は「{name}」です。',
            changeCommit: '決定を「{name}」に変更',
            appendCommit: '決定と結果を追記',
            comments: page.reviews,
          },
        },
      },
      ...later.map((tab) => ({ ...tab, initial: false })),
    ],
    agent: {
      brand: 'Coding Agent',
      session: page.session,
      stepDelayMs: 800,
      decision: {
        request: page.request,
        presented: { tools: [{ name: 'Write', target: page.file }], text: page.presented },
        question: { first: 'どの案にしますか？', again: '別の案を選んでください。どの案にしますか？' },
        choose: 'この案にする',
        options: page.options.map(agentOptionOf),
        adopted,
        first: {
          tools: [{ name: 'Edit', target: page.file }, { name: 'Bash', target: 'gh pr create' }],
          text: '「{name}」で ADR を書き、プルリクエストを作成しました。',
        },
        again: {
          tools: [{ name: 'Edit', target: page.file }, { name: 'Bash', target: 'git push' }],
          text: '決定を「{name}」に書き換え、プルリクエストを更新しました。',
        },
        changesRequested: 'プルリクエストが Changes requested になりました。',
        approved: {
          tools: [{ name: 'Edit', target: page.file }],
          text: 'プルリクエストが Approved になりました。ADR に決定と結果を追記しました。',
        },
      },
    },
  });
};
