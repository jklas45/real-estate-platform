import type { PropertyType } from '../../../shared/types';
import { PROPERTY_TYPES } from '../../../shared/types';

/** Raw form state: strings exactly as typed, so invalid input can be shown back. */
export interface FilterDraft {
  q: string;
  minPrice: string;
  maxPrice: string;
  propertyType: PropertyType | 'all';
}

export type FilterErrors = Partial<Record<'minPrice' | 'maxPrice', string>>;

export const EMPTY_FILTERS: FilterDraft = { q: '', minPrice: '', maxPrice: '', propertyType: 'all' };

export const MAX_PRICE_LIMIT = 100_000_000;

const isPropertyType = (v: string | null): v is PropertyType =>
  v !== null && (PROPERTY_TYPES as readonly string[]).includes(v);

/** Read filters from a URL query string (e.g. location.search). Unknown values are dropped. */
export function parseFilters(search: string): FilterDraft {
  const p = new URLSearchParams(search);
  const type = p.get('propertyType');
  return {
    q: (p.get('q') ?? '').slice(0, 100),
    minPrice: p.get('minPrice') ?? '',
    maxPrice: p.get('maxPrice') ?? '',
    propertyType: isPropertyType(type) ? type : 'all',
  };
}

const parsePrice = (raw: string): number | null | 'invalid' => {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  if (!/^\d+$/.test(trimmed)) return 'invalid';
  const n = Number(trimmed);
  return n > MAX_PRICE_LIMIT ? 'invalid' : n;
};

/** Validates price fields. Messages are written to be read aloud on their own. */
export function validateFilters(draft: FilterDraft): FilterErrors {
  const errors: FilterErrors = {};
  const min = parsePrice(draft.minPrice);
  const max = parsePrice(draft.maxPrice);
  const range = `a whole number of dollars from 0 to ${MAX_PRICE_LIMIT.toLocaleString('en-US')}`;
  if (min === 'invalid') errors.minPrice = `Minimum price must be ${range}.`;
  if (max === 'invalid') errors.maxPrice = `Maximum price must be ${range}.`;
  if (typeof min === 'number' && typeof max === 'number' && min > max) {
    errors.maxPrice = 'Maximum price must be greater than or equal to the minimum price.';
  }
  return errors;
}

/** Builds the query string for valid, non-empty filters (used for both the API and the URL). */
export function toQueryString(draft: FilterDraft): string {
  const p = new URLSearchParams();
  const q = draft.q.trim();
  if (q) p.set('q', q);
  if (draft.minPrice.trim()) p.set('minPrice', draft.minPrice.trim());
  if (draft.maxPrice.trim()) p.set('maxPrice', draft.maxPrice.trim());
  if (draft.propertyType !== 'all') p.set('propertyType', draft.propertyType);
  return p.toString();
}

export const hasActiveFilters = (d: FilterDraft): boolean => toQueryString(d) !== '';
