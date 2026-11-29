import { cloneFirst, must } from '../dom';
import type { PanelMount } from '../panel';
import { mountPrReview } from './pr-review';
import { watchSlotSignals } from './watch';

export const mountPr: PanelMount<'pr'> = (host) => {
  const { panel } = host;
  const buttons = [...panel.querySelectorAll<HTMLButtonElement>('[data-pr-view]')];
  const views = [...panel.querySelectorAll<HTMLElement>('[data-pr-section]')];

  const conversation = must<HTMLElement>(panel, '[data-pr-section="conversation"]');
  let pending: HTMLElement | null = null;

  const align = (node: HTMLElement): void => {
    const inset = Number.parseFloat(getComputedStyle(conversation).paddingTop);
    conversation.scrollTop += node.getBoundingClientRect().top - conversation.getBoundingClientRect().top - inset;
  };
  const reveal = (node: HTMLElement): void => {
    if (conversation.getClientRects().length === 0) {
      pending = node;
      return;
    }
    const area = conversation.getBoundingClientRect();
    const box = node.getBoundingClientRect();
    if (box.top < area.top || box.bottom > area.bottom) align(node);
  };

  const show = (name: string): void => {
    const opening = name === 'conversation' && conversation.hidden;
    for (const button of buttons) {
      const selected = button.dataset['prView'] === name;
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
    }
    for (const view of views) view.hidden = view.dataset['prSection'] !== name;
    if (opening) conversation.scrollTop = 0;
  };
  new MutationObserver(() => {
    if (panel.hidden || pending === null || conversation.getClientRects().length === 0) return;
    const node = pending;
    pending = null;
    reveal(node);
  }).observe(panel, { attributes: true, attributeFilter: ['hidden'] });

  for (const button of buttons) {
    button.addEventListener('click', () => show(button.dataset['prView'] ?? ''));
    button.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      const index = buttons.indexOf(button);
      const next = buttons[(index + (event.key === 'ArrowRight' ? 1 : buttons.length - 1)) % buttons.length];
      if (next === undefined) return;
      show(next.dataset['prView'] ?? '');
      next.focus();
    });
  }

  watchSlotSignals(host);
  const review = host.tab.config.review;
  if (review !== undefined) {
    const parts = panel.querySelector<HTMLTemplateElement>('template[data-pr-parts]');
    if (parts === null) throw new Error('プルリクエストのレビューの部品が見つかりません');
    mountPrReview(host, review, { show, reveal, part: (name) => cloneFirst(parts, `[data-part="${name}"]`) });
  }
  return {};
};
