import type { Property, Sponsor } from '../../shared/types';
import { API_BASE } from './apiConfig';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly kind: 'network' | 'http',
    readonly status?: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export const REQUEST_TIMEOUT_MS = 10_000;

async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  // Never hang on a spinner: give up after REQUEST_TIMEOUT_MS and show the error state.
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), REQUEST_TIMEOUT_MS);
  const onAbort = () => timeout.abort();
  signal?.addEventListener('abort', onAbort);
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      signal: timeout.signal,
      headers: { Accept: 'application/json' },
    });
  } catch (err) {
    if (signal?.aborted) throw err; // superseded by a newer request: stay quiet
    if ((err as Error).name === 'AbortError') {
      throw new ApiError('The server took too long to respond.', 'network');
    }
    throw new ApiError('Could not reach the server. Check your connection.', 'network');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
  if (res.status === 429) {
    throw new ApiError('Too many searches in a short time. Please wait a few minutes and try again.', 'http', 429);
  }
  if (!res.ok) {
    throw new ApiError(`The server returned an error (${res.status}).`, 'http', res.status);
  }
  return res.json() as Promise<T>;
}

export const fetchProperties = (query: string, signal?: AbortSignal) =>
  getJson<Property[]>(`/properties${query ? `?${query}` : ''}`, signal);

export const fetchSponsor = (signal?: AbortSignal) => getJson<Sponsor>('/sponsors', signal);
