import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  GripHorizontal,
  Maximize2,
  MessageSquare,
  Minimize2,
  Radio,
  Send,
  X,
} from 'lucide-react';
import { LiveComment, LiveStreamItem, RankDefinition, StudioUserPublic } from '../types';
import { useAuth } from '../context/AuthContext';
import { useLiveStream } from '../context/LiveStreamContext';
import { SafeImage } from './SafeImage';
import { AdminBadgeIcon } from './AdminBadgeIcon';
import { LinkifyText } from './LinkifyText';

interface FloatingLiveChatOverlayProps {
  streams: LiveStreamItem[];
  members: StudioUserPublic[];
  ranks: RankDefinition[];
  onCommentPosted: (streamId: string, comment: LiveComment) => void;
  onDismissPopup: (streamId: string) => void;
  onOpenPlayerProfile?: (userId: string) => void;
  onOpenLiveTab?: () => void;
}

export const FloatingLiveChatOverlay: React.FC<FloatingLiveChatOverlayProps> = ({
  streams,
  members,
  ranks,
  onCommentPosted,
  onDismissPopup,
  onOpenPlayerProfile,
  onOpenLiveTab,
}) => {
  const { authFetch } = useAuth();
  const {
    activeBroadcast,
    chatPopupOpen,
    chatPopupStreamId,
    setChatPopupStreamId,
    closeChatPopup,
  } = useLiveStream();

  const [minimized, setMinimized] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [sendingComment, setSendingComment] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [pos, setPos] = useState<{ x: number; y: number }>(() => {
    if (typeof window === 'undefined') return { x: 24, y: 120 };
    return {
      x: Math.max(12, window.innerWidth - 364),
      y: Math.max(80, window.innerHeight - 440),
    };
  });

  const dragStateRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const commentsEndRef = useRef<HTMLDivElement | null>(null);

  const liveStreams = streams.filter((s) => s.status === 'live');

  const targetStream =
    streams.find((s) => s.id === chatPopupStreamId) ??
    (activeBroadcast ? streams.find((s) => s.id === activeBroadcast.id) : undefined) ??
    liveStreams[0] ??
    activeBroadcast ??
    null;

  // Automatically close popup if no live stream exists anymore
  useEffect(() => {
    if (chatPopupOpen && liveStreams.length === 0 && !activeBroadcast) {
      closeChatPopup();
    }
  }, [chatPopupOpen, liveStreams.length, activeBroadcast, closeChatPopup]);

  // Reset minimized state when reopened cleanly
  useEffect(() => {
    if (chatPopupOpen) {
      setCommentError(null);
    }
  }, [chatPopupOpen, targetStream?.id]);

  // Auto-scroll to newest comment
  useEffect(() => {
    if (!chatPopupOpen || minimized) return;
    commentsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatPopupOpen, minimized, targetStream?.comments.length]);

  const getPanelDims = useCallback(() => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const width = Math.min(344, Math.max(260, vw - 24));
    const height = minimized ? 48 : Math.min(380, Math.max(260, (typeof window !== 'undefined' ? window.innerHeight : 720) - 120));
    return { width, height };
  }, [minimized]);

  // Clamp position within viewport on resize or minimize toggle
  useEffect(() => {
    const clampPosition = () => {
      if (typeof window === 'undefined') return;
      const { width, height } = getPanelDims();
      const maxX = Math.max(12, window.innerWidth - width - 12);
      const maxY = Math.max(12, window.innerHeight - height - 12);
      setPos((prev) => ({
        x: Math.min(maxX, Math.max(12, prev.x)),
        y: Math.min(maxY, Math.max(12, prev.y)),
      }));
    };
    clampPosition();
    window.addEventListener('resize', clampPosition);
    return () => window.removeEventListener('resize', clampPosition);
  }, [getPanelDims]);

  // Pointer drag lifecycle
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const drag = dragStateRef.current;
      if (!drag || typeof window === 'undefined') return;
      const { width, height } = getPanelDims();
      const maxX = Math.max(12, window.innerWidth - width - 12);
      const maxY = Math.max(12, window.innerHeight - height - 12);
      const nextX = Math.min(maxX, Math.max(12, drag.origX + (e.clientX - drag.startX)));
      const nextY = Math.min(maxY, Math.max(12, drag.origY + (e.clientY - drag.startY)));
      setPos({ x: Math.round(nextX), y: Math.round(nextY) });
    };
    const onPointerUp = () => {
      dragStateRef.current = null;
    };
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [getPanelDims]);

  if (!chatPopupOpen || !targetStream) return null;

  const { width, height } = getPanelDims();

  const handleHeaderPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, select, input, textarea, a')) return;
    e.preventDefault();
    dragStateRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
    };
  };

  const handleClose = () => {
    onDismissPopup(targetStream.id);
    closeChatPopup();
  };

  const handleSendComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (targetStream.status === 'ended') return;
    const clean = commentText.trim();
    if (!clean) return;
    setSendingComment(true);
    setCommentError(null);
    try {
      const res = await authFetch(
        `/api/live/${encodeURIComponent(targetStream.id)}/comments`,
        {
          method: 'POST',
          body: JSON.stringify({ text: clean }),
        }
      );
      const data = (await res.json()) as { comment?: LiveComment; error?: string };
      if (!res.ok || !data.comment) {
        setCommentError(data.error || 'Could not post comment.');
      } else {
        onCommentPosted(targetStream.id, data.comment);
        setCommentText('');
      }
    } catch {
      setCommentError('Failed to send live comment.');
    } finally {
      setSendingComment(false);
    }
  };

  return (
    <div
      style={{
        left: `${pos.x}px`,
        top: `${pos.y}px`,
        width: `${width}px`,
        height: `${height}px`,
      }}
      className="fixed z-50 flex flex-col rounded-xl bg-[#091217]/95 backdrop-blur-md border border-cyan-500/45 shadow-2xl overflow-hidden"
      role="dialog"
      aria-label="Floating Live Chat"
    >
      {/* Draggable Header Bar */}
      <div
        onPointerDown={handleHeaderPointerDown}
        className="h-12 px-3 border-b border-slate-800/90 bg-slate-950/85 flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing select-none touch-none shrink-0"
      >
        <div className="flex items-center gap-2 min-w-0">
          <GripHorizontal className="w-4 h-4 text-slate-500 shrink-0" />
          {targetStream.status === 'live' ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-400 shrink-0">
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
              LIVE CHAT
            </span>
          ) : (
            <span className="text-[11px] font-bold text-amber-300 shrink-0">ENDED</span>
          )}
          <span className="text-xs font-medium text-slate-200 truncate">
            {targetStream.title}
          </span>
          <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
            ({targetStream.comments.length})
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {onOpenLiveTab && (
            <button
              type="button"
              onClick={onOpenLiveTab}
              className="p-1.5 rounded-md text-slate-400 hover:text-cyan-300 hover:bg-slate-800/80 transition-colors"
              title="Open Live tab"
              aria-label="Open Live tab"
            >
              <Radio className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setMinimized((m) => !m)}
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 transition-colors"
            title={minimized ? 'Expand Live Chat' : 'Minimize Live Chat'}
            aria-label={minimized ? 'Expand Live Chat' : 'Minimize Live Chat'}
          >
            {minimized ? (
              <Maximize2 className="w-3.5 h-3.5" />
            ) : (
              <Minimize2 className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-md bg-rose-600/80 hover:bg-rose-500 text-white transition-colors"
            title="Close Live Chat Pop-up"
            aria-label="Close Live Chat Pop-up"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {!minimized && (
        <>
          {/* Optional Channel Switcher when multiple streams are live */}
          {liveStreams.length > 1 && (
            <div className="px-3 py-1.5 border-b border-slate-800/80 bg-slate-900/70 flex items-center justify-between gap-2 shrink-0">
              <span className="text-[11px] text-slate-400 flex items-center gap-1 shrink-0">
                <MessageSquare className="w-3 h-3 text-cyan-400" />
                Channel
              </span>
              <select
                value={targetStream.id}
                onChange={(e) => setChatPopupStreamId(e.target.value)}
                aria-label="Select live channel for chat"
                className="flex-1 min-w-0 px-2 py-1 rounded-md bg-slate-950 border border-slate-800 text-[11px] text-slate-200 focus:outline-none focus:border-cyan-500"
              >
                {liveStreams.map((stream) => (
                  <option key={stream.id} value={stream.id}>
                    {stream.title} (@{stream.streamerUsername})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Scrollable Comments List */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            {targetStream.comments.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-xs text-slate-400 px-4">
                No live comments yet. Drag this chat anywhere or say hi to @
                {targetStream.streamerUsername}!
              </div>
            ) : (
              targetStream.comments.map((c) => (
                <div key={c.id} className="flex items-start gap-2">
                  <div className="w-6 h-6 rounded-md overflow-hidden border border-slate-700 shrink-0 mt-0.5">
                    <SafeImage
                      src={c.avatarUrl}
                      alt={c.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-[11px]">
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
                      <span className="text-slate-500 font-mono tabular-nums text-[10px] shrink-0">
                        {new Date(c.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 mt-0.5 break-words leading-snug">
                      <LinkifyText text={c.text} />
                    </p>
                  </div>
                </div>
              ))
            )}
            <div ref={commentsEndRef} />
          </div>

          {/* Live Comment Input */}
          <form
            onSubmit={handleSendComment}
            className="p-2.5 border-t border-slate-800/90 bg-slate-950/75 space-y-1.5 shrink-0"
          >
            {commentError && <div className="text-[11px] text-rose-400">{commentError}</div>}
            <div className="flex items-center gap-2">
              <input
                type="text"
                maxLength={300}
                disabled={targetStream.status === 'ended' || sendingComment}
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder={
                  targetStream.status === 'ended' ? 'Live stream ended' : 'Chat on live stream...'
                }
                className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500 disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={
                  targetStream.status === 'ended' || sendingComment || !commentText.trim()
                }
                className="inline-flex items-center justify-center px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                aria-label="Send live chat message"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        </>
      )}
    </div>
  );
};
