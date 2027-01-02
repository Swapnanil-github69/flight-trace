import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { TakeoffLoader } from '@/components/ui/TakeoffLoader';
import { LandingPage } from '@/pages/LandingPage';

const loadTrackingDashboard = () =>
  import('@/pages/TrackingDashboard').then((m) => ({ default: m.TrackingDashboard }));

const TrackingDashboard = lazy(loadTrackingDashboard);

type AppRoute = 'landing' | 'tracker';

function resolveRouteFromLocation(): AppRoute {
  if (typeof window === 'undefined') return 'landing';
  return window.location.pathname.startsWith('/track') ? 'tracker' : 'landing';
}

export function App() {
  const [route, setRoute] = useState<AppRoute>(resolveRouteFromLocation);
  const [loadingVisible, setLoadingVisible] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [loadingLabel, setLoadingLabel] = useState('TAKING OFF!');
  const progressTimerRef = useRef<number | null>(null);

  const stopProgressTimer = useCallback(() => {
    if (progressTimerRef.current !== null) {
      window.clearInterval(progressTimerRef.current);
      progressTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRoute(resolveRouteFromLocation());
    };
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      stopProgressTimer();
    };
  }, [stopProgressTimer]);

  const handleEnterTracker = useCallback(async () => {
    stopProgressTimer();
    setLoadingLabel('TAKING OFF!');
    setLoadingProgress(8);
    setLoadingVisible(true);

    // Smoothly advance toward 90% while the CesiumJS tracker chunk actually loads.
    progressTimerRef.current = window.setInterval(() => {
      setLoadingProgress((prev) => {
        if (prev >= 90) return prev;
        return Math.min(90, prev + Math.max(2, (92 - prev) * 0.16));
      });
    }, 65);

    try {
      await loadTrackingDashboard();
      stopProgressTimer();
      setLoadingProgress(98);
      if (window.location.pathname !== '/track') {
        window.history.pushState({}, '', '/track');
      }
      await new Promise((resolve) => window.setTimeout(resolve, 260));
      setLoadingProgress(100);
      setRoute('tracker');
      await new Promise((resolve) => window.setTimeout(resolve, 220));
    } finally {
      stopProgressTimer();
      setLoadingVisible(false);
      setLoadingProgress(0);
    }
  }, [stopProgressTimer]);

  const handleGoHome = useCallback(() => {
    if (window.location.pathname !== '/') {
      window.history.pushState({}, '', '/');
    }
    setRoute('landing');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  return (
    <>
      {route === 'landing' ? (
        <LandingPage onEnterTracker={handleEnterTracker} />
      ) : (
        <Suspense fallback={<TakeoffLoader progress={68} label="TAKING OFF!" />}>
          <TrackingDashboard onGoHome={handleGoHome} />
        </Suspense>
      )}

      {loadingVisible && <TakeoffLoader progress={loadingProgress} label={loadingLabel} />}
    </>
  );
}

export default App;
