import { useEffect, useRef, useState } from 'react';
import {
  BatteryCharging,
  Bell,
  Camera,
  ClipboardCheck,
  Cpu,
  FileCode2,
  FolderOpen,
  HardDrive,
  Maximize2,
  Minimize2,
  Monitor,
  Navigation,
  Plus,
  RefreshCw,
  ScanEye,
  Timer,
  Trash2,
  Wifi,
} from 'lucide-react';
import type {
  DeviceDiagnosticsSnapshot,
  JarvisTimerItem,
  LocalWorkspaceFile,
} from '../types/jarvis';

interface DeviceViewProps {
  diagnostics: DeviceDiagnosticsSnapshot;
  cameraStream: MediaStream | null;
  screenStream: MediaStream | null;
  workspaceFiles: LocalWorkspaceFile[];
  timers: JarvisTimerItem[];
  lastClipboardRead: string | null;
  onRefreshDiagnostics: () => void;
  onRequestGeolocation: () => void;
  onRequestNotifications: () => void;
  onToggleFullscreen: () => void;
  onStartCamera: () => Promise<{ ok: boolean; message: string }>;
  onStopCamera: () => void;
  onStartScreenShare: () => Promise<{ ok: boolean; message: string }>;
  onStopScreenShare: () => void;
  onCaptureAndAnalyze: (target: 'camera' | 'screen' | 'auto') => void;
  onConnectFolder: () => Promise<{ ok: boolean; needsInputFallback?: boolean; message: string }>;
  onIngestFiles: (files: FileList, folderLabel?: string) => void;
  onInspectWorkspaceFile: (file: LocalWorkspaceFile) => void;
  onReadClipboard: () => Promise<{ ok: boolean; text?: string; message: string }>;
  onAnalyzeClipboard: (text: string) => void;
  onAddTimer: (label: string, seconds: number) => void;
  onRemoveTimer: (id: string) => void;
}

