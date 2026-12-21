import React, { useRef, useState } from 'react';
import {
  Link2,
  Music,
  Pause,
  Play,
  Repeat,
  Square,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useBackgroundMusic } from '../context/BackgroundMusicContext';

function formatTrackTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '00:00';
  const s = Math.floor(seconds);
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const BackgroundMusicModal: React.FC = () => {
  const {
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
    closeModal,
    clearError,
    playUrl,
    playFile,
    pause,
    resume,
    stop,
    setVolume,
    toggleMute,
    setLoopEnabled,
  } = useBackgroundMusic();

  const [urlDraft, setUrlDraft] = useState(inputUrl);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!modalOpen) return null;

  const volumePercent = Math.round((muted ? 0 : volume) * 100);

  const handleUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    playUrl(urlDraft);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      playFile(file);
    }
    e.target.value = '';
  };

  const sourceKindLabel =
    sourceType === 'file'
      ? 'PC File'
      : sourceType === 'youtube'
        ? 'YouTube Audio'
        : sourceType === 'url'
          ? 'Media URL'
          : 'Idle';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bgm-window-title"
    >
      <div className="w-full max-w-lg bg-[#0b1318] border border-slate-800 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
              <Music className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 id="bgm-window-title" className="text-base font-bold text-slate-50 truncate">
                Background Music
              </h3>
              <p className="text-xs text-slate-400 truncate">
                Keeps playing across all tabs until you stop it
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeModal}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors"
            aria-label="Minimize Background Music window"
            title="Close window (music keeps playing)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto">
          {/* Active Track & Playback Controls */}
          <div className="rounded-xl bg-slate-950/75 border border-slate-800 p-4 space-y-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="text-xs font-medium text-slate-400 flex items-center gap-1.5">
                  <span>{isPlaying ? (isPaused ? 'Paused' : 'Playing in Background') : 'No Track Active'}</span>
                  {sourceType !== 'none' && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-emerald-400">{sourceKindLabel}</span>
                    </>
                  )}
                </div>
                <div className="text-sm font-semibold text-slate-100 truncate mt-0.5">
                  {sourceLabel || 'Add an audio/video URL or upload from your PC below'}
                </div>
              </div>

              {isPlaying && sourceType !== 'youtube' && (
                <div className="text-xs font-mono tabular-nums text-slate-400 shrink-0">
                  {formatTrackTime(currentTime)}
                  {duration > 0 ? ` / ${formatTrackTime(duration)}` : ''}
                </div>
              )}
            </div>

            {isPlaying && (
              <div className="flex flex-wrap items-center gap-2">
                {isPaused ? (
                  <button
                    type="button"
                    onClick={resume}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Resume
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={pause}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    <Pause className="w-3.5 h-3.5" />
                    Pause
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setLoopEnabled((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                    loopEnabled
                      ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                      : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Repeat className="w-3.5 h-3.5" />
                  {loopEnabled ? 'Loop: On' : 'Loop: Off'}
                </button>

                <button
                  type="button"
                  onClick={stop}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition-colors whitespace-nowrap ml-auto"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  End Music
                </button>
              </div>
            )}

            {/* Volume Slider */}
            <div className="pt-2 border-t border-slate-800/80 flex items-center gap-3">
              <button
                type="button"
                onClick={toggleMute}
                className="p-2 rounded-lg bg-slate-900 border border-slate-800 hover:border-emerald-500/40 text-slate-200 transition-colors shrink-0"
                aria-label={muted ? 'Unmute background music' : 'Mute background music'}
                title={muted ? 'Unmute' : 'Mute'}
              >
                {muted || volume === 0 ? (
                  <VolumeX className="w-4 h-4 text-rose-400" />
                ) : (
                  <Volume2 className="w-4 h-4 text-emerald-400" />
                )}
              </button>

              <div className="flex-1 flex items-center gap-3">
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={volumePercent}
                  onChange={(e) => setVolume(Number(e.target.value) / 100)}
                  aria-label="Background music volume"
                  className="w-full accent-emerald-500 cursor-pointer"
                />
                <span className="w-10 text-right text-xs font-mono tabular-nums text-slate-300 shrink-0">
                  {volumePercent}%
                </span>
              </div>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/40 flex items-start justify-between gap-2 text-xs text-rose-300">
              <span>{error}</span>
              <button
                type="button"
                onClick={clearError}
                className="text-rose-300 hover:text-white shrink-0"
                aria-label="Dismiss error"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Option 1: Audio or Video URL */}
          <form onSubmit={handleUrlSubmit} className="space-y-2">
            <label htmlFor="bgm-url-input" className="block text-xs font-medium text-slate-300">
              Audio or Video URL
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1 min-w-0">
                <Link2 className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="bgm-url-input"
                  type="url"
                  value={urlDraft}
                  onChange={(e) => setUrlDraft(e.target.value)}
                  placeholder="https://... (MP3, MP4, WebM, or YouTube URL)"
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-slate-950 border border-slate-800 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Run URL
              </button>
            </div>
            <p className="text-[11px] text-slate-500">
              Supports direct audio/video URLs (.mp3, .wav, .ogg, .mp4, .webm) and YouTube links.
            </p>
          </form>

          {/* Option 2: Upload Audio or Video from PC */}
          <div className="space-y-2 pt-2 border-t border-slate-800/80">
            <span className="block text-xs font-medium text-slate-300">
              Or Upload Audio / Video from PC
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*,video/*"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-4 px-4 rounded-xl border border-dashed border-slate-700 hover:border-emerald-500/60 bg-slate-950/60 hover:bg-slate-900/80 transition-colors flex items-center justify-center gap-2.5 text-xs sm:text-sm font-medium text-slate-200"
            >
              <Upload className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Choose Audio or Video File from PC & Run</span>
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-800 bg-slate-950/60 flex items-center justify-between gap-3">
          <span className="text-[11px] text-slate-500">
            Closing this window keeps your music playing in the background.
          </span>
          <button
            type="button"
            onClick={closeModal}
            className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
