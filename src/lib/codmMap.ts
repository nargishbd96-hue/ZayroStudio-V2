export type CodmZoneId =
  | 'north-base'
  | 'solar-farm'
  | 'reactor'
  | 'cargo-docks'
  | 'metro-tunnels'
  | 'south-base';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface BoxCollider {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  blocksBullets?: boolean;
  zone?: CodmZoneId;
}

export interface FloorSurface {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  y: number;
  minCheckY?: number;
}

export interface RampSurface {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Axis along which elevation changes */
  axis: 'x' | 'z';
  /** Elevation at minX or minZ */
  yStart: number;
  /** Elevation at maxX or maxZ */
  yEnd: number;
}

export interface SpawnPoint {
  x: number;
  y: number;
  z: number;
  yaw: number;
  label: string;
}

export const CODM_MAP_BOUNDS = {
  minX: -60,
  maxX: 60,
  minZ: -64,
  maxZ: 64,
  surfaceY: 0,
  metroY: -4.8,
} as const;

export const CODM_ZONE_LABELS: Record<CodmZoneId, { name: string; subtitle: string; color: string }> = {
  'north-base': {
    name: 'TEAM A: NORTH BASE (FORT)',
    subtitle: 'Spawn Zone • Sniper Watchtowers • Armored Garage',
    color: '#38bdf8',
  },
  'solar-farm': {
    name: 'ZONE 1: SOLAR FARM',
    subtitle: 'Open Field • Long-Range Sightlines • West Bridge',
    color: '#60a5fa',
  },
  reactor: {
    name: 'ZONE 2: THE REACTOR',
    subtitle: 'Multi-Level Center Hub • Upper Catwalks',
    color: '#22d3ee',
  },
  'cargo-docks': {
    name: 'ZONE 3: CARGO DOCKS',
    subtitle: 'Stacked Container Maze • East Blast Tunnel',
    color: '#f59e0b',
  },
  'metro-tunnels': {
    name: 'ZONE 4: UNDERGROUND SEWER / METRO',
    subtitle: 'Stealth Subterranean Flanking Route',
    color: '#a855f7',
  },
  'south-base': {
    name: 'TEAM B: SOUTH BASE (BUNKER)',
    subtitle: 'Spawn Zone • Rotating Radar Dish • Supply Depot',
    color: '#f43f5e',
  },
};

export function detectCodmZone(x: number, y: number, z: number): CodmZoneId {
  if (y < -2.1) return 'metro-tunnels';
  if (z <= -36) return 'north-base';
  if (z >= 36) return 'south-base';
  if (x < -16) return 'solar-farm';
  if (x > 16) return 'cargo-docks';
  return 'reactor';
}

/**
 * Stairwell / ramp pit openings cut out from the y=0 main deck so players
 * smoothly descend into Zone 4 (y = -4.8) without colliding with the surface slab.
 */
const SURFACE_CUTOUTS: Array<{ minX: number; maxX: number; minZ: number; maxZ: number }> = [
  // NW Metro Ramp (Solar / North transition)
  { minX: -33, maxX: -27, minZ: -31, maxZ: -17 },
  // SW Metro Ramp (Solar / South transition)
  { minX: -33, maxX: -27, minZ: 17, maxZ: 31 },
  // NE Metro Ramp (Docks / North transition)
  { minX: 27, maxX: 33, minZ: -31, maxZ: -17 },
  // SE Metro Ramp (Docks / South transition)
  { minX: 27, maxX: 33, minZ: 17, maxZ: 31 },
  // Reactor Central North Shaft Ramp
  { minX: -3.5, maxX: 3.5, minZ: -30, maxZ: -18 },
  // Reactor Central South Shaft Ramp
  { minX: -3.5, maxX: 3.5, minZ: 18, maxZ: 30 },
];

/**
 * Walkable horizontal floors (ground deck chunks around cutouts + upper platforms + underground metro floor)
 */
