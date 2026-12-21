export type BloxdGameMode = 'bedwars-solos-duos' | 'bedwars-trios-squads' | 'skywars';

export interface TacticalIsland {
  id: string;
  label: string;
  x: number; // Normalized 0..1000
  y: number;
  w: number;
  h: number;
  shape?: 'rect' | 'diamond' | 'circle' | 'ship' | 'octagon';
  teamColor?: string;
  fill: string;
  stroke: string;
  hasBed?: boolean;
  bedOffset?: { dx: number; dy: number };
  isMid?: boolean;
  isDiamondGen?: boolean;
  isMoonstoneGen?: boolean;
}

export interface TacticalBridge {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width?: number;
  blocksEstimate: number;
  dashed?: boolean;
}

export interface BloxdTacticalMap {
  id: string;
  name: string;
  mode: BloxdGameMode;
  modeLabel: string;
  teamFormat: string;
  biome: string;
  rushBlocks: number;
  midBlocks: number;
  summary: string;
  tacticalTip: string;
  bgTop: string;
  bgBottom: string;
  accentColor: string;
  islands: TacticalIsland[];
  bridges: TacticalBridge[];
}

export const TEAM_PALETTE = [
  { id: 'red', label: 'Red', hex: '#ef4444' },
  { id: 'blue', label: 'Blue', hex: '#3b82f6' },
  { id: 'green', label: 'Green', hex: '#22c55e' },
  { id: 'yellow', label: 'Yellow', hex: '#eab308' },
  { id: 'cyan', label: 'Cyan', hex: '#06b6d4' },
  { id: 'white', label: 'White', hex: '#f8fafc' },
  { id: 'pink', label: 'Pink', hex: '#ec4899' },
  { id: 'orange', label: 'Orange', hex: '#f97316' },
] as const;

interface ThemeSpec {
  fill: string;
  stroke: string;
  midFill: string;
  midStroke: string;
  bgTop: string;
  bgBottom: string;
  accentColor: string;
}

function buildSolosDuosMap(
  spec: {
    id: string;
    name: string;
    biome: string;
    rushBlocks: number;
    midBlocks: number;
    summary: string;
    tacticalTip: string;
    ringLayout?: boolean;
    midShape?: 'octagon' | 'circle' | 'diamond' | 'rect';
  },
  theme: ThemeSpec
): BloxdTacticalMap {
  const cx = 500;
  const cy = 500;
  const baseRadius = spec.ringLayout ? 365 : 355;
  const teams = [
    { label: 'Red', hex: '#ef4444', angleDeg: -90 },
    { label: 'Blue', hex: '#3b82f6', angleDeg: -45 },
    { label: 'Green', hex: '#22c55e', angleDeg: 0 },
    { label: 'Yellow', hex: '#eab308', angleDeg: 45 },
    { label: 'Cyan', hex: '#06b6d4', angleDeg: 90 },
    { label: 'White', hex: '#f8fafc', angleDeg: 135 },
    { label: 'Pink', hex: '#ec4899', angleDeg: 180 },
    { label: 'Orange', hex: '#f97316', angleDeg: -135 },
  ];

  const islands: TacticalIsland[] = [
    {
      id: 'mid',
      label: 'MID · Moonstone & Diamond',
      x: cx,
      y: cy,
      w: spec.ringLayout ? 164 : 184,
      h: spec.ringLayout ? 164 : 184,
      shape: spec.midShape ?? 'octagon',
      fill: theme.midFill,
      stroke: theme.midStroke,
      isMid: true,
      isMoonstoneGen: true,
      isDiamondGen: true,
    },
  ];

  const bridges: TacticalBridge[] = [];

  // 4 Diamond Sub-Islands between diagonal pairs
  const diamondAngles = [-67.5, 22.5, 112.5, -157.5];
  diamondAngles.forEach((deg, idx) => {
    const rad = (deg * Math.PI) / 180;
    const dx = Math.round(cx + Math.cos(rad) * 238);
    const dy = Math.round(cy + Math.sin(rad) * 238);
    islands.push({
      id: `dia-${idx}`,
      label: 'Diamond',
      x: dx,
      y: dy,
      w: 62,
      h: 62,
      shape: 'diamond',
      fill: '#112a38',
      stroke: '#38bdf8',
      isDiamondGen: true,
    });
  });

  // 8 Team Bases
  teams.forEach((t, idx) => {
    const rad = (t.angleDeg * Math.PI) / 180;
    const bx = Math.round(cx + Math.cos(rad) * baseRadius);
    const by = Math.round(cy + Math.sin(rad) * baseRadius);
    const dirX = Math.cos(rad);
    const dirY = Math.sin(rad);

    islands.push({
      id: `team-${t.label.toLowerCase()}`,
      label: t.label,
      x: bx,
      y: by,
      w: 96,
      h: 88,
      shape: 'rect',
      teamColor: t.hex,
      fill: theme.fill,
      stroke: t.hex,
      hasBed: true,
      bedOffset: { dx: Math.round(dirX * 18), dy: Math.round(dirY * 18) },
    });

    // Suggested natural side-rush or ring bridge line
    const nextT = teams[(idx + 1) % teams.length];
    const nextRad = (nextT.angleDeg * Math.PI) / 180;
    const nbx = Math.round(cx + Math.cos(nextRad) * baseRadius);
    const nby = Math.round(cy + Math.sin(nextRad) * baseRadius);
    if (spec.ringLayout) {
      bridges.push({
        x1: bx,
        y1: by,
        x2: nbx,
        y2: nby,
        width: 10,
        blocksEstimate: spec.rushBlocks,
        dashed: false,
      });
    } else if (idx % 2 === 0) {
      bridges.push({
        x1: bx,
        y1: by,
        x2: nbx,
        y2: nby,
        width: 4,
        blocksEstimate: spec.rushBlocks,
        dashed: true,
      });
    }
  });

  return {
    id: spec.id,
    name: spec.name,
    mode: 'bedwars-solos-duos',
    modeLabel: 'BedWars · Solos & Duos',
    teamFormat: '8 Teams (1v1 / 2v2)',
    biome: spec.biome,
    rushBlocks: spec.rushBlocks,
    midBlocks: spec.midBlocks,
    summary: spec.summary,
    tacticalTip: spec.tacticalTip,
    bgTop: theme.bgTop,
    bgBottom: theme.bgBottom,
    accentColor: theme.accentColor,
    islands,
    bridges,
  };
}

