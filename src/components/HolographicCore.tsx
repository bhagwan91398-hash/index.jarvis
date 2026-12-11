import { useEffect, useRef } from 'react';
import type { ProtocolMode } from '../types/jarvis';

export type CoreActivityState = 'idle' | 'listening' | 'typing' | 'processing' | 'speaking';

interface HolographicCoreProps {
  state: CoreActivityState;
  protocol: ProtocolMode;
  modeLabel?: string;
  audioLevel: number; // 0..1
  statusCaption: string;
}

const PROTOCOL_LABELS: Record<ProtocolMode, string> = {
  strategist: 'STRATEGIST PROTOCOL',
  wingman: 'WINGMAN PROTOCOL',
  scanner: 'VISUAL SCANNER',
  sandbox: 'SANDBOX PROTOCOL',
  recon: 'GEO-RECON PROTOCOL',
};

const STATE_COLOR: Record<CoreActivityState, string> = {
  idle: '#00F0FF',
  typing: '#00F0FF',
  listening: '#FFB800',
  processing: '#0077FF',
  speaking: '#00F0FF',
};

export default function HolographicCore({
  state,
  protocol,
  modeLabel,
  audioLevel,
  statusCaption,
}: HolographicCoreProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef(state);
  const audioRef = useRef(audioLevel);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    audioRef.current = audioLevel;
  }, [audioLevel]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let phase = 0;

    const render = () => {
      const dpr = window.devicePixelRatio || 1;
      const size = 220;
      if (canvas.width !== size * dpr) {
        canvas.width = size * dpr;
        canvas.height = size * dpr;
      }
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, size, size);

      const cx = size / 2;
      const cy = size / 2;
      const currentState = stateRef.current;
      const level = audioRef.current;

      const speed =
        currentState === 'processing'
          ? 0.085
          : currentState === 'speaking' || currentState === 'listening'
            ? 0.065
            : currentState === 'typing'
              ? 0.045
              : 0.018;

      if (!prefersReduced) {
        phase += speed;
      }

      const baseColor =
        currentState === 'listening'
          ? '255, 184, 0'
          : currentState === 'processing'
            ? '0, 140, 255'
            : '0, 240, 255';

      // Outer subtle glow halo
      const grad = ctx.createRadialGradient(cx, cy, 18, cx, cy, 98);
      grad.addColorStop(0, `rgba(${baseColor}, ${0.22 + level * 0.25})`);
      grad.addColorStop(0.55, `rgba(${baseColor}, 0.07)`);
      grad.addColorStop(1, 'rgba(3, 7, 12, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, 98, 0, Math.PI * 2);
      ctx.fill();

      // Circular harmonic waveform ring
      const bars = 64;
      const baseRadius = 60;
      ctx.strokeStyle = `rgba(${baseColor}, 0.88)`;
      ctx.lineWidth = 1.6;

      for (let i = 0; i < bars; i++) {
        const angle = (i / bars) * Math.PI * 2 + phase * 0.35;
        let amp = 3 + Math.sin(i * 0.45 + phase * 2.2) * 2.5;

        if (currentState === 'speaking' || currentState === 'listening') {
          amp +=
            (8 + level * 22) *
            Math.abs(Math.sin(i * 0.65 + phase * 4.5) * Math.cos(i * 0.25 - phase * 2.1));
        } else if (currentState === 'processing') {
          amp += 12 * Math.abs(Math.sin(i * 0.3 + phase * 5.0));
        } else if (currentState === 'typing') {
          amp += 7 * Math.abs(Math.sin(i * 0.8 + phase * 3.4));
        }

        const r1 = baseRadius - amp * 0.25;
        const r2 = baseRadius + amp;

        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(angle) * r1, cy + Math.sin(angle) * r1);
        ctx.lineTo(cx + Math.cos(angle) * r2, cy + Math.sin(angle) * r2);
        ctx.stroke();
      }

      // Inner Arc Reactor ring
      ctx.strokeStyle = `rgba(${baseColor}, 0.65)`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 42 + level * 4, 0, Math.PI * 2);
      ctx.stroke();

      // Core iris segments
      for (let s = 0; s < 6; s++) {
        const a0 = phase * (currentState === 'processing' ? 1.8 : 0.6) + (s * Math.PI) / 3;
        ctx.strokeStyle = `rgba(${baseColor}, 0.9)`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(cx, cy, 29, a0, a0 + 0.62);
        ctx.stroke();
      }

      // Innermost core dot
      ctx.fillStyle = `rgba(230, 250, 255, ${0.82 + level * 0.18})`;
      ctx.beginPath();
      ctx.arc(cx, cy, 11 + level * 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
      if (!prefersReduced) {
        rafId = requestAnimationFrame(render);
      }
    };

    render();
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  const accentHex = STATE_COLOR[state];

  return (
    <div className="relative flex flex-col items-center justify-center py-3 px-4 hud-panel hud-brackets">
      {/* Subtle top metadata strip */}
      <div className="w-full flex items-center justify-between text-[11px] font-mono-hud text-[#8FD4E6] mb-1">
        <span className="truncate">{modeLabel ?? PROTOCOL_LABELS[protocol]}</span>
        <span className="uppercase" style={{ color: accentHex }}>
          {state === 'idle'
            ? 'STANDBY'
            : state === 'listening'
              ? 'AUDIO CAPTURE'
              : state === 'typing'
                ? 'INPUT STREAM'
                : state === 'processing'
                  ? 'NEURAL SYNTHESIS'
                  : 'VOCALIZING'}
        </span>
      </div>

      {/* Live Canvas + Rotating SVG Reticle */}
      <div className="relative w-[220px] h-[220px] flex items-center justify-center">
        <svg
          viewBox="0 0 220 220"
          className="absolute inset-0 w-full h-full pointer-events-none"
        >
          <g className="animate-spin-slow" style={{ transformOrigin: '110px 110px' }}>
            <circle
              cx="110"
              cy="110"
              r="102"
              fill="none"
              stroke="rgba(0, 240, 255, 0.25)"
              strokeWidth="1"
              strokeDasharray="14 8 3 8"
            />
          </g>
          <g className="animate-spin-reverse" style={{ transformOrigin: '110px 110px' }}>
            <circle
              cx="110"
              cy="110"
              r="91"
              fill="none"
              stroke="rgba(0, 119, 255, 0.35)"
              strokeWidth="1"
              strokeDasharray="32 18"
            />
          </g>
        </svg>

        <canvas ref={canvasRef} className="w-[220px] h-[220px]" />
      </div>

      {/* Status caption */}
      <p className="mt-1 text-center font-mono-hud text-xs text-[#9CDCEB] truncate max-w-full">
        {statusCaption}
      </p>
    </div>
  );
}