export const CODM_FLOORS: FloorSurface[] = [
  // Underground Zone 4 floor spanning beneath Zones 1, 2, 3
  {
    id: 'metro-floor',
    minX: -40,
    maxX: 40,
    minZ: -36,
    maxZ: 36,
    y: -4.8,
  },
  // Surface base decks (North & South full width)
  { id: 'north-deck', minX: -60, maxX: 60, minZ: -64, maxZ: -31, y: 0 },
  { id: 'south-deck', minX: -60, maxX: 60, minZ: 31, maxZ: 64, y: 0 },
  // Far West & Far East strips
  { id: 'far-west-deck', minX: -60, maxX: -33, minZ: -31, maxZ: 31, y: 0 },
  { id: 'far-east-deck', minX: 33, maxX: 60, minZ: -31, maxZ: 31, y: 0 },
  // Solar central surface strip between NW & SW shafts
  { id: 'solar-mid-deck', minX: -33, maxX: -27, minZ: -17, maxZ: 17, y: 0 },
  // Solar east strip
  { id: 'solar-east-deck', minX: -27, maxX: -3.5, minZ: -31, maxZ: 31, y: 0 },
  // Reactor center surface floor (between North and South shafts)
  { id: 'reactor-center-deck', minX: -3.5, maxX: 3.5, minZ: -18, maxZ: 18, y: 0 },
  // Docks west strip
  { id: 'docks-west-deck', minX: 3.5, maxX: 27, minZ: -31, maxZ: 31, y: 0 },
  // Docks mid strip between NE & SE shafts
  { id: 'docks-mid-deck', minX: 27, maxX: 33, minZ: -17, maxZ: 17, y: 0 },

  // --- ELEVATED PLATFORMS ---
  // Team A North Fort Sniper Watchtowers (West & East)
  { id: 'north-tower-west-top', minX: -38, maxX: -28, minZ: -52, maxZ: -42, y: 4.4 },
  { id: 'north-tower-east-top', minX: 28, maxX: 38, minZ: -52, maxZ: -42, y: 4.4 },
  // North Fort Center Gate Catwalk
  { id: 'north-fort-catwalk', minX: -14, maxX: 14, minZ: -43, maxZ: -38, y: 3.0 },

  // Zone 1 <-> Zone 2 Elevated Bridge Deck
  { id: 'solar-reactor-bridge', minX: -19, maxX: -13, minZ: -4.2, maxZ: 4.2, y: 1.2 },

  // Zone 2 The Reactor Upper Catwalk Ring (4 connected balcony quadrants)
  { id: 'reactor-catwalk-n', minX: -12, maxX: 12, minZ: -12.5, maxZ: -7.2, y: 3.8 },
  { id: 'reactor-catwalk-s', minX: -12, maxX: 12, minZ: 7.2, maxZ: 12.5, y: 3.8 },
  { id: 'reactor-catwalk-w', minX: -12.5, maxX: -7.2, minZ: -12, maxZ: 12, y: 3.8 },
  { id: 'reactor-catwalk-e', minX: 7.2, maxX: 12.5, minZ: -12, maxZ: 12, y: 3.8 },

  // Zone 3 Cargo Docks Upper Stacked Container Deck
  { id: 'docks-upper-container-1', minX: 25, maxX: 33, minZ: -10, maxZ: 2, y: 3.1 },
  { id: 'docks-upper-container-2', minX: 35, maxX: 43, minZ: 4, maxZ: 16, y: 3.1 },

  // Team B South Bunker Roof & Radar Deck
  { id: 'south-bunker-roof', minX: -14, maxX: 14, minZ: 44, maxZ: 54, y: 3.6 },
];

