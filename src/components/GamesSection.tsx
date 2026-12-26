import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Crosshair,
  ExternalLink,
  Gamepad2,
  Globe,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Swords,
  Trash2,
  Trophy,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  CustomGameEntry,
  GameCategory,
  LeaderboardEntry,
  RankDefinition,
  StudioUserPublic,
} from '../types';
import { useAuth } from '../context/AuthContext';
import { FloatingFaceCamOverlay, useFaceCam } from '../context/FaceCamContext';
import { AdminBadgeIcon } from './AdminBadgeIcon';
import { MelonSlicesGame } from './MelonSlicesGame';
import { submitLeaderboardScoreFirestore } from '../lib/firestoreOnline';
import { DiamondSnakeGame } from './DiamondSnakeGame';
import { ZayroGamesPortal } from '../games/ZayroGamesPortal';
import { ZAYRO_GAMES, ZayroGameId } from '../games/zayroGamesMeta';
import { CodmArenaGame } from '../games/codm/CodmArenaGame';

interface GamesSectionProps {
  leaderboard: LeaderboardEntry[];
  melonLeaderboard: LeaderboardEntry[];
  members?: StudioUserPublic[];
  ranks?: RankDefinition[];
  customGames: CustomGameEntry[];
  removedGameIds: string[];
  onGamesUpdated: (customGames: CustomGameEntry[], removedGameIds: string[]) => void;
  onLeaderboardUpdate: (entries: LeaderboardEntry[]) => void;
  onMelonLeaderboardUpdate: (entries: LeaderboardEntry[]) => void;
  sendWsEvent?: (event: string, payload: Record<string, unknown>) => void;
  subscribeWsEvent?: (handler: (event: string, payload: unknown) => void) => () => void;
  wsConnected?: boolean;
  selfSocketId?: string | null;
  requestedGame?: { gameId: ZayroGameId; nonce: number } | null;
}

type StudioGameId = 'voxel-dash' | 'melon-slices' | 'diamond-snake';
type WebGameId =
  | 'skillwarz'
  | 'smashkarts'
  | 'slowroads'
  | 'zombsroyale'
  | 'diep'
  | 'skribbl'
  | 'tetrio'
  | 'krunker'
  | 'kirka'
  | 'voxiom'
  | 'deadshot'
  | 'venge'
  | 'ev'
  | 'repuls'
  | 'shellshock'
  | '1v1lol';

type AnyGameId = StudioGameId | WebGameId | string;
type GameFilterTab = 'all' | GameCategory;
type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

interface WebGameEntry {
  id: string;
  name: string;
  category: Exclude<GameCategory, 'originals'>;
  genre: string;
  description: string;
  embedUrl: string;
  openUrl: string;
  accentClass: string;
  isCustom?: boolean;
}

const WEB_GAMES: WebGameEntry[] = [
  {
    id: 'skillwarz',
    name: 'SkillWarz',
    category: 'fps',
    genre: 'Arena FPS',
    description: 'Fast-paced browser FPS arena action on CrazyGames.',
    embedUrl: 'https://www.crazygames.com/embed/skillwarz',
    openUrl: 'https://www.crazygames.com/game/skillwarz',
    accentClass: 'text-rose-300',
  },
  {
    id: 'smashkarts',
    name: 'Smash Karts',
    category: 'racing-party',
    genre: '3D Kart Battle',
    description: '3D multiplayer kart racing and weapon battle game.',
    embedUrl: 'https://smashkarts.io',
    openUrl: 'https://smashkarts.io',
    accentClass: 'text-amber-300',
  },
  {
    id: 'slowroads',
    name: 'Slow Roads',
    category: 'racing-party',
    genre: 'Driving Sim',
    description: 'Relaxing endless procedural driving simulator.',
    embedUrl: 'https://slowroads.io',
    openUrl: 'https://slowroads.io',
    accentClass: 'text-emerald-300',
  },
  {
    id: 'zombsroyale',
    name: 'Zombs Royale',
    category: 'arena',
    genre: '2D Battle Royale',
    description: '100-player 2D top-down battle royale.',
    embedUrl: 'https://zombsroyale.io',
    openUrl: 'https://zombsroyale.io',
    accentClass: 'text-emerald-300',
  },
  {
    id: 'diep',
    name: 'Diep.io',
    category: 'arena',
    genre: 'Tank Arena',
    description: 'Tank upgrade and multiplayer arena shooting game.',
    embedUrl: 'https://diep.io',
    openUrl: 'https://diep.io',
    accentClass: 'text-cyan-300',
  },
  {
    id: 'skribbl',
    name: 'Skribbl.io',
    category: 'racing-party',
    genre: 'Drawing Party',
    description: 'Multiplayer drawing and word-guessing party game.',
    embedUrl: 'https://skribbl.io',
    openUrl: 'https://skribbl.io',
    accentClass: 'text-amber-300',
  },
  {
    id: 'tetrio',
    name: 'TETR.IO',
    category: 'racing-party',
    genre: 'Puzzle Stacker',
    description: 'Competitive multiplayer block-stacking puzzle game.',
    embedUrl: 'https://tetr.io',
    openUrl: 'https://tetr.io',
    accentClass: 'text-violet-300',
  },
  {
    id: 'krunker',
    name: 'Krunker',
    category: 'fps',
    genre: 'Pixel FPS',
    description: 'Fast-paced slide-hopping pixel FPS game.',
    embedUrl: 'https://krunker.io',
    openUrl: 'https://krunker.io',
    accentClass: 'text-cyan-300',
  },
  {
    id: 'kirka',
    name: 'Kirka',
    category: 'fps',
    genre: 'Voxel FPS',
    description: 'Voxel graphics multiplayer FPS and parkour game.',
    embedUrl: 'https://kirka.io',
    openUrl: 'https://kirka.io',
    accentClass: 'text-cyan-300',
  },
  {
    id: 'voxiom',
    name: 'Voxiom',
    category: 'arena',
    genre: 'Voxel Royale',
    description: 'Block building, crafting, and battle royale shooter.',
    embedUrl: 'https://voxiom.io/',
    openUrl: 'https://voxiom.io/',
    accentClass: 'text-emerald-300',
  },
  {
    id: 'deadshot',
    name: 'Deadshot',
    category: 'fps',
    genre: 'Tactical FPS',
    description: 'Smooth and clean fast-paced browser shooter.',
    embedUrl: 'https://deadshot.io',
    openUrl: 'https://deadshot.io',
    accentClass: 'text-rose-300',
  },
  {
    id: 'venge',
    name: 'Venge',
    category: 'fps',
    genre: 'Hero FPS',
    description: 'Special ability and card-based hero FPS.',
    embedUrl: 'https://venge.io',
    openUrl: 'https://venge.io',
    accentClass: 'text-violet-300',
  },
  {
    id: 'ev',
    name: 'Ev.io',
    category: 'fps',
    genre: 'Sci-Fi FPS',
    description: 'Sci-fi arena shooter with rapid movement.',
    embedUrl: 'https://ev.io',
    openUrl: 'https://ev.io',
    accentClass: 'text-cyan-300',
  },
  {
    id: 'repuls',
    name: 'Repuls',
    category: 'fps',
    genre: 'Open-Map FPS',
    description: 'Open-map shooter with vehicles and futuristic weapons.',
    embedUrl: 'https://repuls.io/',
    openUrl: 'https://repuls.io/',
    accentClass: 'text-amber-300',
  },
  {
    id: 'shellshock',
    name: 'Shell Shockers',
    category: 'fps',
    genre: 'Multiplayer FPS',
    description: 'Popular egg-character multiplayer shooter.',
    embedUrl: 'https://shellshock.io',
    openUrl: 'https://shellshock.io',
    accentClass: 'text-amber-300',
  },
  {
    id: '1v1lol',
    name: '1v1.LOL',
    category: 'fps',
    genre: 'Build & Shoot',
    description: 'Competitive building and shooting battle game.',
    embedUrl: 'https://1v1.lol',
    openUrl: 'https://1v1.lol',
    accentClass: 'text-cyan-300',
  },
];