function buildSquadsMap(
  spec: {
    id: string;
    name: string;
    biome: string;
    rushBlocks: number;
    midBlocks: number;
    summary: string;
    tacticalTip: string;
    baseShape?: 'rect' | 'ship';
    midShape?: 'octagon' | 'circle' | 'diamond' | 'rect';
    hasOuterMoonstone?: boolean;
  },
  theme: ThemeSpec
): BloxdTacticalMap {
  const cx = 500;
  const cy = 500;
  const bases = [
    { label: 'Red', hex: '#ef4444', x: 500, y: 122, dx: 0, dy: 26 },
    { label: 'Blue', hex: '#3b82f6', x: 878, y: 500, dx: -26, dy: 0 },
    { label: 'Green', hex: '#22c55e', x: 500, y: 878, dx: 0, dy: -26 },
    { label: 'Yellow', hex: '#eab308', x: 122, y: 500, dx: 26, dy: 0 },
  ];

  const islands: TacticalIsland[] = [
    {
      id: 'mid',
      label: 'CENTER · Moonstone & Diamond',
      x: cx,
      y: cy,
      w: 215,
      h: 215,
      shape: spec.midShape ?? 'octagon',
      fill: theme.midFill,
      stroke: theme.midStroke,
      isMid: true,
      isMoonstoneGen: true,
      isDiamondGen: true,
    },
  ];

  // 4 corner Diamond / Moonstone outer islands
  const corners = [
    { x: 220, y: 220 },
    { x: 780, y: 220 },
    { x: 780, y: 780 },
    { x: 220, y: 780 },
  ];
  corners.forEach((c, idx) => {
    islands.push({
      id: `corner-${idx}`,
      label: spec.hasOuterMoonstone ? 'Diamond + Moonstone' : 'Diamond Gen',
      x: c.x,
      y: c.y,
      w: 88,
      h: 88,
      shape: 'diamond',
      fill: spec.hasOuterMoonstone ? '#1e1b4b' : '#112a38',
      stroke: spec.hasOuterMoonstone ? '#c084fc' : '#38bdf8',
      isDiamondGen: true,
      isMoonstoneGen: Boolean(spec.hasOuterMoonstone),
    });
  });

  const bridges: TacticalBridge[] = [];

  bases.forEach((b) => {
    islands.push({
      id: `team-${b.label.toLowerCase()}`,
      label: `${b.label} Base`,
      x: b.x,
      y: b.y,
      w: 152,
      h: 128,
      shape: spec.baseShape ?? 'rect',
      teamColor: b.hex,
      fill: theme.fill,
      stroke: b.hex,
      hasBed: true,
      bedOffset: { dx: -b.dx, dy: -b.dy },
    });

    // Bridge indicator to Mid
    bridges.push({
      x1: b.x,
      y1: b.y,
      x2: cx,
      y2: cy,
      width: 4,
      blocksEstimate: spec.midBlocks,
      dashed: true,
    });
  });

  return {
    id: spec.id,
    name: spec.name,
    mode: 'bedwars-trios-squads',
    modeLabel: 'BedWars · Trios & Squads',
    teamFormat: '4 Teams (3v3v3v3 / 4v4v4v4)',
    biome: spec.biome,
    rushBlocks: spec.rushBlocks,
    midBlocks: spec.midBlocks,
    summary: spec.summary,
    tacticalTip: spec.tacticalTip,
    bgTop: theme.bgTop,
    bgBottom: theme.bgBottom,
    accentColor: theme.accentColor,
    islands,
    bridges,
  };
}

