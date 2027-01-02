import { useEffect, useState } from 'react';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { CameraFollowPreview } from '@/components/landing/CameraFollowPreview';
import { FleetShowcase } from '@/components/landing/FleetShowcase';
import { KineticEarthCanvas } from '@/components/landing/KineticEarthCanvas';
import { TelemetryStory } from '@/components/landing/TelemetryStory';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { MagneticButton, ProgressButton } from '@/components/ui/motion';
import { TaxiingJetSteps } from '@/components/ui/taxiing-jet-steps';
import { SignInModal } from '@/components/ui/travel-connect-signin-1';
import { useTheme } from '@/hooks/useTheme';

interface LandingPageProps {
  onEnterTracker: () => Promise<void> | void;
}

export function LandingPage({ onEnterTracker }: LandingPageProps) {
  const { theme } = useTheme();
  const [scrolled, setScrolled] = useState(false);
  const [signInOpen, setSignInOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="ft-landing relative min-h-screen w-full overflow-x-clip bg-[#03060d] text-slate-100">
      {/* Sticky Navigation Header */}
      <header
        className={`fixed top-0 right-0 left-0 z-40 transition-all duration-300 ${
          scrolled
            ? 'border-b border-cyan-400/15 bg-[#030712]/88 backdrop-blur-xl'
            : 'ft-header-transparent border-b border-transparent bg-gradient-to-b from-[#03060d]/85 to-transparent'
        }`}
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-10">
          <a href="#top" className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            <img
              src="/images/flight-trace-mark.jpg"
              alt="Flight Trace"
              className="h-8 w-8 rounded-lg object-cover sm:h-9 sm:w-9"
            />
            <div className="leading-none">
              <div
                className="whitespace-nowrap text-[15px] font-bold tracking-tight text-white sm:text-[17px]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Flight Trace
              </div>
            </div>
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-7 text-sm font-medium tracking-wide text-slate-300 md:flex"
          >
            <a href="#top" className="transition hover:text-cyan-300">
              Home
            </a>
            <a href="#explore" className="transition hover:text-cyan-300">
              Explore
            </a>
            <a href="#how-it-works" className="transition hover:text-cyan-300">
              Features
            </a>
            <a href="#about" className="transition hover:text-cyan-300">
              About
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            <ThemeToggle />

            <button
              type="button"
              onClick={() => setSignInOpen(true)}
              className="inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-lg bg-transparent px-2 text-xs font-medium text-slate-200 transition hover:bg-white/[0.08] hover:text-white sm:px-3 sm:text-sm"
            >
              Sign in
            </button>

            <button
              type="button"
              onClick={() => void onEnterTracker()}
              className="ft-btn-beam relative inline-flex h-9 shrink-0 items-center gap-1.5 overflow-hidden whitespace-nowrap rounded-lg bg-gradient-to-r from-cyan-400 to-blue-500 px-3 text-xs font-semibold text-[#030914] shadow-[0_0_24px_rgba(34,211,238,0.28)] transition hover:shadow-[0_0_32px_rgba(34,211,238,0.45)] sm:px-4 sm:text-sm"
            >
              <span className="hidden sm:inline">Explore Live Flights</span>
              <span className="sm:hidden">Live Map</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" />
            </button>
          </div>
        </div>
      </header>

      {/* Section 1: The World From Above */}
      <section id="top" className="relative flex min-h-screen flex-col justify-between pt-20">
        {/* Background Atmospheric Gradients */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -top-32 right-[-10%] h-[680px] w-[680px] rounded-full bg-blue-600/18 blur-[150px]" />
          <div className="absolute bottom-0 left-[-12%] h-[420px] w-[520px] rounded-full bg-cyan-500/10 blur-[140px]" />
          <div className="ft-scanline absolute inset-0 opacity-60" />
        </div>

        {/* Full-Bleed Interactive Rotating 3D Earth */}
        <div className="absolute inset-0">
          <KineticEarthCanvas />
          {/* Left editorial legibility veil */}
          <div className="ft-hero-veil-left pointer-events-none absolute inset-0 bg-gradient-to-r from-[#03060d] via-[#03060d]/72 to-transparent lg:via-[#03060d]/45" />
          <div className="ft-hero-veil-bottom pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#03060d] via-[#03060d]/80 to-transparent" />
        </div>

        {/* Foreground Editorial Content */}
        <div className="pointer-events-none relative z-10 mx-auto flex w-full max-w-7xl flex-1 items-center px-6 py-12 sm:px-10">
          <div className="pointer-events-auto max-w-2xl">
            <h1
              className="text-5xl font-bold leading-[1.03] tracking-tight text-white sm:text-6xl lg:text-7xl"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Every Flight.
              <span className="mt-1 block bg-gradient-to-r from-cyan-300 via-sky-400 to-blue-500 bg-clip-text text-transparent">
                One World.
              </span>
            </h1>

            <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
              Explore aircraft around the world in a stunning 3D experience. Discover airplanes,
              follow their journeys, and see the skies from a whole new perspective.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-4">
              <MagneticButton strength={7}>
                <ProgressButton
                  onAction={onEnterTracker}
                  loadingLabel="Opening Live Map…"
                  successLabel="Ready"
                  className="ft-btn-beam group relative inline-flex items-center gap-2.5 overflow-hidden rounded-xl bg-gradient-to-r from-cyan-400 via-sky-400 to-blue-500 px-7 py-3.5 text-sm font-semibold text-[#020814] shadow-[0_0_36px_rgba(34,211,238,0.36)] transition duration-200 hover:scale-[1.02] hover:shadow-[0_0_48px_rgba(34,211,238,0.52)]"
                >
                  Explore Live Flights
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                </ProgressButton>
              </MagneticButton>

              <a
                href="#explore"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-[#060f21]/75 px-6 py-3.5 text-sm font-medium text-slate-200 backdrop-blur-md transition hover:border-cyan-400/45 hover:bg-[#0a1834] hover:text-white"
              >
                Discover Flight Trace
              </a>
            </div>
          </div>
        </div>

        {/* Bottom Scroll Cue */}
        <div className="relative z-10 border-t border-white/10 bg-[#030712]/70 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl items-center justify-end px-6 py-4 sm:px-10">
            <a
              href="#explore"
              className="ft-animate-float hidden items-center gap-1.5 text-xs font-medium text-slate-400 transition hover:text-cyan-300 sm:inline-flex"
            >
              Scroll to explore
              <ChevronDown className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </section>

      {/* Section 2: Discover the Aircraft */}
      <FleetShowcase />

      {/* Scroll-Driven How It Works: Taxiing Jet */}
      <TaxiingJetSteps
        id="how-it-works"
        label="How It Works"
        headingLine1="From sky"
        headingLine2Prefix="to"
        headingAccent="screen."
        runwayDesignator="27"
        accentColor={theme === 'dark' ? '#22d3ee' : '#0071e3'}
        steps={[
          ['Explore', 'Spin the 3D globe and see real flights overhead.'],
          ['Select', 'Tap any airplane to view its path and available details.'],
          ['Follow', 'Ride along from above, behind, or any angle you choose.'],
        ]}
      />

      {/* Section 3: Follow Every Journey */}
      <TelemetryStory />

      {/* Section 4: Explore the Details */}
      <CameraFollowPreview />

      {/* Section 5: Final Call to Action */}
      <section className="relative overflow-hidden border-t border-cyan-400/15 px-6 py-28 sm:px-10 lg:py-36">
        {/* Atmospheric horizon rings */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="ft-animate-radar h-[620px] w-[620px] rounded-full border border-dashed border-cyan-400/12" />
          <div className="ft-animate-radar-slow absolute h-[440px] w-[440px] rounded-full border border-blue-500/15" />
          <div className="absolute h-72 w-72 rounded-full bg-cyan-500/15 blur-[110px]" />
        </div>

        <div className="relative mx-auto max-w-3xl text-center">
          <h2
            className="text-4xl font-bold tracking-tight text-white sm:text-6xl"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            The Skies Are Waiting.
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
            Start exploring aircraft and their journeys around the world. Click any flight to see
            its path, available details, and view from the sky.
          </p>

          <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <MagneticButton strength={8}>
              <ProgressButton
                onAction={onEnterTracker}
                loadingLabel="Opening Flight Trace…"
                successLabel="Ready"
                className="ft-btn-beam group relative inline-flex items-center gap-3 overflow-hidden rounded-xl bg-gradient-to-r from-cyan-400 via-sky-400 to-blue-500 px-9 py-4 text-base font-semibold text-[#020814] shadow-[0_0_44px_rgba(34,211,238,0.4)] transition duration-200 hover:scale-[1.03] hover:shadow-[0_0_64px_rgba(34,211,238,0.6)]"
              >
                Enter Flight Trace
                <ArrowRight className="h-5 w-5 transition-transform duration-200 group-hover:translate-x-1" />
              </ProgressButton>
            </MagneticButton>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 bg-[#02050c] px-6 py-8 sm:px-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 text-xs text-slate-500 sm:flex-row">
          <div className="flex items-center gap-2">
            <img
              src="/images/flight-trace-mark.jpg"
              alt=""
              className="h-5 w-5 rounded object-cover ring-1 ring-white/15"
            />
            <span className="font-semibold text-slate-300">Flight Trace</span>
            <span>• Explore the skies in 3D</span>
          </div>
          <div className="text-[11px] text-slate-500">
            Flight data from OpenSky Network • Maps by Cesium • Aircraft info from HexDB &amp; ADSBdb
          </div>
        </div>
      </footer>

      <SignInModal open={signInOpen} onClose={() => setSignInOpen(false)} />
    </div>
  );
}
