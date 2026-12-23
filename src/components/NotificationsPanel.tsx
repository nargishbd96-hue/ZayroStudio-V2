import React, { useState } from 'react';
import { Bell, BellRing, Check, CheckCheck, MessageSquare, ShieldAlert, X } from 'lucide-react';
import {
  ResourcePack,
  StudioNotification,
  StudioVideo,
  TextureGenApplication,
  WikiArticle,
  YouTuberApplication,
} from '../types';
import { useAuth } from '../context/AuthContext';

interface NotificationsPanelProps {
  open: boolean;
  onClose: () => void;
  notifications: StudioNotification[];
  onMarkAllRead: () => void;
  onOpenChatRoom: (roomId: string, notifId: string) => void;
  onDecisionDone: (
    kind: 'pack' | 'video' | 'wiki' | 'youtuber' | 'texture-gen',
    updatedItem:
      | ResourcePack
      | StudioVideo
      | WikiArticle
      | YouTuberApplication
      | TextureGenApplication,
    notifId: string,
    decision: 'approved' | 'rejected'
  ) => void;
}

export const NotificationsPanel: React.FC<NotificationsPanelProps> = ({
  open,
  onClose,
  notifications,
  onMarkAllRead,
  onOpenChatRoom,
  onDecisionDone,
}) => {
  const { studioUser, permissions, authFetch } = useAuth();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [browserPerm, setBrowserPerm] = useState<NotificationPermission>(
    typeof window !== 'undefined' && 'Notification' in window
      ? window.Notification.permission
      : 'denied'
  );

  if (!open || !studioUser) return null;

  const canHandleApprovals = studioUser.isOwner || permissions.isAdmin || permissions.canApprove;
  const supportsBrowserAlerts = typeof window !== 'undefined' && 'Notification' in window;

  const handleEnableBrowserAlerts = async () => {
    if (!supportsBrowserAlerts) return;
    try {
      const result = await window.Notification.requestPermission();
      setBrowserPerm(result);
    } catch {
      // ignore permission prompt error
    }
  };

  const handleDecision = async (
    notif: StudioNotification,
    decision: 'approved' | 'rejected'
  ) => {
    if (
      !notif.targetKind ||
      !notif.targetId ||
      notif.targetKind === 'chat' ||
      notif.targetKind === 'meeting'
    )
      return;
    setBusyId(notif.id);
    try {
      const res = await authFetch('/api/admin/approvals', {
        method: 'POST',
        body: JSON.stringify({
          kind: notif.targetKind,
          id: notif.targetId,
          decision,
        }),
      });
      if (res.ok) {
        const updated = await res.json().catch(() => ({}));
        onDecisionDone(
          notif.targetKind,
          updated as
            | ResourcePack
            | StudioVideo
            | WikiArticle
            | YouTuberApplication
            | TextureGenApplication,
          notif.id,
          decision
        );
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/75 backdrop-blur-xs">
      <div className="w-full max-w-md bg-slate-900 border-l border-slate-800 h-full flex flex-col shadow-2xl">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <Bell className="w-4 h-4 text-cyan-400 shrink-0" />
            <h2 className="text-base font-semibold text-slate-100 truncate">Notifications</h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {supportsBrowserAlerts && browserPerm === 'default' && (
              <button
                type="button"
                onClick={handleEnableBrowserAlerts}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-xs font-medium text-cyan-200 hover:bg-cyan-500/25 whitespace-nowrap"
                title="Enable browser popup alerts for incoming messages"
              >
                <BellRing className="w-3.5 h-3.5 text-cyan-400" />
                Alerts
              </button>
            )}
            {notifications.length > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 hover:bg-slate-700 whitespace-nowrap"
              >
                <CheckCheck className="w-3.5 h-3.5 text-cyan-400" />
                Mark read
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800"
              aria-label="Close notifications"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-800/80">
          {notifications.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <Bell className="w-7 h-7 text-slate-600 mx-auto" />
              <p className="text-sm font-medium text-slate-300">No notifications yet</p>
              <p className="text-xs text-slate-500">
                {canHandleApprovals
                  ? 'New chat messages, DM alerts, and permission requests will appear right here.'
                  : 'New chat messages, DM alerts, upload approvals, and ranks will appear here.'}
              </p>
            </div>
          ) : (
            notifications.map((notif) => {
              const unread = !notif.readBy.includes(studioUser.id);
              const isPendingRequest =
                notif.type === 'approval_request' &&
                notif.status === 'pending' &&
                canHandleApprovals;
              const isChatMessage = notif.type === 'chat_message' && Boolean(notif.roomId);

              return (
                <div
                  key={notif.id}
                  className={`p-4 space-y-2.5 ${unread ? 'bg-cyan-500/5' : ''}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {notif.type === 'approval_request' && (
                        <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
                      )}
                      {isChatMessage && (
                        <MessageSquare className="w-4 h-4 text-cyan-400 shrink-0" />
                      )}
                      <span className="text-xs font-semibold text-slate-100 truncate">
                        {notif.title}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-slate-500 shrink-0">
                      {new Date(notif.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed break-words">{notif.message}</p>

                  {isChatMessage && notif.roomId ? (
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => onOpenChatRoom(notif.roomId as string, notif.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-200 font-medium text-xs hover:bg-cyan-500/25"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        Open Chat
                      </button>
                      {unread && (
                        <span className="text-[11px] font-medium text-cyan-400">Unread</span>
                      )}
                    </div>
                  ) : isPendingRequest ? (
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={busyId === notif.id}
                        onClick={() => handleDecision(notif, 'approved')}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-xs hover:bg-emerald-400 disabled:opacity-60"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Allow & Publish
                      </button>
                      <button
                        type="button"
                        disabled={busyId === notif.id}
                        onClick={() => handleDecision(notif, 'rejected')}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-rose-300 font-medium text-xs hover:bg-slate-700 disabled:opacity-60"
                      >
                        <X className="w-3.5 h-3.5" />
                        Deny
                      </button>
                    </div>
                  ) : (
                    notif.status && (
                      <div
                        className={`text-xs font-medium capitalize ${
                          notif.status === 'approved'
                            ? 'text-emerald-400'
                            : notif.status === 'rejected'
                              ? 'text-rose-400'
                              : 'text-amber-400'
                        }`}
                      >
                        Status: {notif.status}
                      </div>
                    )
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

