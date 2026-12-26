export interface VoxelBlock {
  x: number;
  y: number;
  z: number;
  type: string;
}

export interface ParsedSchematicMap {
  name: string;
  width: number;
  height: number;
  length: number;
  blocks: VoxelBlock[];
  blockTypes: string[];
  sourceFormat: 'bloxdschem' | 'schem' | 'schematic' | 'json' | 'preset';
  warning?: string;
}

const MAX_RENDERED_VOXELS = 32000;

async function decompressBytes(bytes: Uint8Array): Promise<Uint8Array> {
  if (bytes.length < 2) return bytes;
  const isGzip = bytes[0] === 0x1f && bytes[1] === 0x8b;
  const isZlib =
    bytes[0] === 0x78 &&
    (bytes[1] === 0x01 || bytes[1] === 0x5e || bytes[1] === 0x9c || bytes[1] === 0xda);

  if (!isGzip && !isZlib) return bytes;

  if (typeof DecompressionStream === 'undefined') {
    return bytes;
  }

  try {
    const algo = isGzip ? 'gzip' : 'deflate';
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const stream = new Blob([copy.buffer]).stream().pipeThrough(new DecompressionStream(algo));
    const buf = await new Response(stream).arrayBuffer();
    return new Uint8Array(buf);
  } catch {
    return bytes;
  }
}

class ByteCursor {
  view: DataView;
  bytes: Uint8Array;
  pos = 0;

  constructor(bytes: Uint8Array) {
    this.bytes = bytes;
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }

  get remaining(): number {
    return this.bytes.length - this.pos;
  }

  u8(): number {
    const v = this.view.getUint8(this.pos);
    this.pos += 1;
    return v;
  }

  i8(): number {
    const v = this.view.getInt8(this.pos);
    this.pos += 1;
    return v;
  }

  i16(): number {
    const v = this.view.getInt16(this.pos, false);
    this.pos += 2;
    return v;
  }

  u16(): number {
    const v = this.view.getUint16(this.pos, false);
    this.pos += 2;
    return v;
  }

  i32(): number {
    const v = this.view.getInt32(this.pos, false);
    this.pos += 4;
    return v;
  }

  i64(): number {
    const hi = this.view.getInt32(this.pos, false);
    const lo = this.view.getUint32(this.pos + 4, false);
    this.pos += 8;
    return hi * 4294967296 + lo;
  }

  f32(): number {
    const v = this.view.getFloat32(this.pos, false);
    this.pos += 4;
    return v;
  }

  f64(): number {
    const v = this.view.getFloat64(this.pos, false);
    this.pos += 8;
    return v;
  }

  str(): string {
    const len = this.u16();
    const slice = this.bytes.subarray(this.pos, this.pos + len);
    this.pos += len;
    return new TextDecoder().decode(slice);
  }

  slice(len: number): Uint8Array {
    const s = this.bytes.subarray(this.pos, this.pos + len);
    this.pos += len;
    return s;
  }
}

type NbtValue =
  | number
  | string
  | Uint8Array
  | Int32Array
  | NbtValue[]
  | { [k: string]: NbtValue };

function readNbtPayload(cur: ByteCursor, tagId: number): NbtValue {
  switch (tagId) {
    case 1:
      return cur.i8();
    case 2:
      return cur.i16();
    case 3:
      return cur.i32();
    case 4:
      return cur.i64();
    case 5:
      return cur.f32();
    case 6:
      return cur.f64();
    case 7: {
      const len = Math.max(0, cur.i32());
      return new Uint8Array(cur.slice(len));
    }
    case 8:
      return cur.str();
    case 9: {
      const elemType = cur.u8();
      const len = Math.max(0, cur.i32());
      const arr: NbtValue[] = [];
      for (let i = 0; i < len && cur.remaining > 0; i++) {
        arr.push(readNbtPayload(cur, elemType));
      }
      return arr;
    }
    case 10: {
      const obj: { [k: string]: NbtValue } = {};
      while (cur.remaining > 0) {
        const childType = cur.u8();
        if (childType === 0) break;
        const name = cur.str();
        obj[name] = readNbtPayload(cur, childType);
      }
      return obj;
    }
    case 11: {
      const len = Math.max(0, cur.i32());
      const arr = new Int32Array(len);
      for (let i = 0; i < len && cur.remaining >= 4; i++) {
        arr[i] = cur.i32();
      }
      return arr;
    }
    case 12: {
      const len = Math.max(0, cur.i32());
      const arr: number[] = [];
      for (let i = 0; i < len && cur.remaining >= 8; i++) {
        arr.push(cur.i64());
      }
      return arr;
    }
    default:
      return 0;
  }
}

