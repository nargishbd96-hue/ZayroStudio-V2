import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Clapperboard, Pause, Play, Square } from 'lucide-react';
import { openScreenOrTabCapture } from '../lib/mediaPermissions';

export type RecorderStatus = 'idle' | 'recording' | 'paused' | 'recorded';
export type RecorderQuality = '720p' | '1080p';
export type RecorderCaptureTarget = 'any' | 'current-tab';

interface ScreenRecorderContextValue {
  status: RecorderStatus;
  micEnabled: boolean;
  systemAudioEnabled: boolean;
  quality: RecorderQuality;
  captureTarget: RecorderCaptureTarget;
  elapsedSec: number;
  previewStream: MediaStream | null;
  recordedBlob: Blob | null;
  recordedUrl: string | null;
  recordedMimeType: string;
  recordedDurationSec: number;
  error: string | null;
  micNote: string | null;
  setMicEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  setSystemAudioEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  setQuality: React.Dispatch<React.SetStateAction<RecorderQuality>>;
  setCaptureTarget: React.Dispatch<React.SetStateAction<RecorderCaptureTarget>>;
  startRecording: () => Promise<boolean>;
  pauseRecording: () => void;
  resumeRecording: () => void;
  stopRecording: () => void;
  discardRecording: () => void;
  loadImportedClip: (file: File) => void;
  clearError: () => void;
}

const ScreenRecorderContext = createContext<ScreenRecorderContextValue | null>(null);

function pickSupportedMimeType(): string {
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'video/mp4',
  ];
  if (typeof MediaRecorder === 'undefined') return 'video/webm';
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return '';
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const ScreenRecorderProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [status, setStatus] = useState<RecorderStatus>('idle');
  const [micEnabled, setMicEnabled] = useState(true);
  const [systemAudioEnabled, setSystemAudioEnabled] = useState(true);
  const [quality, setQuality] = useState<RecorderQuality>('1080p');
  const [captureTarget, setCaptureTarget] = useState<RecorderCaptureTarget>('any');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [previewStream, setPreviewStream] = useState<MediaStream | null>(null);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [recordedMimeType, setRecordedMimeType] = useState('video/webm');
  const [recordedDurationSec, setRecordedDurationSec] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [micNote, setMicNote] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const displayStreamRef = useRef<MediaStream | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const elapsedRef = useRef(0);

  useEffect(() => {
    elapsedRef.current = elapsedSec;
  }, [elapsedSec]);

  useEffect(() => {
    if (status !== 'recording') return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [status]);

  const cleanupStreams = useCallback(() => {
    if (displayStreamRef.current) {
      displayStreamRef.current.getTracks().forEach((t) => t.stop());
      displayStreamRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setPreviewStream(null);
  }, []);

  useEffect(() => {
    return () => {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      cleanupStreams();
    };
  }, [cleanupStreams]);

  useEffect(() => {
    return () => {
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    };
  }, [recordedUrl]);

  const clearError = useCallback(() => setError(null), []);

  const discardRecording = useCallback(() => {
    setRecordedBlob(null);
    setRecordedUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setRecordedDurationSec(0);
    setElapsedSec(0);
    setMicNote(null);
    setError(null);
    setStatus('idle');
  }, []);

  const loadImportedClip = useCallback((file: File) => {
    setError(null);
    setMicNote(null);
    const url = URL.createObjectURL(file);
    setRecordedUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return url;
    });
    setRecordedBlob(file);
    setRecordedMimeType(file.type || 'video/webm');
    setRecordedDurationSec(0);
    setStatus('recorded');
  }, []);

  const stopRecording = useCallback(() => {
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        cleanupStreams();
        setStatus('idle');
      }
    } else {
      cleanupStreams();
      setStatus('idle');
    }
  }, [cleanupStreams]);

  const pauseRecording = useCallback(() => {
    const rec = recorderRef.current;
    if (rec && rec.state === 'recording') {
      rec.pause();
      setStatus('paused');
    }
  }, []);

  const resumeRecording = useCallback(() => {
    const rec = recorderRef.current;
    if (rec && rec.state === 'paused') {
      rec.resume();
      setStatus('recording');
    }
  }, []);

  const startRecording = useCallback(async () => {
    setError(null);
    setMicNote(null);

    if (!navigator.mediaDevices?.getDisplayMedia || typeof MediaRecorder === 'undefined') {
      setError(
        'Screen recording is unavailable in this browser or view. Open Zayro Studio directly in Chrome/Edge to record.'
      );
      return false;
    }

    try {
      const displayStream = await openScreenOrTabCapture({
        preferCurrentTab: captureTarget === 'current-tab',
        withAudio: systemAudioEnabled,
        width: quality === '1080p' ? 1920 : 1280,
        height: quality === '1080p' ? 1080 : 720,
        frameRate: quality === '1080p' ? 60 : 30,
      });

      displayStreamRef.current = displayStream;

      let micStream: MediaStream | null = null;
      if (micEnabled && navigator.mediaDevices?.getUserMedia) {
        try {
          micStream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
            video: false,
          });
          micStreamRef.current = micStream;
        } catch {
          setMicNote('Microphone unavailable or blocked — recording without mic audio.');
        }
      }

      const displayAudioTracks = displayStream.getAudioTracks();
      const micAudioTracks = micStream ? micStream.getAudioTracks() : [];

      const tracks: MediaStreamTrack[] = [...displayStream.getVideoTracks()];

      if (displayAudioTracks.length > 0 && micAudioTracks.length > 0) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const dest = ctx.createMediaStreamDestination();
          const sysSource = ctx.createMediaStreamSource(new MediaStream(displayAudioTracks));
          const micSource = ctx.createMediaStreamSource(new MediaStream(micAudioTracks));
          sysSource.connect(dest);
          micSource.connect(dest);
          tracks.push(...dest.stream.getAudioTracks());
        } else {
          tracks.push(...micAudioTracks);
        }
      } else if (micAudioTracks.length > 0) {
        tracks.push(...micAudioTracks);
      } else if (displayAudioTracks.length > 0) {
        tracks.push(...displayAudioTracks);
      }

      const combinedStream = new MediaStream(tracks);
      const mimeType = pickSupportedMimeType();
      const recorder = mimeType
        ? new MediaRecorder(combinedStream, {
            mimeType,
            videoBitsPerSecond: quality === '1080p' ? 4_500_000 : 2_500_000,
          })
        : new MediaRecorder(combinedStream);

      chunksRef.current = [];
      recorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const finalMime = recorder.mimeType || mimeType || 'video/webm';
        const blob = new Blob(chunksRef.current, { type: finalMime });
        chunksRef.current = [];
        cleanupStreams();

        if (blob.size > 0) {
          const url = URL.createObjectURL(blob);
          setRecordedUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return url;
          });
          setRecordedBlob(blob);
          setRecordedMimeType(finalMime);
          setRecordedDurationSec(elapsedRef.current);
          setStatus('recorded');
        } else {
          setStatus('idle');
        }
      };

      const videoTrack = displayStream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.onended = () => {
          if (recorderRef.current && recorderRef.current.state !== 'inactive') {
            recorderRef.current.stop();
          }
        };
      }

      setRecordedBlob(null);
      setRecordedUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      setElapsedSec(0);
      setPreviewStream(displayStream);
      recorder.start(500);
      setStatus('recording');
      return true;
    } catch (err) {
      cleanupStreams();
      const name = err instanceof DOMException ? err.name : '';
      const inIframe = typeof window !== 'undefined' && window.self !== window.top;
      if (inIframe && (name === 'NotAllowedError' || name === 'SecurityError')) {
        setError(
          'Browser blocks screen capture inside embedded preview frames. Click "Open Direct Tab" to record screen & mic normally.'
        );
      } else if (name === 'NotAllowedError') {
        setError('Screen capture permission was denied or cancelled.');
      } else {
        setError('Could not start screen recorder. Check browser screen-sharing permissions.');
      }
      setStatus('idle');
      return false;
    }
  }, [micEnabled, systemAudioEnabled, quality, captureTarget, cleanupStreams]);

  return (
    <ScreenRecorderContext.Provider
      value={{
        status,
        micEnabled,
        systemAudioEnabled,
        quality,
        captureTarget,
        elapsedSec,
        previewStream,
        recordedBlob,
        recordedUrl,
        recordedMimeType,
        recordedDurationSec,
        error,
        micNote,
        setMicEnabled,
        setSystemAudioEnabled,
        setQuality,
        setCaptureTarget,
        startRecording,
        pauseRecording,
        resumeRecording,
        stopRecording,
        discardRecording,
        loadImportedClip,
        clearError,
      }}
    >
      {children}
    </ScreenRecorderContext.Provider>
  );
};

