import type { User } from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { getDownloadURL, ref as storageRef, uploadBytesResumable } from 'firebase/storage';
import { db, storage } from '../firebase';
import { OperationType, handleFirestoreError } from './firestoreError';
import type {
  ChatGroup,
  ChatMessage,
  ChatReactionMap,
  CommunityPost,
  LeaderboardEntry,
  RankDefinition,
  RankPermissions,
  ResourcePack,
  SocialLinks,
  SpinWheelItem,
  StudioNotification,
  StudioUserPublic,
  StudioVideo,
  TextureGenApplication,
  WikiArticle,
  WikiCategory,
  YouTuberApplication,
} from '../types';

export const OWNER_EMAIL = 'zayrobangladeshyt@gmail.com';
export const OWNER_USERNAME = 'ZayroBangladeshYT';
export const OFFICIAL_CHAT_ROOM_ID = 'official-zayro-lounge';
export const DEFAULT_AVATAR = '/assets/aistudio/zayro_main_avatar_e15aed66.png';
export const DEFAULT_PACK_THUMB = '/assets/aistudio/zayro_studio_banner_1795684114923_bdf02662.jpg';

const TEN_MINUTES_MS = 10 * 60 * 1000;

export const SYSTEM_RANKS: RankDefinition[] = [
  {
    id: 'rank-admin',
    name: 'Admin',
    color: 'amber',
    description: 'Full Zayro Studio moderation and approval controls',
    isSystem: true,
    permissions: { isAdmin: true, canApprove: true, canManageRanks: true, canModerate: true },
  },
  {
    id: 'rank-youtuber',
    name: 'YouTuber',
    color: 'rose',
    description: 'Verified Zayro Studio YouTube content creator',
    isSystem: true,
    permissions: { isAdmin: false, canApprove: false, canManageRanks: false, canModerate: false },
  },
  {
    id: 'rank-texture-gen',
    name: 'Texture Generator',
    color: 'emerald',
    description: 'Unlocked Auto Texture Gen & BloxdCut creator privileges',
    isSystem: true,
    permissions: { isAdmin: false, canApprove: false, canManageRanks: false, canModerate: false },
  },
];

export function isSuperOwnerUser(fbUser: User | null): boolean {
  return Boolean(
    fbUser && fbUser.emailVerified && fbUser.email?.toLowerCase() === OWNER_EMAIL
  );
}

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function toIso(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  if (typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

function sanitizeHandle(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 28);
  return cleaned.length >= 2 ? cleaned : `Player${Math.floor(100 + Math.random() * 900)}`;
}

export function extractYoutubeId(input: string): string {
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const u = new URL(trimmed);
    if (u.hostname.includes('youtu.be')) {
      return u.pathname.replace('/', '').slice(0, 11);
    }
    const v = u.searchParams.get('v');
    if (v) return v.slice(0, 11);
    const parts = u.pathname.split('/').filter(Boolean);
    const embedIdx = parts.findIndex((p) => p === 'embed' || p === 'shorts' || p === 'live');
    if (embedIdx >= 0 && parts[embedIdx + 1]) return parts[embedIdx + 1].slice(0, 11);
  } catch {
    // ignore invalid URL
  }
  return trimmed.slice(0, 11);
}

function docToPublicUser(id: string, data: Record<string, unknown>): StudioUserPublic {
  return {
    id,
    name: String(data.name || data.username || 'Player'),
    username: String(data.username || 'Player'),
    bio: String(data.bio || ''),
    avatarUrl: String(data.avatarUrl || DEFAULT_AVATAR),
    isOwner: Boolean(data.isOwner),
    rankIds: Array.isArray(data.rankIds) ? (data.rankIds as string[]) : [],
    xp: Number(data.xp) || 0,
    trophies: Array.isArray(data.trophies) ? (data.trophies as string[]) : [],
    downloadsCount: Number(data.downloadsCount) || 0,
    messagesSentCount: Number(data.messagesSentCount) || 0,
    bestMiniGameScore: Number(data.bestMiniGameScore) || 0,
    bestMelonScore: Number(data.bestMelonScore) || 0,
    savedVideoIds: Array.isArray(data.savedVideoIds) ? (data.savedVideoIds as string[]) : [],
    downloadedPackIds: Array.isArray(data.downloadedPackIds) ? (data.downloadedPackIds as string[]) : [],
    followerIds: Array.isArray(data.followerIds) ? (data.followerIds as string[]) : [],
    followingIds: Array.isArray(data.followingIds) ? (data.followingIds as string[]) : [],
    socialLinks: (data.socialLinks as SocialLinks | undefined) ?? undefined,
    lastPostAt: typeof data.lastPostAt === 'string' ? data.lastPostAt : undefined,
    joinDate: typeof data.joinDate === 'string' ? data.joinDate : toIso(data.joinDate),
  };
}

function docToPost(id: string, data: Record<string, unknown>): CommunityPost {
  return {
    id,
    authorId: String(data.authorId || ''),
    authorName: String(data.authorName || 'Player'),
    authorUsername: String(data.authorUsername || 'Player'),
    authorAvatarUrl: String(data.authorAvatarUrl || DEFAULT_AVATAR),
    text: String(data.text || ''),
    imageUrl: typeof data.imageUrl === 'string' && data.imageUrl ? data.imageUrl : undefined,
    videoUrl: typeof data.videoUrl === 'string' && data.videoUrl ? data.videoUrl : undefined,
    videoFileName: typeof data.videoFileName === 'string' && data.videoFileName ? data.videoFileName : undefined,
    likes: Array.isArray(data.likes) ? (data.likes as string[]) : [],
    createdAt: toIso(data.createdAt),
  };
}

function docToChatGroup(id: string, data: Record<string, unknown>): ChatGroup {
  return {
    id,
    name: String(data.name || 'Chat'),
    description: typeof data.description === 'string' ? data.description : undefined,
    type: (data.type as ChatGroup['type']) || 'group',
    isOfficial: Boolean(data.isOfficial),
    memberIds: Array.isArray(data.memberIds) ? (data.memberIds as string[]) : [],
    createdBy: String(data.createdBy || ''),
    createdAt: toIso(data.createdAt),
  };
}

function docToChatMessage(id: string, data: Record<string, unknown>): ChatMessage {
  return {
    id,
    roomId: String(data.roomId || ''),
    uid: String(data.uid || ''),
    name: String(data.name || data.username || 'Player'),
    username: String(data.username || 'Player'),
    avatarUrl: String(data.avatarUrl || DEFAULT_AVATAR),
    text: String(data.text || ''),
    imageUrl: typeof data.imageUrl === 'string' && data.imageUrl ? data.imageUrl : undefined,
    reactions: (data.reactions && typeof data.reactions === 'object'
      ? (data.reactions as ChatReactionMap)
      : {}),
    createdAt: toIso(data.createdAt),
  };
}