export const CODM_RAMPS: RampSurface[] = [
  // Underground Metro Entrance Ramps (y = 0 -> -4.8)
  { id: 'ramp-metro-nw', minX: -33, maxX: -27, minZ: -31, maxZ: -17, axis: 'z', yStart: 0, yEnd: -4.8 },
  { id: 'ramp-metro-sw', minX: -33, maxX: -27, minZ: 17, maxZ: 31, axis: 'z', yStart: -4.8, yEnd: 0 },
  { id: 'ramp-metro-ne', minX: 27, maxX: 33, minZ: -31, maxZ: -17, axis: 'z', yStart: 0, yEnd: -4.8 },
  { id: 'ramp-metro-se', minX: 27, maxX: 33, minZ: 17, maxZ: 31, axis: 'z', yStart: -4.8, yEnd: 0 },
  { id: 'ramp-metro-cn', minX: -3.5, maxX: 3.5, minZ: -30, maxZ: -18, axis: 'z', yStart: 0, yEnd: -4.8 },
  { id: 'ramp-metro-cs', minX: -3.5, maxX: 3.5, minZ: 18, maxZ: 30, axis: 'z', yStart: -4.8, yEnd: 0 },

  // North Watchtower Ramps
  { id: 'ramp-north-tw', minX: -36, maxX: -30, minZ: -42, maxZ: -34, axis: 'z', yStart: 4.4, yEnd: 0 },
  { id: 'ramp-north-te', minX: 30, maxX: 36, minZ: -42, maxZ: -34, axis: 'z', yStart: 4.4, yEnd: 0 },
  // North Catwalk Ramps
  { id: 'ramp-north-cat-w', minX: -20, maxX: -14, minZ: -42.5, maxZ: -38.5, axis: 'x', yStart: 0, yEnd: 3.0 },
  { id: 'ramp-north-cat-e', minX: 14, maxX: 20, minZ: -42.5, maxZ: -38.5, axis: 'x', yStart: 3.0, yEnd: 0 },

  // Solar -> Reactor Bridge Approach Ramps
  { id: 'ramp-bridge-w', minX: -23, maxX: -19, minZ: -4.2, maxZ: 4.2, axis: 'x', yStart: 0, yEnd: 1.2 },
  { id: 'ramp-bridge-e', minX: -13, maxX: -9, minZ: -4.2, maxZ: 4.2, axis: 'x', yStart: 1.2, yEnd: 0 },

  // Reactor Upper Catwalk Stairs/Ramps (North & South)
  { id: 'ramp-reactor-n', minX: -12, maxX: -7.5, minZ: -17.5, maxZ: -12.5, axis: 'z', yStart: 0, yEnd: 3.8 },
  { id: 'ramp-reactor-s', minX: 7.5, maxX: 12, minZ: 12.5, maxZ: 17.5, axis: 'z', yStart: 3.8, yEnd: 0 },

  // Docks Container Ramps
  { id: 'ramp-docks-c1', minX: 25, maxX: 33, minZ: 2, maxZ: 8, axis: 'z', yStart: 3.1, yEnd: 0 },
  { id: 'ramp-docks-c2', minX: 35, maxX: 43, minZ: -2, maxZ: 4, axis: 'z', yStart: 0, yEnd: 3.1 },

  // South Bunker Roof Ramps
  { id: 'ramp-south-roof-w', minX: -20, maxX: -14, minZ: 46, maxZ: 52, axis: 'x', yStart: 0, yEnd: 3.6 },
  { id: 'ramp-south-roof-e', minX: 14, maxX: 20, minZ: 46, maxZ: 52, axis: 'x', yStart: 3.6, yEnd: 0 },
];

