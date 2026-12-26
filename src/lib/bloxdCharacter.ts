export type BloxdHairStyle = 'spiky' | 'swoosh' | 'hood' | 'crown-fade' | 'buzz';
export type BloxdEyeStyle = 'hero' | 'neon-visor' | 'anime' | 'determined' | 'wink' | 'cyber-glow';
export type BloxdMouthStyle = 'smirk' | 'smile' | 'hype' | 'serious' | 'angry' | 'o-shock';
export type BloxdHatType =
  | 'none'
  | 'emerald-crown'
  | 'neon-headphones'
  | 'dragon-horns'
  | 'wizard-hat'
  | 'cap';
export type BloxdBackGear = 'none' | 'emerald-cape' | 'void-wings' | 'back-sword' | 'jetpack';
export type BloxdHeldItem = 'none' | 'diamond-sword' | 'emerald-pickaxe' | 'void-orb' | 'golden-apple';
export type BloxdPose =
  | 'idle'
  | 'walk'
  | 'sprint'
  | 'wave'
  | 'sword-slash'
  | 'victory'
  | 'dab';

export interface BloxdOfficialAttachPart {
  bone: string;
  boneName?: string;
  modelName?: string;
  category?: string;
  cosmeticId?: string;
  textureName?: string;
  textureUrl: string;
  tint?: number[];
  fallbackColor?: string;
  parts: Array<{
    positions: number[];
    uvs: number[];
    indices: number[];
  }>;
}

export interface OfficialBloxdLookResponse {
  name: string;
  profileUrl: string;
  cosmetics: Record<string, string>;
  cosmeticLabels?: Record<string, string>;
  ranks: string[];
  tiles: number[];
  tileSize: number;
  columns: number;
  atlasUrl: string;
  attachHint?: {
    hatColor?: string;
    backType?: string;
  };
  attachParts?: BloxdOfficialAttachPart[];
}

export interface BloxdCosmeticItem {
  id: string;
  label: string;
  a?: number;
  hasMesh?: boolean;
  tintHex?: string;
  preset?: Record<string, string>;
}

export interface BloxdCosmeticsCatalogResponse {
  tileSize: number;
  columns: number;
  atlasUrl: string;
  layers: string[];
  defaults: Record<string, string>;
  categories: string[];
  total: number;
  items: Record<string, BloxdCosmeticItem[]>;
}

export interface BloxdCosmeticsResolveResponse {
  cosmetics: Record<string, string>;
  labels: Record<string, string>;
  tiles: number[];
  tileSize: number;
  columns: number;
  atlasUrl: string;
  attachHint?: {
    hatColor?: string;
    backType?: string;
  };
  attachParts?: BloxdOfficialAttachPart[];
}

export interface BloxdCharacterConfig {
  playerName: string;
  presetId: string;
  skinTone: string;
  hairStyle: BloxdHairStyle;
  hairColor: string;
  eyeStyle: BloxdEyeStyle;
  eyeColor: string;
  mouthStyle: BloxdMouthStyle;
  shirtColor: string;
  accentColor: string;
  pantsColor: string;
  shoeColor: string;
  hat: BloxdHatType;
  backGear: BloxdBackGear;
  heldItem: BloxdHeldItem;
  customSkinDataUrl?: string;
  useOfficialSkin?: boolean;
  officialProfileUrl?: string;
  officialRanks?: string[];
  officialCosmetics?: Record<string, string>;
  officialAttachParts?: BloxdOfficialAttachPart[];
}

let cachedAtlasPromise: Promise<HTMLImageElement> | null = null;
const cachedAttachCanvasMap = new Map<string, Promise<HTMLCanvasElement>>();

function fract(x: number): number {
  return x - Math.floor(x);
}

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const p = b < g ? [g, b, 0, -1 / 3] : [b, g, -1, 2 / 3];
  const q = p[0] < r ? [r, p[1], p[2], p[0]] : [p[0], p[1], p[3], r];
  const d = q[0] - Math.min(q[3], q[1]);
  const e = 1e-10;
  return [Math.abs(q[2] + (q[3] - q[1]) / (6 * d + e)), d / (q[0] + e), q[0]];
}

function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const ch = (offset: number) => {
    const k = Math.abs(fract(h + offset) * 6 - 3);
    const t = Math.min(Math.max(k - 1, 0), 1);
    return v * (1 + (t - 1) * s);
  };
  return [ch(1), ch(2 / 3), ch(1 / 3)];
}

