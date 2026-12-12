import { useCallback, useEffect, useState } from 'react';

export const FAVORITES_KEY = 'real-estate:favorites:v1';

/** localStorage can be missing or throw (private mode, storage full, blocked cookies). */
function safeStorage(): Storage | null {
  try {
    const s = window.localStorage;
    const probe = '__probe__';
    s.setItem(probe, probe);
    s.removeItem(probe);
    return s;
  } catch {
    return null;
  }
}

function readIds(storage: Storage | null): string[] {
  if (!storage) return [];
  try {
    const parsed: unknown = JSON.parse(storage.getItem(FAVORITES_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/**
 * Favorites persisted to localStorage, falling back to in-memory state when storage
 * is unavailable. `persistent` tells the UI which mode it is in. Also stays in sync
 * across browser tabs via the `storage` event.
 */
export function useFavorites() {
  const [storage] = useState(safeStorage);
  const [ids, setIds] = useState<string[]>(() => readIds(storage));

  useEffect(() => {
    if (!storage) return;
    try {
      storage.setItem(FAVORITES_KEY, JSON.stringify(ids));
    } catch {
      /* quota exceeded: keep working in memory */
    }
  }, [ids, storage]);

  useEffect(() => {
    if (!storage) return;
    const onStorage = (e: StorageEvent) => {
      if (e.key === FAVORITES_KEY) setIds(readIds(storage));
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [storage]);

  const toggle = useCallback((id: string) => {
    setIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }, []);

  const isFavorite = useCallback((id: string) => ids.includes(id), [ids]);

  return { ids, isFavorite, toggle, persistent: storage !== null };
}