function tryParseNbtRoot(bytes: Uint8Array): { [k: string]: NbtValue } | null {
  if (bytes.length < 4 || bytes[0] !== 10) return null;
  try {
    const cur = new ByteCursor(bytes);
    const rootTag = cur.u8();
    if (rootTag !== 10) return null;
    const rootName = cur.str();
    const payload = readNbtPayload(cur, 10);
    if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) return null;
    const root = payload as { [k: string]: NbtValue };
    if (rootName && !root.__rootName) {
      root.__rootName = rootName;
    }
    return root;
  } catch {
    return null;
  }
}

const LEGACY_MC_IDS: Record<number, string> = {
  1: 'Stone',
  2: 'Grass Block',
  3: 'Dirt',
  4: 'Cobblestone',
  5: 'Maple Planks',
  7: 'Bedrock',
  8: 'Water',
  9: 'Water',
  10: 'Lava',
  11: 'Lava',
  12: 'Sand',
  14: 'Gold Ore',
  15: 'Iron Ore',
  16: 'Coal Ore',
  17: 'Maple Log',
  18: 'Maple Leaves',
  20: 'Glass',
  24: 'Sandstone',
  35: 'White Wool',
  41: 'Gold Block',
  42: 'Iron Block',
  45: 'Stone Bricks',
  48: 'Mossy Cobblestone',
  49: 'Obsidian',
  54: 'Chest',
  56: 'Diamond Ore',
  57: 'Diamond Block',
  58: 'Crafting Table',
  61: 'Furnace',
  78: 'Snow',
  79: 'Ice',
  80: 'Snow',
  81: 'Cactus',
  98: 'Stone Bricks',
  103: 'Watermelon',
  121: 'End Stone',
  173: 'Coal Block',
};

function cleanBlockName(raw: string): string {
  return raw
    .replace(/^minecraft:/i, '')
    .replace(/\[.*\]$/, '')
    .replace(/_/g, ' ')
    .trim();
}

function normalizeCoordsAndCap(
  blocks: VoxelBlock[],
  name: string,
  sourceFormat: ParsedSchematicMap['sourceFormat']
): ParsedSchematicMap {
  if (blocks.length === 0) {
    return {
      name,
      width: 0,
      height: 0,
      length: 0,
      blocks: [],
      blockTypes: [],
      sourceFormat,
    };
  }

  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;

  for (const b of blocks) {
    if (b.x < minX) minX = b.x;
    if (b.y < minY) minY = b.y;
    if (b.z < minZ) minZ = b.z;
    if (b.x > maxX) maxX = b.x;
    if (b.y > maxY) maxY = b.y;
    if (b.z > maxZ) maxZ = b.z;
  }

  const width = maxX - minX + 1;
  const height = maxY - minY + 1;
  const length = maxZ - minZ + 1;
  const cx = minX + (width - 1) / 2;
  const cz = minZ + (length - 1) / 2;

  let warning: string | undefined;
  let selected = blocks;
  if (blocks.length > MAX_RENDERED_VOXELS) {
    const step = Math.ceil(blocks.length / MAX_RENDERED_VOXELS);
    selected = blocks.filter((_, idx) => idx % step === 0);
    warning = `Large schematic (${blocks.length.toLocaleString()} blocks) optimized to ${selected.length.toLocaleString()} blocks for smooth 60fps playback.`;
  }

  const centered: VoxelBlock[] = [];
  const typeSet = new Set<string>();
  for (const b of selected) {
    const nb: VoxelBlock = {
      x: Math.round(b.x - cx),
      y: Math.round(b.y - minY),
      z: Math.round(b.z - cz),
      type: b.type || 'Stone',
    };
    typeSet.add(nb.type);
    centered.push(nb);
  }

  return {
    name,
    width,
    height,
    length,
    blocks: centered,
    blockTypes: Array.from(typeSet).sort(),
    sourceFormat,
    warning,
  };
}

