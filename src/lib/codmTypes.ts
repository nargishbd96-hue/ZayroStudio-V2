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
