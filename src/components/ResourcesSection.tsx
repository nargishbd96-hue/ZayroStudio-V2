import React, { useState } from 'react';
import { Check, Copy, Download, FileArchive, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { RankDefinition, ResourcePack, StudioUserPublic } from '../types';
import { SafeImage } from './SafeImage';
import { useAuth } from '../context/AuthContext';
import { fileToCompressedJpegBase64 } from '../lib/imageResize';
import { AdminBadgeIcon } from './AdminBadgeIcon';
import { LinkifyText } from './LinkifyText';

interface ResourcesSectionProps {
  packs: ResourcePack[];
  members?: StudioUserPublic[];
  ranks?: RankDefinition[];
  onPackCreated: (pack: ResourcePack) => void;
  onPackDownloaded: (packId: string, downloads: number) => void;
  onPackDeleted?: (packId: string) => void;
  onOpenPlayerProfile?: (userId: string) => void;
}

const RESOURCE_TABS: Array<'All' | ResourcePack['type']> = [
  'All',
  'Texture Pack',
  'Schematic',
  'Mod',
];

function formatFileSize(bytes?: number): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const MAX_PACK_BYTES = 200 * 1024 * 1024; // 200 MB

export const ResourcesSection: React.FC<ResourcesSectionProps> = ({
  packs,
  members,
  ranks,
  onPackCreated,
  onPackDownloaded,
  onPackDeleted,
  onOpenPlayerProfile,
}) => {
  const { studioUser, permissions, token, authFetch, recordPackDownload, recordCreatorContribution } = useAuth();
  const [activeTab, setActiveTab] = useState<'All' | ResourcePack['type']>('All');
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const [type, setType] = useState<ResourcePack['type']>('Texture Pack');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [downloadUrl, setDownloadUrl] = useState('');
  const [thumbnailBase64, setThumbnailBase64] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [codeSnippet, setCodeSnippet] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  if (!studioUser) return null;

  const isPrivileged = studioUser.isOwner || permissions.isAdmin || permissions.canApprove;
  const canDeleteAnyPack = studioUser.isOwner || permissions.isAdmin;

  const filtered = packs.filter((p) => {
    const visible = p.status === 'approved' || p.authorId === studioUser.id;
    if (!visible) return false;
    const matchesTab = activeTab === 'All' || p.type === activeTab;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      p.title.toLowerCase().includes(q) ||
      p.author.toLowerCase().includes(q) ||
      p.description.toLowerCase().includes(q);
    return matchesTab && matchesQuery;
  });

  const handleThumbPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);
    try {
      const compressed = await fileToCompressedJpegBase64(file, 640, 0.82);
      setThumbnailBase64(compressed);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Invalid thumbnail image.');
    }
  };

  const handlePackFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);
    if (file.size > MAX_PACK_BYTES) {
      setFormError('Pack file must be 200 MB or smaller.');
      return;
    }
    setSelectedFile(file);
  };

  const uploadBinaryFile = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/packs/upload-file', true);
      if (token) {
        xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      }
      xhr.setRequestHeader('X-File-Name', encodeURIComponent(file.name));
      xhr.setRequestHeader('Content-Type', 'application/octet-stream');

      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable && ev.total > 0) {
          setUploadProgress(Math.min(100, Math.round((ev.loaded / ev.total) * 100)));
        }
      };

      xhr.onload = () => {
        try {
          const parsed = JSON.parse(xhr.responseText || '{}') as { uploadToken?: string; error?: string };
          if (xhr.status >= 200 && xhr.status < 300 && parsed.uploadToken) {
            resolve(parsed.uploadToken);
          } else {
            reject(new Error(parsed.error || 'Could not upload pack file.'));
          }
        } catch {
          reject(new Error('Invalid response during pack upload.'));
        }
      };

      xhr.onerror = () => reject(new Error('Network error during pack file upload.'));
      xhr.onabort = () => reject(new Error('Pack file upload was cancelled.'));
      xhr.send(file);
    });
  };

  const handleCopy = async (pack: ResourcePack) => {
    const textToCopy = pack.codeSnippet || pack.downloadUrl;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopiedId(pack.id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownload = async (pack: ResourcePack) => {
    if (pack.status !== 'approved') return;
    setDownloadingId(pack.id);
    try {
      // Download real pack file directly from web server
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
      setDownloadingId(null);
    }
  };

  const handleDeletePack = async (packId: string) => {
    if (!canDeleteAnyPack) return;
    setDeletingId(packId);
    try {
      const res = await authFetch(`/api/packs/${encodeURIComponent(packId)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        onPackDeleted?.(packId);
        setConfirmDeleteId(null);
        setStatusNotice('Resource pack deleted.');
        window.setTimeout(() => setStatusNotice(null), 3000);
      }
    } finally {
      setDeletingId(null);
    }
  };

  const handleSubmitPack = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    setUploadProgress(selectedFile ? 0 : null);
    try {
      let uploadToken: string | undefined;
      if (selectedFile) {
        uploadToken = await uploadBinaryFile(selectedFile);
      }

      const res = await authFetch('/api/packs', {
        method: 'POST',
        body: JSON.stringify({
          type,
          title,
          description,
          downloadUrl: downloadUrl.trim() || 'https://bloxd.io',
          thumbnailBase64: thumbnailBase64 || undefined,
          uploadToken,
          codeSnippet: codeSnippet.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(data.error || 'Could not submit pack.');
        return;
      }
      const created = data as ResourcePack;
      onPackCreated(created);
      await recordCreatorContribution();
      setTitle('');
      setDescription('');
      setDownloadUrl('');
      setThumbnailBase64('');
      setSelectedFile(null);
      setCodeSnippet('');
      setShowSubmitModal(false);
      if (created.status === 'pending') {
        setStatusNotice('Pack uploaded! Permission request sent to ZayroBangladeshYT.');
        window.setTimeout(() => setStatusNotice(null), 5000);
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Network error while submitting pack.');
    } finally {
      setSubmitting(false);
      setUploadProgress(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-50">Mods, Schematics & Texture Packs</h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            {isPrivileged
              ? 'Upload packs directly — your uploads publish immediately without approval'
              : 'Download official Zayro Studio packs & resources (owner uploads only).'}
          </p>
        </div>

        {(Boolean(studioUser?.isOwner) || studioUser?.username?.toLowerCase() === 'zayrobangladeshyt') && (
          <button
            type="button"
            onClick={() => setShowSubmitModal(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Upload Pack
          </button>
        )}
      </div>

      {statusNotice && (
        <div className="px-4 py-3 rounded-lg bg-amber-950/40 border border-amber-700/50 text-xs text-amber-200">
          {statusNotice}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg">
          {RESOURCE_TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === tab
                  ? 'bg-cyan-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {tab === 'All' ? 'All Packs' : `${tab}s`}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search packs or authors..."
            className="w-full pl-9 pr-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="border border-slate-800 bg-slate-900/50 rounded-xl p-10 text-center space-y-2">
          <p className="text-sm font-medium text-slate-200">No resources uploaded yet.</p>
          <p className="text-xs text-slate-400">
            Upload a Mod, Schematic, or Texture Pack file (.zip, .mcpack, .schem) for web download.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filtered.map((pack) => {
            const downloadedBefore = studioUser.downloadedPackIds.includes(pack.id);
            const isPending = pack.status !== 'approved';
            const authorMember = members?.find((m) => m.id === pack.authorId);
            return (
              <article
                key={pack.id}
                className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden flex flex-col hover:border-slate-700 transition-colors"
              >
                <div className="aspect-[4/3] bg-slate-950 overflow-hidden">
                  <SafeImage src={pack.thumbnailUrl} alt={pack.title} className="w-full h-full object-cover" />
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                      <span className="text-cyan-400 font-medium">{pack.type}</span>
                      <span aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={() => onOpenPlayerProfile?.(pack.authorId)}
                        className="inline-flex items-center gap-1 truncate hover:text-cyan-300 transition-colors"
                      >
                        <span>@{pack.author}</span>
                        <AdminBadgeIcon username={pack.author} member={authorMember} ranks={ranks} />
                      </button>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{pack.downloads} downloads</span>
                      {pack.hasFile && pack.fileName && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-slate-300 truncate max-w-[140px]">
                            {pack.fileName} {pack.fileSize ? `(${formatFileSize(pack.fileSize)})` : ''}
                          </span>
                        </>
                      )}
                      {isPending && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-400 font-medium capitalize">{pack.status}</span>
                        </>
                      )}
                    </div>

                    <h3 className="text-base font-semibold text-slate-100 leading-snug">{pack.title}</h3>
                    <p className="text-xs sm:text-sm text-slate-400 leading-relaxed line-clamp-2">
                      <LinkifyText text={pack.description} />
                    </p>
                  </div>

                  <div className="space-y-2 pt-3 border-t border-slate-800/80">
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleDownload(pack)}
                        disabled={isPending || downloadingId === pack.id}
                        className="flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-xs hover:bg-cyan-400 disabled:opacity-50 transition-colors whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" />
                        {isPending
                          ? 'Awaiting Approval'
                          : downloadedBefore
                            ? 'Download Again'
                            : 'Download from Web'}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopy(pack)}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 font-medium text-xs hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
                      >
                        {copiedId === pack.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            Copy
                          </>
                        )}
                      </button>

                      {canDeleteAnyPack && confirmDeleteId !== pack.id && (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(pack.id)}
                          className="p-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-400 hover:text-rose-400 hover:border-rose-500/40 transition-colors shrink-0"
                          aria-label={`Delete ${pack.title}`}
                          title="Delete Pack (Admin)"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {canDeleteAnyPack && confirmDeleteId === pack.id && (
                      <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-rose-950/40 border border-rose-800/60 text-xs">
                        <span className="text-rose-200 truncate">Delete "{pack.title}"?</span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={deletingId === pack.id}
                            onClick={() => handleDeletePack(pack.id)}
                            className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white font-semibold disabled:opacity-50"
                          >
                            {deletingId === pack.id ? 'Deleting...' : 'Delete'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 rounded bg-slate-800 text-slate-300 hover:bg-slate-700"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Upload Pack Modal */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-slate-900 border border-slate-800 rounded-xl shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
              <div>
                <h3 className="text-base font-semibold text-slate-100">Upload Bloxd.io Resource</h3>
                <p className="text-xs text-slate-400">
                  {isPrivileged
                    ? 'Publishes instantly (no approval needed for you)'
                    : 'Sends permission request to ZayroBangladeshYT'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSubmitModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitPack} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Category</label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as ResourcePack['type'])}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                  >
                    <option value="Texture Pack">Texture Pack</option>
                    <option value="Schematic">Schematic</option>
                    <option value="Mod">Mod</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Pack Title</label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={64}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Neon Wool 16x"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Description</label>
                <textarea
                  rows={2}
                  maxLength={220}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe blocks, crosshair style, or schematic dimensions..."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-cyan-500 resize-none"
                />
              </div>

              {/* Direct Web Pack File Upload (up to 200 MB) */}
              <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileArchive className="w-4 h-4 text-cyan-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-200 truncate">
                        {selectedFile
                          ? `${selectedFile.name} (${formatFileSize(selectedFile.size)})`
                          : 'Attach Pack File (for direct web download)'}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        .zip, .mcpack, .schem, .json, .txt, .png (max 200 MB)
                      </div>
                    </div>
                  </div>
                  <label className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 hover:bg-slate-700 cursor-pointer whitespace-nowrap shrink-0">
                    {selectedFile ? 'Change File' : 'Choose File'}
                    <input
                      type="file"
                      accept=".zip,.mcpack,.mcaddon,.schem,.schematic,.json,.txt,.png,.jpg,.bloxd"
                      onChange={handlePackFilePick}
                      className="sr-only"
                    />
                  </label>
                </div>

                {uploadProgress !== null && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>Uploading pack file...</span>
                      <span className="font-mono tabular-nums">{uploadProgress}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-cyan-500 transition-all duration-150"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">External URL (optional)</label>
                  <input
                    type="url"
                    value={downloadUrl}
                    onChange={(e) => setDownloadUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                  />
                </div>

                <div className="flex flex-col justify-end">
                  <label className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 hover:bg-slate-700 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    {thumbnailBase64 ? 'Thumbnail Attached' : 'Upload Thumbnail'}
                    <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleThumbPick} className="sr-only" />
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Config / Code Snippet (optional)</label>
                <input
                  type="text"
                  maxLength={240}
                  value={codeSnippet}
                  onChange={(e) => setCodeSnippet(e.target.value)}
                  placeholder="Optional texture pack URL or schematic command"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs font-mono text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>

              {formError && <p className="text-xs text-rose-400">{formError}</p>}

              <button
                type="submit"
                disabled={submitting}
                className="w-full px-4 py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 disabled:opacity-60 transition-colors"
              >
                {submitting
                  ? 'Uploading...'
                  : isPrivileged
                    ? 'Publish Resource Now'
                    : 'Submit for Approval'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