function docToPack(id: string, data: Record<string, unknown>): ResourcePack & { fileDataUrl?: string } {
  return {
    id,
    type: (data.type as ResourcePack['type']) || 'Texture Pack',
    title: String(data.title || 'Pack'),
    description: String(data.description || ''),
    authorId: String(data.authorId || ''),
    author: String(data.author || 'Creator'),
    thumbnailUrl: String(data.thumbnailUrl || DEFAULT_PACK_THUMB),
    downloadUrl: String(data.downloadUrl || ''),
    hasFile: Boolean(data.hasFile),
    fileName: typeof data.fileName === 'string' ? data.fileName : undefined,
    fileSize: typeof data.fileSize === 'number' ? data.fileSize : undefined,
    fileDataUrl: typeof data.fileDataUrl === 'string' ? data.fileDataUrl : undefined,
    codeSnippet: typeof data.codeSnippet === 'string' ? data.codeSnippet : undefined,
    downloads: Number(data.downloads) || 0,
    status: (data.status as ResourcePack['status']) || 'approved',
    createdAt: toIso(data.createdAt),
  };
}

function docToVideo(id: string, data: Record<string, unknown>): StudioVideo {
  return {
    id,
    title: String(data.title || 'Video'),
    category: (data.category as StudioVideo['category']) || 'BedWars',
    youtubeUrl: String(data.youtubeUrl || ''),
    youtubeId: String(data.youtubeId || ''),
    thumbnailUrl: String(data.thumbnailUrl || DEFAULT_PACK_THUMB),
    duration: String(data.duration || '10:00'),
    authorId: String(data.authorId || ''),
    addedBy: String(data.addedBy || 'Creator'),
    status: (data.status as StudioVideo['status']) || 'approved',
    createdAt: toIso(data.createdAt),
  };
}

function docToWiki(id: string, data: Record<string, unknown>): WikiArticle {
  return {
    id,
    title: String(data.title || 'Guide'),
    category: (data.category as WikiCategory) || 'Bloxd.io',
    summary: String(data.summary || ''),
    content: String(data.content || ''),
    authorId: String(data.authorId || ''),
    authorName: String(data.authorName || 'Author'),
    authorUsername: String(data.authorUsername || 'Author'),
    status: (data.status as WikiArticle['status']) || 'approved',
    createdAt: toIso(data.createdAt),
  };
}

