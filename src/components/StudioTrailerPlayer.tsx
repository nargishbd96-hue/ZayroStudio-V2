import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Award,
  BookOpen,
  Box,
  Boxes,
  Check,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Clock,
  Code2,
  Crown,
  Dice5,
  Download,
  Eye,
  Film,
  Flame,
  Gamepad2,
  Gift,
  Globe,
  Layers,
  Link2,
  Lock,
  Maximize2,
  Megaphone,
  Minimize2,
  Monitor,
  MousePointer2,
  Palette,
  Pause,
  Play,
  Radio,
  Repeat,
  RotateCcw,
  Search,
  Share2,
  Shield,
  Smartphone,
  Sparkles,
  Swords,
  Target,
  Trophy,
  Users,
  Video,
  Volume2,
  VolumeX,
  WifiOff,
  Zap,
} from 'lucide-react';
import { recordTrailerCompletion, recordTrailerPlay } from '../lib/studioAnalytics';

export interface TrailerChapter {
  id: string;
  number: string;
  title: string;
  shortLabel: string;
  start: number;
  end: number;
  accent: string;
  stepGuide: string;
  shortcutUrl: string;
}

export interface TrailerSubScene {
  id: string;
  chapterId: string;
  title: string;
  badge: string;
  start: number;
  end: number;
  accent: string;
  actionHint: string;
  shortcutUrl: string;
  camera: {
    scale: number;
    translateX: number;
    translateY: number;
    rotateX: number;
    rotateY: number;
  };
}

export const TOTAL_TRAILER_SECONDS = 450;

export const TRAILER_CHAPTERS: TrailerChapter[] = [
  {
    id: 'ch1-intro',
    number: '01',
    title: 'Epic Studio Opening & Vision',
    shortLabel: 'Intro',
    start: 0,
    end: 45,
    accent: '#00e5ff',
    stepGuide: 'Welcome to Zayro Studio v2.0 — the ultimate Bloxd.io creation & gaming suite for creators and gamers.',
    shortcutUrl: 'zayro://hubs',
  },
  {
    id: 'ch2-home-tour',
    number: '02',
    title: 'Real Home Tour & zayro:// Protocol',
    shortLabel: 'Home Tour',
    start: 45,
    end: 95,
    accent: '#10b981',
    stepGuide: 'Tour the real home screen: top URL bar, instant search, 4 workspace hubs, and the 5th Featured Showcase hub.',
    shortcutUrl: 'zayro://offline_mode/bloxd_studio/creator_studio/texture_maker',
  },
  {
    id: 'ch3-modes-crown',
    number: '03',
    title: 'Offline vs. Online & Owner Crown System',
    shortLabel: 'Modes & Crown',
    start: 95,
    end: 145,
    accent: '#fbbf24',
    stepGuide: 'Switch between 100% Offline Mode (IndexedDB) and Online Mode; Golden Crown unlocked for @ZayroBangladeshYT.',
    shortcutUrl: 'zayro://online_mode/zayro_studio/profiles',
  },
  {
    id: 'ch4-bloxdcut-3d',
    number: '04',
    title: 'BloxdCut 3D Suite & Voxel Animation',
    shortLabel: 'BloxdCut 3D',
    start: 145,
    end: 200,
    accent: '#38bdf8',
    stepGuide: 'Stage multi-track 3D voxel movies, edit keyframes, convert 2D packs to .GLB, and unfold 64x64 skins.',
    shortcutUrl: 'zayro://offline_mode/bloxd_cut/animation_studio',
  },
  {
    id: 'ch5-games-hub',
    number: '05',
    title: 'Games Hub & 17+ HD Games Showcase',
    shortLabel: 'Games Hub',
    start: 200,
    end: 255,
    accent: '#f59e0b',
    stepGuide: 'Play Ludo King Arena, Carrom Board Pro with real physics, Chess Pro, and Laser Pointer continuous aim trainer.',
    shortcutUrl: 'zayro://offline_mode/games_hub/games',
  },
  {
    id: 'ch6-party-multiplayer',
    number: '06',
    title: 'Pass & Play Party & P2P Multiplayer',
    shortLabel: 'Party & P2P',
    start: 255,
    end: 310,
    accent: '#ec4899',
    stepGuide: 'Create room codes for 1–4P P2P Online battles; test sub-millisecond reflexes, Connect 4, and Spyfall.',
    shortcutUrl: 'zayro://online_mode/games_hub/games/party_duel_4p',
  },
  {
    id: 'ch7-creator-studio',
    number: '07',
    title: 'Texture Maker & Thumbnail Studio',
    shortLabel: 'Creator Studio',
    start: 310,
    end: 365,
    accent: '#2dd4bf',
    stepGuide: 'Paint pixel-art textures (16x–128x), export bulk ZIPs, design 16:9 YouTube thumbnails, and graph WorldCode.',
    shortcutUrl: 'zayro://offline_mode/bloxd_studio/creator_studio/thumbnail_maker',
  },
  {
    id: 'ch8-community-hub',
    number: '08',
    title: 'Lounge Chat, Giveaways & 200MB Hub',
    shortLabel: 'Community Hub',
    start: 365,
    end: 415,
    accent: '#a855f7',
    stepGuide: 'Official Lounge chat, spin the prize wheel for texture packs, browse wiki crafting recipes, and download packs.',
    shortcutUrl: 'zayro://online_mode/zayro_studio/giveaway',
  },
  {
    id: 'ch9-finale-credits',
    number: '09',
    title: 'Epic Finale & Hollywood End Credits',
    shortLabel: 'Finale & Credits',
    start: 415,
    end: TOTAL_TRAILER_SECONDS,
    accent: '#38bdf8',
    stepGuide: 'Full feature recap, live views counter, and rolling developer credits for @bloxd-ZayroYT and the community.',
    shortcutUrl: 'zayro://offline_mode/showcase',
  },
];

