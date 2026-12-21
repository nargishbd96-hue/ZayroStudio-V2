import React from 'react';
import { Crown, ShieldCheck } from 'lucide-react';
import { RankDefinition, StudioUserPublic } from '../types';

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

  if (!role && !isYouTuber) return null;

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
    </span>
  );
};
