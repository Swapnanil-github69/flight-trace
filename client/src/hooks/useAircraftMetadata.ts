import { useCallback, useEffect, useRef, useState } from 'react';
import type { AircraftMetadata } from '@flight-trace/shared';
import { fetchAircraftMetadata, fetchAircraftMetadataBatch } from '@/services/metadataApi';

export interface UseAircraftMetadataResult {
  metadataMap: Record<string, AircraftMetadata>;
  selectedMetadata: AircraftMetadata | null;
  isLoadingSelected: boolean;
  requestBatch: (icao24s: string[]) => void;
}

/**
 * Manages verified ICAO24 aircraft metadata lookups from Flight Trace's backend
 * enrichment service (HexDB -> ADSBdb with 24h server caching).
 */
export function useAircraftMetadata(selectedIcao24: string | null): UseAircraftMetadataResult {
  const [metadataMap, setMetadataMap] = useState<Record<string, AircraftMetadata>>({});
  const [isLoadingSelected, setIsLoadingSelected] = useState(false);

  const cacheRef = useRef<Record<string, AircraftMetadata>>({});
  const inFlightRef = useRef<Set<string>>(new Set());
  const queuedBatchRef = useRef<Set<string>>(new Set());
  const batchTimerRef = useRef<number | null>(null);

  const mergeMetadata = useCallback((incoming: Record<string, AircraftMetadata>) => {
    const entries = Object.entries(incoming);
    if (entries.length === 0) return;

    const nextCache = { ...cacheRef.current };
    for (const [icao24, meta] of entries) {
      nextCache[icao24.toLowerCase()] = meta;
    }
    cacheRef.current = nextCache;
    setMetadataMap(nextCache);
  }, []);

  // Immediately fetch metadata when the user selects an aircraft.
  useEffect(() => {
    if (!selectedIcao24) {
      setIsLoadingSelected(false);
      return;
    }

    const id = selectedIcao24.toLowerCase();
    if (cacheRef.current[id]) {
      setIsLoadingSelected(false);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();
    inFlightRef.current.add(id);
    setIsLoadingSelected(true);

    fetchAircraftMetadata(id, controller.signal)
      .then((meta) => {
        if (cancelled) return;
        mergeMetadata({ [id]: meta });
      })
      .catch(() => {
        // Leave unavailable gracefully without crashing or fabricating values.
      })
      .finally(() => {
        inFlightRef.current.delete(id);
        if (!cancelled) {
          setIsLoadingSelected(false);
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [selectedIcao24, mergeMetadata]);

  // Debounced batch enrichment for close-view aircraft upgrading to 3D GLB models.
  const requestBatch = useCallback(
    (icao24s: string[]) => {
      let added = false;
      for (const raw of icao24s) {
        const id = raw.toLowerCase();
        if (cacheRef.current[id] || inFlightRef.current.has(id) || queuedBatchRef.current.has(id)) {
          continue;
        }
        queuedBatchRef.current.add(id);
        added = true;
      }

      if (!added || batchTimerRef.current !== null) return;

      batchTimerRef.current = window.setTimeout(() => {
        batchTimerRef.current = null;
        const batch = Array.from(queuedBatchRef.current).slice(0, 40);
        queuedBatchRef.current.clear();
        if (batch.length === 0) return;

        for (const id of batch) {
          inFlightRef.current.add(id);
        }

        fetchAircraftMetadataBatch(batch)
          .then((result) => {
            mergeMetadata(result);
          })
          .catch(() => {
            // Silent fallback to generic 3D model when metadata is temporarily unreachable.
          })
          .finally(() => {
            for (const id of batch) {
              inFlightRef.current.delete(id);
            }
          });
      }, 250);
    },
    [mergeMetadata],
  );

  useEffect(() => {
    return () => {
      if (batchTimerRef.current !== null) {
        window.clearTimeout(batchTimerRef.current);
      }
    };
  }, []);

  const selectedMetadata = selectedIcao24
    ? (metadataMap[selectedIcao24.toLowerCase()] ?? null)
    : null;

  return {
    metadataMap,
    selectedMetadata,
    isLoadingSelected,
    requestBatch,
  };
}
