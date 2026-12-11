import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Power, ShieldCheck } from 'lucide-react';

interface BootSequenceProps {
  onEngage: (withVoice: boolean) => void;
}

const BOOT_LOGS = [
  'Initializing Neural Core',
  'Synchronizing Voice & Optical Sensors',
  'Connecting Real-Time Google Maps & Search',
  'System Online',
];

export default function BootSequence({ onEngage }: BootSequenceProps) {
  const [visibleCount, setVisibleCount] = useState(1);
  const [countdown, setCountdown] = useState(2);
  const [autoPaused, setAutoPaused] = useState(false);

  useEffect(() => {
    const logInterval = window.setInterval(() => {
      setVisibleCount((prev) => (prev < BOOT_LOGS.length ? prev + 1 : prev));
    }, 320);

    return () => window.clearInterval(logInterval);
  }, []);

  useEffect(() => {
    if (autoPaused) return;
    if (countdown <= 0) {
      onEngage(true);
      return;
    }
    const timer = window.setTimeout(() => {
      setCountdown((c) => c - 1);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [countdown, autoPaused, onEngage]);

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#03070C] hud-grid-bg flex flex-col items-center justify-center p-6 select-none">
      <div className="hud-scanlines fixed inset-0 z-10" />

      {/* Outer subtle radial glow */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(0, 240, 255, 0.14) 0%, rgba(0, 119, 255, 0.05) 35%, transparent 68%)',
        }}
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-20 flex flex-col items-center max-w-2xl w-full"
      >
        {/* Top Identification */}
        <div className="mb-8 text-center">
          <p className="font-mono-hud text-xs tracking-[0.3em] text-[#00F0FF]/80 uppercase">
            STARK INDUSTRIES · TACTICAL AI COMMAND ARCHITECTURE
          </p>
          <h1 className="mt-2 font-hud text-3xl sm:text-5xl font-bold tracking-[0.22em] text-[#E6FAFF] hud-glow-text">
            J.A.R.V.I.S.
          </h1>
        </div>

        {/* Central Rotating Multi-Ringed Holographic Arc Reactor */}
        <div className="relative w-56 h-56 sm:w-64 sm:h-64 flex items-center justify-center mb-8">
          <svg viewBox="0 0 260 260" className="w-full h-full overflow-visible">
            {/* Outer segmented compass ring */}
            <g className="origin-center animate-spin-slow" style={{ transformOrigin: '130px 130px' }}>
              <circle
                cx="130"
                cy="130"
                r="118"
                fill="none"
                stroke="rgba(0, 240, 255, 0.28)"
                strokeWidth="1.2"
                strokeDasharray="18 10 4 10"
              />
              <circle
                cx="130"
                cy="130"
                r="108"
                fill="none"
                stroke="rgba(0, 119, 255, 0.4)"
                strokeWidth="1"
                strokeDasharray="42 16"
              />
            </g>

            {/* Counter-rotating reactor coils */}
            <g className="origin-center animate-spin-reverse" style={{ transformOrigin: '130px 130px' }}>
              <circle
                cx="130"
                cy="130"
                r="88"
                fill="none"
                stroke="#00F0FF"
                strokeWidth="2"
                strokeDasharray="28 14"
                opacity="0.75"
              />
              {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
                <line
                  key={deg}
                  x1="130"
                  y1="38"
                  x2="130"
                  y2="52"
                  stroke="#00F0FF"
                  strokeWidth="2.5"
                  transform={`rotate(${deg} 130 130)`}
                  opacity="0.85"
                />
              ))}
            </g>

            {/* Inner amber tactical ring */}
            <circle
              cx="130"
              cy="130"
              r="62"
              fill="none"
              stroke="rgba(255, 184, 0, 0.55)"
              strokeWidth="1.2"
              strokeDasharray="6 8"
            />

            {/* Glowing core */}
            <g className="animate-reactor-pulse" style={{ transformOrigin: '130px 130px' }}>
              <circle cx="130" cy="130" r="44" fill="rgba(0, 240, 255, 0.14)" stroke="#00F0FF" strokeWidth="1.8" />
              <circle cx="130" cy="130" r="24" fill="rgba(0, 240, 255, 0.35)" />
              <circle cx="130" cy="130" r="10" fill="#E6FAFF" />
            </g>
          </svg>

          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <span className="font-mono-hud text-[11px] tracking-[0.25em] text-[#03070C] font-bold">
              CORE
            </span>
          </div>
        </div>

        {/* Rapidly Scrolling Diagnostic Telemetry Logs */}
        <div className="w-full hud-panel hud-brackets p-4 sm:p-5 mb-7">
          <div className="flex items-center justify-between border-b border-[#00F0FF]/20 pb-2 mb-3">
            <span className="font-mono-hud text-xs tracking-wider text-[#00F0FF]">
              DIAGNOSTIC INITIALIZATION STREAM
            </span>
            <span className="font-mono-hud text-xs text-[#FFB800]">
              {visibleCount}/{BOOT_LOGS.length} CHECKS
            </span>
          </div>

          <div className="space-y-1.5 font-mono-hud text-xs sm:text-sm min-h-[108px]">
            {BOOT_LOGS.slice(0, visibleCount).map((line, index) => {
              const isFinal = index === BOOT_LOGS.length - 1;
              const isBiometric = line.includes('BIOMETRICS');
              return (
                <div
                  key={line}
                  className={`flex items-center justify-between gap-4 ${
                    isFinal
                      ? 'text-[#00F0FF] hud-glow-text font-bold'
                      : isBiometric
                        ? 'text-[#FFB800]'
                        : 'text-[#9CDCEB]'
                  }`}
                >
                  <span className="truncate">
                    [{String(index + 1).padStart(2, '0')}] {line}
                  </span>
                  <span className="shrink-0 text-[11px] text-[#00F0FF]/70">
                    {isFinal ? 'READY' : 'OK'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Engage Controls */}
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <button
            type="button"
            onClick={() => onEngage(true)}
            className="group relative inline-flex items-center gap-3 px-8 py-3.5 bg-[#00F0FF]/12 hover:bg-[#00F0FF]/24 border border-[#00F0FF] text-[#E6FAFF] font-hud text-sm tracking-[0.18em] uppercase transition-all duration-200 cursor-pointer shadow-[0_0_24px_rgba(0,240,255,0.28)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00F0FF] whitespace-nowrap shrink-0"
          >
            <Power className="w-4 h-4 text-[#00F0FF]" />
            ENGAGE J.A.R.V.I.S.
          </button>

          <button
            type="button"
            onClick={() => setAutoPaused((p) => !p)}
            className="inline-flex items-center gap-2 px-4 py-3 border border-[#00F0FF]/25 hover:border-[#00F0FF]/60 text-xs font-mono-hud text-[#9CDCEB] hover:text-[#E6FAFF] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[#FFB800]" />
            {autoPaused ? 'AUTO-BOOT PAUSED' : `AUTO-ENGAGE IN ${countdown}S`}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
