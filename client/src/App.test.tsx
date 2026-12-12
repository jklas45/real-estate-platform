import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import App, { DEBOUNCE_MS } from './App';
import { REQUEST_TIMEOUT_MS } from './api';
import { properties, sponsor } from './test/fixtures';

type Handler = (url: URL) => Promise<Response> | Response;

const json = (body: unknown, status = 200) =>
  ({ ok: status < 400, status, json: async () => body }) as Response;

/** Default fake API: filters the fixtures like the real server does. */
const api: Handler = (url) => {
  if (url.pathname.endsWith('/sponsors')) return json(sponsor);
  const q = url.searchParams.get('q')?.toLowerCase();
  const type = url.searchParams.get('propertyType');
  const min = Number(url.searchParams.get('minPrice') ?? 0);
  return json(
    properties.filter(
      (p) =>
        (!q || p.title.toLowerCase().includes(q) || p.address.city.toLowerCase().includes(q)) &&
        (!type || p.propertyType === type) &&
        p.price >= min,
    ),
  );
};

let handler: Handler;
const fetchMock = jest.fn((input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(String(input));
  if (init?.signal?.aborted) return Promise.reject(new DOMException('aborted', 'AbortError'));
  return Promise.resolve(handler(url));
});

const propertyCalls = () =>
  fetchMock.mock.calls.map(([u]) => new URL(String(u))).filter((u) => u.pathname.endsWith('/properties'));

const status = () => screen.getByRole('status');

beforeEach(() => {
  handler = api;
  fetchMock.mockClear();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  window.history.replaceState(null, '', '/');
  window.localStorage.clear();
});

