export type AnalyticsHubId = 'bloxdcut' | 'bloxd' | 'zayro' | 'games' | 'showcase';

export interface AnalyticsActivityItem {
  id: string;
  label: string;
  category: 'view' | 'hub' | 'url' | 'trailer' | 'game' | 'tutorial';
  timestamp: string;
}

export interface StudioAnalyticsSnapshot {
  totalViews: number;
  sessions: number;
  totalSecondsActive: number;
  trailerPlays: number;
  trailerCompletions: number;
  urlNavigations: number;
  gamesLaunched: number;
  tutorialOpens: number;
  hubVisits: Record<AnalyticsHubId, number>;
  tabVisits: Record<string, number>;
  dailyViews: Record<string, number>; // YYYY-MM-DD -> count
  modeUsage: { offline: number; online: number };
  frameUsage: { '16:9': number; '9:16': number; wide: number };
  recentActivity: AnalyticsActivityItem[];
  firstVisitAt: string;
  lastVisitAt: string;
}

const STORAGE_KEY = 'zayro_studio_analytics_v2';
const SESSION_FLAG_KEY = 'zayro_studio_session_counted_v2';
const MAX_ACTIVITY = 18;

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function createEmptySnapshot(): StudioAnalyticsSnapshot {
  const now = new Date().toISOString();
  return {
    totalViews: 0,
    sessions: 0,
    totalSecondsActive: 0,
    trailerPlays: 0,
    trailerCompletions: 0,
    urlNavigations: 0,
    gamesLaunched: 0,
    tutorialOpens: 0,
    hubVisits: {
      bloxdcut: 0,
      bloxd: 0,
      zayro: 0,
      games: 0,
      showcase: 0,
    },
    tabVisits: {},
    dailyViews: { [todayKey()]: 0 },
    modeUsage: { offline: 0, online: 0 },
    frameUsage: { '16:9': 0, '9:16': 0, wide: 0 },
    recentActivity: [],
    firstVisitAt: now,
    lastVisitAt: now,
  };
}

export function loadStudioAnalytics(): StudioAnalyticsSnapshot {
  if (typeof window === 'undefined') return createEmptySnapshot();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptySnapshot();
    const parsed = JSON.parse(raw) as Partial<StudioAnalyticsSnapshot>;
    const base = createEmptySnapshot();
    return {
      ...base,
      ...parsed,
      hubVisits: { ...base.hubVisits, ...(parsed.hubVisits || {}) },
      tabVisits: { ...(parsed.tabVisits || {}) },
      dailyViews: { ...(parsed.dailyViews || {}) },
      modeUsage: { ...base.modeUsage, ...(parsed.modeUsage || {}) },
      frameUsage: { ...base.frameUsage, ...(parsed.frameUsage || {}) },
      recentActivity: Array.isArray(parsed.recentActivity)
        ? parsed.recentActivity.slice(0, MAX_ACTIVITY)
        : [],
    };
  } catch {
    return createEmptySnapshot();
  }
}

function saveStudioAnalytics(data: StudioAnalyticsSnapshot): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    window.dispatchEvent(new CustomEvent('zayro:analytics-updated'));
  } catch {
    // ignore storage quota errors
  }
}

function pushActivity(
  data: StudioAnalyticsSnapshot,
  label: string,
  category: AnalyticsActivityItem['category']
): void {
  const item: AnalyticsActivityItem = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    label,
    category,
    timestamp: new Date().toISOString(),
  };
  data.recentActivity = [item, ...data.recentActivity].slice(0, MAX_ACTIVITY);
}