function shiftHueToward(h: number, target: number, amt: number): number {
  let d = target - h;
  d -= Math.floor(d + 0.5);
  const w = Math.sin(Math.PI * Math.abs(d) * 2);
  return fract(h + d * amt * w);
}

function recolorAttachableData(data: Uint8ClampedArray, tint: number[]): void {
  const [h, s, v] = rgbToHsv(
    (tint[0] ?? 255) / 255,
    (tint[1] ?? 255) / 255,
    (tint[2] ?? 255) / 255
  );
  for (let i = 0; i < data.length; i += 4) {
    const lum = Math.max(data[i], data[i + 1], data[i + 2]) / 255;
    if (lum <= 0.01 || lum >= 0.99) continue;
    const delta = lum - 0.5;
    const absD = Math.abs(delta);
    const dir = delta > 0 ? -1 : 1;
    const [nr, ng, nb] = hsvToRgb(
      shiftHueToward(h, delta > 0 ? 0.125 : 0.625, absD * 0.5),
      s + dir * 0.5 * absD,
      v - dir * 0.5 * absD
    );
    data[i] = Math.round(Math.min(Math.max(nr, 0), 1) * 255);
    data[i + 1] = Math.round(Math.min(Math.max(ng, 0), 1) * 255);
    data[i + 2] = Math.round(Math.min(Math.max(nb, 0), 1) * 255);
  }
}

export function loadRecoloredAttachableCanvas(
  textureUrl: string,
  tint?: number[]
): Promise<HTMLCanvasElement> {
  const key = tint && tint.length >= 3 ? `${textureUrl}|${tint.slice(0, 3).join(',')}` : textureUrl;
  const existing = cachedAttachCanvasMap.get(key);
  if (existing) return existing;

  const p = new Promise<HTMLCanvasElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth || 64;
      c.height = img.naturalHeight || 64;
      const ctx = c.getContext('2d', { willReadFrequently: Boolean(tint && tint.length >= 3) });
      if (!ctx) {
        resolve(c);
        return;
      }
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 0, 0);
      if (tint && tint.length >= 3) {
        const imgData = ctx.getImageData(0, 0, c.width, c.height);
        recolorAttachableData(imgData.data, tint);
        ctx.putImageData(imgData, 0, 0);
      }
      resolve(c);
    };
    img.onerror = () => {
      cachedAttachCanvasMap.delete(key);
      reject(new Error(`Failed to load attachable texture: ${textureUrl}`));
    };
    img.src = textureUrl;
  });

  if (cachedAttachCanvasMap.size >= 40) {
    const oldestKey = cachedAttachCanvasMap.keys().next().value;
    if (oldestKey !== undefined) cachedAttachCanvasMap.delete(oldestKey);
  }
  cachedAttachCanvasMap.set(key, p);
  return p;
}

function loadAtlasImage(url: string): Promise<HTMLImageElement> {
  if (cachedAtlasPromise) return cachedAtlasPromise;
  cachedAtlasPromise = new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => {
      cachedAtlasPromise = null;
      reject(new Error('Could not load Bloxd skin atlas texture.'));
    };
    img.src = url;
  });
  return cachedAtlasPromise;
}

function samplePixelHex(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  fallback: string
): string {
  try {
    const data = ctx.getImageData(x, y, 1, 1).data;
    if (data[3] < 32) return fallback;
    return `#${[data[0], data[1], data[2]].map((n) => n.toString(16).padStart(2, '0')).join('')}`;
  } catch {
    return fallback;
  }
}