export const CODM_BOX_COLLIDERS: BoxCollider[] = [
  // Outer Perimeter Boundary Walls
  { id: 'bound-n', minX: -62, maxX: 62, minY: -6, maxY: 14, minZ: -66, maxZ: -63, blocksBullets: true },
  { id: 'bound-s', minX: -62, maxX: 62, minY: -6, maxY: 14, minZ: 63, maxZ: 66, blocksBullets: true },
  { id: 'bound-w', minX: -63, maxX: -59, minY: -6, maxY: 14, minZ: -64, maxZ: 64, blocksBullets: true },
  { id: 'bound-e', minX: 59, maxX: 63, minY: -6, maxY: 14, minZ: -64, maxZ: 64, blocksBullets: true },

  // Underground Zone 4 Ceiling Separation Slab (leaves ramp shafts open, blocks bullets between surface & metro)
  { id: 'metro-ceil-w', minX: -40, maxX: -33, minY: -0.6, maxY: 0.05, minZ: -36, maxZ: 36, blocksBullets: true, zone: 'metro-tunnels' },
  { id: 'metro-ceil-e', minX: 33, maxX: 40, minY: -0.6, maxY: 0.05, minZ: -36, maxZ: 36, blocksBullets: true, zone: 'metro-tunnels' },
  { id: 'metro-ceil-c1', minX: -27, maxX: -3.5, minY: -0.6, maxY: 0.05, minZ: -36, maxZ: 36, blocksBullets: true, zone: 'metro-tunnels' },
  { id: 'metro-ceil-c2', minX: 3.5, maxX: 27, minY: -0.6, maxY: 0.05, minZ: -36, maxZ: 36, blocksBullets: true, zone: 'metro-tunnels' },
  { id: 'metro-ceil-c3', minX: -3.5, maxX: 3.5, minY: -0.6, maxY: 0.05, minZ: -18, maxZ: 18, blocksBullets: true, zone: 'metro-tunnels' },
  { id: 'metro-ceil-sm', minX: -33, maxX: -27, minY: -0.6, maxY: 0.05, minZ: -17, maxZ: 17, blocksBullets: true, zone: 'metro-tunnels' },
  { id: 'metro-ceil-dm', minX: 27, maxX: 33, minY: -0.6, maxY: 0.05, minZ: -17, maxZ: 17, blocksBullets: true, zone: 'metro-tunnels' },

  // Underground Metro Perimeter Walls (y: -4.8 .. -0.3)
  { id: 'metro-wall-n', minX: -41, maxX: 41, minY: -5, maxY: -0.3, minZ: -37, maxZ: -35, blocksBullets: true, zone: 'metro-tunnels' },
  { id: 'metro-wall-s', minX: -41, maxX: 41, minY: -5, maxY: -0.3, minZ: 35, maxZ: 37, blocksBullets: true, zone: 'metro-tunnels' },
  { id: 'metro-wall-w', minX: -41, maxX: -39, minY: -5, maxY: -0.3, minZ: -36, maxZ: 36, blocksBullets: true, zone: 'metro-tunnels' },
  { id: 'metro-wall-e', minX: 39, maxX: 41, minY: -5, maxY: -0.3, minZ: -36, maxZ: 36, blocksBullets: true, zone: 'metro-tunnels' },
  // Underground Parked Subway Car Cover (Central East-West)
  { id: 'metro-subway-car-1', minX: -16, maxX: -5, minY: -4.8, maxY: -1.8, minZ: -2.2, maxZ: 2.2, blocksBullets: true, zone: 'metro-tunnels' },
  { id: 'metro-subway-car-2', minX: 5, maxX: 16, minY: -4.8, maxY: -1.8, minZ: -2.2, maxZ: 2.2, blocksBullets: true, zone: 'metro-tunnels' },
  // Underground Pillars
  { id: 'metro-pil-1', minX: -22, maxX: -20, minY: -4.8, maxY: -0.5, minZ: -12, maxZ: -10, blocksBullets: true, zone: 'metro-tunnels' },
  { id: 'metro-pil-2', minX: -22, maxX: -20, minY: -4.8, maxY: -0.5, minZ: 10, maxZ: 12, blocksBullets: true, zone: 'metro-tunnels' },
  { id: 'metro-pil-3', minX: 20, maxX: 22, minY: -4.8, maxY: -0.5, minZ: -12, maxZ: -10, blocksBullets: true, zone: 'metro-tunnels' },
  { id: 'metro-pil-4', minX: 20, maxX: 22, minY: -4.8, maxY: -0.5, minZ: 10, maxZ: 12, blocksBullets: true, zone: 'metro-tunnels' },

  // --- TEAM A: NORTH BASE (FORT) ---
  // Fort Wall Segments (leaving 3 tactical lane gates: West, Center, East)
  { id: 'fort-wall-wl', minX: -48, maxX: -39, minY: 0, maxY: 4.0, minZ: -41, maxZ: -38.5, blocksBullets: true, zone: 'north-base' },
  { id: 'fort-wall-wmid', minX: -27, maxX: -14, minY: 0, maxY: 3.4, minZ: -41, maxZ: -38.5, blocksBullets: true, zone: 'north-base' },
  { id: 'fort-wall-emid', minX: 14, maxX: 27, minY: 0, maxY: 3.4, minZ: -41, maxZ: -38.5, blocksBullets: true, zone: 'north-base' },
  { id: 'fort-wall-er', minX: 39, maxX: 48, minY: 0, maxY: 4.0, minZ: -41, maxZ: -38.5, blocksBullets: true, zone: 'north-base' },
  // Watchtower West support core + roof
  { id: 'ntower-w-base', minX: -37.5, maxX: -28.5, minY: 0, maxY: 4.3, minZ: -51.5, maxZ: -42.5, blocksBullets: true, zone: 'north-base' },
  { id: 'ntower-w-roof', minX: -38.2, maxX: -27.8, minY: 7.4, maxY: 7.9, minZ: -52.2, maxZ: -41.8, blocksBullets: true, zone: 'north-base' },
  // Watchtower East support core + roof
  { id: 'ntower-e-base', minX: 28.5, maxX: 37.5, minY: 0, maxY: 4.3, minZ: -51.5, maxZ: -42.5, blocksBullets: true, zone: 'north-base' },
  { id: 'ntower-e-roof', minX: 27.8, maxX: 38.2, minY: 7.4, maxY: 7.9, minZ: -52.2, maxZ: -41.8, blocksBullets: true, zone: 'north-base' },
  // Garage Structure + Armored Tactical Vehicle inside Garage
  { id: 'north-garage-back', minX: -12, maxX: 12, minY: 0, maxY: 4.8, minZ: -58, maxZ: -56.5, blocksBullets: true, zone: 'north-base' },
  { id: 'north-garage-lw', minX: -12, maxX: -10.5, minY: 0, maxY: 4.8, minZ: -58, maxZ: -47, blocksBullets: true, zone: 'north-base' },
  { id: 'north-garage-rw', minX: 10.5, maxX: 12, minY: 0, maxY: 4.8, minZ: -58, maxZ: -47, blocksBullets: true, zone: 'north-base' },
  { id: 'north-garage-roof', minX: -12.4, maxX: 12.4, minY: 4.7, maxY: 5.2, minZ: -58.4, maxZ: -46.6, blocksBullets: true, zone: 'north-base' },
  { id: 'north-garage-apc', minX: -4.2, maxX: 1.8, minY: 0, maxY: 2.3, minZ: -54, maxZ: -48.5, blocksBullets: true, zone: 'north-base' },
  // Fort Sandbag & Cover Crates
  { id: 'north-cov-1', minX: -22, maxX: -17, minY: 0, maxY: 1.4, minZ: -49, maxZ: -47, blocksBullets: true, zone: 'north-base' },
  { id: 'north-cov-2', minX: 17, maxX: 22, minY: 0, maxY: 1.4, minZ: -49, maxZ: -47, blocksBullets: true, zone: 'north-base' },

  // --- ZONE 1: SOLAR FARM (WEST) ---
  // Solar Panel Arrays (Low cover / crouch cover rows with long sightlines)
  { id: 'solar-arr-1', minX: -49, maxX: -41, minY: 0, maxY: 1.9, minZ: -20, maxZ: -16.5, blocksBullets: true, zone: 'solar-farm' },
  { id: 'solar-arr-2', minX: -49, maxX: -41, minY: 0, maxY: 1.9, minZ: -7, maxZ: -3.5, blocksBullets: true, zone: 'solar-farm' },
  { id: 'solar-arr-3', minX: -49, maxX: -41, minY: 0, maxY: 1.9, minZ: 6, maxZ: 9.5, blocksBullets: true, zone: 'solar-farm' },
  { id: 'solar-arr-4', minX: -49, maxX: -41, minY: 0, maxY: 1.9, minZ: 18, maxZ: 21.5, blocksBullets: true, zone: 'solar-farm' },
  { id: 'solar-arr-5', minX: -36, maxX: -28, minY: 0, maxY: 1.9, minZ: -12, maxZ: -8.5, blocksBullets: true, zone: 'solar-farm' },
  { id: 'solar-arr-6', minX: -36, maxX: -28, minY: 0, maxY: 1.9, minZ: 8.5, maxZ: 12, blocksBullets: true, zone: 'solar-farm' },
  // Solar Transformer Substation Shack
  { id: 'solar-sub-1', minX: -25, maxX: -20, minY: 0, maxY: 2.8, minZ: -24, maxZ: -19, blocksBullets: true, zone: 'solar-farm' },
  { id: 'solar-sub-2', minX: -25, maxX: -20, minY: 0, maxY: 2.8, minZ: 19, maxZ: 24, blocksBullets: true, zone: 'solar-farm' },

  // --- ZONE 2: THE REACTOR (CENTER HUB) ---
  // Central Glowing Plasma Reactor Core Column
  { id: 'reactor-core', minX: -3.4, maxX: 3.4, minY: 0, maxY: 9.5, minZ: -3.4, maxZ: 3.4, blocksBullets: true, zone: 'reactor' },
  // Reactor Support Pillars (4 corners of upper catwalk)
  { id: 'reactor-pil-nw', minX: -12.2, maxX: -10.2, minY: 0, maxY: 4.5, minZ: -12.2, maxZ: -10.2, blocksBullets: true, zone: 'reactor' },
  { id: 'reactor-pil-ne', minX: 10.2, maxX: 12.2, minY: 0, maxY: 4.5, minZ: -12.2, maxZ: -10.2, blocksBullets: true, zone: 'reactor' },
  { id: 'reactor-pil-sw', minX: -12.2, maxX: -10.2, minY: 0, maxY: 4.5, minZ: 10.2, maxZ: 12.2, blocksBullets: true, zone: 'reactor' },
  { id: 'reactor-pil-se', minX: 10.2, maxX: 12.2, minY: 0, maxY: 4.5, minZ: 10.2, maxZ: 12.2, blocksBullets: true, zone: 'reactor' },
  // Zone 2 <-> Zone 3 Blast Tunnel Walls & Roof (x: 13..19)
  { id: 'tunnel-n-wall', minX: 13, maxX: 19, minY: 0, maxY: 4.2, minZ: -5.4, maxZ: -3.8, blocksBullets: true, zone: 'reactor' },
  { id: 'tunnel-s-wall', minX: 13, maxX: 19, minY: 0, maxY: 4.2, minZ: 3.8, maxZ: 5.4, blocksBullets: true, zone: 'reactor' },
  { id: 'tunnel-roof', minX: 13, maxX: 19, minY: 3.8, maxY: 4.6, minZ: -5.4, maxZ: 5.4, blocksBullets: true, zone: 'reactor' },

  // --- ZONE 3: CARGO DOCKS (EAST CONTAINER MAZE) ---
  { id: 'dock-cont-1', minX: 25, maxX: 33, minY: 0, maxY: 3.0, minZ: -10, maxZ: -4, blocksBullets: true, zone: 'cargo-docks' },
  { id: 'dock-cont-2', minX: 25, maxX: 33, minY: 0, maxY: 3.0, minZ: -4, maxZ: 2, blocksBullets: true, zone: 'cargo-docks' },
  { id: 'dock-cont-3', minX: 35, maxX: 43, minY: 0, maxY: 3.0, minZ: 4, maxZ: 10, blocksBullets: true, zone: 'cargo-docks' },
  { id: 'dock-cont-4', minX: 35, maxX: 43, minY: 0, maxY: 3.0, minZ: 10, maxZ: 16, blocksBullets: true, zone: 'cargo-docks' },
  { id: 'dock-cont-5', minX: 21, maxX: 25, minY: 0, maxY: 3.0, minZ: -25, maxZ: -17, blocksBullets: true, zone: 'cargo-docks' },
  { id: 'dock-cont-6', minX: 37, maxX: 46, minY: 0, maxY: 3.0, minZ: -25, maxZ: -18, blocksBullets: true, zone: 'cargo-docks' },
  { id: 'dock-cont-7', minX: 46, maxX: 54, minY: 0, maxY: 3.0, minZ: -10, maxZ: -1, blocksBullets: true, zone: 'cargo-docks' },
  { id: 'dock-cont-8', minX: 46, maxX: 54, minY: 0, maxY: 3.0, minZ: 14, maxZ: 23, blocksBullets: true, zone: 'cargo-docks' },
  { id: 'dock-cont-9', minX: 20, maxX: 26, minY: 0, maxY: 3.0, minZ: 13, maxZ: 22, blocksBullets: true, zone: 'cargo-docks' },
  // Double-height upper obstacle containers
  { id: 'dock-cont-hi1', minX: 46, maxX: 54, minY: 3.0, maxY: 6.0, minZ: -10, maxZ: -1, blocksBullets: true, zone: 'cargo-docks' },
  { id: 'dock-cont-hi2', minX: 37, maxX: 46, minY: 3.0, maxY: 6.0, minZ: -25, maxZ: -18, blocksBullets: true, zone: 'cargo-docks' },
  // Cargo Crates
  { id: 'dock-crate-1', minX: 38, maxX: 41, minY: 0, maxY: 1.8, minZ: -8, maxZ: -5, blocksBullets: true, zone: 'cargo-docks' },
  { id: 'dock-crate-2', minX: 22, maxX: 25, minY: 0, maxY: 1.8, minZ: 5, maxZ: 8, blocksBullets: true, zone: 'cargo-docks' },

  // --- TEAM B: SOUTH BASE (BUNKER) ---
  // Main Bunker Core Walls (open wide front & side doorways to bunker interior & roof ramps)
  { id: 'bunker-front-w', minX: -14, maxX: -4, minY: 0, maxY: 3.5, minZ: 44, maxZ: 46, blocksBullets: true, zone: 'south-base' },
  { id: 'bunker-front-e', minX: 4, maxX: 14, minY: 0, maxY: 3.5, minZ: 44, maxZ: 46, blocksBullets: true, zone: 'south-base' },
  { id: 'bunker-side-w', minX: -14, maxX: -12, minY: 0, maxY: 3.5, minZ: 44, maxZ: 54, blocksBullets: true, zone: 'south-base' },
  { id: 'bunker-side-e', minX: 12, maxX: 14, minY: 0, maxY: 3.5, minZ: 44, maxZ: 54, blocksBullets: true, zone: 'south-base' },
  { id: 'bunker-roof-cap', minX: -14.2, maxX: 14.2, minY: 3.3, maxY: 3.6, minZ: 44, maxZ: 54, blocksBullets: true, zone: 'south-base' },
  // Bunker Perimeter Defenses
  { id: 'bunker-bar-w', minX: -38, maxX: -24, minY: 0, maxY: 2.2, minZ: 39, maxZ: 41.5, blocksBullets: true, zone: 'south-base' },
  { id: 'bunker-bar-e', minX: 24, maxX: 38, minY: 0, maxY: 2.2, minZ: 39, maxZ: 41.5, blocksBullets: true, zone: 'south-base' },
  // Supply Depot (East & West Ammo/Fuel Clusters)
  { id: 'supply-east-1', minX: 26, maxX: 34, minY: 0, maxY: 2.4, minZ: 48, maxZ: 54, blocksBullets: true, zone: 'south-base' },
  { id: 'supply-west-1', minX: -34, maxX: -26, minY: 0, maxY: 2.4, minZ: 48, maxZ: 54, blocksBullets: true, zone: 'south-base' },
  // Radar Dish Pedestal on Roof
  { id: 'radar-pedestal', minX: -2, maxX: 2, minY: 3.6, maxY: 6.4, minZ: 48, maxZ: 52, blocksBullets: true, zone: 'south-base' },
];

