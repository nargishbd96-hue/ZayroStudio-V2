import React, { useMemo, useState } from 'react';
import { BookOpen, Clock, Plus, Search, Trash2, X } from 'lucide-react';
import {
  RankDefinition,
  StudioUserPublic,
  WikiArticle,
  WikiCategory,
} from '../types';
import { useAuth } from '../context/AuthContext';
import { AdminBadgeIcon } from './AdminBadgeIcon';
import { LinkifyText } from './LinkifyText';
import { createWikiFirestore, deleteWikiFirestore } from '../lib/firestoreOnline';

interface WikiSectionProps {
  articles: WikiArticle[];
  members: StudioUserPublic[];
  ranks: RankDefinition[];
  onArticleCreated: (article: WikiArticle) => void;
  onArticleDeleted: (id: string) => void;
  onOpenPlayerProfile?: (userId: string) => void;
}

const WIKI_CATEGORIES: Array<'All' | WikiCategory> = [
  'All',
  'Bloxd.io',
  'Mods & Packs',
  'BedWars',
  'Survival',
  'Tutorials',
  'Other',
];

function renderWikiBlocks(content: string): React.ReactNode[] {
  const lines = content.split(/\r?\n/);
  const nodes: React.ReactNode[] = [];
  let listItems: string[] = [];
  let listKey = 0;

  const flushList = () => {
    if (listItems.length === 0) return;
    nodes.push(
      <ul key={`list-${listKey++}`} className="list-disc pl-5 space-y-1.5 text-sm text-slate-300">
        {listItems.map((item, idx) => (
          <li key={idx} className="leading-relaxed">
            <LinkifyText text={item} />
          </li>
        ))}
      </ul>
    );
    listItems = [];
  };

  lines.forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (!line) {
      flushList();
      return;
    }
    if (line.startsWith('## ') || line.startsWith('# ')) {
      flushList();
      const heading = line.replace(/^#{1,3}\s+/, '');
      nodes.push(
        <h4 key={`h-${index}`} className="text-base font-bold text-slate-100 pt-2">
          {heading}
        </h4>
      );
      return;
    }
    if (line.startsWith('- ') || line.startsWith('* ')) {
      listItems.push(line.slice(2).trim());
      return;
    }
    flushList();
    nodes.push(
      <p key={`p-${index}`} className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">
        <LinkifyText text={line} />
      </p>
    );
  });

  flushList();
  return nodes;
}