export async function composeOfficialBloxdSkin(
  tiles: number[],
  tileSize = 64,
  columns = 32,
  atlasUrl = '/assets/bloxd-player-atlas.png'
): Promise<{
  dataUrl: string;
  skinTone: string;
  hairColor: string;
  eyeColor: string;
  shirtColor: string;
  pantsColor: string;
  shoeColor: string;
  accentColor: string;
}> {
  const atlas = await loadAtlasImage(atlasUrl);
  const canvas = document.createElement('canvas');
  canvas.width = tileSize;
  canvas.height = tileSize;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, tileSize, tileSize);

  for (const tileIdx of tiles) {
    if (!Number.isInteger(tileIdx) || tileIdx < 0) continue;
    const sx = (tileIdx % columns) * tileSize;
    const sy = Math.floor(tileIdx / columns) * tileSize;
    ctx.drawImage(atlas, sx, sy, tileSize, tileSize, 0, 0, tileSize, tileSize);
  }

  const skinTone = samplePixelHex(ctx, 13, 13, '#f1c29b');
  const hairColor = samplePixelHex(ctx, 13, 3, '#1e293b');
  const eyeColor = samplePixelHex(ctx, 11, 13, '#10b981');
  const shirtColor = samplePixelHex(ctx, 9, 27, '#0f172a');
  const accentColor = samplePixelHex(ctx, 9, 23, '#10b981');
  const pantsColor = samplePixelHex(ctx, 6, 44, '#1e293b');
  const shoeColor = samplePixelHex(ctx, 6, 59, '#334155');

  return {
    dataUrl: canvas.toDataURL('image/png'),
    skinTone,
    hairColor,
    eyeColor,
    shirtColor,
    pantsColor,
    shoeColor,
    accentColor,
  };
}

export function mapBloxdRanksToNametagRank(
  ranks: string[]
): 'none' | 'youtuber' | 'super' | 'creator' | 'developer' | 'owner' | 'vip' | 'mvp' {
  const lower = ranks.map((r) => r.toLowerCase());
  if (lower.some((r) => r.includes('owner'))) return 'owner';
  if (lower.some((r) => r.includes('dev'))) return 'developer';
  if (lower.some((r) => r.includes('admin'))) return 'owner';
  if (lower.some((r) => r.includes('youtube') || r === 'yt')) return 'youtuber';
  if (lower.some((r) => r.includes('super'))) return 'super';
  if (lower.some((r) => r.includes('creator'))) return 'creator';
  if (lower.some((r) => r.includes('mvp'))) return 'mvp';
  if (lower.some((r) => r.includes('vip'))) return 'vip';
  return 'none';
}

export interface BloxdOutfitPreset {
  id: string;
  name: string;
  tagline: string;
  config: Omit<BloxdCharacterConfig, 'playerName' | 'presetId' | 'customSkinDataUrl'>;
}

export const BLOXD_OUTFIT_PRESETS: BloxdOutfitPreset[] = [
  {
    id: 'zayro-emerald',
    name: 'Zayro Sovereign',
    tagline: 'Emerald hoodie, cyber visor & sword',
    config: {
      skinTone: '#f1c29b',
      hairStyle: 'spiky',
      hairColor: '#161b26',
      eyeStyle: 'cyber-glow',
      eyeColor: '#10b981',
      mouthStyle: 'smirk',
      shirtColor: '#0f172a',
      accentColor: '#10b981',
      pantsColor: '#1e293b',
      shoeColor: '#059669',
      hat: 'neon-headphones',
      backGear: 'emerald-cape',
      heldItem: 'diamond-sword',
    },
  },
  {
    id: 'cyber-creeper',
    name: 'Cyber Neon',
    tagline: 'Electric cyan street armor',
    config: {
      skinTone: '#f4cbb0',
      hairStyle: 'swoosh',
      hairColor: '#0f172a',
      eyeStyle: 'neon-visor',
      eyeColor: '#22d3ee',
      mouthStyle: 'hype',
      shirtColor: '#111827',
      accentColor: '#06b6d4',
      pantsColor: '#0f172a',
      shoeColor: '#38bdf8',
      hat: 'neon-headphones',
      backGear: 'jetpack',
      heldItem: 'emerald-pickaxe',
    },
  },
  {
    id: 'void-assassin',
    name: 'Void Ender',
    tagline: 'Obsidian cloak & dragon wings',
    config: {
      skinTone: '#d9b5a0',
      hairStyle: 'hood',
      hairColor: '#311042',
      eyeStyle: 'cyber-glow',
      eyeColor: '#c084fc',
      mouthStyle: 'serious',
      shirtColor: '#1e1035',
      accentColor: '#a855f7',
      pantsColor: '#140b24',
      shoeColor: '#7e22ce',
      hat: 'dragon-horns',
      backGear: 'void-wings',
      heldItem: 'void-orb',
    },
  },
  {
    id: 'skywars-royale',
    name: 'Skywars Champion',
    tagline: 'Golden crown & royal cape',
    config: {
      skinTone: '#f5cfa8',
      hairStyle: 'crown-fade',
      hairColor: '#451a03',
      eyeStyle: 'determined',
      eyeColor: '#3b82f6',
      mouthStyle: 'smile',
      shirtColor: '#1d4ed8',
      accentColor: '#f59e0b',
      pantsColor: '#1e3a8a',
      shoeColor: '#d97706',
      hat: 'emerald-crown',
      backGear: 'back-sword',
      heldItem: 'golden-apple',
    },
  },
  {
    id: 'crimson-nether',
    name: 'Nether Blaze',
    tagline: 'Crimson warrior with horned helm',
    config: {
      skinTone: '#eab994',
      hairStyle: 'spiky',
      hairColor: '#450a0a',
      eyeStyle: 'determined',
      eyeColor: '#f97316',
      mouthStyle: 'angry',
      shirtColor: '#7f1d1d',
      accentColor: '#fb923c',
      pantsColor: '#292524',
      shoeColor: '#ea580c',
      hat: 'dragon-horns',
      backGear: 'back-sword',
      heldItem: 'diamond-sword',
    },
  },
  {
    id: 'cherry-builder',
    name: 'Cherry Architect',
    tagline: 'Sakura pastel hoodie & wizard hat',
    config: {
      skinTone: '#fde0cc',
      hairStyle: 'swoosh',
      hairColor: '#db2777',
      eyeStyle: 'anime',
      eyeColor: '#ec4899',
      mouthStyle: 'smile',
      shirtColor: '#fdf2f8',
      accentColor: '#f472b6',
      pantsColor: '#334155',
      shoeColor: '#ec4899',
      hat: 'wizard-hat',
      backGear: 'void-wings',
      heldItem: 'void-orb',
    },
  },
];

