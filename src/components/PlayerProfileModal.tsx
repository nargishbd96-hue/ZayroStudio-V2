import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Globe,
  Link2,
  Package,
  Settings,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
  Youtube,
} from 'lucide-react';
import {
  CommunityPost,
  RankDefinition,
  ResourcePack,
  SocialLinks,
  StudioUserPublic,
  StudioVideo,
  WikiArticle,
} from '../types';
import { useAuth } from '../context/AuthContext';
import { SafeImage } from './SafeImage';
import { AdminBadgeIcon } from './AdminBadgeIcon';
import { LinkifyText } from './LinkifyText';

export interface PlayerProfileContentProps {
  player: StudioUserPublic;
  ranks: RankDefinition[];
  packs: ResourcePack[];
  videos: StudioVideo[];
  posts: CommunityPost[];
  wikiArticles: WikiArticle[];
  onMemberUpdated: (member: StudioUserPublic) => void;
  onPackDownloaded: (packId: string, downloads: number) => void;
  onPackDeleted: (packId: string) => void;
  onEditOwnProfile?: () => void;
  onClose?: () => void;
}

type UploadFilter = 'all' | 'packs' | 'videos' | 'posts' | 'wiki';

const SOCIAL_META: Array<{
  key: keyof SocialLinks;
  label: string;
  accentClass: string;
}> = [
  { key: 'youtube', label: 'YouTube', accentClass: 'text-rose-400 border-rose-500/30 hover:border-rose-400/60' },
  { key: 'discord', label: 'Discord', accentClass: 'text-indigo-300 border-indigo-500/30 hover:border-indigo-400/60' },
  { key: 'twitch', label: 'Twitch', accentClass: 'text-violet-300 border-violet-500/30 hover:border-violet-400/60' },
  { key: 'instagram', label: 'Instagram', accentClass: 'text-pink-300 border-pink-500/30 hover:border-pink-400/60' },
  { key: 'tiktok', label: 'TikTok', accentClass: 'text-cyan-300 border-cyan-500/30 hover:border-cyan-400/60' },
  { key: 'x', label: 'X / Twitter', accentClass: 'text-slate-200 border-slate-600 hover:border-slate-400' },
];

