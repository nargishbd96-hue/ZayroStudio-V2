import React from 'react';
import { Crown, ShieldCheck } from 'lucide-react';
import { RankDefinition, StudioUserPublic } from '../types';
import { SafeImage } from './SafeImage';

export function isZayroUsername(username?: string | null): boolean {
  return typeof username === 'string' && username.trim().toLowerCase() === 'zayrobangladeshyt';
}

export function getMemberAdminRole(
  username?: string | null,
  member?: StudioUserPublic | null,
  ranks?: RankDefinition[]
): 'owner' | 'admin' | null {
  if (member?.isOwner || isZayroUsername(username) || isZayroUsername(member?.username)) {
    return 'owner';
  }
  if (member && ranks) {
    const hasAdminRank = member.rankIds.some(
      (rid) => ranks.find((r) => r.id === rid)?.permissions.isAdmin
    );
    if (hasAdminRank) return 'admin';
  }
  return null;
}

export function hasYouTuberRank(
  member?: StudioUserPublic | null,
  ranks?: RankDefinition[]
): boolean {
  if (!member || !Array.isArray(member.rankIds)) return false;
  if (member.rankIds.includes('rank-youtuber')) return true;
  if (ranks) {
    return member.rankIds.some(
      (rid) => ranks.find((r) => r.id === rid)?.name.trim().toLowerCase() === 'youtuber'
    );
  }
  return false;
}

export function hasTextureGenRank(
  member?: StudioUserPublic | null,
  ranks?: RankDefinition[]
): boolean {
  if (!member || !Array.isArray(member.rankIds)) return false;
  if (member.rankIds.includes('rank-texture-gen')) return true;
  if (ranks) {
    return member.rankIds.some((rid) => {
      const n = ranks.find((r) => r.id === rid)?.name.trim().toLowerCase() || '';
      return n === 'texture generator' || n === 'texture gen';
    });
  }
  return false;
}

export function canAccessTextureGenerator(
  member?: StudioUserPublic | null,
  ranks?: RankDefinition[]
): boolean {
  if (!member) return false;
  const adminRole = getMemberAdminRole(member.username, member, ranks);
  if (adminRole === 'owner' || adminRole === 'admin') return true;
  if (hasYouTuberRank(member, ranks)) return true;
  if (hasTextureGenRank(member, ranks)) return true;
  return false;
}

const RANK_TEXT_CLASS: Record<RankDefinition['color'], string> = {
  cyan: 'text-cyan-300',
  violet: 'text-violet-300',
  amber: 'text-amber-300',
  emerald: 'text-emerald-300',
  rose: 'text-rose-300',
};

export const YouTubeRankLogo: React.FC<{ className?: string; showLabel?: boolean }> = ({
  className = '',
  showLabel = false,
}) => (
  <span
    title="YouTuber Rank · 500+ Subs & 2K+ Views Video"
    aria-label="YouTuber Rank"
    className={`inline-flex items-center gap-1 shrink-0 ${className}`}
  >
    <svg
      viewBox="0 0 24 17"
      className="w-4 h-3 shrink-0"
      aria-hidden="true"
    >
      <path
        fill="#FF0000"
        d="M23.5 2.66A3.01 3.01 0 0 0 21.38.53C19.51 0 12 0 12 0S4.49 0 2.62.53A3.01 3.01 0 0 0 .5 2.66C0 4.54 0 8.5 0 8.5s0 3.96.5 5.84a3.01 3.01 0 0 0 2.12 2.13C4.49 17 12 17 12 17s7.51 0 9.38-.53a3.01 3.01 0 0 0 2.12-2.13c.5-1.88.5-5.84.5-5.84s0-3.96-.5-5.84Z"
      />
      <path fill="#FFFFFF" d="M9.6 12.14 15.85 8.5 9.6 4.86v7.28Z" />
    </svg>
    {showLabel && (
      <span className="text-[11px] font-semibold tracking-tight text-red-400">YouTuber</span>
    )}
  </span>
);

