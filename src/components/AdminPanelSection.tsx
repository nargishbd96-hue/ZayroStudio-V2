import React, { useState } from 'react';
import {
  Check,
  Clapperboard,
  Code2,
  Copy,
  Crown,
  Database,
  Download,
  ExternalLink,
  FileCode,
  Image as ImageIcon,
  Play,
  Plus,
  Shield,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  RankDefinition,
  ResourcePack,
  SavedAnimationProject,
  StudioUserPublic,
  StudioVideo,
  TextureGenApplication,
  WikiArticle,
  YouTuberApplication,
} from '../types';
import { useAuth } from '../context/AuthContext';
import { fileToCompressedIconDataUrl } from '../lib/imageResize';
import { SafeImage } from './SafeImage';
import { AdminBadgeIcon, TextureGenRankLogo, YouTubeRankLogo } from './AdminBadgeIcon';
import {
  createRankFirestore,
  deletePackFirestore,
  deleteRankFirestore,
  moderateItemFirestore,
  setMemberRanksFirestore,
} from '../lib/firestoreOnline';

interface AdminPanelSectionProps {
  packs: ResourcePack[];
  videos: StudioVideo[];
  wikiArticles: WikiArticle[];
  youtuberApplications: YouTuberApplication[];
  textureGenApplications: TextureGenApplication[];
  members: StudioUserPublic[];
  ranks: RankDefinition[];
  savedAnimations: SavedAnimationProject[];
  onPackModerated: (pack: ResourcePack) => void;
  onPackDeleted: (packId: string) => void;
  onVideoModerated: (video: StudioVideo) => void;
  onWikiModerated: (article: WikiArticle) => void;
  onYouTuberModerated: (app: YouTuberApplication) => void;
  onTextureGenModerated: (app: TextureGenApplication) => void;
  onRankCreated: (rank: RankDefinition) => void;
  onRankDeleted: (rankId: string) => void;
  onMemberUpdated: (member: StudioUserPublic) => void;
  onAnimationDeleted: (animId: string) => void;
  onOpenAnimationInStudio: (anim: SavedAnimationProject) => void;
  onOpenPlayerProfile?: (userId: string) => void;
}

