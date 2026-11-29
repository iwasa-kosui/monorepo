import { mountOptionTabs } from '../option-tabs';
import type { PanelMount } from '../panel';
import { watchSlotSignals } from './watch';

export const mountDoc: PanelMount<'doc'> = (host) => {
  watchSlotSignals(host);
  for (const element of host.panel.querySelectorAll<HTMLElement>('[data-option-tabs]')) mountOptionTabs(element);
  return {};
};
