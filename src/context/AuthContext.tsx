import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { User, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { doc, getDoc, onSnapshot, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, googleProvider } from '../firebase';
import { OperationType, handleFirestoreError } from '../lib/firestoreError';
import {
  RankDefinition,
  RankPermissions,
  SocialLinks,
  STUDIO_TROPHIES,
  StudioUserPublic,
  UserProfile,
} from '../types';

export type ConnectionMode = 'choose' | 'offline' | 'online';

interface AuthContextValue {
  connectionMode: ConnectionMode;
  isOfflineMode: boolean;
  enterOfflineMode: () => void;
  enterOnlineMode: () => void;
  returnToConnectionGate: () => void;
  token: string | null;
  studioUser: StudioUserPublic | null;
  restoringSession: boolean;
  ranks: RankDefinition[];
  setRanks: React.Dispatch<React.SetStateAction<RankDefinition[]>>;
  setStudioUser: React.Dispatch<React.SetStateAction<StudioUserPublic | null>>;
  permissions: RankPermissions;
  firebaseUser: User | null;
  firebaseProfile: UserProfile | null;
  recentTrophy: string | null;
  dismissRecentTrophy: () => void;
  authFetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
  loginStudio: (username: string, password: string, name?: string) => Promise<void>;
  registerStudio: (
    name: string,
    username: string,
    password: string,
    avatarBase64?: string
  ) => Promise<void>;
  claimZayroPassword: (name: string, password: string) => Promise<void>;
  logoutStudio: () => Promise<void>;
  updateStudioProfile: (
    name: string,
    bio: string,
    avatarBase64?: string,
    avatarUrl?: string,
    socialLinks?: SocialLinks
  ) => Promise<void>;
  toggleFollowPlayer: (
    targetUserId: string
  ) => Promise<{ following: boolean; user: StudioUserPublic; targetUser: StudioUserPublic }>;
  linkFirebaseGoogle: () => Promise<void>;
  unlinkFirebaseGoogle: () => Promise<void>;
  recordPackDownload: (packId: string) => Promise<void>;
  recordChatMessage: () => Promise<void>;
  toggleSaveVideo: (videoId: string) => Promise<void>;
  recordMiniGameScore: (score: number) => Promise<void>;
  recordMelonGameScore: (score: number) => Promise<void>;
  recordCreatorContribution: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function getTrophyXp(id: string): number {
  return STUDIO_TROPHIES.find((t) => t.id === id)?.xpReward ?? 50;
}

const OFFLINE_LOCAL_USER: StudioUserPublic = {
  id: 'offline-local-user',
  name: 'Offline Creator',
  username: 'LocalStudio',
  bio: 'Running 100% offline with local studios and games',
  avatarUrl: '/assets/aistudio/zayro_main_avatar_e15aed66.png',
  isOwner: false,
  rankIds: ['rank-texture-gen'],
  xp: 0,
  trophies: [],
  downloadsCount: 0,
  messagesSentCount: 0,
  bestMiniGameScore: 0,
  bestMelonScore: 0,
  savedVideoIds: [],
  downloadedPackIds: [],
  joinDate: '2026-01-01T00:00:00.000Z',
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [connectionMode, setConnectionMode] = useState<ConnectionMode>('choose');
  // Held strictly in React memory; persistent sessions use HttpOnly server cookies
  const [token, setToken] = useState<string | null>(null);
  const [studioUser, setStudioUser] = useState<StudioUserPublic | null>(null);
  const [restoringSession, setRestoringSession] = useState(false);
  const [ranks, setRanks] = useState<RankDefinition[]>([]);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [firebaseProfile, setFirebaseProfile] = useState<UserProfile | null>(null);
  const [recentTrophy, setRecentTrophy] = useState<string | null>(null);

  const dismissRecentTrophy = useCallback(() => setRecentTrophy(null), []);
  const isOfflineMode = connectionMode === 'offline';

  const enterOfflineMode = useCallback(() => {
    setConnectionMode('offline');
    setRestoringSession(false);
    setToken('offline-local-mode');
    setStudioUser(OFFLINE_LOCAL_USER);
    setRanks([]);
  }, []);

  const enterOnlineMode = useCallback(() => {
    if (typeof window !== 'undefined') {
      const w = window as unknown as {
        __ZAYRO_DESKTOP_LOCAL__?: boolean;
        __ZAYRO_ONLINE_ORIGIN__?: string;
      };
      if (w.__ZAYRO_DESKTOP_LOCAL__ && w.__ZAYRO_ONLINE_ORIGIN__ && /^https?:\/\//.test(w.__ZAYRO_ONLINE_ORIGIN__)) {
        window.location.href = w.__ZAYRO_ONLINE_ORIGIN__;
        return;
      }
    }
    setToken((prev) => (prev === 'offline-local-mode' ? null : prev));
    setStudioUser((prev) => (prev?.id === OFFLINE_LOCAL_USER.id ? null : prev));
    setConnectionMode('online');
  }, []);

  const returnToConnectionGate = useCallback(() => {
    setToken((prev) => (prev === 'offline-local-mode' ? null : prev));
    setStudioUser((prev) => (prev?.id === OFFLINE_LOCAL_USER.id ? null : prev));
    setConnectionMode('choose');
  }, []);

  useEffect(() => {
    if (connectionMode !== 'online' || (token && token !== 'offline-local-mode')) {
      setRestoringSession(false);
      return;
    }
    let cancelled = false;
    setRestoringSession(true);
    async function restoreCookieSession() {
      try {
        const res = await fetch('/api/auth/me', {
          method: 'GET',
          credentials: 'include',
          headers: { 'X-Requested-With': 'ZayroStudio' },
        });
        if (!cancelled && res.ok) {
          const data = (await res.json()) as { token?: string; user?: StudioUserPublic };
          if (data.token && data.user) {
            setToken(data.token);
            setStudioUser(data.user);
          }
        }
      } catch {
        // Ignore network errors during startup restore
      } finally {
        if (!cancelled) {
          setRestoringSession(false);
        }
      }
    }
    void restoreCookieSession();
    return () => {
      cancelled = true;
    };
  }, [connectionMode, token]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setFirebaseUser(fbUser);
      if (!fbUser) {
        setFirebaseProfile(null);
      }
    });
    return () => unsub();
  }, []);

  // Optional Firebase Firestore Profile Memory backup when Google is linked
  useEffect(() => {
    if (isOfflineMode || !firebaseUser || !firebaseUser.emailVerified || !studioUser || token === 'offline-local-mode') {
      return;
    }

    const userPath = `users/${firebaseUser.uid}`;
    const userRef = doc(db, 'users', firebaseUser.uid);
    let cancelled = false;

    async function ensureFirestoreMirror() {
      if (!firebaseUser || !studioUser) return;
      try {
        const snap = await getDoc(userRef);
        if (!snap.exists() && !cancelled) {
          await setDoc(userRef, {
            uid: firebaseUser.uid,
            username: studioUser.username.slice(0, 32),
            email: (firebaseUser.email || '').slice(0, 120),
            bio: studioUser.bio.slice(0, 280),
            avatarUrl: studioUser.avatarUrl.slice(0, 300),
            trophies: studioUser.trophies.slice(0, 20),
            xp: studioUser.xp,
            downloadsCount: studioUser.downloadsCount,
            messagesSentCount: studioUser.messagesSentCount,
            bestMiniGameScore: studioUser.bestMiniGameScore,
            savedVideoIds: studioUser.savedVideoIds.slice(0, 50),
            downloadedPackIds: studioUser.downloadedPackIds.slice(0, 100),
            joinDate: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, userPath);
      }
    }

    void ensureFirestoreMirror();

    const unsubSnap = onSnapshot(
      userRef,
      (snapshot) => {
        if (snapshot.exists()) {
          setFirebaseProfile(snapshot.data() as UserProfile);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, userPath);
      }
    );

    return () => {
      cancelled = true;
      unsubSnap();
    };
  }, [firebaseUser, studioUser?.id]);

  useEffect(() => {
    if (!recentTrophy) return;
    const timer = window.setTimeout(() => setRecentTrophy(null), 4500);
    return () => window.clearTimeout(timer);
  }, [recentTrophy]);

  const authFetch = useCallback(
    (input: RequestInfo | URL, init: RequestInit = {}) => {
      const headers = new Headers(init.headers);
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      if (!headers.has('X-Requested-With')) {
        headers.set('X-Requested-With', 'ZayroStudio');
      }
      if (init.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      return fetch(input, { ...init, credentials: 'include', headers });
    },
    [token]
  );

  const permissions = useMemo<RankPermissions>(() => {
    if (!studioUser) {
      return { isAdmin: false, canApprove: false, canManageRanks: false, canModerate: false };
    }
    if (studioUser.isOwner) {
      return { isAdmin: true, canApprove: true, canManageRanks: true, canModerate: true };
    }
    const result: RankPermissions = {
      isAdmin: false,
      canApprove: false,
      canManageRanks: false,
      canModerate: false,
    };
    for (const rid of studioUser.rankIds) {
      const rk = ranks.find((r) => r.id === rid);
      if (rk) {
        if (rk.permissions.isAdmin) result.isAdmin = true;
        if (rk.permissions.canApprove) result.canApprove = true;
        if (rk.permissions.canManageRanks) result.canManageRanks = true;
        if (rk.permissions.canModerate) result.canModerate = true;
      }
    }
    return result;
  }, [studioUser, ranks]);

  const parseJsonSafe = async (res: Response): Promise<Record<string, unknown>> => {
    const text = await res.text();
    try {
      const parsed = JSON.parse(text) as unknown;
      if (parsed && typeof parsed === 'object') {
        return parsed as Record<string, unknown>;
      }
      return {};
    } catch {
      if (res.status === 502 || res.status === 503 || res.status === 504) {
        throw new Error(
          `The server is waking up or restarting right now (${res.status}). Please wait 5–10 seconds and tap the button again.`
        );
      }
      if (res.status === 404 || text.toLowerCase().includes('page could not be found') || text.trim().startsWith('<')) {
        throw new Error(
          'Backend API (/api) is not running on this host. Zayro Studio requires a Node.js server (Render, Railway, or VPS running "npm start"), not static-only Vercel/Netlify hosting.'
        );
      }
      throw new Error(`Server returned an unexpected response (${res.status}).`);
    }
  };

  const loginStudio = useCallback(async (username: string, password: string, name?: string) => {
    const doReq = () =>
      fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'ZayroStudio' },
        body: JSON.stringify({ username, password, name }),
      });
    let res = await doReq();
    if (res.status === 502 || res.status === 503 || res.status === 504) {
      await new Promise((r) => setTimeout(r, 1500));
      res = await doReq();
    }
    const data = await parseJsonSafe(res);
    if (!res.ok) {
      throw new Error((data.error as string) || 'Login failed.');
    }
    setToken(data.token as string);
    setStudioUser(data.user as StudioUserPublic);
  }, []);

  const registerStudio = useCallback(
    async (name: string, username: string, password: string, avatarBase64?: string) => {
      const doReq = () =>
        fetch('/api/auth/register', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'ZayroStudio' },
          body: JSON.stringify({ name, username, password, avatarBase64 }),
        });
      let res = await doReq();
      if (res.status === 502 || res.status === 503 || res.status === 504) {
        await new Promise((r) => setTimeout(r, 1800));
        res = await doReq();
      }
      const data = await parseJsonSafe(res);
      if (!res.ok) {
        throw new Error((data.error as string) || 'Registration failed.');
      }
      setToken(data.token as string);
      setStudioUser(data.user as StudioUserPublic);
      setRecentTrophy('First Login');
    },
    []
  );

  const claimZayroPassword = useCallback(async (name: string, password: string) => {
    const res = await fetch('/api/auth/claim-zayro', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'ZayroStudio' },
      body: JSON.stringify({ name, password }),
    });
    const data = await parseJsonSafe(res);
    if (!res.ok) {
      throw new Error((data.error as string) || 'Setup failed.');
    }
    setToken(data.token as string);
    setStudioUser(data.user as StudioUserPublic);
  }, []);

  const logoutStudio = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-Requested-With': 'ZayroStudio' },
      });
    } catch {
      // ignore network error during logout
    }
    setToken(null);
    setStudioUser(null);
    setRanks([]);
    if (auth.currentUser) {
      await signOut(auth);
    }
  }, []);

  const syncToFirestoreIfLinked = useCallback(
    async (updated: StudioUserPublic, mode: 'identity' | 'activity') => {
      if (!firebaseUser || !firebaseUser.emailVerified || !firebaseProfile) return;
      const userPath = `users/${firebaseUser.uid}`;
      try {
        if (mode === 'identity') {
          await updateDoc(doc(db, 'users', firebaseUser.uid), {
            username: updated.username.slice(0, 32),
            bio: updated.bio.slice(0, 280),
            avatarUrl: updated.avatarUrl.slice(0, 300),
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(doc(db, 'users', firebaseUser.uid), {
            trophies: updated.trophies.slice(0, 20),
            xp: Math.min(1000000, updated.xp),
            downloadsCount: Math.min(100000, updated.downloadsCount),
            messagesSentCount: Math.min(100000, updated.messagesSentCount),
            bestMiniGameScore: Math.min(1000000, updated.bestMiniGameScore),
            savedVideoIds: updated.savedVideoIds.slice(0, 50),
            downloadedPackIds: updated.downloadedPackIds.slice(0, 100),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, userPath);
      }
    },
    [firebaseUser, firebaseProfile]
  );

  const updateStudioProfile = useCallback(
    async (
      name: string,
      bio: string,
      avatarBase64?: string,
      avatarUrl?: string,
      socialLinks?: SocialLinks
    ) => {
      if (isOfflineMode || token === 'offline-local-mode') {
        setStudioUser((prev) =>
          prev
            ? {
                ...prev,
                name: name.trim() || prev.name,
                bio,
                avatarUrl: avatarBase64 || avatarUrl || prev.avatarUrl,
                socialLinks: socialLinks ?? prev.socialLinks,
              }
            : prev
        );
        return;
      }
      const res = await authFetch('/api/profile/me', {
        method: 'PATCH',
        body: JSON.stringify({ name, bio, avatarBase64, avatarUrl, socialLinks }),
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) {
        throw new Error((data.error as string) || 'Could not update profile.');
      }
      const updated = data.user as StudioUserPublic;
      setStudioUser(updated);
      await syncToFirestoreIfLinked(updated, 'identity');
    },
    [authFetch, isOfflineMode, token, syncToFirestoreIfLinked]
  );

  const toggleFollowPlayer = useCallback(
    async (targetUserId: string) => {
      const res = await authFetch(`/api/users/${encodeURIComponent(targetUserId)}/follow`, {
        method: 'POST',
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) {
        throw new Error((data.error as string) || 'Could not update follow status.');
      }
      const updatedMe = data.user as StudioUserPublic;
      const updatedTarget = data.targetUser as StudioUserPublic;
      setStudioUser(updatedMe);
      return {
        following: Boolean(data.following),
        user: updatedMe,
        targetUser: updatedTarget,
      };
    },
    [authFetch]
  );

  const linkFirebaseGoogle = useCallback(async () => {
    await signInWithPopup(auth, googleProvider);
  }, []);

  const unlinkFirebaseGoogle = useCallback(async () => {
    await signOut(auth);
    setFirebaseProfile(null);
  }, []);

  const syncActivity = useCallback(
    async (
      payload: {
        trophies?: string[];
        xpDelta?: number;
        savedVideoIds?: string[];
        downloadedPackIds?: string[];
        bestMiniGameScore?: number;
        bestMelonScore?: number;
        incrementMessages?: boolean;
        incrementDownloads?: boolean;
      },
      newlyUnlockedTrophy?: string
    ) => {
      if (!token || token === 'offline-local-mode' || isOfflineMode || !studioUser) return;
      const res = await authFetch('/api/profile/activity', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = await res.json();
        const updated = data.user as StudioUserPublic;
        setStudioUser(updated);
        if (newlyUnlockedTrophy) {
          setRecentTrophy(newlyUnlockedTrophy);
        }
        try {
          await syncToFirestoreIfLinked(updated, 'activity');
        } catch {
          // Optional Firestore mirror failure should not block primary action
        }
      }
    },
    [token, studioUser, authFetch, syncToFirestoreIfLinked]
  );

  const recordPackDownload = useCallback(
    async (packId: string) => {
      if (!studioUser) return;
      const already = studioUser.downloadedPackIds.includes(packId);
      const nextPacks = already
        ? studioUser.downloadedPackIds
        : [...studioUser.downloadedPackIds, packId].slice(-100);
      const hasTrophy = studioUser.trophies.includes('Mod Downloader');
      const xpDelta = (already ? 5 : 25) + (!hasTrophy ? getTrophyXp('Mod Downloader') : 0);

      await syncActivity(
        {
          downloadedPackIds: nextPacks,
          incrementDownloads: true,
          trophies: !hasTrophy ? ['Mod Downloader'] : undefined,
          xpDelta,
        },
        !hasTrophy ? 'Mod Downloader' : undefined
      );
    },
    [studioUser, syncActivity]
  );

  const recordChatMessage = useCallback(async () => {
    if (!studioUser) return;
    const hasTrophy = studioUser.trophies.includes('Active Chatter');
    const xpDelta = 10 + (!hasTrophy ? getTrophyXp('Active Chatter') : 0);

    await syncActivity(
      {
        incrementMessages: true,
        trophies: !hasTrophy ? ['Active Chatter'] : undefined,
        xpDelta,
      },
      !hasTrophy ? 'Active Chatter' : undefined
    );
  }, [studioUser, syncActivity]);

  const toggleSaveVideo = useCallback(
    async (videoId: string) => {
      if (!studioUser) return;
      const isSaved = studioUser.savedVideoIds.includes(videoId);
      const nextSaved = isSaved
        ? studioUser.savedVideoIds.filter((id) => id !== videoId)
        : [...studioUser.savedVideoIds, videoId].slice(-50);

      const hasTrophy = studioUser.trophies.includes('Video Collector');
      const unlockNow = !isSaved && !hasTrophy;
      const xpDelta = !isSaved ? 15 + (unlockNow ? getTrophyXp('Video Collector') : 0) : 0;

      await syncActivity(
        {
          savedVideoIds: nextSaved,
          trophies: unlockNow ? ['Video Collector'] : undefined,
          xpDelta: xpDelta > 0 ? xpDelta : undefined,
        },
        unlockNow ? 'Video Collector' : undefined
      );
    },
    [studioUser, syncActivity]
  );

  const recordMiniGameScore = useCallback(
    async (score: number) => {
      if (!studioUser) return;
      const clamped = Math.max(0, Math.min(1000000, Math.floor(score)));
      const hasTrophy = studioUser.trophies.includes('Voxel Dash Pro');
      const unlockNow = clamped >= 500 && !hasTrophy;
      const xpDelta = Math.min(50, Math.floor(clamped / 20)) + (unlockNow ? getTrophyXp('Voxel Dash Pro') : 0);

      await syncActivity(
        {
          bestMiniGameScore: clamped,
          trophies: unlockNow ? ['Voxel Dash Pro'] : undefined,
          xpDelta: xpDelta > 0 ? xpDelta : undefined,
        },
        unlockNow ? 'Voxel Dash Pro' : undefined
      );
    },
    [studioUser, syncActivity]
  );

  const recordMelonGameScore = useCallback(
    async (score: number) => {
      if (!studioUser) return;
      const clamped = Math.max(0, Math.min(1000000, Math.floor(score)));
      const hasTrophy = studioUser.trophies.includes('Melon Slicer');
      const unlockNow = clamped >= 300 && !hasTrophy;
      const xpDelta = Math.min(50, Math.floor(clamped / 15)) + (unlockNow ? getTrophyXp('Melon Slicer') : 0);

      await syncActivity(
        {
          bestMelonScore: clamped,
          trophies: unlockNow ? ['Melon Slicer'] : undefined,
          xpDelta: xpDelta > 0 ? xpDelta : undefined,
        },
        unlockNow ? 'Melon Slicer' : undefined
      );
    },
    [studioUser, syncActivity]
  );

  const recordCreatorContribution = useCallback(async () => {
    if (!studioUser) return;
    const hasTrophy = studioUser.trophies.includes('Creator Contributor');
    const xpDelta = 35 + (!hasTrophy ? getTrophyXp('Creator Contributor') : 0);

    await syncActivity(
      {
        trophies: !hasTrophy ? ['Creator Contributor'] : undefined,
        xpDelta,
      },
      !hasTrophy ? 'Creator Contributor' : undefined
    );
  }, [studioUser, syncActivity]);

  return (
    <AuthContext.Provider
      value={{
        connectionMode,
        isOfflineMode,
        enterOfflineMode,
        enterOnlineMode,
        returnToConnectionGate,
        token,
        studioUser,
        restoringSession,
        ranks,
        setRanks,
        setStudioUser,
        permissions,
        firebaseUser,
        firebaseProfile,
        recentTrophy,
        dismissRecentTrophy,
        authFetch,
        loginStudio,
        registerStudio,
        claimZayroPassword,
        logoutStudio,
        updateStudioProfile,
        toggleFollowPlayer,
        linkFirebaseGoogle,
        unlinkFirebaseGoogle,
        recordPackDownload,
        recordChatMessage,
        toggleSaveVideo,
        recordMiniGameScore,
        recordMelonGameScore,
        recordCreatorContribution,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
