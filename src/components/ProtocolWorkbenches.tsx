import { useRef, useState } from 'react';
import type { ChangeEvent, DragEvent } from 'react';
import {
  CheckCircle2,
  Cpu,
  ImagePlus,
  Play,
  RefreshCw,
  Send,
  Sparkles,
  Upload,
} from 'lucide-react';
import type { ProtocolMode, SandboxQuest } from '../types/jarvis';

interface ProtocolWorkbenchesProps {
  protocol: ProtocolMode;
  isProcessing: boolean;
  onUserTyping: () => void;
  // Strategist
  onRunStrategist: (input: string, focusArea: string) => void;
  // Wingman
  onRunWingman: (transcript: string, scenario: string) => void;
  // Scanner
  scannerPreview: string | null;
  onImageSelected: (dataUrl: string, mimeType: string) => void;
  onRunScanner: (focusPrompt: string) => void;
  // Sandbox
  activeQuest: SandboxQuest | null;
  sandboxCode: string;
  onSandboxCodeChange: (code: string) => void;
  onGenerateQuest: (domain: string, difficulty: string) => void;
  onVerifySandbox: () => void;
}

const STRATEGIST_SAMPLES = [
  'Need to launch my AI SaaS MVP in 3 weeks while working a full-time engineering job, finish pitch deck for 2 angel investors, stop procrastinating on cold outreach, and hire a freelance designer.',
  'Preparing for a Staff Engineer promotion packet next quarter: need high-visibility architecture RFC, mentor two junior devs, reduce API p99 latency by 40%, and avoid burnout.',
];

const WINGMAN_SCENARIOS = [
  'Executive Pitch',
  'Technical Interview',
  'Deal Negotiation',
  'Crucial Conversation',
];

const SANDBOX_DOMAINS = [
  'Algorithms & Logic',
  'Cryptography',
  'Systems Debugging',
  'SQL & Data Logic',
];

const SANDBOX_DIFFICULTIES = ['Recruit', 'Operative', 'Stark-Level'];