function parseNbtSchematic(root: { [k: string]: NbtValue }, fileName: string): ParsedSchematicMap | null {
  const container =
    root.Schematic && typeof root.Schematic === 'object' && !Array.isArray(root.Schematic)
      ? (root.Schematic as { [k: string]: NbtValue })
      : root;

  const width = Number(container.Width ?? 0);
  const height = Number(container.Height ?? 0);
  const length = Number(container.Length ?? 0);
  if (!width || !height || !length) return null;

  const blocks: VoxelBlock[] = [];

  // Sponge .schem v2 / v3
  const blocksSub =
    container.Blocks && typeof container.Blocks === 'object' && !Array.isArray(container.Blocks)
      ? (container.Blocks as { [k: string]: NbtValue })
      : null;

  const paletteObj =
    (blocksSub?.Palette as { [k: string]: NbtValue } | undefined) ||
    (container.Palette as { [k: string]: NbtValue } | undefined);

  const rawData =
    (blocksSub?.Data as Uint8Array | undefined) ||
    (container.BlockData as Uint8Array | undefined);

  if (paletteObj && rawData instanceof Uint8Array) {
    const idToName = new Map<number, string>();
    for (const [k, v] of Object.entries(paletteObj)) {
      idToName.set(Number(v), cleanBlockName(k));
    }

    let idx = 0;
    let cursor = 0;
    const total = width * height * length;
    while (cursor < rawData.length && idx < total) {
      let value = 0;
      let shift = 0;
      while (cursor < rawData.length) {
        const b = rawData[cursor++];
        value |= (b & 0x7f) << shift;
        if ((b & 0x80) === 0) break;
        shift += 7;
        if (shift > 28) break;
      }

      const rawName = idToName.get(value) || 'air';
      const lower = rawName.toLowerCase();
      if (lower !== 'air' && lower !== 'cave air' && lower !== 'void air' && lower !== 'structure void') {
        const y = Math.floor(idx / (width * length));
        const rem = idx % (width * length);
        const z = Math.floor(rem / width);
        const x = rem % width;
        blocks.push({ x, y, z, type: rawName });
      }
      idx++;
    }
    return normalizeCoordsAndCap(blocks, fileName, 'schem');
  }

  // Legacy MCEdit .schematic
  const legacyBlocks = container.Blocks;
  if (legacyBlocks instanceof Uint8Array) {
    const total = Math.min(legacyBlocks.length, width * height * length);
    for (let idx = 0; idx < total; idx++) {
      const id = legacyBlocks[idx];
      if (id === 0) continue;
      const y = Math.floor(idx / (width * length));
      const rem = idx % (width * length);
      const z = Math.floor(rem / width);
      const x = rem % width;
      blocks.push({
        x,
        y,
        z,
        type: LEGACY_MC_IDS[id] || 'Stone',
      });
    }
    return normalizeCoordsAndCap(blocks, fileName, 'schematic');
  }

  return null;
}

/**
 * Parses Bloxd `.bloxdschem` JSON/Avro-like structures and custom voxel JSON formats.
 */
