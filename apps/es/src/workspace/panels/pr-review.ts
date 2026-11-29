import { documentTitleOf, fillName, plainName, reviewLabels, reviewViewOf } from '../choice';
import { decisionStoreOf } from '../decision-store';
import { must } from '../dom';
import { mountOptionTabs } from '../option-tabs';
import type { PanelHost } from '../panel';
import { type PrEvent, prEventsOf } from '../pr-timeline';
import type { PrReviewConfig } from '../scenario';

export type PrReviewHooks = {
  readonly show: (view: string) => void;
  readonly part: (name: string) => HTMLElement;
  readonly reveal: (node: HTMLElement) => void;
};

export const mountPrReview = (host: PanelHost<'pr'>, review: PrReviewConfig, hooks: PrReviewHooks): void => {
  const { panel, root } = host;
  const options = host.scenario.agent?.decision?.options;
  const names = new Map(options?.map((option) => [option.id, plainName(option.name)]));
  const optionsRoot = must<HTMLElement>(panel, '[data-option-tabs]');
  const tabs = mountOptionTabs(optionsRoot);
  const optionTabs = [...optionsRoot.querySelectorAll<HTMLElement>('[role="tab"][data-option-tab]')];
  const description = must<HTMLElement>(panel, '[data-pr-description]');
  const draft = must<HTMLElement>(panel, '[data-pr-draft]');
  const timeline = must<HTMLElement>(panel, '[data-pr-timeline]');
  const reviewerState = must<HTMLElement>(panel, '[data-pr-reviewer-state]');
  const documentTitle = must<HTMLElement>(panel, '[data-pr-doc-title]');
  const adoptedOnly = [...panel.querySelectorAll<HTMLElement>('[data-adopted]')];
  if (options === undefined || optionTabs.length === 0) {
    throw new Error('案の一覧に、案の識別子か、エージェントの案がありません');
  }

  const store = decisionStoreOf(root);
  let rendered = 0;
  let selected: string | null = null;
  const nameOf = (id: string | null): string => (id === null ? '' : names.get(id) ?? id);

  const nodeOf = (event: PrEvent): HTMLElement => {
    if (event.kind === 'request') return hooks.part('request');
    if (event.kind === 'commit') {
      const node = hooks.part('commit');
      const text = event.option === null ? review.appendCommit : fillName(review.changeCommit, nameOf(event.option));
      must<HTMLElement>(node, '[data-text]').textContent = text;
      return node;
    }
    const node = hooks.part('review');
    const label = must<HTMLElement>(node, '[data-label]');
    label.textContent = reviewLabels[event.state];
    label.dataset['state'] = event.state;
    must<HTMLElement>(node, '[data-target]').textContent = nameOf(event.option);
    must<HTMLElement>(node, '[data-target-folded]').textContent = nameOf(event.option);
    const body = must<HTMLElement>(node, '[data-body]');
    for (const paragraph of review.comments[event.option] ?? []) {
      const line = document.createElement('p');
      line.textContent = paragraph;
      body.append(line);
    }
    return node;
  };

  const render = (): void => {
    const decision = store.get();
    const view = reviewViewOf(decision);
    panel.dataset['choice'] = view.approved ? 'confirmed' : 'pending';
    draft.hidden = view.approved;
    description.textContent = fillName(review.description, nameOf(view.proposed));
    reviewerState.dataset['state'] = view.state;
    reviewerState.textContent = view.state === 'none' ? '' : reviewLabels[view.state];
    for (const optionTab of optionTabs) {
      const id = optionTab.dataset['optionTab'] ?? '';
      optionTab.toggleAttribute('data-requested', view.requested.includes(id));
      optionTab.toggleAttribute('data-chosen', id === view.proposed);
    }
    for (const node of adoptedOnly) node.hidden = node.dataset['adopted'] !== view.adopted;
    const shown = view.proposed;
    if (shown !== null && shown !== selected) {
      selected = shown;
      tabs.select(shown);
    }
    documentTitle.textContent = documentTitleOf(review, view.adopted);
    const events = prEventsOf(decision);
    const added = events.slice(rendered);
    rendered = events.length;
    const start = timeline.children.length;
    for (const event of added) {
      const node = nodeOf(event);
      if (event.kind === 'review') {
        for (const card of timeline.querySelectorAll<HTMLDetailsElement>('.pr-review-card')) card.open = false;
      }
      timeline.append(node);
    }
    if (added.length > 0) {
      hooks.show('conversation');
      const first = timeline.children[start];
      if (first instanceof HTMLElement) hooks.reveal(first);
    }
  };

  render();
  store.subscribe(render);
};
