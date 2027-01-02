import { memo, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Send } from 'lucide-react';
import type { AircraftState } from '@flight-trace/shared';
import { GeminiMark } from '@/components/ui/GeminiMark';
import { InfinityLoader } from '@/components/ui/InfinityLoader';
import { formatAltitudeFeetShort } from '@/utils/aviationFormat';

interface AiOverviewSummary {
  airborne: number;
  onGround: number;
  countryCount: number;
  topCountry: string | null;
  topCountryCount: number;
  highest: AircraftState | null;
  highestAlt: number;
  fastest: AircraftState | null;
  fastestSpeed: number;
}

function computeAiOverview(aircraftList: AircraftState[]): AiOverviewSummary | null {
  if (aircraftList.length === 0) return null;
  let airborne = 0;
  let onGround = 0;
  let highest: AircraftState | null = null;
  let highestAlt = -1;
  let fastest: AircraftState | null = null;
  let fastestSpeed = -1;
  const countryCounts = new Map<string, number>();

  for (const ac of aircraftList) {
    if (ac.onGround) {
      onGround++;
    } else {
      airborne++;
    }
    if (ac.originCountry) {
      countryCounts.set(ac.originCountry, (countryCounts.get(ac.originCountry) ?? 0) + 1);
    }
    const alt = ac.geometricAltitudeMeters ?? ac.barometricAltitudeMeters ?? -1;
    if (!ac.onGround && alt > highestAlt && alt < 65_000) {
      highestAlt = alt;
      highest = ac;
    }
    const spd = ac.groundSpeedMps ?? -1;
    if (!ac.onGround && spd > fastestSpeed && spd < 450) {
      fastestSpeed = spd;
      fastest = ac;
    }
  }

  let topCountry: string | null = null;
  let topCountryCount = 0;
  for (const [country, count] of countryCounts) {
    if (count > topCountryCount) {
      topCountry = country;
      topCountryCount = count;
    }
  }

  return {
    airborne,
    onGround,
    countryCount: countryCounts.size,
    topCountry,
    topCountryCount,
    highest,
    highestAlt,
    fastest,
    fastestSpeed,
  };
}

interface AiOverviewCardProps {
  aircraftList: AircraftState[];
  onSelectAircraft: (aircraft: AircraftState) => void;
  onAfterSelect?: () => void;
  className?: string;
}

