import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { Plane } from 'lucide-react';
import { LandingPage } from '@/pages/LandingPage';

const loadTrackingDashboard = () =>
  import('@/pages/TrackingDashboard').then((m) => ({ default: m.TrackingDashboard }));

const TrackingDashboard = lazy(loadTrackingDashboard);

type AppRoute = 'landing' | 'tracker';

function resolveRouteFromLocation(): AppRoute {
  if (typeof window === 'undefined') return 'landing';
  return window.location.pathname.startsWith('/track') ? 'tracker' : 'landing';
}

function TrackerLoadingScreen({ label }: { label: string }) {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#03060d] text-slate-200">
      <div className="relative flex h-20 w-20 items-center justify-center">
        <span className="ft-animate-radar absolute inset-0 rounded-full border border-dashed border-cyan-400/50" />
        <span className="ft-animate-pulse-ring absolute inset-2 rounded-full border border-cyan-400/40" />
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-400/50">
          <Plane className="h-5 w-5" />
        </div>
      </div>
      <div className="mt-5 font-mono text-[11px] tracking-[0.26em] text-cyan-300 uppercase">
        {label}
      </div>
      <div className="mt-1.5 font-mono text-[10px] text-slate-500">
        Loading 3D globe &amp; live telemetry stream
      </div>
    </div>
  );
}

export function App() {
  const [route, setRoute] = useState<AppRoute>(resolveRouteFromLocation);
  const [transitioning, setTransitioning] = useState(false);

  useEffect(() => {
    const onPopState = () => {
      setRoute(resolveRouteFromLocation());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleEnterTracker = useCallback(async () => {
    // Genuine async work: preload the lazy CesiumJS dashboard chunk before entering.
    await loadTrackingDashboard();
    if (window.location.pathname !== '/track') {
      window.history.pushState({}, '', '/track');
    }
    setTransitioning(true);
    window.setTimeout(() => {
      setRoute('tracker');
      window.setTimeout(() => setTransitioning(false), 120);
    }, 180);
  }, []);

  const handleGoHome = useCallback(() => {
    if (window.location.pathname !== '/') {
      window.history.pushState({}, '', '/');
    }
    setTransitioning(true);
    window.setTimeout(() => {
      setRoute('landing');
      window.scrollTo({ top: 0, behavior: 'auto' });
      window.setTimeout(() => setTransitioning(false), 120);
    }, 180);
  }, []);

  return (
    <>
      {route === 'landing' ? (
        <LandingPage onEnterTracker={handleEnterTracker} />
      ) : (
        <Suspense fallback={<TrackerLoadingScreen label="Initializing Flight Trace" />}>
          <TrackingDashboard onGoHome={handleGoHome} />
        </Suspense>
      )}

      {transitioning && (
        <div className="ft-animate-veil pointer-events-none fixed inset-0 z-50">
          <TrackerLoadingScreen
            label={route === 'landing' ? 'Entering Operational View' : 'Returning to Overview'}
          />
        </div>
      )}
    </>
  );
}

export default App;