function docToSpinWheel(id: string, data: Record<string, unknown>): SpinWheelItem {
  return {
    id,
    title: String(data.title || 'Giveaway Wheel'),
    status: (data.status as SpinWheelItem['status']) || 'open',
    hostUserId: typeof data.hostUserId === 'string' ? data.hostUserId : undefined,
    hostUsername: typeof data.hostUsername === 'string' ? data.hostUsername : undefined,
    wheelBackgroundUrl:
      typeof data.wheelBackgroundUrl === 'string' ? data.wheelBackgroundUrl : undefined,
    wheelBackgroundColor:
      typeof data.wheelBackgroundColor === 'string' ? data.wheelBackgroundColor : undefined,
    packs: Array.isArray(data.packs) ? (data.packs as string[]) : [],
    entries: Array.isArray(data.entries) ? (data.entries as SpinWheelItem['entries']) : [],
    spinSeq: Number(data.spinSeq) || 0,
    winnerIndex: typeof data.winnerIndex === 'number' ? data.winnerIndex : null,
    lastWinner:
      data.lastWinner && typeof data.lastWinner === 'object'
        ? (data.lastWinner as SpinWheelItem['lastWinner'])
        : null,
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

function docToNotification(id: string, data: Record<string, unknown>): StudioNotification {
  return {
    id,
    type: (data.type as StudioNotification['type']) || 'system',
    title: String(data.title || 'Notification'),
    message: String(data.message || ''),
    targetKind: data.targetKind as StudioNotification['targetKind'],
    targetId: typeof data.targetId === 'string' ? data.targetId : undefined,
    roomId: typeof data.roomId === 'string' ? data.roomId : undefined,
    senderUserId: typeof data.senderUserId === 'string' ? data.senderUserId : undefined,
    recipientUserIds: Array.isArray(data.recipientUserIds)
      ? (data.recipientUserIds as string[])
      : [],
    status: data.status as StudioNotification['status'],
    readBy: Array.isArray(data.readBy) ? (data.readBy as string[]) : [],
    createdAt: toIso(data.createdAt),
  };
}

function docToLeaderboard(id: string, data: Record<string, unknown>): LeaderboardEntry {
  return {
    id,
    uid: String(data.uid || id),
    username: String(data.username || 'Player'),
    score: Number(data.score) || 0,
    diamonds: Number(data.diamonds) || 0,
    updatedAt: toIso(data.updatedAt),
  };
}

function docToYouTuberApp(id: string, data: Record<string, unknown>): YouTuberApplication {
  return {
    id,
    userId: String(data.userId || ''),
    username: String(data.username || ''),
    displayName: String(data.displayName || ''),
    channelUrl: String(data.channelUrl || ''),
    subscriberCount: Number(data.subscriberCount) || 0,
    zayroVideoUrl: String(data.zayroVideoUrl || ''),
    videoViewsCount: Number(data.videoViewsCount) || 0,
    status: (data.status as YouTuberApplication['status']) || 'pending',
    createdAt: toIso(data.createdAt),
  };
}

function docToTextureGenApp(id: string, data: Record<string, unknown>): TextureGenApplication {
  return {
    id,
    userId: String(data.userId || ''),
    username: String(data.username || ''),
    displayName: String(data.displayName || ''),
    bloxdUsername: String(data.bloxdUsername || ''),
    gemsAmount: Number(data.gemsAmount) || 0,
    proofImageUrl: typeof data.proofImageUrl === 'string' ? data.proofImageUrl : undefined,
    note: typeof data.note === 'string' ? data.note : undefined,
    status: (data.status as TextureGenApplication['status']) || 'pending',
    createdAt: toIso(data.createdAt),
  };
}

// ============================================================
// 1. Profiles & Owner Bootstrap
// ============================================================
export async function ensureFirebaseStudioUser(
  fbUser: User,
  overrides?: { name?: string; username?: string; avatarUrl?: string }
): Promise<StudioUserPublic> {
  const isOwner = isSuperOwnerUser(fbUser);
  const pubPath = `publicProfiles/${fbUser.uid}`;
  const privPath = `users/${fbUser.uid}`;
  const pubRef = doc(db, 'publicProfiles', fbUser.uid);
  const privRef = doc(db, 'users', fbUser.uid);

  const defaultName =
    overrides?.name?.trim() ||
    (isOwner ? 'ZayroYT' : fbUser.displayName?.trim() || fbUser.email?.split('@')[0] || 'Player');
  const defaultUsername = isOwner
    ? OWNER_USERNAME
    : sanitizeHandle(overrides?.username || fbUser.displayName || fbUser.email?.split('@')[0] || 'Player');
  const defaultAvatar = (overrides?.avatarUrl || fbUser.photoURL || DEFAULT_AVATAR).slice(0, 180000);
  const nowIso = new Date().toISOString();

  let publicUser: StudioUserPublic;

  try {
    const pubSnap = await getDoc(pubRef);
    if (!pubSnap.exists()) {
      const initialRankIds = isOwner ? ['rank-admin', 'rank-texture-gen'] : [];
      const pubPayload = {
        id: fbUser.uid,
        name: defaultName.slice(0, 60),
        username: defaultUsername.slice(0, 32),
        bio: isOwner ? 'Official Creator & Owner of Zayro Studio.' : 'Bloxd.io player & creator.',
        avatarUrl: defaultAvatar,
        isOwner,
        isPublic: true,
        rankIds: initialRankIds,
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
        joinDate: nowIso,
        updatedAt: serverTimestamp(),
      };
      await setDoc(pubRef, pubPayload);
      publicUser = docToPublicUser(fbUser.uid, { ...pubPayload, updatedAt: nowIso });
    } else {
      publicUser = docToPublicUser(fbUser.uid, pubSnap.data() as Record<string, unknown>);
      if (isOwner && !publicUser.isOwner) {
        await updateDoc(pubRef, {
          isOwner: true,
          rankIds: Array.from(new Set([...publicUser.rankIds, 'rank-admin', 'rank-texture-gen'])),
          updatedAt: serverTimestamp(),
        });
        publicUser = {
          ...publicUser,
          isOwner: true,
          rankIds: Array.from(new Set([...publicUser.rankIds, 'rank-admin', 'rank-texture-gen'])),
        };
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, pubPath);
  }

  try {
    const privSnap = await getDoc(privRef);
    if (!privSnap.exists() && fbUser.emailVerified) {
      await setDoc(privRef, {
        uid: fbUser.uid,
        username: publicUser.username.slice(0, 32),
        email: (fbUser.email || '').slice(0, 120),
        bio: publicUser.bio.slice(0, 280),
        avatarUrl: publicUser.avatarUrl.slice(0, 180000),
        trophies: publicUser.trophies.slice(0, 20),
        xp: publicUser.xp,
        downloadsCount: publicUser.downloadsCount,
        messagesSentCount: publicUser.messagesSentCount,
        bestMiniGameScore: publicUser.bestMiniGameScore,
        savedVideoIds: publicUser.savedVideoIds.slice(0, 50),
        downloadedPackIds: publicUser.downloadedPackIds.slice(0, 100),
        joinDate: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, privPath);
  }

  if (isOwner) {
    void seedOwnerDefaults(fbUser.uid).catch(() => {});
  }

  return publicUser;
}

async function seedOwnerDefaults(ownerUid: string): Promise<void> {
  // Ensure default system ranks exist
  for (const rk of SYSTEM_RANKS) {
    const rRef = doc(db, 'ranks', rk.id);
    const snap = await getDoc(rRef);
    if (!snap.exists()) {
      await setDoc(rRef, { ...rk, isPublic: true });
    }
  }

  // Ensure owner marker exists in /admins
  const adminRef = doc(db, 'admins', ownerUid);
  const adminSnap = await getDoc(adminRef);
  if (!adminSnap.exists()) {
    await setDoc(adminRef, {
      uid: ownerUid,
      grantedBy: ownerUid,
      createdAt: serverTimestamp(),
    });
  }

  // Ensure Official Zayro Lounge exists
  const loungeRef = doc(db, 'chatGroups', OFFICIAL_CHAT_ROOM_ID);
  const loungeSnap = await getDoc(loungeRef);
  if (!loungeSnap.exists()) {
    await setDoc(loungeRef, {
      id: OFFICIAL_CHAT_ROOM_ID,
      name: 'Official Zayro Lounge',
      description: 'Official real-time chat channel for Zayro Studio & Bloxd.io players.',
      type: 'official',
      isOfficial: true,
      memberIds: [ownerUid],
      createdBy: ownerUid,
      createdAt: serverTimestamp(),
    });
  }
}

export async function updatePublicProfileIdentity(
  uid: string,
  payload: { name: string; username: string; bio: string; avatarUrl: string; socialLinks?: SocialLinks }
): Promise<void> {
  const path = `publicProfiles/${uid}`;
  try {
    const cleanSocial: Record<string, string> = {};
    if (payload.socialLinks) {
      for (const [k, v] of Object.entries(payload.socialLinks)) {
        if (typeof v === 'string' && v.trim()) {
          cleanSocial[k] = v.trim().slice(0, 200);
        }
      }
    }
    await updateDoc(doc(db, 'publicProfiles', uid), {
      name: payload.name.trim().slice(0, 60),
      username: sanitizeHandle(payload.username).slice(0, 32),
      bio: payload.bio.slice(0, 280),
      avatarUrl: payload.avatarUrl.slice(0, 180000),
      socialLinks: cleanSocial,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updatePublicProfileActivity(
  uid: string,
  updates: Partial<{
    xp: number;
    trophies: string[];
    downloadsCount: number;
    messagesSentCount: number;
    bestMiniGameScore: number;
    bestMelonScore: number;
    savedVideoIds: string[];
    downloadedPackIds: string[];
    lastPostAt: string;
    followingIds: string[];
  }>
): Promise<void> {
  const path = `publicProfiles/${uid}`;
  try {
    await updateDoc(doc(db, 'publicProfiles', uid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function toggleFollowMemberFirestore(
  me: StudioUserPublic,
  targetUserId: string
): Promise<{ following: boolean; user: StudioUserPublic; targetUser: StudioUserPublic }> {
  const targetRef = doc(db, 'publicProfiles', targetUserId);
  const meRef = doc(db, 'publicProfiles', me.id);
  try {
    const targetSnap = await getDoc(targetRef);
    if (!targetSnap.exists()) throw new Error('Player profile not found.');
    const target = docToPublicUser(targetSnap.id, targetSnap.data() as Record<string, unknown>);
    const myFollowing = me.followingIds ?? [];
    const targetFollowers = target.followerIds ?? [];
    const already = myFollowing.includes(targetUserId);

    const nextMyFollowing = already
      ? myFollowing.filter((id) => id !== targetUserId)
      : [...myFollowing, targetUserId].slice(-500);
    const nextTargetFollowers = already
      ? targetFollowers.filter((id) => id !== me.id)
      : Array.from(new Set([...targetFollowers, me.id])).slice(-500);

    const batch = writeBatch(db);
    batch.update(meRef, { followingIds: nextMyFollowing, updatedAt: serverTimestamp() });
    batch.update(targetRef, { followerIds: nextTargetFollowers, updatedAt: serverTimestamp() });
    await batch.commit();

    return {
      following: !already,
      user: { ...me, followingIds: nextMyFollowing },
      targetUser: { ...target, followerIds: nextTargetFollowers },
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `publicProfiles/${targetUserId}`);
  }
}

// ============================================================
// 2. Subscriptions (Real-Time onSnapshot — Zero WebSockets!)
// ============================================================
export function subscribeMembers(cb: (members: StudioUserPublic[]) => void): Unsubscribe {
  const q = query(collection(db, 'publicProfiles'), where('isPublic', '==', true), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => docToPublicUser(d.id, d.data() as Record<string, unknown>));
      cb(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'publicProfiles');
    }
  );
}

export function subscribeRanks(cb: (ranks: RankDefinition[]) => void): Unsubscribe {
  const q = query(collection(db, 'ranks'), where('isPublic', '==', true), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const remote = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          name: String(data.name || 'Rank'),
          color: (data.color as RankDefinition['color']) || 'cyan',
          iconUrl: typeof data.iconUrl === 'string' && data.iconUrl ? data.iconUrl : undefined,
          description: typeof data.description === 'string' ? data.description : undefined,
          isSystem: Boolean(data.isSystem),
          permissions: (data.permissions as RankPermissions) || {
            isAdmin: false,
            canApprove: false,
            canManageRanks: false,
            canModerate: false,
          },
        };
      });
      if (remote.length === 0) {
        cb(SYSTEM_RANKS);
      } else {
        const ids = new Set(remote.map((r) => r.id));
        cb([...remote, ...SYSTEM_RANKS.filter((sr) => !ids.has(sr.id))]);
      }
    },
    () => {
      cb(SYSTEM_RANKS);
    }
  );
}

export function subscribeChatGroups(
  uid: string,
  cb: (groups: ChatGroup[]) => void
): Unsubscribe {
  const publicMap = new Map<string, ChatGroup>();
  const memberMap = new Map<string, ChatGroup>();

  const emit = () => {
    const merged = new Map<string, ChatGroup>();
    merged.set(OFFICIAL_CHAT_ROOM_ID, {
      id: OFFICIAL_CHAT_ROOM_ID,
      name: 'Official Zayro Lounge',
      description: 'Official real-time chat channel for Zayro Studio & Bloxd.io players.',
      type: 'official',
      isOfficial: true,
      memberIds: [uid],
      createdBy: OWNER_USERNAME,
      createdAt: new Date(0).toISOString(),
    });
    for (const [id, g] of publicMap) merged.set(id, g);
    for (const [id, g] of memberMap) merged.set(id, g);
    cb(Array.from(merged.values()));
  };

  const qPublic = query(
    collection(db, 'chatGroups'),
    where('type', 'in', ['official', 'group']),
    limit(50)
  );
  const qMember = query(
    collection(db, 'chatGroups'),
    where('memberIds', 'array-contains', uid),
    limit(50)
  );

  const unsub1 = onSnapshot(
    qPublic,
    (snap) => {
      publicMap.clear();
      snap.docs.forEach((d) => publicMap.set(d.id, docToChatGroup(d.id, d.data() as Record<string, unknown>)));
      emit();
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'chatGroups')
  );

  const unsub2 = onSnapshot(
    qMember,
    (snap) => {
      memberMap.clear();
      snap.docs.forEach((d) => memberMap.set(d.id, docToChatGroup(d.id, d.data() as Record<string, unknown>)));
      emit();
    },
    () => {
      // keep public rooms visible if DM query is initializing
    }
  );

  return () => {
    unsub1();
    unsub2();
  };
}

export function subscribeRoomMessages(
  roomId: string,
  cb: (msgs: ChatMessage[]) => void
): Unsubscribe {
  const q = query(collection(db, 'chatGroups', roomId, 'messages'), orderBy('createdAt', 'asc'), limit(120));
  return onSnapshot(
    q,
    (snap) => {
      cb(snap.docs.map((d) => docToChatMessage(d.id, d.data() as Record<string, unknown>)));
    },
    () => {
      cb([]);
    }
  );
}

export function subscribePosts(cb: (posts: CommunityPost[]) => void): Unsubscribe {
  const q = query(
    collection(db, 'posts'),
    where('isPublic', '==', true),
    orderBy('createdAt', 'desc'),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => docToPost(d.id, d.data() as Record<string, unknown>))),
    (err) => {
      // Fallback without orderBy in case composite index isn't created yet
      if (String(err).includes('index')) {
        const simpleQ = query(collection(db, 'posts'), where('isPublic', '==', true), limit(60));
        onSnapshot(simpleQ, (s) => {
          const list = s.docs.map((d) => docToPost(d.id, d.data() as Record<string, unknown>));
          list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
          cb(list);
        });
        return;
      }
      handleFirestoreError(err, OperationType.LIST, 'posts');
    }
  );
}

export function subscribePacks(
  uid: string,
  isAdmin: boolean,
  cb: (packs: ResourcePack[]) => void
): Unsubscribe {
  if (isAdmin) {
    const q = query(collection(db, 'packs'), limit(100));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => docToPack(d.id, d.data() as Record<string, unknown>));
        list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        cb(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'packs')
    );
  }
  const approvedMap = new Map<string, ResourcePack>();
  const mineMap = new Map<string, ResourcePack>();
  const emit = () => {
    const merged = new Map<string, ResourcePack>();
    for (const [k, v] of approvedMap) merged.set(k, v);
    for (const [k, v] of mineMap) merged.set(k, v);
    const list = Array.from(merged.values());
    list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    cb(list);
  };
  const u1 = onSnapshot(
    query(collection(db, 'packs'), where('status', '==', 'approved'), limit(80)),
    (snap) => {
      approvedMap.clear();
      snap.docs.forEach((d) => approvedMap.set(d.id, docToPack(d.id, d.data() as Record<string, unknown>)));
      emit();
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'packs')
  );
  const u2 = onSnapshot(
    query(collection(db, 'packs'), where('authorId', '==', uid), limit(30)),
    (snap) => {
      mineMap.clear();
      snap.docs.forEach((d) => mineMap.set(d.id, docToPack(d.id, d.data() as Record<string, unknown>)));
      emit();
    },
    () => {}
  );
  return () => {
    u1();
    u2();
  };
}

export function subscribeVideos(
  uid: string,
  isAdmin: boolean,
  cb: (videos: StudioVideo[]) => void
): Unsubscribe {
  if (isAdmin) {
    return onSnapshot(
      query(collection(db, 'videos'), limit(100)),
      (snap) => {
        const list = snap.docs.map((d) => docToVideo(d.id, d.data() as Record<string, unknown>));
        list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        cb(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'videos')
    );
  }
  const approvedMap = new Map<string, StudioVideo>();
  const mineMap = new Map<string, StudioVideo>();
  const emit = () => {
    const merged = new Map<string, StudioVideo>();
    for (const [k, v] of approvedMap) merged.set(k, v);
    for (const [k, v] of mineMap) merged.set(k, v);
    const list = Array.from(merged.values());
    list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    cb(list);
  };
  const u1 = onSnapshot(
    query(collection(db, 'videos'), where('status', '==', 'approved'), limit(80)),
    (snap) => {
      approvedMap.clear();
      snap.docs.forEach((d) => approvedMap.set(d.id, docToVideo(d.id, d.data() as Record<string, unknown>)));
      emit();
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'videos')
  );
  const u2 = onSnapshot(
    query(collection(db, 'videos'), where('authorId', '==', uid), limit(30)),
    (snap) => {
      mineMap.clear();
      snap.docs.forEach((d) => mineMap.set(d.id, docToVideo(d.id, d.data() as Record<string, unknown>)));
      emit();
    },
    () => {}
  );
  return () => {
    u1();
    u2();
  };
}

export function subscribeWikiArticles(
  uid: string,
  isAdmin: boolean,
  cb: (articles: WikiArticle[]) => void
): Unsubscribe {
  if (isAdmin) {
    return onSnapshot(
      query(collection(db, 'wikiArticles'), limit(100)),
      (snap) => {
        const list = snap.docs.map((d) => docToWiki(d.id, d.data() as Record<string, unknown>));
        list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        cb(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'wikiArticles')
    );
  }
  const approvedMap = new Map<string, WikiArticle>();
  const mineMap = new Map<string, WikiArticle>();
  const emit = () => {
    const merged = new Map<string, WikiArticle>();
    for (const [k, v] of approvedMap) merged.set(k, v);
    for (const [k, v] of mineMap) merged.set(k, v);
    const list = Array.from(merged.values());
    list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    cb(list);
  };
  const u1 = onSnapshot(
    query(collection(db, 'wikiArticles'), where('status', '==', 'approved'), limit(80)),
    (snap) => {
      approvedMap.clear();
      snap.docs.forEach((d) => approvedMap.set(d.id, docToWiki(d.id, d.data() as Record<string, unknown>)));
      emit();
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'wikiArticles')
  );
  const u2 = onSnapshot(
    query(collection(db, 'wikiArticles'), where('authorId', '==', uid), limit(30)),
    (snap) => {
      mineMap.clear();
      snap.docs.forEach((d) => mineMap.set(d.id, docToWiki(d.id, d.data() as Record<string, unknown>)));
      emit();
    },
    () => {}
  );
  return () => {
    u1();
    u2();
  };
}

export function subscribeSpinWheels(cb: (wheels: SpinWheelItem[]) => void): Unsubscribe {
  const q = query(collection(db, 'spinWheels'), where('isPublic', '==', true), limit(25));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => docToSpinWheel(d.id, d.data() as Record<string, unknown>))
        .filter((w) => w.status !== 'closed');
      list.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
      cb(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'spinWheels')
  );
}

export function subscribeNotifications(
  uid: string,
  isAdmin: boolean,
  cb: (notifs: StudioNotification[]) => void
): Unsubscribe {
  const q = isAdmin
    ? query(collection(db, 'notifications'), limit(60))
    : query(
        collection(db, 'notifications'),
        where('recipientUserIds', 'array-contains', uid),
        limit(40)
      );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => docToNotification(d.id, d.data() as Record<string, unknown>));
      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      cb(list);
    },
    () => cb([])
  );
}

