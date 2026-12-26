import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import zlib from 'zlib';
import vm from 'vm';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI } from '@google/genai';
import type {
  CallInvite,
  ChatGroup,
  ChatMessage,
  CommunityPost,
  CustomGameEntry,
  GiveawayState,
  LeaderboardEntry,
  LiveComment,
  LiveStreamItem,
  MeetingParticipant,
  MeetingRoom,
  RankDefinition,
  RankPermissions,
  ResourcePack,
  SavedAnimationProject,
  SocialLinks,
  SocialMediaItem,
  SocialPlatform,
  SpinWheelItem,
  StudioNotification,
  StudioUserPublic,
  StudioVideo,
  TextureGenApplication,
  WikiArticle,
  WikiCategory,
  YouTuberApplication,
} from './src/types.ts';
import { CodmRoomManager } from './server/codmManager.ts';
import { buildFullWindowsAppZip } from './server/windowsPackage.ts';
import { buildVercelSourceZip, buildVercelStaticZip } from './server/vercelPackage.ts';
import { createBuiltinBlackoutPart2SavedAnimation } from './src/lib/blackoutPart2Preset.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR =
  path.basename(__dirname) === 'dist-server' ? path.resolve(__dirname, '..') : __dirname;
const DATA_DIR = process.env.ZAYRO_DATA_DIR?.trim()
  ? path.resolve(process.env.ZAYRO_DATA_DIR.trim())
  : path.resolve(ROOT_DIR, '.data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const STORE_FILE = path.resolve(DATA_DIR, 'studio-store.json');
const SECRET_FILE = path.resolve(DATA_DIR, 'session-secret.key');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

function loadOrCreateSessionSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret) return envSecret;
  try {
    if (fs.existsSync(SECRET_FILE)) {
      const saved = fs.readFileSync(SECRET_FILE, 'utf8').trim();
      if (saved.length >= 32) return saved;
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(SECRET_FILE, generated, 'utf8');
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

const PORT = Number(process.env.PORT) || 3000;
const SESSION_COOKIE = 'zayro_session';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const TEN_MINUTES_MS = 10 * 60 * 1000;
const MAX_PACK_BYTES = 200 * 1024 * 1024;
const MAX_CLIP_BYTES = 60 * 1024 * 1024;
const SESSION_SECRET = loadOrCreateSessionSecret();
const RAW_REDIS_URL = (process.env.UPSTASH_REDIS_REST_URL?.trim() || '').replace(/\/+$/, '');
const RAW_REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN?.trim() || '';
const IS_VALID_REDIS_URL = (() => {
  if (!RAW_REDIS_URL) return false;
  try {
    const parsed = new URL(RAW_REDIS_URL);
    return (parsed.protocol === 'https:' || parsed.protocol === 'http:') && Boolean(parsed.hostname);
  } catch {
    return false;
  }
})();
const IS_VALID_REDIS_TOKEN =
  Boolean(RAW_REDIS_TOKEN) &&
  !/^(n|no|none|null|undefined|false)$/i.test(RAW_REDIS_TOKEN) &&
  !RAW_REDIS_TOKEN.startsWith('MY_');
const REDIS_URL = IS_VALID_REDIS_URL && IS_VALID_REDIS_TOKEN ? RAW_REDIS_URL : '';
const REDIS_TOKEN = IS_VALID_REDIS_URL && IS_VALID_REDIS_TOKEN ? RAW_REDIS_TOKEN : '';
const REDIS_KEY = 'zayro_studio_state_v1';

interface StoredUser extends StudioUserPublic {
  passwordHash: string;
}

interface StoredPack extends ResourcePack {
  storedFileToken?: string;
}

interface UploadTokenRecord {
  token: string;
  fileName: string;
  fileSize: number;
  storedPath: string;
  uploaderId: string;
  createdAt: number;
}

interface StudioStore {
  users: StoredUser[];
  ranks: RankDefinition[];
  posts: CommunityPost[];
  chatGroups: ChatGroup[];
  messages: ChatMessage[];
  packs: StoredPack[];
  videos: StudioVideo[];
  leaderboard: LeaderboardEntry[];
  melonLeaderboard: LeaderboardEntry[];
  notifications: StudioNotification[];
  giveaway: GiveawayState;
  spinWheels: SpinWheelItem[];
  wikiArticles: WikiArticle[];
  youtuberApplications: YouTuberApplication[];
  textureGenApplications: TextureGenApplication[];
  meetingRooms: MeetingRoom[];
  customGames: CustomGameEntry[];
  removedGameIds: string[];
  socialItems: SocialMediaItem[];
  savedAnimations: SavedAnimationProject[];
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto
    .scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 })
    .toString('hex');
  return `${salt}:${derived}`;
}

function hashPasswordAsync(password: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString('hex');
    crypto.scrypt(
      password,
      salt,
      64,
      { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 },
      (err, derived) => {
        if (err) return reject(err);
        resolve(`${salt}:${derived.toString('hex')}`);
      }
    );
  });
}

function verifyPasswordAsync(password: string, storedHash: string): Promise<boolean> {
  return new Promise((resolve) => {
    if (!storedHash || !storedHash.includes(':')) return resolve(false);
    const [salt, keyHex] = storedHash.split(':');
    if (!salt || !keyHex) return resolve(false);
    crypto.scrypt(
      password,
      salt,
      64,
      { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 },
      (err, derived) => {
        if (err) return resolve(false);
        try {
          const expected = Buffer.from(keyHex, 'hex');
          if (derived.length !== expected.length) return resolve(false);
          resolve(crypto.timingSafeEqual(derived, expected));
        } catch {
          resolve(false);
        }
      }
    );
  });
}

function signToken(uid: string): string {
  const payload = Buffer.from(
    JSON.stringify({ uid, exp: Date.now() + SESSION_TTL_MS }),
    'utf8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');
  const a = Buffer.from(sigB64);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      uid?: string;
      exp?: number;
    };
    if (!parsed.uid || !parsed.exp || parsed.exp < Date.now()) return null;
    return parsed.uid;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader?: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const isHttps = req.secure || req.get('x-forwarded-proto') === 'https';
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  const attrs = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${maxAge}`,
    'HttpOnly',
    isHttps ? 'SameSite=None' : 'SameSite=Lax',
    ...(isHttps ? ['Secure', 'Partitioned'] : []),
  ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const isHttps = req.secure || req.get('x-forwarded-proto') === 'https';
  const attrs = [
    `${SESSION_COOKIE}=`,
    'Path=/',
    'Max-Age=0',
    'HttpOnly',
    isHttps ? 'SameSite=None' : 'SameSite=Lax',
    ...(isHttps ? ['Secure', 'Partitioned'] : []),
  ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function createInitialStore(): StudioStore {
  const now = new Date().toISOString();
  const envAdminPass = process.env.ZAYRO_ADMIN_PASSWORD?.trim();

  const ownerUser: StoredUser = {
    id: 'user-zayro-owner',
    name: 'ZayroYT',
    username: 'ZayroBangladeshYT',
    bio: 'Creator of Zayro Studio · @bloxd-ZayroYT',
    avatarUrl: '/assets/aistudio/zayro_main_avatar_e15aed66.png',
    isOwner: true,
    rankIds: ['rank-admin'],
    xp: 1200,
    trophies: ['First Login', 'Creator Contributor'],
    downloadsCount: 0,
    messagesSentCount: 0,
    bestMiniGameScore: 0,
    bestMelonScore: 0,
    savedVideoIds: [],
    downloadedPackIds: [],
    followerIds: [],
    followingIds: [],
    socialLinks: {},
    joinDate: now,
    passwordHash: envAdminPass ? hashPassword(envAdminPass) : '',
  };

  const defaultRanks: RankDefinition[] = [
    {
      id: 'rank-admin',
      name: 'Admin',
      color: 'rose',
      description: 'Full Zayro Studio Admin Panel & Moderation Access',
      isSystem: true,
      permissions: {
        isAdmin: true,
        canApprove: true,
        canManageRanks: true,
        canModerate: true,
      },
    },
    {
      id: 'rank-youtuber',
      name: 'YouTuber',
      color: 'amber',
      description: 'Official YouTuber Rank (500+ Subs & 2,000+ Views on Zayro Studio Video)',
      isSystem: true,
      permissions: {
        isAdmin: false,
        canApprove: false,
        canManageRanks: false,
        canModerate: false,
      },
    },
    {
      id: 'rank-texture-gen',
      name: 'Texture Generator',
      color: 'emerald',
      description:
        'Bloxd 1x1 Pack Builder Access (Gift 1,000+ Gems to ZayroBangladeshYT inside Bloxd.io)',
      isSystem: true,
      permissions: {
        isAdmin: false,
        canApprove: false,
        canManageRanks: false,
        canModerate: false,
      },
    },
  ];

  const officialLounge: ChatGroup = {
    id: 'official-zayro-lounge',
    name: 'Official Zayro Lounge',
    description: 'Main community chat room for @bloxd-ZayroYT fans & players',
    type: 'official',
    isOfficial: true,
    memberIds: [],
    createdBy: ownerUser.id,
    createdAt: now,
  };

  const defaultPacks: StoredPack[] = [
    {
      id: 'pack-zayro-cyber-16x',
      type: 'Texture Pack',
      title: 'Zayro Cyber Pack 16x',
      description: 'Crisp neon cyan swords, clean wool blocks, and low-fire BedWars PvP textures.',
      authorId: ownerUser.id,
      author: ownerUser.username,
      thumbnailUrl: '/assets/aistudio/pack_tpack_cyber_1795684115825_8b458f3a.jpg',
      downloadUrl: 'https://bloxd.io',
      hasFile: false,
      downloads: 42,
      status: 'approved',
      createdAt: now,
    },
    {
      id: 'pack-obsidian-fortress-schem',
      type: 'Schematic',
      title: 'Sky Fortress BedWars Arena',
      description: 'Balanced 4-team BedWars islands with obsidian mid bridge and diamond gens.',
      authorId: ownerUser.id,
      author: ownerUser.username,
      thumbnailUrl: '/assets/aistudio/pack_schem_fortress_1795684117300_5a50e565.jpg',
      downloadUrl: 'https://bloxd.io',
      hasFile: false,
      downloads: 29,
      status: 'approved',
      createdAt: now,
    },
    {
      id: 'pack-zayro-pvp-runes-mod',
      type: 'Mod',
      title: 'Zayro PvP HUD & Crosshair',
      description: 'Lightweight custom crosshair and FPS display presets for competitive Bloxd.io.',
      authorId: ownerUser.id,
      author: ownerUser.username,
      thumbnailUrl: '/assets/aistudio/pack_mod_pvp_1795684117733_57718509.jpg',
      downloadUrl: 'https://bloxd.io',
      hasFile: false,
      downloads: 35,
      status: 'approved',
      createdAt: now,
    },
  ];

  const defaultMeetings: MeetingRoom[] = [
    {
      id: 'meet-official-hangout',
      title: 'Official Zayro Voice & Video Hangout',
      description: 'Drop in for squad calls, BedWars strategy, and live studio hangouts.',
      mode: 'video',
      isOfficial: true,
      createdBy: ownerUser.id,
      createdByUsername: ownerUser.username,
      chatRoomId: officialLounge.id,
      createdAt: now,
    },
  ];

  const defaultWiki: WikiArticle[] = [
    {
      id: 'wiki-getting-started',
      title: 'Welcome to Zayro Studio Guide',
      category: 'Bloxd.io',
      summary: 'How to share packs, climb the Voxel Dash & Melon Slices leaderboards, and join giveaways.',
      content:
        '## Getting Started\n- Customize your avatar and bio from your profile card.\n- Play Voxel Dash and Melon Slices in Games Hub to earn XP and trophies.\n- Submit Texture Packs, Schematics, Mods, or YouTube videos for community showcase.',
      authorId: ownerUser.id,
      authorName: ownerUser.name,
      authorUsername: ownerUser.username,
      status: 'approved',
      createdAt: now,
    },
  ];

  return {
    users: [ownerUser],
    ranks: defaultRanks,
    posts: [],
    chatGroups: [officialLounge],
    messages: [],
    packs: defaultPacks,
    videos: [],
    leaderboard: [],
    melonLeaderboard: [],
    notifications: [],
    giveaway: {
      status: 'closed',
      title: 'Zayro Pack Giveaway',
      packs: [],
      entries: [],
      spinSeq: 0,
      winnerIndex: null,
      lastWinner: null,
      updatedAt: now,
    },
    spinWheels: [],
    wikiArticles: defaultWiki,
    youtuberApplications: [],
    textureGenApplications: [],
    meetingRooms: defaultMeetings,
    customGames: [],
    removedGameIds: [],
    savedAnimations: [createBuiltinBlackoutPart2SavedAnimation()],
    socialItems: [
      {
        id: 'social-zayro-yt',
        platform: 'youtube',
        title: 'ZayroBangladeshYT Official Channel',
        handle: '@bloxd-ZayroYT',
        url: 'https://www.youtube.com/@bloxd-ZayroYT',
        description: 'Official Zayro Studio YouTube channel for Bloxd.io gameplay, packs & streams.',
        addedByUserId: ownerUser.id,
        addedByUsername: ownerUser.username,
        isOfficial: true,
        createdAt: now,
      },
    ],
  };
}

let store: StudioStore = createInitialStore();
let persistTimer: NodeJS.Timeout | null = null;

function loadStoreFromDisk(): void {
  try {
    if (!fs.existsSync(STORE_FILE)) return;
    const raw = fs.readFileSync(STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StudioStore>;
    const base = createInitialStore();
    store = {
      ...base,
      ...parsed,
      users: Array.isArray(parsed.users) && parsed.users.length > 0 ? parsed.users : base.users,
      ranks: Array.isArray(parsed.ranks) && parsed.ranks.length > 0 ? parsed.ranks : base.ranks,
      posts: Array.isArray(parsed.posts) ? parsed.posts : base.posts,
      chatGroups:
        Array.isArray(parsed.chatGroups) && parsed.chatGroups.length > 0
          ? parsed.chatGroups
          : base.chatGroups,
      messages: Array.isArray(parsed.messages) ? parsed.messages : base.messages,
      packs: Array.isArray(parsed.packs) ? parsed.packs : base.packs,
      videos: Array.isArray(parsed.videos) ? parsed.videos : base.videos,
      leaderboard: Array.isArray(parsed.leaderboard) ? parsed.leaderboard : base.leaderboard,
      melonLeaderboard: Array.isArray(parsed.melonLeaderboard)
        ? parsed.melonLeaderboard
        : base.melonLeaderboard,
      notifications: Array.isArray(parsed.notifications)
        ? parsed.notifications
        : base.notifications,
      giveaway: parsed.giveaway ? { ...base.giveaway, ...parsed.giveaway } : base.giveaway,
      spinWheels: Array.isArray(parsed.spinWheels)
        ? parsed.spinWheels
        : parsed.giveaway && parsed.giveaway.status !== 'closed'
          ? [
              {
                ...base.giveaway,
                ...parsed.giveaway,
                id: 'wheel-legacy',
                createdAt: parsed.giveaway.updatedAt || new Date().toISOString(),
              },
            ]
          : base.spinWheels,
      wikiArticles: Array.isArray(parsed.wikiArticles) ? parsed.wikiArticles : base.wikiArticles,
      youtuberApplications: Array.isArray(parsed.youtuberApplications)
        ? parsed.youtuberApplications
        : base.youtuberApplications,
      textureGenApplications: Array.isArray(parsed.textureGenApplications)
        ? parsed.textureGenApplications
        : base.textureGenApplications,
      meetingRooms:
        Array.isArray(parsed.meetingRooms) && parsed.meetingRooms.length > 0
          ? parsed.meetingRooms
          : base.meetingRooms,
      customGames: Array.isArray(parsed.customGames) ? parsed.customGames : base.customGames,
      removedGameIds: Array.isArray(parsed.removedGameIds)
        ? parsed.removedGameIds.filter((x): x is string => typeof x === 'string')
        : base.removedGameIds,
      socialItems: Array.isArray(parsed.socialItems) ? parsed.socialItems : base.socialItems,
      savedAnimations: Array.isArray(parsed.savedAnimations)
        ? parsed.savedAnimations
        : base.savedAnimations,
    };

    if (!store.savedAnimations.some((a) => a.id === 'anim-blackout-part-2')) {
      store.savedAnimations.unshift(createBuiltinBlackoutPart2SavedAnimation());
    }

    for (const sysRank of base.ranks) {
      if (!store.ranks.some((r) => r.id === sysRank.id)) {
        store.ranks.push(sysRank);
      }
    }

    const owner = store.users.find((u) => u.username.toLowerCase() === 'zayrobangladeshyt');
    const envAdminPass = process.env.ZAYRO_ADMIN_PASSWORD?.trim();
    if (owner && !owner.passwordHash && envAdminPass) {
      owner.passwordHash = hashPassword(envAdminPass);
    }
    migrateLegacyAssetsInStore(store);
  } catch (err) {
    console.error('Failed to load local store:', err);
  }
}

const LEGACY_ASSET_MAP: Record<string, string> = {
  '/src/assets/images/zayro_main_avatar.png': '/assets/aistudio/zayro_main_avatar_e15aed66.png',
  '/src/assets/images/zayro_creator_avatar_1795684117884.jpg':
    '/assets/aistudio/zayro_creator_avatar_1795684117884_dcae0a0b.jpg',
  '/src/assets/images/zayro_studio_banner_1795684114923.jpg':
    '/assets/aistudio/zayro_studio_banner_1795684114923_bdf02662.jpg',
  '/src/assets/images/pack_tpack_cyber_1795684115825.jpg':
    '/assets/aistudio/pack_tpack_cyber_1795684115825_8b458f3a.jpg',
  '/src/assets/images/pack_schem_fortress_1795684117300.jpg':
    '/assets/aistudio/pack_schem_fortress_1795684117300_5a50e565.jpg',
  '/src/assets/images/pack_mod_pvp_1795684117733.jpg':
    '/assets/aistudio/pack_mod_pvp_1795684117733_57718509.jpg',
  '/src/assets/images/minecraft_world_bg_1796812389576.jpg':
    '/assets/aistudio/minecraft_world_bg_1796812389576_1a4ae159.jpg',
  '/src/assets/images/minecraft_cherry_bg_1796812977055.jpg':
    '/assets/aistudio/minecraft_cherry_bg_1796812977055_95a0cf43.jpg',
  '/src/assets/images/minecraft_lush_bg_1796812977137.jpg':
    '/assets/aistudio/minecraft_lush_bg_1796812977137_7ae1333d.jpg',
  '/src/assets/images/minecraft_nether_bg_1796812976101.jpg':
    '/assets/aistudio/minecraft_nether_bg_1796812976101_0db1e171.jpg',
  '/src/assets/images/minecraft_end_bg_1796812976681.jpg':
    '/assets/aistudio/minecraft_end_bg_1796812976681_e5f0bcca.jpg',
  '/src/assets/images/minecraft_stronghold_banner_1796812389126.jpg':
    '/assets/aistudio/minecraft_stronghold_banner_1796812389126_b2d1c5bf.jpg',
};

function mapAssetUrl(url?: string): string | undefined {
  if (!url) return url;
  return LEGACY_ASSET_MAP[url] ?? url;
}

function migrateLegacyAssetsInStore(target: StudioStore): void {
  for (const u of target.users) {
    u.avatarUrl = mapAssetUrl(u.avatarUrl) || '/assets/aistudio/zayro_main_avatar_e15aed66.png';
  }
  for (const p of target.posts) {
    p.authorAvatarUrl =
      mapAssetUrl(p.authorAvatarUrl) || '/assets/aistudio/zayro_main_avatar_e15aed66.png';
    if (p.imageUrl) p.imageUrl = mapAssetUrl(p.imageUrl);
  }
  for (const m of target.messages) {
    m.avatarUrl = mapAssetUrl(m.avatarUrl) || '/assets/aistudio/zayro_main_avatar_e15aed66.png';
    if (m.imageUrl) m.imageUrl = mapAssetUrl(m.imageUrl);
  }
  for (const pk of target.packs) {
    pk.thumbnailUrl =
      mapAssetUrl(pk.thumbnailUrl) || '/assets/aistudio/pack_tpack_cyber_1795684115825_8b458f3a.jpg';
  }
  if (target.giveaway?.wheelBackgroundUrl) {
    target.giveaway.wheelBackgroundUrl = mapAssetUrl(target.giveaway.wheelBackgroundUrl);
  }
  for (const w of target.spinWheels) {
    if (w.wheelBackgroundUrl) {
      w.wheelBackgroundUrl = mapAssetUrl(w.wheelBackgroundUrl);
    }
  }
}

async function loadStoreFromRedisIfConfigured(): Promise<void> {
  if (!REDIS_URL || !REDIS_TOKEN) return;
  try {
    const res = await fetch(`${REDIS_URL}/get/${encodeURIComponent(REDIS_KEY)}`, {
      headers: { Authorization: `Bearer ${REDIS_TOKEN}` },
    });
    if (!res.ok) return;
    const data = (await res.json()) as { result?: string | null };
    if (!data.result) return;
    const parsed = JSON.parse(data.result) as Partial<StudioStore>;
    const base = createInitialStore();
    store = {
      ...base,
      ...parsed,
      users: Array.isArray(parsed.users) && parsed.users.length > 0 ? parsed.users : base.users,
      ranks: Array.isArray(parsed.ranks) && parsed.ranks.length > 0 ? parsed.ranks : base.ranks,
      chatGroups:
        Array.isArray(parsed.chatGroups) && parsed.chatGroups.length > 0
          ? parsed.chatGroups
          : base.chatGroups,
      meetingRooms:
        Array.isArray(parsed.meetingRooms) && parsed.meetingRooms.length > 0
          ? parsed.meetingRooms
          : base.meetingRooms,
      customGames: Array.isArray(parsed.customGames) ? parsed.customGames : base.customGames,
      removedGameIds: Array.isArray(parsed.removedGameIds)
        ? parsed.removedGameIds.filter((x): x is string => typeof x === 'string')
        : base.removedGameIds,
      socialItems: Array.isArray(parsed.socialItems) ? parsed.socialItems : base.socialItems,
      textureGenApplications: Array.isArray(parsed.textureGenApplications)
        ? parsed.textureGenApplications
        : base.textureGenApplications,
      savedAnimations: Array.isArray(parsed.savedAnimations)
        ? parsed.savedAnimations
        : base.savedAnimations,
    };
    if (!store.savedAnimations.some((a) => a.id === 'anim-blackout-part-2')) {
      store.savedAnimations.unshift(createBuiltinBlackoutPart2SavedAnimation());
    }
    for (const sysRank of base.ranks) {
      if (!store.ranks.some((r) => r.id === sysRank.id)) {
        store.ranks.push(sysRank);
      }
    }
    const ownerAfterRedis = store.users.find(
      (u) => u.username.toLowerCase() === 'zayrobangladeshyt'
    );
    const envAdminPass = process.env.ZAYRO_ADMIN_PASSWORD?.trim();
    if (ownerAfterRedis && !ownerAfterRedis.passwordHash && envAdminPass) {
      ownerAfterRedis.passwordHash = hashPassword(envAdminPass);
    }
    migrateLegacyAssetsInStore(store);
  } catch (err) {
    console.error('Failed to load store from Upstash Redis:', err);
  }
}

let persistInFlight = false;
let persistQueued = false;

async function flushPersistAsync(): Promise<void> {
  if (persistInFlight) {
    persistQueued = true;
    return;
  }
  persistInFlight = true;
  try {
    const payload = JSON.stringify(store);
    const tmpFile = `${STORE_FILE}.tmp`;
    await fs.promises.writeFile(tmpFile, payload, 'utf8');
    await fs.promises.rename(tmpFile, STORE_FILE);
    if (REDIS_URL && REDIS_TOKEN) {
      try {
        const res = await fetch(`${REDIS_URL}/set/${encodeURIComponent(REDIS_KEY)}`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${REDIS_TOKEN}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          console.error(`Upstash Redis save failed (${res.status}): ${res.statusText}`);
        }
      } catch (redisErr) {
        console.error('Upstash Redis save network error:', redisErr);
      }
    }
  } catch (err) {
    console.error('Failed to persist store:', err);
  } finally {
    persistInFlight = false;
    if (persistQueued) {
      persistQueued = false;
      schedulePersist();
    }
  }
}

function schedulePersist(): void {
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    void flushPersistAsync();
  }, 400);
}

loadStoreFromDisk();

const uploadTokens = new Map<string, UploadTokenRecord>();
const pruneUploadTokens = () => {
  const now = Date.now();
  for (const [k, rec] of uploadTokens.entries()) {
    if (now - rec.createdAt >= 30 * 60_000) uploadTokens.delete(k);
  }
  while (uploadTokens.size > 200) {
    const oldest = uploadTokens.keys().next().value;
    if (oldest === undefined) break;
    uploadTokens.delete(oldest);
  }
};
setInterval(pruneUploadTokens, 5 * 60_000).unref();

function normalizeStoredUser(user: StoredUser): StoredUser {
  user.followerIds = Array.isArray(user.followerIds)
    ? user.followerIds.filter((x): x is string => typeof x === 'string')
    : [];
  user.followingIds = Array.isArray(user.followingIds)
    ? user.followingIds.filter((x): x is string => typeof x === 'string')
    : [];
  user.socialLinks =
    user.socialLinks && typeof user.socialLinks === 'object' ? user.socialLinks : {};
  return user;
}

function sanitizeSocialLinks(raw: unknown): { value?: SocialLinks; error?: string } {
  if (!raw || typeof raw !== 'object') {
    return { value: {} };
  }
  const input = raw as Record<string, unknown>;
  const urlFields: Array<keyof Omit<SocialLinks, 'discord'>> = [
    'youtube',
    'twitch',
    'instagram',
    'tiktok',
    'x',
  ];
  const labels: Record<keyof SocialLinks, string> = {
    youtube: 'YouTube',
    discord: 'Discord',
    twitch: 'Twitch',
    instagram: 'Instagram',
    tiktok: 'TikTok',
    x: 'X / Twitter',
  };
  const next: SocialLinks = {};

  for (const key of urlFields) {
    const val = typeof input[key] === 'string' ? input[key].trim().slice(0, 240) : '';
    if (!val) continue;
    if (!isValidHttpUrl(val)) {
      return { error: `${labels[key]} link must start with https:// or http://` };
    }
    next[key] = val;
  }

  const discord = typeof input.discord === 'string' ? input.discord.trim().slice(0, 120) : '';
  if (discord) {
    if (/[<>]/.test(discord)) {
      return { error: 'Discord handle contains invalid characters.' };
    }
    if (discord.includes('://') && !isValidHttpUrl(discord)) {
      return { error: 'Discord invite URL must start with https:// or http://' };
    }
    next.discord = discord;
  }

  return { value: next };
}