const SKIN_TONES = ['#fde0cc', '#f4cbb0', '#eab994', '#d49a6a', '#a96c45', '#6e4228'];
const HAIR_COLORS = ['#161b26', '#451a03', '#b45309', '#f8fafc', '#0ea5e9', '#ec4899', '#7c3aed', '#10b981'];
const ACCENT_COLORS = ['#10b981', '#06b6d4', '#a855f7', '#f59e0b', '#f43f5e', '#3b82f6', '#84cc16'];
const SHIRT_COLORS = ['#0f172a', '#1e293b', '#1e1b4b', '#3b0764', '#450a0a', '#064e3b', '#172554', '#f8fafc'];

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createCharacterFromPlayerName(name: string): BloxdCharacterConfig {
  const clean = name.trim() || 'ZayroPlayer';
  const lower = clean.toLowerCase();
  if (lower.includes('zayro')) {
    return {
      playerName: clean,
      presetId: BLOXD_OUTFIT_PRESETS[0].id,
      ...BLOXD_OUTFIT_PRESETS[0].config,
    };
  }

  const h = hashString(lower);
  const preset = BLOXD_OUTFIT_PRESETS[h % BLOXD_OUTFIT_PRESETS.length];
  const hairStyles: BloxdHairStyle[] = ['spiky', 'swoosh', 'hood', 'crown-fade', 'buzz'];
  const eyeStyles: BloxdEyeStyle[] = ['hero', 'neon-visor', 'anime', 'determined', 'wink', 'cyber-glow'];
  const mouthStyles: BloxdMouthStyle[] = ['smirk', 'smile', 'hype', 'serious'];
  const hats: BloxdHatType[] = ['none', 'emerald-crown', 'neon-headphones', 'dragon-horns', 'wizard-hat', 'cap'];
  const gears: BloxdBackGear[] = ['none', 'emerald-cape', 'void-wings', 'back-sword', 'jetpack'];
  const items: BloxdHeldItem[] = ['diamond-sword', 'emerald-pickaxe', 'void-orb', 'golden-apple', 'none'];

  return {
    playerName: clean,
    presetId: preset.id,
    skinTone: SKIN_TONES[(h >>> 2) % SKIN_TONES.length],
    hairStyle: hairStyles[(h >>> 5) % hairStyles.length],
    hairColor: HAIR_COLORS[(h >>> 8) % HAIR_COLORS.length],
    eyeStyle: eyeStyles[(h >>> 11) % eyeStyles.length],
    eyeColor: ACCENT_COLORS[(h >>> 14) % ACCENT_COLORS.length],
    mouthStyle: mouthStyles[(h >>> 17) % mouthStyles.length],
    shirtColor: SHIRT_COLORS[(h >>> 20) % SHIRT_COLORS.length],
    accentColor: ACCENT_COLORS[(h >>> 23) % ACCENT_COLORS.length],
    pantsColor: preset.config.pantsColor,
    shoeColor: ACCENT_COLORS[(h >>> 23) % ACCENT_COLORS.length],
    hat: hats[(h >>> 26) % hats.length],
    backGear: gears[(h >>> 28) % gears.length],
    heldItem: items[(h >>> 30) % items.length],
  };
}

