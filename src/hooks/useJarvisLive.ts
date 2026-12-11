import { useCallback, useEffect, useRef, useState } from 'react';
import type { JarvisToolCallPayload } from '../types/jarvis';

export type LiveConnectionStatus = 'disconnected' | 'connecting' | 'connected';

interface ToolResponseItem {
  id?: string;
  name: string;
  response: Record<string, unknown>;
}

interface UseJarvisLiveOptions {
  voiceOutputEnabled: boolean;
  onAudioLevel: (level: number) => void;
  onUserTranscript: (text: string) => void;
  onJarvisTranscript: (text: string) => void;
  onTurnComplete?: () => void;
  onToolCall: (calls: JarvisToolCallPayload[]) => Promise<ToolResponseItem[]>;
  onError: (message: string) => void;
}

function floatTo16BitPCMBase64(float32: Float32Array, sourceSampleRate: number): string {
  let samples = float32;
  if (sourceSampleRate !== 16000) {
    const ratio = sourceSampleRate / 16000;
    const outLen = Math.max(1, Math.round(float32.length / ratio));
    const resampled = new Float32Array(outLen);
    for (let i = 0; i < outLen; i++) {
      const idx = Math.min(float32.length - 1, Math.floor(i * ratio));
      resampled[i] = float32[idx];
    }
    samples = resampled;
  }

  const buffer = new ArrayBuffer(samples.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 8192;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function decodeBase64PcmToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const sampleCount = Math.floor(bytes.byteLength / 2);
  const float32 = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    float32[i] = view.getInt16(i * 2, true) / 32768;
  }
  return float32;
}

function computeRms(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i++) {
    sum += samples[i] * samples[i];
  }
  return Math.min(1, Math.sqrt(sum / samples.length) * 3.8);
}

