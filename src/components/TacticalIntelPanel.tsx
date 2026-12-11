import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  Eye,
  MapPin,
  Navigation,
  ShieldAlert,
  Target,
  Zap,
} from 'lucide-react';
import type {
  DirectCommandResponse,
  GeoReconAgentData,
  IntelLogEntry,
  MapsPlaceItem,
  MapsRouteResult,
  ProtocolMode,
  SandboxQuest,
  SandboxVerifyResponse,
  ScannerResponse,
  StrategistResponse,
  WingmanResponse,
} from '../types/jarvis';

interface TacticalIntelPanelProps {
  protocol: ProtocolMode;
  isProcessing: boolean;
  errorMsg: string | null;
  liveCommsFeed?: { user: string; jarvis: string } | null;
  strategistData: StrategistResponse | null;
  wingmanData: WingmanResponse | null;
  scannerData: ScannerResponse | null;
  sandboxQuest: SandboxQuest | null;
  sandboxVerify: SandboxVerifyResponse | null;
  reconAgent: GeoReconAgentData | null;
  reconPlaces: MapsPlaceItem[];
  reconRoute: MapsRouteResult | null;
  selectedPlaceId: string | null;
  onSelectPlace: (id: string | null) => void;
  directCommand: DirectCommandResponse | null;
  intelHistory: IntelLogEntry[];
  onSwitchProtocol: (mode: ProtocolMode) => void;
  onClearHistory: () => void;
}

