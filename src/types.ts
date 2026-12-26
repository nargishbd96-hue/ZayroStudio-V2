export type NavTab =
  | 'hub'
  | 'posts'
  | 'videos'
  | 'live'
  | 'chat'
  | 'meetings'
  | 'resources'
  | 'texture-maker'
  | 'thumbnail-maker'
  | 'auto-texture-gen'
  | 'voxel-animator'
  | 'bloxd-studio'
  | 'code-studio'
  | 'screen-recorder'
  | 'bloxd-survival'
  | 'base-game'
  | 'games'
  | 'codm'
  | 'strategy-board'
  | 'giveaway'
  | 'social'
  | 'wiki'
  | 'profiles'
  | 'admin';

export type GameCategory = 'originals' | 'fps' | 'arena' | 'racing-party' | 'custom';

export interface CustomGameEntry {
  id: string;
  name: string;
  url: string;
  description: string;
  genre: string;
  category: Exclude<GameCategory, 'originals'>;
  createdBy: string;
  createdAt: string;
}

export interface RankPermissions {
  isAdmin: boolean;
  canApprove: boolean;
  canManageRanks: boolean;
  canModerate: boolean;
}

export interface RankDefinition {
  id: string;
  name: string;
  color: 'cyan' | 'violet' | 'amber' | 'emerald' | 'rose';
  iconUrl?: string;
  description?: string;
  isSystem?: boolean;
  permissions: RankPermissions;
}

export interface SocialLinks {
  youtube?: string;
  discord?: string;
  twitch?: string;
  instagram?: string;
  tiktok?: string;
  x?: string;
}

export type SocialPlatform =
  | 'youtube'
  | 'instagram'
  | 'discord'
  | 'tiktok'
  | 'twitch'
  | 'x'
  | 'facebook'
  | 'other';

export interface SocialMediaItem {
  id: string;
  platform: SocialPlatform;
  title: string;
  handle: string;
  url: string;
  description: string;
  addedByUserId: string;
  addedByUsername: string;
  isOfficial?: boolean;
  createdAt: string;
}

export interface StudioUserPublic {
  id: string;
  name: string;
  username: string;
  bio: string;
  avatarUrl: string;
  isOwner: boolean;
  rankIds: string[];
  xp: number;
  trophies: string[];
  downloadsCount: number;
  messagesSentCount: number;
  bestMiniGameScore: number;
  bestMelonScore?: number;
  savedVideoIds: string[];
  downloadedPackIds: string[];
  followerIds?: string[];
  followingIds?: string[];
  socialLinks?: SocialLinks;
  lastPostAt?: string;
  joinDate: string;
}

export interface UserProfile {
  uid: string;
  username: string;
  email: string;
  bio: string;
  avatarUrl: string;
  trophies: string[];
  xp: number;
  downloadsCount: number;
  messagesSentCount: number;
  bestMiniGameScore: number;
  savedVideoIds: string[];
  downloadedPackIds: string[];
  joinDate: unknown;
  updatedAt: unknown;
}

export interface CommunityPost {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorAvatarUrl: string;
  text: string;
  imageUrl?: string;
  videoUrl?: string;
  videoFileName?: string;
  likes: string[];
  createdAt: string;
}

export type ChatReactionMap = Record<string, string[]>;

export interface ChatGroup {
  id: string;
  name: string;
  description?: string;
  type: 'official' | 'group' | 'dm';
  isOfficial?: boolean;
  memberIds: string[];
  createdBy: string;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  roomId: string;
  uid: string;
  name: string;
  username: string;
  avatarUrl: string;
  text: string;
  imageUrl?: string;
  reactions: ChatReactionMap;
  createdAt: string;
}