// 66 Fast-Paced Cinematic Sub-Scenes (Strictly 5–8 seconds each!)
export const TRAILER_SUB_SCENES: TrailerSubScene[] = [
  // Chapter 1: Intro (0 - 45s, 7 cuts)
  {
    id: 's1-1',
    chapterId: 'ch1-intro',
    title: 'Cyberpunk Studio Logo Reveal',
    badge: 'STUDIO REVEAL',
    start: 0,
    end: 6,
    accent: '#00e5ff',
    actionHint: 'PRESENTED BY ZAYRO STUDIOS',
    shortcutUrl: 'zayro://hubs',
    camera: { scale: 1.15, translateX: 0, translateY: 0, rotateX: 0, rotateY: 0 },
  },
  {
    id: 's1-2',
    chapterId: 'ch1-intro',
    title: 'Official Studio Showcase Thumbnail',
    badge: 'THUMBNAIL',
    start: 6,
    end: 13,
    accent: '#f59e0b',
    actionHint: 'THE BEST BLOXD TOOL FOREVER',
    shortcutUrl: 'zayro://hubs',
    camera: { scale: 1.22, translateX: 2, translateY: -3, rotateX: 2, rotateY: -3 },
  },
  {
    id: 's1-3',
    chapterId: 'ch1-intro',
    title: 'Real 3D Player Character Showcase',
    badge: '3D LOOK',
    start: 13,
    end: 20,
    accent: '#10b981',
    actionHint: 'AUTHENTIC BLOXD.IO SKINS',
    shortcutUrl: 'zayro://offline_mode/bloxd_studio/creator_studio/skin_wardrobe',
    camera: { scale: 1.18, translateX: -3, translateY: 2, rotateX: 3, rotateY: 3 },
  },
  {
    id: 's1-4',
    chapterId: 'ch1-intro',
    title: '16:9 PC vs 9:16 Mobile Viewport',
    badge: 'RESPONSIVE',
    start: 20,
    end: 26,
    accent: '#38bdf8',
    actionHint: 'FULL MULTI-DEVICE SUPPORT',
    shortcutUrl: 'zayro://hubs',
    camera: { scale: 1.08, translateX: 0, translateY: 0, rotateX: 0, rotateY: 0 },
  },
  {
    id: 's1-5',
    chapterId: 'ch1-intro',
    title: '100% Offline Standalone Architecture',
    badge: 'OFFLINE READY',
    start: 26,
    end: 33,
    accent: '#ec4899',
    actionHint: 'ZERO SERVER · 0ms LATENCY',
    shortcutUrl: 'zayro://offline_mode/hubs',
    camera: { scale: 1.14, translateX: 0, translateY: 3, rotateX: 2, rotateY: 0 },
  },
  {
    id: 's1-6',
    chapterId: 'ch1-intro',
    title: '4 Workspace Hubs Teaser',
    badge: 'ECOSYSTEM',
    start: 33,
    end: 39,
    accent: '#a855f7',
    actionHint: 'CREATOR · 3D · GAMES · LOUNGE',
    shortcutUrl: 'zayro://hubs',
    camera: { scale: 1.16, translateX: 0, translateY: -2, rotateX: -1, rotateY: 2 },
  },
  {
    id: 's1-7',
    chapterId: 'ch1-intro',
    title: 'zayro:// Protocol Countdown',
    badge: 'LAUNCHING',
    start: 39,
    end: 45,
    accent: '#00e5ff',
    actionHint: 'READY · 3 · 2 · 1 · GO',
    shortcutUrl: 'zayro://hubs',
    camera: { scale: 1.25, translateX: 0, translateY: 0, rotateX: 0, rotateY: 0 },
  },

  // Chapter 2: Real Home Tour (45 - 95s, 7 cuts)
  {
    id: 's2-1',
    chapterId: 'ch2-home-tour',
    title: 'Real Home Dashboard & Navbar',
    badge: 'LIVE UI',
    start: 45,
    end: 52,
    accent: '#10b981',
    actionHint: 'TOP NAVBAR & LAYOUT',
    shortcutUrl: 'zayro://hubs',
    camera: { scale: 1.05, translateX: 0, translateY: 0, rotateX: 0, rotateY: 0 },
  },
  {
    id: 's2-2',
    chapterId: 'ch2-home-tour',
    title: 'Spotlight: The Real zayro:// URL Bar',
    badge: 'URL BAR',
    start: 52,
    end: 59,
    accent: '#00e5ff',
    actionHint: 'TYPE ANY STUDIO SHORTCUT',
    shortcutUrl: 'zayro://offline_mode/bloxd_studio/creator_studio/texture_maker',
    camera: { scale: 1.24, translateX: 0, translateY: 14, rotateX: 3, rotateY: 0 },
  },
  {
    id: 's2-3',
    chapterId: 'ch2-home-tour',
    title: 'Spotlight: Instant App Search (Ctrl+K)',
    badge: 'SEARCH',
    start: 59,
    end: 66,
    accent: '#fbbf24',
    actionHint: 'FIND ANY GAME OR TOOL',
    shortcutUrl: 'zayro://hubs',
    camera: { scale: 1.22, translateX: 0, translateY: 8, rotateX: 2, rotateY: 0 },
  },
  {
    id: 's2-4',
    chapterId: 'ch2-home-tour',
    title: 'Hub Card 1: BloxdCut 3D Suite',
    badge: 'HUB 1',
    start: 66,
    end: 73,
    accent: '#38bdf8',
    actionHint: 'LAUNCH 3D ANIMATOR',
    shortcutUrl: 'zayro://offline_mode/bloxd_cut/animation_studio',
    camera: { scale: 1.18, translateX: -12, translateY: -4, rotateX: 1, rotateY: 3 },
  },
  {
    id: 's2-5',
    chapterId: 'ch2-home-tour',
    title: 'Hub Card 2: Bloxd Studio',
    badge: 'HUB 2',
    start: 73,
    end: 80,
    accent: '#10b981',
    actionHint: 'TEXTURES & SKINS',
    shortcutUrl: 'zayro://offline_mode/bloxd_studio',
    camera: { scale: 1.18, translateX: -4, translateY: -4, rotateX: 1, rotateY: 1 },
  },
  {
    id: 's2-6',
    chapterId: 'ch2-home-tour',
    title: 'Hub Card 3: Games Hub (17+ Games)',
    badge: 'HUB 3',
    start: 80,
    end: 87,
    accent: '#f59e0b',
    actionHint: '17 HD GAMES',
    shortcutUrl: 'zayro://offline_mode/games_hub/games',
    camera: { scale: 1.18, translateX: 12, translateY: -4, rotateX: 1, rotateY: -3 },
  },
  {
    id: 's2-7',
    chapterId: 'ch2-home-tour',
    title: 'Hub Card 5: Featured Trailer & Analytics',
    badge: 'HUB 5',
    start: 87,
    end: 95,
    accent: '#ec4899',
    actionHint: 'LIVE VIEWS & TUTORIAL',
    shortcutUrl: 'zayro://offline_mode/showcase',
    camera: { scale: 1.22, translateX: 0, translateY: -16, rotateX: 2, rotateY: 0 },
  },

  // Chapter 3: Modes & Crown (95 - 145s, 7 cuts)
  {
    id: 's3-1',
    chapterId: 'ch3-modes-crown',
    title: 'Header Navigation & Mode Toggle',
    badge: 'HEADER',
    start: 95,
    end: 102,
    accent: '#fbbf24',
    actionHint: 'APP HEADER NAVIGATION',
    shortcutUrl: 'zayro://online_mode/zayro_studio/profiles',
    camera: { scale: 1.2, translateX: 0, translateY: 15, rotateX: 2, rotateY: 0 },
  },
  {
    id: 's3-2',
    chapterId: 'ch3-modes-crown',
    title: '100% Offline Mode (IndexedDB)',
    badge: 'OFFLINE',
    start: 102,
    end: 109,
    accent: '#f59e0b',
    actionHint: 'LOCAL BROWSER STORAGE',
    shortcutUrl: 'zayro://offline_mode/hubs',
    camera: { scale: 1.15, translateX: -10, translateY: 0, rotateX: 1, rotateY: 2 },
  },
  {
    id: 's3-3',
    chapterId: 'ch3-modes-crown',
    title: 'Online Sync & P2P Rooms',
    badge: 'ONLINE',
    start: 109,
    end: 116,
    accent: '#10b981',
    actionHint: 'MULTI-PLAYER ROOMS',
    shortcutUrl: 'zayro://online_mode/hubs',
    camera: { scale: 1.15, translateX: 10, translateY: 0, rotateX: 1, rotateY: -2 },
  },
  {
    id: 's3-4',
    chapterId: 'ch3-modes-crown',
    title: 'Spotlight: Owner Golden Crown',
    badge: 'OWNER CROWN',
    start: 116,
    end: 123,
    accent: '#fbbf24',
    actionHint: '@ZAYROBANGLADESHYT VERIFIED',
    shortcutUrl: 'zayro://online_mode/zayro_studio/profiles',
    camera: { scale: 1.3, translateX: 16, translateY: 18, rotateX: 3, rotateY: -3 },
  },
  {
    id: 's3-5',
    chapterId: 'ch3-modes-crown',
    title: 'User Profile & Role Badges',
    badge: 'ROLES',
    start: 123,
    end: 130,
    accent: '#38bdf8',
    actionHint: 'FOUNDER · ADMIN · VIP',
    shortcutUrl: 'zayro://online_mode/zayro_studio/profiles',
    camera: { scale: 1.16, translateX: 0, translateY: 4, rotateX: 2, rotateY: 0 },
  },
  {
    id: 's3-6',
    chapterId: 'ch3-modes-crown',
    title: 'Client-Side Safe Data Persistence',
    badge: 'PERSISTENCE',
    start: 130,
    end: 138,
    accent: '#a855f7',
    actionHint: 'NEVER LOSE YOUR SKINS',
    shortcutUrl: 'zayro://offline_mode/hubs',
    camera: { scale: 1.14, translateX: 0, translateY: 0, rotateX: 0, rotateY: 0 },
  },
  {
    id: 's3-7',
    chapterId: 'ch3-modes-crown',
    title: '60 FPS Ultra-Smooth Performance',
    badge: 'SPEED',
    start: 138,
    end: 145,
    accent: '#00e5ff',
    actionHint: 'LIGHTNING FAST ENGINE',
    shortcutUrl: 'zayro://hubs',
    camera: { scale: 1.2, translateX: 0, translateY: 0, rotateX: 0, rotateY: 0 },
  },

  // Chapter 4: BloxdCut 3D (145 - 200s, 8 cuts)
  {
    id: 's4-1',
    chapterId: 'ch4-bloxdcut-3d',
    title: 'BloxdCut 3D Multi-Track Timeline',
    badge: 'TIMELINE',
    start: 145,
    end: 152,
    accent: '#38bdf8',
    actionHint: 'NLE VOXEL STUDIO',
    shortcutUrl: 'zayro://offline_mode/bloxd_cut/animation_studio',
    camera: { scale: 1.12, translateX: 0, translateY: 4, rotateX: 2, rotateY: 0 },
  },
  {
    id: 's4-2',
    chapterId: 'ch4-bloxdcut-3d',
    title: '3D Character Turntable Orbit',
    badge: '3D ORBIT',
    start: 152,
    end: 159,
    accent: '#00e5ff',
    actionHint: 'REALTIME 3D LIGHTING',
    shortcutUrl: 'zayro://offline_mode/bloxd_cut/animation_studio',
    camera: { scale: 1.25, translateX: -12, translateY: 0, rotateX: 2, rotateY: 5 },
  },
  {
    id: 's4-3',
    chapterId: 'ch4-bloxdcut-3d',
    title: 'Bipedal Rigging & Pivot Points',
    badge: 'BONE RIG',
    start: 159,
    end: 166,
    accent: '#10b981',
    actionHint: 'HEAD · ARMS · TORSO · LEGS',
    shortcutUrl: 'zayro://offline_mode/bloxd_cut/animation_studio',
    camera: { scale: 1.2, translateX: 0, translateY: -2, rotateX: 1, rotateY: 0 },
  },
  {
    id: 's4-4',
    chapterId: 'ch4-bloxdcut-3d',
    title: 'Keyframe Scrubbing & Ghost Poses',
    badge: 'KEYFRAMES',
    start: 166,
    end: 173,
    accent: '#fbbf24',
    actionHint: 'SMOOTH INTERPOLATION',
    shortcutUrl: 'zayro://offline_mode/bloxd_cut/animation_studio',
    camera: { scale: 1.18, translateX: 10, translateY: 6, rotateX: 2, rotateY: -2 },
  },
  {
    id: 's4-5',
    chapterId: 'ch4-bloxdcut-3d',
    title: '64x64 Texture Unfolder & UV Map',
    badge: 'UV MAPPER',
    start: 173,
    end: 180,
    accent: '#ec4899',
    actionHint: 'AUTO 3D SKIN WRAPPER',
    shortcutUrl: 'zayro://offline_mode/bloxd_cut/animation_studio',
    camera: { scale: 1.15, translateX: 0, translateY: 0, rotateX: 0, rotateY: 0 },
  },
  {
    id: 's4-6',
    chapterId: 'ch4-bloxdcut-3d',
    title: 'Choreography: Walk, Slash & Victory',
    badge: 'POSES',
    start: 180,
    end: 187,
    accent: '#a855f7',
    actionHint: 'INSTANT PRESET MOTIONS',
    shortcutUrl: 'zayro://offline_mode/bloxd_cut/animation_studio',
    camera: { scale: 1.2, translateX: -6, translateY: 0, rotateX: 1, rotateY: 3 },
  },
  {
    id: 's4-7',
    chapterId: 'ch4-bloxdcut-3d',
    title: 'One-Click .GLB 3D Mesh Exporter',
    badge: '.GLB EXPORT',
    start: 187,
    end: 194,
    accent: '#10b981',
    actionHint: 'EXPORT FOR BLENDER & UNITY',
    shortcutUrl: 'zayro://offline_mode/bloxd_cut/animation_studio',
    camera: { scale: 1.25, translateX: 15, translateY: -12, rotateX: 2, rotateY: -2 },
  },
  {
    id: 's4-8',
    chapterId: 'ch4-bloxdcut-3d',
    title: 'Cinematic Camera Zoom into Games',
    badge: 'WARP TRANSITION',
    start: 194,
    end: 200,
    accent: '#f59e0b',
    actionHint: 'ENTERING GAMES HUB',
    shortcutUrl: 'zayro://offline_mode/games_hub/games',
    camera: { scale: 1.3, translateX: 0, translateY: 0, rotateX: 0, rotateY: 0 },
  },

  // Chapter 5: Games Hub (200 - 255s, 8 cuts)
  {
    id: 's5-1',
    chapterId: 'ch5-games-hub',
    title: 'Ludo King Arena (Roll 6 & Home Run)',
    badge: 'LUDO KING',
    start: 200,
    end: 207,
    accent: '#10b981',
    actionHint: '1-4P ONLINE & PASS PLAY',
    shortcutUrl: 'zayro://offline_mode/games_hub/games',
    camera: { scale: 1.25, translateX: -15, translateY: 2, rotateX: 2, rotateY: 3 },
  },
  {
    id: 's5-2',
    chapterId: 'ch5-games-hub',
    title: 'Carrom Board Pro (Real 2D Physics)',
    badge: 'CARROM PRO',
    start: 207,
    end: 214,
    accent: '#00e5ff',
    actionHint: 'POT THE QUEEN & COVER',
    shortcutUrl: 'zayro://offline_mode/games_hub/games',
    camera: { scale: 1.25, translateX: -5, translateY: 2, rotateX: 2, rotateY: 1 },
  },
  {
    id: 's5-3',
    chapterId: 'ch5-games-hub',
    title: 'Chess Pro (Grandmaster Arena)',
    badge: 'CHESS PRO',
    start: 214,
    end: 221,
    accent: '#a855f7',
    actionHint: 'DUAL CLOCKS & ELO',
    shortcutUrl: 'zayro://offline_mode/games_hub/games',
    camera: { scale: 1.25, translateX: 5, translateY: 2, rotateX: 2, rotateY: -1 },
  },
  {
    id: 's5-4',
    chapterId: 'ch5-games-hub',
    title: 'Laser Pointer Continuous Aim Trainer',
    badge: 'LASER AIM',
    start: 221,
    end: 228,
    accent: '#f43f5e',
    actionHint: '98.4% FPS ACCURACY',
    shortcutUrl: 'zayro://offline_mode/games_hub/games',
    camera: { scale: 1.25, translateX: 15, translateY: 2, rotateX: 2, rotateY: -3 },
  },
  {
    id: 's5-5',
    chapterId: 'ch5-games-hub',
    title: 'Cyberpunk Snake & Brick Breaker',
    badge: 'RETRO ARCADE',
    start: 228,
    end: 235,
    accent: '#2dd4bf',
    actionHint: 'NEON VOXEL PARTICLES',
    shortcutUrl: 'zayro://offline_mode/games_hub/games',
    camera: { scale: 1.15, translateX: 0, translateY: 0, rotateX: 0, rotateY: 0 },
  },
  {
    id: 's5-6',
    chapterId: 'ch5-games-hub',
    title: '2048 Voxel Merge & Connect 4 Ultra',
    badge: 'PUZZLES',
    start: 235,
    end: 242,
    accent: '#fbbf24',
    actionHint: 'BRAIN GAMES & DUELS',
    shortcutUrl: 'zayro://offline_mode/games_hub/games',
    camera: { scale: 1.16, translateX: 0, translateY: 0, rotateX: 0, rotateY: 0 },
  },
  {
    id: 's5-7',
    chapterId: 'ch5-games-hub',
    title: 'Flappy Bloxd & 3D Endless Runner',
    badge: 'MINI GAMES',
    start: 242,
    end: 249,
    accent: '#38bdf8',
    actionHint: 'DODGE OBSTACLES',
    shortcutUrl: 'zayro://offline_mode/games_hub/games',
    camera: { scale: 1.15, translateX: 0, translateY: 0, rotateX: 0, rotateY: 0 },
  },
  {
    id: 's5-8',
    chapterId: 'ch5-games-hub',
    title: '17+ HD Games Cyberpunk Mosaic',
    badge: 'ALL 17 GAMES',
    start: 249,
    end: 255,
    accent: '#f59e0b',
    actionHint: 'INSTANT CLICK & PLAY',
    shortcutUrl: 'zayro://offline_mode/games_hub/games',
    camera: { scale: 1.2, translateX: 0, translateY: 0, rotateX: 0, rotateY: 0 },
  },

  // Chapter 6: Party & Multiplayer (255 - 310s, 8 cuts)
  {
    id: 's6-1',
    chapterId: 'ch6-party-multiplayer',
    title: '4-Player Corner Reflex Battle',
    badge: 'REFLEX DUEL',
    start: 255,
    end: 262,
    accent: '#ec4899',
    actionHint: 'GREEN FLASH: TAP NOW (142ms)!',
    shortcutUrl: 'zayro://online_mode/games_hub/games/party_duel_4p',
    camera: { scale: 1.2, translateX: 0, translateY: 4, rotateX: 2, rotateY: 0 },
  },
  {
    id: 's6-2',
    chapterId: 'ch6-party-multiplayer',
    title: 'P2P WebRTC Room Codes (ZAYRO-4821)',
    badge: 'P2P ROOM',
    start: 262,
    end: 269,
    accent: '#00e5ff',
    actionHint: 'SHARE CODE & CONNECT',
    shortcutUrl: 'zayro://online_mode/games_hub/games',
    camera: { scale: 1.25, translateX: 0, translateY: -14, rotateX: 2, rotateY: 0 },
  },
  {
    id: 's6-3',
    chapterId: 'ch6-party-multiplayer',
    title: 'Spyfall: Secret Word Deduction',
    badge: 'SPYFALL',
    start: 269,
    end: 276,
    accent: '#a855f7',
    actionHint: 'FIND THE IMPOSTER',
    shortcutUrl: 'zayro://offline_mode/games_hub/games',
    camera: { scale: 1.16, translateX: -8, translateY: 0, rotateX: 1, rotateY: 2 },
  },
  {
    id: 's6-4',
    chapterId: 'ch6-party-multiplayer',
    title: 'Word Bomb: Detonation Challenge',
    badge: 'WORD BOMB',
    start: 276,
    end: 283,
    accent: '#f59e0b',
    actionHint: 'TYPE BEFORE EXPLOSION',
    shortcutUrl: 'zayro://offline_mode/games_hub/games',
    camera: { scale: 1.18, translateX: 8, translateY: 0, rotateX: 1, rotateY: -2 },
  },
  {
    id: 's6-5',
    chapterId: 'ch6-party-multiplayer',
    title: 'Truth or Dare Party Wheel',
    badge: 'TRUTH OR DARE',
    start: 283,
    end: 290,
    accent: '#ec4899',
    actionHint: 'SPIN FOR EPIC DARES',
    shortcutUrl: 'zayro://offline_mode/games_hub/games',
    camera: { scale: 1.2, translateX: 0, translateY: 2, rotateX: 1, rotateY: 0 },
  },
  {
    id: 's6-6',
    chapterId: 'ch6-party-multiplayer',
    title: 'Connect 4 Head-to-Head Duel',
    badge: 'CONNECT 4',
    start: 290,
    end: 297,
    accent: '#fbbf24',
    actionHint: 'GRAVITY DROP 4-IN-A-ROW',
    shortcutUrl: 'zayro://offline_mode/games_hub/games',
    camera: { scale: 1.22, translateX: 0, translateY: 0, rotateX: 0, rotateY: 0 },
  },
  {
    id: 's6-7',
    chapterId: 'ch6-party-multiplayer',
    title: 'Party Tournament Winner Podium',
    badge: 'PODIUM',
    start: 297,
    end: 304,
    accent: '#10b981',
    actionHint: 'CONFETTI CELEBRATION',
    shortcutUrl: 'zayro://online_mode/games_hub/games',
    camera: { scale: 1.2, translateX: 0, translateY: -2, rotateX: 1, rotateY: 0 },
  },
  {
    id: 's6-8',
    chapterId: 'ch6-party-multiplayer',
    title: 'Transition into Creator Studio',
    badge: 'BEAT DROP',
    start: 304,
    end: 310,
    accent: '#2dd4bf',
    actionHint: 'SWITCHING TO TOOLS',
    shortcutUrl: 'zayro://offline_mode/bloxd_studio/creator_studio/texture_maker',
    camera: { scale: 1.28, translateX: 0, translateY: 0, rotateX: 0, rotateY: 0 },
  },

  // Chapter 7: Creator Studio (310 - 365s, 8 cuts)
  {
    id: 's7-1',
    chapterId: 'ch7-creator-studio',
    title: 'Pixel Art Texture Grid (16x–128x)',
    badge: 'TEXTURE MAKER',
    start: 310,
    end: 317,
    accent: '#2dd4bf',
    actionHint: 'PRECISION PIXEL PENCIL',
    shortcutUrl: 'zayro://offline_mode/bloxd_studio/creator_studio/texture_maker',
    camera: { scale: 1.2, translateX: -10, translateY: 2, rotateX: 1, rotateY: 3 },
  },
  {
    id: 's7-2',
    chapterId: 'ch7-creator-studio',
    title: 'Live Painting: Emerald Pickaxe',
    badge: 'LIVE DRAW',
    start: 317,
    end: 324,
    accent: '#10b981',
    actionHint: 'INSTANT 3D HAND PREVIEW',
    shortcutUrl: 'zayro://offline_mode/bloxd_studio/creator_studio/texture_maker',
    camera: { scale: 1.25, translateX: -8, translateY: 0, rotateX: 2, rotateY: 2 },
  },
  {
    id: 's7-3',
    chapterId: 'ch7-creator-studio',
    title: '16:9 YouTube Thumbnail Maker',
    badge: 'THUMBNAIL STUDIO',
    start: 324,
    end: 331,
    accent: '#f59e0b',
    actionHint: '2560x1440 HD BANNERS',
    shortcutUrl: 'zayro://offline_mode/bloxd_studio/creator_studio/thumbnail_maker',
    camera: { scale: 1.18, translateX: 8, translateY: -2, rotateX: 1, rotateY: -2 },
  },
  {
    id: 's7-4',
    chapterId: 'ch7-creator-studio',
    title: 'Bloxd Nametag Maker & Clan Badges',
    badge: 'NAMETAGS',
    start: 331,
    end: 338,
    accent: '#38bdf8',
    actionHint: 'CUSTOM HEARTS & RANKS',
    shortcutUrl: 'zayro://offline_mode/bloxd_studio',
    camera: { scale: 1.22, translateX: 0, translateY: 4, rotateX: 2, rotateY: 0 },
  },
  {
    id: 's7-5',
    chapterId: 'ch7-creator-studio',
    title: '12 Unique Die-Cut Stickers Generator',
    badge: 'STICKERS',
    start: 338,
    end: 345,
    accent: '#ec4899',
    actionHint: 'HOLOGRAPHIC PNG EXPORT',
    shortcutUrl: 'zayro://offline_mode/bloxd_studio',
    camera: { scale: 1.18, translateX: 0, translateY: 0, rotateX: 0, rotateY: 0 },
  },
  {
    id: 's7-6',
    chapterId: 'ch7-creator-studio',
    title: 'Visual WorldCode Node Graph',
    badge: 'WORLDCODE',
    start: 345,
    end: 352,
    accent: '#a855f7',
    actionHint: 'NODE LOGIC TO JAVASCRIPT',
    shortcutUrl: 'zayro://offline_mode/bloxd_studio/code_studio',
    camera: { scale: 1.22, translateX: 6, translateY: 4, rotateX: 2, rotateY: -2 },
  },
  {
    id: 's7-7',
    chapterId: 'ch7-creator-studio',
    title: 'One-Click Bulk ZIP Texture Exporter',
    badge: 'BULK ZIP',
    start: 352,
    end: 360,
    accent: '#10b981',
    actionHint: 'BLOXD PACK COMPATIBLE',
    shortcutUrl: 'zayro://offline_mode/bloxd_studio/creator_studio/texture_maker',
    camera: { scale: 1.24, translateX: 14, translateY: -10, rotateX: 2, rotateY: -2 },
  },
  {
    id: 's7-8',
    chapterId: 'ch7-creator-studio',
    title: 'Camera Sweep into Community Hub',
    badge: 'SWEEP',
    start: 360,
    end: 365,
    accent: '#a855f7',
    actionHint: 'ENTERING LOUNGE & REWARDS',
    shortcutUrl: 'zayro://online_mode/zayro_studio/giveaway',
    camera: { scale: 1.3, translateX: 0, translateY: 0, rotateX: 0, rotateY: 0 },
  },

  // Chapter 8: Community Hub (365 - 415s, 7 cuts)
  {
    id: 's8-1',
    chapterId: 'ch8-community-hub',
    title: 'Official Community Lounge Live Chat',
    badge: 'LOUNGE CHAT',
    start: 365,
    end: 372,
    accent: '#a855f7',
    actionHint: 'COMMUNITY CONVERSATIONS',
    shortcutUrl: 'zayro://online_mode/zayro_studio/chat',
    camera: { scale: 1.2, translateX: -10, translateY: 2, rotateX: 1, rotateY: 2 },
  },
  {
    id: 's8-2',
    chapterId: 'ch8-community-hub',
    title: 'Prize Wheel Giveaway (Legendary Pack)',
    badge: 'GIVEAWAY WHEEL',
    start: 372,
    end: 379,
    accent: '#fbbf24',
    actionHint: 'SPIN FOR FREE SKINS',
    shortcutUrl: 'zayro://online_mode/zayro_studio/giveaway',
    camera: { scale: 1.26, translateX: 12, translateY: 0, rotateX: 2, rotateY: -2 },
  },
  {
    id: 's8-3',
    chapterId: 'ch8-community-hub',
    title: 'Bloxd.io Wiki & Crafting Encyclopedia',
    badge: 'WIKI & RECIPES',
    start: 379,
    end: 386,
    accent: '#38bdf8',
    actionHint: 'SEARCH CRAFTING RECIPES',
    shortcutUrl: 'zayro://offline_mode/zayro_studio/wiki',
    camera: { scale: 1.15, translateX: 0, translateY: 0, rotateX: 0, rotateY: 0 },
  },
  {
    id: 's8-4',
    chapterId: 'ch8-community-hub',
    title: '200MB Texture & Asset Pack Downloader',
    badge: '200MB PACKS',
    start: 386,
    end: 393,
    accent: '#10b981',
    actionHint: 'COMMUNITY PACK REPOSITORY',
    shortcutUrl: 'zayro://offline_mode/zayro_studio/resources',
    camera: { scale: 1.18, translateX: -4, translateY: 2, rotateX: 1, rotateY: 1 },
  },
  {
    id: 's8-5',
    chapterId: 'ch8-community-hub',
    title: 'Bedwars & Skywars Strategy Maps',
    badge: 'STRATEGY MAPS',
    start: 393,
    end: 400,
    accent: '#f59e0b',
    actionHint: 'TACTICAL BLUEPRINTS',
    shortcutUrl: 'zayro://offline_mode/bloxd_studio/strategy_board',
    camera: { scale: 1.2, translateX: 6, translateY: -2, rotateX: 1, rotateY: -1 },
  },
  {
    id: 's8-6',
    chapterId: 'ch8-community-hub',
    title: 'Built-in Screen Recorder & Voice Capture',
    badge: 'RECORDER',
    start: 400,
    end: 407,
    accent: '#f43f5e',
    actionHint: 'RECORD CLIPS IN-APP',
    shortcutUrl: 'zayro://offline_mode/bloxd_studio/screen_recorder',
    camera: { scale: 1.22, translateX: 0, translateY: 4, rotateX: 2, rotateY: 0 },
  },
  {
    id: 's8-7',
    chapterId: 'ch8-community-hub',
    title: 'Verified Creator Program (@bloxd-ZayroYT)',
    badge: 'PARTNER PROGRAM',
    start: 407,
    end: 415,
    accent: '#00e5ff',
    actionHint: 'SUPPORT BANGLADESH CREATORS',
    shortcutUrl: 'zayro://online_mode/zayro_studio/profiles',
    camera: { scale: 1.25, translateX: 0, translateY: 0, rotateX: 0, rotateY: 0 },
  },

  // Chapter 9: Finale & Credits (415 - 450s, 6 cuts)
  {
    id: 's9-1',
    chapterId: 'ch9-finale-credits',
    title: 'Real Local Studio Analytics Dashboard',
    badge: 'ANALYTICS',
    start: 415,
    end: 421,
    accent: '#10b981',
    actionHint: 'LIVE VIEWS & 7-DAY METRICS',
    shortcutUrl: 'zayro://offline_mode/showcase',
    camera: { scale: 1.2, translateX: -8, translateY: 2, rotateX: 1, rotateY: 2 },
  },
  {
    id: 's9-2',
    chapterId: 'ch9-finale-credits',
    title: 'The Complete 24-Feature Studio Wall',
    badge: 'FEATURE WALL',
    start: 421,
    end: 427,
    accent: '#00e5ff',
    actionHint: 'ALL-IN-ONE ECOSYSTEM',
    shortcutUrl: 'zayro://hubs',
    camera: { scale: 1.15, translateX: 0, translateY: 0, rotateX: 0, rotateY: 0 },
  },
  {
    id: 's9-3',
    chapterId: 'ch9-finale-credits',
    title: 'Hollywood-Style Rolling End Credits',
    badge: 'CREDITS',
    start: 427,
    end: 433,
    accent: '#fbbf24',
    actionHint: 'DIRECTED BY ZAYROBANGLADESHYT',
    shortcutUrl: 'zayro://offline_mode/showcase',
    camera: { scale: 1.18, translateX: 0, translateY: 4, rotateX: 2, rotateY: 0 },
  },
  {
    id: 's9-4',
    chapterId: 'ch9-finale-credits',
    title: 'Official Studio Thumbnail Presentation',
    badge: 'MASTER THUMBNAIL',
    start: 433,
    end: 439,
    accent: '#f59e0b',
    actionHint: 'THE ULTIMATE BLOXD SUITE',
    shortcutUrl: 'zayro://hubs',
    camera: { scale: 1.25, translateX: 0, translateY: 0, rotateX: 0, rotateY: 0 },
  },
  {
    id: 's9-5',
    chapterId: 'ch9-finale-credits',
    title: 'Universal zayro:// URL Shortcuts',
    badge: 'SHORTCUTS',
    start: 439,
    end: 445,
    accent: '#38bdf8',
    actionHint: 'COPY ANY URL TO LAUNCH',
    shortcutUrl: 'zayro://offline_mode/showcase',
    camera: { scale: 1.2, translateX: 0, translateY: 2, rotateX: 1, rotateY: 0 },
  },
  {
    id: 's9-6',
    chapterId: 'ch9-finale-credits',
    title: 'Studio Logo Slam & Launch Now',
    badge: 'FINALE SLAM',
    start: 445,
    end: 450,
    accent: '#00e5ff',
    actionHint: 'START CREATING & PLAYING',
    shortcutUrl: 'zayro://hubs',
    camera: { scale: 1.28, translateX: 0, translateY: 0, rotateX: 0, rotateY: 0 },
  },
];

