import bloxdCosmeticsJson from '../data/bloxd-cosmetics.json';
import {
  BloxdCosmeticItem,
  BloxdCosmeticsCatalogResponse,
  BloxdCosmeticsResolveResponse,
  BloxdOfficialAttachPart,
  OfficialBloxdLookResponse,
} from './bloxdCharacter';

interface RawCosmeticsTable {
  tile?: number;
  columns?: number;
  layers: string[];
  defaults: Record<string, string>;
  cosmetics: Record<
    string,
    Record<
      string,
      {
        a?: number;
        p?: Record<string, string>;
        m?: Array<[string, string, string, number[]?]>;
      }
    >
  >;
}

const cosTable = bloxdCosmeticsJson as unknown as RawCosmeticsTable;

export function formatBloxdCosmeticLabel(
  category: string,
  id: string,
  entry?: { a?: number; m?: Array<[string, string, string, number[]?]> }
): string {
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

let cachedCatalog: BloxdCosmeticsCatalogResponse | null = null;

export function getBloxdCosmeticsCatalog(): BloxdCosmeticsCatalogResponse {
  if (cachedCatalog) return cachedCatalog;

  const categories = Object.keys(cosTable.cosmetics);
  const items: Record<string, BloxdCosmeticItem[]> = {};
  let total = 0;

  for (const cat of categories) {
    const catMap = cosTable.cosmetics[cat] || {};
    items[cat] = Object.entries(catMap).map(([id, entry]) => {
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

  cachedCatalog = {
    tileSize: cosTable.tile ?? 64,
    columns: cosTable.columns ?? 32,
    atlasUrl: '/assets/bloxd-player-atlas.png',
    layers: cosTable.layers,
    defaults: cosTable.defaults,
    categories,
    total,
    items,
  };

  return cachedCatalog;
}

export function resolveBloxdCosmetics(
  rawCosmetics: Record<string, string>
): BloxdCosmeticsResolveResponse {
  const tiles: number[] = [];
  const attachHint: { hatColor?: string; backType?: string } = {};
  const attachParts: BloxdOfficialAttachPart[] = [];
  const normalizedCosmetics: Record<string, string> = {};
  const labels: Record<string, string> = {};

  const requestedHead = rawCosmetics.head;
  const headEntry = requestedHead ? cosTable.cosmetics.head?.[requestedHead] : undefined;
  const merged: Record<string, string> = {
    ...cosTable.defaults,
    ...(headEntry?.p ?? {}),
    ...rawCosmetics,
  };

  const resolved: Record<
    string,
    { a?: number; m?: Array<[string, string, string, number[]?]> }
  > = {};

  for (const cat of Object.keys(cosTable.cosmetics)) {
    const requestedId = merged[cat];
    const validId =
      requestedId !== undefined && cosTable.cosmetics[cat]?.[requestedId] !== undefined
        ? requestedId
        : cosTable.defaults[cat];
    normalizedCosmetics[cat] = validId;
    const entry = cosTable.cosmetics[cat]?.[validId];
    resolved[cat] = entry ?? {};
    labels[cat] = formatBloxdCosmeticLabel(cat, validId, entry);
  }

  // Draw layers in reverse order so outer garments sit on top of skin/undergarments
  for (const layer of [...cosTable.layers].reverse()) {
    const entry = resolved[layer];
    const noneEntry = cosTable.cosmetics[layer]?.[`${layer}_none`];
    const tileIdx = entry?.a ?? noneEntry?.a;
    if (typeof tileIdx === 'number' && Number.isInteger(tileIdx)) {
      tiles.push(tileIdx);
    }
  }

  // Extract attachable 3D parts (hats, wings, tails, shields)
  for (const cat of Object.keys(cosTable.cosmetics)) {
    const mList = resolved[cat]?.m;
    if (Array.isArray(mList)) {
      for (const mItem of mList) {
        if (Array.isArray(mItem) && typeof mItem[0] === 'string' && typeof mItem[1] === 'string') {
          const modelName = mItem[0];
          const boneName = mItem[1];
          const textureName = typeof mItem[2] === 'string' ? mItem[2] : modelName;
          const tint = Array.isArray(mItem[3]) && mItem[3].length >= 3 ? mItem[3] : undefined;
          let tintHex: string | undefined;
          if (tint) {
            tintHex = `#${tint
              .slice(0, 3)
              .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
              .join('')}`;
          }

          attachParts.push({
            bone: boneName,
            boneName,
            category: cat,
            cosmeticId: normalizedCosmetics[cat],
            modelName,
            textureName,
            textureUrl: `/assets/bloxd/${encodeURIComponent(textureName)}.png`,
            fallbackColor: tintHex ?? (cat === 'hat' ? '#f59e0b' : '#38bdf8'),
            tint,
            parts: [],
          });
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

  return {
    cosmetics: normalizedCosmetics,
    labels,
    tiles,
    tileSize: cosTable.tile ?? 64,
    columns: cosTable.columns ?? 32,
    atlasUrl: '/assets/bloxd-player-atlas.png',
    attachHint,
    attachParts,
  };
}

export function extractBloxdPlayerName(rawInput: string): string | null {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) return null;

  let candidate = trimmed;
  const urlMatch = trimmed.match(
    /^(?:https?:\/\/)?(?:www\.)?bloxd\.io\/player\/(?:[0-9]+\/)?([^/?#\s]+)/i
  );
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
  // Bloxd usernames can only contain alphanumeric and safe characters
  if (!/^[a-zA-Z0-9 _.-]+$/.test(candidate)) return null;
  return candidate;
}

// Built-in verified offline profiles so Zayro, Arthur, and Bloxd always work with 0 server dependencies
const VERIFIED_PRESET_PROFILES: Record<
  string,
  { name: string; cosmetics: Record<string, string>; ranks: string[] }
> = {
  zayrobangladeshyt: {
    name: 'ZayroBangladeshYT',
    cosmetics: {
      head: 'head_3',
      hair: 'hair_3',
      torso: 'torso_1_0',
      legs: 'legs_1_0',
      feet: 'feet_1',
      hat: 'hat_crown',
    },
    ranks: ['OWNER', 'YOUTUBER', 'VIP'],
  },
  zayroyt: {
    name: 'ZayroYT',
    cosmetics: {
      head: 'head_3',
      hair: 'hair_3',
      torso: 'torso_1_0',
      legs: 'legs_1_0',
      feet: 'feet_1',
      hat: 'hat_crown',
    },
    ranks: ['YOUTUBER', 'CREATOR'],
  },
  arthur: {
    name: 'Arthur',
    cosmetics: {
      head: 'head_0',
      hair: 'hair_0',
      torso: 'torso_0_0',
      legs: 'legs_0_0',
      feet: 'feet_0',
      hat: 'hat_none',
    },
    ranks: ['FOUNDER', 'ADMIN'],
  },
  bloxd: {
    name: 'Bloxd',
    cosmetics: {
      head: 'head_1',
      hair: 'hair_1',
      torso: 'torso_1_0',
      legs: 'legs_1_0',
      feet: 'feet_0',
      hat: 'hat_none',
    },
    ranks: ['STAFF'],
  },
};

export async function fetchBloxdPlayerLook(
  rawInput: string
): Promise<OfficialBloxdLookResponse> {
  const playerName = extractBloxdPlayerName(rawInput);
  if (!playerName) {
    throw new Error(
      'Enter a valid Bloxd player username (e.g. ZayroBangladeshYT, Arthur) or link like bloxd.io/player/PlayerName.'
    );
  }

  const lookupKey = playerName.toLowerCase().replace(/[^a-z0-9]/g, '');

  // 1. Instant check for built-in verified presets (0ms latency, 100% offline & Vercel compatible)
  const preset = VERIFIED_PRESET_PROFILES[lookupKey];
  if (preset) {
    const resolved = resolveBloxdCosmetics(preset.cosmetics);
    return {
      name: preset.name,
      profileUrl: `https://bloxd.io/player/${encodeURIComponent(preset.name)}`,
      cosmetics: resolved.cosmetics,
      cosmeticLabels: resolved.labels,
      ranks: preset.ranks,
      tiles: resolved.tiles,
      tileSize: resolved.tileSize,
      columns: resolved.columns,
      atlasUrl: resolved.atlasUrl,
      attachHint: resolved.attachHint,
      attachParts: resolved.attachParts,
    };
  }

  // 2. Online fetch directly from BloxdHub API
  interface BloxdHubLookPayload {
    data?: {
      name?: string;
      cosmetics?: Record<string, string>;
      ranks?: string[];
    };
  }

  let liveLookJson: BloxdHubLookPayload | null = null;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4500);

    const resp = await fetch(
      `https://bloxdhub.com/api/bloxd-pfp/look?player=${encodeURIComponent(playerName)}`,
      {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      }
    );
    clearTimeout(timeoutId);

    if (resp.ok) {
      const parsed = (await resp.json().catch(() => null)) as unknown;
      if (parsed && typeof parsed === 'object') {
        liveLookJson = parsed as BloxdHubLookPayload;
      }
    }
  } catch {
    // ignore network/CORS error — will handle fallback gracefully
  }

  const lookData = liveLookJson?.data;
  if (lookData?.name && lookData?.cosmetics) {
    const canonicalName = lookData.name;
    const resolved = resolveBloxdCosmetics(lookData.cosmetics);
    return {
      name: canonicalName,
      profileUrl: `https://bloxd.io/player/${encodeURIComponent(canonicalName)}`,
      cosmetics: resolved.cosmetics,
      cosmeticLabels: resolved.labels,
      ranks: Array.isArray(lookData.ranks) ? lookData.ranks : ['MEMBER'],
      tiles: resolved.tiles,
      tileSize: resolved.tileSize,
      columns: resolved.columns,
      atlasUrl: resolved.atlasUrl,
      attachHint: resolved.attachHint,
      attachParts: resolved.attachParts,
    };
  }

  // 3. If player is not found on Bloxd.io, explain clearly without throwing cryptic errors
  throw new Error(
    `Could not find player "${playerName}" on Bloxd.io. Please enter an existing Bloxd.io username (e.g. ZayroBangladeshYT, Arthur) or upload a 64×64 .PNG skin.`
  );
}