export const TextureGenRankLogo: React.FC<{ className?: string; showLabel?: boolean }> = ({
  className = '',
  showLabel = false,
}) => (
  <span
    title="Texture Generator Rank · Gifted 1,000+ Bloxd Gems to ZayroBangladeshYT"
    aria-label="Texture Generator Rank"
    className={`inline-flex items-center gap-1 shrink-0 ${className}`}
  >
    <svg viewBox="0 0 18 18" className="w-3.5 h-3.5 shrink-0" aria-hidden="true">
      <rect x="1.5" y="1.5" width="15" height="15" rx="3" fill="#059669" />
      <rect x="4" y="4" width="4.5" height="4.5" fill="#6ee7b7" />
      <rect x="9.5" y="4" width="4.5" height="4.5" fill="#10b981" />
      <rect x="4" y="9.5" width="4.5" height="4.5" fill="#34d399" />
      <rect x="9.5" y="9.5" width="4.5" height="4.5" fill="#a7f3d0" />
    </svg>
    {showLabel && (
      <span className="text-[11px] font-semibold tracking-tight text-emerald-400">
        Texture Gen
      </span>
    )}
  </span>
);

interface AdminBadgeIconProps {
  username?: string | null;
  member?: StudioUserPublic | null;
  ranks?: RankDefinition[];
  isOwner?: boolean;
  isAdmin?: boolean;
  showText?: boolean;
  className?: string;
}

export const AdminBadgeIcon: React.FC<AdminBadgeIconProps> = ({
  username,
  member,
  ranks,
  isOwner,
  isAdmin,
  showText = false,
  className = '',
}) => {
  const detected = getMemberAdminRole(username, member, ranks);
  const role: 'owner' | 'admin' | null =
    isOwner || detected === 'owner' ? 'owner' : isAdmin || detected === 'admin' ? 'admin' : null;
  const isYouTuber = hasYouTuberRank(member, ranks);
  const isTextureGen = hasTextureGenRank(member, ranks);

  const customIconRanks =
    member && ranks
      ? member.rankIds
          .map((rid) => ranks.find((r) => r.id === rid))
          .filter(
            (rk): rk is RankDefinition =>
              Boolean(
                rk &&
                  rk.iconUrl &&
                  rk.id !== 'rank-youtuber' &&
                  rk.id !== 'rank-texture-gen'
              )
          )
      : [];

  if (!role && !isYouTuber && !isTextureGen && customIconRanks.length === 0) return null;

  return (
    <span className={`inline-flex items-center gap-1.5 shrink-0 ${className}`}>
      {role === 'owner' && (
        <span
          title="ZayroBangladeshYT · Studio Admin"
          aria-label="Studio Admin"
          className="inline-flex items-center gap-1 text-amber-400 shrink-0"
        >
          <Crown className="w-3.5 h-3.5 fill-amber-400/25 shrink-0" />
          {showText && <span className="text-[11px] font-semibold tracking-tight">Admin</span>}
        </span>
      )}
      {role === 'admin' && (
        <span
          title="Studio Admin"
          aria-label="Studio Admin"
          className="inline-flex items-center gap-1 text-rose-400 shrink-0"
        >
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          {showText && <span className="text-[11px] font-semibold tracking-tight">Admin</span>}
        </span>
      )}
      {isYouTuber && <YouTubeRankLogo showLabel={showText} />}
      {isTextureGen && <TextureGenRankLogo showLabel={showText} />}
      {customIconRanks.map((rk) => (
        <span
          key={rk.id}
          title={`${rk.name} Rank`}
          aria-label={`${rk.name} Rank`}
          className="inline-flex items-center gap-1 shrink-0"
        >
          <SafeImage
            src={rk.iconUrl!}
            alt={rk.name}
            className="w-4 h-4 rounded object-cover border border-slate-700/80 shrink-0"
          />
          {showText && (
            <span className={`text-[11px] font-semibold tracking-tight ${RANK_TEXT_CLASS[rk.color]}`}>
              {rk.name}
            </span>
          )}
        </span>
      ))}
    </span>
  );
};