export default function ProtocolWorkbenches({
  protocol,
  isProcessing,
  onUserTyping,
  onRunStrategist,
  onRunWingman,
  scannerPreview,
  onImageSelected,
  onRunScanner,
  activeQuest,
  sandboxCode,
  onSandboxCodeChange,
  onGenerateQuest,
  onVerifySandbox,
}: ProtocolWorkbenchesProps) {
  const [focusArea, setFocusArea] = useState('Career & Operations');
  const [strategistInput, setStrategistInput] = useState('');

  const [wingmanScenario, setWingmanScenario] = useState(WINGMAN_SCENARIOS[0]);
  const [wingmanInput, setWingmanInput] = useState('');

  const [scannerPrompt, setScannerPrompt] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [sandboxDomain, setSandboxDomain] = useState(SANDBOX_DOMAINS[0]);
  const [sandboxDifficulty, setSandboxDifficulty] = useState(SANDBOX_DIFFICULTIES[1]);

  const handleFile = (file: File) => {
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImageSelected(reader.result, file.type);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  if (protocol === 'strategist') {
    return (
      <div className="hud-panel hud-brackets p-4 flex flex-col gap-3 flex-1 min-h-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#00F0FF]/20 pb-2.5">
          <div>
            <h2 className="font-hud text-sm tracking-wider text-[#E6FAFF]">
              STRATEGIST WORKBENCH
            </h2>
            <p className="text-xs text-[#8FD4E6]">
              Input raw goals, chaotic tasks, or strategic dilemmas for battle-plan synthesis.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              const next =
                strategistInput === STRATEGIST_SAMPLES[0]
                  ? STRATEGIST_SAMPLES[1]
                  : STRATEGIST_SAMPLES[0];
              setStrategistInput(next);
              onUserTyping();
            }}
            className="px-3 py-1.5 text-xs font-mono-hud border border-[#00F0FF]/35 hover:border-[#00F0FF] text-[#00F0FF] bg-[#00F0FF]/8 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            LOAD BRIEFING SAMPLE
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono-hud text-[11px] text-[#8FD4E6]">SECTOR:</span>
          {['Career & Operations', 'Product Launch', 'Executive Growth', 'Capital Strategy'].map(
            (sector) => (
              <button
                key={sector}
                type="button"
                onClick={() => setFocusArea(sector)}
                className={`px-2.5 py-1 text-xs font-ui border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  focusArea === sector
                    ? 'border-[#00F0FF] bg-[#00F0FF]/15 text-[#E6FAFF]'
                    : 'border-[#00F0FF]/20 text-[#8FD4E6] hover:border-[#00F0FF]/50'
                }`}
              >
                {sector}
              </button>
            )
          )}
        </div>

        <textarea
          value={strategistInput}
          onChange={(e) => {
            setStrategistInput(e.target.value);
            onUserTyping();
          }}
          placeholder="Dump your unorganized goals, competing deadlines, or strategic bottlenecks here, Sir..."
          className="w-full flex-1 min-h-[130px] bg-[#040B14] border border-[#00F0FF]/25 focus:border-[#00F0FF] focus:outline-none p-3 text-sm text-[#E6FAFF] placeholder-[#8FD4E6]/45 font-ui resize-none hud-scroll"
        />

        <div className="flex items-center justify-between gap-3">
          <span className="font-mono-hud text-[11px] text-[#8FD4E6]">
            {strategistInput.trim().length} CHARS · SWOT + PRIORITY MATRIX
          </span>
          <button
            type="button"
            disabled={isProcessing || !strategistInput.trim()}
            onClick={() => onRunStrategist(strategistInput, focusArea)}
            className="inline-flex items-center gap-2 px-5 py-2 bg-[#00F0FF]/15 hover:bg-[#00F0FF]/28 disabled:opacity-40 border border-[#00F0FF] text-[#E6FAFF] font-hud text-xs tracking-wider uppercase transition-all cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
          >
            <Cpu className="w-3.5 h-3.5 text-[#00F0FF]" />
            {isProcessing ? 'SYNTHESIZING...' : 'GENERATE BATTLE PLAN'}
          </button>
        </div>
      </div>
    );
  }

  if (protocol === 'wingman') {
    return (
      <div className="hud-panel hud-brackets p-4 flex flex-col gap-3 flex-1 min-h-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#00F0FF]/20 pb-2.5">
          <div>
            <h2 className="font-hud text-sm tracking-wider text-[#E6FAFF]">
              WINGMAN TELEPROMPTER
            </h2>
            <p className="text-xs text-[#8FD4E6]">
              Paste an objection, interview question, or pitch line—or speak via the bottom mic.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setWingmanInput(
                'Investor: "Your valuation feels steep for pre-revenue, and why wouldn\'t a giant tech incumbent just copy this feature in six months?"'
              );
              onUserTyping();
            }}
            className="px-3 py-1.5 text-xs font-mono-hud border border-[#FFB800]/45 hover:border-[#FFB800] text-[#FFB800] bg-[#FFB800]/8 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            TEST OBJECTION
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono-hud text-[11px] text-[#8FD4E6]">CONTEXT:</span>
          {WINGMAN_SCENARIOS.map((sc) => (
            <button
              key={sc}
              type="button"
              onClick={() => setWingmanScenario(sc)}
              className={`px-2.5 py-1 text-xs font-ui border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                wingmanScenario === sc
                  ? 'border-[#00F0FF] bg-[#00F0FF]/15 text-[#E6FAFF]'
                  : 'border-[#00F0FF]/20 text-[#8FD4E6] hover:border-[#00F0FF]/50'
              }`}
            >
              {sc}
            </button>
          ))}
        </div>

        <textarea
          value={wingmanInput}
          onChange={(e) => {
            setWingmanInput(e.target.value);
            onUserTyping();
          }}
          placeholder="Enter what the counterpart just asked, or draft your pitch line for instant upgrade..."
          className="w-full flex-1 min-h-[130px] bg-[#040B14] border border-[#00F0FF]/25 focus:border-[#00F0FF] focus:outline-none p-3 text-sm text-[#E6FAFF] placeholder-[#8FD4E6]/45 font-ui resize-none hud-scroll"
        />

        <div className="flex items-center justify-between gap-3">
          <span className="font-mono-hud text-[11px] text-[#8FD4E6]">
            SILENT HUD COUNTER-PROMPTS · LOW LATENCY
          </span>
          <button
            type="button"
            disabled={isProcessing || !wingmanInput.trim()}
            onClick={() => onRunWingman(wingmanInput, wingmanScenario)}
            className="inline-flex items-center gap-2 px-5 py-2 bg-[#00F0FF]/15 hover:bg-[#00F0FF]/28 disabled:opacity-40 border border-[#00F0FF] text-[#E6FAFF] font-hud text-xs tracking-wider uppercase transition-all cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
          >
            <Send className="w-3.5 h-3.5 text-[#00F0FF]" />
            {isProcessing ? 'ANALYZING...' : 'COACH RESPONSE'}
          </button>
        </div>
      </div>
    );
  }

  if (protocol === 'scanner') {
    return (
      <div className="hud-panel hud-brackets p-4 flex flex-col gap-3 flex-1 min-h-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#00F0FF]/20 pb-2.5">
          <div>
            <h2 className="font-hud text-sm tracking-wider text-[#E6FAFF]">
              OPTICAL VISUAL SCANNER
            </h2>
            <p className="text-xs text-[#8FD4E6]">
              Drop a desk setup, UI screenshot, outfit, or document for forensic aesthetic & efficiency scoring.
            </p>
          </div>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono-hud border border-[#00F0FF]/45 hover:border-[#00F0FF] text-[#00F0FF] bg-[#00F0FF]/10 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5" />
            UPLOAD IMAGE
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        {/* Dropzone + Scanning Laser Overlay */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => !scannerPreview && fileInputRef.current?.click()}
          className={`relative flex-1 min-h-[160px] border transition-colors overflow-hidden flex items-center justify-center ${
            isDragging
              ? 'border-[#00F0FF] bg-[#00F0FF]/12'
              : 'border-[#00F0FF]/30 bg-[#040B14]'
          } ${!scannerPreview ? 'cursor-pointer hover:border-[#00F0FF]/65' : ''}`}
        >
          {scannerPreview ? (
            <>
              <img
                src={scannerPreview}
                alt="Visual scanner target"
                referrerPolicy="no-referrer"
                className="w-full h-full max-h-[210px] object-contain"
              />
              {/* Tactical reticle corners */}
              <div className="pointer-events-none absolute inset-3 border border-[#00F0FF]/25">
                <div className="absolute -top-0.5 -left-0.5 w-3 h-3 border-t-2 border-l-2 border-[#00F0FF]" />
                <div className="absolute -top-0.5 -right-0.5 w-3 h-3 border-t-2 border-r-2 border-[#00F0FF]" />
                <div className="absolute -bottom-0.5 -left-0.5 w-3 h-3 border-b-2 border-l-2 border-[#00F0FF]" />
                <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 border-b-2 border-r-2 border-[#00F0FF]" />
              </div>
              {/* Animated laser sweep during scan */}
              {isProcessing && (
                <div className="pointer-events-none absolute inset-0 overflow-hidden bg-[#00F0FF]/5">
                  <div className="h-full w-full relative">
                    <div className="animate-scanner-beam w-full h-0.5 bg-[#00F0FF] shadow-[0_0_16px_4px_rgba(0,240,255,0.75)]" />
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="flex flex-col items-center text-center p-6">
              <ImagePlus className="w-8 h-8 text-[#00F0FF]/70 mb-2" />
              <p className="font-hud text-xs tracking-wider text-[#E6FAFF]">
                DRAG & DROP TARGET IMAGE OR CLICK TO BROWSE
              </p>
              <p className="font-mono-hud text-[11px] text-[#8FD4E6]/75 mt-1">
                SUPPORTS PNG · JPG · WEBP · DESK SETUPS · UI · APPAREL
              </p>
            </div>
          )}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <input
            type="text"
            value={scannerPrompt}
            onChange={(e) => {
              setScannerPrompt(e.target.value);
              onUserTyping();
            }}
            placeholder="Optional scan directive (e.g., Audit cable management & color balance)..."
            className="flex-1 bg-[#040B14] border border-[#00F0FF]/25 focus:border-[#00F0FF] focus:outline-none px-3 py-2 text-xs text-[#E6FAFF] placeholder-[#8FD4E6]/45 font-ui"
          />
          <button
            type="button"
            disabled={isProcessing || !scannerPreview}
            onClick={() => onRunScanner(scannerPrompt)}
            className="inline-flex items-center justify-center gap-2 px-5 py-2 bg-[#00F0FF]/15 hover:bg-[#00F0FF]/28 disabled:opacity-40 border border-[#00F0FF] text-[#E6FAFF] font-hud text-xs tracking-wider uppercase transition-all cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#00F0FF]" />
            {isProcessing ? 'SCANNING...' : 'RUN OPTICAL SCAN'}
          </button>
        </div>
      </div>
    );
  }

  // SANDBOX PROTOCOL
  return (
    <div className="hud-panel hud-brackets p-4 flex flex-col gap-3 flex-1 min-h-0">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#00F0FF]/20 pb-2.5">
        <div>
          <h2 className="font-hud text-sm tracking-wider text-[#E6FAFF]">
            SANDBOX LOGIC TERMINAL
          </h2>
          <p className="text-xs text-[#8FD4E6]">
            Generate adaptive coding, cipher, or debugging quests and verify solutions in real time.
          </p>
        </div>
        <button
          type="button"
          disabled={isProcessing}
          onClick={() => onGenerateQuest(sandboxDomain, sandboxDifficulty)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono-hud border border-[#FFB800]/55 hover:border-[#FFB800] text-[#FFB800] bg-[#FFB800]/10 transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isProcessing ? 'animate-spin' : ''}`} />
          {activeQuest ? 'NEW QUEST' : 'GENERATE QUEST'}
        </button>
      </div>

      {/* Selectors */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {SANDBOX_DOMAINS.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setSandboxDomain(d)}
              className={`px-2 py-1 text-[11px] font-mono-hud border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                sandboxDomain === d
                  ? 'border-[#00F0FF] bg-[#00F0FF]/15 text-[#E6FAFF]'
                  : 'border-[#00F0FF]/20 text-[#8FD4E6] hover:border-[#00F0FF]/45'
              }`}
            >
              {d}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          {SANDBOX_DIFFICULTIES.map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setSandboxDifficulty(lvl)}
              className={`px-2 py-1 text-[11px] font-mono-hud border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                sandboxDifficulty === lvl
                  ? 'border-[#FFB800] bg-[#FFB800]/15 text-[#FFB800]'
                  : 'border-[#00F0FF]/20 text-[#8FD4E6] hover:border-[#00F0FF]/45'
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>
      </div>

      {/* Code / Answer Editor */}
      <textarea
        value={sandboxCode}
        onChange={(e) => {
          onSandboxCodeChange(e.target.value);
          onUserTyping();
        }}
        placeholder={
          activeQuest
            ? 'Write your code, patch, or decrypted answer here, Sir...'
            : 'Click GENERATE QUEST above to initialize an adaptive challenge, or paste code directly for audit...'
        }
        spellCheck={false}
        className="w-full flex-1 min-h-[130px] bg-[#02060A] border border-[#00F0FF]/30 focus:border-[#00F0FF] focus:outline-none p-3 text-xs sm:text-sm text-[#00F0FF] placeholder-[#8FD4E6]/40 font-mono-hud resize-none hud-scroll"
      />

      <div className="flex items-center justify-between gap-3">
        <span className="font-mono-hud text-[11px] text-[#8FD4E6] truncate">
          {activeQuest ? `ACTIVE: ${activeQuest.questId} · ${activeQuest.title}` : 'NO ACTIVE QUEST'}
        </span>
        <button
          type="button"
          disabled={isProcessing || !sandboxCode.trim()}
          onClick={onVerifySandbox}
          className="inline-flex items-center gap-2 px-5 py-2 bg-[#00F0FF]/15 hover:bg-[#00F0FF]/28 disabled:opacity-40 border border-[#00F0FF] text-[#E6FAFF] font-hud text-xs tracking-wider uppercase transition-all cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
        >
          {activeQuest ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-[#00F0FF]" />
          ) : (
            <Play className="w-3.5 h-3.5 text-[#00F0FF]" />
          )}
          {isProcessing ? 'VERIFYING...' : 'VERIFY SOLUTION'}
        </button>
      </div>
    </div>
  );
}
