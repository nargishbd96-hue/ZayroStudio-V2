import React, { useState } from 'react';
import { Bookmark, Check, Clock, ExternalLink, Play, Plus, X } from 'lucide-react';
import { RankDefinition, StudioUserPublic, StudioVideo, YouTuberApplication } from '../types';
import { SafeImage } from './SafeImage';
import { useAuth } from '../context/AuthContext';
import { AdminBadgeIcon, YouTubeRankLogo, hasYouTuberRank } from './AdminBadgeIcon';

interface YouTubeSectionProps {
  videos: StudioVideo[];
  members?: StudioUserPublic[];
  ranks?: RankDefinition[];
  youtuberApplications: YouTuberApplication[];
  onAddVideo: (video: StudioVideo) => void;
  onYouTuberApplied: (app: YouTuberApplication) => void;
  onOpenPlayerProfile?: (userId: string) => void;
}

const CATEGORIES: Array<'All' | StudioVideo['category']> = [
  'All',
  'BedWars',
  'Survival',
  'Texture Packs',
  'Tutorials',
];

export const YouTubeSection: React.FC<YouTubeSectionProps> = ({
  videos,
  members,
  ranks,
  youtuberApplications,
  onAddVideo,
  onYouTuberApplied,
  onOpenPlayerProfile,
}) => {
  const { studioUser, authFetch, toggleSaveVideo, recordCreatorContribution } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState<'All' | StudioVideo['category']>('All');
  const [savedOnly, setSavedOnly] = useState(false);
  const [activeVideo, setActiveVideo] = useState<StudioVideo | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<StudioVideo['category']>('BedWars');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [duration, setDuration] = useState('10:15');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // YouTuber Rank Application Modal
  const [showYtApplyModal, setShowYtApplyModal] = useState(false);
  const [channelUrl, setChannelUrl] = useState('');
  const [subscriberCount, setSubscriberCount] = useState('500');
  const [zayroVideoUrl, setZayroVideoUrl] = useState('');
  const [videoViewsCount, setVideoViewsCount] = useState('2000');
  const [applyingYt, setApplyingYt] = useState(false);
  const [ytError, setYtError] = useState<string | null>(null);

  if (!studioUser) return null;

  const isAlreadyYouTuber = hasYouTuberRank(studioUser, ranks);
  const myPendingYtApp = youtuberApplications.find(
    (a) => a.userId === studioUser.id && a.status === 'pending'
  );
  const myRejectedYtApp = youtuberApplications.find(
    (a) => a.userId === studioUser.id && a.status === 'rejected'
  );

  const savedSet = new Set(studioUser.savedVideoIds);

  const filteredVideos = videos.filter((vid) => {
    const isVisible = vid.status === 'approved' || vid.authorId === studioUser.id;
    if (!isVisible) return false;
    const matchesCat = selectedCategory === 'All' || vid.category === selectedCategory;
    const matchesSaved = !savedOnly || savedSet.has(vid.id);
    return matchesCat && matchesSaved;
  });

  const handleCreateVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      const res = await authFetch('/api/videos', {
        method: 'POST',
        body: JSON.stringify({
          title,
          category,
          youtubeUrl,
          duration,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(data.error || 'Could not add video.');
        return;
      }
      const created = data as StudioVideo;
      onAddVideo(created);
      await recordCreatorContribution();
      setTitle('');
      setYoutubeUrl('');
      setShowAddModal(false);
      if (created.status === 'pending') {
        setStatusNotice('Video submitted! Waiting for ZayroBangladeshYT approval.');
        window.setTimeout(() => setStatusNotice(null), 5000);
      }
    } catch {
      setFormError('Network error while adding video.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleApplyYouTuber = async (e: React.FormEvent) => {
    e.preventDefault();
    setYtError(null);
    setApplyingYt(true);
    try {
      const res = await authFetch('/api/ranks/youtuber-apply', {
        method: 'POST',
        body: JSON.stringify({
          channelUrl,
          subscriberCount: Number(subscriberCount),
          zayroVideoUrl,
          videoViewsCount: Number(videoViewsCount),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setYtError(data.error || 'Could not submit YouTuber rank application.');
        return;
      }
      onYouTuberApplied(data as YouTuberApplication);
      setShowYtApplyModal(false);
      setChannelUrl('');
      setZayroVideoUrl('');
      setStatusNotice('YouTuber rank application sent to ZayroBangladeshYT for review!');
      window.setTimeout(() => setStatusNotice(null), 5000);
    } catch {
      setYtError('Network error while submitting application.');
    } finally {
      setApplyingYt(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Creator Hero Spotlight */}
      <div className="relative overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <SafeImage
                  src="/assets/aistudio/zayro_creator_avatar_1795684117884_dcae0a0b.jpg"
                  alt="ZayroYT Avatar"
                  className="w-12 h-12 rounded-lg object-cover border border-slate-700 shrink-0"
                />
                <div>
                  <div className="text-xs font-medium text-cyan-400">Official Creator Hub</div>
                  <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-50 text-balance flex flex-wrap items-center gap-2">
                    <span>ZayroBangladeshYT Showcase</span>
                    <AdminBadgeIcon username="ZayroBangladeshYT" isOwner showText />
                  </h2>
                </div>
              </div>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
                Embed YouTube videos for Zayro Studio. Uploaded videos from members go through Zayro’s approval queue before appearing publicly.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href="https://www.youtube.com/@bloxd-ZayroYT"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 transition-colors whitespace-nowrap shrink-0"
              >
                <ExternalLink className="w-4 h-4" />
                Visit @bloxd-ZayroYT
              </a>
              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 font-medium text-sm hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                Submit Video URL
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[220px]">
            <SafeImage
              src="/assets/aistudio/zayro_studio_banner_1795684114923_bdf02662.jpg"
              alt="Zayro Studio Voxel Islands"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-r from-slate-900 via-slate-900/30 to-transparent" />
          </div>
        </div>
      </div>

      {/* YouTuber Rank Eligibility & Application Strip */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-10 h-10 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-center shrink-0">
            <YouTubeRankLogo />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-slate-100">Official YouTuber Rank</h3>
              <YouTubeRankLogo showLabel />
            </div>
            <p className="text-xs text-slate-400">
              Requirements: <span className="text-slate-200 font-medium">500+ Subscribers</span> ·{' '}
              <span className="text-slate-200 font-medium">Zayro Studio Video with 2,000+ Views</span> · Rank holders get the official YouTube logo icon across Zayro Studio.
            </p>
          </div>
        </div>

        <div className="shrink-0">
          {isAlreadyYouTuber ? (
            <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-xs font-semibold text-emerald-300 whitespace-nowrap">
              <Check className="w-3.5 h-3.5" />
              YouTuber Rank Active
            </span>
          ) : myPendingYtApp ? (
            <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500/15 border border-amber-500/30 text-xs font-medium text-amber-300 whitespace-nowrap">
              <Clock className="w-3.5 h-3.5" />
              Application Pending
            </span>
          ) : (
            <button
              type="button"
              onClick={() => {
                setYtError(null);
                setShowYtApplyModal(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white font-semibold text-xs transition-colors whitespace-nowrap"
            >
              <YouTubeRankLogo />
              <span>{myRejectedYtApp ? 'Re-apply for YouTuber Rank' : 'Apply for YouTuber Rank'}</span>
            </button>
          )}
        </div>
      </div>

      {statusNotice && (
        <div className="px-4 py-3 rounded-lg bg-amber-950/40 border border-amber-700/50 text-xs text-amber-200">
          {statusNotice}
        </div>
      )}

      {/* Filter Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                selectedCategory === cat
                  ? 'bg-cyan-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setSavedOnly((prev) => !prev)}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            savedOnly
              ? 'bg-violet-500/20 border-violet-500/50 text-violet-200'
              : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
          }`}
        >
          <Bookmark className="w-3.5 h-3.5" />
          Saved Videos ({savedSet.size})
        </button>
      </div>

      {/* Video Grid */}
      {filteredVideos.length === 0 ? (
        <div className="border border-slate-800 bg-slate-900/50 rounded-xl p-10 text-center space-y-2">
          <p className="text-sm font-medium text-slate-200">No videos uploaded yet.</p>
          <p className="text-xs text-slate-400">
            Click “Submit Video URL” to add a YouTube episode (approved by Zayro).
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filteredVideos.map((vid) => {
            const isSaved = savedSet.has(vid.id);
            return (
              <article
                key={vid.id}
                className="group bg-slate-900 border border-slate-800 rounded-xl overflow-hidden flex flex-col hover:border-slate-700 transition-colors"
              >
                <div className="relative aspect-video bg-slate-950 overflow-hidden">
                  <SafeImage
                    src={vid.thumbnailUrl}
                    alt={vid.title}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />
                  <button
                    type="button"
                    onClick={() => setActiveVideo(vid)}
                    className="absolute inset-0 flex items-center justify-center focus-visible:outline-none"
                    aria-label={`Play ${vid.title}`}
                  >
                    <span className="w-12 h-12 rounded-full bg-cyan-500/90 text-slate-950 flex items-center justify-center shadow-lg group-hover:bg-cyan-400 transition-colors">
                      <Play className="w-5 h-5 fill-current ml-0.5" />
                    </span>
                  </button>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                      <span className="text-cyan-400 font-medium">{vid.category}</span>
                      <span aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={() => onOpenPlayerProfile?.(vid.authorId)}
                        className="hover:text-cyan-300 transition-colors truncate"
                      >
                        @{vid.addedBy}
                      </button>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{vid.duration}</span>
                      {vid.status !== 'approved' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-400 font-medium capitalize">{vid.status}</span>
                        </>
                      )}
                    </div>
                    <h3 className="text-base font-semibold text-slate-100 leading-snug line-clamp-2">
                      {vid.title}
                    </h3>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
                    <button
                      type="button"
                      onClick={() => setActiveVideo(vid)}
                      className="text-xs font-medium text-cyan-400 hover:text-cyan-300 transition-colors whitespace-nowrap"
                    >
                      Watch Video
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleSaveVideo(vid.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                        isSaved
                          ? 'bg-violet-500/20 text-violet-200'
                          : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800'
                      }`}
                    >
                      <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
                      {isSaved ? 'Saved' : 'Save'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Embedded Video Player Modal */}
      {activeVideo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-4">
          <div className="w-full max-w-3xl bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800">
              <div className="min-w-0 pr-4">
                <h3 className="text-base font-semibold text-slate-100 truncate">{activeVideo.title}</h3>
                <p className="text-xs text-slate-400 flex items-center gap-1.5">
                  <span>{activeVideo.category} · Submitted by</span>
                  <button
                    type="button"
                    onClick={() => {
                      const targetAuthorId = activeVideo.authorId;
                      setActiveVideo(null);
                      onOpenPlayerProfile?.(targetAuthorId);
                    }}
                    className="text-cyan-300 hover:underline"
                  >
                    @{activeVideo.addedBy}
                  </button>
                  <AdminBadgeIcon
                    username={activeVideo.addedBy}
                    member={members?.find((m) => m.username === activeVideo.addedBy)}
                    ranks={ranks}
                  />
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveVideo(null)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors shrink-0"
                aria-label="Close video player"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {activeVideo.youtubeId && (
              <div className="aspect-video bg-black">
                <iframe
                  className="w-full h-full"
                  src={`https://www.youtube.com/embed/${activeVideo.youtubeId}?autoplay=1`}
                  title={activeVideo.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Submit YouTube Video Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
              <h3 className="text-base font-semibold text-slate-100">Submit YouTube Video</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateVideo} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Video Title</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={90}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="BedWars Clutch Montage"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as StudioVideo['category'])}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                  >
                    <option value="BedWars">BedWars</option>
                    <option value="Survival">Survival</option>
                    <option value="Texture Packs">Texture Packs</option>
                    <option value="Tutorials">Tutorials</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Duration</label>
                  <input
                    type="text"
                    maxLength={10}
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    placeholder="10:15"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm font-mono text-slate-100 focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">YouTube URL or Video ID</label>
                <input
                  type="text"
                  required
                  value={youtubeUrl}
                  onChange={(e) => setYoutubeUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>

              {formError && <p className="text-xs text-rose-400">{formError}</p>}

              <button
                type="submit"
                disabled={submitting}
                className="w-full px-4 py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 disabled:opacity-60 transition-colors"
              >
                {submitting ? 'Submitting...' : 'Submit Video'}
              </button>
            </form>
          </div>
        </div>
      )}
      {/* Apply for YouTuber Rank Modal */}
      {showYtApplyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <YouTubeRankLogo />
                <h3 className="text-base font-semibold text-slate-100">Apply for YouTuber Rank</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowYtApplyModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleApplyYouTuber} className="p-6 space-y-4">
              <div className="text-xs text-slate-300 bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-1">
                <div className="font-semibold text-slate-100">Required Criteria</div>
                <div>· Minimum 500 YouTube Subscribers</div>
                <div>· A video about Zayro Studio with 2,000+ Views</div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  YouTube Channel URL
                </label>
                <input
                  type="url"
                  required
                  value={channelUrl}
                  onChange={(e) => setChannelUrl(e.target.value)}
                  placeholder="https://www.youtube.com/@YourChannel"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Subscriber Count (500+ required)
                </label>
                <input
                  type="number"
                  required
                  min={500}
                  value={subscriberCount}
                  onChange={(e) => setSubscriberCount(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm font-mono text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Zayro Studio Video URL
                </label>
                <input
                  type="url"
                  required
                  value={zayroVideoUrl}
                  onChange={(e) => setZayroVideoUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Video Views Count (2,000+ required)
                </label>
                <input
                  type="number"
                  required
                  min={2000}
                  value={videoViewsCount}
                  onChange={(e) => setVideoViewsCount(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm font-mono text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>

              {ytError && <p className="text-xs text-rose-400">{ytError}</p>}

              <button
                type="submit"
                disabled={applyingYt}
                className="w-full px-4 py-2.5 rounded-lg bg-red-600 text-white font-semibold text-sm hover:bg-red-500 disabled:opacity-60 transition-colors"
              >
                {applyingYt ? 'Submitting Application...' : 'Submit for Review'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