describe('App integration', () => {
  it('renders the page with no axe violations once data has loaded', async () => {
    const { container } = render(<App />);
    await screen.findByText('Showing all 3 properties.');
    await screen.findByRole('complementary', { name: 'Sponsored' });
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has one h1 and a logical heading outline', async () => {
    render(<App />);
    await screen.findByText('Showing all 3 properties.');
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 2, name: 'Results' })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(3);
  });

  it('exposes main, search and complementary landmarks, with the ad outside <main>', async () => {
    render(<App />);
    const aside = await screen.findByRole('complementary', { name: 'Sponsored' });
    const main = screen.getByRole('main');
    expect(within(main).getByRole('search')).toBeInTheDocument();
    expect(main.contains(aside)).toBe(false);
  });

  it('announces result counts in a polite, atomic live region', async () => {
    render(<App />);
    const region = status();
    expect(region).toHaveAttribute('aria-live', 'polite');
    expect(region).toHaveAttribute('aria-atomic', 'true');
    await waitFor(() => expect(region).toHaveTextContent('Showing all 3 properties.'));
  });

  it('debounces typing into a single request and announces the new count', async () => {
    jest.useFakeTimers();
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    render(<App />);
    await act(async () => jest.advanceTimersByTime(DEBOUNCE_MS));
    await screen.findByText('Showing all 3 properties.');
    const before = propertyCalls().length;

    await user.type(screen.getByLabelText('Keyword'), 'loft');
    expect(propertyCalls().length).toBe(before); // nothing sent mid-typing

    await act(async () => jest.advanceTimersByTime(DEBOUNCE_MS));
    await waitFor(() =>
      expect(status()).toHaveTextContent('Showing 1 property matching your filters.'),
    );
    expect(propertyCalls().length).toBe(before + 1);
    expect(propertyCalls().at(-1)!.searchParams.get('q')).toBe('loft');
    jest.useRealTimers();
  });

  it('syncs filters to the URL and restores them on load and on Back/Forward', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('Showing all 3 properties.');
    await user.selectOptions(screen.getByLabelText('Property type'), 'condo');
    await waitFor(() => expect(window.location.search).toBe('?propertyType=condo'));
    await screen.findByText('Showing 1 property matching your filters.');

    act(() => {
      window.history.replaceState(null, '', '/?q=Craftsman');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    expect(screen.getByLabelText('Keyword')).toHaveValue('Craftsman');
    expect(screen.getByLabelText('Property type')).toHaveValue('all');
  });

  it('starts from filters in the URL', async () => {
    window.history.replaceState(null, '', '/?propertyType=condo');
    render(<App />);
    expect(screen.getByLabelText('Property type')).toHaveValue('condo');
    await screen.findByText('Showing 1 property matching your filters.');
    expect(propertyCalls()[0]!.searchParams.get('propertyType')).toBe('condo');
  });

  it('does not query the API while the form is invalid', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('Showing all 3 properties.');
    const before = propertyCalls().length;
    await user.type(screen.getByLabelText('Minimum price (USD)'), 'abc');
    expect(status()).toHaveTextContent('Fix the highlighted fields to update results.');
    await act(() => new Promise((r) => setTimeout(r, DEBOUNCE_MS + 50)));
    expect(propertyCalls().length).toBe(before);
  });

  it('shows an empty state with a way out, and Clear returns focus to the first field', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('Showing all 3 properties.');
    await user.type(screen.getByLabelText('Keyword'), 'nowhere');
    await screen.findByText('No homes found');
    expect(status()).toHaveTextContent('No properties match your filters.');
    const clearButtons = screen.getAllByRole('button', { name: 'Clear filters' });
    await user.click(clearButtons[clearButtons.length - 1]!);
    expect(screen.getByLabelText('Keyword')).toHaveValue('');
    expect(screen.getByLabelText('Keyword')).toHaveFocus();
    await screen.findByText('Showing all 3 properties.');
  });

  it('shows an alert with a retry button when the network fails, then recovers', async () => {
    const user = userEvent.setup();
    handler = (url) =>
      url.pathname.endsWith('/sponsors') ? json(sponsor) : Promise.reject(new TypeError('Failed to fetch'));
    render(<App />);
    const alert = await screen.findByRole('alert');
    expect(within(alert).getByRole('heading', { name: 'Service Temporarily Unavailable' })).toBeInTheDocument();
    expect(alert).toHaveTextContent('Our database may be temporarily offline.');
    expect(alert).toHaveTextContent('Could not reach the server');
    // Header and search filters stay intact during an outage.
    expect(screen.getByRole('search', { name: 'Search properties' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Homes for sale' })).toBeInTheDocument();

    handler = api;
    await user.click(within(alert).getByRole('button', { name: 'Retry Connection' }));
    await screen.findByText('Showing all 3 properties.');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    // Focus is not lost to <body> when the alert and its button disappear.
    expect(screen.getByRole('heading', { name: 'Results' })).toHaveFocus();
  });

  it('times out instead of hanging on a spinner when the API never answers', async () => {
    jest.useFakeTimers();
    handler = (url) =>
      url.pathname.endsWith('/sponsors') ? json(sponsor) : (new Promise<Response>(() => {}) as Promise<Response>);
    // The pending fetch must reject when its signal aborts, like a real browser.
    fetchMock.mockImplementationOnce((input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input));
      if (url.pathname.endsWith('/sponsors')) return Promise.resolve(json(sponsor));
      return new Promise<Response>((_, reject) =>
        init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError'))),
      );
    });
    render(<App />);
    await act(async () => jest.advanceTimersByTime(DEBOUNCE_MS));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await act(async () => jest.advanceTimersByTime(REQUEST_TIMEOUT_MS));
    expect(await screen.findByRole('alert')).toHaveTextContent('The server took too long to respond.');
    jest.useRealTimers();
  });

  it('explains rate limiting (HTTP 429) in plain words', async () => {
    handler = (url) => (url.pathname.endsWith('/sponsors') ? json(sponsor) : json({ error: 'x' }, 429));
    render(<App />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Too many searches in a short time');
  });

  it('reports server errors (HTTP 500)', async () => {
    handler = (url) => (url.pathname.endsWith('/sponsors') ? json(sponsor) : json({ error: 'x' }, 500));
    render(<App />);
    expect(await screen.findByRole('alert')).toHaveTextContent('(500)');
  });

  it('explains offline state and retries automatically on reconnect', async () => {
    handler = (url) =>
      url.pathname.endsWith('/sponsors') ? json(sponsor) : Promise.reject(new TypeError('offline'));
    render(<App />);
    await screen.findByRole('alert');
    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(screen.getByText(/You appear to be offline/)).toBeInTheDocument();
    handler = api;
    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    await screen.findByText('Showing all 3 properties.');
    expect(screen.queryByText(/You appear to be offline/)).not.toBeInTheDocument();
  });

  it('hides the sponsor quietly if it fails to load', async () => {
    handler = (url) => (url.pathname.endsWith('/sponsors') ? json({}, 404) : api(url));
    render(<App />);
    await screen.findByText('Showing all 3 properties.');
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('saves favorites, persists them, and filters to saved homes', async () => {
    const user = userEvent.setup();
    const first = render(<App />);
    await screen.findByText('Showing all 3 properties.');
    await user.click(screen.getByRole('button', { name: 'Save Downtown High-Rise Loft to favorites' }));
    expect(screen.getByText('1 saved home')).toBeInTheDocument();

    await user.click(screen.getByLabelText('Show saved homes only'));
    expect(status()).toHaveTextContent('Showing 1 property matching your saved list.');
    expect(screen.getAllByRole('article')).toHaveLength(1);

    first.unmount();
    render(<App />);
    await screen.findByText('Showing all 3 properties.');
    expect(
      screen.getByRole('button', { name: 'Save Downtown High-Rise Loft to favorites' }),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  it('provides a skip link to the main content', async () => {
    render(<App />);
    const skip = screen.getByRole('link', { name: 'Skip to main content' });
    expect(skip).toHaveAttribute('href', '#main');
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main');
    await screen.findByText('Showing all 3 properties.');
  });
});
