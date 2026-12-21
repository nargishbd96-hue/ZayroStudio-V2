import React, { useRef, useState } from 'react';
import { AppWindow, ExternalLink, Monitor, Radio, ShieldCheck, Upload, Video, X } from 'lucide-react';
import { useLiveStream } from '../context/LiveStreamContext';
import { fileToCompressedJpegBase64 } from '../lib/imageResize';
import { requestCameraAndMicAccess } from '../lib/mediaPermissions';
import { SafeImage } from './SafeImage';

const DEFAULT_THUMBNAIL = '/assets/aistudio/zayro_studio_banner_1795684114923_bdf02662.jpg';

export const LiveStartModal: React.FC<{ onGoToLiveTab?: () => void }> = ({ onGoToLiveTab }) => {
  const {
    startModalOpen,
    startingLive,
    liveError,
    closeStartModal,
    startBroadcast,
    clearLiveError,
  } = useLiveStream();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [thumbnailBase64, setThumbnailBase64] = useState('');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [sourceMode, setSourceMode] = useState<'screen' | 'tab' | 'camera'>('screen');
  const [localValidationError, setLocalValidationError] = useState<string | null>(null);
  const [grantingMedia, setGrantingMedia] = useState(false);
  const [mediaNote, setMediaNote] = useState<string | null>(null);
  const [mediaOk, setMediaOk] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const inIframe = typeof window !== 'undefined' && window.self !== window.top;

  if (!startModalOpen) return null;

  const handleGrantCamMic = async () => {
    setGrantingMedia(true);
    setMediaNote(null);
    const res = await requestCameraAndMicAccess({ camera: true, microphone: true });
    if (res.camera && res.microphone) {
      setMediaOk(true);
      setMediaNote('Camera & Microphone access granted.');
    } else if (res.camera || res.microphone) {
      setMediaOk(true);
      setMediaNote(res.error || `${res.camera ? 'Camera' : 'Microphone'} access granted.`);
    } else {
      setMediaOk(false);
      setMediaNote(res.error || 'Could not enable Camera & Microphone.');
    }
    setGrantingMedia(false);
  };

  const previewSrc = thumbnailBase64 || thumbnailUrl.trim() || DEFAULT_THUMBNAIL;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const encoded = await fileToCompressedJpegBase64(file, 960, 0.8);
      setThumbnailBase64(encoded);
      setThumbnailUrl('');
      setLocalValidationError(null);
    } catch (err) {
      setLocalValidationError(err instanceof Error ? err.message : 'Could not load thumbnail.');
    }
    e.target.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalValidationError(null);
    clearLiveError();
    const cleanTitle = title.trim();
    if (cleanTitle.length < 2) {
      setLocalValidationError('Please enter a stream title (at least 2 characters).');
      return;
    }

    const created = await startBroadcast({
      title: cleanTitle,
      description: description.trim(),
      thumbnailBase64: thumbnailBase64 || undefined,
      thumbnailUrl: !thumbnailBase64 && thumbnailUrl.trim() ? thumbnailUrl.trim() : undefined,
      sourceMode,
    });

    if (created) {
      setTitle('');
      setDescription('');
      setThumbnailBase64('');
      setThumbnailUrl('');
      onGoToLiveTab?.();
    }
  };

  const displayError = localValidationError || liveError;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="live-start-title"
    >
      <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-rose-500/15 text-rose-400 flex items-center justify-center">
              <Radio className="w-4 h-4" />
            </div>
            <div>
              <h3 id="live-start-title" className="text-base font-bold text-slate-50">
                Start Live Stream
              </h3>
              <p className="text-xs text-slate-400">
                Broadcast to the Live tab with real-time comments
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeStartModal}
            disabled={startingLive}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800"
            aria-label="Close Live Start modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          <div>
            <label htmlFor="live-title-input" className="block text-xs font-medium text-slate-300 mb-1.5">
              Stream Title
            </label>
            <input
              id="live-title-input"
              type="text"
              required
              maxLength={90}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Bloxd.io BedWars Grind with Viewers"
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-800 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
            />
          </div>

          <div>
            <label htmlFor="live-desc-input" className="block text-xs font-medium text-slate-300 mb-1.5">
              Description
            </label>
            <textarea
              id="live-desc-input"
              rows={3}
              maxLength={300}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Tell viewers what you are playing or streaming..."
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-800 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500 resize-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-medium text-slate-300">Thumbnail</span>
              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-800 border border-slate-700 hover:bg-slate-700 text-xs font-medium text-slate-200 whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Upload Image
                </button>
                {(thumbnailBase64 || thumbnailUrl) && (
                  <button
                    type="button"
                    onClick={() => {
                      setThumbnailBase64('');
                      setThumbnailUrl('');
                    }}
                    className="text-xs text-slate-400 hover:text-slate-200"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
              <div className="sm:col-span-5 aspect-video rounded-lg overflow-hidden border border-slate-800 bg-slate-950">
                <SafeImage
                  src={previewSrc}
                  alt="Stream thumbnail preview"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="sm:col-span-7 space-y-2">
                <input
                  type="url"
                  value={thumbnailUrl}
                  onChange={(e) => {
                    setThumbnailUrl(e.target.value);
                    if (e.target.value) setThumbnailBase64('');
                  }}
                  placeholder="Or paste thumbnail image URL (https://...)"
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
                />
                <p className="text-xs text-slate-500">
                  Leave blank to use the default Zayro Studio banner.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <span className="block text-xs font-medium text-slate-300">
              Stream Source
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setSourceMode('screen')}
                className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                  sourceMode === 'screen'
                    ? 'bg-cyan-500/15 border-cyan-500/60 text-cyan-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Monitor className="w-4 h-4 shrink-0" />
                Screen / Any Tab
              </button>
              <button
                type="button"
                onClick={() => setSourceMode('tab')}
                className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                  sourceMode === 'tab'
                    ? 'bg-emerald-500/15 border-emerald-500/60 text-emerald-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <AppWindow className="w-4 h-4 shrink-0" />
                Zayro Studio Tab
              </button>
              <button
                type="button"
                onClick={() => setSourceMode('camera')}
                className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                  sourceMode === 'camera'
                    ? 'bg-cyan-500/15 border-cyan-500/60 text-cyan-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Video className="w-4 h-4 shrink-0" />
                Camera + Mic
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => void handleGrantCamMic()}
                disabled={grantingMedia || startingLive}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors disabled:opacity-50 ${
                  mediaOk
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-slate-950 border-slate-700 text-slate-200 hover:bg-slate-800'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                {grantingMedia
                  ? 'Requesting Access...'
                  : mediaOk
                    ? 'Camera & Mic Ready'
                    : 'Allow Camera & Mic'}
              </button>

              {inIframe && (
                <a
                  href={window.location.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold hover:bg-amber-400 whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open Direct Tab
                </a>
              )}
            </div>

            {mediaNote && (
              <p className={`text-xs ${mediaOk ? 'text-emerald-300' : 'text-amber-300'}`}>
                {mediaNote}
              </p>
            )}
          </div>

          {displayError && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/40 text-xs text-rose-300">
              {displayError}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={closeStartModal}
              disabled={startingLive}
              className="px-4 py-2 rounded-lg bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 hover:bg-slate-700 whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={startingLive}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 disabled:opacity-60 text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <Radio className="w-4 h-4" />
              {startingLive ? 'Starting Live...' : 'Go Live'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
