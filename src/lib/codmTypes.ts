export type CodmWeaponId = 'm4a1' | 'dlq33' | 'qq9' | 'by15';

export type CodmVoteChoice = 'team' | 'solo';
export type CodmRoomPhase = 'lobby' | 'voting' | 'playing' | 'ended';
export type CodmTeam = 'A' | 'B' | 'FFA';

export interface CodmWeaponSpec {
  id: CodmWeaponId;
  name: string;
  role: string;
  damageBody: number;
  damageHead: number;
  fireRateMs: number;
  magSize: number;
  reserveMax: number;
  reloadMs: number;
  pellets: number;
  spreadHip: number;
  spreadAds: number;
  adsFov: number;
  range: number;
  auto: boolean;
  moveSpeedMult: number;
  recoilKick: number;
  accentHex: string;
}

export const CODM_WEAPONS: Record<CodmWeaponId, CodmWeaponSpec> = {
  m4a1: {
    id: 'm4a1',
    name: 'M4A1 Tactical',
    role: 'Assault Rifle • Mid-Long Range',
    damageBody: 28,
    damageHead: 48,
    fireRateMs: 105,
    magSize: 30,
    reserveMax: 150,
    reloadMs: 1450,
    pellets: 1,
    spreadHip: 0.022,
    spreadAds: 0.0025,
    adsFov: 52,
    range: 135,
    auto: true,
    moveSpeedMult: 1.0,
    recoilKick: 0.016,
    accentHex: '#38bdf8',
  },
  dlq33: {
    id: 'dlq33',
    name: 'DL-Q33 Recon',
    role: 'Bolt Sniper • Watchtower & Solar Long-Range',
    damageBody: 88,
    damageHead: 140,
    fireRateMs: 920,
    magSize: 6,
    reserveMax: 30,
    reloadMs: 1850,
    pellets: 1,
    spreadHip: 0.06,
    spreadAds: 0.0005,
    adsFov: 24,
    range: 200,
    auto: false,
    moveSpeedMult: 0.9,
    recoilKick: 0.055,
    accentHex: '#f59e0b',
  },
  qq9: {
    id: 'qq9',
    name: 'QQ9 Viper',
    role: 'Rapid SMG • Reactor & Metro Stealth',
    damageBody: 21,
    damageHead: 36,
    fireRateMs: 72,
    magSize: 36,
    reserveMax: 180,
    reloadMs: 1200,
    pellets: 1,
    spreadHip: 0.028,
    spreadAds: 0.007,
    adsFov: 56,
    range: 85,
    auto: true,
    moveSpeedMult: 1.12,
    recoilKick: 0.011,
    accentHex: '#22d3ee',
  },
  by15: {
    id: 'by15',
    name: 'BY15 Breacher',
    role: 'Pump Shotgun • Cargo Docks & CQB',
    damageBody: 17,
    damageHead: 26,
    fireRateMs: 680,
    magSize: 8,
    reserveMax: 40,
    reloadMs: 1650,
    pellets: 7,
    spreadHip: 0.055,
    spreadAds: 0.032,
    adsFov: 58,
    range: 46,
    auto: false,
    moveSpeedMult: 1.05,
    recoilKick: 0.044,
    accentHex: '#f43f5e',
  },
};

export interface CodmPlayerPublic {
  socketId: string;
  userId: string;
  username: string;
  name: string;
  avatarUrl: string;
  team: CodmTeam;
  vote: CodmVoteChoice | null;
  weaponId: CodmWeaponId;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  crouching: boolean;
  hp: number;
  armor: number;
  alive: boolean;
  respawnAt: number;
  kills: number;
  deaths: number;
  headshots: number;
  score: number;
  streak: number;
  lastFiredAt: number;
}

export interface CodmRoomSummary {
  id: string;
  name: string;
  hostUsername: string;
  phase: CodmRoomPhase;
  mode: CodmVoteChoice;
  playerCount: number;
  maxPlayers: number;
  scoreLimit: number;
}

export interface CodmRoomSnapshot {
  id: string;
  name: string;
  hostSocketId: string;
  hostUsername: string;
  phase: CodmRoomPhase;
  mode: CodmVoteChoice;
  modeReason: string;
  voteEndsAt: number | null;
  matchEndsAt: number | null;
  scoreLimit: number;
  teamAScore: number;
  teamBScore: number;
  winnerText: string | null;
  teamVotes: number;
  soloVotes: number;
  isEvenPlayers: boolean;
  players: CodmPlayerPublic[];
}

