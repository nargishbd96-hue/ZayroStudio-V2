import React, { useMemo, useState } from 'react';
import {
  BookText,
  Check,
  ChevronRight,
  Copy,
  Download,
  Globe,
  Laptop,
  Lightbulb,
  Link2,
  Search,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import {
  ZAYRO_URL_DIRECTORY,
  ZayroUrlEntry,
} from '../lib/zayroProtocol';
import {
  MOBILE_TUTORIAL_SECTIONS,
  TUTORIAL_PATH_COMBINATIONS,
  TutorialHubKey,
  TutorialModeKey,
  TutorialRouteCombination,
  downloadMobileTutorialTxt,
  downloadTutorialTxt,
} from '../lib/studioTutorialTxt';

interface TutorialGuideModalProps {
  open: boolean;
  onClose: () => void;
  onDownloaded?: () => void;
}

const HUB_OPTIONS: Array<'All' | TutorialHubKey> = [
  'All',
  'Startup & Top Bar',
  'BloxdCut 3D Suite',
  'Bloxd Studio',
  'Zayro Studio',
  'Games Hub',
  'Windows Desktop Package',
];

const STATUS_CLASS_MAP: Record<TutorialRouteCombination['statusTag'], string> = {
  '100% Offline': 'text-amber-300 bg-amber-500/12 border-amber-500/35',
  'Offline + Online': 'text-[#00e5ff] bg-[#00e5ff]/12 border-[#00e5ff]/35',
  'Online Sync': 'text-emerald-300 bg-emerald-500/12 border-emerald-500/35',
  'Online Required': 'text-rose-300 bg-rose-500/12 border-rose-500/35',
  'Owner / Admin': 'text-violet-300 bg-violet-500/12 border-violet-500/35',
};

const URL_CATEGORIES: Array<'All' | ZayroUrlEntry['category']> = [
  'All',
  'Mode & Hubs',
  'BloxdCut 3D Suite',
  'Bloxd Studio',
  'Zayro Studio',
  'Games Hub',
  'Individual Games',
];

export const TutorialGuideModal: React.FC<TutorialGuideModalProps> = ({
  open,
  onClose,
  onDownloaded,
}) => {
  const [activeGuide, setActiveGuide] = useState<'routes' | 'urls' | 'mobile'>('routes');
  const [modeFilter, setModeFilter] = useState<'All' | TutorialModeKey>('All');
  const [hubFilter, setHubFilter] = useState<'All' | TutorialHubKey>('All');
  const [urlCategoryFilter, setUrlCategoryFilter] = useState<'All' | ZayroUrlEntry['category']>('All');
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const counts = useMemo(() => {
    const offline = TUTORIAL_PATH_COMBINATIONS.filter((i) => i.mode === 'Offline Mode').length;
    const online = TUTORIAL_PATH_COMBINATIONS.filter((i) => i.mode === 'Online Mode').length;
    const desktop = TUTORIAL_PATH_COMBINATIONS.filter((i) => i.mode === 'Desktop App').length;
    return {
      all: TUTORIAL_PATH_COMBINATIONS.length,
      offline,
      online,
      desktop,
    };
  }, []);

  const filteredRoutes = useMemo(() => {
    const q = query.trim().toLowerCase();
    const terms = q ? q.split(/\s+/).filter(Boolean) : [];
    return TUTORIAL_PATH_COMBINATIONS.filter((item) => {
      if (modeFilter !== 'All' && item.mode !== modeFilter) return false;
      if (hubFilter !== 'All' && item.hub !== hubFilter) return false;
      if (terms.length === 0) return true;
      const haystack = `${item.mode} ${item.hub} ${item.path} ${item.summary} ${item.statusTag}`.toLowerCase();
      return terms.every((t) => haystack.includes(t));
    });
  }, [modeFilter, hubFilter, query]);

  const filteredUrls = useMemo(() => {
    const q = query.trim().toLowerCase();
    const terms = q ? q.split(/\s+/).filter(Boolean) : [];
    return ZAYRO_URL_DIRECTORY.filter((entry) => {
      if (urlCategoryFilter !== 'All' && entry.category !== urlCategoryFilter) return false;
      if (terms.length === 0) return true;
      const hay = `${entry.url} ${entry.label} ${entry.description} ${entry.category} ${(entry.aliases || []).join(' ')}`.toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
  }, [urlCategoryFilter, query]);

  if (!open) return null;

  const handleCopyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
    } catch {
      // ignore clipboard restriction
    }
  };

  const handleCopyPath = async (item: TutorialRouteCombination) => {
    await handleCopyText(item.id, item.path);
  };

  const handleDownloadFull = () => {
    downloadTutorialTxt();
    onDownloaded?.();
  };

  const handleDownloadMobile = () => {
    downloadMobileTutorialTxt();
    onDownloaded?.();
  };

  return (
    <div
      className="fixed inset-0 z-[96] bg-black/85 flex items-center justify-center p-2.5 sm:p-5 safe-pt safe-pb"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Zayro Studio Tutorial Box"
    >
      <div
        className="w-full max-w-5xl max-h-[calc(100%-1rem)] sm:max-h-[92%] rounded-2xl bg-[#091017] border border-white/[0.14] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-3.5 sm:px-6 py-3 sm:py-4 bg-[#0f1822] border-b border-white/[0.08] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#00e5ff]/15 border border-[#00e5ff]/40 flex items-center justify-center shrink-0">
              {activeGuide === 'mobile' ? (
                <Smartphone className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-[#00e5ff]" />
              ) : activeGuide === 'urls' ? (
                <Link2 className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-emerald-400" />
              ) : (
                <BookText className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-[#00e5ff]" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-lg font-bold text-white truncate">
                {activeGuide === 'mobile'
                  ? 'Mobile Tutorial (9:16 Guide)'
                  : activeGuide === 'urls'
                    ? 'Direct zayro:// URL Directory'
                    : 'Tutorial Box — All Routes'}
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                {activeGuide === 'mobile'
                  ? `${MOBILE_TUTORIAL_SECTIONS.length} touch guides for Android & iPhone`
                  : activeGuide === 'urls'
                    ? `${ZAYRO_URL_DIRECTORY.length} direct URLs — type in the URL bar above Search`
                    : `${counts.all} route combinations · Offline, Online & .EXE`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={activeGuide === 'mobile' ? handleDownloadMobile : handleDownloadFull}
              className="tap-smooth inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-lg bg-[#00e5ff] hover:bg-[#49efff] text-slate-950 text-[11px] sm:text-xs font-bold whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">
                {activeGuide === 'mobile' ? 'Download Mobile .TXT' : 'Download Full .TXT'}
              </span>
              <span className="sm:hidden">.TXT</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="tap-smooth w-9 h-9 rounded-lg bg-[#16222f] hover:bg-[#1e2e3f] text-slate-300 hover:text-white inline-flex items-center justify-center shrink-0"
              aria-label="Close tutorial box"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Dedicated Guide Switcher: Full Map vs zayro:// URLs vs Mobile Tutorial */}
        <div className="px-3.5 sm:px-6 py-2.5 bg-[#0b131c] border-b border-white/[0.08] flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0">
          <button
            type="button"
            onClick={() => setActiveGuide('routes')}
            className={`tap-smooth flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold border whitespace-nowrap shrink-0 ${
              activeGuide === 'routes'
                ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                : 'bg-[#101a24] border-white/[0.08] text-slate-300 hover:text-white'
            }`}
          >
            <Laptop className="w-3.5 h-3.5 shrink-0" />
            <span>All Routes ({counts.all})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveGuide('urls')}
            className={`tap-smooth flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold border whitespace-nowrap shrink-0 ${
              activeGuide === 'urls'
                ? 'bg-gradient-to-r from-emerald-400 to-cyan-400 border-emerald-200 text-slate-950'
                : 'bg-[#101a24] border-white/[0.08] text-emerald-300 hover:border-emerald-400/50'
            }`}
          >
            <Link2 className="w-3.5 h-3.5 shrink-0" />
            <span>zayro:// URLs ({ZAYRO_URL_DIRECTORY.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveGuide('mobile')}
            className={`tap-smooth flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold border whitespace-nowrap shrink-0 ${
              activeGuide === 'mobile'
                ? 'bg-[#00e5ff] border-[#49efff] text-slate-950'
                : 'bg-[#101a24] border-white/[0.08] text-cyan-200 hover:border-[#00e5ff]/45'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5 shrink-0" />
            <span>Mobile Tutorial (9:16)</span>
          </button>
        </div>

        {activeGuide === 'mobile' ? (
          /* Dedicated Mobile Touch Tutorial View */
          <div className="flex-1 min-h-0 smooth-scroll p-3.5 sm:p-5 space-y-3">
            <div className="rounded-xl bg-gradient-to-r from-[#0c1e2e] via-[#0e1b28] to-[#0a1d1a] border border-[#00e5ff]/35 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="font-display text-sm sm:text-base font-bold text-white">
                  Zayro Studio Mobile Guide (Android &amp; iPhone)
                </div>
                <p className="text-[11px] sm:text-xs text-slate-300 leading-relaxed">
                  Portrait runs strictly inside <strong className="text-[#00e5ff]">9:16</strong> with thumb-friendly navigation; rotate sideways for <strong className="text-emerald-300">16:9</strong> desktop studio view.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadMobile}
                className="tap-smooth inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#00e5ff]/15 hover:bg-[#00e5ff]/25 border border-[#00e5ff]/50 text-xs font-bold text-[#99f6ff] whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Save Mobile .TXT</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {MOBILE_TUTORIAL_SECTIONS.map((sec, idx) => (
                <article
                  key={sec.id}
                  className="rounded-xl bg-[#0d1620] border border-white/[0.08] p-3.5 sm:p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#00e5ff] font-mono">
                        {String(idx + 1).padStart(2, '0')} · {sec.badge}
                      </span>
                    </div>
                    <h3 className="font-display text-xs sm:text-sm font-bold text-white leading-snug">
                      {sec.title}
                    </h3>
                    <ol className="space-y-1.5 text-[11px] sm:text-xs text-slate-300 leading-relaxed list-decimal list-inside">
                      {sec.steps.map((step, sIdx) => (
                        <li key={`${sec.id}-s-${sIdx}`}>{step}</li>
                      ))}
                    </ol>
                  </div>
                  <div className="pt-2.5 border-t border-white/[0.07] flex items-start gap-2 text-[11px] text-amber-200">
                    <Lightbulb className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                    <span>{sec.tip}</span>
                  </div>
                </article>
              ))}
            </div>
          </div>
        ) : activeGuide === 'urls' ? (
          <>
            <div className="px-3.5 sm:px-6 py-3 bg-[#0b131c] border-b border-white/[0.07] space-y-2.5 shrink-0">
              <div className="rounded-xl bg-gradient-to-r from-[#091f1b] via-[#0a1b24] to-[#0a1929] border border-emerald-400/35 px-3.5 py-2.5 text-[11px] sm:text-xs text-slate-200">
                Type or paste any URL into the <strong className="text-emerald-300">zayro:// URL Bar</strong> directly above the Search box to jump straight to that tool or game. Example:{' '}
                <code className="font-mono text-emerald-300 break-all">
                  zayro://offline_mode/bloxd_studio/creator_studio/texture_maker
                </code>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-emerald-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search zayro:// URLs... (texture_maker, ludo_king, skin_converter)"
                  className="w-full h-10 pl-9 pr-8 rounded-lg bg-[#070d14] border border-emerald-500/25 focus:border-emerald-400/70 focus:outline-none text-xs sm:text-sm text-slate-100 placeholder:text-slate-500"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                    aria-label="Clear filter"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {URL_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setUrlCategoryFilter(cat)}
                    className={`tap-smooth px-2.5 py-1 rounded-md text-[11px] font-semibold border whitespace-nowrap shrink-0 ${
                      urlCategoryFilter === cat
                        ? 'bg-emerald-400 border-emerald-300 text-slate-950 font-bold'
                        : 'bg-[#081018] border-white/[0.08] text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    {cat === 'All' ? 'All URLs' : cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 min-h-0 smooth-scroll p-3.5 sm:p-5 space-y-2">
              {filteredUrls.length === 0 ? (
                <div className="py-12 text-center space-y-2 text-slate-400 text-sm">
                  <p>No URLs matched "{query}".</p>
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      setUrlCategoryFilter('All');
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-[#14212e] text-xs font-semibold text-emerald-300"
                  >
                    Reset Filters
                  </button>
                </div>
              ) : (
                filteredUrls.map((entry) => {
                  const isCopied = copiedId === entry.id;
                  return (
                    <div
                      key={entry.id}
                      className="rounded-xl bg-[#0d1620] border border-white/[0.08] hover:border-emerald-400/40 px-3 sm:px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition-colors"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="font-mono text-[11px] sm:text-xs font-bold text-emerald-300 break-all">
                          {entry.url}
                        </div>
                        <div className="text-[11px] text-slate-300 font-semibold">
                          {entry.label}
                          <span className="text-slate-500 font-normal"> · {entry.description}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono border border-cyan-500/30 bg-cyan-500/10 text-cyan-200 whitespace-nowrap">
                          {entry.category}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleCopyText(entry.id, entry.url)}
                          className="tap-smooth inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#14202d] hover:bg-[#1b2c3d] border border-white/[0.08] text-[11px] font-medium text-slate-200 whitespace-nowrap"
                          title="Copy zayro:// URL"
                        >
                          {isCopied ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-400" />
                              <span className="text-emerald-300">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3 text-slate-400" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </>
        ) : (
          <>
            {/* Search + Filter Controls */}
            <div className="px-3.5 sm:px-6 py-3 bg-[#0b131c] border-b border-white/[0.07] space-y-2.5 shrink-0">
              <div className="flex flex-col md:flex-row md:items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#00e5ff] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search path... (thumbnail, texture, ludo, glb)"
                    className="w-full h-10 pl-9 pr-8 rounded-lg bg-[#070d14] border border-white/[0.1] focus:border-[#00e5ff]/60 focus:outline-none text-xs sm:text-sm text-slate-100 placeholder:text-slate-500"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                      aria-label="Clear filter"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
                  <button
                    type="button"
                    onClick={() => setModeFilter('All')}
                    className={`tap-smooth px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-xs font-semibold border whitespace-nowrap shrink-0 ${
                      modeFilter === 'All'
                        ? 'bg-[#00e5ff] border-[#00e5ff] text-slate-950 font-bold'
                        : 'bg-[#0f1822] border-white/[0.08] text-slate-300 hover:text-white'
                    }`}
                  >
                    All ({counts.all})
                  </button>
                  <button
                    type="button"
                    onClick={() => setModeFilter('Offline Mode')}
                    className={`tap-smooth inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-xs font-semibold border whitespace-nowrap shrink-0 ${
                      modeFilter === 'Offline Mode'
                        ? 'bg-amber-400 border-amber-300 text-slate-950 font-bold'
                        : 'bg-[#0f1822] border-white/[0.08] text-amber-300 hover:border-amber-400/50'
                    }`}
                  >
                    <WifiOff className="w-3.5 h-3.5" />
                    <span>Offline ({counts.offline})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setModeFilter('Online Mode')}
                    className={`tap-smooth inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-xs font-semibold border whitespace-nowrap shrink-0 ${
                      modeFilter === 'Online Mode'
                        ? 'bg-emerald-400 border-emerald-300 text-slate-950 font-bold'
                        : 'bg-[#0f1822] border-white/[0.08] text-emerald-300 hover:border-emerald-400/50'
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>Online ({counts.online})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setModeFilter('Desktop App')}
                    className={`tap-smooth inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-xs font-semibold border whitespace-nowrap shrink-0 ${
                      modeFilter === 'Desktop App'
                        ? 'bg-cyan-400 border-cyan-300 text-slate-950 font-bold'
                        : 'bg-[#0f1822] border-white/[0.08] text-cyan-300 hover:border-cyan-400/50'
                    }`}
                  >
                    <Laptop className="w-3.5 h-3.5" />
                    <span>.EXE ({counts.desktop})</span>
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {HUB_OPTIONS.map((hub) => (
                  <button
                    key={hub}
                    type="button"
                    onClick={() => setHubFilter(hub)}
                    className={`tap-smooth px-2.5 py-1 rounded-md text-[11px] font-semibold border whitespace-nowrap shrink-0 ${
                      hubFilter === hub
                        ? 'bg-slate-100 border-white text-slate-950'
                        : 'bg-[#081018] border-white/[0.08] text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    {hub === 'All' ? 'All Hubs' : hub}
                  </button>
                ))}
              </div>
            </div>

            {/* Scrollable Route List */}
            <div className="flex-1 min-h-0 smooth-scroll p-3.5 sm:p-5 space-y-2.5">
              {filteredRoutes.length === 0 ? (
                <div className="py-12 text-center space-y-2 text-slate-400 text-sm">
                  <p>No routes matched "{query}".</p>
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      setModeFilter('All');
                      setHubFilter('All');
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-[#14212e] text-xs font-semibold text-[#00e5ff]"
                  >
                    Reset Filters
                  </button>
                </div>
              ) : (
                filteredRoutes.map((item) => {
                  const segments = item.path.split(' > ');
                  const isCopied = copiedId === item.id;
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl bg-[#0d1620] border border-white/[0.08] hover:border-[#00e5ff]/35 px-3 sm:px-3.5 py-2.5 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-colors"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1 text-[11px] sm:text-xs font-semibold">
                          {segments.map((seg, idx) => (
                            <React.Fragment key={`${item.id}-seg-${idx}`}>
                              {idx > 0 && (
                                <ChevronRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                              )}
                              <span
                                className={
                                  idx === 0
                                    ? item.mode === 'Offline Mode'
                                      ? 'text-amber-300'
                                      : item.mode === 'Online Mode'
                                        ? 'text-emerald-300'
                                        : 'text-cyan-300'
                                    : idx === segments.length - 1
                                      ? 'text-white font-bold'
                                      : 'text-slate-300'
                                }
                              >
                                {seg}
                              </span>
                            </React.Fragment>
                          ))}
                        </div>
                        <p className="text-[11px] sm:text-xs text-slate-400 leading-relaxed">
                          {item.summary}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold border whitespace-nowrap ${
                            STATUS_CLASS_MAP[item.statusTag]
                          }`}
                        >
                          {item.statusTag}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleCopyPath(item)}
                          className="tap-smooth inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#14202d] hover:bg-[#1b2c3d] border border-white/[0.08] text-[11px] font-medium text-slate-200 whitespace-nowrap"
                          title="Copy full route path"
                        >
                          {isCopied ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-400" />
                              <span className="text-emerald-300">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3 text-slate-400" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}

        {/* Footer */}
        <div className="px-3.5 sm:px-6 py-2.5 sm:py-3 bg-[#0f1822] border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-2 shrink-0 text-[11px] sm:text-xs text-slate-400">
          <span className="truncate">
            {activeGuide === 'mobile' ? (
              <>
                <strong className="text-white font-mono">{MOBILE_TUTORIAL_SECTIONS.length}</strong> mobile sections · 9:16 &amp; 16:9 ready
              </>
            ) : activeGuide === 'urls' ? (
              <>
                Showing <strong className="text-white font-mono">{filteredUrls.length}</strong> /{' '}
                <strong className="text-white font-mono">{ZAYRO_URL_DIRECTORY.length}</strong> zayro:// URLs
              </>
            ) : (
              <>
                Showing <strong className="text-white font-mono">{filteredRoutes.length}</strong> /{' '}
                <strong className="text-white font-mono">{counts.all}</strong> routes
              </>
            )}
          </span>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={handleDownloadMobile}
              className="tap-smooth inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#162330] hover:bg-[#1e3042] border border-[#00e5ff]/35 text-[11px] font-semibold text-[#99f6ff] whitespace-nowrap"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Mobile .TXT</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadFull}
              className="tap-smooth inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#162330] hover:bg-[#1e3042] border border-emerald-500/35 text-[11px] font-semibold text-emerald-300 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Full .TXT</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="tap-smooth px-3 py-1.5 rounded-lg bg-[#16222f] hover:bg-[#1e2d3e] text-[11px] sm:text-xs font-semibold text-slate-200"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