function toPublicUser(user: StoredUser): StudioUserPublic {
  normalizeStoredUser(user);
  const { passwordHash: _ignored, ...pub } = user;
  return pub;
}

function getPermissionsForUser(user: StudioUserPublic): RankPermissions {
  if (user.isOwner || user.username.toLowerCase() === 'zayrobangladeshyt') {
    return { isAdmin: true, canApprove: true, canManageRanks: true, canModerate: true };
  }
  const perms: RankPermissions = {
    isAdmin: false,
    canApprove: false,
    canManageRanks: false,
    canModerate: false,
  };
  for (const rid of user.rankIds) {
    const rk = store.ranks.find((r) => r.id === rid);
    if (!rk) continue;
    if (rk.permissions.isAdmin) perms.isAdmin = true;
    if (rk.permissions.canApprove) perms.canApprove = true;
    if (rk.permissions.canManageRanks) perms.canManageRanks = true;
    if (rk.permissions.canModerate) perms.canModerate = true;
  }
  return perms;
}

function isValidHttpUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

function isSafeImageRef(value: string): boolean {
  if (!value) return false;
  if (value.startsWith('/src/assets/') || value.startsWith('/assets/')) return true;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value)) {
    return value.length <= 800_000;
  }
  return isValidHttpUrl(value);
}

function extractYoutubeId(input: string): string | null {
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const u = new URL(trimmed);
    const v = u.searchParams.get('v');
    if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
    const parts = u.pathname.split('/').filter(Boolean);
    for (const part of parts.reverse()) {
      if (/^[a-zA-Z0-9_-]{11}$/.test(part)) return part;
    }
  } catch {
    return null;
  }
  return null;
}

function canUserAccessChatGroup(group: ChatGroup, user: StudioUserPublic): boolean {
  if (group.type === 'official' || group.isOfficial) return true;
  if (group.type === 'dm') return group.memberIds.includes(user.id);
  if (group.memberIds.length <= 1) return true;
  return group.memberIds.includes(user.id) || group.createdBy === user.id || user.isOwner;
}

function sanitizeFileName(rawName: string): string {
  const base = path.basename(rawName || 'pack.zip').replace(/[^a-zA-Z0-9._-]/g, '_');
  return base.slice(0, 100) || 'pack.zip';
}

function defaultPackThumbnail(type: ResourcePack['type']): string {
  if (type === 'Schematic') return '/assets/aistudio/pack_schem_fortress_1795684117300_5a50e565.jpg';
  if (type === 'Mod') return '/assets/aistudio/pack_mod_pvp_1795684117733_57718509.jpg';
  return '/assets/aistudio/pack_tpack_cyber_1795684115825_8b458f3a.jpg';
}

// Pure JS CRC32 + ZIP builder (no external packages, no shell commands)
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildZipBuffer(entries: Array<{ name: string; data: Buffer }>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const crc = crc32(entry.data);
    const compressed = zlib.deflateRawSync(entry.data);
    const rawLength = entry.data.length;
    entry.data = Buffer.alloc(0);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6);
    localHeader.writeUInt16LE(8, 8); // deflate
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(rawLength, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(rawLength, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralSize = centralParts.reduce((s, b) => s + b.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, ...centralParts, eocd]);
}

const EXCLUDED_SOURCE_DIRS = new Set([
  'node_modules',
  'dist',
  'dist-server',
  'dev-dist',
  '.data',
  '.git',
  'coverage',
  '.aistudio',
]);

function collectProjectSourceFiles(dir: string, relBase = ''): Array<{ path: string; size: number }> {
  const results: Array<{ path: string; size: number }> = [];
  const items = fs.readdirSync(dir, { withFileTypes: true });
  for (const item of items) {
    if (EXCLUDED_SOURCE_DIRS.has(item.name)) continue;
    const rel = relBase ? `${relBase}/${item.name}` : item.name;
    if (rel.startsWith('public/assets/aistudio')) continue;
    if (item.name.startsWith('.env') && item.name !== '.env.example') continue;
    const full = path.join(dir, item.name);
    if (item.isDirectory()) {
      results.push(...collectProjectSourceFiles(full, rel));
    } else if (item.isFile()) {
      const stat = fs.statSync(full);
      results.push({ path: rel, size: stat.size });
    }
  }
  return results.sort((a, b) => a.path.localeCompare(b.path));
}

function resolveSafeSourcePath(relPath: string): string | null {
  if (!relPath || typeof relPath !== 'string') return null;
  if (relPath.includes('\0')) return null;
  const resolved = path.resolve(ROOT_DIR, relPath);
  if (!resolved.startsWith(ROOT_DIR + path.sep)) return null;
  const rel = path.relative(ROOT_DIR, resolved).replace(/\\/g, '/');
  if (!rel || rel.startsWith('..') || rel.startsWith('public/assets/aistudio')) return null;
  const segments = rel.split('/');
  if (segments.some((seg) => EXCLUDED_SOURCE_DIRS.has(seg))) return null;
  const baseName = path.basename(resolved);
  if (baseName.startsWith('.env') && baseName !== '.env.example') return null;
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) return null;
  return resolved;
}

interface AuthedRequest extends Request {
  authUser?: StoredUser;
  authToken?: string;
}

function extractAuth(req: Request): { token: string; user: StoredUser; usedCookie: boolean } | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    const uid = verifyToken(token);
    if (uid) {
      const user = store.users.find((u) => u.id === uid);
      if (user) return { token, user, usedCookie: false };
    }
  }
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE];
  if (cookieToken) {
    const uid = verifyToken(cookieToken);
    if (uid) {
      const user = store.users.find((u) => u.id === uid);
      if (user) return { token: cookieToken, user, usedCookie: true };
    }
  }
  return null;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const auth = extractAuth(req);
  if (!auth) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const isMutating = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase());
  if (auth.usedCookie && isMutating) {
    const xrw = req.get('X-Requested-With');
    const origin = req.get('Origin');
    const host = req.get('Host');
    let sameOrigin = false;
    if (origin && host) {
      try {
        sameOrigin = new URL(origin).host === host;
      } catch {
        sameOrigin = false;
      }
    }
    if (xrw !== 'ZayroStudio' && !sameOrigin) {
      res.status(403).json({ error: 'CSRF verification failed.' });
      return;
    }
  }
  req.authUser = auth.user;
  req.authToken = auth.token;
  next();
}

// WebSocket hub
interface WsClientMeta {
  socketId: string;
  ws: WebSocket;
  userId: string | null;
  roomId: string | null;
  broadcastStreamId: string | null;
  watchingStreamId: string | null;
}

interface ServerLiveStream {
  id: string;
  streamerId: string;
  streamerName: string;
  streamerUsername: string;
  streamerAvatarUrl: string;
  streamerSocketId: string | null;
  title: string;
  description: string;
  thumbnailUrl: string;
  sourceMode: 'screen' | 'camera';
  status: 'live' | 'ended';
  startedAt: string;
  endedAt?: string;
  comments: LiveComment[];
  viewers: Set<string>;
  removeTimer?: NodeJS.Timeout;
}

const wsClients = new Map<string, WsClientMeta>();
const meetingRoomsState = new Map<string, Map<string, MeetingParticipant>>();
const liveStreamsMap = new Map<string, ServerLiveStream>();
const codmManager = new CodmRoomManager(
  (ws, event, payload) => sendWs(ws, event, payload),
  (sid) => wsClients.get(sid)?.ws
);

function toPublicLiveStream(stream: ServerLiveStream): LiveStreamItem {
  return {
    id: stream.id,
    streamerId: stream.streamerId,
    streamerName: stream.streamerName,
    streamerUsername: stream.streamerUsername,
    streamerAvatarUrl: stream.streamerAvatarUrl,
    streamerSocketId: stream.streamerSocketId,
    title: stream.title,
    description: stream.description,
    thumbnailUrl: stream.thumbnailUrl,
    sourceMode: stream.sourceMode,
    status: stream.status,
    viewerCount: stream.viewers.size,
    startedAt: stream.startedAt,
    endedAt: stream.endedAt,
    comments: stream.comments,
  };
}

function getPublicLiveStreams(): LiveStreamItem[] {
  return Array.from(liveStreamsMap.values())
    .map(toPublicLiveStream)
    .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());
}

function endLiveStreamWithRemoval(stream: ServerLiveStream): void {
  if (stream.status === 'ended') return;
  stream.status = 'ended';
  stream.endedAt = new Date().toISOString();
  const pub = toPublicLiveStream(stream);
  broadcastAll('live:ended', pub);
  if (stream.removeTimer) clearTimeout(stream.removeTimer);
  stream.removeTimer = setTimeout(() => {
    liveStreamsMap.delete(stream.id);
    broadcastAll('live:removed', stream.id);
  }, 5000);
}

function sendWs(ws: WebSocket, event: string, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ event, payload }));
  }
}

function broadcastAll(event: string, payload: unknown, filter?: (meta: WsClientMeta) => boolean): void {
  for (const meta of wsClients.values()) {
    if (!meta.userId) continue;
    if (filter && !filter(meta)) continue;
    sendWs(meta.ws, event, payload);
  }
}

function getMeetingSnapshot(): Record<string, MeetingParticipant[]> {
  const out: Record<string, MeetingParticipant[]> = {};
  for (const [roomId, peers] of meetingRoomsState.entries()) {
    if (peers.size > 0) {
      out[roomId] = Array.from(peers.values());
    }
  }
  return out;
}

function broadcastPresenceCount(): void {
  const onlineUsers = new Set<string>();
  for (const meta of wsClients.values()) {
    if (meta.userId) onlineUsers.add(meta.userId);
  }
  broadcastAll('presence:count', Math.max(1, onlineUsers.size));
}

function filterNotificationsForUser(user: StudioUserPublic): StudioNotification[] {
  const perms = getPermissionsForUser(user);
  const canApprove = user.isOwner || perms.isAdmin || perms.canApprove;
  return store.notifications.filter((n) => {
    if (n.type === 'approval_request') return canApprove;
    if (Array.isArray(n.recipientUserIds) && n.recipientUserIds.length > 0) {
      return n.recipientUserIds.includes(user.id);
    }
    if (n.type === 'chat_message' && n.roomId) {
      const grp = store.chatGroups.find((g) => g.id === n.roomId);
      return grp ? canUserAccessChatGroup(grp, user) : false;
    }
    return true;
  });
}