// Continuous Procedural Cyberpunk Synthwave Music & SFX Engine
class EpicCyberpunkAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private isMusicPlaying = false;
  private noteIntervalId: number | null = null;
  private currentStep = 0;

  private chords = [
    [130.81, 155.56, 196.0, 233.08], // Cm7
    [103.83, 130.81, 155.56, 207.65], // Abmaj7
    [155.56, 196.0, 233.08, 293.66], // Ebmaj7
    [116.54, 146.83, 174.61, 233.08], // Bb7
  ];

  private ensure(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      if (!this.ctx) {
        this.ctx = new AC();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.85;
        this.masterGain.connect(this.ctx.destination);

        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = 0.22;
        this.musicGain.connect(this.masterGain);
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  public setMuted(muted: boolean) {
    if (!this.masterGain) return;
    this.masterGain.gain.setValueAtTime(muted ? 0.0001 : 0.85, this.ctx?.currentTime || 0);
  }

  public startMusic() {
    if (this.isMusicPlaying) return;
    const ctx = this.ensure();
    if (!ctx) return;
    this.isMusicPlaying = true;

    this.noteIntervalId = window.setInterval(() => {
      this.playArpStep();
    }, 220);
  }

  public stopMusic() {
    this.isMusicPlaying = false;
    if (this.noteIntervalId !== null) {
      window.clearInterval(this.noteIntervalId);
      this.noteIntervalId = null;
    }
  }

  private playArpStep() {
    const ctx = this.ensure();
    if (!ctx || !this.musicGain || !this.isMusicPlaying) return;
    const now = ctx.currentTime;
    const chordIdx = Math.floor(this.currentStep / 16) % this.chords.length;
    const chord = this.chords[chordIdx];
    const noteIdx = this.currentStep % chord.length;
    const freq = chord[noteIdx];

    const osc = ctx.createOscillator();
    const noteGain = ctx.createGain();

    osc.type = this.currentStep % 4 === 0 ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(freq, now);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(320, now + 0.22);

    noteGain.gain.setValueAtTime(0.18, now);
    noteGain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);

    osc.connect(filter);
    filter.connect(noteGain);
    noteGain.connect(this.musicGain);

    osc.start(now);
    osc.stop(now + 0.22);

    // Punchy Kick on steps 0, 4, 8, 12
    if (this.currentStep % 4 === 0) {
      this.playKick(now);
    }

    this.currentStep = (this.currentStep + 1) % 64;
  }

  private playKick(now: number) {
    if (!this.ctx || !this.musicGain) return;
    const kickOsc = this.ctx.createOscillator();
    const kickGain = this.ctx.createGain();

    kickOsc.frequency.setValueAtTime(150, now);
    kickOsc.frequency.exponentialRampToValueAtTime(38, now + 0.16);

    kickGain.gain.setValueAtTime(0.45, now);
    kickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    kickOsc.connect(kickGain);
    kickGain.connect(this.musicGain);

    kickOsc.start(now);
    kickOsc.stop(now + 0.18);
  }

  public whoosh() {
    const ctx = this.ensure();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(70, now + 0.28);

    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    osc.connect(g);
    g.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.29);
  }

  public click() {
    const ctx = this.ensure();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(950, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.05);

    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(g);
    g.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.055);
  }

  public bassDrop() {
    const ctx = this.ensure();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.7);

    g.gain.setValueAtTime(0.45, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.75);

    osc.connect(g);
    g.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.76);
  }

  public victoryChime() {
    const ctx = this.ensure();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const t = now + idx * 0.08;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);

      osc.connect(g);
      g.connect(this.masterGain!);

      osc.start(t);
      osc.stop(t + 0.29);
    });
  }
}