export function subscribeYouTuberApps(
  uid: string,
  isAdmin: boolean,
  cb: (apps: YouTuberApplication[]) => void
): Unsubscribe {
  const q = isAdmin
    ? query(collection(db, 'youtuberApplications'), limit(60))
    : query(collection(db, 'youtuberApplications'), where('userId', '==', uid), limit(10));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => docToYouTuberApp(d.id, d.data() as Record<string, unknown>))),
    () => cb([])
  );
}

export function subscribeTextureGenApps(
  uid: string,
  isAdmin: boolean,
  cb: (apps: TextureGenApplication[]) => void
): Unsubscribe {
  const q = isAdmin
    ? query(collection(db, 'textureGenApplications'), limit(60))
    : query(collection(db, 'textureGenApplications'), where('userId', '==', uid), limit(10));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => docToTextureGenApp(d.id, d.data() as Record<string, unknown>))),
    () => cb([])
  );
}

export function subscribeLeaderboard(
  collectionName: 'leaderboard' | 'melonLeaderboard',
  cb: (entries: LeaderboardEntry[]) => void
): Unsubscribe {
  const q = query(collection(db, collectionName), where('isPublic', '==', true), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => docToLeaderboard(d.id, d.data() as Record<string, unknown>));
      list.sort((a, b) => b.score - a.score);
      cb(list);
    },
    () => cb([])
  );
}

