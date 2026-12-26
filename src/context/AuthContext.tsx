import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db, googleProvider } from '../firebase';
import {
  SYSTEM_RANKS,
  ensureFirebaseStudioUser,
  toggleFollowMemberFirestore,
  updatePublicProfileActivity,
  updatePublicProfileIdentity,
} from '../lib/firestoreOnline';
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
  loginWithGoogle: () => Promise<void>;
  loginStudio: (usernameOrEmail: string, password: string, name?: string) => Promise<void>;
  registerStudio: (
    name: string,
    usernameOrEmail: string,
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

function toFirebaseEmail(raw: string): string {
  const trimmed = raw.trim().toLowerCase();
  if (trimmed.includes('@')) return trimmed;
  if (trimmed === 'zayrobangladeshyt') return 'zayrobangladeshyt@gmail.com';
  const clean = trimmed.replace(/[^a-z0-9._-]/g, '');
  return `${clean || 'player'}@zayrostudio.local`;
}

function formatFirebaseAuthError(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code?: string }).code) : '';
  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password sign-in is not enabled in Firebase Console yet. Please use "Continue with Google" right above, or enable Email/Password under Firebase Authentication.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Google sign-in popup was closed before completing login.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Browser blocked the Google sign-in popup. Please allow popups for this site and try again.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Invalid email/username or password. If you signed up with Google, click "Continue with Google".';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email/username already exists. Switch to Sign In or use Google.';
  }
  if (code === 'auth/weak-password') {
    return 'Password must be at least 6 characters.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network error contacting Firebase Auth. Check your internet connection or try Offline Mode.';
  }
  return err instanceof Error ? err.message : 'Authentication failed.';
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [connectionMode, setConnectionMode] = useState<ConnectionMode>('choose');
  const [token, setToken] = useState<string | null>(null);
  const [studioUser, setStudioUser] = useState<StudioUserPublic | null>(null);
  const [restoringSession, setRestoringSession] = useState(false);
  const [ranks, setRanks] = useState<RankDefinition[]>(SYSTEM_RANKS);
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
    setRanks(SYSTEM_RANKS);
    setConnectionMode('online');
  }, []);

  const returnToConnectionGate = useCallback(() => {
    setToken((prev) => (prev === 'offline-local-mode' ? null : prev));
    setStudioUser((prev) => (prev?.id === OFFLINE_LOCAL_USER.id ? null : prev));
    setConnectionMode('choose');
  }, []);

  // Track Firebase Auth state and hydrate serverless Studio session automatically in Online Mode
  useEffect(() => {
    let active = true;
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!active) return;
      setFirebaseUser(fbUser);
      if (!fbUser) {
        setFirebaseProfile(null);
        if (connectionMode === 'online') {
          setToken(null);
          setStudioUser(null);
        }
        setRestoringSession(false);
        return;
      }

      if (connectionMode === 'online') {
        setRestoringSession(true);
        try {
          const profile = await ensureFirebaseStudioUser(fbUser);
          if (!active) return;
          setToken(fbUser.uid);
          setStudioUser(profile);
        } catch {
          if (!active) return;
          setToken(fbUser.uid);
        } finally {
          if (active) setRestoringSession(false);
        }
      }
    });
    return () => {
      active = false;
      unsub();
    };
  }, [connectionMode]);

  // Listen to private /users/{uid} doc when authenticated & verified
  useEffect(() => {
    if (isOfflineMode || !firebaseUser || !firebaseUser.emailVerified || !studioUser || token === 'offline-local-mode') {
      return;
    }
    const userRef = doc(db, 'users', firebaseUser.uid);
    const unsubSnap = onSnapshot(
      userRef,
      (snapshot) => {
        if (snapshot.exists()) {
          setFirebaseProfile(snapshot.data() as UserProfile);
        }
      },
      () => {
        // Non-fatal if rules aren't deployed yet
      }
    );
    return () => unsubSnap();
  }, [isOfflineMode, firebaseUser, studioUser?.id, token]);

  useEffect(() => {
    if (!recentTrophy) return;
    const timer = window.setTimeout(() => setRecentTrophy(null), 4500);
    return () => window.clearTimeout(timer);
  }, [recentTrophy]);

  // Kept for optional legacy tools (e.g. AI video director / code export when Node server is available)
  const authFetch = useCallback(
    async (input: RequestInfo | URL, init: RequestInit = {}) => {
      const headers = new Headers(init.headers);
      if (firebaseUser) {
        try {
          const idToken = await firebaseUser.getIdToken();
          headers.set('Authorization', `Bearer ${idToken}`);
        } catch {
          if (token) headers.set('Authorization', `Bearer ${token}`);
        }
      } else if (token) {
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
    [firebaseUser, token]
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

  const loginWithGoogle = useCallback(async () => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const profile = await ensureFirebaseStudioUser(cred.user);
      setFirebaseUser(cred.user);
      setToken(cred.user.uid);
      setStudioUser(profile);
      setConnectionMode('online');
      if (profile.xp <= 50 && profile.trophies.includes('First Login')) {
        setRecentTrophy('First Login');
      }
    } catch (err) {
      throw new Error(formatFirebaseAuthError(err));
    }
  }, []);

  const loginStudio = useCallback(async (usernameOrEmail: string, password: string, name?: string) => {
    try {
      const email = toFirebaseEmail(usernameOrEmail);
      const cred = await signInWithEmailAndPassword(auth, email, password);
      const profile = await ensureFirebaseStudioUser(cred.user, {
        name: name?.trim() || undefined,
        username: usernameOrEmail.includes('@') ? undefined : usernameOrEmail.trim(),
      });
      setFirebaseUser(cred.user);
      setToken(cred.user.uid);
      setStudioUser(profile);
    } catch (err) {
      throw new Error(formatFirebaseAuthError(err));
    }
  }, []);

  const registerStudio = useCallback(
    async (name: string, usernameOrEmail: string, password: string, avatarBase64?: string) => {
      try {
        const email = toFirebaseEmail(usernameOrEmail);
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        if (name.trim()) {
          await updateProfile(cred.user, { displayName: name.trim().slice(0, 60) }).catch(() => {});
        }
        const profile = await ensureFirebaseStudioUser(cred.user, {
          name: name.trim(),
          username: usernameOrEmail.includes('@') ? name.trim() : usernameOrEmail.trim(),
          avatarUrl: avatarBase64,
        });
        setFirebaseUser(cred.user);
        setToken(cred.user.uid);
        setStudioUser(profile);
        setRecentTrophy('First Login');
      } catch (err) {
        throw new Error(formatFirebaseAuthError(err));
      }
    },
    []
  );

  const claimZayroPassword = useCallback(async () => {
    await loginWithGoogle();
  }, [loginWithGoogle]);

  const logoutStudio = useCallback(async () => {
    setToken(null);
    setStudioUser(null);
    setRanks(SYSTEM_RANKS);
    setFirebaseProfile(null);
    if (auth.currentUser) {
      await signOut(auth).catch(() => {});
    }
  }, []);

  const updateStudioProfile = useCallback(
    async (
      name: string,
      bio: string,
      avatarBase64?: string,
      avatarUrl?: string,
      socialLinks?: SocialLinks
    ) => {
      if (!studioUser) return;
      const nextAvatar = avatarBase64 || avatarUrl || studioUser.avatarUrl;
      const nextName = name.trim() || studioUser.name;
      const updatedLocal: StudioUserPublic = {
        ...studioUser,
        name: nextName,
        bio,
        avatarUrl: nextAvatar,
        socialLinks: socialLinks ?? studioUser.socialLinks,
      };
      setStudioUser(updatedLocal);

      if (isOfflineMode || token === 'offline-local-mode') {
        return;
      }

      await updatePublicProfileIdentity(studioUser.id, {
        name: nextName,
        username: studioUser.username,
        bio,
        avatarUrl: nextAvatar,
        socialLinks: socialLinks ?? studioUser.socialLinks,
      });
    },
    [studioUser, isOfflineMode, token]
  );

  const toggleFollowPlayer = useCallback(
    async (targetUserId: string) => {
      if (!studioUser || isOfflineMode || token === 'offline-local-mode') {
        throw new Error('Sign in online to follow players.');
      }
      const res = await toggleFollowMemberFirestore(studioUser, targetUserId);
      setStudioUser(res.user);
      return res;
    },
    [studioUser, isOfflineMode, token]
  );

  const linkFirebaseGoogle = useCallback(async () => {
    await loginWithGoogle();
  }, [loginWithGoogle]);

  const unlinkFirebaseGoogle = useCallback(async () => {
    await logoutStudio();
  }, [logoutStudio]);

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

      const nextTrophies = payload.trophies
        ? Array.from(new Set([...studioUser.trophies, ...payload.trophies])).slice(0, 20)
        : studioUser.trophies;
      const nextXp = Math.min(1000000, studioUser.xp + (payload.xpDelta ?? 0));
      const nextDownloads = studioUser.downloadsCount + (payload.incrementDownloads ? 1 : 0);
      const nextMessages = studioUser.messagesSentCount + (payload.incrementMessages ? 1 : 0);
      const nextBestMini =
        payload.bestMiniGameScore !== undefined
          ? Math.max(studioUser.bestMiniGameScore, payload.bestMiniGameScore)
          : studioUser.bestMiniGameScore;
      const nextBestMelon =
        payload.bestMelonScore !== undefined
          ? Math.max(studioUser.bestMelonScore ?? 0, payload.bestMelonScore)
          : (studioUser.bestMelonScore ?? 0);
      const nextSavedVideos = payload.savedVideoIds ?? studioUser.savedVideoIds;
      const nextDownloadedPacks = payload.downloadedPackIds ?? studioUser.downloadedPackIds;

      const updated: StudioUserPublic = {
        ...studioUser,
        trophies: nextTrophies,
        xp: nextXp,
        downloadsCount: nextDownloads,
        messagesSentCount: nextMessages,
        bestMiniGameScore: nextBestMini,
        bestMelonScore: nextBestMelon,
        savedVideoIds: nextSavedVideos,
        downloadedPackIds: nextDownloadedPacks,
      };
      setStudioUser(updated);
      if (newlyUnlockedTrophy) {
        setRecentTrophy(newlyUnlockedTrophy);
      }

      try {
        await updatePublicProfileActivity(studioUser.id, {
          trophies: nextTrophies,
          xp: nextXp,
          downloadsCount: nextDownloads,
          messagesSentCount: nextMessages,
          bestMiniGameScore: nextBestMini,
          bestMelonScore: nextBestMelon,
          savedVideoIds: nextSavedVideos,
          downloadedPackIds: nextDownloadedPacks,
        });
      } catch {
        // Non-fatal; UI state already updated
      }
    },
    [token, studioUser, isOfflineMode]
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
        loginWithGoogle,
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