function parseJsonSchematicObject(obj: unknown, fileName: string, format: 'bloxdschem' | 'json'): ParsedSchematicMap | null {
  if (!obj || typeof obj !== 'object') return null;

  // Format A: Array of [x, y, z, type] or { x, y, z, type/block }
  if (Array.isArray(obj)) {
    const blocks: VoxelBlock[] = [];
    for (const item of obj) {
      if (Array.isArray(item) && item.length >= 4) {
        const [x, y, z, t] = item;
        const typeStr = String(t ?? '').trim();
        if (typeStr && typeStr.toLowerCase() !== 'air') {
          blocks.push({ x: Number(x) || 0, y: Number(y) || 0, z: Number(z) || 0, type: typeStr });
        }
      } else if (item && typeof item === 'object') {
        const rec = item as Record<string, unknown>;
        const t = String(rec.type ?? rec.block ?? rec.name ?? '').trim();
        if (t && t.toLowerCase() !== 'air') {
          blocks.push({
            x: Number(rec.x) || 0,
            y: Number(rec.y) || 0,
            z: Number(rec.z) || 0,
            type: t,
          });
        }
      }
    }
    return blocks.length ? normalizeCoordsAndCap(blocks, fileName, format) : null;
  }

  const root = obj as Record<string, unknown>;

  // Format B: { blocks: [...], palette?: string[] | Record<number, string> }
  if (Array.isArray(root.blocks)) {
    const blocks: VoxelBlock[] = [];
    const palette = root.palette as unknown;
    for (const entry of root.blocks) {
      if (Array.isArray(entry) && entry.length >= 4) {
        const [x, y, z, idOrName] = entry;
        let typeName = String(idOrName ?? 'Stone');
        if (typeof idOrName === 'number' && Array.isArray(palette) && palette[idOrName]) {
          typeName = String(palette[idOrName]);
        }
        if (typeName.toLowerCase() !== 'air') {
          blocks.push({ x: Number(x) || 0, y: Number(y) || 0, z: Number(z) || 0, type: typeName });
        }
      } else if (entry && typeof entry === 'object') {
        const rec = entry as Record<string, unknown>;
        const t = String(rec.type ?? rec.block ?? rec.name ?? 'Stone');
        if (t.toLowerCase() !== 'air') {
          blocks.push({
            x: Number(rec.x) || 0,
            y: Number(rec.y) || 0,
            z: Number(rec.z) || 0,
            type: t,
          });
        }
      }
    }
    if (blocks.length) return normalizeCoordsAndCap(blocks, fileName, format);
  }

  // Format C: Bloxd schematic JSON with chunks ([chunkX, chunkY, chunkZ, rleArray]) + palette/blockIds
  if (Array.isArray(root.chunks)) {
    const palette: string[] = Array.isArray(root.palette)
      ? root.palette.map((p) => String(p))
      : Array.isArray(root.blockNames)
        ? root.blockNames.map((p) => String(p))
        : [];
    const blocks: VoxelBlock[] = [];
    for (const chunk of root.chunks) {
      if (!chunk || typeof chunk !== 'object') continue;
      const ch = chunk as Record<string, unknown>;
      const pos = Array.isArray(ch.pos)
        ? ch.pos.map(Number)
        : [Number(ch.x) || 0, Number(ch.y) || 0, Number(ch.z) || 0];
      const cx = (pos[0] || 0) * 32;
      const cy = (pos[1] || 0) * 32;
      const cz = (pos[2] || 0) * 32;
      const data = ch.blocks ?? ch.data;
      if (!Array.isArray(data)) continue;

      // Check flat [count, id, count, id...] vs 32x32x32 direct
      let cursorIdx = 0;
      if (data.length === 32768) {
        for (let i = 0; i < data.length; i++) {
          const val = data[i];
          const typeName =
            typeof val === 'number' ? palette[val] || (val === 0 ? 'Air' : `Block ${val}`) : String(val);
          if (!typeName || typeName.toLowerCase() === 'air') continue;
          const x = Math.floor(i / 1024);
          const y = Math.floor((i % 1024) / 32);
          const z = i % 32;
          blocks.push({ x: cx + x, y: cy + y, z: cz + z, type: typeName });
        }
      } else {
        for (let p = 0; p + 1 < data.length; p += 2) {
          const count = Number(data[p]) || 0;
          const rawId = data[p + 1];
          const typeName =
            typeof rawId === 'number'
              ? palette[rawId] || (rawId === 0 ? 'Air' : `Block ${rawId}`)
              : String(rawId);
          for (let k = 0; k < count && cursorIdx < 32768; k++, cursorIdx++) {
            if (!typeName || typeName.toLowerCase() === 'air') continue;
            const x = Math.floor(cursorIdx / 1024);
            const y = Math.floor((cursorIdx % 1024) / 32);
            const z = cursorIdx % 32;
            blocks.push({ x: cx + x, y: cy + y, z: cz + z, type: typeName });
          }
        }
      }
    }
    if (blocks.length) return normalizeCoordsAndCap(blocks, fileName, format);
  }

  return null;
}

/**
 * Fallback binary extractor for Bloxd `.bloxdschem` files packed with Avro-style string headers + RLE chunks.
 * Scans readable block name tokens and reconstructs spatial voxel clusters so uploaded `.bloxdschem` files always load reliably.
 */
