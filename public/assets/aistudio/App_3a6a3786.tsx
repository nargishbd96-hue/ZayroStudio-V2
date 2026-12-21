import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  Bell,
  BookOpen,
  Crown,
  FileText,
  Gamepad2,
  Gift,
  MessageSquare,
  Package,
  Phone,
  PhoneOff,
  Video,
  VideoOff,
  X,
  Youtube,
} from 'lucide-react';
import {
  CallInvite,
  ChatGroup,
  ChatMessage,
  ChatReactionMap,
  CommunityPost,
  GiveawayState,
  LeaderboardEntry,
  MeetingParticipant,
  MeetingRoom,
  NavTab,
  RankDefinition,
  ResourcePack,
  StudioNotification,
  StudioUserPublic,
  StudioVideo,
  WikiArticle,
  YouTuberApplication,
} from './types';
import { AuthProvider, useAuth } from './context/AuthContext';
import {
  FaceCamProvider,
  FloatingFaceCamOverlay,
  useFaceCam,
} from './context/FaceCamContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { EntryAuthGate } from './components/EntryAuthGate';
import { PostsSection } from './components/PostsSection';
import { YouTubeSection } from './components/YouTubeSection';
import { ChatSection } from './components/ChatSection';
import { MeetingsSection } from './components/MeetingsSection';
import { ResourcesSection } from './components/ResourcesSection';
import { GamesSection } from './components/GamesSection';
import { GiveawaySection } from './components/GiveawaySection';
import { WikiSection } from './components/WikiSection';
import { AdminPanelSection } from './components/AdminPanelSection';
import { ProfileModal } from './components/ProfileModal';
import { NotificationsPanel } from './components/NotificationsPanel';
import { SafeImage } from './components/SafeImage';
import { AdminBadgeIcon } from './components/AdminBadgeIcon';

function playNotificationChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.19);
    osc.onended = () => {
      void ctx.close().catch(() => {});
    };
  } catch {
    // ignore audio autoplay restriction
  }
}

