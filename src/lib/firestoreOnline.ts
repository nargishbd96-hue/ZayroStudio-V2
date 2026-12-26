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
import {
  DEFAULT_AVATAR,
  DEFAULT_PACK_THUMB,
  DEFAULT_SYSTEM_RANKS,
  OFFICIAL_CHAT_ROOM_ID,
  OWNER_EMAIL,
  OWNER_USERNAME,
  STORE_KEYS,
  ensureLocalStoreSeeded,
  getMemberById,
  loadFileFromIndexedDb,
  makeLocalId,
  messagesKey,
  readList,
  sanitizeHandle,
  saveFileToIndexedDb,
  subscribeKey,
  upsertMember,
  writeList,
} from './localStore';

export { OWNER_EMAIL, OWNER_USERNAME, OFFICIAL_CHAT_ROOM_ID, DEFAULT_AVATAR, DEFAULT_PACK_THUMB };
export const SYSTEM_RANKS: RankDefinition[] = DEFAULT_SYSTEM_RANKS;

export type Unsubscribe = () => void;

const TEN_MINUTES_MS = 10 * 60 * 1000;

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

// ============================================================
// 1. Profiles & Follow System (Local Browser Storage)
// ============================================================
export async function updatePublicProfileIdentity(
  uid: string,
  payload: { name: string; username: string; bio: string; avatarUrl: string; socialLinks?: SocialLinks }
): Promise<void> {
  ensureLocalStoreSeeded();
  const existing = getMemberById(uid);
  if (!existing) return;
  const cleanSocial: SocialLinks = {};
  if (payload.socialLinks) {
    for (const [k, v] of Object.entries(payload.socialLinks)) {
      if (typeof v === 'string' && v.trim()) {
        cleanSocial[k as keyof SocialLinks] = v.trim().slice(0, 200);
      }
    }
  }
  upsertMember({
    ...existing,
    name: payload.name.trim().slice(0, 60) || existing.name,
    username: existing.isOwner ? OWNER_USERNAME : sanitizeHandle(payload.username).slice(0, 32),
    bio: payload.bio.slice(0, 280),
    avatarUrl: (payload.avatarUrl || existing.avatarUrl || DEFAULT_AVATAR).slice(0, 180000),
    socialLinks: cleanSocial,
  });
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
  ensureLocalStoreSeeded();
  const existing = getMemberById(uid);
  if (!existing) return;
  upsertMember({ ...existing, ...updates });
}

export async function toggleFollowMemberFirestore(
  me: StudioUserPublic,
  targetUserId: string
): Promise<{ following: boolean; user: StudioUserPublic; targetUser: StudioUserPublic }> {
  ensureLocalStoreSeeded();
  const target = getMemberById(targetUserId);
  if (!target) throw new Error('Player profile not found.');

  const myFollowing = me.followingIds ?? [];
  const targetFollowers = target.followerIds ?? [];
  const already = myFollowing.includes(targetUserId);

  const nextMyFollowing = already
    ? myFollowing.filter((id) => id !== targetUserId)
    : [...myFollowing, targetUserId].slice(-500);
  const nextTargetFollowers = already
    ? targetFollowers.filter((id) => id !== me.id)
    : Array.from(new Set([...targetFollowers, me.id])).slice(-500);

  const nextMe: StudioUserPublic = { ...me, followingIds: nextMyFollowing };
  const nextTarget: StudioUserPublic = { ...target, followerIds: nextTargetFollowers };
  upsertMember(nextMe);
  upsertMember(nextTarget);

  return {
    following: !already,
    user: nextMe,
    targetUser: nextTarget,
  };
}

// ============================================================
// 2. Reactive Local Subscriptions (Same API, Zero Servers!)
// ============================================================
export function subscribeMembers(cb: (members: StudioUserPublic[]) => void): Unsubscribe {
  ensureLocalStoreSeeded();
  const emit = () => cb(readList<StudioUserPublic>(STORE_KEYS.members));
  emit();
  return subscribeKey(STORE_KEYS.members, emit);
}