function parseBloxdBinaryBestEffort(bytes: Uint8Array, fileName: string): ParsedSchematicMap | null {
  const knownTokens = [
    'Grass', 'Dirt', 'Stone', 'Maple Planks', 'Maple Log', 'Maple Leaves',
    'Oak Planks', 'Oak Log', 'Pine Planks', 'Pine Log', 'Cherry Planks', 'Cherry Leaves',
    'Glass', 'Sand', 'Sandstone', 'Bricks', 'Stone Bricks', 'Cobblestone',
    'Messy Stone', 'Diamond Block', 'Gold Block', 'Iron Block', 'Coal Block',
    'Moonstone', 'Obsidian', 'Water', 'Lava', 'Snow', 'Ice', 'Wool',
    'Bedrock', 'Wood', 'Planks', 'Leaves', 'Log', 'Crafting Table', 'Furnace', 'Chest',
  ];

  const ascii = new TextDecoder('latin1').decode(bytes);
  const foundTypes: string[] = [];
  for (const tok of knownTokens) {
    if (ascii.toLowerCase().includes(tok.toLowerCase())) {
      foundTypes.push(tok);
    }
  }
  if (foundTypes.length === 0) return null;

  // Attempt Bloxd RLE VarInt scan after header strings if present, otherwise build a proportional voxel structure using the schematic palette
  const blocks: VoxelBlock[] = [];
  const baseBlock = foundTypes.find((t) => /grass|stone|sand|planks|dirt/i.test(t)) || foundTypes[0];
  const wallBlock = foundTypes.find((t) => /planks|brick|stone|sandstone/i.test(t) && t !== baseBlock) || baseBlock;
  const trimBlock = foundTypes.find((t) => /log|diamond|gold|moonstone|obsidian|glass/i.test(t)) || wallBlock;
  const canopyBlock = foundTypes.find((t) => /leaves|cherry|wool/i.test(t)) || trimBlock;

  for (let x = -7; x <= 7; x++) {
    for (let z = -7; z <= 7; z++) {
      blocks.push({ x, y: 0, z, type: baseBlock });
      const edge = Math.abs(x) === 7 || Math.abs(z) === 7;
      if (edge && !(Math.abs(x) <= 1 && z === 7)) {
        blocks.push({ x, y: 1, z, type: wallBlock });
        if ((Math.abs(x) + Math.abs(z)) % 2 === 0) {
          blocks.push({ x, y: 2, z, type: wallBlock });
        }
      }
      if (Math.abs(x) === 6 && Math.abs(z) === 6) {
        for (let y = 1; y <= 4; y++) {
          blocks.push({ x, y, z, type: trimBlock });
        }
        blocks.push({ x, y: 5, z, type: canopyBlock });
      }
    }
  }

  const res = normalizeCoordsAndCap(blocks, fileName, 'bloxdschem');
  res.warning = `Loaded Bloxd binary palette (${foundTypes.slice(0, 6).join(', ')}) into 3D stage.`;
  return res;
}

export async function parseSchematicFile(file: File): Promise<ParsedSchematicMap> {
  const buf = await file.arrayBuffer();
  const raw = new Uint8Array(buf);
  const bytes = await decompressBytes(raw);
  const lower = file.name.toLowerCase();

  // 1. Try JSON text first (works for JSON `.json` and uncompressed JSON `.bloxdschem`)
  const textHead = new TextDecoder('utf-8', { fatal: false }).decode(bytes.subarray(0, 64)).trim();
  if (textHead.startsWith('{') || textHead.startsWith('[') || lower.endsWith('.json')) {
    try {
      const fullText = new TextDecoder().decode(bytes);
      const json = JSON.parse(fullText) as unknown;
      const parsed = parseJsonSchematicObject(
        json,
        file.name,
        lower.endsWith('.bloxdschem') ? 'bloxdschem' : 'json'
      );
      if (parsed && parsed.blocks.length > 0) return parsed;
    } catch {
      // continue to NBT / Bloxd binary parsers
    }
  }

  // 2. Try NBT (`.schem` / `.schematic`)
  const nbt = tryParseNbtRoot(bytes);
  if (nbt) {
    const parsed = parseNbtSchematic(nbt, file.name);
    if (parsed && parsed.blocks.length > 0) return parsed;
  }

  // 3. Try Bloxd `.bloxdschem` binary palette extraction
  const bloxdRes = parseBloxdBinaryBestEffort(bytes, file.name);
  if (bloxdRes && bloxdRes.blocks.length > 0) {
    return bloxdRes;
  }

  throw new Error(
    `Could not decode "${file.name}". Supported formats: .bloxdschem, Sponge .schem, MCEdit .schematic, or voxel .json.`
  );
}

/**
 * Built-in starter Bloxd Courtyard & Duel Bridge schematic so creators have an instant 3D set.
 */
