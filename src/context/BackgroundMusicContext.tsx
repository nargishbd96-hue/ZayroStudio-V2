import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';

export type BackgroundMusicSourceType = 'none' | 'file' | 'url' | 'youtube';

interface BackgroundMusicContextValue {
  modalOpen: boolean;
  sourceType: BackgroundMusicSourceType;
  sourceLabel: string;
  inputUrl: string;
  isPlaying: boolean;
  isPaused: boolean;
  volume: number;
  muted: boolean;
  loopEnabled: boolean;
  currentTime: number;
  duration: number;
  error: string | null;
  openModal: () => void;
  closeModal: () => void;
  toggleModal: () => void;
  clearError: () => void;
  playUrl: (url: string) => boolean;
  playFile: (file: File) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  setLoopEnabled: React.Dispatch<React.SetStateAction<boolean>>;
}

const BackgroundMusicContext = createContext<BackgroundMusicContextValue | null>(null);

const VOLUME_STORAGE_KEY = 'zayro_bgm_volume_v1';

function getSavedVolume(): number {
  if (typeof window === 'undefined') return 0.55;
  try {
    const raw = window.localStorage.getItem(VOLUME_STORAGE_KEY);
    const parsed = raw !== null ? Number(raw) : NaN;
    if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 1) {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return 0.55;
}

export function extractYouTubeVideoId(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = parsed.pathname.split('/').filter(Boolean)[0];
      return id || null;
    }
    if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'music.youtube.com' ||
      host === 'youtube-nocookie.com'
    ) {
      const vParam = parsed.searchParams.get('v');
      if (vParam) return vParam;
      const parts = parsed.pathname.split('/').filter(Boolean);
      if (
        parts.length >= 2 &&
        (parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live')
      ) {
        return parts[1] || null;
      }
    }
  } catch {
    // ignore malformed URL
  }
  return null;
}

