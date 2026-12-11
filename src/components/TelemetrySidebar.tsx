import { useEffect, useState } from 'react';
import {
  Activity,
  Archive,
  Compass,
  Download,
  FolderOpen,
  MapPinned,
  Mic,
  Save,
  ScanEye,
  Terminal,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { MissionArchiveRecord, ProtocolMode } from '../types/jarvis';

interface TelemetrySidebarProps {
  activeProtocol: ProtocolMode;
  onSelectProtocol: (mode: ProtocolMode) => void;
  audioLevel: number;
  isMicActive: boolean;
  isSpeaking: boolean;
  isProcessing: boolean;
  voiceEnabled: boolean;
  onToggleVoice: () => void;
  // Mission Archive
  missionArchive: MissionArchiveRecord[];
  canSaveActive: boolean;
  justSaved: boolean;
  onSaveActive: () => void;
  onRestoreArchive: (record: MissionArchiveRecord) => void;
  onExportArchive: (record: MissionArchiveRecord) => void;
  onExportAllArchive: () => void;
  onDeleteArchive: (id: string) => void;
}

const PROTOCOLS: Array<{
  id: ProtocolMode;
  code: string;
  label: string;
  subtitle: string;
  icon: typeof Compass;
}> = [
  {
    id: 'strategist',
    code: '01',
    label: 'STRATEGIST',
    subtitle: 'Battle Plan & SWOT',
    icon: Compass,
  },
  {
    id: 'wingman',
    code: '02',
    label: 'WINGMAN',
    subtitle: 'Live Pitch Coach',
    icon: Mic,
  },
  {
    id: 'scanner',
    code: '03',
    label: 'VISUAL SCANNER',
    subtitle: 'Aesthetic & Setup',
    icon: ScanEye,
  },
  {
    id: 'sandbox',
    code: '04',
    label: 'SANDBOX',
    subtitle: 'Hacker Terminal',
    icon: Terminal,
  },
  {
    id: 'recon',
    code: '05',
    label: 'GEO-RECON',
    subtitle: 'Maps & Routing',
    icon: MapPinned,
  },
];

export default function TelemetrySidebar({
  activeProtocol,
  onSelectProtocol,
  audioLevel,
  isMicActive,
  isSpeaking,
  isProcessing,
  voiceEnabled,
  onToggleVoice,
  missionArchive,
  canSaveActive,
  justSaved,
  onSaveActive,
  onRestoreArchive,
  onExportArchive,
  onExportAllArchive,
  onDeleteArchive,
}: TelemetrySidebarProps) {
  const [now, setNow] = useState(() => new Date());
  const [loads, setLoads] = useState({ cpu: 34, neural: 48, bandwidth: 62 });
  const [waveBars, setWaveBars] = useState<number[]>(() =>
    Array.from({ length: 18 }, (_, i) => 18 + ((i * 7) % 35))
  );

  useEffect(() => {
    const clockTimer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(clockTimer);
  }, []);

  useEffect(() => {
    const telemetryTimer = window.setInterval(() => {
      const baseCpu = isProcessing ? 74 : isSpeaking ? 52 : 28;
      const baseNeural = isProcessing ? 88 : isMicActive ? 67 : 41;
      setLoads({
        cpu: Math.min(98, Math.max(14, Math.round(baseCpu + (Math.random() * 14 - 7)))),
        neural: Math.min(99, Math.max(20, Math.round(baseNeural + (Math.random() * 12 - 6)))),
        bandwidth: Math.min(96, Math.max(35, Math.round(62 + (Math.random() * 16 - 8)))),
      });

      setWaveBars((prev) =>
        prev.map((_, idx) => {
          if (isMicActive || isSpeaking) {
            const energy = Math.max(0.25, audioLevel);
            return Math.min(100, Math.max(14, Math.round((25 + Math.random() * 75) * energy)));
          }
          if (isProcessing) {
            return Math.round(35 + Math.abs(Math.sin(Date.now() / 180 + idx * 0.5)) * 55);
          }
          return Math.round(14 + Math.abs(Math.sin(Date.now() / 550 + idx * 0.4)) * 22);
        })
      );
    }, 160);

    return () => window.clearInterval(telemetryTimer);
  }, [audioLevel, isMicActive, isProcessing, isSpeaking]);

  const timeFormatted = now.toLocaleTimeString('en-GB', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const dateFormatted = now.toLocaleDateString('en-US', {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });

  return (
    <aside className="flex flex-col gap-3 w-full lg:w-[276px] xl:w-[296px] shrink-0">
      {/* Live System Clock */}
      <div className="hud-panel hud-brackets p-3.5">
        <div className="flex items-center justify-between text-[11px] font-mono-hud text-[#00F0FF]/80 mb-1">
          <span>CHRONOMETER</span>
          <span>
            UTC {now.getTimezoneOffset() <= 0 ? '+' : '-'}
            {String(Math.abs(Math.floor(now.getTimezoneOffset() / 60))).padStart(2, '0')}
          </span>
        </div>
        <div className="font-mono-hud text-2xl font-bold tracking-wider text-[#E6FAFF] hud-glow-text">
          {timeFormatted}
        </div>
        <div className="font-mono-hud text-xs text-[#8FD4E6] mt-0.5 uppercase">
          {dateFormatted}
        </div>
      </div>

      {/* Tactical Protocol Quick-Switch */}
      <div className="hud-panel hud-brackets p-3.5">
        <div className="flex items-center justify-between text-[11px] font-mono-hud text-[#00F0FF]/80 mb-2.5">
          <span>TACTICAL PROTOCOLS</span>
          <span className="text-[#FFB800]">5 MODULES</span>
        </div>

        <div className="space-y-1.5">
          {PROTOCOLS.map((item) => {
            const Icon = item.icon;
            const active = activeProtocol === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectProtocol(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2 text-left border transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#00F0FF] ${
                  active
                    ? 'bg-[#00F0FF]/14 border-[#00F0FF] text-[#E6FAFF] shadow-[0_0_16px_rgba(0,240,255,0.18)]'
                    : 'bg-[#050D17]/70 border-[#00F0FF]/20 text-[#9CDCEB] hover:border-[#00F0FF]/55 hover:text-[#E6FAFF]'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${active ? 'text-[#00F0FF]' : 'text-[#0077FF]'}`}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-hud text-xs tracking-wider font-semibold truncate">
                      {item.label}
                    </span>
                    <span className="font-mono-hud text-[10px] text-[#FFB800] shrink-0">
                      {item.code}
                    </span>
                  </div>
                  <p className="font-ui text-xs text-[#8FD4E6]/80 truncate">{item.subtitle}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Mission Archive Module */}
      <div className="hud-panel hud-brackets p-3.5 flex flex-col gap-2.5">
        <div className="flex items-center justify-between text-[11px] font-mono-hud text-[#00F0FF]/80">
          <span className="inline-flex items-center gap-1.5">
            <Archive className="w-3.5 h-3.5 text-[#00F0FF]" />
            MISSION ARCHIVE
          </span>
          <span className="text-[#FFB800]">{missionArchive.length} SAVED</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!canSaveActive}
            onClick={onSaveActive}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 border border-[#00F0FF]/45 hover:border-[#00F0FF] disabled:opacity-35 bg-[#00F0FF]/10 text-[#E6FAFF] font-mono-hud text-[11px] transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5 text-[#00F0FF]" />
            {justSaved ? 'ARCHIVED' : 'SAVE ACTIVE'}
          </button>

          <button
            type="button"
            disabled={missionArchive.length === 0}
            onClick={onExportAllArchive}
            title="Export all archived logs as a single tactical dossier"
            className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 border border-[#FFB800]/45 hover:border-[#FFB800] disabled:opacity-35 bg-[#FFB800]/10 text-[#FFB800] font-mono-hud text-[11px] transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            EXPORT ALL
          </button>
        </div>

        {missionArchive.length > 0 ? (
          <div className="max-h-36 overflow-y-auto hud-scroll space-y-1.5 pr-0.5">
            {missionArchive.map((rec) => (
              <div
                key={rec.id}
                className="border border-[#00F0FF]/20 bg-[#040B14] px-2.5 py-2 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 font-mono-hud text-[10px]">
                  <span className="text-[#00F0FF] uppercase">{rec.protocol}</span>
                  <span className="text-[#8FD4E6]">{rec.savedAt}</span>
                </div>
                <div className="text-xs font-semibold text-[#E6FAFF] truncate" title={rec.title}>
                  {rec.title}
                </div>
                <div className="flex items-center justify-between gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => onRestoreArchive(rec)}
                    className="inline-flex items-center gap-1 text-[10px] font-mono-hud text-[#00F0FF] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    <FolderOpen className="w-3 h-3" />
                    LOAD
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onExportArchive(rec)}
                      className="inline-flex items-center gap-1 text-[10px] font-mono-hud text-[#FFB800] hover:underline cursor-pointer whitespace-nowrap"
                      title="Export tactical report"
                    >
                      <Download className="w-3 h-3" />
                      REPORT
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteArchive(rec.id)}
                      className="text-[#8FD4E6]/70 hover:text-[#FF6B81] cursor-pointer"
                      title="Delete archive record"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="border border-[#00F0FF]/15 bg-[#040B14]/70 px-2.5 py-2 text-[11px] font-ui text-[#8FD4E6]/80">
            Run any protocol and select SAVE ACTIVE to store SWOT, pitch notes, or sandbox progress locally.
          </div>
        )}
      </div>

      {/* CPU / Neural Core Load Bars */}
      <div className="hud-panel hud-brackets p-3.5 space-y-2">
        <div className="flex items-center justify-between text-[11px] font-mono-hud text-[#00F0FF]/80">
          <span>SYSTEM TELEMETRY</span>
          <Activity className="w-3.5 h-3.5 text-[#00F0FF]" />
        </div>

        {[
          { label: 'NEURAL CORE', value: loads.neural, color: '#00F0FF' },
          { label: 'CPU MATRIX', value: loads.cpu, color: '#0077FF' },
          { label: 'UPLINK SYNC', value: loads.bandwidth, color: '#FFB800' },
        ].map((metric) => (
          <div key={metric.label} className="space-y-1">
            <div className="flex items-center justify-between font-mono-hud text-[11px]">
              <span className="text-[#9CDCEB]">{metric.label}</span>
              <span className="text-[#E6FAFF]">{metric.value}%</span>
            </div>
            <div className="h-1.5 w-full bg-[#071524] border border-[#00F0FF]/15 overflow-hidden">
              <div
                className="h-full transition-all duration-200"
                style={{
                  width: `${metric.value}%`,
                  backgroundColor: metric.color,
                  boxShadow: `0 0 8px ${metric.color}`,
                }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Live Audio Waveform Monitor */}
      <div className="hud-panel hud-brackets p-3.5">
        <div className="flex items-center justify-between text-[11px] font-mono-hud text-[#00F0FF]/80 mb-2">
          <span>AUDIO MONITOR</span>
          <button
            type="button"
            onClick={onToggleVoice}
            className="inline-flex items-center gap-1.5 text-[11px] text-[#E6FAFF] hover:text-[#00F0FF] transition-colors cursor-pointer whitespace-nowrap"
            title="Toggle J.A.R.V.I.S. Voice Synthesis"
          >
            {voiceEnabled ? (
              <>
                <Volume2 className="w-3.5 h-3.5 text-[#00F0FF]" />
                <span>TTS ON</span>
              </>
            ) : (
              <>
                <VolumeX className="w-3.5 h-3.5 text-[#FFB800]" />
                <span>MUTED</span>
              </>
            )}
          </button>
        </div>

        <div className="h-10 flex items-end justify-between gap-1 px-1 bg-[#040B14] border border-[#00F0FF]/15 py-1.5">
          {waveBars.map((height, index) => (
            <div
              key={index}
              className="flex-1 transition-all duration-100"
              style={{
                height: `${height}%`,
                backgroundColor: isMicActive
                  ? '#FFB800'
                  : isSpeaking
                    ? '#00F0FF'
                    : '#0077FF',
                opacity: isMicActive || isSpeaking ? 0.95 : 0.6,
              }}
            />
          ))}
        </div>
      </div>
    </aside>
  );
}