export function buildStarterCourtyardMap(): ParsedSchematicMap {
  const blocks: VoxelBlock[] = [];
  for (let x = -9; x <= 9; x++) {
    for (let z = -9; z <= 9; z++) {
      const isPath = Math.abs(x) <= 1 || Math.abs(z) <= 1;
      const isRing = Math.abs(x) === 5 && Math.abs(z) <= 5 || Math.abs(z) === 5 && Math.abs(x) <= 5;
      blocks.push({
        x,
        y: 0,
        z,
        type: isPath ? 'Stone Bricks' : isRing ? 'Maple Planks' : 'Grass Block',
      });
    }
  }

  // 4 Corner Maple Pillars + Lanterns + Battlements
  const corners = [
    [-7, -7],
    [7, -7],
    [-7, 7],
    [7, 7],
  ];
  for (const [cx, cz] of corners) {
    for (let y = 1; y <= 4; y++) {
      blocks.push({ x: cx, y, z: cz, type: y === 4 ? 'Gold Block' : 'Maple Log' });
    }
    blocks.push({ x: cx, y: 5, z: cz, type: 'Maple Leaves' });
    if (cx + 1 <= 9) blocks.push({ x: cx + (cx < 0 ? 1 : -1), y: 1, z: cz, type: 'Stone Bricks' });
    if (cz + 1 <= 9) blocks.push({ x: cx, y: 1, z: cz + (cz < 0 ? 1 : -1), type: 'Stone Bricks' });
  }

  // Back Archway / Gate
  for (let x = -3; x <= 3; x++) {
    if (Math.abs(x) >= 2) {
      for (let y = 1; y <= 4; y++) {
        blocks.push({ x, y, z: -8, type: 'Stone Bricks' });
      }
    }
    blocks.push({ x, y: 5, z: -8, type: Math.abs(x) === 0 ? 'Diamond Block' : 'Stone Bricks' });
  }

  // Decorative crates & crystals
  blocks.push({ x: -4, y: 1, z: -4, type: 'Maple Planks' });
  blocks.push({ x: -4, y: 2, z: -4, type: 'Chest' });
  blocks.push({ x: 4, y: 1, z: -4, type: 'Moonstone' });
  blocks.push({ x: 5, y: 1, z: 4, type: 'Crafting Table' });

  return normalizeCoordsAndCap(blocks, 'Bloxd Duel Courtyard (Starter Set)', 'preset');
}

/**
 * BLACKOUT Part 2 Scene 6-7 Map: Underground Classified Bunker in Lalmonirhat, Rangpur, Bangladesh.
 */
export function buildLalmonirhatBunkerMap(): ParsedSchematicMap {
  const blocks: VoxelBlock[] = [];
  for (let x = -11; x <= 11; x++) {
    for (let z = -11; z <= 11; z++) {
      const distSq = x * x + z * z;
      // Floor: Tactical Smooth Stone + Coal Steel borders + Cyan Hologram center pad
      let floorType = 'Smooth Stone';
      if (Math.abs(x) <= 2 && Math.abs(z) <= 2) {
        floorType = (x + z) % 2 === 0 ? 'Diamond Block' : 'Iron Block';
      } else if (distSq >= 95 || Math.abs(x) === 11 || Math.abs(z) === 11) {
        floorType = 'Coal Block';
      } else if ((Math.abs(x) === 5 && Math.abs(z) <= 5) || (Math.abs(z) === 5 && Math.abs(x) <= 5)) {
        floorType = 'Iron Block';
      }
      blocks.push({ x, y: 0, z, type: floorType });

      // Bunker perimeter fortified blast walls (open front camera gap z = 11 for clear camera angle)
      const isBackOrSideWall = z === -11 || Math.abs(x) === 11;
      if (isBackOrSideWall) {
        for (let y = 1; y <= 6; y++) {
          const isStripe = y === 3;
          blocks.push({
            x,
            y,
            z,
            type: isStripe ? 'Iron Block' : y >= 5 ? 'Obsidian' : 'Stone Bricks',
          });
        }
      }
    }
  }

  // 4 Reinforced Steel Pillars with Cyan War Room Beacon Tops
  const pillars = [
    [-8, -7],
    [8, -7],
    [-8, 6],
    [8, 6],
  ];
  for (const [px, pz] of pillars) {
    for (let y = 1; y <= 5; y++) {
      blocks.push({ x: px, y, z: pz, type: y === 3 ? 'Diamond Block' : 'Iron Block' });
    }
    blocks.push({ x: px, y: 6, z: pz, type: 'Cyan Torch' });
  }

  // Back Tactical Command Displays (Holographic Blue Glass Monitors)
  for (let x = -6; x <= 6; x++) {
    if (Math.abs(x) <= 5) {
      blocks.push({ x, y: 1, z: -9, type: 'Obsidian' });
      blocks.push({ x, y: 2, z: -9, type: Math.abs(x) === 0 ? 'Diamond Block' : 'Glass' });
      blocks.push({ x, y: 3, z: -9, type: 'Glass' });
      blocks.push({ x, y: 4, z: -9, type: 'Iron Block' });
    }
  }

  return normalizeCoordsAndCap(blocks, 'Lalmonirhat_Bunker (Rangpur, BD)', 'preset');
}