function buildSkywarsMap(
  spec: {
    id: string;
    name: string;
    biome: string;
    midBlocks: number;
    summary: string;
    tacticalTip: string;
    crossRoads?: boolean;
  },
  theme: ThemeSpec
): BloxdTacticalMap {
  const cx = 500;
  const cy = 500;
  const islands: TacticalIsland[] = [
    {
      id: 'mid',
      label: 'MID · Enchant & Loot Chests',
      x: cx,
      y: cy,
      w: 190,
      h: 190,
      shape: spec.crossRoads ? 'rect' : 'circle',
      fill: theme.midFill,
      stroke: theme.midStroke,
      isMid: true,
      isDiamondGen: true,
    },
  ];
  const bridges: TacticalBridge[] = [];

  for (let i = 0; i < 12; i++) {
    const ang = ((i * 30 - 90) * Math.PI) / 180;
    const r = 385;
    const x = Math.round(cx + Math.cos(ang) * r);
    const y = Math.round(cy + Math.sin(ang) * r);
    islands.push({
      id: `spawn-${i + 1}`,
      label: `P${i + 1}`,
      x,
      y,
      w: 68,
      h: 68,
      shape: 'circle',
      fill: theme.fill,
      stroke: theme.stroke,
    });
    if (spec.crossRoads && i % 3 === 0) {
      bridges.push({
        x1: x,
        y1: y,
        x2: cx,
        y2: cy,
        width: 14,
        blocksEstimate: spec.midBlocks,
        dashed: false,
      });
    }
  }

  return {
    id: spec.id,
    name: spec.name,
    mode: 'skywars',
    modeLabel: 'SkyWars · 12 Players',
    teamFormat: '12 Solo Islands (FFA)',
    biome: spec.biome,
    rushBlocks: 16,
    midBlocks: spec.midBlocks,
    summary: spec.summary,
    tacticalTip: spec.tacticalTip,
    bgTop: theme.bgTop,
    bgBottom: theme.bgBottom,
    accentColor: theme.accentColor,
    islands,
    bridges,
  };
}

