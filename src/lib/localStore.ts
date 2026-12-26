import type {
  ChatGroup,
  ChatMessage,
  CommunityPost,
  LeaderboardEntry,
  RankDefinition,
  ResourcePack,
  SpinWheelItem,
  StudioNotification,
  StudioUserPublic,
  StudioVideo,
  TextureGenApplication,
  WikiArticle,
  YouTuberApplication,
} from '../types';

export const OWNER_USERNAME = 'ZayroBangladeshYT';
export const OWNER_EMAIL = 'zayrobangladeshyt@gmail.com';
export const OFFICIAL_CHAT_ROOM_ID = 'official-zayro-lounge';
export const SQUAD_CHAT_ROOM_ID = 'grp-bedwars-squad';
export const DEFAULT_AVATAR = '/assets/aistudio/zayro_main_avatar_e15aed66.png';
export const DEFAULT_PACK_THUMB = '/assets/aistudio/zayro_studio_banner_1795684114923_bdf02662.jpg';

const KEY_PREFIX = 'zayro_local_v1_';
export const SESSION_KEY = `${KEY_PREFIX}session`;
const SEEDED_KEY = `${KEY_PREFIX}seeded`;

export const STORE_KEYS = {
  accounts: `${KEY_PREFIX}accounts`,
  members: `${KEY_PREFIX}members`,
  ranks: `${KEY_PREFIX}ranks`,
  chatGroups: `${KEY_PREFIX}chatGroups`,
  messagesPrefix: `${KEY_PREFIX}messages_`,
  posts: `${KEY_PREFIX}posts`,
  packs: `${KEY_PREFIX}packs`,
  videos: `${KEY_PREFIX}videos`,
  wiki: `${KEY_PREFIX}wiki`,
  spinWheels: `${KEY_PREFIX}spinWheels`,
  notifications: `${KEY_PREFIX}notifications`,
  youtuberApps: `${KEY_PREFIX}youtuberApps`,
  textureGenApps: `${KEY_PREFIX}textureGenApps`,
  leaderboard: `${KEY_PREFIX}leaderboard`,
  melonLeaderboard: `${KEY_PREFIX}melonLeaderboard`,
} as const;

export interface LocalAccountRecord {
  id: string;
  usernameLower: string;
  username: string;
  emailLower?: string;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

export const DEFAULT_SYSTEM_RANKS: RankDefinition[] = [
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

// Simple pub/sub so every open React section updates live whenever localStorage mutates
type Listener = () => void;
const listeners = new Map<string, Set<Listener>>();

export function subscribeKey(key: string, cb: Listener): () => void {
  let set = listeners.get(key);
  if (!set) {
    set = new Set();
    listeners.set(key, set);
  }
  set.add(cb);

  const onStorage = (e: StorageEvent) => {
    if (e.key === key || e.key === null) {
      cb();
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage);
  }

  return () => {
    set?.delete(cb);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', onStorage);
    }
  };
}

export function emitKey(key: string): void {
  const set = listeners.get(key);
  if (!set) return;
  for (const cb of set) {
    try {
      cb();
    } catch {
      // ignore subscriber errors
    }
  }
}

export function readList<T>(key: string, fallback: T[] = []): T[] {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : fallback;
  } catch {
    return fallback;
  }
}

export function writeList<T>(key: string, items: T[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
  } catch (err) {
    // Handle storage quota gracefully
    console.warn('localStorage write warning for', key, err);
  }
  emitKey(key);
}

export function messagesKey(roomId: string): string {
  return `${STORE_KEYS.messagesPrefix}${roomId}`;
}

export function makeLocalId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function sanitizeHandle(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 28);
  return cleaned.length >= 2 ? cleaned : `Player${Math.floor(100 + Math.random() * 900)}`;
}

export function isOwnerIdentity(usernameOrEmail: string): boolean {
  const lower = usernameOrEmail.trim().toLowerCase().replace(/^@/, '');
  return lower === OWNER_USERNAME.toLowerCase() || lower === OWNER_EMAIL;
}

