import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_AVATAR,
  DEFAULT_SYSTEM_RANKS,
  LocalAccountRecord,
  OWNER_USERNAME,
  STORE_KEYS,
  ensureLocalStoreSeeded,
  getActiveSessionUserId,
  getMemberById,
  hashPassword,
  isOwnerIdentity,
  makeLocalId,
  randomSalt,
  readList,
  sanitizeHandle,
  setActiveSessionUserId,
  upsertMember,
  writeList,
} from '../lib/localStore';
import {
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
  authError: string | null;
  clearAuthError: () => void;
  ranks: RankDefinition[];
  setRanks: React.Dispatch<React.SetStateAction<RankDefinition[]>>;
  setStudioUser: React.Dispatch<React.SetStateAction<StudioUserPublic | null>>;
  permissions: RankPermissions;
  firebaseUser: { uid: string; email?: string | null; displayName?: string | null } | null;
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
  avatarUrl: DEFAULT_AVATAR,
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

function normalizeHandleKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/^@/, '');
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [connectionMode, setConnectionMode] = useState<ConnectionMode>('choose');
  const [token, setToken] = useState<string | null>(null);
  const [studioUser, setStudioUser] = useState<StudioUserPublic | null>(null);
  const [restoringSession, setRestoringSession] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [ranks, setRanks] = useState<RankDefinition[]>(DEFAULT_SYSTEM_RANKS);
  const [recentTrophy, setRecentTrophy] = useState<string | null>(null);

  const dismissRecentTrophy = useCallback(() => setRecentTrophy(null), []);
  const clearAuthError = useCallback(() => setAuthError(null), []);
  const isOfflineMode = connectionMode === 'offline';

  // Seed starter @bloxd-ZayroYT community data on startup
  useEffect(() => {
    ensureLocalStoreSeeded();
  }, []);

  const enterOfflineMode = useCallback(() => {
    setAuthError(null);
    setConnectionMode('offline');
    setRestoringSession(false);
    setToken('offline-local-mode');
    setStudioUser(OFFLINE_LOCAL_USER);
    setRanks([]);
  }, []);

  const enterOnlineMode = useCallback(() => {
    ensureLocalStoreSeeded();
    setAuthError(null);
    setRanks(readList<RankDefinition>(STORE_KEYS.ranks, DEFAULT_SYSTEM_RANKS));
    const savedUid = getActiveSessionUserId();
    if (savedUid) {
      const existing = getMemberById(savedUid);
      if (existing) {
        setToken(existing.id);
        setStudioUser(existing);
        setConnectionMode('online');
        return;
      }
    }
    setToken((prev) => (prev === 'offline-local-mode' ? null : prev));
    setStudioUser((prev) => (prev?.id === OFFLINE_LOCAL_USER.id ? null : prev));
    setConnectionMode('online');
  }, []);

  const returnToConnectionGate = useCallback(() => {
    setAuthError(null);
    setToken((prev) => (prev === 'offline-local-mode' ? null : prev));
    setStudioUser((prev) => (prev?.id === OFFLINE_LOCAL_USER.id ? null : prev));
    setConnectionMode('choose');
  }, []);

  // Automatically restore previous localStorage session when switching into online hub
  useEffect(() => {
    if (connectionMode !== 'online' || studioUser) return;
    ensureLocalStoreSeeded();
    const savedUid = getActiveSessionUserId();
    if (!savedUid) return;
    const found = getMemberById(savedUid);
    if (found) {
      setToken(found.id);
      setStudioUser(found);
    }
  }, [connectionMode, studioUser]);

  useEffect(() => {
    if (!recentTrophy) return;
    const timer = window.setTimeout(() => setRecentTrophy(null), 4500);
    return () => window.clearTimeout(timer);
  }, [recentTrophy]);

  const authFetch = useCallback(
    async (input: RequestInfo | URL, init: RequestInit = {}) => {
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

  const ensureOwnerProfile = useCallback((displayName?: string): StudioUserPublic => {
    const existing = getMemberById('owner-zayro-bd');
    const ownerProfile: StudioUserPublic = existing
      ? {
          ...existing,
          name: displayName?.trim() || existing.name || 'ZayroYT',
          username: OWNER_USERNAME,
          isOwner: true,
          rankIds: Array.from(new Set([...existing.rankIds, 'rank-admin', 'rank-youtuber', 'rank-texture-gen'])),
        }
      : {
          id: 'owner-zayro-bd',
          name: displayName?.trim() || 'ZayroYT',
          username: OWNER_USERNAME,
          bio: 'Official Creator & Owner of Zayro Studio (@bloxd-ZayroYT).',
          avatarUrl: DEFAULT_AVATAR,
          isOwner: true,
          rankIds: ['rank-admin', 'rank-youtuber', 'rank-texture-gen'],
          xp: 2850,
          trophies: ['First Login'],
          downloadsCount: 0,
          messagesSentCount: 0,
          bestMiniGameScore: 0,
          bestMelonScore: 0,
          savedVideoIds: [],
          downloadedPackIds: [],
          followerIds: [],
          followingIds: [],
          joinDate: new Date().toISOString(),
        };
    upsertMember(ownerProfile);
    return ownerProfile;
  }, []);

  const registerStudio = useCallback(
    async (name: string, usernameOrEmail: string, password: string, avatarBase64?: string) => {
      ensureLocalStoreSeeded();
      setAuthError(null);
      const rawKey = normalizeHandleKey(usernameOrEmail);
      if (rawKey.length < 3) {
        const msg = 'Username or email must be at least 3 characters.';
        setAuthError(msg);
        throw new Error(msg);
      }
      if (password.length < 6) {
        const msg = 'Password must be at least 6 characters.';
        setAuthError(msg);
        throw new Error(msg);
      }

      const accounts = readList<LocalAccountRecord>(STORE_KEYS.accounts);
      const isOwner = isOwnerIdentity(usernameOrEmail);

      // Owner account creation/claim automatically unlocks Owner Golden Crown badge + Admin Panel
      if (isOwner) {
        const existingOwnerAcct = accounts.find((a) => a.id === 'owner-zayro-bd' || isOwnerIdentity(a.usernameLower));
        const salt = randomSalt();
        const passwordHash = await hashPassword(password, salt);
        const ownerRecord: LocalAccountRecord = {
          id: 'owner-zayro-bd',
          usernameLower: OWNER_USERNAME.toLowerCase(),
          username: OWNER_USERNAME,
          emailLower: usernameOrEmail.includes('@') ? rawKey : undefined,
          salt,
          passwordHash,
          createdAt: existingOwnerAcct?.createdAt || new Date().toISOString(),
        };
        const nextAccounts = accounts.filter((a) => a.id !== 'owner-zayro-bd' && !isOwnerIdentity(a.usernameLower));
        writeList(STORE_KEYS.accounts, [ownerRecord, ...nextAccounts]);

        const ownerProfile = ensureOwnerProfile(name.trim() || 'ZayroYT');
        if (avatarBase64) {
          ownerProfile.avatarUrl = avatarBase64.slice(0, 180000);
          upsertMember(ownerProfile);
        }
        setActiveSessionUserId(ownerProfile.id);
        setToken(ownerProfile.id);
        setStudioUser(ownerProfile);
        setConnectionMode('online');
        setRecentTrophy('First Login');
        return;
      }

      const duplicate = accounts.find(
        (a) => a.usernameLower === rawKey || (a.emailLower && a.emailLower === rawKey)
      );
      if (duplicate) {
        const msg = 'An account with this username/email already exists in this browser. Switch to Sign In.';
        setAuthError(msg);
        throw new Error(msg);
      }

      const id = makeLocalId('usr');
      const cleanHandle = usernameOrEmail.includes('@')
        ? sanitizeHandle(name.trim() || rawKey.split('@')[0])
        : sanitizeHandle(usernameOrEmail.trim());
      const salt = randomSalt();
      const passwordHash = await hashPassword(password, salt);

      const newAccount: LocalAccountRecord = {
        id,
        usernameLower: cleanHandle.toLowerCase(),
        username: cleanHandle,
        emailLower: usernameOrEmail.includes('@') ? rawKey : undefined,
        salt,
        passwordHash,
        createdAt: new Date().toISOString(),
      };
      writeList(STORE_KEYS.accounts, [newAccount, ...accounts]);

      const newProfile: StudioUserPublic = {
        id,
        name: name.trim().slice(0, 60) || cleanHandle,
        username: cleanHandle.slice(0, 32),
        bio: 'Bloxd.io player & Zayro Studio creator.',
        avatarUrl: (avatarBase64 || DEFAULT_AVATAR).slice(0, 180000),
        isOwner: false,
        rankIds: [],
        xp: 50,
        trophies: ['First Login'],
        downloadsCount: 0,
        messagesSentCount: 0,
        bestMiniGameScore: 0,
        bestMelonScore: 0,
        savedVideoIds: [],
        downloadedPackIds: [],
        followerIds: [],
        followingIds: [],
        joinDate: new Date().toISOString(),
      };
      upsertMember(newProfile);
      setActiveSessionUserId(id);
      setToken(id);
      setStudioUser(newProfile);
      setConnectionMode('online');
      setRecentTrophy('First Login');
    },
    [ensureOwnerProfile]
  );

  const loginStudio = useCallback(
    async (usernameOrEmail: string, password: string, name?: string) => {
      ensureLocalStoreSeeded();
      setAuthError(null);
      const rawKey = normalizeHandleKey(usernameOrEmail);
      if (!rawKey || !password) {
        const msg = 'Please enter your username/email and password.';
        setAuthError(msg);
        throw new Error(msg);
      }

      const accounts = readList<LocalAccountRecord>(STORE_KEYS.accounts);

      // Owner shortcut: if ZayroBangladeshYT logs in for the first time with no saved local account yet, create local credentials on the fly
      if (isOwnerIdentity(usernameOrEmail)) {
        const ownerAcct = accounts.find((a) => a.id === 'owner-zayro-bd' || isOwnerIdentity(a.usernameLower));
        if (!ownerAcct) {
          await registerStudio(name?.trim() || 'ZayroYT', OWNER_USERNAME, password);
          return;
        }
        const computed = await hashPassword(password, ownerAcct.salt);
        if (computed !== ownerAcct.passwordHash) {
          const msg = 'Incorrect password for local Owner profile ZayroBangladeshYT.';
          setAuthError(msg);
          throw new Error(msg);
        }
        const ownerProfile = ensureOwnerProfile(name?.trim() || undefined);
        setActiveSessionUserId(ownerProfile.id);
        setToken(ownerProfile.id);
        setStudioUser(ownerProfile);
        setConnectionMode('online');
        return;
      }

      const account = accounts.find(
        (a) => a.usernameLower === rawKey || (a.emailLower && a.emailLower === rawKey)
      );
      if (!account) {
        const msg = 'No account found with that username/email in this browser. Switch to "Create Account" to register instantly!';
        setAuthError(msg);
        throw new Error(msg);
      }
      const computed = await hashPassword(password, account.salt);
      if (computed !== account.passwordHash) {
        const msg = 'Incorrect password. Please try again.';
        setAuthError(msg);
        throw new Error(msg);
      }

      let profile = getMemberById(account.id);
      if (!profile) {
        profile = {
          id: account.id,
          name: name?.trim() || account.username,
          username: account.username,
          bio: 'Bloxd.io player & Zayro Studio creator.',
          avatarUrl: DEFAULT_AVATAR,
          isOwner: false,
          rankIds: [],
          xp: 50,
          trophies: ['First Login'],
          downloadsCount: 0,
          messagesSentCount: 0,
          bestMiniGameScore: 0,
          bestMelonScore: 0,
          savedVideoIds: [],
          downloadedPackIds: [],
          followerIds: [],
          followingIds: [],
          joinDate: account.createdAt,
        };
        upsertMember(profile);
      }

      setActiveSessionUserId(profile.id);
      setToken(profile.id);
      setStudioUser(profile);
      setConnectionMode('online');
    },
    [ensureOwnerProfile, registerStudio]
  );

  const loginWithGoogle = useCallback(async () => {
    setAuthError('External Google/Firebase login is disabled in Standalone mode. Use Sign In or Create Account above!');
    throw new Error('External Google/Firebase login is disabled in Standalone mode. Use Sign In or Create Account above!');
  }, []);

  const claimZayroPassword = useCallback(
    async (name: string, password: string) => {
      await registerStudio(name || 'ZayroYT', OWNER_USERNAME, password);
    },
    [registerStudio]
  );

  const logoutStudio = useCallback(async () => {
    setActiveSessionUserId(null);
    setToken(null);
    setStudioUser(null);
    setAuthError(null);
    setRanks(readList<RankDefinition>(STORE_KEYS.ranks, DEFAULT_SYSTEM_RANKS));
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
        throw new Error('Sign in to follow players.');
      }
      const res = await toggleFollowMemberFirestore(studioUser, targetUserId);
      setStudioUser(res.user);
      return res;
    },
    [studioUser, isOfflineMode, token]
  );

  const linkFirebaseGoogle = useCallback(async () => {
    // No external cloud setup needed in standalone localStorage mode
  }, []);

  const unlinkFirebaseGoogle = useCallback(async () => {
    // No external cloud setup needed in standalone localStorage mode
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
        authError,
        clearAuthError,
        ranks,
        setRanks,
        setStudioUser,
        permissions,
        firebaseUser: null,
        firebaseProfile: null,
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
