import { firstChoosable } from './choice';
import { must } from './dom';
import { nextKey } from './option-tabs';

export type Question = {
  readonly refresh: () => void;
  readonly settle: (id: string) => void;
};

export type QuestionInit = {
  readonly title: string;
  readonly requested: readonly string[];
  readonly locks: (ids: readonly string[]) => Readonly<Record<string, boolean>>;
  readonly onConfirm: (id: string) => void;
};

let counter = 0;

export const mountQuestion = (root: HTMLElement, init: QuestionInit): Question => {
  const list = must<HTMLElement>(root, '[data-ask-list]');
  const form = must<HTMLElement>(root, '[data-ask-form]');
  const confirm = must<HTMLButtonElement>(root, '[data-ask-confirm]');
  const title = must<HTMLElement>(root, '[data-ask-title]');
  const answer = must<HTMLElement>(root, '[data-ask-answer]');
  const rows = [...list.querySelectorAll<HTMLElement>('[role="radio"][data-ask-option]')];
  const panels = [...root.querySelectorAll<HTMLElement>('[data-ask-panel]')];
  const ids = rows.map((row) => row.dataset.askOption ?? '');
  const titleId = `ask-title-${++counter}`;
  let settled = false;
  let shown = firstChoosable(ids, init.requested) ?? ids[0] ?? null;
  let selected: string | null = null;

  title.id = titleId;
  title.textContent = init.title;
  list.setAttribute('aria-labelledby', titleId);
  for (const row of rows) {
    const flag = row.querySelector<HTMLElement>('[data-badge="requested"]');
    if (flag !== null) flag.hidden = !init.requested.includes(row.dataset.askOption ?? '');
  }

  let locks: Readonly<Record<string, boolean>> = {};
  const locked = (id: string): boolean => settled || locks[id] !== false;

  const render = (): void => {
    locks = init.locks(ids);
    const tabbable = selected ?? shown;
    for (const row of rows) {
      const id = row.dataset.askOption ?? '';
      row.setAttribute('aria-checked', String(id === selected));
      row.setAttribute('aria-disabled', String(locked(id)));
      row.dataset.current = String(id === shown);
      row.tabIndex = id === tabbable ? 0 : -1;
    }
    for (const panel of panels) panel.hidden = panel.dataset.askPanel !== shown;
    confirm.disabled = selected === null || locked(selected);
  };

  const show = (id: string): void => {
    shown = id;
    render();
  };
  const select = (id: string): void => {
    if (locked(id)) return;
    selected = id;
    render();
  };

  list.addEventListener('click', (event) => {
    const row = event.target instanceof Element
      ? event.target.closest<HTMLElement>('[role="radio"][data-ask-option]')
      : null;
    if (row === null) return;
    const id = row.dataset.askOption ?? '';
    show(id);
    select(id);
  });
  list.addEventListener('keydown', (event) => {
    const row = event.target instanceof Element
      ? event.target.closest<HTMLElement>('[role="radio"][data-ask-option]')
      : null;
    if (row === null || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const id = nextKey(ids, row.dataset.askOption ?? null, event.key, 'both');
    if (id === null) return;
    event.preventDefault();
    show(id);
    rows.find((item) => item.dataset.askOption === id)?.focus();
  });
  confirm.addEventListener('click', () => {
    if (selected !== null && !locked(selected)) init.onConfirm(selected);
  });

  render();

  return {
    refresh: render,
    settle: (id) => {
      settled = true;
      root.querySelector<HTMLElement>('[data-ask]')?.setAttribute('data-state', 'answered');
      form.hidden = true;
      const name = rows.find((row) => row.dataset.askOption === id)?.querySelector('.opt-name');
      must<HTMLElement>(answer, '[data-ask-answer-text]').innerHTML = name?.innerHTML ?? '';
      answer.hidden = false;
    },
  };
};