export const BLOXD_TACTICAL_MAPS: BloxdTacticalMap[] = [
  // ========================
  // BEDWARS: SOLOS & DUOS (12 Official Maps)
  // ========================
  buildSolosDuosMap(
    {
      id: 'bw-scary-hollow',
      name: 'Scary Hollow',
      biome: 'Spooky Hollow',
      rushBlocks: 28,
      midBlocks: 42,
      summary: 'Classic fast-rush map with tight side gaps and a haunted central hub.',
      tacticalTip: 'Buy 32 wool on first 8 iron and diagonal-rush your adjacent neighbor immediately.',
      midShape: 'circle',
    },
    {
      fill: '#23192d',
      stroke: '#a855f7',
      midFill: '#331c3d',
      midStroke: '#f97316',
      bgTop: '#0d0914',
      bgBottom: '#150d1f',
      accentColor: '#f97316',
    }
  ),
  buildSolosDuosMap(
    {
      id: 'bw-roads',
      name: 'Roads',
      biome: 'Urban Asphalt',
      rushBlocks: 24,
      midBlocks: 38,
      summary: 'Straight urban road lanes favoring direct forward rushes and fast mid steals.',
      tacticalTip: 'Watch both side road lanes—enemies can chain-rush with just 24–32 blocks.',
      midShape: 'rect',
    },
    {
      fill: '#1e2530',
      stroke: '#94a3b8',
      midFill: '#293242',
      midStroke: '#facc15',
      bgTop: '#090d14',
      bgBottom: '#111824',
      accentColor: '#facc15',
    }
  ),
  buildSolosDuosMap(
    {
      id: 'bw-bonsai',
      name: 'Bonsai',
      biome: 'Cherry Blossom',
      rushBlocks: 26,
      midBlocks: 40,
      summary: 'Compact cherry-tree islands with clean mid access and fast diamond rotations.',
      tacticalTip: 'Bridge over the bonsai canopy to drop onto enemy beds from high ground.',
      midShape: 'octagon',
    },
    {
      fill: '#2a1b27',
      stroke: '#f472b6',
      midFill: '#3b2134',
      midStroke: '#fb7185',
      bgTop: '#120a12',
      bgBottom: '#1d101b',
      accentColor: '#f472b6',
    }
  ),
  buildSolosDuosMap(
    {
      id: 'bw-nuclear',
      name: 'Nuclear',
      biome: 'Industrial Reactor',
      rushBlocks: 32,
      midBlocks: 44,
      summary: 'Reactor towers and hazard walkways where high-ground control dominates mid.',
      tacticalTip: 'Stack up onto the mid reactor rim early for knockback kills and Moonstone control.',
      midShape: 'octagon',
    },
    {
      fill: '#172822',
      stroke: '#84cc16',
      midFill: '#223828',
      midStroke: '#a3e635',
      bgTop: '#070f0c',
      bgBottom: '#0e1b14',
      accentColor: '#84cc16',
    }
  ),
  buildSolosDuosMap(
    {
      id: 'bw-pine',
      name: 'Pine',
      biome: 'Alpine Spruce',
      rushBlocks: 30,
      midBlocks: 44,
      summary: 'Forested pine islands with tall tree cover and clear diamond side islands.',
      tacticalTip: 'Use wood + wool bed shell early since trees obstruct incoming fireball sightlines.',
      midShape: 'circle',
    },
    {
      fill: '#162923',
      stroke: '#10b981',
      midFill: '#1e382f',
      midStroke: '#34d399',
      bgTop: '#07110e',
      bgBottom: '#0d1e18',
      accentColor: '#10b981',
    }
  ),
  buildSolosDuosMap(
    {
      id: 'bw-ring-lands',
      name: 'Ring Lands',
      biome: 'Floating Ring',
      rushBlocks: 22,
      midBlocks: 48,
      summary: 'Circular outer ring connects bases around a contested Moonstone core.',
      tacticalTip: 'Outer ring fights happen non-stop—clear your ring neighbor before rotating mid.',
      ringLayout: true,
      midShape: 'circle',
    },
    {
      fill: '#192b27',
      stroke: '#2dd4bf',
      midFill: '#223b38',
      midStroke: '#38bdf8',
      bgTop: '#071012',
      bgBottom: '#0d1c1e',
      accentColor: '#2dd4bf',
    }
  ),
  buildSolosDuosMap(
    {
      id: 'bw-wood-factory',
      name: 'Wood Factory',
      biome: 'Timber Mill',
      rushBlocks: 26,
      midBlocks: 40,
      summary: 'Industrial timber bases with crisp choke bridges and fast early PvP trades.',
      tacticalTip: 'Carry an axe every push—many teams reinforce with planks from the factory theme.',
      midShape: 'rect',
    },
    {
      fill: '#2e2116',
      stroke: '#d97706',
      midFill: '#3d2b1c',
      midStroke: '#f59e0b',
      bgTop: '#110b06',
      bgBottom: '#1c130b',
      accentColor: '#f59e0b',
    }
  ),
  buildSolosDuosMap(
    {
      id: 'bw-solar',
      name: 'Solar',
      biome: 'Sun Temple',
      rushBlocks: 32,
      midBlocks: 46,
      summary: 'Bright sandstone & gold islands with open sky bridges and mid temple roofs.',
      tacticalTip: 'Open gaps make bows & fireballs deadly—build 2-block side rails on main bridges.',
      midShape: 'diamond',
    },
    {
      fill: '#302514',
      stroke: '#facc15',
      midFill: '#423117',
      midStroke: '#fbbf24',
      bgTop: '#120d06',
      bgBottom: '#1d1509',
      accentColor: '#facc15',
    }
  ),
  buildSolosDuosMap(
    {
      id: 'bw-oaked',
      name: 'Oaked',
      biome: 'Oak Canopy',
      rushBlocks: 28,
      midBlocks: 42,
      summary: 'Warm oak forest bases with balanced side rushes and tree-top pearl angles.',
      tacticalTip: 'Control the nearby Diamond island first to unlock Sharpness before fighting mid.',
      midShape: 'octagon',
    },
    {
      fill: '#232818',
      stroke: '#84cc16',
      midFill: '#31371f',
      midStroke: '#eab308',
      bgTop: '#0b0e07',
      bgBottom: '#14190c',
      accentColor: '#84cc16',
    }
  ),
  buildSolosDuosMap(
    {
      id: 'bw-century',
      name: 'Century',
      biome: 'Stone Bastion',
      rushBlocks: 30,
      midBlocks: 44,
      summary: 'Symmetrical medieval stone bases offering clean 1v1 and 2v2 fundamentals.',
      tacticalTip: 'Classic double-bridge split: 1 player defends/farms Diamonds while 1 fast-rushes.',
      midShape: 'octagon',
    },
    {
      fill: '#20262e',
      stroke: '#60a5fa',
      midFill: '#2c3440',
      midStroke: '#38bdf8',
      bgTop: '#090d12',
      bgBottom: '#111720',
      accentColor: '#60a5fa',
    }
  ),
  buildSolosDuosMap(
    {
      id: 'bw-siege',
      name: 'Siege',
      biome: 'Castle Rampart',
      rushBlocks: 32,
      midBlocks: 46,
      summary: 'Fortified castle keeps where TNT & elevated bridge drops shine.',
      tacticalTip: 'Ladder or pillar over the outer wall rather than funneling through the castle gate.',
      midShape: 'rect',
    },
    {
      fill: '#25262e',
      stroke: '#94a3b8',
      midFill: '#333642',
      midStroke: '#f87171',
      bgTop: '#0a0b10',
      bgBottom: '#13151e',
      accentColor: '#f87171',
    }
  ),
  buildSolosDuosMap(
    {
      id: 'bw-shire',
      name: 'Shire',
      biome: 'Green Hills',
      rushBlocks: 28,
      midBlocks: 42,
      summary: 'Rolling grassy hills and hobbit-style bases with smooth ground sightlines.',
      tacticalTip: 'Easy-to-spot flankers—keep trap alarm ready while pushing neighbor beds.',
      midShape: 'circle',
    },
    {
      fill: '#172b1b',
      stroke: '#4ade80',
      midFill: '#1f3a24',
      midStroke: '#22c55e',
      bgTop: '#071109',
      bgBottom: '#0d1d10',
      accentColor: '#4ade80',
    }
  ),

  // ========================
  // BEDWARS: TRIOS & SQUADS (12 Official Maps)
  // ========================
  buildSquadsMap(
    {
      id: 'bw-wheat',
      name: 'Wheat',
      biome: 'Golden Farmland',
      rushBlocks: 48,
      midBlocks: 44,
      summary: 'Broad golden farmland bases ideal for fast 4-player mid splits and flank pushes.',
      tacticalTip: 'Assign 2 players mid immediately while 1 covers bed in Wool + Wood.',
      midShape: 'rect',
    },
    {
      fill: '#332814',
      stroke: '#facc15',
      midFill: '#45361a',
      midStroke: '#fde047',
      bgTop: '#120e06',
      bgBottom: '#1d160a',
      accentColor: '#facc15',
    }
  ),
  buildSquadsMap(
    {
      id: 'bw-exradia',
      name: 'Exradia',
      biome: 'Sky Archipelago',
      rushBlocks: 56,
      midBlocks: 50,
      summary: 'Expansive sky-island squad map with dedicated intermediate Moonstone islands.',
      tacticalTip: 'Control a corner Moonstone node first so your squad gets Moonstone gear early.',
      midShape: 'octagon',
      hasOuterMoonstone: true,
    },
    {
      fill: '#1a2338',
      stroke: '#818cf8',
      midFill: '#24304d',
      midStroke: '#c084fc',
      bgTop: '#080b16',
      bgBottom: '#10162b',
      accentColor: '#818cf8',
    }
  ),
  buildSquadsMap(
    {
      id: 'bw-knaul',
      name: 'Knaul',
      biome: 'Highland Crags',
      rushBlocks: 46,
      midBlocks: 42,
      summary: 'Multi-angle squad islands where diagonal cross-bridges create constant third-parties.',
      tacticalTip: 'Build an elevated bridge hub on your corner Diamond island to spot incoming squads.',
      midShape: 'circle',
      hasOuterMoonstone: true,
    },
    {
      fill: '#1c292b',
      stroke: '#22d3ee',
      midFill: '#25373a',
      midStroke: '#38bdf8',
      bgTop: '#070f11',
      bgBottom: '#0e1b1e',
      accentColor: '#22d3ee',
    }
  ),
  buildSquadsMap(
    {
      id: 'bw-wide-and-wild',
      name: 'Wide and Wild',
      biome: 'Savanna Mesa',
      rushBlocks: 58,
      midBlocks: 52,
      summary: 'Extra-wide gaps between bases rewarding coordinated Moonstone & fireball pushes.',
      tacticalTip: 'Keep extra blocks and Ender Pearls—falling into the wide void ruins slow solo pushes.',
      midShape: 'octagon',
    },
    {
      fill: '#2e2116',
      stroke: '#fb923c',
      midFill: '#3f2c1c',
      midStroke: '#f97316',
      bgTop: '#120b06',
      bgBottom: '#1c120a',
      accentColor: '#fb923c',
    }
  ),
  buildSquadsMap(
    {
      id: 'bw-wasteland',
      name: 'Wasteland (Western)',
      biome: 'Desert Canyon',
      rushBlocks: 50,
      midBlocks: 46,
      summary: 'Dusty canyon bases & Western structures with clear central Moonstone routes.',
      tacticalTip: 'Use canyon roofs at mid as bow perches to deny enemy Moonstone pickups.',
      midShape: 'rect',
    },
    {
      fill: '#301f17',
      stroke: '#ea580c',
      midFill: '#422a1e',
      midStroke: '#f59e0b',
      bgTop: '#120a07',
      bgBottom: '#1d110c',
      accentColor: '#ea580c',
    }
  ),
  buildSquadsMap(
    {
      id: 'bw-pagoda',
      name: 'Pagoda',
      biome: 'Eastern Pagoda',
      rushBlocks: 48,
      midBlocks: 44,
      summary: 'Iconic multi-tiered Pagoda center island with structured squad lanes & side nodes.',
      tacticalTip: 'Capture the Pagoda second floor early to rain arrows and drop TNT onto mid visitors.',
      midShape: 'octagon',
      hasOuterMoonstone: true,
    },
    {
      fill: '#2d191e',
      stroke: '#fb7185',
      midFill: '#3f2027',
      midStroke: '#f43f5e',
      bgTop: '#12080b',
      bgBottom: '#1e0e12',
      accentColor: '#fb7185',
    }
  ),
  buildSquadsMap(
    {
      id: 'bw-ahoy',
      name: 'Ahoy!',
      biome: 'Pirate Armada',
      rushBlocks: 50,
      midBlocks: 46,
      summary: 'Pirate ship bases facing a central harbor & floating Moonstone treasure docks.',
      tacticalTip: 'Board enemy ships via the mast/sail height rather than fighting on the narrow gangplank.',
      baseShape: 'ship',
      midShape: 'circle',
      hasOuterMoonstone: true,
    },
    {
      fill: '#281d15',
      stroke: '#f59e0b',
      midFill: '#1a2d36',
      midStroke: '#38bdf8',
      bgTop: '#071218',
      bgBottom: '#0c1c26',
      accentColor: '#38bdf8',
    }
  ),
  buildSquadsMap(
    {
      id: 'bw-colosseum',
      name: 'Colosseum',
      biome: 'Roman Arena',
      rushBlocks: 46,
      midBlocks: 42,
      summary: 'Grand circular Colosseum center built for non-stop 4v4 arena teamfights.',
      tacticalTip: 'Control the inner colosseum arches so your squad has cover from fireballs.',
      midShape: 'circle',
    },
    {
      fill: '#2e2922',
      stroke: '#e2c07d',
      midFill: '#3d362c',
      midStroke: '#facc15',
      bgTop: '#110f0c',
      bgBottom: '#1c1813',
      accentColor: '#e2c07d',
    }
  ),
  buildSquadsMap(
    {
      id: 'bw-rooftops',
      name: 'Rooftops',
      biome: 'City Skyline',
      rushBlocks: 46,
      midBlocks: 44,
      summary: 'High-altitude rooftop bases with AC/skylight cover and vertical mid skirmishes.',
      tacticalTip: 'Pearl directly onto top skylight roofs to bypass ground bed-defense chokepoints.',
      midShape: 'rect',
    },
    {
      fill: '#1e2533',
      stroke: '#60a5fa',
      midFill: '#293347',
      midStroke: '#38bdf8',
      bgTop: '#080c14',
      bgBottom: '#101726',
      accentColor: '#60a5fa',
    }
  ),
  buildSquadsMap(
    {
      id: 'bw-tavern',
      name: 'Tavern',
      biome: 'Medieval Inn',
      rushBlocks: 48,
      midBlocks: 44,
      summary: 'Timber-and-stone tavern bases surrounding a lively central courtyard.',
      tacticalTip: 'Double-layer Moonstone around the bed—the tavern porch gives attackers quick TNT drop angles.',
      midShape: 'octagon',
    },
    {
      fill: '#2b2019',
      stroke: '#d97706',
      midFill: '#3b2b20',
      midStroke: '#fbbf24',
      bgTop: '#100b08',
      bgBottom: '#1a120d',
      accentColor: '#fbbf24',
    }
  ),
  buildSquadsMap(
    {
      id: 'bw-aztec',
      name: 'Aztec',
      biome: 'Jungle Temple',
      rushBlocks: 50,
      midBlocks: 46,
      summary: 'Stepped jungle temple center with mossy stone bases and side diamond shrines.',
      tacticalTip: 'Hold the top temple step for instant sight over all 4 squad bridges.',
      midShape: 'diamond',
    },
    {
      fill: '#182b1d',
      stroke: '#22c55e',
      midFill: '#273a25',
      midStroke: '#a3e635',
      bgTop: '#071109',
      bgBottom: '#0d1d10',
      accentColor: '#22c55e',
    }
  ),
  buildSquadsMap(
    {
      id: 'bw-shard',
      name: 'Shard',
      biome: 'Crystal Peaks',
      rushBlocks: 52,
      midBlocks: 48,
      summary: 'Sharp crystal islands and luminous shards where knockback sticks shine.',
      tacticalTip: 'Narrow crystal ledges make knockback hits lethal—always hug inner spire cover.',
      midShape: 'diamond',
      hasOuterMoonstone: true,
    },
    {
      fill: '#1a2038',
      stroke: '#c084fc',
      midFill: '#28254d',
      midStroke: '#38bdf8',
      bgTop: '#080917',
      bgBottom: '#10122b',
      accentColor: '#c084fc',
    }
  ),

  // ========================
  // SKYWARS (8 Official Bloxd.io Maps)
  // ========================
  buildSkywarsMap(
    {
      id: 'sw-jungle',
      name: 'Jungle',
      biome: 'Tropical Canopy',
      midBlocks: 18,
      summary: 'The original Bloxd.io SkyWars map with lush outer spawn pods and loot mid.',
      tacticalTip: 'Loot 1 chest, bridge 14–18 blocks straight to mid, and gear up before cleaning outer islands.',
    },
    {
      fill: '#172b1c',
      stroke: '#4ade80',
      midFill: '#1e3a25',
      midStroke: '#22c55e',
      bgTop: '#061108',
      bgBottom: '#0c1f10',
      accentColor: '#4ade80',
    }
  ),
  buildSkywarsMap(
    {
      id: 'sw-cross-roads',
      name: 'Cross Roads',
      biome: 'Four-Way Hub',
      midBlocks: 16,
      crossRoads: true,
      summary: 'Pre-built crossways connect directly into the center chest platform.',
      tacticalTip: 'Expect instant PvP at 10 seconds—grab weapon + blocks from your top chest first.',
    },
    {
      fill: '#242936',
      stroke: '#f59e0b',
      midFill: '#313747',
      midStroke: '#facc15',
      bgTop: '#090c12',
      bgBottom: '#121622',
      accentColor: '#f59e0b',
    }
  ),
  buildSkywarsMap(
    {
      id: 'sw-simple-lego',
      name: 'Simple Lego',
      biome: 'Toy Bricks',
      midBlocks: 16,
      summary: 'Bright oversized brick islands with clean flat fighting surfaces.',
      tacticalTip: 'Flat top ledges make strafing and snowball/egg void-knockoffs super reliable.',
    },
    {
      fill: '#2d1c23',
      stroke: '#f43f5e',
      midFill: '#1e2c44',
      midStroke: '#38bdf8',
      bgTop: '#0c0912',
      bgBottom: '#141122',
      accentColor: '#38bdf8',
    }
  ),
  buildSkywarsMap(
    {
      id: 'sw-frozen',
      name: 'SkyWars Frozen',
      biome: 'Glacier Peaks',
      midBlocks: 18,
      summary: 'Slippery ice mid and frosted spawn pillars with vertical knockback hazards.',
      tacticalTip: 'Watch your momentum on ice blocks—place wool/stone under your feet before trading hits.',
    },
    {
      fill: '#18293b',
      stroke: '#7dd3fc',
      midFill: '#1f3952',
      midStroke: '#bae6fd',
      bgTop: '#060e18',
      bgBottom: '#0b1929',
      accentColor: '#7dd3fc',
    }
  ),
  buildSkywarsMap(
    {
      id: 'sw-mushroom',
      name: 'SkyWars Mushroom',
      biome: 'Fungal Isles',
      midBlocks: 18,
      summary: 'Giant mushroom caps floating over void gaps with quick island-hop angles.',
      tacticalTip: 'Use mushroom stems as cover from early bow shots while bridging mid.',
    },
    {
      fill: '#331c21',
      stroke: '#fb7185',
      midFill: '#45242b',
      midStroke: '#fda4af',
      bgTop: '#12080b',
      bgBottom: '#1e0e13',
      accentColor: '#fb7185',
    }
  ),
  buildSkywarsMap(
    {
      id: 'sw-castle',
      name: 'SkyWars Castle',
      biome: 'Stone Keep',
      midBlocks: 20,
      summary: 'Stone castle towers around a fortified central keep filled with high-tier loot.',
      tacticalTip: 'Breach through the side battlements rather than the main center gate trap.',
    },
    {
      fill: '#232730',
      stroke: '#94a3b8',
      midFill: '#323745',
      midStroke: '#e2e8f0',
      bgTop: '#090b10',
      bgBottom: '#12151e',
      accentColor: '#94a3b8',
    }
  ),
  buildSkywarsMap(
    {
      id: 'sw-cutthroat-cliffs',
      name: 'Cutthroat Cliffs',
      biome: 'Cliffside & Ship',
      midBlocks: 18,
      summary: 'High cliffs & docked shipside lanes create steep elevation duels.',
      tacticalTip: 'Take the cliff high ground to ambush mid looters with splash damage & pearls.',
    },
    {
      fill: '#29221c',
      stroke: '#d97706',
      midFill: '#3a2e25',
      midStroke: '#fbbf24',
      bgTop: '#0f0c09',
      bgBottom: '#19140f',
      accentColor: '#fbbf24',
    }
  ),
  buildSkywarsMap(
    {
      id: 'sw-scurvy-shore',
      name: 'Scurvy Shore',
      biome: 'Pirate Cove',
      midBlocks: 18,
      summary: 'Pirate-themed outer coves surrounding a shipwrecked mid treasure island.',
      tacticalTip: 'Rush the deck chests in mid right away for diamond armor advantage.',
    },
    {
      fill: '#2b2316',
      stroke: '#eab308',
      midFill: '#173038',
      midStroke: '#22d3ee',
      bgTop: '#071117',
      bgBottom: '#0d1d26',
      accentColor: '#22d3ee',
    }
  ),
];