export function subscribeRanks(cb: (ranks: RankDefinition[]) => void): Unsubscribe {
  ensureLocalStoreSeeded();
  const emit = () => {
    const list = readList<RankDefinition>(STORE_KEYS.ranks);
    if (list.length === 0) {
      cb(SYSTEM_RANKS);
      return;
    }
    const ids = new Set(list.map((r) => r.id));
    cb([...list, ...SYSTEM_RANKS.filter((sr) => !ids.has(sr.id))]);
  };
  emit();
  return subscribeKey(STORE_KEYS.ranks, emit);
}

export function subscribeChatGroups(uid: string, cb: (groups: ChatGroup[]) => void): Unsubscribe {
  ensureLocalStoreSeeded();
  const emit = () => {
    const all = readList<ChatGroup>(STORE_KEYS.chatGroups);
    const merged = new Map<string, ChatGroup>();
    merged.set(OFFICIAL_CHAT_ROOM_ID, {
      id: OFFICIAL_CHAT_ROOM_ID,
      name: 'Official Zayro Lounge',
      description: 'Official community chat for Zayro Studio & Bloxd.io players.',
      type: 'official',
      isOfficial: true,
      memberIds: [uid],
      createdBy: OWNER_USERNAME,
      createdAt: new Date(0).toISOString(),
    });
    for (const g of all) {
      if (g.type === 'official' || g.type === 'group' || g.memberIds.includes(uid)) {
        merged.set(g.id, g);
      }
    }
    cb(Array.from(merged.values()));
  };
  emit();
  return subscribeKey(STORE_KEYS.chatGroups, emit);
}

export function subscribeRoomMessages(
  roomId: string,
  cb: (msgs: ChatMessage[]) => void
): Unsubscribe {
  ensureLocalStoreSeeded();
  const key = messagesKey(roomId);
  const emit = () => cb(readList<ChatMessage>(key));
  emit();
  return subscribeKey(key, emit);
}

export function subscribePosts(cb: (posts: CommunityPost[]) => void): Unsubscribe {
  ensureLocalStoreSeeded();
  const emit = () => {
    const list = readList<CommunityPost>(STORE_KEYS.posts);
    list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    cb(list);
  };
  emit();
  return subscribeKey(STORE_KEYS.posts, emit);
}

export function subscribePacks(
  uid: string,
  isAdmin: boolean,
  cb: (packs: ResourcePack[]) => void
): Unsubscribe {
  ensureLocalStoreSeeded();
  const emit = () => {
    const all = readList<ResourcePack>(STORE_KEYS.packs);
    const filtered = isAdmin
      ? all
      : all.filter((p) => p.status === 'approved' || p.authorId === uid);
    filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    cb(filtered);
  };
  emit();
  return subscribeKey(STORE_KEYS.packs, emit);
}

export function subscribeVideos(
  uid: string,
  isAdmin: boolean,
  cb: (videos: StudioVideo[]) => void
): Unsubscribe {
  ensureLocalStoreSeeded();
  const emit = () => {
    const all = readList<StudioVideo>(STORE_KEYS.videos);
    const filtered = isAdmin
      ? all
      : all.filter((v) => v.status === 'approved' || v.authorId === uid);
    filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    cb(filtered);
  };
  emit();
  return subscribeKey(STORE_KEYS.videos, emit);
}

export function subscribeWikiArticles(
  uid: string,
  isAdmin: boolean,
  cb: (articles: WikiArticle[]) => void
): Unsubscribe {
  ensureLocalStoreSeeded();
  const emit = () => {
    const all = readList<WikiArticle>(STORE_KEYS.wiki);
    const filtered = isAdmin
      ? all
      : all.filter((w) => w.status === 'approved' || w.authorId === uid);
    filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    cb(filtered);
  };
  emit();
  return subscribeKey(STORE_KEYS.wiki, emit);
}

export function subscribeSpinWheels(cb: (wheels: SpinWheelItem[]) => void): Unsubscribe {
  ensureLocalStoreSeeded();
  const emit = () => {
    const list = readList<SpinWheelItem>(STORE_KEYS.spinWheels).filter((w) => w.status !== 'closed');
    list.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    cb(list);
  };
  emit();
  return subscribeKey(STORE_KEYS.spinWheels, emit);
}

