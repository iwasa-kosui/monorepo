import { useEffect, useState } from 'hono/jsx';

import { fetchIsInstanceAdmin } from '../api/mastodonClient.ts';

export type InstanceAdminState = Readonly<{ isAdmin: boolean; isResolved: boolean }>;

export const useIsInstanceAdmin = (): InstanceAdminState => {
  const [state, setState] = useState<InstanceAdminState>({ isAdmin: false, isResolved: false });

  useEffect(() => {
    fetchIsInstanceAdmin().then(
      (isAdmin) => setState({ isAdmin, isResolved: true }),
      () => setState({ isAdmin: false, isResolved: true }),
    );
  }, []);

  return state;
};
