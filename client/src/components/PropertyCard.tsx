import type { Property } from '../../../shared/types';
import { PROPERTY_TYPE_LABELS } from '../../../shared/types';
import { formatNumber, formatPrice, plural } from '../lib/format';

export interface PropertyCardProps {
  property: Property;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  /** Heading level for the title, so the card fits any page outline. Default 3. */
  headingLevel?: 2 | 3 | 4;
}

/**
 * Accessible "card with a single link" pattern:
 * - <article> gives each listing its own landmark-like grouping for screen readers.
 * - Only the heading is a link; a ::after pseudo-element stretches its click target
 *   over the whole card, so mouse users can click anywhere while screen readers hear
 *   one concise link name instead of the whole card's text.
 * - The favorite button sits above the overlay (relative z-10), so it is a separate,
 *   independent control in both tab order and pointer hit-testing.
 */
export function PropertyCard({
  property,
  isFavorite,
  onToggleFavorite,
  headingLevel = 3,
}: PropertyCardProps) {
  const Heading = `h${headingLevel}` as const;
  const { id, title, address, price, bedrooms, bathrooms, squareFeet, imageUrl, imageAlt } =
    property;
  const headingId = `property-${id}-title`;

  return (
    <article
      aria-labelledby={headingId}
      className="group relative flex w-full flex-col overflow-hidden rounded-lg border border-line bg-white shadow-sm transition-shadow focus-within:shadow-md hover:shadow-md"
    >
      <img
        src={imageUrl}
        alt={imageAlt}
        width={800}
        height={533}
        loading="lazy"
        decoding="async"
        className="aspect-[3/2] w-full bg-slate-200 object-cover"
      />

      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="text-2xl font-bold text-ink">{formatPrice(price)}</p>

        <Heading id={headingId} className="text-lg font-semibold leading-snug">
          <a
            href={`/properties/${encodeURIComponent(id)}`}
            className="text-brand-600 underline decoration-2 underline-offset-2 after:absolute after:inset-0 after:content-[''] hover:text-brand-700"
          >
            {title}
          </a>
        </Heading>

        <p className="text-ink-muted">
          {address.street}, {address.city}, {address.state} {address.zipCode}
        </p>

        <dl className="mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-2 text-sm text-ink">
          <div className="flex gap-1">
            <dt className="sr-only">Bedrooms</dt>
            <dd>{plural(bedrooms, 'bed')}</dd>
          </div>
          <div className="flex gap-1">
            <dt className="sr-only">Bathrooms</dt>
            <dd>{plural(bathrooms, 'bath')}</dd>
          </div>
          <div className="flex gap-1">
            <dt className="sr-only">Interior size</dt>
            <dd>{formatNumber(squareFeet)} sq ft</dd>
          </div>
          <div className="flex gap-1">
            <dt className="sr-only">Property type</dt>
            <dd>{PROPERTY_TYPE_LABELS[property.propertyType]}</dd>
          </div>
        </dl>
      </div>

      <button
        type="button"
        aria-pressed={isFavorite}
        onClick={() => onToggleFavorite(id)}
        className="absolute right-2 top-2 z-10 inline-flex min-h-target min-w-target items-center justify-center rounded-full border border-field bg-white/95 text-ink shadow hover:bg-white"
      >
        <svg
          aria-hidden="true"
          focusable="false"
          viewBox="0 0 24 24"
          className={`h-6 w-6 ${isFavorite ? 'fill-danger stroke-danger' : 'fill-none stroke-current'}`}
          strokeWidth={2}
        >
          <path d="M12 21s-7.5-4.6-9.5-9.2C1 8.2 3.3 4.5 7 4.5c2 0 3.6 1.1 5 2.9 1.4-1.8 3-2.9 5-2.9 3.7 0 6 3.7 4.5 7.3C19.5 16.4 12 21 12 21z" />
        </svg>
        <span className="sr-only">Save {title} to favorites</span>
      </button>
    </article>
  );
}