export function renderBloxdTacticalMap(
  ctx: CanvasRenderingContext2D,
  map: BloxdTacticalMap,
  size: number,
  options: {
    showGrid: boolean;
    showGenerators: boolean;
    showBlockDistances: boolean;
    customBgImage?: HTMLImageElement | null;
  }
) {
  const scale = size / 1000;
  ctx.save();
  ctx.scale(scale, scale);

  // 1. Sky / Void Backdrop
  const bgGrad = ctx.createLinearGradient(0, 0, 0, 1000);
  bgGrad.addColorStop(0, map.bgTop);
  bgGrad.addColorStop(1, map.bgBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 1000, 1000);

  if (options.customBgImage && options.customBgImage.complete && options.customBgImage.naturalWidth > 0) {
    const img = options.customBgImage;
    const ratio = img.naturalWidth / img.naturalHeight;
    let dw = 1000;
    let dh = 1000;
    if (ratio > 1) dw = 1000 * ratio;
    else dh = 1000 / ratio;
    ctx.drawImage(img, (1000 - dw) / 2, (1000 - dh) / 2, dw, dh);
    ctx.fillStyle = 'rgba(7, 11, 16, 0.25)';
    ctx.fillRect(0, 0, 1000, 1000);
    ctx.restore();
    return;
  }

  // Soft radial arena aura
  const aura = ctx.createRadialGradient(500, 500, 40, 500, 500, 520);
  aura.addColorStop(0, `${map.accentColor}22`);
  aura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, 1000, 1000);

  // 2. Tactical Grid (optional)
  if (options.showGrid) {
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    for (let g = 50; g < 1000; g += 50) {
      ctx.beginPath();
      ctx.moveTo(g, 0);
      ctx.lineTo(g, 1000);
      ctx.moveTo(0, g);
      ctx.lineTo(1000, g);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(500, 0);
    ctx.lineTo(500, 1000);
    ctx.moveTo(0, 500);
    ctx.lineTo(1000, 500);
    ctx.stroke();
  }

  // 3. Built-in / Recommended Bridge Sightlines
  map.bridges.forEach((br) => {
    ctx.save();
    if (br.dashed) {
      ctx.setLineDash([8, 8]);
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.24)';
      ctx.lineWidth = br.width ?? 3;
    } else {
      ctx.strokeStyle = `${map.accentColor}55`;
      ctx.lineWidth = br.width ?? 10;
      ctx.lineCap = 'round';
    }
    ctx.beginPath();
    ctx.moveTo(br.x1, br.y1);
    ctx.lineTo(br.x2, br.y2);
    ctx.stroke();

    if (options.showBlockDistances) {
      const mx = (br.x1 + br.x2) / 2;
      const my = (br.y1 + br.y2) / 2;
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(8, 14, 18, 0.85)';
      ctx.fillRect(mx - 22, my - 10, 44, 18);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(mx - 22, my - 10, 44, 18);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${br.blocksEstimate}b`, mx, my);
    }
    ctx.restore();
  });

  // 4. Islands & Generators
  map.islands.forEach((isl) => {
    ctx.save();
    ctx.translate(isl.x, isl.y);

    // Shadow under floating island
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 8;

    const hw = isl.w / 2;
    const hh = isl.h / 2;

    const traceShape = () => {
      ctx.beginPath();
      if (isl.shape === 'circle') {
        ctx.ellipse(0, 0, hw, hh, 0, 0, Math.PI * 2);
      } else if (isl.shape === 'diamond') {
        ctx.moveTo(0, -hh);
        ctx.lineTo(hw, 0);
        ctx.lineTo(0, hh);
        ctx.lineTo(-hw, 0);
        ctx.closePath();
      } else if (isl.shape === 'octagon') {
        const c = hw * 0.42;
        ctx.moveTo(-hw + c, -hh);
        ctx.lineTo(hw - c, -hh);
        ctx.lineTo(hw, -hh + c);
        ctx.lineTo(hw, hh - c);
        ctx.lineTo(hw - c, hh);
        ctx.lineTo(-hw + c, hh);
        ctx.lineTo(-hw, hh - c);
        ctx.lineTo(-hw, -hh + c);
        ctx.closePath();
      } else if (isl.shape === 'ship') {
        ctx.moveTo(0, -hh - 10);
        ctx.lineTo(hw * 0.78, -hh * 0.3);
        ctx.lineTo(hw * 0.7, hh * 0.88);
        ctx.lineTo(-hw * 0.7, hh * 0.88);
        ctx.lineTo(-hw * 0.78, -hh * 0.3);
        ctx.closePath();
      } else {
        const r = 10;
        ctx.roundRect(-hw, -hh, isl.w, isl.h, r);
      }
    };

    traceShape();
    ctx.fillStyle = isl.fill;
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.lineWidth = isl.teamColor || isl.isMid ? 3 : 2;
    ctx.strokeStyle = isl.stroke;
    ctx.stroke();

    // Pixel-block inner rim texture
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-hw * 0.65, -hh * 0.65, isl.w * 0.65, isl.h * 0.65);

    // Team color badge dot & bed icon
    if (isl.hasBed && isl.teamColor) {
      const bx = isl.bedOffset?.dx ?? 0;
      const by = isl.bedOffset?.dy ?? 0;
      ctx.fillStyle = isl.teamColor;
      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(bx - 11, by - 7, 22, 14, 3);
      ctx.fill();
      ctx.stroke();
      // Pillow highlight
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bx - 8, by - 4, 6, 8);
    }

    // Generators inside Mid / Sub-islands
    if (options.showGenerators) {
      if (isl.isMid) {
        // Moonstone Gen Crystal
        if (isl.isMoonstoneGen) {
          ctx.fillStyle = '#c084fc';
          ctx.strokeStyle = '#f3e8ff';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(-22, 0, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        // Diamond Gen Crystal
        if (isl.isDiamondGen) {
          ctx.fillStyle = '#38bdf8';
          ctx.strokeStyle = '#e0f2fe';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(isl.isMoonstoneGen ? 22 : 0, 0, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      } else if (isl.isDiamondGen || isl.isMoonstoneGen) {
        ctx.fillStyle = isl.isMoonstoneGen ? '#c084fc' : '#38bdf8';
        ctx.beginPath();
        ctx.arc(0, 0, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Island Label
    ctx.fillStyle = isl.teamColor ? '#f8fafc' : isl.isMid ? '#e2e8f0' : '#94a3b8';
    ctx.font = isl.isMid ? '800 12px "Plus Jakarta Sans", sans-serif' : '700 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (isl.isMid) {
      ctx.fillText('MID', 0, -24);
      if (options.showGenerators) {
        ctx.font = '600 9px "JetBrains Mono", monospace';
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(isl.isMoonstoneGen ? 'Moonstone · Diamond' : 'Loot Chests', 0, 26);
      }
    } else if (isl.teamColor) {
      ctx.fillText(isl.label.replace(' Base', ''), 0, -hh - 12);
    } else if (isl.isDiamondGen || isl.isMoonstoneGen) {
      if (options.showGenerators) {
        ctx.font = '600 9px "JetBrains Mono", monospace';
        ctx.fillText(isl.isMoonstoneGen ? 'D+M' : 'DIA', 0, hh + 11);
      }
    } else {
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.fillText(isl.label, 0, 0);
    }

    ctx.restore();
  });

  // 5. Compass Rose (top-right subtle guide)
  ctx.save();
  ctx.translate(946, 54);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.fillStyle = 'rgba(8, 14, 18, 0.72)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#10b981';
  ctx.font = '800 11px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', 0, -10);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 9px "JetBrains Mono", monospace';
  ctx.fillText('S', 0, 11);
  ctx.fillText('W', -11, 0);
  ctx.fillText('E', 11, 0);
  ctx.restore();

  ctx.restore();
}
