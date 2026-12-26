import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clapperboard,
  Download,
  ExternalLink,
  Film,
  Mic,
  MicOff,
  Monitor,
  Pause,
  Play,
  RotateCcw,
  Send,
  ShieldCheck,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CommunityPost } from '../types';
import { useAuth } from '../context/AuthContext';
import { requestCameraAndMicAccess } from '../lib/mediaPermissions';
import {
  formatDuration,
  RecorderCaptureTarget,
  RecorderQuality,
  useScreenRecorder,
} from '../context/ScreenRecorderContext';

interface ScreenRecorderSectionProps {
  onPostCreated: (post: CommunityPost, lastPostAt: string) => void;
  onOpenPostsTab: () => void;
}

const TEN_MINUTES_MS = 10 * 60 * 1000;

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const ScreenRecorderSection: React.FC<ScreenRecorderSectionProps> = ({
  onPostCreated,
  onOpenPostsTab,
}) => {
  const { studioUser, permissions, token, authFetch, recordCreatorContribution, isOfflineMode } = useAuth();
  const {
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
  } = useScreenRecorder();

  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const clipInputRef = useRef<HTMLInputElement | null>(null);
  const inIframe = typeof window !== 'undefined' && window.self !== window.top;
  const [caption, setCaption] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [publishedPostId, setPublishedPostId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [grantingMedia, setGrantingMedia] = useState(false);
  const [mediaAccessNote, setMediaAccessNote] = useState<string | null>(null);
  const [mediaAccessOk, setMediaAccessOk] = useState(false);

  const handleGrantCamMic = async () => {
    setGrantingMedia(true);
    setMediaAccessNote(null);
    const res = await requestCameraAndMicAccess({ camera: true, microphone: true });
    if (res.camera && res.microphone) {
      setMediaAccessOk(true);
      setMediaAccessNote('Camera & Microphone access granted.');
    } else if (res.microphone || res.camera) {
      setMediaAccessOk(true);
      setMediaAccessNote(
        res.error ||
          `${res.camera ? 'Camera' : 'Microphone'} access granted.`
      );
    } else {
      setMediaAccessOk(false);
      setMediaAccessNote(res.error || 'Could not enable Camera & Microphone.');
    }
    setGrantingMedia(false);
  };

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const el = liveVideoRef.current;
    if (!el) return;
    el.srcObject = previewStream;
    if (previewStream) {
      void el.play().catch(() => {});
    }
  }, [previewStream]);

  const isBusy = status === 'recording' || status === 'paused';
  const bypassCooldown = Boolean(studioUser?.isOwner || permissions.isAdmin);
  const lastPostMs = studioUser?.lastPostAt ? new Date(studioUser.lastPostAt).getTime() : 0;
  const remainingMs = !bypassCooldown && lastPostMs ? Math.max(0, TEN_MINUTES_MS - (now - lastPostMs)) : 0;
  const onCooldown = remainingMs > 0;

  const ext = recordedMimeType.includes('mp4') ? 'mp4' : 'webm';

  const handleDownloadClip = () => {
    if (!recordedUrl) return;
    const a = document.createElement('a');
    a.href = recordedUrl;
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    a.download = `zayro-gameplay-${stamp}.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const uploadBinaryClip = (blob: Blob, fileName: string): Promise<{ uploadToken: string }> => {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/posts/upload-video');
      xhr.withCredentials = true;
      if (token) {
        xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      }
      xhr.setRequestHeader('X-File-Name', encodeURIComponent(fileName));
      xhr.setRequestHeader('Content-Type', 'application/octet-stream');

      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable && ev.total > 0) {
          setUploadPct(Math.min(99, Math.round((ev.loaded / ev.total) * 100)));
        }
      };

      xhr.onload = () => {
        try {
          const parsed = JSON.parse(xhr.responseText || '{}');
          if (xhr.status >= 200 && xhr.status < 300 && parsed.uploadToken) {
            setUploadPct(100);
            resolve({ uploadToken: parsed.uploadToken as string });
          } else {
            reject(new Error(parsed.error || 'Clip upload failed.'));
          }
        } catch {
          reject(new Error('Invalid server response during clip upload.'));
        }
      };

      xhr.onerror = () => reject(new Error('Network error uploading gameplay clip.'));
      xhr.send(blob);
    });
  };

  const handlePublishToPosts = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recordedBlob || uploading || onCooldown) return;
    if (isOfflineMode) {
      setUploadError('Publishing to Community Posts requires Online Mode. Click Download Clip to save locally!');
      return;
    }
    if (recordedBlob.size > 60 * 1024 * 1024) {
      setUploadError('Clip exceeds 60 MB limit for instant post upload. Download it or record a shorter clip.');
      return;
    }

    setUploadError(null);
    setUploading(true);
    setUploadPct(0);

    try {
      const fileName = `zayro-gameplay-${Date.now()}.${ext}`;
      const { uploadToken } = await uploadBinaryClip(recordedBlob, fileName);

      const res = await authFetch('/api/posts', {
        method: 'POST',
        body: JSON.stringify({
          text: caption.trim() || 'Recorded a gameplay clip in Zayro Studio!',
          videoUploadToken: uploadToken,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setUploadError(data.error || 'Could not publish clip to Posts.');
        return;
      }

      const created = data.post as CommunityPost;
      onPostCreated(created, data.lastPostAt as string);
      setPublishedPostId(created.id);
      setCaption('');
      await recordCreatorContribution();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      <input
        ref={clipInputRef}
        type="file"
        accept="video/webm,video/mp4,video/quicktime,video/x-matroska"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) {
            setPublishedPostId(null);
            setUploadError(null);
            loadImportedClip(file);
          }
        }}
        className="hidden"
      />

      {/* Studio Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#0c1419]/92 backdrop-blur-md border border-emerald-900/60 rounded-xl p-5">
        <div>
          <h2 className="text-xl font-bold text-slate-50 flex items-center gap-2">
            <Clapperboard className="w-5 h-5 text-emerald-400" />
            Zayro Gameplay Screen Recorder
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Capture gameplay screen + mic commentary directly in browser, then download or publish straight to Community Posts
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {(status === 'recording' || status === 'paused') && (
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-rose-500/15 border border-rose-500/40 text-xs font-mono font-bold tabular-nums text-rose-300">
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  status === 'recording' ? 'bg-rose-500 animate-pulse' : 'bg-amber-400'
                }`}
              />
              {status === 'recording' ? 'REC' : 'PAUSED'} · {formatDuration(elapsedSec)}
            </div>
          )}

          {inIframe && (
            <a
              href={window.location.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open Direct Tab
            </a>
          )}
        </div>
      </div>

      {inIframe && (
        <div className="bg-amber-500/10 border border-amber-500/35 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-200">
          <span>
            Browser preview frames restrict screen capture permissions. Click <strong>Open Direct Tab</strong> to record full screen/game tabs, or upload a saved clip directly below.
          </span>
          <a
            href={window.location.href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold hover:bg-amber-400 whitespace-nowrap shrink-0"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Open Direct Tab
          </a>
        </div>
      )}

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Capture Monitor / Clip Review Player */}
        <div className="lg:col-span-8 bg-[#0c1419]/92 backdrop-blur-md border border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-800 flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-200 flex items-center gap-2">
              <Monitor className="w-4 h-4 text-emerald-400" />
              {status === 'recorded'
                ? 'Recorded Clip Review'
                : isBusy
                  ? 'Live Capture Monitor'
                  : 'Capture Preview Stage'}
            </span>
            {status === 'recorded' && recordedBlob && (
              <span className="font-mono tabular-nums text-slate-400">
                {formatDuration(recordedDurationSec)} · {formatBytes(recordedBlob.size)}
              </span>
            )}
          </div>

          <div className="aspect-video bg-[#060b0e] relative flex items-center justify-center">
            {status === 'recorded' && recordedUrl ? (
              <video
                src={recordedUrl}
                controls
                playsInline
                className="w-full h-full object-contain bg-black"
              />
            ) : isBusy ? (
              <video
                ref={liveVideoRef}
                autoPlay
                muted
                playsInline
                className="w-full h-full object-contain bg-black"
              />
            ) : (
              <div className="p-8 max-w-md text-center space-y-4">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center">
                  <Clapperboard className="w-7 h-7 text-emerald-400" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-base font-bold text-slate-100">
                    Ready to Record Gameplay
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                    Click <strong className="text-emerald-300">Start Recording</strong> on the right, pick the game tab, window, or full screen, and switch freely to Play → Base Game or Games Hub while recording.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Controls & Publish */}
        <div className="lg:col-span-4 space-y-5">
          {/* Capture Setup Card */}
          <div className="bg-[#0c1419]/92 backdrop-blur-md border border-slate-800 rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-100">Capture Settings</h3>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => setMicEnabled((m) => !m)}
                className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border text-xs font-semibold transition-colors disabled:opacity-50 ${
                  micEnabled
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400'
                }`}
              >
                {micEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                {micEnabled ? 'Mic On' : 'Mic Off'}
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => setSystemAudioEnabled((s) => !s)}
                className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border text-xs font-semibold transition-colors disabled:opacity-50 ${
                  systemAudioEnabled
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400'
                }`}
              >
                {systemAudioEnabled ? (
                  <Volume2 className="w-4 h-4" />
                ) : (
                  <VolumeX className="w-4 h-4" />
                )}
                {systemAudioEnabled ? 'Game Audio' : 'Muted'}
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-400">Capture Source</label>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg">
                {(
                  [
                    { id: 'any', label: 'Screen / Any Tab' },
                    { id: 'current-tab', label: 'Zayro Studio Tab' },
                  ] as Array<{ id: RecorderCaptureTarget; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={isBusy}
                    onClick={() => setCaptureTarget(opt.id)}
                    className={`py-1.5 px-2 rounded-md text-xs font-semibold transition-colors disabled:opacity-50 ${
                      captureTarget === opt.id
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-400">Video Quality</label>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg">
                {(
                  [
                    { id: '720p', label: '720p · 30fps' },
                    { id: '1080p', label: '1080p · 60fps' },
                  ] as Array<{ id: RecorderQuality; label: string }>
                ).map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    disabled={isBusy}
                    onClick={() => setQuality(q.id)}
                    className={`py-1.5 px-2 rounded-md text-xs font-semibold font-mono tabular-nums transition-colors disabled:opacity-50 ${
                      quality === q.id
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {q.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                disabled={grantingMedia || isBusy}
                onClick={() => void handleGrantCamMic()}
                className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors disabled:opacity-50 ${
                  mediaAccessOk
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-slate-950 border-slate-700 text-slate-200 hover:bg-slate-800'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                {grantingMedia
                  ? 'Requesting Access...'
                  : mediaAccessOk
                    ? 'Camera & Mic Ready'
                    : 'Allow Camera & Mic Access'}
              </button>
              {mediaAccessNote && (
                <p className={`text-[11px] ${mediaAccessOk ? 'text-emerald-300' : 'text-amber-300'}`}>
                  {mediaAccessNote}
                </p>
              )}
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/40 text-xs text-rose-300 flex items-start justify-between gap-2">
                <span>{error}</span>
                <button type="button" onClick={clearError} className="text-rose-200 underline shrink-0">
                  OK
                </button>
              </div>
            )}

            {micNote && (
              <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300">
                {micNote}
              </div>
            )}

            {!isBusy ? (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    setPublishedPostId(null);
                    setUploadError(null);
                    void startRecording();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-sm font-bold transition-colors"
                >
                  <Clapperboard className="w-4 h-4" />
                  {status === 'recorded' ? 'Record New Clip' : 'Start Recording'}
                </button>
                <button
                  type="button"
                  onClick={() => clipInputRef.current?.click()}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold transition-colors"
                >
                  <Film className="w-4 h-4 text-emerald-400" />
                  Import Video Clip (.mp4 / .webm)
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {status === 'recording' ? (
                  <button
                    type="button"
                    onClick={pauseRecording}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-100"
                  >
                    <Pause className="w-4 h-4" />
                    Pause
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={resumeRecording}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-xs font-semibold text-slate-950"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    Resume
                  </button>
                )}

                <button
                  type="button"
                  onClick={stopRecording}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-xs font-semibold text-white"
                >
                  <Square className="w-4 h-4 fill-current" />
                  Stop
                </button>
              </div>
            )}
          </div>

          {/* Export & Post Publish Card (shown once a clip is recorded) */}
          {status === 'recorded' && recordedBlob && (
            <div className="bg-[#0c1419]/92 backdrop-blur-md border border-emerald-500/40 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-100">Export or Publish</h3>
                <button
                  type="button"
                  onClick={() => {
                    setPublishedPostId(null);
                    setUploadError(null);
                    discardRecording();
                  }}
                  className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-rose-300"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Discard
                </button>
              </div>

              <button
                type="button"
                onClick={handleDownloadClip}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-semibold transition-colors"
              >
                <Download className="w-4 h-4 text-emerald-400" />
                Download Clip (.{ext})
              </button>

              {publishedPostId ? (
                <div className="p-3.5 rounded-lg bg-emerald-500/15 border border-emerald-500/40 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    Clip published to Community Posts!
                  </div>
                  <button
                    type="button"
                    onClick={onOpenPostsTab}
                    className="w-full py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold"
                  >
                    View in Community Posts
                  </button>
                </div>
              ) : (
                <form onSubmit={handlePublishToPosts} className="space-y-3 pt-2 border-t border-slate-800">
                  <label className="block text-xs font-semibold text-slate-300">
                    Publish Directly to Posts
                  </label>
                  <textarea
                    rows={2}
                    maxLength={400}
                    value={caption}
                    disabled={uploading || onCooldown}
                    onChange={(e) => setCaption(e.target.value)}
                    placeholder="Write a caption for your gameplay clip..."
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500 resize-none"
                  />

                  {uploading && (
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] font-mono tabular-nums text-emerald-300">
                        <span>Uploading clip...</span>
                        <span>{uploadPct}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 transition-all"
                          style={{ width: `${uploadPct}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {uploadError && <p className="text-xs text-rose-400">{uploadError}</p>}
                  {onCooldown && (
                    <p className="text-xs text-amber-300">
                      Post cooldown active ({Math.ceil(remainingMs / 1000)}s left). You can still download the clip now.
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={uploading || onCooldown}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold disabled:opacity-50 transition-colors"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {uploading ? `Publishing (${uploadPct}%)...` : 'Publish Clip to Posts'}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