export const TEAM_A_SPAWNS: SpawnPoint[] = [
  { x: -16, y: 0, z: -52, yaw: Math.PI, label: 'North Fort West Plaza' },
  { x: 16, y: 0, z: -52, yaw: Math.PI, label: 'North Fort East Plaza' },
  { x: -5, y: 0, z: -45, yaw: Math.PI, label: 'North Fort Garage Apron' },
  { x: 5, y: 0, z: -45, yaw: Math.PI, label: 'North Fort Command Gate' },
  { x: -42, y: 0, z: -48, yaw: Math.PI, label: 'North West Watchtower Base' },
  { x: 42, y: 0, z: -48, yaw: Math.PI, label: 'North East Watchtower Base' },
];

export const TEAM_B_SPAWNS: SpawnPoint[] = [
  { x: -16, y: 0, z: 54, yaw: 0, label: 'South Bunker West Apron' },
  { x: 16, y: 0, z: 54, yaw: 0, label: 'South Bunker East Apron' },
  { x: 0, y: 0, z: 57, yaw: 0, label: 'South Bunker Command Rear' },
  { x: -30, y: 0, z: 45, yaw: 0, label: 'South West Supply Depot' },
  { x: 30, y: 0, z: 45, yaw: 0, label: 'South East Supply Depot' },
  { x: 0, y: 0, z: 40, yaw: 0, label: 'South Bunker Forward Wall' },
];