const epicAudio = new EpicCyberpunkAudioEngine();

function clamp(v: number, min = 0, max = 1): number {
  return Math.max(min, Math.min(max, v));
}

function easeInOut(t: number): number {
  const x = clamp(t);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

export interface StudioTrailerPlayerProps {
  totalAppViews: number;
  onLaunchUrl?: (url: string) => void;
  onOpenTutorial?: () => void;
  onOpenAnalytics?: () => void;
}

export const StudioTrailerPlayer: React.FC<StudioTrailerPlayerProps> = ({
  totalAppViews,
  onLaunchUrl,
  onOpenTutorial,
  onOpenAnalytics,
}) => {
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState<0.75 | 1 | 1.5 | 2 | 4>(1);
  const [loop, setLoop] = useState(true);
  const [proBlur, setProBlur] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hasStartedAnalytics, setHasStartedAnalytics] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const lastTickRef = useRef<number>(0);
  const prevSubSceneIdRef = useRef<string>('s1-1');

  // Active Chapter
  const currentChapter = useMemo(() => {
    return (
      TRAILER_CHAPTERS.find((c) => time >= c.start && time < c.end) ||
      TRAILER_CHAPTERS[TRAILER_CHAPTERS.length - 1]
    );
  }, [time]);

  // Active 5–8 Second Sub-Scene
  const currentSubScene = useMemo(() => {
    return (
      TRAILER_SUB_SCENES.find((s) => time >= s.start && time < s.end) ||
      TRAILER_SUB_SCENES[TRAILER_SUB_SCENES.length - 1]
    );
  }, [time]);

  const currentSubIndex = useMemo(() => {
    const idx = TRAILER_SUB_SCENES.findIndex((s) => s.id === currentSubScene.id);
    return idx >= 0 ? idx : 0;
  }, [currentSubScene]);

  const subSceneProgress = useMemo(() => {
    const span = Math.max(0.1, currentSubScene.end - currentSubScene.start);
    return clamp((time - currentSubScene.start) / span);
  }, [currentSubScene, time]);

  // Techno Motion Blur Pulse on each fast cut (every 5-8s)
  const blurPulse = useMemo(() => {
    if (!proBlur) return 0;
    const sinceStart = time - currentSubScene.start;
    const tillEnd = currentSubScene.end - time;
    if (sinceStart < 0.45) return clamp(1 - sinceStart / 0.45);
    if (tillEnd < 0.35) return clamp(1 - tillEnd / 0.35);
    return 0;
  }, [proBlur, time, currentSubScene]);

  // Synchronized audio cue on every sub-scene transition (every 5–8 seconds!)
  useEffect(() => {
    if (!playing || muted) return;
    if (prevSubSceneIdRef.current !== currentSubScene.id) {
      prevSubSceneIdRef.current = currentSubScene.id;
      if (currentSubScene.id === 's1-1' || currentSubScene.id === 's9-6') {
        epicAudio.bassDrop();
      } else if (
        currentSubScene.id === 's3-4' ||
        currentSubScene.id === 's6-1' ||
        currentSubScene.id === 's7-7' ||
        currentSubScene.id === 's8-2'
      ) {
        epicAudio.victoryChime();
      } else {
        epicAudio.whoosh();
      }
    }
  }, [playing, muted, currentSubScene.id]);

  // High precision RAF loop
  useEffect(() => {
    if (!playing) {
      epicAudio.stopMusic();
      return;
    }
    epicAudio.startMusic();
    epicAudio.setMuted(muted);

    lastTickRef.current = performance.now();
    let animId: number;

    const tick = (now: number) => {
      const dt = Math.min(0.12, (now - lastTickRef.current) / 1000);
      lastTickRef.current = now;

      setTime((prev) => {
        const next = prev + dt * speed;
        if (next >= TOTAL_TRAILER_SECONDS) {
          recordTrailerCompletion();
          if (loop) {
            prevSubSceneIdRef.current = '';
            return 0;
          }
          setPlaying(false);
          return TOTAL_TRAILER_SECONDS;
        }
        return next;
      });
      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(animId);
      epicAudio.stopMusic();
    };
  }, [playing, speed, loop, muted]);

  useEffect(() => {
    epicAudio.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    const handleFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const togglePlay = useCallback(() => {
    if (!playing) {
      if (time >= TOTAL_TRAILER_SECONDS - 0.2) {
        setTime(0);
        prevSubSceneIdRef.current = '';
      }
      if (!hasStartedAnalytics) {
        setHasStartedAnalytics(true);
        recordTrailerPlay();
      }
      if (!muted) {
        if (time < 1) epicAudio.bassDrop();
        else epicAudio.click();
      }
      setPlaying(true);
    } else {
      setPlaying(false);
    }
  }, [playing, time, hasStartedAnalytics, muted]);

  const jumpTo = (targetSec: number) => {
    setTime(clamp(targetSec, 0, TOTAL_TRAILER_SECONDS));
    if (!muted) epicAudio.click();
  };

  const handlePrevSubScene = () => {
    const targetIdx = Math.max(0, currentSubIndex - 1);
    jumpTo(TRAILER_SUB_SCENES[targetIdx].start + 0.05);
  };

  const handleNextSubScene = () => {
    const targetIdx = Math.min(TRAILER_SUB_SCENES.length - 1, currentSubIndex + 1);
    jumpTo(TRAILER_SUB_SCENES[targetIdx].start + 0.05);
  };

  const handleRestart = () => {
    setTime(0);
    prevSubSceneIdRef.current = '';
    setPlaying(true);
    recordTrailerPlay();
    if (!muted) epicAudio.bassDrop();
  };

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await containerRef.current?.requestFullscreen?.();
    } catch {
      // ignore rejection in iframe
    }
  };

  // Dynamic Camera Style interpolated per 5–8 second cut
  const cameraStyle = useMemo(() => {
    const cam = currentSubScene.camera;
    const p = subSceneProgress;
    const scale = cam.scale + (p - 0.5) * 0.04;
    const tx = cam.translateX + (p - 0.5) * 1.5;
    const ty = cam.translateY + (p - 0.5) * 1.5;
    const rx = cam.rotateX;
    const ry = cam.rotateY + (p - 0.5) * 2;

    return {
      transform: `perspective(1200px) scale(${scale.toFixed(3)}) translate(${tx.toFixed(1)}%, ${ty.toFixed(1)}%) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`,
      filter:
        blurPulse > 0.06
          ? `blur(${(blurPulse * 12).toFixed(1)}px) brightness(${(1 + blurPulse * 0.4).toFixed(2)}) saturate(${(1 + blurPulse * 0.45).toFixed(2)})`
          : 'none',
    };
  }, [currentSubScene, subSceneProgress, blurPulse]);

  // Real Animated Mouse Cursor Coordinates (percentage) per cut
  const cursor = useMemo(() => {
    const p = subSceneProgress;
    switch (currentSubScene.id) {
      case 's2-2': // URL Bar typing
        return { visible: true, x: 50 + p * 20, y: 38, clicking: p > 0.75, label: 'GO →' };
      case 's2-3': // Search Bar
        return { visible: true, x: 50, y: 46, clicking: p > 0.4 && p < 0.7, label: 'SEARCH' };
      case 's2-7': // Hub 5
        return { visible: true, x: 70, y: 84, clicking: p > 0.5 && p < 0.8, label: 'SHOWCASE' };
      case 's3-1': // Mode switch
        return { visible: true, x: 74, y: 16, clicking: p > 0.4 && p < 0.7, label: 'SWITCH MODE' };
      case 's3-4': // Crown
        return { visible: true, x: 92, y: 16, clicking: true, label: 'OWNER CROWN' };
      case 's4-2': // 3D turntable
        return { visible: true, x: 35 + Math.sin(p * Math.PI * 2) * 15, y: 55, clicking: true, label: '360° ORBIT' };
      case 's4-7': // GLB Export
        return { visible: true, x: 88, y: 18, clicking: p > 0.4 && p < 0.7, label: 'EXPORT .GLB' };
      case 's5-1': // Ludo roll
        return { visible: true, x: 26, y: 64, clicking: p > 0.3 && p < 0.6, label: 'ROLL 6!' };
      case 's5-2': // Carrom strike
        return { visible: true, x: 48, y: 62, clicking: p > 0.4 && p < 0.7, label: 'STRIKE' };
      case 's5-4': // Laser Aim
        return { visible: true, x: 75 + Math.sin(p * 8) * 8, y: 55 + Math.cos(p * 8) * 8, clicking: true, label: 'AIM RETICLE' };
      case 's6-1': // Reflex Tap
        return { visible: true, x: 30, y: 65, clicking: p > 0.4 && p < 0.65, label: 'TAP 142ms!' };
      case 's7-2': // Paint
        return { visible: true, x: 30 + (p % 0.3) * 20, y: 50 + Math.sin(p * 6) * 6, clicking: true, label: 'PIXEL DRAW' };
      case 's8-2': // Wheel
        return { visible: true, x: 75, y: 58, clicking: p > 0.3 && p < 0.6, label: 'SPIN WHEEL!' };
      default:
        return { visible: false, x: 50, y: 50, clicking: false, label: '' };
    }
  }, [currentSubScene.id, subSceneProgress]);

  const formatTime = (secs: number) => {
    const s = Math.floor(secs);
    const m = Math.floor(s / 60);
    const rem = String(s % 60).padStart(2, '0');
    return `${m}:${rem}`;
  };

  const progressPercent = (time / TOTAL_TRAILER_SECONDS) * 100;
  const subDuration = Math.round(currentSubScene.end - currentSubScene.start);

  return (
    <div ref={containerRef} className="space-y-3 bg-[#050a10] rounded-2xl">
      {/* 16:9 Cinema Viewport Stage */}
      <div
        className="relative w-full aspect-video rounded-2xl overflow-hidden border border-cyan-400/40 bg-[#03070e] shadow-[0_20px_70px_rgba(0,229,255,0.18)] select-none cursor-pointer"
        onClick={togglePlay}
      >
        {/* Dynamic 3D Ken Burns Camera Stage */}
        <div
          className="absolute inset-0 transition-transform duration-200 ease-out origin-center"
          style={cameraStyle}
        >
          {/* Cyberpunk Grid Background */}
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_15%_15%,rgba(0,229,255,0.24),transparent_50%),radial-gradient(ellipse_at_85%_85%,rgba(16,185,129,0.22),transparent_50%),radial-gradient(ellipse_at_50%_50%,#071422_0%,#02050a_100%)]" />
          <div className="absolute inset-0 opacity-25 bg-[linear-gradient(to_right,rgba(34,211,238,0.2)_1px,transparent_1px),linear-gradient(to_bottom,rgba(34,211,238,0.2)_1px,transparent_1px)] bg-[size:32px_32px]" />

          {/* ========================================================= */}
          {/* CHAPTER 1 SUB-SCENES (0 - 45s, 5-8s cuts)                */}
          {/* ========================================================= */}
          {currentSubScene.id === 's1-1' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center space-y-3">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-cyan-400 via-emerald-400 to-indigo-600 p-1 flex items-center justify-center shadow-[0_0_40px_rgba(0,229,255,0.7)] animate-pulse">
                <span className="font-display text-2xl sm:text-4xl font-black text-slate-950">Z</span>
              </div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/20 border border-cyan-400/70 text-[10px] sm:text-xs font-mono font-black text-cyan-300">
                <Sparkles className="w-3.5 h-3.5" />
                PRESENTED BY ZAYRO STUDIOS · VERSION 2.0
              </div>
              <h1 className="font-display text-2xl sm:text-4xl md:text-5xl font-black text-white tracking-tight drop-shadow-[0_4px_30px_rgba(0,229,255,0.8)]">
                The Best Bloxd.io Tool Forever
              </h1>
            </div>
          )}

          {currentSubScene.id === 's1-2' && (
            <div className="absolute inset-0 flex items-center justify-center p-4">
              <img
                src="/assets/aistudio/image_f1ab0989.png"
                alt="Studio Thumbnail"
                className="w-full h-full object-cover rounded-xl border border-amber-400/60 shadow-[0_0_50px_rgba(251,191,36,0.5)]"
              />
              <div className="absolute bottom-6 left-6 px-3 py-1.5 rounded-lg bg-slate-950/90 border border-amber-400/80 text-amber-300 font-mono text-xs font-bold shadow-xl">
                ★ OFFICIAL STUDIO THUMBNAIL
              </div>
            </div>
          )}

          {currentSubScene.id === 's1-3' && (
            <div className="absolute inset-0 flex items-center justify-center p-4">
              <img
                src="/assets/aistudio/image_873c0f60.png"
                alt="3D Character Render"
                className="w-full h-full object-contain rounded-xl border border-emerald-400/60 shadow-[0_0_50px_rgba(16,185,129,0.5)]"
              />
              <div className="absolute bottom-6 right-6 px-3 py-1.5 rounded-lg bg-slate-950/90 border border-emerald-400/80 text-emerald-300 font-mono text-xs font-bold shadow-xl">
                ★ REAL 3D BLOXD CHARACTER &amp; SKINS
              </div>
            </div>
          )}

          {currentSubScene.id === 's1-4' && (
            <div className="absolute inset-0 flex items-center justify-center p-6 gap-6">
              <div className="w-60 aspect-video rounded-xl bg-[#091522] border-2 border-cyan-400 p-2 flex flex-col justify-between shadow-xl">
                <div className="flex items-center gap-1.5 text-cyan-300 text-[10px] font-bold">
                  <Monitor className="w-4 h-4" /> 16:9 PC Widescreen
                </div>
                <div className="h-14 rounded bg-cyan-950/50 border border-cyan-500/30 flex items-center justify-center text-[9px] font-mono text-cyan-200">
                  Full 4-Hub Workspace
                </div>
              </div>
              <div className="w-24 aspect-[9/16] rounded-xl bg-[#091522] border-2 border-emerald-400 p-2 flex flex-col justify-between shadow-xl">
                <div className="flex items-center gap-1 text-emerald-300 text-[9px] font-bold">
                  <Smartphone className="w-3.5 h-3.5" /> 9:16 Mob
                </div>
                <div className="h-20 rounded bg-emerald-950/50 border border-emerald-500/30 flex items-center justify-center text-[8px] font-mono text-emerald-200">
                  Touch UI
                </div>
              </div>
            </div>
          )}

          {currentSubScene.id === 's1-5' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-pink-500/20 border-2 border-pink-400 flex items-center justify-center text-pink-300 shadow-[0_0_30px_rgba(236,72,153,0.5)]">
                <WifiOff className="w-7 h-7" />
              </div>
              <h2 className="font-display text-xl sm:text-3xl font-black text-white">
                100% Offline Standalone PWA
              </h2>
              <div className="flex gap-2 text-[10px] font-mono font-bold">
                <span className="px-2.5 py-1 rounded bg-emerald-500/20 border border-emerald-400 text-emerald-300">✓ ZERO NODE.JS</span>
                <span className="px-2.5 py-1 rounded bg-cyan-500/20 border border-cyan-400 text-cyan-300">✓ INDEXEDDB STORAGE</span>
                <span className="px-2.5 py-1 rounded bg-amber-500/20 border border-amber-400 text-amber-300">✓ 0ms LATENCY</span>
              </div>
            </div>
          )}

          {currentSubScene.id === 's1-6' && (
            <div className="absolute inset-0 p-6 flex flex-col justify-center space-y-3">
              <div className="text-[10px] font-mono font-bold text-purple-300 text-center uppercase tracking-widest">
                4 Powerhouse Workspace Hubs
              </div>
              <div className="grid grid-cols-4 gap-2 max-w-2xl mx-auto w-full">
                {[
                  { name: 'BloxdCut 3D', icon: Clapperboard, color: 'border-cyan-400 text-cyan-300' },
                  { name: 'Bloxd Studio', icon: Sparkles, color: 'border-emerald-400 text-emerald-300' },
                  { name: 'Games Hub', icon: Gamepad2, color: 'border-amber-400 text-amber-300' },
                  { name: 'Community Lounge', icon: Megaphone, color: 'border-purple-400 text-purple-300' },
                ].map((h) => {
                  const Icon = h.icon;
                  return (
                    <div key={h.name} className={`p-3 rounded-xl bg-[#09131f] border ${h.color} text-center space-y-1 shadow-lg`}>
                      <Icon className="w-5 h-5 mx-auto" />
                      <div className="text-[10px] font-bold text-white truncate">{h.name}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {currentSubScene.id === 's1-7' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center space-y-3">
              <div className="text-xs font-mono font-bold text-cyan-300">Universal Protocol Initializing...</div>
              <div className="font-display text-4xl sm:text-6xl font-black text-white tracking-widest animate-pulse">
                zayro://start
              </div>
              <div className="text-xs font-mono text-emerald-400">LAUNCHING CHAPTER 2 · REAL HOME TOUR</div>
            </div>
          )}

          {/* ========================================================= */}
          {/* CHAPTER 2 SUB-SCENES (45 - 95s, 5-8s cuts)               */}
          {/* ========================================================= */}
          {currentChapter.id === 'ch2-home-tour' && (
            <div className="absolute inset-0 p-3 sm:p-5 flex flex-col justify-between bg-[#050a11]">
              {/* Real Top Bar */}
              <div className={`h-10 px-3 bg-[#080e14] border rounded-xl flex items-center justify-between gap-2 shrink-0 ${currentSubScene.id === 's2-1' ? 'border-cyan-400 shadow-[0_0_20px_rgba(0,229,255,0.4)]' : 'border-white/10'}`}>
                <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-amber-500/15 border border-amber-400/40 text-[10px] font-mono font-bold text-amber-300">
                  <WifiOff className="w-3 h-3" /> Offline Mode Active
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-[9px] font-semibold text-slate-300">Tutorial Box</span>
                  <span className="px-2 py-0.5 rounded bg-emerald-500 text-slate-950 text-[9px] font-bold">Download App</span>
                </div>
              </div>

              {/* Header + URL Bar + Search Box */}
              <div className="text-center space-y-2 py-1">
                <div className="inline-flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-cyan-400 to-emerald-400 p-0.5 flex items-center justify-center font-display text-xs font-black text-slate-950">
                    Z
                  </div>
                  <span className="font-display text-base sm:text-xl font-bold text-white tracking-tight">ZayroStudio</span>
                </div>

                {/* The REAL zayro:// URL Bar */}
                <div className={`w-full max-w-xl mx-auto rounded-xl p-1.5 flex items-center gap-1.5 transition-all ${currentSubScene.id === 's2-2' ? 'bg-[#071f28] border-2 border-emerald-400 shadow-[0_0_30px_rgba(16,185,129,0.7)] scale-105' : 'bg-[#07131d] border border-emerald-500/50'}`}>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-[9px] font-mono font-bold text-emerald-300">URL</span>
                  <span className="flex-1 font-mono text-[10px] sm:text-xs text-emerald-200 truncate text-left">
                    zayro://offline_mode/bloxd_studio/creator_studio/texture_maker
                  </span>
                  <span className="px-2.5 py-0.5 rounded bg-emerald-400 text-slate-950 text-[10px] font-black">Go →</span>
                </div>

                {/* Real Search Box */}
                <div className={`w-full max-w-xl mx-auto rounded-xl px-3 py-1 text-left text-[10px] flex items-center gap-2 transition-all ${currentSubScene.id === 's2-3' ? 'bg-slate-900 border-2 border-amber-400 text-white shadow-[0_0_24px_rgba(251,191,36,0.6)] scale-105' : 'bg-slate-950/80 border border-slate-800 text-slate-500'}`}>
                  <Search className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Search BloxdCut, Texture Maker, Ludo King, Tutorials... (Ctrl+K)</span>
                </div>
              </div>

              {/* 4 Workspace Hubs */}
              <div className="grid grid-cols-4 gap-2 py-1">
                {[
                  { id: 's2-4', title: 'BloxdCut 3D Suite', icon: Clapperboard, color: 'border-cyan-400 text-cyan-300' },
                  { id: 's2-5', title: 'Bloxd Studio', icon: Sparkles, color: 'border-emerald-400 text-emerald-300' },
                  { id: 's2-6', title: 'Games Hub', icon: Gamepad2, color: 'border-amber-400 text-amber-300' },
                  { id: 's2-other', title: 'Zayro Studio', icon: Megaphone, color: 'border-purple-400 text-purple-300' },
                ].map((hub) => {
                  const Icon = hub.icon;
                  const isHighlighted = currentSubScene.id === hub.id;
                  return (
                    <div key={hub.title} className={`rounded-xl bg-[#091522]/95 border p-2 text-left space-y-1 shadow-lg transition-all ${isHighlighted ? `${hub.color} border-2 scale-105 shadow-[0_0_24px_rgba(0,229,255,0.5)]` : 'border-slate-800 text-slate-400'}`}>
                      <Icon className="w-4 h-4" />
                      <div className="text-[10px] font-bold text-white truncate">{hub.title}</div>
                      <div className="text-[8px] font-mono text-slate-400">Launch →</div>
                    </div>
                  );
                })}
              </div>

              {/* 5th Hub Card: Featured Trailer & Analytics */}
              <div className={`rounded-xl p-2 flex items-center gap-3 transition-all ${currentSubScene.id === 's2-7' ? 'bg-gradient-to-r from-[#07243b] to-[#1a143b] border-2 border-pink-400 shadow-[0_0_36px_rgba(236,72,153,0.7)] scale-105' : 'bg-[#071728] border border-cyan-400/50'}`}>
                <div className="w-20 aspect-video rounded-lg overflow-hidden border border-cyan-400/50 shrink-0 bg-black">
                  <img src="/assets/aistudio/image_f1ab0989.png" alt="Thumbnail" className="w-full h-full object-cover" />
                </div>
                <div className="flex-1 min-w-0 text-left space-y-0.5">
                  <div className="text-[10px] font-bold text-white flex items-center gap-1.5 truncate">
                    <span>Trailer, Live Analytics &amp; Tutorial</span>
                    <span className="px-1.5 py-0.2 rounded bg-emerald-500/20 text-[8px] font-mono text-emerald-300">NEW HUB 5</span>
                  </div>
                  <div className="text-[9px] text-slate-300 truncate">
                    Watch the pro trailer, inspect real app views &amp; load all 45+ zayro:// URLs.
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <span className="px-2 py-1 rounded bg-cyan-400 text-slate-950 font-bold text-[9px]">Watch</span>
                  <span className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-300 text-[9px]">Stats</span>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* CHAPTER 3 SUB-SCENES (95 - 145s, 5-8s cuts)              */}
          {/* ========================================================= */}
          {currentChapter.id === 'ch3-modes-crown' && (
            <div className="absolute inset-0 p-4 flex flex-col justify-between bg-[#040912]">
              {/* Header Spotlight */}
              <div className={`h-12 px-3 bg-[#080e12] border rounded-xl flex items-center justify-between gap-2 shadow-2xl transition-all ${currentSubScene.id === 's3-1' || currentSubScene.id === 's3-4' ? 'border-amber-400 shadow-[0_0_30px_rgba(251,191,36,0.6)]' : 'border-slate-800'}`}>
                <div className="flex items-center gap-2">
                  <span className="font-display text-xs font-bold text-emerald-300">Zayro Studio</span>
                  <span className="text-slate-600">/</span>
                  <span className="text-[10px] text-slate-400">Settings</span>
                </div>

                <div className="flex items-center gap-2">
                  <span className={`px-2 py-1 rounded text-[9px] font-bold flex items-center gap-1 ${currentSubScene.id === 's3-2' ? 'bg-amber-500/30 border border-amber-400 text-amber-300 shadow-[0_0_15px_#f59e0b]' : 'bg-slate-900 text-slate-400'}`}>
                    <WifiOff className="w-3 h-3" /> Offline
                  </span>
                  <span className={`px-2 py-1 rounded text-[9px] font-bold flex items-center gap-1 ${currentSubScene.id === 's3-3' ? 'bg-emerald-500/30 border border-emerald-400 text-emerald-300 shadow-[0_0_15px_#10b981]' : 'bg-slate-900 text-slate-400'}`}>
                    <Globe className="w-3 h-3" /> Online Synced
                  </span>

                  {/* Owner Crown */}
                  <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-950 border transition-all ${currentSubScene.id === 's3-4' ? 'border-amber-400 shadow-[0_0_30px_rgba(251,191,36,0.9)] scale-110' : 'border-slate-700'}`}>
                    <div className="w-5 h-5 rounded bg-emerald-500/40 border border-emerald-400 overflow-hidden">
                      <img src="/assets/aistudio/zayro_main_avatar_e15aed66.png" alt="Avatar" className="w-full h-full object-cover" />
                    </div>
                    <span className="text-[10px] font-bold text-white">@ZayroBangladeshYT</span>
                    <Crown className="w-4 h-4 text-amber-400 fill-amber-400 animate-bounce" />
                  </div>
                </div>
              </div>

              {/* Subscene visual breakdown */}
              {currentSubScene.id === 's3-2' && (
                <div className="rounded-2xl bg-[#09151e]/90 border-2 border-amber-400 p-6 space-y-2 text-left max-w-xl mx-auto shadow-[0_0_40px_rgba(245,158,11,0.5)]">
                  <div className="flex items-center justify-between text-amber-300 font-mono font-bold text-xs">
                    <span>100% OFFLINE MODE</span>
                    <WifiOff className="w-5 h-5" />
                  </div>
                  <h3 className="font-display text-lg font-bold text-white">Zero Cloud Server Dependency</h3>
                  <p className="text-xs text-slate-200">
                    Skins, custom textures, and game high scores stay on your device via browser IndexedDB. Works on airplanes, subways, and zero-wifi areas.
                  </p>
                </div>
              )}

              {currentSubScene.id === 's3-3' && (
                <div className="rounded-2xl bg-[#09191e]/90 border-2 border-emerald-400 p-6 space-y-2 text-left max-w-xl mx-auto shadow-[0_0_40px_rgba(16,185,129,0.5)]">
                  <div className="flex items-center justify-between text-emerald-300 font-mono font-bold text-xs">
                    <span>ONLINE P2P MULTIPLAYER</span>
                    <Globe className="w-5 h-5" />
                  </div>
                  <h3 className="font-display text-lg font-bold text-white">PeerJS Zero-Server WebRTC</h3>
                  <p className="text-xs text-slate-200">
                    Connect directly to friends via short 6-letter room codes. Realtime data packets flow directly peer-to-peer with no backend lag.
                  </p>
                </div>
              )}

              {currentSubScene.id === 's3-4' && (
                <div className="rounded-2xl bg-gradient-to-r from-[#171206] to-[#251b04] border-2 border-amber-400 p-6 text-center space-y-2 max-w-xl mx-auto shadow-[0_0_60px_rgba(251,191,36,0.8)]">
                  <Crown className="w-10 h-10 text-amber-400 fill-amber-400 mx-auto" />
                  <h3 className="font-display text-xl font-bold text-white">Owner Golden Crown Protocol</h3>
                  <p className="text-xs text-amber-200">
                    Permanent Verified Creator Status unlocked exclusively for @ZayroBangladeshYT and studio administrators.
                  </p>
                </div>
              )}

              {currentSubScene.id === 's3-5' && (
                <div className="grid grid-cols-3 gap-3 max-w-xl mx-auto w-full">
                  {[
                    { role: 'FOUNDER', color: 'border-amber-400 text-amber-300', desc: 'Studio Lead' },
                    { role: 'ADMIN', color: 'border-cyan-400 text-cyan-300', desc: 'Moderation' },
                    { role: 'VIP CREATOR', color: 'border-purple-400 text-purple-300', desc: 'Verified' },
                  ].map((r) => (
                    <div key={r.role} className={`p-3 rounded-xl bg-slate-900 border ${r.color} text-center space-y-1`}>
                      <Award className="w-5 h-5 mx-auto" />
                      <div className="text-[10px] font-bold text-white">{r.role}</div>
                      <div className="text-[8px] font-mono text-slate-400">{r.desc}</div>
                    </div>
                  ))}
                </div>
              )}

              {currentSubScene.id === 's3-6' && (
                <div className="rounded-2xl bg-slate-900 border-2 border-purple-400 p-6 text-left max-w-xl mx-auto space-y-2 shadow-xl">
                  <div className="text-purple-300 font-mono text-xs font-bold">CLIENT STORAGE GUARANTEE</div>
                  <h3 className="text-white font-bold text-base">IndexedDB + LocalStorage Sync</h3>
                  <p className="text-xs text-slate-300">
                    Every pixel you paint, every animation frame, and every avatar look is auto-saved locally in real time.
                  </p>
                </div>
              )}

              {currentSubScene.id === 's3-7' && (
                <div className="rounded-2xl bg-slate-900 border-2 border-cyan-400 p-6 text-center max-w-xl mx-auto space-y-2 shadow-xl">
                  <div className="text-cyan-300 font-mono text-xs font-bold">60 FPS VOXEL PERFORMANCE</div>
                  <h3 className="text-white font-bold text-xl">Hardware-Accelerated WebGL</h3>
                  <p className="text-xs text-slate-300">
                    Runs at buttery-smooth 60 frames per second on laptops, PCs, tablets, and low-end mobile phones.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* ========================================================= */}
          {/* CHAPTER 4 SUB-SCENES (145 - 200s, 5-8s cuts)             */}
          {/* ========================================================= */}
          {currentChapter.id === 'ch4-bloxdcut-3d' && (
            <div className="absolute inset-0 p-4 flex flex-col justify-between bg-[#040a14]">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[9px] font-mono font-bold text-sky-400 uppercase">BloxdCut 3D Studio</div>
                  <h3 className="font-display text-sm sm:text-base font-bold text-white">{currentSubScene.title}</h3>
                </div>
                <span className="px-2.5 py-1 rounded bg-sky-400 text-slate-950 font-bold text-[10px]">
                  {currentSubScene.badge}
                </span>
              </div>

              {/* Interactive 3D Turntable / Bones / Timeline */}
              <div className="grid grid-cols-12 gap-3 my-auto h-[68%]">
                <div className="col-span-5 rounded-xl bg-[#071322] border border-sky-400/50 relative flex items-center justify-center overflow-hidden">
                  <div
                    className="w-16 h-20 rounded bg-gradient-to-br from-cyan-400 via-sky-500 to-indigo-600 shadow-[0_0_40px_rgba(56,189,248,0.8)] border border-white/60"
                    style={{
                      transform: `perspective(400px) rotateY(${(subSceneProgress * 360).toFixed(1)}deg) rotateX(10deg)`,
                    }}
                  />
                  <div className="absolute bottom-2 left-2 text-[8px] font-mono text-sky-200">
                    60 FPS BONE RIG
                  </div>
                </div>

                <div className="col-span-7 rounded-xl bg-[#08121f] border border-slate-700 p-2.5 flex flex-col justify-between text-left">
                  {['Camera Path', 'Head & Torso Pivot', 'Left/Right Arm Bones', 'Sword & Shield Attach'].map((track, idx) => (
                    <div key={track} className="space-y-0.5">
                      <div className="flex justify-between text-[8px] font-mono text-slate-300">
                        <span>{track}</span>
                        <span className="text-cyan-300">Keyframe {idx + 1}</span>
                      </div>
                      <div className="h-3 rounded bg-slate-900 relative overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-sky-400 to-cyan-500 rounded"
                          style={{ width: `${Math.round(30 + idx * 18 + subSceneProgress * 25)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                  <div className="h-1 bg-white rounded shadow-[0_0_10px_#fff]" />
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* CHAPTER 5 SUB-SCENES (200 - 255s, 5-8s cuts)             */}
          {/* ========================================================= */}
          {currentChapter.id === 'ch5-games-hub' && (
            <div className="absolute inset-0 p-4 flex flex-col justify-between bg-[#040810]">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[9px] font-mono font-bold text-amber-400 uppercase">Games Hub</div>
                  <h3 className="font-display text-sm sm:text-base font-bold text-white">{currentSubScene.title}</h3>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400 text-[10px] font-mono font-bold text-emerald-300">
                  {currentSubScene.badge}
                </span>
              </div>

              {/* 4 HD Game Boards with highlighted subscene */}
              <div className="grid grid-cols-4 gap-2 my-auto">
                {/* Ludo */}
                <div className={`rounded-xl bg-[#081520] p-2 space-y-1 text-left transition-all ${currentSubScene.id === 's5-1' ? 'border-2 border-emerald-400 shadow-[0_0_30px_rgba(16,185,129,0.7)] scale-105' : 'border border-slate-800'}`}>
                  <div className="text-[9px] font-mono font-bold text-emerald-300">LUDO KING (1–4P)</div>
                  <div className="w-full aspect-square rounded bg-[#0b221d] p-1 grid grid-cols-2 gap-1 border border-emerald-500/30">
                    <div className="bg-rose-500/40 rounded flex items-center justify-center font-bold text-[8px] text-white">RED</div>
                    <div className="bg-emerald-500/40 rounded flex items-center justify-center font-bold text-[8px] text-white">GREEN</div>
                    <div className="bg-cyan-500/40 rounded flex items-center justify-center font-bold text-[8px] text-white">BLUE</div>
                    <div className="bg-amber-500/40 rounded flex items-center justify-center font-bold text-[8px] text-white">YELLOW</div>
                  </div>
                  <div className="text-[8px] font-mono text-emerald-200">Roll: 6 · Online P2P</div>
                </div>

                {/* Carrom */}
                <div className={`rounded-xl bg-[#081520] p-2 space-y-1 text-left transition-all ${currentSubScene.id === 's5-2' ? 'border-2 border-cyan-400 shadow-[0_0_30px_rgba(0,229,255,0.7)] scale-105' : 'border border-slate-800'}`}>
                  <div className="text-[9px] font-mono font-bold text-cyan-300">CARROM PRO (2P)</div>
                  <div className="w-full aspect-square rounded bg-[#1f1912] border-2 border-amber-700/60 relative flex items-center justify-center">
                    <div className="w-4 h-4 rounded-full border border-amber-300/60 flex items-center justify-center">
                      <div className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                    </div>
                  </div>
                  <div className="text-[8px] font-mono text-cyan-200">2D Physics Pockets</div>
                </div>

                {/* Chess */}
                <div className={`rounded-xl bg-[#081520] p-2 space-y-1 text-left transition-all ${currentSubScene.id === 's5-3' ? 'border-2 border-purple-400 shadow-[0_0_30px_rgba(168,85,247,0.7)] scale-105' : 'border border-slate-800'}`}>
                  <div className="text-[9px] font-mono font-bold text-purple-300">CHESS PRO (2P)</div>
                  <div className="w-full aspect-square rounded bg-[#181126] border border-purple-500/30 grid grid-cols-4 gap-0.5 p-1">
                    {Array.from({ length: 16 }).map((_, i) => (
                      <div key={i} className={`rounded-sm ${i % 2 === 0 ? 'bg-purple-900/40' : 'bg-slate-900/60'}`} />
                    ))}
                  </div>
                  <div className="text-[8px] font-mono text-purple-200">Dual Timers &amp; ELO</div>
                </div>

                {/* Laser Aim */}
                <div className={`rounded-xl bg-[#081520] p-2 space-y-1 text-left transition-all ${currentSubScene.id === 's5-4' ? 'border-2 border-rose-400 shadow-[0_0_30px_rgba(244,63,94,0.7)] scale-105' : 'border border-slate-800'}`}>
                  <div className="text-[9px] font-mono font-bold text-rose-300">LASER AIM (FPS)</div>
                  <div className="w-full aspect-square rounded bg-[#1c0d16] border border-rose-500/30 relative flex items-center justify-center overflow-hidden">
                    <div className="w-4 h-4 rounded-full bg-rose-500 shadow-[0_0_16px_#f43f5e] animate-ping" />
                  </div>
                  <div className="text-[8px] font-mono text-rose-200">98.4% Accuracy</div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* CHAPTER 6 SUB-SCENES (255 - 310s, 5-8s cuts)             */}
          {/* ========================================================= */}
          {currentChapter.id === 'ch6-party-multiplayer' && (
            <div className="absolute inset-0 p-4 flex flex-col justify-between bg-[#090514]">
              {/* Online Room Bar */}
              <div className={`rounded-xl bg-[#120824] border p-2 flex items-center justify-between text-left transition-all ${currentSubScene.id === 's6-2' ? 'border-2 border-cyan-400 shadow-[0_0_30px_rgba(0,229,255,0.7)]' : 'border-pink-500/40'}`}>
                <div className="flex items-center gap-2">
                  <Radio className="w-4 h-4 text-pink-400 animate-pulse" />
                  <span className="font-mono text-[10px] sm:text-xs font-bold text-white">
                    ROOM CODE: <strong className="text-pink-300">ZAYRO-4821</strong>
                  </span>
                </div>
                <div className="flex items-center gap-1.5 font-mono text-[9px]">
                  <span className="px-2 py-0.5 rounded bg-pink-500 text-slate-950 font-bold">P1 Host</span>
                  <span className="px-2 py-0.5 rounded bg-emerald-500 text-slate-950 font-bold">P2 Guest</span>
                  <span className="px-2 py-0.5 rounded bg-cyan-500 text-slate-950 font-bold">P3</span>
                  <span className="px-2 py-0.5 rounded bg-amber-500 text-slate-950 font-bold">P4</span>
                </div>
              </div>

              {/* Reflex duel or party board */}
              <div className="grid grid-cols-2 gap-2 my-auto">
                {[
                  { name: 'P1 Cyan (Key Q)', score: '4 PTS', bg: 'bg-cyan-500/20 border-cyan-400' },
                  { name: 'P2 Amber (Key P)', score: '3 PTS', bg: 'bg-amber-500/20 border-amber-400' },
                  { name: 'P3 Green (Key Z)', score: '2 PTS', bg: 'bg-emerald-500/20 border-emerald-400' },
                  { name: 'P4 Rose (Key M)', score: '5 PTS', bg: 'bg-rose-500/20 border-rose-400' },
                ].map((p) => (
                  <div key={p.name} className={`rounded-xl border ${p.bg} p-3 flex items-center justify-between shadow-lg`}>
                    <span className="font-bold text-white text-xs">{p.name}</span>
                    <span className="font-mono font-black text-white text-base">{p.score}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* CHAPTER 7 SUB-SCENES (310 - 365s, 5-8s cuts)             */}
          {/* ========================================================= */}
          {currentChapter.id === 'ch7-creator-studio' && (
            <div className="absolute inset-0 p-4 flex flex-col justify-between bg-[#030e14]">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[9px] font-mono font-bold text-teal-300 uppercase">Creator Studio</div>
                  <h3 className="font-display text-sm sm:text-base font-bold text-white">{currentSubScene.title}</h3>
                </div>
                <span className="px-2.5 py-1 rounded bg-teal-400 text-slate-950 font-bold text-[10px]">
                  {currentSubScene.badge}
                </span>
              </div>

              {/* Texture painting or thumbnail editor */}
              <div className="grid grid-cols-12 gap-3 my-auto items-center">
                <div className="col-span-5 rounded-xl bg-[#061822] border border-teal-400/50 p-2 flex items-center justify-center">
                  <div className="grid grid-cols-8 gap-1">
                    {Array.from({ length: 64 }).map((_, i) => (
                      <div
                        key={i}
                        className="w-3.5 h-3.5 rounded-sm"
                        style={{
                          backgroundColor:
                            i === 27 || i === 28 || i === 35 || i === 36
                              ? '#22d3ee'
                              : i % 7 === 0
                                ? '#f59e0b'
                                : '#0a2330',
                        }}
                      />
                    ))}
                  </div>
                </div>

                <div className="col-span-7 space-y-2 text-left">
                  <div className="rounded-xl bg-[#071d28] border border-teal-500/30 p-2.5 space-y-1">
                    <div className="text-[10px] font-bold text-white">16:9 Thumbnail &amp; Banner Maker</div>
                    <div className="text-[9px] text-slate-300">Bloxd skin poses, custom text extrusions &amp; 2560x1440 YouTube banners.</div>
                  </div>
                  <div className="rounded-xl bg-[#071d28] border border-teal-500/30 p-2.5 space-y-1">
                    <div className="text-[10px] font-bold text-white">Visual WorldCode Studio</div>
                    <div className="text-[9px] text-slate-300">Node graph logic editor with instant JavaScript code generation.</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* CHAPTER 8 SUB-SCENES (365 - 415s, 5-8s cuts)             */}
          {/* ========================================================= */}
          {currentChapter.id === 'ch8-community-hub' && (
            <div className="absolute inset-0 p-4 flex flex-col justify-between bg-[#080517]">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[9px] font-mono font-bold text-purple-300 uppercase">Community &amp; Rewards</div>
                  <h3 className="font-display text-sm sm:text-base font-bold text-white">{currentSubScene.title}</h3>
                </div>
                <span className="px-2 py-0.5 rounded bg-purple-500 text-slate-950 font-bold text-[9px]">
                  {currentSubScene.badge}
                </span>
              </div>

              <div className="grid grid-cols-12 gap-3 my-auto items-center">
                <div className="col-span-5 rounded-xl bg-[#110926] border border-purple-400/50 p-2.5 space-y-1.5 text-left">
                  <div className="text-[9px] font-mono font-bold text-purple-300">OFFICIAL LOUNGE CHAT</div>
                  <div className="p-1.5 rounded bg-[#180e35] text-[9px] text-white">
                    <strong className="text-amber-400">@bloxd-ZayroYT:</strong> New giveaway is live! 👑🔥
                  </div>
                  <div className="p-1.5 rounded bg-[#180e35] text-[9px] text-white">
                    <strong className="text-cyan-400">@CreatorFan:</strong> Best Bloxd tool forever!!
                  </div>
                </div>

                <div className="col-span-7 rounded-xl bg-[#110926] border border-purple-400/50 p-3 text-center space-y-2">
                  <div className="text-[10px] font-bold text-white flex items-center justify-center gap-1.5">
                    <Gift className="w-4 h-4 text-purple-400" />
                    <span>Giveaway Spin Wheel</span>
                  </div>
                  <div className="w-20 h-20 mx-auto rounded-full border-4 border-amber-400 relative flex items-center justify-center bg-gradient-to-tr from-purple-600 to-amber-500 shadow-[0_0_24px_rgba(251,191,36,0.5)]">
                    <span className="text-[8px] font-black text-slate-950">VIP PACK</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* CHAPTER 9 SUB-SCENES (415 - 450s, 5-8s cuts)             */}
          {/* ========================================================= */}
          {currentChapter.id === 'ch9-finale-credits' && (
            <div className="absolute inset-0 p-5 flex flex-col items-center justify-center text-center bg-black/90">
              <img
                src="/assets/aistudio/image_f1ab0989.png"
                alt="Zayro Studio"
                className="absolute inset-0 w-full h-full object-cover opacity-20"
              />

              <div className="relative z-10 space-y-2 max-w-xl">
                <div className="text-[10px] font-mono font-black text-cyan-300 tracking-[0.25em] uppercase">
                  {currentSubScene.badge}
                </div>
                <h2 className="font-display text-2xl sm:text-4xl font-black text-white drop-shadow-[0_0_32px_rgba(0,229,255,0.7)]">
                  ZAYRO STUDIO v2.0
                </h2>

                <div className="py-2 space-y-1 text-[10px] sm:text-xs font-mono text-slate-300">
                  <div>CREATED &amp; DIRECTED BY: <strong className="text-amber-400">ZayroBangladeshYT</strong></div>
                  <div>LEAD ARCHITECT: <strong className="text-cyan-300">Zayro Studio Core</strong></div>
                  <div>SOUNDTRACK: <strong className="text-emerald-300">Procedural Cyberpunk Synthwave</strong></div>
                  <div>COMMUNITY: <strong className="text-purple-300">Bloxd.io Bangladesh &amp; Global Players</strong></div>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                  {onOpenAnalytics && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenAnalytics();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-bold shadow-lg"
                    >
                      Open Live Analytics ({totalAppViews.toLocaleString()} Views)
                    </button>
                  )}
                  {onOpenTutorial && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenTutorial();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/60 text-cyan-200 text-xs font-bold"
                    >
                      Open Tutorial Box
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Techno Motion Blur Flash on every 5–8s cut */}
        {blurPulse > 0.05 && (
          <div
            className="pointer-events-none absolute inset-0 z-20"
            style={{
              background: 'linear-gradient(90deg, rgba(0,229,255,0.35) 0%, transparent 20%, transparent 80%, rgba(16,185,129,0.35) 100%)',
              opacity: blurPulse * 0.95,
            }}
          />
        )}

        {/* Animated Mouse Cursor with Click Ripples */}
        {cursor.visible && (
          <div
            className="pointer-events-none absolute z-30 transition-all duration-200 ease-out"
            style={{
              left: `${cursor.x}%`,
              top: `${cursor.y}%`,
              transform: 'translate(-20%, -15%)',
            }}
          >
            {cursor.clicking && (
              <>
                <span className="absolute -inset-4 rounded-full border-2 border-cyan-300 animate-ping opacity-90" />
                <span className="absolute -inset-2 rounded-full bg-emerald-400/40 blur-md" />
                {cursor.label && (
                  <span className="absolute -top-6 left-4 px-1.5 py-0.5 rounded bg-cyan-400 text-slate-950 font-mono text-[8px] font-black whitespace-nowrap shadow-xl">
                    {cursor.label}
                  </span>
                )}
              </>
            )}
            <MousePointer2 className="w-6 h-6 text-white fill-cyan-400 drop-shadow-[0_0_14px_rgba(0,229,255,0.95)]" />
          </div>
        )}

        {/* Top HUD Chapter Badge + Sub-Scene Indicator */}
        <div className="pointer-events-none absolute top-3 left-3 right-3 flex items-center justify-between gap-2 z-20">
          <div className="flex items-center gap-1.5">
            <span
              className="px-2.5 py-1 rounded-md bg-slate-950/85 border text-[9px] sm:text-[10px] font-mono font-bold backdrop-blur-md"
              style={{ borderColor: `${currentChapter.accent}99`, color: currentChapter.accent }}
            >
              CH {currentChapter.number} · {currentChapter.shortLabel}
            </span>
            <span className="px-2 py-1 rounded-md bg-cyan-500/20 border border-cyan-400/60 text-[9px] sm:text-[10px] font-mono font-bold text-cyan-200 backdrop-blur-md">
              CUT {currentSubIndex + 1}/{TRAILER_SUB_SCENES.length} · {subDuration}s
            </span>
          </div>

          <span className="px-2.5 py-1 rounded-md bg-slate-950/85 border border-white/15 text-[9px] sm:text-[10px] font-mono text-slate-200 backdrop-blur-md">
            {formatTime(time)} / {formatTime(TOTAL_TRAILER_SECONDS)}
          </span>
        </div>

        {/* Floating Bottom Sub-Scene Feature Banner */}
        <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 z-20">
          <div className="px-3 py-1.5 rounded-lg bg-slate-950/90 border border-cyan-400/50 backdrop-blur-md text-left flex items-center gap-2 max-w-[80%]">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            <span className="text-[10px] sm:text-xs font-bold text-white truncate">
              {currentSubScene.title}
            </span>
            <span className="hidden sm:inline-block px-1.5 py-0.2 rounded bg-cyan-500/20 text-[9px] font-mono text-cyan-300">
              {currentSubScene.actionHint}
            </span>
          </div>
        </div>

        {/* Center Play Overlay when Paused */}
        {!playing && (
          <div className="absolute inset-0 z-40 bg-black/40 backdrop-blur-[2px] flex items-center justify-center">
            <div className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-display font-black text-sm sm:text-base shadow-[0_0_40px_rgba(0,229,255,0.6)] hover:scale-105 transition-transform">
              <Play className="w-5 h-5 fill-slate-950" />
              <span>{time > 0 && time < TOTAL_TRAILER_SECONDS ? 'Resume Trailer (7.5m)' : 'Play Fast-Paced Trailer (7.5m)'}</span>
            </div>
          </div>
        )}
      </div>

      {/* Pro Timeline Scrubber & Director Controls */}
      <div className="rounded-2xl bg-[#08121c] border border-cyan-500/25 p-3 space-y-2.5">
        {/* Scrubber with Chapter Markers */}
        <div
          className="relative h-2.5 rounded-full bg-slate-900 overflow-hidden cursor-pointer border border-white/10"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = clamp((e.clientX - rect.left) / rect.width);
            jumpTo(ratio * TOTAL_TRAILER_SECONDS);
          }}
        >
          <div
            className="h-full bg-gradient-to-r from-cyan-400 via-emerald-400 to-violet-400 shadow-[0_0_12px_rgba(34,211,238,0.7)]"
            style={{ width: `${progressPercent}%` }}
          />
          {TRAILER_CHAPTERS.map((ch) => (
            <div
              key={ch.id}
              className="absolute top-0 bottom-0 w-[2px] bg-white/40"
              style={{ left: `${(ch.start / TOTAL_TRAILER_SECONDS) * 100}%` }}
            />
          ))}
        </div>

        {/* Button Bar: Play, Prev/Next Cut, Restart, Mute, Loop, Speed, Blur, Fullscreen */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={togglePlay}
              className="tap-smooth inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-bold"
            >
              {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-slate-950" />}
              <span>{playing ? 'Pause' : 'Play'}</span>
            </button>

            {/* Quick Prev Cut (5–8s jump) */}
            <button
              type="button"
              onClick={handlePrevSubScene}
              className="tap-smooth p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300"
              title="Previous 5-8s scene cut"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            {/* Quick Next Cut (5–8s jump) */}
            <button
              type="button"
              onClick={handleNextSubScene}
              className="tap-smooth p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300"
              title="Next 5-8s scene cut"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleRestart}
              className="tap-smooth p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-amber-300"
              title="Restart from 0:00"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              className="tap-smooth p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200"
              title={muted ? 'Unmute Synthwave Soundtrack' : 'Mute Soundtrack'}
            >
              {muted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-400" />}
            </button>
            <button
              type="button"
              onClick={() => setLoop((l) => !l)}
              className={`tap-smooth p-1.5 rounded-lg border ${
                loop
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
              title="Toggle Loop"
            >
              <Repeat className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setProBlur((b) => !b)}
              className={`tap-smooth inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[10px] font-bold ${
                proBlur
                  ? 'bg-violet-500/20 border-violet-400/50 text-violet-200'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
              title="Toggle Techno Motion Blur on 5-8s cuts"
            >
              <Zap className="w-3 h-3" />
              <span>{proBlur ? 'Fast Cut Blur ON' : 'Crisp Mode'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const speeds: Array<0.75 | 1 | 1.5 | 2 | 4> = [0.75, 1, 1.5, 2, 4];
                const nextIdx = (speeds.indexOf(speed) + 1) % speeds.length;
                setSpeed(speeds[nextIdx]);
              }}
              className="tap-smooth px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-[10px] font-mono font-bold text-cyan-200"
              title="Speed up playback"
            >
              {speed}x
            </button>
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              className="tap-smooth p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200"
              title="Toggle Fullscreen"
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* 9 Clickable Chapter Markers */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {TRAILER_CHAPTERS.map((ch) => {
            const active = currentChapter.id === ch.id;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => jumpTo(ch.start + 0.1)}
                className={`tap-smooth inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[10px] font-mono whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-slate-950 border-white font-bold'
                    : 'bg-slate-950/80 text-slate-400 border-slate-800 hover:text-white'
                }`}
              >
                <span>{ch.number}</span>
                <span>{ch.shortLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Live Step Caption + Direct Launch Button for the active 5-8s sub-scene */}
        <div className="rounded-xl bg-[#0b1926] border border-cyan-500/25 px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-left">
          <div className="text-[11px] sm:text-xs text-slate-200">
            <span className="font-mono font-bold text-cyan-300 mr-2">
              CUT #{currentSubIndex + 1} ({subDuration}s):
            </span>
            {currentSubScene.title} — {currentSubScene.actionHint}
          </div>
          {onLaunchUrl && (
            <button
              type="button"
              onClick={() => onLaunchUrl(currentSubScene.shortcutUrl)}
              className="tap-smooth inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/45 font-mono text-[10px] font-bold text-emerald-300 whitespace-nowrap shrink-0"
            >
              <Link2 className="w-3 h-3" />
              <span>Try This Now</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