export interface ResourcePack {
  id: string;
  type: 'Texture Pack' | 'Schematic' | 'Mod';
  title: string;
  description: string;
  authorId: string;
  author: string;
  thumbnailUrl: string;
  downloadUrl: string;
  hasFile?: boolean;
  fileName?: string;
  fileSize?: number;
  fileDataUrl?: string;
  codeSnippet?: string;
  downloads: number;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface StudioVideo {
  id: string;
  title: string;
  category: 'BedWars' | 'Survival' | 'Texture Packs' | 'Tutorials';
  youtubeUrl: string;
  youtubeId: string;
  thumbnailUrl: string;
  duration: string;
  authorId: string;
  addedBy: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface LeaderboardEntry {
  id: string;
  uid: string;
  username: string;
  score: number;
  diamonds: number;
  updatedAt: string;
}

export interface StudioNotification {
  id: string;
  type:
    | 'approval_request'
    | 'approval_result'
    | 'chat_message'
    | 'rank_assigned'
    | 'system';
  title: string;
  message: string;
  targetKind?: 'pack' | 'video' | 'wiki' | 'youtuber' | 'texture-gen' | 'chat' | 'meeting';
  targetId?: string;
  roomId?: string;
  senderUserId?: string;
  recipientUserIds?: string[];
  status?: 'pending' | 'approved' | 'rejected';
  readBy: string[];
  createdAt: string;
}

export interface GiveawayEntry {
  id: string;
  userId?: string;
  username: string;
  packName: string;
  addedByAdmin?: boolean;
  createdAt: string;
}

export interface GiveawayWinner {
  username: string;
  packName: string;
  wonAt: string;
}

export interface GiveawayState {
  status: 'closed' | 'open' | 'paused';
  title: string;
  hostUserId?: string;
  hostUsername?: string;
  wheelBackgroundUrl?: string;
  wheelBackgroundColor?: string;
  packs: string[];
  entries: GiveawayEntry[];
  spinSeq: number;
  winnerIndex: number | null;
  lastWinner: GiveawayWinner | null;
  updatedAt: string;
}

export interface SpinWheelItem extends GiveawayState {
  id: string;
  createdAt: string;
}

export type WikiCategory =
  | 'Bloxd.io'
  | 'Mods & Packs'
  | 'BedWars'
  | 'Survival'
  | 'Tutorials'
  | 'Other';

export interface WikiArticle {
  id: string;
  title: string;
  category: WikiCategory;
  summary: string;
  content: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface YouTuberApplication {
  id: string;
  userId: string;
  username: string;
  displayName: string;
  channelUrl: string;
  subscriberCount: number;
  zayroVideoUrl: string;
  videoViewsCount: number;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface TextureGenApplication {
  id: string;
  userId: string;
  username: string;
  displayName: string;
  bloxdUsername: string;
  gemsAmount: number;
  proofImageUrl?: string;
  note?: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface MeetingRoom {
  id: string;
  title: string;
  description: string;
  mode: 'video' | 'audio';
  isOfficial?: boolean;
  createdBy: string;
  createdByUsername: string;
  chatRoomId?: string;
  createdAt: string;
}

export interface MeetingParticipant {
  socketId: string;
  userId: string;
  username: string;
  name: string;
  avatarUrl: string;
  audioEnabled: boolean;
  videoEnabled: boolean;
  screenSharing: boolean;
  handRaised: boolean;
  joinedAt: string;
}

export interface CallInvite {
  roomId: string;
  roomTitle: string;
  mode: 'video' | 'audio';
  callerId: string;
  callerName: string;
  callerUsername: string;
  callerAvatarUrl: string;
}

export interface LiveComment {
  id: string;
  streamId: string;
  userId: string;
  name: string;
  username: string;
  avatarUrl: string;
  text: string;
  createdAt: string;
}

export interface LiveStreamItem {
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
  viewerCount: number;
  startedAt: string;
  endedAt?: string;
  comments: LiveComment[];
}

export interface StudioTrophy {
  id: string;
  title: string;
  description: string;
  xpReward: number;
}

export const STUDIO_TROPHIES: StudioTrophy[] = [
  {
    id: 'First Login',
    title: 'First Login',
    description: 'Create an account and enter Zayro Studio.',
    xpReward: 50,
  },
  {
    id: 'Active Chatter',
    title: 'Active Chatter',
    description: 'Send a message in Official Lounge, groups, or DMs.',
    xpReward: 40,
  },
  {
    id: 'Mod Downloader',
    title: 'Mod Downloader',
    description: 'Download a Mod, Schematic, or Texture Pack from the hub.',
    xpReward: 50,
  },
  {
    id: 'Video Collector',
    title: 'Video Collector',
    description: 'Save a Bloxd.io showcase video to your collection.',
    xpReward: 40,
  },
  {
    id: 'Creator Contributor',
    title: 'Creator Contributor',
    description: 'Publish a community post, video, or resource pack.',
    xpReward: 75,
  },
  {
    id: 'Voxel Dash Pro',
    title: 'Voxel Dash Pro',
    description: 'Score 500+ points in Zayro’s Voxel Dash mini-game.',
    xpReward: 120,
  },
  {
    id: 'Melon Slicer',
    title: 'Melon Slicer',
    description: 'Score 300+ points in Bloxd Melon Slices.',
    xpReward: 100,
  },
];

export interface SavedAnimationProject {
  id: string;
  title: string;
  episodePart: string;
  description: string;
  durationSec: number;
  startOffsetSec: number;
  actorCount: number;
  projectJson: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  isBuiltin?: boolean;
}