export const BackgroundMusicProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [sourceType, setSourceType] = useState<BackgroundMusicSourceType>('none');
  const [sourceLabel, setSourceLabel] = useState('');
  const [inputUrl, setInputUrl] = useState('');
  const [mediaSrc, setMediaSrc] = useState<string | null>(null);
  const [youtubeId, setYoutubeId] = useState<string | null>(null);
  const [playNonce, setPlayNonce] = useState(0);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [volume, setVolumeState] = useState<number>(() => getSavedVolume());
  const [muted, setMuted] = useState(false);
  const [loopEnabled, setLoopEnabled] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const ytIframeRef = useRef<HTMLIFrameElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  const revokeObjectUrl = useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      revokeObjectUrl();
    };
  }, [revokeObjectUrl]);

  const sendYouTubeCommand = useCallback((func: string, args: unknown[] = []) => {
    const iframe = ytIframeRef.current;
    if (!iframe?.contentWindow) return;
    try {
      iframe.contentWindow.postMessage(
        JSON.stringify({ event: 'command', func, args }),
        '*'
      );
    } catch {
      // ignore cross-origin postMessage error
    }
  }, []);

  // Keep HTML5 media volume/mute/loop synced
  useEffect(() => {
    const el = videoElRef.current;
    if (el) {
      el.volume = Math.min(1, Math.max(0, volume));
      el.muted = muted;
      el.loop = loopEnabled;
    }
    if (youtubeId) {
      sendYouTubeCommand('setVolume', [Math.round(volume * 100)]);
      sendYouTubeCommand(muted ? 'mute' : 'unMute');
    }
  }, [volume, muted, loopEnabled, youtubeId, sendYouTubeCommand]);

  // Persist volume
  useEffect(() => {
    try {
      window.localStorage.setItem(VOLUME_STORAGE_KEY, String(volume));
    } catch {
      // ignore storage errors
    }
  }, [volume]);

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.min(1, Math.max(0, Number.isFinite(vol) ? vol : 0.55));
    setVolumeState(clamped);
    if (clamped > 0) {
      setMuted(false);
    }
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => !prev);
  }, []);

  const stop = useCallback(() => {
    const el = videoElRef.current;
    if (el) {
      try {
        el.pause();
        el.removeAttribute('src');
        el.load();
      } catch {
        // ignore
      }
    }
    if (youtubeId) {
      sendYouTubeCommand('stopVideo');
    }
    revokeObjectUrl();
    setMediaSrc(null);
    setYoutubeId(null);
    setSourceType('none');
    setSourceLabel('');
    setIsPlaying(false);
    setIsPaused(false);
    setCurrentTime(0);
    setDuration(0);
    setError(null);
  }, [youtubeId, sendYouTubeCommand, revokeObjectUrl]);

  const pause = useCallback(() => {
    if (!isPlaying) return;
    if (sourceType === 'youtube') {
      sendYouTubeCommand('pauseVideo');
    } else if (videoElRef.current) {
      videoElRef.current.pause();
    }
    setIsPaused(true);
  }, [isPlaying, sourceType, sendYouTubeCommand]);

  const resume = useCallback(() => {
    if (!isPlaying) return;
    if (sourceType === 'youtube') {
      sendYouTubeCommand('playVideo');
      sendYouTubeCommand('setVolume', [Math.round(volume * 100)]);
      sendYouTubeCommand(muted ? 'mute' : 'unMute');
      setIsPaused(false);
    } else if (videoElRef.current) {
      void videoElRef.current
        .play()
        .then(() => {
          setIsPaused(false);
          setError(null);
        })
        .catch(() => {
          setError('Browser paused playback. Click Resume again to continue.');
        });
    }
  }, [isPlaying, sourceType, volume, muted, sendYouTubeCommand]);

  const playUrl = useCallback(
    (rawUrl: string): boolean => {
      const trimmed = rawUrl.trim();
      setError(null);
      if (!trimmed) {
        setError('Please enter an audio or video URL.');
        return false;
      }

      let parsed: URL;
      try {
        parsed = new URL(trimmed);
      } catch {
        setError('Please enter a valid URL starting with https:// or http://.');
        return false;
      }
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        setError('Only http:// or https:// media URLs are supported.');
        return false;
      }

      revokeObjectUrl();
      setInputUrl(trimmed);
      setCurrentTime(0);
      setDuration(0);

      const yt = extractYouTubeVideoId(trimmed);
      if (yt) {
        if (videoElRef.current) {
          try {
            videoElRef.current.pause();
            videoElRef.current.removeAttribute('src');
            videoElRef.current.load();
          } catch {
            // ignore
          }
        }
        setMediaSrc(null);
        setYoutubeId(yt);
        setSourceType('youtube');
        setSourceLabel(`YouTube (${yt})`);
        setIsPlaying(true);
        setIsPaused(false);
        setPlayNonce((n) => n + 1);
        return true;
      }

      setYoutubeId(null);
      setSourceType('url');
      const pathTail = parsed.pathname.split('/').filter(Boolean).pop();
      setSourceLabel(pathTail ? decodeURIComponent(pathTail) : parsed.hostname);
      setMediaSrc(trimmed);
      setIsPlaying(true);
      setIsPaused(false);
      setPlayNonce((n) => n + 1);
      return true;
    },
    [revokeObjectUrl]
  );

  const playFile = useCallback(
    (file: File) => {
      setError(null);
      const isMedia =
        file.type.startsWith('audio/') ||
        file.type.startsWith('video/') ||
        /\.(mp3|wav|ogg|m4a|aac|flac|opus|mp4|webm|mov|mkv)$/i.test(file.name);
      if (!isMedia) {
        setError('Please choose an audio or video file (MP3, WAV, M4A, OGG, MP4, WebM, etc.).');
        return;
      }

      revokeObjectUrl();
      const objUrl = URL.createObjectURL(file);
      objectUrlRef.current = objUrl;

      setYoutubeId(null);
      setSourceType('file');
      setSourceLabel(file.name);
      setCurrentTime(0);
      setDuration(0);
      setMediaSrc(objUrl);
      setIsPlaying(true);
      setIsPaused(false);
      setPlayNonce((n) => n + 1);
    },
    [revokeObjectUrl]
  );

  // Trigger native <video> playback only when a new track/source starts
  useEffect(() => {
    const el = videoElRef.current;
    if (!el || !mediaSrc || sourceType === 'youtube' || sourceType === 'none') return;

    el.src = mediaSrc;
    el.load();

    void el.play().catch(() => {
      setError('Could not auto-start this media. Check the file/URL or click Resume.');
      setIsPaused(true);
    });
  }, [mediaSrc, playNonce, sourceType]);

  const ytEmbedUrl = youtubeId
    ? `https://www.youtube.com/embed/${encodeURIComponent(youtubeId)}?enablejsapi=1&autoplay=1&controls=0&playsinline=1&rel=0${
        loopEnabled ? `&loop=1&playlist=${encodeURIComponent(youtubeId)}` : ''
      }`
    : null;

  return (
    <BackgroundMusicContext.Provider
      value={{
        modalOpen,
        sourceType,
        sourceLabel,
        inputUrl,
        isPlaying,
        isPaused,
        volume,
        muted,
        loopEnabled,
        currentTime,
        duration,
        error,
        openModal: () => setModalOpen(true),
        closeModal: () => setModalOpen(false),
        toggleModal: () => setModalOpen((v) => !v),
        clearError: () => setError(null),
        playUrl,
        playFile,
        pause,
        resume,
        stop,
        setVolume,
        toggleMute,
        setLoopEnabled,
      }}
    >
      {children}

      {/* Persistent hidden media element for PC audio/video files and direct audio/video URLs */}
      <video
        ref={videoElRef}
        playsInline
        loop={loopEnabled}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime || 0)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
        onEnded={() => {
          if (!loopEnabled) {
            setIsPlaying(false);
            setIsPaused(false);
          }
        }}
        onError={() => {
          if (!mediaSrc) return;
          setError(
            'Could not play this audio/video URL directly. Use a direct audio/video link (.mp3, .mp4, .webm), a YouTube link, or upload a file from your PC.'
          );
          setIsPlaying(false);
          setIsPaused(false);
        }}
        className="fixed bottom-0 right-0 w-px h-px opacity-0 pointer-events-none"
        aria-hidden="true"
      />

      {/* Persistent hidden 1x1 YouTube iframe for YouTube URLs */}
      {ytEmbedUrl && (
        <iframe
          key={`${youtubeId}-${playNonce}-${loopEnabled ? 'loop' : 'once'}`}
          ref={ytIframeRef}
          src={ytEmbedUrl}
          title="Background Music Player"
          allow="autoplay; encrypted-media"
          onLoad={() => {
            window.setTimeout(() => {
              sendYouTubeCommand('setVolume', [Math.round(volume * 100)]);
              sendYouTubeCommand(muted ? 'mute' : 'unMute');
              if (isPaused) {
                sendYouTubeCommand('pauseVideo');
              } else {
                sendYouTubeCommand('playVideo');
              }
            }, 350);
          }}
          className="fixed bottom-0 right-0 w-px h-px opacity-0 pointer-events-none border-0"
          aria-hidden="true"
        />
      )}
    </BackgroundMusicContext.Provider>
  );
};

export function useBackgroundMusic(): BackgroundMusicContextValue {
  const ctx = useContext(BackgroundMusicContext);
  if (!ctx) {
    throw new Error('useBackgroundMusic must be used inside BackgroundMusicProvider');
  }
  return ctx;
}