export const SOLO_FFA_SPAWNS: SpawnPoint[] = [
  { x: -18, y: 0, z: -52, yaw: Math.PI, label: 'North Fort' },
  { x: 18, y: 0, z: 54, yaw: 0, label: 'South Bunker' },
  { x: -45, y: 0, z: -12, yaw: -Math.PI / 2, label: 'Solar Farm North' },
  { x: -45, y: 0, z: 14, yaw: -Math.PI / 2, label: 'Solar Farm South' },
  { x: 43, y: 0, z: -14, yaw: Math.PI / 2, label: 'Cargo Docks North' },
  { x: 44, y: 0, z: 18, yaw: Math.PI / 2, label: 'Cargo Docks South' },
  { x: -8, y: 3.8, z: -10, yaw: Math.PI, label: 'Reactor Upper Catwalk' },
  { x: 8, y: 3.8, z: 10, yaw: 0, label: 'Reactor South Catwalk' },
  { x: -18, y: -4.8, z: 10, yaw: -Math.PI / 2, label: 'Zone 4 Metro West' },
  { x: 18, y: -4.8, z: -10, yaw: Math.PI / 2, label: 'Zone 4 Metro East' },
  { x: -33, y: 4.4, z: -47, yaw: Math.PI, label: 'North Watchtower' },
  { x: 0, y: 3.6, z: 46, yaw: 0, label: 'South Radar Roof' },
];

