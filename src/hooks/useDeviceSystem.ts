import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  DeviceDiagnosticsSnapshot,
  JarvisTimerItem,
  LocalWorkspaceFile,
} from '../types/jarvis';

interface BatteryManagerLike extends EventTarget {
  level: number;
  charging: boolean;
}

interface NetworkInfoLike {
  effectiveType?: string;
  downlink?: number;
}

interface NavigatorExtended extends Navigator {
  deviceMemory?: number;
  connection?: NetworkInfoLike;
  getBattery?: () => Promise<BatteryManagerLike>;
}

interface WindowWithFsPickers extends Window {
  showDirectoryPicker?: (opts?: { mode?: 'read' | 'readwrite' }) => Promise<FileSystemDirectoryHandle>;
}

function playHudChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const tones = [880, 1174.66, 1318.51];
    tones.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.26);
    });
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 1000);
  } catch {
    // Ignore Web Audio errors
  }
}

export function useDeviceSystem(options?: {
  onTimerComplete?: (timer: JarvisTimerItem) => void;
}) {
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const [workspaceFolderName, setWorkspaceFolderName] = useState<string | null>(null);
  const [workspaceFiles, setWorkspaceFiles] = useState<LocalWorkspaceFile[]>([]);
  const [timers, setTimers] = useState<JarvisTimerItem[]>([]);
  const [lastClipboardRead, setLastClipboardRead] = useState<string | null>(null);

  const [geoState, setGeoState] = useState<DeviceDiagnosticsSnapshot['geolocation']>(() => ({
    status: typeof navigator !== 'undefined' && navigator.geolocation ? 'idle' : 'unsupported',
  }));

  const [batteryState, setBatteryState] = useState<{
    levelPct: number | null;
    charging: boolean | null;
  }>({ levelPct: null, charging: null });

  const [storageState, setStorageState] = useState<{
    usedMb: number | null;
    quotaMb: number | null;
  }>({ usedMb: null, quotaMb: null });

  const [mediaCounts, setMediaCounts] = useState<DeviceDiagnosticsSnapshot['mediaDevices']>({
    cameras: 0,
    microphones: 0,
    speakers: 0,
    labels: [],
  });

  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );

  const dirHandleRef = useRef<FileSystemDirectoryHandle | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const workspaceFilesRef = useRef<LocalWorkspaceFile[]>([]);
  const onTimerCompleteRef = useRef(options?.onTimerComplete);

  useEffect(() => {
    onTimerCompleteRef.current = options?.onTimerComplete;
  }, [options?.onTimerComplete]);

  useEffect(() => {
    workspaceFilesRef.current = workspaceFiles;
  }, [workspaceFiles]);

  const refreshDiagnostics = useCallback(async () => {
    const nav = navigator as NavigatorExtended;

    if (typeof Notification !== 'undefined') {
      setNotifPerm(Notification.permission);
    }

    if (nav.storage?.estimate) {
      try {
        const est = await nav.storage.estimate();
        setStorageState({
          usedMb:
            typeof est.usage === 'number'
              ? Math.round((est.usage / (1024 * 1024)) * 10) / 10
              : null,
          quotaMb:
            typeof est.quota === 'number' ? Math.round(est.quota / (1024 * 1024)) : null,
        });
      } catch {
        // Ignore storage estimate failure
      }
    }

    if (nav.mediaDevices?.enumerateDevices) {
      try {
        const devs = await nav.mediaDevices.enumerateDevices();
        const cameras = devs.filter((d) => d.kind === 'videoinput').length;
        const microphones = devs.filter((d) => d.kind === 'audioinput').length;
        const speakers = devs.filter((d) => d.kind === 'audiooutput').length;
        const labels = devs
          .map((d) => d.label)
          .filter(Boolean)
          .slice(0, 8);
        setMediaCounts({ cameras, microphones, speakers, labels });
      } catch {
        // Ignore enumeration failure
      }
    }

    if (nav.getBattery) {
      try {
        const bat = await nav.getBattery();
        setBatteryState({
          levelPct: Math.round(bat.level * 100),
          charging: bat.charging,
        });
      } catch {
        // Battery API unavailable
      }
    }
  }, []);

  useEffect(() => {
    void refreshDiagnostics();

    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    document.addEventListener('fullscreenchange', onFs);

    const nav = navigator as NavigatorExtended;
    let batteryObj: BatteryManagerLike | null = null;
    const onBatteryChange = () => {
      if (batteryObj) {
        setBatteryState({
          levelPct: Math.round(batteryObj.level * 100),
          charging: batteryObj.charging,
        });
      }
    };

    if (nav.getBattery) {
      nav
        .getBattery()
        .then((bat) => {
          batteryObj = bat;
          onBatteryChange();
          bat.addEventListener('levelchange', onBatteryChange);
          bat.addEventListener('chargingchange', onBatteryChange);
        })
        .catch(() => {});
    }

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('fullscreenchange', onFs);
      if (batteryObj) {
        batteryObj.removeEventListener('levelchange', onBatteryChange);
        batteryObj.removeEventListener('chargingchange', onBatteryChange);
      }
    };
  }, [refreshDiagnostics]);

  // Real 1-second timer countdown loop
  useEffect(() => {
    if (timers.length === 0) return;
    const interval = window.setInterval(() => {
      setTimers((prev) =>
        prev.map((t) => {
          if (t.completed) return t;
          const nextRemaining = Math.max(0, t.remainingSeconds - 1);
          if (nextRemaining === 0) {
            playHudChime();
            if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
              try {
                new Notification('J.A.R.V.I.S. Timer Complete', {
                  body: `${t.label} (${t.totalSeconds}s) has finished, Sir.`,
                });
              } catch {
                // Ignore notification errors in restricted frames
              }
            }
            const finished: JarvisTimerItem = {
              ...t,
              remainingSeconds: 0,
              completed: true,
            };
            window.setTimeout(() => {
              onTimerCompleteRef.current?.(finished);
            }, 0);
            return finished;
          }
          return { ...t, remainingSeconds: nextRemaining };
        })
      );
    }, 1000);
    return () => window.clearInterval(interval);
  }, [timers.length]);

  const addTimer = useCallback((label: string, seconds: number): JarvisTimerItem => {
    const cleanSeconds = Math.max(1, Math.min(86400, Math.round(seconds)));
    const item: JarvisTimerItem = {
      id: `TMR-${Date.now().toString().slice(-5)}`,
      label: label.trim() || 'Countdown',
      totalSeconds: cleanSeconds,
      remainingSeconds: cleanSeconds,
      completed: false,
      createdAt: new Date().toLocaleTimeString('en-GB', {
        hour12: false,
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
    setTimers((prev) => [item, ...prev.slice(0, 9)]);
    return item;
  }, []);

  const removeTimer = useCallback((id: string) => {
    setTimers((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const requestGeolocation = useCallback((): Promise<DeviceDiagnosticsSnapshot['geolocation']> => {
    if (!navigator.geolocation) {
      const next: DeviceDiagnosticsSnapshot['geolocation'] = { status: 'unsupported' };
      setGeoState(next);
      return Promise.resolve(next);
    }
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const next: DeviceDiagnosticsSnapshot['geolocation'] = {
            status: 'granted',
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracyMeters: Math.round(pos.coords.accuracy),
          };
          setGeoState(next);
          resolve(next);
        },
        () => {
          const next: DeviceDiagnosticsSnapshot['geolocation'] = { status: 'denied' };
          setGeoState(next);
          resolve(next);
        },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    });
  }, []);

  const requestNotifications = useCallback(async (): Promise<string> => {
    if (typeof Notification === 'undefined') {
      setNotifPerm('unsupported');
      return 'Browser notifications are unsupported here.';
    }
    try {
      const perm = await Notification.requestPermission();
      setNotifPerm(perm);
      return `Notification permission is ${perm}.`;
    } catch {
      return 'Unable to request notifications in this frame.';
    }
  }, []);

  const toggleFullscreen = useCallback(
    async (
      mode: 'enter' | 'exit' | 'toggle' = 'toggle'
    ): Promise<{ ok: boolean; isFullscreen: boolean; message: string }> => {
      try {
        const currentlyFs = Boolean(document.fullscreenElement);
        if (mode === 'enter' || (mode === 'toggle' && !currentlyFs)) {
          await document.documentElement.requestFullscreen();
          setIsFullscreen(true);
          return { ok: true, isFullscreen: true, message: 'Entered fullscreen mode.' };
        }
        if (currentlyFs && (mode === 'exit' || mode === 'toggle')) {
          await document.exitFullscreen();
          setIsFullscreen(false);
          return { ok: true, isFullscreen: false, message: 'Exited fullscreen mode.' };
        }
        return { ok: true, isFullscreen: currentlyFs, message: 'Fullscreen state unchanged.' };
      } catch {
        return {
          ok: false,
          isFullscreen: Boolean(document.fullscreenElement),
          message: 'Fullscreen requires direct browser permission or is restricted by the frame.',
        };
      }
    },
    []
  );

  const stopCamera = useCallback(() => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((t) => t.stop());
      cameraStreamRef.current = null;
    }
    setCameraStream(null);
  }, []);

  const startCamera = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    if (!navigator.mediaDevices?.getUserMedia) {
      return { ok: false, message: 'Camera API is unavailable in this browser.' };
    }
    try {
      stopCamera();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      cameraStreamRef.current = stream;
      setCameraStream(stream);
      void refreshDiagnostics();
      return { ok: true, message: 'Camera feed activated.' };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Camera permission denied.',
      };
    }
  }, [refreshDiagnostics, stopCamera]);

  const stopScreenShare = useCallback(() => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    setScreenStream(null);
  }, []);

  const startScreenShare = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      return { ok: false, message: 'Screen capture is unavailable in this browser.' };
    }
    try {
      stopScreenShare();
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      stream.getVideoTracks().forEach((track) => {
        track.onended = () => {
          screenStreamRef.current = null;
          setScreenStream(null);
        };
      });
      screenStreamRef.current = stream;
      setScreenStream(stream);
      return { ok: true, message: 'Screen share feed activated.' };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Screen share was cancelled or blocked.',
      };
    }
  }, [stopScreenShare]);

  const captureSnapshot = useCallback(
    async (
      target: 'camera' | 'screen' | 'auto' = 'auto'
    ): Promise<
      | { ok: true; dataUrl: string; mimeType: string; source: 'camera' | 'screen' }
      | { ok: false; error: string }
    > => {
      let source: 'camera' | 'screen' | null = null;
      let stream: MediaStream | null = null;

      if (target === 'screen' || (target === 'auto' && screenStreamRef.current)) {
        stream = screenStreamRef.current;
        source = 'screen';
      } else if (target === 'camera' || (target === 'auto' && cameraStreamRef.current)) {
        stream = cameraStreamRef.current;
        source = 'camera';
      }

      if (!stream || !source) {
        return {
          ok: false,
          error:
            target === 'screen'
              ? 'Screen share is not active yet. Open Device tab and click Share Screen.'
              : 'No active camera or screen feed. Open Device tab and click Enable Camera or Share Screen.',
        };
      }

      const video = document.createElement('video');
      video.srcObject = stream;
      video.muted = true;
      video.playsInline = true;

      try {
        await video.play();
        if (video.videoWidth === 0) {
          await new Promise((r) => window.setTimeout(r, 150));
        }
        const width = video.videoWidth || 1280;
        const height = video.videoHeight || 720;
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          return { ok: false, error: 'Failed to allocate graphics buffer.' };
        }
        ctx.drawImage(video, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/png');
        return { ok: true, dataUrl, mimeType: 'image/png', source };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Snapshot capture failed.',
        };
      } finally {
        video.srcObject = null;
      }
    },
    []
  );

  const ingestFileList = useCallback((files: FileList | File[], folderName?: string) => {
    const arr = Array.from(files).slice(0, 200);
    if (arr.length === 0) return 0;

    const firstRel = (arr[0] as File & { webkitRelativePath?: string }).webkitRelativePath;
    const inferredFolder =
      folderName ||
      (firstRel && firstRel.includes('/') ? firstRel.split('/')[0] : 'Selected Files');

    const mapped: LocalWorkspaceFile[] = arr.map((f, idx) => {
      const rel = (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name;
      return {
        id: `WS-${Date.now()}-${idx}`,
        name: f.name,
        path: rel,
        size: f.size,
        type: f.type || 'application/octet-stream',
        lastModified: f.lastModified,
        fileRef: f,
      };
    });

    dirHandleRef.current = null;
    setWorkspaceFolderName(inferredFolder);
    setWorkspaceFiles(mapped);
    return mapped.length;
  }, []);

  const connectFolderViaPicker = useCallback(async (): Promise<{
    ok: boolean;
    needsInputFallback?: boolean;
    count: number;
    message: string;
  }> => {
    const win = window as WindowWithFsPickers;
    if (!win.showDirectoryPicker) {
      return {
        ok: false,
        needsInputFallback: true,
        count: 0,
        message: 'Using standard folder picker fallback.',
      };
    }
    try {
      const dirHandle = await win.showDirectoryPicker({ mode: 'readwrite' });
      dirHandleRef.current = dirHandle;
      const collected: LocalWorkspaceFile[] = [];

      const walk = async (handle: FileSystemDirectoryHandle, prefix: string, depth: number) => {
        if (depth > 2 || collected.length >= 150) return;
        const iterable = handle as unknown as {
          values: () => AsyncIterable<FileSystemHandle>;
        };
        for await (const entry of iterable.values()) {
          if (collected.length >= 150) break;
          if (entry.name.startsWith('.') || entry.name === 'node_modules' || entry.name === 'dist') {
            continue;
          }
          const relPath = prefix ? `${prefix}/${entry.name}` : entry.name;
          if (entry.kind === 'file') {
            const fileHandle = entry as FileSystemFileHandle;
            const file = await fileHandle.getFile();
            collected.push({
              id: `FS-${collected.length}-${file.name}`,
              name: file.name,
              path: relPath,
              size: file.size,
              type: file.type || 'text/plain',
              lastModified: file.lastModified,
              fileRef: file,
            });
          } else if (entry.kind === 'directory') {
            await walk(entry as FileSystemDirectoryHandle, relPath, depth + 1);
          }
        }
      };

      await walk(dirHandle, '', 0);
      setWorkspaceFolderName(dirHandle.name);
      setWorkspaceFiles(collected);
      return {
        ok: true,
        count: collected.length,
        message: `Connected folder "${dirHandle.name}" (${collected.length} files).`,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.toLowerCase().includes('abort')) {
        return { ok: false, count: 0, message: 'Folder selection cancelled.' };
      }
      return {
        ok: false,
        needsInputFallback: true,
        count: 0,
        message: 'Switching to browser folder input.',
      };
    }
  }, []);

  const readWorkspaceFile = useCallback(
    async (
      query: string
    ): Promise<
      | { ok: true; file: LocalWorkspaceFile; content: string }
      | { ok: false; error: string }
    > => {
      const list = workspaceFilesRef.current;
      if (list.length === 0) {
        return {
          ok: false,
          error:
            'No local folder or files are connected yet. Open the Device tab and connect a folder or files first.',
        };
      }
      const q = query.trim().toLowerCase();
      const match =
        list.find((f) => f.path.toLowerCase() === q || f.name.toLowerCase() === q) ||
        list.find((f) => f.path.toLowerCase().includes(q) || f.name.toLowerCase().includes(q));

      if (!match) {
        return {
          ok: false,
          error: `Could not find "${query}" in connected workspace (${list.length} files available).`,
        };
      }

      if (typeof match.cachedContent === 'string') {
        return { ok: true, file: match, content: match.cachedContent };
      }

      if (!match.fileRef) {
        return { ok: false, error: `File "${match.name}" has no readable handle.` };
      }

      try {
        const raw = await match.fileRef.text();
        const truncated = raw.length > 40000 ? `${raw.slice(0, 40000)}\n... [truncated]` : raw;
        return { ok: true, file: match, content: truncated };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Unable to read file contents.',
        };
      }
    },
    []
  );

  const saveOrDownloadFile = useCallback(
    async (
      filename: string,
      content: string
    ): Promise<{ ok: boolean; savedToFolder: boolean; message: string }> => {
      const safeName = filename.trim().replace(/[/\\]/g, '_') || `jarvis-output-${Date.now()}.txt`;
      let savedToFolder = false;

      if (dirHandleRef.current) {
        try {
          const fh = await dirHandleRef.current.getFileHandle(safeName, { create: true });
          const writable = await fh.createWritable();
          await writable.write(content);
          await writable.close();
          savedToFolder = true;
        } catch {
          savedToFolder = false;
        }
      }

      const virtualItem: LocalWorkspaceFile = {
        id: `GEN-${Date.now()}`,
        name: safeName,
        path: safeName,
        size: new Blob([content]).size,
        type: 'text/plain',
        lastModified: Date.now(),
        cachedContent: content,
      };
      setWorkspaceFiles((prev) => [virtualItem, ...prev.filter((f) => f.name !== safeName)]);

      if (!savedToFolder) {
        const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = safeName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }

      return {
        ok: true,
        savedToFolder,
        message: savedToFolder
          ? `Wrote "${safeName}" directly to connected folder "${workspaceFolderName}".`
          : `Created and downloaded "${safeName}" to your device.`,
      };
    },
    [workspaceFolderName]
  );

  const copyToClipboard = useCallback(
    async (text: string): Promise<{ ok: boolean; message: string }> => {
      try {
        await navigator.clipboard.writeText(text);
        return { ok: true, message: 'Copied to device clipboard.' };
      } catch {
        return { ok: false, message: 'Clipboard write was blocked by browser permissions.' };
      }
    },
    []
  );

  const readClipboard = useCallback(
    async (): Promise<{ ok: boolean; text?: string; message: string }> => {
      try {
        const txt = await navigator.clipboard.readText();
        setLastClipboardRead(txt);
        if (!txt.trim()) {
          return { ok: true, text: '', message: 'Clipboard is currently empty.' };
        }
        return { ok: true, text: txt, message: 'Read text from device clipboard.' };
      } catch {
        return {
          ok: false,
          message:
            'Browser blocked background clipboard reading. Click "Read Clipboard" inside the Device tab to grant access.',
        };
      }
    },
    []
  );

  useEffect(() => {
    return () => {
      stopCamera();
      stopScreenShare();
    };
  }, [stopCamera, stopScreenShare]);

  const nav = typeof navigator !== 'undefined' ? (navigator as NavigatorExtended) : null;
  const diagnostics: DeviceDiagnosticsSnapshot = {
    platform: nav?.platform || 'Web Browser',
    userAgentSummary: nav?.userAgent
      ? nav.userAgent.includes('Chrome')
        ? 'Chromium Engine'
        : nav.userAgent.includes('Firefox')
          ? 'Gecko / Firefox'
          : nav.userAgent.includes('Safari')
            ? 'WebKit / Safari'
            : 'Web Runtime'
      : 'Web Runtime',
    cpuCores: nav?.hardwareConcurrency ?? null,
    memoryGb: nav?.deviceMemory ?? null,
    screenResolution:
      typeof window !== 'undefined' ? `${window.screen.width} × ${window.screen.height}` : 'Unknown',
    isFullscreen,
    online: isOnline,
    networkType: nav?.connection?.effectiveType ?? null,
    downlinkMbps: nav?.connection?.downlink ?? null,
    batteryLevelPct: batteryState.levelPct,
    batteryCharging: batteryState.charging,
    storageUsedMb: storageState.usedMb,
    storageQuotaMb: storageState.quotaMb,
    notificationPermission: notifPerm,
    geolocation: geoState,
    mediaDevices: mediaCounts,
    cameraActive: Boolean(cameraStream),
    screenShareActive: Boolean(screenStream),
    workspaceFolderName,
    workspaceFileCount: workspaceFiles.length,
    activeTimersCount: timers.filter((t) => !t.completed).length,
  };

  return {
    diagnostics,
    cameraStream,
    screenStream,
    workspaceFolderName,
    workspaceFiles,
    timers,
    lastClipboardRead,
    refreshDiagnostics,
    requestGeolocation,
    requestNotifications,
    toggleFullscreen,
    startCamera,
    stopCamera,
    startScreenShare,
    stopScreenShare,
    captureSnapshot,
    connectFolderViaPicker,
    ingestFileList,
    readWorkspaceFile,
    saveOrDownloadFile,
    copyToClipboard,
    readClipboard,
    addTimer,
    removeTimer,
  };
}
