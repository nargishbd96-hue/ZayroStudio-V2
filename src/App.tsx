import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  Bell,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Clapperboard,
  Code2,
  Compass,
  Crosshair,
  Crown,
  FileText,
  Frame,
  Gamepad2,
  Gem,
  Gift,
  Globe,
  Hammer,
  Home,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Lock,
  Map as MapIcon,
  Maximize2,
  MessageSquare,
  Mountain,
  Music,
  Package,
  Palette,
  Phone,
  PhoneOff,
  Radio,
  Search,
  Share2,
  Sparkles,
  Square,
  Tv,
  Users,
  Video,
  VideoOff,
  WifiOff,
  X,
  Youtube,
} from 'lucide-react';
import {
  CallInvite,
  ChatGroup,
  ChatMessage,
  ChatReactionMap,
  CommunityPost,
  CustomGameEntry,
  GiveawayState,
  LeaderboardEntry,
  LiveComment,
  LiveStreamItem,
  MeetingParticipant,
  MeetingRoom,
  NavTab,
  RankDefinition,
  ResourcePack,
  SavedAnimationProject,
  SocialMediaItem,
  SpinWheelItem,
  StudioNotification,
  StudioUserPublic,
  StudioVideo,
  TextureGenApplication,
  WikiArticle,
  YouTuberApplication,
} from './types';
import { AuthProvider, useAuth } from './context/AuthContext';
import {
  FaceCamProvider,
  FloatingFaceCamOverlay,
  useFaceCam,
} from './context/FaceCamContext';
import { LiveStreamProvider, useLiveStream } from './context/LiveStreamContext';
import {
  FloatingRecorderWidget,
  formatDuration,
  ScreenRecorderProvider,
  useScreenRecorder,
} from './context/ScreenRecorderContext';
import { BackgroundMusicProvider, useBackgroundMusic } from './context/BackgroundMusicContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { EntryAuthGate } from './components/EntryAuthGate';
import { PostsSection } from './components/PostsSection';
import { YouTubeSection } from './components/YouTubeSection';
import { LiveSection } from './components/LiveSection';
import { LiveStartModal } from './components/LiveStartModal';
import { FloatingLiveChatOverlay } from './components/FloatingLiveChatOverlay';
import { BackgroundMusicModal } from './components/BackgroundMusicModal';
import { ChatSection } from './components/ChatSection';
import { MeetingsSection } from './components/MeetingsSection';
import { ResourcesSection } from './components/ResourcesSection';
import { TextureMakerSection } from './components/TextureMakerSection';
import { SpecialFeaturesSection } from './components/SpecialFeaturesSection';
import {
  StandaloneSpecialStudio,
  StandaloneSpecialTool,
} from './components/StandaloneSpecialStudio';
import { BloxdHubSection } from './components/BloxdHubSection';
import { ThumbnailMakerSection } from './components/ThumbnailMakerSection';
import { StrategyBoardSection } from './components/StrategyBoardSection';
import { StudioDirectorySection, DirectoryCategoryMeta } from './components/StudioDirectorySection';
import { PortalSelectorOverlay, StudioPortalMode } from './components/PortalSelectorOverlay';
import { GlobalStudioSearch, StudioSearchEntry } from './components/GlobalStudioSearch';
import { BloxdSurvivalSection } from './components/BloxdSurvivalSection';
import { CodeStudioSection } from './components/CodeStudioSection';
import { ScreenRecorderSection } from './components/ScreenRecorderSection';
import { BaseGameSection } from './components/BaseGameSection';
import { GamesSection } from './components/GamesSection';
import { CodmArenaGame } from './games/codm/CodmArenaGame';
import { GiveawaySection } from './components/GiveawaySection';
import { SocialSection } from './components/SocialSection';
import { WikiSection } from './components/WikiSection';
import { AdminPanelSection } from './components/AdminPanelSection';
import { ProfilesSection } from './components/ProfilesSection';
import { ProfileModal } from './components/ProfileModal';
import { PlayerProfileModal } from './components/PlayerProfileModal';
import { NotificationsPanel } from './components/NotificationsPanel';
import { SafeImage } from './components/SafeImage';
import { StartupConnectionGate } from './components/StartupConnectionGate';
import { TopCornerUtilityActions } from './components/TopCornerUtilityActions';
import { AdminBadgeIcon, canAccessTextureGenerator } from './components/AdminBadgeIcon';
import { LinkifyText } from './components/LinkifyText';
import {
  MINECRAFT_BACKGROUNDS,
  applyStudioBackground,
  getSavedAutoCycle,
  getSavedBackgroundId,
  saveAutoCycle,
} from './lib/backgrounds';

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

const HeaderLiveButton: React.FC<{
  liveStreams: LiveStreamItem[];
  onReopenChatPopup: (streamId: string) => void;
  onDismissChatPopup: (streamId: string) => void;
}> = ({ liveStreams, onReopenChatPopup, onDismissChatPopup }) => {
  const {
    activeBroadcast,
    startingLive,
    endingLive,
    openStartModal,
    endBroadcast,
    chatPopupOpen,
    chatPopupStreamId,
    openChatPopup,
    closeChatPopup,
  } = useLiveStream();

  const activeLiveStreams = liveStreams.filter((s) => s.status === 'live');
  const targetStreamId =
    activeBroadcast?.id ??
    (chatPopupStreamId && activeLiveStreams.some((s) => s.id === chatPopupStreamId)
      ? chatPopupStreamId
      : activeLiveStreams[0]?.id ?? null);

  return (
    <>
      {activeBroadcast ? (
        <button
          type="button"
          onClick={() => void endBroadcast()}
          disabled={endingLive}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white transition-colors whitespace-nowrap shrink-0"
          aria-label="End Live stream"
          title="End Live stream"
        >
          <Square className="w-3.5 h-3.5 fill-current shrink-0" />
          <span className="hidden xl:inline">{endingLive ? 'Ending...' : 'End Live'}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={openStartModal}
          disabled={startingLive}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#0d161c]/90 border border-slate-800 hover:border-rose-500/50 text-slate-200 transition-colors whitespace-nowrap shrink-0"
          aria-label="Start Live stream"
          title="Start Live stream"
        >
          <Radio className="w-3.5 h-3.5 text-rose-400 shrink-0" />
          <span className="hidden xl:inline">{startingLive ? 'Starting...' : 'Live'}</span>
        </button>
      )}

      {targetStreamId && (
        <button
          type="button"
          onClick={() => {
            if (chatPopupOpen) {
              onDismissChatPopup(targetStreamId);
              closeChatPopup();
            } else {
              onReopenChatPopup(targetStreamId);
              openChatPopup(targetStreamId);
            }
          }}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            chatPopupOpen
              ? 'bg-cyan-500/20 border border-cyan-500/55 text-cyan-300'
              : 'bg-[#0d161c]/90 border border-slate-800 hover:border-cyan-500/40 text-slate-200'
          }`}
          aria-label={chatPopupOpen ? 'Close Live Chat Pop-up' : 'Open Live Chat Pop-up'}
          title={chatPopupOpen ? 'Close Live Chat Pop-up' : 'Open Live Chat Pop-up'}
        >
          <MessageSquare className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          <span className="hidden 2xl:inline">{chatPopupOpen ? 'Chat On' : 'Live Chat'}</span>
        </button>
      )}
    </>
  );
};

const LiveChatAutoSync: React.FC<{
  activeTab: NavTab;
  liveStreams: LiveStreamItem[];
  dismissedIdsRef: React.MutableRefObject<Set<string>>;
}> = ({ activeTab, liveStreams, dismissedIdsRef }) => {
  const { chatPopupOpen, openChatPopup } = useLiveStream();

  useEffect(() => {
    if (activeTab !== 'live') return;
    const firstLive = liveStreams.find((s) => s.status === 'live');
    if (!firstLive) return;
    if (!chatPopupOpen && !dismissedIdsRef.current.has(firstLive.id)) {
      openChatPopup(firstLive.id);
    }
  }, [activeTab, liveStreams, chatPopupOpen, dismissedIdsRef, openChatPopup]);

  return null;
};

const HeaderRecordButton: React.FC<{ onOpenRecorderTab: () => void }> = ({
  onOpenRecorderTab,
}) => {
  const { status, elapsedSec, startRecording, stopRecording } = useScreenRecorder();
  const [starting, setStarting] = useState(false);

  if (status === 'recording' || status === 'paused') {
    return (
      <button
        type="button"
        onClick={() => {
          stopRecording();
          onOpenRecorderTab();
        }}
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white transition-colors whitespace-nowrap shrink-0"
        aria-label="Stop screen recording"
        title="Stop screen recording"
      >
        <span
          className={`w-2 h-2 rounded-full ${
            status === 'recording' ? 'bg-white animate-pulse' : 'bg-amber-300'
          }`}
        />
        <Square className="w-3.5 h-3.5 fill-current shrink-0" />
        <span className="hidden sm:inline font-mono tabular-nums">
          {status === 'paused' ? 'Paused' : 'REC'} {formatDuration(elapsedSec)}
        </span>
      </button>
    );
  }

  const handleClick = async () => {
    if (starting) return;
    setStarting(true);
    const started = await startRecording();
    setStarting(false);
    if (!started) {
      onOpenRecorderTab();
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleClick()}
      disabled={starting}
      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#0d161c]/90 border border-slate-800 hover:border-emerald-500/40 text-slate-200 transition-colors whitespace-nowrap shrink-0"
      aria-label="Start screen recording"
      title="Start screen recording"
    >
      <Clapperboard className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
      <span className="hidden xl:inline">{starting ? 'Starting...' : 'Record'}</span>
    </button>
  );
};

const HeaderMusicButton: React.FC = () => {
  const { isPlaying, isPaused, modalOpen, openModal } = useBackgroundMusic();

  return (
    <button
      type="button"
      onClick={openModal}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
        isPlaying && !isPaused
          ? 'bg-emerald-500/20 border border-emerald-500/55 text-emerald-300'
          : isPlaying && isPaused
            ? 'bg-amber-500/15 border border-amber-500/50 text-amber-200'
            : modalOpen
              ? 'bg-slate-800 border border-emerald-500/50 text-slate-100'
              : 'bg-[#0d161c]/90 border border-slate-800 hover:border-emerald-500/40 text-slate-200'
      }`}
      title="Background Music"
      aria-label="Open Background Music player"
    >
      <Music className={`w-3.5 h-3.5 shrink-0 ${isPlaying && isPaused ? 'text-amber-300' : 'text-emerald-400'}`} />
      <span className="hidden xl:inline">
        {isPlaying ? (isPaused ? 'Paused' : 'Playing') : 'Music'}
      </span>
    </button>
  );
};

