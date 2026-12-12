import { act, renderHook } from '@testing-library/react';
import { FAVORITES_KEY, useFavorites } from './useFavorites';

afterEach(() => {
  jest.restoreAllMocks();
  window.localStorage.clear();
});

describe('useFavorites', () => {
  it('toggles and persists favorites to localStorage', () => {
    const { result } = renderHook(() => useFavorites());
    expect(result.current.persistent).toBe(true);
    act(() => result.current.toggle('prop-1'));
    expect(result.current.isFavorite('prop-1')).toBe(true);
    expect(JSON.parse(window.localStorage.getItem(FAVORITES_KEY)!)).toEqual(['prop-1']);
    act(() => result.current.toggle('prop-1'));
    expect(result.current.ids).toEqual([]);
  });

  it('restores favorites saved in an earlier session', () => {
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(['a', 'b']));
    const { result } = renderHook(() => useFavorites());
    expect(result.current.ids).toEqual(['a', 'b']);
  });

  it('ignores corrupted storage instead of crashing', () => {
    window.localStorage.setItem(FAVORITES_KEY, '{not json');
    const { result } = renderHook(() => useFavorites());
    expect(result.current.ids).toEqual([]);
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify([1, 'ok', null]));
    const second = renderHook(() => useFavorites());
    expect(second.result.current.ids).toEqual(['ok']);
  });

  it('falls back to memory when localStorage throws (private mode, blocked storage)', () => {
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    const { result } = renderHook(() => useFavorites());
    expect(result.current.persistent).toBe(false);
    act(() => result.current.toggle('prop-9'));
    expect(result.current.isFavorite('prop-9')).toBe(true);
  });

  it('syncs when another tab changes favorites', () => {
    const { result } = renderHook(() => useFavorites());
    act(() => {
      window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(['from-other-tab']));
      window.dispatchEvent(new StorageEvent('storage', { key: FAVORITES_KEY }));
    });
    expect(result.current.ids).toEqual(['from-other-tab']);
  });
});