/** Compute highest supporting ground/ramp Y under foot position (x, currentFootY, z) */
export function sampleSupportingFloorY(x: number, currentFootY: number, z: number): number {
  let bestY = -999;
  const stepMax = currentFootY + 0.72;

  for (let i = 0; i < CODM_FLOORS.length; i++) {
    const f = CODM_FLOORS[i];
    if (x >= f.minX && x <= f.maxX && z >= f.minZ && z <= f.maxZ) {
      if (f.y <= stepMax && f.y > bestY) {
        bestY = f.y;
      }
    }
  }

  for (let i = 0; i < CODM_RAMPS.length; i++) {
    const r = CODM_RAMPS[i];
    if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
      const t =
        r.axis === 'z'
          ? (z - r.minZ) / Math.max(0.001, r.maxZ - r.minZ)
          : (x - r.minX) / Math.max(0.001, r.maxX - r.minX);
      const clampedT = Math.max(0, Math.min(1, t));
      const ry = r.yStart + (r.yEnd - r.yStart) * clampedT;
      if (ry <= stepMax && ry > bestY) {
        bestY = ry;
      }
    }
  }

  if (bestY < -900) {
    // Check if inside cutout fallback -> metro floor
    for (let i = 0; i < SURFACE_CUTOUTS.length; i++) {
      const c = SURFACE_CUTOUTS[i];
      if (x >= c.minX && x <= c.maxX && z >= c.minZ && z <= c.maxZ) {
        return CODM_MAP_BOUNDS.metroY;
      }
    }
    return 0;
  }
  return bestY;
}

/**
 * Push circle-AABB out in XZ for any collider overlapping vertical slice [footY + 0.35, footY + playerHeight].
 * Also returns ceiling constraint if standing below a ceiling slab.
 */