/**
 * Generates crisp pixel-art canvas textures for each part of the Bloxd 3D character.
 */
export function buildPartPixelTextures(config: BloxdCharacterConfig): {
  face: HTMLCanvasElement;
  headSide: HTMLCanvasElement;
  torsoFront: HTMLCanvasElement;
  torsoBack: HTMLCanvasElement;
  limb: HTMLCanvasElement;
  cape: HTMLCanvasElement;
} {
  const mk = (w: number, h: number) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return { c, ctx: c.getContext('2d')! };
  };

  // 1. Face (16x16 blocky pixels scaled cleanly)
  const { c: face, ctx: fCtx } = mk(64, 64);
  fCtx.fillStyle = config.skinTone;
  fCtx.fillRect(0, 0, 64, 64);

  // Subtle cheek/pixel noise
  fCtx.fillStyle = 'rgba(0,0,0,0.06)';
  fCtx.fillRect(0, 56, 64, 8);
  fCtx.fillRect(0, 0, 8, 64);
  fCtx.fillRect(56, 0, 8, 64);

  // Hair bangs on forehead
  fCtx.fillStyle = config.hairColor;
  if (config.hairStyle === 'spiky') {
    fCtx.fillRect(0, 0, 64, 14);
    fCtx.fillRect(0, 14, 10, 14);
    fCtx.fillRect(54, 14, 10, 14);
    fCtx.fillRect(14, 14, 10, 8);
    fCtx.fillRect(36, 14, 12, 10);
  } else if (config.hairStyle === 'swoosh') {
    fCtx.fillRect(0, 0, 64, 14);
    fCtx.fillRect(0, 14, 24, 10);
    fCtx.fillRect(0, 24, 12, 8);
    fCtx.fillRect(52, 14, 12, 12);
  } else if (config.hairStyle === 'hood') {
    fCtx.fillStyle = config.shirtColor;
    fCtx.fillRect(0, 0, 64, 12);
    fCtx.fillRect(0, 0, 8, 64);
    fCtx.fillRect(56, 0, 8, 64);
    fCtx.fillStyle = config.accentColor;
    fCtx.fillRect(8, 8, 48, 4);
  } else if (config.hairStyle === 'crown-fade') {
    fCtx.fillRect(0, 0, 64, 16);
    fCtx.fillRect(4, 16, 8, 8);
    fCtx.fillRect(52, 16, 8, 8);
  } else {
    fCtx.fillRect(0, 0, 64, 10);
  }

  // Eyes
  if (config.eyeStyle === 'neon-visor') {
    fCtx.fillStyle = '#090d16';
    fCtx.fillRect(6, 24, 52, 14);
    fCtx.fillStyle = config.eyeColor;
    fCtx.fillRect(10, 28, 44, 6);
    fCtx.fillStyle = '#ffffff';
    fCtx.fillRect(14, 29, 10, 2);
  } else if (config.eyeStyle === 'wink') {
    // Left eye normal, right eye winking
    fCtx.fillStyle = '#ffffff';
    fCtx.fillRect(10, 26, 14, 10);
    fCtx.fillStyle = config.eyeColor;
    fCtx.fillRect(15, 26, 9, 10);
    fCtx.fillStyle = '#0f172a';
    fCtx.fillRect(18, 29, 4, 5);
    // Wink line
    fCtx.fillStyle = '#1e293b';
    fCtx.fillRect(40, 31, 14, 4);
  } else if (config.eyeStyle === 'anime') {
    fCtx.fillStyle = '#ffffff';
    fCtx.fillRect(10, 24, 14, 14);
    fCtx.fillRect(40, 24, 14, 14);
    fCtx.fillStyle = config.eyeColor;
    fCtx.fillRect(13, 26, 10, 12);
    fCtx.fillRect(41, 26, 10, 12);
    fCtx.fillStyle = '#ffffff';
    fCtx.fillRect(14, 27, 4, 4);
    fCtx.fillRect(42, 27, 4, 4);
  } else if (config.eyeStyle === 'cyber-glow') {
    fCtx.fillStyle = '#090d16';
    fCtx.fillRect(10, 26, 14, 10);
    fCtx.fillRect(40, 26, 14, 10);
    fCtx.fillStyle = config.eyeColor;
    fCtx.fillRect(12, 28, 10, 6);
    fCtx.fillRect(42, 28, 10, 6);
    fCtx.fillStyle = '#ffffff';
    fCtx.fillRect(14, 29, 4, 3);
    fCtx.fillRect(44, 29, 4, 3);
  } else {
    // hero / determined
    fCtx.fillStyle = '#ffffff';
    fCtx.fillRect(10, 26, 14, 10);
    fCtx.fillRect(40, 26, 14, 10);
    fCtx.fillStyle = config.eyeColor;
    fCtx.fillRect(15, 26, 9, 10);
    fCtx.fillRect(40, 26, 9, 10);
    fCtx.fillStyle = '#0f172a';
    fCtx.fillRect(17, 29, 4, 5);
    fCtx.fillRect(42, 29, 4, 5);
    if (config.eyeStyle === 'determined') {
      fCtx.fillStyle = config.hairColor;
      fCtx.fillRect(10, 22, 16, 4);
      fCtx.fillRect(38, 22, 16, 4);
    }
  }

  // Mouth
  if (config.mouthStyle === 'smile' || config.mouthStyle === 'hype') {
    fCtx.fillStyle = '#7c2d12';
    fCtx.fillRect(22, 46, 20, config.mouthStyle === 'hype' ? 10 : 6);
    fCtx.fillStyle = '#ffffff';
    fCtx.fillRect(24, 46, 16, 3);
  } else if (config.mouthStyle === 'smirk') {
    fCtx.fillStyle = '#5c2b1c';
    fCtx.fillRect(24, 48, 14, 4);
    fCtx.fillRect(36, 45, 6, 4);
  } else if (config.mouthStyle === 'angry') {
    fCtx.fillStyle = '#5c2b1c';
    fCtx.fillRect(22, 49, 20, 4);
    fCtx.fillRect(22, 47, 5, 3);
    fCtx.fillRect(37, 47, 5, 3);
  } else if (config.mouthStyle === 'o-shock') {
    fCtx.fillStyle = '#3b150e';
    fCtx.fillRect(26, 44, 12, 12);
  } else {
    fCtx.fillStyle = '#5c2b1c';
    fCtx.fillRect(24, 48, 16, 4);
  }

  // 2. Head Side/Back (hair + skin ear accent)
  const { c: headSide, ctx: hsCtx } = mk(64, 64);
  hsCtx.fillStyle = config.hairColor;
  hsCtx.fillRect(0, 0, 64, 44);
  hsCtx.fillStyle = config.skinTone;
  hsCtx.fillRect(0, 44, 64, 20);
  hsCtx.fillStyle = 'rgba(0,0,0,0.12)';
  hsCtx.fillRect(0, 0, 64, 8);

  // 3. Torso Front (Hoodie / Armor with Glowing Core Crest)
  const { c: torsoFront, ctx: tfCtx } = mk(64, 96);
  tfCtx.fillStyle = config.shirtColor;
  tfCtx.fillRect(0, 0, 64, 96);
  // Collar V / Neck skin
  tfCtx.fillStyle = config.skinTone;
  tfCtx.fillRect(20, 0, 24, 10);
  // Hoodie strings / Chest trim
  tfCtx.fillStyle = config.accentColor;
  tfCtx.fillRect(20, 12, 4, 26);
  tfCtx.fillRect(40, 12, 4, 26);
  // Glowing emblem in center
  tfCtx.fillRect(24, 28, 16, 16);
  tfCtx.fillStyle = '#ffffff';
  tfCtx.fillRect(29, 33, 6, 6);
  // Bottom trim & pocket
  tfCtx.fillStyle = 'rgba(0,0,0,0.28)';
  tfCtx.fillRect(10, 60, 44, 22);
  tfCtx.fillStyle = config.accentColor;
  tfCtx.fillRect(0, 86, 64, 10);

  // 4. Torso Back
  const { c: torsoBack, ctx: tbCtx } = mk(64, 96);
  tbCtx.fillStyle = config.shirtColor;
  tbCtx.fillRect(0, 0, 64, 96);
  tbCtx.fillStyle = config.accentColor;
  tbCtx.fillRect(16, 18, 32, 8);
  tbCtx.fillRect(26, 26, 12, 26);
  tbCtx.fillRect(0, 86, 64, 10);

  // 5. Limb (Sleeve + Hand / Pants + Shoe)
  const { c: limb, ctx: lCtx } = mk(32, 96);
  lCtx.fillStyle = config.shirtColor;
  lCtx.fillRect(0, 0, 32, 62);
  lCtx.fillStyle = config.accentColor;
  lCtx.fillRect(0, 54, 32, 8);
  lCtx.fillStyle = config.skinTone;
  lCtx.fillRect(0, 62, 32, 34);

  // 6. Cape
  const { c: cape, ctx: cCtx } = mk(64, 96);
  cCtx.fillStyle = config.shirtColor;
  cCtx.fillRect(0, 0, 64, 96);
  cCtx.strokeStyle = config.accentColor;
  cCtx.lineWidth = 6;
  cCtx.strokeRect(3, 3, 58, 90);
  cCtx.fillStyle = config.accentColor;
  cCtx.fillRect(24, 20, 16, 16);
  cCtx.fillRect(20, 40, 24, 10);
  cCtx.fillRect(28, 54, 8, 22);

  return { face, headSide, torsoFront, torsoBack, limb, cape };
}