export function subscribeNotifications(
  uid: string,
  isAdmin: boolean,
  cb: (notifs: StudioNotification[]) => void
): Unsubscribe {
  ensureLocalStoreSeeded();
  const emit = () => {
    const all = readList<StudioNotification>(STORE_KEYS.notifications);
    const filtered = isAdmin
      ? all
      : all.filter((n) => (n.recipientUserIds || []).includes(uid) || n.type === 'system');
    filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    cb(filtered);
  };
  emit();
  return subscribeKey(STORE_KEYS.notifications, emit);
}

export function subscribeYouTuberApps(
  uid: string,
  isAdmin: boolean,
  cb: (apps: YouTuberApplication[]) => void
): Unsubscribe {
  ensureLocalStoreSeeded();
  const emit = () => {
    const all = readList<YouTuberApplication>(STORE_KEYS.youtuberApps);
    cb(isAdmin ? all : all.filter((a) => a.userId === uid));
  };
  emit();
  return subscribeKey(STORE_KEYS.youtuberApps, emit);
}

export function subscribeTextureGenApps(
  uid: string,
  isAdmin: boolean,
  cb: (apps: TextureGenApplication[]) => void
): Unsubscribe {
  ensureLocalStoreSeeded();
  const emit = () => {
    const all = readList<TextureGenApplication>(STORE_KEYS.textureGenApps);
    cb(isAdmin ? all : all.filter((a) => a.userId === uid));
  };
  emit();
  return subscribeKey(STORE_KEYS.textureGenApps, emit);
}

export function subscribeLeaderboard(
  collectionName: 'leaderboard' | 'melonLeaderboard',
  cb: (entries: LeaderboardEntry[]) => void
): Unsubscribe {
  ensureLocalStoreSeeded();
  const key = collectionName === 'leaderboard' ? STORE_KEYS.leaderboard : STORE_KEYS.melonLeaderboard;
  const emit = () => {
    const list = readList<LeaderboardEntry>(key);
    list.sort((a, b) => b.score - a.score);
    cb(list);
  };
  emit();
  return subscribeKey(key, emit);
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
  ensureLocalStoreSeeded();
  const cleanText = text.trim().slice(0, 600);
  const cleanImg = imageUrl?.trim() ? imageUrl.trim().slice(0, 400000) : undefined;
  if (!cleanText && !cleanImg) throw new Error('Message cannot be empty.');

  const msg: ChatMessage = {
    id: makeLocalId('msg'),
    roomId,
    uid: user.id,
    name: user.name.slice(0, 60),
    username: user.username.slice(0, 32),
    avatarUrl: (user.avatarUrl || DEFAULT_AVATAR).slice(0, 180000),
    text: cleanText,
    imageUrl: cleanImg,
    reactions: {},
    createdAt: new Date().toISOString(),
  };

  const key = messagesKey(roomId);
  const list = readList<ChatMessage>(key);
  writeList(key, [...list, msg].slice(-200));
  return msg;
}

export async function toggleChatReactionFirestore(
  roomId: string,
  messageId: string,
  uid: string,
  emoji: string
): Promise<void> {
  const key = messagesKey(roomId);
  const list = readList<ChatMessage>(key);
  const idx = list.findIndex((m) => m.id === messageId);
  if (idx < 0) return;

  const current: ChatReactionMap = { ...(list[idx].reactions || {}) };
  const arr = Array.isArray(current[emoji]) ? current[emoji] : [];
  current[emoji] = arr.includes(uid)
    ? arr.filter((id) => id !== uid)
    : [...arr, uid].slice(-100);

  const next = [...list];
  next[idx] = { ...next[idx], reactions: current };
  writeList(key, next);
}

export async function createChatGroupFirestore(
  user: StudioUserPublic,
  name: string,
  description: string,
  memberIds: string[]
): Promise<ChatGroup> {
  ensureLocalStoreSeeded();
  const grp: ChatGroup = {
    id: makeLocalId('grp'),
    name: name.trim().slice(0, 64),
    description: description.trim().slice(0, 200),
    type: 'group',
    isOfficial: false,
    memberIds: Array.from(new Set([user.id, ...memberIds])).slice(0, 100),
    createdBy: user.id,
    createdAt: new Date().toISOString(),
  };
  const list = readList<ChatGroup>(STORE_KEYS.chatGroups);
  writeList(STORE_KEYS.chatGroups, [...list, grp]);
  return grp;
}

