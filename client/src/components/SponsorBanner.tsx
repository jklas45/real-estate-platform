import type { Sponsor } from '../../../shared/types';

export interface SponsorBannerProps {
  sponsor: Sponsor;
}

/**
 * Paid placement, kept clearly separate from listings:
 * - <aside> = complementary landmark, named "Sponsored", so screen-reader users can
 *   find or skip it from the landmarks list. Render it outside <main>.
 * - A visible "Sponsored" label (not color alone) marks it as an advertisement.
 * - The CTA's accessible name starts with its visible text (WCAG 2.5.3 Label in Name)
 *   and adds the business and new-tab context, so "Check Eligibility" is never
 *   ambiguous out of context (2.4.4 Link Purpose).
 * - rel="sponsored" tells search engines the link is paid.
 */
export function SponsorBanner({ sponsor }: SponsorBannerProps) {
  const headingId = `sponsor-${sponsor.id}-heading`;
  return (
    <aside
      aria-label="Sponsored"
      className="rounded-lg border-2 border-sponsor-border bg-sponsor-bg p-4 text-sponsor-text"
    >
      <p className="mb-2 text-xs font-bold uppercase tracking-wide">Sponsored</p>
      <div className="flex items-start gap-3">
        <img
          src={sponsor.logoUrl}
          alt={sponsor.logoAlt}
          width={48}
          height={48}
          className="h-12 w-12 flex-none rounded bg-white object-cover"
        />
        <div>
          <h2 id={headingId} className="text-base font-semibold">
            {sponsor.businessName}
          </h2>
          <p className="mt-1">{sponsor.headline}</p>
        </div>
      </div>
      <a
        href={sponsor.targetUrl}
        target="_blank"
        rel="sponsored noopener noreferrer"
        // Starts with the visible text (WCAG 2.5.3) and adds context; set explicitly so
        // browsers don't insert stray spaces between visible and visually hidden text.
        aria-label={`${sponsor.ctaText}, ${sponsor.businessName} (opens in a new tab)`}
        className="btn mt-3 border-2 border-sponsor-border bg-white font-semibold text-sponsor-text underline-offset-2 hover:underline"
      >
        {sponsor.ctaText}
        <svg aria-hidden="true" focusable="false" viewBox="0 0 20 20" className="h-4 w-4 fill-current">
          <path d="M11 3h6v6h-2V6.4l-6.3 6.3-1.4-1.4L13.6 5H11V3zM5 5h4v2H6v7h7v-3h2v4a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" />
        </svg>
      </a>
    </aside>
  );
}