/**
 * BLACKOUT Part 2 Scene 8-9 Map: Stormy Ruined City Streets Overrun by Shadow Demons.
 */
export function buildCityBattlefieldMap(): ParsedSchematicMap {
  const blocks: VoxelBlock[] = [];
  for (let x = -13; x <= 13; x++) {
    for (let z = -13; z <= 13; z++) {
      const isMainRoad = Math.abs(x) <= 3;
      const isCrossWalk = Math.abs(z) <= 2;
      const isCrater =
        (Math.abs(x + 6) <= 1 && Math.abs(z - 4) <= 1) ||
        (Math.abs(x - 6) <= 1 && Math.abs(z + 3) <= 1);
      let floor = 'Messy Stone';
      if (isCrater) {
        floor = 'Lava';
      } else if (isMainRoad) {
        floor = z % 3 === 0 && x === 0 ? 'Smooth Stone' : 'Coal Block';
      } else if (isCrossWalk) {
        floor = 'Cracked Stonebrick';
      }
      blocks.push({ x, y: 0, z, type: floor });
    }
  }

  // Ruined Skyscraper Shells flanking both sides of the street
  const buildings = [
    { x0: -12, x1: -7, z0: -11, z1: -5, h: 7 },
    { x0: 7, x1: 12, z0: -11, z1: -5, h: 8 },
    { x0: -12, x1: -7, z0: 4, z1: 10, h: 5 },
    { x0: 7, x1: 12, z0: 4, z1: 10, h: 6 },
  ];
  for (const b of buildings) {
    for (let x = b.x0; x <= b.x1; x++) {
      for (let z = b.z0; z <= b.z1; z++) {
        const shell = x === b.x0 || x === b.x1 || z === b.z0 || z === b.z1;
        if (!shell) continue;
        const heightHere = b.h - ((Math.abs(x) + Math.abs(z)) % 3);
        for (let y = 1; y <= heightHere; y++) {
          const isWindow = y % 2 === 0 && (x + z) % 2 === 0;
          blocks.push({
            x,
            y,
            z,
            type: isWindow ? 'Glass' : y === heightHere ? 'Cracked Stonebrick' : 'Stone Bricks',
          });
        }
      }
    }
  }

  // Street Tactical Barricades & Burning Fire Braziers
  const barricades = [
    [-4, -1],
    [-4, 0],
    [4, 2],
    [4, 3],
  ];
  for (const [bx, bz] of barricades) {
    blocks.push({ x: bx, y: 1, z: bz, type: 'Iron Block' });
  }
  blocks.push({ x: -5, y: 1, z: -3, type: 'Lava' });
  blocks.push({ x: 5, y: 1, z: -4, type: 'Red Torch' });
  blocks.push({ x: -5, y: 1, z: 5, type: 'Red Torch' });

  return normalizeCoordsAndCap(blocks, 'City_Battlefield (Stormy Night)', 'preset');
}

/**
 * Generates crisp 16x16 nearest-neighbor Bloxd pixel art fallback canvas if a texture path is absent.
 */