export async function getOrCreateDmFirestore(
  me: StudioUserPublic,
  targetUserId: string,
  targetName: string
): Promise<ChatGroup> {
  ensureLocalStoreSeeded();
  const sorted = [me.id, targetUserId].sort();
  const id = `dm-${sorted[0].slice(0, 20)}-${sorted[1].slice(0, 20)}`;
  const list = readList<ChatGroup>(STORE_KEYS.chatGroups);
  const existing = list.find((g) => g.id === id);
  if (existing) return existing;

  const dm: ChatGroup = {
    id,
    name: `${me.name} & ${targetName}`.slice(0, 64),
    description: 'Private 1-to-1 Direct Chat',
    type: 'dm',
    isOfficial: false,
    memberIds: sorted,
    createdBy: me.id,
    createdAt: new Date().toISOString(),
  };
  writeList(STORE_KEYS.chatGroups, [...list, dm]);
  return dm;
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
  ensureLocalStoreSeeded();
  if (!bypassCooldown && user.lastPostAt) {
    const elapsed = Date.now() - new Date(user.lastPostAt).getTime();
    if (elapsed < TEN_MINUTES_MS) {
      const waitMin = Math.ceil((TEN_MINUTES_MS - elapsed) / 60000);
      throw new Error(`Please wait ${waitMin} minute(s) before publishing another post.`);
    }
  }
  const nowIso = new Date().toISOString();
  const post: CommunityPost = {
    id: makeLocalId('post'),
    authorId: user.id,
    authorName: user.name.slice(0, 60),
    authorUsername: user.username.slice(0, 32),
    authorAvatarUrl: (user.avatarUrl || DEFAULT_AVATAR).slice(0, 180000),
    text: text.trim().slice(0, 1000),
    imageUrl: imageUrl ? imageUrl.slice(0, 400000) : undefined,
    videoUrl: videoUrl ? videoUrl.slice(0, 500) : undefined,
    videoFileName: videoFileName ? videoFileName.slice(0, 120) : undefined,
    likes: [],
    createdAt: nowIso,
  };

  const list = readList<CommunityPost>(STORE_KEYS.posts);
  writeList(STORE_KEYS.posts, [post, ...list].slice(0, 100));
  await updatePublicProfileActivity(user.id, { lastPostAt: nowIso });
  return { post, lastPostAt: nowIso };
}

export async function togglePostLikeFirestore(
  postId: string,
  uid: string
): Promise<CommunityPost | null> {
  const list = readList<CommunityPost>(STORE_KEYS.posts);
  const idx = list.findIndex((p) => p.id === postId);
  if (idx < 0) return null;
  const likes = list[idx].likes || [];
  const nextLikes = likes.includes(uid)
    ? likes.filter((id) => id !== uid)
    : [...likes, uid].slice(-500);
  const updated = { ...list[idx], likes: nextLikes };
  const next = [...list];
  next[idx] = updated;
  writeList(STORE_KEYS.posts, next);
  return updated;
}

export async function deletePostFirestore(postId: string): Promise<void> {
  const list = readList<CommunityPost>(STORE_KEYS.posts);
  writeList(
    STORE_KEYS.posts,
    list.filter((p) => p.id !== postId)
  );
}

