import {
  approvedTurns,
  begin,
  canChoose,
  changesRequestedTurns,
  choose,
  chosenDetail,
  chosenTurns,
  type DialogueTurn,
  inputOpen,
  optionLocks,
  presented,
  presentedTurns,
  questionOf,
  requested,
  reviewDelayMs,
  reviewed,
  type Stage,
} from '../choice';
import { decisionStoreOf } from '../decision-store';
import { mountQuestion, type Question } from '../option-question';
import type { PanelHost } from '../panel';
import type { AgentDecision } from '../scenario';

export type DialogueContext = {
  readonly host: PanelHost<'agent'>;
  readonly decision: AgentDecision;
  readonly stepDelayMs: number;
  readonly reduced: boolean;
  readonly panel: HTMLElement;
  readonly log: HTMLElement;
  readonly list: HTMLElement;
  readonly statusLabel: HTMLElement;
  readonly composer: HTMLElement;
  readonly input: HTMLTextAreaElement;
  readonly send: HTMLButtonElement;
  readonly part: (name: string) => HTMLElement;
  readonly append: (node: Node) => void;
  readonly thinking: () => void;
  readonly later: (ms: number, run: () => void) => void;
};

type Status = { readonly state: 'running' | 'waiting' | 'done'; readonly text: string };

export const statusOf = (stage: Stage): Status =>
  stage === 'speaking'
    ? { state: 'running', text: '実行中' }
    : stage === 'approved'
    ? { state: 'done', text: '完了' }
    : { state: 'waiting', text: '待機中' };

const setText = (node: HTMLElement, text: string, selector = '[data-text]'): void => {
  const target = node.querySelector(selector);
  if (target !== null) target.textContent = text;
};

export const mountDialogue = (context: DialogueContext): void => {
  const { host, decision, panel, log, list, statusLabel, composer, input, send, part, append, thinking, later } =
    context;
  const store = decisionStoreOf(host.root);
  const options = new Map(decision.options.map((option) => [option.id, option]));
  const questions: Question[] = [];
  let anchor: HTMLElement | null = null;
  let lastCard: HTMLElement | null = null;

  const alignTo = (node: HTMLElement): void => {
    const inset = Number.parseFloat(getComputedStyle(log).paddingTop);
    log.scrollTop += node.getBoundingClientRect().top - log.getBoundingClientRect().top - inset;
  };

  const render = (): void => {
    const decisionNow = store.get();
    const status = statusOf(decisionNow.stage);
    statusLabel.dataset.state = status.state;
    statusLabel.textContent = status.text;
    composer.hidden = !inputOpen(decisionNow);
    input.disabled = !inputOpen(decisionNow);
    send.disabled = !inputOpen(decisionNow) || input.value.trim() === '';
    for (const question of questions) question.refresh();
  };

  const youSay = (text: string): void => {
    const node = part('user');
    setText(node, text);
    append(node);
    alignTo(node);
  };

  const nodeOf = (turn: DialogueTurn): HTMLElement => {
    if (turn.kind === 'say') {
      const node = part('reply');
      setText(node, turn.text);
      return node;
    }
    const node = part('tool');
    setText(node, turn.name, '[data-tool-name]');
    setText(node, turn.target, '[data-tool-target]');
    return node;
  };

  const play = (turns: readonly DialogueTurn[]): HTMLElement | null => {
    let first: HTMLElement | null = null;
    for (const turn of turns) {
      const node = nodeOf(turn);
      append(node);
      first ??= node;
    }
    if (first !== null) alignTo(first);
    return first;
  };

  const after = (run: () => void): void => {
    if (context.reduced) {
      run();
      return;
    }
    thinking();
    later(context.stepDelayMs, run);
  };

  const pick = (id: string, question: Question, card: HTMLElement): void => {
    const option = options.get(id);
    if (option === undefined || !canChoose(store.get(), id)) return;
    const turns = chosenTurns(decision, option, store.get().submitted);
    store.set(choose(store.get(), id));
    question.settle(id);
    anchor = card;
    lastCard = card;
    alignTo(card);
    after(() => {
      play(turns);
      store.set(requested(store.get(), id));
      host.emit('option:chosen', chosenDetail(id));
      later(reviewDelayMs, () => review(id));
    });
  };

  const ask = (): HTMLElement => {
    const card = part('question');
    const { submitted } = store.get();
    const question = mountQuestion(card, {
      title: questionOf(decision, submitted),
      requested: submitted,
      locks: (ids) => optionLocks(store.get(), ids),
      onConfirm: (id) => pick(id, question, card),
    });
    questions.push(question);
    append(card);
    return card;
  };

  const review = (option: string): void => {
    store.set(reviewed(store.get(), decision.adopted));
    host.emit('option:reviewed', chosenDetail(option));
    if (store.get().stage === 'approved') {
      anchor = lastCard;
      play(approvedTurns(decision));
      if (lastCard !== null) alignTo(lastCard);
      return;
    }
    const lead = play(changesRequestedTurns(decision));
    anchor = lead;
    after(() => {
      ask();
      store.set(presented(store.get()));
      if (lead !== null) alignTo(lead);
    });
  };

  const submit = (): void => {
    const text = input.value.trim();
    if (text === '' || !inputOpen(store.get())) return;
    input.value = '';
    store.set(begin(store.get()));
    youSay(text);
    after(() => {
      const first = play(presentedTurns(decision));
      ask();
      store.set(presented(store.get()));
      if (first !== null) alignTo(first);
    });
  };

  send.addEventListener('click', submit);
  input.addEventListener('input', render);
  input.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
    event.preventDefault();
    submit();
  });
  new MutationObserver(() => {
    if (panel.hidden) return;
    const target = anchor ?? list.lastElementChild;
    if (target instanceof HTMLElement) alignTo(target);
  }).observe(panel, { attributes: true, attributeFilter: ['hidden'] });

  store.subscribe(render);
  render();
};
