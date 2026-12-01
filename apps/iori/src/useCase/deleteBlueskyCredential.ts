import { RA } from '@iwasa-kosui/result';

import {
  BlueskyAccountSwitchInProgress,
  type BlueskyAccountSwitchResolver,
} from '../domain/blueskyAccountSwitch/blueskyAccountSwitch.ts';
import type {
  BlueskyCredentialRemovedStore,
  BlueskyCredentialView,
} from '../domain/blueskyCredential/blueskyCredential.ts';
import type { GetBlueskyCredentialUseCase } from './getBlueskyCredential.ts';
import type { UseCase } from './useCase.ts';

export type DeleteBlueskyCredentialError = BlueskyAccountSwitchInProgress;

export type DeleteBlueskyCredentialUseCase = UseCase<void, BlueskyCredentialView, DeleteBlueskyCredentialError>;

type Deps = Readonly<{
  removedStore: BlueskyCredentialRemovedStore;
  getCredential: GetBlueskyCredentialUseCase;
  accountSwitchResolver: BlueskyAccountSwitchResolver;
}>;

const create = (
  { removedStore, getCredential, accountSwitchResolver }: Deps,
): DeleteBlueskyCredentialUseCase => {
  const run = async (): RA<BlueskyCredentialView, DeleteBlueskyCredentialError> => {
    const switching = await accountSwitchResolver.resolve();
    if (switching.ok && switching.val !== undefined) return RA.err(BlueskyAccountSwitchInProgress.create());
    const deleted = await removedStore.delete();
    if (!deleted.ok) return RA.err(deleted.err);
    return getCredential.run();
  };

  return { run };
};

export const DeleteBlueskyCredentialUseCase = { create } as const;
