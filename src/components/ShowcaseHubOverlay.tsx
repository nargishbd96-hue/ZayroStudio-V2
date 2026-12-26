import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  BarChart3,
  BookText,
  Clock,
  Download,
  Eye,
  Film,
  Gamepad2,
  Globe,
  Link2,
  Monitor,
  Play,
  RotateCcw,
  Smartphone,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';
import {
  StudioAnalyticsSnapshot,
  formatDurationCompact,
  getLast7DaysSeries,
  loadStudioAnalytics,
  recordTutorialOpen,
  resetStudioAnalytics,
} from '../lib/studioAnalytics';
import { StudioTrailerPlayer } from './StudioTrailerPlayer';
import {
  downloadMobileTutorialTxt,
  downloadTutorialTxt,
} from '../lib/studioTutorialTxt';
import { ZAYRO_URL_DIRECTORY } from '../lib/zayroProtocol';

export type ShowcaseTab = 'trailer' | 'analytics' | 'tutorial';

interface ShowcaseHubOverlayProps {
  open: boolean;
  initialTab?: ShowcaseTab;
  onClose: () => void;
  onLaunchUrl?: (url: string) => void;
  onOpenTutorialModal?: () => void;
}

const HUB_META: Array<{ id: keyof StudioAnalyticsSnapshot['hubVisits']; label: string; color: string }> = [
  { id: 'bloxdcut', label: 'BloxdCut 3D Suite', color: '#00e5ff' },
  { id: 'bloxd', label: 'Bloxd Studio', color: '#10b981' },
  { id: 'zayro', label: 'Zayro Studio', color: '#38bdf8' },
  { id: 'games', label: 'Games Hub', color: '#f59e0b' },
  { id: 'showcase', label: 'Trailer & Analytics', color: '#a855f7' },
];