export const AiOverviewCard = memo(function AiOverviewCard({
  aircraftList,
  onSelectAircraft,
  onAfterSelect,
  className = '',
}: AiOverviewCardProps) {
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatMessages, setChatMessages] = useState<
    Array<{ id: number; role: 'user' | 'assistant'; text: string }>
  >([]);
  const chatTimerRef = useRef<number | null>(null);
  const chatIdRef = useRef(1);

  useEffect(() => {
    return () => {
      if (chatTimerRef.current !== null) {
        window.clearTimeout(chatTimerRef.current);
      }
    };
  }, []);

  const aiOverview = useMemo(() => computeAiOverview(aircraftList), [aircraftList]);

  const handleAskGemini = (e: FormEvent) => {
    e.preventDefault();
    const prompt = chatInput.trim();
    if (!prompt || chatLoading) return;
    setChatInput('');
    const userMsgId = chatIdRef.current++;
    setChatMessages((prev) => [...prev.slice(-4), { id: userMsgId, role: 'user', text: prompt }]);
    setChatLoading(true);

    if (chatTimerRef.current !== null) {
      window.clearTimeout(chatTimerRef.current);
    }

    chatTimerRef.current = window.setTimeout(() => {
      const snapshotText = aiOverview
        ? ` Live snapshot: ${aiOverview.airborne.toLocaleString('en-US')} airborne, ${aiOverview.onGround.toLocaleString('en-US')} on ground${aiOverview.topCountry ? ` (most active: ${aiOverview.topCountry})` : ''}.`
        : '';
      const replyId = chatIdRef.current++;
      setChatMessages((prev) => [
        ...prev.slice(-4),
        {
          id: replyId,
          role: 'assistant',
          text: `Gemini API isn't connected yet — add your backend Gemini endpoint to enable full AI replies.${snapshotText}`,
        },
      ]);
      setChatLoading(false);
      chatTimerRef.current = null;
    }, 950);
  };

  return (
    <section className={`ft-ai-card shrink-0 p-3 ${className}`}>
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/[0.08] ring-1 ring-white/15">
            <GeminiMark className="h-4 w-4 shrink-0" />
          </div>
          <div className="leading-tight">
            <div className="text-[13.5px] font-bold tracking-tight text-white">AI Overview</div>
            <div className="text-[10px] font-medium text-slate-400">Airspace Briefing</div>
          </div>
        </div>
        <span className="ft-ai-badge inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9.5px] font-semibold text-white">
          <GeminiMark className="h-2.5 w-2.5" />
          Gemini
        </span>
      </div>

      {aiOverview ? (
        <div className="space-y-2.5">
          {/* Crisp 3-stat strip */}
          <div className="grid grid-cols-3 gap-1.5 text-center">
            <div className="rounded-xl border border-white/10 bg-white/[0.05] px-1.5 py-1.5">
              <div className="text-[13px] font-bold text-white tabular-nums">
                {aiOverview.airborne.toLocaleString('en-US')}
              </div>
              <div className="text-[8.5px] font-medium tracking-wider text-slate-400 uppercase">
                Airborne
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.05] px-1.5 py-1.5">
              <div className="text-[13px] font-bold text-white tabular-nums">
                {aiOverview.onGround.toLocaleString('en-US')}
              </div>
              <div className="text-[8.5px] font-medium tracking-wider text-slate-400 uppercase">
                Ground
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.05] px-1.5 py-1.5">
              <div className="text-[13px] font-bold text-white tabular-nums">
                {aiOverview.countryCount}
              </div>
              <div className="text-[8.5px] font-medium tracking-wider text-slate-400 uppercase">
                Regions
              </div>
            </div>
          </div>

          {aiOverview.topCountry && (
            <p className="text-[11px] leading-relaxed text-slate-300">
              Most active airspace right now:{' '}
              <span className="font-semibold text-white">{aiOverview.topCountry}</span>{' '}
              <span className="text-sky-300 tabular-nums">
                ({aiOverview.topCountryCount.toLocaleString('en-US')})
              </span>
            </p>
          )}

          <div className="grid grid-cols-2 gap-1.5 text-[10px]">
            {aiOverview.highest && (
              <button
                type="button"
                onClick={() => {
                  onSelectAircraft(aiOverview.highest!);
                  onAfterSelect?.();
                }}
                className="rounded-xl border border-white/10 bg-white/[0.05] p-2 text-left transition hover:border-sky-400/50 hover:bg-white/[0.1]"
              >
                <div className="text-[9px] font-medium tracking-wider text-slate-400 uppercase">
                  Highest
                </div>
                <div className="mt-0.5 truncate text-[12px] font-bold text-white">
                  {aiOverview.highest.callsign ?? aiOverview.highest.icao24.toUpperCase()}
                </div>
                <div className="mt-0.5 text-[10.5px] font-semibold text-sky-300 tabular-nums">
                  {formatAltitudeFeetShort(aiOverview.highestAlt)}
                </div>
              </button>
            )}

            {aiOverview.fastest && (
              <button
                type="button"
                onClick={() => {
                  onSelectAircraft(aiOverview.fastest!);
                  onAfterSelect?.();
                }}
                className="rounded-xl border border-white/10 bg-white/[0.05] p-2 text-left transition hover:border-amber-400/50 hover:bg-white/[0.1]"
              >
                <div className="text-[9px] font-medium tracking-wider text-slate-400 uppercase">
                  Fastest
                </div>
                <div className="mt-0.5 truncate text-[12px] font-bold text-white">
                  {aiOverview.fastest.callsign ?? aiOverview.fastest.icao24.toUpperCase()}
                </div>
                <div className="mt-0.5 text-[10.5px] font-semibold text-amber-300 tabular-nums">
                  {Math.round(aiOverview.fastestSpeed * 1.94384)} kt
                </div>
              </button>
            )}
          </div>
        </div>
      ) : (
        <p className="text-[11px] leading-relaxed text-slate-300">
          Waiting for live aircraft telemetry to generate an airspace briefing…
        </p>
      )}

      {/* Gemini Chatbot Slot (with Infinity loader while buffering) */}
      <div className="mt-2.5 space-y-2 border-t border-white/10 pt-2.5">
        {chatMessages.length > 0 && (
          <div className="ft-scroll flex max-h-32 flex-col gap-1.5 overflow-y-auto pr-0.5 text-[10.5px]">
            {chatMessages.map((msg) => (
              <div
                key={msg.id}
                className={`rounded-xl px-2.5 py-1.5 leading-relaxed ${
                  msg.role === 'user'
                    ? 'ml-4 bg-white/14 font-medium text-white'
                    : 'mr-1 border border-white/10 bg-black/30 text-slate-200'
                }`}
              >
                {msg.text}
              </div>
            ))}
          </div>
        )}

        {chatLoading && (
          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/30 px-2.5 py-2">
            <InfinityLoader className="h-5 w-10" label="Gemini is thinking" />
            <span className="text-[10.5px] font-medium text-slate-300">Thinking…</span>
          </div>
        )}

        <form onSubmit={handleAskGemini} className="flex items-center gap-1.5">
          <input
            type="text"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder="Ask Gemini anything…"
            aria-label="Ask Gemini about live flights"
            className="min-w-0 flex-1 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-[11px] text-slate-100 placeholder:text-slate-400 focus:border-[#4285F4]/70 focus:outline-none"
          />
          <button
            type="submit"
            disabled={chatLoading || !chatInput.trim()}
            aria-label="Send message to Gemini"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#4285F4] via-[#9B72CB] to-[#D96570] text-white shadow-[0_2px_12px_rgba(155,114,203,0.4)] transition hover:brightness-110 disabled:opacity-40"
          >
            <Send className="h-3 w-3" />
          </button>
        </form>
      </div>
    </section>
  );
});
