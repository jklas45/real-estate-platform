import { render, screen, within } from '@testing-library/react';
import { axe } from 'jest-axe';
import { SponsorBanner } from './SponsorBanner';
import { sponsor } from '../test/fixtures';

describe('SponsorBanner', () => {
  it('has no axe violations', async () => {
    const { container } = render(<SponsorBanner sponsor={sponsor} />);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('is a complementary landmark named "Sponsored"', () => {
    render(<SponsorBanner sponsor={sponsor} />);
    const aside = screen.getByRole('complementary', { name: 'Sponsored' });
    expect(aside.tagName).toBe('ASIDE');
  });

  it('shows a visible "Sponsored" label, not just color', () => {
    render(<SponsorBanner sponsor={sponsor} />);
    const aside = screen.getByRole('complementary');
    expect(within(aside).getByText('Sponsored')).toBeVisible();
  });

  it('shows the business as a heading and the announcement text', () => {
    render(<SponsorBanner sponsor={sponsor} />);
    expect(screen.getByRole('heading', { level: 2, name: sponsor.businessName })).toBeInTheDocument();
    expect(screen.getByText(sponsor.headline)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: sponsor.logoAlt })).toBeInTheDocument();
  });

  it('gives the CTA a name that starts with its visible text and explains the context', () => {
    render(<SponsorBanner sponsor={sponsor} />);
    const link = screen.getByRole('link');
    expect(link).toHaveAccessibleName(
      'Check Eligibility , Pacific Coast Mortgage (opens in a new tab)',
    );
    expect(link.textContent?.startsWith(sponsor.ctaText)).toBe(true);
  });

  it('opens safely in a new tab and is marked as a paid link', () => {
    render(<SponsorBanner sponsor={sponsor} />);
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', sponsor.targetUrl);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link.getAttribute('rel')?.split(' ')).toEqual(
      expect.arrayContaining(['sponsored', 'noopener', 'noreferrer']),
    );
  });
});