export const ShowcaseHubOverlay: React.FC<ShowcaseHubOverlayProps> = ({
  open,
  initialTab = 'trailer',
  onClose,
  onLaunchUrl,
  onOpenTutorialModal,
}) => {
  const [tab, setTab] = useState<ShowcaseTab>(initialTab);
  const [analytics, setAnalytics] = useState<StudioAnalyticsSnapshot>(() => loadStudioAnalytics());
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab, open]);

  useEffect(() => {
    if (!open) return;
    const refresh = () => setAnalytics(loadStudioAnalytics());
    refresh();
    window.addEventListener('zayro:analytics-updated', refresh);
    const id = window.setInterval(refresh, 5000);
    return () => {
      window.removeEventListener('zayro:analytics-updated', refresh);
      window.clearInterval(id);
    };
  }, [open]);

  const series7d = useMemo(() => getLast7DaysSeries(analytics), [analytics]);
  const maxDayViews = Math.max(1, ...series7d.map((d) => d.views));

  const maxHubVisits = useMemo(
    () => Math.max(1, ...HUB_META.map((h) => analytics.hubVisits[h.id] || 0)),
    [analytics.hubVisits]
  );

  const totalModeHits = Math.max(1, analytics.modeUsage.offline + analytics.modeUsage.online);
  const offlinePct = Math.round((analytics.modeUsage.offline / totalModeHits) * 100);
  const onlinePct = 100 - offlinePct;

  const totalFrameHits = Math.max(
    1,
    analytics.frameUsage['16:9'] + analytics.frameUsage['9:16'] + analytics.frameUsage.wide
  );

  const topTabs = useMemo(() => {
    return Object.entries(analytics.tabVisits)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  }, [analytics.tabVisits]);

  if (!open) return null;

  const handleOpenFullTutorial = () => {
    recordTutorialOpen('Showcase Hub');
    onOpenTutorialModal?.();
  };

  return (
    <div
      className="fixed inset-0 z-[85] bg-[#04080f] app-stage"
      role="dialog"
      aria-modal="true"
      aria-label="Zayro Studio Trailer, Analytics and Tutorial Hub"
    >
      <div className="app-aspect-frame bg-[#050a11]">
        {/* Top Navigation Bar */}
        <header className="h-13 shrink-0 px-3 sm:px-5 bg-[#07111c] border-b border-cyan-500/25 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="tap-smooth inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-white whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Back to Hubs</span>
            </button>
            <div className="min-w-0">
              <h2 className="font-display text-xs sm:text-base font-bold text-white truncate flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                <span>Trailer, Analytics &amp; Tutorial</span>
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/45 text-[10px] font-mono font-bold text-emerald-300">
              <Eye className="w-3 h-3" />
              {analytics.totalViews.toLocaleString()} Views
            </span>
            <button
              type="button"
              onClick={onClose}
              className="tap-smooth w-8 h-8 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white inline-flex items-center justify-center"
              aria-label="Close Showcase Hub"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Sub-Tab Bar */}
        <div className="shrink-0 px-3 sm:px-5 py-2 bg-[#070f19] border-b border-white/[0.08] flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {[
            { id: 'trailer' as const, label: 'Official Trailer (7.5m)', icon: Film, activeClass: 'bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 border-cyan-200' },
            { id: 'analytics' as const, label: `Analytics & Views (${analytics.totalViews})`, icon: BarChart3, activeClass: 'bg-emerald-400 text-slate-950 border-emerald-200' },
            { id: 'tutorial' as const, label: 'Complete Tutorial', icon: BookText, activeClass: 'bg-violet-400 text-slate-950 border-violet-200' },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`tap-smooth inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold border whitespace-nowrap shrink-0 ${
                  active
                    ? item.activeClass
                    : 'bg-[#0c1622] border-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Main Scrollable Content */}
        <div className="flex-1 min-h-0 smooth-scroll p-3 sm:p-5">
          <div className="max-w-6xl mx-auto space-y-4">
            {/* Compact Hero Card with Official Studio Thumbnail & Description */}
            <div className="rounded-2xl bg-gradient-to-r from-[#081523] via-[#071a20] to-[#0d1024] border border-cyan-400/30 p-3 sm:p-4 flex flex-col md:flex-row items-center gap-3.5 sm:gap-5 shadow-[0_12px_40px_rgba(0,229,255,0.08)]">
              <div className="w-full md:w-56 aspect-video rounded-xl overflow-hidden border border-cyan-400/40 shrink-0 relative bg-slate-950">
                <img
                  src="/assets/aistudio/image_f1ab0989.png"
                  alt="Zayro Studio Official Thumbnail"
                  className="w-full h-full object-cover"
                />
                <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-slate-950/85 border border-emerald-400/50 text-[9px] font-mono font-bold text-emerald-300">
                  v2.0 OFFICIAL
                </span>
              </div>
              <div className="flex-1 min-w-0 space-y-1.5 text-center md:text-left">
                <h3 className="font-display text-sm sm:text-xl font-bold text-white">
                  Zayro Studio — The Best Bloxd.io Tool Forever
                </h3>
                <p className="text-[11px] sm:text-xs text-slate-300 leading-relaxed">
                  Create 3D voxel animations, custom texture packs, skins &amp; thumbnails, play 17+ HD offline and live P2P multiplayer games, navigate with instant <code className="font-mono text-emerald-300">zayro://</code> URLs, and track real app views &amp; analytics — all inside one dark-neon studio.
                </p>
                <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 pt-1">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/35 text-[10px] font-mono text-cyan-200">
                    <Play className="w-3 h-3" /> Trailer Plays: {analytics.trailerPlays}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/35 text-[10px] font-mono text-emerald-200">
                    <Link2 className="w-3 h-3" /> URL Jumps: {analytics.urlNavigations}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/35 text-[10px] font-mono text-amber-200">
                    <Gamepad2 className="w-3 h-3" /> Games Played: {analytics.gamesLaunched}
                  </span>
                </div>
              </div>
            </div>

            {tab === 'trailer' && (
              <StudioTrailerPlayer
                totalAppViews={analytics.totalViews}
                onLaunchUrl={(url) => {
                  onClose();
                  onLaunchUrl?.(url);
                }}
                onOpenTutorial={handleOpenFullTutorial}
                onOpenAnalytics={() => setTab('analytics')}
              />
            )}

            {tab === 'analytics' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm sm:text-base font-bold text-white flex items-center gap-2">
                      <Activity className="w-4 h-4 text-emerald-400" />
                      Live App Views &amp; Analytics
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Real persistent tracking saved locally on this device (zero external server required).
                    </p>
                  </div>
                  {confirmReset ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setAnalytics(resetStudioAnalytics());
                          setConfirmReset(false);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-rose-500 text-white text-[11px] font-bold"
                      >
                        Confirm Reset
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 text-[11px]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmReset(true)}
                      className="tap-smooth inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-rose-400/50 text-[11px] font-semibold text-slate-300"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset Stats</span>
                    </button>
                  )}
                </div>

                {/* KPI Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  {[
                    { label: 'Total Views', value: analytics.totalViews.toLocaleString(), color: 'text-cyan-300', border: 'border-cyan-400/35', icon: Eye },
                    { label: 'Sessions', value: analytics.sessions.toLocaleString(), color: 'text-emerald-300', border: 'border-emerald-400/35', icon: Activity },
                    { label: 'Active Time', value: formatDurationCompact(analytics.totalSecondsActive), color: 'text-sky-300', border: 'border-sky-400/35', icon: Clock },
                    { label: 'Trailer Views', value: `${analytics.trailerPlays} (${analytics.trailerCompletions} full)`, color: 'text-violet-300', border: 'border-violet-400/35', icon: Film },
                    { label: 'URL Jumps', value: analytics.urlNavigations.toLocaleString(), color: 'text-teal-300', border: 'border-teal-400/35', icon: Link2 },
                    { label: 'Games Played', value: analytics.gamesLaunched.toLocaleString(), color: 'text-amber-300', border: 'border-amber-400/35', icon: Gamepad2 },
                  ].map((kpi) => {
                    const Icon = kpi.icon;
                    return (
                      <div
                        key={kpi.label}
                        className={`rounded-xl bg-[#09131f] border ${kpi.border} p-3 space-y-1`}
                      >
                        <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-400">
                          <Icon className={`w-3.5 h-3.5 ${kpi.color}`} />
                          <span>{kpi.label}</span>
                        </div>
                        <div className={`font-mono text-base sm:text-lg font-bold ${kpi.color}`}>
                          {kpi.value}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* 7-Day Views Bar Chart + Hub Popularity */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
                  <div className="lg:col-span-7 rounded-2xl bg-[#08121d] border border-white/[0.08] p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="font-display text-xs sm:text-sm font-bold text-white">
                        Last 7 Days App Views
                      </h4>
                      <span className="text-[10px] font-mono text-emerald-300">LIVE LOCAL LOG</span>
                    </div>
                    <div className="h-40 flex items-end justify-between gap-2 pt-4">
                      {series7d.map((day) => {
                        const hPct = Math.max(8, Math.round((day.views / maxDayViews) * 100));
                        return (
                          <div key={day.date} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                            <span className="font-mono text-[10px] text-cyan-300 font-bold">
                              {day.views}
                            </span>
                            <div
                              className="w-full max-w-[44px] rounded-t-lg bg-gradient-to-t from-emerald-500/80 via-cyan-400 to-sky-300 shadow-[0_0_16px_rgba(34,211,238,0.3)] transition-all duration-300"
                              style={{ height: `${day.views === 0 ? 6 : hPct}%`, opacity: day.views === 0 ? 0.25 : 1 }}
                            />
                            <span className="text-[10px] font-mono text-slate-400">{day.label}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="lg:col-span-5 rounded-2xl bg-[#08121d] border border-white/[0.08] p-4 space-y-3">
                    <h4 className="font-display text-xs sm:text-sm font-bold text-white">
                      Hub Popularity
                    </h4>
                    <div className="space-y-2.5">
                      {HUB_META.map((h) => {
                        const count = analytics.hubVisits[h.id] || 0;
                        const pct = Math.round((count / maxHubVisits) * 100);
                        return (
                          <div key={h.id} className="space-y-1">
                            <div className="flex justify-between text-[11px]">
                              <span className="text-slate-200 font-medium">{h.label}</span>
                              <span className="font-mono text-slate-400">{count}</span>
                            </div>
                            <div className="h-2 rounded-full bg-slate-900 overflow-hidden">
                              <div
                                className="h-full rounded-full transition-all duration-300"
                                style={{
                                  width: `${count === 0 ? 2 : Math.max(8, pct)}%`,
                                  backgroundColor: h.color,
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Mode Split, Frame Split & Top Tabs + Recent Activity */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
                  <div className="lg:col-span-5 space-y-3.5">
                    <div className="rounded-2xl bg-[#08121d] border border-white/[0.08] p-4 space-y-2.5">
                      <h4 className="font-display text-xs sm:text-sm font-bold text-white">
                        Mode &amp; Aspect Usage
                      </h4>
                      <div className="space-y-1.5">
                        <div className="flex justify-between text-[11px] font-mono">
                          <span className="text-amber-300 inline-flex items-center gap-1">
                            <WifiOff className="w-3 h-3" /> Offline ({offlinePct}%)
                          </span>
                          <span className="text-emerald-300 inline-flex items-center gap-1">
                            Online ({onlinePct}%) <Globe className="w-3 h-3" />
                          </span>
                        </div>
                        <div className="h-2.5 rounded-full bg-slate-900 overflow-hidden flex">
                          <div className="bg-amber-400 h-full" style={{ width: `${offlinePct}%` }} />
                          <div className="bg-emerald-400 h-full" style={{ width: `${onlinePct}%` }} />
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 pt-1 text-center font-mono text-[10px]">
                        <div className="rounded-lg bg-slate-950 border border-slate-800 p-2">
                          <Monitor className="w-3.5 h-3.5 text-emerald-400 mx-auto mb-0.5" />
                          <div className="text-white font-bold">
                            {Math.round((analytics.frameUsage['16:9'] / totalFrameHits) * 100)}%
                          </div>
                          <div className="text-slate-500">16:9 PC</div>
                        </div>
                        <div className="rounded-lg bg-slate-950 border border-slate-800 p-2">
                          <Smartphone className="w-3.5 h-3.5 text-cyan-400 mx-auto mb-0.5" />
                          <div className="text-white font-bold">
                            {Math.round((analytics.frameUsage['9:16'] / totalFrameHits) * 100)}%
                          </div>
                          <div className="text-slate-500">9:16 Mob</div>
                        </div>
                        <div className="rounded-lg bg-slate-950 border border-slate-800 p-2">
                          <BarChart3 className="w-3.5 h-3.5 text-violet-400 mx-auto mb-0.5" />
                          <div className="text-white font-bold">
                            {Math.round((analytics.frameUsage.wide / totalFrameHits) * 100)}%
                          </div>
                          <div className="text-slate-500">Wide</div>
                        </div>
                      </div>
                    </div>

                    {topTabs.length > 0 && (
                      <div className="rounded-2xl bg-[#08121d] border border-white/[0.08] p-4 space-y-2">
                        <h4 className="font-display text-xs sm:text-sm font-bold text-white">
                          Top Opened Tools
                        </h4>
                        <div className="flex flex-wrap gap-1.5">
                          {topTabs.map(([tabName, hits]) => (
                            <span
                              key={tabName}
                              className="px-2.5 py-1 rounded-lg bg-slate-950 border border-cyan-500/25 font-mono text-[10px] text-cyan-200"
                            >
                              {tabName}: <strong>{hits}</strong>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="lg:col-span-7 rounded-2xl bg-[#08121d] border border-white/[0.08] p-4 space-y-2.5">
                    <h4 className="font-display text-xs sm:text-sm font-bold text-white">
                      Recent Studio Activity Log
                    </h4>
                    <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
                      {analytics.recentActivity.length === 0 ? (
                        <p className="text-xs text-slate-500 py-6 text-center">
                          Activity will appear here as you explore hubs, games, URLs, and the trailer.
                        </p>
                      ) : (
                        analytics.recentActivity.map((item) => (
                          <div
                            key={item.id}
                            className="rounded-lg bg-slate-950/80 border border-white/[0.06] px-3 py-2 flex items-center justify-between gap-2 text-[11px]"
                          >
                            <span className="text-slate-200 truncate">{item.label}</span>
                            <span className="font-mono text-[10px] text-slate-500 shrink-0">
                              {new Date(item.timestamp).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {tab === 'tutorial' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="rounded-2xl bg-[#091522] border border-emerald-400/35 p-4 space-y-2.5">
                    <BookText className="w-6 h-6 text-emerald-400" />
                    <h4 className="font-display text-sm font-bold text-white">
                      Complete Route &amp; URL Box
                    </h4>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Browse every Offline, Online, Desktop `.EXE`, and all {ZAYRO_URL_DIRECTORY.length} direct `zayro://` URLs with live search and one-tap Copy.
                    </p>
                    <button
                      type="button"
                      onClick={handleOpenFullTutorial}
                      className="tap-smooth w-full py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-bold"
                    >
                      Open Interactive Tutorial Box
                    </button>
                  </div>

                  <div className="rounded-2xl bg-[#091522] border border-cyan-400/35 p-4 space-y-2.5">
                    <Download className="w-6 h-6 text-cyan-400" />
                    <h4 className="font-display text-sm font-bold text-white">
                      Download Full .TXT Manual
                    </h4>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Save the entire Zayro Studio navigation map, shortcuts, and all `zayro://` direct URLs as a portable text file.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        recordTutorialOpen('Downloaded Full .TXT');
                        downloadTutorialTxt();
                      }}
                      className="tap-smooth w-full py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-bold"
                    >
                      Save Full .TXT Guide
                    </button>
                  </div>

                  <div className="rounded-2xl bg-[#091522] border border-violet-400/35 p-4 space-y-2.5">
                    <Smartphone className="w-6 h-6 text-violet-400" />
                    <h4 className="font-display text-sm font-bold text-white">
                      Mobile 9:16 Touch Guide
                    </h4>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Step-by-step Android &amp; iPhone guide covering touch gestures, fullscreen games, and switching between 9:16 and 16:9.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        recordTutorialOpen('Downloaded Mobile .TXT');
                        downloadMobileTutorialTxt();
                      }}
                      className="tap-smooth w-full py-2 rounded-xl bg-violet-400 hover:bg-violet-300 text-slate-950 text-xs font-bold"
                    >
                      Save Mobile .TXT Guide
                    </button>
                  </div>
                </div>

                {/* Quick Example zayro:// URLs */}
                <div className="rounded-2xl bg-[#08121d] border border-white/[0.08] p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-display text-xs sm:text-sm font-bold text-white">
                      Quick Launch Examples (Click to Jump)
                    </h4>
                    <span className="text-[10px] font-mono text-emerald-300">
                      {ZAYRO_URL_DIRECTORY.length} TOTAL URLS
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {[
                      'zayro://offline_mode/bloxd_studio/creator_studio/texture_maker',
                      'zayro://offline_mode/bloxd_cut/animation_studio',
                      'zayro://online_mode/games_hub/games/ludo_king',
                      'zayro://online_mode/games_hub/games/chess_pro',
                      'zayro://offline_mode/showcase/trailer',
                      'zayro://offline_mode/showcase/analytics',
                    ].map((sampleUrl) => (
                      <button
                        key={sampleUrl}
                        type="button"
                        onClick={() => {
                          onClose();
                          onLaunchUrl?.(sampleUrl);
                        }}
                        className="tap-smooth text-left rounded-xl bg-slate-950/90 hover:bg-emerald-500/12 border border-emerald-500/25 px-3 py-2 flex items-center justify-between gap-2"
                      >
                        <code className="font-mono text-[10px] sm:text-[11px] text-emerald-300 truncate">
                          {sampleUrl}
                        </code>
                        <Link2 className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