// ============================================================
// 3. Chat Mutations
// ============================================================
export async function sendChatMessageFirestore(
  user: StudioUserPublic,
  roomId: string,
  text: string,
  imageUrl?: string
): Promise<ChatMessage> {
  const id = makeId('msg');
  const path = `chatGroups/${roomId}/messages/${id}`;
  const cleanText = text.trim().slice(0, 600);
  const cleanImg = imageUrl?.trim() ? imageUrl.trim().slice(0, 400000) : undefined;
  if (!cleanText && !cleanImg) throw new Error('Message cannot be empty.');

  const payload: Record<string, unknown> = {
    id,
    roomId,
    uid: user.id,
    name: user.name.slice(0, 60),
    username: user.username.slice(0, 32),
    avatarUrl: (user.avatarUrl || DEFAULT_AVATAR).slice(0, 180000),
    text: cleanText,
    reactions: {},
    createdAt: serverTimestamp(),
  };
  if (cleanImg) payload.imageUrl = cleanImg;

  try {
    await setDoc(doc(db, 'chatGroups', roomId, 'messages', id), payload);
    return docToChatMessage(id, { ...payload, createdAt: new Date().toISOString() });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function toggleChatReactionFirestore(
  roomId: string,
  messageId: string,
  uid: string,
  emoji: string
): Promise<void> {
  const msgRef = doc(db, 'chatGroups', roomId, 'messages', messageId);
  try {
    const snap = await getDoc(msgRef);
    if (!snap.exists()) return;
    const data = snap.data() as Record<string, unknown>;
    const current = (data.reactions as ChatReactionMap | undefined) ?? {};
    const list = Array.isArray(current[emoji]) ? current[emoji] : [];
    const nextList = list.includes(uid)
      ? list.filter((id) => id !== uid)
      : [...list, uid].slice(-100);
    await updateDoc(msgRef, {
      reactions: { ...current, [emoji]: nextList },
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `chatGroups/${roomId}/messages/${messageId}`);
  }
}

export async function createChatGroupFirestore(
  user: StudioUserPublic,
  name: string,
  description: string,
  memberIds: string[]
): Promise<ChatGroup> {
  const id = makeId('grp');
  const uniqueMembers = Array.from(new Set([user.id, ...memberIds])).slice(0, 100);
  const payload = {
    id,
    name: name.trim().slice(0, 64),
    description: description.trim().slice(0, 200),
    type: 'group' as const,
    isOfficial: false,
    memberIds: uniqueMembers,
    createdBy: user.id,
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'chatGroups', id), payload);
    return docToChatGroup(id, { ...payload, createdAt: new Date().toISOString() });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `chatGroups/${id}`);
  }
}

