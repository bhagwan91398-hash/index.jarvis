import { useState } from 'react';
import type { FormEvent } from 'react';
import { CornerDownLeft, Mic, MicOff, Radio, Volume2, VolumeX } from 'lucide-react';
import type { LiveConnectionStatus } from '../hooks/useJarvisLive';

interface CommandConsoleBarProps {
  liveStatus: LiveConnectionStatus;
  isListening: boolean;
  speechSupported: boolean;
  voiceEnabled: boolean;
  isProcessing: boolean;
  liveTranscript: string;
  onToggleLive: () => void;
  onToggleListening: () => void;
  onToggleVoice: () => void;
  onSubmitCommand: (command: string) => void;
  onTyping: () => void;
}

export default function CommandConsoleBar({
  liveStatus,
  isListening,
  speechSupported,
  voiceEnabled,
  isProcessing,
  liveTranscript,
  onToggleLive,
  onToggleListening,
  onToggleVoice,
  onSubmitCommand,
  onTyping,
}: CommandConsoleBarProps) {
  const [input, setInput] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cmd = input.trim();
    if (!cmd || isProcessing) return;
    onSubmitCommand(cmd);
    setInput('');
  };

  const liveActive = liveStatus === 'connected';
  const liveConnecting = liveStatus === 'connecting';

  return (
    <footer className="w-full hud-panel hud-brackets px-3.5 py-2.5">
      <form onSubmit={handleSubmit} className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
        <span className="font-mono-hud text-sm text-[#00F0FF] shrink-0 select-none">
          J.A.R.V.I.S. &gt;
        </span>

        <input
          type="text"
          value={(liveActive || isListening) && liveTranscript ? liveTranscript : input}
          onChange={(e) => {
            setInput(e.target.value);
            onTyping();
          }}
          placeholder={
            liveActive
              ? 'Live voice active—speak naturally or type a follow-up...'
              : isListening
                ? 'Listening, Sir...'
                : 'Ask any question or give a command (e.g., "Locate Poona College in maps")...'
          }
          className="flex-1 min-w-[180px] bg-[#040B14] border border-[#00F0FF]/25 focus:border-[#00F0FF] focus:outline-none px-3 py-2 text-sm text-[#E6FAFF] placeholder-[#8FD4E6]/45 font-ui"
        />

        <button
          type="button"
          onClick={onToggleLive}
          disabled={liveConnecting}
          title="Start or stop real-time two-way voice conversation"
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 border font-mono-hud text-xs transition-all cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0 ${
            liveActive
              ? 'border-[#FFB800] bg-[#FFB800]/20 text-[#FFB800] shadow-[0_0_16px_rgba(255,184,0,0.35)]'
              : liveConnecting
                ? 'border-[#00F0FF] bg-[#00F0FF]/20 text-[#E6FAFF]'
                : 'border-[#00F0FF]/55 bg-[#00F0FF]/12 text-[#00F0FF] hover:bg-[#00F0FF]/22 hover:border-[#00F0FF]'
          }`}
        >
          <Radio className={`w-4 h-4 ${liveActive ? 'animate-pulse' : ''}`} />
          <span>{liveActive ? 'End Live' : liveConnecting ? 'Linking...' : 'Live Voice'}</span>
        </button>

        {speechSupported && !liveActive && (
          <button
            type="button"
            onClick={onToggleListening}
            title={isListening ? 'Stop voice capture' : 'Quick voice question'}
            className={`inline-flex items-center gap-1.5 px-3 py-2 border font-mono-hud text-xs transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              isListening
                ? 'border-[#FFB800] bg-[#FFB800]/20 text-[#FFB800]'
                : 'border-[#00F0FF]/35 bg-[#00F0FF]/8 text-[#9CDCEB] hover:border-[#00F0FF] hover:text-[#00F0FF]'
            }`}
          >
            {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            <span className="hidden md:inline">{isListening ? 'Stop' : 'Mic'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onToggleVoice}
          className={`inline-flex items-center gap-1.5 px-3 py-2 border font-mono-hud text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            voiceEnabled
              ? 'border-[#00F0FF]/40 bg-[#00F0FF]/10 text-[#E6FAFF] hover:border-[#00F0FF]'
              : 'border-[#FFB800]/40 bg-[#FFB800]/10 text-[#FFB800]'
          }`}
          title="Mute or unmute J.A.R.V.I.S. audio"
        >
          {voiceEnabled ? (
            <Volume2 className="w-4 h-4 text-[#00F0FF]" />
          ) : (
            <VolumeX className="w-4 h-4 text-[#FFB800]" />
          )}
          <span className="hidden lg:inline">{voiceEnabled ? 'Audio' : 'Muted'}</span>
        </button>

        <button
          type="submit"
          disabled={isProcessing || !input.trim()}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#00F0FF]/18 hover:bg-[#00F0FF]/30 disabled:opacity-40 border border-[#00F0FF] text-[#E6FAFF] font-hud text-xs tracking-wider cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
        >
          <span>Ask</span>
          <CornerDownLeft className="w-3.5 h-3.5 text-[#00F0FF]" />
        </button>
      </form>
    </footer>
  );
}
