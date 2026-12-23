import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  Copy,
  ExternalLink,
  Film,
  Globe,
  Instagram,
  Lock,
  Maximize2,
  MessageCircle,
  Minimize2,
  Play,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Tv,
  Users,
  Video,
  VideoOff,
  X,
  Youtube,
} from 'lucide-react';
import {
  RankDefinition,
  SocialMediaItem,
  SocialPlatform,
  StudioUserPublic,
  StudioVideo,
} from '../types';
import { useAuth } from '../context/AuthContext';
import { FloatingFaceCamOverlay, useFaceCam } from '../context/FaceCamContext';
import { AdminBadgeIcon } from './AdminBadgeIcon';

interface SocialSectionProps {
  socialItems: SocialMediaItem[];
  members: StudioUserPublic[];
  ranks: RankDefinition[];
  videos: StudioVideo[];
  onSocialItemsChange: (next: SocialMediaItem[]) => void;
  onOpenPlayerProfile?: (userId: string) => void;
}

type ScreenViewMode = 'auto' | 'frame' | 'proxy';

interface ChannelVideoItem {
  videoId: string;
  title: string;
  thumbnailUrl: string;
  publishedAt: string;
  author?: string;
  views?: string;
  duration?: string;
  url: string;
}

interface UrlMetadataPreview {
  title: string;
  description: string;
  imageUrl: string;
  bannerUrl?: string;
  subscriberText?: string;
  guildId?: string;
  memberCount?: number | null;
  onlineCount?: number | null;
  channelId?: string;
  channelVideos?: ChannelVideoItem[];
  canIframe?: boolean;
  finalUrl?: string;
  readableParagraphs?: string[];
  pageLinks?: Array<{ label: string; url: string }>;
}

interface ResolvedScreenSource {
  kind: 'iframe' | 'video' | 'audio' | 'image' | 'preview';
  platform: SocialPlatform;
  embedUrl?: string;
  originalUrl: string;
  hint?: string;
}

const QUICK_SITES: Array<{
  id: string;
  label: string;
  platform: SocialPlatform;
  url: string;
}> = [
  {
    id: 'quick-yt-zayro',
    label: 'Zayro YT',
    platform: 'youtube',
    url: 'https://www.youtube.com/@bloxd-ZayroYT',
  },
  {
    id: 'quick-yt',
    label: 'YouTube',
    platform: 'youtube',
    url: 'https://www.youtube.com',
  },
  {
    id: 'quick-ig',
    label: 'Instagram',
    platform: 'instagram',
    url: 'https://www.instagram.com',
  },
  {
    id: 'quick-dc',
    label: 'Discord',
    platform: 'discord',
    url: 'https://discord.com',
  },
  {
    id: 'quick-twitch',
    label: 'Twitch',
    platform: 'twitch',
    url: 'https://www.twitch.tv',
  },
  {
    id: 'quick-tiktok',
    label: 'TikTok',
    platform: 'tiktok',
    url: 'https://www.tiktok.com',
  },
  {
    id: 'quick-bloxd',
    label: 'Bloxd.io',
    platform: 'other',
    url: 'https://bloxd.io',
  },
  {
    id: 'quick-wiki',
    label: 'Minecraft Wiki',
    platform: 'other',
    url: 'https://en.wikipedia.org/wiki/Minecraft',
  },
];

const PLATFORM_OPTIONS: Array<{
  id: 'all' | SocialPlatform;
  label: string;
}> = [
  { id: 'all', label: 'All' },
  { id: 'youtube', label: 'YouTube' },
  { id: 'instagram', label: 'Instagram' },
  { id: 'discord', label: 'Discord' },
  { id: 'twitch', label: 'Twitch' },
  { id: 'tiktok', label: 'TikTok' },
  { id: 'x', label: 'X' },
  { id: 'facebook', label: 'Facebook' },
  { id: 'other', label: 'Other' },
];

const PLATFORM_LABEL_MAP: Record<SocialPlatform, string> = {
  youtube: 'YouTube',
  instagram: 'Instagram',
  discord: 'Discord',
  tiktok: 'TikTok',
  twitch: 'Twitch',
  x: 'X',
  facebook: 'Facebook',
  other: 'Web',
};

const PLATFORM_COLOR_MAP: Record<SocialPlatform, string> = {
  youtube: 'text-rose-400',
  instagram: 'text-pink-400',
  discord: 'text-indigo-400',
  tiktok: 'text-cyan-300',
  twitch: 'text-violet-400',
  x: 'text-slate-200',
  facebook: 'text-blue-400',
  other: 'text-emerald-400',
};

function detectPlatformFromUrl(rawUrl: string): SocialPlatform {
  const lower = rawUrl.toLowerCase();
  if (lower.includes('youtube.com') || lower.includes('youtu.be')) return 'youtube';
  if (lower.includes('instagram.com') || lower.includes('instagr.am')) return 'instagram';
  if (lower.includes('discord.gg') || lower.includes('discord.com') || lower.includes('discordapp.com')) {
    return 'discord';
  }
  if (lower.includes('twitch.tv')) return 'twitch';
  if (lower.includes('tiktok.com')) return 'tiktok';
  if (lower.includes('twitter.com') || lower.includes('x.com')) return 'x';
  if (lower.includes('facebook.com') || lower.includes('fb.watch') || lower.includes('fb.com')) {
    return 'facebook';
  }
  return 'other';
}