// ============================================================
// 5. Resource Packs (100% Standalone: IndexedDB + Direct Links)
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
  const maxLocalBytes = 20 * 1024 * 1024;
  if (file.size > maxLocalBytes) {
    throw new Error(
      'Local browser storage supports files up to 20 MB. For larger files (up to 200 MB), paste a Google Drive, MediaFire, or GitHub Releases link below.'
    );
  }
  onProgress?.(35);
  const dataUrl = await fileToDataUrl(file);
  onProgress?.(75);
  // Store larger files in IndexedDB and reference by idb:// key so localStorage stays super light
  if (file.size > 150 * 1024) {
    const fileKey = makeLocalId('packfile');
    try {
      await saveFileToIndexedDb(fileKey, dataUrl);
      onProgress?.(100);
      return { downloadUrl: '', fileDataUrl: `idb:${fileKey}`, fileName: safeName, fileSize: file.size };
    } catch {
      if (file.size <= 600 * 1024) {
        onProgress?.(100);
        return { downloadUrl: '', fileDataUrl: dataUrl, fileName: safeName, fileSize: file.size };
      }
      throw new Error('Could not save large file in browser IndexedDB. Please paste a direct download link instead.');
    }
  }
  onProgress?.(100);
  return { downloadUrl: '', fileDataUrl: dataUrl, fileName: safeName, fileSize: file.size };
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
  ensureLocalStoreSeeded();
  const pack: ResourcePack = {
    id: makeLocalId('pack'),
    type: input.type,
    title: input.title.trim().slice(0, 80),
    description: input.description.trim().slice(0, 320),
    authorId: user.id,
    author: user.username.slice(0, 32),
    thumbnailUrl: (input.thumbnailUrl || DEFAULT_PACK_THUMB).slice(0, 250000),
    downloadUrl: input.downloadUrl.trim().slice(0, 600),
    hasFile: Boolean(input.fileDataUrl || input.fileName),
    fileName: input.fileName?.slice(0, 140),
    fileSize: typeof input.fileSize === 'number' ? input.fileSize : undefined,
    fileDataUrl: input.fileDataUrl,
    codeSnippet: input.codeSnippet?.slice(0, 300),
    downloads: 0,
    status: isPrivileged ? 'approved' : 'pending',
    createdAt: new Date().toISOString(),
  };

  const list = readList<ResourcePack>(STORE_KEYS.packs);
  writeList(STORE_KEYS.packs, [pack, ...list]);
  if (!isPrivileged) {
    pushAdminNotification({
      type: 'approval_request',
      title: `Pack Review: ${pack.title}`,
      message: `@${user.username} submitted a ${pack.type} for approval.`,
      targetKind: 'pack',
      targetId: pack.id,
      senderUserId: user.id,
      status: 'pending',
    });
  }
  return pack;
}

export async function incrementPackDownloadFirestore(packId: string): Promise<number> {
  const list = readList<ResourcePack>(STORE_KEYS.packs);
  const idx = list.findIndex((p) => p.id === packId);
  if (idx < 0) return 1;
  const nextCount = (list[idx].downloads || 0) + 1;
  const next = [...list];
  next[idx] = { ...next[idx], downloads: nextCount };
  writeList(STORE_KEYS.packs, next);
  return nextCount;
}

export async function deletePackFirestore(packId: string): Promise<void> {
  const list = readList<ResourcePack>(STORE_KEYS.packs);
  writeList(
    STORE_KEYS.packs,
    list.filter((p) => p.id !== packId)
  );
}

