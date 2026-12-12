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

async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, { signal, headers: { Accept: 'application/json' } });
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    throw new ApiError('Could not reach the server. Check your connection.', 'network');
  }
  if (!res.ok) {
    throw new ApiError(`The server returned an error (${res.status}).`, 'http', res.status);
  }
  return res.json() as Promise<T>;
}

export const fetchProperties = (query: string, signal?: AbortSignal) =>
  getJson<Property[]>(`/properties${query ? `?${query}` : ''}`, signal);

export const fetchSponsor = (signal?: AbortSignal) => getJson<Sponsor>('/sponsors', signal);
