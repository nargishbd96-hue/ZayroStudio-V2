import React, { useEffect, useState } from 'react';
import {
  Award,
  Camera,
  Cloud,
  ExternalLink,
  Link2,
  Lock,
  LogOut,
  Save,
  ShieldCheck,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { fileToCompressedJpegBase64 } from '../lib/imageResize';
import { SocialLinks, STUDIO_TROPHIES } from '../types';
import { SafeImage } from './SafeImage';
import { AdminBadgeIcon } from './AdminBadgeIcon';

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
  onOpenPublicProfile?: (userId: string) => void;
}

function getRankTitle(xp: number): string {
  if (xp >= 500) return 'Obsidian Legend';
  if (xp >= 250) return 'BedWars Tactician';
  if (xp >= 120) return 'Voxel Explorer';
  return 'Studio Rookie';
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  open,
  onClose,
  onOpenPublicProfile,
}) => {
  const {
    studioUser,
    ranks,
    permissions,
    firebaseUser,
    logoutStudio,
    updateStudioProfile,
    linkFirebaseGoogle,
    unlinkFirebaseGoogle,
  } = useAuth();

  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [avatarBase64, setAvatarBase64] = useState<string>('');
  const [socialLinks, setSocialLinks] = useState<SocialLinks>({});
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (studioUser) {
      setName(studioUser.name);
      setBio(studioUser.bio);
      setAvatarBase64('');
      setSocialLinks(studioUser.socialLinks ?? {});
    }
  }, [studioUser, open]);

  if (!open || !studioUser) return null;

  const handleAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const compressed = await fileToCompressedJpegBase64(file, 256, 0.85);
      setAvatarBase64(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid profile picture.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    setError(null);
    try {
      await updateStudioProfile(name, bio, avatarBase64 || undefined, undefined, socialLinks);
      setAvatarBase64('');
      setNotice('Profile saved.');
      window.setTimeout(() => setNotice(null), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  const userRankNames = studioUser.rankIds
    .map((id) => ranks.find((r) => r.id === id)?.name)
    .filter(Boolean);

  const unlockedSet = new Set(studioUser.trophies);
  const level = Math.floor(studioUser.xp / 100) + 1;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-slate-900 border border-slate-800 rounded-xl shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 sticky top-0 bg-slate-900/95 backdrop-blur-sm z-10">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-lg overflow-hidden border border-slate-700 shrink-0">
              <SafeImage
                src={avatarBase64 || studioUser.avatarUrl}
                alt={studioUser.name}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <h2 className="text-base font-semibold text-slate-100 truncate">
                  {studioUser.name}
                </h2>
                <AdminBadgeIcon
                  username={studioUser.username}
                  member={studioUser}
                  ranks={ranks}
                  isOwner={studioUser.isOwner}
                  isAdmin={permissions.isAdmin}
                  showText
                />
              </div>
              <p className="text-xs text-slate-400 truncate">
                @{studioUser.username} · {userRankNames.join(', ') || 'Member'} · {getRankTitle(studioUser.xp)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={async () => {
                await logoutStudio();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 text-xs font-medium text-slate-300 hover:text-rose-300 hover:border-rose-500/40 transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              Log Out
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors"
              aria-label="Close profile modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Stats Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
            <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-3">
              <div className="text-xs text-slate-400">Followers</div>
              <div className="text-lg font-bold font-mono tabular-nums text-emerald-300 mt-0.5">
                {studioUser.followerIds?.length ?? 0}
              </div>
            </div>
            <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-3">
              <div className="text-xs text-slate-400">Following</div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-100 mt-0.5">
                {studioUser.followingIds?.length ?? 0}
              </div>
            </div>
            <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-3">
              <div className="text-xs text-slate-400">Level</div>
              <div className="text-lg font-bold font-mono tabular-nums text-cyan-300 mt-0.5">{level}</div>
            </div>
            <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-3">
              <div className="text-xs text-slate-400">Total XP</div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-100 mt-0.5">{studioUser.xp}</div>
            </div>
            <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-3">
              <div className="text-xs text-slate-400">Trophies</div>
              <div className="text-lg font-bold font-mono tabular-nums text-amber-400 mt-0.5">
                {unlockedSet.size}/{STUDIO_TROPHIES.length}
              </div>
            </div>
            <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-3">
              <div className="text-xs text-slate-400">Downloads</div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-100 mt-0.5">
                {studioUser.downloadsCount}
              </div>
            </div>
            <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-3 col-span-2 sm:col-span-3 flex items-center justify-between">
              <span className="text-xs text-slate-400">Best Voxel Dash</span>
              <span className="text-base font-bold font-mono tabular-nums text-violet-300">
                {studioUser.bestMiniGameScore}
              </span>
            </div>
            <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-3 col-span-2 sm:col-span-3 flex items-center justify-between">
              <span className="text-xs text-slate-400">Best Bloxd Melon Slices</span>
              <span className="text-base font-bold font-mono tabular-nums text-emerald-300">
                {studioUser.bestMelonScore ?? 0}
              </span>
            </div>
          </div>

          {onOpenPublicProfile && (
            <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-slate-950/60 border border-slate-800">
              <div className="flex items-center gap-2.5 text-xs text-slate-300">
                <Users className="w-4 h-4 text-cyan-400 shrink-0" />
                <span>View all your uploaded packs, videos, posts, wiki guides & public card</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenPublicProfile(studioUser.id);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-medium text-cyan-300 hover:bg-slate-700 whitespace-nowrap shrink-0"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                My Uploads & Public Profile
              </button>
            </div>
          )}

          {/* Edit Identity, Avatar & Bio */}
          <form onSubmit={handleSave} className="space-y-4 bg-slate-950/50 border border-slate-800 rounded-xl p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-cyan-400" />
                Profile Picture, Name & Bio
              </h3>
              <span className="text-xs font-mono tabular-nums text-slate-500">{bio.length}/280</span>
            </div>

            <div className="flex items-center justify-between gap-4 p-3 rounded-lg bg-slate-900 border border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-lg overflow-hidden border border-slate-700 shrink-0">
                  <SafeImage
                    src={avatarBase64 || studioUser.avatarUrl}
                    alt="Profile picture"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div>
                  <div className="text-xs font-medium text-slate-200">Change Profile Picture</div>
                  <div className="text-[11px] text-slate-500">JPG, PNG, or WebP</div>
                </div>
              </div>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 hover:bg-slate-700 cursor-pointer whitespace-nowrap">
                <Camera className="w-3.5 h-3.5" />
                Upload Photo
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleAvatarFile} className="sr-only" />
              </label>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Display Name</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={40}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Player Bio</label>
              <textarea
                rows={3}
                maxLength={280}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Share your Bloxd.io main mode or setup..."
                className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500 resize-none"
              />
            </div>

            <div className="pt-2 border-t border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5 text-cyan-400" />
                  Connect Social Media
                </span>
                <span className="text-[11px] text-slate-500">Shown on your public player profile</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">YouTube Channel URL</label>
                  <input
                    type="url"
                    value={socialLinks.youtube ?? ''}
                    onChange={(e) => setSocialLinks((s) => ({ ...s, youtube: e.target.value }))}
                    placeholder="https://youtube.com/@yourchannel"
                    className="w-full px-3 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Discord Username or Invite</label>
                  <input
                    type="text"
                    maxLength={120}
                    value={socialLinks.discord ?? ''}
                    onChange={(e) => setSocialLinks((s) => ({ ...s, discord: e.target.value }))}
                    placeholder="username or https://discord.gg/..."
                    className="w-full px-3 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Twitch URL</label>
                  <input
                    type="url"
                    value={socialLinks.twitch ?? ''}
                    onChange={(e) => setSocialLinks((s) => ({ ...s, twitch: e.target.value }))}
                    placeholder="https://twitch.tv/yourname"
                    className="w-full px-3 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Instagram URL</label>
                  <input
                    type="url"
                    value={socialLinks.instagram ?? ''}
                    onChange={(e) => setSocialLinks((s) => ({ ...s, instagram: e.target.value }))}
                    placeholder="https://instagram.com/yourname"
                    className="w-full px-3 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">TikTok URL</label>
                  <input
                    type="url"
                    value={socialLinks.tiktok ?? ''}
                    onChange={(e) => setSocialLinks((s) => ({ ...s, tiktok: e.target.value }))}
                    placeholder="https://tiktok.com/@yourname"
                    className="w-full px-3 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">X / Twitter URL</label>
                  <input
                    type="url"
                    value={socialLinks.x ?? ''}
                    onChange={(e) => setSocialLinks((s) => ({ ...s, x: e.target.value }))}
                    placeholder="https://x.com/yourhandle"
                    className="w-full px-3 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>
            </div>

            {error && <p className="text-xs text-rose-400">{error}</p>}

            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-emerald-400">{notice ?? ''}</span>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-xs hover:bg-cyan-400 disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Saving...' : 'Save Profile'}
              </button>
            </div>
          </form>

          {/* Optional Firebase Cloud Profile Memory Sync */}
          <div className="p-4 rounded-xl bg-slate-950/50 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <Cloud className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
              <div>
                <div className="text-xs font-semibold text-slate-100">
                  Firebase Cloud Profile Memory
                </div>
                <div className="text-xs text-slate-400 mt-0.5">
                  {firebaseUser
                    ? `Synced to Firestore (${firebaseUser.email})`
                    : 'Link Google to mirror your bio, trophies, and stats to Firestore.'}
                </div>
              </div>
            </div>
            {firebaseUser ? (
              <button
                type="button"
                onClick={unlinkFirebaseGoogle}
                className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-medium text-slate-300 hover:text-slate-100 whitespace-nowrap shrink-0"
              >
                Disconnect Cloud
              </button>
            ) : (
              <button
                type="button"
                onClick={linkFirebaseGoogle}
                className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-medium text-cyan-300 hover:bg-slate-700 whitespace-nowrap shrink-0"
              >
                Link Google Backup
              </button>
            )}
          </div>

          {/* Trophies */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-400" />
                Studio Trophies
              </h3>
              <span className="text-xs text-slate-400">
                Saved Videos: <span className="font-mono tabular-nums text-slate-200">{studioUser.savedVideoIds.length}</span>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {STUDIO_TROPHIES.map((trophy) => {
                const unlocked = unlockedSet.has(trophy.id);
                return (
                  <div
                    key={trophy.id}
                    className={`p-3.5 rounded-lg border transition-colors ${
                      unlocked
                        ? 'bg-slate-950/90 border-amber-500/40'
                        : 'bg-slate-950/30 border-slate-800/80 opacity-60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            unlocked ? 'bg-amber-500/15 text-amber-400' : 'bg-slate-800 text-slate-500'
                          }`}
                        >
                          {unlocked ? <Award className="w-4 h-4" /> : <Lock className="w-3.5 h-3.5" />}
                        </div>
                        <div>
                          <div className="text-sm font-medium text-slate-100">{trophy.title}</div>
                          <div className="text-xs text-slate-400 mt-0.5">{trophy.description}</div>
                        </div>
                      </div>
                      <span className="text-xs font-mono tabular-nums text-cyan-300 shrink-0">
                        +{trophy.xpReward} XP
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