export function randomSalt(): string {
  const bytes = new Uint8Array(12);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

// Hash password using Web Crypto SHA-256 (+ fallback for non-HTTPS file:// previews)
export async function hashPassword(password: string, salt: string): Promise<string> {
  const input = `${salt}:${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
    try {
      const encoded = new TextEncoder().encode(input);
      const buf = await crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
    } catch {
      // fall through to deterministic fallback
    }
  }
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

export function getActiveSessionUserId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

export function setActiveSessionUserId(uid: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (uid) {
      window.localStorage.setItem(SESSION_KEY, uid);
    } else {
      window.localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // ignore storage restriction
  }
}

// ============================================================
// IndexedDB helper for larger standalone Resource Pack files
// ============================================================
const IDB_NAME = 'zayro-studio-files-db';
const IDB_STORE = 'files';

function openFilesDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
  });
}

export async function saveFileToIndexedDb(fileKey: string, dataUrl: string): Promise<void> {
  const db = await openFilesDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(dataUrl, fileKey);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('IndexedDB write failed'));
  });
}

export async function loadFileFromIndexedDb(fileKey: string): Promise<string | null> {
  try {
    const db = await openFilesDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(fileKey);
      req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
      req.onerror = () => reject(req.error || new Error('IndexedDB read failed'));
    });
  } catch {
    return null;
  }
}

// ============================================================
// Rich Pre-Loaded Starter Content from @bloxd-ZayroYT
// ============================================================
export function ensureLocalStoreSeeded(): void {
  if (typeof window === 'undefined') return;
  try {
    if (window.localStorage.getItem(SEEDED_KEY) === '1') {
      // Ensure official lounge & ranks always exist
      if (readList<RankDefinition>(STORE_KEYS.ranks).length === 0) {
        writeList(STORE_KEYS.ranks, DEFAULT_SYSTEM_RANKS);
      }
      return;
    }
  } catch {
    return;
  }

  const now = Date.now();
  const isoAgo = (mins: number) => new Date(now - mins * 60 * 1000).toISOString();

  const ownerId = 'owner-zayro-bd';
  const arifId = 'member-arif-pvp';
  const builderId = 'member-bloxd-builder';

  const starterMembers: StudioUserPublic[] = [
    {
      id: ownerId,
      name: 'ZayroYT',
      username: OWNER_USERNAME,
      bio: 'Official Creator & Owner of Zayro Studio (@bloxd-ZayroYT). Bloxd.io BedWars, Custom Texture Packs, Schematics & Live Giveaways!',
      avatarUrl: DEFAULT_AVATAR,
      isOwner: true,
      rankIds: ['rank-admin', 'rank-youtuber', 'rank-texture-gen'],
      xp: 2850,
      trophies: ['First Login', 'Active Chatter', 'Mod Downloader', 'Video Collector', 'Voxel Dash Pro', 'Creator Contributor'],
      downloadsCount: 42,
      messagesSentCount: 128,
      bestMiniGameScore: 1420,
      bestMelonScore: 860,
      savedVideoIds: ['vid-zayro-bedwars', 'vid-zayro-pack'],
      downloadedPackIds: ['pack-cyber-pvp'],
      followerIds: [arifId, builderId],
      followingIds: [arifId],
      socialLinks: {
        youtube: 'https://www.youtube.com/@bloxd-ZayroYT',
      },
      joinDate: isoAgo(60 * 24 * 90),
    },
    {
      id: arifId,
      name: 'ArifPvP',
      username: 'ArifPvP',
      bio: 'BedWars bridge rusher & Voxel Dash grinder. Always testing new Zayro texture packs!',
      avatarUrl: '/assets/aistudio/zayro_creator_avatar_1795684117884_61c5da4c.jpg',
      isOwner: false,
      rankIds: ['rank-texture-gen'],
      xp: 940,
      trophies: ['First Login', 'Active Chatter', 'Mod Downloader'],
      downloadsCount: 15,
      messagesSentCount: 39,
      bestMiniGameScore: 980,
      bestMelonScore: 540,
      savedVideoIds: ['vid-zayro-bedwars'],
      downloadedPackIds: ['pack-cyber-pvp'],
      followerIds: [ownerId],
      followingIds: [ownerId],
      joinDate: isoAgo(60 * 24 * 45),
    },
    {
      id: builderId,
      name: 'BloxdBuilderBD',
      username: 'BloxdBuilderBD',
      bio: 'Schematic architect building medieval fortresses and sky arenas for Bloxd.io.',
      avatarUrl: '/assets/aistudio/minecraft_cherry_bg_1796812977055_95a0cf43.jpg',
      isOwner: false,
      rankIds: ['rank-youtuber'],
      xp: 1210,
      trophies: ['First Login', 'Creator Contributor', 'Video Collector'],
      downloadsCount: 22,
      messagesSentCount: 54,
      bestMiniGameScore: 760,
      bestMelonScore: 410,
      savedVideoIds: ['vid-zayro-tutorial'],
      downloadedPackIds: ['pack-stronghold-schem'],
      followerIds: [ownerId],
      followingIds: [ownerId],
      joinDate: isoAgo(60 * 24 * 30),
    },
  ];

  const starterGroups: ChatGroup[] = [
    {
      id: OFFICIAL_CHAT_ROOM_ID,
      name: 'Official Zayro Lounge',
      description: 'Official community chat for Zayro Studio & Bloxd.io players.',
      type: 'official',
      isOfficial: true,
      memberIds: [ownerId, arifId, builderId],
      createdBy: ownerId,
      createdAt: isoAgo(60 * 24 * 90),
    },
    {
      id: SQUAD_CHAT_ROOM_ID,
      name: 'BedWars Squad',
      description: 'Team up for BedWars clutches, custom rooms & pack testing.',
      type: 'group',
      isOfficial: false,
      memberIds: [ownerId, arifId, builderId],
      createdBy: ownerId,
      createdAt: isoAgo(60 * 24 * 12),
    },
  ];

  const starterLoungeMessages: ChatMessage[] = [
    {
      id: 'msg-welcome-1',
      roomId: OFFICIAL_CHAT_ROOM_ID,
      uid: ownerId,
      name: 'ZayroYT',
      username: OWNER_USERNAME,
      avatarUrl: DEFAULT_AVATAR,
      text: 'Welcome to Zayro Studio! Drop your BedWars Winstreaks, Texture Pack ideas, and Bloxd.io clips right here.',
      reactions: { '🔥': [arifId, builderId], '👑': [arifId] },
      createdAt: isoAgo(240),
    },
    {
      id: 'msg-welcome-2',
      roomId: OFFICIAL_CHAT_ROOM_ID,
      uid: arifId,
      name: 'ArifPvP',
      username: 'ArifPvP',
      avatarUrl: '/assets/aistudio/zayro_creator_avatar_1795684117884_61c5da4c.jpg',
      text: 'Just grabbed the Cyber Neon PvP Pack from Resources — sword outlines feel super clean in BedWars!',
      reactions: { '⚔️': [ownerId], '❤️': [builderId] },
      createdAt: isoAgo(180),
    },
    {
      id: 'msg-welcome-3',
      roomId: OFFICIAL_CHAT_ROOM_ID,
      uid: builderId,
      name: 'BloxdBuilderBD',
      username: 'BloxdBuilderBD',
      avatarUrl: '/assets/aistudio/minecraft_cherry_bg_1796812977055_95a0cf43.jpg',
      text: 'Anyone tried the BloxdCut 3D Suite & Auto Texture Gen yet? Exporting crisp 64×64 skins works right in the browser!',
      reactions: { '✨': [ownerId, arifId] },
      createdAt: isoAgo(95),
    },
  ];

  const starterSquadMessages: ChatMessage[] = [
    {
      id: 'msg-squad-1',
      roomId: SQUAD_CHAT_ROOM_ID,
      uid: ownerId,
      name: 'ZayroYT',
      username: OWNER_USERNAME,
      avatarUrl: DEFAULT_AVATAR,
      text: 'Who is down for a 4v4 BedWars customs session tonight? Warm up in Laser Aim Tracker first!',
      reactions: { '🔥': [arifId] },
      createdAt: isoAgo(130),
    },
  ];

  const starterPosts: CommunityPost[] = [
    {
      id: 'post-zayro-launch',
      authorId: ownerId,
      authorName: 'ZayroYT',
      authorUsername: OWNER_USERNAME,
      authorAvatarUrl: DEFAULT_AVATAR,
      text: 'Zayro Studio Standalone Edition is LIVE! Create skins in the 64×64 Painter, animate in BloxdCut 3D, check out our curated Texture Packs & Schematics, and compete in Voxel Dash & Melon Slices—zero setup required.',
      imageUrl: '/assets/aistudio/minecraft_stronghold_banner_1796812389126_b2d1c5bf.jpg',
      likes: [arifId, builderId],
      createdAt: isoAgo(300),
    },
    {
      id: 'post-zayro-pvp-tip',
      authorId: ownerId,
      authorName: 'ZayroYT',
      authorUsername: OWNER_USERNAME,
      authorAvatarUrl: DEFAULT_AVATAR,
      text: 'Pro BedWars Tip from @bloxd-ZayroYT: Always defend with clay + wood early game, grab 4 gold for iron gear quickly, and use low-fire neon texture packs so particles never block your aim in mid-bridge fights!',
      imageUrl: '/assets/aistudio/pack_tpack_cyber_1795684115825_8b458f3a.jpg',
      likes: [arifId],
      createdAt: isoAgo(1100),
    },
    {
      id: 'post-builder-fortress',
      authorId: builderId,
      authorName: 'BloxdBuilderBD',
      authorUsername: 'BloxdBuilderBD',
      authorAvatarUrl: '/assets/aistudio/minecraft_cherry_bg_1796812977055_95a0cf43.jpg',
      text: 'New Fortress Stronghold schematic uploaded in Resource Packs! Perfect for survival clan bases and cinematic thumbnails.',
      imageUrl: '/assets/aistudio/pack_schem_fortress_1795684117300_58ac15ad.jpg',
      likes: [ownerId, arifId],
      createdAt: isoAgo(1800),
    },
  ];

  const starterPacks: ResourcePack[] = [
    {
      id: 'pack-cyber-pvp',
      type: 'Texture Pack',
      title: 'Zayro Cyber Neon PvP 16×',
      description: 'Crisp neon diamond swords, clean wool edges, low-fire overlay, and bright crosshair highlights built by @bloxd-ZayroYT for Bloxd.io BedWars.',
      authorId: ownerId,
      author: OWNER_USERNAME,
      thumbnailUrl: '/assets/aistudio/pack_tpack_cyber_1795684115825_8b458f3a.jpg',
      downloadUrl: 'https://www.youtube.com/@bloxd-ZayroYT',
      hasFile: false,
      fileName: 'Zayro_Cyber_Neon_PvP_16x.txt',
      codeSnippet: 'https://www.youtube.com/@bloxd-ZayroYT — Official Zayro Studio PvP Pack Config (16x Clean Wool + Short Swords)',
      downloads: 428,
      status: 'approved',
      createdAt: isoAgo(60 * 24 * 6),
    },
    {
      id: 'pack-stronghold-schem',
      type: 'Schematic',
      title: 'Obsidian Fortress Stronghold',
      description: 'Multi-tower survival castle with inner courtyard, archer battlements, and vault room. Ideal for Bloxd.io survival worlds.',
      authorId: builderId,
      author: 'BloxdBuilderBD',
      thumbnailUrl: '/assets/aistudio/pack_schem_fortress_1795684117300_58ac15ad.jpg',
      downloadUrl: 'https://bloxd.io',
      hasFile: false,
      fileName: 'Obsidian_Fortress_Stronghold_Guide.txt',
      codeSnippet: 'Footprint: 48x48x32 | Blocks: Stone Brick, Deepslate, Lantern, Oak Plank',
      downloads: 294,
      status: 'approved',
      createdAt: isoAgo(60 * 24 * 4),
    },
    {
      id: 'pack-pvp-hud-mod',
      type: 'Mod',
      title: 'Zayro Clean PvP Utility Preset',
      description: 'High-contrast FPS-friendly visual preset with custom crosshair settings, clean skybox tips, and keybind setup for competitive BedWars.',
      authorId: ownerId,
      author: OWNER_USERNAME,
      thumbnailUrl: '/assets/aistudio/pack_mod_pvp_1795684117733_57718509.jpg',
      downloadUrl: 'https://www.youtube.com/@bloxd-ZayroYT',
      hasFile: false,
      fileName: 'Zayro_Clean_PvP_Preset.txt',
      codeSnippet: 'FOV: 95 | Shadows: Off | Render Distance: 8-10 | Crosshair: Cyan Dot 4px',
      downloads: 356,
      status: 'approved',
      createdAt: isoAgo(60 * 24 * 2),
    },
  ];

  const starterVideos: StudioVideo[] = [
    {
      id: 'vid-zayro-bedwars',
      title: '1000 IQ BedWars Clutch Using Custom Zayro Pack!',
      category: 'BedWars',
      youtubeUrl: 'https://www.youtube.com/@bloxd-ZayroYT',
      youtubeId: 'dQw4w9WgXcQ',
      thumbnailUrl: '/assets/aistudio/minecraft_stronghold_banner_1796812389126_b2d1c5bf.jpg',
      duration: '12:48',
      authorId: ownerId,
      addedBy: OWNER_USERNAME,
      status: 'approved',
      createdAt: isoAgo(60 * 24 * 5),
    },
    {
      id: 'vid-zayro-pack',
      title: 'TOP 3 Bloxd.io Neon Texture Packs Showcase (FPS Boost)',
      category: 'Texture Packs',
      youtubeUrl: 'https://www.youtube.com/@bloxd-ZayroYT',
      youtubeId: 'aqz-KE-bpKQ',
      thumbnailUrl: '/assets/aistudio/pack_tpack_cyber_1795684115825_8b458f3a.jpg',
      duration: '08:25',
      authorId: ownerId,
      addedBy: OWNER_USERNAME,
      status: 'approved',
      createdAt: isoAgo(60 * 24 * 3),
    },
    {
      id: 'vid-zayro-tutorial',
      title: 'How to Make Pro 3D Thumbnails & Skins in Zayro Studio',
      category: 'Tutorials',
      youtubeUrl: 'https://www.youtube.com/@bloxd-ZayroYT',
      youtubeId: 'LXb3EKWsInQ',
      thumbnailUrl: '/assets/aistudio/zayro_studio_banner_1795684114923_bdf02662.jpg',
      duration: '15:10',
      authorId: ownerId,
      addedBy: OWNER_USERNAME,
      status: 'approved',
      createdAt: isoAgo(60 * 24 * 1),
    },
    {
      id: 'vid-zayro-survival',
      title: 'Building a Hidden End-Biome Survival Base in 1 Hour',
      category: 'Survival',
      youtubeUrl: 'https://www.youtube.com/@bloxd-ZayroYT',
      youtubeId: 'M7lc1UVf-VE',
      thumbnailUrl: '/assets/aistudio/minecraft_end_bg_1796812976681_e5f0bcca.jpg',
      duration: '18:32',
      authorId: builderId,
      addedBy: 'BloxdBuilderBD',
      status: 'approved',
      createdAt: isoAgo(60 * 18),
    },
  ];

  const starterWiki: WikiArticle[] = [
    {
      id: 'wiki-bedwars-rushes',
      title: 'Zayro BedWars Rush & Bridge Guide',
      category: 'BedWars',
      summary: 'Master fast side-bridging, bed defense layers, and timing emerald control in Bloxd.io BedWars.',
      content:
        'Start every match by gathering 16 blocks immediately and layering clay or wool around your bed.\n\n1. First Rush: Bridge diagonally to the nearest enemy base before they unlock iron armor.\n2. Upgrade Priority: Grab sharpened swords and protection armor upgrades once your bed is secure.\n3. Late Game: Hold mid diamonds and carry fireballs or pearls for safe island jumps.\n4. Practice flick tracking inside Zayro Studio Games Hub → Laser Aim Tracker before queueing ranked matches.',
      authorId: ownerId,
      authorName: 'ZayroYT',
      authorUsername: OWNER_USERNAME,
      status: 'approved',
      createdAt: isoAgo(60 * 24 * 10),
    },
    {
      id: 'wiki-texture-pack-guide',
      title: 'How to Build Custom 64×64 Skins & Texture Packs',
      category: 'Mods & Packs',
      summary: 'Step-by-step workflow using Zayro Studio Skin Painter, Auto Texture Gen, and Pack Exporter.',
      content:
        'Open Offline Mode or Creator Studio inside Zayro Studio to design crisp pixel-art skins and block textures.\n\n• Canvas Size: Use 16×16 for high-FPS PvP blocks or 64×64 for detailed character skins.\n• Color Contrast: Keep weapon edges bright (cyan, amber, or white) against darker handles so hits read cleanly.\n• Export: Download your PNG directly from the Skin Painter or share a direct pack link inside Resource Packs.',
      authorId: ownerId,
      authorName: 'ZayroYT',
      authorUsername: OWNER_USERNAME,
      status: 'approved',
      createdAt: isoAgo(60 * 24 * 7),
    },
    {
      id: 'wiki-bloxd-settings',
      title: 'Best Bloxd.io FPS & Sensitivity Settings',
      category: 'Bloxd.io',
      summary: 'Optimize browser performance, keybinds, and aiming sensitivity for smooth PvP.',
      content:
        'Smooth frame pacing matters more than ultra shaders in fast voxel PvP.\n\n• Keep FOV around 90–100 so side rushers stay visible.\n• Enable hardware acceleration in Chrome/Edge.\n• Use comfortable sprint/crouch keybinds you can hit without releasing W.\n• Test your reaction time in Zayro Studio Games Hub → Voxel Dash & Reflex Duel.',
      authorId: arifId,
      authorName: 'ArifPvP',
      authorUsername: 'ArifPvP',
      status: 'approved',
      createdAt: isoAgo(60 * 24 * 3),
    },
  ];

  const starterWheels: SpinWheelItem[] = [
    {
      id: 'wheel-zayro-launch',
      title: 'Zayro Studio Creator Giveaway Wheel',
      status: 'open',
      hostUserId: ownerId,
      hostUsername: OWNER_USERNAME,
      wheelBackgroundColor: '#0c1a24',
      packs: ['Cyber Neon PvP 16×', 'Obsidian Fortress Schematic', 'Custom 3D Thumbnail', 'VIP Texture Gen Role'],
      entries: [
        {
          id: 'entry-1',
          username: 'ArifPvP',
          packName: 'Cyber Neon PvP 16×',
          addedByAdmin: true,
          createdAt: isoAgo(90),
        },
        {
          id: 'entry-2',
          username: 'BloxdBuilderBD',
          packName: 'Obsidian Fortress Schematic',
          addedByAdmin: true,
          createdAt: isoAgo(75),
        },
        {
          id: 'entry-3',
          username: 'ZayroFan_BD',
          packName: 'Custom 3D Thumbnail',
          addedByAdmin: true,
          createdAt: isoAgo(60),
        },
        {
          id: 'entry-4',
          username: 'SkyBridgePro',
          packName: 'VIP Texture Gen Role',
          addedByAdmin: true,
          createdAt: isoAgo(40),
        },
      ],
      spinSeq: 0,
      winnerIndex: null,
      lastWinner: null,
      createdAt: isoAgo(120),
      updatedAt: isoAgo(40),
    },
  ];

  const starterNotifications: StudioNotification[] = [
    {
      id: 'notif-welcome',
      type: 'system',
      title: 'Welcome to Zayro Studio',
      message: 'All Hub features, Chat, Packs, Wiki, Giveaway Wheel & Games work 100% standalone right in your browser!',
      recipientUserIds: [ownerId, arifId, builderId],
      readBy: [],
      createdAt: isoAgo(30),
    },
  ];

  const starterLeaderboard: LeaderboardEntry[] = [
    { id: ownerId, uid: ownerId, username: OWNER_USERNAME, score: 1420, diamonds: 48, updatedAt: isoAgo(180) },
    { id: arifId, uid: arifId, username: 'ArifPvP', score: 980, diamonds: 31, updatedAt: isoAgo(240) },
    { id: builderId, uid: builderId, username: 'BloxdBuilderBD', score: 760, diamonds: 19, updatedAt: isoAgo(360) },
  ];

  const starterMelonLeaderboard: LeaderboardEntry[] = [
    { id: ownerId, uid: ownerId, username: OWNER_USERNAME, score: 860, diamonds: 27, updatedAt: isoAgo(150) },
    { id: arifId, uid: arifId, username: 'ArifPvP', score: 540, diamonds: 18, updatedAt: isoAgo(290) },
    { id: builderId, uid: builderId, username: 'BloxdBuilderBD', score: 410, diamonds: 12, updatedAt: isoAgo(410) },
  ];

  writeList(STORE_KEYS.ranks, DEFAULT_SYSTEM_RANKS);
  writeList(STORE_KEYS.members, starterMembers);
  writeList(STORE_KEYS.chatGroups, starterGroups);
  writeList(messagesKey(OFFICIAL_CHAT_ROOM_ID), starterLoungeMessages);
  writeList(messagesKey(SQUAD_CHAT_ROOM_ID), starterSquadMessages);
  writeList(STORE_KEYS.posts, starterPosts);
  writeList(STORE_KEYS.packs, starterPacks);
  writeList(STORE_KEYS.videos, starterVideos);
  writeList(STORE_KEYS.wiki, starterWiki);
  writeList(STORE_KEYS.spinWheels, starterWheels);
  writeList(STORE_KEYS.notifications, starterNotifications);
  writeList<YouTuberApplication>(STORE_KEYS.youtuberApps, []);
  writeList<TextureGenApplication>(STORE_KEYS.textureGenApps, []);
  writeList(STORE_KEYS.leaderboard, starterLeaderboard);
  writeList(STORE_KEYS.melonLeaderboard, starterMelonLeaderboard);

  try {
    window.localStorage.setItem(SEEDED_KEY, '1');
  } catch {
    // ignore
  }
}

export function getMemberById(id: string): StudioUserPublic | null {
  ensureLocalStoreSeeded();
  const list = readList<StudioUserPublic>(STORE_KEYS.members);
  return list.find((m) => m.id === id) || null;
}

export function upsertMember(member: StudioUserPublic): void {
  const list = readList<StudioUserPublic>(STORE_KEYS.members);
  const idx = list.findIndex((m) => m.id === member.id);
  if (idx >= 0) {
    list[idx] = member;
  } else {
    list.unshift(member);
  }
  writeList(STORE_KEYS.members, list);
}
