import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  MapPin,
  Radio,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { LiveConnectionStatus } from '../hooks/useJarvisLive';
import type { ConversationMessage, JarvisTimerItem } from '../types/jarvis';
import HolographicCore from './HolographicCore';
import type { CoreActivityState } from './HolographicCore';

interface CommandViewProps {
  coreState: CoreActivityState;
  audioLevel: number;
  statusCaption: string;
  liveStatus: LiveConnectionStatus;
  voiceEnabled: boolean;
  isProcessing: boolean;
  errorMsg: string | null;
  messages: ConversationMessage[];
  liveCommsFeed: { user: string; jarvis: string } | null;
  activeTimers?: JarvisTimerItem[];
  onToggleLive: () => void;
  onToggleVoice: () => void;
  onQuickPrompt: (prompt: string) => void;
  onOpenMaps: () => void;
  onClearChat: () => void;
}

const STARTER_PROMPTS = [
  'Locate Poona College in maps',
  'Check my device specs and battery',
  'Set a 2 minute timer for focus',
  'Explain black holes simply',
];

export default function CommandView({
  coreState,
  audioLevel,
  statusCaption,
  liveStatus,
  voiceEnabled,
  isProcessing,
  errorMsg,
  messages,
  liveCommsFeed,
  activeTimers = [],
  onToggleLive,
  onToggleVoice,
  onQuickPrompt,
  onOpenMaps,
  onClearChat,
}: CommandViewProps) {
  const [now, setNow] = useState(() => new Date());
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const feedEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, liveCommsFeed, isProcessing]);

  const copyAnswer = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Ignore clipboard issues
    }
  };

  const liveActive = liveStatus === 'connected';
  const liveConnecting = liveStatus === 'connecting';

  const timeFormatted = now.toLocaleTimeString('en-GB', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 min-h-0">
      {/* Left Focal Column: Holographic Core + Simple Voice Controls */}
      <div className="w-full lg:w-[340px] xl:w-[360px] shrink-0 flex flex-col gap-3">
        <HolographicCore
          state={coreState}
          protocol="strategist"
          modeLabel="NEURAL CORE"
          audioLevel={audioLevel}
          statusCaption={statusCaption}
        />

        <div className="hud-panel hud-brackets p-4 space-y-3">
          <div className="flex items-center justify-between text-xs font-mono-hud text-[#8FD4E6]">
            <span>{timeFormatted}</span>
            <button
              type="button"
              onClick={onToggleVoice}
              className="inline-flex items-center gap-1.5 text-[#E6FAFF] hover:text-[#00F0FF] cursor-pointer whitespace-nowrap shrink-0"
            >
              {voiceEnabled ? (
                <>
                  <Volume2 className="w-3.5 h-3.5 text-[#00F0FF]" />
                  <span>Voice On</span>
                </>
              ) : (
                <>
                  <VolumeX className="w-3.5 h-3.5 text-[#FFB800]" />
                  <span>Muted</span>
                </>
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleLive}
            disabled={liveConnecting}
            className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 border font-hud text-xs tracking-wider transition-all cursor-pointer disabled:opacity-60 whitespace-nowrap ${
              liveActive
                ? 'border-[#FFB800] bg-[#FFB800]/20 text-[#FFB800] shadow-[0_0_18px_rgba(255,184,0,0.3)]'
                : liveConnecting
                  ? 'border-[#00F0FF] bg-[#00F0FF]/20 text-[#E6FAFF]'
                  : 'border-[#00F0FF] bg-[#00F0FF]/14 hover:bg-[#00F0FF]/24 text-[#E6FAFF]'
            }`}
          >
            <Radio className={`w-4 h-4 ${liveActive ? 'animate-pulse' : ''}`} />
            {liveActive
              ? 'End Live Voice'
              : liveConnecting
                ? 'Connecting Voice...'
                : 'Start Live Voice'}
          </button>

          <p className="text-xs text-[#8FD4E6] leading-relaxed">
            Talk naturally or type below. Ask any question or command Maps, Tools, Local Files, Camera/Screen Vision, Timers, or Device Controls.
          </p>

          {activeTimers.length > 0 && (
            <div className="border-t border-[#00F0FF]/20 pt-2.5 space-y-1.5">
              {activeTimers.slice(0, 3).map((t) => {
                const mins = Math.floor(t.remainingSeconds / 60);
                const secs = t.remainingSeconds % 60;
                return (
                  <div
                    key={t.id}
                    className="flex items-center justify-between text-xs font-mono-hud text-[#FFB800]"
                  >
                    <span className="truncate">{t.label}</span>
                    <span>
                      {t.completed
                        ? 'DONE'
                        : `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Right Main Stage: Simple High-Tech Q&A & Command Stream */}
      <section className="flex-1 min-w-0 hud-panel hud-brackets flex flex-col min-h-[420px] lg:max-h-[calc(100vh-176px)]">
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[#00F0FF]/20">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-4 h-4 text-[#00F0FF] shrink-0" />
            <h2 className="font-hud text-xs sm:text-sm tracking-[0.14em] text-[#E6FAFF] truncate">
              Command & Answer Feed
            </h2>
          </div>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={onClearChat}
              className="inline-flex items-center gap-1.5 text-xs font-mono-hud text-[#8FD4E6] hover:text-[#FFB800] cursor-pointer whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto hud-scroll p-4 space-y-4">
          {errorMsg && (
            <div className="hud-panel-amber p-3 text-xs sm:text-sm text-[#FFD77A]">
              {errorMsg}
            </div>
          )}

          {messages.length === 0 && !liveCommsFeed ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-8 px-4 space-y-5">
              <div className="space-y-2 max-w-lg">
                <div className="font-hud text-base sm:text-lg tracking-[0.12em] text-[#E6FAFF] hud-glow-text">
                  At your service, Sir.
                </div>
                <p className="text-sm text-[#9CDCEB] leading-relaxed">
                  Ask me any question—from science, coding, and live news to locating places on Google Maps or organizing your next mission.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full max-w-xl">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => onQuickPrompt(prompt)}
                    className="text-left px-3.5 py-2.5 border border-[#00F0FF]/25 hover:border-[#00F0FF] bg-[#040D18]/90 hover:bg-[#00F0FF]/10 text-xs sm:text-sm text-[#DFF7FF] transition-colors cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-3.5">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`border p-3.5 space-y-2 ${
                    msg.role === 'user'
                      ? 'border-[#0077FF]/35 bg-[#061221]/80 ml-auto max-w-[85%]'
                      : 'border-[#00F0FF]/28 bg-[#040B14]/95 mr-auto max-w-full'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono-hud text-[#8FD4E6]">
                    <span>
                      {msg.role === 'user' ? 'You' : msg.title || 'J.A.R.V.I.S.'} · {msg.timestamp}
                    </span>
                    {msg.role === 'assistant' && (
                      <button
                        type="button"
                        onClick={() => copyAnswer(msg.id, msg.text)}
                        className="inline-flex items-center gap-1 text-[#8FD4E6] hover:text-[#00F0FF] cursor-pointer"
                        title="Copy response"
                      >
                        {copiedId === msg.id ? (
                          <Check className="w-3.5 h-3.5 text-[#00F0FF]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>

                  <div className="text-sm text-[#E6FAFF] whitespace-pre-wrap leading-relaxed font-ui">
                    {msg.text}
                  </div>

                  {(msg.actionNote || msg.externalUrl) && (
                    <div className="pt-1 flex flex-wrap gap-2">
                      {msg.actionNote && (
                        <button
                          type="button"
                          onClick={onOpenMaps}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#00F0FF]/45 bg-[#00F0FF]/10 hover:bg-[#00F0FF]/20 text-xs font-mono-hud text-[#00F0FF] cursor-pointer whitespace-nowrap"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          {msg.actionNote}
                        </button>
                      )}
                      {msg.externalUrl && (
                        <a
                          href={msg.externalUrl.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#FFB800]/55 bg-[#FFB800]/12 hover:bg-[#FFB800]/22 text-xs font-mono-hud text-[#FFB800] whitespace-nowrap"
                        >
                          <span>{msg.externalUrl.label}</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  )}

                  {msg.webSources && msg.webSources.length > 0 && (
                    <div className="pt-2 border-t border-[#00F0FF]/15 flex flex-wrap gap-3">
                      {msg.webSources.slice(0, 4).map((src, idx) => (
                        <a
                          key={idx}
                          href={src.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-[#00F0FF] hover:underline"
                        >
                          <span className="truncate max-w-[200px]">{src.title}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              ))}

              {liveCommsFeed && (liveCommsFeed.user || liveCommsFeed.jarvis) && (
                <div className="border border-[#FFB800]/45 bg-[#120E04]/80 p-3.5 space-y-1.5">
                  <div className="font-mono-hud text-[11px] text-[#FFB800]">
                    Live Voice Conversation
                  </div>
                  {liveCommsFeed.user && (
                    <p className="text-sm text-[#E6FAFF]">
                      <span className="font-mono-hud text-[#FFB800] mr-2">You:</span>
                      {liveCommsFeed.user}
                    </p>
                  )}
                  {liveCommsFeed.jarvis && (
                    <p className="text-sm text-[#9CDCEB]">
                      <span className="font-mono-hud text-[#00F0FF] mr-2">J.A.R.V.I.S.:</span>
                      {liveCommsFeed.jarvis}
                    </p>
                  )}
                </div>
              )}

              {isProcessing && (
                <div className="border border-[#00F0FF]/25 bg-[#040D18] p-3 text-xs font-mono-hud text-[#00F0FF]">
                  Processing request...
                </div>
              )}
              <div ref={feedEndRef} />
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