/**
 * Generates a standard 64x64 Minecraft/Bloxd skin sheet PNG for download.
 */
export function buildDownloadable64SkinSheet(config: BloxdCharacterConfig): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const parts = buildPartPixelTextures(config);

  // Head 8x8 regions
  ctx.drawImage(parts.face, 8, 8, 8, 8);
  ctx.drawImage(parts.headSide, 0, 8, 8, 8);
  ctx.drawImage(parts.headSide, 16, 8, 8, 8);
  ctx.drawImage(parts.headSide, 24, 8, 8, 8);
  ctx.fillStyle = config.hairColor;
  ctx.fillRect(8, 0, 8, 8);
  ctx.fillStyle = config.skinTone;
  ctx.fillRect(16, 0, 8, 8);

  // Torso (front 20,20 8x12, back 32,20 8x12)
  ctx.drawImage(parts.torsoFront, 20, 20, 8, 12);
  ctx.drawImage(parts.torsoBack, 32, 20, 8, 12);
  ctx.fillStyle = config.shirtColor;
  ctx.fillRect(16, 20, 4, 12);
  ctx.fillRect(28, 20, 4, 12);

  // Arms
  ctx.drawImage(parts.limb, 44, 20, 4, 12);
  ctx.drawImage(parts.limb, 36, 52, 4, 12);

  // Legs
  ctx.fillStyle = config.pantsColor;
  ctx.fillRect(4, 20, 4, 10);
  ctx.fillRect(20, 52, 4, 10);
  ctx.fillStyle = config.shoeColor;
  ctx.fillRect(4, 30, 4, 2);
  ctx.fillRect(20, 62, 4, 2);

  return c;
}

