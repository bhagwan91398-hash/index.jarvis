import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { RotateCcw, Save } from 'lucide-react';
import ArchiveView from './components/ArchiveView';
import BootSequence from './components/BootSequence';
import CommandConsoleBar from './components/CommandConsoleBar';
import CommandView from './components/CommandView';
import DeviceView from './components/DeviceView';
import GeoReconWorkbench from './components/GeoReconWorkbench';
import type { CoreActivityState } from './components/HolographicCore';
import TacticalIntelPanel from './components/TacticalIntelPanel';
import ToolsView from './components/ToolsView';
import { useDeviceSystem } from './hooks/useDeviceSystem';
import { useJarvisLive } from './hooks/useJarvisLive';
import type {
  ConversationMessage,
  DirectCommandResponse,
  GeoReconAgentData,
  HudViewMode,
  IntelLogEntry,
  JarvisTimerItem,
  JarvisToolCallPayload,
  LocalWorkspaceFile,
  MapsPlaceItem,
  MapsRouteResult,
  MissionArchiveRecord,
  ProtocolMode,
  ReconPendingAction,
  SandboxQuest,
  SandboxVerifyResponse,
  ScannerResponse,
  StrategistResponse,
  WingmanResponse,
} from './types/jarvis';
import {
  downloadAllArchiveReports,
  downloadTacticalReport,
} from './utils/exportReport';
import { speakJarvis, stopJarvisSpeech } from './utils/jarvisSpeech';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

const HISTORY_STORAGE_KEY = 'jarvis_intel_history_v1';
const ARCHIVE_STORAGE_KEY = 'jarvis_mission_archive_v1';
const CHAT_STORAGE_KEY = 'jarvis_conversation_v1';

const NAV_VIEWS: Array<{ id: HudViewMode; label: string }> = [
  { id: 'command', label: 'Command' },
  { id: 'maps', label: 'Maps' },
  { id: 'tools', label: 'Tools' },
  { id: 'device', label: 'Device' },
  { id: 'archive', label: 'Archive' },
];

