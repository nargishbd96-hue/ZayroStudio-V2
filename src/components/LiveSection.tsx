import React, { useEffect, useRef, useState } from 'react';
import {
  Eye,
  Maximize2,
  MessageSquare,
  Radio,
  Send,
  Square,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { LiveComment, LiveStreamItem, RankDefinition, StudioUserPublic } from '../types';
import { useAuth } from '../context/AuthContext';
import { useLiveStream } from '../context/LiveStreamContext';
import { SafeImage } from './SafeImage';
import { AdminBadgeIcon } from './AdminBadgeIcon';
import { LinkifyText } from './LinkifyText';

const RTC_ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

interface LiveSectionProps {
  streams: LiveStreamItem[];
  members: StudioUserPublic[];
  ranks: RankDefinition[];
  selfSocketId: string | null;
  wsConnected: boolean;
  sendWsEvent: (event: string, payload: Record<string, unknown>) => void;
  subscribeWsEvent: (handler: (event: string, payload: unknown) => void) => () => void;
  onCommentPosted: (streamId: string, comment: LiveComment) => void;
  onOpenPlayerProfile?: (userId: string) => void;
  onOpenChatPopup?: (streamId: string) => void;
  onDismissChatPopup?: (streamId: string) => void;
}

export const LiveSection: React.FC<LiveSectionProps> = ({
  streams,
  members,
  ranks,
  selfSocketId,
  wsConnected,
  sendWsEvent,
  subscribeWsEvent,
  onCommentPosted,
  onOpenPlayerProfile,
  onOpenChatPopup,
  onDismissChatPopup,
}) => {
  const { studioUser, permissions, authFetch } = useAuth();
  const {
    activeBroadcast,
    localBroadcastStream,
    openStartModal,
    endBroadcast,
    endingLive,
    chatPopupOpen,
    openChatPopup,
    closeChatPopup,
    setChatPopupStreamId,
  } = useLiveStream();

  const [selectedStreamId, setSelectedStreamId] = useState<string | null>(null);
  const [remoteMediaStream, setRemoteMediaStream] = useState<MediaStream | null>(null);
  const [viewerMuted, setViewerMuted] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [sendingComment, setSendingComment] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const playerWrapperRef = useRef<HTMLDivElement | null>(null);
  const commentsEndRef = useRef<HTMLDivElement | null>(null);
  const viewerPcRef = useRef<RTCPeerConnection | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);

  // Keep selectedStreamId valid
  useEffect(() => {
    if (streams.length === 0) {
      setSelectedStreamId(null);
      return;
    }
    if (!selectedStreamId || !streams.some((s) => s.id === selectedStreamId)) {
      setSelectedStreamId(streams[0].id);
    }
  }, [streams, selectedStreamId]);

  const selectedStream = streams.find((s) => s.id === selectedStreamId) ?? streams[0] ?? null;

  // Countdown tick when any stream is in ended 5s window
  useEffect(() => {
    if (!streams.some((s) => s.status === 'ended')) return;
    const timer = window.setInterval(() => setNowTick(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [streams]);

  const isWatchingOwnStream =
    Boolean(selectedStream) &&
    Boolean(activeBroadcast) &&
    selectedStream?.id === activeBroadcast?.id &&
    Boolean(localBroadcastStream);

  // Manage WebRTC viewer connection for watching another user's stream
  useEffect(() => {
    if (!selectedStream || isWatchingOwnStream || !wsConnected || !selfSocketId) {
      if (viewerPcRef.current) {
        try {
          viewerPcRef.current.close();
        } catch {
          // ignore
        }
        viewerPcRef.current = null;
      }
      pendingIceRef.current = [];
      setRemoteMediaStream(null);
      return;
    }

    const streamId = selectedStream.id;
    sendWsEvent('live:join', { streamId });

    const cleanupPc = () => {
      if (viewerPcRef.current) {
        try {
          viewerPcRef.current.close();
        } catch {
          // ignore
        }
        viewerPcRef.current = null;
      }
      pendingIceRef.current = [];
      setRemoteMediaStream(null);
    };

    const unsubscribe = subscribeWsEvent((event, rawPayload) => {
      const payload = (rawPayload ?? {}) as Record<string, unknown>;
      if (String(payload.streamId || '') !== streamId) return;

      if (event === 'live:rtc:offer') {
        const fromSocketId = String(payload.fromSocketId || '');
        const sdp = payload.sdp as RTCSessionDescriptionInit | undefined;
        if (!fromSocketId || !sdp) return;

        cleanupPc();
        const pc = new RTCPeerConnection({ iceServers: RTC_ICE_SERVERS });
        viewerPcRef.current = pc;

        pc.ontrack = (ev) => {
          const incoming = ev.streams[0];
          if (incoming) {
            setRemoteMediaStream(incoming);
          } else {
            setRemoteMediaStream((prev) => {
              const ms = prev ? new MediaStream(prev.getTracks()) : new MediaStream();
              ms.addTrack(ev.track);
              return ms;
            });
          }
        };

        pc.onicecandidate = (ev) => {
          if (ev.candidate) {
            sendWsEvent('live:rtc:ice', {
              streamId,
              targetSocketId: fromSocketId,
              candidate: ev.candidate.toJSON(),
            });
          }
        };

        void (async () => {
          try {
            await pc.setRemoteDescription(new RTCSessionDescription(sdp));
            const queued = pendingIceRef.current;
            pendingIceRef.current = [];
            for (const c of queued) {
              await pc.addIceCandidate(new RTCIceCandidate(c));
            }
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            sendWsEvent('live:rtc:answer', {
              streamId,
              targetSocketId: fromSocketId,
              sdp: answer,
            });
          } catch {
            // ignore SDP failure
          }
        })();
      } else if (event === 'live:rtc:ice') {
        const candidate = payload.candidate as RTCIceCandidateInit | undefined;
        if (!candidate) return;
        const pc = viewerPcRef.current;
        if (pc && pc.remoteDescription) {
          void pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
        } else {
          pendingIceRef.current.push(candidate);
        }
      }
    });

    return () => {
      unsubscribe();
      sendWsEvent('live:leave', { streamId });
      cleanupPc();
    };
  }, [
    selectedStream?.id,
    selectedStream?.streamerSocketId,
    isWatchingOwnStream,
    wsConnected,
    selfSocketId,
    sendWsEvent,
    subscribeWsEvent,
  ]);

  // Bind active MediaStream (own local or remote WebRTC) to <video>
  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl) return;
    const streamToPlay = isWatchingOwnStream ? localBroadcastStream : remoteMediaStream;
    if (videoEl.srcObject !== streamToPlay) {
      videoEl.srcObject = streamToPlay;
    }
    if (streamToPlay) {
      void videoEl.play().catch(() => {});
    }
  }, [isWatchingOwnStream, localBroadcastStream, remoteMediaStream, selectedStream?.id]);

  // Auto-scroll comments
  useEffect(() => {
    commentsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [selectedStream?.comments.length]);

  const handleToggleFullscreen = async () => {
    const el = playerWrapperRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // ignore fullscreen denial
    }
  };

  const handleSendComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStream || selectedStream.status === 'ended') return;
    const clean = commentText.trim();
    if (!clean) return;
    setSendingComment(true);
    setCommentError(null);
    try {
      const res = await authFetch(
        `/api/live/${encodeURIComponent(selectedStream.id)}/comments`,
        {
          method: 'POST',
          body: JSON.stringify({ text: clean }),
        }
      );
      const data = (await res.json()) as { comment?: LiveComment; error?: string };
      if (!res.ok || !data.comment) {
        setCommentError(data.error || 'Could not post comment.');
      } else {
        onCommentPosted(selectedStream.id, data.comment);
        setCommentText('');
      }
    } catch {
      setCommentError('Failed to send comment.');
    } finally {
      setSendingComment(false);
    }
  };

  const getCountdownSeconds = (stream: LiveStreamItem): number => {
    if (!stream.endedAt) return 5;
    const elapsedMs = nowTick - new Date(stream.endedAt).getTime();
    return Math.max(0, Math.ceil((5000 - elapsedMs) / 1000));
  };

  const canEndSelectedStream =
    Boolean(selectedStream) &&
    Boolean(studioUser) &&
    selectedStream?.status === 'live' &&
    (selectedStream?.streamerId === studioUser?.id ||
      studioUser?.isOwner ||
      permissions.isAdmin ||
      permissions.canModerate);

  const hasVideoTrack = Boolean(
    (isWatchingOwnStream ? localBroadcastStream : remoteMediaStream)?.getVideoTracks().length
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-50">Live Streams</h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Watch community broadcasts in real time, leave live comments, or start your own stream
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          {selectedStream && selectedStream.status === 'live' && (
            <button
              type="button"
              onClick={() => {
                if (chatPopupOpen) {
                  onDismissChatPopup?.(selectedStream.id);
                  closeChatPopup();
                } else {
                  onOpenChatPopup?.(selectedStream.id);
                  openChatPopup(selectedStream.id);
                }
              }}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                chatPopupOpen
                  ? 'bg-cyan-500/15 border-cyan-500/60 text-cyan-300'
                  : 'bg-slate-900 border-slate-700 hover:border-cyan-500/50 text-slate-200'
              }`}
            >
              <MessageSquare className="w-4 h-4 text-cyan-400" />
              {chatPopupOpen ? 'Hide Chat Pop-up' : 'Chat Pop-up'}
            </button>
          )}
          {activeBroadcast ? (
            <button
              type="button"
              onClick={() => void endBroadcast()}
              disabled={endingLive}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              {endingLive ? 'Ending...' : 'End Live'}
            </button>
          ) : (
            <button
              type="button"
              onClick={openStartModal}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <Radio className="w-4 h-4" />
              Live Start
            </button>
          )}
        </div>
      </div>

      {streams.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-center mx-auto text-rose-400">
            <Radio className="w-6 h-6" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h3 className="text-base font-bold text-slate-100">No Live Streams Right Now</h3>
            <p className="text-xs sm:text-sm text-slate-400">
              Anyone in Zayro Studio can go live with a title, description, and thumbnail. Click Live Start to broadcast your game or camera.
            </p>
          </div>
          <button
            type="button"
            onClick={openStartModal}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
          >
            <Radio className="w-4 h-4" />
            Live Start
          </button>
        </div>
      ) : (
        <>
          {selectedStream && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              {/* Video Stage */}
              <div className="xl:col-span-8 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                <div
                  ref={playerWrapperRef}
                  className="relative aspect-video bg-slate-950 overflow-hidden"
                >
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted={isWatchingOwnStream || viewerMuted}
                    className={`w-full h-full object-contain ${
                      hasVideoTrack ? 'opacity-100' : 'opacity-0'
                    }`}
                  />

                  {!hasVideoTrack && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <SafeImage
                        src={selectedStream.thumbnailUrl}
                        alt={selectedStream.title}
                        className="absolute inset-0 w-full h-full object-cover opacity-35"
                      />
                      <div className="relative z-10 px-5 py-3 rounded-xl bg-slate-950/85 border border-slate-800 text-center space-y-1">
                        <div className="text-xs font-semibold text-cyan-300">
                          {selectedStream.status === 'ended'
                            ? 'Broadcast Ended'
                            : 'Connecting Live Video...'}
                        </div>
                        <div className="text-xs text-slate-400">
                          Waiting for stream media frames from @{selectedStream.streamerUsername}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Top Live Telemetry */}
                  <div className="absolute top-3 left-3 right-3 z-20 flex items-center justify-between gap-2 pointer-events-none">
                    <div className="px-3 py-1.5 rounded-lg bg-slate-950/80 border border-slate-800/90 flex items-center gap-2 text-xs">
                      {selectedStream.status === 'live' ? (
                        <>
                          <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                          <span className="font-bold text-rose-400">LIVE</span>
                        </>
                      ) : (
                        <span className="font-bold text-amber-300">
                          ENDED · {getCountdownSeconds(selectedStream)}s
                        </span>
                      )}
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span className="inline-flex items-center gap-1 text-slate-200 font-mono tabular-nums">
                        <Eye className="w-3.5 h-3.5 text-cyan-400" />
                        {selectedStream.viewerCount}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 pointer-events-auto">
                      {!isWatchingOwnStream && (
                        <button
                          type="button"
                          onClick={() => setViewerMuted((m) => !m)}
                          className="p-2 rounded-lg bg-slate-950/80 border border-slate-800 text-slate-200 hover:bg-slate-900"
                          aria-label={viewerMuted ? 'Unmute stream' : 'Mute stream'}
                        >
                          {viewerMuted ? (
                            <VolumeX className="w-4 h-4" />
                          ) : (
                            <Volume2 className="w-4 h-4" />
                          )}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleToggleFullscreen}
                        className="p-2 rounded-lg bg-slate-950/80 border border-slate-800 text-slate-200 hover:bg-slate-900"
                        aria-label="Fullscreen stream"
                      >
                        <Maximize2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* 5-second disappearance overlay when ended */}
                  {selectedStream.status === 'ended' && (
                    <div className="absolute inset-0 z-30 bg-slate-950/80 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center space-y-2">
                      <div className="text-xs font-semibold text-amber-400">Live Stream Ended</div>
                      <h3 className="text-xl font-bold text-slate-50">{selectedStream.title}</h3>
                      <p className="text-xs sm:text-sm text-slate-300 font-mono tabular-nums">
                        Removing from Live tab in {getCountdownSeconds(selectedStream)}s...
                      </p>
                    </div>
                  )}
                </div>

                {/* Stream Info Bar */}
                <div className="p-5 space-y-3 border-t border-slate-800">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => onOpenPlayerProfile?.(selectedStream.streamerId)}
                        className="w-11 h-11 rounded-lg overflow-hidden border border-slate-700 shrink-0 hover:border-cyan-500/60 transition-colors"
                      >
                        <SafeImage
                          src={selectedStream.streamerAvatarUrl}
                          alt={selectedStream.streamerName}
                          className="w-full h-full object-cover"
                        />
                      </button>
                      <div className="min-w-0">
                        <h3 className="text-lg font-bold text-slate-50 truncate">
                          {selectedStream.title}
                        </h3>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400 mt-0.5">
                          <button
                            type="button"
                            onClick={() => onOpenPlayerProfile?.(selectedStream.streamerId)}
                            className="font-semibold text-slate-200 hover:text-cyan-300 transition-colors"
                          >
                            {selectedStream.streamerName}
                          </button>
                          <AdminBadgeIcon
                            username={selectedStream.streamerUsername}
                            member={members.find((m) => m.id === selectedStream.streamerId)}
                            ranks={ranks}
                          />
                          <span>@{selectedStream.streamerUsername}</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {selectedStream.sourceMode === 'screen' ? 'Screen Share' : 'Camera'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {selectedStream.viewerCount} watching
                          </span>
                        </div>
                      </div>
                    </div>

                    {canEndSelectedStream && (
                      <button
                        type="button"
                        onClick={() => void endBroadcast(selectedStream.id)}
                        disabled={endingLive}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 self-start"
                      >
                        <Square className="w-3.5 h-3.5 fill-current" />
                        End Live
                      </button>
                    )}
                  </div>

                  {selectedStream.description && (
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed pt-2 border-t border-slate-800/80">
                      <LinkifyText text={selectedStream.description} />
                    </p>
                  )}
                </div>
              </div>

              {/* Live Comments Panel */}
              <div className="xl:col-span-4 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden flex flex-col h-[520px]">
                <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-cyan-400" />
                    Live Comments
                  </h3>
                  <span className="text-xs font-mono tabular-nums text-slate-400">
                    {selectedStream.comments.length}
                  </span>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  {selectedStream.comments.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center text-xs text-slate-500 px-4">
                      No comments yet. Say hello to @{selectedStream.streamerUsername}!
                    </div>
                  ) : (
                    selectedStream.comments.map((c) => (
                      <div key={c.id} className="flex items-start gap-2.5">
                        <div className="w-7 h-7 rounded-lg overflow-hidden border border-slate-700 shrink-0 mt-0.5">
                          <SafeImage
                            src={c.avatarUrl}
                            alt={c.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 text-xs">
                            <button
                              type="button"
                              onClick={() => onOpenPlayerProfile?.(c.userId)}
                              className="font-semibold text-slate-200 hover:text-cyan-300 transition-colors truncate"
                            >
                              {c.name}
                            </button>
                            <AdminBadgeIcon
                              username={c.username}
                              member={members.find((m) => m.id === c.userId)}
                              ranks={ranks}
                            />
                            <span className="text-slate-500 font-mono text-[11px] shrink-0">
                              {new Date(c.createdAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                          <p className="text-xs text-slate-300 mt-0.5 break-words">
                            <LinkifyText text={c.text} />
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                  <div ref={commentsEndRef} />
                </div>

                <form
                  onSubmit={handleSendComment}
                  className="p-3 border-t border-slate-800 space-y-2 bg-slate-950/50"
                >
                  {commentError && (
                    <div className="text-[11px] text-rose-400">{commentError}</div>
                  )}
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={300}
                      disabled={selectedStream.status === 'ended' || sendingComment}
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder={
                        selectedStream.status === 'ended'
                          ? 'Stream ended'
                          : 'Write a live comment...'
                      }
                      className="flex-1 px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500 disabled:opacity-50"
                    />
                    <button
                      type="submit"
                      disabled={
                        selectedStream.status === 'ended' || sendingComment || !commentText.trim()
                      }
                      className="inline-flex items-center justify-center px-3 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap"
                      aria-label="Send live comment"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Active Live Streams Directory */}
          <div className="space-y-3 pt-2 border-t border-slate-800/80">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                <Users className="w-4 h-4 text-cyan-400" />
                Active Channels ({streams.length})
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {streams.map((stream) => {
                const isSelected = selectedStream?.id === stream.id;
                const remaining = getCountdownSeconds(stream);
                return (
                  <button
                    key={stream.id}
                    type="button"
                    onClick={() => {
                      setSelectedStreamId(stream.id);
                      if (chatPopupOpen) {
                        setChatPopupStreamId(stream.id);
                      }
                    }}
                    className={`text-left rounded-xl border overflow-hidden transition-colors flex flex-col ${
                      isSelected
                        ? 'bg-cyan-500/10 border-cyan-500/60'
                        : 'bg-slate-900 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="relative aspect-video bg-slate-950 overflow-hidden">
                      <SafeImage
                        src={stream.thumbnailUrl}
                        alt={stream.title}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                      <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2 text-xs">
                        {stream.status === 'live' ? (
                          <span className="font-bold text-rose-400">LIVE</span>
                        ) : (
                          <span className="font-bold text-amber-300">
                            Ended · Removing in {remaining}s
                          </span>
                        )}
                        <span className="text-slate-200 font-mono tabular-nums">
                          {stream.viewerCount} watching
                        </span>
                      </div>
                    </div>

                    <div className="p-3.5 space-y-1.5">
                      <div className="text-sm font-bold text-slate-50 truncate">{stream.title}</div>
                      {stream.description && (
                        <p className="text-xs text-slate-400 line-clamp-1">{stream.description}</p>
                      )}
                      <div className="text-xs text-slate-400 flex items-center gap-1.5 pt-1">
                        <span className="font-medium text-slate-200 truncate">
                          {stream.streamerName}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {stream.comments.length} comments
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
