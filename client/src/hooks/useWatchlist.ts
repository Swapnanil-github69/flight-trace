import { useCallback, useEffect, useState } from 'react';

const WATCHLIST_KEY = 'flight-trace-watchlist';

function readWatchlist(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(WATCHLIST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .map((item) => item.toLowerCase());
  } catch {
    return [];
  }
}

export function useWatchlist() {
  const [favorites, setFavorites] = useState<string[]>(readWatchlist);

  useEffect(() => {
    try {
      window.localStorage.setItem(WATCHLIST_KEY, JSON.stringify(favorites));
    } catch {
      // Ignore storage write errors.
    }
  }, [favorites]);

  const toggleFavorite = useCallback((icao24: string) => {
    const id = icao24.toLowerCase();
    setFavorites((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  }, []);

  const removeFavorite = useCallback((icao24: string) => {
    const id = icao24.toLowerCase();
    setFavorites((prev) => prev.filter((item) => item !== id));
  }, []);

  const clearWatchlist = useCallback(() => {
    setFavorites([]);
  }, []);

  const isFavorite = useCallback(
    (icao24: string | null | undefined) =>
      Boolean(icao24 && favorites.includes(icao24.toLowerCase())),
    [favorites],
  );

  return {
    favorites,
    toggleFavorite,
    removeFavorite,
    clearWatchlist,
    isFavorite,
  };
}