export type PfpTemplateId =
  | 'cyber-glitch'
  | 'emerald-sovereign'
  | 'nether-vortex'
  | 'anime-manga'
  | 'pixel-card'
  | 'vapor-sunset'
  | 'void-eclipse'
  | 'frost-hex'
  | 'golden-crest'
  | 'graffiti-pop';

export interface PfpTemplateInfo {
  id: PfpTemplateId;
  name: string;
  tag: string;
  primary: string;
  secondary: string;
}

export const UNIQUE_PFP_TEMPLATES: PfpTemplateInfo[] = [
  { id: 'cyber-glitch', name: 'Cyber Glitch Shatter', tag: 'Unique · Neon', primary: '#06b6d4', secondary: '#ec4899' },
  { id: 'emerald-sovereign', name: 'Emerald Sovereign', tag: 'Unique · Zayro', primary: '#10b981', secondary: '#34d399' },
  { id: 'nether-vortex', name: 'Nether Portal Vortex', tag: 'Unique · Void', primary: '#a855f7', secondary: '#f97316' },
  { id: 'anime-manga', name: 'Anime Speed Manga', tag: 'Unique · Comic', primary: '#facc15', secondary: '#ef4444' },
  { id: 'pixel-card', name: 'Holographic Trading Card', tag: 'Unique · Card', primary: '#38bdf8', secondary: '#a855f7' },
  { id: 'vapor-sunset', name: 'Vaporwave Grid', tag: 'Unique · Retro', primary: '#f43f5e', secondary: '#f59e0b' },
  { id: 'void-eclipse', name: 'Void Eclipse Halo', tag: 'Unique · Dark', primary: '#8b5cf6', secondary: '#e2e8f0' },
  { id: 'frost-hex', name: 'Frost Crystal Hex', tag: 'Unique · Ice', primary: '#67e8f9', secondary: '#0284c7' },
  { id: 'golden-crest', name: 'Golden Crown Crest', tag: 'Unique · VIP', primary: '#fbbf24', secondary: '#b45309' },
  { id: 'graffiti-pop', name: 'Graffiti Street Pop', tag: 'Unique · Arcade', primary: '#84cc16', secondary: '#22d3ee' },
];

