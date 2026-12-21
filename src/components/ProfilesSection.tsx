import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Link2,
  Package,
  Search,
  Settings,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  CommunityPost,
  RankDefinition,
  ResourcePack,
  StudioUserPublic,
  StudioVideo,
  WikiArticle,
} from '../types';
import { useAuth } from '../context/AuthContext';
import { SafeImage } from './SafeImage';
import { AdminBadgeIcon } from './AdminBadgeIcon';
import { PlayerProfileContent } from './PlayerProfileModal';
import { LinkifyText } from './LinkifyText';

interface ProfilesSectionProps {
  members: StudioUserPublic[];
  ranks: RankDefinition[];
  packs: ResourcePack[];
  videos: StudioVideo[];
  posts: CommunityPost[];
  wikiArticles: WikiArticle[];
  onMemberUpdated: (member: StudioUserPublic) => void;
  onPackDownloaded: (packId: string, downloads: number) => void;
  onPackDeleted: (packId: string) => void;
  onEditOwnProfile: () => void;
}

export const ProfilesSection: React.FC<ProfilesSectionProps> = ({
  members,
  ranks,
  packs,
  videos,
  posts,
  wikiArticles,
  onMemberUpdated,
  onPackDownloaded,
  onPackDeleted,
  onEditOwnProfile,
}) => {
  const { studioUser, permissions, toggleFollowPlayer } = useAuth();
  const [query, setQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'following'>('all');
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [busyFollowId, setBusyFollowId] = useState<string | null>(null);

  if (!studioUser) return null;

  const isPrivileged = Boolean(studioUser.isOwner || permissions.isAdmin || permissions.canApprove);
  const myFollowingSet = new Set(studioUser.followingIds ?? []);

  const uploadCountsByUser = useMemo(() => {
    const map = new Map<string, number>();
    const bump = (uid: string) => map.set(uid, (map.get(uid) ?? 0) + 1);

    for (const p of packs) {
      if (p.status === 'approved' || p.authorId === studioUser.id || isPrivileged) {
        bump(p.authorId);
      }
    }
    for (const v of videos) {
      if (v.status === 'approved' || v.authorId === studioUser.id || isPrivileged) {
        bump(v.authorId);
      }
    }
    for (const post of posts) bump(post.authorId);
    for (const w of wikiArticles) {
      if (w.status === 'approved' || w.authorId === studioUser.id || isPrivileged) {
        bump(w.authorId);
      }
    }
    return map;
  }, [packs, videos, posts, wikiArticles, studioUser.id, isPrivileged]);

  const filteredMembers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return members
      .filter((m) => {
        if (filterMode === 'following' && !myFollowingSet.has(m.id)) return false;
        if (!q) return true;
        return (
          m.name.toLowerCase().includes(q) ||
          m.username.toLowerCase().includes(q) ||
          m.bio.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.id === studioUser.id) return -1;
        if (b.id === studioUser.id) return 1;
        return (b.followerIds?.length ?? 0) - (a.followerIds?.length ?? 0) || b.xp - a.xp;
      });
  }, [members, query, filterMode, studioUser.id, myFollowingSet]);

  const selectedPlayer = selectedUserId
    ? members.find((m) => m.id === selectedUserId) ?? null
    : null;

  const handleQuickFollow = async (targetId: string) => {
    if (busyFollowId || targetId === studioUser.id) return;
    setBusyFollowId(targetId);
    try {
      const res = await toggleFollowPlayer(targetId);
      onMemberUpdated(res.user);
      onMemberUpdated(res.targetUser);
    } finally {
      setBusyFollowId(null);
    }
  };

  if (selectedPlayer) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => setSelectedUserId(null)}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 text-xs font-medium text-slate-200 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to All Player Profiles
        </button>

        <PlayerProfileContent
          player={selectedPlayer}
          ranks={ranks}
          packs={packs}
          videos={videos}
          posts={posts}
          wikiArticles={wikiArticles}
          onMemberUpdated={onMemberUpdated}
          onPackDownloaded={onPackDownloaded}
          onPackDeleted={onPackDeleted}
          onEditOwnProfile={onEditOwnProfile}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-50 flex items-center gap-2">
            <Users className="w-5 h-5 text-cyan-400" />
            Player Profiles
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Explore players, follow creators, connect social media, and view every member’s uploads
          </p>
        </div>

        <button
          type="button"
          onClick={onEditOwnProfile}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-xs sm:text-sm hover:bg-cyan-400 transition-colors whitespace-nowrap shrink-0"
        >
          <Settings className="w-4 h-4" />
          My Profile & Socials
        </button>
      </div>

      {/* Filter & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              filterMode === 'all'
                ? 'bg-cyan-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            All Players ({members.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('following')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              filterMode === 'following'
                ? 'bg-cyan-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            Following ({myFollowingSet.size})
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search player name or @username..."
            className="w-full pl-9 pr-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
          />
        </div>
      </div>

      {/* Players Grid */}
      {filteredMembers.length === 0 ? (
        <div className="border border-slate-800 bg-slate-900/50 rounded-xl p-10 text-center space-y-2">
          <p className="text-sm font-medium text-slate-200">
            {filterMode === 'following'
              ? 'You are not following any players yet.'
              : 'No players matched your search.'}
          </p>
          <p className="text-xs text-slate-400">
            Click Follow on any player card to keep track of their packs, videos, and posts.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredMembers.map((member) => {
            const isOwn = member.id === studioUser.id;
            const isFollowing = myFollowingSet.has(member.id);
            const followersCount = member.followerIds?.length ?? 0;
            const totalUploads = uploadCountsByUser.get(member.id) ?? 0;
            const socialCount = Object.values(member.socialLinks ?? {}).filter(
              (v) => typeof v === 'string' && v.trim().length > 0
            ).length;

            return (
              <article
                key={member.id}
                className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-slate-700 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedUserId(member.id)}
                      className="flex items-center gap-3 min-w-0 text-left group"
                    >
                      <div className="w-12 h-12 rounded-xl overflow-hidden border border-slate-700 shrink-0 bg-slate-950">
                        <SafeImage
                          src={member.avatarUrl}
                          alt={member.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-sm font-bold text-slate-100 truncate group-hover:text-cyan-300 transition-colors">
                            {member.name}
                          </span>
                          <AdminBadgeIcon
                            username={member.username}
                            member={member}
                            ranks={ranks}
                          />
                        </div>
                        <div className="text-xs text-slate-400 font-mono truncate">
                          @{member.username}
                        </div>
                      </div>
                    </button>

                    {!isOwn && (
                      <button
                        type="button"
                        onClick={() => handleQuickFollow(member.id)}
                        disabled={busyFollowId === member.id}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 ${
                          isFollowing
                            ? 'bg-slate-800 border border-emerald-500/40 text-emerald-300 hover:border-rose-500/50 hover:text-rose-300'
                            : 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                        }`}
                      >
                        {isFollowing ? (
                          <>
                            <UserCheck className="w-3.5 h-3.5" />
                            Following
                          </>
                        ) : (
                          <>
                            <UserPlus className="w-3.5 h-3.5" />
                            Follow
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                    <LinkifyText text={member.bio || 'Bloxd.io player at Zayro Studio.'} />
                  </p>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300 pt-1">
                    <span className="font-mono tabular-nums">
                      <span className="text-emerald-300 font-semibold">{followersCount}</span>{' '}
                      <span className="text-slate-400">followers</span>
                    </span>
                    <span aria-hidden="true" className="text-slate-700">·</span>
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                      <Package className="w-3.5 h-3.5 text-cyan-400" />
                      <span>{totalUploads} uploads</span>
                    </span>
                    {socialCount > 0 && (
                      <>
                        <span aria-hidden="true" className="text-slate-700">·</span>
                        <span className="inline-flex items-center gap-1 text-slate-400">
                          <Link2 className="w-3.5 h-3.5 text-cyan-400" />
                          {socialCount} socials
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedUserId(member.id)}
                  className="w-full py-2 px-3 rounded-lg bg-slate-950 border border-slate-800 hover:border-cyan-500/50 text-xs font-semibold text-cyan-300 transition-colors"
                >
                  View Profile & All Uploads
                </button>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