export async function getOrCreateDmFirestore(
  me: StudioUserPublic,
  targetUserId: string,
  targetName: string
): Promise<ChatGroup> {
  const sorted = [me.id, targetUserId].sort();
  const id = `dm-${sorted[0].slice(0, 20)}-${sorted[1].slice(0, 20)}`;
  const dmRef = doc(db, 'chatGroups', id);
  try {
    const existing = await getDoc(dmRef);
    if (existing.exists()) {
      return docToChatGroup(existing.id, existing.data() as Record<string, unknown>);
    }
    const payload = {
      id,
      name: `${me.name} & ${targetName}`.slice(0, 64),
      description: 'Private 1-to-1 Direct Chat',
      type: 'dm' as const,
      isOfficial: false,
      memberIds: sorted,
      createdBy: me.id,
      createdAt: serverTimestamp(),
    };
    await setDoc(dmRef, payload);
    return docToChatGroup(id, { ...payload, createdAt: new Date().toISOString() });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `chatGroups/${id}`);
  }
}

// ============================================================
// 4. Posts (with 10-min non-admin cooldown)
// ============================================================
export async function createPostFirestore(
  user: StudioUserPublic,
  bypassCooldown: boolean,
  text: string,
  imageUrl?: string,
  videoUrl?: string,
  videoFileName?: string
): Promise<{ post: CommunityPost; lastPostAt: string }> {
  if (!bypassCooldown && user.lastPostAt) {
    const elapsed = Date.now() - new Date(user.lastPostAt).getTime();
    if (elapsed < TEN_MINUTES_MS) {
      const waitMin = Math.ceil((TEN_MINUTES_MS - elapsed) / 60000);
      throw new Error(`Please wait ${waitMin} minute(s) before publishing another post.`);
    }
  }
  const id = makeId('post');
  const nowIso = new Date().toISOString();
  const payload: Record<string, unknown> = {
    id,
    authorId: user.id,
    authorName: user.name.slice(0, 60),
    authorUsername: user.username.slice(0, 32),
    authorAvatarUrl: (user.avatarUrl || DEFAULT_AVATAR).slice(0, 180000),
    text: text.trim().slice(0, 1000),
    likes: [],
    isPublic: true,
    createdAt: serverTimestamp(),
  };
  if (imageUrl) payload.imageUrl = imageUrl.slice(0, 400000);
  if (videoUrl) payload.videoUrl = videoUrl.slice(0, 500);
  if (videoFileName) payload.videoFileName = videoFileName.slice(0, 120);

  try {
    await setDoc(doc(db, 'posts', id), payload);
    await updatePublicProfileActivity(user.id, { lastPostAt: nowIso });
    return { post: docToPost(id, { ...payload, createdAt: nowIso }), lastPostAt: nowIso };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `posts/${id}`);
  }
}

export async function togglePostLikeFirestore(
  postId: string,
  uid: string
): Promise<CommunityPost | null> {
  const ref = doc(db, 'posts', postId);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    const likes = Array.isArray(data.likes) ? (data.likes as string[]) : [];
    const nextLikes = likes.includes(uid)
      ? likes.filter((id) => id !== uid)
      : [...likes, uid].slice(-500);
    await updateDoc(ref, { likes: nextLikes });
    return docToPost(postId, { ...data, likes: nextLikes });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `posts/${postId}`);
  }
}

export async function deletePostFirestore(postId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'posts', postId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `posts/${postId}`);
  }
}

// ============================================================
// 5. Resource Packs (Zero-Backend: Firebase Storage / Base64 <600KB / External Link)
// ============================================================
export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}

export async function uploadPackFileZeroBackend(
  file: File,
  onProgress?: (pct: number) => void
): Promise<{ downloadUrl: string; fileDataUrl?: string; fileName: string; fileSize: number }> {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
  // Try Firebase Storage first if available
  try {
    const sRef = storageRef(storage, `packs/${Date.now()}-${safeName}`);
    const url = await new Promise<string>((resolve, reject) => {
      const task = uploadBytesResumable(sRef, file);
      const timer = window.setTimeout(() => {
        task.cancel();
        reject(new Error('Storage upload timed out.'));
      }, 15000);
      task.on(
        'state_changed',
        (snap) => {
          if (snap.totalBytes > 0) {
            onProgress?.(Math.min(100, Math.round((snap.bytesTransferred / snap.totalBytes) * 100)));
          }
        },
        (err) => {
          window.clearTimeout(timer);
          reject(err);
        },
        async () => {
          window.clearTimeout(timer);
          try {
            resolve(await getDownloadURL(task.snapshot.ref));
          } catch (e) {
            reject(e);
          }
        }
      );
    });
    return { downloadUrl: url, fileName: safeName, fileSize: file.size };
  } catch {
    // Fallback: direct Base64 storage inside Firestore document for small files (< 600 KB)
    if (file.size <= 600 * 1024) {
      onProgress?.(85);
      const dataUrl = await fileToDataUrl(file);
      onProgress?.(100);
      return { downloadUrl: '', fileDataUrl: dataUrl, fileName: safeName, fileSize: file.size };
    }
    throw new Error(
      'Direct file upload is limited to 600 KB without Firebase Storage enabled. Please upload files up to 200 MB to Google Drive, MediaFire, or GitHub Releases and paste the direct download link below.'
    );
  }
}

export async function createPackFirestore(
  user: StudioUserPublic,
  isPrivileged: boolean,
  input: {
    type: ResourcePack['type'];
    title: string;
    description: string;
    downloadUrl: string;
    thumbnailUrl?: string;
    fileName?: string;
    fileSize?: number;
    fileDataUrl?: string;
    codeSnippet?: string;
  }
): Promise<ResourcePack> {
  const id = makeId('pack');
  const status: ResourcePack['status'] = isPrivileged ? 'approved' : 'pending';
  const payload: Record<string, unknown> = {
    id,
    type: input.type,
    title: input.title.trim().slice(0, 80),
    description: input.description.trim().slice(0, 320),
    authorId: user.id,
    author: user.username.slice(0, 32),
    thumbnailUrl: (input.thumbnailUrl || DEFAULT_PACK_THUMB).slice(0, 250000),
    downloadUrl: input.downloadUrl.trim().slice(0, 600),
    hasFile: Boolean(input.fileDataUrl || input.fileName),
    downloads: 0,
    status,
    createdAt: serverTimestamp(),
  };
  if (input.fileName) payload.fileName = input.fileName.slice(0, 140);
  if (typeof input.fileSize === 'number') payload.fileSize = input.fileSize;
  if (input.fileDataUrl && input.fileDataUrl.length <= 900000) payload.fileDataUrl = input.fileDataUrl;
  if (input.codeSnippet) payload.codeSnippet = input.codeSnippet.slice(0, 300);

  try {
    await setDoc(doc(db, 'packs', id), payload);
    return docToPack(id, { ...payload, createdAt: new Date().toISOString() });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `packs/${id}`);
  }
}

