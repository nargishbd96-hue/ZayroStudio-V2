import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Crosshair,
  Crown,
  Flame,
  Gamepad2,
  Maximize2,
  Minimize2,
  Play,
  Plus,
  Radar,
  RefreshCw,
  RotateCcw,
  Shield,
  Skull,
  Smartphone,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  CODM_MAP_BOUNDS,
  CODM_ZONE_LABELS,
  SOLO_FFA_SPAWNS,
  TEAM_A_SPAWNS,
  TEAM_B_SPAWNS,
  type CodmZoneId,
  detectCodmZone,
  raycastMapGeometry,
  resolvePlayerWorldCollision,
  sampleSupportingFloorY,
} from '../../lib/codmMap';
import {
  CODM_GRENADES,
  CODM_MUZZLES,
  CODM_OPTICS,
  CODM_WEAPONS,
  GUN_GAME_ORDER,
  type CodmGrenadeId,
  type CodmKillFeedItem,
  type CodmMuzzleId,
  type CodmOpticId,
  type CodmPlayerPublic,
  type CodmPracticeKind,
  type CodmRoomSnapshot,
  type CodmRoomSummary,
  type CodmTeam,
  type CodmVoteChoice,
  type CodmWeaponId,
  getCodmRankInfo,
} from '../../lib/codmTypes';
import { createCodmTextures } from './textures';
import { buildCodmWorld } from './mapBuilder';
import {
  type TacticalSoldierMesh,
  createTacticalSoldierMesh,
  createWeaponViewModel,
  playCodmGrenadeSfx,
  playCodmGunshot,
  playCodmHitmarker,
  playCodmKillstreakSfx,
  playCodmReloadSound,
  playCodmVoteTick,
} from './weapons';

interface CodmArenaGameProps {
  sendWsEvent?: (event: string, payload: Record<string, unknown>) => void;
  subscribeWsEvent?: (handler: (event: string, payload: unknown) => void) => () => void;
  wsConnected?: boolean;
  selfSocketId?: string | null;
}

interface RemotePose {
  socketId: string;
  username: string;
  team: CodmTeam;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  crouching: boolean;
  weaponId: CodmWeaponId;
  hp: number;
  armor: number;
  alive: boolean;
  isBot?: boolean;
  aiTimer?: number;
  aiPatrolYaw?: number;
  aiFireCd?: number;
  aiRespawnAt?: number;
  aiStunUntil?: number;
  kills?: number;
  deaths?: number;
  score?: number;
}

interface TracerEffect {
  line: THREE.Line;
  expiresAt: number;
}

interface ActiveGrenade3D {
  kind: CodmGrenadeId;
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  detonateAt: number;
}

interface BlastEffect3D {
  mesh: THREE.Mesh;
  expiresAt: number;
  expandSpeed: number;
  kind: 'frag' | 'smoke' | 'flash';
  pos: THREE.Vector3;
}

interface RadarBlip {
  x: number;
  z: number;
  team: CodmTeam;
  expiresAt: number;
}

const WEAPON_ORDER: CodmWeaponId[] = ['m4a1', 'dlq33', 'qq9', 'by15'];
const GRENADE_ORDER: CodmGrenadeId[] = ['frag', 'smoke', 'flash'];
const CODM_XP_STORAGE_KEY = 'zayro_codm_xp';

function readStoredCodmXp(): number {
  try {
    const raw = Number(localStorage.getItem(CODM_XP_STORAGE_KEY) || '0');
    return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
  } catch {
    return 0;
  }
}

function createBotSquad(mode: 'team' | 'solo'): RemotePose[] {
  const bots: RemotePose[] = [];
  if (mode === 'team') {
    // 3 Allied Team A bots + 4 Enemy Team B bots = 4v4 with Local Player on Team A!
    for (let i = 0; i < 3; i++) {
      const sp = TEAM_A_SPAWNS[(i + 1) % TEAM_A_SPAWNS.length];
      bots.push({
        socketId: `bot-a-${i}`,
        username: `BOT_Viper${i + 1}`,
        team: 'A',
        x: sp.x,
        y: sp.y,
        z: sp.z,
        yaw: sp.yaw,
        pitch: 0,
        crouching: false,
        weaponId: i === 0 ? 'dlq33' : 'm4a1',
        hp: 100,
        armor: 50,
        alive: true,
        isBot: true,
        aiTimer: 0,
        aiPatrolYaw: sp.yaw,
        aiFireCd: 1.5,
        kills: 0,
        deaths: 0,
        score: 0,
      });
    }
    for (let i = 0; i < 4; i++) {
      const sp = TEAM_B_SPAWNS[i % TEAM_B_SPAWNS.length];
      bots.push({
        socketId: `bot-b-${i}`,
        username: `BOT_Ghost${i + 1}`,
        team: 'B',
        x: sp.x,
        y: sp.y,
        z: sp.z,
        yaw: sp.yaw,
        pitch: 0,
        crouching: false,
        weaponId: i === 3 ? 'by15' : i === 2 ? 'qq9' : 'm4a1',
        hp: 100,
        armor: 50,
        alive: true,
        isBot: true,
        aiTimer: 0,
        aiPatrolYaw: sp.yaw,
        aiFireCd: 1.2,
        kills: 0,
        deaths: 0,
        score: 0,
      });
    }
  } else {
    for (let i = 0; i < 6; i++) {
      const sp = SOLO_FFA_SPAWNS[(i + 2) % SOLO_FFA_SPAWNS.length];
      bots.push({
        socketId: `bot-ffa-${i}`,
        username: `BOT_Merc${i + 1}`,
        team: 'FFA',
        x: sp.x,
        y: sp.y,
        z: sp.z,
        yaw: sp.yaw,
        pitch: 0,
        crouching: false,
        weaponId: WEAPON_ORDER[i % WEAPON_ORDER.length],
        hp: 100,
        armor: 50,
        alive: true,
        isBot: true,
        aiTimer: 0,
        aiPatrolYaw: sp.yaw,
        aiFireCd: 1.3,
        kills: 0,
        deaths: 0,
        score: 0,
      });
    }
  }
  return bots;
}