export const PlayerProfileContent: React.FC<PlayerProfileContentProps> = ({
  player,
  ranks,
  packs,
  videos,
  posts,
  wikiArticles,
  onMemberUpdated,
  onPackDownloaded,
  onPackDeleted,
  onEditOwnProfile,
  onClose,
}) => {
  const { studioUser, permissions, authFetch, toggleFollowPlayer, recordPackDownload } = useAuth();
  const [uploadTab, setUploadTab] = useState<UploadFilter>('all');
  const [togglingFollow, setTogglingFollow] = useState(false);
  const [followError, setFollowError] = useState<string | null>(null);
  const [copiedDiscord, setCopiedDiscord] = useState(false);
  const [downloadingPackId, setDownloadingPackId] = useState<string | null>(null);
  const [confirmDeletePackId, setConfirmDeletePackId] = useState<string | null>(null);
  const [deletingPackId, setDeletingPackId] = useState<string | null>(null);

  const isOwn = studioUser?.id === player.id;
  const canDeleteAnyPack = Boolean(studioUser?.isOwner || permissions.isAdmin);
  const isPrivileged = Boolean(studioUser?.isOwner || permissions.isAdmin || permissions.canApprove);

  const followerIds = player.followerIds ?? [];
  const followingIds = player.followingIds ?? [];
  const isFollowing = Boolean(
    studioUser &&
      ((studioUser.followingIds ?? []).includes(player.id) || followerIds.includes(studioUser.id))
  );

  const playerPacks = useMemo(
    () =>
      packs.filter(
        (p) =>
          p.authorId === player.id &&
          (p.status === 'approved' || p.authorId === studioUser?.id || isPrivileged)
      ),
    [packs, player.id, studioUser?.id, isPrivileged]
  );

  const playerVideos = useMemo(
    () =>
      videos.filter(
        (v) =>
          v.authorId === player.id &&
          (v.status === 'approved' || v.authorId === studioUser?.id || isPrivileged)
      ),
    [videos, player.id, studioUser?.id, isPrivileged]
  );

  const playerPosts = useMemo(
    () => posts.filter((p) => p.authorId === player.id),
    [posts, player.id]
  );

  const playerWiki = useMemo(
    () =>
      wikiArticles.filter(
        (w) =>
          w.authorId === player.id &&
          (w.status === 'approved' || w.authorId === studioUser?.id || isPrivileged)
      ),
    [wikiArticles, player.id, studioUser?.id, isPrivileged]
  );

  const totalUploads =
    playerPacks.length + playerVideos.length + playerPosts.length + playerWiki.length;

  const connectedSocials = SOCIAL_META.filter((item) => {
    const val = player.socialLinks?.[item.key];
    return typeof val === 'string' && val.trim().length > 0;
  });

  const handleToggleFollow = async () => {
    if (!studioUser || isOwn || togglingFollow) return;
    setFollowError(null);
    setTogglingFollow(true);
    try {
      const res = await toggleFollowPlayer(player.id);
      onMemberUpdated(res.user);
      onMemberUpdated(res.targetUser);
    } catch (err) {
      setFollowError(err instanceof Error ? err.message : 'Could not update follow.');
    } finally {
      setTogglingFollow(false);
    }
  };

  const handleDownloadPack = async (pack: ResourcePack) => {
    if (pack.status !== 'approved') return;
    setDownloadingPackId(pack.id);
    try {
      const fileRes = await authFetch(`/api/packs/${pack.id}/file`);
      if (fileRes.ok) {
        const blob = await fileRes.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download =
          pack.fileName ||
          `${pack.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-zayro.txt`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      }

      const countRes = await authFetch(`/api/packs/${pack.id}/download`, { method: 'POST' });
      if (countRes.ok) {
        const data = (await countRes.json()) as { id: string; downloads: number };
        onPackDownloaded(data.id, data.downloads);
      }
      await recordPackDownload(pack.id);
    } finally {
      setDownloadingPackId(null);
    }
  };

  const handleDeletePack = async (packId: string) => {
    setDeletingPackId(packId);
    try {
      const res = await authFetch(`/api/packs/${encodeURIComponent(packId)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        onPackDeleted(packId);
        setConfirmDeletePackId(null);
      }
    } finally {
      setDeletingPackId(null);
    }
  };

  const handleCopyDiscord = async (handle: string) => {
    try {
      await navigator.clipboard.writeText(handle);
      setCopiedDiscord(true);
      window.setTimeout(() => setCopiedDiscord(false), 1800);
    } catch {
      // ignore clipboard error
    }
  };

  const level = Math.floor(player.xp / 100) + 1;
  const rankNames = player.rankIds
    .map((rid) => ranks.find((r) => r.id === rid)?.name)
    .filter(Boolean);

  return (
    <div className="space-y-6">
      {/* Top Player Identity Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden border border-slate-700 shrink-0 bg-slate-950">
              <SafeImage
                src={player.avatarUrl}
                alt={player.name}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg sm:text-xl font-bold text-slate-50 truncate">
                  {player.name}
                </h2>
                <AdminBadgeIcon
                  username={player.username}
                  member={player}
                  ranks={ranks}
                  showText
                />
              </div>

              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-400">
                <span className="font-mono text-slate-300">@{player.username}</span>
                {rankNames.length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-cyan-400 font-medium">{rankNames.join(' · ')}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>Joined {new Date(player.joinDate).toLocaleDateString()}</span>
              </div>

              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-2xl">
                <LinkifyText text={player.bio || 'Bloxd.io player at Zayro Studio.'} />
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-start">
            {isOwn ? (
              onEditOwnProfile && (
                <button
                  type="button"
                  onClick={onEditOwnProfile}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800 border border-slate-700 hover:bg-slate-700 text-xs font-semibold text-slate-100 transition-colors whitespace-nowrap"
                >
                  <Settings className="w-3.5 h-3.5 text-cyan-400" />
                  Edit Profile & Socials
                </button>
              )
            ) : (
              <button
                type="button"
                onClick={handleToggleFollow}
                disabled={togglingFollow}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-60 ${
                  isFollowing
                    ? 'bg-slate-800 border border-emerald-500/40 text-emerald-300 hover:border-rose-500/50 hover:text-rose-300'
                    : 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                }`}
              >
                {isFollowing ? (
                  <>
                    <UserCheck className="w-3.5 h-3.5" />
                    {togglingFollow ? 'Updating...' : 'Following'}
                  </>
                ) : (
                  <>
                    <UserPlus className="w-3.5 h-3.5" />
                    {togglingFollow ? 'Updating...' : 'Follow'}
                  </>
                )}
              </button>
            )}

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors"
                aria-label="Close player profile"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {followError && <p className="text-xs text-rose-400">{followError}</p>}

        {/* Key Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2 border-t border-slate-800/90">
          <div className="bg-slate-950/60 border border-slate-800 rounded-lg px-3 py-2.5">
            <div className="text-[11px] text-slate-400">Followers</div>
            <div className="text-base font-bold font-mono tabular-nums text-emerald-300 mt-0.5">
              {followerIds.length}
            </div>
          </div>
          <div className="bg-slate-950/60 border border-slate-800 rounded-lg px-3 py-2.5">
            <div className="text-[11px] text-slate-400">Following</div>
            <div className="text-base font-bold font-mono tabular-nums text-slate-100 mt-0.5">
              {followingIds.length}
            </div>
          </div>
          <div className="bg-slate-950/60 border border-slate-800 rounded-lg px-3 py-2.5">
            <div className="text-[11px] text-slate-400">Uploads</div>
            <div className="text-base font-bold font-mono tabular-nums text-cyan-300 mt-0.5">
              {totalUploads}
            </div>
          </div>
          <div className="bg-slate-950/60 border border-slate-800 rounded-lg px-3 py-2.5">
            <div className="text-[11px] text-slate-400">Level / XP</div>
            <div className="text-base font-bold font-mono tabular-nums text-slate-100 mt-0.5">
              Lv {level} · {player.xp}
            </div>
          </div>
          <div className="bg-slate-950/60 border border-slate-800 rounded-lg px-3 py-2.5 col-span-2 sm:col-span-1">
            <div className="text-[11px] text-slate-400 flex items-center gap-1">
              <Award className="w-3 h-3 text-amber-400" />
              Trophies
            </div>
            <div className="text-base font-bold font-mono tabular-nums text-amber-300 mt-0.5">
              {player.trophies.length}
            </div>
          </div>
        </div>

        {/* Connected Social Media */}
        <div className="pt-2 border-t border-slate-800/90 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5 text-cyan-400" />
              Connected Social Media
            </span>
            {isOwn && connectedSocials.length === 0 && onEditOwnProfile && (
              <button
                type="button"
                onClick={onEditOwnProfile}
                className="text-xs text-cyan-400 hover:text-cyan-300 font-medium"
              >
                + Connect Socials
              </button>
            )}
          </div>

          {connectedSocials.length === 0 ? (
            <p className="text-xs text-slate-500">
              No social media accounts connected yet.
            </p>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {connectedSocials.map((item) => {
                const rawVal = player.socialLinks![item.key]!.trim();
                const isUrl = /^https?:\/\//i.test(rawVal);

                if (item.key === 'discord' && !isUrl) {
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handleCopyDiscord(rawVal)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-950 border text-xs font-medium transition-colors whitespace-nowrap ${item.accentClass}`}
                      title="Click to copy Discord username"
                    >
                      {copiedDiscord ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>Discord: {copiedDiscord ? 'Copied' : rawVal}</span>
                    </button>
                  );
                }

                return (
                  <a
                    key={item.key}
                    href={rawVal}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-950 border text-xs font-medium transition-colors whitespace-nowrap ${item.accentClass}`}
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>{item.label}</span>
                    <ExternalLink className="w-3 h-3 opacity-75" />
                  </a>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* All Uploads Section */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
            <Users className="w-4 h-4 text-cyan-400" />
            All Uploads by {player.name} ({totalUploads})
          </h3>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg self-start">
            {(
              [
                { id: 'all', label: `All (${totalUploads})` },
                { id: 'packs', label: `Packs (${playerPacks.length})` },
                { id: 'videos', label: `Videos (${playerVideos.length})` },
                { id: 'posts', label: `Posts (${playerPosts.length})` },
                { id: 'wiki', label: `Wiki (${playerWiki.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setUploadTab(tab.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  uploadTab === tab.id
                    ? 'bg-cyan-500 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {totalUploads === 0 ? (
          <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-10 text-center space-y-1.5">
            <p className="text-sm font-medium text-slate-200">No uploads from this player yet.</p>
            <p className="text-xs text-slate-400">
              Uploaded Packs, YouTube Videos, Posts, and Wiki Guides will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Packs */}
            {(uploadTab === 'all' || uploadTab === 'packs') && playerPacks.length > 0 && (
              <div className="space-y-3">
                <div className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5 text-cyan-400" />
                  Mods, Schematics & Texture Packs ({playerPacks.length})
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {playerPacks.map((pack) => {
                    const isPending = pack.status !== 'approved';
                    const confirmingDelete = confirmDeletePackId === pack.id;
                    return (
                      <div
                        key={pack.id}
                        className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden flex flex-col justify-between"
                      >
                        <div className="p-4 flex items-start gap-3.5">
                          <div className="w-20 h-16 rounded-lg overflow-hidden border border-slate-800 shrink-0 bg-slate-950">
                            <SafeImage
                              src={pack.thumbnailUrl}
                              alt={pack.title}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                              <span className="text-cyan-400 font-medium">{pack.type}</span>
                              <span>·</span>
                              <span className="font-mono tabular-nums">{pack.downloads} downloads</span>
                              {isPending && (
                                <>
                                  <span>·</span>
                                  <span className="text-amber-400 capitalize">{pack.status}</span>
                                </>
                              )}
                            </div>
                            <h4 className="text-sm font-semibold text-slate-100 truncate">
                              {pack.title}
                            </h4>
                            <p className="text-xs text-slate-400 line-clamp-2">
                              <LinkifyText text={pack.description} />
                            </p>
                          </div>
                        </div>

                        <div className="px-4 py-2.5 border-t border-slate-800/80 flex items-center justify-between gap-2 bg-slate-950/40">
                          <button
                            type="button"
                            onClick={() => handleDownloadPack(pack)}
                            disabled={isPending || downloadingPackId === pack.id}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-xs hover:bg-cyan-400 disabled:opacity-50 whitespace-nowrap"
                          >
                            <Download className="w-3.5 h-3.5" />
                            {isPending
                              ? 'Pending'
                              : downloadingPackId === pack.id
                                ? 'Downloading...'
                                : 'Download'}
                          </button>

                          {canDeleteAnyPack && (
                            confirmingDelete ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={deletingPackId === pack.id}
                                  onClick={() => handleDeletePack(pack.id)}
                                  className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold whitespace-nowrap disabled:opacity-50"
                                >
                                  {deletingPackId === pack.id ? 'Deleting...' : 'Confirm'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeletePackId(null)}
                                  className="px-2 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs hover:bg-slate-700"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeletePackId(pack.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-rose-300 hover:border-rose-500/50 text-xs font-medium whitespace-nowrap"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Delete
                              </button>
                            )
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Videos */}
            {(uploadTab === 'all' || uploadTab === 'videos') && playerVideos.length > 0 && (
              <div className="space-y-3">
                <div className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <Youtube className="w-3.5 h-3.5 text-rose-400" />
                  YouTube Videos ({playerVideos.length})
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {playerVideos.map((vid) => (
                    <div
                      key={vid.id}
                      className="bg-slate-900 border border-slate-800 rounded-xl p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-24 aspect-video rounded-lg overflow-hidden border border-slate-800 shrink-0 bg-slate-950">
                          <SafeImage
                            src={vid.thumbnailUrl}
                            alt={vid.title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 space-y-1">
                          <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                            <span className="text-cyan-400 font-medium">{vid.category}</span>
                            <span>·</span>
                            <span className="font-mono">{vid.duration}</span>
                            {vid.status !== 'approved' && (
                              <>
                                <span>·</span>
                                <span className="text-amber-400 capitalize">{vid.status}</span>
                              </>
                            )}
                          </div>
                          <div className="text-sm font-semibold text-slate-100 truncate">
                            {vid.title}
                          </div>
                        </div>
                      </div>

                      <a
                        href={vid.youtubeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-medium text-cyan-300 hover:bg-slate-700 whitespace-nowrap shrink-0"
                      >
                        Watch
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Community Posts */}
            {(uploadTab === 'all' || uploadTab === 'posts') && playerPosts.length > 0 && (
              <div className="space-y-3">
                <div className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-emerald-400" />
                  Community Posts ({playerPosts.length})
                </div>
                <div className="space-y-3">
                  {playerPosts.map((post) => (
                    <div
                      key={post.id}
                      className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2.5"
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span>{new Date(post.createdAt).toLocaleString()}</span>
                        <span className="font-mono tabular-nums">{post.likes.length} likes</span>
                      </div>
                      {post.text && (
                        <p className="text-xs sm:text-sm text-slate-200 leading-relaxed whitespace-pre-wrap">
                          <LinkifyText text={post.text} />
                        </p>
                      )}
                      {post.imageUrl && (
                        <div className="max-w-xs rounded-lg overflow-hidden border border-slate-800">
                          <SafeImage
                            src={post.imageUrl}
                            alt="Post upload"
                            className="w-full max-h-44 object-cover"
                          />
                        </div>
                      )}
                      {post.videoUrl && (
                        <div className="max-w-md rounded-lg overflow-hidden border border-slate-800 bg-black">
                          <video
                            src={post.videoUrl}
                            controls
                            playsInline
                            preload="metadata"
                            className="w-full max-h-56 object-contain"
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Wiki Articles */}
            {(uploadTab === 'all' || uploadTab === 'wiki') && playerWiki.length > 0 && (
              <div className="space-y-3">
                <div className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-amber-400" />
                  Wiki Guides ({playerWiki.length})
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {playerWiki.map((article) => (
                    <div
                      key={article.id}
                      className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span className="text-cyan-400 font-medium">{article.category}</span>
                        <span>{new Date(article.createdAt).toLocaleDateString()}</span>
                      </div>
                      <h4 className="text-sm font-semibold text-slate-100">{article.title}</h4>
                      <p className="text-xs text-slate-400 line-clamp-2">
                        <LinkifyText text={article.summary} />
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

interface PlayerProfileModalProps {
  player: StudioUserPublic | null;
  ranks: RankDefinition[];
  packs: ResourcePack[];
  videos: StudioVideo[];
  posts: CommunityPost[];
  wikiArticles: WikiArticle[];
  onClose: () => void;
  onMemberUpdated: (member: StudioUserPublic) => void;
  onPackDownloaded: (packId: string, downloads: number) => void;
  onPackDeleted: (packId: string) => void;
  onEditOwnProfile: () => void;
}

export const PlayerProfileModal: React.FC<PlayerProfileModalProps> = ({
  player,
  ranks,
  packs,
  videos,
  posts,
  wikiArticles,
  onClose,
  onMemberUpdated,
  onPackDownloaded,
  onPackDeleted,
  onEditOwnProfile,
}) => {
  if (!player) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto bg-slate-950 border border-slate-800 rounded-xl shadow-2xl p-4 sm:p-6">
        <PlayerProfileContent
          player={player}
          ranks={ranks}
          packs={packs}
          videos={videos}
          posts={posts}
          wikiArticles={wikiArticles}
          onMemberUpdated={onMemberUpdated}
          onPackDownloaded={onPackDownloaded}
          onPackDeleted={onPackDeleted}
          onEditOwnProfile={() => {
            onClose();
            onEditOwnProfile();
          }}
          onClose={onClose}
        />
      </div>
    </div>
  );
};