export function triggerZeroBackendPackDownload(pack: ResourcePack): boolean {
  const safeFileName =
    pack.fileName ||
    `${pack.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'zayro-pack'}.txt`;

  const triggerDataUrl = (url: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = safeFileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  if (pack.fileDataUrl?.startsWith('idb:')) {
    const fileKey = pack.fileDataUrl.slice(4);
    void loadFileFromIndexedDb(fileKey).then((dataUrl) => {
      if (dataUrl) {
        triggerDataUrl(dataUrl);
      }
    });
    return true;
  }

  if (pack.fileDataUrl && pack.fileDataUrl.startsWith('data:')) {
    triggerDataUrl(pack.fileDataUrl);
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
  triggerDataUrl(url);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

// ============================================================
// 6. Videos, Wiki, Applications, Ranks & Moderation
// ============================================================
function pushAdminNotification(
  partial: Omit<StudioNotification, 'id' | 'recipientUserIds' | 'readBy' | 'createdAt'>
): void {
  const members = readList<StudioUserPublic>(STORE_KEYS.members);
  const adminIds = members
    .filter((m) => m.isOwner || m.rankIds.includes('rank-admin'))
    .map((m) => m.id);
  const notif: StudioNotification = {
    ...partial,
    id: makeLocalId('notif'),
    recipientUserIds: adminIds.length > 0 ? adminIds : ['owner-zayro-bd'],
    readBy: [],
    createdAt: new Date().toISOString(),
  };
  const list = readList<StudioNotification>(STORE_KEYS.notifications);
  writeList(STORE_KEYS.notifications, [notif, ...list].slice(0, 60));
}

export async function createVideoFirestore(
  user: StudioUserPublic,
  isPrivileged: boolean,
  input: { title: string; category: StudioVideo['category']; youtubeUrl: string; duration: string }
): Promise<StudioVideo> {
  ensureLocalStoreSeeded();
  const youtubeId = extractYoutubeId(input.youtubeUrl);
  const vid: StudioVideo = {
    id: makeLocalId('vid'),
    title: input.title.trim().slice(0, 120),
    category: input.category,
    youtubeUrl: input.youtubeUrl.trim().slice(0, 300),
    youtubeId: youtubeId.slice(0, 32),
    thumbnailUrl: youtubeId && youtubeId.length === 11
      ? `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`
      : DEFAULT_PACK_THUMB,
    duration: (input.duration || '10:00').trim().slice(0, 20),
    authorId: user.id,
    addedBy: user.username.slice(0, 32),
    status: isPrivileged ? 'approved' : 'pending',
    createdAt: new Date().toISOString(),
  };
  const list = readList<StudioVideo>(STORE_KEYS.videos);
  writeList(STORE_KEYS.videos, [vid, ...list]);
  if (!isPrivileged) {
    pushAdminNotification({
      type: 'approval_request',
      title: `Video Review: ${vid.title}`,
      message: `@${user.username} submitted a YouTube showcase video.`,
      targetKind: 'video',
      targetId: vid.id,
      senderUserId: user.id,
      status: 'pending',
    });
  }
  return vid;
}

export async function createWikiFirestore(
  user: StudioUserPublic,
  isPrivileged: boolean,
  input: { title: string; category: WikiCategory; summary: string; content: string }
): Promise<WikiArticle> {
  ensureLocalStoreSeeded();
  const article: WikiArticle = {
    id: makeLocalId('wiki'),
    title: input.title.trim().slice(0, 120),
    category: input.category,
    summary: input.summary.trim().slice(0, 260),
    content: input.content.trim().slice(0, 10000),
    authorId: user.id,
    authorName: user.name.slice(0, 60),
    authorUsername: user.username.slice(0, 32),
    status: isPrivileged ? 'approved' : 'pending',
    createdAt: new Date().toISOString(),
  };
  const list = readList<WikiArticle>(STORE_KEYS.wiki);
  writeList(STORE_KEYS.wiki, [article, ...list]);
  if (!isPrivileged) {
    pushAdminNotification({
      type: 'approval_request',
      title: `Wiki Review: ${article.title}`,
      message: `@${user.username} submitted a new Wiki guide.`,
      targetKind: 'wiki',
      targetId: article.id,
      senderUserId: user.id,
      status: 'pending',
    });
  }
  return article;
}

export async function deleteWikiFirestore(articleId: string): Promise<void> {
  const list = readList<WikiArticle>(STORE_KEYS.wiki);
  writeList(
    STORE_KEYS.wiki,
    list.filter((w) => w.id !== articleId)
  );
}

export async function applyYouTuberFirestore(
  user: StudioUserPublic,
  input: { channelUrl: string; subscriberCount: number; zayroVideoUrl: string; videoViewsCount: number }
): Promise<YouTuberApplication> {
  ensureLocalStoreSeeded();
  const app: YouTuberApplication = {
    id: makeLocalId('ytapp'),
    userId: user.id,
    username: user.username.slice(0, 32),
    displayName: user.name.slice(0, 60),
    channelUrl: input.channelUrl.trim().slice(0, 300),
    subscriberCount: Math.max(500, Math.floor(input.subscriberCount)),
    zayroVideoUrl: input.zayroVideoUrl.trim().slice(0, 300),
    videoViewsCount: Math.max(2000, Math.floor(input.videoViewsCount)),
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  const list = readList<YouTuberApplication>(STORE_KEYS.youtuberApps);
  writeList(STORE_KEYS.youtuberApps, [app, ...list]);
  pushAdminNotification({
    type: 'approval_request',
    title: `YouTuber Rank App: @${user.username}`,
    message: `Submitted channel with ${app.subscriberCount.toLocaleString()} subs.`,
    targetKind: 'youtuber',
    targetId: app.id,
    senderUserId: user.id,
    status: 'pending',
  });
  return app;
}

export async function applyTextureGenFirestore(
  user: StudioUserPublic,
  input: { bloxdUsername: string; gemsAmount: number; proofImageUrl?: string; note?: string }
): Promise<TextureGenApplication> {
  ensureLocalStoreSeeded();
  const app: TextureGenApplication = {
    id: makeLocalId('texapp'),
    userId: user.id,
    username: user.username.slice(0, 32),
    displayName: user.name.slice(0, 60),
    bloxdUsername: input.bloxdUsername.trim().slice(0, 40),
    gemsAmount: Math.max(1, Math.floor(input.gemsAmount)),
    proofImageUrl: input.proofImageUrl ? input.proofImageUrl.slice(0, 400000) : undefined,
    note: input.note ? input.note.trim().slice(0, 300) : undefined,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  const list = readList<TextureGenApplication>(STORE_KEYS.textureGenApps);
  writeList(STORE_KEYS.textureGenApps, [app, ...list]);
  pushAdminNotification({
    type: 'approval_request',
    title: `Texture Gen App: @${user.username}`,
    message: `Bloxd IGN: ${app.bloxdUsername} · ${app.gemsAmount} gems`,
    targetKind: 'texture-gen',
    targetId: app.id,
    senderUserId: user.id,
    status: 'pending',
  });
  return app;
}

export async function moderateItemFirestore(
  kind: 'pack' | 'video' | 'wiki' | 'youtuber' | 'texture-gen',
  id: string,
  decision: 'approved' | 'rejected'
): Promise<Record<string, unknown>> {
  const key =
    kind === 'pack'
      ? STORE_KEYS.packs
      : kind === 'video'
        ? STORE_KEYS.videos
        : kind === 'wiki'
          ? STORE_KEYS.wiki
          : kind === 'youtuber'
            ? STORE_KEYS.youtuberApps
            : STORE_KEYS.textureGenApps;

  const list = readList<Record<string, unknown>>(key);
  const idx = list.findIndex((item) => String(item.id) === id);
  if (idx < 0) return {};

  const updated: Record<string, unknown> = { ...list[idx], status: decision };
  const next = [...list];
  next[idx] = updated;
  writeList(key, next);

  if (decision === 'approved' && (kind === 'youtuber' || kind === 'texture-gen')) {
    const targetUserId = String(updated.userId || '');
    const grantRankId = kind === 'youtuber' ? 'rank-youtuber' : 'rank-texture-gen';
    const member = targetUserId ? getMemberById(targetUserId) : null;
    if (member) {
      upsertMember({
        ...member,
        rankIds: Array.from(new Set([...member.rankIds, grantRankId])),
      });
    }
  }

  return updated;
}

export async function createRankFirestore(input: {
  name: string;
  color: RankDefinition['color'];
  iconUrl?: string;
  permissions: RankPermissions;
}): Promise<RankDefinition> {
  ensureLocalStoreSeeded();
  const rank: RankDefinition = {
    id: makeLocalId('rank'),
    name: input.name.trim().slice(0, 32),
    color: input.color,
    iconUrl: input.iconUrl ? input.iconUrl.slice(0, 180000) : undefined,
    isSystem: false,
    permissions: input.permissions,
  };
  const list = readList<RankDefinition>(STORE_KEYS.ranks);
  writeList(STORE_KEYS.ranks, [...list, rank]);
  return rank;
}

export async function deleteRankFirestore(rankId: string): Promise<void> {
  const list = readList<RankDefinition>(STORE_KEYS.ranks);
  writeList(
    STORE_KEYS.ranks,
    list.filter((r) => r.id !== rankId || r.isSystem)
  );
}

export async function setMemberRanksFirestore(
  _actingUserId: string,
  targetMember: StudioUserPublic,
  nextRankIds: string[],
  _allRanks: RankDefinition[]
): Promise<StudioUserPublic> {
  const cleanRankIds = Array.from(new Set(nextRankIds)).slice(0, 20);
  const updated = { ...targetMember, rankIds: cleanRankIds };
  upsertMember(updated);
  return updated;
}

// ============================================================
// 7. Giveaway Spin Wheels (Local Reactive State)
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
  ensureLocalStoreSeeded();
  const nowIso = new Date().toISOString();
  const entries = input.initialNames.slice(0, 200).map((name, idx) => ({
    id: `e-${Date.now()}-${idx}`,
    username: name.slice(0, 40),
    packName: input.packs[0] || 'Winner Prize',
    addedByAdmin: true,
    createdAt: nowIso,
  }));
  const wheel: SpinWheelItem = {
    id: makeLocalId('wheel'),
    title: input.title.trim().slice(0, 100),
    status: 'open',
    hostUserId: host.id,
    hostUsername: host.username.slice(0, 32),
    wheelBackgroundUrl: input.wheelBackgroundUrl ? input.wheelBackgroundUrl.slice(0, 250000) : undefined,
    wheelBackgroundColor: input.wheelBackgroundColor ? input.wheelBackgroundColor.slice(0, 32) : undefined,
    packs: input.packs.slice(0, 50),
    entries,
    spinSeq: 0,
    winnerIndex: null,
    lastWinner: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  const list = readList<SpinWheelItem>(STORE_KEYS.spinWheels);
  writeList(STORE_KEYS.spinWheels, [wheel, ...list]);
  return wheel;
}

export async function updateSpinWheelDoc(
  wheelId: string,
  updates: Record<string, unknown>
): Promise<void> {
  const list = readList<SpinWheelItem>(STORE_KEYS.spinWheels);
  const idx = list.findIndex((w) => w.id === wheelId);
  if (idx < 0) return;
  const next = [...list];
  next[idx] = {
    ...next[idx],
    ...updates,
    updatedAt: new Date().toISOString(),
  } as SpinWheelItem;
  writeList(STORE_KEYS.spinWheels, next);
}

// ============================================================
// 8. Notifications & Leaderboards
// ============================================================
export async function markNotificationReadFirestore(notifId: string, uid: string): Promise<void> {
  const list = readList<StudioNotification>(STORE_KEYS.notifications);
  const idx = list.findIndex((n) => n.id === notifId);
  if (idx < 0) return;
  const readBy = list[idx].readBy || [];
  if (readBy.includes(uid)) return;
  const next = [...list];
  next[idx] = { ...next[idx], readBy: [...readBy, uid].slice(-200) };
  writeList(STORE_KEYS.notifications, next);
}

export async function markAllNotificationsReadFirestore(
  notifs: StudioNotification[],
  uid: string
): Promise<void> {
  const ids = new Set(notifs.map((n) => n.id));
  const list = readList<StudioNotification>(STORE_KEYS.notifications);
  const next = list.map((n) =>
    ids.has(n.id) && !n.readBy.includes(uid)
      ? { ...n, readBy: [...n.readBy, uid].slice(-200) }
      : n
  );
  writeList(STORE_KEYS.notifications, next);
}

export async function submitLeaderboardScoreFirestore(
  collectionName: 'leaderboard' | 'melonLeaderboard',
  user: StudioUserPublic,
  score: number,
  diamonds: number
): Promise<void> {
  ensureLocalStoreSeeded();
  const key = collectionName === 'leaderboard' ? STORE_KEYS.leaderboard : STORE_KEYS.melonLeaderboard;
  const list = readList<LeaderboardEntry>(key);
  const idx = list.findIndex((e) => e.uid === user.id || e.id === user.id);
  const nowIso = new Date().toISOString();
  if (idx >= 0) {
    const prev = list[idx];
    if (score >= prev.score) {
      const next = [...list];
      next[idx] = {
        ...prev,
        username: user.username.slice(0, 32),
        score: Math.max(prev.score, Math.floor(score)),
        diamonds: Math.max(prev.diamonds, Math.floor(diamonds)),
        updatedAt: nowIso,
      };
      writeList(key, next);
    }
  } else {
    writeList(key, [
      ...list,
      {
        id: user.id,
        uid: user.id,
        username: user.username.slice(0, 32),
        score: Math.floor(score),
        diamonds: Math.floor(diamonds),
        updatedAt: nowIso,
      },
    ]);
  }
}