function normalizeAddressInput(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      return new URL(trimmed).toString();
    } catch {
      return null;
    }
  }
  if (!/\s/.test(trimmed) && trimmed.includes('.')) {
    try {
      return new URL(`https://${trimmed}`).toString();
    } catch {
      return null;
    }
  }
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(trimmed)}`;
}

function resolveScreenSource(rawUrl: string, preferredPlatform?: SocialPlatform): ResolvedScreenSource {
  const trimmed = rawUrl.trim();
  const platform = preferredPlatform ?? detectPlatformFromUrl(trimmed);
  let parsed: URL | null = null;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      kind: 'preview',
      platform,
      originalUrl: trimmed,
      hint: 'Enter a valid URL (example: youtube.com/@bloxd-ZayroYT, bloxd.io, or wikipedia.org).',
    };
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  const pathname = parsed.pathname;

  const lowerPath = pathname.toLowerCase();
  if (/\.(mp4|webm|mov|m4v|ogg)$/.test(lowerPath)) {
    return { kind: 'video', platform, embedUrl: trimmed, originalUrl: trimmed };
  }
  if (/\.(mp3|wav|m4a|aac|flac)$/.test(lowerPath)) {
    return { kind: 'audio', platform, embedUrl: trimmed, originalUrl: trimmed };
  }
  if (/\.(png|jpg|jpeg|webp|gif|avif)$/.test(lowerPath)) {
    return { kind: 'image', platform, embedUrl: trimmed, originalUrl: trimmed };
  }

  // YouTube videos / shorts / live / playlists vs channels & search
  if (host === 'youtu.be' || host.endsWith('youtube.com')) {
    let videoId: string | null = null;
    if (host === 'youtu.be') {
      videoId = pathname.replace(/^\//, '').split('/')[0] || null;
    } else if (pathname === '/watch') {
      videoId = parsed.searchParams.get('v');
    } else if (
      pathname.startsWith('/shorts/') ||
      pathname.startsWith('/live/') ||
      pathname.startsWith('/embed/')
    ) {
      videoId = pathname.split('/')[2] || null;
    }

    if (videoId && /^[A-Za-z0-9_-]{6,20}$/.test(videoId)) {
      return {
        kind: 'iframe',
        platform: 'youtube',
        embedUrl: `https://www.youtube.com/embed/${encodeURIComponent(videoId)}?rel=0`,
        originalUrl: trimmed,
      };
    }

    const listId = parsed.searchParams.get('list');
    if (listId && /^[A-Za-z0-9_-]{8,64}$/.test(listId)) {
      return {
        kind: 'iframe',
        platform: 'youtube',
        embedUrl: `https://www.youtube.com/embed/videoseries?list=${encodeURIComponent(listId)}`,
        originalUrl: trimmed,
      };
    }

    return {
      kind: 'preview',
      platform: 'youtube',
      originalUrl: trimmed,
    };
  }

  // Instagram posts/reels vs profile
  if (host.endsWith('instagram.com') || host === 'instagr.am') {
    const postMatch = /^\/(p|reel|reels|tv)\/([A-Za-z0-9_-]+)/i.exec(pathname);
    if (postMatch) {
      const kindSeg = postMatch[1].toLowerCase() === 'reels' ? 'reel' : postMatch[1].toLowerCase();
      return {
        kind: 'iframe',
        platform: 'instagram',
        embedUrl: `https://www.instagram.com/${kindSeg}/${encodeURIComponent(postMatch[2])}/embed/`,
        originalUrl: trimmed,
      };
    }
    return {
      kind: 'preview',
      platform: 'instagram',
      originalUrl: trimmed,
      hint: 'Instagram login/profile pages block iframe embedding. Paste any Instagram Post (/p/...) or Reel (/reel/...) URL below to display it directly on screen.',
    };
  }

  // Discord Widget vs Invite
  if (host.endsWith('discord.com') || host === 'discord.gg' || host.endsWith('discordapp.com')) {
    if (pathname.startsWith('/widget')) {
      return {
        kind: 'iframe',
        platform: 'discord',
        embedUrl: trimmed,
        originalUrl: trimmed,
      };
    }
    return {
      kind: 'preview',
      platform: 'discord',
      originalUrl: trimmed,
      hint: 'Paste any Discord invite link (discord.gg/...) or Server ID below to view live members or load the interactive Discord Widget on screen.',
    };
  }

  // Twitch
  if (host.endsWith('twitch.tv')) {
    const parentHost =
      typeof window !== 'undefined' && window.location.hostname
        ? window.location.hostname
        : 'localhost';
    const videoMatch = /^\/videos\/(\d+)/.exec(pathname);
    if (videoMatch) {
      return {
        kind: 'iframe',
        platform: 'twitch',
        embedUrl: `https://player.twitch.tv/?video=${encodeURIComponent(videoMatch[1])}&parent=${encodeURIComponent(parentHost)}&autoplay=false`,
        originalUrl: trimmed,
      };
    }
    const channel = pathname.replace(/^\//, '').split('/')[0];
    if (channel && !['directory', 'downloads', 'settings'].includes(channel.toLowerCase())) {
      return {
        kind: 'iframe',
        platform: 'twitch',
        embedUrl: `https://player.twitch.tv/?channel=${encodeURIComponent(channel)}&parent=${encodeURIComponent(parentHost)}&autoplay=false`,
        originalUrl: trimmed,
      };
    }
    return { kind: 'preview', platform: 'twitch', originalUrl: trimmed };
  }

  // Kick
  if (host.endsWith('kick.com')) {
    const channel = pathname.replace(/^\//, '').split('/')[0];
    if (channel) {
      return {
        kind: 'iframe',
        platform: 'other',
        embedUrl: `https://player.kick.com/${encodeURIComponent(channel)}`,
        originalUrl: trimmed,
      };
    }
  }

  // TikTok
  if (host.endsWith('tiktok.com')) {
    const ttMatch = /\/video\/(\d+)/.exec(pathname);
    if (ttMatch) {
      return {
        kind: 'iframe',
        platform: 'tiktok',
        embedUrl: `https://www.tiktok.com/embed/v2/${encodeURIComponent(ttMatch[1])}`,
        originalUrl: trimmed,
      };
    }
    return {
      kind: 'preview',
      platform: 'tiktok',
      originalUrl: trimmed,
      hint: 'Paste any TikTok video URL (.../video/123456) in the address bar to watch it directly on screen.',
    };
  }

  // Other websites: resolve on backend first to verify X-Frame-Options/CSP before deciding live iframe vs snapshot
  return {
    kind: 'preview',
    platform,
    originalUrl: trimmed,
  };
}

function PlatformIcon({
  platform,
  className = 'w-4 h-4',
}: {
  platform: SocialPlatform;
  className?: string;
}) {
  switch (platform) {
    case 'youtube':
      return <Youtube className={className} />;
    case 'instagram':
      return <Instagram className={className} />;
    case 'discord':
      return <MessageCircle className={className} />;
    case 'twitch':
      return <Tv className={className} />;
    case 'tiktok':
      return <Film className={className} />;
    default:
      return <Globe className={className} />;
  }
}

export const SocialSection: React.FC<SocialSectionProps> = ({
  socialItems,
  members,
  ranks,
  videos,
  onSocialItemsChange,
  onOpenPlayerProfile,
}) => {
  const { studioUser, permissions, authFetch } = useAuth();
  const { faceCamOn, camLoading, toggleFaceCam, setInlineHostActive } = useFaceCam();
  const isAdminOrOwner = Boolean(studioUser?.isOwner || permissions.isAdmin);

  const initialUrl = socialItems[0]?.url || 'https://www.youtube.com/@bloxd-ZayroYT';

  // Browser navigation history stack
  const [history, setHistory] = useState<string[]>([initialUrl]);
  const [historyIdx, setHistoryIdx] = useState(0);
  const currentUrl = history[historyIdx] ?? initialUrl;

  const [addressInput, setAddressInput] = useState(initialUrl);
  const [screenMode, setScreenMode] = useState<ScreenViewMode>('auto');
  const [frameNonce, setFrameNonce] = useState(0);
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Inline mini-launchers inside screen
  const [ytSearchInput, setYtSearchInput] = useState('');
  const [igQuickInput, setIgQuickInput] = useState('');
  const [dcQuickInput, setDcQuickInput] = useState('');

  // Proxy view state
  const [proxyHtml, setProxyHtml] = useState<string | null>(null);
  const [proxyLoading, setProxyLoading] = useState(false);
  const [proxyError, setProxyError] = useState<string | null>(null);

  // Preview metadata + YouTube channel feed
  const [previewMeta, setPreviewMeta] = useState<UrlMetadataPreview | null>(null);
  const [loadingMeta, setLoadingMeta] = useState(false);

  // Bookmarks / Members Drawer
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'bookmarks' | 'members'>('bookmarks');
  const [platformFilter, setPlatformFilter] = useState<'all' | SocialPlatform>('all');

  // Add/Pin Bookmark modal
  const [showPinModal, setShowPinModal] = useState(false);
  const [draftPlatform, setDraftPlatform] = useState<SocialPlatform>('youtube');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftHandle, setDraftHandle] = useState('');
  const [draftUrl, setDraftUrl] = useState('');
  const [draftDescription, setDraftDescription] = useState('');
  const [draftOfficial, setDraftOfficial] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Fullscreen
  const browserWindowRef = useRef<HTMLDivElement | null>(null);
  const screenViewportRef = useRef<HTMLDivElement | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const showInlineFullscreenCam =
    isFullscreen &&
    typeof document !== 'undefined' &&
    document.fullscreenElement === browserWindowRef.current;

  useEffect(() => {
    setInlineHostActive(showInlineFullscreenCam);
    return () => setInlineHostActive(false);
  }, [showInlineFullscreenCam, setInlineHostActive]);

  const navigateTo = useCallback(
    (rawUrl: string, preferredMode: ScreenViewMode = 'auto') => {
      const normalized = normalizeAddressInput(rawUrl);
      if (!normalized) {
        setError('Please enter a valid URL.');
        return;
      }
      setError(null);
      setAddressInput(normalized);
      setScreenMode(preferredMode);
      setFrameNonce((n) => n + 1);
      setHistory((prev) => {
        if (prev[historyIdx] === normalized) return prev;
        const sliced = prev.slice(0, historyIdx + 1);
        const next = [...sliced, normalized];
        setHistoryIdx(next.length - 1);
        return next;
      });
    },
    [historyIdx]
  );

  const canGoBack = historyIdx > 0;
  const canGoForward = historyIdx < history.length - 1;

  const handleBack = () => {
    if (!canGoBack) return;
    const nextIdx = historyIdx - 1;
    setHistoryIdx(nextIdx);
    setAddressInput(history[nextIdx]);
    setScreenMode('auto');
    setError(null);
  };

  const handleForward = () => {
    if (!canGoForward) return;
    const nextIdx = historyIdx + 1;
    setHistoryIdx(nextIdx);
    setAddressInput(history[nextIdx]);
    setScreenMode('auto');
    setError(null);
  };

  const handleReload = () => {
    setFrameNonce((n) => n + 1);
  };

  const handleAddressSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    navigateTo(addressInput, screenMode === 'proxy' ? 'proxy' : 'auto');
  };

  const activePlatform = useMemo(() => detectPlatformFromUrl(currentUrl), [currentUrl]);
  const resolvedSource = useMemo(
    () => resolveScreenSource(currentUrl, activePlatform),
    [currentUrl, activePlatform]
  );

  // Sync inline YouTube search box if currentUrl is a YouTube /results URL
  useEffect(() => {
    try {
      const u = new URL(currentUrl);
      if (u.hostname.includes('youtube.com') && u.pathname === '/results') {
        setYtSearchInput(u.searchParams.get('search_query') || '');
      }
    } catch {
      // ignore
    }
  }, [currentUrl]);

  // Fetch metadata, iframe compatibility headers & YouTube channel/search feed in Auto mode
  useEffect(() => {
    if (screenMode !== 'auto' || resolvedSource.kind !== 'preview') {
      setPreviewMeta(null);
      return;
    }
    let cancelled = false;
    setLoadingMeta(true);
    void (async () => {
      try {
        const res = await authFetch('/api/social/resolve', {
          method: 'POST',
          body: JSON.stringify({ url: currentUrl }),
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as UrlMetadataPreview;
        if (!cancelled) {
          setPreviewMeta(data);
        }
      } catch {
        if (!cancelled) setPreviewMeta(null);
      } finally {
        if (!cancelled) setLoadingMeta(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [currentUrl, screenMode, resolvedSource.kind, frameNonce, authFetch]);

  // Load Proxy HTML when user selects Proxy mode
  useEffect(() => {
    if (screenMode !== 'proxy') {
      setProxyHtml(null);
      setProxyError(null);
      return;
    }
    let cancelled = false;
    setProxyLoading(true);
    setProxyError(null);
    void (async () => {
      try {
        const res = await authFetch('/api/social/proxy', {
          method: 'POST',
          body: JSON.stringify({ url: currentUrl }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          html?: string;
          reason?: string;
          error?: string;
        };
        if (cancelled) return;
        if (!res.ok || !data.ok || !data.html) {
          setProxyHtml(null);
          setProxyError(
            data.error ||
              'This page did not return renderable HTML. Try Open in New Tab or Auto mode.'
          );
          return;
        }
        setProxyHtml(data.html);
      } catch {
        if (!cancelled) {
          setProxyError('Could not load this page through Proxy Screen.');
        }
      } finally {
        if (!cancelled) setProxyLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [currentUrl, screenMode, frameNonce, authFetch]);

  const approvedZayroVideos = useMemo(
    () => videos.filter((v) => v.status === 'approved').slice(0, 8),
    [videos]
  );

  const filteredItems = useMemo(() => {
    if (platformFilter === 'all') return socialItems;
    return socialItems.filter((item) => item.platform === platformFilter);
  }, [socialItems, platformFilter]);

  const memberSocialEntries = useMemo(() => {
    const out: Array<{
      key: string;
      member: StudioUserPublic;
      platform: SocialPlatform;
      label: string;
      value: string;
      isUrl: boolean;
    }> = [];
    for (const m of members) {
      const links = m.socialLinks;
      if (!links) continue;
      const pairs: Array<[SocialPlatform, string | undefined]> = [
        ['youtube', links.youtube],
        ['instagram', links.instagram],
        ['discord', links.discord],
        ['twitch', links.twitch],
        ['tiktok', links.tiktok],
        ['x', links.x],
      ];
      for (const [plat, val] of pairs) {
        if (!val || !val.trim()) continue;
        if (platformFilter !== 'all' && platformFilter !== plat) continue;
        out.push({
          key: `${m.id}-${plat}`,
          member: m,
          platform: plat,
          label: PLATFORM_LABEL_MAP[plat],
          value: val.trim(),
          isUrl: /^https?:\/\//i.test(val.trim()),
        });
      }
    }
    return out;
  }, [members, platformFilter]);

  const handleOpenPinCurrent = () => {
    setError(null);
    setDraftUrl(currentUrl);
    setDraftPlatform(activePlatform);
    setDraftTitle(previewMeta?.title || `${PLATFORM_LABEL_MAP[activePlatform]} Page`);
    try {
      const u = new URL(currentUrl);
      setDraftHandle(u.pathname && u.pathname !== '/' ? u.pathname.slice(0, 64) : u.hostname);
    } catch {
      setDraftHandle('');
    }
    setDraftDescription(previewMeta?.description || '');
    setDraftOfficial(false);
    setShowPinModal(true);
  };

  const handleCreateSocialItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusyAction('create');
    try {
      const res = await authFetch('/api/social-items', {
        method: 'POST',
        body: JSON.stringify({
          platform: draftPlatform,
          title: draftTitle,
          handle: draftHandle,
          url: draftUrl,
          description: draftDescription,
          isOfficial: draftOfficial,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Could not save bookmark.');
        return;
      }
      const nextList = data.socialItems as SocialMediaItem[];
      const created = data.item as SocialMediaItem;
      onSocialItemsChange(nextList);
      setShowPinModal(false);
      navigateTo(created.url);
      setNotice(`Pinned "${created.title}" to Social Bookmarks!`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteSocialItem = async (id: string) => {
    setError(null);
    setBusyAction(id);
    try {
      const res = await authFetch(`/api/social-items/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Could not remove bookmark.');
        return;
      }
      onSocialItemsChange(data.socialItems as SocialMediaItem[]);
    } finally {
      setBusyAction(null);
    }
  };

  const handleCopyActiveUrl = async () => {
    try {
      await navigator.clipboard.writeText(currentUrl);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleToggleFullscreen = async () => {
    const el = browserWindowRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      setIsFullscreen((prev) => !prev);
    }
  };

  const handleYtSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = ytSearchInput.trim();
    if (!q) return;
    if (q.startsWith('@')) {
      navigateTo(`https://www.youtube.com/${encodeURIComponent(q)}`);
      return;
    }
    navigateTo(`https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`);
  };

  const handleIgQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = igQuickInput.trim();
    if (!val) return;
    if (val.includes('instagram.com') || val.includes('instagr.am')) {
      navigateTo(val);
    } else {
      navigateTo(`https://www.instagram.com/${val.replace(/^@/, '')}/`);
    }
  };

  const handleDcQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = dcQuickInput.trim();
    if (!val) return;
    if (/^\d{15,22}$/.test(val)) {
      navigateTo(`https://discord.com/widget?id=${encodeURIComponent(val)}&theme=dark`);
    } else if (val.includes('discord')) {
      navigateTo(val);
    } else {
      navigateTo(`https://discord.gg/${encodeURIComponent(val.replace(/^\//, ''))}`);
    }
  };

  const isUrlAlreadyPinned = socialItems.some((item) => item.url === currentUrl);
  const canLiveIframeGenericUrl =
    screenMode === 'auto' &&
    resolvedSource.kind === 'preview' &&
    resolvedSource.platform === 'other' &&
    previewMeta?.canIframe === true;

  return (
    <div className="space-y-4">
      {error && (
        <div className="px-4 py-2.5 rounded-lg bg-rose-950/50 border border-rose-800/60 text-xs text-rose-200 flex items-center justify-between gap-2">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="text-rose-300">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {notice && (
        <div className="px-4 py-2.5 rounded-lg bg-emerald-950/40 border border-emerald-800/60 text-xs text-emerald-200 flex items-center justify-between gap-2">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="text-emerald-300">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Browser Window */}
      <div
        ref={browserWindowRef}
        className={`bg-slate-900 border border-slate-800 rounded-xl overflow-hidden flex flex-col ${
          isFullscreen ? 'fixed inset-0 z-50 rounded-none border-0' : ''
        }`}
      >
        {/* Row 1: Bookmarks Bar & Quick Shortcuts */}
        <div className="px-3 py-2 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto min-w-0">
            {QUICK_SITES.map((q) => {
              const active = currentUrl === q.url;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => navigateTo(q.url)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-slate-800 text-slate-50 border border-slate-700'
                      : 'text-slate-300 hover:bg-slate-900 hover:text-slate-100'
                  }`}
                >
                  <span className={PLATFORM_COLOR_MAP[q.platform]}>
                    <PlatformIcon platform={q.platform} className="w-3.5 h-3.5" />
                  </span>
                  <span>{q.label}</span>
                </button>
              );
            })}

            {socialItems
              .filter((item) => !QUICK_SITES.some((q) => q.url === item.url))
              .slice(0, 6)
              .map((item) => {
                const active = currentUrl === item.url;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.url)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-cyan-500/15 text-cyan-200 border border-cyan-500/40'
                        : 'text-slate-300 hover:bg-slate-900 hover:text-slate-100'
                    }`}
                  >
                    <span className={PLATFORM_COLOR_MAP[item.platform]}>
                      <PlatformIcon platform={item.platform} className="w-3.5 h-3.5" />
                    </span>
                    <span className="max-w-[120px] truncate">{item.title}</span>
                  </button>
                );
              })}
          </div>

          <button
            type="button"
            onClick={() => setDrawerOpen((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
              drawerOpen
                ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-semibold'
                : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>Saved ({socialItems.length})</span>
          </button>
        </div>

        {/* Row 2: Browser Address Bar & Navigation Controls */}
        <div className="px-3 py-2.5 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center gap-2">
          {/* Back / Forward / Reload */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleBack}
              disabled={!canGoBack}
              className="p-2 rounded-lg text-slate-300 hover:bg-slate-800 disabled:opacity-35 disabled:hover:bg-transparent transition-colors"
              aria-label="Back"
              title="Back"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleForward}
              disabled={!canGoForward}
              className="p-2 rounded-lg text-slate-300 hover:bg-slate-800 disabled:opacity-35 disabled:hover:bg-transparent transition-colors"
              aria-label="Forward"
              title="Forward"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleReload}
              className="p-2 rounded-lg text-slate-300 hover:bg-slate-800 transition-colors"
              aria-label="Reload"
              title="Reload"
            >
              <RefreshCw className={`w-4 h-4 ${loadingMeta || proxyLoading ? 'animate-spin text-cyan-400' : ''}`} />
            </button>
          </div>

          {/* Real Browser Address Bar */}
          <form
            onSubmit={handleAddressSubmit}
            className="flex-1 min-w-[200px] flex items-center bg-slate-950 border border-slate-800 focus-within:border-cyan-500 rounded-lg px-2.5 py-1 gap-2"
          >
            <span className={`shrink-0 ${PLATFORM_COLOR_MAP[activePlatform]}`}>
              {currentUrl.startsWith('https://') ? (
                <Lock className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Globe className="w-3.5 h-3.5" />
              )}
            </span>
            <input
              type="text"
              value={addressInput}
              onChange={(e) => setAddressInput(e.target.value)}
              onFocus={(e) => e.currentTarget.select()}
              placeholder="Type any URL (youtube.com, bloxd.io, wikipedia.org, instagram.com/reel/..., discord.gg/...)"
              className="flex-1 bg-transparent text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none min-w-0 py-1"
              aria-label="Browser address bar"
            />
            <button
              type="submit"
              className="px-3 py-1 rounded-md bg-cyan-500 text-slate-950 font-semibold text-xs hover:bg-cyan-400 transition-colors whitespace-nowrap shrink-0"
            >
              Go
            </button>
          </form>

          {/* Screen Mode & Action Buttons */}
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-950 border border-slate-800">
              {(
                [
                  { id: 'auto', label: 'Auto' },
                  { id: 'frame', label: 'Frame' },
                  { id: 'proxy', label: 'Proxy' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setScreenMode(m.id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    screenMode === m.id
                      ? 'bg-slate-800 text-cyan-300 font-semibold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleOpenPinCurrent}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                isUrlAlreadyPinned
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
              }`}
              title="Save URL to Social Bookmarks"
            >
              {isUrlAlreadyPinned ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Plus className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">{isUrlAlreadyPinned ? 'Saved' : 'Save'}</span>
            </button>

            <button
              type="button"
              onClick={handleCopyActiveUrl}
              className="p-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-300 hover:bg-slate-800 shrink-0"
              title="Copy URL"
              aria-label="Copy URL"
            >
              {copiedUrl ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={toggleFaceCam}
              disabled={camLoading}
              className={`p-2 rounded-lg border transition-colors shrink-0 ${
                faceCamOn
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
              }`}
              title={faceCamOn ? 'Turn off FaceCam' : 'Turn on FaceCam'}
              aria-label="Toggle FaceCam"
            >
              {faceCamOn ? <Video className="w-3.5 h-3.5" /> : <VideoOff className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={handleToggleFullscreen}
              className="p-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-300 hover:bg-slate-800 shrink-0"
              title="Fullscreen browser screen"
              aria-label="Toggle fullscreen"
            >
              {isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
            </button>

            <a
              href={currentUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs font-medium text-cyan-300 hover:bg-slate-800 whitespace-nowrap shrink-0"
              title="Open in new tab"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        {/* Main Browser Body: Screen + Optional Collapsible Bookmarks/Members Drawer */}
        <div className={`flex flex-col lg:flex-row ${isFullscreen ? 'flex-1 min-h-0' : ''}`}>
          {/* Browser Screen Viewport */}
          <div
            ref={screenViewportRef}
            className={`relative flex-1 min-w-0 bg-slate-950 ${
              isFullscreen ? 'h-full' : 'min-h-[560px]'
            }`}
          >
            {screenMode === 'frame' ? (
              <iframe
                key={`frame-${currentUrl}-${frameNonce}`}
                src={currentUrl}
                title={currentUrl}
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen; clipboard-write"
                allowFullScreen
                referrerPolicy="no-referrer"
                className={`w-full border-0 bg-white ${
                  isFullscreen ? 'h-full' : 'h-[580px]'
                }`}
              />
            ) : screenMode === 'proxy' ? (
              proxyLoading ? (
                <div className="w-full h-[580px] flex flex-col items-center justify-center gap-3 text-slate-300 text-sm">
                  <RefreshCw className="w-5 h-5 animate-spin text-cyan-400" />
                  <span>Loading page screen for {currentUrl}...</span>
                </div>
              ) : proxyHtml ? (
                <iframe
                  key={`proxy-${currentUrl}-${frameNonce}`}
                  srcDoc={proxyHtml}
                  title={`Proxied: ${currentUrl}`}
                  sandbox="allow-scripts allow-forms allow-popups"
                  className={`w-full border-0 bg-white ${
                    isFullscreen ? 'h-full' : 'h-[580px]'
                  }`}
                />
              ) : (
                <div className="w-full h-[580px] flex flex-col items-center justify-center p-8 text-center gap-4">
                  <Globe className="w-10 h-10 text-slate-500" />
                  <div className="space-y-1 max-w-md">
                    <div className="text-sm font-semibold text-slate-100">
                      Proxy Screen Unavailable for This URL
                    </div>
                    <p className="text-xs text-slate-400">
                      {proxyError || 'Switch back to Auto or open directly in a new tab.'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setScreenMode('auto')}
                      className="px-3.5 py-2 rounded-lg bg-slate-800 text-xs font-medium text-slate-200 hover:bg-slate-700"
                    >
                      Switch to Auto
                    </button>
                    <a
                      href={currentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-xs hover:bg-cyan-400"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Open Page
                    </a>
                  </div>
                </div>
              )
            ) : resolvedSource.kind === 'iframe' && resolvedSource.embedUrl ? (
              <iframe
                key={`auto-${resolvedSource.embedUrl}-${frameNonce}`}
                src={resolvedSource.embedUrl}
                title={currentUrl}
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen; clipboard-write"
                allowFullScreen
                referrerPolicy="no-referrer"
                className={`w-full border-0 bg-black ${
                  isFullscreen ? 'h-full' : 'h-[580px]'
                }`}
              />
            ) : resolvedSource.kind === 'video' && resolvedSource.embedUrl ? (
              <div className="w-full h-[580px] flex items-center justify-center bg-black">
                <video
                  key={`vid-${resolvedSource.embedUrl}-${frameNonce}`}
                  src={resolvedSource.embedUrl}
                  controls
                  playsInline
                  className="w-full h-full object-contain"
                />
              </div>
            ) : resolvedSource.kind === 'audio' && resolvedSource.embedUrl ? (
              <div className="w-full h-[580px] flex flex-col items-center justify-center p-8 gap-4">
                <div className="text-sm font-semibold text-slate-100">{currentUrl}</div>
                <audio
                  key={`aud-${resolvedSource.embedUrl}-${frameNonce}`}
                  src={resolvedSource.embedUrl}
                  controls
                  className="w-full max-w-md"
                />
              </div>
            ) : resolvedSource.kind === 'image' && resolvedSource.embedUrl ? (
              <div className="w-full h-[580px] flex items-center justify-center p-4">
                <img
                  src={resolvedSource.embedUrl}
                  alt={currentUrl}
                  referrerPolicy="no-referrer"
                  className="max-w-full max-h-full rounded-lg object-contain"
                />
              </div>
            ) : canLiveIframeGenericUrl ? (
              <iframe
                key={`live-${previewMeta?.finalUrl || currentUrl}-${frameNonce}`}
                src={previewMeta?.finalUrl || currentUrl}
                title={previewMeta?.title || currentUrl}
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen; clipboard-write"
                allowFullScreen
                referrerPolicy="no-referrer"
                className={`w-full border-0 bg-white ${
                  isFullscreen ? 'h-full' : 'h-[580px]'
                }`}
              />
            ) : loadingMeta && !previewMeta ? (
              <div className="w-full h-[580px] flex flex-col items-center justify-center gap-3 text-slate-300 text-sm">
                <RefreshCw className="w-6 h-6 animate-spin text-cyan-400" />
                <span>Loading {PLATFORM_LABEL_MAP[activePlatform]} page screen...</span>
              </div>
            ) : (
              /* Smart Live Page Screen (YouTube Channels/Home/Search, Discord Servers, Instagram/TikTok, & Webpage Snapshot Reader) */
              <div
                className={`w-full p-5 sm:p-7 space-y-5 overflow-y-auto ${
                  isFullscreen ? 'h-full' : 'min-h-[560px] max-h-[680px]'
                }`}
              >
                {/* YouTube Channel Banner if available */}
                {activePlatform === 'youtube' && previewMeta?.bannerUrl && (
                  <div className="w-full h-32 sm:h-40 rounded-xl overflow-hidden border border-slate-800 bg-slate-900">
                    <img
                      src={previewMeta.bannerUrl}
                      alt={previewMeta.title || 'YouTube Banner'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}

                {/* Page Header Bar inside Screen */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-800">
                  <div className="flex items-start gap-4 min-w-0">
                    {previewMeta?.imageUrl ? (
                      <img
                        src={previewMeta.imageUrl}
                        alt={previewMeta.title || currentUrl}
                        referrerPolicy="no-referrer"
                        className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl object-cover border border-slate-800 shrink-0"
                      />
                    ) : (
                      <div
                        className={`w-14 h-14 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0 ${PLATFORM_COLOR_MAP[activePlatform]}`}
                      >
                        <PlatformIcon platform={activePlatform} className="w-7 h-7" />
                      </div>
                    )}

                    <div className="min-w-0 space-y-1">
                      <div className="text-xs font-medium text-slate-400 flex flex-wrap items-center gap-2">
                        <span className={PLATFORM_COLOR_MAP[activePlatform]}>
                          {PLATFORM_LABEL_MAP[activePlatform]}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate max-w-xs">{previewMeta?.finalUrl || currentUrl}</span>
                        {previewMeta?.subscriberText && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-slate-200 font-medium">
                              {previewMeta.subscriberText}
                            </span>
                          </>
                        )}
                        {previewMeta?.memberCount != null && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums text-slate-300">
                              {previewMeta.memberCount.toLocaleString()} members
                            </span>
                          </>
                        )}
                        {previewMeta?.onlineCount != null && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums text-emerald-400">
                              {previewMeta.onlineCount.toLocaleString()} online
                            </span>
                          </>
                        )}
                      </div>

                      <div className="font-sans text-lg sm:text-xl font-bold text-slate-50 leading-snug break-words">
                        {previewMeta?.title || PLATFORM_LABEL_MAP[activePlatform]}
                      </div>

                      {previewMeta?.description && (
                        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-2xl">
                          {previewMeta.description}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setScreenMode('proxy')}
                      className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap"
                    >
                      Try Proxy
                    </button>
                    <a
                      href={currentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-xs hover:bg-cyan-400 whitespace-nowrap"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Open {PLATFORM_LABEL_MAP[activePlatform]}
                    </a>
                  </div>
                </div>

                {/* YouTube Screen: Built-in Search Bar + Feed */}
                {activePlatform === 'youtube' && (
                  <div className="space-y-4">
                    <form
                      onSubmit={handleYtSearchSubmit}
                      className="flex flex-wrap sm:flex-nowrap items-center gap-2 bg-slate-900 border border-slate-800 rounded-xl p-2"
                    >
                      <Youtube className="w-4 h-4 text-rose-400 ml-1.5 shrink-0" />
                      <input
                        type="text"
                        value={ytSearchInput}
                        onChange={(e) => setYtSearchInput(e.target.value)}
                        placeholder="Search YouTube videos or enter @channel (e.g. @bloxd-ZayroYT, minecraft pvp)"
                        className="flex-1 bg-transparent text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none min-w-[180px] px-1.5 py-1"
                      />
                      <button
                        type="submit"
                        className="px-3.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-500 whitespace-nowrap shrink-0"
                      >
                        Search YouTube
                      </button>
                    </form>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {[
                        { label: '@bloxd-ZayroYT', url: 'https://www.youtube.com/@bloxd-ZayroYT' },
                        {
                          label: 'Bloxd.io Videos',
                          url: 'https://www.youtube.com/results?search_query=bloxd+io',
                        },
                        {
                          label: 'Minecraft PvP',
                          url: 'https://www.youtube.com/results?search_query=minecraft+pvp',
                        },
                        {
                          label: 'Resource Packs',
                          url: 'https://www.youtube.com/results?search_query=minecraft+texture+pack',
                        },
                      ].map((chip) => (
                        <button
                          key={chip.label}
                          type="button"
                          onClick={() => navigateTo(chip.url)}
                          className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                            currentUrl === chip.url
                              ? 'bg-rose-500/20 border-rose-500/50 text-rose-200'
                              : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          {chip.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Instagram Screen Quick Post/Reel Launcher */}
                {activePlatform === 'instagram' && (
                  <form
                    onSubmit={handleIgQuickSubmit}
                    className="flex flex-wrap sm:flex-nowrap items-center gap-2 bg-slate-900 border border-slate-800 rounded-xl p-2.5"
                  >
                    <Instagram className="w-4 h-4 text-pink-400 ml-1 shrink-0" />
                    <input
                      type="text"
                      value={igQuickInput}
                      onChange={(e) => setIgQuickInput(e.target.value)}
                      placeholder="Paste any Instagram Post (/p/...) or Reel (/reel/...) URL to watch directly on screen"
                      className="flex-1 bg-transparent text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none min-w-[180px] px-1.5 py-1"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-1.5 rounded-lg bg-pink-500 text-white text-xs font-semibold hover:bg-pink-400 whitespace-nowrap shrink-0"
                    >
                      Open Screen
                    </button>
                  </form>
                )}

                {/* Discord Screen: Quick Invite / Widget Launcher + Detected Guild Widget */}
                {activePlatform === 'discord' && (
                  <div className="space-y-3">
                    <form
                      onSubmit={handleDcQuickSubmit}
                      className="flex flex-wrap sm:flex-nowrap items-center gap-2 bg-slate-900 border border-slate-800 rounded-xl p-2.5"
                    >
                      <MessageCircle className="w-4 h-4 text-indigo-400 ml-1 shrink-0" />
                      <input
                        type="text"
                        value={dcQuickInput}
                        onChange={(e) => setDcQuickInput(e.target.value)}
                        placeholder="Paste Discord invite (e.g. discord.gg/minecraft) or Server ID to load live screen"
                        className="flex-1 bg-transparent text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none min-w-[180px] px-1.5 py-1"
                      />
                      <button
                        type="submit"
                        className="px-3.5 py-1.5 rounded-lg bg-indigo-500 text-white text-xs font-semibold hover:bg-indigo-400 whitespace-nowrap shrink-0"
                      >
                        Load Server
                      </button>
                    </form>

                    {previewMeta?.guildId && (
                      <div className="p-4 rounded-xl bg-slate-900 border border-indigo-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="text-xs text-slate-300">
                          Discord Server detected (
                          <span className="font-mono text-indigo-300">{previewMeta.guildId}</span>).
                          Load the live Discord Server Widget directly inside this browser screen!
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            navigateTo(
                              `https://discord.com/widget?id=${encodeURIComponent(previewMeta.guildId || '')}&theme=dark`
                            )
                          }
                          className="px-3.5 py-2 rounded-lg bg-indigo-500 text-white font-semibold text-xs hover:bg-indigo-400 whitespace-nowrap shrink-0"
                        >
                          Load Discord Widget
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Live YouTube Channel / Search Videos Feed */}
                {activePlatform === 'youtube' &&
                  previewMeta?.channelVideos &&
                  previewMeta.channelVideos.length > 0 && (
                    <div className="space-y-3">
                      <div className="text-xs font-semibold text-slate-300">
                        YouTube Videos (click any video to watch directly on screen)
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {previewMeta.channelVideos.map((vid) => (
                          <button
                            key={vid.videoId}
                            type="button"
                            onClick={() => navigateTo(vid.url)}
                            className="text-left rounded-xl bg-slate-900 border border-slate-800 hover:border-rose-500/50 overflow-hidden transition-colors group"
                          >
                            <div className="aspect-video relative bg-slate-950">
                              <img
                                src={vid.thumbnailUrl}
                                alt={vid.title}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                              <div className="absolute inset-0 bg-slate-950/30 group-hover:bg-slate-950/10 transition-colors flex items-center justify-center">
                                <span className="w-10 h-10 rounded-full bg-rose-600/90 text-white flex items-center justify-center">
                                  <Play className="w-4 h-4 ml-0.5" />
                                </span>
                              </div>
                              {vid.duration && (
                                <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-slate-950/85 text-[10px] font-mono text-slate-100">
                                  {vid.duration}
                                </span>
                              )}
                            </div>
                            <div className="p-3 space-y-1">
                              <div className="text-xs font-semibold text-slate-100 line-clamp-2">
                                {vid.title}
                              </div>
                              <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-1.5">
                                {vid.author && <span className="truncate max-w-[140px]">{vid.author}</span>}
                                {vid.views && (
                                  <>
                                    {vid.author && <span>·</span>}
                                    <span>{vid.views}</span>
                                  </>
                                )}
                                {vid.publishedAt && (
                                  <>
                                    {(vid.author || vid.views) && <span>·</span>}
                                    <span className="font-mono tabular-nums">
                                      {/^\d{4}-\d{2}-\d{2}/.test(vid.publishedAt)
                                        ? new Date(vid.publishedAt).toLocaleDateString()
                                        : vid.publishedAt}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                {/* YouTube Fallback: Studio Approved Videos */}
                {activePlatform === 'youtube' &&
                  (!previewMeta?.channelVideos || previewMeta.channelVideos.length === 0) &&
                  approvedZayroVideos.length > 0 && (
                    <div className="space-y-3">
                      <div className="text-xs font-semibold text-slate-300">
                        Studio YouTube Videos (click to play inside browser screen)
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {approvedZayroVideos.map((vid) => (
                          <button
                            key={vid.id}
                            type="button"
                            onClick={() => navigateTo(vid.youtubeUrl)}
                            className="text-left rounded-xl bg-slate-900 border border-slate-800 hover:border-rose-500/50 overflow-hidden transition-colors group"
                          >
                            <div className="aspect-video relative bg-slate-950">
                              <img
                                src={vid.thumbnailUrl}
                                alt={vid.title}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                              <div className="absolute inset-0 bg-slate-950/30 group-hover:bg-slate-950/10 transition-colors flex items-center justify-center">
                                <span className="w-10 h-10 rounded-full bg-rose-600/90 text-white flex items-center justify-center">
                                  <Play className="w-4 h-4 ml-0.5" />
                                </span>
                              </div>
                            </div>
                            <div className="p-3">
                              <div className="text-xs font-semibold text-slate-100 truncate">
                                {vid.title}
                              </div>
                              <div className="text-[11px] text-slate-400 mt-0.5">
                                {vid.category} · {vid.duration}
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                {/* Extracted Webpage Content Snapshot for frame-blocked sites */}
                {activePlatform !== 'youtube' &&
                  previewMeta?.readableParagraphs &&
                  previewMeta.readableParagraphs.length > 0 && (
                    <div className="space-y-3 bg-slate-900/70 border border-slate-800 rounded-xl p-4 sm:p-5">
                      <div className="text-xs font-semibold text-cyan-300 uppercase tracking-wider">
                        Page Content Snapshot
                      </div>
                      <div className="space-y-2.5">
                        {previewMeta.readableParagraphs.map((para, idx) => (
                          <p key={idx} className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                            {para}
                          </p>
                        ))}
                      </div>
                    </div>
                  )}

                {/* Clickable Extracted Links to Browse Further */}
                {activePlatform !== 'youtube' &&
                  previewMeta?.pageLinks &&
                  previewMeta.pageLinks.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-slate-400">
                        Links on This Page (click to open in screen)
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {previewMeta.pageLinks.map((lnk) => (
                          <button
                            key={lnk.url}
                            type="button"
                            onClick={() => navigateTo(lnk.url)}
                            className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-cyan-500/50 text-xs text-cyan-300 hover:text-cyan-200 transition-colors"
                          >
                            {lnk.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                {resolvedSource.hint && (
                  <div className="text-xs text-slate-400 bg-slate-900 border border-slate-800 rounded-lg px-4 py-3 flex items-center gap-2.5">
                    <Search className="w-4 h-4 text-cyan-400 shrink-0" />
                    <span>{resolvedSource.hint}</span>
                  </div>
                )}
              </div>
            )}

            {showInlineFullscreenCam && (
              <FloatingFaceCamOverlay boundsRef={screenViewportRef} />
            )}
          </div>

          {/* Collapsible Bookmarks & Members Sidebar Drawer */}
          {drawerOpen && (
            <div className="w-full lg:w-80 border-t lg:border-t-0 lg:border-l border-slate-800 bg-slate-900 flex flex-col shrink-0">
              <div className="p-2.5 border-b border-slate-800 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1 flex-1">
                  <button
                    type="button"
                    onClick={() => setDrawerTab('bookmarks')}
                    className={`flex-1 py-1.5 px-2.5 rounded-md text-xs font-semibold transition-colors ${
                      drawerTab === 'bookmarks'
                        ? 'bg-cyan-500 text-slate-950'
                        : 'text-slate-300 hover:text-slate-100'
                    }`}
                  >
                    Saved ({filteredItems.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setDrawerTab('members')}
                    className={`flex-1 py-1.5 px-2.5 rounded-md text-xs font-semibold transition-colors ${
                      drawerTab === 'members'
                        ? 'bg-cyan-500 text-slate-950'
                        : 'text-slate-300 hover:text-slate-100'
                    }`}
                  >
                    Members ({memberSocialEntries.length})
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="p-1 rounded text-slate-400 hover:text-slate-100"
                  aria-label="Close drawer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="px-2.5 py-2 border-b border-slate-800 flex items-center gap-1 overflow-x-auto">
                {PLATFORM_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPlatformFilter(opt.id)}
                    className={`px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap shrink-0 ${
                      platformFilter === opt.id
                        ? 'bg-slate-800 text-cyan-300'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {drawerTab === 'bookmarks' ? (
                <div className="flex-1 max-h-[480px] overflow-y-auto divide-y divide-slate-800/80">
                  {filteredItems.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-400 space-y-2">
                      <p>No saved links in this filter yet.</p>
                      <button
                        type="button"
                        onClick={handleOpenPinCurrent}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-xs"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Save Current URL
                      </button>
                    </div>
                  ) : (
                    filteredItems.map((item) => {
                      const canDelete = Boolean(
                        isAdminOrOwner || (studioUser && item.addedByUserId === studioUser.id)
                      );
                      return (
                        <div
                          key={item.id}
                          className={`p-3 flex items-start justify-between gap-2 ${
                            currentUrl === item.url ? 'bg-slate-800/70' : 'hover:bg-slate-800/40'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => navigateTo(item.url)}
                            className="flex-1 min-w-0 text-left flex items-start gap-2.5"
                          >
                            <span className={`mt-0.5 shrink-0 ${PLATFORM_COLOR_MAP[item.platform]}`}>
                              <PlatformIcon platform={item.platform} className="w-4 h-4" />
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-100 truncate">
                                {item.title}
                              </div>
                              <div className="text-[11px] text-slate-400 truncate">
                                {item.handle || item.url}
                              </div>
                            </div>
                          </button>

                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => handleDeleteSocialItem(item.id)}
                              disabled={busyAction === item.id}
                              className="p-1 rounded text-slate-500 hover:text-rose-400 shrink-0"
                              aria-label={`Delete ${item.title}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              ) : (
                <div className="flex-1 max-h-[480px] overflow-y-auto divide-y divide-slate-800/80">
                  {memberSocialEntries.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-400 space-y-2">
                      <Users className="w-5 h-5 mx-auto text-slate-500" />
                      <p>No member profile social links yet.</p>
                    </div>
                  ) : (
                    memberSocialEntries.map((entry) => (
                      <div
                        key={entry.key}
                        className="p-3 flex items-center justify-between gap-2 hover:bg-slate-800/40"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`shrink-0 ${PLATFORM_COLOR_MAP[entry.platform]}`}>
                            <PlatformIcon platform={entry.platform} className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1 text-xs font-semibold text-slate-100 truncate">
                              <button
                                type="button"
                                onClick={() => onOpenPlayerProfile?.(entry.member.id)}
                                className="truncate hover:text-cyan-400"
                              >
                                @{entry.member.username}
                              </button>
                              <AdminBadgeIcon
                                username={entry.member.username}
                                member={entry.member}
                                ranks={ranks}
                              />
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {entry.label} · {entry.value}
                            </div>
                          </div>
                        </div>

                        {entry.isUrl ? (
                          <button
                            type="button"
                            onClick={() => navigateTo(entry.value)}
                            className="px-2 py-1 rounded bg-slate-800 text-cyan-300 text-[11px] font-semibold hover:bg-slate-700 shrink-0"
                          >
                            Open
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void navigator.clipboard.writeText(entry.value)}
                            className="px-2 py-1 rounded bg-slate-800 text-slate-300 text-[11px] hover:bg-slate-700 shrink-0"
                          >
                            Copy
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Modal: Save / Pin URL to Social Bookmarks */}
      {showPinModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bookmark className="w-4 h-4 text-cyan-400" />
                <h3 className="text-base font-semibold text-slate-100">
                  Save URL to Social Bookmarks
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPinModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSocialItem} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Platform
                  </label>
                  <select
                    value={draftPlatform}
                    onChange={(e) => setDraftPlatform(e.target.value as SocialPlatform)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                  >
                    <option value="youtube">YouTube</option>
                    <option value="instagram">Instagram</option>
                    <option value="discord">Discord</option>
                    <option value="twitch">Twitch</option>
                    <option value="tiktok">TikTok</option>
                    <option value="x">X / Twitter</option>
                    <option value="facebook">Facebook</option>
                    <option value="other">Other Web / Media</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Label / Handle
                  </label>
                  <input
                    type="text"
                    maxLength={64}
                    value={draftHandle}
                    onChange={(e) => setDraftHandle(e.target.value)}
                    placeholder="@zayro"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Bookmark Title
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  placeholder="e.g. Zayro Official Discord"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  URL
                </label>
                <input
                  type="url"
                  required
                  value={draftUrl}
                  onChange={(e) => {
                    const v = e.target.value;
                    setDraftUrl(v);
                    if (v.startsWith('http')) setDraftPlatform(detectPlatformFromUrl(v));
                  }}
                  placeholder="https://..."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Note (optional)
                </label>
                <textarea
                  rows={2}
                  maxLength={240}
                  value={draftDescription}
                  onChange={(e) => setDraftDescription(e.target.value)}
                  placeholder="Short description..."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-cyan-500 resize-none"
                />
              </div>

              {isAdminOrOwner && (
                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftOfficial}
                    onChange={(e) => setDraftOfficial(e.target.checked)}
                    className="rounded border-slate-700 bg-slate-950 text-cyan-500 focus:ring-0"
                  />
                  <span>Pin as Official Zayro Studio Bookmark</span>
                </label>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPinModal(false)}
                  className="px-4 py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyAction !== null}
                  className="px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-xs hover:bg-cyan-400 disabled:opacity-50"
                >
                  {busyAction === 'create' ? 'Saving...' : 'Save Bookmark'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
