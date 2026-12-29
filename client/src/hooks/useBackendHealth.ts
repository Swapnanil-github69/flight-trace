import { useEffect, useState } from 'react';
import type { HealthResponse } from '@flight-trace/shared';
import { fetchBackendHealth } from '@/services/api';

export interface BackendHealthState {
  status: 'checking' | 'online' | 'offline';
  data: HealthResponse | null;
  error: string | null;
  lastCheckedAt: Date | null;
}

const POLL_INTERVAL_MS = 15_000;

export function useBackendHealth(): BackendHealthState {
  const [state, setState] = useState<BackendHealthState>({
    status: 'checking',
    data: null,
    error: null,
    lastCheckedAt: null,
  });

  useEffect(() => {
    let active = true;
    let currentController: AbortController | null = null;

    const checkHealth = async () => {
      currentController?.abort();
      currentController = new AbortController();

      try {
        const data = await fetchBackendHealth(currentController.signal);
        if (!active) return;
        setState({
          status: 'online',
          data,
          error: null,
          lastCheckedAt: new Date(),
        });
      } catch (err) {
        if (!active) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setState({
          status: 'offline',
          data: null,
          error: err instanceof Error ? err.message : 'Backend unreachable',
          lastCheckedAt: new Date(),
        });
      }
    };

    void checkHealth();
    const timer = window.setInterval(() => {
      void checkHealth();
    }, POLL_INTERVAL_MS);

    return () => {
      active = false;
      currentController?.abort();
      window.clearInterval(timer);
    };
  }, []);

  return state;
}
