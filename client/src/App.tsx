import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Sponsor } from '../../shared/types';
import { fetchSponsor } from './api';
import { PropertyCard } from './components/PropertyCard';
import { SearchFilters } from './components/SearchFilters';
import { SponsorBanner } from './components/SponsorBanner';
import { useDebouncedValue } from './hooks/useDebouncedValue';
import { useFavorites } from './hooks/useFavorites';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { useProperties } from './hooks/useProperties';
import {
  EMPTY_FILTERS,
  type FilterDraft,
  hasActiveFilters,
  parseFilters,
  toQueryString,
  validateFilters,
} from './lib/filters';
import { plural } from './lib/format';

export const DEBOUNCE_MS = 350;

export default function App() {
  const [draft, setDraft] = useState<FilterDraft>(() => parseFilters(window.location.search));
  const [savedOnly, setSavedOnly] = useState(false);
  const [sponsor, setSponsor] = useState<Sponsor | null>(null);
  const firstFieldRef = useRef<HTMLInputElement>(null);
  const resultsHeadingRef = useRef<HTMLHeadingElement>(null);
  const online = useOnlineStatus();
  const favorites = useFavorites();

  const errors = useMemo(() => validateFilters(draft), [draft]);
  const isValid = Object.keys(errors).length === 0;
  const debouncedDraft = useDebouncedValue(draft, DEBOUNCE_MS);
  const debouncedValid = Object.keys(validateFilters(debouncedDraft)).length === 0;
  const query = toQueryString(debouncedDraft);

  const { state, retry } = useProperties(query, !debouncedValid);

  // Keep the URL in sync so searches can be bookmarked, shared and restored with Back.
  useEffect(() => {
    if (!debouncedValid) return;
    const next = query ? `?${query}` : '';
    if (next !== window.location.search) {
      window.history.replaceState(null, '', next || window.location.pathname);
    }
  }, [query, debouncedValid]);

  useEffect(() => {
    const onPop = () => setDraft(parseFilters(window.location.search));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Retry automatically when the connection comes back.
  useEffect(() => {
    if (online && state.status === 'error') retry();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only react to reconnects
  }, [online]);

  useEffect(() => {
    const c = new AbortController();
    fetchSponsor(c.signal)
      .then(setSponsor)
      .catch(() => setSponsor(null)); // An ad failing to load is not worth an error message.
    return () => c.abort();
  }, []);

  const onChange = useCallback((patch: Partial<FilterDraft>) => {
    setDraft((d) => ({ ...d, ...patch }));
  }, []);

  // The alert (and its button) unmounts as soon as the retry starts, so move focus to
  // the Results heading instead of letting it fall back to <body>.
  const onRetry = useCallback(() => {
    resultsHeadingRef.current?.focus();
    retry();
  }, [retry]);

  const onClear = useCallback(() => {
    setDraft(EMPTY_FILTERS);
    setSavedOnly(false);
    firstFieldRef.current?.focus();
  }, []);

  const all = state.data ?? [];
  const visible = savedOnly ? all.filter((p) => favorites.isFavorite(p.id)) : all;
  const filtered = hasActiveFilters(debouncedDraft) || savedOnly;

  // One polite live region announces result counts. It keeps the last message while
  // reloading, so screen readers hear one update per search instead of "Loading" chatter.
  let statusMessage = '';
  if (!isValid) statusMessage = 'Fix the highlighted fields to update results.';
  else if (state.data === null && state.status === 'loading') statusMessage = 'Loading properties…';
  else if (state.data !== null) {
    statusMessage =
      visible.length === 0
        ? 'No properties match your filters.'
        : filtered
          ? `Showing ${plural(visible.length, 'property', 'properties')} matching your ${savedOnly && !hasActiveFilters(debouncedDraft) ? 'saved list' : 'filters'}.`
          : `Showing all ${plural(visible.length, 'property', 'properties')}.`;
  }

  return (
    <>
      <a href="#main" className="skip-link">
        Skip to main content
      </a>

      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3">
          <a href="/" className="text-xl font-bold text-ink no-underline">
            Real Estate Platform
          </a>
          <p className="text-sm text-ink-muted">
            <span className="font-semibold text-ink">{plural(favorites.ids.length, 'saved home')}</span>
            {!favorites.persistent && ' (kept until you close this tab)'}
          </p>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <main id="main" tabIndex={-1} className="min-w-0 focus:outline-none">
          <h1 className="mb-4 text-3xl font-bold">Homes for sale</h1>

          <SearchFilters ref={firstFieldRef} value={draft} errors={errors} onChange={onChange} onClear={onClear} />

          <section aria-labelledby="results-heading" className="mt-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h2 id="results-heading" ref={resultsHeadingRef} tabIndex={-1} className="text-2xl font-semibold">
                Results
              </h2>
              <div className="flex min-h-target items-center gap-2">
                <input
                  id="saved-only"
                  type="checkbox"
                  checked={savedOnly}
                  onChange={(e) => setSavedOnly(e.target.checked)}
                  className="h-5 w-5 accent-brand-600"
                />
                <label htmlFor="saved-only" className="text-ink">
                  Show saved homes only
                </label>
              </div>
            </div>

            <p role="status" aria-live="polite" aria-atomic="true" className="mb-3 font-medium text-ink">
              {statusMessage}
            </p>

            {!online && (
              <p className="mb-3 rounded-md border-2 border-danger bg-red-50 p-3 text-danger">
                You appear to be offline. Results will refresh when your connection returns.
              </p>
            )}

            {state.status === 'error' && (
              // role="alert" is announced immediately (it implies aria-live="assertive").
              <div role="alert" className="mb-4 rounded-md border-2 border-danger bg-red-50 p-4">
                <h3 className="font-bold text-danger">Service Temporarily Unavailable</h3>
                <p className="mt-1 text-ink">
                  Unable to load property listings right now. Our database may be temporarily offline.
                </p>
                <p className="mt-1 text-sm text-ink-muted">Details: {state.message}</p>
                <button type="button" onClick={onRetry} className="btn-primary mt-3">
                  Retry Connection
                </button>
              </div>
            )}

            {state.data !== null && visible.length === 0 && state.status !== 'error' && (
              <div className="rounded-lg border border-dashed border-field p-8 text-center">
                <p className="text-lg font-semibold">No homes found</p>
                <p className="mt-1 text-ink-muted">
                  {savedOnly
                    ? 'You haven’t saved any homes that match. Use the heart button on a listing to save it.'
                    : 'Try widening your price range or choosing a different property type.'}
                </p>
                {filtered && (
                  <button type="button" onClick={onClear} className="btn-secondary mt-4">
                    Clear filters
                  </button>
                )}
              </div>
            )}

            {state.data === null && state.status === 'loading' && (
              // Reserve the grid's space while the first results load (prevents layout shift).
              <ul aria-hidden="true" className="grid list-none gap-6 p-0 sm:grid-cols-2 xl:grid-cols-3">
                {[0, 1, 2].map((i) => (
                  <li key={i} className="h-[25rem] animate-pulse rounded-lg border border-line bg-slate-100" />
                ))}
              </ul>
            )}

            {visible.length > 0 && (
              // role="list": Safari/VoiceOver drop list semantics when list-style is none.
              // eslint-disable-next-line jsx-a11y/no-redundant-roles
              <ul
                role="list"
                aria-busy={state.status === 'loading'}
                aria-labelledby="results-heading"
                className={`grid list-none gap-6 p-0 sm:grid-cols-2 xl:grid-cols-3 ${state.status === 'loading' ? 'opacity-60' : ''}`}
              >
                {visible.map((p) => (
                  <li key={p.id} className="flex">
                    <PropertyCard
                      property={p}
                      isFavorite={favorites.isFavorite(p.id)}
                      onToggleFavorite={favorites.toggle}
                    />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </main>

        {/* Slot is reserved on wide screens so the ad arriving later doesn't shift content. */}
        <div className="lg:min-h-[14rem] lg:pt-14">{sponsor && <SponsorBanner sponsor={sponsor} />}</div>
      </div>

      <footer className="border-t border-line">
        <p className="mx-auto max-w-7xl px-4 py-4 text-sm text-ink-muted">
          Listings are sample data for development.
        </p>
      </footer>
    </>
  );
}