async function startServer(): Promise<void> {
  await loadStoreFromRedisIfConfigured();

  const app = express();
  app.set('trust proxy', 1);
  app.use((_req, res, next) => {
    res.setHeader('Permissions-Policy', 'camera=*, microphone=*, display-capture=*');
    next();
  });

  // Raw binary pack upload route MUST precede express.json()
  app.post('/api/packs/upload-file', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    if (!user.isOwner && user.username.toLowerCase() !== 'zayrobangladeshyt') {
      res.status(403).json({ error: 'Only the Zayro Studio owner can upload resources.' });
      return;
    }
    const rawHeaderName = String(req.headers['x-file-name'] || 'pack.zip');
    let decodedName = rawHeaderName;
    try {
      decodedName = decodeURIComponent(rawHeaderName);
    } catch {
      decodedName = rawHeaderName;
    }
    const safeName = sanitizeFileName(decodedName);
    const uploadToken = crypto.randomUUID();
    const targetPath = path.resolve(UPLOADS_DIR, `${uploadToken}-${safeName}`);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload file path.' });
      return;
    }

    const writeStream = fs.createWriteStream(targetPath);
    let totalBytes = 0;
    let aborted = false;

    const cleanupFailure = (status: number, message: string) => {
      if (aborted) return;
      aborted = true;
      writeStream.destroy();
      fs.rm(targetPath, { force: true }, () => {});
      if (!res.headersSent) {
        res.status(status).json({ error: message });
      }
    };

    req.on('data', (chunk: Buffer) => {
      if (aborted) return;
      totalBytes += chunk.length;
      if (totalBytes > MAX_PACK_BYTES) {
        cleanupFailure(413, 'Pack file must be 200 MB or smaller.');
        req.destroy();
        return;
      }
      if (!writeStream.write(chunk)) {
        req.pause();
        writeStream.once('drain', () => req.resume());
      }
    });

    req.on('end', () => {
      if (aborted) return;
      writeStream.end(() => {
        if (totalBytes === 0) {
          fs.rm(targetPath, { force: true }, () => {});
          res.status(400).json({ error: 'Uploaded file is empty.' });
          return;
        }
        uploadTokens.set(uploadToken, {
          token: uploadToken,
          fileName: safeName,
          fileSize: totalBytes,
          storedPath: targetPath,
          uploaderId: user.id,
          createdAt: Date.now(),
        });
        res.json({ uploadToken, fileName: safeName, fileSize: totalBytes });
      });
    });

    req.on('error', () => cleanupFailure(500, 'Upload interrupted.'));
    writeStream.on('error', () => cleanupFailure(500, 'Could not write uploaded file.'));
  });

  // Raw binary gameplay video clip upload route MUST precede express.json()
  app.post('/api/posts/upload-video', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    if (!user.isOwner && user.username.toLowerCase() !== 'zayrobangladeshyt') {
      res.status(403).json({ error: 'Only the Zayro Studio owner can upload announcement clips.' });
      return;
    }
    const rawHeaderName = String(req.headers['x-file-name'] || 'gameplay-clip.webm');
    let decodedName = rawHeaderName;
    try {
      decodedName = decodeURIComponent(rawHeaderName);
    } catch {
      decodedName = rawHeaderName;
    }
    const safeName = sanitizeFileName(decodedName);
    const lower = safeName.toLowerCase();
    const ext = lower.endsWith('.mp4')
      ? '.mp4'
      : lower.endsWith('.mov')
        ? '.mov'
        : lower.endsWith('.mkv')
          ? '.mkv'
          : '.webm';

    const uploadToken = crypto.randomUUID();
    const diskFileName = `clip-${uploadToken}${ext}`;
    const targetPath = path.resolve(UPLOADS_DIR, diskFileName);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid clip file path.' });
      return;
    }

    const writeStream = fs.createWriteStream(targetPath);
    let totalBytes = 0;
    let aborted = false;

    const cleanupFailure = (status: number, message: string) => {
      if (aborted) return;
      aborted = true;
      writeStream.destroy();
      fs.rm(targetPath, { force: true }, () => {});
      if (!res.headersSent) {
        res.status(status).json({ error: message });
      }
    };

    req.on('data', (chunk: Buffer) => {
      if (aborted) return;
      totalBytes += chunk.length;
      if (totalBytes > MAX_CLIP_BYTES) {
        cleanupFailure(413, 'Video clip must be 60 MB or smaller.');
        req.destroy();
        return;
      }
      if (!writeStream.write(chunk)) {
        req.pause();
        writeStream.once('drain', () => req.resume());
      }
    });

    req.on('end', () => {
      if (aborted) return;
      writeStream.end(() => {
        if (totalBytes === 0) {
          fs.rm(targetPath, { force: true }, () => {});
          res.status(400).json({ error: 'Recorded clip is empty.' });
          return;
        }
        uploadTokens.set(uploadToken, {
          token: uploadToken,
          fileName: safeName,
          fileSize: totalBytes,
          storedPath: targetPath,
          uploaderId: user.id,
          createdAt: Date.now(),
        });
        res.json({ uploadToken, fileName: safeName, fileSize: totalBytes });
      });
    });

    req.on('error', () => cleanupFailure(500, 'Clip upload interrupted.'));
    writeStream.on('error', () => cleanupFailure(500, 'Could not save gameplay clip.'));
  });

  app.use(express.json({ limit: '4mb' }));

  // Serve src/assets/images in dev & prod so SafeImage paths work reliably
  const devSrcAssetsDir = path.resolve(ROOT_DIR, 'src/assets');
  const distSrcAssetsDir = path.resolve(ROOT_DIR, 'dist/src/assets');
  if (fs.existsSync(devSrcAssetsDir)) {
    app.use('/src/assets', express.static(devSrcAssetsDir));
  } else if (fs.existsSync(distSrcAssetsDir)) {
    app.use('/src/assets', express.static(distSrcAssetsDir));
  }

  // Health Check
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'Zayro Studio',
      persistence: REDIS_URL && REDIS_TOKEN ? 'upstash-redis+disk' : 'disk',
      uptimeSec: Math.round(process.uptime()),
    });
  });

  // Full Identical Windows Desktop App Package (bundles the real compiled dist/ build)
  app.get('/api/download-windows-app', async (req, res) => {
    try {
      const distDir = path.resolve(ROOT_DIR, 'dist');
      const queryOrigin = typeof req.query.origin === 'string' ? req.query.origin : '';
      const proto = req.get('x-forwarded-proto') || req.protocol || 'https';
      const host = req.get('host') || '';
      const fallbackOrigin = host ? `${proto}://${host}` : '';
      const targetOrigin = queryOrigin || fallbackOrigin;

      const zipBuf = await buildFullWindowsAppZip(distDir, targetOrigin);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="ZayroStudio_Windows_App_Package.zip"'
      );
      res.setHeader('Content-Length', String(zipBuf.length));
      res.setHeader('Cache-Control', 'no-store');
      res.end(zipBuf);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to build Windows package.';
      res.status(503).json({ error: msg });
    }
  });

  // Real Bloxd.io Player Skin & Cosmetics Resolver
  interface BloxdCosmeticsTable {
    tile: number;
    columns: number;
    layers: string[];
    defaults: Record<string, string>;
    cosmetics: Record<string, Record<string, { a?: number; p?: Record<string, string>; m?: unknown[] }>>;
  }

  let cachedBloxdCosmetics: BloxdCosmeticsTable | null = null;
  function getBloxdCosmeticsTable(): BloxdCosmeticsTable | null {
    if (cachedBloxdCosmetics) return cachedBloxdCosmetics;
    try {
      const filePath = path.resolve(ROOT_DIR, 'data', 'bloxd-cosmetics.json');
      if (fs.existsSync(filePath)) {
        cachedBloxdCosmetics = JSON.parse(fs.readFileSync(filePath, 'utf8')) as BloxdCosmeticsTable;
      }
    } catch (err) {
      console.error('Failed to read bloxd-cosmetics.json:', err);
    }
    return cachedBloxdCosmetics;
  }

  function extractBloxdPlayerName(rawInput: string): string | null {
    const trimmed = String(rawInput || '').trim();
    if (!trimmed) return null;

    let candidate = trimmed;
    const urlMatch = trimmed.match(/^(?:https?:\/\/)?(?:www\.)?bloxd\.io\/player\/(?:[0-9]+\/)?([^/?#\s]+)/i);
    if (urlMatch && urlMatch[1]) {
      try {
        candidate = decodeURIComponent(urlMatch[1]);
      } catch {
        candidate = urlMatch[1];
      }
    } else if (/^https?:\/\//i.test(trimmed) || trimmed.includes('/')) {
      const lastSeg = trimmed.split('?')[0].split('#')[0].split('/').filter(Boolean).pop() || '';
      try {
        candidate = decodeURIComponent(lastSeg);
      } catch {
        candidate = lastSeg;
      }
    }

    candidate = candidate.replace(/^@+/, '').trim();
    if (!candidate || candidate.length > 36) return null;
    if (!/^[a-zA-Z0-9 _.-]+$/.test(candidate)) return null;
    return candidate;
  }

  const MAX_BLOXD_LOOK_CACHE = 60;
  const MAX_BLOXD_ATTACH_MODEL_CACHE = 24;
  const MAX_BLOXD_ATTACH_TEX_CACHE = 36;
  const MAX_BLOXD_ATTACH_TEX_BYTES = 5 * 1024 * 1024;
  const bloxdLookCache = new Map<string, { ts: number; payload: Record<string, unknown> }>();

  function setBoundedMap<K, V>(map: Map<K, V>, key: K, val: V, maxSize: number): void {
    if (map.has(key)) map.delete(key);
    while (map.size >= maxSize) {
      const oldest = map.keys().next().value;
      if (oldest === undefined) break;
      map.delete(oldest);
    }
    map.set(key, val);
  }

  interface BloxdAttachMeshEntry {
    bone: string;
    parts: Array<{ positions: number[]; uvs: number[]; indices: number[] }>;
  }
  const bloxdAttachModelCache = new Map<string, Record<string, BloxdAttachMeshEntry>>();
  const bloxdAttachTexCache = new Map<string, Buffer>();
  let bloxdAttachTexTotalBytes = 0;

  function setBoundedTexCache(key: string, buf: Buffer): void {
    const existing = bloxdAttachTexCache.get(key);
    if (existing) {
      bloxdAttachTexTotalBytes -= existing.length;
      bloxdAttachTexCache.delete(key);
    }
    if (buf.length > 1024 * 1024) return;
    while (
      bloxdAttachTexCache.size >= MAX_BLOXD_ATTACH_TEX_CACHE ||
      bloxdAttachTexTotalBytes + buf.length > MAX_BLOXD_ATTACH_TEX_BYTES
    ) {
      const oldest = bloxdAttachTexCache.keys().next().value;
      if (oldest === undefined) break;
      const oldBuf = bloxdAttachTexCache.get(oldest);
      if (oldBuf) bloxdAttachTexTotalBytes -= oldBuf.length;
      bloxdAttachTexCache.delete(oldest);
    }
    bloxdAttachTexCache.set(key, buf);
    bloxdAttachTexTotalBytes += buf.length;
  }
  let attachChunkMap: Record<string, string> = {
    astro_set_1_attachable: 'astro_set_1_attachable-BCVEgjYy.js',
    astro_set_2_attachable: 'astro_set_2_attachable-ClsjwAq4.js',
    astro_set_3_attachable: 'astro_set_3_attachable-CMX2d63g.js',
    astro_set_4_attachable: 'astro_set_4_attachable-DxxCW031.js',
    beaver_lumberjack: 'beaver_lumberjack-B-MnEf0h.js',
    bee_set_1_attachable: 'bee_set_1_attachable-C2mwMmt7.js',
    bee_set_2_attachable: 'bee_set_2_attachable-BEgDzAzD.js',
    bee_set_3_attachable: 'bee_set_3_attachable-DWSJYOvv.js',
    bee_set_4_attachable: 'bee_set_4_attachable-kDQ_WdpE.js',
    chef_attachables: 'chef_attachables-CRUaFyOi.js',
    christmas_elf_attachable: 'christmas_elf_attachable-RUdxIsxj.js',
    christmas_snowman_attachable: 'christmas_snowman_attachable-DuinXpyt.js',
    dwarf_red_hair: 'dwarf_red_hair-sk_NZ90v.js',
    farmer_gill_attachable: 'farmer_gill_attachable-BOmDVfN_.js',
    farmer_head: 'farmer_head-DUQ8gD4O.js',
    furry_bear_attachables: 'furry_bear_attachables-DUUl0IuF.js',
    furry_kitsune_attachables: 'furry_kitsune_attachables-ZFhkWeue.js',
    furry_kitsune_tail_single: 'furry_kitsune_tail_single-CD5HOJLQ.js',
    furry_kitsune_tails: 'furry_kitsune_tails-CbAH2kZx.js',
    furry_shark_attachables: 'furry_shark_attachables-3zNIW-yR.js',
    furry_shark_tail: 'furry_shark_tail-GOFCMSWI.js',
    furry_wolfKnight_attachables: 'furry_wolfKnight_attachables-DlexzEPj.js',
    furry_wolfKnight_tail: 'furry_wolfKnight_tail-CLDJgRyA.js',
    general_attachable: 'general_attachable-B38Zkbxt.js',
    highSociety_set_1_attachable: 'highSociety_set_1_attachable-BhHGW_-X.js',
    highSociety_set_2_attachable: 'highSociety_set_2_attachable-XdLXmv9U.js',
    highSociety_set_3_attachable: 'highSociety_set_3_attachable-BUXJVKdz.js',
    highSociety_set_4_attachable: 'highSociety_set_4_attachable-wG9T_v62.js',
    ice_wings_attachable: 'ice_wings_attachable-NslsKcNu.js',
    medieval_set_1_attachable: 'medieval_set_1_attachable-CnkBPMNP.js',
    medieval_set_2_attachable: 'medieval_set_2_attachable-BmLmYDGz.js',
    medieval_set_3_attachable: 'medieval_set_3_attachable-CLnfMgtF.js',
    medieval_set_4_attachable: 'medieval_set_4_attachable-D2HyrLwU.js',
    minotaur: 'minotaur-Dy1EuG2T.js',
    monster_hunter_lorenzo_attachable: 'monster_hunter_lorenzo_attachable-BMKPy9OI.js',
    npc_pig_head: 'npc_pig_head-CngznHh_.js',
    painter_spencer_attachable: 'painter_spencer_attachable-cqRFLjkP.js',
    pig_napoleon: 'pig_napoleon-D7Sylz0Y.js',
    pig_worker_attachable: 'pig_worker_attachable-CkjxsPfa.js',
    piggy_banker_head: 'piggy_banker_head-CW7Pcqni.js',
    portal_mage_hat: 'portal_mage_hat-z7yI3O0H.js',
    rabbit_aristocrat_attachable: 'rabbit_aristocrat_attachable-DedAxswK.js',
    skis_attachable: 'skis_attachable-DGylar0f.js',
    spring_set_1_attachable: 'spring_set_1_attachable-B1iBtjsQ.js',
    spring_set_2_attachable: 'spring_set_2_attachable-BZ0cJYrk.js',
    spring_set_3_attachable: 'spring_set_3_attachable-Ba6D5SXC.js',
    spring_set_4_attachable: 'spring_set_4_attachable-C02eyqIn.js',
    tentacle_guy_attachable: 'tentacle_guy_attachable-B0EuVIki.js',
    tentacle_guy_fisherman_attachable: 'tentacle_guy_fisherman_attachable-rLwNDFYB.js',
    trader_cowl_black: 'trader_cowl_black-UE13n9B9.js',
    trader_cowl_blue: 'trader_cowl_blue-UE13n9B9.js',
    ugly_sweater_attachable: 'ugly_sweater_attachable-D7vE9Wzb.js',
    wolf_in_suit_attachable: 'wolf_in_suit_attachable-DQf2tw2Z.js',
    wolf_security: 'wolf_security-Ccg1mdp4.js',
    y2k_set_1_attachable: 'y2k_set_1_attachable-D3JQLrsh.js',
    y2k_set_2_attachable: 'y2k_set_2_attachable-B0xOWeX1.js',
    y2k_set_3_attachable: 'y2k_set_3_attachable-stDOO8yo.js',
    y2k_set_4_attachable: 'y2k_set_4_attachable-B_OJYZ0H.js',
  };

  async function refreshAttachableChunkMap(): Promise<void> {
    try {
      const page = await fetch('https://bloxdhub.com/bloxd-skin', {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        },
      }).then((r) => (r.ok ? r.text() : ''));
      const skinScript = page.match(/bloxd-skin-[A-Za-z0-9_-]+\.js/)?.[0];
      if (!skinScript) return;
      const skinJs = await fetch(`https://bloxdhub.com/build/assets/${skinScript}`).then((r) =>
        r.ok ? r.text() : ''
      );
      const wardrobeScript = skinJs.match(/wardrobe-[A-Za-z0-9_-]+\.js/)?.[0];
      if (!wardrobeScript) return;
      const wardrobeJs = await fetch(`https://bloxdhub.com/build/assets/${wardrobeScript}`).then((r) =>
        r.ok ? r.text() : ''
      );
      const matches = [
        ...wardrobeJs.matchAll(
          /"\.\.\/\.\.\/data\/bloxd-pfp-models\/([^"]+)\.json":\(\)=>a\(\(\)=>import\("\.\/([^"]+)"\)/g
        ),
      ];
      if (matches.length > 0) {
        const nextMap: Record<string, string> = {};
        for (const m of matches) nextMap[m[1]] = m[2];
        attachChunkMap = nextMap;
      }
    } catch {
      // keep existing fallback map
    }
  }

  function parseAttachableModule(jsSource: string): Record<string, BloxdAttachMeshEntry> | null {
    if (/\b(?:import|require|process|globalThis|fetch|Function|eval)\b/.test(jsSource)) {
      return null;
    }
    const exportMatch = jsSource.match(/export\s*\{\s*([a-zA-Z0-9_$]+)\s+as\s+default\s*\}\s*;?\s*$/);
    if (!exportMatch) return null;
    const body = jsSource.slice(0, exportMatch.index);
    const wrapped = `(function(){ ${body}; return ${exportMatch[1]}; })()`;
    const parsed = vm.runInNewContext(wrapped, Object.create(null), { timeout: 250 });
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed as Record<string, BloxdAttachMeshEntry>;
  }

  async function loadBloxdAttachableModel(
    modelName: string
  ): Promise<Record<string, BloxdAttachMeshEntry> | null> {
    if (bloxdAttachModelCache.has(modelName)) {
      return bloxdAttachModelCache.get(modelName)!;
    }
    let chunkFile = attachChunkMap[modelName];
    if (!chunkFile) {
      await refreshAttachableChunkMap();
      chunkFile = attachChunkMap[modelName];
    }
    if (!chunkFile) return null;

    let resp = await fetch(`https://bloxdhub.com/build/assets/${chunkFile}`, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      },
    }).catch(() => null);

    if (!resp || !resp.ok) {
      await refreshAttachableChunkMap();
      chunkFile = attachChunkMap[modelName];
      if (!chunkFile) return null;
      resp = await fetch(`https://bloxdhub.com/build/assets/${chunkFile}`, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        },
      }).catch(() => null);
    }
    if (!resp || !resp.ok) return null;

    const jsText = await resp.text();
    const parsed = parseAttachableModule(jsText);
    if (!parsed) return null;
    setBoundedMap(bloxdAttachModelCache, modelName, parsed, MAX_BLOXD_ATTACH_MODEL_CACHE);
    return parsed;
  }

  app.get('/api/bloxd/attachable-tex/:filename', async (req: Request, res: Response) => {
    const rawName = String(req.params.filename || '').replace(/\.png$/i, '');
    if (!/^[a-zA-Z0-9_-]+$/.test(rawName)) {
      res.status(400).send('Invalid texture name');
      return;
    }
    const cachedBuf = bloxdAttachTexCache.get(rawName);
    if (cachedBuf) {
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(cachedBuf);
      return;
    }
    try {
      const resp = await fetch(
        `https://bloxdhub.com/images/bloxd-pfp/attachables/${encodeURIComponent(rawName)}.png`,
        {
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          },
        }
      );
      if (!resp.ok) {
        res.status(404).send('Attachable texture not found');
        return;
      }
      const buf = Buffer.from(await resp.arrayBuffer());
      setBoundedTexCache(rawName, buf);
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(buf);
    } catch {
      res.status(502).send('Failed to load attachable texture');
    }
  });

  app.get('/api/bloxd/player', async (req: Request, res: Response) => {
    const raw = String(req.query.input || req.query.player || '').trim();
    const playerName = extractBloxdPlayerName(raw);
    if (!playerName) {
      res.status(400).json({
        error: 'Enter a valid Bloxd player name or link like bloxd.io/player/PlayerName.',
      });
      return;
    }

    const cacheKey = playerName.toLowerCase();
    const cached = bloxdLookCache.get(cacheKey);
    if (cached) {
      if (Date.now() - cached.ts < 10 * 60_000) {
        res.json(cached.payload);
        return;
      }
      bloxdLookCache.delete(cacheKey);
    }

    try {
      const fetchLookWithRetry = async () => {
        let lastErr: unknown;
        let lastResp: globalThis.Response | null = null;
        for (let attempt = 0; attempt < 2; attempt++) {
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), 9000);
          try {
            const resp = await fetch(
              `https://bloxdhub.com/api/bloxd-pfp/look?player=${encodeURIComponent(playerName)}`,
              {
                headers: {
                  'User-Agent':
                    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
                  Accept: 'application/json',
                },
                signal: ctrl.signal,
              }
            );
            clearTimeout(timer);
            lastResp = resp;
            if (resp.ok || (resp.status >= 400 && resp.status < 500 && resp.status !== 429)) {
              return resp;
            }
          } catch (err) {
            clearTimeout(timer);
            lastErr = err;
          }
          if (attempt === 0) {
            await new Promise((r) => setTimeout(r, 350));
          }
        }
        if (lastResp) return lastResp;
        throw lastErr;
      };

      const profileCtrl = new AbortController();
      const profileTimer = setTimeout(() => profileCtrl.abort(), 3200);

      const [lookResp, profileResp] = await Promise.all([
        fetchLookWithRetry(),
        fetch(`https://bloxd.io/player/${encodeURIComponent(playerName)}`, {
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          },
          signal: profileCtrl.signal,
        })
          .then(async (r) => (r.ok ? r.text().catch(() => '') : ''))
          .catch(() => '')
          .finally(() => clearTimeout(profileTimer)),
      ]);

      const lookJson = (await lookResp.json().catch(() => ({}))) as {
        data?: {
          name?: string;
          cosmetics?: Record<string, string>;
          ranks?: string[];
        };
        message?: string;
      };

      if (!lookResp.ok || !lookJson?.data?.name || !lookJson?.data?.cosmetics) {
        if (lookResp.status >= 500 || lookResp.status === 429) {
          res.status(502).json({
            error: `Bloxd skin lookup service is temporarily busy. Please click Retry in a moment.`,
          });
          return;
        }
        res.status(404).json({
          error:
            lookJson?.message ||
            `No Bloxd.io player found for "${playerName}". Check the link or spelling.`,
        });
        return;
      }

      const canonicalName = lookJson.data.name;
      let bloxdProfileUrl = `https://bloxd.io/player/${encodeURIComponent(canonicalName)}`;
      if (profileResp) {
        const ogMatch = profileResp.match(
          /property="og:url"\s+content="(https:\/\/bloxd\.io\/player\/[^"]+)"/i
        );
        if (ogMatch && ogMatch[1]) {
          bloxdProfileUrl = ogMatch[1];
        }
      }

      const cosTable = getBloxdCosmeticsTable();
      const rawCosmetics = lookJson.data.cosmetics;
      const tiles: number[] = [];
      let attachHint: { hatColor?: string; backType?: string } = {};
      const attachSpecs: Array<[string, string, string, number[]?]> = [];

      if (cosTable) {
        const headEntry = cosTable.cosmetics.head?.[rawCosmetics.head];
        const merged: Record<string, string> = {
          ...(headEntry?.p ?? {}),
          ...rawCosmetics,
        };
        const resolved: Record<string, { a?: number; m?: Array<[string, string, string, number[]?]> }> =
          {};
        for (const cat of Object.keys(cosTable.cosmetics)) {
          const val = merged[cat];
          const entry = val !== undefined ? cosTable.cosmetics[cat]?.[val] : undefined;
          resolved[cat] =
            (entry as { a?: number; m?: Array<[string, string, string, number[]?]> } | undefined) ??
            (cosTable.cosmetics[cat]?.[cosTable.defaults[cat]] as {
              a?: number;
              m?: Array<[string, string, string, number[]?]>;
            }) ??
            {};
        }
        for (const layer of [...cosTable.layers].reverse()) {
          const entry = resolved[layer];
          const noneEntry = cosTable.cosmetics[layer]?.[`${layer}_none`];
          const tileIdx = entry?.a ?? noneEntry?.a;
          if (typeof tileIdx === 'number' && Number.isInteger(tileIdx)) {
            tiles.push(tileIdx);
          }
        }
        for (const cat of Object.keys(cosTable.cosmetics)) {
          const mList = resolved[cat]?.m;
          if (Array.isArray(mList)) {
            for (const mItem of mList) {
              if (Array.isArray(mItem) && typeof mItem[0] === 'string' && typeof mItem[1] === 'string') {
                attachSpecs.push(mItem);
              }
            }
          }
        }
        const hatM = resolved.hat?.m;
        if (Array.isArray(hatM) && Array.isArray(hatM[0]) && Array.isArray(hatM[0][3])) {
          const [r, g, b] = hatM[0][3] as number[];
          attachHint.hatColor = `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
        }
        if (rawCosmetics.back && rawCosmetics.back !== 'back_none') {
          attachHint.backType = rawCosmetics.back;
        }
      }

      const uniqueModels = [...new Set(attachSpecs.map((s) => s[0]))];
      await Promise.all(uniqueModels.map((mn) => loadBloxdAttachableModel(mn).catch(() => null)));

      const attachParts = attachSpecs
        .map(([modelName, meshKey, textureName, tint]) => {
          const modelDict = bloxdAttachModelCache.get(modelName);
          const meshDef = modelDict?.[meshKey];
          if (!meshDef || !Array.isArray(meshDef.parts)) return null;
          return {
            bone: meshDef.bone,
            textureName,
            textureUrl: `/api/bloxd/attachable-tex/${encodeURIComponent(textureName)}.png`,
            tint: Array.isArray(tint) && tint.length >= 3 ? tint.slice(0, 3) : undefined,
            parts: meshDef.parts,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      const cosmeticLabels: Record<string, string> = {};
      if (cosTable) {
        const headEntry = cosTable.cosmetics.head?.[rawCosmetics.head];
        const mergedForLabels: Record<string, string> = {
          ...cosTable.defaults,
          ...(headEntry?.p ?? {}),
          ...rawCosmetics,
        };
        for (const cat of Object.keys(cosTable.cosmetics)) {
          const val = mergedForLabels[cat] ?? cosTable.defaults[cat];
          const entry = cosTable.cosmetics[cat]?.[val] as
            | { a?: number; m?: Array<[string, string, string, number[]?]> }
            | undefined;
          cosmeticLabels[cat] = formatBloxdCosmeticLabel(cat, val, entry);
        }
      }

      const payload = {
        name: canonicalName,
        profileUrl: bloxdProfileUrl,
        cosmetics: rawCosmetics,
        cosmeticLabels,
        ranks: Array.isArray(lookJson.data.ranks) ? lookJson.data.ranks : [],
        tiles,
        tileSize: cosTable?.tile ?? 64,
        columns: cosTable?.columns ?? 32,
        atlasUrl: '/assets/bloxd-player-atlas.png',
        attachHint,
        attachParts,
      };
      const nowTs = Date.now();
      for (const [k, v] of bloxdLookCache.entries()) {
        if (nowTs - v.ts >= 10 * 60_000) bloxdLookCache.delete(k);
      }
      setBoundedMap(bloxdLookCache, cacheKey, { ts: nowTs, payload }, MAX_BLOXD_LOOK_CACHE);
      res.json(payload);
    } catch (err) {
      console.error('Bloxd player lookup failed:', err);
      res.status(502).json({
        error: 'Could not reach Bloxd.io player service right now. Please try again.',
      });
    }
  });

  function formatBloxdCosmeticLabel(category: string, id: string, entry?: { a?: number; m?: Array<[string, string, string, number[]?]> }): string {
    if (!id || id === `${category}_none`) return 'None';
    const meshModel = entry?.m?.[0]?.[0];
    const texModel = entry?.m?.[0]?.[2];
    const rawModel = texModel || meshModel;
    if (rawModel && typeof rawModel === 'string') {
      const cleaned = rawModel
        .replace(/_attachable$/i, '')
        .replace(/_/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());
      const suffixMatch = id.match(/(\d+(?:_\d+)*)$/);
      if (suffixMatch) {
        return `${cleaned} (${suffixMatch[1].replace(/_/g, '-')})`;
      }
      return cleaned;
    }
    const stripped = id.startsWith(`${category}_`) ? id.slice(category.length + 1) : id;
    const catName = category.charAt(0).toUpperCase() + category.slice(1);
    if (/^\d+(_\d+)*$/.test(stripped)) {
      return `${catName} ${stripped.replace(/_/g, '-')}`;
    }
    return stripped
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }

  async function resolveBloxdCosmeticsPayload(rawCosmetics: Record<string, string>) {
    const cosTable = getBloxdCosmeticsTable();
    const tiles: number[] = [];
    const attachHint: { hatColor?: string; backType?: string } = {};
    const attachSpecs: Array<[string, string, string, number[]?]> = [];
    const normalizedCosmetics: Record<string, string> = {};
    const labels: Record<string, string> = {};

    if (cosTable) {
      const requestedHead = rawCosmetics.head;
      const headEntry = requestedHead ? cosTable.cosmetics.head?.[requestedHead] : undefined;
      const merged: Record<string, string> = {
        ...cosTable.defaults,
        ...(headEntry?.p ?? {}),
        ...rawCosmetics,
      };
      const resolved: Record<string, { a?: number; m?: Array<[string, string, string, number[]?]> }> = {};
      for (const cat of Object.keys(cosTable.cosmetics)) {
        const requestedId = merged[cat];
        const validId =
          requestedId !== undefined && cosTable.cosmetics[cat]?.[requestedId] !== undefined
            ? requestedId
            : cosTable.defaults[cat];
        normalizedCosmetics[cat] = validId;
        const entry = cosTable.cosmetics[cat]?.[validId] as
          | { a?: number; m?: Array<[string, string, string, number[]?]> }
          | undefined;
        resolved[cat] = entry ?? {};
        labels[cat] = formatBloxdCosmeticLabel(cat, validId, entry);
      }

      for (const layer of [...cosTable.layers].reverse()) {
        const entry = resolved[layer];
        const noneEntry = cosTable.cosmetics[layer]?.[`${layer}_none`];
        const tileIdx = entry?.a ?? noneEntry?.a;
        if (typeof tileIdx === 'number' && Number.isInteger(tileIdx)) {
          tiles.push(tileIdx);
        }
      }

      for (const cat of Object.keys(cosTable.cosmetics)) {
        const mList = resolved[cat]?.m;
        if (Array.isArray(mList)) {
          for (const mItem of mList) {
            if (Array.isArray(mItem) && typeof mItem[0] === 'string' && typeof mItem[1] === 'string') {
              attachSpecs.push(mItem);
            }
          }
        }
      }

      const hatM = resolved.hat?.m;
      if (Array.isArray(hatM) && Array.isArray(hatM[0]) && Array.isArray(hatM[0][3])) {
        const [r, g, b] = hatM[0][3] as number[];
        attachHint.hatColor = `#${[r, g, b]
          .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
          .join('')}`;
      }
      if (normalizedCosmetics.back && normalizedCosmetics.back !== 'back_none') {
        attachHint.backType = normalizedCosmetics.back;
      }
    }

    const uniqueModels = [...new Set(attachSpecs.map((s) => s[0]))];
    await Promise.all(uniqueModels.map((mn) => loadBloxdAttachableModel(mn).catch(() => null)));

    const attachParts = attachSpecs
      .map(([modelName, meshKey, textureName, tint]) => {
        const modelDict = bloxdAttachModelCache.get(modelName);
        const meshDef = modelDict?.[meshKey];
        if (!meshDef || !Array.isArray(meshDef.parts)) return null;
        return {
          bone: meshDef.bone,
          textureName,
          textureUrl: `/api/bloxd/attachable-tex/${encodeURIComponent(textureName)}.png`,
          tint: Array.isArray(tint) && tint.length >= 3 ? tint.slice(0, 3) : undefined,
          parts: meshDef.parts,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    return {
      cosmetics: normalizedCosmetics,
      labels,
      tiles,
      tileSize: cosTable?.tile ?? 64,
      columns: cosTable?.columns ?? 32,
      atlasUrl: '/assets/bloxd-player-atlas.png',
      attachHint,
      attachParts,
    };
  }

  let cachedCosmeticsCatalogPayload: Record<string, unknown> | null = null;
  app.get('/api/bloxd/cosmetics', (_req: Request, res: Response) => {
    const cosTable = getBloxdCosmeticsTable();
    if (!cosTable) {
      res.status(503).json({ error: 'Bloxd cosmetics catalog is unavailable.' });
      return;
    }
    if (!cachedCosmeticsCatalogPayload) {
      const categories = Object.keys(cosTable.cosmetics);
      const items: Record<
        string,
        Array<{ id: string; label: string; a?: number; hasMesh?: boolean; tintHex?: string; preset?: Record<string, string> }>
      > = {};
      let total = 0;
      for (const cat of categories) {
        const catMap = cosTable.cosmetics[cat] || {};
        items[cat] = Object.entries(catMap).map(([id, rawEntry]) => {
          const entry = rawEntry as {
            a?: number;
            m?: Array<[string, string, string, number[]?]>;
            p?: Record<string, string>;
          };
          total += 1;
          let tintHex: string | undefined;
          const tint = entry?.m?.[0]?.[3];
          if (Array.isArray(tint) && tint.length >= 3) {
            tintHex = `#${tint
              .slice(0, 3)
              .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
              .join('')}`;
          }
          return {
            id,
            label: formatBloxdCosmeticLabel(cat, id, entry),
            ...(typeof entry?.a === 'number' ? { a: entry.a } : {}),
            ...(Array.isArray(entry?.m) && entry.m.length > 0 ? { hasMesh: true } : {}),
            ...(tintHex ? { tintHex } : {}),
            ...(entry?.p ? { preset: entry.p } : {}),
          };
        });
      }
      cachedCosmeticsCatalogPayload = {
        tileSize: cosTable.tile ?? 64,
        columns: cosTable.columns ?? 32,
        atlasUrl: '/assets/bloxd-player-atlas.png',
        layers: cosTable.layers,
        defaults: cosTable.defaults,
        categories,
        total,
        items,
      };
    }
    res.json(cachedCosmeticsCatalogPayload);
  });

  app.post('/api/bloxd/cosmetics/resolve', async (req: Request, res: Response) => {
    const incoming = req.body?.cosmetics;
    if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) {
      res.status(400).json({ error: 'Provide a cosmetics object.' });
      return;
    }
    const sanitized: Record<string, string> = {};
    for (const [k, v] of Object.entries(incoming as Record<string, unknown>)) {
      if (typeof k === 'string' && typeof v === 'string' && k.length <= 32 && v.length <= 64) {
        sanitized[k] = v;
      }
    }
    try {
      const payload = await resolveBloxdCosmeticsPayload(sanitized);
      res.json(payload);
    } catch (err) {
      console.error('Cosmetics resolve failed:', err);
      res.status(502).json({ error: 'Could not resolve Bloxd cosmetics right now.' });
    }
  });

  // Auth Routes
  app.get('/api/auth/status', (_req, res) => {
    const owner = store.users.find((u) => u.username.toLowerCase() === 'zayrobangladeshyt');
    res.json({
      zayroNeedsSetup: !owner?.passwordHash,
      persistenceMode: REDIS_URL && REDIS_TOKEN ? 'redis+disk' : 'disk-only',
    });
  });

  app.get('/api/auth/me', (req, res) => {
    const auth = extractAuth(req);
    if (!auth) {
      res.status(401).json({ error: 'Not authenticated.' });
      return;
    }
    res.json({ token: auth.token, user: toPublicUser(auth.user) });
  });

  app.post('/api/auth/claim-zayro', async (req, res) => {
    try {
      const owner = store.users.find((u) => u.username.toLowerCase() === 'zayrobangladeshyt');
      if (!owner) {
        res.status(404).json({ error: 'Owner account not initialized.' });
        return;
      }
      if (owner.passwordHash) {
        res.status(409).json({ error: 'Owner password is already configured. Please sign in.' });
        return;
      }
      const name = String(req.body?.name || 'ZayroYT').trim().slice(0, 40);
      const password = String(req.body?.password || '');
      if (name.length < 2) {
        res.status(400).json({ error: 'Display name must be at least 2 characters.' });
        return;
      }
      if (password.length < 6 || password.length > 72) {
        res.status(400).json({ error: 'Password must be between 6 and 72 characters.' });
        return;
      }

      owner.name = name;
      owner.passwordHash = await hashPasswordAsync(password);
      await flushPersistAsync();

      const token = signToken(owner.id);
      setSessionCookie(req, res, token);
      res.json({ token, user: toPublicUser(owner) });
    } catch (err) {
      console.error('claim-zayro error:', err);
      res.status(500).json({ error: 'Could not configure owner account right now. Please retry.' });
    }
  });

  app.post('/api/auth/register', async (req, res) => {
    try {
      const name = String(req.body?.name || '').trim();
      const username = String(req.body?.username || '').trim();
      const password = String(req.body?.password || '');
      const avatarBase64 =
        typeof req.body?.avatarBase64 === 'string' ? req.body.avatarBase64.trim() : '';

      if (name.length < 2 || name.length > 40) {
        res.status(400).json({ error: 'Display Name must be 2 to 40 characters.' });
        return;
      }
      if (!/^[a-zA-Z0-9_.-]{3,24}$/.test(username)) {
        res
          .status(400)
          .json({ error: 'Username must be 3-24 characters (letters, numbers, _, ., -).' });
        return;
      }
      if (username.toLowerCase() === 'zayrobangladeshyt') {
        res.status(403).json({ error: 'Username ZayroBangladeshYT is reserved for the studio owner.' });
        return;
      }
      if (password.length < 6 || password.length > 72) {
        res.status(400).json({ error: 'Password must be 6 to 72 characters.' });
        return;
      }
      if (store.users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
        res.status(409).json({ error: 'That username is already taken.' });
        return;
      }
      if (store.users.some((u) => u.name.toLowerCase() === name.toLowerCase())) {
        res.status(409).json({ error: 'That Display Name is already taken.' });
        return;
      }
      if (avatarBase64 && !isSafeImageRef(avatarBase64)) {
        res.status(400).json({ error: 'Invalid profile picture format.' });
        return;
      }

      const passwordHash = await hashPasswordAsync(password);

      // Re-check uniqueness after async hash to avoid race duplicates
      if (store.users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
        res.status(409).json({ error: 'That username is already taken.' });
        return;
      }
      if (store.users.some((u) => u.name.toLowerCase() === name.toLowerCase())) {
        res.status(409).json({ error: 'That Display Name is already taken.' });
        return;
      }

      const newUser: StoredUser = {
        id: `user-${crypto.randomUUID()}`,
        name,
        username,
        bio: 'Bloxd.io player at Zayro Studio',
        avatarUrl: avatarBase64 || '/assets/aistudio/zayro_creator_avatar_1795684117884_dcae0a0b.jpg',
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
        socialLinks: {},
        joinDate: new Date().toISOString(),
        passwordHash,
      };

      store.users.push(newUser);
      await flushPersistAsync();

      const pub = toPublicUser(newUser);
      broadcastAll('member:joined', pub);
      const token = signToken(newUser.id);
      setSessionCookie(req, res, token);
      res.status(201).json({ token, user: pub });
    } catch (err) {
      console.error('register error:', err);
      res.status(500).json({ error: 'Could not create account right now. Please try again.' });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    try {
      const username = String(req.body?.username || '').trim();
      const password = String(req.body?.password || '');
      const optionalName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';

      const user = store.users.find((u) => u.username.toLowerCase() === username.toLowerCase());
      if (!user) {
        res.status(401).json({ error: 'Invalid username or password.' });
        return;
      }
      if (!user.passwordHash) {
        res.status(400).json({
          error: 'Owner password is not set yet. Open the Zayro Setup tab to set your password.',
        });
        return;
      }
      const valid = await verifyPasswordAsync(password, user.passwordHash);
      if (!valid) {
        res.status(401).json({ error: 'Invalid username or password.' });
        return;
      }

      if (
        optionalName.length >= 2 &&
        optionalName.length <= 40 &&
        !store.users.some(
          (u) => u.id !== user.id && u.name.toLowerCase() === optionalName.toLowerCase()
        )
      ) {
        user.name = optionalName;
        schedulePersist();
      }

      const token = signToken(user.id);
      setSessionCookie(req, res, token);
      res.json({ token, user: toPublicUser(user) });
    } catch (err) {
      console.error('login error:', err);
      res.status(500).json({ error: 'Could not sign in right now. Please try again.' });
    }
  });

  app.post('/api/auth/logout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  // Bootstrap
  app.get('/api/bootstrap', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = toPublicUser(req.authUser!);
    const perms = getPermissionsForUser(user);
    const isPrivileged = user.isOwner || perms.isAdmin || perms.canApprove;
    const accessibleGroups = store.chatGroups.filter((g) => canUserAccessChatGroup(g, user));
    const accessibleRoomIds = new Set(accessibleGroups.map((g) => g.id));

    res.json({
      user,
      members: store.users.map(toPublicUser),
      ranks: store.ranks,
      posts: store.posts,
      chatGroups: accessibleGroups,
      messages: store.messages.filter((m) => accessibleRoomIds.has(m.roomId)),
      packs: store.packs
        .filter((p) => p.status === 'approved' || p.authorId === user.id || isPrivileged)
        .map(({ storedFileToken: _tok, ...pub }) => pub),
      videos: store.videos.filter(
        (v) => v.status === 'approved' || v.authorId === user.id || isPrivileged
      ),
      leaderboard: store.leaderboard,
      melonLeaderboard: store.melonLeaderboard,
      notifications: filterNotificationsForUser(user),
      giveaway: store.giveaway,
      spinWheels: store.spinWheels,
      wikiArticles: store.wikiArticles.filter(
        (w) => w.status === 'approved' || w.authorId === user.id || isPrivileged || perms.canModerate
      ),
      youtuberApplications: store.youtuberApplications.filter(
        (a) => a.userId === user.id || isPrivileged
      ),
      textureGenApplications: store.textureGenApplications.filter(
        (a) => a.userId === user.id || isPrivileged
      ),
      meetingRooms: store.meetingRooms,
      meetingParticipants: getMeetingSnapshot(),
      liveStreams: getPublicLiveStreams(),
      customGames: store.customGames,
      removedGameIds: store.removedGameIds,
      socialItems: store.socialItems,
      savedAnimations: user.isOwner || perms.isAdmin ? store.savedAnimations : [],
    });
  });

  // Live Streams (anyone authenticated can stream, comment, and watch)
  app.post('/api/live/start', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const title = String(req.body?.title || '').trim();
    const description = String(req.body?.description || '').trim().slice(0, 300);
    const thumbnailBase64 =
      typeof req.body?.thumbnailBase64 === 'string' ? req.body.thumbnailBase64.trim() : '';
    const thumbnailUrl =
      typeof req.body?.thumbnailUrl === 'string' ? req.body.thumbnailUrl.trim() : '';
    const sourceMode = req.body?.sourceMode === 'camera' ? 'camera' : 'screen';
    const requestedSocketId =
      typeof req.body?.socketId === 'string' ? req.body.socketId.trim() : '';

    if (title.length < 2 || title.length > 90) {
      res.status(400).json({ error: 'Stream title must be 2 to 90 characters.' });
      return;
    }

    let resolvedThumb = '/assets/aistudio/zayro_studio_banner_1795684114923_bdf02662.jpg';
    if (thumbnailBase64) {
      if (!isSafeImageRef(thumbnailBase64)) {
        res.status(400).json({ error: 'Invalid thumbnail image format.' });
        return;
      }
      resolvedThumb = thumbnailBase64;
    } else if (thumbnailUrl) {
      if (!isSafeImageRef(thumbnailUrl)) {
        res.status(400).json({ error: 'Invalid thumbnail URL.' });
        return;
      }
      resolvedThumb = thumbnailUrl;
    }

    // End any previous active live stream from this user before starting a new one
    for (const existing of liveStreamsMap.values()) {
      if (existing.streamerId === user.id && existing.status === 'live') {
        endLiveStreamWithRemoval(existing);
      }
    }

    let streamerSocketId: string | null = null;
    if (requestedSocketId) {
      const candidate = wsClients.get(requestedSocketId);
      if (candidate && candidate.userId === user.id) {
        streamerSocketId = candidate.socketId;
        candidate.broadcastStreamId = null;
      }
    }
    if (!streamerSocketId) {
      for (const meta of wsClients.values()) {
        if (meta.userId === user.id) {
          streamerSocketId = meta.socketId;
          break;
        }
      }
    }

    const stream: ServerLiveStream = {
      id: `live-${crypto.randomUUID()}`,
      streamerId: user.id,
      streamerName: user.name,
      streamerUsername: user.username,
      streamerAvatarUrl: user.avatarUrl,
      streamerSocketId,
      title,
      description,
      thumbnailUrl: resolvedThumb,
      sourceMode,
      status: 'live',
      startedAt: new Date().toISOString(),
      comments: [],
      viewers: new Set<string>(),
    };

    liveStreamsMap.set(stream.id, stream);
    if (streamerSocketId) {
      const meta = wsClients.get(streamerSocketId);
      if (meta) meta.broadcastStreamId = stream.id;
    }

    const pub = toPublicLiveStream(stream);
    broadcastAll('live:started', pub);
    res.status(201).json({ stream: pub });
  });

  app.post('/api/live/:id/end', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const stream = liveStreamsMap.get(String(req.params.id));
    if (!stream) {
      res.status(404).json({ error: 'Live stream not found.' });
      return;
    }
    const perms = getPermissionsForUser(user);
    const canEnd =
      stream.streamerId === user.id || user.isOwner || perms.isAdmin || perms.canModerate;
    if (!canEnd) {
      res.status(403).json({ error: 'Only the streamer or a moderator can end this live stream.' });
      return;
    }

    if (stream.streamerSocketId) {
      const hostMeta = wsClients.get(stream.streamerSocketId);
      if (hostMeta && hostMeta.broadcastStreamId === stream.id) {
        hostMeta.broadcastStreamId = null;
      }
    }
    endLiveStreamWithRemoval(stream);
    res.json({ stream: toPublicLiveStream(stream) });
  });

  app.post('/api/live/:id/comments', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const stream = liveStreamsMap.get(String(req.params.id));
    if (!stream) {
      res.status(404).json({ error: 'Live stream not found.' });
      return;
    }
    if (stream.status === 'ended') {
      res.status(400).json({ error: 'This live stream has already ended.' });
      return;
    }
    const text = String(req.body?.text || '').trim().slice(0, 300);
    if (!text) {
      res.status(400).json({ error: 'Comment cannot be empty.' });
      return;
    }

    const comment: LiveComment = {
      id: `lcomment-${crypto.randomUUID()}`,
      streamId: stream.id,
      userId: user.id,
      name: user.name,
      username: user.username,
      avatarUrl: user.avatarUrl,
      text,
      createdAt: new Date().toISOString(),
    };
    stream.comments.push(comment);
    if (stream.comments.length > 200) {
      stream.comments = stream.comments.slice(-200);
    }
    broadcastAll('live:comment', { streamId: stream.id, comment });
    res.status(201).json({ comment });
  });

  // Profile
  app.patch('/api/profile/me', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const name = String(req.body?.name ?? user.name).trim();
    const bio = String(req.body?.bio ?? user.bio).trim().slice(0, 280);
    const avatarBase64 =
      typeof req.body?.avatarBase64 === 'string' ? req.body.avatarBase64.trim() : '';
    const avatarUrl = typeof req.body?.avatarUrl === 'string' ? req.body.avatarUrl.trim() : '';

    if (name.length < 2 || name.length > 40) {
      res.status(400).json({ error: 'Display Name must be 2 to 40 characters.' });
      return;
    }
    if (
      store.users.some((u) => u.id !== user.id && u.name.toLowerCase() === name.toLowerCase())
    ) {
      res.status(409).json({ error: 'That Display Name is already taken.' });
      return;
    }
    if (avatarBase64) {
      if (!isSafeImageRef(avatarBase64)) {
        res.status(400).json({ error: 'Invalid avatar image.' });
        return;
      }
      user.avatarUrl = avatarBase64;
    } else if (avatarUrl && isSafeImageRef(avatarUrl)) {
      user.avatarUrl = avatarUrl;
    }

    if (req.body?.socialLinks !== undefined) {
      const sanitized = sanitizeSocialLinks(req.body.socialLinks);
      if (sanitized.error) {
        res.status(400).json({ error: sanitized.error });
        return;
      }
      user.socialLinks = sanitized.value ?? {};
    }

    user.name = name;
    user.bio = bio;
    normalizeStoredUser(user);
    schedulePersist();

    const pub = toPublicUser(user);
    broadcastAll('member:updated', pub);
    res.json({ user: pub });
  });

  app.post('/api/users/:id/follow', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = normalizeStoredUser(req.authUser!);
    const targetId = String(req.params.id || '').trim();
    if (!targetId) {
      res.status(400).json({ error: 'Target player ID is required.' });
      return;
    }
    if (targetId === user.id) {
      res.status(400).json({ error: 'You cannot follow yourself.' });
      return;
    }
    const target = store.users.find((u) => u.id === targetId);
    if (!target) {
      res.status(404).json({ error: 'Player not found.' });
      return;
    }
    normalizeStoredUser(target);

    const alreadyFollowing = user.followingIds!.includes(target.id);
    if (alreadyFollowing) {
      user.followingIds = user.followingIds!.filter((id) => id !== target.id);
      target.followerIds = target.followerIds!.filter((id) => id !== user.id);
    } else {
      user.followingIds = [...user.followingIds!, target.id];
      if (!target.followerIds!.includes(user.id)) {
        target.followerIds = [...target.followerIds!, user.id];
      }
    }

    schedulePersist();
    const pubUser = toPublicUser(user);
    const pubTarget = toPublicUser(target);
    broadcastAll('member:updated', pubUser);
    broadcastAll('member:updated', pubTarget);
    res.json({
      following: !alreadyFollowing,
      user: pubUser,
      targetUser: pubTarget,
    });
  });

  app.post('/api/profile/activity', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const body = req.body ?? {};

    if (Array.isArray(body.trophies)) {
      for (const t of body.trophies) {
        if (typeof t === 'string' && t.length <= 60 && !user.trophies.includes(t)) {
          if (user.trophies.length < 20) user.trophies.push(t);
        }
      }
    }
    if (typeof body.xpDelta === 'number' && Number.isFinite(body.xpDelta)) {
      const safeDelta = Math.max(0, Math.min(500, Math.floor(body.xpDelta)));
      user.xp = Math.min(1_000_000, user.xp + safeDelta);
    }
    if (Array.isArray(body.savedVideoIds)) {
      user.savedVideoIds = body.savedVideoIds
        .filter((x: unknown): x is string => typeof x === 'string')
        .slice(0, 50);
    }
    if (Array.isArray(body.downloadedPackIds)) {
      user.downloadedPackIds = body.downloadedPackIds
        .filter((x: unknown): x is string => typeof x === 'string')
        .slice(0, 100);
    }
    if (typeof body.bestMiniGameScore === 'number' && Number.isFinite(body.bestMiniGameScore)) {
      user.bestMiniGameScore = Math.max(
        user.bestMiniGameScore,
        Math.min(1_000_000, Math.floor(body.bestMiniGameScore))
      );
    }
    if (typeof body.bestMelonScore === 'number' && Number.isFinite(body.bestMelonScore)) {
      user.bestMelonScore = Math.max(
        user.bestMelonScore ?? 0,
        Math.min(1_000_000, Math.floor(body.bestMelonScore))
      );
    }
    if (body.incrementMessages) {
      user.messagesSentCount = Math.min(100_000, user.messagesSentCount + 1);
    }
    if (body.incrementDownloads) {
      user.downloadsCount = Math.min(100_000, user.downloadsCount + 1);
    }

    schedulePersist();
    const pub = toPublicUser(user);
    broadcastAll('member:updated', pub);
    res.json({ user: pub });
  });

  // Posts (Owner-only announcements in Zayro Studio)
  app.post('/api/posts', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    if (!user.isOwner && user.username.toLowerCase() !== 'zayrobangladeshyt') {
      res.status(403).json({ error: 'Only the Zayro Studio owner can publish announcements.' });
      return;
    }
    const perms = getPermissionsForUser(user);
    const bypassCooldown = user.isOwner || perms.isAdmin;

    if (!bypassCooldown && user.lastPostAt) {
      const elapsed = Date.now() - new Date(user.lastPostAt).getTime();
      if (elapsed < TEN_MINUTES_MS) {
        const waitSec = Math.ceil((TEN_MINUTES_MS - elapsed) / 1000);
        res.status(429).json({ error: `Please wait ${waitSec}s before posting again.` });
        return;
      }
    }

    const text = String(req.body?.text || '').trim().slice(0, 600);
    const imageBase64 =
      typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64.trim() : '';
    const videoUploadToken =
      typeof req.body?.videoUploadToken === 'string' ? req.body.videoUploadToken.trim() : '';

    if (!text && !imageBase64 && !videoUploadToken) {
      res.status(400).json({ error: 'Post text, image, or video clip is required.' });
      return;
    }
    if (imageBase64 && !isSafeImageRef(imageBase64)) {
      res.status(400).json({ error: 'Invalid post image.' });
      return;
    }

    let videoUrl: string | undefined;
    let videoFileName: string | undefined;
    if (videoUploadToken) {
      const tokenRecord = uploadTokens.get(videoUploadToken);
      if (!tokenRecord || tokenRecord.uploaderId !== user.id || !fs.existsSync(tokenRecord.storedPath)) {
        res.status(400).json({ error: 'Uploaded video clip expired or was not found.' });
        return;
      }
      uploadTokens.delete(videoUploadToken);
      videoUrl = `/api/posts/video/${path.basename(tokenRecord.storedPath)}`;
      videoFileName = tokenRecord.fileName;
    }

    const now = new Date().toISOString();
    const post: CommunityPost = {
      id: `post-${crypto.randomUUID()}`,
      authorId: user.id,
      authorName: user.name,
      authorUsername: user.username,
      authorAvatarUrl: user.avatarUrl,
      text,
      imageUrl: imageBase64 || undefined,
      videoUrl,
      videoFileName,
      likes: [],
      createdAt: now,
    };

    user.lastPostAt = now;
    store.posts.unshift(post);
    store.posts = store.posts.slice(0, 200);
    schedulePersist();

    broadcastAll('post:created', post);
    res.status(201).json({ post, lastPostAt: now });
  });

  app.get('/api/posts/video/:clipName', (req: Request, res: Response) => {
    const clipName = path.basename(String(req.params.clipName || ''));
    if (!/^clip-[a-zA-Z0-9-]+\.(webm|mp4|mov|mkv)$/.test(clipName)) {
      res.status(404).end();
      return;
    }
    const expectedUrl = `/api/posts/video/${clipName}`;
    if (!store.posts.some((p) => p.videoUrl === expectedUrl)) {
      res.status(404).end();
      return;
    }
    const filePath = path.resolve(UPLOADS_DIR, clipName);
    if (!filePath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(filePath)) {
      res.status(404).end();
      return;
    }

    const stat = fs.statSync(filePath);
    const total = stat.size;
    const ext = path.extname(clipName).toLowerCase();
    const mimeType =
      ext === '.mp4'
        ? 'video/mp4'
        : ext === '.mov'
          ? 'video/quicktime'
          : ext === '.mkv'
            ? 'video/x-matroska'
            : 'video/webm';

    const range = req.headers.range;
    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = Number(parts[0]);
      const end = parts[1] ? Number(parts[1]) : total - 1;
      if (Number.isNaN(start) || Number.isNaN(end) || start > end || end >= total) {
        res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
        return;
      }
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${total}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': end - start + 1,
        'Content-Type': mimeType,
      });
      fs.createReadStream(filePath, { start, end }).pipe(res);
      return;
    }

    res.writeHead(200, {
      'Content-Length': total,
      'Accept-Ranges': 'bytes',
      'Content-Type': mimeType,
    });
    fs.createReadStream(filePath).pipe(res);
  });

  app.post('/api/posts/:id/like', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const post = store.posts.find((p) => p.id === req.params.id);
    if (!post) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    if (post.likes.includes(user.id)) {
      post.likes = post.likes.filter((id) => id !== user.id);
    } else {
      post.likes.push(user.id);
    }
    schedulePersist();
    broadcastAll('post:updated', post);
    res.json(post);
  });

  app.delete('/api/posts/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const perms = getPermissionsForUser(user);
    const idx = store.posts.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    const post = store.posts[idx];
    if (post.authorId !== user.id && !user.isOwner && !perms.isAdmin && !perms.canModerate) {
      res.status(403).json({ error: 'Permission denied.' });
      return;
    }
    store.posts.splice(idx, 1);
    if (post.videoUrl && post.videoUrl.startsWith('/api/posts/video/')) {
      const clipName = path.basename(post.videoUrl);
      const filePath = path.resolve(UPLOADS_DIR, clipName);
      if (filePath.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(filePath)) {
        try {
          fs.unlinkSync(filePath);
        } catch {
          // ignore cleanup failure
        }
      }
    }
    schedulePersist();
    broadcastAll('post:deleted', post.id);
    res.json({ ok: true });
  });

  // YouTube Videos & YouTuber Rank
  app.post('/api/videos', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const perms = getPermissionsForUser(user);
    const title = String(req.body?.title || '').trim();
    const category = String(req.body?.category || 'BedWars') as StudioVideo['category'];
    const youtubeUrl = String(req.body?.youtubeUrl || '').trim();
    const duration = String(req.body?.duration || '10:00').trim().slice(0, 12);

    if (title.length < 3 || title.length > 90) {
      res.status(400).json({ error: 'Video title must be 3 to 90 characters.' });
      return;
    }
    if (!['BedWars', 'Survival', 'Texture Packs', 'Tutorials'].includes(category)) {
      res.status(400).json({ error: 'Invalid video category.' });
      return;
    }
    const youtubeId = extractYoutubeId(youtubeUrl);
    if (!youtubeId) {
      res.status(400).json({ error: 'Please provide a valid YouTube video URL or 11-character ID.' });
      return;
    }

    const autoApprove = user.isOwner || perms.isAdmin || perms.canApprove;
    const now = new Date().toISOString();
    const video: StudioVideo = {
      id: `vid-${crypto.randomUUID()}`,
      title,
      category,
      youtubeUrl: `https://www.youtube.com/watch?v=${youtubeId}`,
      youtubeId,
      thumbnailUrl: `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`,
      duration: duration || '10:00',
      authorId: user.id,
      addedBy: user.username,
      status: autoApprove ? 'approved' : 'pending',
      createdAt: now,
    };

    store.videos.unshift(video);

    if (autoApprove) {
      schedulePersist();
      broadcastAll('video:created', video);
    } else {
      const notif: StudioNotification = {
        id: `notif-${crypto.randomUUID()}`,
        type: 'approval_request',
        title: `Video Approval Request · @${user.username}`,
        message: `@${user.username} submitted "${video.title}" (${video.category}).`,
        targetKind: 'video',
        targetId: video.id,
        senderUserId: user.id,
        status: 'pending',
        readBy: [],
        createdAt: now,
      };
      store.notifications.unshift(notif);
      schedulePersist();
      broadcastAll('admin:pendingUpdated', { kind: 'video', item: video }, (m) => {
        const u = store.users.find((x) => x.id === m.userId);
        if (!u) return false;
        const p = getPermissionsForUser(u);
        return u.isOwner || p.isAdmin || p.canApprove;
      });
      broadcastAll('notification:created', notif, (m) => {
        const u = store.users.find((x) => x.id === m.userId);
        if (!u) return false;
        const p = getPermissionsForUser(u);
        return u.isOwner || p.isAdmin || p.canApprove;
      });
    }

    res.status(201).json(video);
  });

  app.post('/api/ranks/youtuber-apply', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const channelUrl = String(req.body?.channelUrl || '').trim();
    const zayroVideoUrl = String(req.body?.zayroVideoUrl || '').trim();
    const subscriberCount = Number(req.body?.subscriberCount);
    const videoViewsCount = Number(req.body?.videoViewsCount);

    if (!isValidHttpUrl(channelUrl) || !isValidHttpUrl(zayroVideoUrl)) {
      res.status(400).json({ error: 'Please provide valid channel and video URLs.' });
      return;
    }
    if (!Number.isFinite(subscriberCount) || subscriberCount < 500) {
      res.status(400).json({ error: 'Minimum 500 subscribers required for YouTuber rank.' });
      return;
    }
    if (!Number.isFinite(videoViewsCount) || videoViewsCount < 2000) {
      res.status(400).json({ error: 'Minimum 2,000 views on your Zayro Studio video required.' });
      return;
    }
    if (
      store.youtuberApplications.some(
        (a) => a.userId === user.id && a.status === 'pending'
      )
    ) {
      res.status(409).json({ error: 'You already have a pending YouTuber application.' });
      return;
    }

    const now = new Date().toISOString();
    const ytApp: YouTuberApplication = {
      id: `ytapp-${crypto.randomUUID()}`,
      userId: user.id,
      username: user.username,
      displayName: user.name,
      channelUrl,
      subscriberCount: Math.floor(subscriberCount),
      zayroVideoUrl,
      videoViewsCount: Math.floor(videoViewsCount),
      status: 'pending',
      createdAt: now,
    };

    store.youtuberApplications.unshift(ytApp);
    const notif: StudioNotification = {
      id: `notif-${crypto.randomUUID()}`,
      type: 'approval_request',
      title: `YouTuber Rank Application · @${user.username}`,
      message: `${ytApp.subscriberCount.toLocaleString()} subs · ${ytApp.videoViewsCount.toLocaleString()} views on Zayro video.`,
      targetKind: 'youtuber',
      targetId: ytApp.id,
      senderUserId: user.id,
      status: 'pending',
      readBy: [],
      createdAt: now,
    };
    store.notifications.unshift(notif);
    schedulePersist();

    const privilegedFilter = (m: WsClientMeta) => {
      const u = store.users.find((x) => x.id === m.userId);
      if (!u) return false;
      const p = getPermissionsForUser(u);
      return u.isOwner || p.isAdmin || p.canApprove;
    };
    broadcastAll('admin:pendingUpdated', { kind: 'youtuber', item: ytApp }, privilegedFilter);
    broadcastAll('notification:created', notif, privilegedFilter);

    res.status(201).json(ytApp);
  });

  app.post('/api/ranks/texture-gen-apply', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const perms = getPermissionsForUser(user);
    const hasAccess =
      user.isOwner ||
      user.username.toLowerCase() === 'zayrobangladeshyt' ||
      perms.isAdmin ||
      user.rankIds.includes('rank-youtuber') ||
      user.rankIds.includes('rank-texture-gen') ||
      user.rankIds.some((rid) => {
        const name = store.ranks.find((r) => r.id === rid)?.name.trim().toLowerCase() || '';
        return name === 'youtuber' || name === 'texture generator' || name === 'texture gen';
      });

    if (hasAccess) {
      res.status(409).json({
        error: 'You already have Bloxd 1x1 Pack Builder access through your current rank.',
      });
      return;
    }

    const bloxdUsername = String(req.body?.bloxdUsername || '').trim();
    const gemsAmount = Number(req.body?.gemsAmount);
    const proofImageUrl =
      typeof req.body?.proofImageUrl === 'string' ? req.body.proofImageUrl.trim() : '';
    const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 240) : '';

    if (bloxdUsername.length < 2 || bloxdUsername.length > 32) {
      res.status(400).json({ error: 'Please enter your valid Bloxd.io username (2–32 chars).' });
      return;
    }
    if (!Number.isFinite(gemsAmount) || gemsAmount < 1000) {
      res.status(400).json({
        error: 'Minimum 1,000 Gems gift to ZayroBangladeshYT inside Bloxd.io is required.',
      });
      return;
    }
    if (proofImageUrl && !isSafeImageRef(proofImageUrl)) {
      res.status(400).json({
        error: 'Proof screenshot must be a valid PNG/JPG/WebP image or https:// URL.',
      });
      return;
    }
    if (
      store.textureGenApplications.some(
        (a) => a.userId === user.id && a.status === 'pending'
      )
    ) {
      res.status(409).json({
        error: 'You already have a pending Texture Generator rank application.',
      });
      return;
    }

    const now = new Date().toISOString();
    const texApp: TextureGenApplication = {
      id: `texgenapp-${crypto.randomUUID()}`,
      userId: user.id,
      username: user.username,
      displayName: user.name,
      bloxdUsername,
      gemsAmount: Math.floor(gemsAmount),
      ...(proofImageUrl ? { proofImageUrl } : {}),
      ...(note ? { note } : {}),
      status: 'pending',
      createdAt: now,
    };

    store.textureGenApplications.unshift(texApp);
    const notif: StudioNotification = {
      id: `notif-${crypto.randomUUID()}`,
      type: 'approval_request',
      title: `Texture Generator Rank · @${user.username}`,
      message: `Bloxd IGN: ${texApp.bloxdUsername} · Gifted ${texApp.gemsAmount.toLocaleString()} Gems to ZayroBangladeshYT.`,
      targetKind: 'texture-gen',
      targetId: texApp.id,
      senderUserId: user.id,
      status: 'pending',
      readBy: [],
      createdAt: now,
    };
    store.notifications.unshift(notif);
    schedulePersist();

    const privilegedFilter = (m: WsClientMeta) => {
      const u = store.users.find((x) => x.id === m.userId);
      if (!u) return false;
      const p = getPermissionsForUser(u);
      return u.isOwner || p.isAdmin || p.canApprove;
    };
    broadcastAll('admin:pendingUpdated', { kind: 'texture-gen', item: texApp }, privilegedFilter);
    broadcastAll('notification:created', notif, privilegedFilter);

    res.status(201).json(texApp);
  });

  // Chat & DMs
  app.post('/api/chat/groups', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const name = String(req.body?.name || '').trim();
    const description = String(req.body?.description || '').trim().slice(0, 140);
    const rawMembers = Array.isArray(req.body?.memberIds) ? req.body.memberIds : [];

    if (name.length < 2 || name.length > 40) {
      res.status(400).json({ error: 'Group name must be 2 to 40 characters.' });
      return;
    }

    const validIds = new Set<string>([user.id]);
    for (const id of rawMembers) {
      if (typeof id === 'string' && store.users.some((u) => u.id === id)) {
        validIds.add(id);
      }
    }

    const group: ChatGroup = {
      id: `grp-${crypto.randomUUID()}`,
      name,
      description: description || 'Community group chat',
      type: 'group',
      memberIds: Array.from(validIds),
      createdBy: user.id,
      createdAt: new Date().toISOString(),
    };

    store.chatGroups.push(group);
    schedulePersist();

    broadcastAll('chat:groupCreated', group, (m) => {
      const u = store.users.find((x) => x.id === m.userId);
      return u ? canUserAccessChatGroup(group, u) : false;
    });
    res.status(201).json(group);
  });

  app.post('/api/chat/dm', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const targetUserId = String(req.body?.targetUserId || '').trim();
    if (!targetUserId || targetUserId === user.id) {
      res.status(400).json({ error: 'Invalid DM target user.' });
      return;
    }
    const target = store.users.find((u) => u.id === targetUserId);
    if (!target) {
      res.status(404).json({ error: 'Target user not found.' });
      return;
    }

    const existing = store.chatGroups.find(
      (g) =>
        g.type === 'dm' &&
        g.memberIds.length === 2 &&
        g.memberIds.includes(user.id) &&
        g.memberIds.includes(targetUserId)
    );
    if (existing) {
      res.json(existing);
      return;
    }

    const dmRoom: ChatGroup = {
      id: `dm-${crypto.randomUUID()}`,
      name: `${user.name} & ${target.name}`,
      description: 'Private 1-to-1 direct conversation',
      type: 'dm',
      memberIds: [user.id, targetUserId],
      createdBy: user.id,
      createdAt: new Date().toISOString(),
    };
    store.chatGroups.push(dmRoom);
    schedulePersist();

    broadcastAll('chat:groupCreated', dmRoom, (m) =>
      m.userId === user.id || m.userId === targetUserId
    );
    res.status(201).json(dmRoom);
  });

  app.post('/api/chat/messages', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const roomId = String(req.body?.roomId || '').trim();
    const text = String(req.body?.text || '').trim().slice(0, 400);
    const imageUrl = typeof req.body?.imageUrl === 'string' ? req.body.imageUrl.trim() : '';
    const imageBase64 =
      typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64.trim() : '';

    const room = store.chatGroups.find((g) => g.id === roomId);
    if (!room || !canUserAccessChatGroup(room, user)) {
      res.status(403).json({ error: 'You do not have access to this chat room.' });
      return;
    }
    if (!text && !imageUrl && !imageBase64) {
      res.status(400).json({ error: 'Message text or media is required.' });
      return;
    }

    let finalImage: string | undefined;
    if (imageBase64) {
      if (!isSafeImageRef(imageBase64)) {
        res.status(400).json({ error: 'Invalid attached photo.' });
        return;
      }
      finalImage = imageBase64;
    } else if (imageUrl) {
      if (!isSafeImageRef(imageUrl)) {
        res.status(400).json({ error: 'Invalid image URL.' });
        return;
      }
      finalImage = imageUrl;
    }

    const now = new Date().toISOString();
    const msg: ChatMessage = {
      id: `msg-${crypto.randomUUID()}`,
      roomId: room.id,
      uid: user.id,
      name: user.name,
      username: user.username,
      avatarUrl: user.avatarUrl,
      text,
      imageUrl: finalImage,
      reactions: {},
      createdAt: now,
    };

    store.messages.push(msg);
    if (store.messages.length > 500) {
      store.messages = store.messages.slice(-500);
    }

    const recipientIds =
      room.type === 'dm' || room.memberIds.length > 1
        ? room.memberIds.filter((id) => id !== user.id)
        : undefined;

    const notif: StudioNotification = {
      id: `notif-${crypto.randomUUID()}`,
      type: 'chat_message',
      title:
        room.type === 'dm'
          ? `DM from @${user.username}`
          : `${room.name} · @${user.username}`,
      message: text || 'Sent a photo',
      targetKind: 'chat',
      targetId: msg.id,
      roomId: room.id,
      senderUserId: user.id,
      recipientUserIds: recipientIds,
      readBy: [user.id],
      createdAt: now,
    };
    store.notifications.unshift(notif);
    if (store.notifications.length > 200) {
      store.notifications = store.notifications.slice(0, 200);
    }
    schedulePersist();

    const roomFilter = (m: WsClientMeta) => {
      const u = store.users.find((x) => x.id === m.userId);
      return u ? canUserAccessChatGroup(room, u) : false;
    };

    broadcastAll('chat:message', msg, roomFilter);
    broadcastAll('notification:created', notif, (m) => m.userId !== user.id && roomFilter(m));
    res.status(201).json(msg);
  });

  app.post('/api/chat/messages/:id/react', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const emoji = String(req.body?.emoji || '').trim().slice(0, 8);
    if (!emoji) {
      res.status(400).json({ error: 'Emoji is required.' });
      return;
    }
    const msg = store.messages.find((m) => m.id === req.params.id);
    if (!msg) {
      res.status(404).json({ error: 'Message not found.' });
      return;
    }
    const room = store.chatGroups.find((g) => g.id === msg.roomId);
    if (!room || !canUserAccessChatGroup(room, user)) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }

    const list = msg.reactions[emoji] ?? [];
    if (list.includes(user.id)) {
      msg.reactions[emoji] = list.filter((id) => id !== user.id);
    } else {
      msg.reactions[emoji] = [...list, user.id];
    }
    schedulePersist();

    broadcastAll('chat:reaction', { messageId: msg.id, reactions: msg.reactions }, (m) => {
      const u = store.users.find((x) => x.id === m.userId);
      return u ? canUserAccessChatGroup(room, u) : false;
    });
    res.json(msg);
  });

  // Resource Packs (Owner-only uploads in Zayro Studio)
  app.post('/api/packs', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    if (!user.isOwner && user.username.toLowerCase() !== 'zayrobangladeshyt') {
      res.status(403).json({ error: 'Only the Zayro Studio owner can upload resources.' });
      return;
    }
    const perms = getPermissionsForUser(user);
    const type = String(req.body?.type || 'Texture Pack') as ResourcePack['type'];
    const title = String(req.body?.title || '').trim();
    const description = String(req.body?.description || '').trim();
    const downloadUrl = String(req.body?.downloadUrl || 'https://bloxd.io').trim();
    const thumbnailBase64 =
      typeof req.body?.thumbnailBase64 === 'string' ? req.body.thumbnailBase64.trim() : '';
    const uploadToken =
      typeof req.body?.uploadToken === 'string' ? req.body.uploadToken.trim() : '';
    const codeSnippet =
      typeof req.body?.codeSnippet === 'string' ? req.body.codeSnippet.trim().slice(0, 240) : '';

    if (!['Texture Pack', 'Schematic', 'Mod'].includes(type)) {
      res.status(400).json({ error: 'Invalid resource pack category.' });
      return;
    }
    if (title.length < 2 || title.length > 64) {
      res.status(400).json({ error: 'Title must be 2 to 64 characters.' });
      return;
    }
    if (description.length < 4 || description.length > 220) {
      res.status(400).json({ error: 'Description must be 4 to 220 characters.' });
      return;
    }
    if (!isValidHttpUrl(downloadUrl)) {
      res.status(400).json({ error: 'Download URL must be http or https.' });
      return;
    }
    if (thumbnailBase64 && !isSafeImageRef(thumbnailBase64)) {
      res.status(400).json({ error: 'Invalid thumbnail image.' });
      return;
    }

    let attachedFile: UploadTokenRecord | undefined;
    if (uploadToken) {
      const rec = uploadTokens.get(uploadToken);
      if (!rec || rec.uploaderId !== user.id) {
        res.status(400).json({ error: 'Invalid or expired upload token.' });
        return;
      }
      attachedFile = rec;
      uploadTokens.delete(uploadToken);
    }

    const autoApprove = user.isOwner || perms.isAdmin || perms.canApprove;
    const now = new Date().toISOString();
    const storedPack: StoredPack = {
      id: `pack-${crypto.randomUUID()}`,
      type,
      title,
      description,
      authorId: user.id,
      author: user.username,
      thumbnailUrl: thumbnailBase64 || defaultPackThumbnail(type),
      downloadUrl,
      hasFile: Boolean(attachedFile),
      fileName: attachedFile?.fileName,
      fileSize: attachedFile?.fileSize,
      storedFileToken: attachedFile ? path.basename(attachedFile.storedPath) : undefined,
      codeSnippet: codeSnippet || undefined,
      downloads: 0,
      status: autoApprove ? 'approved' : 'pending',
      createdAt: now,
    };

    store.packs.unshift(storedPack);
    const { storedFileToken: _tok, ...publicPack } = storedPack;

    if (autoApprove) {
      schedulePersist();
      broadcastAll('pack:created', publicPack);
    } else {
      const notif: StudioNotification = {
        id: `notif-${crypto.randomUUID()}`,
        type: 'approval_request',
        title: `${type} Approval Request · @${user.username}`,
        message: `@${user.username} uploaded "${title}".`,
        targetKind: 'pack',
        targetId: storedPack.id,
        senderUserId: user.id,
        status: 'pending',
        readBy: [],
        createdAt: now,
      };
      store.notifications.unshift(notif);
      schedulePersist();

      const privilegedFilter = (m: WsClientMeta) => {
        const u = store.users.find((x) => x.id === m.userId);
        if (!u) return false;
        const p = getPermissionsForUser(u);
        return u.isOwner || p.isAdmin || p.canApprove;
      };
      broadcastAll('admin:pendingUpdated', { kind: 'pack', item: publicPack }, privilegedFilter);
      broadcastAll('notification:created', notif, privilegedFilter);
    }

    res.status(201).json(publicPack);
  });

  app.get('/api/packs/:id/file', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const perms = getPermissionsForUser(user);
    const pack = store.packs.find((p) => p.id === req.params.id);
    if (!pack) {
      res.status(404).json({ error: 'Pack not found.' });
      return;
    }
    const allowed =
      pack.status === 'approved' ||
      pack.authorId === user.id ||
      user.isOwner ||
      perms.isAdmin ||
      perms.canApprove;
    if (!allowed) {
      res.status(403).json({ error: 'Pack is awaiting approval.' });
      return;
    }

    if (pack.hasFile && pack.storedFileToken) {
      const filePath = path.resolve(UPLOADS_DIR, path.basename(pack.storedFileToken));
      if (filePath.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(filePath)) {
        res.download(filePath, pack.fileName || 'pack.zip');
        return;
      }
    }

    const fallbackText = [
      `Zayro Studio Resource Pack`,
      `Title: ${pack.title}`,
      `Type: ${pack.type}`,
      `Author: @${pack.author}`,
      `Description: ${pack.description}`,
      `Download URL: ${pack.downloadUrl}`,
      pack.codeSnippet ? `Snippet: ${pack.codeSnippet}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const safeFile = `${pack.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'pack'}-zayro.txt`;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${safeFile}"`);
    res.send(fallbackText);
  });

  app.post('/api/packs/:id/download', requireAuth, (req: AuthedRequest, res: Response) => {
    const pack = store.packs.find((p) => p.id === req.params.id);
    if (!pack || pack.status !== 'approved') {
      res.status(404).json({ error: 'Approved pack not found.' });
      return;
    }
    pack.downloads += 1;
    schedulePersist();
    broadcastAll('pack:downloaded', { id: pack.id, downloads: pack.downloads });
    res.json({ id: pack.id, downloads: pack.downloads });
  });

  app.delete('/api/packs/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const perms = getPermissionsForUser(user);
    if (!user.isOwner && !perms.isAdmin) {
      res.status(403).json({ error: 'Only Admin or Owner can delete resource packs.' });
      return;
    }

    const packId = String(req.params.id || '').trim();
    const idx = store.packs.findIndex((p) => p.id === packId);
    if (idx === -1) {
      res.status(404).json({ error: 'Resource pack not found.' });
      return;
    }

    const [removed] = store.packs.splice(idx, 1);
    if (removed.hasFile && removed.storedFileToken) {
      try {
        const filePath = path.resolve(UPLOADS_DIR, path.basename(removed.storedFileToken));
        if (filePath.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      } catch {
        // Ignore file removal error if already missing
      }
    }

    store.notifications = store.notifications.filter(
      (n) => !(n.targetKind === 'pack' && n.targetId === removed.id)
    );

    schedulePersist();
    broadcastAll('pack:deleted', removed.id);
    res.json({ ok: true, id: removed.id });
  });

  // Leaderboards
  app.post('/api/leaderboard', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const score = Math.max(0, Math.min(1_000_000, Math.floor(Number(req.body?.score) || 0)));
    const diamonds = Math.max(0, Math.min(100_000, Math.floor(Number(req.body?.diamonds) || 0)));

    const existing = store.leaderboard.find((e) => e.uid === user.id);
    const now = new Date().toISOString();
    if (!existing) {
      store.leaderboard.push({
        id: `lb-${user.id}`,
        uid: user.id,
        username: user.username,
        score,
        diamonds,
        updatedAt: now,
      });
    } else if (score >= existing.score) {
      existing.score = score;
      existing.diamonds = diamonds;
      existing.username = user.username;
      existing.updatedAt = now;
    }

    store.leaderboard.sort((a, b) => b.score - a.score);
    store.leaderboard = store.leaderboard.slice(0, 20);
    schedulePersist();
    broadcastAll('leaderboard:updated', store.leaderboard);
    res.json(store.leaderboard);
  });

  app.post('/api/games/melon-score', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const score = Math.max(0, Math.min(1_000_000, Math.floor(Number(req.body?.score) || 0)));
    const slices = Math.max(0, Math.min(100_000, Math.floor(Number(req.body?.slices) || 0)));

    const existing = store.melonLeaderboard.find((e) => e.uid === user.id);
    const now = new Date().toISOString();
    if (!existing) {
      store.melonLeaderboard.push({
        id: `mlb-${user.id}`,
        uid: user.id,
        username: user.username,
        score,
        diamonds: slices,
        updatedAt: now,
      });
    } else if (score >= existing.score) {
      existing.score = score;
      existing.diamonds = slices;
      existing.username = user.username;
      existing.updatedAt = now;
    }

    store.melonLeaderboard.sort((a, b) => b.score - a.score);
    store.melonLeaderboard = store.melonLeaderboard.slice(0, 20);
    schedulePersist();
    broadcastAll('melonLeaderboard:updated', store.melonLeaderboard);
    res.json(store.melonLeaderboard);
  });

  // Giveaway / Spin Wheel (Any user can open & host a spin wheel; Owner/Admin always retain override)
  const canControlGiveaway = (user: StoredUser, gw: GiveawayState): boolean => {
    const perms = getPermissionsForUser(user);
    if (user.isOwner || perms.isAdmin) return true;
    return gw.status !== 'closed' && gw.hostUserId === user.id;
  };

  const sanitizeWheelBgUrl = (raw: unknown): string | undefined => {
    if (typeof raw !== 'string') return undefined;
    const trimmed = raw.trim();
    if (!trimmed) return undefined;
    if (trimmed.startsWith('data:image/') && trimmed.length <= 750_000) {
      return trimmed;
    }
    if (
      (trimmed.startsWith('/src/assets/images/') || trimmed.startsWith('/assets/')) &&
      trimmed.length <= 300
    ) {
      return trimmed;
    }
    try {
      const parsed = new URL(trimmed);
      if ((parsed.protocol === 'http:' || parsed.protocol === 'https:') && trimmed.length <= 1000) {
        return trimmed;
      }
    } catch {
      return undefined;
    }
    return undefined;
  };

  const sanitizeWheelBgColor = (raw: unknown): string | undefined => {
    if (typeof raw !== 'string') return undefined;
    const trimmed = raw.trim();
    if (/^#[0-9a-fA-F]{3,8}$/.test(trimmed)) return trimmed;
    return undefined;
  };

  app.post('/api/admin/giveaway/open', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const perms = getPermissionsForUser(user);
    if (
      store.giveaway.status !== 'closed' &&
      !user.isOwner &&
      !perms.isAdmin &&
      store.giveaway.hostUserId !== user.id
    ) {
      res.status(409).json({
        error: `A spin wheel is already active (hosted by @${store.giveaway.hostUsername || 'ZayroBangladeshYT'}). Join it or wait until it finishes.`,
      });
      return;
    }

    const title = String(req.body?.title || 'Zayro Pack Giveaway').trim().slice(0, 64);
    const rawPacks = Array.isArray(req.body?.packs)
      ? req.body.packs
          .filter((p: unknown): p is string => typeof p === 'string' && p.trim().length > 0)
          .map((p: string) => p.trim().slice(0, 64))
          .slice(0, 25)
      : [];
    const packs = rawPacks.length > 0 ? rawPacks : ['Winner Prize'];
    const wheelBackgroundUrl = sanitizeWheelBgUrl(req.body?.wheelBackgroundUrl);
    const wheelBackgroundColor = sanitizeWheelBgColor(req.body?.wheelBackgroundColor);

    store.giveaway = {
      status: 'open',
      title: title || 'Zayro Pack Giveaway',
      hostUserId: user.id,
      hostUsername: user.username,
      wheelBackgroundUrl,
      wheelBackgroundColor,
      packs,
      entries: [],
      spinSeq: store.giveaway.spinSeq,
      winnerIndex: null,
      lastWinner: null,
      updatedAt: new Date().toISOString(),
    };
    schedulePersist();
    broadcastAll('giveaway:updated', store.giveaway);
    res.json(store.giveaway);
  });

  app.post('/api/giveaway/background', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    if (!canControlGiveaway(user, store.giveaway)) {
      res.status(403).json({
        error: 'Only the spin wheel host, Admin, or Owner can update the wheel background.',
      });
      return;
    }
    const wheelBackgroundUrl = sanitizeWheelBgUrl(req.body?.wheelBackgroundUrl);
    const wheelBackgroundColor = sanitizeWheelBgColor(req.body?.wheelBackgroundColor);
    store.giveaway.wheelBackgroundUrl = wheelBackgroundUrl;
    store.giveaway.wheelBackgroundColor = wheelBackgroundColor;
    store.giveaway.updatedAt = new Date().toISOString();
    schedulePersist();
    broadcastAll('giveaway:updated', store.giveaway);
    res.json(store.giveaway);
  });

  app.post('/api/admin/giveaway/pause', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    if (!canControlGiveaway(user, store.giveaway)) {
      res.status(403).json({ error: 'Only the spin wheel host, Admin, or Owner can pause or resume.' });
      return;
    }
    if (store.giveaway.status === 'closed') {
      res.status(400).json({ error: 'Spin wheel is currently closed.' });
      return;
    }
    store.giveaway.status = store.giveaway.status === 'paused' ? 'open' : 'paused';
    store.giveaway.updatedAt = new Date().toISOString();
    schedulePersist();
    broadcastAll('giveaway:updated', store.giveaway);
    res.json(store.giveaway);
  });

  app.post('/api/admin/giveaway/spin', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    if (!canControlGiveaway(user, store.giveaway)) {
      res.status(403).json({ error: 'Only the spin wheel host, Admin, or Owner can spin the wheel.' });
      return;
    }
    if (store.giveaway.entries.length === 0) {
      res.status(400).json({ error: 'Add players or items to the wheel before spinning.' });
      return;
    }
    if (store.giveaway.status === 'closed') {
      store.giveaway.status = 'open';
    }

    const winnerIdx = crypto.randomInt(0, store.giveaway.entries.length);
    const chosen = store.giveaway.entries[winnerIdx];
    const now = new Date().toISOString();
    store.giveaway.spinSeq += 1;
    store.giveaway.winnerIndex = winnerIdx;
    store.giveaway.lastWinner = {
      username: chosen.username,
      packName: chosen.packName,
      wonAt: now,
    };
    store.giveaway.updatedAt = now;
    schedulePersist();

    broadcastAll('giveaway:spun', store.giveaway);
    res.json(store.giveaway);
  });

  app.post('/api/admin/giveaway/end', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    if (!canControlGiveaway(user, store.giveaway)) {
      res.status(403).json({ error: 'Only the spin wheel host, Admin, or Owner can end the wheel.' });
      return;
    }
    store.giveaway = {
      status: 'closed',
      title: 'Zayro Pack Giveaway',
      hostUserId: undefined,
      hostUsername: undefined,
      wheelBackgroundUrl: undefined,
      wheelBackgroundColor: undefined,
      packs: [],
      entries: [],
      spinSeq: store.giveaway.spinSeq,
      winnerIndex: null,
      lastWinner: null,
      updatedAt: new Date().toISOString(),
    };
    schedulePersist();
    broadcastAll('giveaway:updated', store.giveaway);
    res.json(store.giveaway);
  });

  app.delete(
    '/api/admin/giveaway/entries/:id',
    requireAuth,
    (req: AuthedRequest, res: Response) => {
      const user = req.authUser!;
      if (!canControlGiveaway(user, store.giveaway)) {
        res.status(403).json({ error: 'Only the spin wheel host, Admin, or Owner can remove entries.' });
        return;
      }
      store.giveaway.entries = store.giveaway.entries.filter((e) => e.id !== req.params.id);
      store.giveaway.winnerIndex = null;
      store.giveaway.updatedAt = new Date().toISOString();
      schedulePersist();
      broadcastAll('giveaway:updated', store.giveaway);
      res.json(store.giveaway);
    }
  );

  app.post('/api/admin/giveaway/add-entry', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const perms = getPermissionsForUser(user);
    if (
      store.giveaway.status !== 'closed' &&
      !user.isOwner &&
      !perms.isAdmin &&
      store.giveaway.hostUserId !== user.id
    ) {
      res.status(403).json({
        error: 'Only the spin wheel host, Admin, or Owner can add custom names.',
      });
      return;
    }

    if (store.giveaway.status === 'closed') {
      store.giveaway.status = 'open';
      store.giveaway.hostUserId = user.id;
      store.giveaway.hostUsername = user.username;
      if (store.giveaway.packs.length === 0) {
        store.giveaway.packs = ['Winner Prize'];
      }
    }

    const targetUserId =
      typeof req.body?.targetUserId === 'string' ? req.body.targetUserId.trim() : '';
    const customUsername =
      typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const batchUsernames = Array.isArray(req.body?.usernames)
      ? req.body.usernames
          .filter((x: unknown): x is string => typeof x === 'string')
          .map((x: string) => x.trim().slice(0, 32))
          .filter((x: string) => x.length >= 1)
          .slice(0, 50)
      : [];
    const requestedPack =
      typeof req.body?.packName === 'string' ? req.body.packName.trim().slice(0, 64) : '';
    const packName = requestedPack || store.giveaway.packs[0] || 'Winner Prize';

    if (packName && !store.giveaway.packs.includes(packName) && store.giveaway.packs.length < 25) {
      store.giveaway.packs.push(packName);
    }

    if (targetUserId) {
      const member = store.users.find((u) => u.id === targetUserId);
      if (!member) {
        res.status(404).json({ error: 'Member not found.' });
        return;
      }
      if (
        store.giveaway.entries.some(
          (e) => e.username.toLowerCase() === member.username.toLowerCase()
        )
      ) {
        res.status(409).json({ error: `@${member.username} is already on the wheel.` });
        return;
      }
      store.giveaway.entries.push({
        id: `gw-${crypto.randomUUID()}`,
        userId: member.id,
        username: member.username,
        packName,
        addedByAdmin: true,
        createdAt: new Date().toISOString(),
      });
    } else if (batchUsernames.length > 0) {
      let addedCount = 0;
      for (const rawName of batchUsernames) {
        const clean = rawName.slice(0, 32);
        if (!clean) continue;
        if (
          store.giveaway.entries.some((e) => e.username.toLowerCase() === clean.toLowerCase())
        ) {
          continue;
        }
        store.giveaway.entries.push({
          id: `gw-${crypto.randomUUID()}`,
          username: clean,
          packName,
          addedByAdmin: true,
          createdAt: new Date().toISOString(),
        });
        addedCount += 1;
      }
      if (addedCount === 0) {
        res.status(409).json({ error: 'All provided names are already on the wheel.' });
        return;
      }
    } else {
      const finalUsername = customUsername.slice(0, 32);
      if (finalUsername.length < 1) {
        res.status(400).json({ error: 'Enter at least 1 character for the participant name.' });
        return;
      }
      if (
        store.giveaway.entries.some(
          (e) => e.username.toLowerCase() === finalUsername.toLowerCase()
        )
      ) {
        res.status(409).json({ error: `${finalUsername} is already on the wheel.` });
        return;
      }
      store.giveaway.entries.push({
        id: `gw-${crypto.randomUUID()}`,
        username: finalUsername,
        packName,
        addedByAdmin: true,
        createdAt: new Date().toISOString(),
      });
    }

    store.giveaway.updatedAt = new Date().toISOString();
    schedulePersist();
    broadcastAll('giveaway:updated', store.giveaway);
    res.json(store.giveaway);
  });

  app.post('/api/giveaway/join', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    if (store.giveaway.status !== 'open') {
      res.status(400).json({ error: 'Giveaway is not currently open for entries.' });
      return;
    }
    const username = String(req.body?.username || user.username).trim();
    const packName = String(req.body?.packName || '').trim();
    if (username.length < 3 || username.length > 24) {
      res.status(400).json({ error: 'Username must be 3 to 24 characters.' });
      return;
    }
    if (!packName || !store.giveaway.packs.includes(packName)) {
      res.status(400).json({ error: 'Select one of the giveaway packs.' });
      return;
    }
    if (store.giveaway.entries.some((e) => e.userId === user.id)) {
      res.status(409).json({ error: 'You are already on the Spin Wheel.' });
      return;
    }

    store.giveaway.entries.push({
      id: `gw-${crypto.randomUUID()}`,
      userId: user.id,
      username,
      packName,
      createdAt: new Date().toISOString(),
    });
    store.giveaway.updatedAt = new Date().toISOString();
    schedulePersist();
    broadcastAll('giveaway:updated', store.giveaway);
    res.json(store.giveaway);
  });

  // Multi-Wheel Community Spin Wheels (Create Spin -> appears in Join Spin for everyone)
  app.post('/api/spin-wheels', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const title = String(req.body?.title || 'Zayro Pack Giveaway').trim().slice(0, 64);
    const rawPacks = Array.isArray(req.body?.packs)
      ? req.body.packs
          .filter((p: unknown): p is string => typeof p === 'string' && p.trim().length > 0)
          .map((p: string) => p.trim().slice(0, 64))
          .slice(0, 25)
      : [];
    const packs = rawPacks.length > 0 ? rawPacks : ['Winner Prize'];
    const wheelBackgroundUrl = sanitizeWheelBgUrl(req.body?.wheelBackgroundUrl);
    const wheelBackgroundColor = sanitizeWheelBgColor(req.body?.wheelBackgroundColor);

    const rawInitialNames: string[] = Array.isArray(req.body?.initialNames)
      ? (req.body.initialNames as unknown[])
          .filter((x: unknown): x is string => typeof x === 'string')
          .map((x: string) => x.trim().slice(0, 32))
          .filter((x: string) => x.length >= 1)
          .slice(0, 50)
      : [];

    const now = new Date().toISOString();
    const seenNames = new Set<string>();
    const entries = rawInitialNames
      .filter((name: string) => {
        const key = name.toLowerCase();
        if (seenNames.has(key)) return false;
        seenNames.add(key);
        return true;
      })
      .map((name: string) => ({
        id: `gw-${crypto.randomUUID()}`,
        username: name,
        packName: packs[0],
        addedByAdmin: true,
        createdAt: now,
      }));

    const wheel: SpinWheelItem = {
      id: `wheel-${crypto.randomUUID()}`,
      status: 'open',
      title: title || 'Zayro Pack Giveaway',
      hostUserId: user.id,
      hostUsername: user.username,
      wheelBackgroundUrl,
      wheelBackgroundColor,
      packs,
      entries,
      spinSeq: 0,
      winnerIndex: null,
      lastWinner: null,
      createdAt: now,
      updatedAt: now,
    };

    store.spinWheels.unshift(wheel);
    if (store.spinWheels.length > 40) {
      store.spinWheels = store.spinWheels.slice(0, 40);
    }
    schedulePersist();
    broadcastAll('spinWheels:updated', store.spinWheels);
    res.status(201).json({ wheel, spinWheels: store.spinWheels });
  });

  app.post('/api/spin-wheels/:id/join', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const wheel = store.spinWheels.find((w) => w.id === req.params.id);
    if (!wheel) {
      res.status(404).json({ error: 'Spin wheel not found or already closed.' });
      return;
    }
    if (wheel.status !== 'open') {
      res.status(400).json({ error: 'This spin wheel is currently paused.' });
      return;
    }
    const username = String(req.body?.username || user.username).trim();
    const packName = String(req.body?.packName || wheel.packs[0] || '').trim();
    if (username.length < 2 || username.length > 32) {
      res.status(400).json({ error: 'Username must be 2 to 32 characters.' });
      return;
    }
    if (!packName || !wheel.packs.includes(packName)) {
      res.status(400).json({ error: 'Select one of the prize options.' });
      return;
    }
    if (
      wheel.entries.some(
        (e) =>
          e.userId === user.id || e.username.toLowerCase() === username.toLowerCase()
      )
    ) {
      res.status(409).json({ error: 'You are already on this spin wheel.' });
      return;
    }

    wheel.entries.push({
      id: `gw-${crypto.randomUUID()}`,
      userId: user.id,
      username,
      packName,
      createdAt: new Date().toISOString(),
    });
    wheel.updatedAt = new Date().toISOString();
    schedulePersist();
    broadcastAll('spinWheels:updated', store.spinWheels);
    res.json({ wheel, spinWheels: store.spinWheels });
  });

  app.post('/api/spin-wheels/:id/add-entry', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const wheel = store.spinWheels.find((w) => w.id === req.params.id);
    if (!wheel) {
      res.status(404).json({ error: 'Spin wheel not found.' });
      return;
    }
    if (!canControlGiveaway(user, wheel)) {
      res.status(403).json({ error: 'Only the wheel host, Admin, or Owner can add names.' });
      return;
    }

    const targetUserId =
      typeof req.body?.targetUserId === 'string' ? req.body.targetUserId.trim() : '';
    const customUsername =
      typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const batchUsernames = Array.isArray(req.body?.usernames)
      ? req.body.usernames
          .filter((x: unknown): x is string => typeof x === 'string')
          .map((x: string) => x.trim().slice(0, 32))
          .filter((x: string) => x.length >= 1)
          .slice(0, 50)
      : [];
    const requestedPack =
      typeof req.body?.packName === 'string' ? req.body.packName.trim().slice(0, 64) : '';
    const packName = requestedPack || wheel.packs[0] || 'Winner Prize';

    if (packName && !wheel.packs.includes(packName) && wheel.packs.length < 25) {
      wheel.packs.push(packName);
    }

    if (targetUserId) {
      const member = store.users.find((u) => u.id === targetUserId);
      if (!member) {
        res.status(404).json({ error: 'Member not found.' });
        return;
      }
      if (wheel.entries.some((e) => e.username.toLowerCase() === member.username.toLowerCase())) {
        res.status(409).json({ error: `@${member.username} is already on this wheel.` });
        return;
      }
      wheel.entries.push({
        id: `gw-${crypto.randomUUID()}`,
        userId: member.id,
        username: member.username,
        packName,
        addedByAdmin: true,
        createdAt: new Date().toISOString(),
      });
    } else if (batchUsernames.length > 0) {
      let addedCount = 0;
      for (const rawName of batchUsernames) {
        const clean = rawName.slice(0, 32);
        if (!clean) continue;
        if (wheel.entries.some((e) => e.username.toLowerCase() === clean.toLowerCase())) {
          continue;
        }
        wheel.entries.push({
          id: `gw-${crypto.randomUUID()}`,
          username: clean,
          packName,
          addedByAdmin: true,
          createdAt: new Date().toISOString(),
        });
        addedCount += 1;
      }
      if (addedCount === 0) {
        res.status(409).json({ error: 'All provided names are already on this wheel.' });
        return;
      }
    } else {
      const finalUsername = customUsername.slice(0, 32);
      if (finalUsername.length < 1) {
        res.status(400).json({ error: 'Enter at least 1 character for the participant name.' });
        return;
      }
      if (wheel.entries.some((e) => e.username.toLowerCase() === finalUsername.toLowerCase())) {
        res.status(409).json({ error: `${finalUsername} is already on this wheel.` });
        return;
      }
      wheel.entries.push({
        id: `gw-${crypto.randomUUID()}`,
        username: finalUsername,
        packName,
        addedByAdmin: true,
        createdAt: new Date().toISOString(),
      });
    }

    wheel.updatedAt = new Date().toISOString();
    schedulePersist();
    broadcastAll('spinWheels:updated', store.spinWheels);
    res.json({ wheel, spinWheels: store.spinWheels });
  });

  app.post('/api/spin-wheels/:id/background', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const wheel = store.spinWheels.find((w) => w.id === req.params.id);
    if (!wheel) {
      res.status(404).json({ error: 'Spin wheel not found.' });
      return;
    }
    if (!canControlGiveaway(user, wheel)) {
      res.status(403).json({
        error: 'Only the spin wheel host, Admin, or Owner can update the wheel background.',
      });
      return;
    }
    wheel.wheelBackgroundUrl = sanitizeWheelBgUrl(req.body?.wheelBackgroundUrl);
    wheel.wheelBackgroundColor = sanitizeWheelBgColor(req.body?.wheelBackgroundColor);
    wheel.updatedAt = new Date().toISOString();
    schedulePersist();
    broadcastAll('spinWheels:updated', store.spinWheels);
    res.json({ wheel, spinWheels: store.spinWheels });
  });

  app.post('/api/spin-wheels/:id/pause', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const wheel = store.spinWheels.find((w) => w.id === req.params.id);
    if (!wheel) {
      res.status(404).json({ error: 'Spin wheel not found.' });
      return;
    }
    if (!canControlGiveaway(user, wheel)) {
      res.status(403).json({ error: 'Only the wheel host, Admin, or Owner can pause or resume.' });
      return;
    }
    wheel.status = wheel.status === 'paused' ? 'open' : 'open' === wheel.status ? 'paused' : 'open';
    wheel.updatedAt = new Date().toISOString();
    schedulePersist();
    broadcastAll('spinWheels:updated', store.spinWheels);
    res.json({ wheel, spinWheels: store.spinWheels });
  });

  app.post('/api/spin-wheels/:id/spin', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const wheel = store.spinWheels.find((w) => w.id === req.params.id);
    if (!wheel) {
      res.status(404).json({ error: 'Spin wheel not found.' });
      return;
    }
    if (!canControlGiveaway(user, wheel)) {
      res.status(403).json({ error: 'Only the wheel host, Admin, or Owner can spin the wheel.' });
      return;
    }
    if (wheel.entries.length === 0) {
      res.status(400).json({ error: 'Add players or items to the wheel before spinning.' });
      return;
    }

    const winnerIdx = crypto.randomInt(0, wheel.entries.length);
    const chosen = wheel.entries[winnerIdx];
    const now = new Date().toISOString();
    wheel.spinSeq += 1;
    wheel.winnerIndex = winnerIdx;
    wheel.lastWinner = {
      username: chosen.username,
      packName: chosen.packName,
      wonAt: now,
    };
    wheel.updatedAt = now;
    schedulePersist();

    broadcastAll('spinWheels:spun', { wheelId: wheel.id, spinWheels: store.spinWheels });
    res.json({ wheel, spinWheels: store.spinWheels });
  });

  app.delete(
    '/api/spin-wheels/:id/entries/:entryId',
    requireAuth,
    (req: AuthedRequest, res: Response) => {
      const user = req.authUser!;
      const wheel = store.spinWheels.find((w) => w.id === req.params.id);
      if (!wheel) {
        res.status(404).json({ error: 'Spin wheel not found.' });
        return;
      }
      if (!canControlGiveaway(user, wheel)) {
        res.status(403).json({ error: 'Only the wheel host, Admin, or Owner can remove entries.' });
        return;
      }
      wheel.entries = wheel.entries.filter((e) => e.id !== req.params.entryId);
      wheel.winnerIndex = null;
      wheel.updatedAt = new Date().toISOString();
      schedulePersist();
      broadcastAll('spinWheels:updated', store.spinWheels);
      res.json({ wheel, spinWheels: store.spinWheels });
    }
  );

  app.post('/api/spin-wheels/:id/end', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const wheel = store.spinWheels.find((w) => w.id === req.params.id);
    if (!wheel) {
      res.status(404).json({ error: 'Spin wheel not found.' });
      return;
    }
    if (!canControlGiveaway(user, wheel)) {
      res.status(403).json({ error: 'Only the wheel host, Admin, or Owner can end this wheel.' });
      return;
    }
    store.spinWheels = store.spinWheels.filter((w) => w.id !== wheel.id);
    schedulePersist();
    broadcastAll('spinWheels:updated', store.spinWheels);
    res.json({ spinWheels: store.spinWheels });
  });

  // Wiki
  app.post('/api/wiki', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const perms = getPermissionsForUser(user);
    const title = String(req.body?.title || '').trim();
    const category = String(req.body?.category || 'Bloxd.io') as WikiCategory;
    const summary = String(req.body?.summary || '').trim().slice(0, 220);
    const content = String(req.body?.content || '').trim();

    if (title.length < 3 || title.length > 90) {
      res.status(400).json({ error: 'Title must be 3 to 90 characters.' });
      return;
    }
    if (content.length < 10 || content.length > 8000) {
      res.status(400).json({ error: 'Content must be 10 to 8000 characters.' });
      return;
    }
    const validCategories: WikiCategory[] = [
      'Bloxd.io',
      'Mods & Packs',
      'BedWars',
      'Survival',
      'Tutorials',
      'Other',
    ];
    if (!validCategories.includes(category)) {
      res.status(400).json({ error: 'Invalid wiki category.' });
      return;
    }

    const autoApprove = user.isOwner || perms.isAdmin || perms.canApprove;
    const now = new Date().toISOString();
    const article: WikiArticle = {
      id: `wiki-${crypto.randomUUID()}`,
      title,
      category,
      summary: summary || content.slice(0, 140),
      content,
      authorId: user.id,
      authorName: user.name,
      authorUsername: user.username,
      status: autoApprove ? 'approved' : 'pending',
      createdAt: now,
    };

    store.wikiArticles.unshift(article);
    if (autoApprove) {
      schedulePersist();
      broadcastAll('wiki:created', article);
    } else {
      const notif: StudioNotification = {
        id: `notif-${crypto.randomUUID()}`,
        type: 'approval_request',
        title: `Wiki Approval Request · @${user.username}`,
        message: `@${user.username} wrote "${title}" (${category}).`,
        targetKind: 'wiki',
        targetId: article.id,
        senderUserId: user.id,
        status: 'pending',
        readBy: [],
        createdAt: now,
      };
      store.notifications.unshift(notif);
      schedulePersist();
      const privilegedFilter = (m: WsClientMeta) => {
        const u = store.users.find((x) => x.id === m.userId);
        if (!u) return false;
        const p = getPermissionsForUser(u);
        return u.isOwner || p.isAdmin || p.canApprove;
      };
      broadcastAll('admin:pendingUpdated', { kind: 'wiki', item: article }, privilegedFilter);
      broadcastAll('notification:created', notif, privilegedFilter);
    }

    res.status(201).json(article);
  });

  app.delete('/api/wiki/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const perms = getPermissionsForUser(user);
    const idx = store.wikiArticles.findIndex((w) => w.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Wiki article not found.' });
      return;
    }
    const article = store.wikiArticles[idx];
    if (article.authorId !== user.id && !user.isOwner && !perms.isAdmin && !perms.canModerate) {
      res.status(403).json({ error: 'Permission denied.' });
      return;
    }
    store.wikiArticles.splice(idx, 1);
    schedulePersist();
    broadcastAll('wiki:deleted', article.id);
    res.json({ ok: true });
  });

  // Meetings & Ringing
  app.post('/api/meetings', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const title = String(req.body?.title || '').trim();
    const description = String(req.body?.description || '').trim().slice(0, 160);
    const mode = req.body?.mode === 'audio' ? 'audio' : 'video';

    if (title.length < 2 || title.length > 60) {
      res.status(400).json({ error: 'Room title must be 2 to 60 characters.' });
      return;
    }

    const room: MeetingRoom = {
      id: `meet-${crypto.randomUUID()}`,
      title,
      description: description || 'Live WebRTC call room',
      mode,
      createdBy: user.id,
      createdByUsername: user.username,
      createdAt: new Date().toISOString(),
    };

    store.meetingRooms.unshift(room);
    schedulePersist();
    broadcastAll('meeting:created', room);
    res.status(201).json(room);
  });

  app.delete('/api/meetings/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const perms = getPermissionsForUser(user);
    const idx = store.meetingRooms.findIndex((r) => r.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Meeting room not found.' });
      return;
    }
    const room = store.meetingRooms[idx];
    if (room.isOfficial) {
      res.status(403).json({ error: 'Official room cannot be deleted.' });
      return;
    }
    if (room.createdBy !== user.id && !user.isOwner && !perms.isAdmin && !perms.canModerate) {
      res.status(403).json({ error: 'Permission denied.' });
      return;
    }
    store.meetingRooms.splice(idx, 1);
    meetingRoomsState.delete(room.id);
    schedulePersist();
    broadcastAll('meeting:deleted', room.id);
    broadcastAll('meet:state', getMeetingSnapshot());
    res.json({ ok: true });
  });

  app.post('/api/meetings/ring', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const roomId = typeof req.body?.roomId === 'string' ? req.body.roomId.trim() : '';
    const chatRoomId = typeof req.body?.chatRoomId === 'string' ? req.body.chatRoomId.trim() : '';
    const targetUserId =
      typeof req.body?.targetUserId === 'string' ? req.body.targetUserId.trim() : '';
    const mode: 'video' | 'audio' = req.body?.mode === 'audio' ? 'audio' : 'video';

    let room: MeetingRoom | undefined;
    if (roomId) {
      room = store.meetingRooms.find((r) => r.id === roomId);
    } else if (chatRoomId) {
      const chatGroup = store.chatGroups.find((g) => g.id === chatRoomId);
      if (!chatGroup || !canUserAccessChatGroup(chatGroup, user)) {
        res.status(403).json({ error: 'Cannot start call for this chat room.' });
        return;
      }
      room = store.meetingRooms.find((r) => r.chatRoomId === chatRoomId);
      if (!room) {
        room = {
          id: `meet-chat-${chatRoomId}`,
          title: chatGroup.type === 'dm' ? `Call: ${chatGroup.name}` : `${chatGroup.name} Call`,
          description: `Live call started from ${chatGroup.name}`,
          mode,
          createdBy: user.id,
          createdByUsername: user.username,
          chatRoomId,
          createdAt: new Date().toISOString(),
        };
        store.meetingRooms.unshift(room);
        schedulePersist();
        broadcastAll('meeting:created', room);
      }
    }

    if (!room) {
      res.status(404).json({ error: 'Meeting room not found.' });
      return;
    }

    const invite: CallInvite = {
      roomId: room.id,
      roomTitle: room.title,
      mode,
      callerId: user.id,
      callerName: user.name,
      callerUsername: user.username,
      callerAvatarUrl: user.avatarUrl,
    };

    const linkedChat = room.chatRoomId
      ? store.chatGroups.find((g) => g.id === room.chatRoomId)
      : undefined;

    broadcastAll('call:incoming', invite, (m) => {
      if (m.userId === user.id) return false;
      if (targetUserId) return m.userId === targetUserId;
      if (linkedChat) {
        const u = store.users.find((x) => x.id === m.userId);
        return u ? canUserAccessChatGroup(linkedChat, u) : false;
      }
      return true;
    });

    res.json({ ok: true, room });
  });

  // Notifications
  app.post('/api/notifications/read-all', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    for (const notif of store.notifications) {
      if (!notif.readBy.includes(user.id)) {
        notif.readBy.push(user.id);
      }
    }
    schedulePersist();
    res.json({ ok: true });
  });

  app.post('/api/notifications/:id/read', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const notif = store.notifications.find((n) => n.id === req.params.id);
    if (notif && !notif.readBy.includes(user.id)) {
      notif.readBy.push(user.id);
      schedulePersist();
    }
    res.json({ ok: true });
  });

  // Admin: Approvals, Ranks, Members, Owner Source & Backup
  app.post('/api/admin/approvals', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const perms = getPermissionsForUser(user);
    if (!user.isOwner && !perms.isAdmin && !perms.canApprove) {
      res.status(403).json({ error: 'Approval permission required.' });
      return;
    }

    const kind = String(req.body?.kind || '');
    const id = String(req.body?.id || '');
    const decision = req.body?.decision === 'approved' ? 'approved' : 'rejected';
    const now = new Date().toISOString();

    let updatedItem: unknown = null;
    let submitterId = '';
    let itemLabel = '';

    if (kind === 'pack') {
      const pk = store.packs.find((p) => p.id === id);
      if (!pk) {
        res.status(404).json({ error: 'Pack not found.' });
        return;
      }
      pk.status = decision;
      const { storedFileToken: _t, ...pub } = pk;
      updatedItem = pub;
      submitterId = pk.authorId;
      itemLabel = pk.title;
      broadcastAll('pack:moderated', pub);
    } else if (kind === 'video') {
      const vid = store.videos.find((v) => v.id === id);
      if (!vid) {
        res.status(404).json({ error: 'Video not found.' });
        return;
      }
      vid.status = decision;
      updatedItem = vid;
      submitterId = vid.authorId;
      itemLabel = vid.title;
      broadcastAll('video:moderated', vid);
    } else if (kind === 'wiki') {
      const wiki = store.wikiArticles.find((w) => w.id === id);
      if (!wiki) {
        res.status(404).json({ error: 'Wiki article not found.' });
        return;
      }
      wiki.status = decision;
      updatedItem = wiki;
      submitterId = wiki.authorId;
      itemLabel = wiki.title;
      broadcastAll('wiki:moderated', wiki);
    } else if (kind === 'youtuber') {
      const ytApp = store.youtuberApplications.find((a) => a.id === id);
      if (!ytApp) {
        res.status(404).json({ error: 'Application not found.' });
        return;
      }
      ytApp.status = decision;
      updatedItem = ytApp;
      submitterId = ytApp.userId;
      itemLabel = 'YouTuber Rank Application';
      if (decision === 'approved') {
        const applicant = store.users.find((u) => u.id === ytApp.userId);
        if (applicant && !applicant.rankIds.includes('rank-youtuber')) {
          applicant.rankIds.push('rank-youtuber');
          broadcastAll('member:updated', toPublicUser(applicant));
        }
      }
      broadcastAll('youtuber:moderated', ytApp);
    } else if (kind === 'texture-gen') {
      const texApp = store.textureGenApplications.find((a) => a.id === id);
      if (!texApp) {
        res.status(404).json({ error: 'Texture Generator application not found.' });
        return;
      }
      texApp.status = decision;
      updatedItem = texApp;
      submitterId = texApp.userId;
      itemLabel = 'Texture Generator Rank Application';
      if (decision === 'approved') {
        const applicant = store.users.find((u) => u.id === texApp.userId);
        if (applicant && !applicant.rankIds.includes('rank-texture-gen')) {
          applicant.rankIds.push('rank-texture-gen');
          broadcastAll('member:updated', toPublicUser(applicant));
        }
      }
      broadcastAll('textureGen:moderated', texApp);
    } else {
      res.status(400).json({ error: 'Invalid approval kind.' });
      return;
    }

    const reqNotif = store.notifications.find(
      (n) => n.type === 'approval_request' && n.targetId === id
    );
    if (reqNotif) {
      reqNotif.status = decision;
      if (!reqNotif.readBy.includes(user.id)) reqNotif.readBy.push(user.id);
      broadcastAll('notification:updated', reqNotif);
    }

    if (submitterId && submitterId !== user.id) {
      const resultNotif: StudioNotification = {
        id: `notif-${crypto.randomUUID()}`,
        type: 'approval_result',
        title: decision === 'approved' ? 'Submission Approved' : 'Submission Declined',
        message: `"${itemLabel}" was ${decision} by @${user.username}.`,
        targetKind: kind as StudioNotification['targetKind'],
        targetId: id,
        senderUserId: user.id,
        recipientUserIds: [submitterId],
        status: decision,
        readBy: [],
        createdAt: now,
      };
      store.notifications.unshift(resultNotif);
      broadcastAll('notification:created', resultNotif, (m) => m.userId === submitterId);
    }

    schedulePersist();
    res.json(updatedItem);
  });

  app.post('/api/admin/ranks', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const perms = getPermissionsForUser(user);
    if (!user.isOwner && !perms.isAdmin && !perms.canManageRanks) {
      res.status(403).json({ error: 'Rank management permission required.' });
      return;
    }

    const name = String(req.body?.name || '').trim();
    const color = String(req.body?.color || 'cyan') as RankDefinition['color'];
    const rawIconUrl =
      typeof req.body?.iconUrl === 'string' ? req.body.iconUrl.trim() : '';
    const p = req.body?.permissions ?? {};

    if (name.length < 2 || name.length > 24) {
      res.status(400).json({ error: 'Rank name must be 2 to 24 characters.' });
      return;
    }
    if (!['cyan', 'violet', 'amber', 'emerald', 'rose'].includes(color)) {
      res.status(400).json({ error: 'Invalid rank color.' });
      return;
    }
    if (rawIconUrl && !isSafeImageRef(rawIconUrl)) {
      res.status(400).json({
        error: 'Rank icon must be a valid PNG/JPG/WebP image upload or https:// URL.',
      });
      return;
    }
    if (store.ranks.some((r) => r.name.toLowerCase() === name.toLowerCase())) {
      res.status(409).json({ error: 'A rank with that name already exists.' });
      return;
    }

    const newRank: RankDefinition = {
      id: `rank-${crypto.randomUUID()}`,
      name,
      color,
      ...(rawIconUrl ? { iconUrl: rawIconUrl } : {}),
      permissions: {
        isAdmin: Boolean(p.isAdmin),
        canApprove: Boolean(p.canApprove),
        canManageRanks: Boolean(p.canManageRanks),
        canModerate: Boolean(p.canModerate),
      },
    };
    store.ranks.push(newRank);
    schedulePersist();
    broadcastAll('ranks:updated', store.ranks);
    res.status(201).json(newRank);
  });

  app.patch('/api/admin/ranks/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const perms = getPermissionsForUser(user);
    if (!user.isOwner && !perms.isAdmin && !perms.canManageRanks) {
      res.status(403).json({ error: 'Rank management permission required.' });
      return;
    }
    const rank = store.ranks.find((r) => r.id === req.params.id);
    if (!rank) {
      res.status(404).json({ error: 'Rank not found.' });
      return;
    }
    const rawIconUrl =
      typeof req.body?.iconUrl === 'string' ? req.body.iconUrl.trim() : '';
    if (rawIconUrl && !isSafeImageRef(rawIconUrl)) {
      res.status(400).json({
        error: 'Rank icon must be a valid PNG/JPG/WebP image upload or https:// URL.',
      });
      return;
    }
    if (rawIconUrl) {
      rank.iconUrl = rawIconUrl;
    } else {
      delete rank.iconUrl;
    }
    schedulePersist();
    broadcastAll('ranks:updated', store.ranks);
    res.json(rank);
  });

  // Owner-only Games Hub Management (Add / Delete any game)
  app.post('/api/games', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    if (!user.isOwner) {
      res.status(403).json({ error: 'Only the studio owner can add games.' });
      return;
    }
    const name = String(req.body?.name || '').trim();
    const url = String(req.body?.url || '').trim();
    const description = String(req.body?.description || '').trim();
    const genreInput = String(req.body?.genre || '').trim();
    const rawCat = String(req.body?.category || 'custom').trim();
    const category: CustomGameEntry['category'] =
      rawCat === 'fps' || rawCat === 'arena' || rawCat === 'racing-party' || rawCat === 'custom'
        ? rawCat
        : 'custom';

    if (name.length < 2 || name.length > 50) {
      res.status(400).json({ error: 'Game name must be 2 to 50 characters.' });
      return;
    }
    if (!isValidHttpUrl(url) || url.length > 400) {
      res.status(400).json({ error: 'Game URL must start with https:// or http://.' });
      return;
    }
    if (description.length < 3 || description.length > 240) {
      res.status(400).json({ error: 'Description must be 3 to 240 characters.' });
      return;
    }

    const newGame: CustomGameEntry = {
      id: `custom-game-${crypto.randomUUID().slice(0, 8)}`,
      name,
      url,
      description,
      genre: (genreInput || 'Custom Web').slice(0, 32),
      category,
      createdBy: user.id,
      createdAt: new Date().toISOString(),
    };

    store.customGames.unshift(newGame);
    schedulePersist();
    const payload = {
      customGames: store.customGames,
      removedGameIds: store.removedGameIds,
    };
    broadcastAll('games:updated', payload);
    res.status(201).json({ game: newGame, ...payload });
  });

  app.delete('/api/games/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    if (!user.isOwner) {
      res.status(403).json({ error: 'Only the studio owner can delete games.' });
      return;
    }
    const gameId = String(req.params.id || '').trim().slice(0, 80);
    if (!gameId) {
      res.status(400).json({ error: 'Invalid game ID.' });
      return;
    }

    const customIdx = store.customGames.findIndex((g) => g.id === gameId);
    if (customIdx !== -1) {
      store.customGames.splice(customIdx, 1);
    } else if (!store.removedGameIds.includes(gameId)) {
      store.removedGameIds.push(gameId);
    }

    schedulePersist();
    const payload = {
      customGames: store.customGames,
      removedGameIds: store.removedGameIds,
    };
    broadcastAll('games:updated', payload);
    res.json({ ok: true, ...payload });
  });

  // Social Media Hub (YouTube, Instagram, Discord, Twitch, TikTok, Other URLs + Screen Preview)
  const SOCIAL_PLATFORMS: Set<SocialPlatform> = new Set([
    'youtube',
    'instagram',
    'discord',
    'tiktok',
    'twitch',
    'x',
    'facebook',
    'other',
  ]);

  function isBlockedPrivateHost(hostname: string): boolean {
    const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (
      h === 'localhost' ||
      h === '127.0.0.1' ||
      h === '::1' ||
      h === '0.0.0.0' ||
      h.endsWith('.local') ||
      h.endsWith('.internal')
    ) {
      return true;
    }
    if (/^10\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h) || /^127\./.test(h)) {
      return true;
    }
    const match172 = /^172\.(\d+)\./.exec(h);
    if (match172) {
      const second = Number(match172[1]);
      if (second >= 16 && second <= 31) return true;
    }
    if (/^(fc|fd|fe80)/i.test(h)) return true;
    return false;
  }

  function decodeHtmlEntities(input: string): string {
    return input
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&#x27;|&apos;/gi, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&nbsp;/g, ' ');
  }

  function responseAllowsIframe(headers: Headers): boolean {
    const xfo = (headers.get('x-frame-options') || '').toLowerCase();
    if (xfo.includes('deny') || xfo.includes('sameorigin')) {
      return false;
    }
    const csp = (headers.get('content-security-policy') || '').toLowerCase();
    const faMatch = /frame-ancestors\s+([^;]+)/i.exec(csp);
    if (faMatch) {
      const directive = faMatch[1].trim();
      if (directive !== '*') {
        return false;
      }
    }
    return true;
  }

  interface ResolvedChannelVideo {
    videoId: string;
    title: string;
    thumbnailUrl: string;
    publishedAt: string;
    author?: string;
    views?: string;
    duration?: string;
    url: string;
  }

  function extractYtInitialDataDetails(html: string): {
    videos: ResolvedChannelVideo[];
    bannerUrl: string;
    subscriberText: string;
  } {
    const videos: ResolvedChannelVideo[] = [];
    const seen = new Set<string>();
    let bannerUrl = '';
    let subscriberText = '';

    const match = /var ytInitialData\s*=\s*(\{[\s\S]*?\});\s*<\/script>/i.exec(html);
    if (match?.[1]) {
      try {
        const parsed = JSON.parse(match[1]) as Record<string, unknown>;
        const walk = (node: unknown) => {
          if (!node || typeof node !== 'object') return;
          if (Array.isArray(node)) {
            for (const item of node) walk(item);
            return;
          }
          const rec = node as Record<string, unknown>;
          if (!bannerUrl && rec.pageHeaderViewModel && typeof rec.pageHeaderViewModel === 'object') {
            const ph = rec.pageHeaderViewModel as Record<string, unknown>;
            const bannerObj = ph.banner as Record<string, unknown> | undefined;
            const imgBanner = bannerObj?.imageBannerViewModel as Record<string, unknown> | undefined;
            const imgs = (imgBanner?.image as Record<string, unknown> | undefined)?.sources as
              | Array<{ url?: string }>
              | undefined;
            if (Array.isArray(imgs) && imgs.length > 0 && imgs[imgs.length - 1]?.url) {
              bannerUrl = String(imgs[imgs.length - 1].url);
            }
          }
          if (!subscriberText && rec.metadataParts && Array.isArray(rec.metadataParts)) {
            for (const part of rec.metadataParts as Array<Record<string, unknown>>) {
              const txt = (part.text as Record<string, unknown> | undefined)?.content;
              if (typeof txt === 'string' && /subscriber/i.test(txt)) {
                subscriberText = txt;
                break;
              }
            }
          }
          if (videos.length < 18) {
            const vr = (rec.videoRenderer || rec.gridVideoRenderer) as
              | Record<string, unknown>
              | undefined;
            if (vr && typeof vr.videoId === 'string' && /^[A-Za-z0-9_-]{6,20}$/.test(vr.videoId)) {
              const vidId = vr.videoId;
              if (!seen.has(vidId)) {
                seen.add(vidId);
                const titleObj = vr.title as Record<string, unknown> | undefined;
                const runs = Array.isArray(titleObj?.runs)
                  ? (titleObj.runs as Array<{ text?: string }>).map((r) => r.text || '').join('')
                  : String(titleObj?.simpleText || '');
                const ownerRuns = (vr.ownerText as Record<string, unknown> | undefined)?.runs as
                  | Array<{ text?: string }>
                  | undefined;
                const author = ownerRuns?.[0]?.text || '';
                const duration = String(
                  (vr.lengthText as Record<string, unknown> | undefined)?.simpleText || ''
                );
                const views = String(
                  (vr.shortViewCountText as Record<string, unknown> | undefined)?.simpleText ||
                    (vr.viewCountText as Record<string, unknown> | undefined)?.simpleText ||
                    ''
                );
                const publishedAt = String(
                  (vr.publishedTimeText as Record<string, unknown> | undefined)?.simpleText || ''
                );
                if (runs.trim()) {
                  videos.push({
                    videoId: vidId,
                    title: runs.trim().slice(0, 140),
                    thumbnailUrl: `https://i.ytimg.com/vi/${encodeURIComponent(vidId)}/hqdefault.jpg`,
                    publishedAt,
                    author: author.slice(0, 80),
                    views: views.slice(0, 40),
                    duration: duration.slice(0, 20),
                    url: `https://www.youtube.com/watch?v=${encodeURIComponent(vidId)}`,
                  });
                }
              }
            }
          }
          for (const key of Object.keys(rec)) {
            walk(rec[key]);
          }
        };
        walk(parsed);
      } catch {
        // fallback below if JSON parse fails
      }
    }

    return { videos, bannerUrl, subscriberText };
  }

  function extractReadableSnapshot(
    html: string,
    baseUrl: string
  ): {
    paragraphs: string[];
    links: Array<{ label: string; url: string }>;
  } {
    const cleaned = html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ');

    const paragraphs: string[] = [];
    const pRegex = /<(?:p|h1|h2|li)[^>]*>([\s\S]*?)<\/(?:p|h1|h2|li)>/gi;
    let pMatch: RegExpExecArray | null;
    while ((pMatch = pRegex.exec(cleaned)) !== null && paragraphs.length < 8) {
      const stripped = decodeHtmlEntities(pMatch[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
      if (stripped.length >= 28 && !paragraphs.includes(stripped)) {
        paragraphs.push(stripped.slice(0, 260));
      }
    }

    const links: Array<{ label: string; url: string }> = [];
    const seenUrls = new Set<string>();
    const aRegex = /<a[^>]+href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let aMatch: RegExpExecArray | null;
    while ((aMatch = aRegex.exec(cleaned)) !== null && links.length < 10) {
      const hrefRaw = aMatch[1].trim();
      const label = decodeHtmlEntities(aMatch[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
      if (!label || label.length < 2 || label.length > 60) continue;
      try {
        const resolved = new URL(hrefRaw, baseUrl);
        if (!['http:', 'https:'].includes(resolved.protocol)) continue;
        if (isBlockedPrivateHost(resolved.hostname)) continue;
        const absUrl = resolved.toString();
        if (absUrl === baseUrl || seenUrls.has(absUrl)) continue;
        seenUrls.add(absUrl);
        links.push({ label, url: absUrl });
      } catch {
        // ignore invalid href
      }
    }

    return { paragraphs, links };
  }

  async function fetchYouTubeChannelRss(
    channelId: string,
    signal: AbortSignal
  ): Promise<ResolvedChannelVideo[]> {
    const list: ResolvedChannelVideo[] = [];
    try {
      const feedRes = await fetch(
        `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`,
        { signal }
      );
      if (feedRes.ok) {
        const xml = (await feedRes.text()).slice(0, 300_000);
        const entryRegex = /<entry>([\s\S]*?)<\/entry>/gi;
        let match: RegExpExecArray | null;
        while ((match = entryRegex.exec(xml)) !== null && list.length < 15) {
          const block = match[1];
          const vidId = /<yt:videoId>([^<]+)<\/yt:videoId>/i.exec(block)?.[1]?.trim();
          const vidTitle = /<title>([^<]+)<\/title>/i.exec(block)?.[1]?.trim();
          const authorName = /<name>([^<]+)<\/name>/i.exec(block)?.[1]?.trim() || '';
          const publishedAt = /<published>([^<]+)<\/published>/i.exec(block)?.[1]?.trim() || '';
          if (vidId) {
            list.push({
              videoId: vidId,
              title: decodeHtmlEntities(vidTitle || 'YouTube Video'),
              thumbnailUrl: `https://i.ytimg.com/vi/${encodeURIComponent(vidId)}/hqdefault.jpg`,
              publishedAt,
              author: decodeHtmlEntities(authorName),
              url: `https://www.youtube.com/watch?v=${encodeURIComponent(vidId)}`,
            });
          }
        }
      }
    } catch {
      // ignore RSS fetch error
    }
    return list;
  }

  app.post('/api/social-items', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const perms = getPermissionsForUser(user);
    const rawPlatform = String(req.body?.platform || 'other').trim().toLowerCase() as SocialPlatform;
    const platform: SocialPlatform = SOCIAL_PLATFORMS.has(rawPlatform) ? rawPlatform : 'other';
    const title = String(req.body?.title || '').trim().slice(0, 80);
    const handle = String(req.body?.handle || '').trim().slice(0, 64);
    const url = String(req.body?.url || '').trim();
    const description = String(req.body?.description || '').trim().slice(0, 240);
    const wantsOfficial = Boolean(req.body?.isOfficial) && (user.isOwner || perms.isAdmin);

    if (title.length < 2) {
      res.status(400).json({ error: 'Title must be at least 2 characters.' });
      return;
    }
    if (!isValidHttpUrl(url) || url.length > 500) {
      res.status(400).json({ error: 'URL must start with https:// or http://.' });
      return;
    }

    const item: SocialMediaItem = {
      id: `social-${crypto.randomUUID().slice(0, 8)}`,
      platform,
      title,
      handle,
      url,
      description,
      addedByUserId: user.id,
      addedByUsername: user.username,
      isOfficial: wantsOfficial,
      createdAt: new Date().toISOString(),
    };

    store.socialItems.unshift(item);
    if (store.socialItems.length > 100) {
      store.socialItems = store.socialItems.slice(0, 100);
    }
    schedulePersist();
    broadcastAll('social:updated', store.socialItems);
    res.status(201).json({ item, socialItems: store.socialItems });
  });

  app.delete('/api/social-items/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const perms = getPermissionsForUser(user);
    const item = store.socialItems.find((s) => s.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Social item not found.' });
      return;
    }
    if (item.addedByUserId !== user.id && !user.isOwner && !perms.isAdmin) {
      res.status(403).json({ error: 'Only the creator, Admin, or Owner can delete this link.' });
      return;
    }
    store.socialItems = store.socialItems.filter((s) => s.id !== item.id);
    schedulePersist();
    broadcastAll('social:updated', store.socialItems);
    res.json({ ok: true, socialItems: store.socialItems });
  });

  app.post('/api/social/resolve', requireAuth, async (req: AuthedRequest, res: Response) => {
    const rawUrl = String(req.body?.url || '').trim();
    if (!isValidHttpUrl(rawUrl) || rawUrl.length > 500) {
      res.status(400).json({ error: 'Valid https:// or http:// URL required.' });
      return;
    }
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: 'Invalid URL.' });
      return;
    }
    if (isBlockedPrivateHost(parsedUrl.hostname)) {
      res.status(400).json({ error: 'Private or local network URLs are not allowed.' });
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    try {
      // Discord Invite public metadata
      const discordMatch =
        /(?:discord\.gg|discord\.com\/invite|discordapp\.com\/invite)\/([A-Za-z0-9-]+)/i.exec(
          rawUrl
        );
      if (discordMatch) {
        const code = discordMatch[1];
        const invRes = await fetch(
          `https://discord.com/api/v9/invites/${encodeURIComponent(code)}?with_counts=true&with_expiration=true`,
          { signal: controller.signal }
        );
        if (invRes.ok) {
          const inv = (await invRes.json()) as {
            guild?: { id?: string; name?: string; description?: string; icon?: string };
            approximate_member_count?: number;
            approximate_presence_count?: number;
          };
          const iconUrl =
            inv.guild?.id && inv.guild?.icon
              ? `https://cdn.discordapp.com/icons/${inv.guild.id}/${inv.guild.icon}.png?size=256`
              : '';
          res.json({
            title: inv.guild?.name || `Discord Server (${code})`,
            description:
              inv.guild?.description || 'Click Load Discord Widget or Join Server to view live Discord.',
            imageUrl: iconUrl,
            guildId: inv.guild?.id || '',
            memberCount: inv.approximate_member_count ?? null,
            onlineCount: inv.approximate_presence_count ?? null,
            canIframe: false,
            finalUrl: rawUrl,
          });
          return;
        }
      }

      const pageRes = await fetch(rawUrl, {
        signal: controller.signal,
        redirect: 'follow',
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
        },
      });
      const finalUrl = pageRes.url || rawUrl;
      let finalHost = parsedUrl.hostname;
      try {
        finalHost = new URL(finalUrl).hostname;
        if (isBlockedPrivateHost(finalHost)) {
          res.status(400).json({ error: 'Redirect to private host blocked.' });
          return;
        }
      } catch {
        // ignore URL parse error
      }

      const canIframe = responseAllowsIframe(pageRes.headers);
      const contentType = pageRes.headers.get('content-type') || '';
      if (!pageRes.ok) {
        res.json({
          title: parsedUrl.hostname,
          description: `Remote site responded with HTTP ${pageRes.status}. Open directly in a new tab if login is required.`,
          imageUrl: '',
          canIframe: false,
          finalUrl,
        });
        return;
      }
      if (!contentType.includes('text/html') && !contentType.includes('application/xhtml+xml')) {
        res.json({
          title: parsedUrl.hostname,
          description: contentType,
          imageUrl: '',
          canIframe,
          finalUrl,
        });
        return;
      }

      const text = (await pageRes.text()).slice(0, 3_000_000);
      const headSlice = text.slice(0, 200_000);
      const getMeta = (prop: string) => {
        const r1 = new RegExp(
          `<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']+)["']`,
          'i'
        );
        const r2 = new RegExp(
          `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${prop}["']`,
          'i'
        );
        return decodeHtmlEntities((r1.exec(headSlice)?.[1] || r2.exec(headSlice)?.[1] || '').trim());
      };
      const titleMatch = /<title[^>]*>([^<]+)<\/title>/i.exec(headSlice);
      const title =
        getMeta('og:title') ||
        getMeta('twitter:title') ||
        decodeHtmlEntities((titleMatch?.[1] || parsedUrl.hostname).trim());
      const description =
        getMeta('og:description') || getMeta('description') || getMeta('twitter:description');
      const imageUrl = getMeta('og:image') || getMeta('twitter:image');

      let channelId = '';
      let bannerUrl = '';
      let subscriberText = '';
      let channelVideos: ResolvedChannelVideo[] = [];

      const lowerHost = finalHost.toLowerCase();
      if (lowerHost.includes('youtube.com')) {
        const ytParsed = extractYtInitialDataDetails(text);
        bannerUrl = ytParsed.bannerUrl;
        subscriberText = ytParsed.subscriberText;
        channelVideos = [...ytParsed.videos];

        const cidMatch =
          /(?:channel_id=|"externalId":|"channelId":|\/channel\/)(UC[A-Za-z0-9_-]{16,32})/i.exec(
            text
          );
        if (cidMatch?.[1]) {
          channelId = cidMatch[1];
          const rssVideos = await fetchYouTubeChannelRss(channelId, controller.signal);
          const existingIds = new Set(channelVideos.map((v) => v.videoId));
          for (const rv of rssVideos) {
            if (!existingIds.has(rv.videoId)) {
              existingIds.add(rv.videoId);
              channelVideos.push(rv);
            }
          }
          // Prefer RSS order when it is a channel page without ytInitialData videos or merge metadata
          if (rssVideos.length > 0 && channelVideos.length === rssVideos.length) {
            channelVideos = rssVideos;
          }
        }

        // If user opened YouTube homepage (no videos on signed-out shell), populate with Zayro channel + Minecraft search feed
        if (channelVideos.length === 0) {
          const [zayroRss, searchRes] = await Promise.all([
            fetchYouTubeChannelRss('UCWAJxDMeeqQMC5Iw9ZAynzA', controller.signal),
            fetch('https://www.youtube.com/results?search_query=minecraft+bloxd+io', {
              signal: controller.signal,
              headers: {
                'User-Agent':
                  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
                'Accept-Language': 'en-US,en;q=0.9',
              },
            })
              .then((r) => (r.ok ? r.text() : ''))
              .catch(() => ''),
          ]);
          const seenHome = new Set<string>();
          for (const v of zayroRss.slice(0, 6)) {
            seenHome.add(v.videoId);
            channelVideos.push(v);
          }
          if (searchRes) {
            const parsedHomeSearch = extractYtInitialDataDetails(searchRes.slice(0, 2_000_000));
            for (const v of parsedHomeSearch.videos) {
              if (!seenHome.has(v.videoId) && channelVideos.length < 15) {
                seenHome.add(v.videoId);
                channelVideos.push(v);
              }
            }
          }
        }
      }

      const snapshot = !lowerHost.includes('youtube.com')
        ? extractReadableSnapshot(text.slice(0, 600_000), finalUrl)
        : { paragraphs: [], links: [] };

      res.json({
        title: title.slice(0, 140),
        description: description.slice(0, 280),
        imageUrl: isValidHttpUrl(imageUrl) ? imageUrl : '',
        bannerUrl: isValidHttpUrl(bannerUrl) ? bannerUrl : '',
        subscriberText: subscriberText.slice(0, 60),
        channelId,
        channelVideos: channelVideos.slice(0, 15),
        canIframe,
        finalUrl,
        readableParagraphs: snapshot.paragraphs,
        pageLinks: snapshot.links,
      });
    } catch {
      res.json({
        title: parsedUrl.hostname,
        description: '',
        imageUrl: '',
        canIframe: false,
        finalUrl: rawUrl,
      });
    } finally {
      clearTimeout(timer);
    }
  });

  app.post('/api/social/proxy', requireAuth, async (req: AuthedRequest, res: Response) => {
    const rawUrl = String(req.body?.url || '').trim();
    if (!isValidHttpUrl(rawUrl) || rawUrl.length > 500) {
      res.status(400).json({ error: 'Valid https:// or http:// URL required.' });
      return;
    }
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: 'Invalid URL.' });
      return;
    }
    if (isBlockedPrivateHost(parsedUrl.hostname)) {
      res.status(400).json({ error: 'Private or local network URLs are not allowed.' });
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    try {
      const pageRes = await fetch(rawUrl, {
        signal: controller.signal,
        redirect: 'follow',
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
        },
      });
      const finalUrl = pageRes.url || rawUrl;
      try {
        if (isBlockedPrivateHost(new URL(finalUrl).hostname)) {
          res.status(400).json({ error: 'Redirect to private host blocked.' });
          return;
        }
      } catch {
        res.status(400).json({ error: 'Invalid redirect URL.' });
        return;
      }

      const contentType = pageRes.headers.get('content-type') || '';
      if (!contentType.includes('text/html') && !contentType.includes('application/xhtml+xml')) {
        res.json({
          ok: false,
          reason: 'non-html',
          contentType,
          finalUrl,
          status: pageRes.status,
        });
        return;
      }

      const rawHtml = (await pageRes.text()).slice(0, 2_500_000);
      const safeBaseHref = finalUrl.replace(/["<>]/g, '');
      const titleMatch = /<title[^>]*>([^<]+)<\/title>/i.exec(rawHtml);
      const pageTitle = decodeHtmlEntities((titleMatch?.[1] || parsedUrl.hostname).trim()).slice(
        0,
        140
      );

      // Strip frame-blocking meta tags and inject <base> + safe history shim so SPAs don't throw SecurityError on srcdoc
      let cleanedHtml = rawHtml
        .replace(/<meta[^>]+http-equiv=["']?(?:Content-Security-Policy|X-Frame-Options)[^>]*>/gi, '')
        .replace(/<base[^>]*>/gi, '');

      const sandboxShim = `<script>(function(){try{var noop=function(){};if(window.history){window.history.pushState=noop;window.history.replaceState=noop;}}catch(e){}})();<\/script>`;
      const baseTag = `<base href="${safeBaseHref}" target="_blank" />${sandboxShim}`;
      if (/<head[^>]*>/i.test(cleanedHtml)) {
        cleanedHtml = cleanedHtml.replace(/<head([^>]*)>/i, `<head$1>${baseTag}`);
      } else {
        cleanedHtml = `<head>${baseTag}</head>${cleanedHtml}`;
      }

      res.json({
        ok: true,
        html: cleanedHtml,
        finalUrl,
        title: pageTitle,
        status: pageRes.status,
      });
    } catch {
      res.status(502).json({ error: 'Could not load remote page for browser screen.' });
    } finally {
      clearTimeout(timer);
    }
  });

  app.delete('/api/admin/ranks/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const perms = getPermissionsForUser(user);
    if (!user.isOwner && !perms.isAdmin && !perms.canManageRanks) {
      res.status(403).json({ error: 'Rank management permission required.' });
      return;
    }
    const idx = store.ranks.findIndex((r) => r.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Rank not found.' });
      return;
    }
    if (store.ranks[idx].isSystem) {
      res.status(403).json({ error: 'System ranks cannot be deleted.' });
      return;
    }

    const [removed] = store.ranks.splice(idx, 1);
    for (const u of store.users) {
      u.rankIds = u.rankIds.filter((id) => id !== removed.id);
    }
    schedulePersist();
    broadcastAll('ranks:updated', store.ranks);
    broadcastAll('members:synced', store.users.map(toPublicUser));
    res.json({ ok: true });
  });

  app.post('/api/admin/users/:id/ranks', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const perms = getPermissionsForUser(user);
    if (!user.isOwner && !perms.isAdmin && !perms.canManageRanks) {
      res.status(403).json({ error: 'Rank management permission required.' });
      return;
    }
    const target = store.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Member not found.' });
      return;
    }

    const rawIds = Array.isArray(req.body?.rankIds) ? req.body.rankIds : [];
    const validSet = new Set<string>();
    for (const rid of rawIds) {
      if (typeof rid === 'string' && store.ranks.some((r) => r.id === rid)) {
        validSet.add(rid);
      }
    }
    if (target.isOwner) {
      validSet.add('rank-admin');
    }

    target.rankIds = Array.from(validSet);
    schedulePersist();

    const pub = toPublicUser(target);
    broadcastAll('member:updated', pub);
    res.json({ user: pub });
  });

  // Owner-only Source Code Browser & ZIP Export
  app.get('/api/admin/source-code/files', requireAuth, (req: AuthedRequest, res: Response) => {
    if (!req.authUser?.isOwner) {
      res.status(403).json({ error: 'Owner access required.' });
      return;
    }
    const files = collectProjectSourceFiles(ROOT_DIR);
    res.json({ files });
  });

  app.get('/api/admin/source-code/file', requireAuth, (req: AuthedRequest, res: Response) => {
    if (!req.authUser?.isOwner) {
      res.status(403).json({ error: 'Owner access required.' });
      return;
    }
    const relPath = String(req.query.path || '');
    const safeResolved = resolveSafeSourcePath(relPath);
    if (!safeResolved) {
      res.status(404).json({ error: 'File not found or restricted.' });
      return;
    }
    const stat = fs.statSync(safeResolved);
    if (stat.size > 512 * 1024) {
      res.json({ content: '[Binary or large asset file — download full ZIP to view]' });
      return;
    }
    const content = fs.readFileSync(safeResolved, 'utf8');
    res.json({ content });
  });

  app.get('/api/admin/source-code', requireAuth, async (req: AuthedRequest, res: Response) => {
    if (!req.authUser?.isOwner) {
      res.status(403).json({ error: 'Owner access required.' });
      return;
    }
    try {
      const mode = String(req.query.mode || 'source').toLowerCase();
      if (mode === 'static') {
        const distDir = path.join(ROOT_DIR, 'dist');
        const zipBuffer = await buildVercelStaticZip(distDir, ROOT_DIR);
        res.setHeader('Content-Type', 'application/zip');
        res.setHeader('Content-Disposition', 'attachment; filename="zayro-studio-vercel-static.zip"');
        res.setHeader('Cache-Control', 'no-store');
        res.send(zipBuffer);
        return;
      }
      const files = collectProjectSourceFiles(ROOT_DIR);
      const zipBuffer = await buildVercelSourceZip(ROOT_DIR, files, resolveSafeSourcePath);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="zayro-studio-full-code.zip"');
      res.setHeader('Cache-Control', 'no-store');
      res.send(zipBuffer);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Could not build Vercel deployment package.',
      });
    }
  });

  app.get('/api/admin/source-code/vercel', requireAuth, async (req: AuthedRequest, res: Response) => {
    if (!req.authUser?.isOwner) {
      res.status(403).json({ error: 'Owner access required.' });
      return;
    }
    try {
      const distDir = path.join(ROOT_DIR, 'dist');
      const zipBuffer = await buildVercelStaticZip(distDir, ROOT_DIR);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="zayro-studio-vercel-static.zip"');
      res.setHeader('Cache-Control', 'no-store');
      res.send(zipBuffer);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Could not build static Vercel package.',
      });
    }
  });

  // Admin / Owner Saved BloxdCut 3D Animations
  app.get('/api/admin/animations', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const perms = getPermissionsForUser(user);
    if (!user.isOwner && !perms.isAdmin) {
      res.status(403).json({ error: 'Admin access required.' });
      return;
    }
    res.json({ animations: store.savedAnimations });
  });

  app.post('/api/admin/animations', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const perms = getPermissionsForUser(user);
    if (!user.isOwner && !perms.isAdmin) {
      res.status(403).json({ error: 'Admin access required.' });
      return;
    }

    const rawId = typeof req.body?.id === 'string' ? req.body.id.trim().slice(0, 80) : '';
    const title = String(req.body?.title || '').trim();
    const episodePart = String(req.body?.episodePart || '').trim().slice(0, 100);
    const description = String(req.body?.description || '').trim().slice(0, 320);
    const projectJson = typeof req.body?.projectJson === 'string' ? req.body.projectJson : '';
    const durationSec = Math.max(1, Math.min(7200, Number(req.body?.durationSec) || 60));
    const startOffsetSec = Math.max(0, Math.min(7200, Number(req.body?.startOffsetSec) || 0));
    const actorCount = Math.max(0, Math.min(200, Math.floor(Number(req.body?.actorCount) || 0)));

    if (title.length < 2 || title.length > 120) {
      res.status(400).json({ error: 'Animation title must be 2 to 120 characters.' });
      return;
    }
    if (!projectJson || projectJson.length > 3.5 * 1024 * 1024) {
      res.status(400).json({ error: 'Animation project JSON is empty or exceeds 3.5 MB.' });
      return;
    }
    try {
      const parsed = JSON.parse(projectJson) as { assets?: unknown };
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.assets)) {
        res.status(400).json({ error: 'Invalid animation project JSON structure.' });
        return;
      }
    } catch {
      res.status(400).json({ error: 'Invalid JSON in projectJson.' });
      return;
    }

    const now = new Date().toISOString();
    const existingIdx = rawId ? store.savedAnimations.findIndex((a) => a.id === rawId) : -1;
    let savedItem: SavedAnimationProject;

    if (existingIdx >= 0) {
      const prev = store.savedAnimations[existingIdx];
      savedItem = {
        ...prev,
        title,
        episodePart: episodePart || prev.episodePart,
        description: description || prev.description,
        durationSec,
        startOffsetSec,
        actorCount,
        projectJson,
        updatedAt: now,
      };
      store.savedAnimations[existingIdx] = savedItem;
    } else {
      savedItem = {
        id: rawId && /^[a-zA-Z0-9_-]{3,80}$/.test(rawId) ? rawId : `anim-${crypto.randomUUID().slice(0, 8)}`,
        title,
        episodePart: episodePart || title,
        description,
        durationSec,
        startOffsetSec,
        actorCount,
        projectJson,
        createdBy: user.username,
        createdAt: now,
        updatedAt: now,
        isBuiltin: false,
      };
      store.savedAnimations.unshift(savedItem);
    }

    schedulePersist();
    res.json({ animation: savedItem });
  });

  app.delete('/api/admin/animations/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const perms = getPermissionsForUser(user);
    if (!user.isOwner && !perms.isAdmin) {
      res.status(403).json({ error: 'Admin access required.' });
      return;
    }
    const idx = store.savedAnimations.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Saved animation not found.' });
      return;
    }
    if (store.savedAnimations[idx].isBuiltin) {
      res.status(403).json({ error: 'Official built-in movie project cannot be deleted.' });
      return;
    }
    store.savedAnimations.splice(idx, 1);
    schedulePersist();
    res.json({ ok: true });
  });

  // Owner-only Backup & Restore
  app.get('/api/admin/backup', requireAuth, (req: AuthedRequest, res: Response) => {
    if (!req.authUser?.isOwner) {
      res.status(403).json({ error: 'Owner access required.' });
      return;
    }
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="zayro-studio-backup.json"');
    res.send(JSON.stringify(store, null, 2));
  });

  app.post('/api/admin/restore', requireAuth, (req: AuthedRequest, res: Response) => {
    if (!req.authUser?.isOwner) {
      res.status(403).json({ error: 'Owner access required.' });
      return;
    }
    const data = req.body as Partial<StudioStore>;
    if (!data || !Array.isArray(data.users) || data.users.length === 0) {
      res.status(400).json({ error: 'Invalid backup file: users list is missing.' });
      return;
    }
    const base = createInitialStore();
    store = {
      ...base,
      ...data,
      users: data.users,
      ranks: Array.isArray(data.ranks) && data.ranks.length > 0 ? data.ranks : base.ranks,
      chatGroups:
        Array.isArray(data.chatGroups) && data.chatGroups.length > 0
          ? data.chatGroups
          : base.chatGroups,
      meetingRooms:
        Array.isArray(data.meetingRooms) && data.meetingRooms.length > 0
          ? data.meetingRooms
          : base.meetingRooms,
      customGames: Array.isArray(data.customGames) ? data.customGames : base.customGames,
      removedGameIds: Array.isArray(data.removedGameIds)
        ? data.removedGameIds.filter((x): x is string => typeof x === 'string')
        : base.removedGameIds,
      socialItems: Array.isArray(data.socialItems) ? data.socialItems : base.socialItems,
      savedAnimations: Array.isArray(data.savedAnimations)
        ? data.savedAnimations
        : base.savedAnimations,
    };
    if (!store.savedAnimations.some((a) => a.id === 'anim-blackout-part-2')) {
      store.savedAnimations.unshift(createBuiltinBlackoutPart2SavedAnimation());
    }
    schedulePersist();
    res.json({ ok: true, usersCount: store.users.length });
  });

  // =========================================================================
  // GEMINI FLASH AI VIDEO ANIMATOR (Choreography + Optional Narrator TTS)
  // =========================================================================
  const geminiAi = process.env.GEMINI_API_KEY?.trim()
    ? new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY.trim(),
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      })
    : null;
  const geminiAudioAi = process.env.GEMINI_API_KEY?.trim()
    ? new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY.trim(),
        apiVersion: 'v1beta',
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      })
    : null;

  app.post('/api/ai-animator/generate', async (req: Request, res: Response) => {
    try {
      if (!geminiAi) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured on this server. Add it or use Offline Preview mode.',
        });
        return;
      }
      const body = req.body as {
        prompt?: string;
        durationSec?: number;
        style?: string;
        skins?: Array<{ name?: string; dataUrl?: string }>;
        resourceTextures?: Array<{ name?: string; dataUrl?: string }>;
      };

      const promptText = String(body?.prompt || '').trim().slice(0, 1200);
      if (!promptText) {
        res.status(400).json({ error: 'Please describe the video animation you want to generate.' });
        return;
      }
      const durationSec = Math.max(6, Math.min(30, Number(body?.durationSec) || 12));
      const style = String(body?.style || 'Action Movie').slice(0, 60);
      const skins = Array.isArray(body?.skins) ? body.skins.slice(0, 4) : [];
      const textures = Array.isArray(body?.resourceTextures) ? body.resourceTextures.slice(0, 6) : [];

      const skinDesc =
        skins.length > 0
          ? skins.map((s, idx) => `slotIndex=${idx}: ${String(s.name || `Hero_${idx + 1}`)}`).join(', ')
          : 'slotIndex=0: Hero_1, slotIndex=1: Rival_2';
      const texDesc =
        textures.length > 0
          ? textures.map((t) => String(t.name || 'block.png')).join(', ')
          : 'procedural stone and grass voxel blocks';

      const sysInstruction =
        `You are a 3D Minecraft/Bloxd voxel movie director. Create a cohesive ${durationSec}-second ` +
        `multi-scene animated movie plan in JSON matching the user's prompt.\n` +
        `Style: ${style}\n` +
        `Available character slots: ${skinDesc}\n` +
        `Uploaded resource pack block textures: ${texDesc}\n` +
        `Rules:\n` +
        `- Create 3 to 5 continuous scenes covering 0 to ${durationSec} seconds without gaps.\n` +
        `- Keep actor positions within [-7, 7] on X and Z.\n` +
        `- Each scene must include dynamic actions ('idle','walk','sprint','attack','jump','wave') and vivid subtitles.\n` +
        `- narrationScript should be 1-3 punchy spoken narrator sentences matching the movie mood.`;

      const multimodalInputs: Array<
        | { type: 'text'; text: string }
        | { type: 'image'; data: string; mime_type: 'image/png' | 'image/jpeg' }
      > = [{ type: 'text', text: `${sysInstruction}\n\nUser Story Prompt: ${promptText}` }];

      const attachImagePart = (dataUrl?: string) => {
        if (!dataUrl || typeof dataUrl !== 'string') return;
        const m = dataUrl.match(/^data:(image\/(?:png|jpeg));base64,([A-Za-z0-9+/=]+)$/);
        if (!m) return;
        if (m[2].length > 350_000) return; // keep payload lightweight
        multimodalInputs.push({
          type: 'image',
          data: m[2],
          mime_type: m[1] as 'image/png' | 'image/jpeg',
        });
      };

      for (const s of skins) attachImagePart(s.dataUrl);
      for (const t of textures.slice(0, 3)) attachImagePart(t.dataUrl);

      const interaction = await geminiAi.interactions.create({
        model: 'gemini-helium',
        input: multimodalInputs,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              lightingTheme: { type: 'string', enum: ['daylight', 'sunset', 'night', 'cyber'] },
              skyHex: { type: 'string' },
              groundHex: { type: 'string' },
              narrationScript: { type: 'string' },
              scenes: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    startSec: { type: 'number' },
                    endSec: { type: 'number' },
                    subtitle: { type: 'string' },
                    cameraMode: {
                      type: 'string',
                      enum: ['orbit', 'push-in', 'pan-left', 'wide-battle', 'hero-low'],
                    },
                    vfx: {
                      type: 'string',
                      enum: ['none', 'sparks', 'shockwave', 'portal', 'rain'],
                    },
                    actors: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          slotIndex: { type: 'number' },
                          label: { type: 'string' },
                          action: {
                            type: 'string',
                            enum: ['idle', 'walk', 'sprint', 'attack', 'jump', 'wave'],
                          },
                          startX: { type: 'number' },
                          startZ: { type: 'number' },
                          endX: { type: 'number' },
                          endZ: { type: 'number' },
                          facingYawDeg: { type: 'number' },
                        },
                        required: [
                          'slotIndex',
                          'label',
                          'action',
                          'startX',
                          'startZ',
                          'endX',
                          'endZ',
                        ],
                      },
                    },
                  },
                  required: ['startSec', 'endSec', 'subtitle', 'cameraMode', 'vfx', 'actors'],
                },
              },
            },
            required: ['title', 'lightingTheme', 'skyHex', 'groundHex', 'narrationScript', 'scenes'],
          },
        },
      });

      const rawJson = interaction.output_text || '{}';
      const parsed = JSON.parse(rawJson) as Record<string, unknown>;
      res.json({ ok: true, plan: parsed });
    } catch (err) {
      console.error('Gemini AI Animator generation failed:', err);
      res.status(502).json({
        error: 'Gemini Flash could not generate the video plan right now. Please try again.',
      });
    }
  });

  app.post('/api/ai-animator/tts', async (req: Request, res: Response) => {
    try {
      if (!geminiAudioAi) {
        res.status(503).json({ error: 'GEMINI_API_KEY is not configured for voiceover.' });
        return;
      }
      const body = req.body as { text?: string; voiceName?: string };
      const text = String(body?.text || '').trim().slice(0, 600);
      if (!text) {
        res.status(400).json({ error: 'Narration text is required.' });
        return;
      }
      const voice = ['Kore', 'Puck', 'Charon', 'Aoede'].includes(String(body?.voiceName))
        ? String(body.voiceName)
        : 'Charon';

      const interaction = await geminiAudioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: text,
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language: 'en-US',
              voice,
            },
          ],
        },
        store: false,
      });

      const audioBase64 = interaction.output_audio?.data;
      if (!audioBase64) {
        res.status(502).json({ error: 'Audio output unavailable.' });
        return;
      }
      res.json({ ok: true, audioBase64, mimeType: 'audio/wav' });
    } catch (err) {
      console.error('Gemini TTS failed:', err);
      res.status(502).json({ error: 'Voiceover generation failed.' });
    }
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });
  server.on('upgrade', (req, socket, head) => {
    try {
      const url = new URL(req.url || '/', 'http://localhost');
      if (url.pathname === '/ws') {
        wss.handleUpgrade(req, socket, head, (ws) => {
          wss.emit('connection', ws, req);
        });
      } else if (process.env.DISABLE_HMR === 'true') {
        socket.destroy();
      }
    } catch {
      socket.destroy();
    }
  });

  // Vite in dev, dist/ in production (auto-detect Render or `npm start` so Vite dev never runs in prod!)
  const distDir = path.resolve(ROOT_DIR, 'dist');
  const distIndexPath = path.resolve(distDir, 'index.html');
  const isProd =
    process.env.NODE_ENV === 'production' ||
    Boolean(process.env.RENDER) ||
    process.env.npm_lifecycle_event === 'start';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir, { maxAge: '1d' }));
    app.get('*', (_req, res) => {
      if (fs.existsSync(distIndexPath)) {
        res.sendFile(distIndexPath);
      } else {
        res.status(503).send('Production build not found. Run `npm run build` first.');
      }
    });
  }

  // Global Express error handler so malformed JSON or unexpected errors never crash the server into a 502
  app.use((err: Error & { status?: number; type?: string }, _req: Request, res: Response, _next: NextFunction) => {
    if (res.headersSent) return;
    if (err?.type === 'entity.too.large') {
      res.status(413).json({ error: 'Upload payload is too large (max 4 MB JSON).' });
      return;
    }
    if (err?.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Invalid JSON request body.' });
      return;
    }
    console.error('Unhandled API error:', err);
    res.status(err?.status || 500).json({ error: 'Server error occurred. Please retry.' });
  });

  wss.on('connection', (ws: WebSocket) => {
    const socketId = crypto.randomUUID();
    const meta: WsClientMeta = {
      socketId,
      ws,
      userId: null,
      roomId: null,
      broadcastStreamId: null,
      watchingStreamId: null,
    };
    wsClients.set(socketId, meta);

    const removeFromMeetingRoom = () => {
      if (!meta.roomId) return;
      const roomPeers = meetingRoomsState.get(meta.roomId);
      if (roomPeers && roomPeers.delete(socketId)) {
        const leftRoomId = meta.roomId;
        if (roomPeers.size === 0) meetingRoomsState.delete(leftRoomId);
        broadcastAll('meet:peerLeft', { roomId: leftRoomId, socketId });
        broadcastAll('meet:state', getMeetingSnapshot());
      }
      meta.roomId = null;
    };

    const leaveWatchingLiveStream = () => {
      if (!meta.watchingStreamId) return;
      const stream = liveStreamsMap.get(meta.watchingStreamId);
      const leftStreamId = meta.watchingStreamId;
      meta.watchingStreamId = null;
      if (stream && stream.viewers.delete(socketId)) {
        if (stream.streamerSocketId) {
          const hostMeta = wsClients.get(stream.streamerSocketId);
          if (hostMeta) {
            sendWs(hostMeta.ws, 'live:viewerLeft', {
              streamId: leftStreamId,
              viewerSocketId: socketId,
            });
          }
        }
        broadcastAll('live:viewerCount', {
          streamId: leftStreamId,
          viewerCount: stream.viewers.size,
        });
      }
    };

    ws.on('message', (raw) => {
      try {
        const parsed = JSON.parse(raw.toString()) as {
          event?: string;
          token?: string;
          payload?: Record<string, unknown>;
        };
        const event = parsed.event;
        const payload = parsed.payload ?? {};

        if (event === 'auth') {
          const uid = typeof parsed.token === 'string' ? verifyToken(parsed.token) : null;
          if (!uid) {
            ws.close(4001, 'Unauthorized');
            return;
          }
          meta.userId = uid;
          sendWs(ws, 'ws:identity', { socketId });
          broadcastPresenceCount();
          return;
        }

        if (!meta.userId) return;
        const user = store.users.find((u) => u.id === meta.userId);
        if (!user) return;

        if (event === 'meet:join') {
          const roomId = String(payload.roomId || '');
          if (!store.meetingRooms.some((r) => r.id === roomId)) return;
          if (meta.roomId && meta.roomId !== roomId) {
            removeFromMeetingRoom();
          }
          meta.roomId = roomId;
          let roomPeers = meetingRoomsState.get(roomId);
          if (!roomPeers) {
            roomPeers = new Map<string, MeetingParticipant>();
            meetingRoomsState.set(roomId, roomPeers);
          }
          const participant: MeetingParticipant = {
            socketId,
            userId: user.id,
            username: user.username,
            name: user.name,
            avatarUrl: user.avatarUrl,
            audioEnabled: Boolean(payload.audioEnabled),
            videoEnabled: Boolean(payload.videoEnabled),
            screenSharing: Boolean(payload.screenSharing),
            handRaised: Boolean(payload.handRaised),
            joinedAt: new Date().toISOString(),
          };
          roomPeers.set(socketId, participant);
          const list = Array.from(roomPeers.values());
          sendWs(ws, 'meet:joined', { roomId, selfSocketId: socketId, participants: list });
          broadcastAll('meet:state', getMeetingSnapshot());
        } else if (event === 'meet:leave') {
          removeFromMeetingRoom();
        } else if (event === 'meet:updateState') {
          const roomId = String(payload.roomId || meta.roomId || '');
          const roomPeers = meetingRoomsState.get(roomId);
          const current = roomPeers?.get(socketId);
          if (current) {
            if (typeof payload.audioEnabled === 'boolean') current.audioEnabled = payload.audioEnabled;
            if (typeof payload.videoEnabled === 'boolean') current.videoEnabled = payload.videoEnabled;
            if (typeof payload.screenSharing === 'boolean') current.screenSharing = payload.screenSharing;
            if (typeof payload.handRaised === 'boolean') current.handRaised = payload.handRaised;
            broadcastAll('meet:state', getMeetingSnapshot());
          }
        } else if (event === 'meet:react') {
          const roomId = String(payload.roomId || meta.roomId || '');
          const emoji = String(payload.emoji || '').slice(0, 8);
          if (roomId && emoji) {
            broadcastAll('meet:reaction', { roomId, username: user.username, emoji });
          }
        } else if (event === 'meet:hostAction') {
          const roomId = String(payload.roomId || '');
          const action = payload.action === 'kick' ? 'kick' : 'mute';
          const targetSocketId = String(payload.targetSocketId || '');
          const room = store.meetingRooms.find((r) => r.id === roomId);
          const perms = getPermissionsForUser(user);
          const canHost =
            user.isOwner || perms.isAdmin || perms.canModerate || room?.createdBy === user.id;
          if (!canHost) return;
          const targetMeta = wsClients.get(targetSocketId);
          if (targetMeta && targetMeta.roomId === roomId) {
            sendWs(targetMeta.ws, 'meet:hostCommand', {
              roomId,
              action,
              byUsername: user.username,
            });
            if (action === 'kick') {
              const peers = meetingRoomsState.get(roomId);
              peers?.delete(targetSocketId);
              targetMeta.roomId = null;
              broadcastAll('meet:peerLeft', { roomId, socketId: targetSocketId });
              broadcastAll('meet:state', getMeetingSnapshot());
            }
          }
        } else if (event === 'live:registerBroadcaster') {
          const streamId = String(payload.streamId || '');
          const stream = liveStreamsMap.get(streamId);
          if (!stream || stream.streamerId !== user.id || stream.status !== 'live') return;
          stream.streamerSocketId = socketId;
          meta.broadcastStreamId = streamId;
          broadcastAll('live:updated', toPublicLiveStream(stream));
          for (const viewerSocketId of stream.viewers) {
            if (viewerSocketId !== socketId) {
              sendWs(ws, 'live:viewerJoined', { streamId, viewerSocketId });
            }
          }
        } else if (event === 'live:join') {
          const streamId = String(payload.streamId || '');
          const stream = liveStreamsMap.get(streamId);
          if (!stream) return;
          if (meta.watchingStreamId && meta.watchingStreamId !== streamId) {
            leaveWatchingLiveStream();
          }
          meta.watchingStreamId = streamId;
          stream.viewers.add(socketId);
          if (stream.streamerSocketId && stream.streamerSocketId !== socketId && stream.status === 'live') {
            const hostMeta = wsClients.get(stream.streamerSocketId);
            if (hostMeta) {
              sendWs(hostMeta.ws, 'live:viewerJoined', {
                streamId,
                viewerSocketId: socketId,
              });
            }
          }
          broadcastAll('live:viewerCount', {
            streamId,
            viewerCount: stream.viewers.size,
          });
        } else if (event === 'live:leave') {
          leaveWatchingLiveStream();
        } else if (
          event === 'live:rtc:offer' ||
          event === 'live:rtc:answer' ||
          event === 'live:rtc:ice'
        ) {
          const targetSocketId = String(payload.targetSocketId || '');
          const targetMeta = wsClients.get(targetSocketId);
          if (!targetMeta || !targetMeta.userId) return;
          sendWs(targetMeta.ws, event, {
            ...payload,
            fromSocketId: socketId,
          });
        } else if (event === 'rtc:offer' || event === 'rtc:answer' || event === 'rtc:ice') {
          const targetSocketId = String(payload.targetSocketId || '');
          const targetMeta = wsClients.get(targetSocketId);
          if (!targetMeta || !targetMeta.userId) return;
          sendWs(targetMeta.ws, event, {
            ...payload,
            fromSocketId: socketId,
          });
        } else if (event === 'codm:list_rooms') {
          codmManager.listRooms(ws);
        } else if (event === 'codm:create_room') {
          codmManager.createRoom(
            {
              socketId,
              userId: user.id,
              username: user.username,
              name: user.name,
              avatarUrl: user.avatarUrl,
              ws,
            },
            payload.name,
            payload.scoreLimit
          );
        } else if (event === 'codm:join_room') {
          codmManager.joinRoom(
            {
              socketId,
              userId: user.id,
              username: user.username,
              name: user.name,
              avatarUrl: user.avatarUrl,
              ws,
            },
            payload.roomId
          );
        } else if (event === 'codm:leave_room') {
          codmManager.leaveRoom(socketId);
        } else if (event === 'codm:start_vote') {
          codmManager.startVote(socketId);
        } else if (event === 'codm:cast_vote') {
          codmManager.castVote(socketId, payload.vote);
        } else if (event === 'codm:state') {
          codmManager.updatePlayerState(socketId, payload);
        } else if (event === 'codm:fire') {
          codmManager.handleFire(socketId, payload);
        } else if (event === 'codm:stim') {
          codmManager.useStim(socketId);
        }
      } catch {
        // ignore malformed ws message
      }
    });

    ws.on('close', () => {
      codmManager.leaveRoom(socketId);
      removeFromMeetingRoom();
      leaveWatchingLiveStream();
      if (meta.broadcastStreamId) {
        const stream = liveStreamsMap.get(meta.broadcastStreamId);
        if (stream && stream.streamerSocketId === socketId && stream.status === 'live') {
          endLiveStreamWithRemoval(stream);
        }
      }
      wsClients.delete(socketId);
      broadcastPresenceCount();
    });
  });

  // Keep WebSocket connections alive on Render/Cloud Run proxies (25s ping/pong heartbeat)
  const wsHeartbeat = setInterval(() => {
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.ping();
      }
    }
  }, 25_000);
  wss.on('close', () => clearInterval(wsHeartbeat));

  // Render reverse proxy expects keepAliveTimeout > 60s to prevent intermittent 502 Bad Gateway errors
  server.keepAliveTimeout = 120_000;
  server.headersTimeout = 125_000;

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Zayro Studio running on http://0.0.0.0:${PORT}`);
  });
}

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught exception:', err);
});

void startServer();
