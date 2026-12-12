import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { useState } from 'react';
import { PropertyCard } from './PropertyCard';
import { makeProperty } from '../test/fixtures';

const property = makeProperty();

function Harness() {
  const [fav, setFav] = useState(false);
  return (
    <>
      <button type="button">Before</button>
      <PropertyCard property={property} isFavorite={fav} onToggleFavorite={() => setFav((f) => !f)} />
      <button type="button">After</button>
    </>
  );
}

describe('PropertyCard', () => {
  it('has no axe violations', async () => {
    const { container } = render(<Harness />);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('is an <article> named by its heading', () => {
    render(<Harness />);
    const article = screen.getByRole('article', { name: property.title });
    expect(article.tagName).toBe('ARTICLE');
  });

  it('puts a single link inside a level-3 heading', () => {
    render(<Harness />);
    const heading = screen.getByRole('heading', { level: 3, name: property.title });
    const link = within(heading).getByRole('link', { name: property.title });
    expect(link).toHaveAttribute('href', '/properties/prop-101');
    // Only one link in the card, so screen readers don't hear duplicates.
    expect(within(screen.getByRole('article')).getAllByRole('link')).toHaveLength(1);
  });

  it('stretches the link click target with a ::after pseudo-element', () => {
    render(<Harness />);
    const link = screen.getByRole('link', { name: property.title });
    expect(link.className).toMatch(/after:absolute/);
    expect(link.className).toMatch(/after:inset-0/);
    expect(screen.getByRole('article').className).toMatch(/\brelative\b/);
  });

  it('renders a favorite toggle that sits above the link overlay', () => {
    render(<Harness />);
    const button = screen.getByRole('button', { name: `Save ${property.title} to favorites` });
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(button.className).toMatch(/\bz-10\b/);
  });

  it('toggles favorite state with the mouse without activating the link', async () => {
    const user = userEvent.setup();
    const onLinkClick = jest.fn((e: MouseEvent) => e.preventDefault());
    render(<Harness />);
    screen.getByRole('link').addEventListener('click', onLinkClick);
    const button = screen.getByRole('button', { name: /save .* to favorites/i });
    await user.click(button);
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(onLinkClick).not.toHaveBeenCalled();
  });

  it('toggles favorite state with Enter and Space', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const button = screen.getByRole('button', { name: /save .* to favorites/i });
    button.focus();
    await user.keyboard('{Enter}');
    expect(button).toHaveAttribute('aria-pressed', 'true');
    await user.keyboard(' ');
    expect(button).toHaveAttribute('aria-pressed', 'false');
  });

  it('keyboard order is link then favorite button, with no keyboard trap', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    screen.getByRole('button', { name: 'Before' }).focus();
    await user.tab();
    expect(screen.getByRole('link', { name: property.title })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: /favorites/i })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
    await user.tab({ shift: true });
    await user.tab({ shift: true });
    expect(screen.getByRole('link', { name: property.title })).toHaveFocus();
  });

  it('describes the image and labels each detail for screen readers', () => {
    render(<Harness />);
    expect(screen.getByRole('img', { name: property.imageAlt })).toBeInTheDocument();
    const terms = screen.getAllByRole('term').map((t) => t.textContent);
    expect(terms).toEqual(['Bedrooms', 'Bathrooms', 'Interior size', 'Property type']);
    expect(screen.getByText('3 beds')).toBeInTheDocument();
    expect(screen.getByText('$1,250,000')).toBeInTheDocument();
  });

  it('hides the decorative heart icon from assistive tech', () => {
    render(<Harness />);
    const svg = screen.getByRole('button', { name: /favorites/i }).querySelector('svg');
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveAttribute('focusable', 'false');
  });

  it('supports a different heading level', () => {
    render(<PropertyCard property={property} isFavorite={false} onToggleFavorite={() => {}} headingLevel={2} />);
    expect(screen.getByRole('heading', { level: 2, name: property.title })).toBeInTheDocument();
  });
});