export function useScreenRecorder(): ScreenRecorderContextValue {
  const ctx = useContext(ScreenRecorderContext);
  if (!ctx) {
    throw new Error('useScreenRecorder must be used inside ScreenRecorderProvider');
  }
  return ctx;
}

export const FloatingRecorderWidget: React.FC<{
  isOnRecorderTab: boolean;
  onOpenRecorderTab: () => void;
}> = ({ isOnRecorderTab, onOpenRecorderTab }) => {
  const { status, elapsedSec, pauseRecording, resumeRecording, stopRecording } =
    useScreenRecorder();

  if ((status !== 'recording' && status !== 'paused') || isOnRecorderTab) {
    return null;
  }

  return (
    <div className="fixed bottom-20 lg:bottom-5 right-4 z-40 flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#0b1318]/95 backdrop-blur-md border border-rose-500/60 shadow-2xl">
      <button
        type="button"
        onClick={onOpenRecorderTab}
        className="flex items-center gap-2 text-xs font-semibold text-slate-100 hover:text-emerald-300"
      >
        <span
          className={`w-2.5 h-2.5 rounded-full ${
            status === 'recording' ? 'bg-rose-500 animate-pulse' : 'bg-amber-400'
          }`}
        />
        <Clapperboard className="w-4 h-4 text-rose-400" />
        <span className="font-mono tabular-nums">{formatDuration(elapsedSec)}</span>
      </button>

      {status === 'recording' ? (
        <button
          type="button"
          onClick={pauseRecording}
          aria-label="Pause recording"
          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
        >
          <Pause className="w-3.5 h-3.5" />
        </button>
      ) : (
        <button
          type="button"
          onClick={resumeRecording}
          aria-label="Resume recording"
          className="p-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
        </button>
      )}

      <button
        type="button"
        onClick={() => {
          stopRecording();
          onOpenRecorderTab();
        }}
        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-xs font-semibold whitespace-nowrap"
      >
        <Square className="w-3 h-3 fill-current" />
        Stop
      </button>
    </div>
  );
};