const HeaderBackgroundPicker: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [activeBgId, setActiveBgId] = useState<string>(() => getSavedBackgroundId());
  const [autoCycle, setAutoCycle] = useState<boolean>(() => getSavedAutoCycle());
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    applyStudioBackground(activeBgId, true);
  }, [activeBgId]);

  useEffect(() => {
    saveAutoCycle(autoCycle);
    if (!autoCycle) return;
    const timer = window.setInterval(() => {
      setActiveBgId((prev) => {
        const idx = MINECRAFT_BACKGROUNDS.findIndex((b) => b.id === prev);
        const next = MINECRAFT_BACKGROUNDS[(idx + 1) % MINECRAFT_BACKGROUNDS.length];
        return next.id;
      });
    }, 25000);
    return () => window.clearInterval(timer);
  }, [autoCycle]);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [open]);

  const currentBg =
    MINECRAFT_BACKGROUNDS.find((b) => b.id === activeBgId) ?? MINECRAFT_BACKGROUNDS[0];

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0d161c]/90 border border-slate-800 hover:border-emerald-500/40 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0"
        title={`Biome Background: ${currentBg.label}`}
        aria-label="Choose Minecraft background"
      >
        <ImageIcon className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
        <span className="hidden 2xl:inline max-w-[100px] truncate">{currentBg.label}</span>
      </button>

      {open && (
        <div className="fixed top-16 right-4 w-72 sm:w-80 max-h-[80vh] overflow-y-auto bg-[#0b1217]/95 backdrop-blur-md border border-slate-700/90 rounded-xl shadow-2xl p-3.5 z-[80] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-slate-100">Minecraft World Biomes</div>
              <div className="text-[11px] text-slate-400">Pick your live studio backdrop</div>
            </div>
            <button
              type="button"
              onClick={() => setAutoCycle((c) => !c)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors whitespace-nowrap ${
                autoCycle
                  ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
              }`}
            >
              {autoCycle ? 'Auto: On' : 'Auto Cycle'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {MINECRAFT_BACKGROUNDS.map((bg) => {
              const selected = bg.id === activeBgId;
              return (
                <button
                  key={bg.id}
                  type="button"
                  onClick={() => {
                    setAutoCycle(false);
                    setActiveBgId(bg.id);
                  }}
                  className={`text-left rounded-lg overflow-hidden border transition-all ${
                    selected
                      ? 'border-emerald-400 ring-1 ring-emerald-400/50'
                      : 'border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <div className="aspect-video bg-slate-950 overflow-hidden">
                    <img
                      src={bg.url}
                      alt={bg.label}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="px-2 py-1.5 bg-[#080d11]">
                    <div className="text-[11px] font-semibold text-slate-100 truncate">
                      {bg.label}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">{bg.biome}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

type NavCategoryId = 'hub' | 'community' | 'watch' | 'play' | 'strategy' | 'creator' | 'special' | 'admin';

const TAB_TO_CATEGORY: Record<NavTab, NavCategoryId> = {
  hub: 'hub',
  posts: 'community',
  chat: 'community',
  meetings: 'community',
  social: 'community',
  profiles: 'community',
  wiki: 'community',
  live: 'watch',
  videos: 'watch',
  giveaway: 'watch',
  'bloxd-survival': 'play',
  'base-game': 'play',
  games: 'play',
  codm: 'play',
  'strategy-board': 'strategy',
  resources: 'creator',
  'texture-maker': 'creator',
  'bloxd-studio': 'creator',
  'thumbnail-maker': 'creator',
  'code-studio': 'creator',
  'screen-recorder': 'creator',
  'auto-texture-gen': 'special',
  'voxel-animator': 'special',
  admin: 'admin',
};

function getPortalForTab(tabId: NavTab): StudioPortalMode | null {
  if (tabId === 'hub') return null;
  if (tabId === 'games' || tabId === 'codm' || tabId === 'bloxd-survival' || tabId === 'base-game') {
    return 'games';
  }
  if (
    tabId === 'posts' ||
    tabId === 'resources' ||
    tabId === 'videos' ||
    tabId === 'live' ||
    tabId === 'giveaway' ||
    tabId === 'social' ||
    tabId === 'profiles' ||
    tabId === 'admin'
  ) {
    return 'zayro';
  }
  return 'bloxd';
}

function getInitialStandaloneToolFromUrl(): StandaloneSpecialTool | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const mode = params.get('mode')?.trim();
    const tool = params.get('tool')?.trim();
    const rawTab = params.get('tab')?.trim();
    const hash = window.location.hash.replace(/^#\/?/, '').trim();
    if (mode === 'special') {
      if (tool === 'texture-gen') return 'texture-gen';
      if (tool === '2d-to-3d') return '2d-to-3d';
      if (tool === 'skin-converter') return 'skin-converter';
      if (tool === 'ai-animator') return 'ai-animator';
      return 'animator';
    }
    if (rawTab === 'voxel-animator' || hash === 'special' || hash === 'bloxdcut') {
      return 'animator';
    }
    if (rawTab === 'ai-animator' || hash === 'ai-animator') {
      return 'ai-animator';
    }
    if (rawTab === 'auto-texture-gen' || hash === 'special-texture') {
      return 'texture-gen';
    }
    if (rawTab === '2d-to-3d' || hash === '2d-to-3d') {
      return '2d-to-3d';
    }
    if (rawTab === 'skin-converter' || hash === 'skin-converter') {
      return 'skin-converter';
    }
  } catch {
    // ignore URL parse error
  }
  return null;
}

function getInitialTabFromUrl(): NavTab {
  if (typeof window === 'undefined') return 'hub';
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('tab')?.trim() as NavTab | undefined;
    const view = params.get('view')?.trim();
    if (raw === 'games' && view === 'codm') return 'codm';
    if (raw && raw in TAB_TO_CATEGORY) {
      return raw;
    }
    const hashTab = window.location.hash.replace(/^#\/?/, '').trim() as NavTab;
    if (hashTab && hashTab in TAB_TO_CATEGORY) {
      return hashTab;
    }
  } catch {
    // ignore URL parse failure
  }
  return 'hub';
}

interface NavSubItem {
  id: NavTab;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
  locked?: boolean;
}

interface NavCategoryGroup {
  id: NavCategoryId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  items: NavSubItem[];
}

interface StudioShellProps {
  onLaunchSpecialStandalone: (tool: StandaloneSpecialTool) => void;
}

const OFFLINE_STARTER_WIKI: WikiArticle[] = [
  {
    id: 'offline-guide-1',
    title: 'BloxdCut 3D & 2D-to-3D Offline Workflow',
    category: 'Tutorials',
    summary: 'Animate custom .GLB models, batch convert PNG packs, and export skins completely offline.',
    content:
      'Open BloxdCut 3D Suite from the Hub selector. You can batch convert entire PNG texture packs to Bloxd-compliant .GLB files (<=7 PBR materials or embedded 1-material NEAREST), paint 64x64 Minecraft skins in Skin Converter, and stage multi-track 3D movies in BloxdCut 3D Animation Studio — all stored locally on your device.',
    authorId: 'offline-local-user',
    authorName: 'Zayro Studio',
    authorUsername: 'ZayroBangladeshYT',
    status: 'approved',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'offline-guide-2',
    title: 'Offline Games & Pass-and-Play Guide',
    category: 'Bloxd.io',
    summary: 'How to play Ludo King (1-4P), Carrom, Chess, Laser Aim & Party games without internet.',
    content:
      'Open Games Hub -> Offline & Zayro Games. Pick Ludo King Offline, Carrom Board Pro, Chess Pro, 1-4 Player Party Hub, or Laser Pointer Aim Tracker. Toggle each seat between Human (Pass & Play on one screen) and Bot AI.',
    authorId: 'offline-local-user',
    authorName: 'Zayro Studio',
    authorUsername: 'ZayroBangladeshYT',
    status: 'approved',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

const OFFLINE_ONLY_GUARDED_TABS = new Set<NavTab>([
  'posts',
  'chat',
  'meetings',
  'live',
  'videos',
  'giveaway',
  'profiles',
  'social',
  'resources',
  'base-game',
  'admin',
]);

const StudioShell: React.FC<StudioShellProps> = ({ onLaunchSpecialStandalone }) => {
  const {
    connectionMode,
    isOfflineMode,
    enterOfflineMode,
    enterOnlineMode,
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
  const { isPlaying: bgmPlaying, stop: stopBgm } = useBackgroundMusic();

  useEffect(() => {
    if (!studioUser && faceCamOn) {
      stopFaceCam();
    }
    if (!studioUser && bgmPlaying) {
      stopBgm();
    }
  }, [studioUser, faceCamOn, stopFaceCam, bgmPlaying, stopBgm]);

  const [activeTab, setActiveTab] = useState<NavTab>(() => getInitialTabFromUrl());
  const [portalMode, setPortalMode] = useState<'select' | Exclude<StudioPortalMode, 'special'>>(() => {
    try {
      const initial = getInitialTabFromUrl();
      if (initial !== 'hub') {
        const target = getPortalForTab(initial);
        if (target && target !== 'special') return target;
      }
      const p = new URLSearchParams(window.location.search).get('portal');
      if (p === 'games' || p === 'zayro' || p === 'bloxd') return p;
    } catch {
      // ignore URL parsing issues
    }
    return 'select';
  });
  const [studio16x9, setStudio16x9] = useState(true);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [expandedCategories, setExpandedCategories] = useState<Record<NavCategoryId, boolean>>(() => {
    const initialCat = TAB_TO_CATEGORY[getInitialTabFromUrl()];
    return {
      hub: initialCat === 'hub',
      community: initialCat === 'community' || initialCat === 'hub',
      watch: initialCat === 'watch',
      play: initialCat === 'play' || initialCat === 'hub',
      strategy: initialCat === 'strategy',
      creator: initialCat === 'creator',
      special: initialCat === 'special',
      admin: initialCat === 'admin',
    };
  });
  const [requestedChatRoomId, setRequestedChatRoomId] = useState<string | null>(null);
  const [liveNotifToast, setLiveNotifToast] = useState<StudioNotification | null>(null);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [inspectedPlayerId, setInspectedPlayerId] = useState<string | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [pendingTextureEdit, setPendingTextureEdit] = useState<{
    dataUrl: string;
    fileName: string;
    nonce: number;
  } | null>(null);
  const latestEditorCanvasRef = useRef<string | null>(null);
  const activeTabRef = useRef<NavTab>(activeTab);
  const activeChatRoomIdRef = useRef<string>('official-zayro-lounge');
  const dismissedLiveChatIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    activeTabRef.current = activeTab;
    if (typeof window === 'undefined' || !studioUser) return;
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.get('tab') !== activeTab) {
        url.searchParams.set('tab', activeTab);
        if (activeTab !== 'games') url.searchParams.delete('view');
        window.history.pushState({}, '', `${url.pathname}${url.search}${url.hash}`);
      }
    } catch {
      // ignore history update restriction
    }
  }, [activeTab, studioUser]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = () => {
      const nextTab = getInitialTabFromUrl();
      setActiveTab(nextTab);
      const nextPortal = getPortalForTab(nextTab);
      if (nextPortal && nextPortal !== 'special') setPortalMode(nextPortal);
      const cat = TAB_TO_CATEGORY[nextTab];
      if (cat && cat !== 'hub') {
        setExpandedCategories((prev) => ({ ...prev, [cat]: true }));
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (!studioUser) return;
    const canSeeAdmin = studioUser.isOwner || permissions.isAdmin;
    if (activeTab === 'admin' && !canSeeAdmin) {
      setPortalMode('zayro');
      setActiveTab('posts');
    }
  }, [activeTab, studioUser, permissions.isAdmin]);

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
  const [spinWheels, setSpinWheels] = useState<SpinWheelItem[]>([]);
  const [wikiArticles, setWikiArticles] = useState<WikiArticle[]>([]);
  const [youtuberApplications, setYoutuberApplications] = useState<YouTuberApplication[]>([]);
  const [textureGenApplications, setTextureGenApplications] = useState<TextureGenApplication[]>(
    []
  );
  const [meetingRooms, setMeetingRooms] = useState<MeetingRoom[]>([]);
  const [meetingParticipants, setMeetingParticipants] = useState<
    Record<string, MeetingParticipant[]>
  >({});
  const [liveStreams, setLiveStreams] = useState<LiveStreamItem[]>([]);
  const [customGames, setCustomGames] = useState<CustomGameEntry[]>([]);
  const [removedGameIds, setRemovedGameIds] = useState<string[]>([]);
  const [socialItems, setSocialItems] = useState<SocialMediaItem[]>([]);
  const [savedAnimations, setSavedAnimations] = useState<SavedAnimationProject[]>([]);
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
    if (!token || isOfflineMode || token === 'offline-local-mode') return;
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
          spinWheels?: SpinWheelItem[];
          wikiArticles?: WikiArticle[];
          youtuberApplications?: YouTuberApplication[];
          textureGenApplications?: TextureGenApplication[];
          meetingRooms?: MeetingRoom[];
          meetingParticipants?: Record<string, MeetingParticipant[]>;
          liveStreams?: LiveStreamItem[];
          customGames?: CustomGameEntry[];
          removedGameIds?: string[];
          socialItems?: SocialMediaItem[];
          savedAnimations?: SavedAnimationProject[];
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
        setSpinWheels(data.spinWheels ?? []);
        setWikiArticles(data.wikiArticles ?? []);
        setYoutuberApplications(data.youtuberApplications ?? []);
        setTextureGenApplications(data.textureGenApplications ?? []);
        setMeetingRooms(data.meetingRooms ?? []);
        setMeetingParticipants(data.meetingParticipants ?? {});
        setLiveStreams(data.liveStreams ?? []);
        setCustomGames(data.customGames ?? []);
        setRemovedGameIds(data.removedGameIds ?? []);
        setSocialItems(data.socialItems ?? []);
        setSavedAnimations(data.savedAnimations ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [token, isOfflineMode, authFetch, setStudioUser, setRanks]);

  useEffect(() => {
    if (isOfflineMode) {
      setWikiArticles((prev) => (prev.length > 0 ? prev : OFFLINE_STARTER_WIKI));
      return;
    }
    if (token && token !== 'offline-local-mode' && studioUser) {
      void fetchBootstrap();
    }
  }, [isOfflineMode, token, studioUser?.id, fetchBootstrap]);

  useEffect(() => {
    if (isOfflineMode || !token || token === 'offline-local-mode' || !studioUser) return;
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
          } else if (parsed.event === 'pack:deleted') {
            const deletedId = parsed.payload as string;
            setPacks((prev) => prev.filter((p) => p.id !== deletedId));
          } else if (parsed.event === 'video:created' || parsed.event === 'video:moderated') {
            const vid = parsed.payload as StudioVideo;
            setVideos((prev) =>
              prev.some((v) => v.id === vid.id)
                ? prev.map((v) => (v.id === vid.id ? vid : v))
                : [vid, ...prev]
            );
          } else if (parsed.event === 'admin:pendingUpdated') {
            const { kind, item } = parsed.payload as {
              kind: 'pack' | 'video' | 'wiki' | 'youtuber' | 'texture-gen';
              item:
                | ResourcePack
                | StudioVideo
                | WikiArticle
                | YouTuberApplication
                | TextureGenApplication;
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
            } else if (kind === 'texture-gen') {
              const texApp = item as TextureGenApplication;
              setTextureGenApplications((prev) =>
                prev.some((a) => a.id === texApp.id) ? prev : [texApp, ...prev]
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
          } else if (parsed.event === 'textureGen:moderated') {
            const texApp = parsed.payload as TextureGenApplication;
            setTextureGenApplications((prev) =>
              prev.some((a) => a.id === texApp.id)
                ? prev.map((a) => (a.id === texApp.id ? texApp : a))
                : [texApp, ...prev]
            );
          } else if (parsed.event === 'giveaway:updated' || parsed.event === 'giveaway:spun') {
            setGiveaway(parsed.payload as GiveawayState);
          } else if (parsed.event === 'spinWheels:updated') {
            setSpinWheels(parsed.payload as SpinWheelItem[]);
          } else if (parsed.event === 'spinWheels:spun') {
            const payload = parsed.payload as { wheelId: string; spinWheels: SpinWheelItem[] };
            if (Array.isArray(payload.spinWheels)) setSpinWheels(payload.spinWheels);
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
          } else if (parsed.event === 'social:updated') {
            setSocialItems(parsed.payload as SocialMediaItem[]);
          } else if (parsed.event === 'live:started' || parsed.event === 'live:updated') {
            const st = parsed.payload as LiveStreamItem;
            setLiveStreams((prev) =>
              prev.some((s) => s.id === st.id)
                ? prev.map((s) => (s.id === st.id ? st : s))
                : [st, ...prev]
            );
          } else if (parsed.event === 'live:ended') {
            const st = parsed.payload as LiveStreamItem;
            setLiveStreams((prev) =>
              prev.some((s) => s.id === st.id)
                ? prev.map((s) => (s.id === st.id ? st : s))
                : [st, ...prev]
            );
            window.setTimeout(() => {
              setLiveStreams((prev) => prev.filter((s) => s.id !== st.id));
            }, 5200);
          } else if (parsed.event === 'live:removed') {
            const removedId = parsed.payload as string;
            setLiveStreams((prev) => prev.filter((s) => s.id !== removedId));
          } else if (parsed.event === 'live:viewerCount') {
            const { streamId, viewerCount } = parsed.payload as {
              streamId: string;
              viewerCount: number;
            };
            setLiveStreams((prev) =>
              prev.map((s) => (s.id === streamId ? { ...s, viewerCount } : s))
            );
          } else if (parsed.event === 'live:comment') {
            const { streamId, comment } = parsed.payload as {
              streamId: string;
              comment: LiveComment;
            };
            setLiveStreams((prev) =>
              prev.map((s) => {
                if (s.id !== streamId) return s;
                if (s.comments.some((c) => c.id === comment.id)) return s;
                return { ...s, comments: [...s.comments, comment] };
              })
            );
          } else if (parsed.event === 'games:updated') {
            const payload = parsed.payload as {
              customGames?: CustomGameEntry[];
              removedGameIds?: string[];
            };
            if (Array.isArray(payload.customGames)) setCustomGames(payload.customGames);
            if (Array.isArray(payload.removedGameIds)) setRemovedGameIds(payload.removedGameIds);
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
  }, [isOfflineMode, token, studioUser?.id, setRanks, setStudioUser]);

  if (connectionMode === 'choose') {
    return (
      <StartupConnectionGate
        onChooseOffline={enterOfflineMode}
        onChooseOnline={enterOnlineMode}
      />
    );
  }

  if (restoringSession) {
    return (
      <div className="min-h-screen bg-[#070b0e]/45 text-slate-100 flex items-center justify-center p-4">
        <div className="bg-[#0b1217]/92 backdrop-blur-md border-2 border-emerald-900/70 rounded-xl px-6 py-5 flex items-center gap-3.5 shadow-2xl">
          <div className="w-5 h-5 rounded-full border-2 border-emerald-400 border-t-transparent animate-spin shrink-0" />
          <div>
            <div className="font-display text-sm font-semibold text-slate-100">Zayro Studio</div>
            <div className="text-xs text-slate-400">Restoring your studio session...</div>
          </div>
        </div>
      </div>
    );
  }

  if (!studioUser || !token) {
    return (
      <EntryAuthGate
        onOpenSpecialStandalone={() => onLaunchSpecialStandalone('animator')}
      />
    );
  }

  // Admin Panel strictly visible ONLY to ZayroBangladeshYT (Owner) or users Zayro granted Admin rank
  const showAdminTab = studioUser.isOwner || permissions.isAdmin;
  const pendingCount =
    packs.filter((p) => p.status === 'pending').length +
    videos.filter((v) => v.status === 'pending').length +
    wikiArticles.filter((w) => w.status === 'pending').length +
    youtuberApplications.filter((a) => a.status === 'pending').length +
    textureGenApplications.filter((a) => a.status === 'pending').length;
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
    setPortalMode('bloxd');
    setActiveTab('chat');
    setExpandedCategories((prev) => ({ ...prev, community: true }));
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
      setPortalMode('bloxd');
      setExpandedCategories((prev) => ({ ...prev, community: true }));
      setActiveTab('meetings');
    }
  };

  const activeLiveCount = liveStreams.filter((s) => s.status === 'live').length;

  const navCategoriesRaw: NavCategoryGroup[] = [
    {
      id: 'play',
      label: 'Play',
      shortLabel: 'Play',
      icon: Gamepad2,
      items: [
        {
          id: 'bloxd-survival',
          label: 'Bloxd Survival 3D',
          subtitle: 'Built-in Shaders, Mixed Biomes & Weather',
          icon: Mountain,
        },
        {
          id: 'base-game',
          label: 'Base Game',
          subtitle: 'Official Bloxd.io servers in 16:9 mode',
          icon: Globe,
        },
        {
          id: 'games',
          label: 'Games Hub',
          subtitle: '12+ games made by Zayro',
          icon: Gamepad2,
        },
        {
          id: 'codm',
          label: 'CODM 3D Ops',
          subtitle: 'Multiplayer 6-Zone Team/Solo FPS',
          icon: Crosshair,
        },
      ],
    },
    {
      id: 'strategy',
      label: 'Strategy Board',
      shortLabel: 'Tactics',
      icon: MapIcon,
      items: [
        {
          id: 'strategy-board',
          label: 'Strategy Maps',
          subtitle: 'Draw BedWars & SkyWars rush routes & plans',
          icon: MapIcon,
        },
      ],
    },
    {
      id: 'creator',
      label: 'Creator Studio',
      shortLabel: 'Studio',
      icon: Hammer,
      items: [
        {
          id: 'resources',
          label: 'Mods & Packs',
          subtitle: 'Upload & download Bloxd texture packs',
          icon: Package,
        },
        {
          id: 'texture-maker',
          label: 'Texture Maker',
          subtitle: 'Pixel painter + bulk 16/32/64 converter',
          icon: Palette,
        },
        {
          id: 'bloxd-studio',
          label: 'Bloxd Studio',
          subtitle: 'Pack tools, palettes & builder utilities',
          icon: Sparkles,
        },
        {
          id: 'thumbnail-maker',
          label: 'Thumbnail & Banner',
          subtitle: 'Design 16:9 YouTube thumbnails',
          icon: Frame,
        },
        {
          id: 'code-studio',
          label: 'Code Studio',
          subtitle: 'Bloxd WorldCode scripts & schematics',
          icon: Code2,
        },
        {
          id: 'screen-recorder',
          label: 'Screen Recorder',
          subtitle: 'Capture gameplay clips & share directly',
          icon: Clapperboard,
        },
      ],
    },
    {
      id: 'community',
      label: 'Community',
      shortLabel: 'Community',
      icon: Compass,
      items: [
        {
          id: 'posts',
          label: 'Posts Feed',
          subtitle: 'Community updates, clips & screenshots',
          icon: FileText,
        },
        {
          id: 'chat',
          label: 'Chat Media',
          subtitle: 'Official lounge, groups & direct messages',
          icon: MessageSquare,
          badge: unreadChatNotifsCount,
        },
        {
          id: 'meetings',
          label: 'Meet & Calls',
          subtitle: 'Voice & video squads for BedWars & Survival',
          icon: Video,
          badge: activeCallsCount,
        },
        {
          id: 'social',
          label: 'Social',
          subtitle: 'Creator channels, socials & featured links',
          icon: Share2,
        },
        {
          id: 'profiles',
          label: 'Profiles',
          subtitle: 'Explore studio members, XP & trophies',
          icon: Users,
        },
        {
          id: 'wiki',
          label: 'Wiki',
          subtitle: 'Guides for Bloxd, BedWars & crafting',
          icon: BookOpen,
        },
      ],
    },
    {
      id: 'watch',
      label: 'Watch & Events',
      shortLabel: 'Watch',
      icon: Tv,
      items: [
        {
          id: 'live',
          label: 'Live',
          subtitle: 'Watch live streams & broadcast gameplay',
          icon: Radio,
          badge: activeLiveCount,
        },
        {
          id: 'videos',
          label: 'YouTube Vids',
          subtitle: 'Curated showcase & tutorial videos',
          icon: Youtube,
        },
        {
          id: 'giveaway',
          label: 'Giveaway Spin',
          subtitle: 'Spin wheels & win featured texture packs',
          icon: Gift,
        },
      ],
    },
    {
      id: 'special',
      label: 'Special Features',
      shortLabel: 'Special',
      icon: Gem,
      items: [
        {
          id: 'auto-texture-gen',
          label: 'Auto Texture Gen',
          subtitle: 'VIP automated texture pack generator & guide',
          icon: canAccessTextureGenerator(studioUser, ranks) ? Layers : Lock,
          locked: !canAccessTextureGenerator(studioUser, ranks),
        },
        {
          id: 'voxel-animator',
          label: '3D Animation Studio',
          subtitle: '3D Voxel & Bloxd.io Animator (.glb, .bloxdschem, 1hr export)',
          icon: Clapperboard,
        },
      ],
    },
    ...(showAdminTab
      ? [
          {
            id: 'admin' as const,
            label: 'Admin',
            shortLabel: 'Admin',
            icon: Crown,
            items: [
              {
                id: 'admin' as const,
                label: 'Admin Panel',
                subtitle: 'Approve packs, manage ranks & moderation',
                icon: Crown,
                badge: pendingCount,
              },
            ],
          },
        ]
      : []),
  ];
  const allNavCategories: NavCategoryGroup[] = navCategoriesRaw;
  const portalAllowedCategoryIds: Record<Exclude<StudioPortalMode, 'special'>, Set<NavCategoryId>> = {
    bloxd: new Set<NavCategoryId>(['creator', 'strategy', 'special', 'community']),
    zayro: new Set<NavCategoryId>(['community', 'watch', 'creator', 'admin']),
    games: new Set<NavCategoryId>(['play']),
  };

  const navCategories: NavCategoryGroup[] =
    portalMode === 'select'
      ? allNavCategories
      : allNavCategories
          .filter((cat) => portalAllowedCategoryIds[portalMode].has(cat.id))
          .map((cat) => {
            if (portalMode === 'zayro' && cat.id === 'creator') {
              return {
                ...cat,
                label: 'Official Resources',
                shortLabel: 'Packs',
                items: cat.items.filter((it) => it.id === 'resources'),
              };
            }
            if (portalMode === 'zayro' && cat.id === 'community') {
              return {
                ...cat,
                label: 'Zayro Official',
                shortLabel: 'Zayro',
                items: cat.items
                  .filter((it) => it.id === 'posts' || it.id === 'social' || it.id === 'profiles')
                  .map((it) =>
                    it.id === 'posts'
                      ? { ...it, label: 'Announcements', subtitle: 'Official updates from Zayro' }
                      : it
                  ),
              };
            }
            if (portalMode === 'bloxd' && cat.id === 'community') {
              return {
                ...cat,
                items: cat.items.filter(
                  (it) => it.id === 'chat' || it.id === 'meetings' || it.id === 'wiki'
                ),
              };
            }
            if (portalMode === 'bloxd' && cat.id === 'creator') {
              return {
                ...cat,
                items: cat.items.filter((it) => it.id !== 'resources'),
              };
            }
            return cat;
          })
          .filter((cat) => cat.items.length > 0);

  const handleEnterPortal = (mode: StudioPortalMode) => {
    if (mode === 'special') {
      onLaunchSpecialStandalone('animator');
      return;
    }
    setPortalMode(mode);
    if (mode === 'bloxd') {
      setActiveTab('bloxd-studio');
      setExpandedCategories((prev) => ({ ...prev, creator: true, strategy: true, special: true }));
    } else if (mode === 'zayro') {
      setActiveTab('posts');
      setExpandedCategories((prev) => ({ ...prev, community: true, watch: true, creator: true, admin: true }));
    } else {
      setActiveTab('games');
      setExpandedCategories((prev) => ({ ...prev, play: true }));
    }
  };

  const handleGlobalSearchSelect = (entry: StudioSearchEntry) => {
    if (entry.target.kind === 'standalone') {
      onLaunchSpecialStandalone(entry.target.tool);
      return;
    }
    if (entry.target.kind === 'portal') {
      handleEnterPortal(entry.target.portal);
      return;
    }
    setPortalMode(entry.target.portal);
    setActiveTab(entry.target.tab as NavTab);
    setExpandedCategories((prev) => ({
      ...prev,
      creator: true,
      strategy: true,
      special: true,
      community: true,
      watch: true,
      play: true,
      admin: true,
    }));
  };

  const portalLabelMap: Record<'select' | Exclude<StudioPortalMode, 'special'>, string> = {
    select: 'ZayroStudio',
    bloxd: 'Bloxd Studio',
    zayro: 'Zayro Studio',
    games: 'Games Hub',
  };

  const directoryCategories: DirectoryCategoryMeta[] = navCategories.map((c) => ({
    id: c.id,
    label: c.label,
    icon: c.icon,
    items: c.items.map((item) => ({
      id: item.id,
      label: item.label,
      subtitle: item.subtitle,
      icon: item.icon,
      badge: item.badge,
      locked: item.locked,
    })),
  }));

  const allNavItems = navCategories.flatMap((c) => c.items);
  const activeCategory =
    activeTab === 'hub'
      ? {
          id: 'hub' as const,
          label: 'Studio Index',
          shortLabel: 'Index',
          icon: Home,
          items: [],
        }
      : navCategories.find((c) => c.items.some((item) => item.id === activeTab)) ?? navCategories[0];

  const selectTabWithCategory = (tabId: NavTab) => {
    if (tabId === 'voxel-animator') {
      onLaunchSpecialStandalone('animator');
      return;
    }
    if (tabId === 'auto-texture-gen') {
      onLaunchSpecialStandalone('texture-gen');
      return;
    }
    const targetPortal = getPortalForTab(tabId);
    if (targetPortal && targetPortal !== 'special' && portalMode !== 'select' && portalMode !== targetPortal) {
      setPortalMode(targetPortal);
    }
    setActiveTab(tabId);
    const ownerCat = TAB_TO_CATEGORY[tabId];
    if (ownerCat && ownerCat !== 'hub') {
      setExpandedCategories((prev) => ({ ...prev, [ownerCat]: true }));
    }
  };

  const handleCategoryClick = (cat: NavCategoryGroup) => {
    if (cat.id === 'special') {
      onLaunchSpecialStandalone('animator');
      return;
    }
    const isAlreadyInCat = cat.items.some((i) => i.id === activeTab);
    if (isAlreadyInCat) {
      setExpandedCategories((prev) => ({ ...prev, [cat.id]: !prev[cat.id] }));
    } else {
      setExpandedCategories((prev) => ({ ...prev, [cat.id]: true }));
      if (cat.items.length > 0) {
        setActiveTab(cat.items[0].id);
      }
    }
  };

  const handleMobileCategoryClick = (cat: NavCategoryGroup) => {
    if (cat.id === 'special') {
      onLaunchSpecialStandalone('animator');
      return;
    }
    setExpandedCategories((prev) => ({ ...prev, [cat.id]: true }));
    if (!cat.items.some((i) => i.id === activeTab) && cat.items.length > 0) {
      setActiveTab(cat.items[0].id);
    }
  };

  const inspectedPlayer = inspectedPlayerId
    ? members.find((m) => m.id === inspectedPlayerId) ??
      (studioUser.id === inspectedPlayerId ? studioUser : null)
    : null;

  const handleMemberUpdated = (updated: StudioUserPublic) => {
    setMembers((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
    if (updated.id === studioUser.id) setStudioUser(updated);
  };

  const handlePackDeleted = (packId: string) => {
    setPacks((prev) => prev.filter((p) => p.id !== packId));
  };

  const currentNavLabel =
    activeTab === 'hub'
      ? 'Studio Index'
      : allNavItems.find((item) => item.id === activeTab)?.label ?? 'Zayro Studio';

  return (
    <LiveStreamProvider
      selfSocketId={selfSocketId}
      wsConnected={wsConnected}
      sendWsEvent={sendWsEvent}
      subscribeWsEvent={subscribeWsEvent}
      onStreamStarted={(stream) => {
        dismissedLiveChatIdsRef.current.delete(stream.id);
        setLiveStreams((prev) =>
          prev.some((s) => s.id === stream.id)
            ? prev.map((s) => (s.id === stream.id ? stream : s))
            : [stream, ...prev]
        );
      }}
      onStreamEndedLocal={(stream) => {
        setLiveStreams((prev) =>
          prev.some((s) => s.id === stream.id)
            ? prev.map((s) => (s.id === stream.id ? stream : s))
            : [stream, ...prev]
        );
        window.setTimeout(() => {
          setLiveStreams((prev) => prev.filter((s) => s.id !== stream.id));
        }, 5200);
      }}
    >
      <div className="app-stage bg-transparent text-slate-100">
      <div
        className={`app-aspect-frame !flex-row bg-[#070d12]/80 ${
          studio16x9 ? '' : 'app-frame-wide'
        }`}
      >
      {/* Desktop Sidebar (Categorized Accordions + Top Sucipotro Button) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 shrink-0 bg-[#080e12] border-r border-emerald-950/70 z-30 overflow-x-hidden">
        <div className="h-14 px-4 flex items-center gap-2.5 border-b border-emerald-950/70 shrink-0">
          <SafeImage
            src="/assets/aistudio/zayro_main_avatar_e15aed66.png"
            alt="Zayro Studio"
            className="w-7 h-7 rounded-md object-cover border border-emerald-500/50 shrink-0"
          />
          <span className="font-display text-sm font-bold tracking-tight text-emerald-300 whitespace-nowrap truncate">
            Zayro Studio
          </span>
        </div>

        <nav className="flex-1 px-2.5 py-3 space-y-1.5 smooth-scroll">
          <button
            type="button"
            onClick={() => setPortalMode('select')}
            className="w-full min-w-0 flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-bold transition-colors bg-[#0d161c]/85 text-cyan-300 border border-cyan-500/35 hover:bg-cyan-500/15"
            title={`Switch Hub (${portalLabelMap[portalMode]})`}
          >
            <LayoutGrid className="w-4 h-4 shrink-0" />
            <span className="min-w-0 flex-1 truncate text-left">Hubs · {portalLabelMap[portalMode]}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('hub')}
            className={`w-full min-w-0 flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-bold transition-colors ${
              activeTab === 'hub'
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-[#0d161c]/85 text-emerald-300 border border-emerald-500/35 hover:bg-emerald-500/15'
            }`}
          >
            <Home className="w-4 h-4 shrink-0" />
            <span className="min-w-0 flex-1 truncate text-left">Studio Index</span>
          </button>

          {navCategories.map((cat) => {
            const CatIcon = cat.icon;
            const catActive = activeCategory.id === cat.id;
            const isExpanded = expandedCategories[cat.id];
            const catBadgeTotal = cat.items.reduce((acc, i) => acc + (i.badge ?? 0), 0);

            return (
              <div key={cat.id} className="space-y-1">
                <button
                  type="button"
                  onClick={() => handleCategoryClick(cat)}
                  className={`w-full min-w-0 flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-colors ${
                    catActive
                      ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/30'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-900/70 border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0 flex-1">
                    <CatIcon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{cat.label}</span>
                  </span>
                  <span className="flex items-center gap-1 shrink-0">
                    {catBadgeTotal > 0 && (
                      <span className="font-mono tabular-nums text-[11px] text-amber-400">
                        {catBadgeTotal}
                      </span>
                    )}
                    {isExpanded ? (
                      <ChevronDown className="w-3.5 h-3.5 opacity-75" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 opacity-75" />
                    )}
                  </span>
                </button>

                {isExpanded && (
                  <div className="pl-2 space-y-0.5 border-l border-emerald-950/70 ml-3">
                    {cat.items.map((item) => {
                      const Icon = item.icon;
                      const active = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => selectTabWithCategory(item.id)}
                          title={item.label}
                          className={`w-full min-w-0 flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                            active
                              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40'
                              : 'text-slate-400 hover:text-slate-100 hover:bg-slate-900/70 border border-transparent'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0 flex-1">
                            <Icon className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {typeof item.badge === 'number' && item.badge > 0 && (
                            <span className="font-mono tabular-nums text-[11px] text-amber-400 shrink-0">
                              {item.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          <div className="pt-2 border-t border-emerald-950/50">
            <button
              type="button"
              onClick={() => setNotificationsOpen(true)}
              className="w-full min-w-0 flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-xs font-semibold text-slate-400 hover:text-slate-100 hover:bg-slate-900/80 border border-transparent transition-colors"
            >
              <span className="flex items-center gap-2.5 min-w-0 flex-1">
                <Bell className="w-4 h-4 shrink-0" />
                <span className="truncate">Notifications</span>
              </span>
              {unreadNotifsCount > 0 && (
                <span className="font-mono tabular-nums text-xs text-emerald-400 shrink-0">
                  {unreadNotifsCount}
                </span>
              )}
            </button>
          </div>
        </nav>

        <div className="p-4 border-t border-emerald-950/70">
          <button
            type="button"
            onClick={() => setProfileModalOpen(true)}
            className="w-full p-3 rounded-lg bg-[#0d161c]/90 border border-slate-800 hover:border-emerald-500/40 text-left transition-colors flex items-center gap-3"
          >
            <div className="w-10 h-10 rounded-lg overflow-hidden border border-emerald-500/40 shrink-0">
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
                <span className="text-emerald-400">{studioUser.xp} XP</span>
              </div>
            </div>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col h-full overflow-hidden">
        <header className="h-12 sm:h-14 shrink-0 z-30 bg-[#080e12] border-b border-emerald-950/70 px-2.5 sm:px-5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 shrink-0 lg:flex-1 lg:overflow-hidden">
            <span className="lg:hidden font-display text-xs sm:text-sm font-bold text-emerald-300 whitespace-nowrap shrink-0">
              <span className="sm:hidden">Zayro</span>
              <span className="hidden sm:inline">Zayro Studio</span>
            </span>
            <button
              type="button"
              onClick={() => setActiveTab('hub')}
              className="hidden lg:inline-flex items-center gap-1 text-xs font-medium text-emerald-400/90 hover:text-emerald-300 whitespace-nowrap shrink-0"
              title="Back to Studio Index"
            >
              <Home className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xl:inline">Index</span>
            </button>
            <span className="hidden xl:inline text-slate-600 shrink-0">/</span>
            <span className="hidden xl:inline text-xs font-medium text-slate-400 whitespace-nowrap shrink-0">
              {activeCategory.label}
            </span>
            <span className="hidden lg:inline text-slate-600 shrink-0">/</span>
            <span className="hidden lg:inline font-display text-xs sm:text-sm font-semibold text-slate-100 truncate min-w-0">
              {currentNavLabel}
            </span>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 min-w-0 overflow-x-auto no-scrollbar py-1">
            <div className="hidden md:block">
              <GlobalStudioSearch
                variant="header"
                includeAdmin={showAdminTab}
                onSelectEntry={handleGlobalSearchSelect}
              />
            </div>
            <button
              type="button"
              onClick={() => setMobileSearchOpen((v) => !v)}
              className={`md:hidden inline-flex items-center justify-center w-8 h-8 rounded-lg border transition-colors shrink-0 ${
                mobileSearchOpen
                  ? 'bg-[#00e5ff]/20 border-[#00e5ff]/55 text-[#99f6ff]'
                  : 'bg-[#0d161c]/90 border-slate-800 text-slate-200 hover:border-emerald-500/40'
              }`}
              title="Search apps & studios"
              aria-label="Search apps and studios"
            >
              {mobileSearchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setPortalMode('select')}
              className="lg:hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 transition-colors whitespace-nowrap shrink-0"
              title="Switch between Bloxd Studio, Zayro Studio, and Games Hub"
              aria-label="Switch Hub"
            >
              <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Hubs</span>
            </button>
            <button
              type="button"
              onClick={() => setStudio16x9((v) => !v)}
              className={`hidden lg:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                studio16x9
                  ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-300'
                  : 'bg-[#0d161c]/90 border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
              title={studio16x9 ? 'Switch to Full Width layout' : 'Switch to 16:9 Studio Fit'}
              aria-label="Toggle 16:9 Fit"
            >
              <Maximize2 className="w-3.5 h-3.5 shrink-0" />
              <span>{studio16x9 ? '16:9' : 'Wide'}</span>
            </button>
            <HeaderBackgroundPicker />
            <HeaderMusicButton />
            <HeaderLiveButton
              liveStreams={liveStreams}
              onReopenChatPopup={(id) => dismissedLiveChatIdsRef.current.delete(id)}
              onDismissChatPopup={(id) => dismissedLiveChatIdsRef.current.add(id)}
            />
            <HeaderRecordButton
              onOpenRecorderTab={() => selectTabWithCategory('screen-recorder')}
            />

            <button
              type="button"
              onClick={toggleFaceCam}
              disabled={camLoading}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                faceCamOn
                  ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                  : 'bg-[#0d161c]/90 border border-slate-800 hover:border-emerald-500/40 text-slate-200'
              }`}
              aria-label={faceCamOn ? 'Turn off FaceCam' : 'Turn on FaceCam'}
              title={faceCamOn ? 'Turn off FaceCam' : 'Turn on FaceCam'}
            >
              {faceCamOn ? (
                <>
                  <Video className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden xl:inline">Cam On</span>
                </>
              ) : (
                <>
                  <VideoOff className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="hidden xl:inline">{camLoading ? '...' : 'Cam'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setNotificationsOpen(true)}
              className="relative inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0d161c]/90 border border-slate-800 hover:border-emerald-500/40 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0"
              aria-label="Open notifications"
              title="Notifications"
            >
              <Bell className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              {unreadNotifsCount > 0 && (
                <span className="font-mono tabular-nums text-[11px] text-amber-400 font-bold">
                  {unreadNotifsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => (isOfflineMode ? enterOnlineMode() : enterOfflineMode())}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                isOfflineMode
                  ? 'bg-amber-500/15 border-amber-500/45 text-amber-300 hover:bg-amber-500/25'
                  : 'bg-[#0d161c]/90 border-slate-800 hover:border-emerald-500/40 text-emerald-300'
              }`}
              title={isOfflineMode ? 'Switch to Online Mode' : 'Switch to Offline Mode'}
            >
              {isOfflineMode ? <WifiOff className="w-3.5 h-3.5 shrink-0" /> : <Globe className="w-3.5 h-3.5 shrink-0" />}
              <span className="hidden xl:inline">{isOfflineMode ? 'Offline · Go Online' : 'Online'}</span>
            </button>

            <TopCornerUtilityActions compact />

            <button
              type="button"
              onClick={() => setProfileModalOpen(true)}
              title={`${studioUser.name} (@${studioUser.username})`}
              className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#0d161c]/90 border border-slate-800 hover:border-emerald-500/40 text-xs font-medium text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              <div className="w-6 h-6 rounded overflow-hidden border border-emerald-500/40 shrink-0">
                <SafeImage src={studioUser.avatarUrl} alt={studioUser.name} className="w-full h-full object-cover" />
              </div>
              <span className="hidden 2xl:inline max-w-[110px] truncate">{studioUser.name}</span>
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

        {mobileSearchOpen && (
          <div className="md:hidden shrink-0 z-20 px-3 py-2 bg-[#080e12]/95 border-b border-emerald-950/70">
            <GlobalStudioSearch
              variant="hero"
              includeAdmin={showAdminTab}
              onSelectEntry={(entry) => {
                setMobileSearchOpen(false);
                handleGlobalSearchSelect(entry);
              }}
            />
          </div>
        )}

        {/* Category Sub-Navigation Bar */}
        {activeCategory.items.length > 1 && (
          <div className="shrink-0 bg-[#091015] border-b border-emerald-950/60 px-2.5 sm:px-6 py-1.5 sm:py-2">
            <div className="max-w-7xl mx-auto flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {activeCategory.items.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectTabWithCategory(item.id)}
                    className={`tap-smooth inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-[#0d161c]/90 border border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.label}</span>
                    {typeof item.badge === 'number' && item.badge > 0 && (
                      <span
                        className={`font-mono tabular-nums text-[11px] ${
                          active ? 'text-slate-950 font-bold' : 'text-amber-400'
                        }`}
                      >
                        ({item.badge})
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <main className="flex-1 min-h-0 smooth-scroll px-2.5 sm:px-6 py-3 sm:py-4">
          <div className="max-w-7xl w-full mx-auto">
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-64 rounded-xl bg-[#0c1419]/85 border border-slate-800 animate-pulse"
                />
              ))}
            </div>
          ) : isOfflineMode && OFFLINE_ONLY_GUARDED_TABS.has(activeTab) ? (
            <div className="rounded-2xl bg-[#0b131c] border border-amber-500/45 p-6 sm:p-10 text-center space-y-4 my-4">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center mx-auto">
                <WifiOff className="w-6 h-6 text-amber-400" />
              </div>
              <div className="space-y-1.5">
                <h2 className="font-display text-xl font-bold text-white">
                  {currentNavLabel} Needs Online Mode
                </h2>
                <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto">
                  You are currently running in <strong className="text-amber-300">Offline Mode</strong> (no internet required). Connect to Online Mode for live chat, streams, community uploads &amp; multiplayer servers — or keep creating offline!
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={enterOnlineMode}
                  className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition-colors"
                >
                  Switch to Online Mode
                </button>
                <button
                  type="button"
                  onClick={() => setPortalMode('select')}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold transition-colors"
                >
                  Open Hub Selector (All 4 Hubs)
                </button>
              </div>
            </div>
          ) : (
            <>
              {activeTab === 'hub' && (
                <StudioDirectorySection
                  username={studioUser.username}
                  displayName={studioUser.name}
                  xp={studioUser.xp}
                  categories={directoryCategories}
                  onSelectTab={(tabId) => selectTabWithCategory(tabId)}
                />
              )}

              {activeTab === 'bloxd-survival' && <BloxdSurvivalSection />}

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
                  onOpenPlayerProfile={(uid) => setInspectedPlayerId(uid)}
                  onOpenRecorder={() => selectTabWithCategory('screen-recorder')}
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
                  onOpenPlayerProfile={(uid) => setInspectedPlayerId(uid)}
                />
              )}

              {activeTab === 'live' && (
                <LiveSection
                  streams={liveStreams}
                  members={members}
                  ranks={ranks}
                  selfSocketId={selfSocketId}
                  wsConnected={wsConnected}
                  sendWsEvent={sendWsEvent}
                  subscribeWsEvent={subscribeWsEvent}
                  onCommentPosted={(streamId, comment) => {
                    setLiveStreams((prev) =>
                      prev.map((s) => {
                        if (s.id !== streamId) return s;
                        if (s.comments.some((c) => c.id === comment.id)) return s;
                        return { ...s, comments: [...s.comments, comment] };
                      })
                    );
                  }}
                  onOpenPlayerProfile={(uid) => setInspectedPlayerId(uid)}
                  onOpenChatPopup={(id) => dismissedLiveChatIdsRef.current.delete(id)}
                  onDismissChatPopup={(id) => dismissedLiveChatIdsRef.current.add(id)}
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
                  onOpenPlayerProfile={(uid) => setInspectedPlayerId(uid)}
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
                  onPackDeleted={handlePackDeleted}
                  onOpenPlayerProfile={(uid) => setInspectedPlayerId(uid)}
                />
              )}

              {activeTab === 'texture-maker' && (
                <TextureMakerSection
                  onCanvasChange={(dataUrl) => {
                    latestEditorCanvasRef.current = dataUrl;
                  }}
                  pendingImport={pendingTextureEdit}
                  onPendingImportHandled={() => setPendingTextureEdit(null)}
                />
              )}

              {(activeTab === 'auto-texture-gen' || activeTab === 'voxel-animator') && (
                <SpecialFeaturesSection
                  ranks={ranks}
                  textureGenApplications={textureGenApplications}
                  initialMode={activeTab === 'voxel-animator' ? 'animator' : 'texture-gen'}
                  onOpenStandalone={(mode) => onLaunchSpecialStandalone(mode)}
                  onTextureGenApplied={(texApp) =>
                    setTextureGenApplications((prev) =>
                      prev.some((a) => a.id === texApp.id) ? prev : [texApp, ...prev]
                    )
                  }
                  getEditorCanvasDataUrl={() => {
                    if (latestEditorCanvasRef.current) return latestEditorCanvasRef.current;
                    try {
                      return window.localStorage.getItem('zayro_editor_canvas_png');
                    } catch {
                      return null;
                    }
                  }}
                  onOpenInTextureMaker={(dataUrl, fileName) => {
                    setPendingTextureEdit({ dataUrl, fileName, nonce: Date.now() });
                    selectTabWithCategory('texture-maker');
                  }}
                />
              )}

              {activeTab === 'bloxd-studio' && <BloxdHubSection />}

              {activeTab === 'thumbnail-maker' && <ThumbnailMakerSection />}

              {activeTab === 'code-studio' && <CodeStudioSection />}

              {activeTab === 'screen-recorder' && (
                <ScreenRecorderSection
                  onPostCreated={(post, lastPostAt) => {
                    setPosts((prev) =>
                      prev.some((p) => p.id === post.id) ? prev : [post, ...prev]
                    );
                    setStudioUser((prev) => (prev ? { ...prev, lastPostAt } : prev));
                  }}
                  onOpenPostsTab={() => selectTabWithCategory('posts')}
                />
              )}

              {activeTab === 'base-game' && <BaseGameSection />}

              {activeTab === 'games' && (
                <GamesSection
                  leaderboard={leaderboard}
                  melonLeaderboard={melonLeaderboard}
                  members={members}
                  ranks={ranks}
                  customGames={customGames}
                  removedGameIds={removedGameIds}
                  onGamesUpdated={(nextCustom, nextRemoved) => {
                    setCustomGames(nextCustom);
                    setRemovedGameIds(nextRemoved);
                  }}
                  onLeaderboardUpdate={setLeaderboard}
                  onMelonLeaderboardUpdate={setMelonLeaderboard}
                  sendWsEvent={sendWsEvent}
                  subscribeWsEvent={subscribeWsEvent}
                  wsConnected={wsConnected}
                  selfSocketId={selfSocketId}
                />
              )}

              {activeTab === 'codm' && (
                <CodmArenaGame
                  sendWsEvent={sendWsEvent}
                  subscribeWsEvent={subscribeWsEvent}
                  wsConnected={wsConnected}
                  selfSocketId={selfSocketId}
                />
              )}

              {activeTab === 'strategy-board' && (
                <StrategyBoardSection
                  onPostCreated={(post, lastPostAt) => {
                    setPosts((prev) =>
                      prev.some((p) => p.id === post.id) ? prev : [post, ...prev]
                    );
                    setStudioUser((prev) => (prev ? { ...prev, lastPostAt } : prev));
                  }}
                  onOpenPostsTab={() => selectTabWithCategory('posts')}
                />
              )}

              {activeTab === 'giveaway' && (
                <GiveawaySection
                  spinWheels={spinWheels}
                  packs={packs}
                  members={members}
                  ranks={ranks}
                  onSpinWheelsChange={setSpinWheels}
                />
              )}

              {activeTab === 'social' && (
                <SocialSection
                  socialItems={socialItems}
                  members={members}
                  ranks={ranks}
                  videos={videos}
                  onSocialItemsChange={setSocialItems}
                  onOpenPlayerProfile={(uid) => setInspectedPlayerId(uid)}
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
                  onOpenPlayerProfile={(uid) => setInspectedPlayerId(uid)}
                />
              )}

              {activeTab === 'profiles' && (
                <ProfilesSection
                  members={members}
                  ranks={ranks}
                  packs={packs}
                  videos={videos}
                  posts={posts}
                  wikiArticles={wikiArticles}
                  onMemberUpdated={handleMemberUpdated}
                  onPackDownloaded={(id, downloads) =>
                    setPacks((prev) => prev.map((p) => (p.id === id ? { ...p, downloads } : p)))
                  }
                  onPackDeleted={handlePackDeleted}
                  onEditOwnProfile={() => setProfileModalOpen(true)}
                />
              )}

              {activeTab === 'admin' && showAdminTab && (
                <AdminPanelSection
                  packs={packs}
                  videos={videos}
                  wikiArticles={wikiArticles}
                  youtuberApplications={youtuberApplications}
                  textureGenApplications={textureGenApplications}
                  members={members}
                  ranks={ranks}
                  savedAnimations={savedAnimations}
                  onPackModerated={(pk) =>
                    setPacks((prev) => prev.map((p) => (p.id === pk.id ? pk : p)))
                  }
                  onPackDeleted={handlePackDeleted}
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
                  onTextureGenModerated={(texApp) => {
                    setTextureGenApplications((prev) =>
                      prev.map((a) => (a.id === texApp.id ? texApp : a))
                    );
                    if (texApp.status === 'approved') {
                      setMembers((prev) =>
                        prev.map((m) =>
                          m.id === texApp.userId && !m.rankIds.includes('rank-texture-gen')
                            ? { ...m, rankIds: [...m.rankIds, 'rank-texture-gen'] }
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
                  onMemberUpdated={handleMemberUpdated}
                  onAnimationDeleted={(animId) =>
                    setSavedAnimations((prev) => prev.filter((a) => a.id !== animId))
                  }
                  onOpenAnimationInStudio={(anim) => {
                    try {
                      window.sessionStorage.setItem(
                        'zayro_load_anim_project',
                        JSON.stringify({
                          id: anim.id,
                          title: anim.title,
                          projectJson: anim.projectJson,
                        })
                      );
                    } catch {
                      // ignore storage quota
                    }
                    onLaunchSpecialStandalone('animator');
                  }}
                  onOpenPlayerProfile={(uid) => setInspectedPlayerId(uid)}
                />
              )}
            </>
          )}
          </div>
        </main>

        {/* Mobile Bottom Category Navigation — docked inside the 9:16 frame */}
        <nav className="lg:hidden shrink-0 h-14 bg-[#080e12]/95 border-t border-emerald-950/75 z-20 flex items-stretch px-1">
          <button
            type="button"
            onClick={() => setActiveTab('hub')}
            className={`tap-smooth flex-1 min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold px-1 ${
              activeTab === 'hub' ? 'text-emerald-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Home className="w-4 h-4 shrink-0" />
            <span className="truncate max-w-[68px]">Index</span>
          </button>
          {navCategories.map((cat) => {
            const CatIcon = cat.icon;
            const active = activeCategory.id === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleMobileCategoryClick(cat)}
                className={`tap-smooth flex-1 min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold px-1 ${
                  active ? 'text-emerald-400' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <CatIcon className="w-4 h-4 shrink-0" />
                <span className="truncate max-w-[68px]">{cat.shortLabel}</span>
              </button>
            );
          })}
        </nav>
      </div>
      </div>
    </div>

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
          } right-4 sm:right-6 z-40 max-w-sm bg-slate-900 border border-emerald-500/40 rounded-xl shadow-2xl p-3.5 flex items-start gap-3`}
        >
          <div className="w-9 h-9 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
            {liveNotifToast.type === 'chat_message' ? (
              <MessageSquare className="w-4 h-4" />
            ) : (
              <Bell className="w-4 h-4" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-semibold text-emerald-300 truncate">{liveNotifToast.title}</div>
            <div className="text-xs text-slate-300 line-clamp-2 mt-0.5">
              <LinkifyText text={liveNotifToast.message} />
            </div>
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
          } else if (kind === 'texture-gen') {
            const texApp = updatedItem as TextureGenApplication;
            setTextureGenApplications((prev) =>
              prev.map((a) => (a.id === texApp.id ? texApp : a))
            );
            if (decision === 'approved') {
              setMembers((prev) =>
                prev.map((m) =>
                  m.id === texApp.userId && !m.rankIds.includes('rank-texture-gen')
                    ? { ...m, rankIds: [...m.rankIds, 'rank-texture-gen'] }
                    : m
                )
              );
            }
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

      <LiveStartModal onGoToLiveTab={() => setActiveTab('live')} />
      <BackgroundMusicModal />
      <ProfileModal
        open={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        onOpenPublicProfile={(uid) => setInspectedPlayerId(uid)}
      />
      <PlayerProfileModal
        player={inspectedPlayer}
        ranks={ranks}
        packs={packs}
        videos={videos}
        posts={posts}
        wikiArticles={wikiArticles}
        onClose={() => setInspectedPlayerId(null)}
        onMemberUpdated={handleMemberUpdated}
        onPackDownloaded={(id, downloads) =>
          setPacks((prev) => prev.map((p) => (p.id === id ? { ...p, downloads } : p)))
        }
        onPackDeleted={handlePackDeleted}
        onEditOwnProfile={() => setProfileModalOpen(true)}
      />
      <LiveChatAutoSync
        activeTab={activeTab}
        liveStreams={liveStreams}
        dismissedIdsRef={dismissedLiveChatIdsRef}
      />
      <FloatingLiveChatOverlay
        streams={liveStreams}
        members={members}
        ranks={ranks}
        onCommentPosted={(streamId, comment) => {
          setLiveStreams((prev) =>
            prev.map((s) => {
              if (s.id !== streamId) return s;
              if (s.comments.some((c) => c.id === comment.id)) return s;
              return { ...s, comments: [...s.comments, comment] };
            })
          );
        }}
        onDismissPopup={(streamId) => dismissedLiveChatIdsRef.current.add(streamId)}
        onOpenPlayerProfile={(uid) => setInspectedPlayerId(uid)}
        onOpenLiveTab={() => selectTabWithCategory('live')}
      />
      {!inlineHostActive && <FloatingFaceCamOverlay />}
      <FloatingRecorderWidget
        isOnRecorderTab={activeTab === 'screen-recorder'}
        onOpenRecorderTab={() => selectTabWithCategory('screen-recorder')}
      />
      {portalMode === 'select' && (
        <PortalSelectorOverlay
          userName={studioUser.name}
          isOwner={Boolean(studioUser.isOwner) || studioUser.username.toLowerCase() === 'zayrobangladeshyt'}
          isOfflineMode={isOfflineMode}
          onSwitchConnectionMode={() => (isOfflineMode ? enterOnlineMode() : enterOfflineMode())}
          onSelectPortal={handleEnterPortal}
          onSearchNavigate={handleGlobalSearchSelect}
        />
      )}
    </LiveStreamProvider>
  );
};

export default function App() {
  const [standaloneTool, setStandaloneTool] = useState<StandaloneSpecialTool | null>(() =>
    getInitialStandaloneToolFromUrl()
  );

  useEffect(() => {
    applyStudioBackground(getSavedBackgroundId(), false);
  }, []);

  const syncStandaloneUrl = useCallback((tool: StandaloneSpecialTool | null) => {
    if (typeof window === 'undefined') return;
    try {
      const url = new URL(window.location.href);
      if (tool) {
        url.searchParams.set('mode', 'special');
        url.searchParams.set('tool', tool);
        url.searchParams.delete('tab');
      } else {
        url.searchParams.delete('mode');
        url.searchParams.delete('tool');
        if (
          url.searchParams.get('tab') === 'voxel-animator' ||
          url.searchParams.get('tab') === 'ai-animator' ||
          url.searchParams.get('tab') === 'auto-texture-gen' ||
          url.searchParams.get('tab') === '2d-to-3d' ||
          url.searchParams.get('tab') === 'skin-converter'
        ) {
          url.searchParams.set('tab', 'hub');
        }
      }
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    } catch {
      // ignore history update failure
    }
  }, []);

  const launchSpecialStandalone = useCallback(
    (tool: StandaloneSpecialTool) => {
      setStandaloneTool(tool);
      syncStandaloneUrl(tool);
    },
    [syncStandaloneUrl]
  );

  const exitSpecialStandalone = useCallback(() => {
    setStandaloneTool(null);
    syncStandaloneUrl(null);
  }, [syncStandaloneUrl]);

  return (
    <ErrorBoundary>
      <AuthProvider>
        {standaloneTool ? (
          <StandaloneSpecialStudio
            mode={standaloneTool}
            onChangeMode={launchSpecialStandalone}
            onReturnToZayro={exitSpecialStandalone}
          />
        ) : (
          <FaceCamProvider>
            <ScreenRecorderProvider>
              <BackgroundMusicProvider>
                <StudioShell onLaunchSpecialStandalone={launchSpecialStandalone} />
              </BackgroundMusicProvider>
            </ScreenRecorderProvider>
          </FaceCamProvider>
        )}
      </AuthProvider>
    </ErrorBoundary>
  );
}