export async function incrementPackDownloadFirestore(packId: string): Promise<number> {
  const ref = doc(db, 'packs', packId);
  try {
    await updateDoc(ref, { downloads: increment(1) });
    const snap = await getDoc(ref);
    return Number(snap.data()?.downloads) || 1;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `packs/${packId}`);
  }
}

export async function deletePackFirestore(packId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'packs', packId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `packs/${packId}`);
  }
}

export function triggerZeroBackendPackDownload(pack: ResourcePack): boolean {
  const safeFileName =
    pack.fileName ||
    `${pack.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'zayro-pack'}.txt`;

  if (pack.fileDataUrl && pack.fileDataUrl.startsWith('data:')) {
    const a = document.createElement('a');
    a.href = pack.fileDataUrl;
    a.download = safeFileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    return true;
  }

  const extUrl = (pack.downloadUrl || '').trim();
  if (extUrl && /^https?:\/\//i.test(extUrl) && extUrl !== 'https://bloxd.io') {
    const a = document.createElement('a');
    a.href = extUrl;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    a.remove();
    return true;
  }

  // Fallback info text file if only snippet/description is present
  const content = [
    `Zayro Studio Resource Pack: ${pack.title}`,
    `Type: ${pack.type}`,
    `Author: @${pack.author}`,
    `Description: ${pack.description}`,
    pack.codeSnippet ? `Config / Code: ${pack.codeSnippet}` : '',
    extUrl ? `Link: ${extUrl}` : '',
  ]
    .filter(Boolean)
    .join('\n');
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safeFileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

// ============================================================
// 6. Videos, Wiki, Applications, Ranks & Moderation
// ============================================================
export async function createVideoFirestore(
  user: StudioUserPublic,
  isPrivileged: boolean,
  input: { title: string; category: StudioVideo['category']; youtubeUrl: string; duration: string }
): Promise<StudioVideo> {
  const id = makeId('vid');
  const youtubeId = extractYoutubeId(input.youtubeUrl);
  const payload = {
    id,
    title: input.title.trim().slice(0, 120),
    category: input.category,
    youtubeUrl: input.youtubeUrl.trim().slice(0, 300),
    youtubeId: youtubeId.slice(0, 32),
    thumbnailUrl: youtubeId
      ? `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`
      : DEFAULT_PACK_THUMB,
    duration: (input.duration || '10:00').trim().slice(0, 20),
    authorId: user.id,
    addedBy: user.username.slice(0, 32),
    status: (isPrivileged ? 'approved' : 'pending') as StudioVideo['status'],
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'videos', id), payload);
    return docToVideo(id, { ...payload, createdAt: new Date().toISOString() });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `videos/${id}`);
  }
}

export async function createWikiFirestore(
  user: StudioUserPublic,
  isPrivileged: boolean,
  input: { title: string; category: WikiCategory; summary: string; content: string }
): Promise<WikiArticle> {
  const id = makeId('wiki');
  const payload = {
    id,
    title: input.title.trim().slice(0, 120),
    category: input.category,
    summary: input.summary.trim().slice(0, 260),
    content: input.content.trim().slice(0, 10000),
    authorId: user.id,
    authorName: user.name.slice(0, 60),
    authorUsername: user.username.slice(0, 32),
    status: (isPrivileged ? 'approved' : 'pending') as WikiArticle['status'],
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'wikiArticles', id), payload);
    return docToWiki(id, { ...payload, createdAt: new Date().toISOString() });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `wikiArticles/${id}`);
  }
}

export async function deleteWikiFirestore(articleId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'wikiArticles', articleId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `wikiArticles/${articleId}`);
  }
}

export async function applyYouTuberFirestore(
  user: StudioUserPublic,
  input: { channelUrl: string; subscriberCount: number; zayroVideoUrl: string; videoViewsCount: number }
): Promise<YouTuberApplication> {
  const id = makeId('ytapp');
  const payload = {
    id,
    userId: user.id,
    username: user.username.slice(0, 32),
    displayName: user.name.slice(0, 60),
    channelUrl: input.channelUrl.trim().slice(0, 300),
    subscriberCount: Math.max(500, Math.floor(input.subscriberCount)),
    zayroVideoUrl: input.zayroVideoUrl.trim().slice(0, 300),
    videoViewsCount: Math.max(2000, Math.floor(input.videoViewsCount)),
    status: 'pending' as const,
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'youtuberApplications', id), payload);
    return docToYouTuberApp(id, { ...payload, createdAt: new Date().toISOString() });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `youtuberApplications/${id}`);
  }
}

export async function applyTextureGenFirestore(
  user: StudioUserPublic,
  input: { bloxdUsername: string; gemsAmount: number; proofImageUrl?: string; note?: string }
): Promise<TextureGenApplication> {
  const id = makeId('texapp');
  const payload: Record<string, unknown> = {
    id,
    userId: user.id,
    username: user.username.slice(0, 32),
    displayName: user.name.slice(0, 60),
    bloxdUsername: input.bloxdUsername.trim().slice(0, 40),
    gemsAmount: Math.max(1, Math.floor(input.gemsAmount)),
    status: 'pending' as const,
    createdAt: serverTimestamp(),
  };
  if (input.proofImageUrl) payload.proofImageUrl = input.proofImageUrl.slice(0, 400000);
  if (input.note) payload.note = input.note.trim().slice(0, 300);

  try {
    await setDoc(doc(db, 'textureGenApplications', id), payload);
    return docToTextureGenApp(id, { ...payload, createdAt: new Date().toISOString() });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `textureGenApplications/${id}`);
  }
}