export type StickerMoodId =
  | 'gg-ez'
  | 'omg-shock'
  | 'rage-fire'
  | 'crying-rip'
  | 'lmao-laugh'
  | 'pvp-1v1'
  | 'clutch-king'
  | 'love-uwu'
  | 'sleepy-afk'
  | 'sub-now'
  | 'sus-hmm'
  | 'rich-drip';

export interface StickerTemplateInfo {
  id: StickerMoodId;
  label: string;
  defaultCaption: string;
  badgeColor: string;
  accentColor: string;
  pose: BloxdPose;
  overrideEye?: BloxdEyeStyle;
  overrideMouth?: BloxdMouthStyle;
}

export const UNIQUE_STICKER_DESIGNS: StickerTemplateInfo[] = [
  { id: 'gg-ez', label: 'GG EZ', defaultCaption: 'GG EZ!', badgeColor: '#10b981', accentColor: '#fbbf24', pose: 'victory', overrideMouth: 'hype' },
  { id: 'omg-shock', label: 'OMG?!', defaultCaption: 'WAIT WHAT?!', badgeColor: '#38bdf8', accentColor: '#facc15', pose: 'wave', overrideEye: 'anime', overrideMouth: 'o-shock' },
  { id: 'rage-fire', label: 'RAGE', defaultCaption: 'BROOO!!', badgeColor: '#ef4444', accentColor: '#fb923c', pose: 'sprint', overrideEye: 'determined', overrideMouth: 'angry' },
  { id: 'crying-rip', label: 'RIP / CRY', defaultCaption: 'NOOOO', badgeColor: '#3b82f6', accentColor: '#93c5fd', pose: 'idle', overrideEye: 'anime', overrideMouth: 'o-shock' },
  { id: 'lmao-laugh', label: 'LMAO', defaultCaption: 'HAHAHA', badgeColor: '#f59e0b', accentColor: '#fde047', pose: 'dab', overrideEye: 'wink', overrideMouth: 'hype' },
  { id: 'pvp-1v1', label: '1v1 ME', defaultCaption: '1v1 ME!', badgeColor: '#f43f5e', accentColor: '#22d3ee', pose: 'sword-slash', overrideEye: 'determined', overrideMouth: 'smirk' },
  { id: 'clutch-king', label: 'CLUTCH', defaultCaption: 'CLUTCH!', badgeColor: '#a855f7', accentColor: '#34d399', pose: 'victory', overrideEye: 'cyber-glow', overrideMouth: 'smirk' },
  { id: 'love-uwu', label: 'HEART <3', defaultCaption: 'GG <3', badgeColor: '#ec4899', accentColor: '#f9a8d4', pose: 'wave', overrideEye: 'anime', overrideMouth: 'smile' },
  { id: 'sleepy-afk', label: 'AFK / ZZZ', defaultCaption: 'AFK Zzz', badgeColor: '#6366f1', accentColor: '#a5b4fc', pose: 'idle', overrideEye: 'wink', overrideMouth: 'o-shock' },
  { id: 'sub-now', label: 'SUBSCRIBE', defaultCaption: 'SUB NOW!', badgeColor: '#dc2626', accentColor: '#ffffff', pose: 'victory', overrideMouth: 'hype' },
  { id: 'sus-hmm', label: 'SUS...', defaultCaption: 'SUS...', badgeColor: '#14b8a6', accentColor: '#fde047', pose: 'idle', overrideEye: 'neon-visor', overrideMouth: 'serious' },
  { id: 'rich-drip', label: 'DRIP', defaultCaption: 'SHEESH', badgeColor: '#eab308', accentColor: '#38bdf8', pose: 'dab', overrideEye: 'neon-visor', overrideMouth: 'smirk' },
];