export interface CodmKillFeedItem {
  id: string;
  killerName: string;
  killerTeam: CodmTeam;
  victimName: string;
  victimTeam: CodmTeam;
  weaponId: CodmWeaponId;
  headshot: boolean;
  timestamp: number;
}

export type CodmOpticId = 'iron' | 'red-dot' | 'scope-4x';
export type CodmMuzzleId = 'standard' | 'silencer';
export type CodmGrenadeId = 'frag' | 'smoke' | 'flash';
export type CodmPracticeKind = 'team' | 'solo' | 'gun-game';

export const CODM_OPTICS: Record<
  CodmOpticId,
  { id: CodmOpticId; name: string; adsFovDelta: number; spreadMult: number; desc: string }
> = {
  iron: {
    id: 'iron',
    name: 'Iron Sights',
    adsFovDelta: 0,
    spreadMult: 1,
    desc: 'Fast snap ADS • Default sight picture',
  },
  'red-dot': {
    id: 'red-dot',
    name: 'Red Dot Reflex',
    adsFovDelta: -6,
    spreadMult: 0.72,
    desc: '-28% ADS spread • Precision dot lens',
  },
  'scope-4x': {
    id: 'scope-4x',
    name: '4× Tactical Scope',
    adsFovDelta: -24,
    spreadMult: 0.48,
    desc: 'Deep 4× zoom • Long-range crosshair',
  },
};

export const CODM_MUZZLES: Record<
  CodmMuzzleId,
  { id: CodmMuzzleId; name: string; silenced: boolean; recoilMult: number; rangeBonus: number; desc: string }
> = {
  standard: {
    id: 'standard',
    name: 'Standard Muzzle',
    silenced: false,
    recoilMult: 1,
    rangeBonus: 0,
    desc: 'Unmodified velocity & loud report',
  },
  silencer: {
    id: 'silencer',
    name: 'Tactical Silencer',
    silenced: true,
    recoilMult: 0.76,
    rangeBonus: 14,
    desc: '-24% recoil • Stealth shot & muted report',
  },
};

export const CODM_GRENADES: Record<
  CodmGrenadeId,
  { id: CodmGrenadeId; name: string; short: string; colorHex: string; fuseMs: number }
> = {
  frag: { id: 'frag', name: 'Frag Grenade', short: 'FRAG', colorHex: '#f97316', fuseMs: 1350 },
  smoke: { id: 'smoke', name: 'Smoke Screen', short: 'SMOKE', colorHex: '#94a3b8', fuseMs: 1000 },
  flash: { id: 'flash', name: 'Flashbang', short: 'FLASH', colorHex: '#fef08a', fuseMs: 950 },
};

export const GUN_GAME_ORDER: CodmWeaponId[] = [
  'by15',
  'qq9',
  'm4a1',
  'dlq33',
  'qq9',
  'by15',
  'm4a1',
  'dlq33',
];

export interface CodmRankTier {
  name: string;
  minXp: number;
  color: string;
}

export const CODM_RANK_TIERS: CodmRankTier[] = [
  { name: 'Rookie', minXp: 0, color: '#94a3b8' },
  { name: 'Veteran', minXp: 300, color: '#38bdf8' },
  { name: 'Elite', minXp: 800, color: '#34d399' },
  { name: 'Pro', minXp: 1500, color: '#a78bfa' },
  { name: 'Master', minXp: 2600, color: '#f59e0b' },
  { name: 'Grandmaster', minXp: 4200, color: '#fb7185' },
  { name: 'Legendary', minXp: 6500, color: '#facc15' },
];

export function getCodmRankInfo(xp: number): {
  tier: CodmRankTier;
  nextTier: CodmRankTier | null;
  progressPct: number;
} {
  let current = CODM_RANK_TIERS[0];
  let next: CodmRankTier | null = CODM_RANK_TIERS[1] ?? null;
  for (let i = 0; i < CODM_RANK_TIERS.length; i++) {
    if (xp >= CODM_RANK_TIERS[i].minXp) {
      current = CODM_RANK_TIERS[i];
      next = CODM_RANK_TIERS[i + 1] ?? null;
    }
  }
  const progressPct = next
    ? Math.min(100, Math.max(0, ((xp - current.minXp) / Math.max(1, next.minXp - current.minXp)) * 100))
    : 100;
  return { tier: current, nextTier: next, progressPct };
}