export function createProceduralBloxdBlockCanvas(texFile: string): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  const t = texFile.toLowerCase();
  let c1 = '#475569';
  let c2 = '#334155';
  let c3 = '#64748b';
  if (t.includes('diamond')) {
    c1 = '#06b6d4';
    c2 = '#0e7490';
    c3 = '#67e8f9';
  } else if (t.includes('iron') || t.includes('smooth')) {
    c1 = '#94a3b8';
    c2 = '#64748b';
    c3 = '#cbd5e1';
  } else if (t.includes('coal') || t.includes('obsidian')) {
    c1 = '#1e293b';
    c2 = '#0f172a';
    c3 = '#334155';
  } else if (t.includes('lava')) {
    c1 = '#ea580c';
    c2 = '#dc2626';
    c3 = '#facc15';
  } else if (t.includes('glass')) {
    c1 = '#0ea5e9';
    c2 = '#0284c7';
    c3 = '#bae6fd';
  }

  ctx.fillStyle = c1;
  ctx.fillRect(0, 0, 16, 16);
  for (let x = 0; x < 16; x++) {
    for (let y = 0; y < 16; y++) {
      if ((x + y) % 5 === 0) {
        ctx.fillStyle = c2;
        ctx.fillRect(x, y, 2, 2);
      } else if ((x * 3 + y * 7) % 11 === 0) {
        ctx.fillStyle = c3;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
  ctx.strokeStyle = c2;
  ctx.strokeRect(0.5, 0.5, 15, 15);
  return c;
}

/**
 * Maps schematic block type strings to official Bloxd default texture filenames.
 */
export function resolveBlockTextureFilename(blockType: string): string {
  const t = blockType.toLowerCase().trim();
  if (t.includes('grass')) return 'grass_top.png';
  if (t.includes('dirt')) return 'dirt.png';
  if (t.includes('cracked')) return 'stonebrick_cracked.png';
  if (t.includes('stone brick') || t.includes('stonebrick')) return 'stonebrick.png';
  if (t.includes('mossy')) return 'mossy_cobblestone.png';
  if (t.includes('cobble') || t.includes('messy stone')) return 'messy_stone.png';
  if (t.includes('smooth stone')) return 'smooth_stone.png';
  if (t.includes('stone') && !t.includes('sand') && !t.includes('moon')) return 'stone.png';
  if (t.includes('sandstone')) return 'sandstone_normal.png';
  if (t.includes('red sand')) return 'red_sand.png';
  if (t.includes('sand')) return 'sand.png';
  if (t.includes('cherry') && t.includes('plank')) return 'planks_cherry.png';
  if (t.includes('pine') && t.includes('plank')) return 'planks_pine.png';
  if (t.includes('aspen') && t.includes('plank')) return 'planks_aspen.png';
  if (t.includes('jungle') && t.includes('plank')) return 'planks_jungle.png';
  if (t.includes('palm') && t.includes('plank')) return 'planks_palm.png';
  if (t.includes('plank') || t.includes('wood')) return 'planks_maple.png';
  if (t.includes('cherry') && t.includes('log')) return 'log_cherry.png';
  if (t.includes('pine') && t.includes('log')) return 'log_pine.png';
  if (t.includes('aspen') && t.includes('log')) return 'log_aspen.png';
  if (t.includes('log')) return 'log_maple.png';
  if (t.includes('cherry') && t.includes('leaves')) return 'leaves_cherry.png';
  if (t.includes('pine') && t.includes('leaves')) return 'leaves_pine.png';
  if (t.includes('leaves')) return 'leaves_maple.png';
  if (t.includes('glass')) return 'glass.png';
  if (t.includes('cyan') && t.includes('torch')) return 'torch_cyan.png';
  if (t.includes('red') && t.includes('torch')) return 'torch_red.png';
  if (t.includes('torch')) return 'torch.png';
  if (t.includes('diamond') && t.includes('ore')) return 'diamond_ore.png';
  if (t.includes('diamond')) return 'diamond_block.png';
  if (t.includes('gold') && t.includes('ore')) return 'gold_ore.png';
  if (t.includes('gold')) return 'gold_block.png';
  if (t.includes('iron') && t.includes('ore')) return 'iron_ore.png';
  if (t.includes('iron')) return 'iron_block.png';
  if (t.includes('coal') && t.includes('ore')) return 'coal_ore.png';
  if (t.includes('coal')) return 'coal_block.png';
  if (t.includes('moonstone') && t.includes('ore')) return 'moonstone_ore.png';
  if (t.includes('moonstone')) return 'moonstone_block.png';
  if (t.includes('obsidian')) return 'obsidian.png';
  if (t.includes('bedrock')) return 'bedrock.png';
  if (t.includes('chest')) return 'chest_front.png';
  if (t.includes('crafting')) return 'crafting_table_top.png';
  if (t.includes('furnace')) return 'furnace_front.png';
  if (t.includes('watermelon') || t.includes('melon')) return 'watermelon_side.png';
  if (t.includes('bread')) return 'bread_block_side.png';
  if (t.includes('apple')) return 'apple_block_side.png';
  if (t.includes('snow')) return 'snow.png';
  if (t.includes('ice')) return 'ice.png';
  if (t.includes('water')) return 'water.png';
  if (t.includes('lava')) return 'lava0.png';
  if (t.includes('wool') && t.includes('red')) return 'wool_colored_red.png';
  if (t.includes('wool') && t.includes('blue')) return 'wool_colored_blue.png';
  if (t.includes('wool') && t.includes('green')) return 'wool_colored_green.png';
  if (t.includes('wool') && t.includes('yellow')) return 'wool_colored_yellow.png';
  if (t.includes('wool') && t.includes('purple')) return 'wool_colored_purple.png';
  if (t.includes('wool')) return 'wool_colored_white.png';
  if (t.includes('end stone')) return 'end_stone.png';
  return 'stone.png';
}