export function useJarvisLive({
  voiceOutputEnabled,
  onAudioLevel,
  onUserTranscript,
  onJarvisTranscript,
  onTurnComplete,
  onToolCall,
  onError,
}: UseJarvisLiveOptions) {
  const [status, setStatus] = useState<LiveConnectionStatus>('disconnected');
  const [isModelSpeaking, setIsModelSpeaking] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const isReadyRef = useRef(false);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const speakingTimerRef = useRef<number | null>(null);

  // Latest callback refs to avoid stale closures inside audio/ws handlers
  const voiceEnabledRef = useRef(voiceOutputEnabled);
  const onAudioLevelRef = useRef(onAudioLevel);
  const onUserTranscriptRef = useRef(onUserTranscript);
  const onJarvisTranscriptRef = useRef(onJarvisTranscript);
  const onTurnCompleteRef = useRef(onTurnComplete);
  const onToolCallRef = useRef(onToolCall);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    voiceEnabledRef.current = voiceOutputEnabled;
  }, [voiceOutputEnabled]);
  useEffect(() => {
    onAudioLevelRef.current = onAudioLevel;
  }, [onAudioLevel]);
  useEffect(() => {
    onUserTranscriptRef.current = onUserTranscript;
  }, [onUserTranscript]);
  useEffect(() => {
    onJarvisTranscriptRef.current = onJarvisTranscript;
  }, [onJarvisTranscript]);
  useEffect(() => {
    onTurnCompleteRef.current = onTurnComplete;
  }, [onTurnComplete]);
  useEffect(() => {
    onToolCallRef.current = onToolCall;
  }, [onToolCall]);
  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  const clearScheduledAudio = useCallback(() => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // Ignore already stopped source
      }
    }
    activeSourcesRef.current.clear();
    nextStartTimeRef.current = 0;
    if (speakingTimerRef.current) {
      window.clearTimeout(speakingTimerRef.current);
      speakingTimerRef.current = null;
    }
    setIsModelSpeaking(false);
  }, []);

  const stopLive = useCallback(() => {
    isReadyRef.current = false;
    clearScheduledAudio();

    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
      } catch {
        // Ignore
      }
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }

    if (inputAudioCtxRef.current) {
      inputAudioCtxRef.current.close().catch(() => {});
      inputAudioCtxRef.current = null;
    }

    if (outputAudioCtxRef.current) {
      outputAudioCtxRef.current.close().catch(() => {});
      outputAudioCtxRef.current = null;
    }

    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // Ignore
      }
      wsRef.current = null;
    }

    onAudioLevelRef.current(0);
    setStatus('disconnected');
  }, [clearScheduledAudio]);

  const schedulePlaybackChunk = useCallback((base64Pcm: string) => {
    const ctx = outputAudioCtxRef.current;
    if (!ctx) return;

    const floatSamples = decodeBase64PcmToFloat32(base64Pcm);
    if (floatSamples.length === 0) return;

    const rms = computeRms(floatSamples);
    if (rms > 0.04) {
      onAudioLevelRef.current(rms);
    }

    if (!voiceEnabledRef.current) {
      return;
    }

    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const audioBuffer = ctx.createBuffer(1, floatSamples.length, 24000);
    audioBuffer.copyToChannel(new Float32Array(floatSamples), 0);

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);

    const now = ctx.currentTime;
    const startAt = Math.max(now + 0.02, nextStartTimeRef.current);
    nextStartTimeRef.current = startAt + audioBuffer.duration;

    activeSourcesRef.current.add(source);
    setIsModelSpeaking(true);

    source.onended = () => {
      activeSourcesRef.current.delete(source);
      if (activeSourcesRef.current.size === 0) {
        if (speakingTimerRef.current) window.clearTimeout(speakingTimerRef.current);
        speakingTimerRef.current = window.setTimeout(() => {
          if (activeSourcesRef.current.size === 0) {
            setIsModelSpeaking(false);
          }
        }, 160);
      }
    };

    source.start(startAt);
  }, []);

  const startLive = useCallback(async () => {
    if (status !== 'disconnected') return;
    setStatus('connecting');

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Microphone capture is unsupported in this browser.');
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      if (inputCtx.state === 'suspended') await inputCtx.resume();
      if (outputCtx.state === 'suspended') await outputCtx.resume();
      inputAudioCtxRef.current = inputCtx;
      outputAudioCtxRef.current = outputCtx;

      const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${wsProto}//${window.location.host}/ws/jarvis-live`);
      wsRef.current = ws;

      const source = inputCtx.createMediaStreamSource(stream);
      const processor = inputCtx.createScriptProcessor(4096, 1, 1);
      const zeroGain = inputCtx.createGain();
      zeroGain.gain.value = 0;

      source.connect(processor);
      processor.connect(zeroGain);
      zeroGain.connect(inputCtx.destination);
      processorRef.current = processor;

      processor.onaudioprocess = (ev) => {
        if (!isReadyRef.current || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
          return;
        }
        const channelData = ev.inputBuffer.getChannelData(0);
        const rms = computeRms(channelData);
        if (rms > 0.03) {
          onAudioLevelRef.current(rms);
        }
        const base64 = floatTo16BitPCMBase64(channelData, inputCtx.sampleRate);
        wsRef.current.send(JSON.stringify({ type: 'audio', data: base64 }));
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data as string) as {
            type?: string;
            data?: string;
            text?: string;
            message?: string;
            calls?: JarvisToolCallPayload[];
          };

          if (msg.type === 'ready') {
            isReadyRef.current = true;
            setStatus('connected');
          } else if (msg.type === 'audio' && msg.data) {
            schedulePlaybackChunk(msg.data);
          } else if (msg.type === 'input_transcript' && msg.text) {
            onUserTranscriptRef.current(msg.text);
          } else if (msg.type === 'output_transcript' && msg.text) {
            onJarvisTranscriptRef.current(msg.text);
          } else if (msg.type === 'turn_complete') {
            onTurnCompleteRef.current?.();
          } else if (msg.type === 'interrupted') {
            clearScheduledAudio();
          } else if (msg.type === 'tool_call' && Array.isArray(msg.calls)) {
            void onToolCallRef.current(msg.calls)
              .then((responses) => {
                if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
                  wsRef.current.send(
                    JSON.stringify({
                      type: 'tool_response',
                      responses,
                    })
                  );
                }
              })
              .catch((err: unknown) => {
                if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
                  wsRef.current.send(
                    JSON.stringify({
                      type: 'tool_response',
                      responses: (msg.calls ?? []).map((c) => ({
                        id: c.id,
                        name: c.name,
                        response: {
                          ok: false,
                          error: err instanceof Error ? err.message : 'Action execution failed',
                        },
                      })),
                    })
                  );
                }
              });
          } else if (msg.type === 'error' && msg.message) {
            onErrorRef.current(msg.message);
            stopLive();
          } else if (msg.type === 'closed') {
            stopLive();
          }
        } catch {
          // Ignore malformed server payload
        }
      };

      ws.onerror = () => {
        onErrorRef.current('Live voice link connection error.');
        stopLive();
      };

      ws.onclose = () => {
        stopLive();
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to start Gemini Live voice session.';
      onErrorRef.current(msg);
      stopLive();
    }
  }, [clearScheduledAudio, schedulePlaybackChunk, status, stopLive]);

  const sendLiveText = useCallback((text: string): boolean => {
    if (!isReadyRef.current || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      return false;
    }
    wsRef.current.send(JSON.stringify({ type: 'text', text }));
    return true;
  }, []);

  useEffect(() => {
    return () => {
      stopLive();
    };
  }, [stopLive]);

  return {
    liveStatus: status,
    isModelSpeaking,
    startLive,
    stopLive,
    sendLiveText,
  };
}
