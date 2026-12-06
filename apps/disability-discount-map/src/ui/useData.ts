import { useCallback, useEffect, useState } from 'react';

import { type PlacesResponse, PlacesResponseSchema } from '../domain/place.ts';
import { type Submission, SubmissionsResponseSchema } from '../domain/submission.ts';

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

export type SubmissionsState = Readonly<{
  submissions: readonly Submission[];
  /** 投稿機能が使えるか（API が応答したか） */
  available: boolean;
  reload: () => void;
}>;

export const useSubmissions = (): SubmissionsState => {
  const [submissions, setSubmissions] = useState<readonly Submission[]>([]);
  const [available, setAvailable] = useState(false);
  const [seq, setSeq] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/submissions', { cache: seq > 0 ? 'no-store' : 'default' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = SubmissionsResponseSchema.parse(await res.json());
        if (!cancelled) {
          setSubmissions(data.submissions);
          setAvailable(true);
        }
      } catch {
        if (!cancelled) setAvailable(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [seq]);

  const reload = useCallback(() => setSeq((n) => n + 1), []);
  return { submissions, available, reload };
};
