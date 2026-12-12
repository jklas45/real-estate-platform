import { useCallback, useEffect, useState } from 'react';
import type { Property } from '../../../shared/types';
import { fetchProperties } from '../api';

export type PropertiesState =
  | { status: 'loading'; data: Property[] | null }
  | { status: 'success'; data: Property[] }
  | { status: 'error'; data: Property[] | null; message: string };

/**
 * Loads properties for a query string. Aborts stale requests so a slow earlier
 * response can never overwrite a newer one. Keeps the previous results visible
 * while reloading. `skip` pauses fetching (e.g. while the form is invalid).
 */
export function useProperties(query: string, skip = false) {
  const [state, setState] = useState<PropertiesState>({ status: 'loading', data: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (skip) return;
    const controller = new AbortController();
    setState((s) => ({ status: 'loading', data: s.data }));
    fetchProperties(query, controller.signal)
      .then((data) => setState({ status: 'success', data }))
      .catch((err: Error) => {
        if (err.name === 'AbortError') return;
        setState((s) => ({ status: 'error', data: s.data, message: err.message }));
      });
    return () => controller.abort();
  }, [query, skip, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { state, retry };
}