export function recordAppView(opts?: { isOffline?: boolean; frameMode?: '16:9' | '9:16' | 'wide' }): StudioAnalyticsSnapshot {
  const data = loadStudioAnalytics();
  const today = todayKey();
  data.totalViews += 1;
  data.dailyViews[today] = (data.dailyViews[today] || 0) + 1;
  data.lastVisitAt = new Date().toISOString();

  if (typeof window !== 'undefined') {
    try {
      if (!window.sessionStorage.getItem(SESSION_FLAG_KEY)) {
        window.sessionStorage.setItem(SESSION_FLAG_KEY, '1');
        data.sessions += 1;
      }
    } catch {
      data.sessions = Math.max(1, data.sessions);
    }
  }

  if (opts?.isOffline !== undefined) {
    if (opts.isOffline) data.modeUsage.offline += 1;
    else data.modeUsage.online += 1;
  }
  if (opts?.frameMode) {
    data.frameUsage[opts.frameMode] = (data.frameUsage[opts.frameMode] || 0) + 1;
  }

  pushActivity(data, 'Opened Zayro Studio', 'view');
  saveStudioAnalytics(data);
  return data;
}

export function recordHubVisit(hub: AnalyticsHubId, label: string): void {
  const data = loadStudioAnalytics();
  data.hubVisits[hub] = (data.hubVisits[hub] || 0) + 1;
  data.lastVisitAt = new Date().toISOString();
  pushActivity(data, `Visited ${label}`, 'hub');
  saveStudioAnalytics(data);
}

export function recordTabVisit(tab: string, isOffline: boolean): void {
  const data = loadStudioAnalytics();
  data.tabVisits[tab] = (data.tabVisits[tab] || 0) + 1;
  if (isOffline) data.modeUsage.offline += 1;
  else data.modeUsage.online += 1;
  data.lastVisitAt = new Date().toISOString();
  saveStudioAnalytics(data);
}

export function recordUrlNavigation(url: string): void {
  const data = loadStudioAnalytics();
  data.urlNavigations += 1;
  pushActivity(data, `Jumped via ${url}`, 'url');
  saveStudioAnalytics(data);
}

export function recordTrailerPlay(): void {
  const data = loadStudioAnalytics();
  data.trailerPlays += 1;
  pushActivity(data, 'Played Studio Trailer v2.0', 'trailer');
  saveStudioAnalytics(data);
}

export function recordTrailerCompletion(): void {
  const data = loadStudioAnalytics();
  data.trailerCompletions += 1;
  pushActivity(data, 'Completed Full Trailer Watch', 'trailer');
  saveStudioAnalytics(data);
}

export function recordGameLaunch(gameTitle: string): void {
  const data = loadStudioAnalytics();
  data.gamesLaunched += 1;
  pushActivity(data, `Launched ${gameTitle}`, 'game');
  saveStudioAnalytics(data);
}

export function recordTutorialOpen(source = 'Tutorial Box'): void {
  const data = loadStudioAnalytics();
  data.tutorialOpens += 1;
  pushActivity(data, `Opened ${source}`, 'tutorial');
  saveStudioAnalytics(data);
}

export function addActiveSeconds(deltaSeconds: number): void {
  if (deltaSeconds <= 0) return;
  const data = loadStudioAnalytics();
  data.totalSecondsActive += Math.round(deltaSeconds);
  saveStudioAnalytics(data);
}

export function resetStudioAnalytics(): StudioAnalyticsSnapshot {
  const fresh = createEmptySnapshot();
  fresh.totalViews = 1;
  fresh.sessions = 1;
  fresh.dailyViews[todayKey()] = 1;
  pushActivity(fresh, 'Analytics reset on this device', 'view');
  saveStudioAnalytics(fresh);
  return fresh;
}

export function formatDurationCompact(totalSeconds: number): string {
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  if (mins < 60) return `${mins}m ${secs}s`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return `${hrs}h ${remMins}m`;
}

export function getLast7DaysSeries(data: StudioAnalyticsSnapshot): Array<{ date: string; label: string; views: number }> {
  const out: Array<{ date: string; label: string; views: number }> = [];
  const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-US', { weekday: 'short' });
    out.push({
      date: key,
      label,
      views: data.dailyViews[key] || 0,
    });
  }
  return out;
}