export default function App() {
  const [booted, setBooted] = useState(false);
  const [hudView, setHudView] = useState<HudViewMode>('command');
  const [activeTool, setActiveTool] = useState<Exclude<ProtocolMode, 'recon'>>('strategist');
  const [voiceEnabled, setVoiceEnabled] = useState(true);

  const [isProcessing, setIsProcessing] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [liveCommsFeed, setLiveCommsFeed] = useState<{ user: string; jarvis: string } | null>(null);
  const [statusCaption, setStatusCaption] = useState('At your service, Sir.');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [messages, setMessages] = useState<ConversationMessage[]>(() => {
    try {
      const saved = localStorage.getItem(CHAT_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as ConversationMessage[]) : [];
    } catch {
      return [];
    }
  });

  // Specialist Tool States
  const [strategistData, setStrategistData] = useState<StrategistResponse | null>(null);
  const [wingmanData, setWingmanData] = useState<WingmanResponse | null>(null);
  const [scannerPreview, setScannerPreview] = useState<string | null>(null);
  const [scannerMimeType, setScannerMimeType] = useState<string>('image/png');
  const [scannerData, setScannerData] = useState<ScannerResponse | null>(null);
  const [sandboxQuest, setSandboxQuest] = useState<SandboxQuest | null>(null);
  const [sandboxCode, setSandboxCode] = useState('');
  const [sandboxVerify, setSandboxVerify] = useState<SandboxVerifyResponse | null>(null);
  const [reconAgent, setReconAgent] = useState<GeoReconAgentData | null>(null);
  const [reconPlaces, setReconPlaces] = useState<MapsPlaceItem[]>([]);
  const [reconRoute, setReconRoute] = useState<MapsRouteResult | null>(null);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [pendingReconAction, setPendingReconAction] = useState<ReconPendingAction | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [directCommand, setDirectCommand] = useState<DirectCommandResponse | null>(null);

  const [intelHistory, setIntelHistory] = useState<IntelLogEntry[]>(() => {
    try {
      const saved = localStorage.getItem(HISTORY_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as IntelLogEntry[]) : [];
    } catch {
      return [];
    }
  });

  const [missionArchive, setMissionArchive] = useState<MissionArchiveRecord[]>(() => {
    try {
      const saved = localStorage.getItem(ARCHIVE_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as MissionArchiveRecord[]) : [];
    } catch {
      return [];
    }
  });
  const [justSaved, setJustSaved] = useState(false);

  const typingTimerRef = useRef<number | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const audioRafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const liveStatusRef = useRef<'disconnected' | 'connecting' | 'connected'>('disconnected');
  const lastTranscriptSpeakerRef = useRef<'user' | 'jarvis' | null>(null);
  const liveCommsRef = useRef<{ user: string; jarvis: string } | null>(null);
  const messagesRef = useRef<ConversationMessage[]>(messages);

  const reconResolversRef = useRef<
    Map<string, (res: { ok: boolean; summary: string }) => void>
  >(new Map());

  const speechCtor: SpeechRecognitionCtor | null =
    typeof window !== 'undefined'
      ? ((window as unknown as { SpeechRecognition?: SpeechRecognitionCtor }).SpeechRecognition ||
          (window as unknown as { webkitSpeechRecognition?: SpeechRecognitionCtor })
            .webkitSpeechRecognition ||
          null)
      : null;

  useEffect(() => {
    messagesRef.current = messages;
    try {
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages.slice(-30)));
    } catch {
      // Ignore storage quota issues
    }
  }, [messages]);

  useEffect(() => {
    liveCommsRef.current = liveCommsFeed;
  }, [liveCommsFeed]);

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(intelHistory.slice(0, 20)));
    } catch {
      // Ignore
    }
  }, [intelHistory]);

  useEffect(() => {
    try {
      localStorage.setItem(ARCHIVE_STORAGE_KEY, JSON.stringify(missionArchive.slice(0, 30)));
    } catch {
      // Ignore
    }
  }, [missionArchive]);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  useEffect(() => {
    if (!isSpeaking) {
      if (!isListening && liveStatusRef.current !== 'connected') {
        setAudioLevel(0);
      }
      return;
    }
    const timer = window.setInterval(() => {
      setAudioLevel(0.35 + Math.random() * 0.55);
    }, 90);
    return () => window.clearInterval(timer);
  }, [isSpeaking, isListening]);

  const nowTime = () =>
    new Date().toLocaleTimeString('en-GB', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
    });

  const pushMessage = useCallback((msg: Omit<ConversationMessage, 'id' | 'timestamp'>) => {
    setMessages((prev) => [
      ...prev.slice(-29),
      {
        ...msg,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: nowTime(),
      },
    ]);
  }, []);

  const appendHistory = useCallback(
    (protocol: IntelLogEntry['protocol'], title: string, summary: string) => {
      setIntelHistory((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: nowTime(),
          protocol,
          title,
          summary,
        },
        ...prev.slice(0, 19),
      ]);
    },
    []
  );

  const announce = useCallback(
    (text: string, options?: { silentSpeech?: boolean }) => {
      if (!text) return;
      setStatusCaption(text);
      if (options?.silentSpeech || liveStatusRef.current === 'connected') {
        return;
      }
      speakJarvis(text, voiceEnabled, {
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
      });
    },
    [voiceEnabled]
  );

  const handleTimerComplete = useCallback(
    (timer: JarvisTimerItem) => {
      const msg = `Timer complete: ${timer.label}, Sir.`;
      pushMessage({
        role: 'assistant',
        title: 'J.A.R.V.I.S. · Timer',
        text: msg,
      });
      announce(msg);
    },
    [announce, pushMessage]
  );

  const device = useDeviceSystem({ onTimerComplete: handleTimerComplete });

  const buildDeviceContextSummary = useCallback(() => {
    const d = device.diagnostics;
    const filesSample = device.workspaceFiles
      .slice(0, 12)
      .map((f) => f.path)
      .join(', ');
    return [
      `Platform: ${d.platform} (${d.userAgentSummary})`,
      `CPU Cores: ${d.cpuCores ?? 'N/A'}, Memory: ${d.memoryGb ?? 'N/A'} GB, Screen: ${d.screenResolution}, Fullscreen: ${d.isFullscreen}`,
      `Battery: ${d.batteryLevelPct !== null ? `${d.batteryLevelPct}% (${d.batteryCharging ? 'charging' : 'discharging'})` : 'unavailable'}`,
      `Network: ${d.online ? 'online' : 'offline'}${d.networkType ? ` (${d.networkType})` : ''}`,
      `GPS: ${d.geolocation.status}${d.geolocation.lat ? ` (${d.geolocation.lat.toFixed(4)}, ${d.geolocation.lng?.toFixed(4)})` : ''}`,
      `Camera active: ${d.cameraActive}, Screen share active: ${d.screenShareActive}`,
      `Connected local folder: ${d.workspaceFolderName || 'none'} (${d.workspaceFileCount} files${filesSample ? `: ${filesSample}` : ''})`,
      `Active timers: ${d.activeTimersCount}, Saved archive items: ${missionArchive.length}`,
    ].join('\n');
  }, [device.diagnostics, device.workspaceFiles, missionArchive.length]);

  const handleEngage = useCallback(
    (withVoice: boolean) => {
      setBooted(true);
      const greeting = 'At your service. All systems operational.';
      setStatusCaption(greeting);
      if (withVoice && voiceEnabled) {
        speakJarvis(greeting, true, {
          onStart: () => setIsSpeaking(true),
          onEnd: () => setIsSpeaking(false),
        });
      }
    },
    [voiceEnabled]
  );

  const handleUserTyping = useCallback(() => {
    setIsTyping(true);
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => {
      setIsTyping(false);
    }, 650);
  }, []);

  const postJson = useCallback(async <T,>(url: string, body: unknown): Promise<T> => {
    setErrorMsg(null);
    setIsProcessing(true);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || `Request failed with status ${res.status}`);
      }
      return data as T;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach J.A.R.V.I.S. core.';
      setErrorMsg(msg);
      throw err;
    } finally {
      setIsProcessing(false);
    }
  }, []);

  const handleRunStrategist = useCallback(
    async (input: string, focusArea: string, options?: { silentSpeech?: boolean }) => {
      try {
        setDirectCommand(null);
        setStatusCaption('Building battle plan and SWOT matrix...');
        const data = await postJson<StrategistResponse>('/api/jarvis/strategist', {
          input,
          focusArea,
        });
        setStrategistData(data);
        appendHistory('strategist', data.missionCode, data.executiveBrief);
        announce(data.voiceSummary, options);
        return data;
      } catch {
        setStatusCaption('Strategist synthesis interrupted.');
        return null;
      }
    },
    [announce, appendHistory, postJson]
  );

  const handleRunWingman = useCallback(
    async (transcript: string, scenario: string, options?: { silentSpeech?: boolean }) => {
      try {
        setDirectCommand(null);
        setStatusCaption('Preparing Wingman counter-prompts...');
        const data = await postJson<WingmanResponse>('/api/jarvis/wingman', {
          transcript,
          scenario,
        });
        setWingmanData(data);
        appendHistory('wingman', `${scenario} · ${data.leverageStatus}`, data.situationRead);
        announce(data.voiceSummary, options);
        return data;
      } catch {
        setStatusCaption('Wingman telemetry fault.');
        return null;
      }
    },
    [announce, appendHistory, postJson]
  );

  const handleRunScanner = async (focusPrompt: string) => {
    if (!scannerPreview) return;
    try {
      setDirectCommand(null);
      setStatusCaption('Scanning uploaded image...');
      const data = await postJson<ScannerResponse>('/api/jarvis/scanner', {
        imageBase64: scannerPreview,
        mimeType: scannerMimeType,
        focusPrompt,
      });
      setScannerData(data);
      appendHistory('scanner', `${data.subjectType} (${data.overallRating}/100)`, data.verdict);
      announce(data.voiceSummary);
    } catch {
      setStatusCaption('Image scan interrupted.');
    }
  };

  const handleGenerateQuest = useCallback(
    async (domain: string, difficulty: string, options?: { silentSpeech?: boolean }) => {
      try {
        setDirectCommand(null);
        setSandboxVerify(null);
        setStatusCaption(`Generating ${difficulty} challenge in ${domain}...`);
        const quest = await postJson<SandboxQuest>('/api/jarvis/sandbox/generate', {
          domain,
          difficulty,
        });
        setSandboxQuest(quest);
        setSandboxCode(quest.starterCode);
        appendHistory('sandbox', `${quest.questId} · ${quest.title}`, quest.briefing);
        announce(quest.voiceSummary, options);
        return quest;
      } catch {
        setStatusCaption('Challenge generation failed.');
        return null;
      }
    },
    [announce, appendHistory, postJson]
  );

  const handleVerifySandbox = useCallback(
    async (overrideCode?: string, options?: { silentSpeech?: boolean }) => {
      const codeToVerify = overrideCode ?? sandboxCode;
      if (!codeToVerify.trim()) return null;
      try {
        setDirectCommand(null);
        setStatusCaption('Checking solution...');
        const verification = await postJson<SandboxVerifyResponse>('/api/jarvis/sandbox/verify', {
          questTitle: sandboxQuest?.title,
          briefing: sandboxQuest?.briefing,
          submission: codeToVerify,
        });
        setSandboxVerify(verification);
        appendHistory(
          'sandbox',
          `Audit: ${verification.verdict} (${verification.score}/100)`,
          verification.analysis
        );
        announce(verification.voiceSummary, options);
        return verification;
      } catch {
        setStatusCaption('Verification failed.');
        return null;
      }
    },
    [announce, appendHistory, postJson, sandboxCode, sandboxQuest]
  );

  const handleRunMapsAgent = useCallback(
    async (
      query: string,
      lat?: number,
      lng?: number,
      options?: { silentSpeech?: boolean }
    ): Promise<string> => {
      try {
        setDirectCommand(null);
        setStatusCaption('Querying Google Maps...');
        const data = await postJson<GeoReconAgentData>('/api/jarvis/maps-agent', {
          query,
          lat,
          lng,
        });
        setReconAgent(data);
        appendHistory('recon', query.slice(0, 40), data.voiceSummary);
        announce(data.voiceSummary, options);
        return data.voiceSummary;
      } catch (err) {
        setStatusCaption('Maps query failed.');
        throw err;
      }
    },
    [announce, appendHistory, postJson]
  );

  const activeProtocolForSave: ProtocolMode =
    hudView === 'maps' ? 'recon' : activeTool;

  const canSaveActive =
    (activeProtocolForSave === 'strategist' && Boolean(strategistData)) ||
    (activeProtocolForSave === 'wingman' && Boolean(wingmanData)) ||
    (activeProtocolForSave === 'scanner' && Boolean(scannerData)) ||
    (activeProtocolForSave === 'sandbox' &&
      Boolean(sandboxQuest || sandboxCode.trim() || sandboxVerify)) ||
    (activeProtocolForSave === 'recon' &&
      Boolean(reconAgent || reconPlaces.length > 0 || reconRoute));

  const handleSaveMissionArchive = useCallback(
    (options?: { silentSpeech?: boolean }) => {
      if (!canSaveActive) return false;
      const savedAt = nowTime();
      let title = `${activeProtocolForSave.toUpperCase()} LOG`;
      let summary = '';
      const payload: MissionArchiveRecord['payload'] = {};

      if (activeProtocolForSave === 'strategist' && strategistData) {
        title = strategistData.missionCode;
        summary = strategistData.executiveBrief;
        payload.strategist = strategistData;
      } else if (activeProtocolForSave === 'wingman' && wingmanData) {
        title = `Pitch · ${wingmanData.leverageStatus} (${wingmanData.clarityIndex})`;
        summary = wingmanData.situationRead;
        payload.wingman = wingmanData;
      } else if (activeProtocolForSave === 'scanner' && scannerData) {
        title = `${scannerData.subjectType} (${scannerData.overallRating}/100)`;
        summary = scannerData.verdict;
        payload.scanner = scannerData;
      } else if (activeProtocolForSave === 'sandbox') {
        title = sandboxQuest ? `${sandboxQuest.questId} · ${sandboxQuest.title}` : 'Sandbox Buffer';
        summary = sandboxVerify?.analysis || sandboxQuest?.briefing || 'Saved terminal progress';
        payload.sandboxQuest = sandboxQuest;
        payload.sandboxCode = sandboxCode;
        payload.sandboxVerify = sandboxVerify;
      } else if (activeProtocolForSave === 'recon') {
        title = reconRoute
          ? `${reconRoute.originLabel} -> ${reconRoute.destinationLabel}`
          : reconAgent?.query || 'Maps Recon';
        summary = reconAgent?.voiceSummary || `${reconPlaces.length} locations logged`;
        payload.reconAgent = reconAgent;
        payload.reconPlaces = reconPlaces;
        payload.reconRoute = reconRoute;
      }

      const record: MissionArchiveRecord = {
        id: `ARC-${Date.now().toString().slice(-6)}`,
        savedAt,
        protocol: activeProtocolForSave,
        title,
        summary,
        payload,
      };

      setMissionArchive((prev) => [record, ...prev.slice(0, 29)]);
      setJustSaved(true);
      window.setTimeout(() => setJustSaved(false), 1800);
      announce('Saved to Archive, Sir.', options);
      return true;
    },
    [
      activeProtocolForSave,
      announce,
      canSaveActive,
      reconAgent,
      reconPlaces,
      reconRoute,
      sandboxCode,
      sandboxQuest,
      sandboxVerify,
      scannerData,
      strategistData,
      wingmanData,
    ]
  );

  const dispatchReconAction = useCallback(
    (action: Omit<ReconPendingAction, 'id'>): Promise<{ ok: boolean; summary: string }> => {
      const id = `recon-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setHudView('maps');
      setDirectCommand(null);

      return new Promise((resolve) => {
        const timeoutId = window.setTimeout(() => {
          if (reconResolversRef.current.has(id)) {
            reconResolversRef.current.delete(id);
            resolve({
              ok: false,
              summary: 'Map request timed out waiting for response.',
            });
          }
        }, 18000);

        reconResolversRef.current.set(id, (res) => {
          window.clearTimeout(timeoutId);
          resolve(res);
        });

        setPendingReconAction({ id, ...action });
      });
    },
    []
  );

  const handleReconActionResolved = useCallback(
    (actionId: string, summary: string, ok: boolean) => {
      const resolver = reconResolversRef.current.get(actionId);
      if (resolver) {
        reconResolversRef.current.delete(actionId);
        resolver({ ok, summary });
      }
      setPendingReconAction((prev) => (prev?.id === actionId ? null : prev));
    },
    []
  );

  const handleRestoreArchive = useCallback((record: MissionArchiveRecord) => {
    setDirectCommand(null);
    if (record.payload.strategist) setStrategistData(record.payload.strategist);
    if (record.payload.wingman) setWingmanData(record.payload.wingman);
    if (record.payload.scanner) setScannerData(record.payload.scanner);
    if (record.protocol === 'sandbox') {
      setSandboxQuest(record.payload.sandboxQuest ?? null);
      setSandboxCode(record.payload.sandboxCode ?? '');
      setSandboxVerify(record.payload.sandboxVerify ?? null);
    }
    if (record.protocol === 'recon') {
      setReconAgent(record.payload.reconAgent ?? null);
      setReconPlaces(record.payload.reconPlaces ?? []);
      setReconRoute(record.payload.reconRoute ?? null);
      setHudView('maps');
    } else {
      setActiveTool(record.protocol);
      setHudView('tools');
    }
    setStatusCaption(`Loaded archive ${record.id}: ${record.title}`);
  }, []);

  const runDeviceFollowUpAnalysis = useCallback(
    async (payload: {
      userCommand: string;
      actionName: string;
      resultText?: string;
      imageBase64?: string;
      mimeType?: string;
      title: string;
      silentSpeech?: boolean;
    }): Promise<string | null> => {
      try {
        const res = await postJson<{ fullAnswer: string; voiceSummary: string }>(
          '/api/jarvis/command/analyze-device-result',
          {
            userCommand: payload.userCommand,
            actionName: payload.actionName,
            resultText: payload.resultText,
            imageBase64: payload.imageBase64,
            mimeType: payload.mimeType,
          }
        );
        pushMessage({
          role: 'assistant',
          title: payload.title,
          text: res.fullAnswer,
        });
        announce(res.voiceSummary, { silentSpeech: payload.silentSpeech });
        return res.fullAnswer;
      } catch {
        if (payload.resultText) {
          pushMessage({
            role: 'assistant',
            title: payload.title,
            text: payload.resultText,
          });
        }
        return null;
      }
    },
    [announce, postJson, pushMessage]
  );

  const executeJarvisTools = useCallback(
    async (
      calls: JarvisToolCallPayload[],
      fromLiveSession = false,
      originalCommandText = ''
    ): Promise<Array<{ id?: string; name: string; response: Record<string, unknown> }>> => {
      const results: Array<{ id?: string; name: string; response: Record<string, unknown> }> = [];

      for (const call of calls) {
        const args = call.args ?? {};
        if (call.name === 'locate_place_on_map') {
          const query = String(args.query || '').trim();
          setStatusCaption(`Locating "${query}" on Google Maps...`);
          const res = await dispatchReconAction({ type: 'places', query });
          pushMessage({
            role: 'assistant',
            title: 'J.A.R.V.I.S. · Maps',
            text: res.summary,
            actionNote: 'View on Maps',
          });
          if (!fromLiveSession && res.ok) announce(res.summary);
          results.push({ id: call.id, name: call.name, response: { ok: res.ok, summary: res.summary } });
        } else if (call.name === 'get_directions_route') {
          const origin = String(args.origin || 'CURRENT_GPS');
          const destination = String(args.destination || '');
          const rawMode = String(args.travelMode || 'DRIVING').toUpperCase();
          const travelMode = (
            ['DRIVING', 'WALKING', 'BICYCLING', 'TRANSIT'].includes(rawMode)
              ? rawMode
              : 'DRIVING'
          ) as 'DRIVING' | 'WALKING' | 'BICYCLING' | 'TRANSIT';

          setStatusCaption(`Computing ${travelMode.toLowerCase()} route to ${destination}...`);
          const res = await dispatchReconAction({ type: 'route', origin, destination, travelMode });
          pushMessage({
            role: 'assistant',
            title: 'J.A.R.V.I.S. · Directions',
            text: res.summary,
            actionNote: 'View Route on Maps',
          });
          if (!fromLiveSession && res.ok) announce(res.summary);
          results.push({ id: call.id, name: call.name, response: { ok: res.ok, summary: res.summary } });
        } else if (call.name === 'switch_hud_view' || call.name === 'switch_protocol') {
          const rawView = String(args.view || args.protocol || 'command').toLowerCase();
          const rawTool = args.tool ? String(args.tool).toLowerCase() : undefined;

          if (rawView === 'recon' || rawView === 'maps') {
            setHudView('maps');
          } else if (rawView === 'device') {
            setHudView('device');
          } else if (rawView === 'archive') {
            setHudView('archive');
          } else if (
            rawView === 'tools' ||
            ['strategist', 'wingman', 'scanner', 'sandbox'].includes(rawView)
          ) {
            const toolTarget = (
              ['strategist', 'wingman', 'scanner', 'sandbox'].includes(rawView)
                ? rawView
                : ['strategist', 'wingman', 'scanner', 'sandbox'].includes(rawTool || '')
                  ? rawTool
                  : activeTool
            ) as Exclude<ProtocolMode, 'recon'>;
            setActiveTool(toolTarget);
            setHudView('tools');
          } else {
            setHudView('command');
          }

          const targetLabel = rawTool || rawView;
          const msg = `Opened ${targetLabel} view, Sir.`;
          if (!fromLiveSession) {
            pushMessage({ role: 'assistant', title: 'J.A.R.V.I.S.', text: msg });
            announce(msg);
          } else {
            setStatusCaption(msg);
          }
          results.push({ id: call.id, name: call.name, response: { ok: true, view: targetLabel } });
        } else if (call.name === 'run_strategist_plan') {
          const goalInput = String(args.goalInput || '');
          const focusArea = String(args.focusArea || 'Career & Operations');
          setActiveTool('strategist');
          setHudView('tools');
          const data = await handleRunStrategist(goalInput, focusArea, { silentSpeech: fromLiveSession });
          if (data) {
            pushMessage({
              role: 'assistant',
              title: `J.A.R.V.I.S. · ${data.missionCode}`,
              text: data.executiveBrief,
            });
          }
          results.push({
            id: call.id,
            name: call.name,
            response: data
              ? { ok: true, missionCode: data.missionCode, readinessScore: data.readinessScore, summary: data.executiveBrief }
              : { ok: false, error: 'Strategist synthesis failed' },
          });
        } else if (call.name === 'run_wingman_coach') {
          const statement = String(args.statement || '');
          const scenario = String(args.scenario || 'Executive Pitch');
          setActiveTool('wingman');
          setHudView('tools');
          const data = await handleRunWingman(statement, scenario, { silentSpeech: fromLiveSession });
          results.push({
            id: call.id,
            name: call.name,
            response: data
              ? { ok: true, leverageStatus: data.leverageStatus, topPowerLine: data.powerLines[0]?.line || data.situationRead }
              : { ok: false, error: 'Wingman analysis failed' },
          });
        } else if (call.name === 'sandbox_operation' || call.name === 'generate_sandbox_quest') {
          const op = call.name === 'generate_sandbox_quest' ? 'generate' : String(args.operation || 'generate');
          setActiveTool('sandbox');
          setHudView('tools');

          if (op === 'set_code') {
            const code = String(args.code || '');
            setSandboxCode(code);
            const msg = 'Updated Sandbox terminal buffer with your code, Sir.';
            if (!fromLiveSession) {
              pushMessage({ role: 'assistant', title: 'J.A.R.V.I.S. · Sandbox', text: msg });
              announce(msg);
            }
            results.push({ id: call.id, name: call.name, response: { ok: true, summary: msg } });
          } else if (op === 'verify') {
            const incomingCode = args.code ? String(args.code) : undefined;
            if (incomingCode) setSandboxCode(incomingCode);
            const verified = await handleVerifySandbox(incomingCode, { silentSpeech: fromLiveSession });
            results.push({
              id: call.id,
              name: call.name,
              response: verified
                ? { ok: true, verdict: verified.verdict, score: verified.score, analysis: verified.analysis }
                : { ok: false, error: 'No code available to verify.' },
            });
          } else {
            const domain = String(args.domain || 'Algorithms & Logic');
            const difficulty = String(args.difficulty || 'Operative');
            const quest = await handleGenerateQuest(domain, difficulty, { silentSpeech: fromLiveSession });
            results.push({
              id: call.id,
              name: call.name,
              response: quest
                ? { ok: true, questId: quest.questId, title: quest.title, briefing: quest.briefing }
                : { ok: false, error: 'Quest generation failed' },
            });
          }
        } else if (call.name === 'archive_operation' || call.name === 'save_mission_archive') {
          const op = call.name === 'save_mission_archive' ? 'save' : String(args.operation || 'save');
          if (op === 'save') {
            const saved = handleSaveMissionArchive({ silentSpeech: fromLiveSession });
            const msg = saved ? 'Active work saved to Archive, Sir.' : 'Nothing active to save yet, Sir.';
            if (!fromLiveSession && !saved) {
              pushMessage({ role: 'assistant', title: 'J.A.R.V.I.S. · Archive', text: msg });
              announce(msg);
            }
            results.push({ id: call.id, name: call.name, response: { ok: saved, summary: msg } });
          } else if (op === 'list') {
            const listText =
              missionArchive.length === 0
                ? 'Your Mission Archive is currently empty, Sir.'
                : missionArchive
                    .slice(0, 12)
                    .map((r, i) => `${i + 1}. [${r.protocol.toUpperCase()}] ${r.title} (${r.savedAt})`)
                    .join('\n');
            if (!fromLiveSession) {
              pushMessage({ role: 'assistant', title: 'J.A.R.V.I.S. · Archive', text: listText });
              announce(`You have ${missionArchive.length} saved records in the Archive, Sir.`);
            }
            results.push({ id: call.id, name: call.name, response: { ok: true, count: missionArchive.length, list: listText } });
          } else if (op === 'open') {
            const q = String(args.query || '').toLowerCase();
            const match =
              missionArchive.find((r) => r.id.toLowerCase() === q || r.title.toLowerCase().includes(q)) ||
              missionArchive[0];
            if (match) {
              handleRestoreArchive(match);
              const msg = `Opened archived record "${match.title}", Sir.`;
              if (!fromLiveSession) {
                pushMessage({ role: 'assistant', title: 'J.A.R.V.I.S. · Archive', text: msg });
                announce(msg);
              }
              results.push({ id: call.id, name: call.name, response: { ok: true, title: match.title } });
            } else {
              const msg = 'No matching archive record found, Sir.';
              if (!fromLiveSession) announce(msg);
              results.push({ id: call.id, name: call.name, response: { ok: false, error: msg } });
            }
          } else if (op === 'export_all') {
            downloadAllArchiveReports(missionArchive);
            const msg =
              missionArchive.length > 0
                ? `Exported ${missionArchive.length} tactical reports, Sir.`
                : 'Archive is empty; nothing to export, Sir.';
            if (!fromLiveSession) {
              pushMessage({ role: 'assistant', title: 'J.A.R.V.I.S. · Export', text: msg });
              announce(msg);
            }
            results.push({ id: call.id, name: call.name, response: { ok: missionArchive.length > 0, summary: msg } });
          } else if (op === 'clear_chat') {
            setMessages([]);
            const msg = 'Command conversation log cleared, Sir.';
            if (!fromLiveSession) announce(msg);
            results.push({ id: call.id, name: call.name, response: { ok: true, summary: msg } });
          }
        } else if (call.name === 'set_timer_reminder') {
          const label = String(args.label || 'Timer');
          const seconds = Math.max(1, Number(args.seconds || 60));
          const created = device.addTimer(label, seconds);
          const minsLabel =
            seconds >= 60 ? `${Math.round((seconds / 60) * 10) / 10} min` : `${seconds}s`;
          const msg = `Timer "${created.label}" started for ${minsLabel}, Sir.`;
          if (!fromLiveSession) {
            pushMessage({ role: 'assistant', title: 'J.A.R.V.I.S. · Timer', text: msg });
            announce(msg);
          }
          results.push({ id: call.id, name: call.name, response: { ok: true, timer: created, summary: msg } });
        } else if (call.name === 'device_control') {
          const action = String(args.action || 'get_diagnostics');
          const val = args.value ? String(args.value) : '';
          const filename = args.filename ? String(args.filename) : '';
          const content = args.content ? String(args.content) : '';

          if (action === 'get_diagnostics') {
            await device.refreshDiagnostics();
            const snapshot = buildDeviceContextSummary();
            if (!fromLiveSession) {
              await runDeviceFollowUpAnalysis({
                userCommand: originalCommandText || 'Show full device diagnostics and hardware specs',
                actionName: action,
                resultText: snapshot,
                title: 'J.A.R.V.I.S. · Device Diagnostics',
              });
            }
            results.push({ id: call.id, name: call.name, response: { ok: true, diagnostics: device.diagnostics, summary: snapshot } });
          } else if (action === 'request_geolocation') {
            const geo = await device.requestGeolocation();
            const msg =
              geo.status === 'granted' && typeof geo.lat === 'number'
                ? `GPS locked at ${geo.lat.toFixed(5)}, ${geo.lng?.toFixed(5)} (±${geo.accuracyMeters}m), Sir.`
                : `GPS status: ${geo.status}. Please allow location access in your browser, Sir.`;
            if (!fromLiveSession) {
              pushMessage({ role: 'assistant', title: 'J.A.R.V.I.S. · GPS', text: msg });
              announce(msg);
            }
            results.push({ id: call.id, name: call.name, response: { ok: geo.status === 'granted', geo, summary: msg } });
          } else if (action === 'toggle_fullscreen') {
            const mode = val === 'enter' || val === 'exit' ? val : 'toggle';
            const fs = await device.toggleFullscreen(mode);
            if (!fromLiveSession) {
              pushMessage({ role: 'assistant', title: 'J.A.R.V.I.S. · Display', text: fs.message });
              announce(fs.message);
            }
            results.push({ id: call.id, name: call.name, response: fs });
          } else if (action === 'set_audio_mute') {
            const shouldMute = val.toLowerCase() === 'mute';
            setVoiceEnabled(!shouldMute);
            if (shouldMute) {
              stopJarvisSpeech();
              setIsSpeaking(false);
            }
            const msg = shouldMute ? 'Audio output muted, Sir.' : 'Audio output unmuted, Sir.';
            if (!fromLiveSession) {
              pushMessage({ role: 'assistant', title: 'J.A.R.V.I.S. · Audio', text: msg });
              if (!shouldMute) announce(msg);
            }
            results.push({ id: call.id, name: call.name, response: { ok: true, muted: shouldMute } });
          } else if (action === 'copy_to_clipboard') {
            const lastAssistant = [...messagesRef.current].reverse().find((m) => m.role === 'assistant')?.text || '';
            const textToCopy = content || lastAssistant;
            const res = textToCopy
              ? await device.copyToClipboard(textToCopy)
              : { ok: false, message: 'No text specified to copy, Sir.' };
            if (!fromLiveSession) {
              pushMessage({ role: 'assistant', title: 'J.A.R.V.I.S. · Clipboard', text: res.message });
              announce(res.message);
            }
            results.push({ id: call.id, name: call.name, response: res });
          } else if (action === 'read_clipboard') {
            const res = await device.readClipboard();
            if (!res.ok) {
              setHudView('device');
              if (!fromLiveSession) {
                pushMessage({ role: 'assistant', title: 'J.A.R.V.I.S. · Clipboard', text: res.message });
                announce(res.message);
              }
            } else if (!fromLiveSession) {
              await runDeviceFollowUpAnalysis({
                userCommand: originalCommandText || 'Read and analyze my clipboard',
                actionName: action,
                resultText: res.text || '(Clipboard empty)',
                title: 'J.A.R.V.I.S. · Clipboard',
              });
            }
            results.push({ id: call.id, name: call.name, response: res });
          } else if (action === 'list_workspace_files') {
            const files = device.workspaceFiles;
            if (files.length === 0) {
              setHudView('device');
              const msg = 'No local folder connected yet, Sir. I have opened the Device tab—click Connect Folder or Pick Files to grant access.';
              if (!fromLiveSession) {
                pushMessage({ role: 'assistant', title: 'J.A.R.V.I.S. · Files', text: msg });
                announce(msg);
              }
              results.push({ id: call.id, name: call.name, response: { ok: false, summary: msg } });
            } else {
              const listing = files
                .slice(0, 50)
                .map((f) => `- ${f.path} (${Math.max(1, Math.round(f.size / 1024))} KB)`)
                .join('\n');
              if (!fromLiveSession) {
                await runDeviceFollowUpAnalysis({
                  userCommand: originalCommandText || 'List my connected workspace files',
                  actionName: action,
                  resultText: `Folder: ${device.workspaceFolderName}\nFiles (${files.length}):\n${listing}`,
                  title: 'J.A.R.V.I.S. · Workspace Files',
                });
              }
              results.push({ id: call.id, name: call.name, response: { ok: true, count: files.length, files: listing } });
            }
          } else if (action === 'read_workspace_file') {
            const target = filename || val;
            const fileRes = await device.readWorkspaceFile(target);
            if (!fileRes.ok) {
              setHudView('device');
              if (!fromLiveSession) {
                pushMessage({ role: 'assistant', title: 'J.A.R.V.I.S. · Files', text: fileRes.error });
                announce(fileRes.error);
              }
              results.push({ id: call.id, name: call.name, response: { ok: false, error: fileRes.error } });
            } else {
              if (!fromLiveSession) {
                await runDeviceFollowUpAnalysis({
                  userCommand: originalCommandText || `Read and explain ${fileRes.file.path}`,
                  actionName: action,
                  resultText: `File: ${fileRes.file.path}\n\n${fileRes.content}`,
                  title: `J.A.R.V.I.S. · ${fileRes.file.name}`,
                });
              }
              results.push({
                id: call.id,
                name: call.name,
                response: { ok: true, filename: fileRes.file.path, content: fileRes.content.slice(0, 12000) },
              });
            }
          } else if (action === 'create_download_file') {
            const targetName = filename || 'jarvis-note.txt';
            const fileRes = await device.saveOrDownloadFile(targetName, content || '');
            if (!fromLiveSession) {
              pushMessage({ role: 'assistant', title: 'J.A.R.V.I.S. · File Created', text: fileRes.message });
              announce(fileRes.message);
            }
            results.push({ id: call.id, name: call.name, response: fileRes });
          } else if (action === 'capture_camera_or_screen') {
            const target = val === 'screen' ? 'screen' : val === 'camera' ? 'camera' : 'auto';
            const snap = await device.captureSnapshot(target);
            if (!snap.ok) {
              setHudView('device');
              if (!fromLiveSession) {
                pushMessage({ role: 'assistant', title: 'J.A.R.V.I.S. · Vision', text: snap.error });
                announce(snap.error);
              }
              results.push({ id: call.id, name: call.name, response: { ok: false, error: snap.error } });
            } else {
              setScannerPreview(snap.dataUrl);
              setScannerMimeType(snap.mimeType);
              const visionAnalysis = await runDeviceFollowUpAnalysis({
                userCommand: originalCommandText || `Analyze this ${snap.source} capture`,
                actionName: action,
                resultText: `Captured live ${snap.source} snapshot.`,
                imageBase64: snap.dataUrl,
                mimeType: snap.mimeType,
                title: `J.A.R.V.I.S. · ${snap.source === 'screen' ? 'Screen' : 'Camera'} Vision`,
                silentSpeech: fromLiveSession,
              });
              results.push({
                id: call.id,
                name: call.name,
                response: {
                  ok: true,
                  source: snap.source,
                  visionAnalysis: visionAnalysis || `Captured live ${snap.source} snapshot.`,
                },
              });
            }
          } else if (action === 'request_notifications') {
            const msg = await device.requestNotifications();
            if (!fromLiveSession) {
              pushMessage({ role: 'assistant', title: 'J.A.R.V.I.S. · Notifications', text: msg });
              announce(msg);
            }
            results.push({ id: call.id, name: call.name, response: { ok: true, summary: msg } });
          } else if (action === 'open_external_url') {
            const safeUrl = val.startsWith('http://') || val.startsWith('https://') ? val : `https://${val}`;
            const msg = `External link ready, Sir. Click the button below to launch ${safeUrl}.`;
            pushMessage({
              role: 'assistant',
              title: 'J.A.R.V.I.S. · Web Link',
              text: msg,
              externalUrl: { label: 'Open Link', url: safeUrl },
            });
            if (!fromLiveSession) announce('Link prepared on screen, Sir.');
            results.push({ id: call.id, name: call.name, response: { ok: true, url: safeUrl } });
          } else if (action === 'reboot_hud') {
            stopJarvisSpeech();
            setBooted(false);
            results.push({ id: call.id, name: call.name, response: { ok: true, summary: 'Rebooting HUD.' } });
          } else {
            results.push({ id: call.id, name: call.name, response: { ok: false, error: `Unknown device action: ${action}` } });
          }
        }
      }

      return results;
    },
    [
      activeTool,
      announce,
      buildDeviceContextSummary,
      device,
      dispatchReconAction,
      handleGenerateQuest,
      handleRestoreArchive,
      handleRunStrategist,
      handleRunWingman,
      handleSaveMissionArchive,
      handleVerifySandbox,
      missionArchive,
      pushMessage,
      runDeviceFollowUpAnalysis,
    ]
  );

  // Real-time Gemini Live API voice conversation hook (gemini-4-live)
  const { liveStatus, isModelSpeaking, startLive, stopLive, sendLiveText } = useJarvisLive({
    voiceOutputEnabled: voiceEnabled,
    onAudioLevel: setAudioLevel,
    onUserTranscript: useCallback((chunk: string) => {
      const cleaned = chunk.trim();
      if (!cleaned) return;
      setLiveTranscript((prev) =>
        lastTranscriptSpeakerRef.current === 'user' ? `${prev} ${cleaned}`.trim() : cleaned
      );
      setLiveCommsFeed((prev) => {
        const isSameTurn = lastTranscriptSpeakerRef.current === 'user';
        lastTranscriptSpeakerRef.current = 'user';
        return {
          user: isSameTurn && prev?.user ? `${prev.user} ${cleaned}` : cleaned,
          jarvis: prev?.jarvis || '',
        };
      });
    }, []),
    onJarvisTranscript: useCallback((chunk: string) => {
      const cleaned = chunk.trim();
      if (!cleaned) return;
      setStatusCaption((prev) =>
        lastTranscriptSpeakerRef.current === 'jarvis'
          ? `${prev} ${cleaned}`.slice(-180)
          : cleaned
      );
      setLiveCommsFeed((prev) => {
        const isSameTurn = lastTranscriptSpeakerRef.current === 'jarvis';
        lastTranscriptSpeakerRef.current = 'jarvis';
        return {
          user: prev?.user || '',
          jarvis: isSameTurn && prev?.jarvis ? `${prev.jarvis} ${cleaned}` : cleaned,
        };
      });
    }, []),
    onTurnComplete: useCallback(() => {
      const snapshot = liveCommsRef.current;
      if (snapshot && (snapshot.user || snapshot.jarvis)) {
        if (snapshot.user) {
          pushMessage({ role: 'user', text: snapshot.user });
        }
        if (snapshot.jarvis) {
          pushMessage({
            role: 'assistant',
            title: 'J.A.R.V.I.S. · Live Voice',
            text: snapshot.jarvis,
          });
        }
        setLiveCommsFeed(null);
        setLiveTranscript('');
        lastTranscriptSpeakerRef.current = null;
      }
    }, [pushMessage]),
    onToolCall: useCallback(
      async (calls: JarvisToolCallPayload[]) => executeJarvisTools(calls, true),
      [executeJarvisTools]
    ),
    onError: useCallback((msg: string) => {
      setErrorMsg(msg);
      setStatusCaption(msg);
    }, []),
  });

  useEffect(() => {
    liveStatusRef.current = liveStatus;
    if (liveStatus === 'connected') {
      setStatusCaption('Live voice active. Speak naturally, Sir.');
    } else if (liveStatus === 'connecting') {
      setStatusCaption('Connecting live voice...');
    }
  }, [liveStatus]);

  const stopAudioMonitor = useCallback(() => {
    if (audioRafRef.current) {
      cancelAnimationFrame(audioRafRef.current);
      audioRafRef.current = null;
    }
    if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach((t) => t.stop());
      audioStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore
    }
    recognitionRef.current = null;
    stopAudioMonitor();
    setIsListening(false);
    setLiveTranscript('');
  }, [stopAudioMonitor]);

  const handleDirectCommand = useCallback(
    async (rawCommand: string) => {
      const trimmed = rawCommand.trim();
      if (!trimmed) return;

      if (liveStatusRef.current === 'connected' && sendLiveText(trimmed)) {
        setLiveCommsFeed((prev) => ({ user: trimmed, jarvis: prev?.jarvis || '' }));
        lastTranscriptSpeakerRef.current = 'user';
        setStatusCaption(`Sent to Live Core: "${trimmed}"`);
        return;
      }

      pushMessage({ role: 'user', text: trimmed });

      try {
        setStatusCaption('Processing your question, Sir...');
        const historyPayload = messagesRef.current.slice(-8).map((m) => ({
          role: m.role,
          text: m.text,
        }));

        const res = await postJson<DirectCommandResponse>('/api/jarvis/command', {
          command: trimmed,
          activeProtocol: hudView === 'maps' ? 'recon' : hudView === 'tools' ? activeTool : hudView,
          history: historyPayload,
          deviceContext: buildDeviceContextSummary(),
        });

        if (res.action) {
          appendHistory('command', res.directiveTitle, res.summary);
          await executeJarvisTools([res.action], false, trimmed);
          return;
        }

        setHudView('command');
        const fullText = (res.fullAnswer || res.summary || '').trim();
        pushMessage({
          role: 'assistant',
          title: res.directiveTitle || 'J.A.R.V.I.S.',
          text: fullText,
          webSources: res.webSources,
        });
        appendHistory('command', res.directiveTitle, res.summary);
        announce(res.voiceSummary);
      } catch {
        setStatusCaption('Unable to process request.');
      }
    },
    [
      activeTool,
      announce,
      appendHistory,
      buildDeviceContextSummary,
      executeJarvisTools,
      hudView,
      postJson,
      pushMessage,
      sendLiveText,
    ]
  );

  const handleCaptureAndAnalyzeDevice = useCallback(
    async (target: 'camera' | 'screen' | 'auto') => {
      const snap = await device.captureSnapshot(target);
      if (!snap.ok) {
        setErrorMsg(snap.error);
        return;
      }
      setScannerPreview(snap.dataUrl);
      setScannerMimeType(snap.mimeType);
      setHudView('command');
      pushMessage({
        role: 'user',
        text: `Analyze captured ${snap.source} view.`,
      });
      await runDeviceFollowUpAnalysis({
        userCommand: `Describe and analyze what is shown in this live ${snap.source} capture, and highlight anything important.`,
        actionName: 'capture_camera_or_screen',
        resultText: `Live ${snap.source} snapshot captured.`,
        imageBase64: snap.dataUrl,
        mimeType: snap.mimeType,
        title: `J.A.R.V.I.S. · ${snap.source === 'screen' ? 'Screen' : 'Camera'} Vision`,
      });
    },
    [device, pushMessage, runDeviceFollowUpAnalysis]
  );

  const handleInspectWorkspaceFile = useCallback(
    async (file: LocalWorkspaceFile) => {
      const res = await device.readWorkspaceFile(file.path);
      setHudView('command');
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      pushMessage({ role: 'user', text: `Inspect and summarize ${res.file.path}` });
      await runDeviceFollowUpAnalysis({
        userCommand: `Inspect, summarize, and highlight any key insights or issues in "${res.file.path}".`,
        actionName: 'read_workspace_file',
        resultText: `File: ${res.file.path}\n\n${res.content}`,
        title: `J.A.R.V.I.S. · ${res.file.name}`,
      });
    },
    [device, pushMessage, runDeviceFollowUpAnalysis]
  );

  const handleAnalyzeClipboardText = useCallback(
    async (text: string) => {
      setHudView('command');
      pushMessage({ role: 'user', text: 'Analyze my clipboard contents.' });
      await runDeviceFollowUpAnalysis({
        userCommand: 'Summarize or help with the following text from my clipboard.',
        actionName: 'read_clipboard',
        resultText: text,
        title: 'J.A.R.V.I.S. · Clipboard',
      });
    },
    [pushMessage, runDeviceFollowUpAnalysis]
  );

  const startListening = useCallback(async () => {
    if (!speechCtor) return;
    if (liveStatusRef.current !== 'disconnected') {
      stopLive();
    }
    stopJarvisSpeech();
    setIsSpeaking(false);

    try {
      if (navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        audioStreamRef.current = stream;
        const ctx = new AudioContext();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        const sample = () => {
          analyser.getByteFrequencyData(dataArray);
          const avg = dataArray.reduce((sum, v) => sum + v, 0) / dataArray.length;
          setAudioLevel(Math.min(1, avg / 95));
          audioRafRef.current = requestAnimationFrame(sample);
        };
        sample();
      }
    } catch {
      // SpeechRecognition works without analyser
    }

    const recognition = new speechCtor();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onresult = (event) => {
      let interim = '';
      let finalStr = '';
      for (let i = 0; i < event.results.length; i++) {
        const item = event.results[i];
        const txt = item[0]?.transcript ?? '';
        if (item.isFinal) finalStr += txt;
        else interim += txt;
      }
      setLiveTranscript(finalStr || interim);
      if (finalStr.trim()) {
        stopListening();
        void handleDirectCommand(finalStr.trim());
      }
    };

    recognition.onerror = () => stopListening();
    recognition.onend = () => stopListening();

    recognitionRef.current = recognition;
    setIsListening(true);
    setStatusCaption('Listening, Sir...');
    recognition.start();
  }, [handleDirectCommand, speechCtor, stopListening, stopLive]);

  const toggleLiveVoice = () => {
    setErrorMsg(null);
    if (liveStatus === 'disconnected') {
      stopListening();
      stopJarvisSpeech();
      setIsSpeaking(false);
      setLiveCommsFeed(null);
      setLiveTranscript('');
      lastTranscriptSpeakerRef.current = null;
      void startLive();
    } else {
      stopLive();
      setLiveTranscript('');
      setStatusCaption('Live voice closed, Sir.');
    }
  };

  const toggleListening = () => {
    if (isListening) stopListening();
    else void startListening();
  };

  const toggleVoice = () => {
    setVoiceEnabled((prev) => {
      const next = !prev;
      if (!next) {
        stopJarvisSpeech();
        setIsSpeaking(false);
      }
      return next;
    });
  };

  useEffect(() => {
    return () => {
      stopListening();
      stopLive();
      stopJarvisSpeech();
    };
  }, [stopListening, stopLive]);

  const handleDeleteArchive = (id: string) => {
    setMissionArchive((prev) => prev.filter((item) => item.id !== id));
  };

  if (!booted) {
    return <BootSequence onEngage={handleEngage} />;
  }

  const effectiveSpeaking = isSpeaking || isModelSpeaking;
  const effectiveListening =
    isListening || (liveStatus === 'connected' && !isModelSpeaking);

  const coreState: CoreActivityState = isProcessing
    ? 'processing'
    : effectiveSpeaking
      ? 'speaking'
      : effectiveListening
        ? 'listening'
        : isTyping
          ? 'typing'
          : 'idle';

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
      className="min-h-screen w-full bg-[#03070C] hud-grid-bg text-[#DFF7FF] flex flex-col relative overflow-x-hidden"
    >
      <div className="hud-scanlines fixed inset-0 z-30" />

      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Clean 3-Zone Top Bar */}
      <header className="relative z-20 flex items-center justify-between gap-8 px-4 sm:px-6 py-3 border-b border-[#00F0FF]/25 bg-[#03070C]/90 backdrop-blur-sm">
        <span className="font-hud text-lg font-bold tracking-[0.22em] text-[#E6FAFF] hud-glow-text whitespace-nowrap shrink-0">
          J.A.R.V.I.S.
        </span>

        <nav className="hidden md:flex items-center gap-6">
          {NAV_VIEWS.map((item) => {
            const active = hudView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setHudView(item.id)}
                className={`font-hud text-xs tracking-[0.14em] py-1 border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-[#00F0FF] text-[#00F0FF] hud-glow-text'
                    : 'border-transparent text-[#8FD4E6] hover:text-[#E6FAFF]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => {
            stopJarvisSpeech();
            stopListening();
            stopLive();
            setBooted(false);
          }}
          className="inline-flex items-center gap-2 px-3.5 py-1.5 border border-[#00F0FF]/40 hover:border-[#00F0FF] bg-[#00F0FF]/10 text-xs font-mono-hud text-[#E6FAFF] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5 text-[#00F0FF]" />
          Reboot
        </button>
      </header>

      {/* Mobile Navigation Strip */}
      <div className="md:hidden relative z-20 flex items-center justify-around border-b border-[#00F0FF]/15 bg-[#040A12] px-2 py-1.5">
        {NAV_VIEWS.map((item) => {
          const active = hudView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setHudView(item.id)}
              className={`px-3 py-1 font-hud text-xs cursor-pointer whitespace-nowrap shrink-0 ${
                active ? 'text-[#00F0FF] border-b border-[#00F0FF]' : 'text-[#8FD4E6]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Main Content Stage */}
      <main className="relative z-20 flex-1 flex flex-col gap-3 p-3 sm:p-4 max-w-[1440px] w-full mx-auto min-h-0">
        {hudView === 'command' && (
          <CommandView
            coreState={coreState}
            audioLevel={audioLevel}
            statusCaption={statusCaption}
            liveStatus={liveStatus}
            voiceEnabled={voiceEnabled}
            isProcessing={isProcessing}
            errorMsg={errorMsg}
            messages={messages}
            liveCommsFeed={liveStatus !== 'disconnected' ? liveCommsFeed : null}
            activeTimers={device.timers}
            onToggleLive={toggleLiveVoice}
            onToggleVoice={toggleVoice}
            onQuickPrompt={(prompt) => void handleDirectCommand(prompt)}
            onOpenMaps={() => setHudView('maps')}
            onClearChat={() => setMessages([])}
          />
        )}

        {hudView === 'maps' && (
          <div className="flex-1 flex flex-col gap-3 min-h-0">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-mono-hud text-[#8FD4E6]">
                Real-Time Google Maps Search & Turn-by-Turn Navigation
              </p>
              <button
                type="button"
                disabled={!canSaveActive}
                onClick={() => handleSaveMissionArchive()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 border border-[#00F0FF]/45 hover:border-[#00F0FF] disabled:opacity-35 bg-[#00F0FF]/10 text-xs font-mono-hud text-[#E6FAFF] transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
              >
                <Save className="w-3.5 h-3.5 text-[#00F0FF]" />
                {justSaved ? 'Saved' : 'Save to Archive'}
              </button>
            </div>

            <div className="flex-1 flex flex-col lg:flex-row gap-4 min-h-0">
              <div className="flex-1 min-w-0 flex flex-col min-h-0">
                <GeoReconWorkbench
                  isProcessing={isProcessing}
                  onUserTyping={handleUserTyping}
                  places={reconPlaces}
                  selectedPlaceId={selectedPlaceId}
                  onSelectPlace={setSelectedPlaceId}
                  onPlacesFound={setReconPlaces}
                  onRouteComputed={setReconRoute}
                  onRunMapsAgent={handleRunMapsAgent}
                  onError={setErrorMsg}
                  pendingAction={pendingReconAction}
                  onActionResolved={handleReconActionResolved}
                />
              </div>

              <TacticalIntelPanel
                protocol="recon"
                isProcessing={isProcessing}
                errorMsg={errorMsg}
                liveCommsFeed={liveStatus !== 'disconnected' ? liveCommsFeed : null}
                strategistData={strategistData}
                wingmanData={wingmanData}
                scannerData={scannerData}
                sandboxQuest={sandboxQuest}
                sandboxVerify={sandboxVerify}
                reconAgent={reconAgent}
                reconPlaces={reconPlaces}
                reconRoute={reconRoute}
                selectedPlaceId={selectedPlaceId}
                onSelectPlace={setSelectedPlaceId}
                directCommand={directCommand}
                intelHistory={intelHistory}
                onSwitchProtocol={(mode) => {
                  if (mode === 'recon') setHudView('maps');
                  else {
                    setActiveTool(mode);
                    setHudView('tools');
                  }
                }}
                onClearHistory={() => setIntelHistory([])}
              />
            </div>
          </div>
        )}

        {hudView === 'tools' && (
          <ToolsView
            activeTool={activeTool}
            onSelectTool={setActiveTool}
            isProcessing={isProcessing}
            errorMsg={errorMsg}
            onUserTyping={handleUserTyping}
            onRunStrategist={(input, focusArea) => {
              void handleRunStrategist(input, focusArea);
            }}
            onRunWingman={(transcript, scenario) => {
              void handleRunWingman(transcript, scenario);
            }}
            scannerPreview={scannerPreview}
            onImageSelected={(dataUrl, mimeType) => {
              setScannerPreview(dataUrl);
              setScannerMimeType(mimeType);
              setScannerData(null);
              setStatusCaption('Image loaded. Ready to scan, Sir.');
            }}
            onRunScanner={handleRunScanner}
            activeQuest={sandboxQuest}
            sandboxCode={sandboxCode}
            onSandboxCodeChange={setSandboxCode}
            onGenerateQuest={(domain, difficulty) => {
              void handleGenerateQuest(domain, difficulty);
            }}
            onVerifySandbox={() => {
              void handleVerifySandbox();
            }}
            strategistData={strategistData}
            wingmanData={wingmanData}
            scannerData={scannerData}
            sandboxVerify={sandboxVerify}
            reconAgent={reconAgent}
            reconPlaces={reconPlaces}
            reconRoute={reconRoute}
            selectedPlaceId={selectedPlaceId}
            onSelectPlace={setSelectedPlaceId}
            directCommand={directCommand}
            intelHistory={intelHistory}
            onSwitchProtocol={(mode) => {
              if (mode === 'recon') setHudView('maps');
              else setActiveTool(mode);
            }}
            onClearHistory={() => setIntelHistory([])}
            canSaveActive={canSaveActive}
            justSaved={justSaved}
            onSaveActive={() => handleSaveMissionArchive()}
          />
        )}

        {hudView === 'device' && (
          <DeviceView
            diagnostics={device.diagnostics}
            cameraStream={device.cameraStream}
            screenStream={device.screenStream}
            workspaceFiles={device.workspaceFiles}
            timers={device.timers}
            lastClipboardRead={device.lastClipboardRead}
            onRefreshDiagnostics={() => void device.refreshDiagnostics()}
            onRequestGeolocation={() => void device.requestGeolocation()}
            onRequestNotifications={() => void device.requestNotifications()}
            onToggleFullscreen={() => void device.toggleFullscreen()}
            onStartCamera={device.startCamera}
            onStopCamera={device.stopCamera}
            onStartScreenShare={device.startScreenShare}
            onStopScreenShare={device.stopScreenShare}
            onCaptureAndAnalyze={(target) => void handleCaptureAndAnalyzeDevice(target)}
            onConnectFolder={device.connectFolderViaPicker}
            onIngestFiles={(files, label) => {
              device.ingestFileList(files, label);
            }}
            onInspectWorkspaceFile={(file) => void handleInspectWorkspaceFile(file)}
            onReadClipboard={device.readClipboard}
            onAnalyzeClipboard={(txt) => void handleAnalyzeClipboardText(txt)}
            onAddTimer={(label, sec) => {
              device.addTimer(label, sec);
            }}
            onRemoveTimer={device.removeTimer}
          />
        )}

        {hudView === 'archive' && (
          <ArchiveView
            records={missionArchive}
            onRestore={handleRestoreArchive}
            onExportOne={downloadTacticalReport}
            onExportAll={() => downloadAllArchiveReports(missionArchive)}
            onDelete={handleDeleteArchive}
          />
        )}
      </main>

      {/* Unified Bottom Ask & Voice Console */}
      <div className="relative z-20 px-3 sm:px-4 pb-3 max-w-[1440px] w-full mx-auto">
        <CommandConsoleBar
          liveStatus={liveStatus}
          isListening={isListening}
          speechSupported={Boolean(speechCtor)}
          voiceEnabled={voiceEnabled}
          isProcessing={isProcessing}
          liveTranscript={liveTranscript}
          onToggleLive={toggleLiveVoice}
          onToggleListening={toggleListening}
          onToggleVoice={toggleVoice}
          onSubmitCommand={(cmd) => void handleDirectCommand(cmd)}
          onTyping={handleUserTyping}
        />
      </div>
    </motion.div>
  );
}