interface Obstacle {
  x: number;
  width: number;
  height: number;
  kind: 'obsidian' | 'spike';
}

interface Diamond {
  x: number;
  y: number;
  size: number;
  collected: boolean;
}

function playTone(freq: number, duration: number, type: OscillatorType, muted: boolean) {
  if (muted) return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
    osc.onended = () => {
      void ctx.close().catch(() => {});
    };
  } catch {
    // ignore audio block
  }
}

export const GamesSection: React.FC<GamesSectionProps> = ({
  leaderboard,
  melonLeaderboard,
  members,
  ranks,
  customGames,
  removedGameIds,
  onGamesUpdated,
  onLeaderboardUpdate,
  onMelonLeaderboardUpdate,
  sendWsEvent,
  subscribeWsEvent,
  wsConnected,
  selfSocketId,
  requestedGame,
}) => {
  const { studioUser, authFetch, recordMiniGameScore, isOfflineMode, enterOnlineMode } = useAuth();
  const { faceCamOn, camLoading, toggleFaceCam, setInlineHostActive } = useFaceCam();

  const [selectedGame, setSelectedGame] = useState<AnyGameId>('voxel-dash');
  const [categoryFilter, setCategoryFilter] = useState<GameFilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [webFrameNonce, setWebFrameNonce] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [showAddGame, setShowAddGame] = useState(false);
  const [newGameName, setNewGameName] = useState('');
  const [newGameUrl, setNewGameUrl] = useState('');
  const [newGameDesc, setNewGameDesc] = useState('');
  const [newGameGenre, setNewGameGenre] = useState('');
  const [newGameCategory, setNewGameCategory] =
    useState<Exclude<GameCategory, 'originals'>>('custom');
  const [addingGame, setAddingGame] = useState(false);
  const [gameActionError, setGameActionError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingGameId, setDeletingGameId] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const webContainerRef = useRef<HTMLDivElement | null>(null);
  const webViewportRef = useRef<HTMLDivElement | null>(null);

  const [snakeBest, setSnakeBest] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('zayro_diamond_snake_best') || '0');
      return Number.isFinite(saved) && saved > 0 ? saved : 0;
    } catch {
      return 0;
    }
  });

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [hubView, setHubView] = useState<'zayro' | 'codm' | 'classic'>(() => {
    if (typeof window === 'undefined') return 'zayro';
    try {
      const v = new URLSearchParams(window.location.search).get('view');
      if (v === 'codm' || v === 'classic' || v === 'zayro') return v;
    } catch {
      // ignore URL error
    }
    return 'zayro';
  });

  useEffect(() => {
    if (requestedGame) {
      setHubView('zayro');
    }
  }, [requestedGame]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.get('tab') === 'games') {
        if (url.searchParams.get('view') !== hubView) {
          url.searchParams.set('view', hubView);
          window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
        }
      }
    } catch {
      // ignore
    }
  }, [hubView]);
  const [score, setScore] = useState(0);
  const [diamonds, setDiamonds] = useState(0);
  const [muted, setMuted] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const simRef = useRef({
    playerY: 220,
    playerVy: 0,
    jumpsRemaining: 2,
    speed: 5.2,
    distance: 0,
    diamonds: 0,
    obstacles: [] as Obstacle[],
    gems: [] as Diamond[],
    spawnTimer: 0,
    gemTimer: 0,
    groundScroll: 0,
  });

  const removedSet = useMemo(() => new Set(removedGameIds), [removedGameIds]);

  const combinedWebGames = useMemo<WebGameEntry[]>(() => {
    const customMapped: WebGameEntry[] = customGames.map((g) => ({
      id: g.id,
      name: g.name,
      category: g.category,
      genre: g.genre || 'Custom Web',
      description: g.description,
      embedUrl: g.url,
      openUrl: g.url,
      accentClass: 'text-emerald-300',
      isCustom: true,
    }));
    const builtInFiltered = WEB_GAMES.filter((g) => !removedSet.has(g.id));
    return [...customMapped, ...builtInFiltered];
  }, [customGames, removedSet]);

  const activeWebGame = combinedWebGames.find((g) => g.id === selectedGame) ?? null;

  const handleToggleFullscreen = async () => {
    const el = webContainerRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      setIsFullscreen((prev) => !prev);
    }
  };

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const showInlineFullscreenCam =
    Boolean(activeWebGame) &&
    isFullscreen &&
    typeof document !== 'undefined' &&
    document.fullscreenElement === webContainerRef.current;

  useEffect(() => {
    setInlineHostActive(showInlineFullscreenCam);
    return () => setInlineHostActive(false);
  }, [showInlineFullscreenCam, setInlineHostActive]);

  const submitScoreToServer = useCallback(
    async (finalScore: number, finalDiamonds: number) => {
      if (!studioUser) return;
      if (!isOfflineMode) {
        try {
          await submitLeaderboardScoreFirestore('leaderboard', studioUser, finalScore, finalDiamonds);
        } catch {
          // ignore offline submit
        }
      }
      await recordMiniGameScore(finalScore);
    },
    [studioUser, isOfflineMode, recordMiniGameScore]
  );

  const resetAndStartGame = useCallback(() => {
    simRef.current = {
      playerY: 220,
      playerVy: 0,
      jumpsRemaining: 2,
      speed: 5.4,
      distance: 0,
      diamonds: 0,
      obstacles: [],
      gems: [],
      spawnTimer: 40,
      gemTimer: 25,
      groundScroll: 0,
    };
    setScore(0);
    setDiamonds(0);
    setGameState('PLAYING');
    playTone(520, 0.1, 'square', muted);
  }, [muted]);

  const triggerJump = useCallback(() => {
    if (gameState !== 'PLAYING') return;
    const s = simRef.current;
    if (s.jumpsRemaining > 0) {
      s.playerVy = s.jumpsRemaining === 2 ? -11.5 : -10.2;
      s.jumpsRemaining -= 1;
      playTone(s.jumpsRemaining === 1 ? 440 : 660, 0.08, 'triangle', muted);
    }
  }, [gameState, muted]);

  useEffect(() => {
    if (selectedGame !== 'voxel-dash') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        if (gameState === 'PLAYING') {
          e.preventDefault();
          triggerJump();
        }
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        if (gameState === 'PLAYING') setGameState('PAUSED');
        else if (gameState === 'PAUSED') setGameState('PLAYING');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedGame, gameState, triggerJump]);

  useEffect(() => {
    if (selectedGame !== 'voxel-dash') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 720;
    const H = 320;
    const GROUND_Y = 260;
    const PLAYER_X = 92;
    const PLAYER_SIZE = 32;

    let rafId = 0;
    let lastTime = performance.now();

    const drawScene = () => {
      const s = simRef.current;
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#0b1120');
      grad.addColorStop(1, '#1e293b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
      for (let i = 0; i < 18; i++) {
        const sx = ((i * 97 - s.groundScroll * 0.25) % W + W) % W;
        const sy = 26 + ((i * 37) % 140);
        ctx.fillRect(sx, sy, 3, 3);
      }

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, GROUND_Y, W, 4);

      const tileW = 40;
      const offset = s.groundScroll % tileW;
      ctx.strokeStyle = 'rgba(51, 65, 85, 0.45)';
      ctx.lineWidth = 1;
      for (let gx = -offset; gx < W; gx += tileW) {
        ctx.strokeRect(gx, GROUND_Y + 4, tileW, H - GROUND_Y - 4);
      }

      for (const gem of s.gems) {
        if (gem.collected) continue;
        ctx.save();
        ctx.translate(gem.x + gem.size / 2, gem.y + gem.size / 2);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#22d3ee';
        ctx.fillRect(-gem.size / 2, -gem.size / 2, gem.size, gem.size);
        ctx.strokeStyle = '#cffafe';
        ctx.lineWidth = 2;
        ctx.strokeRect(-gem.size / 2, -gem.size / 2, gem.size, gem.size);
        ctx.restore();
      }

      for (const obs of s.obstacles) {
        const oy = GROUND_Y - obs.height;
        if (obs.kind === 'obsidian') {
          ctx.fillStyle = '#1e1b4b';
          ctx.fillRect(obs.x, oy, obs.width, obs.height);
          ctx.strokeStyle = '#8b5cf6';
          ctx.lineWidth = 2;
          ctx.strokeRect(obs.x, oy, obs.width, obs.height);
        } else {
          ctx.fillStyle = '#f59e0b';
          ctx.beginPath();
          ctx.moveTo(obs.x, GROUND_Y);
          ctx.lineTo(obs.x + obs.width / 2, oy);
          ctx.lineTo(obs.x + obs.width, GROUND_Y);
          ctx.closePath();
          ctx.fill();
        }
      }

      const py = s.playerY;
      ctx.fillStyle = '#06b6d4';
      ctx.fillRect(PLAYER_X, py, PLAYER_SIZE, PLAYER_SIZE);
      ctx.strokeStyle = '#a5f3fc';
      ctx.lineWidth = 2;
      ctx.strokeRect(PLAYER_X, py, PLAYER_SIZE, PLAYER_SIZE);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(PLAYER_X + 16, py + 8, 12, 7);
    };

    const tick = (now: number) => {
      const dt = Math.min(2, (now - lastTime) / 16.67);
      lastTime = now;

      if (gameState === 'PLAYING') {
        const s = simRef.current;
        s.speed = Math.min(11.5, 5.4 + s.distance / 1800);
        s.groundScroll += s.speed * dt;
        s.distance += s.speed * dt * 0.45;

        s.playerVy += 0.62 * dt;
        s.playerY += s.playerVy * dt;
        if (s.playerY >= GROUND_Y - PLAYER_SIZE) {
          s.playerY = GROUND_Y - PLAYER_SIZE;
          s.playerVy = 0;
          s.jumpsRemaining = 2;
        }

        s.spawnTimer -= dt;
        if (s.spawnTimer <= 0) {
          const isTall = Math.random() > 0.55;
          s.obstacles.push({
            x: W + 20,
            width: isTall ? 32 : 28,
            height: isTall ? 52 : 34,
            kind: Math.random() > 0.4 ? 'obsidian' : 'spike',
          });
          s.spawnTimer = 46 + Math.random() * 44 - Math.min(18, s.speed * 1.4);
        }

        s.gemTimer -= dt;
        if (s.gemTimer <= 0) {
          s.gems.push({
            x: W + 20,
            y: GROUND_Y - (56 + Math.random() * 95),
            size: 16,
            collected: false,
          });
          s.gemTimer = 38 + Math.random() * 45;
        }

        let hit = false;
        for (const obs of s.obstacles) {
          obs.x -= s.speed * dt;
          const oy = GROUND_Y - obs.height;
          const pad = 5;
          if (
            PLAYER_X + PLAYER_SIZE - pad > obs.x + pad &&
            PLAYER_X + pad < obs.x + obs.width - pad &&
            s.playerY + PLAYER_SIZE - pad > oy + pad
          ) {
            hit = true;
          }
        }
        s.obstacles = s.obstacles.filter((o) => o.x + o.width > -20);

        for (const gem of s.gems) {
          gem.x -= s.speed * dt;
          if (
            !gem.collected &&
            PLAYER_X + PLAYER_SIZE > gem.x &&
            PLAYER_X < gem.x + gem.size &&
            s.playerY + PLAYER_SIZE > gem.y &&
            s.playerY < gem.y + gem.size
          ) {
            gem.collected = true;
            s.diamonds += 1;
            setDiamonds(s.diamonds);
            playTone(880, 0.09, 'sine', muted);
          }
        }
        s.gems = s.gems.filter((g) => !g.collected && g.x > -30);

        const totalScore = Math.floor(s.distance) + s.diamonds * 25;
        setScore(totalScore);

        if (hit) {
          playTone(170, 0.25, 'sawtooth', muted);
          setGameState('GAME_OVER');
          void submitScoreToServer(totalScore, s.diamonds);
        }
      }

      drawScene();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [selectedGame, gameState, muted, submitScoreToServer]);

  const allCatalogGames = useMemo(() => {
    const studioOriginals = [
      {
        id: 'voxel-dash' as AnyGameId,
        name: 'Voxel Dash',
        category: 'originals' as const,
        genre: 'Endless Runner',
        description: 'Double-jump over obsidian blocks and collect cyan diamonds.',
        metaRight: `Best ${Math.max(studioUser?.bestMiniGameScore ?? 0, score)}`,
        accentClass: 'text-cyan-300',
        activeBorderClass: 'border-cyan-500/60 bg-cyan-500/10',
        icon: <Zap className="w-5 h-5 text-cyan-400" />,
      },
      {
        id: 'melon-slices' as AnyGameId,
        name: 'Bloxd Melon Slices',
        category: 'originals' as const,
        genre: 'Arcade Slicer',
        description: 'Slice flying Bloxd melons and dodge Obsidian TNT bombs.',
        metaRight: `Best ${studioUser?.bestMelonScore ?? 0}`,
        accentClass: 'text-emerald-300',
        activeBorderClass: 'border-emerald-500/60 bg-emerald-500/10',
        icon: (
          <img
            src="/assets/bloxd/melon_slice.png"
            alt="Bloxd Melon Slices"
            className="w-5 h-5"
            style={{ imageRendering: 'pixelated' }}
          />
        ),
      },
      {
        id: 'diamond-snake' as AnyGameId,
        name: 'Diamond Snake',
        category: 'originals' as const,
        genre: 'Grid Arcade',
        description: 'Steer the voxel serpent to collect diamonds and golden melons.',
        metaRight: `Best ${snakeBest}`,
        accentClass: 'text-amber-300',
        activeBorderClass: 'border-amber-500/60 bg-amber-500/10',
        icon: <Sparkles className="w-5 h-5 text-amber-400" />,
      },
    ].filter((g) => !removedSet.has(g.id));

    const webItems = combinedWebGames.map((g) => ({
      id: g.id as AnyGameId,
      name: g.name,
      category: g.category,
      genre: g.genre,
      description: g.description,
      metaRight: g.isCustom ? 'Added by Owner' : 'Web Multiplayer',
      accentClass: g.accentClass,
      activeBorderClass: 'border-cyan-500/60 bg-cyan-500/10',
      icon:
        g.category === 'fps' ? (
          <Crosshair className="w-5 h-5 text-rose-400" />
        ) : g.category === 'arena' ? (
          <Swords className="w-5 h-5 text-emerald-400" />
        ) : (
          <Globe className="w-5 h-5 text-amber-400" />
        ),
    }));

    return [...studioOriginals, ...webItems];
  }, [studioUser?.bestMiniGameScore, studioUser?.bestMelonScore, score, snakeBest, removedSet, combinedWebGames]);

  useEffect(() => {
    if (allCatalogGames.length > 0 && !allCatalogGames.some((g) => g.id === selectedGame)) {
      setSelectedGame(allCatalogGames[0].id);
    }
  }, [allCatalogGames, selectedGame]);

  const filteredGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allCatalogGames.filter((g) => {
      if (categoryFilter !== 'all' && g.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        g.name.toLowerCase().includes(q) ||
        g.genre.toLowerCase().includes(q) ||
        g.description.toLowerCase().includes(q)
      );
    });
  }, [allCatalogGames, categoryFilter, searchQuery]);

  const activeGameMeta = allCatalogGames.find((g) => g.id === selectedGame) ?? allCatalogGames[0] ?? null;

  const handleSelectGame = (gameId: AnyGameId) => {
    if (selectedGame === 'voxel-dash' && gameId !== 'voxel-dash' && gameState === 'PLAYING') {
      setGameState('PAUSED');
    }
    setSelectedGame(gameId);
    setWebFrameNonce((n) => n + 1);
    stageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleAddGame = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studioUser?.isOwner) return;
    setGameActionError(null);
    setAddingGame(true);
    try {
      const res = await authFetch('/api/games', {
        method: 'POST',
        body: JSON.stringify({
          name: newGameName,
          url: newGameUrl,
          description: newGameDesc,
          genre: newGameGenre,
          category: newGameCategory,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        game?: CustomGameEntry;
        customGames?: CustomGameEntry[];
        removedGameIds?: string[];
      };
      if (!res.ok) {
        setGameActionError(data.error || 'Could not add game.');
        return;
      }
      if (data.customGames && data.removedGameIds) {
        onGamesUpdated(data.customGames, data.removedGameIds);
      }
      if (data.game) {
        setSelectedGame(data.game.id);
        setWebFrameNonce((n) => n + 1);
      }
      setNewGameName('');
      setNewGameUrl('');
      setNewGameDesc('');
      setNewGameGenre('');
      setNewGameCategory('custom');
      setShowAddGame(false);
    } catch {
      setGameActionError('Network error while adding game.');
    } finally {
      setAddingGame(false);
    }
  };

  const handleDeleteGame = async (gameId: string) => {
    if (!studioUser?.isOwner) return;
    setGameActionError(null);
    setDeletingGameId(gameId);
    try {
      const res = await authFetch(`/api/games/${encodeURIComponent(gameId)}`, {
        method: 'DELETE',
      });
      const data = (await res.json()) as {
        error?: string;
        customGames?: CustomGameEntry[];
        removedGameIds?: string[];
      };
      if (!res.ok) {
        setGameActionError(data.error || 'Could not delete game.');
        return;
      }
      if (data.customGames && data.removedGameIds) {
        onGamesUpdated(data.customGames, data.removedGameIds);
      }
      setConfirmDeleteId(null);
    } catch {
      setGameActionError('Network error while deleting game.');
    } finally {
      setDeletingGameId(null);
    }
  };

  const originalsCount = allCatalogGames.filter((g) => g.category === 'originals').length;
  const fpsCount = allCatalogGames.filter((g) => g.category === 'fps').length;
  const arenaCount = allCatalogGames.filter((g) => g.category === 'arena').length;
  const racingCount = allCatalogGames.filter((g) => g.category === 'racing-party').length;
  const customCount = allCatalogGames.filter((g) => g.category === 'custom').length;

  const categoryTabs: Array<{ id: GameFilterTab; label: string }> = [
    { id: 'all', label: `All Games (${allCatalogGames.length})` },
    ...(originalsCount > 0
      ? [{ id: 'originals' as const, label: `Studio Mini-Games (${originalsCount})` }]
      : []),
    ...(fpsCount > 0 ? [{ id: 'fps' as const, label: `FPS & Shooters (${fpsCount})` }] : []),
    ...(arenaCount > 0
      ? [{ id: 'arena' as const, label: `Battle Royale & Arena (${arenaCount})` }]
      : []),
    ...(racingCount > 0
      ? [{ id: 'racing-party' as const, label: `Racing, Party & Puzzle (${racingCount})` }]
      : []),
    ...(customCount > 0
      ? [{ id: 'custom' as const, label: `Owner Added (${customCount})` }]
      : []),
  ];

  return (
    <div className="space-y-6">
      {/* Mobile-Safe Top Switcher: Always shows all 3 tabs cleanly without overflow */}
      <div className="grid grid-cols-3 gap-1.5 sm:gap-2 border-b border-slate-800 pb-3">
        <button
          type="button"
          onClick={() => setHubView('zayro')}
          className={`inline-flex items-center justify-center gap-1.5 px-2 sm:px-4 py-2.5 rounded-xl text-[11px] sm:text-sm font-bold border transition-colors min-w-0 ${
            hubView === 'zayro'
              ? 'bg-cyan-500 border-cyan-400 text-slate-950'
              : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span className="truncate">
            <span className="sm:hidden">Zayro ({ZAYRO_GAMES.length})</span>
            <span className="hidden sm:inline">Offline &amp; Zayro Games ({ZAYRO_GAMES.length})</span>
          </span>
        </button>
        <button
          type="button"
          onClick={() => setHubView('codm')}
          className={`inline-flex items-center justify-center gap-1.5 px-2 sm:px-4 py-2.5 rounded-xl text-[11px] sm:text-sm font-bold border transition-colors min-w-0 ${
            hubView === 'codm'
              ? 'bg-amber-400 border-amber-300 text-slate-950'
              : 'bg-slate-900 border-amber-500/40 text-amber-300 hover:border-amber-400'
          }`}
        >
          <Crosshair className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span className="truncate">
            <span className="sm:hidden">CODM 3D</span>
            <span className="hidden sm:inline">CODM Reactor Ops 3D</span>
          </span>
        </button>
        <button
          type="button"
          onClick={() => setHubView('classic')}
          className={`inline-flex items-center justify-center gap-1.5 px-2 sm:px-4 py-2.5 rounded-xl text-[11px] sm:text-sm font-bold border transition-colors min-w-0 ${
            hubView === 'classic'
              ? 'bg-emerald-500 border-emerald-400 text-slate-950'
              : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
          }`}
        >
          <Globe className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span className="truncate">
            <span className="sm:hidden">Web ({allCatalogGames.length})</span>
            <span className="hidden sm:inline">More Arcade &amp; Web Games ({allCatalogGames.length})</span>
          </span>
        </button>
      </div>

      {hubView === 'zayro' ? (
        <ZayroGamesPortal requestedGame={requestedGame} />
      ) : hubView === 'codm' ? (
        <CodmArenaGame
          sendWsEvent={sendWsEvent}
          subscribeWsEvent={subscribeWsEvent}
          wsConnected={wsConnected}
          selfSocketId={selfSocketId}
        />
      ) : (
      <>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-50">More Arcade &amp; Web Games</h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Play {allCatalogGames.length} studio &amp; multiplayer web games right inside Zayro Studio
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {studioUser?.isOwner && (
            <button
              type="button"
              onClick={() => {
                setGameActionError(null);
                setShowAddGame((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-xs hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0"
            >
              {showAddGame ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              {showAddGame ? 'Close Form' : 'Add Game'}
            </button>
          )}
          {activeGameMeta && (
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Gamepad2 className="w-4 h-4 text-cyan-400 shrink-0" />
              <span>Active Game:</span>
              <span className={`font-semibold ${activeGameMeta.accentClass}`}>
                {activeGameMeta.name}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Owner Add Game Form */}
      {studioUser?.isOwner && showAddGame && (
        <form
          onSubmit={handleAddGame}
          className="bg-slate-900 border border-emerald-500/40 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                <Plus className="w-4 h-4 text-emerald-400" />
                Add New Game to Games Hub
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Enter the game name, URL, and short description — it goes live for everyone right away.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Game Name *</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={50}
                value={newGameName}
                onChange={(e) => setNewGameName(e.target.value)}
                placeholder="e.g. Bloxd BedWars Pro"
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Game URL *</label>
              <input
                type="url"
                required
                value={newGameUrl}
                onChange={(e) => setNewGameUrl(e.target.value)}
                placeholder="https://example.com/game"
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Category</label>
              <select
                value={newGameCategory}
                onChange={(e) =>
                  setNewGameCategory(e.target.value as Exclude<GameCategory, 'originals'>)
                }
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
              >
                <option value="custom">Owner Added / Custom</option>
                <option value="fps">FPS & Shooters</option>
                <option value="arena">Battle Royale & Arena</option>
                <option value="racing-party">Racing, Party & Puzzle</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Genre Tag (Optional)
              </label>
              <input
                type="text"
                maxLength={32}
                value={newGameGenre}
                onChange={(e) => setNewGameGenre(e.target.value)}
                placeholder="e.g. Voxel PvP, Parkour, Arcade"
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Description *</label>
            <textarea
              rows={2}
              required
              minLength={3}
              maxLength={240}
              value={newGameDesc}
              onChange={(e) => setNewGameDesc(e.target.value)}
              placeholder="Short description of the game and how to play..."
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500 resize-none"
            />
          </div>

          {gameActionError && <p className="text-xs text-rose-400">{gameActionError}</p>}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddGame(false)}
              className="px-4 py-2 rounded-lg bg-slate-800 border border-slate-700 text-xs font-medium text-slate-300 hover:bg-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={addingGame}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold hover:bg-emerald-400 disabled:opacity-60"
            >
              <Plus className="w-3.5 h-3.5" />
              {addingGame ? 'Adding Game...' : 'Publish Game'}
            </button>
          </div>
        </form>
      )}

      {gameActionError && !showAddGame && (
        <p className="text-xs text-rose-400">{gameActionError}</p>
      )}

      {/* Active Game Stage */}
      <div ref={stageRef} className="scroll-mt-20">
        {!activeGameMeta ? (
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-200">No games in the library yet.</p>
            {studioUser?.isOwner && (
              <button
                type="button"
                onClick={() => setShowAddGame(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-xs hover:bg-emerald-400"
              >
                <Plus className="w-3.5 h-3.5" />
                Add First Game
              </button>
            )}
          </div>
        ) : activeWebGame ? (
          <div
            ref={webContainerRef}
            className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden flex flex-col"
          >
            <div className="px-5 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Globe className="w-4 h-4 text-cyan-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-50 truncate">
                    {activeWebGame.name}
                  </div>
                  <div className="text-xs text-slate-400 truncate">
                    {activeWebGame.genre} · {activeWebGame.description}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setWebFrameNonce((n) => n + 1)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reload
                </button>
                <button
                  type="button"
                  onClick={toggleFaceCam}
                  disabled={camLoading}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    faceCamOn
                      ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                      : 'bg-slate-800 border border-slate-700 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  {faceCamOn ? (
                    <>
                      <Video className="w-3.5 h-3.5" />
                      FaceCam On
                    </>
                  ) : (
                    <>
                      <VideoOff className="w-3.5 h-3.5" />
                      {camLoading ? 'Starting Cam...' : 'FaceCam'}
                    </>
                  )}
                </button>
                <a
                  href={activeWebGame.openUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open {activeWebGame.name}
                </a>
                <button
                  type="button"
                  onClick={handleToggleFullscreen}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500 text-slate-950 text-xs font-semibold hover:bg-cyan-400 transition-colors whitespace-nowrap shrink-0"
                >
                  {isFullscreen ? (
                    <>
                      <Minimize2 className="w-3.5 h-3.5" />
                      Exit Fullscreen
                    </>
                  ) : (
                    <>
                      <Maximize2 className="w-3.5 h-3.5" />
                      Fullscreen
                    </>
                  )}
                </button>
                {studioUser?.isOwner && (
                  <button
                    type="button"
                    onClick={() => void handleDeleteGame(activeWebGame.id)}
                    disabled={deletingGameId === activeWebGame.id}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-medium text-rose-300 hover:border-rose-500/60 hover:bg-rose-500/10 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {deletingGameId === activeWebGame.id ? 'Removing...' : 'Delete'}
                  </button>
                )}
              </div>
            </div>

            <div
              ref={webViewportRef}
              className={`relative bg-slate-950 overflow-hidden ${isFullscreen ? 'flex-1 h-screen' : 'h-[580px]'}`}
            >
              {isOfflineMode ? (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center space-y-4">
                  <Globe className="w-10 h-10 text-amber-400" />
                  <h4 className="font-display text-lg font-bold text-white">
                    {activeWebGame.name} Requires Internet
                  </h4>
                  <p className="text-xs text-slate-400 max-w-md">
                    External web multiplayer games are disabled in Offline Mode. Play Voxel Dash, Melon Slices, Diamond Snake, or all {ZAYRO_GAMES.length} Zayro offline games!
                  </p>
                  <button
                    type="button"
                    onClick={enterOnlineMode}
                    className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold"
                  >
                    Switch to Online Mode
                  </button>
                </div>
              ) : (
                <iframe
                  key={`${activeWebGame.id}-${webFrameNonce}`}
                  src={activeWebGame.embedUrl}
                  title={activeWebGame.name}
                  className="w-full h-full border-0"
                  allow="fullscreen; gamepad; pointer-lock; autoplay"
                />
              )}

              {showInlineFullscreenCam && <FloatingFaceCamOverlay boundsRef={webViewportRef} />}
            </div>

            <div className="px-5 py-2.5 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <span>
                Playing <span className="text-slate-200 font-medium">{activeWebGame.name}</span> inside Zayro Studio
              </span>
              <span>
                If a game blocks embedding, use <span className="text-cyan-300 font-medium">Open {activeWebGame.name}</span> above
              </span>
            </div>
          </div>
        ) : selectedGame === 'melon-slices' ? (
          <MelonSlicesGame
            leaderboard={melonLeaderboard}
            members={members}
            ranks={ranks}
            onLeaderboardUpdate={onMelonLeaderboardUpdate}
          />
        ) : selectedGame === 'diamond-snake' ? (
          <DiamondSnakeGame onBestScoreChange={setSnakeBest} />
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <div className="xl:col-span-8 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
              <div className="px-5 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-4 text-xs">
                  <div>
                    <span className="text-slate-400">Score </span>
                    <span className="font-mono tabular-nums text-base font-bold text-cyan-300">
                      {score}
                    </span>
                  </div>
                  <span aria-hidden="true" className="text-slate-700">·</span>
                  <div>
                    <span className="text-slate-400">Diamonds </span>
                    <span className="font-mono tabular-nums text-base font-bold text-amber-400">
                      {diamonds}
                    </span>
                  </div>
                  {studioUser && (
                    <>
                      <span aria-hidden="true" className="text-slate-700">·</span>
                      <div>
                        <span className="text-slate-400">Best </span>
                        <span className="font-mono tabular-nums text-sm font-semibold text-violet-300">
                          {Math.max(studioUser.bestMiniGameScore, score)}
                        </span>
                      </div>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {gameState === 'PLAYING' && (
                    <button
                      type="button"
                      onClick={() => setGameState('PAUSED')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 hover:bg-slate-700"
                    >
                      <Pause className="w-3.5 h-3.5" />
                      Pause
                    </button>
                  )}
                  {gameState === 'PAUSED' && (
                    <button
                      type="button"
                      onClick={() => setGameState('PLAYING')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500 text-slate-950 text-xs font-semibold hover:bg-cyan-400"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Resume
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setMuted((m) => !m)}
                    className="p-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 hover:text-slate-100"
                    aria-label={muted ? 'Unmute game audio' : 'Mute game audio'}
                  >
                    {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="relative bg-[#0b1120] select-none">
                <canvas
                  ref={canvasRef}
                  width={720}
                  height={320}
                  onPointerDown={triggerJump}
                  className="w-full h-auto block cursor-pointer touch-none"
                />

                {gameState === 'TITLE_MENU' && (
                  <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center space-y-4">
                    <div className="space-y-1.5">
                      <h3 className="text-2xl font-bold text-slate-50">Voxel Dash</h3>
                      <p className="text-xs sm:text-sm text-slate-300 max-w-md">
                        Press Space, Up Arrow, or Tap to jump and double-jump over obsidian blocks. Score 500+ to unlock the Voxel Dash Pro trophy!
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={resetAndStartGame}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 transition-colors"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      Start Game
                    </button>
                  </div>
                )}

                {gameState === 'PAUSED' && (
                  <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center space-y-4">
                    <h3 className="text-xl font-bold text-slate-50">Game Paused</h3>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setGameState('PLAYING')}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400"
                      >
                        <Play className="w-4 h-4" />
                        Resume
                      </button>
                      <button
                        type="button"
                        onClick={resetAndStartGame}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 font-medium text-sm hover:bg-slate-700"
                      >
                        <RotateCcw className="w-4 h-4" />
                        Restart
                      </button>
                    </div>
                  </div>
                )}

                {gameState === 'GAME_OVER' && (
                  <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center space-y-4">
                    <div className="space-y-1">
                      <div className="text-xs font-medium text-amber-400">Run Complete</div>
                      <h3 className="text-2xl font-bold font-mono tabular-nums text-slate-50">
                        Score: {score}
                      </h3>
                      <p className="text-xs text-slate-300">
                        Collected {diamonds} cyan diamonds · Leaderboard updated
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={resetAndStartGame}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 transition-colors"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Play Again
                    </button>
                  </div>
                )}
              </div>

              <div className="px-5 py-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
                <span>Controls: Space / Arrow Up / Click or Tap (Double-jump enabled)</span>
                <span className="font-mono">P to pause</span>
              </div>
            </div>

            <div className="xl:col-span-4 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-amber-400" />
                  Voxel Dash Leaderboard
                </h3>
                <span className="text-xs text-slate-400">Top Players</span>
              </div>

              <div className="divide-y divide-slate-800/80">
                {leaderboard.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400">
                    No scores yet. Play a round to claim #1!
                  </div>
                ) : (
                  leaderboard.map((entry, idx) => (
                    <div
                      key={entry.id}
                      className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-800/40 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-6 text-xs font-mono tabular-nums font-bold shrink-0 ${
                            idx === 0
                              ? 'text-amber-400'
                              : idx === 1
                                ? 'text-slate-300'
                                : idx === 2
                                  ? 'text-amber-600'
                                  : 'text-slate-500'
                          }`}
                        >
                          #{idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-sm font-medium text-slate-100 truncate">
                            <span className="truncate">@{entry.username}</span>
                            <AdminBadgeIcon
                              username={entry.username}
                              member={members?.find((m) => m.id === entry.uid)}
                              ranks={ranks}
                            />
                          </div>
                          <div className="text-xs text-slate-500 font-mono tabular-nums">
                            {entry.diamonds} diamonds
                          </div>
                        </div>
                      </div>

                      <div className="text-sm font-bold font-mono tabular-nums text-cyan-300 shrink-0">
                        {entry.score}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* All Games Directory */}
      <div className="space-y-4 pt-2 border-t border-slate-800/90">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-50">All Games Library</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Select any game below to load it in the player above
            </p>
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search games by name or genre..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500/60"
            />
          </div>
        </div>

        {/* Category Filter Bar */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-900 border border-slate-800 rounded-lg w-fit max-w-full">
          {categoryTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategoryFilter(tab.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                categoryFilter === tab.id
                  ? 'bg-cyan-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {filteredGames.length === 0 ? (
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 text-center text-xs text-slate-400">
            No games matched "{searchQuery}". Clear your search to see all {allCatalogGames.length} games.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredGames.map((game) => {
              const isActive = selectedGame === game.id;
              const confirmingDelete = confirmDeleteId === game.id;
              return (
                <div
                  key={game.id}
                  onClick={() => handleSelectGame(game.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelectGame(game.id);
                    }
                  }}
                  className={`cursor-pointer text-left p-4 rounded-xl border transition-colors flex flex-col justify-between gap-3 ${
                    isActive
                      ? game.activeBorderClass
                      : 'bg-slate-900 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-center shrink-0">
                      {game.icon}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold text-slate-50 truncate">{game.name}</div>
                      <div className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5 truncate">
                        <span>{game.genre}</span>
                        <span aria-hidden="true">·</span>
                        <span className={`font-mono tabular-nums ${game.accentClass}`}>
                          {game.metaRight}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                    <p className="text-xs text-slate-400 line-clamp-1 flex-1">{game.description}</p>
                    <div
                      className="flex items-center gap-2 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {studioUser?.isOwner && (
                        confirmingDelete ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={deletingGameId === game.id}
                              onClick={() => void handleDeleteGame(game.id)}
                              className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold whitespace-nowrap disabled:opacity-50"
                            >
                              {deletingGameId === game.id ? '...' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 rounded bg-slate-800 text-slate-300 text-[11px] hover:bg-slate-700"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(game.id)}
                            className="p-1.5 rounded-lg bg-slate-800/90 border border-slate-700 text-slate-400 hover:text-rose-400 hover:border-rose-500/50 transition-colors"
                            aria-label={`Delete ${game.name}`}
                            title={`Delete ${game.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )
                      )}
                      <button
                        type="button"
                        onClick={() => handleSelectGame(game.id)}
                        className={`text-xs font-semibold whitespace-nowrap shrink-0 ${
                          isActive ? game.accentClass : 'text-slate-300'
                        }`}
                      >
                        {isActive ? 'Playing' : 'Play'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      </>
      )}
    </div>
  );
};