const StudioShell: React.FC = () => {
  const {
    token,
    studioUser,
    restoringSession,
    setStudioUser,
    ranks,
    setRanks,
    permissions,
    recentTrophy,
    dismissRecentTrophy,
    authFetch,
  } = useAuth();
  const { faceCamOn, camLoading, toggleFaceCam, stopFaceCam, inlineHostActive } = useFaceCam();

  useEffect(() => {
    if (!studioUser && faceCamOn) {
      stopFaceCam();
    }
  }, [studioUser, faceCamOn, stopFaceCam]);

  const [activeTab, setActiveTab] = useState<NavTab>('posts');
  const [requestedChatRoomId, setRequestedChatRoomId] = useState<string | null>(null);
  const [liveNotifToast, setLiveNotifToast] = useState<StudioNotification | null>(null);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const activeTabRef = useRef<NavTab>('posts');
  const activeChatRoomIdRef = useRef<string>('official-zayro-lounge');

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  useEffect(() => {
    if (!liveNotifToast) return;
    const timer = window.setTimeout(() => {
      setLiveNotifToast((prev) => (prev?.id === liveNotifToast.id ? null : prev));
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [liveNotifToast]);

  const [members, setMembers] = useState<StudioUserPublic[]>([]);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [chatGroups, setChatGroups] = useState<ChatGroup[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [packs, setPacks] = useState<ResourcePack[]>([]);
  const [videos, setVideos] = useState<StudioVideo[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [melonLeaderboard, setMelonLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [notifications, setNotifications] = useState<StudioNotification[]>([]);
  const [giveaway, setGiveaway] = useState<GiveawayState>({
    status: 'closed',
    title: 'Zayro Pack Giveaway',
    packs: [],
    entries: [],
    spinSeq: 0,
    winnerIndex: null,
    lastWinner: null,
    updatedAt: new Date().toISOString(),
  });
  const [wikiArticles, setWikiArticles] = useState<WikiArticle[]>([]);
  const [youtuberApplications, setYoutuberApplications] = useState<YouTuberApplication[]>([]);
  const [meetingRooms, setMeetingRooms] = useState<MeetingRoom[]>([]);
  const [meetingParticipants, setMeetingParticipants] = useState<
    Record<string, MeetingParticipant[]>
  >({});
  const [selfSocketId, setSelfSocketId] = useState<string | null>(null);
  const [incomingCall, setIncomingCall] = useState<CallInvite | null>(null);
  const [pendingJoinRequest, setPendingJoinRequest] = useState<{
    roomId: string;
    mode: 'video' | 'audio';
    nonce: number;
  } | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const wsSubscribersRef = useRef<Set<(event: string, payload: unknown) => void>>(new Set());

  const sendWsEvent = useCallback((event: string, payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ event, payload }));
    }
  }, []);

  const subscribeWsEvent = useCallback((handler: (event: string, payload: unknown) => void) => {
    wsSubscribersRef.current.add(handler);
    return () => {
      wsSubscribersRef.current.delete(handler);
    };
  }, []);

  const [onlineCount, setOnlineCount] = useState(1);
  const [wsConnected, setWsConnected] = useState(false);
  const [loading, setLoading] = useState(false);

  const fetchBootstrap = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await authFetch('/api/bootstrap');
      if (res.ok) {
        const data = (await res.json()) as {
          user: StudioUserPublic;
          members: StudioUserPublic[];
          ranks: RankDefinition[];
          posts: CommunityPost[];
          chatGroups: ChatGroup[];
          messages: ChatMessage[];
          packs: ResourcePack[];
          videos: StudioVideo[];
          leaderboard: LeaderboardEntry[];
          melonLeaderboard?: LeaderboardEntry[];
          notifications: StudioNotification[];
          giveaway?: GiveawayState;
          wikiArticles?: WikiArticle[];
          youtuberApplications?: YouTuberApplication[];
          meetingRooms?: MeetingRoom[];
          meetingParticipants?: Record<string, MeetingParticipant[]>;
        };
        setStudioUser(data.user);
        setMembers(data.members);
        setRanks(data.ranks);
        setPosts(data.posts);
        setChatGroups(data.chatGroups);
        setMessages(data.messages);
        setPacks(data.packs);
        setVideos(data.videos);
        setLeaderboard(data.leaderboard);
        setMelonLeaderboard(data.melonLeaderboard ?? []);
        setNotifications(data.notifications ?? []);
        if (data.giveaway) setGiveaway(data.giveaway);
        setWikiArticles(data.wikiArticles ?? []);
        setYoutuberApplications(data.youtuberApplications ?? []);
        setMeetingRooms(data.meetingRooms ?? []);
        setMeetingParticipants(data.meetingParticipants ?? {});
      }
    } finally {
      setLoading(false);
    }
  }, [token, authFetch, setStudioUser, setRanks]);

  useEffect(() => {
    if (token && studioUser) {
      void fetchBootstrap();
    }
  }, [token, studioUser?.id, fetchBootstrap]);

  useEffect(() => {
    if (!token || !studioUser) return;
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let closedByCleanup = false;

    const connect = () => {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws`;
      ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsConnected(true);
        ws?.send(JSON.stringify({ event: 'auth', token }));
      };

      ws.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data as string) as {
            event: string;
            payload: unknown;
          };

          for (const sub of wsSubscribersRef.current) {
            sub(parsed.event, parsed.payload);
          }

          if (parsed.event === 'ws:identity') {
            const { socketId } = parsed.payload as { socketId: string };
            setSelfSocketId(socketId);
          } else if (parsed.event === 'meet:state') {
            setMeetingParticipants(
              (parsed.payload as Record<string, MeetingParticipant[]>) ?? {}
            );
          } else if (parsed.event === 'meeting:created') {
            const rm = parsed.payload as MeetingRoom;
            setMeetingRooms((prev) => (prev.some((r) => r.id === rm.id) ? prev : [rm, ...prev]));
          } else if (parsed.event === 'meeting:deleted') {
            const deletedId = parsed.payload as string;
            setMeetingRooms((prev) => prev.filter((r) => r.id !== deletedId));
          } else if (parsed.event === 'call:incoming') {
            const invite = parsed.payload as CallInvite;
            if (invite.callerId !== studioUser.id) {
              playNotificationChime();
              setIncomingCall(invite);
            }
          } else if (parsed.event === 'presence:count') {
            setOnlineCount(Number(parsed.payload) || 1);
          } else if (parsed.event === 'member:joined') {
            const m = parsed.payload as StudioUserPublic;
            setMembers((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
          } else if (parsed.event === 'member:updated') {
            const m = parsed.payload as StudioUserPublic;
            setMembers((prev) => prev.map((x) => (x.id === m.id ? m : x)));
            if (m.id === studioUser.id) setStudioUser(m);
          } else if (parsed.event === 'members:synced') {
            const list = parsed.payload as StudioUserPublic[];
            setMembers(list);
            const me = list.find((x) => x.id === studioUser.id);
            if (me) setStudioUser(me);
          } else if (parsed.event === 'ranks:updated') {
            setRanks(parsed.payload as RankDefinition[]);
          } else if (parsed.event === 'post:created') {
            const post = parsed.payload as CommunityPost;
            setPosts((prev) => (prev.some((p) => p.id === post.id) ? prev : [post, ...prev]));
          } else if (parsed.event === 'post:updated') {
            const post = parsed.payload as CommunityPost;
            setPosts((prev) => prev.map((p) => (p.id === post.id ? post : p)));
          } else if (parsed.event === 'post:deleted') {
            const id = parsed.payload as string;
            setPosts((prev) => prev.filter((p) => p.id !== id));
          } else if (parsed.event === 'chat:groupCreated') {
            const grp = parsed.payload as ChatGroup;
            setChatGroups((prev) => (prev.some((g) => g.id === grp.id) ? prev : [...prev, grp]));
          } else if (parsed.event === 'chat:groupUpdated') {
            const grp = parsed.payload as ChatGroup;
            setChatGroups((prev) => prev.map((g) => (g.id === grp.id ? grp : g)));
          } else if (parsed.event === 'chat:message') {
            const msg = parsed.payload as ChatMessage;
            setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
          } else if (parsed.event === 'chat:reaction') {
            const { messageId, reactions } = parsed.payload as {
              messageId: string;
              reactions: ChatReactionMap;
            };
            setMessages((prev) =>
              prev.map((m) => (m.id === messageId ? { ...m, reactions } : m))
            );
          } else if (parsed.event === 'pack:created' || parsed.event === 'pack:moderated') {
            const pk = parsed.payload as ResourcePack;
            setPacks((prev) =>
              prev.some((p) => p.id === pk.id)
                ? prev.map((p) => (p.id === pk.id ? pk : p))
                : [pk, ...prev]
            );
          } else if (parsed.event === 'pack:downloaded') {
            const { id, downloads } = parsed.payload as { id: string; downloads: number };
            setPacks((prev) => prev.map((p) => (p.id === id ? { ...p, downloads } : p)));
          } else if (parsed.event === 'video:created' || parsed.event === 'video:moderated') {
            const vid = parsed.payload as StudioVideo;
            setVideos((prev) =>
              prev.some((v) => v.id === vid.id)
                ? prev.map((v) => (v.id === vid.id ? vid : v))
                : [vid, ...prev]
            );
          } else if (parsed.event === 'admin:pendingUpdated') {
            const { kind, item } = parsed.payload as {
              kind: 'pack' | 'video' | 'wiki' | 'youtuber';
              item: ResourcePack | StudioVideo | WikiArticle | YouTuberApplication;
            };
            if (kind === 'pack') {
              const pk = item as ResourcePack;
              setPacks((prev) => (prev.some((p) => p.id === pk.id) ? prev : [pk, ...prev]));
            } else if (kind === 'video') {
              const vid = item as StudioVideo;
              setVideos((prev) => (prev.some((v) => v.id === vid.id) ? prev : [vid, ...prev]));
            } else if (kind === 'wiki') {
              const wiki = item as WikiArticle;
              setWikiArticles((prev) =>
                prev.some((w) => w.id === wiki.id) ? prev : [wiki, ...prev]
              );
            } else {
              const ytApp = item as YouTuberApplication;
              setYoutuberApplications((prev) =>
                prev.some((a) => a.id === ytApp.id) ? prev : [ytApp, ...prev]
              );
            }
          } else if (parsed.event === 'youtuber:moderated') {
            const ytApp = parsed.payload as YouTuberApplication;
            setYoutuberApplications((prev) =>
              prev.some((a) => a.id === ytApp.id)
                ? prev.map((a) => (a.id === ytApp.id ? ytApp : a))
                : [ytApp, ...prev]
            );
          } else if (parsed.event === 'giveaway:updated' || parsed.event === 'giveaway:spun') {
            setGiveaway(parsed.payload as GiveawayState);
          } else if (parsed.event === 'wiki:created' || parsed.event === 'wiki:moderated') {
            const wiki = parsed.payload as WikiArticle;
            setWikiArticles((prev) =>
              prev.some((w) => w.id === wiki.id)
                ? prev.map((w) => (w.id === wiki.id ? wiki : w))
                : [wiki, ...prev]
            );
          } else if (parsed.event === 'wiki:deleted') {
            const deletedId = parsed.payload as string;
            setWikiArticles((prev) => prev.filter((w) => w.id !== deletedId));
          } else if (parsed.event === 'notification:created') {
            const notif = parsed.payload as StudioNotification;
            if (notif.senderUserId === studioUser.id) return;
            setNotifications((prev) =>
              prev.some((n) => n.id === notif.id) ? prev : [notif, ...prev]
            );
            const alreadyViewingRoom =
              notif.type === 'chat_message' &&
              activeTabRef.current === 'chat' &&
              activeChatRoomIdRef.current === notif.roomId &&
              !document.hidden;

            if (!alreadyViewingRoom) {
              playNotificationChime();
              setLiveNotifToast(notif);
              if (
                typeof window !== 'undefined' &&
                'Notification' in window &&
                window.Notification.permission === 'granted' &&
                document.hidden
              ) {
                try {
                  new window.Notification(notif.title, {
                    body: notif.message,
                    tag: notif.id,
                  });
                } catch {
                  // ignore browser notification failure
                }
              }
            }
          } else if (parsed.event === 'notification:updated') {
            const notif = parsed.payload as StudioNotification;
            setNotifications((prev) => prev.map((n) => (n.id === notif.id ? notif : n)));
          } else if (parsed.event === 'leaderboard:updated') {
            setLeaderboard(parsed.payload as LeaderboardEntry[]);
          } else if (parsed.event === 'melonLeaderboard:updated') {
            setMelonLeaderboard(parsed.payload as LeaderboardEntry[]);
          }
        } catch {
          // ignore malformed ws message
        }
      };

      ws.onclose = () => {
        if (wsRef.current === ws) {
          wsRef.current = null;
        }
        setWsConnected(false);
        setSelfSocketId(null);
        if (!closedByCleanup) {
          reconnectTimer = window.setTimeout(connect, 2500);
        }
      };
    };

    connect();

    return () => {
      closedByCleanup = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (wsRef.current === ws) {
        wsRef.current = null;
      }
      ws?.close();
    };
  }, [token, studioUser?.id, setRanks, setStudioUser]);

  if (restoringSession) {
    return (
      <div className="min-h-screen bg-[#0f172a] text-slate-100 flex items-center justify-center p-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl px-6 py-5 flex items-center gap-3.5 shadow-xl">
          <div className="w-5 h-5 rounded-full border-2 border-cyan-400 border-t-transparent animate-spin shrink-0" />
          <div>
            <div className="text-sm font-semibold text-slate-100">Zayro Studio</div>
            <div className="text-xs text-slate-400">Restoring your studio session...</div>
          </div>
        </div>
      </div>
    );
  }

  if (!studioUser || !token) {
    return <EntryAuthGate />;
  }

  // Admin Panel strictly visible ONLY to ZayroBangladeshYT (Owner) or users Zayro granted Admin rank
  const showAdminTab = studioUser.isOwner || permissions.isAdmin;
  const pendingCount =
    packs.filter((p) => p.status === 'pending').length +
    videos.filter((v) => v.status === 'pending').length +
    wikiArticles.filter((w) => w.status === 'pending').length +
    youtuberApplications.filter((a) => a.status === 'pending').length;
  const unreadNotifsCount = notifications.filter((n) => !n.readBy.includes(studioUser.id)).length;
  const unreadChatNotifsCount = notifications.filter(
    (n) => n.type === 'chat_message' && !n.readBy.includes(studioUser.id)
  ).length;

  const handleMarkAllRead = async () => {
    setNotifications((prev) =>
      prev.map((n) =>
        n.readBy.includes(studioUser.id) ? n : { ...n, readBy: [...n.readBy, studioUser.id] }
      )
    );
    await authFetch('/api/notifications/read-all', { method: 'POST' });
  };

  const handleOpenChatRoom = (roomId: string, notifId: string) => {
    setNotifications((prev) =>
      prev.map((n) =>
        n.id === notifId && !n.readBy.includes(studioUser.id)
          ? { ...n, readBy: [...n.readBy, studioUser.id] }
          : n
      )
    );
    void authFetch(`/api/notifications/${encodeURIComponent(notifId)}/read`, { method: 'POST' });
    setActiveTab('chat');
    setRequestedChatRoomId(roomId);
    setNotificationsOpen(false);
    setLiveNotifToast(null);
  };

  const activeCallsCount = Object.values(meetingParticipants).reduce(
    (sum, list) => sum + list.length,
    0
  );

  const handleStartChatCall = async (chatRoomId: string, mode: 'audio' | 'video') => {
    const res = await authFetch('/api/meetings/ring', {
      method: 'POST',
      body: JSON.stringify({ chatRoomId, mode }),
    });
    if (res.ok) {
      const data = (await res.json()) as { room: MeetingRoom };
      setMeetingRooms((prev) =>
        prev.some((r) => r.id === data.room.id)
          ? prev.map((r) => (r.id === data.room.id ? data.room : r))
          : [data.room, ...prev]
      );
      setPendingJoinRequest({
        roomId: data.room.id,
        mode,
        nonce: Date.now(),
      });
      setActiveTab('meetings');
    }
  };

  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'posts', label: 'Posts Feed', icon: FileText },
    { id: 'videos', label: 'YouTube Vids', icon: Youtube },
    { id: 'chat', label: 'Chat Media', icon: MessageSquare, badge: unreadChatNotifsCount },
    { id: 'meetings', label: 'Meet & Calls', icon: Video, badge: activeCallsCount },
    { id: 'resources', label: 'Mods & Packs', icon: Package },
    { id: 'games', label: 'Games Hub', icon: Gamepad2 },
    { id: 'giveaway', label: 'Giveaway', icon: Gift },
    { id: 'wiki', label: 'Wiki', icon: BookOpen },
    ...(showAdminTab
      ? [{ id: 'admin' as const, label: 'Admin Panel', icon: Crown, badge: pendingCount }]
      : []),
  ];

  const currentNavLabel = navItems.find((item) => item.id === activeTab)?.label ?? 'Zayro Studio';

  return (
    <div className="min-h-screen bg-[#0f172a] text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-slate-950 border-r border-slate-800/90 z-30">
        <div className="h-16 px-6 flex items-center border-b border-slate-800/90">
          <span className="font-display text-lg font-bold tracking-tight text-slate-50 whitespace-nowrap">
            Zayro Studio
          </span>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-900 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="font-mono tabular-nums text-xs text-amber-400">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setNotificationsOpen(true)}
            className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-slate-400 hover:text-slate-100 hover:bg-slate-900 border border-transparent transition-colors whitespace-nowrap"
          >
            <span className="flex items-center gap-3">
              <Bell className="w-4 h-4 shrink-0" />
              <span>Notifications</span>
            </span>
            {unreadNotifsCount > 0 && (
              <span className="font-mono tabular-nums text-xs text-cyan-400">
                {unreadNotifsCount}
              </span>
            )}
          </button>
        </nav>

        <div className="p-4 border-t border-slate-800/90">
          <button
            type="button"
            onClick={() => setProfileModalOpen(true)}
            className="w-full p-3 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 text-left transition-colors flex items-center gap-3"
          >
            <div className="w-10 h-10 rounded-lg overflow-hidden border border-slate-700 shrink-0">
              <SafeImage
                src={studioUser.avatarUrl}
                alt={studioUser.name}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-sm font-semibold text-slate-100 truncate">{studioUser.name}</span>
                <AdminBadgeIcon
                  username={studioUser.username}
                  member={studioUser}
                  ranks={ranks}
                  isOwner={studioUser.isOwner}
                  isAdmin={permissions.isAdmin}
                />
              </div>
              <div className="text-xs text-slate-400 font-mono tabular-nums truncate flex items-center gap-1">
                <span>@{studioUser.username}</span>
                <span>·</span>
                <span>{studioUser.xp} XP</span>
              </div>
            </div>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen pb-16 lg:pb-0">
        <header className="h-16 sticky top-0 z-20 bg-[#0f172a]/90 backdrop-blur-md border-b border-slate-800/90 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="lg:hidden font-display text-base font-bold text-slate-50 whitespace-nowrap shrink-0">
              Zayro Studio
            </span>
            <span className="hidden lg:inline text-sm font-medium text-slate-300 whitespace-nowrap">
              {currentNavLabel}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleFaceCam}
              disabled={camLoading}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                faceCamOn
                  ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                  : 'bg-slate-900 border border-slate-800 hover:border-cyan-500/40 text-slate-200'
              }`}
              aria-label={faceCamOn ? 'Turn off FaceCam' : 'Turn on FaceCam'}
            >
              {faceCamOn ? (
                <>
                  <Video className="w-4 h-4" />
                  <span className="hidden sm:inline">Cam On</span>
                </>
              ) : (
                <>
                  <VideoOff className="w-4 h-4 text-cyan-400" />
                  <span className="hidden sm:inline">{camLoading ? 'Starting...' : 'FaceCam'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setNotificationsOpen(true)}
              className="relative inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 hover:border-cyan-500/40 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
              aria-label="Open notifications"
            >
              <Bell className="w-4 h-4 text-cyan-400" />
              <span className="hidden sm:inline">Notifications</span>
              {unreadNotifsCount > 0 && (
                <span className="font-mono tabular-nums text-xs text-amber-400 font-bold">
                  {unreadNotifsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setProfileModalOpen(true)}
              className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-cyan-500/40 text-xs sm:text-sm font-medium text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              <div className="w-6 h-6 rounded overflow-hidden border border-slate-700 shrink-0">
                <SafeImage src={studioUser.avatarUrl} alt={studioUser.name} className="w-full h-full object-cover" />
              </div>
              <span className="max-w-[140px] truncate">{studioUser.name}</span>
              <AdminBadgeIcon
                username={studioUser.username}
                member={studioUser}
                ranks={ranks}
                isOwner={studioUser.isOwner}
                isAdmin={permissions.isAdmin}
              />
            </button>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-8">
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-64 rounded-xl bg-slate-900 border border-slate-800 animate-pulse"
                />
              ))}
            </div>
          ) : (
            <>
              {activeTab === 'posts' && (
                <PostsSection
                  posts={posts}
                  members={members}
                  ranks={ranks}
                  onPostCreated={(post, lastPostAt) => {
                    setPosts((prev) =>
                      prev.some((p) => p.id === post.id) ? prev : [post, ...prev]
                    );
                    setStudioUser((prev) => (prev ? { ...prev, lastPostAt } : prev));
                  }}
                  onPostUpdated={(updated) =>
                    setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
                  }
                  onPostDeleted={(postId) =>
                    setPosts((prev) => prev.filter((p) => p.id !== postId))
                  }
                />
              )}

              {activeTab === 'videos' && (
                <YouTubeSection
                  videos={videos}
                  members={members}
                  ranks={ranks}
                  youtuberApplications={youtuberApplications}
                  onAddVideo={(vid) =>
                    setVideos((prev) => (prev.some((v) => v.id === vid.id) ? prev : [vid, ...prev]))
                  }
                  onYouTuberApplied={(ytApp) =>
                    setYoutuberApplications((prev) =>
                      prev.some((a) => a.id === ytApp.id) ? prev : [ytApp, ...prev]
                    )
                  }
                />
              )}

              {activeTab === 'chat' && (
                <ChatSection
                  groups={chatGroups}
                  messages={messages}
                  members={members}
                  ranks={ranks}
                  onlineCount={onlineCount}
                  wsConnected={wsConnected}
                  requestedRoomId={requestedChatRoomId}
                  onActiveRoomChange={(roomId) => {
                    activeChatRoomIdRef.current = roomId;
                  }}
                  onGroupCreated={(grp) =>
                    setChatGroups((prev) =>
                      prev.some((g) => g.id === grp.id) ? prev : [...prev, grp]
                    )
                  }
                  onMessageCreated={(msg) =>
                    setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]))
                  }
                  onStartCall={handleStartChatCall}
                />
              )}

              {activeTab === 'meetings' && (
                <MeetingsSection
                  rooms={meetingRooms}
                  meetingParticipants={meetingParticipants}
                  members={members}
                  ranks={ranks}
                  wsConnected={wsConnected}
                  selfSocketId={selfSocketId}
                  pendingJoinRequest={pendingJoinRequest}
                  onPendingJoinHandled={() => setPendingJoinRequest(null)}
                  sendWsEvent={sendWsEvent}
                  subscribeWsEvent={subscribeWsEvent}
                  onRoomCreated={(rm) =>
                    setMeetingRooms((prev) =>
                      prev.some((r) => r.id === rm.id) ? prev : [rm, ...prev]
                    )
                  }
                  onRoomDeleted={(rmId) =>
                    setMeetingRooms((prev) => prev.filter((r) => r.id !== rmId))
                  }
                />
              )}

              {activeTab === 'resources' && (
                <ResourcesSection
                  packs={packs}
                  members={members}
                  ranks={ranks}
                  onPackCreated={(pk) =>
                    setPacks((prev) => (prev.some((p) => p.id === pk.id) ? prev : [pk, ...prev]))
                  }
                  onPackDownloaded={(id, downloads) =>
                    setPacks((prev) => prev.map((p) => (p.id === id ? { ...p, downloads } : p)))
                  }
                />
              )}

              {activeTab === 'games' && (
                <GamesSection
                  leaderboard={leaderboard}
                  melonLeaderboard={melonLeaderboard}
                  members={members}
                  ranks={ranks}
                  onLeaderboardUpdate={setLeaderboard}
                  onMelonLeaderboardUpdate={setMelonLeaderboard}
                />
              )}

              {activeTab === 'giveaway' && (
                <GiveawaySection
                  giveaway={giveaway}
                  packs={packs}
                  members={members}
                  ranks={ranks}
                  onGiveawayChange={setGiveaway}
                />
              )}

              {activeTab === 'wiki' && (
                <WikiSection
                  articles={wikiArticles}
                  members={members}
                  ranks={ranks}
                  onArticleCreated={(article) =>
                    setWikiArticles((prev) =>
                      prev.some((w) => w.id === article.id) ? prev : [article, ...prev]
                    )
                  }
                  onArticleDeleted={(id) =>
                    setWikiArticles((prev) => prev.filter((w) => w.id !== id))
                  }
                />
              )}

              {activeTab === 'admin' && showAdminTab && (
                <AdminPanelSection
                  packs={packs}
                  videos={videos}
                  wikiArticles={wikiArticles}
                  youtuberApplications={youtuberApplications}
                  members={members}
                  ranks={ranks}
                  onPackModerated={(pk) =>
                    setPacks((prev) => prev.map((p) => (p.id === pk.id ? pk : p)))
                  }
                  onVideoModerated={(vid) =>
                    setVideos((prev) => prev.map((v) => (v.id === vid.id ? vid : v)))
                  }
                  onWikiModerated={(wiki) =>
                    setWikiArticles((prev) => prev.map((w) => (w.id === wiki.id ? wiki : w)))
                  }
                  onYouTuberModerated={(ytApp) => {
                    setYoutuberApplications((prev) =>
                      prev.map((a) => (a.id === ytApp.id ? ytApp : a))
                    );
                    if (ytApp.status === 'approved') {
                      setMembers((prev) =>
                        prev.map((m) =>
                          m.id === ytApp.userId && !m.rankIds.includes('rank-youtuber')
                            ? { ...m, rankIds: [...m.rankIds, 'rank-youtuber'] }
                            : m
                        )
                      );
                    }
                  }}
                  onRankCreated={(rk) =>
                    setRanks((prev) => (prev.some((r) => r.id === rk.id) ? prev : [...prev, rk]))
                  }
                  onRankDeleted={(rankId) => {
                    setRanks((prev) => prev.filter((r) => r.id !== rankId));
                    setMembers((prev) =>
                      prev.map((m) => ({
                        ...m,
                        rankIds: m.rankIds.filter((id) => id !== rankId),
                      }))
                    );
                  }}
                  onMemberUpdated={(updated) => {
                    setMembers((prev) =>
                      prev.map((m) => (m.id === updated.id ? updated : m))
                    );
                    if (updated.id === studioUser.id) setStudioUser(updated);
                  }}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 h-14 bg-slate-950/95 backdrop-blur-md border-t border-slate-800 z-30 flex items-center overflow-x-auto px-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`min-w-[64px] flex-1 flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors px-1.5 ${
                active ? 'text-cyan-400' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate max-w-[60px]">{item.label.split(' ')[0]}</span>
            </button>
          );
        })}
      </nav>

      {/* Trophy Unlocked Toast */}
      {recentTrophy && (
        <div className="fixed bottom-16 lg:bottom-6 right-4 sm:right-6 z-40 max-w-xs bg-slate-900 border border-amber-500/50 rounded-xl shadow-2xl p-4 flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
            <Award className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-medium text-amber-400">Trophy Unlocked</div>
            <div className="text-sm font-semibold text-slate-100 truncate">{recentTrophy}</div>
          </div>
          <button
            type="button"
            onClick={dismissRecentTrophy}
            className="text-slate-500 hover:text-slate-200 p-1"
            aria-label="Dismiss trophy notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Live Incoming Notification Toast */}
      {liveNotifToast && (
        <div
          className={`fixed ${
            recentTrophy ? 'bottom-36 lg:bottom-24' : 'bottom-16 lg:bottom-6'
          } right-4 sm:right-6 z-40 max-w-sm bg-slate-900 border border-cyan-500/40 rounded-xl shadow-2xl p-3.5 flex items-start gap-3`}
        >
          <div className="w-9 h-9 rounded-lg bg-cyan-500/15 text-cyan-400 flex items-center justify-center shrink-0">
            {liveNotifToast.type === 'chat_message' ? (
              <MessageSquare className="w-4 h-4" />
            ) : (
              <Bell className="w-4 h-4" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-semibold text-cyan-300 truncate">{liveNotifToast.title}</div>
            <div className="text-xs text-slate-300 line-clamp-2 mt-0.5">{liveNotifToast.message}</div>
            <div className="mt-2 flex items-center gap-2">
              {liveNotifToast.type === 'chat_message' && liveNotifToast.roomId ? (
                <button
                  type="button"
                  onClick={() => handleOpenChatRoom(liveNotifToast.roomId!, liveNotifToast.id)}
                  className="px-2.5 py-1 rounded bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  Open Chat
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setLiveNotifToast(null);
                    setNotificationsOpen(true);
                  }}
                  className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0"
                >
                  View
                </button>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setLiveNotifToast(null)}
            className="text-slate-500 hover:text-slate-200 p-1 shrink-0"
            aria-label="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <NotificationsPanel
        open={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        notifications={notifications}
        onMarkAllRead={handleMarkAllRead}
        onOpenChatRoom={handleOpenChatRoom}
        onDecisionDone={(kind, updatedItem, notifId, decision) => {
          if (kind === 'pack') {
            const pk = updatedItem as ResourcePack;
            setPacks((prev) => prev.map((p) => (p.id === pk.id ? pk : p)));
          } else if (kind === 'video') {
            const vid = updatedItem as StudioVideo;
            setVideos((prev) => prev.map((v) => (v.id === vid.id ? vid : v)));
          } else if (kind === 'wiki') {
            const wiki = updatedItem as WikiArticle;
            setWikiArticles((prev) => prev.map((w) => (w.id === wiki.id ? wiki : w)));
          } else {
            const ytApp = updatedItem as YouTuberApplication;
            setYoutuberApplications((prev) =>
              prev.map((a) => (a.id === ytApp.id ? ytApp : a))
            );
            if (decision === 'approved') {
              setMembers((prev) =>
                prev.map((m) =>
                  m.id === ytApp.userId && !m.rankIds.includes('rank-youtuber')
                    ? { ...m, rankIds: [...m.rankIds, 'rank-youtuber'] }
                    : m
                )
              );
            }
          }
          setNotifications((prev) =>
            prev.map((n) =>
              n.id === notifId
                ? {
                    ...n,
                    status: decision,
                    readBy: n.readBy.includes(studioUser.id)
                      ? n.readBy
                      : [...n.readBy, studioUser.id],
                  }
                : n
            )
          );
        }}
      />

      {/* Incoming Audio / Video Call Modal */}
      {incomingCall && (
        <div className="fixed bottom-20 lg:bottom-6 left-4 sm:left-auto sm:right-6 z-50 w-[calc(100%-2rem)] sm:w-96 bg-slate-900 border border-emerald-500/60 rounded-xl shadow-2xl p-4 space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl overflow-hidden border-2 border-emerald-400 shrink-0">
              <SafeImage
                src={incomingCall.callerAvatarUrl}
                alt={incomingCall.callerName}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-emerald-400">
                Incoming {incomingCall.mode === 'video' ? 'Video Call' : 'Audio Call'}
              </div>
              <div className="text-sm font-bold text-slate-100 truncate">
                {incomingCall.callerName} (@{incomingCall.callerUsername})
              </div>
              <div className="text-xs text-slate-400 truncate">{incomingCall.roomTitle}</div>
            </div>
            <button
              type="button"
              onClick={() => setIncomingCall(null)}
              className="p-1 text-slate-400 hover:text-slate-100"
              aria-label="Dismiss incoming call"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setPendingJoinRequest({
                  roomId: incomingCall.roomId,
                  mode: 'video',
                  nonce: Date.now(),
                });
                setActiveTab('meetings');
                setIncomingCall(null);
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-cyan-500 text-slate-950 text-xs font-semibold hover:bg-cyan-400 transition-colors whitespace-nowrap"
            >
              <Video className="w-3.5 h-3.5" />
              Video
            </button>
            <button
              type="button"
              onClick={() => {
                setPendingJoinRequest({
                  roomId: incomingCall.roomId,
                  mode: 'audio',
                  nonce: Date.now(),
                });
                setActiveTab('meetings');
                setIncomingCall(null);
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold hover:bg-emerald-400 transition-colors whitespace-nowrap"
            >
              <Phone className="w-3.5 h-3.5" />
              Audio
            </button>
            <button
              type="button"
              onClick={() => setIncomingCall(null)}
              className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-rose-600/20 border border-rose-500/40 text-rose-300 text-xs font-semibold hover:bg-rose-600/30 transition-colors whitespace-nowrap"
            >
              <PhoneOff className="w-3.5 h-3.5" />
              Decline
            </button>
          </div>
        </div>
      )}

      <ProfileModal open={profileModalOpen} onClose={() => setProfileModalOpen(false)} />
      {!inlineHostActive && <FloatingFaceCamOverlay />}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <FaceCamProvider>
          <StudioShell />
        </FaceCamProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
