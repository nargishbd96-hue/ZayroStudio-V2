import React, { useEffect, useState } from 'react';
import { Clapperboard, Clock, Heart, Image as ImageIcon, Send, Trash2, X } from 'lucide-react';
import { CommunityPost, RankDefinition, StudioUserPublic } from '../types';
import { useAuth } from '../context/AuthContext';
import { fileToCompressedJpegBase64 } from '../lib/imageResize';
import { SafeImage } from './SafeImage';
import { AdminBadgeIcon } from './AdminBadgeIcon';
import { LinkifyText } from './LinkifyText';

interface PostsSectionProps {
  posts: CommunityPost[];
  members: StudioUserPublic[];
  ranks: RankDefinition[];
  onPostCreated: (post: CommunityPost, lastPostAt: string) => void;
  onPostUpdated: (post: CommunityPost) => void;
  onPostDeleted: (postId: string) => void;
  onOpenPlayerProfile?: (userId: string) => void;
  onOpenRecorder?: () => void;
}

const TEN_MINUTES_MS = 10 * 60 * 1000;

function formatCooldown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const PostsSection: React.FC<PostsSectionProps> = ({
  posts,
  members,
  ranks,
  onPostCreated,
  onPostUpdated,
  onPostDeleted,
  onOpenPlayerProfile,
  onOpenRecorder,
}) => {
  const { studioUser, permissions, authFetch, recordCreatorContribution } = useAuth();
  const [text, setText] = useState('');
  const [imageBase64, setImageBase64] = useState('');
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  if (!studioUser) return null;

  const canPublishAnnouncement =
    Boolean(studioUser.isOwner) || studioUser.username.toLowerCase() === 'zayrobangladeshyt';
  const bypassCooldown = canPublishAnnouncement || permissions.isAdmin;
  const lastPostMs = studioUser.lastPostAt ? new Date(studioUser.lastPostAt).getTime() : 0;
  const remainingMs = !bypassCooldown && lastPostMs ? Math.max(0, TEN_MINUTES_MS - (now - lastPostMs)) : 0;
  const onCooldown = remainingMs > 0;

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const compressed = await fileToCompressedJpegBase64(file, 720, 0.82);
      setImageBase64(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid image file.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canPublishAnnouncement || onCooldown) return;
    setError(null);
    setPosting(true);
    try {
      const res = await authFetch('/api/posts', {
        method: 'POST',
        body: JSON.stringify({
          text,
          imageBase64: imageBase64 || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Could not publish post.');
        return;
      }
      onPostCreated(data.post as CommunityPost, data.lastPostAt as string);
      setText('');
      setImageBase64('');
      await recordCreatorContribution();
    } catch {
      setError('Network error while publishing post.');
    } finally {
      setPosting(false);
    }
  };

  const handleLike = async (postId: string) => {
    const res = await authFetch(`/api/posts/${postId}/like`, { method: 'POST' });
    if (res.ok) {
      const updated = (await res.json()) as CommunityPost;
      onPostUpdated(updated);
    }
  };

  const handleDelete = async (postId: string) => {
    const res = await authFetch(`/api/posts/${postId}`, { method: 'DELETE' });
    if (res.ok) {
      onPostDeleted(postId);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-50">Official Announcements</h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            {canPublishAnnouncement
              ? 'Publish official Zayro Studio updates, news, and clips.'
              : 'Read-only official feed — only ZayroBangladeshYT posts announcements here.'}
          </p>
        </div>

        {canPublishAnnouncement && (
          <div className="inline-flex items-center gap-2 text-xs font-mono tabular-nums text-slate-300 bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-lg">
            <Clock className="w-3.5 h-3.5 text-emerald-400" />
            Owner Publisher
          </div>
        )}
      </div>

      {/* Post Composer — Owner Only */}
      {canPublishAnnouncement ? (
        <form
          onSubmit={handleSubmit}
          className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg overflow-hidden border border-slate-700 shrink-0">
              <SafeImage
                src={studioUser.avatarUrl}
                alt={studioUser.name}
                className="w-full h-full object-cover"
              />
            </div>
            <textarea
              rows={3}
              maxLength={600}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Write an official Zayro Studio announcement or update..."
              className="flex-1 px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500 resize-none"
            />
          </div>

          {imageBase64 && (
            <div className="relative max-w-sm rounded-lg overflow-hidden border border-slate-800">
              <img src={imageBase64} alt="Post preview" className="w-full max-h-60 object-cover" />
              <button
                type="button"
                onClick={() => setImageBase64('')}
                className="absolute top-2 right-2 p-1.5 rounded-lg bg-slate-950/80 text-slate-200 hover:text-white"
                aria-label="Remove post image"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {error && <p className="text-xs text-rose-400">{error}</p>}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 hover:bg-slate-700 cursor-pointer whitespace-nowrap">
                <ImageIcon className="w-3.5 h-3.5 text-cyan-400" />
                Attach Photo
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleImagePick}
                  className="sr-only"
                />
              </label>
              {onOpenRecorder && (
                <button
                  type="button"
                  onClick={onOpenRecorder}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 border border-emerald-500/40 text-xs font-medium text-emerald-300 hover:bg-slate-700 whitespace-nowrap"
                >
                  <Clapperboard className="w-3.5 h-3.5" />
                  Record Gameplay Clip
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={posting || (!text.trim() && !imageBase64)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-xs sm:text-sm hover:bg-cyan-400 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              {posting ? 'Publishing...' : 'Publish Announcement'}
            </button>
          </div>
        </form>
      ) : (
        <div className="rounded-xl bg-slate-900/70 border border-slate-800 px-4 py-3 text-xs text-slate-400">
          Only the Zayro Studio owner can publish announcements or upload official resources. You can like and view updates below.
        </div>
      )}

      {/* Posts Stream */}
      {posts.length === 0 ? (
        <div className="border border-slate-800 bg-slate-900/50 rounded-xl p-10 text-center space-y-2">
          <p className="text-sm font-medium text-slate-200">No posts published yet.</p>
          <p className="text-xs text-slate-400">
            Be the first to share a post — community posts appear immediately without approval.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {posts.map((post) => {
            const authorMember = members.find((m) => m.id === post.authorId);
            const authorRanks = (authorMember?.rankIds ?? [])
              .map((rid) => ranks.find((r) => r.id === rid)?.name)
              .filter(Boolean);
            const liked = post.likes.includes(studioUser.id);
            const canDelete =
              post.authorId === studioUser.id || permissions.canModerate || permissions.isAdmin;

            return (
              <article
                key={post.id}
                className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenPlayerProfile?.(post.authorId)}
                    className="flex items-center gap-3 min-w-0 text-left group"
                  >
                    <div className="w-10 h-10 rounded-lg overflow-hidden border border-slate-700 shrink-0">
                      <SafeImage
                        src={authorMember?.avatarUrl || post.authorAvatarUrl}
                        alt={post.authorName}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-100 truncate">
                        <span className="group-hover:text-cyan-300 transition-colors">
                          {authorMember?.name || post.authorName}
                        </span>
                        <AdminBadgeIcon
                          username={post.authorUsername}
                          member={authorMember}
                          ranks={ranks}
                          showText
                        />
                        {authorRanks.length > 0 && (
                          <>
                            <span aria-hidden="true" className="text-slate-600">·</span>
                            <span className="text-xs font-medium text-cyan-400">
                              {authorRanks[0]}
                            </span>
                          </>
                        )}
                      </div>
                      <div className="text-xs text-slate-400">
                        @{post.authorUsername} · {new Date(post.createdAt).toLocaleString()}
                      </div>
                    </div>
                  </button>

                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => handleDelete(post.id)}
                      className="p-2 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800 transition-colors shrink-0"
                      aria-label="Delete post"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {post.text && (
                  <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-wrap break-words">
                    <LinkifyText text={post.text} />
                  </p>
                )}

                {post.imageUrl && (
                  <div className="rounded-lg overflow-hidden border border-slate-800 max-h-96">
                    <SafeImage
                      src={post.imageUrl}
                      alt={`Post by ${post.authorUsername}`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}

                {post.videoUrl && (
                  <div className="rounded-lg overflow-hidden border border-slate-800 bg-black">
                    <video
                      src={post.videoUrl}
                      controls
                      playsInline
                      preload="metadata"
                      className="w-full max-h-[420px] object-contain"
                    />
                  </div>
                )}

                <div className="pt-2 border-t border-slate-800/80 flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => handleLike(post.id)}
                    className={`inline-flex items-center gap-1.5 text-xs font-medium transition-colors ${
                      liked ? 'text-rose-400' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${liked ? 'fill-current' : ''}`} />
                    <span className="font-mono tabular-nums">{post.likes.length}</span>
                    <span>Likes</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