export const CodmArenaGame: React.FC<CodmArenaGameProps> = ({
  sendWsEvent,
  subscribeWsEvent,
  wsConnected = false,
  selfSocketId,
}) => {
  const { studioUser, isOfflineMode, enterOnlineMode } = useAuth();

  // Lobby & Match State
  const [rooms, setRooms] = useState<CodmRoomSummary[]>([]);
  const [activeRoom, setActiveRoom] = useState<CodmRoomSnapshot | null>(null);
  const [newRoomName, setNewRoomName] = useState('');
  const [newScoreLimit, setNewScoreLimit] = useState(25);
  const [roomError, setRoomError] = useState<string | null>(null);

  // Offline Practice Session State (Team, Solo FFA, Gun Game)
  const [practiceMode, setPracticeMode] = useState<{
    active: boolean;
    kind: CodmPracticeKind;
    mode: 'team' | 'solo';
    gunTier: number;
    votingEndsAt: number | null;
    playerCount: number;
    vote: CodmVoteChoice;
    teamAScore: number;
    teamBScore: number;
    localKills: number;
    localDeaths: number;
    localScore: number;
    matchEndsAt: number;
    winnerText: string | null;
    modeReason: string;
  } | null>(null);

  // Gunsmith Loadout, Weapon, Grenades, Killstreaks & Persistent Rank/XP
  const [weaponId, setWeaponId] = useState<CodmWeaponId>('m4a1');
  const [opticId, setOpticId] = useState<CodmOpticId>('red-dot');
  const [muzzleId, setMuzzleId] = useState<CodmMuzzleId>('standard');
  const [activeGrenade, setActiveGrenade] = useState<CodmGrenadeId>('frag');
  const [grenadeCounts, setGrenadeCounts] = useState<Record<CodmGrenadeId, number>>({
    frag: 2,
    smoke: 1,
    flash: 1,
  });
  const [rankXp, setRankXp] = useState<number>(readStoredCodmXp);
  const [killStreak, setKillStreak] = useState(0);
  const [streakRewards, setStreakRewards] = useState({
    uavReady: false,
    boostReady: false,
    airstrikeReady: false,
    uavUntil: 0,
    boostUntil: 0,
  });
  const [streakBanner, setStreakBanner] = useState<string | null>(null);
  const [flashbangAlpha, setFlashbangAlpha] = useState(0);

  const [ammoState, setAmmoState] = useState<Record<CodmWeaponId, { mag: number; reserve: number }>>(() => ({
    m4a1: { mag: CODM_WEAPONS.m4a1.magSize, reserve: CODM_WEAPONS.m4a1.reserveMax },
    dlq33: { mag: CODM_WEAPONS.dlq33.magSize, reserve: CODM_WEAPONS.dlq33.reserveMax },
    qq9: { mag: CODM_WEAPONS.qq9.magSize, reserve: CODM_WEAPONS.qq9.reserveMax },
    by15: { mag: CODM_WEAPONS.by15.magSize, reserve: CODM_WEAPONS.by15.reserveMax },
  }));
  const [reloading, setReloading] = useState(false);
  const [isAds, setIsAds] = useState(false);
  const [muted, setMuted] = useState(false);
  const [touchControls, setTouchControls] = useState(false);
  const [pointerLocked, setPointerLocked] = useState(false);
  const [showScoreboard, setShowScoreboard] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [hudStats, setHudStats] = useState({
    hp: 100,
    armor: 50,
    alive: true,
    zone: 'reactor' as CodmZoneId,
    stimReadyIn: 0,
    respawnIn: 0,
    sliding: false,
  });
  const [hitmarker, setHitmarker] = useState<{
    active: boolean;
    headshot: boolean;
    killed: boolean;
  }>({ active: false, headshot: false, killed: false });
  const [damageFlash, setDamageFlash] = useState(false);
  const [killFeed, setKillFeed] = useState<CodmKillFeedItem[]>([]);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [contextLost, setContextLost] = useState(false);

  // Refs for real-time 60fps simulation
  const stageWrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const activeRoomRef = useRef<CodmRoomSnapshot | null>(null);
  activeRoomRef.current = activeRoom;
  const practiceModeRef = useRef(practiceMode);
  practiceModeRef.current = practiceMode;
  const weaponIdRef = useRef<CodmWeaponId>(weaponId);
  weaponIdRef.current = weaponId;
  const opticIdRef = useRef<CodmOpticId>(opticId);
  opticIdRef.current = opticId;
  const muzzleIdRef = useRef<CodmMuzzleId>(muzzleId);
  muzzleIdRef.current = muzzleId;
  const activeGrenadeRef = useRef<CodmGrenadeId>(activeGrenade);
  activeGrenadeRef.current = activeGrenade;
  const grenadeCountsRef = useRef(grenadeCounts);
  grenadeCountsRef.current = grenadeCounts;
  const streakRewardsRef = useRef(streakRewards);
  streakRewardsRef.current = streakRewards;
  const ammoRef = useRef(ammoState);
  ammoRef.current = ammoState;
  const reloadingRef = useRef(reloading);
  reloadingRef.current = reloading;
  const isAdsRef = useRef(isAds);
  isAdsRef.current = isAds;
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const selfSocketIdRef = useRef(selfSocketId);
  selfSocketIdRef.current = selfSocketId;

  const remotePlayersRef = useRef<Map<string, RemotePose>>(new Map());
  const radarBlipsRef = useRef<RadarBlip[]>([]);
  const tracersPendingRef = useRef<Array<{ from: THREE.Vector3; to: THREE.Vector3; color: number }>>([]);
  const grenadeThrowQueueRef = useRef<CodmGrenadeId[]>([]);
  const airstrikeQueueRef = useRef<number>(0);
  const localPlayerRef = useRef({
    x: 0,
    y: 0,
    z: -48,
    vy: 0,
    yaw: Math.PI,
    pitch: 0,
    onGround: true,
    crouching: false,
    slideBoost: 0,
    hp: 100,
    armor: 50,
    alive: true,
    respawnAt: 0,
    lastFiredAt: 0,
    lastStimAt: 0,
    recoilPitch: 0,
    walkBob: 0,
    muzzleFlashUntil: 0,
    fireHeld: false,
    team: 'A' as CodmTeam,
  });
  const keysRef = useRef<Record<string, boolean>>({});
  const touchMoveRef = useRef({ x: 0, y: 0 });
  const lastVoteSecondRef = useRef<number>(-1);

  const inCombat = Boolean(
    (activeRoom && activeRoom.phase === 'playing') ||
      (practiceMode && practiceMode.active && practiceMode.votingEndsAt === null)
  );

  // Sync clock every 200ms for smooth countdowns (5s vote, match clock, respawn)
  useEffect(() => {
    const id = window.setInterval(() => {
      const now = Date.now();
      setNowMs(now);

      // Play vote tick beep during 5-second vote
      const voteEnd =
        activeRoomRef.current?.phase === 'voting'
          ? activeRoomRef.current.voteEndsAt
          : practiceModeRef.current?.votingEndsAt ?? null;
      if (voteEnd && voteEnd > now) {
        const sec = Math.ceil((voteEnd - now) / 1000);
        if (sec !== lastVoteSecondRef.current && sec >= 1 && sec <= 5) {
          lastVoteSecondRef.current = sec;
          playCodmVoteTick(false, mutedRef.current);
        }
      } else {
        lastVoteSecondRef.current = -1;
      }

      // Handle practice vote expiry (5s vote simulation with strict even-player check!)
      const pm = practiceModeRef.current;
      if (pm && pm.active && pm.votingEndsAt && now >= pm.votingEndsAt) {
        playCodmVoteTick(true, mutedRef.current);
        const isEven = pm.playerCount >= 2 && pm.playerCount % 2 === 0;
        const resolvedMode: 'team' | 'solo' =
          pm.kind === 'gun-game' ? 'solo' : pm.vote === 'team' && isEven ? 'team' : 'solo';
        const reason =
          pm.kind === 'gun-game'
            ? `Gun Game Active (${GUN_GAME_ORDER.length} Weapon Tiers — 1 Kill = Next Gun!)`
            : pm.vote === 'team' && !isEven
              ? `Team voted, but ${pm.playerCount} players is ODD — Auto Solo FFA (Even rule)!`
              : resolvedMode === 'team'
                ? `Team Vote Passed (${pm.playerCount / 2}v${pm.playerCount / 2}) • North Fort vs South Bunker!`
                : 'Solo FFA Vote Passed — Free-For-All!';

        const bots = createBotSquad(resolvedMode);
        remotePlayersRef.current.clear();
        for (const b of bots) remotePlayersRef.current.set(b.socketId, b);

        const spawn = resolvedMode === 'team' ? TEAM_A_SPAWNS[0] : SOLO_FFA_SPAWNS[0];
        localPlayerRef.current.x = spawn.x;
        localPlayerRef.current.y = spawn.y;
        localPlayerRef.current.z = spawn.z;
        localPlayerRef.current.yaw = spawn.yaw;
        localPlayerRef.current.pitch = 0;
        localPlayerRef.current.hp = 100;
        localPlayerRef.current.armor = 50;
        localPlayerRef.current.alive = true;
        localPlayerRef.current.team = resolvedMode === 'team' ? 'A' : 'FFA';

        if (pm.kind === 'gun-game') {
          setWeaponId(GUN_GAME_ORDER[0]);
        }

        setPracticeMode((prev) =>
          prev
            ? {
                ...prev,
                mode: resolvedMode,
                votingEndsAt: null,
                modeReason: reason,
                matchEndsAt: now + 240_000,
              }
            : null
        );
      }
    }, 200);
    return () => window.clearInterval(id);
  }, []);

  // Request room list when connected
  useEffect(() => {
    if (wsConnected && sendWsEvent) {
      sendWsEvent('codm:list_rooms', {});
    }
  }, [wsConnected, sendWsEvent]);

  // Subscribe to WebSocket CODM multiplayer events
  useEffect(() => {
    if (!subscribeWsEvent) return;
    const unsub = subscribeWsEvent((event, payload) => {
      if (event === 'codm:rooms') {
        setRooms((payload as CodmRoomSummary[]) || []);
      } else if (event === 'codm:joined' || event === 'codm:room_snapshot') {
        const snap = payload as CodmRoomSnapshot;
        setActiveRoom(snap);
        setRoomError(null);

        const myId = selfSocketIdRef.current;
        const nextRemotes = new Map<string, RemotePose>();
        for (const p of snap.players) {
          if (p.socketId === myId) {
            if (event === 'codm:joined') {
              localPlayerRef.current.x = p.x;
              localPlayerRef.current.y = p.y;
              localPlayerRef.current.z = p.z;
              localPlayerRef.current.yaw = p.yaw;
              localPlayerRef.current.pitch = 0;
            }
            localPlayerRef.current.team = p.team;
            localPlayerRef.current.hp = p.hp;
            localPlayerRef.current.armor = p.armor;
            localPlayerRef.current.alive = p.alive;
            localPlayerRef.current.respawnAt = p.respawnAt;
          } else {
            nextRemotes.set(p.socketId, {
              socketId: p.socketId,
              username: p.username,
              team: p.team,
              x: p.x,
              y: p.y,
              z: p.z,
              yaw: p.yaw,
              pitch: p.pitch,
              crouching: p.crouching,
              weaponId: p.weaponId,
              hp: p.hp,
              armor: p.armor,
              alive: p.alive,
            });
          }
        }
        remotePlayersRef.current = nextRemotes;
      } else if (event === 'codm:match_started') {
        const snap = payload as CodmRoomSnapshot;
        setActiveRoom(snap);
        playCodmVoteTick(true, mutedRef.current);
        const me = snap.players.find((p) => p.socketId === selfSocketIdRef.current);
        if (me) {
          localPlayerRef.current.x = me.x;
          localPlayerRef.current.y = me.y;
          localPlayerRef.current.z = me.z;
          localPlayerRef.current.yaw = me.yaw;
          localPlayerRef.current.pitch = 0;
          localPlayerRef.current.hp = me.hp;
          localPlayerRef.current.armor = me.armor;
          localPlayerRef.current.alive = true;
          localPlayerRef.current.team = me.team;
        }
      } else if (event === 'codm:respawned') {
        const sp = payload as { x: number; y: number; z: number; yaw: number };
        localPlayerRef.current.x = sp.x;
        localPlayerRef.current.y = sp.y;
        localPlayerRef.current.z = sp.z;
        localPlayerRef.current.yaw = sp.yaw;
        localPlayerRef.current.pitch = 0;
        localPlayerRef.current.vy = 0;
        localPlayerRef.current.hp = 100;
        localPlayerRef.current.armor = 50;
        localPlayerRef.current.alive = true;
      } else if (event === 'codm:pose') {
        const pose = payload as RemotePose;
        const existing = remotePlayersRef.current.get(pose.socketId);
        if (existing) {
          existing.x = pose.x;
          existing.y = pose.y;
          existing.z = pose.z;
          existing.yaw = pose.yaw;
          existing.pitch = pose.pitch;
          existing.crouching = pose.crouching;
          existing.weaponId = pose.weaponId;
          existing.team = pose.team;
          existing.hp = pose.hp;
          existing.armor = pose.armor;
          existing.alive = pose.alive;
        } else {
          remotePlayersRef.current.set(pose.socketId, pose);
        }
      } else if (event === 'codm:tracer') {
        const data = payload as {
          shooterId: string;
          team: CodmTeam;
          from: { x: number; y: number; z: number };
          to: { x: number; y: number; z: number };
          shooterPos: { x: number; z: number };
        };
        if (data.shooterId !== selfSocketIdRef.current) {
          tracersPendingRef.current.push({
            from: new THREE.Vector3(data.from.x, data.from.y, data.from.z),
            to: new THREE.Vector3(data.to.x, data.to.y, data.to.z),
            color: data.team === 'A' ? 0x38bdf8 : data.team === 'B' ? 0xf43f5e : 0xfbbf24,
          });
          radarBlipsRef.current.push({
            x: data.shooterPos.x,
            z: data.shooterPos.z,
            team: data.team,
            expiresAt: Date.now() + 2600,
          });
        }
      } else if (event === 'codm:hit_confirm') {
        const info = payload as { headshot: boolean; killed: boolean };
        playCodmHitmarker(info.headshot, info.killed, mutedRef.current);
        setHitmarker({ active: true, headshot: info.headshot, killed: info.killed });
        window.setTimeout(() => setHitmarker({ active: false, headshot: false, killed: false }), 160);
      } else if (event === 'codm:damaged') {
        const info = payload as { hp: number; armor: number };
        localPlayerRef.current.hp = info.hp;
        localPlayerRef.current.armor = info.armor;
        setDamageFlash(true);
        window.setTimeout(() => setDamageFlash(false), 180);
      } else if (event === 'codm:killfeed') {
        const item = payload as CodmKillFeedItem;
        setKillFeed((prev) => [item, ...prev].slice(0, 5));
      } else if (event === 'codm:error') {
        const err = payload as { message?: string };
        setRoomError(err.message || 'Room error');
      }
    });
    return unsub;
  }, [subscribeWsEvent]);

  // Trigger Reload helper
  const triggerReload = useCallback(() => {
    const wid = weaponIdRef.current;
    const spec = CODM_WEAPONS[wid];
    const cur = ammoRef.current[wid];
    if (reloadingRef.current || cur.mag >= spec.magSize || cur.reserve <= 0) return;

    setReloading(true);
    setIsAds(false);
    playCodmReloadSound(mutedRef.current);
    window.setTimeout(() => {
      setAmmoState((prev) => {
        const c = prev[wid];
        const needed = spec.magSize - c.mag;
        const take = Math.min(needed, c.reserve);
        return {
          ...prev,
          [wid]: { mag: c.mag + take, reserve: c.reserve - take },
        };
      });
      setReloading(false);
    }, spec.reloadMs);
  }, []);

  const triggerStim = useCallback(() => {
    const lp = localPlayerRef.current;
    const now = Date.now();
    if (!lp.alive || now - lp.lastStimAt < 16_000) return;
    lp.lastStimAt = now;
    if (activeRoomRef.current && sendWsEvent) {
      sendWsEvent('codm:stim', {});
    } else {
      lp.hp = Math.min(100, lp.hp + 45);
      lp.armor = Math.min(50, lp.armor + 15);
    }
  }, [sendWsEvent]);

  const awardCodmXp = useCallback((amount: number) => {
    setRankXp((prev) => {
      const next = prev + amount;
      try {
        localStorage.setItem(CODM_XP_STORAGE_KEY, String(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
  }, []);

  const showStreakNotice = useCallback((text: string) => {
    setStreakBanner(text);
    window.setTimeout(() => setStreakBanner((cur) => (cur === text ? null : cur)), 2600);
  }, []);

  const registerLocalKillStreak = useCallback(
    (headshot: boolean, victimName: string, victimTeam: CodmTeam, usedWeapon: CodmWeaponId) => {
      awardCodmXp(headshot ? 45 : 30);
      setKillStreak((prev) => {
        const next = prev + 1;
        if (next === 3) {
          setStreakRewards((sr) => ({ ...sr, uavReady: true }));
          showStreakNotice('3 KILLSTREAK: UAV RADAR READY! Press [5]');
        } else if (next === 5) {
          setStreakRewards((sr) => ({ ...sr, boostReady: true }));
          showStreakNotice('5 KILLSTREAK: OVERDRIVE BOOST READY! Press [6]');
        } else if (next === 7) {
          setStreakRewards((sr) => ({ ...sr, airstrikeReady: true }));
          showStreakNotice('7 KILLSTREAK: TACTICAL AIRSTRIKE READY! Press [7]');
        }
        return next;
      });

      setKillFeed((prev) =>
        [
          {
            id: `${Date.now()}-${Math.random()}`,
            killerName: studioUser?.username || 'You',
            killerTeam: localPlayerRef.current.team,
            victimName,
            victimTeam,
            weaponId: usedWeapon,
            headshot,
            timestamp: Date.now(),
          },
          ...prev,
        ].slice(0, 5)
      );

      setPracticeMode((prev) => {
        if (!prev) return prev;
        const nextKills = prev.localKills + 1;
        const nextA = prev.mode === 'team' ? prev.teamAScore + 1 : prev.teamAScore;

        if (prev.kind === 'gun-game') {
          const nextTier = prev.gunTier + 1;
          const wonGunGame = nextTier >= GUN_GAME_ORDER.length;
          if (!wonGunGame) {
            const nextWeapon = GUN_GAME_ORDER[nextTier];
            setWeaponId(nextWeapon);
            setAmmoState((am) => ({
              ...am,
              [nextWeapon]: {
                mag: CODM_WEAPONS[nextWeapon].magSize,
                reserve: CODM_WEAPONS[nextWeapon].reserveMax,
              },
            }));
            showStreakNotice(`GUN GAME TIER ${nextTier + 1}/${GUN_GAME_ORDER.length}: ${CODM_WEAPONS[nextWeapon].name}`);
          } else {
            awardCodmXp(150);
          }
          return {
            ...prev,
            gunTier: nextTier,
            localKills: nextKills,
            localScore: prev.localScore + (headshot ? 150 : 100),
            winnerText: wonGunGame
              ? `GUN GAME CHAMPION! All ${GUN_GAME_ORDER.length} Weapons Cleared!`
              : prev.winnerText,
          };
        }

        const won =
          (prev.mode === 'team' && nextA >= 20) ||
          (prev.mode === 'solo' && nextKills >= 20);
        if (won) awardCodmXp(120);
        return {
          ...prev,
          localKills: nextKills,
          localScore: prev.localScore + (headshot ? 150 : 100),
          teamAScore: nextA,
          winnerText: won
            ? prev.mode === 'team'
              ? 'TEAM A (NORTH FORT) VICTORY! 20 Kills Reached!'
              : `SOLO CHAMPION! ${nextKills} Kills Reached!`
            : prev.winnerText,
        };
      });
    },
    [awardCodmXp, showStreakNotice, studioUser?.username]
  );

  const triggerGrenadeThrow = useCallback(() => {
    const lp = localPlayerRef.current;
    if (!lp.alive) return;
    const g = activeGrenadeRef.current;
    if ((grenadeCountsRef.current[g] ?? 0) <= 0) return;
    setGrenadeCounts((prev) => ({
      ...prev,
      [g]: Math.max(0, prev[g] - 1),
    }));
    grenadeThrowQueueRef.current.push(g);
  }, []);

  const triggerKillstreak = useCallback(
    (kind: 'uav' | 'boost' | 'airstrike') => {
      const sr = streakRewardsRef.current;
      const now = Date.now();
      if (kind === 'uav' && sr.uavReady) {
        playCodmKillstreakSfx('uav', mutedRef.current);
        setStreakRewards((prev) => ({ ...prev, uavReady: false, uavUntil: now + 20_000 }));
        showStreakNotice('UAV ONLINE — ALL ENEMIES REVEALED ON RADAR (20s)');
      } else if (kind === 'boost' && sr.boostReady) {
        playCodmKillstreakSfx('boost', mutedRef.current);
        localPlayerRef.current.hp = 100;
        localPlayerRef.current.armor = 100;
        setStreakRewards((prev) => ({ ...prev, boostReady: false, boostUntil: now + 14_000 }));
        showStreakNotice('OVERDRIVE ACTIVE — +30% SPEED & MAX ARMOR');
      } else if (kind === 'airstrike' && sr.airstrikeReady) {
        playCodmKillstreakSfx('airstrike', mutedRef.current);
        setStreakRewards((prev) => ({ ...prev, airstrikeReady: false }));
        airstrikeQueueRef.current += 5;
        showStreakNotice('TACTICAL AIRSTRIKE INBOUND ON HOSTILES!');
      }
    },
    [showStreakNotice]
  );

  // Start Offline Practice vs Bots (Team, Solo FFA, or Gun Game!)
  const startPracticeSession = useCallback(
    (initialVote: CodmVoteChoice, totalCount: number, kind: CodmPracticeKind = initialVote) => {
      setActiveRoom(null);
      setKillFeed([]);
      setKillStreak(0);
      setStreakRewards({
        uavReady: false,
        boostReady: false,
        airstrikeReady: false,
        uavUntil: 0,
        boostUntil: 0,
      });
      setGrenadeCounts({ frag: 2, smoke: 1, flash: 1 });
      setAmmoState({
        m4a1: { mag: CODM_WEAPONS.m4a1.magSize, reserve: CODM_WEAPONS.m4a1.reserveMax },
        dlq33: { mag: CODM_WEAPONS.dlq33.magSize, reserve: CODM_WEAPONS.dlq33.reserveMax },
        qq9: { mag: CODM_WEAPONS.qq9.magSize, reserve: CODM_WEAPONS.qq9.reserveMax },
        by15: { mag: CODM_WEAPONS.by15.magSize, reserve: CODM_WEAPONS.by15.reserveMax },
      });
      if (kind === 'gun-game') {
        setWeaponId(GUN_GAME_ORDER[0]);
      }
      setPracticeMode({
        active: true,
        kind,
        mode: kind === 'gun-game' ? 'solo' : initialVote,
        gunTier: 0,
        votingEndsAt: kind === 'gun-game' ? Date.now() + 2000 : Date.now() + 5000,
        playerCount: totalCount,
        vote: initialVote,
        teamAScore: 0,
        teamBScore: 0,
        localKills: 0,
        localDeaths: 0,
        localScore: 0,
        matchEndsAt: Date.now() + 245_000,
        winnerText: null,
        modeReason: kind === 'gun-game' ? 'Gun Game Loading...' : '5-Second Vote Active!',
      });
    },
    []
  );

  // =========================================================================
  // MAIN THREE.JS FPS ENGINE & LOOP (Runs during active combat!)
  // =========================================================================
  useEffect(() => {
    if (!inCombat) return;
    const container = canvasHostRef.current;
    if (!container) return;

    // 1. Software GL probe per threejs skill
    const probe = document.createElement('canvas');
    const probeGl = (probe.getContext('webgl2') ||
      probe.getContext('webgl')) as WebGLRenderingContext | null;
    const debugExt = probeGl?.getExtension('WEBGL_debug_renderer_info') ?? null;
    const glRenderer = debugExt
      ? String(probeGl?.getParameter(debugExt.UNMASKED_RENDERER_WEBGL) ?? '')
      : '';
    const isSoftwareGl = /swiftshader|llvmpipe|software|angle.*swiftshader/i.test(glRenderer);

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 540;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1528);
    scene.fog = new THREE.FogExp2(0x0d192e, 0.0085);

    const camera = new THREE.PerspectiveCamera(75, width / height, 0.08, 340);
    camera.rotation.order = 'YXZ';
    scene.add(camera);

    // PMREM Environment for crisp metallic reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    // Lighting Rig
    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.92);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff1e0, 2.1);
    sun.position.set(42, 68, -28);
    if (!isSoftwareGl) {
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
      sun.shadow.camera.near = 10;
      sun.shadow.camera.far = 180;
      sun.shadow.camera.left = -68;
      sun.shadow.camera.right = 68;
      sun.shadow.camera.top = 68;
      sun.shadow.camera.bottom = -68;
    }
    scene.add(sun);

    const rim = new THREE.DirectionalLight(0x38bdf8, 0.7);
    rim.position.set(-48, 30, 50);
    scene.add(rim);

    // Textures + Full 6-Zone CODM World
    const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), isSoftwareGl ? 2 : 8);
    const textures = createCodmTextures(maxAniso);
    const world = buildCodmWorld(textures, !isSoftwareGl);
    scene.add(world.root);

    // Viewmodel Holder attached to camera (rebuilt cleanly when Weapon/Optic/Muzzle changes)
    const vmHolder = new THREE.Group();
    camera.add(vmHolder);
    let currentVmWeaponId: CodmWeaponId = weaponIdRef.current;
    let currentVmOptic: CodmOpticId = opticIdRef.current;
    let currentVmMuzzle: CodmMuzzleId = muzzleIdRef.current;
    let currentVm = createWeaponViewModel(currentVmWeaponId, currentVmOptic, currentVmMuzzle);
    vmHolder.add(currentVm.group);

    // Remote Soldiers / Bots Registry & Tactical Grenades / Smoke Clouds
    const soldierMeshes = new Map<string, TacticalSoldierMesh>();
    const activeTracers: TracerEffect[] = [];
    const activeGrenades: ActiveGrenade3D[] = [];
    const blastEffects: BlastEffect3D[] = [];
    const smokeClouds: Array<{ x: number; y: number; z: number; radius: number; expiresAt: number }> = [];
    let lastAirstrikeDropAt = 0;
    const muzzleWorldPos = new THREE.Vector3();
    const rayOrigin = new THREE.Vector3();
    const rayDir = new THREE.Vector3();
    const raycaster = new THREE.Raycaster();
    const targetHitMeshes: THREE.Object3D[] = [];

    const spawnTracerLine = (from: THREE.Vector3, to: THREE.Vector3, colorHex: number) => {
      const geom = new THREE.BufferGeometry().setFromPoints([from.clone(), to.clone()]);
      const mat = new THREE.LineBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.9,
      });
      const line = new THREE.Line(geom, mat);
      scene.add(line);
      activeTracers.push({
        line,
        expiresAt: performance.now() + 90,
      });
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    // PointerLock & Camera Look
    const onMouseMove = (e: MouseEvent) => {
      if (document.pointerLockElement !== renderer.domElement) return;
      const lp = localPlayerRef.current;
      const sens = isAdsRef.current ? 0.0011 : 0.0021;
      lp.yaw -= e.movementX * sens;
      lp.pitch = Math.max(-1.42, Math.min(1.42, lp.pitch - e.movementY * sens));
    };

    const onPointerLockChange = () => {
      setPointerLocked(document.pointerLockElement === renderer.domElement);
    };

    const onMouseDown = (e: MouseEvent) => {
      if (e.button === 0) {
        if (document.pointerLockElement !== renderer.domElement) {
          renderer.domElement.requestPointerLock?.();
        } else {
          localPlayerRef.current.fireHeld = true;
        }
      } else if (e.button === 2) {
        setIsAds((prev) => !prev);
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 0) {
        localPlayerRef.current.fireHeld = false;
      }
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    const onKeyDown = (e: KeyboardEvent) => {
      keysRef.current[e.code] = true;
      if (e.code === 'KeyR') triggerReload();
      else if (e.code === 'KeyQ') setIsAds((v) => !v);
      else if (e.code === 'KeyE') triggerStim();
      else if (e.code === 'KeyG') triggerGrenadeThrow();
      else if (e.code === 'KeyV') {
        setActiveGrenade((prev) => GRENADE_ORDER[(GRENADE_ORDER.indexOf(prev) + 1) % GRENADE_ORDER.length]);
      } else if (e.code === 'KeyC') {
        const lp = localPlayerRef.current;
        if (!lp.crouching && (keysRef.current['ShiftLeft'] || keysRef.current['ShiftRight'])) {
          lp.slideBoost = 0.48; // CODM tactical sprint slide!
        }
        lp.crouching = !lp.crouching;
      } else if (e.code === 'Digit1' && practiceModeRef.current?.kind !== 'gun-game') setWeaponId('m4a1');
      else if (e.code === 'Digit2' && practiceModeRef.current?.kind !== 'gun-game') setWeaponId('dlq33');
      else if (e.code === 'Digit3' && practiceModeRef.current?.kind !== 'gun-game') setWeaponId('qq9');
      else if (e.code === 'Digit4' && practiceModeRef.current?.kind !== 'gun-game') setWeaponId('by15');
      else if (e.code === 'Digit5') triggerKillstreak('uav');
      else if (e.code === 'Digit6') triggerKillstreak('boost');
      else if (e.code === 'Digit7') triggerKillstreak('airstrike');
      else if (e.code === 'Tab') {
        e.preventDefault();
        setShowScoreboard(true);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
      if (e.code === 'Tab') {
        setShowScoreboard(false);
      }
    };

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    renderer.domElement.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    renderer.domElement.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const rw = Math.max(320, entry.contentRect.width);
        const rh = Math.max(240, entry.contentRect.height);
        camera.aspect = rw / rh;
        camera.updateProjectionMatrix();
        renderer.setSize(rw, rh, false);
      }
    });
    resizeObserver.observe(container);

    const detonateAtPoint = (kind: CodmGrenadeId, pos: THREE.Vector3) => {
      const lp = localPlayerRef.current;
      playCodmGrenadeSfx(kind, mutedRef.current);

      if (kind === 'frag') {
        const geo = new THREE.SphereGeometry(0.9, 14, 14);
        const mat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.78 });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.copy(pos);
        scene.add(mesh);
        blastEffects.push({
          mesh,
          expiresAt: performance.now() + 380,
          expandSpeed: 18,
          kind: 'frag',
          pos: pos.clone(),
        });

        let hitAny = false;
        let killedAny = false;
        for (const bot of remotePlayersRef.current.values()) {
          if (!bot.alive) continue;
          if (lp.team !== 'FFA' && bot.team === lp.team) continue;
          const dist = Math.hypot(bot.x - pos.x, bot.y + 1 - pos.y, bot.z - pos.z);
          if (dist < 10.5) {
            const dmg = Math.round(145 * Math.max(0.25, 1 - dist / 11));
            bot.hp = Math.max(0, bot.hp - dmg);
            hitAny = true;
            if (bot.hp <= 0) {
              bot.alive = false;
              bot.deaths = (bot.deaths ?? 0) + 1;
              bot.aiRespawnAt = Date.now() + 3000;
              killedAny = true;
              registerLocalKillStreak(false, bot.username, bot.team, weaponIdRef.current);
            }
          }
        }
        if (hitAny) {
          playCodmHitmarker(false, killedAny, mutedRef.current);
          setHitmarker({ active: true, headshot: false, killed: killedAny });
          window.setTimeout(() => setHitmarker({ active: false, headshot: false, killed: false }), 180);
        }
      } else if (kind === 'smoke') {
        const geo = new THREE.SphereGeometry(4.6, 16, 16);
        const mat = new THREE.MeshStandardMaterial({
          color: 0xcbd5e1,
          transparent: true,
          opacity: 0.64,
          roughness: 1,
          depthWrite: false,
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.copy(pos).setY(pos.y + 1.6);
        scene.add(mesh);
        blastEffects.push({
          mesh,
          expiresAt: performance.now() + 9000,
          expandSpeed: 0.45,
          kind: 'smoke',
          pos: pos.clone(),
        });
        smokeClouds.push({
          x: pos.x,
          y: pos.y + 1.6,
          z: pos.z,
          radius: 5.5,
          expiresAt: performance.now() + 9000,
        });
      } else {
        const geo = new THREE.SphereGeometry(0.7, 12, 12);
        const mat = new THREE.MeshBasicMaterial({ color: 0xfef9c3, transparent: true, opacity: 0.92 });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.copy(pos);
        scene.add(mesh);
        blastEffects.push({
          mesh,
          expiresAt: performance.now() + 300,
          expandSpeed: 22,
          kind: 'flash',
          pos: pos.clone(),
        });
        const stunUntil = Date.now() + 3800;
        for (const bot of remotePlayersRef.current.values()) {
          if (!bot.alive) continue;
          if (lp.team !== 'FFA' && bot.team === lp.team) continue;
          const dist = Math.hypot(bot.x - pos.x, bot.z - pos.z);
          if (dist < 13) {
            bot.aiStunUntil = stunUntil;
          }
        }
        const playerDist = Math.hypot(lp.x - pos.x, lp.z - pos.z);
        if (playerDist < 11) {
          setFlashbangAlpha(0.75);
          window.setTimeout(() => setFlashbangAlpha(0), 650);
        }
      }
    };

    const fireWeapon = () => {
      const lp = localPlayerRef.current;
      const wid = weaponIdRef.current;
      const opticSpec = CODM_OPTICS[opticIdRef.current];
      const muzzleSpec = CODM_MUZZLES[muzzleIdRef.current];
      const spec = CODM_WEAPONS[wid];
      const curAmmo = ammoRef.current[wid];
      const now = performance.now();

      if (!lp.alive || reloadingRef.current) return;
      if (now - lp.lastFiredAt < spec.fireRateMs) return;
      if (curAmmo.mag <= 0) {
        triggerReload();
        return;
      }

      lp.lastFiredAt = now;
      lp.muzzleFlashUntil = now + (muzzleSpec.silenced ? 35 : 55);
      lp.recoilPitch = Math.min(0.14, lp.recoilPitch + spec.recoilKick * muzzleSpec.recoilMult);
      if (!spec.auto) lp.fireHeld = false;

      // Consume 1 round
      setAmmoState((prev) => ({
        ...prev,
        [wid]: { ...prev[wid], mag: Math.max(0, prev[wid].mag - 1) },
      }));
      playCodmGunshot(wid, mutedRef.current, muzzleSpec.silenced);

      // Update camera world matrices & grab muzzle world pos
      camera.updateMatrixWorld();
      currentVm.muzzleTip.getWorldPosition(muzzleWorldPos);

      // Collect alive enemy hitboxes
      targetHitMeshes.length = 0;
      for (const [sid, pose] of remotePlayersRef.current.entries()) {
        if (!pose.alive) continue;
        if (lp.team !== 'FFA' && pose.team === lp.team) continue;
        const sm = soldierMeshes.get(sid);
        if (sm) {
          targetHitMeshes.push(sm.headMesh, sm.torsoMesh);
        }
      }

      const spread = (isAdsRef.current ? spec.spreadAds : spec.spreadHip) * opticSpec.spreadMult;
      const effectiveRange = spec.range + muzzleSpec.rangeBonus;
      const claimedHits: Array<{ targetSocketId: string; headshot: boolean }> = [];

      for (let p = 0; p < spec.pellets; p++) {
        rayOrigin.copy(camera.position);
        rayDir.set(0, 0, -1).applyQuaternion(camera.quaternion);
        rayDir.x += (Math.random() - 0.5) * spread * 2;
        rayDir.y += (Math.random() - 0.5) * spread * 2;
        rayDir.z += (Math.random() - 0.5) * spread * 2;
        rayDir.normalize();

        const wallDist = raycastMapGeometry(
          { x: rayOrigin.x, y: rayOrigin.y, z: rayOrigin.z },
          { x: rayDir.x, y: rayDir.y, z: rayDir.z },
          effectiveRange
        );

        let endDist = wallDist;
        raycaster.set(rayOrigin, rayDir);
        raycaster.far = wallDist;
        const hits = raycaster.intersectObjects(targetHitMeshes, false);

        if (hits.length > 0 && hits[0].distance <= wallDist) {
          endDist = hits[0].distance;
          const ud = hits[0].object.userData as { playerId?: string; bodyPart?: string };
          if (ud.playerId) {
            claimedHits.push({
              targetSocketId: ud.playerId,
              headshot: ud.bodyPart === 'head',
            });
          }
        }

        const impactPt = rayOrigin.clone().addScaledVector(rayDir, endDist);
        spawnTracerLine(muzzleWorldPos, impactPt, parseInt(spec.accentHex.slice(1), 16));
      }

      // Send online shot OR resolve offline bot damage!
      if (activeRoomRef.current && sendWsEvent) {
        rayOrigin.copy(camera.position);
        rayDir.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
        sendWsEvent('codm:fire', {
          weaponId: wid,
          ox: rayOrigin.x,
          oy: rayOrigin.y,
          oz: rayOrigin.z,
          dx: rayDir.x,
          dy: rayDir.y,
          dz: rayDir.z,
          hits: claimedHits,
        });
      } else if (practiceModeRef.current) {
        let dealtHit = false;
        let wasHead = false;
        let wasKill = false;
        for (const claim of claimedHits) {
          const bot = remotePlayersRef.current.get(claim.targetSocketId);
          if (!bot || !bot.alive) continue;
          const baseDmg = claim.headshot ? spec.damageHead : spec.damageBody;
          let rem = baseDmg;
          if (bot.armor > 0) {
            const abs = Math.min(bot.armor, Math.round(baseDmg * 0.4));
            bot.armor -= abs;
            rem -= Math.round(abs * 0.75);
          }
          bot.hp = Math.max(0, bot.hp - rem);
          dealtHit = true;
          if (claim.headshot) wasHead = true;
          if (bot.hp <= 0) {
            bot.alive = false;
            bot.deaths = (bot.deaths ?? 0) + 1;
            bot.aiRespawnAt = Date.now() + 3000;
            wasKill = true;
            registerLocalKillStreak(claim.headshot, bot.username, bot.team, wid);
          }
        }
        if (dealtHit) {
          playCodmHitmarker(wasHead, wasKill, mutedRef.current);
          setHitmarker({ active: true, headshot: wasHead, killed: wasKill });
          window.setTimeout(
            () => setHitmarker({ active: false, headshot: false, killed: false }),
            160
          );
        }
      }
    };

    // Main loop state
    let rafId = 0;
    let lastTime = performance.now();
    let lastNetSend = 0;
    let lastHudSync = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      if (document.hidden) {
        lastTime = now;
        return;
      }
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const lp = localPlayerRef.current;

      // Switch 3D viewmodel if player changed weapon or Gunsmith optic/silencer
      if (
        weaponIdRef.current !== currentVmWeaponId ||
        opticIdRef.current !== currentVmOptic ||
        muzzleIdRef.current !== currentVmMuzzle
      ) {
        vmHolder.remove(currentVm.group);
        currentVm.dispose();
        currentVmWeaponId = weaponIdRef.current;
        currentVmOptic = opticIdRef.current;
        currentVmMuzzle = muzzleIdRef.current;
        currentVm = createWeaponViewModel(currentVmWeaponId, currentVmOptic, currentVmMuzzle);
        vmHolder.add(currentVm.group);
      }

      // World Animations (Reactor Rings + South Bunker Radar Dish)
      world.reactorRingA.rotation.y += dt * 0.9;
      world.reactorRingA.rotation.x += dt * 0.35;
      world.reactorRingB.rotation.y -= dt * 1.15;
      world.reactorRingB.rotation.z += dt * 0.4;
      world.radarDishGroup.rotation.y += dt * 0.55;

      // Spawn Queued Grenades
      while (grenadeThrowQueueRef.current.length > 0) {
        const gKind = grenadeThrowQueueRef.current.shift()!;
        const gSpec = CODM_GRENADES[gKind];
        const gGeo = new THREE.SphereGeometry(0.14, 10, 10);
        const gMat = new THREE.MeshStandardMaterial({
          color: gSpec.colorHex,
          emissive: gSpec.colorHex,
          emissiveIntensity: 0.45,
        });
        const gMesh = new THREE.Mesh(gGeo, gMat);
        const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
        const startPos = camera.position.clone().addScaledVector(dir, 0.7);
        gMesh.position.copy(startPos);
        scene.add(gMesh);
        activeGrenades.push({
          kind: gKind,
          mesh: gMesh,
          pos: startPos,
          vel: dir.multiplyScalar(17).add(new THREE.Vector3(0, 4.8, 0)),
          detonateAt: now + gSpec.fuseMs,
        });
      }

      // Update In-Flight Grenades
      for (let i = activeGrenades.length - 1; i >= 0; i--) {
        const g = activeGrenades[i];
        g.vel.y -= 18 * dt;
        g.pos.addScaledVector(g.vel, dt);
        const gFloor = sampleSupportingFloorY(g.pos.x, g.pos.y, g.pos.z) + 0.14;
        if (g.pos.y < gFloor) {
          g.pos.y = gFloor;
          g.vel.y = Math.abs(g.vel.y) * 0.42;
          g.vel.x *= 0.72;
          g.vel.z *= 0.72;
        }
        g.mesh.position.copy(g.pos);
        if (now >= g.detonateAt) {
          const blastPos = g.pos.clone();
          scene.remove(g.mesh);
          g.mesh.geometry.dispose();
          (g.mesh.material as THREE.Material).dispose();
          activeGrenades.splice(i, 1);
          detonateAtPoint(g.kind, blastPos);
        }
      }

      // Process Airstrike Killstreak Salvo
      if (airstrikeQueueRef.current > 0 && now - lastAirstrikeDropAt > 260) {
        lastAirstrikeDropAt = now;
        airstrikeQueueRef.current -= 1;
        const targets = Array.from(remotePlayersRef.current.values()).filter(
          (b) => b.alive && (lp.team === 'FFA' || b.team !== lp.team)
        );
        const chosen = targets.length > 0 ? targets[Math.floor(Math.random() * targets.length)] : null;
        const strikePos = chosen
          ? new THREE.Vector3(
              chosen.x + (Math.random() - 0.5) * 4,
              chosen.y + 0.6,
              chosen.z + (Math.random() - 0.5) * 4
            )
          : new THREE.Vector3((Math.random() - 0.5) * 24, 1, (Math.random() - 0.5) * 24);
        spawnTracerLine(
          new THREE.Vector3(strikePos.x, strikePos.y + 38, strikePos.z),
          strikePos,
          0xf97316
        );
        detonateAtPoint('frag', strikePos);
      }

      // Update Blast/Smoke VFX
      for (let i = blastEffects.length - 1; i >= 0; i--) {
        const fx = blastEffects[i];
        fx.mesh.scale.addScalar(fx.expandSpeed * dt);
        if (now >= fx.expiresAt) {
          scene.remove(fx.mesh);
          fx.mesh.geometry.dispose();
          (fx.mesh.material as THREE.Material).dispose();
          blastEffects.splice(i, 1);
        }
      }

      // Prune expired smoke clouds
      for (let i = smokeClouds.length - 1; i >= 0; i--) {
        if (now >= smokeClouds[i].expiresAt) smokeClouds.splice(i, 1);
      }

      // Respawn check in practice mode
      if (!lp.alive && practiceModeRef.current && Date.now() >= lp.respawnAt) {
        const sp =
          lp.team === 'A'
            ? TEAM_A_SPAWNS[Math.floor(Math.random() * TEAM_A_SPAWNS.length)]
            : SOLO_FFA_SPAWNS[Math.floor(Math.random() * SOLO_FFA_SPAWNS.length)];
        lp.x = sp.x;
        lp.y = sp.y;
        lp.z = sp.z;
        lp.yaw = sp.yaw;
        lp.hp = 100;
        lp.armor = 50;
        lp.alive = true;
      }

      // Movement Simulation (including Slide & Killstreak Overdrive Boost!)
      const wid = weaponIdRef.current;
      const spec = CODM_WEAPONS[wid];
      const keys = keysRef.current;
      let moveFwd = (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) - (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0);
      let moveRight = (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0);
      moveFwd += touchMoveRef.current.y;
      moveRight += touchMoveRef.current.x;

      if (lp.alive) {
        const mag = Math.hypot(moveFwd, moveRight);
        if (mag > 1) {
          moveFwd /= mag;
          moveRight /= mag;
        }
        const sprinting = (keys['ShiftLeft'] || keys['ShiftRight']) && moveFwd > 0.2 && !isAdsRef.current;
        if (lp.slideBoost > 0) lp.slideBoost = Math.max(0, lp.slideBoost - dt);
        const boostMult = Date.now() < streakRewardsRef.current.boostUntil ? 1.3 : 1.0;
        const speed =
          (lp.slideBoost > 0 ? 14.5 : sprinting ? 9.8 : lp.crouching ? 4.3 : 7.0) *
          spec.moveSpeedMult *
          boostMult *
          (isAdsRef.current ? 0.72 : 1);

        const sinY = Math.sin(lp.yaw);
        const cosY = Math.cos(lp.yaw);
        // Forward is (-sinY, -cosY), Right is (cosY, -sinY)
        const vx = (-sinY * moveFwd + cosY * moveRight) * speed;
        const vz = (-cosY * moveFwd - sinY * moveRight) * speed;

        lp.x += vx * dt;
        lp.z += vz * dt;

        // Jump
        if (keys['Space'] && lp.onGround) {
          lp.vy = 8.4;
          lp.onGround = false;
          lp.crouching = false;
        }
        lp.vy -= 21.5 * dt;
        lp.y += lp.vy * dt;

        const floorY = sampleSupportingFloorY(lp.x, lp.y, lp.z);
        if (lp.y <= floorY) {
          lp.y = floorY;
          lp.vy = 0;
          lp.onGround = true;
        } else {
          lp.onGround = false;
        }

        const pHeight = lp.crouching || lp.slideBoost > 0 ? 1.15 : 1.75;
        const colRes = resolvePlayerWorldCollision(lp, 0.44, pHeight);
        if (colRes.hitCeiling && lp.vy > 0) {
          lp.vy = -0.5;
        }

        if (mag > 0.05 && lp.onGround) {
          lp.walkBob += dt * (sprinting ? 14 : 9.5);
        }

        if (lp.fireHeld) {
          fireWeapon();
        }
      }

      // Recoil recovery & Camera update
      lp.recoilPitch = Math.max(0, lp.recoilPitch - dt * 0.14);
      const eyeHeight = lp.slideBoost > 0 ? 0.85 : lp.crouching ? 1.08 : 1.56;
      camera.position.set(lp.x, lp.y + eyeHeight, lp.z);
      camera.rotation.y = lp.yaw;
      camera.rotation.x = Math.max(-1.45, Math.min(1.45, lp.pitch + lp.recoilPitch));

      // Smooth ADS FOV zoom (respects Gunsmith 4x Scope & Red Dot!)
      const opticSpec = CODM_OPTICS[opticIdRef.current];
      const baseAdsFov = Math.max(18, spec.adsFov + opticSpec.adsFovDelta);
      const targetFov = isAdsRef.current ? baseAdsFov : 75;
      if (Math.abs(camera.fov - targetFov) > 0.15) {
        camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 14);
        camera.updateProjectionMatrix();
      }

      // Viewmodel ADS positioning, bob & reload tilt
      const targetVmX = isAdsRef.current ? 0 : 0.24 + Math.sin(lp.walkBob) * 0.012;
      const targetVmY = reloadingRef.current
        ? -0.35
        : isAdsRef.current
          ? -0.145
          : -0.22 + Math.abs(Math.cos(lp.walkBob)) * 0.014;
      const targetVmZ = isAdsRef.current ? -0.32 : -0.44 + lp.recoilPitch * 0.9;
      currentVm.group.position.x += (targetVmX - currentVm.group.position.x) * Math.min(1, dt * 18);
      currentVm.group.position.y += (targetVmY - currentVm.group.position.y) * Math.min(1, dt * 18);
      currentVm.group.position.z += (targetVmZ - currentVm.group.position.z) * Math.min(1, dt * 18);
      currentVm.group.rotation.x = reloadingRef.current ? -0.65 : lp.recoilPitch * 1.6;
      currentVm.muzzleFlash.visible = now < lp.muzzleFlashUntil;
      // Hide 3D gun mesh inside sniper or 4x tactical scope glass overlay
      currentVm.group.visible = !(isAdsRef.current && (wid === 'dlq33' || opticIdRef.current === 'scope-4x'));

      // Offline Practice Bot AI Tick (respects Flashbang Stun + Smoke Cover!)
      if (practiceModeRef.current && !practiceModeRef.current.winnerText) {
        const curDateMs = Date.now();
        for (const bot of remotePlayersRef.current.values()) {
          if (!bot.isBot) continue;
          if (!bot.alive) {
            if (bot.aiRespawnAt && curDateMs >= bot.aiRespawnAt) {
              const sp =
                bot.team === 'A'
                  ? TEAM_A_SPAWNS[Math.floor(Math.random() * TEAM_A_SPAWNS.length)]
                  : bot.team === 'B'
                    ? TEAM_B_SPAWNS[Math.floor(Math.random() * TEAM_B_SPAWNS.length)]
                    : SOLO_FFA_SPAWNS[Math.floor(Math.random() * SOLO_FFA_SPAWNS.length)];
              bot.x = sp.x;
              bot.y = sp.y;
              bot.z = sp.z;
              bot.hp = 100;
              bot.armor = 50;
              bot.alive = true;
            }
            continue;
          }

          if (bot.aiStunUntil && curDateMs < bot.aiStunUntil) {
            continue;
          }

          bot.aiTimer = (bot.aiTimer ?? 0) - dt;
          if ((bot.aiTimer ?? 0) <= 0) {
            bot.aiTimer = 1.4 + Math.random() * 1.8;
            const toCenterAngle = Math.atan2(-bot.x, -bot.z);
            bot.aiPatrolYaw = toCenterAngle + (Math.random() - 0.5) * 1.6;
          }

          const byaw = bot.aiPatrolYaw ?? bot.yaw;
          bot.yaw = byaw;
          bot.x += Math.sin(byaw) * 4.1 * dt;
          bot.z += Math.cos(byaw) * 4.1 * dt;
          const bFloor = sampleSupportingFloorY(bot.x, bot.y, bot.z);
          bot.y += (bFloor - bot.y) * Math.min(1, dt * 10);
          resolvePlayerWorldCollision(bot, 0.44, 1.75);

          // Bot shoots local player if enemy & clean LOS not inside Smoke cloud
          const isEnemy = lp.team === 'FFA' || bot.team !== lp.team;
          const obscuredBySmoke = smokeClouds.some(
            (sc) =>
              Math.hypot(bot.x - sc.x, bot.z - sc.z) < sc.radius ||
              Math.hypot(lp.x - sc.x, lp.z - sc.z) < sc.radius
          );
          if (isEnemy && lp.alive && !obscuredBySmoke) {
            const dx = lp.x - bot.x;
            const dy = lp.y + 1.2 - (bot.y + 1.4);
            const dz = lp.z - bot.z;
            const dist = Math.hypot(dx, dy, dz);
            bot.aiFireCd = (bot.aiFireCd ?? 1) - dt;
            if (dist < 38 && (bot.aiFireCd ?? 0) <= 0) {
              const dir = { x: dx / dist, y: dy / dist, z: dz / dist };
              const wallD = raycastMapGeometry(
                { x: bot.x, y: bot.y + 1.4, z: bot.z },
                dir,
                dist
              );
              if (wallD + 0.4 >= dist) {
                bot.yaw = Math.atan2(-dx, -dz);
                bot.aiFireCd = 0.85 + Math.random() * 0.9;
                const bFrom = new THREE.Vector3(bot.x, bot.y + 1.35, bot.z);
                const missSpread = 0.14;
                const bTo = new THREE.Vector3(
                  lp.x + (Math.random() - 0.5) * 1.2,
                  lp.y + 1.1 + (Math.random() - 0.5) * 0.9,
                  lp.z + (Math.random() - 0.5) * 1.2
                );
                spawnTracerLine(bFrom, bTo, bot.team === 'B' ? 0xf43f5e : 0xfbbf24);
                radarBlipsRef.current.push({
                  x: bot.x,
                  z: bot.z,
                  team: bot.team,
                  expiresAt: curDateMs + 2200,
                });

                if (Math.random() < Math.max(0.22, 0.55 - dist * missSpread * 0.05)) {
                  const dmg = 14;
                  if (lp.armor > 0) {
                    lp.armor = Math.max(0, lp.armor - 6);
                    lp.hp = Math.max(0, lp.hp - 8);
                  } else {
                    lp.hp = Math.max(0, lp.hp - dmg);
                  }
                  setDamageFlash(true);
                  window.setTimeout(() => setDamageFlash(false), 140);
                  if (lp.hp <= 0) {
                    lp.alive = false;
                    lp.respawnAt = curDateMs + 3000;
                    setKillStreak(0);
                    setPracticeMode((prev) =>
                      prev
                        ? {
                            ...prev,
                            localDeaths: prev.localDeaths + 1,
                            teamBScore: prev.mode === 'team' ? prev.teamBScore + 1 : prev.teamBScore,
                          }
                        : null
                    );
                  }
                }
              }
            }
          }
        }
      }

      // Sync Remote Player 3D Meshes
      for (const [sid, sm] of soldierMeshes.entries()) {
        if (!remotePlayersRef.current.has(sid)) {
          scene.remove(sm.group);
          sm.dispose();
          soldierMeshes.delete(sid);
        }
      }
      for (const [sid, pose] of remotePlayersRef.current.entries()) {
        let sm = soldierMeshes.get(sid);
        if (!sm) {
          sm = createTacticalSoldierMesh(sid, pose.team, pose.team === lp.team);
          soldierMeshes.set(sid, sm);
          scene.add(sm.group);
        }
        sm.group.visible = pose.alive;
        if (pose.alive) {
          sm.group.position.x += (pose.x - sm.group.position.x) * Math.min(1, dt * 16);
          sm.group.position.y += (pose.y - sm.group.position.y) * Math.min(1, dt * 16);
          sm.group.position.z += (pose.z - sm.group.position.z) * Math.min(1, dt * 16);
          sm.group.rotation.y = pose.yaw;
          sm.group.scale.y = pose.crouching ? 0.72 : 1.0;
        }
      }

      // Pending remote tracers + expiration cleanup
      while (tracersPendingRef.current.length > 0) {
        const t = tracersPendingRef.current.shift()!;
        spawnTracerLine(t.from, t.to, t.color);
      }
      for (let i = activeTracers.length - 1; i >= 0; i--) {
        if (now >= activeTracers[i].expiresAt) {
          scene.remove(activeTracers[i].line);
          activeTracers[i].line.geometry.dispose();
          (activeTracers[i].line.material as THREE.Material).dispose();
          activeTracers.splice(i, 1);
        }
      }

      // Send local WebSocket pose @ 20Hz
      if (activeRoomRef.current && sendWsEvent && now - lastNetSend > 50) {
        lastNetSend = now;
        sendWsEvent('codm:state', {
          x: Number(lp.x.toFixed(2)),
          y: Number(lp.y.toFixed(2)),
          z: Number(lp.z.toFixed(2)),
          yaw: Number(lp.yaw.toFixed(3)),
          pitch: Number(lp.pitch.toFixed(3)),
          crouching: lp.crouching,
          weaponId: wid,
        });
      }

      // Update React HUD & Tactical Minimap + UAV Radar @ ~10Hz
      if (now - lastHudSync > 100) {
        lastHudSync = now;
        const zone = detectCodmZone(lp.x, lp.y, lp.z);
        const stimCd = Math.max(0, Math.ceil((16_000 - (Date.now() - lp.lastStimAt)) / 1000));
        const respCd = !lp.alive ? Math.max(0, Math.ceil((lp.respawnAt - Date.now()) / 1000)) : 0;
        setHudStats({
          hp: lp.hp,
          armor: lp.armor,
          alive: lp.alive,
          zone,
          stimReadyIn: stimCd,
          respawnIn: respCd,
          sliding: lp.slideBoost > 0,
        });

        // Draw 2D Tactical Minimap
        const mm = minimapCanvasRef.current;
        if (mm) {
          const ctx = mm.getContext('2d');
          if (ctx) {
            const S = 160;
            const toMx = (wx: number) => ((wx - CODM_MAP_BOUNDS.minX) / (CODM_MAP_BOUNDS.maxX - CODM_MAP_BOUNDS.minX)) * S;
            const toMy = (wz: number) => ((wz - CODM_MAP_BOUNDS.minZ) / (CODM_MAP_BOUNDS.maxZ - CODM_MAP_BOUNDS.minZ)) * S;

            ctx.fillStyle = '#09111f';
            ctx.fillRect(0, 0, S, S);

            ctx.fillStyle = 'rgba(14, 165, 233, 0.22)';
            ctx.fillRect(0, 0, S, toMy(-36));
            ctx.fillStyle = 'rgba(244, 63, 94, 0.22)';
            ctx.fillRect(0, toMy(36), S, S - toMy(36));
            ctx.fillStyle = 'rgba(59, 130, 246, 0.14)';
            ctx.fillRect(0, toMy(-36), toMx(-16), toMy(36) - toMy(-36));
            ctx.fillStyle = 'rgba(34, 211, 238, 0.18)';
            ctx.fillRect(toMx(-16), toMy(-36), toMx(16) - toMx(-16), toMy(36) - toMy(-36));
            ctx.fillStyle = 'rgba(245, 158, 11, 0.16)';
            ctx.fillRect(toMx(16), toMy(-36), S - toMx(16), toMy(36) - toMy(-36));
            ctx.strokeStyle = 'rgba(168, 85, 247, 0.6)';
            ctx.setLineDash([3, 3]);
            ctx.strokeRect(toMx(-40), toMy(-36), toMx(40) - toMx(-40), toMy(36) - toMy(-36));
            ctx.setLineDash([]);

            const uavOnline = Date.now() < streakRewardsRef.current.uavUntil;
            for (const p of remotePlayersRef.current.values()) {
              if (!p.alive) continue;
              const isTeammate = lp.team !== 'FFA' && p.team === lp.team;
              if (isTeammate) {
                ctx.fillStyle = '#38bdf8';
                ctx.beginPath();
                ctx.arc(toMx(p.x), toMy(p.z), 3.2, 0, Math.PI * 2);
                ctx.fill();
              } else if (uavOnline) {
                ctx.fillStyle = '#ef4444';
                ctx.beginPath();
                ctx.arc(toMx(p.x), toMy(p.z), 4.0, 0, Math.PI * 2);
                ctx.fill();
              }
            }
            const curMs = Date.now();
            radarBlipsRef.current = radarBlipsRef.current.filter((b) => b.expiresAt > curMs);
            for (const b of radarBlipsRef.current) {
              if (lp.team !== 'FFA' && b.team === lp.team) continue;
              ctx.fillStyle = '#fb7185';
              ctx.beginPath();
              ctx.arc(toMx(b.x), toMy(b.z), 3.5, 0, Math.PI * 2);
              ctx.fill();
            }

            // Local Player Marker + View Cone
            const px = toMx(lp.x);
            const py = toMy(lp.z);
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(-lp.yaw);
            ctx.fillStyle = 'rgba(34, 211, 238, 0.28)';
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(-10, -18);
            ctx.lineTo(10, -18);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(0, 0, 3.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      }

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      renderer.domElement.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      if (document.pointerLockElement === renderer.domElement) {
        document.exitPointerLock?.();
      }
      for (const t of activeTracers) {
        scene.remove(t.line);
        t.line.geometry.dispose();
        (t.line.material as THREE.Material).dispose();
      }
      for (const g of activeGrenades) {
        scene.remove(g.mesh);
        g.mesh.geometry.dispose();
        (g.mesh.material as THREE.Material).dispose();
      }
      for (const fx of blastEffects) {
        scene.remove(fx.mesh);
        fx.mesh.geometry.dispose();
        (fx.mesh.material as THREE.Material).dispose();
      }
      for (const sm of soldierMeshes.values()) {
        scene.remove(sm.group);
        sm.dispose();
      }
      soldierMeshes.clear();
      currentVm.dispose();
      world.dispose();
      textures.dispose();
      envTarget.dispose();
      renderer.dispose();
      container.innerHTML = '';
    };
  }, [inCombat, sendWsEvent, triggerReload, triggerStim, triggerGrenadeThrow, triggerKillstreak, registerLocalKillStreak]);

  const toggleFullscreen = async () => {
    const el = stageWrapperRef.current;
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
      setIsFullscreen((p) => !p);
    }
  };

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const currentZoneInfo = CODM_ZONE_LABELS[hudStats.zone];
  const currentSpec = CODM_WEAPONS[weaponId];
  const currentAmmo = ammoState[weaponId];

  // =========================================================================
  // RENDER: DEDICATED CODM MULTIPLAYER LOBBY & IN-GAME VIEWPORT
  // =========================================================================
  const activeVoteRemaining = activeRoom?.voteEndsAt
    ? Math.max(0, (activeRoom.voteEndsAt - nowMs) / 1000)
    : practiceMode?.votingEndsAt
      ? Math.max(0, (practiceMode.votingEndsAt - nowMs) / 1000)
      : 0;

  const matchRemainingSec = activeRoom?.matchEndsAt
    ? Math.max(0, Math.floor((activeRoom.matchEndsAt - nowMs) / 1000))
    : practiceMode?.matchEndsAt
      ? Math.max(0, Math.floor((practiceMode.matchEndsAt - nowMs) / 1000))
      : 0;

  const formatClock = (s: number) =>
    `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  return (
    <div
      ref={stageWrapperRef}
      className={`rounded-2xl border border-cyan-500/30 bg-[#070d18] overflow-hidden shadow-2xl ${
        isFullscreen ? 'fixed inset-0 z-50 flex flex-col rounded-none' : ''
      }`}
    >
      {/* Top Tactical Header Bar */}
      <div className="px-4 py-3 border-b border-slate-800 bg-[#0b1324] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-500/40 flex items-center justify-center shrink-0">
            <Crosshair className="w-5 h-5 text-cyan-400" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm sm:text-base font-extrabold tracking-wide text-slate-50 uppercase">
                Iron Reactor Ops • 3D Tactical Shooter
              </h2>
              <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/40 text-[10px] font-bold text-amber-300 uppercase">
                CODM 6-Zone Build
              </span>
            </div>
            <p className="text-[11px] text-slate-400 truncate">
              North Fort (Watchtowers &amp; Garage) · Solar Farm · The Reactor · Cargo Docks · Underground Metro · South Bunker (Radar &amp; Supply)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {(activeRoom || practiceMode) && (
            <button
              type="button"
              onClick={() => {
                if (activeRoom && sendWsEvent) sendWsEvent('codm:leave_room', {});
                setActiveRoom(null);
                setPracticeMode(null);
                remotePlayersRef.current.clear();
              }}
              className="px-3 py-1.5 rounded-lg bg-rose-500/15 border border-rose-500/40 text-xs font-semibold text-rose-300 hover:bg-rose-500/25"
            >
              Leave Match
            </button>
          )}
          <button
            type="button"
            onClick={() => setTouchControls((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold ${
              touchControls
                ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
            }`}
            title="Toggle Mobile Touch Controls"
          >
            <Smartphone className="w-3.5 h-3.5" />
            Touch
          </button>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="p-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 hover:text-white"
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500 text-slate-950 text-xs font-bold hover:bg-cyan-400"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            {isFullscreen ? 'Exit' : 'Fullscreen'}
          </button>
        </div>
      </div>

      {/* =================================================================== */}
      {/* IN-GAME 3D COMBAT STAGE                                             */}
      {/* =================================================================== */}
      {inCombat ? (
        <div
          className={`relative w-full bg-[#060b14] select-none overflow-hidden ${
            isFullscreen ? 'flex-1' : 'h-[580px] sm:h-[640px]'
          }`}
        >
          <div ref={canvasHostRef} className="w-full h-full" />

          {contextLost && (
            <div className="absolute inset-0 bg-slate-950/90 flex items-center justify-center text-sm text-amber-300 font-semibold">
              WebGL Graphics Context Resetting...
            </div>
          )}

          {/* Damage Red Vignette */}
          {damageFlash && (
            <div
              className="pointer-events-none absolute inset-0 border-[12px] border-rose-500/75"
              style={{ boxShadow: 'inset 0 0 80px rgba(244,63,94,0.55)' }}
            />
          )}

          {/* Flashbang Whiteout Veil */}
          {flashbangAlpha > 0 && (
            <div
              className="pointer-events-none absolute inset-0 bg-white transition-opacity duration-500"
              style={{ opacity: flashbangAlpha }}
            />
          )}

          {/* Killstreak / Gun Game Notification Banner */}
          {streakBanner && (
            <div className="pointer-events-none absolute top-20 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-black text-xs uppercase tracking-wider shadow-lg">
              {streakBanner}
            </div>
          )}

          {/* DL-Q33 Sniper or 4x Tactical Scope Overlay when ADS */}
          {isAds && (weaponId === 'dlq33' || opticId === 'scope-4x') && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div
                className="w-[340px] h-[340px] sm:w-[440px] sm:h-[440px] rounded-full border-4 border-slate-950 relative"
                style={{ boxShadow: '0 0 0 9999px rgba(4,7,14,0.92)' }}
              >
                <div className="absolute inset-x-0 top-1/2 h-[1px] bg-cyan-400/70" />
                <div className="absolute inset-y-0 left-1/2 w-[1px] bg-cyan-400/70" />
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-rose-500" />
              </div>
            </div>
          )}

          {/* Center Reticle + Hitmarker */}
          {(!isAds || (weaponId !== 'dlq33' && opticId !== 'scope-4x')) && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="relative flex items-center justify-center">
                <div className={`w-1.5 h-1.5 rounded-full shadow ${opticId === 'red-dot' ? 'bg-rose-400' : 'bg-cyan-300'}`} />
                <div
                  className={`absolute w-5 h-[1.5px] -left-6 bg-white/80 transition-all ${
                    isAds ? 'opacity-30 -left-3' : ''
                  }`}
                />
                <div
                  className={`absolute w-5 h-[1.5px] left-2.5 bg-white/80 transition-all ${
                    isAds ? 'opacity-30 left-1' : ''
                  }`}
                />
                <div
                  className={`absolute h-5 w-[1.5px] -top-6 bg-white/80 transition-all ${
                    isAds ? 'opacity-30 -top-3' : ''
                  }`}
                />
                <div
                  className={`absolute h-5 w-[1.5px] top-2.5 bg-white/80 transition-all ${
                    isAds ? 'opacity-30 top-1' : ''
                  }`}
                />
              </div>
            </div>
          )}

          {hitmarker.active && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div
                className={`text-2xl font-black tracking-tighter ${
                  hitmarker.killed
                    ? 'text-rose-500 scale-125'
                    : hitmarker.headshot
                      ? 'text-amber-400 scale-110'
                      : 'text-white'
                }`}
              >
                ✕
              </div>
            </div>
          )}

          {/* TOP-LEFT: Tactical 6-Zone Minimap */}
          <div
            className="pointer-events-none absolute top-3 left-3 rounded-xl border border-slate-700/90 p-1.5"
            style={{ backgroundColor: 'rgba(9, 15, 28, 0.86)' }}
          >
            <canvas ref={minimapCanvasRef} width={160} height={160} className="rounded-lg block" />
            <div className="text-[9px] font-bold tracking-wider uppercase text-slate-300 mt-1 text-center">
              {nowMs < streakRewards.uavUntil ? 'UAV RADAR ACTIVE • LIVE SCAN' : 'Tactical Radar • All 6 Zones'}
            </div>
          </div>

          {/* TOP-CENTER: CODM Match Score & Timer */}
          <div
            className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 rounded-xl border border-slate-700/90 px-4 py-2 flex items-center gap-4"
            style={{ backgroundColor: 'rgba(9, 15, 28, 0.88)' }}
          >
            {practiceMode?.kind === 'gun-game' ? (
              <>
                <div className="text-xs font-bold text-fuchsia-300 uppercase">GUN GAME</div>
                <div className="px-2.5 py-1 rounded bg-slate-800 border border-slate-700 text-xs font-mono font-bold text-amber-300">
                  Tier {Math.min(practiceMode.gunTier + 1, GUN_GAME_ORDER.length)}/{GUN_GAME_ORDER.length}
                </div>
                <div className="text-xs font-mono font-bold text-white">
                  {formatClock(matchRemainingSec)}
                </div>
              </>
            ) : (activeRoom?.mode || practiceMode?.mode) === 'team' ? (
              <>
                <div className="text-center">
                  <div className="text-[10px] font-bold text-sky-400 uppercase">Team A • Fort</div>
                  <div className="text-lg font-mono font-black text-white">
                    {activeRoom ? activeRoom.teamAScore : practiceMode?.teamAScore ?? 0}
                  </div>
                </div>
                <div className="px-2.5 py-1 rounded bg-slate-800 border border-slate-700 text-xs font-mono font-bold text-amber-300">
                  {formatClock(matchRemainingSec)}
                </div>
                <div className="text-center">
                  <div className="text-[10px] font-bold text-rose-400 uppercase">Team B • Bunker</div>
                  <div className="text-lg font-mono font-black text-white">
                    {activeRoom ? activeRoom.teamBScore : practiceMode?.teamBScore ?? 0}
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="text-xs font-bold text-amber-300 uppercase">SOLO FFA</div>
                <div className="px-2.5 py-1 rounded bg-slate-800 border border-slate-700 text-xs font-mono font-bold text-cyan-300">
                  {formatClock(matchRemainingSec)}
                </div>
                <div className="text-xs font-mono font-bold text-white">
                  Kills:{' '}
                  {activeRoom
                    ? activeRoom.players.find((p) => p.socketId === selfSocketId)?.kills ?? 0
                    : practiceMode?.localKills ?? 0}
                </div>
              </>
            )}
          </div>

          {/* TOP-RIGHT: Killfeed */}
          <div className="pointer-events-none absolute top-3 right-3 space-y-1.5 w-64">
            {killFeed.map((kf) => (
              <div
                key={kf.id}
                className="px-2.5 py-1 rounded-lg border border-slate-700/80 text-[11px] font-semibold flex items-center justify-between gap-2"
                style={{ backgroundColor: 'rgba(9, 15, 28, 0.84)' }}
              >
                <span
                  className={
                    kf.killerTeam === 'A'
                      ? 'text-sky-300 truncate'
                      : kf.killerTeam === 'B'
                        ? 'text-rose-300 truncate'
                        : 'text-amber-300 truncate'
                  }
                >
                  {kf.killerName}
                </span>
                <span className="text-[10px] font-mono text-slate-400 shrink-0">
                  [{CODM_WEAPONS[kf.weaponId]?.id.toUpperCase()}]
                  {kf.headshot ? ' 🎯' : ''}
                </span>
                <span className="text-slate-200 truncate">{kf.victimName}</span>
              </div>
            ))}
          </div>

          {/* BOTTOM-LEFT: Zone Banner, HP & Armor + Tactical Stim + Killstreak Dock */}
          <div
            className="absolute bottom-3 left-3 rounded-xl border border-slate-700/90 p-3 w-76 space-y-2"
            style={{ backgroundColor: 'rgba(9, 15, 28, 0.9)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div
                  className="text-[11px] font-extrabold tracking-wider uppercase truncate"
                  style={{ color: currentZoneInfo.color }}
                >
                  {currentZoneInfo.name}
                </div>
                <div className="text-[10px] text-slate-400 truncate">{currentZoneInfo.subtitle}</div>
              </div>
              {hudStats.sliding && (
                <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 text-[9px] font-black uppercase">
                  SLIDE
                </span>
              )}
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-emerald-300 font-bold">HP {hudStats.hp}/100</span>
                <span className="text-sky-300 font-bold flex items-center gap-1">
                  <Shield className="w-3 h-3" /> {hudStats.armor}
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-emerald-400 transition-all"
                  style={{ width: `${hudStats.hp}%` }}
                />
              </div>
              <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-sky-400 transition-all"
                  style={{ width: `${Math.min(100, (hudStats.armor / 100) * 100)}%` }}
                />
              </div>
            </div>

            {/* Killstreaks: 3=UAV, 5=Speed/Armor, 7=Airstrike */}
            <div className="grid grid-cols-3 gap-1 pt-0.5">
              <button
                type="button"
                disabled={!streakRewards.uavReady}
                onClick={() => triggerKillstreak('uav')}
                className={`px-1.5 py-1 rounded text-[10px] font-bold border flex items-center justify-center gap-1 ${
                  streakRewards.uavReady
                    ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                    : nowMs < streakRewards.uavUntil
                      ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                      : 'bg-slate-900 border-slate-800 text-slate-500'
                }`}
                title="3 Killstreak: UAV Radar [Key 5]"
              >
                <Radar className="w-3 h-3" /> 5.UAV
              </button>
              <button
                type="button"
                disabled={!streakRewards.boostReady}
                onClick={() => triggerKillstreak('boost')}
                className={`px-1.5 py-1 rounded text-[10px] font-bold border flex items-center justify-center gap-1 ${
                  streakRewards.boostReady
                    ? 'bg-sky-500 border-sky-400 text-slate-950'
                    : nowMs < streakRewards.boostUntil
                      ? 'bg-sky-500/20 border-sky-500/50 text-sky-300'
                      : 'bg-slate-900 border-slate-800 text-slate-500'
                }`}
                title="5 Killstreak: Armor & Speed Boost [Key 6]"
              >
                <Sparkles className="w-3 h-3" /> 6.Boost
              </button>
              <button
                type="button"
                disabled={!streakRewards.airstrikeReady}
                onClick={() => triggerKillstreak('airstrike')}
                className={`px-1.5 py-1 rounded text-[10px] font-bold border flex items-center justify-center gap-1 ${
                  streakRewards.airstrikeReady
                    ? 'bg-amber-500 border-amber-400 text-slate-950'
                    : 'bg-slate-900 border-slate-800 text-slate-500'
                }`}
                title="7 Killstreak: Tactical Airstrike [Key 7]"
              >
                <Flame className="w-3 h-3" /> 7.Strike
              </button>
            </div>

            <div className="flex items-center justify-between text-[10px] text-slate-400 pt-0.5">
              <span>Streak: {killStreak} · [Shift+C] Slide</span>
              <span className={hudStats.stimReadyIn === 0 ? 'text-emerald-300 font-bold' : 'text-slate-500'}>
                [E] Stim {hudStats.stimReadyIn === 0 ? 'READY' : `${hudStats.stimReadyIn}s`}
              </span>
            </div>
          </div>

          {/* BOTTOM-RIGHT: Weapon Card + Ammo + Grenades + Loadout Switcher */}
          <div
            className="absolute bottom-3 right-3 rounded-xl border border-slate-700/90 p-3 w-76 space-y-2"
            style={{ backgroundColor: 'rgba(9, 15, 28, 0.9)' }}
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-extrabold text-white">{currentSpec.name}</div>
                <div className="text-[10px] text-slate-400">
                  {CODM_OPTICS[opticId].name} · {CODM_MUZZLES[muzzleId].name}
                </div>
              </div>
              <div className="text-right font-mono">
                <div className="text-xl font-black text-cyan-300 leading-none">
                  {reloading ? 'RLD' : currentAmmo.mag}
                  <span className="text-xs text-slate-500"> / {currentAmmo.reserve}</span>
                </div>
                <div className="text-[10px] text-slate-400">
                  {isAds ? 'ADS ACTIVE' : 'HIPFIRE [RMB/Q]'}
                </div>
              </div>
            </div>

            {/* Grenade Belt */}
            <div className="grid grid-cols-3 gap-1">
              {GRENADE_ORDER.map((gk) => {
                const gs = CODM_GRENADES[gk];
                const cnt = grenadeCounts[gk];
                return (
                  <button
                    key={gk}
                    type="button"
                    onClick={() => setActiveGrenade(gk)}
                    className={`px-1.5 py-1 rounded text-[10px] font-bold border flex items-center justify-between ${
                      activeGrenade === gk
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-slate-900 border-slate-700 text-slate-400'
                    }`}
                    title={`Select ${gs.name} [G to Throw, V to Cycle]`}
                  >
                    <span>{gs.short}</span>
                    <span className="font-mono">×{cnt}</span>
                  </button>
                );
              })}
            </div>

            {practiceMode?.kind !== 'gun-game' ? (
              <div className="grid grid-cols-4 gap-1">
                {WEAPON_ORDER.map((wid, i) => (
                  <button
                    key={wid}
                    type="button"
                    onClick={() => setWeaponId(wid)}
                    className={`px-1.5 py-1 rounded text-[10px] font-bold uppercase border transition-colors ${
                      weaponId === wid
                        ? 'bg-cyan-500 border-cyan-400 text-slate-950'
                        : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {i + 1}.{wid.toUpperCase()}
                  </button>
                ))}
              </div>
            ) : (
              <div className="text-[10px] font-bold text-fuchsia-300 text-center bg-fuchsia-500/10 border border-fuchsia-500/30 rounded py-1">
                Gun Game Auto-Progression Active • [G] Throw {CODM_GRENADES[activeGrenade].short}
              </div>
            )}
          </div>

          {/* Click to Lock Aim Banner */}
          {!pointerLocked && !touchControls && hudStats.alive && (
            <div className="pointer-events-none absolute bottom-28 left-1/2 -translate-x-1/2 px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 text-xs font-extrabold uppercase tracking-wider shadow-lg">
              Click Viewport to Lock Aim &amp; Shoot • Esc to Unlock • Tab = Scoreboard
            </div>
          )}

          {/* Respawn Overlay */}
          {!hudStats.alive && (
            <div
              className="absolute inset-0 flex flex-col items-center justify-center gap-2"
              style={{ backgroundColor: 'rgba(15, 6, 12, 0.72)' }}
            >
              <Skull className="w-10 h-10 text-rose-400" />
              <div className="text-xl font-black text-white uppercase">Eliminated</div>
              <div className="text-xs font-mono text-amber-300">
                Respawning at Base in {hudStats.respawnIn}s...
              </div>
            </div>
          )}

          {/* Practice Victory Banner */}
          {practiceMode?.winnerText && (
            <div
              className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center"
              style={{ backgroundColor: 'rgba(6, 11, 20, 0.88)' }}
            >
              <Trophy className="w-12 h-12 text-amber-400" />
              <h3 className="text-2xl font-black text-white uppercase">{practiceMode.winnerText}</h3>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => startPracticeSession(practiceMode.vote, practiceMode.playerCount, practiceMode.kind)}
                  className="px-5 py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-bold text-sm hover:bg-cyan-400"
                >
                  <RotateCcw className="w-4 h-4 inline mr-1.5" />
                  Play Again
                </button>
                <button
                  type="button"
                  onClick={() => setPracticeMode(null)}
                  className="px-5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 font-semibold text-sm"
                >
                  Back to Lobby
                </button>
              </div>
            </div>
          )}

          {/* Scoreboard Overlay (Hold TAB) */}
          {showScoreboard && (
            <div
              className="absolute inset-10 rounded-2xl border border-cyan-500/40 p-5 overflow-auto"
              style={{ backgroundColor: 'rgba(7, 13, 24, 0.94)' }}
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-3">
                <h3 className="text-base font-black text-white uppercase">
                  Tactical Scoreboard — {activeRoom ? activeRoom.modeReason : practiceMode?.modeReason}
                </h3>
                <span className="text-xs text-slate-400">Release TAB to close</span>
              </div>
              <div className="grid grid-cols-5 text-[11px] font-bold text-slate-400 uppercase pb-2 border-b border-slate-800">
                <span className="col-span-2">Operator</span>
                <span>Team</span>
                <span>Kills / Deaths</span>
                <span className="text-right">Score</span>
              </div>
              <div className="divide-y divide-slate-800/70">
                {(activeRoom
                  ? activeRoom.players
                  : [
                      {
                        socketId: 'local',
                        username: studioUser?.username || 'You',
                        team: localPlayerRef.current.team,
                        kills: practiceMode?.localKills ?? 0,
                        deaths: practiceMode?.localDeaths ?? 0,
                        score: practiceMode?.localScore ?? 0,
                      } as CodmPlayerPublic,
                      ...Array.from(remotePlayersRef.current.values()).map((r) => ({
                        socketId: r.socketId,
                        username: r.username,
                        team: r.team,
                        kills: r.kills ?? 0,
                        deaths: r.deaths ?? 0,
                        score: r.score ?? 0,
                      })),
                    ]
                )
                  .sort((a, b) => b.score - a.score)
                  .map((p) => (
                    <div key={p.socketId} className="grid grid-cols-5 py-2 text-xs text-slate-100">
                      <span className="col-span-2 font-bold truncate">@{p.username}</span>
                      <span
                        className={
                          p.team === 'A'
                            ? 'text-sky-400 font-bold'
                            : p.team === 'B'
                              ? 'text-rose-400 font-bold'
                              : 'text-amber-300 font-bold'
                        }
                      >
                        {p.team === 'A' ? 'Team A (Fort)' : p.team === 'B' ? 'Team B (Bunker)' : 'SOLO FFA'}
                      </span>
                      <span className="font-mono">
                        {p.kills} / {p.deaths}
                      </span>
                      <span className="text-right font-mono font-bold text-cyan-300">{p.score}</span>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* Optional Mobile Touch Overlay */}
          {touchControls && (
            <div className="absolute inset-x-4 bottom-24 flex items-end justify-between pointer-events-none">
              <div className="pointer-events-auto grid grid-cols-3 gap-1 w-32">
                <div />
                <button
                  type="button"
                  onPointerDown={() => { touchMoveRef.current.y = 1; }}
                  onPointerUp={() => { touchMoveRef.current.y = 0; }}
                  className="p-3 rounded-lg bg-slate-800/90 border border-slate-600 text-white text-xs font-bold"
                >
                  ↑
                </button>
                <div />
                <button
                  type="button"
                  onPointerDown={() => { touchMoveRef.current.x = -1; }}
                  onPointerUp={() => { touchMoveRef.current.x = 0; }}
                  className="p-3 rounded-lg bg-slate-800/90 border border-slate-600 text-white text-xs font-bold"
                >
                  ←
                </button>
                <button
                  type="button"
                  onPointerDown={() => { touchMoveRef.current.y = -1; }}
                  onPointerUp={() => { touchMoveRef.current.y = 0; }}
                  className="p-3 rounded-lg bg-slate-800/90 border border-slate-600 text-white text-xs font-bold"
                >
                  ↓
                </button>
                <button
                  type="button"
                  onPointerDown={() => { touchMoveRef.current.x = 1; }}
                  onPointerUp={() => { touchMoveRef.current.x = 0; }}
                  className="p-3 rounded-lg bg-slate-800/90 border border-slate-600 text-white text-xs font-bold"
                >
                  →
                </button>
              </div>
              <div className="pointer-events-auto flex items-center gap-1.5 flex-wrap justify-end">
                <button
                  type="button"
                  onClick={() => {
                    const lp = localPlayerRef.current;
                    if (!lp.crouching) lp.slideBoost = 0.48;
                    lp.crouching = !lp.crouching;
                  }}
                  className="px-3 py-3 rounded-xl bg-slate-800/90 border border-sky-500/60 text-sky-200 text-xs font-bold"
                >
                  SLIDE
                </button>
                <button
                  type="button"
                  onClick={triggerGrenadeThrow}
                  className="px-3 py-3 rounded-xl bg-amber-600/90 border border-amber-400 text-slate-950 text-xs font-black"
                >
                  {CODM_GRENADES[activeGrenade].short}
                </button>
                <button
                  type="button"
                  onClick={() => setIsAds((v) => !v)}
                  className="px-3.5 py-3 rounded-xl bg-slate-800/90 border border-cyan-500/60 text-cyan-200 text-xs font-bold"
                >
                  ADS
                </button>
                <button
                  type="button"
                  onClick={triggerReload}
                  className="px-3.5 py-3 rounded-xl bg-slate-800/90 border border-slate-600 text-slate-200 text-xs font-bold"
                >
                  RLD
                </button>
                <button
                  type="button"
                  onPointerDown={() => { localPlayerRef.current.fireHeld = true; }}
                  onPointerUp={() => { localPlayerRef.current.fireHeld = false; }}
                  className="px-5 py-4 rounded-xl bg-rose-600 border border-rose-400 text-white text-sm font-black"
                >
                  FIRE
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* ================================================================= */
        /* LOBBY, 5-SECOND MODE VOTE & MULTIPLAYER ROOM BROWSER              */
        /* ================================================================= */
        <div className="p-5 sm:p-6 space-y-6 bg-[#080f1d]">
          {/* Active 5-Second Mode Vote Banner */}
          {(activeRoom?.phase === 'voting' || practiceMode?.votingEndsAt) && (
            <div className="rounded-2xl border-2 border-amber-400/70 bg-amber-500/10 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-amber-300 uppercase tracking-wider">
                    5-Second Mode Vote Active
                  </div>
                  <h3 className="text-lg font-black text-white">
                    Vote: Team Battle (A vs B) or Solo Free-For-All!
                  </h3>
                  <p className="text-xs text-slate-300">
                    Rule: Team split into Team A (North Fort) &amp; Team B (South Bunker) ONLY activates when the room has an EVEN number of players!
                  </p>
                </div>
                <div className="px-4 py-2 rounded-xl bg-slate-950 border border-amber-400 text-2xl font-mono font-black text-amber-300">
                  {activeVoteRemaining.toFixed(1)}s
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (activeRoom && sendWsEvent) sendWsEvent('codm:cast_vote', { vote: 'team' });
                    else if (practiceMode) setPracticeMode({ ...practiceMode, vote: 'team' });
                  }}
                  className={`p-4 rounded-xl border text-left transition-colors ${
                    (activeRoom?.players.find((p) => p.socketId === selfSocketId)?.vote ??
                      practiceMode?.vote) === 'team'
                      ? 'bg-sky-500/20 border-sky-400'
                      : 'bg-slate-900 border-slate-700 hover:border-sky-500/60'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-black text-sky-300 flex items-center gap-2">
                      <Users className="w-4 h-4" /> TEAM (North Fort vs South Bunker)
                    </span>
                    <span className="text-lg font-mono font-black text-white">
                      {activeRoom ? activeRoom.teamVotes : practiceMode?.vote === 'team' ? 1 : 0}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Requires even players in room ({activeRoom ? activeRoom.players.length : practiceMode?.playerCount} present)
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (activeRoom && sendWsEvent) sendWsEvent('codm:cast_vote', { vote: 'solo' });
                    else if (practiceMode) setPracticeMode({ ...practiceMode, vote: 'solo' });
                  }}
                  className={`p-4 rounded-xl border text-left transition-colors ${
                    (activeRoom?.players.find((p) => p.socketId === selfSocketId)?.vote ??
                      practiceMode?.vote) === 'solo'
                      ? 'bg-amber-500/20 border-amber-400'
                      : 'bg-slate-900 border-slate-700 hover:border-amber-500/60'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-black text-amber-300 flex items-center gap-2">
                      <Swords className="w-4 h-4" /> SOLO (Free-For-All)
                    </span>
                    <span className="text-lg font-mono font-black text-white">
                      {activeRoom ? activeRoom.soloVotes : practiceMode?.vote === 'solo' ? 1 : 0}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Everyone fights across all 6 tactical zones
                  </p>
                </button>
              </div>
            </div>
          )}

          {/* Post-Match Result Summary inside Online Room */}
          {activeRoom?.phase === 'ended' && activeRoom.winnerText && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Trophy className="w-7 h-7 text-amber-400 shrink-0" />
                <div>
                  <div className="text-xs font-bold text-emerald-300 uppercase">Match Finished</div>
                  <div className="text-sm font-black text-white">{activeRoom.winnerText}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => sendWsEvent?.('codm:start_vote', {})}
                className="px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-bold text-xs hover:bg-cyan-400"
              >
                Start Next 5s Vote
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* LEFT: Online Room Lobby OR Browser */}
            <div className="lg:col-span-7 space-y-4">
              {activeRoom ? (
                <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-base font-black text-white">{activeRoom.name}</span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            activeRoom.isEvenPlayers
                              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40'
                              : 'bg-amber-500/15 text-amber-300 border border-amber-500/40'
                          }`}
                        >
                          {activeRoom.players.length} Players ·{' '}
                          {activeRoom.isEvenPlayers
                            ? 'Even (Team Mode Ready)'
                            : 'Odd (Solo FFA Auto-Rule)'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">{activeRoom.modeReason}</p>
                    </div>

                    {activeRoom.phase !== 'voting' && (
                      <button
                        type="button"
                        onClick={() => sendWsEvent?.('codm:start_vote', {})}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-500 text-slate-950 font-black text-xs hover:bg-cyan-400"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        Start 5s Mode Vote
                      </button>
                    )}
                  </div>

                  {/* Pre-Vote Preference Quick Toggle */}
                  {activeRoom.phase === 'lobby' && (
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="text-slate-400 font-semibold">Pre-Vote Preference:</span>
                      <button
                        type="button"
                        onClick={() => sendWsEvent?.('codm:cast_vote', { vote: 'team' })}
                        className="px-3 py-1 rounded-lg bg-sky-500/15 border border-sky-500/40 text-sky-300 font-bold hover:bg-sky-500/25"
                      >
                        Prefer Team (A vs B)
                      </button>
                      <button
                        type="button"
                        onClick={() => sendWsEvent?.('codm:cast_vote', { vote: 'solo' })}
                        className="px-3 py-1 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300 font-bold hover:bg-amber-500/25"
                      >
                        Prefer Solo FFA
                      </button>
                    </div>
                  )}

                  {/* Player Roster */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {activeRoom.players.map((p) => (
                      <div
                        key={p.socketId}
                        className="px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div
                            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                              p.team === 'A'
                                ? 'bg-sky-400'
                                : p.team === 'B'
                                  ? 'bg-rose-400'
                                  : 'bg-amber-400'
                            }`}
                          />
                          <span className="text-xs font-bold text-slate-100 truncate">
                            @{p.username}
                          </span>
                          {p.socketId === activeRoom.hostSocketId && (
                            <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          )}
                        </div>
                        <span className="text-[10px] font-mono text-slate-400 uppercase">
                          {p.vote ? `Vote: ${p.vote}` : 'Ready'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-black text-white flex items-center gap-2 uppercase">
                        <Users className="w-4 h-4 text-cyan-400" />
                        Online Multiplayer Lobbies
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Join a squad room, run the 5-second Team/Solo vote, and deploy!
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => sendWsEvent?.('codm:list_rooms', {})}
                      className="p-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 hover:text-white"
                      title="Refresh Rooms"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {isOfflineMode && (
                    <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/40 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-amber-200 font-semibold">
                        Offline Mode Active — Practice vs Bots, Gunsmith, Killstreaks &amp; Gun Game work 100% offline! Online rooms require internet.
                      </span>
                      <button
                        type="button"
                        onClick={enterOnlineMode}
                        className="px-3 py-1 rounded-lg bg-emerald-500 text-slate-950 font-bold"
                      >
                        Go Online
                      </button>
                    </div>
                  )}

                  {roomError && <p className="text-xs text-rose-400">{roomError}</p>}

                  {/* Create Room */}
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={newRoomName}
                      onChange={(e) => setNewRoomName(e.target.value)}
                      placeholder="New room name (e.g. Dhaka Squad Wars)"
                      className="flex-1 min-w-[180px] px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white placeholder:text-slate-500"
                    />
                    <select
                      value={newScoreLimit}
                      onChange={(e) => setNewScoreLimit(Number(e.target.value))}
                      className="px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200"
                    >
                      <option value={15}>15 Kills</option>
                      <option value={25}>25 Kills</option>
                      <option value={40}>40 Kills</option>
                    </select>
                    <button
                      type="button"
                      disabled={!wsConnected || isOfflineMode}
                      onClick={() =>
                        sendWsEvent?.('codm:create_room', {
                          name: newRoomName,
                          scoreLimit: newScoreLimit,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs hover:bg-emerald-400 disabled:opacity-50"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Create Room
                    </button>
                  </div>

                  {/* Rooms List */}
                  <div className="space-y-2">
                    {rooms.length === 0 ? (
                      <div className="p-4 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-400 flex items-center justify-between">
                        <span>Reactor Alpha • Public Lobby (Ready)</span>
                        <button
                          type="button"
                          disabled={!wsConnected || isOfflineMode}
                          onClick={() => sendWsEvent?.('codm:join_room', { roomId: 'reactor-alpha' })}
                          className="px-3 py-1.5 rounded-lg bg-cyan-500 text-slate-950 font-bold text-xs hover:bg-cyan-400 disabled:opacity-45"
                        >
                          Join Lobby
                        </button>
                      </div>
                    ) : (
                      rooms.map((r) => (
                        <div
                          key={r.id}
                          className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">{r.name}</div>
                            <div className="text-[11px] text-slate-400">
                              Host: @{r.hostUsername} · {r.playerCount}/{r.maxPlayers} Players ·{' '}
                              {r.phase.toUpperCase()}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={!wsConnected || isOfflineMode}
                            onClick={() => sendWsEvent?.('codm:join_room', { roomId: r.id })}
                            className="px-3.5 py-1.5 rounded-lg bg-cyan-500 text-slate-950 font-bold text-xs hover:bg-cyan-400 shrink-0 disabled:opacity-45"
                          >
                            Join Room
                          </button>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Instant Tactical Bot Squad Practice + GUN GAME */}
                  <div className="pt-3 border-t border-slate-800 space-y-2">
                    <div className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                      <Zap className="w-4 h-4 text-amber-400" />
                      Offline &amp; Practice Modes vs AI Bots
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => startPracticeSession('team', 8, 'team')}
                        className="px-3.5 py-2.5 rounded-xl bg-sky-500/15 border border-sky-500/40 text-sky-200 text-xs font-bold hover:bg-sky-500/25 text-left"
                      >
                        <div>Team Squads (4v4)</div>
                        <div className="text-[10px] text-slate-400 font-normal">
                          North Fort vs South Bunker
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => startPracticeSession('solo', 7, 'solo')}
                        className="px-3.5 py-2.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-200 text-xs font-bold hover:bg-amber-500/25 text-left"
                      >
                        <div>Solo Free-For-All</div>
                        <div className="text-[10px] text-slate-400 font-normal">
                          6 Hostile Bots • All 6 Zones
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => startPracticeSession('solo', 7, 'gun-game')}
                        className="px-3.5 py-2.5 rounded-xl bg-fuchsia-500/15 border border-fuchsia-500/40 text-fuchsia-200 text-xs font-bold hover:bg-fuchsia-500/25 text-left"
                      >
                        <div>Gun Game ({GUN_GAME_ORDER.length} Tiers)</div>
                        <div className="text-[10px] text-slate-400 font-normal">
                          Weapon upgrades every kill!
                        </div>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* RIGHT: Rank XP + Gunsmith Loadout + 6-Zone Tactical Blueprint */}
            <div className="lg:col-span-5 space-y-4">
              {/* Persistent Rank & XP Banner */}
              {(() => {
                const rankInfo = getCodmRankInfo(rankXp);
                return (
                  <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Crown className="w-4 h-4" style={{ color: rankInfo.tier.color }} />
                        <span className="text-xs font-black uppercase text-white">
                          Rank: <span style={{ color: rankInfo.tier.color }}>{rankInfo.tier.name}</span>
                        </span>
                      </div>
                      <span className="text-xs font-mono font-bold text-cyan-300">
                        {rankXp} XP {rankInfo.nextTier ? `/ ${rankInfo.nextTier.minXp}` : '(MAX)'}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-950 overflow-hidden border border-slate-800">
                      <div
                        className="h-full transition-all"
                        style={{ width: `${rankInfo.progressPct}%`, backgroundColor: rankInfo.tier.color }}
                      />
                    </div>
                  </div>
                );
              })()}

              {/* Gunsmith Loadout Selector */}
              <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-4 space-y-3">
                <div className="text-xs font-black text-white uppercase flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-cyan-400" />
                  Gunsmith Loadout &amp; Attachments
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {WEAPON_ORDER.map((wid) => {
                    const spec = CODM_WEAPONS[wid];
                    const selected = weaponId === wid;
                    return (
                      <button
                        key={wid}
                        type="button"
                        onClick={() => setWeaponId(wid)}
                        className={`p-3 rounded-xl border text-left transition-colors ${
                          selected
                            ? 'bg-cyan-500/15 border-cyan-400'
                            : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <div className="text-xs font-extrabold text-white">{spec.name}</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">{spec.role}</div>
                        <div className="text-[10px] font-mono text-cyan-300 mt-1">
                          DMG {spec.damageBody}/{spec.damageHead} · MAG {spec.magSize}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Optic & Muzzle Slots */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-800">
                  <div>
                    <div className="text-[10px] font-bold text-slate-400 uppercase mb-1">Optic Sight</div>
                    <div className="space-y-1">
                      {(Object.keys(CODM_OPTICS) as CodmOpticId[]).map((oid) => (
                        <button
                          key={oid}
                          type="button"
                          onClick={() => setOpticId(oid)}
                          className={`w-full px-2.5 py-1.5 rounded-lg border text-left text-[11px] ${
                            opticId === oid
                              ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200 font-bold'
                              : 'bg-slate-950 border-slate-800 text-slate-300'
                          }`}
                        >
                          {CODM_OPTICS[oid].name}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold text-slate-400 uppercase mb-1">Muzzle Barrel</div>
                    <div className="space-y-1">
                      {(Object.keys(CODM_MUZZLES) as CodmMuzzleId[]).map((mid) => (
                        <button
                          key={mid}
                          type="button"
                          onClick={() => setMuzzleId(mid)}
                          className={`w-full px-2.5 py-1.5 rounded-lg border text-left text-[11px] ${
                            muzzleId === mid
                              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200 font-bold'
                              : 'bg-slate-950 border-slate-800 text-slate-300'
                          }`}
                        >
                          {CODM_MUZZLES[mid].name}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* 6-Zone Tactical Map Blueprint */}
              <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-4 space-y-2.5 text-[11px]">
                <div className="text-xs font-black text-white uppercase">
                  6-Zone Map Architecture
                </div>
                <div className="p-2 rounded-lg bg-sky-500/10 border border-sky-500/30 text-sky-200 font-semibold text-center">
                  TEAM A: NORTH BASE (FORT) — Watchtowers &amp; Armored Garage
                </div>
                <div className="grid grid-cols-3 gap-1.5 text-center">
                  <div className="p-2 rounded-lg bg-blue-500/10 border border-blue-500/30 text-blue-200">
                    <div className="font-bold">ZONE 1</div>
                    <div className="text-[10px] text-slate-400">Solar Farm + Bridge</div>
                  </div>
                  <div className="p-2 rounded-lg bg-cyan-500/15 border border-cyan-500/40 text-cyan-200">
                    <div className="font-bold">ZONE 2</div>
                    <div className="text-[10px] text-slate-400">Reactor Catwalks</div>
                  </div>
                  <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-200">
                    <div className="font-bold">ZONE 3</div>
                    <div className="text-[10px] text-slate-400">Cargo Docks + Tunnel</div>
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-purple-500/15 border border-purple-500/35 text-purple-200 text-center">
                  ZONE 4: UNDERGROUND SEWER / METRO TUNNELS (Stealth Flanking)
                </div>
                <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-200 font-semibold text-center">
                  TEAM B: SOUTH BASE (BUNKER) — Radar Dish &amp; Supply Depot
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
