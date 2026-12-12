import { forwardRef, useId } from 'react';
import { PROPERTY_TYPES, PROPERTY_TYPE_LABELS } from '../../../shared/types';
import type { FilterDraft, FilterErrors } from '../lib/filters';

export interface SearchFiltersProps {
  value: FilterDraft;
  errors: FilterErrors;
  onChange: (patch: Partial<FilterDraft>) => void;
  onClear: () => void;
}

/**
 * Search form. Results update as you type (debounced by the parent), so there is
 * no submit button; pressing Enter is harmless.
 * - role="search" landmark, named by its heading.
 * - Every control has an explicit <label htmlFor> binding (WCAG 1.3.1, 3.3.2, 4.1.2).
 * - Errors: aria-invalid + aria-describedby to a text message (3.3.1), plus a
 *   thicker red border so color is not the only signal (1.4.1).
 * - Hints are tied to fields with aria-describedby.
 * The forwarded ref points at the first field, so focus can return there after "Clear".
 */
export const SearchFilters = forwardRef<HTMLInputElement, SearchFiltersProps>(
  function SearchFilters({ value, errors, onChange, onClear }, firstFieldRef) {
    const uid = useId();
    const ids = {
      heading: `${uid}-heading`,
      q: `${uid}-q`,
      qHint: `${uid}-q-hint`,
      min: `${uid}-min`,
      minErr: `${uid}-min-error`,
      max: `${uid}-max`,
      maxErr: `${uid}-max-error`,
      type: `${uid}-type`,
      priceHint: `${uid}-price-hint`,
    };

    const describedBy = (...list: Array<string | false | undefined>) =>
      list.filter(Boolean).join(' ') || undefined;

    return (
      <form
        role="search"
        aria-labelledby={ids.heading}
        noValidate
        onSubmit={(e) => e.preventDefault()}
        className="rounded-lg border border-line bg-slate-50 p-4"
      >
        <h2 id={ids.heading} className="mb-3 text-lg font-semibold">
          Search properties
        </h2>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-1">
            <label htmlFor={ids.q} className="field-label">
              Keyword
            </label>
            <input
              ref={firstFieldRef}
              id={ids.q}
              type="search"
              name="q"
              autoComplete="off"
              maxLength={100}
              value={value.q}
              aria-describedby={ids.qHint}
              onChange={(e) => onChange({ q: e.target.value })}
              className="field-input"
            />
            <p id={ids.qHint} className="mt-1 text-sm text-ink-muted">
              City, street, ZIP code or title
            </p>
          </div>

          <div>
            <label htmlFor={ids.min} className="field-label">
              Minimum price (USD)
            </label>
            <input
              id={ids.min}
              type="text"
              inputMode="numeric"
              name="minPrice"
              autoComplete="off"
              value={value.minPrice}
              aria-invalid={errors.minPrice ? true : undefined}
              aria-describedby={describedBy(errors.minPrice && ids.minErr, ids.priceHint)}
              onChange={(e) => onChange({ minPrice: e.target.value })}
              className="field-input"
            />
            {errors.minPrice && (
              <p id={ids.minErr} className="mt-1 text-sm font-medium text-danger">
                <span aria-hidden="true">⚠ </span>
                {errors.minPrice}
              </p>
            )}
          </div>

          <div>
            <label htmlFor={ids.max} className="field-label">
              Maximum price (USD)
            </label>
            <input
              id={ids.max}
              type="text"
              inputMode="numeric"
              name="maxPrice"
              autoComplete="off"
              value={value.maxPrice}
              aria-invalid={errors.maxPrice ? true : undefined}
              aria-describedby={describedBy(errors.maxPrice && ids.maxErr, ids.priceHint)}
              onChange={(e) => onChange({ maxPrice: e.target.value })}
              className="field-input"
            />
            {errors.maxPrice && (
              <p id={ids.maxErr} className="mt-1 text-sm font-medium text-danger">
                <span aria-hidden="true">⚠ </span>
                {errors.maxPrice}
              </p>
            )}
          </div>

          <div>
            <label htmlFor={ids.type} className="field-label">
              Property type
            </label>
            <select
              id={ids.type}
              name="propertyType"
              value={value.propertyType}
              onChange={(e) =>
                onChange({ propertyType: e.target.value as FilterDraft['propertyType'] })
              }
              className="field-input"
            >
              <option value="all">All types</option>
              {PROPERTY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {PROPERTY_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <p id={ids.priceHint} className="mt-3 text-sm text-ink-muted">
          Prices are whole dollars, without commas. Results update as you type.
        </p>

        <button type="button" onClick={onClear} className="btn-secondary mt-3">
          Clear filters
        </button>
      </form>
    );
  },
);
