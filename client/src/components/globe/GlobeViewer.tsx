import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import type { CameraTelemetry, ImageryLayerId, TerrainMode } from '@flight-trace/shared';
import { GlobeController } from '@/globe/GlobeController';

interface GlobeViewerProps {
  onControllerReady: (controller: GlobeController | null) => void;
  onCameraChange: (telemetry: CameraTelemetry) => void;
  onLayerChange: (layerId: ImageryLayerId, fallbackUsed: boolean, warning: string | null) => void;
  onTerrainChange: (mode: TerrainMode, warning: string | null) => void;
  onTiltingChange: (isTilting: boolean) => void;
  onTileLoadProgress?: (remaining: number) => void;
}

export function GlobeViewer({
  onControllerReady,
  onCameraChange,
  onLayerChange,
  onTerrainChange,
  onTiltingChange,
  onTileLoadProgress,
}: GlobeViewerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [initError, setInitError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  const callbacksRef = useRef({
    onCameraChange,
    onLayerChange,
    onTerrainChange,
    onTiltingChange,
    onTileLoadProgress,
  });
  callbacksRef.current = {
    onCameraChange,
    onLayerChange,
    onTerrainChange,
    onTiltingChange,
    onTileLoadProgress,
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let controller: GlobeController | null = null;
    let resizeObserver: ResizeObserver | null = null;

    try {
      controller = new GlobeController(container, {
        onCameraChange: (t) => callbacksRef.current.onCameraChange(t),
        onLayerChange: (id, fallback, warning) =>
          callbacksRef.current.onLayerChange(id, fallback, warning),
        onTerrainChange: (mode, warning) => callbacksRef.current.onTerrainChange(mode, warning),
        onTiltingChange: (tilting) => callbacksRef.current.onTiltingChange(tilting),
        onTileLoadProgress: (remaining) => callbacksRef.current.onTileLoadProgress?.(remaining),
        onRenderError: (message) => setInitError(message),
      });

      resizeObserver = new ResizeObserver(() => {
        controller?.resize();
      });
      resizeObserver.observe(container);

      onControllerReady(controller);
      setReady(true);
      setInitError(null);
    } catch (err) {
      setInitError(
        err instanceof Error
          ? err.message
          : 'WebGL could not be initialized. Verify hardware acceleration is enabled.',
      );
      onControllerReady(null);
    }

    return () => {
      resizeObserver?.disconnect();
      onControllerReady(null);
      controller?.destroy();
    };
  }, [onControllerReady]);

  return (
    <div className="relative h-full w-full bg-[#04070e]">
      <div ref={containerRef} className="h-full w-full" aria-label="Interactive 3D Earth Globe" />

      {!ready && !initError && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#04070e]">
          <Loader2 className="h-7 w-7 animate-spin text-sky-400" />
          <p className="text-xs font-medium tracking-wider text-slate-400 uppercase">
            Initializing 3D Globe…
          </p>
        </div>
      )}

      {initError && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#04070e]/95 p-6">
          <div className="max-w-md rounded-xl border border-amber-500/30 bg-[#081020] p-6 text-slate-200 shadow-2xl">
            <div className="mb-3 flex items-center gap-2.5 text-amber-400">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <h2 className="text-sm font-semibold">3D Globe Unavailable</h2>
            </div>
            <p className="text-xs leading-relaxed text-slate-400">{initError}</p>
          </div>
        </div>
      )}
    </div>
  );
}