function formatClockSeconds(total: number): string {
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function DeviceView({
  diagnostics,
  cameraStream,
  screenStream,
  workspaceFiles,
  timers,
  lastClipboardRead,
  onRefreshDiagnostics,
  onRequestGeolocation,
  onRequestNotifications,
  onToggleFullscreen,
  onStartCamera,
  onStopCamera,
  onStartScreenShare,
  onStopScreenShare,
  onCaptureAndAnalyze,
  onConnectFolder,
  onIngestFiles,
  onInspectWorkspaceFile,
  onReadClipboard,
  onAnalyzeClipboard,
  onAddTimer,
  onRemoveTimer,
}: DeviceViewProps) {
  const [sensorStatus, setSensorStatus] = useState<string | null>(null);
  const [timerLabel, setTimerLabel] = useState('Focus Timer');
  const [timerMinutes, setTimerMinutes] = useState('5');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const filesInputRef = useRef<HTMLInputElement | null>(null);

  const activeStream = screenStream || cameraStream;
  const activeFeedType: 'screen' | 'camera' | null = screenStream
    ? 'screen'
    : cameraStream
      ? 'camera'
      : null;

  useEffect(() => {
    if (folderInputRef.current) {
      folderInputRef.current.setAttribute('webkitdirectory', '');
      folderInputRef.current.setAttribute('directory', '');
    }
  }, []);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.srcObject = activeStream;
    if (activeStream) {
      void el.play().catch(() => {});
    }
  }, [activeStream]);

  const handleFolderClick = async () => {
    const res = await onConnectFolder();
    if (res.needsInputFallback) {
      folderInputRef.current?.click();
    } else {
      setSensorStatus(res.message);
    }
  };

  const handleCameraToggle = async () => {
    if (cameraStream) {
      onStopCamera();
      setSensorStatus('Camera feed closed.');
    } else {
      const res = await onStartCamera();
      setSensorStatus(res.message);
    }
  };

  const handleScreenToggle = async () => {
    if (screenStream) {
      onStopScreenShare();
      setSensorStatus('Screen share closed.');
    } else {
      const res = await onStartScreenShare();
      setSensorStatus(res.message);
    }
  };

  const handleReadClipboardClick = async () => {
    const res = await onReadClipboard();
    setSensorStatus(res.message);
  };

  const handleCreateTimer = () => {
    const mins = Number(timerMinutes);
    if (Number.isNaN(mins) || mins <= 0) return;
    onAddTimer(timerLabel.trim() || 'Timer', Math.round(mins * 60));
  };

  return (
    <div className="flex-1 flex flex-col gap-3 min-h-0">
      {/* Header Bar */}
      <div className="hud-panel hud-brackets px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-hud text-xs sm:text-sm tracking-[0.14em] text-[#E6FAFF]">
            Device & System Operations
          </h2>
          <p className="text-xs text-[#8FD4E6]">
            Grant browser permissions here so J.A.R.V.I.S. can read live sensors, vision feeds, files, and clipboard on command.
          </p>
        </div>
        <button
          type="button"
          onClick={onRefreshDiagnostics}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#00F0FF]/40 hover:border-[#00F0FF] bg-[#00F0FF]/10 text-xs font-mono-hud text-[#E6FAFF] cursor-pointer whitespace-nowrap shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5 text-[#00F0FF]" />
          Refresh Sensors
        </button>
      </div>

      {sensorStatus && (
        <div className="border border-[#00F0FF]/35 bg-[#04101D] px-3.5 py-2 text-xs font-mono-hud text-[#00F0FF]">
          {sensorStatus}
        </div>
      )}

      {/* 4 Real Hardware & Permission Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="hud-panel p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs font-mono-hud text-[#00F0FF]">
            <span className="inline-flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5" />
              COMPUTE & POWER
            </span>
            <BatteryCharging className="w-3.5 h-3.5 text-[#FFB800]" />
          </div>
          <div className="text-sm text-[#E6FAFF] font-mono-hud">
            {diagnostics.batteryLevelPct !== null
              ? `${diagnostics.batteryLevelPct}% ${diagnostics.batteryCharging ? '· Charging' : '· On Battery'}`
              : 'Power: AC / Restricted'}
          </div>
          <div className="text-xs text-[#8FD4E6]">
            {diagnostics.cpuCores ? `${diagnostics.cpuCores} Logical Cores` : 'CPU N/A'}
            {diagnostics.memoryGb ? ` · ~${diagnostics.memoryGb} GB RAM` : ''}
          </div>
        </div>

        <div className="hud-panel p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs font-mono-hud text-[#00F0FF]">
            <span className="inline-flex items-center gap-1.5">
              <Wifi className="w-3.5 h-3.5" />
              NETWORK & STORAGE
            </span>
            <HardDrive className="w-3.5 h-3.5 text-[#00F0FF]" />
          </div>
          <div className="text-sm text-[#E6FAFF] font-mono-hud">
            {diagnostics.online ? 'Online' : 'Offline'}
            {diagnostics.networkType ? ` · ${diagnostics.networkType.toUpperCase()}` : ''}
            {diagnostics.downlinkMbps ? ` (${diagnostics.downlinkMbps} Mbps)` : ''}
          </div>
          <div className="text-xs text-[#8FD4E6]">
            {diagnostics.storageQuotaMb !== null
              ? `App Storage: ${diagnostics.storageUsedMb ?? 0} / ${diagnostics.storageQuotaMb} MB`
              : diagnostics.userAgentSummary}
          </div>
        </div>

        <div className="hud-panel p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs font-mono-hud text-[#00F0FF]">
            <span className="inline-flex items-center gap-1.5">
              <Navigation className="w-3.5 h-3.5" />
              GPS & DISPLAY
            </span>
            <button
              type="button"
              onClick={onToggleFullscreen}
              className="text-[#8FD4E6] hover:text-[#00F0FF] cursor-pointer"
              title="Toggle fullscreen"
            >
              {diagnostics.isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
          <div className="text-sm text-[#E6FAFF] font-mono-hud truncate">
            {diagnostics.geolocation.status === 'granted' &&
            typeof diagnostics.geolocation.lat === 'number'
              ? `${diagnostics.geolocation.lat.toFixed(4)}, ${diagnostics.geolocation.lng?.toFixed(4)}`
              : `Display ${diagnostics.screenResolution}`}
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-[#8FD4E6]">
              GPS: {diagnostics.geolocation.status}
            </span>
            <button
              type="button"
              onClick={onRequestGeolocation}
              className="text-xs font-mono-hud text-[#00F0FF] hover:underline cursor-pointer"
            >
              Lock GPS
            </button>
          </div>
        </div>

        <div className="hud-panel p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs font-mono-hud text-[#00F0FF]">
            <span className="inline-flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5" />
              MEDIA & ALERTS
            </span>
          </div>
          <div className="text-sm text-[#E6FAFF] font-mono-hud">
            {diagnostics.mediaDevices.cameras} Cam · {diagnostics.mediaDevices.microphones} Mic ·{' '}
            {diagnostics.mediaDevices.speakers} Audio
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-[#8FD4E6]">
              Alerts: {diagnostics.notificationPermission}
            </span>
            {diagnostics.notificationPermission !== 'granted' && (
              <button
                type="button"
                onClick={onRequestNotifications}
                className="text-xs font-mono-hud text-[#FFB800] hover:underline cursor-pointer"
              >
                Enable Alerts
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main 2-Column Interactive Device Deck */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-4 min-h-0">
        {/* Left: Live Camera & Screen Vision Feed */}
        <section className="hud-panel hud-brackets p-4 flex flex-col gap-3 min-h-[320px]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#00F0FF]/20 pb-2.5">
            <div className="flex items-center gap-2">
              <Camera className="w-4 h-4 text-[#00F0FF]" />
              <h3 className="font-hud text-xs sm:text-sm tracking-wider text-[#E6FAFF]">
                Camera & Screen Vision
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCameraToggle()}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 border text-xs font-mono-hud cursor-pointer whitespace-nowrap ${
                  cameraStream
                    ? 'border-[#FFB800] bg-[#FFB800]/15 text-[#FFB800]'
                    : 'border-[#00F0FF]/40 bg-[#00F0FF]/10 text-[#E6FAFF] hover:border-[#00F0FF]'
                }`}
              >
                <Camera className="w-3.5 h-3.5" />
                {cameraStream ? 'Stop Camera' : 'Enable Camera'}
              </button>

              <button
                type="button"
                onClick={() => void handleScreenToggle()}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 border text-xs font-mono-hud cursor-pointer whitespace-nowrap ${
                  screenStream
                    ? 'border-[#FFB800] bg-[#FFB800]/15 text-[#FFB800]'
                    : 'border-[#00F0FF]/40 bg-[#00F0FF]/10 text-[#E6FAFF] hover:border-[#00F0FF]'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                {screenStream ? 'Stop Screen' : 'Share Screen'}
              </button>
            </div>
          </div>

          <div className="relative flex-1 min-h-[210px] border border-[#00F0FF]/25 bg-[#02060B] flex items-center justify-center overflow-hidden">
            {activeStream ? (
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                className="w-full h-full max-h-[280px] object-contain"
              />
            ) : (
              <div className="text-center p-6 space-y-2">
                <ScanEye className="w-8 h-8 text-[#00F0FF]/60 mx-auto" />
                <p className="text-xs text-[#8FD4E6] max-w-xs leading-relaxed">
                  Enable your camera or share your screen so J.A.R.V.I.S. can see and analyze it whenever you ask.
                </p>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-mono-hud text-[#8FD4E6]">
              {activeFeedType
                ? `Active Feed: ${activeFeedType.toUpperCase()}`
                : 'No live video feed'}
            </span>
            <button
              type="button"
              disabled={!activeFeedType}
              onClick={() => activeFeedType && onCaptureAndAnalyze(activeFeedType)}
              className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#00F0FF] bg-[#00F0FF]/15 hover:bg-[#00F0FF]/25 disabled:opacity-35 text-xs font-hud tracking-wider text-[#E6FAFF] cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
            >
              <ScanEye className="w-3.5 h-3.5 text-[#00F0FF]" />
              Capture & Analyze
            </button>
          </div>
        </section>

        {/* Right: Local Workspace Files, Clipboard & Active Timers */}
        <section className="hud-panel hud-brackets p-4 flex flex-col gap-3 min-h-[320px] overflow-y-auto hud-scroll">
          {/* Local Files */}
          <div className="space-y-2.5 border-b border-[#00F0FF]/20 pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FolderOpen className="w-4 h-4 text-[#00F0FF]" />
                <h3 className="font-hud text-xs sm:text-sm tracking-wider text-[#E6FAFF]">
                  Local Files ({workspaceFiles.length})
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleFolderClick()}
                  className="px-3 py-1.5 border border-[#00F0FF]/45 hover:border-[#00F0FF] bg-[#00F0FF]/10 text-xs font-mono-hud text-[#E6FAFF] cursor-pointer whitespace-nowrap"
                >
                  Connect Folder
                </button>
                <button
                  type="button"
                  onClick={() => filesInputRef.current?.click()}
                  className="px-3 py-1.5 border border-[#00F0FF]/25 hover:border-[#00F0FF] text-xs font-mono-hud text-[#8FD4E6] cursor-pointer whitespace-nowrap"
                >
                  Pick Files
                </button>
              </div>
              <input
                ref={folderInputRef}
                type="file"
                multiple
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    onIngestFiles(e.target.files);
                    setSensorStatus(`Loaded ${e.target.files.length} workspace files.`);
                  }
                }}
                className="hidden"
              />
              <input
                ref={filesInputRef}
                type="file"
                multiple
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    onIngestFiles(e.target.files, 'Picked Files');
                    setSensorStatus(`Loaded ${e.target.files.length} files.`);
                  }
                }}
                className="hidden"
              />
            </div>

            {workspaceFiles.length > 0 ? (
              <div className="max-h-36 overflow-y-auto hud-scroll space-y-1.5 pr-1">
                {workspaceFiles.slice(0, 40).map((f) => (
                  <div
                    key={f.id}
                    className="flex items-center justify-between gap-2 border border-[#00F0FF]/18 bg-[#040B14] px-2.5 py-1.5 text-xs"
                  >
                    <span className="inline-flex items-center gap-2 text-[#E6FAFF] truncate min-w-0">
                      <FileCode2 className="w-3.5 h-3.5 text-[#00F0FF] shrink-0" />
                      <span className="truncate" title={f.path}>
                        {f.path}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => onInspectWorkspaceFile(f)}
                      className="text-[11px] font-mono-hud text-[#00F0FF] hover:underline shrink-0 cursor-pointer"
                    >
                      Ask J.A.R.V.I.S.
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#8FD4E6]">
                Connect a project folder or files so J.A.R.V.I.S. can read, explain, or debug them when you ask.
              </p>
            )}
          </div>

          {/* Clipboard */}
          <div className="space-y-2 border-b border-[#00F0FF]/20 pb-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-hud text-xs tracking-wider text-[#E6FAFF]">
                <ClipboardCheck className="w-4 h-4 text-[#00F0FF]" />
                Clipboard Access
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleReadClipboardClick()}
                  className="px-2.5 py-1 border border-[#00F0FF]/40 hover:border-[#00F0FF] text-xs font-mono-hud text-[#00F0FF] cursor-pointer"
                >
                  Read Clipboard
                </button>
                {lastClipboardRead && (
                  <button
                    type="button"
                    onClick={() => onAnalyzeClipboard(lastClipboardRead)}
                    className="px-2.5 py-1 border border-[#FFB800]/50 hover:border-[#FFB800] text-xs font-mono-hud text-[#FFB800] cursor-pointer"
                  >
                    Analyze Text
                  </button>
                )}
              </div>
            </div>
            {lastClipboardRead !== null && (
              <div className="border border-[#00F0FF]/18 bg-[#040B14] p-2 text-xs text-[#9CDCEB] max-h-16 overflow-y-auto hud-scroll whitespace-pre-wrap">
                {lastClipboardRead || '(Clipboard empty)'}
              </div>
            )}
          </div>

          {/* Active Timers & Reminders */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-hud text-xs tracking-wider text-[#E6FAFF]">
                <Timer className="w-4 h-4 text-[#FFB800]" />
                Active Timers ({timers.length})
              </span>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={timerLabel}
                onChange={(e) => setTimerLabel(e.target.value)}
                placeholder="Reminder label"
                className="flex-1 min-w-0 bg-[#040B14] border border-[#00F0FF]/25 px-2.5 py-1.5 text-xs text-[#E6FAFF] focus:border-[#00F0FF] focus:outline-none"
              />
              <input
                type="number"
                min="1"
                max="1440"
                value={timerMinutes}
                onChange={(e) => setTimerMinutes(e.target.value)}
                className="w-16 bg-[#040B14] border border-[#00F0FF]/25 px-2 py-1.5 text-xs font-mono-hud text-[#E6FAFF] focus:border-[#00F0FF] focus:outline-none"
              />
              <span className="text-xs font-mono-hud text-[#8FD4E6]">min</span>
              <button
                type="button"
                onClick={handleCreateTimer}
                className="inline-flex items-center gap-1 px-3 py-1.5 border border-[#FFB800]/50 hover:border-[#FFB800] bg-[#FFB800]/10 text-xs font-mono-hud text-[#FFB800] cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Start
              </button>
            </div>

            {timers.length > 0 && (
              <div className="space-y-1.5 max-h-32 overflow-y-auto hud-scroll pr-1">
                {timers.map((t) => (
                  <div
                    key={t.id}
                    className={`flex items-center justify-between gap-2 border px-2.5 py-1.5 text-xs ${
                      t.completed
                        ? 'border-[#FFB800] bg-[#1A1304] text-[#FFB800]'
                        : 'border-[#00F0FF]/25 bg-[#040B14] text-[#E6FAFF]'
                    }`}
                  >
                    <span className="truncate">{t.label}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono-hud font-semibold">
                        {t.completed ? 'DONE' : formatClockSeconds(t.remainingSeconds)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemoveTimer(t.id)}
                        className="text-[#8FD4E6]/70 hover:text-[#FF6B81] cursor-pointer"
                        title="Remove timer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