export const AdminPanelSection: React.FC<AdminPanelSectionProps> = ({
  packs,
  videos,
  wikiArticles,
  youtuberApplications,
  textureGenApplications,
  members,
  ranks,
  savedAnimations,
  onPackModerated,
  onPackDeleted,
  onVideoModerated,
  onWikiModerated,
  onYouTuberModerated,
  onTextureGenModerated,
  onRankCreated,
  onRankDeleted,
  onMemberUpdated,
  onAnimationDeleted,
  onOpenAnimationInStudio,
  onOpenPlayerProfile,
}) => {
  const { studioUser, permissions, authFetch } = useAuth();
  const [subTab, setSubTab] = useState<'approvals' | 'packs' | 'animations' | 'ranks' | 'members'>(
    'approvals'
  );
  const [confirmDeletePackId, setConfirmDeletePackId] = useState<string | null>(null);
  const [deletingPackId, setDeletingPackId] = useState<string | null>(null);
  const [deletingAnimId, setDeletingAnimId] = useState<string | null>(null);

  const [rankName, setRankName] = useState('');
  const [rankColor, setRankColor] = useState<RankDefinition['color']>('cyan');
  const [rankIconUrl, setRankIconUrl] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const [canApprove, setCanApprove] = useState(false);
  const [canManageRanks, setCanManageRanks] = useState(false);
  const [canModerate, setCanModerate] = useState(false);
  const [creatingRank, setCreatingRank] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exportingCode, setExportingCode] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [codeModalOpen, setCodeModalOpen] = useState(false);
  const [sourceFiles, setSourceFiles] = useState<Array<{ path: string; size: number }>>([]);
  const [selectedFilePath, setSelectedFilePath] = useState<string>('');
  const [selectedFileContent, setSelectedFileContent] = useState<string>('');
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);

  if (!studioUser?.isOwner && !permissions.isAdmin) {
    return (
      <div className="border border-slate-800 bg-slate-900 rounded-xl p-10 text-center text-sm text-slate-400">
        Admin access is restricted to ZayroBangladeshYT and users granted Admin access.
      </div>
    );
  }

  const pendingPacks = packs.filter((p) => p.status === 'pending');
  const pendingVideos = videos.filter((v) => v.status === 'pending');
  const pendingWiki = wikiArticles.filter((w) => w.status === 'pending');
  const pendingYouTubers = youtuberApplications.filter((a) => a.status === 'pending');
  const pendingTextureGens = textureGenApplications.filter((a) => a.status === 'pending');

  const handleDecision = async (
    kind: 'pack' | 'video' | 'wiki' | 'youtuber' | 'texture-gen',
    id: string,
    decision: 'approved' | 'rejected'
  ) => {
    try {
      const updated = await moderateItemFirestore(kind, id, decision);
      if (kind === 'pack') onPackModerated(updated as unknown as ResourcePack);
      else if (kind === 'video') onVideoModerated(updated as unknown as StudioVideo);
      else if (kind === 'wiki') onWikiModerated(updated as unknown as WikiArticle);
      else if (kind === 'youtuber') onYouTuberModerated(updated as unknown as YouTuberApplication);
      else onTextureGenModerated(updated as unknown as TextureGenApplication);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update approval.');
    }
  };

  const handleRankIconFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const iconData = await fileToCompressedIconDataUrl(file, 96);
      setRankIconUrl(iconData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid rank icon image.');
    }
  };

  const handleCreateRank = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCreatingRank(true);
    try {
      const created = await createRankFirestore({
        name: rankName,
        color: rankColor,
        iconUrl: rankIconUrl.trim() || undefined,
        permissions: { isAdmin, canApprove, canManageRanks, canModerate },
      });
      onRankCreated(created);
      setRankName('');
      setRankIconUrl('');
      setIsAdmin(false);
      setCanApprove(false);
      setCanManageRanks(false);
      setCanModerate(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create rank.');
    } finally {
      setCreatingRank(false);
    }
  };

  const handleDeleteRank = async (rankId: string) => {
    try {
      await deleteRankFirestore(rankId);
      onRankDeleted(rankId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete rank.');
    }
  };

  const handleDeletePack = async (packId: string) => {
    setDeletingPackId(packId);
    try {
      await deletePackFirestore(packId);
      onPackDeleted(packId);
      setConfirmDeletePackId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete pack.');
    } finally {
      setDeletingPackId(null);
    }
  };

  const handleDeleteAnimation = async (animId: string) => {
    setDeletingAnimId(animId);
    try {
      const res = await authFetch(`/api/admin/animations/${encodeURIComponent(animId)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        onAnimationDeleted(animId);
      }
    } finally {
      setDeletingAnimId(null);
    }
  };

  const handleDownloadAnimationJson = (anim: SavedAnimationProject) => {
    const blob = new Blob([anim.projectJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeName = anim.title.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 40);
    a.download = `${safeName}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleToggleUserRank = async (member: StudioUserPublic, rankId: string) => {
    if (!studioUser) return;
    const has = member.rankIds.includes(rankId);
    const nextRanks = has
      ? member.rankIds.filter((id) => id !== rankId)
      : [...member.rankIds, rankId];

    try {
      const updated = await setMemberRanksFirestore(studioUser.id, member, nextRanks, ranks);
      onMemberUpdated(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update member ranks.');
    }
  };

  const handleDownloadFullCode = async () => {
    if (!studioUser?.isOwner) return;
    setExportError(null);
    setExportingCode(true);
    try {
      const res = await authFetch('/api/admin/source-code');
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        setExportError(data?.error || 'Could not export website code.');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'zayro-studio-full-code.zip';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setExportError('Network error while exporting website source code.');
    } finally {
      setExportingCode(false);
    }
  };

  const handleSelectSourceFile = async (filePath: string) => {
    setSelectedFilePath(filePath);
    setSelectedFileContent('Loading...');
    try {
      const res = await authFetch(`/api/admin/source-code/file?path=${encodeURIComponent(filePath)}`);
      if (res.ok) {
        const data = (await res.json()) as { content: string };
        setSelectedFileContent(data.content);
      } else {
        setSelectedFileContent('Could not load file.');
      }
    } catch {
      setSelectedFileContent('Network error while loading file.');
    }
  };

  const handleOpenCodeBrowser = async () => {
    if (!studioUser?.isOwner) return;
    setCodeModalOpen(true);
    setLoadingFiles(true);
    try {
      const res = await authFetch('/api/admin/source-code/files');
      if (res.ok) {
        const data = (await res.json()) as { files: Array<{ path: string; size: number }> };
        setSourceFiles(data.files);
        const defaultFile =
          data.files.find((f) => f.path === 'src/App.tsx')?.path || data.files[0]?.path || '';
        if (defaultFile) {
          void handleSelectSourceFile(defaultFile);
        }
      }
    } finally {
      setLoadingFiles(false);
    }
  };

  const handleCopyFileCode = async () => {
    if (!selectedFileContent) return;
    try {
      await navigator.clipboard.writeText(selectedFileContent);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadBackup = async () => {
    if (!studioUser?.isOwner) return;
    setExportError(null);
    setBackupNotice(null);
    try {
      const payload = {
        exportedAt: new Date().toISOString(),
        source: 'zayro-studio-firebase-serverless',
        members,
        ranks,
        packs,
        videos,
        wikiArticles,
        youtuberApplications,
        textureGenApplications,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `zayro-studio-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setBackupNotice('Firestore data backup downloaded (.json).');
    } catch {
      setExportError('Could not generate backup JSON.');
    }
  };

  const handleRestoreBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !studioUser?.isOwner) return;
    setExportError(null);
    setBackupNotice(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const res = await authFetch('/api/admin/restore', {
        method: 'POST',
        body: JSON.stringify(parsed),
      });
      const data = (await res.json().catch(() => null)) as { error?: string; usersCount?: number } | null;
      if (!res.ok) {
        setExportError(data?.error || 'Invalid backup file.');
        return;
      }
      setBackupNotice(`Restored ${data?.usersCount ?? 0} member accounts & data. Reloading...`);
      window.setTimeout(() => window.location.reload(), 900);
    } catch {
      setExportError('Invalid backup JSON file.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-50 flex items-center gap-2">
            <Crown className="w-5 h-5 text-amber-400" />
            Zayro Admin Panel
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Approve community uploads, create custom ranks (including Admin ranks), and manage member roles
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          {studioUser?.isOwner && (
            <>
              <button
                type="button"
                onClick={handleOpenCodeBrowser}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 font-medium text-xs hover:bg-slate-700 transition-colors whitespace-nowrap"
                title="Browse and copy any website source file"
              >
                <FileCode className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Browse Code</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadFullCode}
                disabled={exportingCode}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-amber-500 text-slate-950 font-semibold text-xs hover:bg-amber-400 disabled:opacity-60 transition-colors whitespace-nowrap"
                title="Download complete Zayro Studio website source code (.zip)"
              >
                <Code2 className="w-4 h-4 shrink-0" />
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>{exportingCode ? 'Packaging Code...' : 'Full Website Code (.zip)'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 font-medium text-xs hover:bg-slate-700 transition-colors whitespace-nowrap"
                title="Download users, chats, packs & wiki backup (.json)"
              >
                <Database className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Backup Data</span>
              </button>
              <label
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 font-medium text-xs hover:bg-slate-700 transition-colors whitespace-nowrap cursor-pointer"
                title="Restore data from a saved backup (.json)"
              >
                <Upload className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span>Restore Data</span>
                <input type="file" accept="application/json,.json" onChange={handleRestoreBackup} className="sr-only" />
              </label>
            </>
          )}

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setSubTab('approvals')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                subTab === 'approvals' ? 'bg-cyan-500 text-slate-950 font-semibold' : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              Approvals ({pendingPacks.length + pendingVideos.length + pendingWiki.length + pendingYouTubers.length + pendingTextureGens.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('packs')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                subTab === 'packs' ? 'bg-cyan-500 text-slate-950 font-semibold' : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              All Packs ({packs.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('animations')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                subTab === 'animations'
                  ? 'bg-cyan-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              Animations ({savedAnimations.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('ranks')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                subTab === 'ranks' ? 'bg-cyan-500 text-slate-950 font-semibold' : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              Ranks ({ranks.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('members')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                subTab === 'members' ? 'bg-cyan-500 text-slate-950 font-semibold' : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              Members ({members.length})
            </button>
          </div>
        </div>
      </div>

      {exportError && (
        <div className="px-4 py-3 rounded-lg bg-rose-950/40 border border-rose-800/60 text-xs text-rose-200">
          {exportError}
        </div>
      )}

      {backupNotice && (
        <div className="px-4 py-3 rounded-lg bg-emerald-950/40 border border-emerald-800/60 text-xs text-emerald-200">
          {backupNotice}
        </div>
      )}

      {/* Approvals Queue */}
      {subTab === 'approvals' && (
        <div className="space-y-4">
          {pendingPacks.length === 0 && pendingVideos.length === 0 && pendingWiki.length === 0 && pendingYouTubers.length === 0 && pendingTextureGens.length === 0 ? (
            <div className="border border-slate-800 bg-slate-900/50 rounded-xl p-10 text-center space-y-2">
              <p className="text-sm font-medium text-slate-200">No pending uploads waiting for approval.</p>
              <p className="text-xs text-slate-400">
                When community members submit Mods, Schematics, Texture Packs, Videos, Wiki guides, YouTuber or Texture Generator Rank requests, they appear here for your review.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {pendingTextureGens.map((texApp) => (
                <div
                  key={texApp.id}
                  className="bg-slate-900 border border-emerald-900/50 rounded-xl p-4 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    {texApp.proofImageUrl && (
                      <a
                        href={texApp.proofImageUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-24 h-20 rounded-lg overflow-hidden border border-slate-800 shrink-0 hover:border-emerald-500/60"
                        title="Open proof screenshot"
                      >
                        <SafeImage
                          src={texApp.proofImageUrl}
                          alt={`Proof from ${texApp.bloxdUsername}`}
                          className="w-full h-full object-cover"
                        />
                      </a>
                    )}
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center gap-2 text-xs text-emerald-400 font-medium">
                        <TextureGenRankLogo />
                        <span>Texture Generator Request · @{texApp.username}</span>
                      </div>
                      <h3 className="text-sm font-semibold text-slate-100 truncate">
                        Bloxd IGN: {texApp.bloxdUsername}
                      </h3>
                      <div className="text-xs text-slate-300 font-mono tabular-nums">
                        {texApp.gemsAmount.toLocaleString()} Gems gifted to ZayroBangladeshYT
                      </div>
                      {texApp.note && (
                        <p className="text-xs text-slate-400 line-clamp-2">{texApp.note}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-3 border-t border-slate-800">
                    <button
                      type="button"
                      onClick={() => handleDecision('texture-gen', texApp.id, 'approved')}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-xs hover:bg-emerald-400"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Grant Texture Gen Rank
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDecision('texture-gen', texApp.id, 'rejected')}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-rose-300 font-medium text-xs hover:bg-slate-700"
                    >
                      <X className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </div>
                </div>
              ))}
              {pendingYouTubers.map((ytApp) => (
                <div
                  key={ytApp.id}
                  className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-4"
                >
                  <div className="min-w-0 space-y-2">
                    <div className="flex items-center gap-2 text-xs text-red-400 font-medium">
                      <YouTubeRankLogo />
                      <span>YouTuber Rank Request · @{ytApp.username}</span>
                    </div>
                    <h3 className="text-sm font-semibold text-slate-100 truncate">{ytApp.displayName}</h3>
                    <div className="text-xs text-slate-300 font-mono tabular-nums">
                      {ytApp.subscriberCount.toLocaleString()} Subscribers · {ytApp.videoViewsCount.toLocaleString()} Views on Zayro Studio Video
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs pt-0.5">
                      <a
                        href={ytApp.channelUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-cyan-400 hover:underline"
                      >
                        <ExternalLink className="w-3 h-3" />
                        Channel
                      </a>
                      <a
                        href={ytApp.zayroVideoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-cyan-400 hover:underline"
                      >
                        <ExternalLink className="w-3 h-3" />
                        Zayro Studio Video
                      </a>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-3 border-t border-slate-800">
                    <button
                      type="button"
                      onClick={() => handleDecision('youtuber', ytApp.id, 'approved')}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-xs hover:bg-emerald-400"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Grant YouTuber Rank
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDecision('youtuber', ytApp.id, 'rejected')}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-rose-300 font-medium text-xs hover:bg-slate-700"
                    >
                      <X className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </div>
                </div>
              ))}
              {pendingPacks.map((pack) => (
                <div
                  key={pack.id}
                  className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="w-24 h-20 rounded-lg overflow-hidden border border-slate-800 shrink-0">
                      <SafeImage src={pack.thumbnailUrl} alt={pack.title} className="w-full h-full object-cover" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="text-xs text-amber-400 font-medium">
                        Pending {pack.type} · @{pack.author}
                      </div>
                      <h3 className="text-sm font-semibold text-slate-100 truncate">{pack.title}</h3>
                      <p className="text-xs text-slate-400 line-clamp-2">{pack.description}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-3 border-t border-slate-800">
                    <button
                      type="button"
                      onClick={() => handleDecision('pack', pack.id, 'approved')}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-xs hover:bg-emerald-400"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDecision('pack', pack.id, 'rejected')}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-rose-300 font-medium text-xs hover:bg-slate-700"
                    >
                      <X className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </div>
                </div>
              ))}

              {pendingVideos.map((vid) => (
                <div
                  key={vid.id}
                  className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="w-24 h-20 rounded-lg overflow-hidden border border-slate-800 shrink-0">
                      <SafeImage src={vid.thumbnailUrl} alt={vid.title} className="w-full h-full object-cover" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="text-xs text-amber-400 font-medium">
                        Pending Video ({vid.category}) · @{vid.addedBy}
                      </div>
                      <h3 className="text-sm font-semibold text-slate-100 truncate">{vid.title}</h3>
                      <p className="text-xs text-slate-400 font-mono">{vid.duration}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-3 border-t border-slate-800">
                    <button
                      type="button"
                      onClick={() => handleDecision('video', vid.id, 'approved')}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-xs hover:bg-emerald-400"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDecision('video', vid.id, 'rejected')}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-rose-300 font-medium text-xs hover:bg-slate-700"
                    >
                      <X className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </div>
                </div>
              ))}

              {pendingWiki.map((article) => (
                <div
                  key={article.id}
                  className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-4"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="text-xs text-amber-400 font-medium">
                      Pending Wiki ({article.category}) · @{article.authorUsername}
                    </div>
                    <h3 className="text-sm font-semibold text-slate-100 truncate">{article.title}</h3>
                    <p className="text-xs text-slate-400 line-clamp-3">{article.summary}</p>
                  </div>

                  <div className="flex items-center gap-2 pt-3 border-t border-slate-800">
                    <button
                      type="button"
                      onClick={() => handleDecision('wiki', article.id, 'approved')}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-xs hover:bg-emerald-400"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDecision('wiki', article.id, 'rejected')}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-rose-300 font-medium text-xs hover:bg-slate-700"
                    >
                      <X className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* All Packs Manager (Admin can delete any pack) */}
      {subTab === 'packs' && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl divide-y divide-slate-800">
          {packs.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-400">
              No resource packs uploaded yet.
            </div>
          ) : (
            packs.map((pack) => (
              <div
                key={pack.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-20 h-14 rounded-lg overflow-hidden border border-slate-800 shrink-0 bg-slate-950">
                    <SafeImage
                      src={pack.thumbnailUrl}
                      alt={pack.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                      <span className="text-cyan-400 font-medium">{pack.type}</span>
                      <span>·</span>
                      <button
                        type="button"
                        onClick={() => onOpenPlayerProfile?.(pack.authorId)}
                        className="hover:text-cyan-300 transition-colors"
                      >
                        @{pack.author}
                      </button>
                      <span>·</span>
                      <span className="font-mono tabular-nums">{pack.downloads} downloads</span>
                      <span>·</span>
                      <span
                        className={`capitalize font-medium ${
                          pack.status === 'approved'
                            ? 'text-emerald-400'
                            : pack.status === 'pending'
                              ? 'text-amber-400'
                              : 'text-rose-400'
                        }`}
                      >
                        {pack.status}
                      </span>
                    </div>
                    <div className="text-sm font-semibold text-slate-100 truncate">
                      {pack.title}
                    </div>
                    <div className="text-xs text-slate-400 line-clamp-1">{pack.description}</div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  {confirmDeletePackId === pack.id ? (
                    <>
                      <button
                        type="button"
                        disabled={deletingPackId === pack.id}
                        onClick={() => handleDeletePack(pack.id)}
                        className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold whitespace-nowrap disabled:opacity-50"
                      >
                        {deletingPackId === pack.id ? 'Deleting...' : 'Confirm Delete'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeletePackId(null)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs text-slate-300 hover:bg-slate-700"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeletePackId(pack.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-rose-300 hover:border-rose-500/50 text-xs font-medium whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete Pack
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Saved BloxdCut 3D Movie Animations */}
      {subTab === 'animations' && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl divide-y divide-slate-800">
          {savedAnimations.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-400">
              No saved animations yet. Open BloxdCut 3D Studio to create and save projects.
            </div>
          ) : (
            savedAnimations.map((anim) => {
              const fmtClock = (s: number) => {
                const m = Math.floor(s / 60);
                const sec = Math.floor(s % 60);
                return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
              };
              return (
                <div
                  key={anim.id}
                  className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-cyan-500/15 border border-cyan-500/40 flex items-center justify-center text-cyan-300 shrink-0">
                      <Clapperboard className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                        <span className="font-semibold text-cyan-300">{anim.episodePart}</span>
                        <span>·</span>
                        <span className="font-mono tabular-nums text-emerald-300">
                          {fmtClock(anim.startOffsetSec)} → {fmtClock(anim.durationSec)}
                        </span>
                        <span>·</span>
                        <span className="font-mono tabular-nums">{anim.actorCount} Actors</span>
                        {anim.isBuiltin && (
                          <>
                            <span>·</span>
                            <span className="text-amber-300 font-semibold">Official Master</span>
                          </>
                        )}
                      </div>
                      <h3 className="text-sm font-bold text-slate-100 truncate">{anim.title}</h3>
                      {anim.description && (
                        <p className="text-xs text-slate-400 line-clamp-2">{anim.description}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenAnimationInStudio(anim)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs whitespace-nowrap"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Open in BloxdCut 3D</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadAnimationJson(anim)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-medium text-xs whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Download .JSON</span>
                    </button>
                    {!anim.isBuiltin && (
                      <button
                        type="button"
                        disabled={deletingAnimId === anim.id}
                        onClick={() => void handleDeleteAnimation(anim.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-rose-300 font-medium text-xs whitespace-nowrap disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{deletingAnimId === anim.id ? 'Deleting...' : 'Delete'}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Custom Ranks Manager */}
      {subTab === 'ranks' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleCreateRank}
            className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4"
          >
            <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <Plus className="w-4 h-4 text-cyan-400" />
              Create New Rank
            </h3>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Rank Name</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={24}
                value={rankName}
                onChange={(e) => setRankName(e.target.value)}
                placeholder="e.g. Co-Admin, Moderator, VIP, Builder"
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Accent Color</label>
              <select
                value={rankColor}
                onChange={(e) => setRankColor(e.target.value as RankDefinition['color'])}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
              >
                <option value="cyan">Cyan</option>
                <option value="violet">Violet</option>
                <option value="amber">Amber Gold</option>
                <option value="emerald">Emerald</option>
                <option value="rose">Crimson Rose</option>
              </select>
            </div>

            {studioUser?.isOwner && (
              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-300">
                  Rank Icon (Upload Image or Paste URL)
                </label>
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-center shrink-0 overflow-hidden">
                    {rankIconUrl.trim() ? (
                      <SafeImage
                        src={rankIconUrl.trim()}
                        alt="Rank icon preview"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ImageIcon className="w-4 h-4 text-slate-500" />
                    )}
                  </div>
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 hover:bg-slate-700 cursor-pointer whitespace-nowrap shrink-0">
                    <Upload className="w-3.5 h-3.5 text-cyan-400" />
                    Upload Icon
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleRankIconFile}
                      className="sr-only"
                    />
                  </label>
                  {rankIconUrl && (
                    <button
                      type="button"
                      onClick={() => setRankIconUrl('')}
                      className="px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-400 hover:text-rose-300"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <input
                  type="url"
                  value={rankIconUrl.startsWith('data:') ? '' : rankIconUrl}
                  onChange={(e) => setRankIconUrl(e.target.value)}
                  placeholder={
                    rankIconUrl.startsWith('data:')
                      ? 'Uploaded image icon selected (or clear to paste URL)'
                      : 'Or paste icon image URL (https://...)'
                  }
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                />
              </div>
            )}

            <div className="space-y-2 pt-1">
              <div className="text-xs font-medium text-slate-300">Rank Permissions</div>
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input type="checkbox" checked={isAdmin} onChange={(e) => setIsAdmin(e.target.checked)} />
                Full Admin Panel Access
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input type="checkbox" checked={canApprove} onChange={(e) => setCanApprove(e.target.checked)} />
                Approve / Reject Uploads
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input type="checkbox" checked={canManageRanks} onChange={(e) => setCanManageRanks(e.target.checked)} />
                Create & Assign Ranks
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input type="checkbox" checked={canModerate} onChange={(e) => setCanModerate(e.target.checked)} />
                Moderate Community Posts
              </label>
            </div>

            {error && <p className="text-xs text-rose-400">{error}</p>}

            <button
              type="submit"
              disabled={creatingRank}
              className="w-full px-4 py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 disabled:opacity-60"
            >
              {creatingRank ? 'Adding Rank...' : 'Add Rank'}
            </button>
          </form>

          <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl divide-y divide-slate-800">
            {ranks.map((rk) => (
              <div key={rk.id} className="p-4 flex items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    {rk.iconUrl ? (
                      <SafeImage
                        src={rk.iconUrl}
                        alt={rk.name}
                        className="w-5 h-5 rounded object-cover border border-slate-700 shrink-0"
                      />
                    ) : rk.id === 'rank-youtuber' ? (
                      <YouTubeRankLogo />
                    ) : (
                      <Shield className="w-4 h-4 text-cyan-400" />
                    )}
                    <span className="text-sm font-semibold text-slate-100">{rk.name}</span>
                    {rk.isSystem && <span className="text-xs text-slate-500">System</span>}
                  </div>
                  <div className="text-xs text-slate-400">
                    {rk.description ||
                      ([
                        rk.permissions.isAdmin && 'Admin Access',
                        rk.permissions.canApprove && 'Approve Uploads',
                        rk.permissions.canManageRanks && 'Manage Ranks',
                        rk.permissions.canModerate && 'Moderate Posts',
                      ]
                        .filter(Boolean)
                        .join(' · ') ||
                        'Standard Member')}
                  </div>
                </div>

                {!rk.isSystem && (
                  <button
                    type="button"
                    onClick={() => handleDeleteRank(rk.id)}
                    className="p-2 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800"
                    aria-label={`Delete ${rk.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Member Directory & Rank Assignment */}
      {subTab === 'members' && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl divide-y divide-slate-800">
          {members.map((member) => (
            <div key={member.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => onOpenPlayerProfile?.(member.id)}
                className="flex items-center gap-3 min-w-0 text-left group"
              >
                <div className="w-10 h-10 rounded-lg overflow-hidden border border-slate-700 shrink-0">
                  <SafeImage src={member.avatarUrl} alt={member.name} className="w-full h-full object-cover" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-100 truncate">
                    <span className="truncate group-hover:text-cyan-300 transition-colors">{member.name}</span>
                    <AdminBadgeIcon username={member.username} member={member} ranks={ranks} showText />
                  </div>
                  <div className="text-xs text-slate-400 truncate">
                    @{member.username} · <span className="font-mono tabular-nums">{member.xp} XP</span>
                  </div>
                </div>
              </button>

              <div className="flex flex-wrap items-center gap-2">
                {ranks.map((rk) => {
                  const assigned = member.rankIds.includes(rk.id);
                  const lockedOwnerAdmin = member.isOwner && rk.id === 'rank-admin';
                  return (
                    <button
                      key={rk.id}
                      type="button"
                      disabled={lockedOwnerAdmin}
                      onClick={() => handleToggleUserRank(member, rk.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                        assigned
                          ? 'bg-cyan-500/20 border-cyan-500/40 text-cyan-200'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                      } disabled:opacity-60`}
                    >
                      {rk.iconUrl && (
                        <SafeImage
                          src={rk.iconUrl}
                          alt={rk.name}
                          className="w-3.5 h-3.5 rounded object-cover shrink-0"
                        />
                      )}
                      <span>{assigned ? `✓ ${rk.name}` : `+ ${rk.name}`}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Owner-Only Full Website Source Code Browser Modal */}
      {codeModalOpen && studioUser?.isOwner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-4">
          <div className="w-full max-w-5xl h-[85vh] bg-slate-900 border border-slate-800 rounded-xl shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <Code2 className="w-4 h-4 text-amber-400 shrink-0" />
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-slate-100 truncate">
                    Zayro Studio Complete Source Code ({sourceFiles.length} files)
                  </h3>
                  <p className="text-[11px] text-slate-400 truncate">
                    Owner-only view — download the full editable project (.zip) or copy any file below
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleDownloadFullCode}
                  disabled={exportingCode}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-semibold text-xs hover:bg-amber-400"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download .zip
                </button>
                <button
                  type="button"
                  onClick={() => setCodeModalOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800"
                  aria-label="Close code browser"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 grid grid-cols-1 md:grid-cols-12 min-h-0">
              <aside className="md:col-span-4 border-b md:border-b-0 md:border-r border-slate-800 bg-slate-950/60 overflow-y-auto p-2.5 max-h-48 md:max-h-none space-y-0.5">
                {loadingFiles ? (
                  <p className="p-3 text-xs text-slate-400">Loading project files...</p>
                ) : (
                  sourceFiles.map((f) => (
                    <button
                      key={f.path}
                      type="button"
                      onClick={() => handleSelectSourceFile(f.path)}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-left text-xs font-mono transition-colors ${
                        selectedFilePath === f.path
                          ? 'bg-cyan-500/15 text-cyan-200 border border-cyan-500/30'
                          : 'text-slate-300 hover:bg-slate-900 border border-transparent'
                      }`}
                    >
                      <span className="truncate">{f.path}</span>
                      <span className="text-[10px] text-slate-500 shrink-0 tabular-nums">
                        {f.size < 1024 ? `${f.size}B` : `${(f.size / 1024).toFixed(1)}K`}
                      </span>
                    </button>
                  ))
                )}
              </aside>

              <div className="md:col-span-8 flex flex-col min-h-0 bg-slate-950">
                <div className="px-4 py-2.5 border-b border-slate-800 flex items-center justify-between gap-3">
                  <span className="text-xs font-mono text-slate-300 truncate">
                    {selectedFilePath || 'Select a file'}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyFileCode}
                    disabled={!selectedFileContent}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-800 border border-slate-700 text-xs text-slate-200 hover:bg-slate-700 shrink-0"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedCode ? 'Copied' : 'Copy File'}</span>
                  </button>
                </div>
                <pre className="flex-1 overflow-auto p-4 text-xs font-mono text-slate-200 leading-relaxed whitespace-pre">
                  <code>{selectedFileContent}</code>
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