export default function TacticalIntelPanel({
  protocol,
  isProcessing,
  errorMsg,
  liveCommsFeed,
  strategistData,
  wingmanData,
  scannerData,
  sandboxQuest,
  sandboxVerify,
  reconAgent,
  reconPlaces,
  reconRoute,
  selectedPlaceId,
  onSelectPlace,
  directCommand,
  intelHistory,
  onSwitchProtocol,
  onClearHistory,
}: TacticalIntelPanelProps) {
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedHex(text);
      window.setTimeout(() => setCopiedHex(null), 1600);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  return (
    <section className="w-full lg:w-[440px] xl:w-[500px] shrink-0 flex flex-col gap-3 min-h-0">
      {/* Header Bar */}
      <div className="hud-panel hud-brackets px-4 py-2.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <Target className="w-4 h-4 text-[#00F0FF] shrink-0" />
          <h2 className="font-hud text-xs sm:text-sm tracking-[0.16em] text-[#E6FAFF] truncate">
            TACTICAL INTEL STREAM
          </h2>
        </div>
        <span className="font-mono-hud text-[11px] text-[#FFB800] whitespace-nowrap shrink-0">
          {protocol.toUpperCase()}
        </span>
      </div>

      {/* Main Scrollable Intel Viewport */}
      <div className="hud-panel hud-brackets p-4 flex-1 min-h-[380px] lg:max-h-[calc(100vh-195px)] overflow-y-auto hud-scroll space-y-4">
        {errorMsg && (
          <div className="hud-panel-amber p-3 flex items-start gap-2.5 text-xs text-[#FFD77A]">
            <AlertTriangle className="w-4 h-4 text-[#FFB800] shrink-0 mt-0.5" />
            <div>
              <div className="font-hud tracking-wider text-[#FFB800] mb-0.5">
                TELEMETRY FAULT
              </div>
              <p className="font-ui text-sm leading-snug">{errorMsg}</p>
            </div>
          </div>
        )}

        {liveCommsFeed && (liveCommsFeed.user || liveCommsFeed.jarvis) && (
          <div className="border border-[#FFB800]/45 bg-[#120E04]/85 p-3 space-y-1.5">
            <div className="flex items-center justify-between font-mono-hud text-[10px] text-[#FFB800]">
              <span>LIVE VOICE COMMS</span>
              <span>GEMINI-4-LIVE</span>
            </div>
            {liveCommsFeed.user && (
              <p className="text-xs text-[#E6FAFF] leading-snug">
                <span className="font-mono-hud text-[#FFB800] mr-1.5">CMD &gt;</span>
                {liveCommsFeed.user}
              </p>
            )}
            {liveCommsFeed.jarvis && (
              <p className="text-xs text-[#9CDCEB] leading-snug">
                <span className="font-mono-hud text-[#00F0FF] mr-1.5">J.A.R.V.I.S. &gt;</span>
                {liveCommsFeed.jarvis}
              </p>
            )}
          </div>
        )}

        {isProcessing && (
          <div className="border border-[#00F0FF]/30 bg-[#00F0FF]/5 p-4 space-y-2">
            <div className="flex items-center justify-between font-mono-hud text-xs text-[#00F0FF]">
              <span>PROCESSING MULTIMODAL TELEMETRY...</span>
              <span>ACTIVE</span>
            </div>
            <div className="h-1 w-full bg-[#04101D] overflow-hidden">
              <div className="h-full w-2/3 bg-[#00F0FF] animate-pulse" />
            </div>
          </div>
        )}

        {/* Direct Console Command Briefing Card (if present) */}
        {directCommand && (
          <div className="border border-[#00F0FF]/45 bg-[#061423]/90 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2 border-b border-[#00F0FF]/20 pb-2">
              <span className="font-hud text-xs tracking-wider text-[#00F0FF] truncate">
                {directCommand.directiveTitle}
              </span>
              <span className="font-mono-hud text-[10px] text-[#FFB800] shrink-0">
                {directCommand.statusTag}
              </span>
            </div>
            <p className="text-sm text-[#E6FAFF] leading-relaxed">{directCommand.summary}</p>
            <ul className="space-y-1.5 text-xs text-[#9CDCEB]">
              {directCommand.bulletDirectives.map((b, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="font-mono-hud text-[#00F0FF] shrink-0">
                    0{idx + 1}.
                  </span>
                  <span>{b}</span>
                </li>
              ))}
            </ul>
            {directCommand.recommendedProtocol &&
              ['strategist', 'wingman', 'scanner', 'sandbox', 'recon'].includes(
                directCommand.recommendedProtocol
              ) &&
              directCommand.recommendedProtocol !== protocol && (
                <button
                  type="button"
                  onClick={() =>
                    onSwitchProtocol(directCommand.recommendedProtocol as ProtocolMode)
                  }
                  className="mt-1 px-3 py-1.5 text-xs font-mono-hud border border-[#00F0FF] text-[#00F0FF] hover:bg-[#00F0FF]/15 cursor-pointer"
                >
                  ENGAGE {directCommand.recommendedProtocol.toUpperCase()} PROTOCOL
                </button>
              )}
          </div>
        )}

        {/* 1. STRATEGIST OUTPUT */}
        {protocol === 'strategist' &&
          (strategistData ? (
            <div className="space-y-4">
              {/* Header + Readiness Gauge */}
              <div className="flex items-center justify-between gap-4 border-b border-[#00F0FF]/20 pb-3">
                <div className="min-w-0">
                  <div className="font-mono-hud text-[11px] text-[#FFB800]">
                    {strategistData.missionCode}
                  </div>
                  <p className="text-sm text-[#E6FAFF] mt-1 leading-snug">
                    {strategistData.executiveBrief}
                  </p>
                </div>
                <div className="shrink-0 text-right border border-[#00F0FF]/35 px-3 py-2 bg-[#040D18]">
                  <div className="font-mono-hud text-[10px] text-[#8FD4E6]">READINESS</div>
                  <div className="font-mono-hud text-2xl font-bold text-[#00F0FF] hud-glow-text">
                    {strategistData.readinessScore}
                  </div>
                </div>
              </div>

              {/* Prioritized Battle Plan */}
              <div className="space-y-2">
                <h3 className="font-hud text-xs tracking-wider text-[#00F0FF]">
                  PRIORITIZED BATTLE PLAN
                </h3>
                <div className="space-y-2">
                  {strategistData.battlePlan.map((item, idx) => (
                    <div
                      key={idx}
                      className="border border-[#00F0FF]/22 bg-[#040D18]/90 p-3 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-mono-hud">
                        <span
                          className={
                            item.priority === 'P1'
                              ? 'text-[#FFB800] font-bold'
                              : 'text-[#00F0FF]'
                          }
                        >
                          {item.priority} · {item.timeframe}
                        </span>
                        <span className="text-[#8FD4E6] truncate">{item.impact}</span>
                      </div>
                      <div className="text-sm font-semibold text-[#E6FAFF]">
                        {item.directive}
                      </div>
                      <p className="text-xs text-[#9CDCEB] leading-snug">{item.rationale}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Visual 2x2 SWOT Matrix */}
              <div className="space-y-2">
                <h3 className="font-hud text-xs tracking-wider text-[#00F0FF]">
                  TACTICAL SWOT MATRIX
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    {
                      title: 'STRENGTHS',
                      items: strategistData.swot.strengths,
                      tone: 'text-[#00F0FF] border-[#00F0FF]/30',
                    },
                    {
                      title: 'WEAKNESSES',
                      items: strategistData.swot.weaknesses,
                      tone: 'text-[#FFB800] border-[#FFB800]/30',
                    },
                    {
                      title: 'OPPORTUNITIES',
                      items: strategistData.swot.opportunities,
                      tone: 'text-[#62D2FF] border-[#0077FF]/35',
                    },
                    {
                      title: 'THREATS',
                      items: strategistData.swot.threats,
                      tone: 'text-[#FF6B81] border-[#FF3B5C]/35',
                    },
                  ].map((quad) => (
                    <div
                      key={quad.title}
                      className={`border ${quad.tone} bg-[#040B14] p-2.5 space-y-1.5`}
                    >
                      <div className="font-mono-hud text-[11px] font-bold tracking-wider">
                        {quad.title}
                      </div>
                      <ul className="space-y-1 text-xs text-[#D5F3FF]">
                        {quad.items.map((pt, i) => (
                          <li key={i} className="leading-snug">
                            · {pt}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>

              {/* Blind Spots */}
              <div className="space-y-2">
                <h3 className="font-hud text-xs tracking-wider text-[#FFB800]">
                  IDENTIFIED BLIND SPOTS
                </h3>
                <div className="space-y-2">
                  {strategistData.blindSpots.map((bs, idx) => (
                    <div
                      key={idx}
                      className="border border-[#FFB800]/30 bg-[#140F05]/75 p-2.5 space-y-1"
                    >
                      <div className="flex items-center justify-between text-[11px] font-mono-hud text-[#FFB800]">
                        <span>BLIND SPOT 0{idx + 1}</span>
                        <span>{bs.severity}</span>
                      </div>
                      <div className="text-xs font-semibold text-[#FFE8B3]">{bs.risk}</div>
                      <div className="text-xs text-[#9CDCEB]">Mitigation: {bs.mitigation}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <EmptyIntelState
              title="STRATEGIST STANDBY"
              description="Submit your goals, tasks, or strategic chaos in the workbench to synthesize a prioritized battle plan and SWOT matrix."
            />
          ))}

        {/* 2. WINGMAN OUTPUT */}
        {protocol === 'wingman' &&
          (wingmanData ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3 border-b border-[#00F0FF]/20 pb-3">
                <div>
                  <div className="font-mono-hud text-[11px] text-[#00F0FF]">
                    LEVERAGE: {wingmanData.leverageStatus}
                  </div>
                  <p className="text-sm text-[#E6FAFF] mt-1 leading-snug">
                    {wingmanData.situationRead}
                  </p>
                </div>
                <div className="shrink-0 text-right border border-[#00F0FF]/35 px-3 py-1.5 bg-[#040D18]">
                  <div className="font-mono-hud text-[10px] text-[#8FD4E6]">CLARITY</div>
                  <div className="font-mono-hud text-2xl font-bold text-[#00F0FF]">
                    {wingmanData.clarityIndex}
                  </div>
                </div>
              </div>

              {/* Silent Teleprompter Power Lines */}
              <div className="space-y-2">
                <h3 className="font-hud text-xs tracking-wider text-[#00F0FF]">
                  TELEPROMPTER POWER LINES
                </h3>
                {wingmanData.powerLines.map((pl, idx) => (
                  <div
                    key={idx}
                    className="border border-[#00F0FF]/45 bg-[#041423] p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono-hud text-[11px] text-[#FFB800]">
                        {pl.label}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText(pl.line)}
                        className="text-[#8FD4E6] hover:text-[#00F0FF] cursor-pointer"
                        title="Copy teleprompter line"
                      >
                        {copiedHex === pl.line ? (
                          <Check className="w-3.5 h-3.5 text-[#00F0FF]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                    <p className="text-sm font-semibold text-[#E6FAFF] leading-snug">
                      “{pl.line}”
                    </p>
                  </div>
                ))}
              </div>

              {/* Concise Talking Points */}
              <div className="space-y-1.5">
                <h3 className="font-hud text-xs tracking-wider text-[#00F0FF]">
                  KEY TALKING POINTS
                </h3>
                <ul className="space-y-1.5 text-xs text-[#D5F3FF] border border-[#00F0FF]/20 bg-[#040B14] p-3">
                  {wingmanData.talkingPoints.map((tp, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <Zap className="w-3.5 h-3.5 text-[#00F0FF] shrink-0 mt-0.5" />
                      <span>{tp}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Phrasing Upgrades */}
              <div className="space-y-2">
                <h3 className="font-hud text-xs tracking-wider text-[#00F0FF]">
                  PHRASING UPGRADES
                </h3>
                {wingmanData.phrasingUpgrades.map((up, idx) => (
                  <div
                    key={idx}
                    className="border border-[#00F0FF]/20 bg-[#040B14] p-2.5 space-y-1 text-xs"
                  >
                    <div className="text-[#FF7E93] line-through opacity-80">{up.weak}</div>
                    <div className="text-[#00F0FF] font-semibold">→ {up.upgraded}</div>
                    <div className="text-[#8FD4E6]">{up.why}</div>
                  </div>
                ))}
              </div>

              {/* Caution */}
              <div className="hud-panel-amber p-3 flex items-start gap-2.5 text-xs">
                <ShieldAlert className="w-4 h-4 text-[#FFB800] shrink-0 mt-0.5" />
                <div>
                  <div className="font-mono-hud text-[11px] text-[#FFB800]">TACTICAL CAUTION</div>
                  <p className="text-[#FFE8B3] mt-0.5">{wingmanData.tacticalCaution}</p>
                </div>
              </div>
            </div>
          ) : (
            <EmptyIntelState
              title="WINGMAN TELEPROMPTER READY"
              description="Speak via microphone or enter an interview question, pitch line, or negotiation pushback for real-time counter-arguments."
            />
          ))}

        {/* 3. VISUAL SCANNER OUTPUT */}
        {protocol === 'scanner' &&
          (scannerData ? (
            <div className="space-y-4">
              {/* Rating Header */}
              <div className="flex items-center justify-between gap-4 border-b border-[#00F0FF]/20 pb-3">
                <div className="min-w-0">
                  <div className="font-mono-hud text-[11px] text-[#00F0FF]">
                    TARGET: {scannerData.subjectType.toUpperCase()}
                  </div>
                  <p className="text-sm text-[#E6FAFF] mt-1 leading-snug">
                    {scannerData.verdict}
                  </p>
                </div>
                <div className="shrink-0 text-center border border-[#00F0FF]/45 px-3.5 py-2 bg-[#04101D]">
                  <div className="font-mono-hud text-[10px] text-[#8FD4E6]">RATING</div>
                  <div className="font-mono-hud text-3xl font-bold text-[#00F0FF] hud-glow-text">
                    {scannerData.overallRating}
                  </div>
                  <div className="font-mono-hud text-[10px] text-[#FFB800]">/ 100</div>
                </div>
              </div>

              {/* Sub-metrics */}
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: 'AESTHETICS', val: scannerData.subMetrics.aesthetics },
                  { label: 'EFFICIENCY', val: scannerData.subMetrics.efficiency },
                  { label: 'CLARITY', val: scannerData.subMetrics.clarity },
                ].map((m) => (
                  <div
                    key={m.label}
                    className="border border-[#00F0FF]/20 bg-[#040B14] p-2.5 text-center"
                  >
                    <div className="font-mono-hud text-[10px] text-[#8FD4E6]">{m.label}</div>
                    <div className="font-mono-hud text-lg font-bold text-[#E6FAFF] mt-0.5">
                      {m.val}
                    </div>
                  </div>
                ))}
              </div>

              {/* Extracted Color Hex Codes */}
              <div className="space-y-2">
                <h3 className="font-hud text-xs tracking-wider text-[#00F0FF]">
                  CHROMATIC HEX TELEMETRY
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  {scannerData.colorPalette.map((c, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => copyText(c.hex)}
                      className="flex items-center gap-2.5 border border-[#00F0FF]/22 hover:border-[#00F0FF] bg-[#040B14] p-2 text-left transition-colors cursor-pointer"
                    >
                      <span
                        className="w-7 h-7 shrink-0 border border-white/25"
                        style={{ backgroundColor: c.hex }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1 font-mono-hud text-xs text-[#E6FAFF]">
                          <span>{c.hex.toUpperCase()}</span>
                          {copiedHex === c.hex && (
                            <span className="text-[10px] text-[#00F0FF]">COPIED</span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#8FD4E6] truncate">{c.role}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Precision Upgrades */}
              <div className="space-y-2">
                <h3 className="font-hud text-xs tracking-wider text-[#00F0FF]">
                  PRECISION UPGRADE DIRECTIVES
                </h3>
                {scannerData.upgrades.map((up, idx) => (
                  <div
                    key={idx}
                    className="border border-[#00F0FF]/22 bg-[#040D18] p-2.5 space-y-1"
                  >
                    <div className="flex items-center justify-between font-mono-hud text-[11px]">
                      <span
                        className={
                          up.priority === 'HIGH' ? 'text-[#FFB800]' : 'text-[#00F0FF]'
                        }
                      >
                        {up.priority} · {up.target}
                      </span>
                      <span className="text-[#8FD4E6] truncate">{up.expectedGain}</span>
                    </div>
                    <p className="text-xs text-[#E6FAFF] leading-snug">{up.directive}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <EmptyIntelState
              title="OPTICAL SENSOR ARMED"
              description="Upload or drop an image in the Visual Scanner to receive an Aesthetic & Efficiency Rating (0–100), extracted hex codes, and targeted upgrades."
            />
          ))}

        {/* 4. SANDBOX OUTPUT */}
        {protocol === 'sandbox' &&
          (sandboxQuest || sandboxVerify ? (
            <div className="space-y-4">
              {sandboxQuest && (
                <div className="border border-[#00F0FF]/35 bg-[#040D18] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 border-b border-[#00F0FF]/20 pb-2">
                    <span className="font-hud text-xs tracking-wider text-[#00F0FF] truncate">
                      {sandboxQuest.questId} · {sandboxQuest.title}
                    </span>
                    <span className="font-mono-hud text-[10px] text-[#FFB800] shrink-0">
                      {sandboxQuest.difficulty.toUpperCase()}
                    </span>
                  </div>
                  <p className="text-sm text-[#E6FAFF] leading-relaxed">
                    {sandboxQuest.briefing}
                  </p>
                  <div className="space-y-1">
                    <div className="font-mono-hud text-[11px] text-[#8FD4E6]">CONSTRAINTS:</div>
                    <ul className="space-y-1 text-xs text-[#9CDCEB]">
                      {sandboxQuest.constraints.map((c, idx) => (
                        <li key={idx}>· {c}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setShowHint((h) => !h)}
                      className="inline-flex items-center gap-1.5 text-xs font-mono-hud text-[#FFB800] hover:underline cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      {showHint ? 'HIDE TACTICAL HINT' : 'REVEAL TACTICAL HINT'}
                    </button>
                    {showHint && (
                      <p className="mt-1.5 text-xs text-[#FFE8B3] border border-[#FFB800]/25 bg-[#140F05]/70 p-2">
                        {sandboxQuest.hint}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {sandboxVerify && (
                <div
                  className={`border p-3.5 space-y-2.5 ${
                    sandboxVerify.passed
                      ? 'border-[#00F0FF]/55 bg-[#041824]'
                      : 'border-[#FFB800]/55 bg-[#181005]'
                  }`}
                >
                  <div className="flex items-center justify-between border-b border-white/10 pb-2">
                    <span
                      className={`font-hud text-xs tracking-wider ${
                        sandboxVerify.passed ? 'text-[#00F0FF]' : 'text-[#FFB800]'
                      }`}
                    >
                      AUDIT VERDICT: {sandboxVerify.verdict}
                    </span>
                    <span className="font-mono-hud text-sm font-bold text-[#E6FAFF]">
                      SCORE {sandboxVerify.score}/100
                    </span>
                  </div>
                  <p className="text-sm text-[#E6FAFF] leading-snug">{sandboxVerify.analysis}</p>
                  <div className="font-mono-hud text-xs text-[#00F0FF]">
                    COMPLEXITY: {sandboxVerify.complexity}
                  </div>
                  {sandboxVerify.edgeCases.length > 0 && (
                    <div className="space-y-1">
                      <div className="font-mono-hud text-[11px] text-[#8FD4E6]">
                        EDGE CASES AUDITED:
                      </div>
                      <ul className="space-y-1 text-xs text-[#D5F3FF]">
                        {sandboxVerify.edgeCases.map((ec, i) => (
                          <li key={i}>· {ec}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <div className="text-xs text-[#FFB800]">
                    Optimization: {sandboxVerify.optimizationDirective}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <EmptyIntelState
              title="SANDBOX TERMINAL IDLE"
              description="Click GENERATE QUEST in the Sandbox workbench to receive an adaptive coding, cryptography, or debugging challenge."
            />
          ))}

        {/* 5. GEO-RECON (GOOGLE MAPS AGENT) OUTPUT */}
        {protocol === 'recon' &&
          (reconAgent || reconPlaces.length > 0 || reconRoute ? (
            <div className="space-y-4">
              {/* Route Summary & Turn-by-Turn Directions */}
              {reconRoute && (
                <div className="border border-[#00F0FF]/40 bg-[#041220] p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2 border-b border-[#00F0FF]/20 pb-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Navigation className="w-4 h-4 text-[#00F0FF] shrink-0" />
                      <span className="font-hud text-xs tracking-wider text-[#00F0FF] truncate">
                        ROUTE TELEMETRY · {reconRoute.travelMode}
                      </span>
                    </div>
                    <div className="font-mono-hud text-xs text-[#FFB800] shrink-0">
                      {(reconRoute.distanceMeters / 1000).toFixed(2)} KM ·{' '}
                      {Math.max(1, Math.round(reconRoute.durationMillis / 60000))} MIN
                    </div>
                  </div>

                  <div className="text-xs text-[#9CDCEB] space-y-0.5">
                    <div className="truncate">
                      <span className="font-mono-hud text-[#00F0FF]">FROM:</span>{' '}
                      {reconRoute.originLabel}
                    </div>
                    <div className="truncate">
                      <span className="font-mono-hud text-[#FFB800]">TO:</span>{' '}
                      {reconRoute.destinationLabel}
                    </div>
                  </div>

                  {reconRoute.steps.length > 0 && (
                    <div className="space-y-1.5 max-h-52 overflow-y-auto hud-scroll pr-1">
                      <div className="font-mono-hud text-[11px] text-[#8FD4E6]">
                        TURN-BY-TURN MANEUVERS ({reconRoute.steps.length}):
                      </div>
                      {reconRoute.steps.map((step, idx) => (
                        <div
                          key={idx}
                          className="border border-[#00F0FF]/18 bg-[#030A13] p-2 text-xs space-y-0.5"
                        >
                          <div className="flex items-center justify-between gap-2 font-mono-hud text-[10px] text-[#00F0FF]">
                            <span>
                              STEP {String(idx + 1).padStart(2, '0')} · {step.maneuver}
                            </span>
                            <span className="text-[#8FD4E6]">
                              {step.distanceText} · {step.durationText}
                            </span>
                          </div>
                          <div className="text-[#E6FAFF] leading-snug">{step.instructions}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Detected Places List */}
              {reconPlaces.length > 0 && (
                <div className="space-y-2">
                  <h3 className="font-hud text-xs tracking-wider text-[#00F0FF]">
                    DETECTED PLACES ({reconPlaces.length})
                  </h3>
                  <div className="space-y-2">
                    {reconPlaces.map((place) => {
                      const active = selectedPlaceId === place.id;
                      return (
                        <div
                          key={place.id}
                          onClick={() => onSelectPlace(place.id)}
                          className={`border p-2.5 space-y-1 transition-colors cursor-pointer ${
                            active
                              ? 'border-[#FFB800] bg-[#140F05]/65'
                              : 'border-[#00F0FF]/22 bg-[#040D18] hover:border-[#00F0FF]/55'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#E6FAFF] truncate">
                              <MapPin className="w-3.5 h-3.5 text-[#00F0FF] shrink-0" />
                              <span className="truncate">{place.name}</span>
                            </span>
                            {typeof place.rating === 'number' && (
                              <span className="font-mono-hud text-xs text-[#FFB800] shrink-0">
                                ★ {place.rating.toFixed(1)}
                                {place.userRatingCount ? ` (${place.userRatingCount})` : ''}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[#9CDCEB] leading-snug">
                            {place.address}
                          </div>
                          <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px] font-mono-hud">
                            <span className="text-[#8FD4E6]">
                              {place.businessStatus || 'VERIFIED'}
                            </span>
                            {place.googleMapsUri && (
                              <a
                                href={place.googleMapsUri}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex items-center gap-1 text-[#00F0FF] hover:underline"
                              >
                                OPEN MAPS
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Gemini Maps Grounding Agent Briefing + Verified Sources */}
              {reconAgent && (
                <div className="border border-[#00F0FF]/28 bg-[#040B14] p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2 border-b border-[#00F0FF]/20 pb-2">
                    <span className="font-hud text-xs tracking-wider text-[#00F0FF]">
                      J.A.R.V.I.S. MAPS AGENT BRIEF
                    </span>
                    <span className="font-mono-hud text-[10px] text-[#FFB800] truncate max-w-[180px]">
                      {reconAgent.query}
                    </span>
                  </div>

                  <div className="text-xs sm:text-sm text-[#DFF7FF] whitespace-pre-wrap leading-relaxed font-ui">
                    {reconAgent.summaryMarkdown}
                  </div>

                  {reconAgent.groundingLinks.length > 0 && (
                    <div className="border-t border-[#00F0FF]/20 pt-2.5 space-y-1.5">
                      <div className="font-mono-hud text-[11px] text-[#00F0FF]">
                        VERIFIED GOOGLE MAPS SOURCES ({reconAgent.groundingLinks.length})
                      </div>
                      <div className="space-y-1.5">
                        {reconAgent.groundingLinks.map((link, idx) => (
                          <div
                            key={idx}
                            className="border border-[#00F0FF]/18 bg-[#030810] px-2.5 py-2 space-y-1"
                          >
                            <a
                              href={link.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00F0FF] hover:underline"
                            >
                              <span>{link.title}</span>
                              <ExternalLink className="w-3 h-3 shrink-0" />
                            </a>
                            {link.reviewSnippets &&
                              link.reviewSnippets.map((snip, sIdx) => (
                                <p
                                  key={sIdx}
                                  className="text-[11px] text-[#9CDCEB] italic leading-snug"
                                >
                                  “{snip}”
                                </p>
                              ))}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <EmptyIntelState
              title="GEO-RECON SENSOR ONLINE"
              description="Search real-time places or compute turn-by-turn routes in the Geo-Recon workbench to inspect Google Maps intelligence and live pins."
            />
          ))}

        {/* Recent Mission Log */}
        {intelHistory.length > 0 && (
          <div className="border-t border-[#00F0FF]/20 pt-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono-hud text-[11px] text-[#8FD4E6]">
                SESSION INTEL ARCHIVE ({intelHistory.length})
              </span>
              <button
                type="button"
                onClick={onClearHistory}
                className="font-mono-hud text-[11px] text-[#FFB800] hover:underline cursor-pointer"
              >
                PURGE LOG
              </button>
            </div>
            <div className="space-y-1.5">
              {intelHistory.slice(0, 5).map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-start justify-between gap-2 text-xs border border-[#00F0FF]/15 bg-[#030810] px-2.5 py-1.5"
                >
                  <div className="min-w-0">
                    <span className="font-mono-hud text-[10px] text-[#00F0FF] mr-2">
                      [{entry.protocol.toUpperCase()}]
                    </span>
                    <span className="text-[#E6FAFF] truncate">{entry.title}</span>
                  </div>
                  <span className="font-mono-hud text-[10px] text-[#8FD4E6] shrink-0">
                    {entry.timestamp}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function EmptyIntelState({ title, description }: { title: string; description: string }) {
  return (
    <div className="border border-[#00F0FF]/20 bg-[#040B14]/70 p-6 text-center space-y-2">
      <div className="font-hud text-xs tracking-[0.18em] text-[#00F0FF]">{title}</div>
      <p className="text-sm text-[#8FD4E6] max-w-sm mx-auto leading-relaxed">{description}</p>
    </div>
  );
}