export const WikiSection: React.FC<WikiSectionProps> = ({
  articles,
  members,
  ranks,
  onArticleCreated,
  onArticleDeleted,
  onOpenPlayerProfile,
}) => {
  const { studioUser, permissions, isOfflineMode } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState<'All' | WikiCategory>('All');
  const [search, setSearch] = useState('');
  const [activeArticle, setActiveArticle] = useState<WikiArticle | null>(null);
  const [writeOpen, setWriteOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<WikiCategory>('Bloxd.io');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const canAutoApprove = Boolean(
    studioUser?.isOwner || permissions.isAdmin || permissions.canApprove
  );
  const canModerate = Boolean(
    studioUser?.isOwner || permissions.isAdmin || permissions.canModerate
  );

  const visibleArticles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return articles.filter((a) => {
      if (a.status === 'rejected' && a.authorId !== studioUser?.id && !canModerate) {
        return false;
      }
      if (selectedCategory !== 'All' && a.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q) ||
        a.content.toLowerCase().includes(q) ||
        a.authorUsername.toLowerCase().includes(q)
      );
    });
  }, [articles, selectedCategory, search, studioUser?.id, canModerate]);

  const handleSubmitWiki = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      if (isOfflineMode) {
        const localCreated: WikiArticle = {
          id: `offline-wiki-${Date.now()}`,
          title: title.trim(),
          category,
          summary: summary.trim(),
          content: content.trim(),
          authorId: studioUser?.id || 'offline-local-user',
          authorName: studioUser?.name || 'Offline Creator',
          authorUsername: studioUser?.username || 'LocalStudio',
          status: 'approved',
          createdAt: new Date().toISOString(),
        };
        onArticleCreated(localCreated);
        setTitle('');
        setSummary('');
        setContent('');
        setWriteOpen(false);
        setNotice(`Wiki article "${localCreated.title}" saved locally (Offline Mode).`);
        return;
      }
      if (!studioUser) return;
      const created = await createWikiFirestore(studioUser, canAutoApprove, {
        title,
        category,
        summary,
        content,
      });
      onArticleCreated(created);
      setTitle('');
      setSummary('');
      setContent('');
      setWriteOpen(false);
      if (created.status === 'approved') {
        setNotice(`Wiki article "${created.title}" published live!`);
      } else {
        setNotice('Wiki article submitted! Waiting for ZayroBangladeshYT approval.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save wiki article.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (articleId: string) => {
    if (isOfflineMode) {
      onArticleDeleted(articleId);
      if (activeArticle?.id === articleId) {
        setActiveArticle(null);
      }
      return;
    }
    try {
      await deleteWikiFirestore(articleId);
      onArticleDeleted(articleId);
      if (activeArticle?.id === articleId) {
        setActiveArticle(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete wiki article.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-50 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-cyan-400" />
            Zayro Studio Wiki
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Guides, tutorials, pack documentation, and Bloxd.io knowledge written by Zayro and approved contributors
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setError(null);
            setWriteOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Write Wiki
        </button>
      </div>

      {notice && (
        <div className="px-4 py-3 rounded-lg bg-cyan-950/40 border border-cyan-800/60 text-xs text-cyan-200">
          {notice}
        </div>
      )}

      {/* Search & Category Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {WIKI_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                selectedCategory === cat
                  ? 'bg-cyan-500 text-slate-950 font-semibold'
                  : 'bg-slate-900 border border-slate-800 text-slate-300 hover:text-slate-100'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search wiki guides..."
            className="w-full pl-9 pr-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs sm:text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
          />
        </div>
      </div>

      {/* Articles Grid */}
      {visibleArticles.length === 0 ? (
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-12 text-center space-y-3">
          <BookOpen className="w-8 h-8 text-slate-600 mx-auto" />
          <p className="text-sm font-medium text-slate-200">
            No wiki guides match your view yet.
          </p>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Write a guide about Bloxd.io strategies, texture packs, schematics, or server tips.
          </p>
          <button
            type="button"
            onClick={() => setWriteOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-800 border border-slate-700 text-xs font-medium text-cyan-300 hover:bg-slate-700"
          >
            <Plus className="w-3.5 h-3.5" />
            Write First Wiki Article
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {visibleArticles.map((article) => {
            const authorMember = members.find((m) => m.id === article.authorId);
            const canDelete = canModerate || article.authorId === studioUser?.id;

            return (
              <article
                key={article.id}
                className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-slate-700 transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-cyan-400">{article.category}</span>
                    {article.status === 'pending' && (
                      <span className="inline-flex items-center gap-1 text-amber-400 font-medium">
                        <Clock className="w-3 h-3" />
                        Pending Approval
                      </span>
                    )}
                    {article.status === 'rejected' && (
                      <span className="text-rose-400 font-medium">Rejected</span>
                    )}
                  </div>

                  <h3
                    onClick={() => setActiveArticle(article)}
                    className="text-base font-bold text-slate-50 leading-snug cursor-pointer hover:text-cyan-300 transition-colors"
                  >
                    {article.title}
                  </h3>

                  <p className="text-xs text-slate-400 leading-relaxed line-clamp-3">
                    <LinkifyText text={article.summary} />
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-800 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5 text-xs text-slate-400 min-w-0">
                    <button
                      type="button"
                      onClick={() => onOpenPlayerProfile?.(article.authorId)}
                      className="truncate font-medium text-slate-200 hover:text-cyan-300 transition-colors"
                    >
                      {article.authorName}
                    </button>
                    <AdminBadgeIcon
                      username={article.authorUsername}
                      member={authorMember}
                      ranks={ranks}
                    />
                    <span>·</span>
                    <span className="font-mono tabular-nums text-[11px] shrink-0">
                      {new Date(article.createdAt).toLocaleDateString()}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setActiveArticle(article)}
                      className="px-2.5 py-1 rounded-md bg-slate-800 border border-slate-700 text-xs font-medium text-cyan-300 hover:bg-slate-700 whitespace-nowrap"
                    >
                      Read
                    </button>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => handleDelete(article.id)}
                        className="p-1.5 rounded-md text-slate-500 hover:text-rose-400 hover:bg-slate-800"
                        aria-label={`Delete ${article.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Article Reader Modal */}
      {activeArticle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl max-h-[85vh] bg-slate-900 border border-slate-800 rounded-xl shadow-2xl flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-800 flex items-start justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <div className="text-xs font-medium text-cyan-400">
                  {activeArticle.category}
                  {activeArticle.status !== 'approved' && (
                    <span className="ml-2 text-amber-400 capitalize">· {activeArticle.status}</span>
                  )}
                </div>
                <h3 className="text-lg font-bold text-slate-50">{activeArticle.title}</h3>
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <span>By</span>
                  <button
                    type="button"
                    onClick={() => {
                      const targetId = activeArticle.authorId;
                      setActiveArticle(null);
                      onOpenPlayerProfile?.(targetId);
                    }}
                    className="text-cyan-300 hover:underline"
                  >
                    {activeArticle.authorName}
                  </button>
                  <AdminBadgeIcon
                    username={activeArticle.authorUsername}
                    member={members.find((m) => m.id === activeArticle.authorId)}
                    ranks={ranks}
                    showText
                  />
                  <span>·</span>
                  <span className="font-mono tabular-nums">
                    {new Date(activeArticle.createdAt).toLocaleDateString()}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveArticle(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-3">
              {renderWikiBlocks(activeArticle.content)}
            </div>
          </div>
        </div>
      )}

      {/* Write Wiki Modal */}
      {writeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-xl bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-100">Write Wiki Guide</h3>
              <button
                type="button"
                onClick={() => setWriteOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitWiki} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Title</label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={90}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Best BedWars Rush Tips"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as WikiCategory)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                  >
                    {WIKI_CATEGORIES.filter((c) => c !== 'All').map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Short Summary (optional)
                </label>
                <input
                  type="text"
                  maxLength={220}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Quick 1-line overview for the Wiki list"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Wiki Content (supports ## Headings and - bullet points)
                </label>
                <textarea
                  required
                  minLength={10}
                  maxLength={8000}
                  rows={8}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder={'## Getting Started\n- Explain the steps clearly\n- Add tips, commands, or pack instructions'}
                  className="w-full px-3 py-2.5 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div className="text-xs text-slate-400">
                {canAutoApprove
                  ? 'Published immediately (ZayroBangladeshYT / Approved Admin).'
                  : 'Submits to ZayroBangladeshYT for approval before going public.'}
              </div>

              {error && <p className="text-xs text-rose-400">{error}</p>}

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setWriteOpen(false)}
                  className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300 text-xs font-medium hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-xs hover:bg-cyan-400 disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : canAutoApprove ? 'Publish Wiki' : 'Submit for Approval'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