export function resolvePlayerWorldCollision(
  pos: Vec3,
  radius: number,
  playerHeight: number
): { hitCeiling: boolean } {
  let hitCeiling = false;
  // Clamp outer map perimeter
  pos.x = Math.max(CODM_MAP_BOUNDS.minX + radius, Math.min(CODM_MAP_BOUNDS.maxX - radius, pos.x));
  pos.z = Math.max(CODM_MAP_BOUNDS.minZ + radius, Math.min(CODM_MAP_BOUNDS.maxZ - radius, pos.z));

  const sliceMinY = pos.y + 0.42;
  const sliceMaxY = pos.y + playerHeight;

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < CODM_BOX_COLLIDERS.length; i++) {
      const b = CODM_BOX_COLLIDERS[i];
      // Check if collider is strictly above head / ceiling slab
      if (
        pos.x >= b.minX - radius * 0.4 &&
        pos.x <= b.maxX + radius * 0.4 &&
        pos.z >= b.minZ - radius * 0.4 &&
        pos.z <= b.maxZ + radius * 0.4 &&
        b.minY >= pos.y + 0.8 &&
        sliceMaxY > b.minY &&
        pos.y < b.minY
      ) {
        // Low ceiling (e.g. underground ceiling or tunnel roof)
        if (b.maxY - b.minY < 1.2) {
          hitCeiling = true;
          continue;
        }
      }

      if (sliceMaxY <= b.minY || sliceMinY >= b.maxY) continue;

      const closestX = Math.max(b.minX, Math.min(pos.x, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(pos.z, b.maxZ));
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        if (distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        } else {
          // Inside box center: push along shallowest axis
          const left = Math.abs(pos.x - b.minX);
          const right = Math.abs(b.maxX - pos.x);
          const back = Math.abs(pos.z - b.minZ);
          const front = Math.abs(b.maxZ - pos.z);
          const m = Math.min(left, right, back, front);
          if (m === left) pos.x = b.minX - radius;
          else if (m === right) pos.x = b.maxX + radius;
          else if (m === back) pos.z = b.minZ - radius;
          else pos.z = b.maxZ + radius;
        }
      }
    }
  }
  return { hitCeiling };
}

/**
 * Ray-AABB intersection (slab method) returning closest distance t in [0, maxDist] where ray hits solid cover.
 */
export function raycastMapGeometry(origin: Vec3, dir: Vec3, maxDist: number): number {
  let closestT = maxDist;
  const invX = Math.abs(dir.x) > 1e-8 ? 1 / dir.x : 1e8;
  const invY = Math.abs(dir.y) > 1e-8 ? 1 / dir.y : 1e8;
  const invZ = Math.abs(dir.z) > 1e-8 ? 1 / dir.z : 1e8;

  // Ground plane y = 0 occlusion (unless looking across a stairwell cutout)
  if (Math.abs(dir.y) > 1e-6) {
    const tGround = -origin.y / dir.y;
    if (tGround > 0.05 && tGround < closestT) {
      const gx = origin.x + dir.x * tGround;
      const gz = origin.z + dir.z * tGround;
      let inCutout = false;
      for (let c = 0; c < SURFACE_CUTOUTS.length; c++) {
        const cut = SURFACE_CUTOUTS[c];
        if (gx >= cut.minX && gx <= cut.maxX && gz >= cut.minZ && gz <= cut.maxZ) {
          inCutout = true;
          break;
        }
      }
      if (!inCutout) closestT = tGround;
    }
    const tMetro = (CODM_MAP_BOUNDS.metroY - origin.y) / dir.y;
    if (tMetro > 0.05 && tMetro < closestT) {
      closestT = tMetro;
    }
  }

  for (let i = 0; i < CODM_BOX_COLLIDERS.length; i++) {
    const b = CODM_BOX_COLLIDERS[i];
    if (b.blocksBullets === false) continue;

    const tx1 = (b.minX - origin.x) * invX;
    const tx2 = (b.maxX - origin.x) * invX;
    let tmin = Math.min(tx1, tx2);
    let tmax = Math.max(tx1, tx2);

    const ty1 = (b.minY - origin.y) * invY;
    const ty2 = (b.maxY - origin.y) * invY;
    tmin = Math.max(tmin, Math.min(ty1, ty2));
    tmax = Math.min(tmax, Math.max(ty1, ty2));

    const tz1 = (b.minZ - origin.z) * invZ;
    const tz2 = (b.maxZ - origin.z) * invZ;
    tmin = Math.max(tmin, Math.min(tz1, tz2));
    tmax = Math.min(tmax, Math.max(tz1, tz2));

    if (tmax >= Math.max(0.02, tmin) && tmin < closestT) {
      closestT = tmin;
    }
  }

  return closestT;
}
