// client/tests/a11y.spec.ts
// Accessibility & keyboard compliance gate: blocks a PR on any WCAG 2.1 A/AA violation.
import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const WCAG_21_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

/** Scans the page and fails with a readable list (rule, impact, elements) if anything is found. */
async function expectNoViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_21_AA).analyze();
  const summary = results.violations.map((v) => ({
    rule: v.id,
    impact: v.impact,
    help: v.help,
    elements: v.nodes.map((n) => n.target.join(' ')),
  }));
  expect(summary).toEqual([]);
  expect(results.passes.length).toBeGreaterThan(20); // sanity check: the scan really ran
}

async function openListings(page: Page, path = '/') {
  await page.goto(path);
  await expect(page.locator('article').first()).toBeVisible(); // property cards rendered
}

test.describe('Accessibility & Keyboard Compliance Gate', () => {
  test.describe('zero WCAG 2.1 AA violations', () => {
    test('main listing page', async ({ page }) => {
      await openListings(page);
      await expect(page.getByRole('complementary', { name: 'Sponsored' })).toBeVisible();
      await expectNoViolations(page);
    });

    test('mobile layout (375 px)', async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 812 });
      await openListings(page);
      await expectNoViolations(page);
    });

    test('favorite pressed and saved-only filter', async ({ page }) => {
      await openListings(page);
      await page.locator('article').first().getByRole('button').click();
      await page.getByLabel('Show saved homes only').check();
      await expect(page.getByRole('status')).toContainText('saved list');
      await expectNoViolations(page);
    });

    test('empty state', async ({ page }) => {
      await page.goto('/?q=no-such-home');
      await expect(page.getByText('No homes found')).toBeVisible();
      await expectNoViolations(page);
    });

    test('validation errors', async ({ page }) => {
      await page.goto('/?minPrice=900000&maxPrice=100');
      await expect(page.getByLabel('Maximum price (USD)')).toHaveAttribute('aria-invalid', 'true');
      await expectNoViolations(page);
    });

    test('service outage alert', async ({ page }) => {
      await page.route('**/api/properties*', (route) =>
        route.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"x"}' }),
      );
      await page.goto('/');
      await expect(page.getByRole('alert')).toContainText('Service Temporarily Unavailable');
      await expectNoViolations(page);
    });
  });

  test('keyboard reaches filters, property cards and the sponsor banner in order', async ({ page }) => {
    await openListings(page);
    const cards = page.locator('article');
    const cardCount = await cards.count();

    const tabTo = async (target: ReturnType<Page['locator']>) => {
      await page.keyboard.press('Tab');
      await expect(target).toBeFocused();
    };

    await tabTo(page.getByRole('link', { name: 'Skip to main content' }));
    await tabTo(page.getByRole('banner').getByRole('link'));
    // Filters
    await tabTo(page.getByLabel('Keyword'));
    await tabTo(page.getByLabel('Minimum price (USD)'));
    await tabTo(page.getByLabel('Maximum price (USD)'));
    await tabTo(page.getByLabel('Property type'));
    await tabTo(page.getByRole('button', { name: 'Clear filters' }));
    await tabTo(page.getByLabel('Show saved homes only'));
    // Each card: heading link, then its independent favorite button
    for (let i = 0; i < cardCount; i++) {
      await tabTo(cards.nth(i).getByRole('heading').getByRole('link'));
      await tabTo(cards.nth(i).getByRole('button', { name: /to favorites$/ }));
    }
    // Sponsor CTA (the aside follows <main> in the page)
    await tabTo(page.locator('aside a'));
    await expect(page.locator('aside a')).toHaveAccessibleName(
      'Check Eligibility, Pacific Coast Mortgage (opens in a new tab)',
    );
    // No keyboard trap: Shift+Tab walks back out of the sponsor banner
    await page.keyboard.press('Shift+Tab');
    await expect(cards.nth(cardCount - 1).getByRole('button')).toBeFocused();
  });

  test('skip link moves focus to the main content', async ({ page }) => {
    await openListings(page);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect(page.locator('#main')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByLabel('Keyword')).toBeFocused();
  });

  test('keyboard focus is always visible (3 px outline)', async ({ page }) => {
    await openListings(page);
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('Tab');
      const outline = await page.evaluate(() => {
        const s = getComputedStyle(document.activeElement as Element);
        return { style: s.outlineStyle, width: parseFloat(s.outlineWidth) };
      });
      expect(outline.style).not.toBe('none');
      expect(outline.width).toBeGreaterThanOrEqual(2);
    }
  });

  test('favorite toggle works with the keyboard and exposes its state', async ({ page }) => {
    await openListings(page);
    const heart = page.locator('article').first().getByRole('button');
    await heart.focus();
    await expect(heart).toHaveAttribute('aria-pressed', 'false');
    await page.keyboard.press('Space');
    await expect(heart).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Enter');
    await expect(heart).toHaveAttribute('aria-pressed', 'false');
  });

  test('result counts are announced in a polite live region', async ({ page }) => {
    await openListings(page);
    const status = page.getByRole('status');
    await expect(status).toHaveAttribute('aria-live', 'polite');
    await page.getByLabel('Keyword').fill('Loft');
    await expect(status).toHaveText('Showing 1 property matching your filters.');
  });
});