export async function moderateItemFirestore(
  kind: 'pack' | 'video' | 'wiki' | 'youtuber' | 'texture-gen',
  id: string,
  decision: 'approved' | 'rejected'
): Promise<Record<string, unknown>> {
  const colName =
    kind === 'pack'
      ? 'packs'
      : kind === 'video'
        ? 'videos'
        : kind === 'wiki'
          ? 'wikiArticles'
          : kind === 'youtuber'
            ? 'youtuberApplications'
            : 'textureGenApplications';
  const ref = doc(db, colName, id);
  try {
    await updateDoc(ref, { status: decision });
    const snap = await getDoc(ref);
    const data = (snap.data() || {}) as Record<string, unknown>;

    if (decision === 'approved' && (kind === 'youtuber' || kind === 'texture-gen')) {
      const targetUserId = String(data.userId || '');
      const grantRankId = kind === 'youtuber' ? 'rank-youtuber' : 'rank-texture-gen';
      if (targetUserId) {
        const uRef = doc(db, 'publicProfiles', targetUserId);
        const uSnap = await getDoc(uRef);
        if (uSnap.exists()) {
          const curRanks = Array.isArray(uSnap.data().rankIds)
            ? (uSnap.data().rankIds as string[])
            : [];
          await updateDoc(uRef, {
            rankIds: Array.from(new Set([...curRanks, grantRankId])),
            updatedAt: serverTimestamp(),
          });
        }
      }
    }

    if (kind === 'pack') return docToPack(id, data) as unknown as Record<string, unknown>;
    if (kind === 'video') return docToVideo(id, data) as unknown as Record<string, unknown>;
    if (kind === 'wiki') return docToWiki(id, data) as unknown as Record<string, unknown>;
    if (kind === 'youtuber') return docToYouTuberApp(id, data) as unknown as Record<string, unknown>;
    return docToTextureGenApp(id, data) as unknown as Record<string, unknown>;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `${colName}/${id}`);
  }
}

export async function createRankFirestore(input: {
  name: string;
  color: RankDefinition['color'];
  iconUrl?: string;
  permissions: RankPermissions;
}): Promise<RankDefinition> {
  const id = makeId('rank');
  const payload: Record<string, unknown> = {
    id,
    name: input.name.trim().slice(0, 32),
    color: input.color,
    isSystem: false,
    isPublic: true,
    permissions: input.permissions,
  };
  if (input.iconUrl) payload.iconUrl = input.iconUrl.slice(0, 180000);
  try {
    await setDoc(doc(db, 'ranks', id), payload);
    return {
      id,
      name: payload.name as string,
      color: input.color,
      iconUrl: input.iconUrl,
      isSystem: false,
      permissions: input.permissions,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `ranks/${id}`);
  }
}

export async function deleteRankFirestore(rankId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'ranks', rankId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `ranks/${rankId}`);
  }
}

export async function setMemberRanksFirestore(
  actingUserId: string,
  targetMember: StudioUserPublic,
  nextRankIds: string[],
  allRanks: RankDefinition[]
): Promise<StudioUserPublic> {
  try {
    const cleanRankIds = Array.from(new Set(nextRankIds)).slice(0, 20);
    await updateDoc(doc(db, 'publicProfiles', targetMember.id), {
      rankIds: cleanRankIds,
      updatedAt: serverTimestamp(),
    });

    // Keep /admins marker synchronized with rank permissions
    const shouldBeAdmin =
      targetMember.isOwner ||
      cleanRankIds.some((rid) => allRanks.find((r) => r.id === rid)?.permissions.isAdmin);
    if (!targetMember.isOwner) {
      const adminRef = doc(db, 'admins', targetMember.id);
      if (shouldBeAdmin) {
        await setDoc(adminRef, {
          uid: targetMember.id,
          grantedBy: actingUserId,
          createdAt: serverTimestamp(),
        }).catch(() => {});
      } else {
        await deleteDoc(adminRef).catch(() => {});
      }
    }

    return { ...targetMember, rankIds: cleanRankIds };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `publicProfiles/${targetMember.id}`);
  }
}

// ============================================================
// 7. Giveaway Spin Wheels (Real-Time Firestore Sync)
// ============================================================
export async function createSpinWheelFirestore(
  host: StudioUserPublic,
  input: {
    title: string;
    packs: string[];
    initialNames: string[];
    wheelBackgroundUrl?: string;
    wheelBackgroundColor?: string;
  }
): Promise<SpinWheelItem> {
  const id = makeId('wheel');
  const entries = input.initialNames.slice(0, 200).map((name, idx) => ({
    id: `e-${Date.now()}-${idx}`,
    username: name.slice(0, 40),
    packName: input.packs[0] || 'Winner Prize',
    addedByAdmin: true,
    createdAt: new Date().toISOString(),
  }));
  const payload: Record<string, unknown> = {
    id,
    title: input.title.trim().slice(0, 100),
    status: 'open',
    hostUserId: host.id,
    hostUsername: host.username.slice(0, 32),
    packs: input.packs.slice(0, 50),
    entries,
    spinSeq: 0,
    winnerIndex: null,
    lastWinner: null,
    isPublic: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (input.wheelBackgroundUrl) payload.wheelBackgroundUrl = input.wheelBackgroundUrl.slice(0, 250000);
  if (input.wheelBackgroundColor) payload.wheelBackgroundColor = input.wheelBackgroundColor.slice(0, 32);

  try {
    await setDoc(doc(db, 'spinWheels', id), payload);
    const nowIso = new Date().toISOString();
    return docToSpinWheel(id, { ...payload, createdAt: nowIso, updatedAt: nowIso });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `spinWheels/${id}`);
  }
}

export async function updateSpinWheelDoc(
  wheelId: string,
  updates: Record<string, unknown>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'spinWheels', wheelId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `spinWheels/${wheelId}`);
  }
}

// ============================================================
// 8. Notifications & Leaderboards
// ============================================================
export async function markNotificationReadFirestore(notifId: string, uid: string): Promise<void> {
  const ref = doc(db, 'notifications', notifId);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const readBy = Array.isArray(snap.data().readBy) ? (snap.data().readBy as string[]) : [];
    if (readBy.includes(uid)) return;
    await updateDoc(ref, { readBy: [...readBy, uid].slice(-200) });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `notifications/${notifId}`);
  }
}

export async function markAllNotificationsReadFirestore(
  notifs: StudioNotification[],
  uid: string
): Promise<void> {
  const unread = notifs.filter((n) => !n.readBy.includes(uid)).slice(0, 50);
  await Promise.all(unread.map((n) => markNotificationReadFirestore(n.id, uid).catch(() => {})));
}

export async function submitLeaderboardScoreFirestore(
  collectionName: 'leaderboard' | 'melonLeaderboard',
  user: StudioUserPublic,
  score: number,
  diamonds: number
): Promise<void> {
  const ref = doc(db, collectionName, user.id);
  try {
    const snap = await getDoc(ref);
    const prevBest = snap.exists() ? Number(snap.data().score) || 0 : 0;
    const prevDiamonds = snap.exists() ? Number(snap.data().diamonds) || 0 : 0;
    if (score >= prevBest || !snap.exists()) {
      await setDoc(ref, {
        id: user.id,
        uid: user.id,
        username: user.username.slice(0, 32),
        score: Math.max(prevBest, Math.floor(score)),
        diamonds: Math.max(prevDiamonds, Math.floor(diamonds)),
        isPublic: true,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `${collectionName}/${user.id}`);
  }
}
