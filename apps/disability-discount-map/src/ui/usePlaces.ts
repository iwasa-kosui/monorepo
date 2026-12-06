import { useEffect, useState } from 'react';

import { type PlacesResponse, PlacesResponseSchema } from '../domain/place.ts';

export type PlacesState =
  | Readonly<{ status: 'loading' }>
  | Readonly<{ status: 'error'; message: string }>
  | Readonly<{ status: 'ready'; data: PlacesResponse; fromSnapshot: boolean }>;

const load = async (url: string): Promise<PlacesResponse> => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return PlacesResponseSchema.parse(await res.json());
};

export const usePlaces = (): PlacesState => {
  const [state, setState] = useState<PlacesState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await load('/api/places');
        if (!cancelled) setState({ status: 'ready', data, fromSnapshot: false });
      } catch {
        // API が使えないときは、ビルド時に保存したデータを使う
        try {
          const data = await load('/places.snapshot.json');
          if (!cancelled) setState({ status: 'ready', data, fromSnapshot: true });
        } catch (e) {
          if (!cancelled) setState({ status: 'error', message: e instanceof Error ? e.message : String(e) });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return state;
};
