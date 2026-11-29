import { describe, expect, it } from 'vitest';

import { chapter4ExternalSyncAdr } from '../components/chapters/chapter-4';
import { incidentScenario } from '../components/intro/incident-scenario';
import type { WorkspaceScenario } from './scenario';
import { assertScenario, scenarioProblems } from './validate';

describe('筋書きの検査', () => {
  it('障害対応の筋書きには問題がない', () => {
    expect(scenarioProblems(incidentScenario)).toEqual([]);
  });

  it('存在しないタブ、発言者、メモ、ボタンを指す出来事を見つける', () => {
    const broken: WorkspaceScenario = {
      ...incidentScenario,
      history: [{ actor: 'ghost', text: 'x' }],
      timeline: [
        { at: 1, kind: 'tab', tab: 'missing', action: 'open' },
        { at: 2, kind: 'memo', memo: 'nope', state: 'found' },
        { when: 'agent:requested', kind: 'enable', button: 'reply' },
        { kind: 'post', post: { actor: 'support', text: 'y' } } as never,
      ],
      chat: { ...incidentScenario.chat, buttons: [{ name: 'answer', label: 'x' }] },
    };
    const problems = scenarioProblems(broken);
    expect(problems.join('\n')).toContain('ghost');
    expect(problems.join('\n')).toContain('missing');
    expect(problems.join('\n')).toContain('nope');
    expect(problems.join('\n')).toContain('ボタン reply');
    expect(problems.join('\n')).toContain('at と when のどちらか一方');
    expect(() => assertScenario(broken)).toThrow('問題があります');
  });

  it('採用案が 2 つある ADR の筋書きには問題がなく、案に無い採用案と、空の採用案を見つける', () => {
    const { agent } = chapter4ExternalSyncAdr;
    if (agent?.decision === undefined) throw new Error('対話の設定がありません');
    expect(agent.decision.adopted).toHaveLength(2);
    expect(scenarioProblems(chapter4ExternalSyncAdr)).toEqual([]);
    const withAdopted = (adopted: readonly string[]): WorkspaceScenario => ({
      ...chapter4ExternalSyncAdr,
      agent: { ...agent, decision: { ...agent.decision, adopted } },
    });
    expect(scenarioProblems(withAdopted(['received-and-result', 'nowhere'])).join('\n')).toContain(
      'adopted nowhere が options にありません',
    );
    expect(scenarioProblems(withAdopted([])).join('\n')).toContain('adopted が空です');
  });

  it('chat.channels に無いチャンネルを指す発言を見つける', () => {
    const broken: WorkspaceScenario = {
      ...incidentScenario,
      history: [{ actor: 'support', channel: '# nowhere', text: 'x' }],
      timeline: [{ at: 1, kind: 'post', post: { actor: 'support', channel: '# elsewhere', text: 'y' } }],
    };
    const problems = scenarioProblems(broken).join('\n');
    expect(problems).toContain('history[0] のチャンネル # nowhere');
    expect(problems).toContain('timeline[0] のチャンネル # elsewhere');
  });

  it('chat.channels に無いチャンネルを指す返信の後の発言を見つける', () => {
    const broken: WorkspaceScenario = {
      ...incidentScenario,
      reply: { lines: [], followUps: [{ actor: 'support', delay: 1, text: 'x', channel: '# nowhere' }] },
    };
    expect(scenarioProblems(broken).join('\n')).toContain('reply.followUps[0] のチャンネル # nowhere');
  });

  it('存在しないタブを足す返信の後の発言を見つける', () => {
    const broken: WorkspaceScenario = {
      ...incidentScenario,
      reply: { lines: [], followUps: [{ actor: 'support', delay: 1, text: 'x', addTab: 'missing' }] },
    };
    expect(scenarioProblems(broken).join('\n')).toContain('reply.followUps[0] のタブ missing がありません');
  });

  it('at 指定の発言に付けた delay を見つける', () => {
    const broken: WorkspaceScenario = {
      ...incidentScenario,
      timeline: [{ at: 1, kind: 'post', post: { actor: 'support', text: 'y' }, delay: 0.6 }],
    };
    expect(scenarioProblems(broken).join('\n')).toContain('timeline[0] は at 指定なので、delay は使われません');
  });

  it('負の delay を見つける', () => {
    const broken: WorkspaceScenario = {
      ...incidentScenario,
      timeline: [{ when: 'agent:requested', kind: 'post', post: { actor: 'support', text: 'y' }, delay: -1 }],
    };
    expect(scenarioProblems(broken).join('\n')).toContain('timeline[0] の delay は 0 以上の有限の数にします');
  });

  it('chat.channels にあるチャンネルを指す発言は、問題にしない', () => {
    const channel = incidentScenario.chat.channels[0]?.name ?? '';
    const scenario: WorkspaceScenario = {
      ...incidentScenario,
      history: [{ actor: 'support', channel, text: 'x' }],
    };
    expect(scenarioProblems(scenario)).toEqual([]);
  });
});

describe('参加者がメッセージを送れるチャンネルの検査', () => {
  const live = { channel: '# ハンズオン', label: '# ハンズオン へのメッセージ' };

  it('chat.channels にあるチャンネルなら問題がない', () => {
    expect(scenarioProblems({ ...incidentScenario, chat: { ...incidentScenario.chat, live } })).toEqual([]);
  });

  it('chat.channels に無いチャンネルを見つける', () => {
    const broken: WorkspaceScenario = {
      ...incidentScenario,
      chat: { ...incidentScenario.chat, live: { ...live, channel: '# どこにも無い' } },
    };
    expect(scenarioProblems(broken).join('\n')).toContain('chat.live のチャンネル # どこにも無い');
  });

  it('送ったメッセージで完了にするページは、保存先の指定が要る', () => {
    const broken: WorkspaceScenario = {
      ...incidentScenario,
      chat: { ...incidentScenario.chat, live },
      done: 'question:written',
    };
    expect(scenarioProblems(broken).join('\n')).toContain('chat.live.saveAs');
    const fixed: WorkspaceScenario = { ...broken, chat: { ...broken.chat, live: { ...live, saveAs: 'chapter-1' } } };
    expect(scenarioProblems(fixed)).toEqual([]);
  });
});
