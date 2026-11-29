import type { Decision } from './choice';

export type PrEvent =
  | { readonly kind: 'request'; readonly option: string }
  | { readonly kind: 'commit'; readonly option: string | null }
  | { readonly kind: 'review'; readonly option: string; readonly state: 'changes-requested' | 'approved' };

export const prEventsOf = (decision: Decision): readonly PrEvent[] => {
  const waiting = decision.stage === 'reviewing';
  const approved = decision.stage === 'approved';
  const events = decision.submitted.flatMap((option, index): PrEvent[] => {
    const last = index === decision.submitted.length - 1;
    const first: PrEvent[] = index === 0 ? [{ kind: 'request', option }] : [{ kind: 'commit', option }];
    const review: PrEvent[] = last && waiting
      ? []
      : [{ kind: 'review', option, state: last && approved ? 'approved' : 'changes-requested' }];
    return [...first, ...review];
  });
  return approved ? [...events, { kind: 'commit', option: null }] : events;
};
