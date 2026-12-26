import JSZip from 'jszip';

export interface BatchConvertOptions {
  maxMaterials: number; // Strictly clamped to 1..7 for Bloxd.io 8-material limit
  maxResolution: number; // 16..64 (if PNG is larger, downscale with nearest-neighbor)
  thickness: number; // Voxel extrusion layers (default 1)
  alphaThreshold: number; // 1..254 (default 128)
  rotYDeg: number; // Default 45° for Minecraft/Bloxd first-person grip
  rotZDeg: number; // Default 15° for Minecraft/Bloxd first-person grip
  roughness: number; // 0..1 (default 0.85)
  metalness: number; // 0..1 (default 0.05)
}

export interface BatchConvertedItem {
  id: string;
  sourceName: string;
  zipPath: string;
  outputFileName: string;
  sourceWidth: number;
  sourceHeight: number;
  gridWidth: number;
  gridHeight: number;
  voxelCount: number;
  triangleCount: number;
  materialCount: number;
  paletteHex: string[];
  glbBytes: Uint8Array;
  previewDataUrl: string;
  hasColor0: false;
  error?: string;
}

export interface BuiltGlbFromRgba {
  glbBytes: Uint8Array;
  voxelCount: number;
  triangleCount: number;
  materialCount: number;
  paletteHex: string[];
}

type RgbTuple = [number, number, number];

function srgbToLinear(c: number): number {
  const s = Math.max(0, Math.min(1, c / 255));
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function rgbToHex(r: number, g: number, b: number): string {
  const h = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

function pad4(n: number): number {
  const rem = n % 4;
  return rem === 0 ? n : n + (4 - rem);
}

function sanitizeSegment(raw: string): string {
  return raw
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^\.+|\.+$/g, '')
    .slice(0, 64);
}

export function buildSafeOutputPath(file: File, usedPaths: Set<string>): {
  zipPath: string;
  outputFileName: string;
} {
  const rawBase = file.name.replace(/\.png$/i, '');
  const cleanBase = sanitizeSegment(rawBase) || 'model';

  // Preserve sanitized subfolder path if uploaded via directory picker
  const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath || '';
  let folderPrefix = '';
  if (rel.includes('/')) {
    const parts = rel.split('/').slice(0, -1).map(sanitizeSegment).filter(Boolean);
    // Strip the outer uploaded root folder if nested so zip stays clean
    const trimmed = parts.length > 1 ? parts.slice(1) : [];
    if (trimmed.length > 0) folderPrefix = `${trimmed.join('/')}/`;
  }

  let candidate = `${folderPrefix}${cleanBase}.glb`;
  let counter = 2;
  while (usedPaths.has(candidate.toLowerCase())) {
    candidate = `${folderPrefix}${cleanBase}_${counter}.glb`;
    counter++;
  }
  usedPaths.add(candidate.toLowerCase());
  const outputFileName = candidate.split('/').pop() || `${cleanBase}.glb`;
  return { zipPath: candidate, outputFileName };
}

/**
 * Deterministic color quantization to at most maxColors (1..7).
 * Uses exact palette when unique colors <= maxColors, otherwise k-means refinement
 * seeded with maximally separated frequent colors.
 */
export function quantizeRgbColors(
  pixels: RgbTuple[],
  maxColors: number
): { palette: RgbTuple[]; assignments: Uint8Array } {
  const kLimit = Math.max(1, Math.min(7, Math.floor(maxColors)));
  if (pixels.length === 0) {
    return { palette: [[200, 200, 200]], assignments: new Uint8Array(0) };
  }

  // Count unique colors
  const freq = new Map<number, number>();
  for (let i = 0; i < pixels.length; i++) {
    const [r, g, b] = pixels[i];
    const key = (r << 16) | (g << 8) | b;
    freq.set(key, (freq.get(key) || 0) + 1);
  }

  const uniqueEntries = Array.from(freq.entries()).sort((a, b) => b[1] - a[1]);

  if (uniqueEntries.length <= kLimit) {
    const palette: RgbTuple[] = uniqueEntries.map(([key]) => [
      (key >> 16) & 255,
      (key >> 8) & 255,
      key & 255,
    ]);
    const colorToIndex = new Map<number, number>();
    uniqueEntries.forEach(([key], idx) => colorToIndex.set(key, idx));
    const assignments = new Uint8Array(pixels.length);
    for (let i = 0; i < pixels.length; i++) {
      const [r, g, b] = pixels[i];
      assignments[i] = colorToIndex.get((r << 16) | (g << 8) | b) ?? 0;
    }
    return { palette, assignments };
  }

  // Seed centroids deterministically: most frequent color first, then weighted farthest-point
  const uniqueColors: Array<{ r: number; g: number; b: number; weight: number }> =
    uniqueEntries.map(([key, weight]) => ({
      r: (key >> 16) & 255,
      g: (key >> 8) & 255,
      b: key & 255,
      weight,
    }));

  const centroids: RgbTuple[] = [[uniqueColors[0].r, uniqueColors[0].g, uniqueColors[0].b]];

  while (centroids.length < kLimit) {
    let bestIdx = 0;
    let bestScore = -1;
    for (let i = 0; i < uniqueColors.length; i++) {
      const c = uniqueColors[i];
      let minDistSq = Infinity;
      for (let j = 0; j < centroids.length; j++) {
        const dr = c.r - centroids[j][0];
        const dg = c.g - centroids[j][1];
        const db = c.b - centroids[j][2];
        const dSq = dr * dr + dg * dg + db * db;
        if (dSq < minDistSq) minDistSq = dSq;
      }
      // Weight slightly by frequency so tiny stray outline pixels don't starve main colors
      const score = minDistSq * Math.sqrt(c.weight);
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    const chosen = uniqueColors[bestIdx];
    centroids.push([chosen.r, chosen.g, chosen.b]);
  }

  // Weighted k-means iterations on unique colors (fast & accurate)
  const uniqueAssign = new Int32Array(uniqueColors.length);
  for (let iter = 0; iter < 12; iter++) {
    let changed = false;
    for (let i = 0; i < uniqueColors.length; i++) {
      const c = uniqueColors[i];
      let bestK = 0;
      let bestDist = Infinity;
      for (let k = 0; k < centroids.length; k++) {
        const dr = c.r - centroids[k][0];
        const dg = c.g - centroids[k][1];
        const db = c.b - centroids[k][2];
        const d = dr * dr + dg * dg + db * db;
        if (d < bestDist) {
          bestDist = d;
          bestK = k;
        }
      }
      if (uniqueAssign[i] !== bestK) {
        uniqueAssign[i] = bestK;
        changed = true;
      }
    }

    const sumR = new Float64Array(centroids.length);
    const sumG = new Float64Array(centroids.length);
    const sumB = new Float64Array(centroids.length);
    const sumW = new Float64Array(centroids.length);

    for (let i = 0; i < uniqueColors.length; i++) {
      const k = uniqueAssign[i];
      const w = uniqueColors[i].weight;
      sumR[k] += uniqueColors[i].r * w;
      sumG[k] += uniqueColors[i].g * w;
      sumB[k] += uniqueColors[i].b * w;
      sumW[k] += w;
    }

    for (let k = 0; k < centroids.length; k++) {
      if (sumW[k] > 0) {
        centroids[k] = [
          Math.round(sumR[k] / sumW[k]),
          Math.round(sumG[k] / sumW[k]),
          Math.round(sumB[k] / sumW[k]),
        ];
      }
    }
    if (!changed) break;
  }

  // Compact away any empty clusters (just in case)
  const usedClusters = new Set<number>();
  for (let i = 0; i < uniqueAssign.length; i++) usedClusters.add(uniqueAssign[i]);
  const remap = new Map<number, number>();
  const palette: RgbTuple[] = [];
  Array.from(usedClusters)
    .sort((a, b) => a - b)
    .forEach((oldIdx) => {
      remap.set(oldIdx, palette.length);
      palette.push(centroids[oldIdx]);
    });

  const colorToFinal = new Map<number, number>();
  uniqueEntries.forEach(([key], idx) => {
    colorToFinal.set(key, remap.get(uniqueAssign[idx]) ?? 0);
  });

  const assignments = new Uint8Array(pixels.length);
  for (let i = 0; i < pixels.length; i++) {
    const [r, g, b] = pixels[i];
    assignments[i] = colorToFinal.get((r << 16) | (g << 8) | b) ?? 0;
  }

  return { palette, assignments };
}

/**
 * Rotates a 3D point or unit normal by Y-axis then Z-axis (R_z * R_y)
 * preserving handedness, CCW triangle winding, and unit normal length.
 */
function makeYzRotator(rotYDeg: number, rotZDeg: number) {
  const ry = (rotYDeg * Math.PI) / 180;
  const rz = (rotZDeg * Math.PI) / 180;
  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  const cz = Math.cos(rz);
  const sz = Math.sin(rz);

  return (x: number, y: number, z: number): [number, number, number] => {
    // Rotate around Y first
    const x1 = x * cy + z * sy;
    const y1 = y;
    const z1 = -x * sy + z * cy;
    // Rotate around Z second
    const x2 = x1 * cz - y1 * sz;
    const y2 = x1 * sz + y1 * cz;
    const z2 = z1;
    return [x2, y2, z2];
  };
}

interface MaterialBucket {
  positions: number[];
  normals: number[];
  indices: number[];
}

/**
 * Pure JavaScript builder that converts raw RGBA pixel data into a strictly valid
 * Binary glTF 2.0 (.glb) using AT MOST 7 PBR materials (baseColorFactor only, NO COLOR_0).
 */
export function buildBloxdVoxelGlbFromRgba(
  rgba: Uint8ClampedArray,
  gridW: number,
  gridH: number,
  modelName: string,
  options: BatchConvertOptions
): BuiltGlbFromRgba {
  const maxMats = Math.max(1, Math.min(7, Math.floor(options.maxMaterials)));
  const thickness = Math.max(1, Math.min(8, Math.round(options.thickness)));
  const alphaCut = Math.max(1, Math.min(254, Math.round(options.alphaThreshold)));

  // Collect opaque pixels
  const opaqueCoords: Array<{ x: number; y: number }> = [];
  const opaqueColors: RgbTuple[] = [];
  const matGrid = new Int16Array(gridW * gridH).fill(-1);

  for (let y = 0; y < gridH; y++) {
    for (let x = 0; x < gridW; x++) {
      const idx = (y * gridW + x) * 4;
      if (rgba[idx + 3] >= alphaCut) {
        opaqueCoords.push({ x, y });
        opaqueColors.push([rgba[idx], rgba[idx + 1], rgba[idx + 2]]);
      }
    }
  }

  if (opaqueCoords.length === 0) {
    throw new Error('No opaque pixels found in image.');
  }

  const { palette, assignments } = quantizeRgbColors(opaqueColors, maxMats);
  const paletteHex = palette.map(([r, g, b]) => rgbToHex(r, g, b));

  for (let i = 0; i < opaqueCoords.length; i++) {
    const { x, y } = opaqueCoords[i];
    matGrid[y * gridW + x] = assignments[i];
  }

  const isFilled = (x: number, y: number): boolean => {
    if (x < 0 || x >= gridW || y < 0 || y >= gridH) return false;
    return matGrid[y * gridW + x] >= 0;
  };

  // Compute tight crop bounds so model rotates cleanly around its center
  let minX = gridW;
  let maxX = -1;
  let minY = gridH;
  let maxY = -1;
  for (let i = 0; i < opaqueCoords.length; i++) {
    const { x, y } = opaqueCoords[i];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }

  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;
  const maxDim = Math.max(cropW, cropH, 1);
  const voxelSize = 1.0 / maxDim;
  const halfDepth = (thickness * voxelSize) * 0.5;
  const cxOffset = (minX + maxX + 1) * 0.5;
  const cyOffset = (minY + maxY + 1) * 0.5;

  const rotate = makeYzRotator(options.rotYDeg, options.rotZDeg);
  const buckets: MaterialBucket[] = palette.map(() => ({
    positions: [],
    normals: [],
    indices: [],
  }));

  const pushQuad = (
    bucket: MaterialBucket,
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    n: [number, number, number]
  ) => {
    const baseIndex = bucket.positions.length / 3;
    const rn = rotate(n[0], n[1], n[2]);
    const pts = [p0, p1, p2, p3];
    for (let i = 0; i < 4; i++) {
      const rp = rotate(pts[i][0], pts[i][1], pts[i][2]);
      bucket.positions.push(rp[0], rp[1], rp[2]);
      bucket.normals.push(rn[0], rn[1], rn[2]);
    }
    // CCW triangles matching outward normal
    bucket.indices.push(baseIndex, baseIndex + 1, baseIndex + 2, baseIndex, baseIndex + 2, baseIndex + 3);
  };

  let totalFaces = 0;
  for (let y = minY; y <= maxY; y++) {
    // Flip image Y so top pixel is +Y in glTF right-handed space
    const yTop = (cyOffset - y) * voxelSize;
    const yBot = (cyOffset - (y + 1)) * voxelSize;

    for (let x = minX; x <= maxX; x++) {
      const mIdx = matGrid[y * gridW + x];
      if (mIdx < 0) continue;

      const bucket = buckets[mIdx];
      const x0 = (x - cxOffset) * voxelSize;
      const x1 = (x + 1 - cxOffset) * voxelSize;
      const z0 = -halfDepth;
      const z1 = halfDepth;

      // Front (+Z)
      pushQuad(bucket, [x0, yBot, z1], [x1, yBot, z1], [x1, yTop, z1], [x0, yTop, z1], [0, 0, 1]);
      totalFaces++;

      // Back (-Z)
      pushQuad(bucket, [x1, yBot, z0], [x0, yBot, z0], [x0, yTop, z0], [x1, yTop, z0], [0, 0, -1]);
      totalFaces++;

      // Right (+X)
      if (!isFilled(x + 1, y)) {
        pushQuad(bucket, [x1, yBot, z1], [x1, yBot, z0], [x1, yTop, z0], [x1, yTop, z1], [1, 0, 0]);
        totalFaces++;
      }

      // Left (-X)
      if (!isFilled(x - 1, y)) {
        pushQuad(bucket, [x0, yBot, z0], [x0, yBot, z1], [x0, yTop, z1], [x0, yTop, z0], [-1, 0, 0]);
        totalFaces++;
      }

      // Top (+Y) -> image neighbor y - 1
      if (!isFilled(x, y - 1)) {
        pushQuad(bucket, [x0, yTop, z1], [x1, yTop, z1], [x1, yTop, z0], [x0, yTop, z0], [0, 1, 0]);
        totalFaces++;
      }

      // Bottom (-Y) -> image neighbor y + 1
      if (!isFilled(x, y + 1)) {
        pushQuad(bucket, [x0, yBot, z0], [x1, yBot, z0], [x1, yBot, z1], [x0, yBot, z1], [0, -1, 0]);
        totalFaces++;
      }
    }
  }

  // Pack binary buffer views strictly aligned to 4-byte boundaries
  const chunks: Uint8Array[] = [];
  let byteOffset = 0;

  const pushBufferView = (typed: Uint8Array, target: number): number => {
    const startOffset = byteOffset;
    const rawLen = typed.byteLength;
    const paddedLen = pad4(rawLen);
    if (paddedLen > rawLen) {
      const padded = new Uint8Array(paddedLen);
      padded.set(typed);
      chunks.push(padded);
    } else {
      chunks.push(typed);
    }
    byteOffset += paddedLen;
    bufferViews.push({
      buffer: 0,
      byteOffset: startOffset,
      byteLength: rawLen,
      target,
    });
    return bufferViews.length - 1;
  };

  const bufferViews: Array<{
    buffer: number;
    byteOffset: number;
    byteLength: number;
    target: number;
  }> = [];

  const accessors: Array<{
    bufferView: number;
    componentType: number;
    count: number;
    type: string;
    min?: number[];
    max?: number[];
  }> = [];

  const materials: Array<{
    name: string;
    pbrMetallicRoughness: {
      baseColorFactor: [number, number, number, number];
      metallicFactor: number;
      roughnessFactor: number;
    };
  }> = [];

  const primitives: Array<{
    attributes: { POSITION: number; NORMAL: number };
    indices: number;
    material: number;
  }> = [];

  const safeModelName = sanitizeSegment(modelName.replace(/\.png$/i, '')) || 'voxel_item';

  for (let m = 0; m < buckets.length; m++) {
    const bucket = buckets[m];
    if (bucket.indices.length === 0) continue;

    const [r, g, b] = palette[m];
    const materialIdx = materials.length;
    materials.push({
      name: `mat_${materialIdx}_${paletteHex[m].slice(1)}`,
      pbrMetallicRoughness: {
        baseColorFactor: [
          Number(srgbToLinear(r).toFixed(6)),
          Number(srgbToLinear(g).toFixed(6)),
          Number(srgbToLinear(b).toFixed(6)),
          1.0,
        ],
        metallicFactor: Number(Math.max(0, Math.min(1, options.metalness)).toFixed(3)),
        roughnessFactor: Number(Math.max(0.05, Math.min(1, options.roughness)).toFixed(3)),
      },
    });

    // Positions Float32 + required glTF min/max
    const posArr = new Float32Array(bucket.positions);
    let minPx = Infinity;
    let minPy = Infinity;
    let minPz = Infinity;
    let maxPx = -Infinity;
    let maxPy = -Infinity;
    let maxPz = -Infinity;
    for (let i = 0; i < posArr.length; i += 3) {
      const px = posArr[i];
      const py = posArr[i + 1];
      const pz = posArr[i + 2];
      if (px < minPx) minPx = px;
      if (py < minPy) minPy = py;
      if (pz < minPz) minPz = pz;
      if (px > maxPx) maxPx = px;
      if (py > maxPy) maxPy = py;
      if (pz > maxPz) maxPz = pz;
    }

    const posViewIdx = pushBufferView(
      new Uint8Array(posArr.buffer, posArr.byteOffset, posArr.byteLength),
      34962 // ARRAY_BUFFER
    );
    const posAccIdx = accessors.length;
    accessors.push({
      bufferView: posViewIdx,
      componentType: 5126, // FLOAT
      count: posArr.length / 3,
      type: 'VEC3',
      min: [minPx, minPy, minPz],
      max: [maxPx, maxPy, maxPz],
    });

    // Normals Float32
    const normArr = new Float32Array(bucket.normals);
    const normViewIdx = pushBufferView(
      new Uint8Array(normArr.buffer, normArr.byteOffset, normArr.byteLength),
      34962 // ARRAY_BUFFER
    );
    const normAccIdx = accessors.length;
    accessors.push({
      bufferView: normViewIdx,
      componentType: 5126, // FLOAT
      count: normArr.length / 3,
      type: 'VEC3',
    });

    // Indices: UNSIGNED_SHORT when vertex count <= 65535, else UNSIGNED_INT
    const vertCount = posArr.length / 3;
    const useUint16 = vertCount <= 65535;
    const idxArr = useUint16 ? new Uint16Array(bucket.indices) : new Uint32Array(bucket.indices);
    const idxViewIdx = pushBufferView(
      new Uint8Array(idxArr.buffer, idxArr.byteOffset, idxArr.byteLength),
      34963 // ELEMENT_ARRAY_BUFFER
    );
    const idxAccIdx = accessors.length;
    accessors.push({
      bufferView: idxViewIdx,
      componentType: useUint16 ? 5123 : 5125, // UNSIGNED_SHORT : UNSIGNED_INT
      count: idxArr.length,
      type: 'SCALAR',
    });

    // STRICTLY NO COLOR_0 attribute — material baseColorFactor only!
    primitives.push({
      attributes: {
        POSITION: posAccIdx,
        NORMAL: normAccIdx,
      },
      indices: idxAccIdx,
      material: materialIdx,
    });
  }

  // Merge BIN chunks
  const binLength = byteOffset;
  const binBytes = new Uint8Array(binLength);
  let writeCursor = 0;
  for (const chunk of chunks) {
    binBytes.set(chunk, writeCursor);
    writeCursor += chunk.byteLength;
  }

  const gltfJson = {
    asset: {
      version: '2.0',
      generator: 'Zayro Studio Bloxd.io Voxel GLB Batch Converter',
    },
    scene: 0,
    scenes: [{ name: 'Scene', nodes: [0] }],
    nodes: [{ name: safeModelName, mesh: 0 }],
    materials,
    meshes: [{ name: `${safeModelName}_mesh`, primitives }],
    buffers: [{ byteLength: binLength }],
    bufferViews,
    accessors,
  };

  const encoder = new TextEncoder();
  const rawJsonBytes = encoder.encode(JSON.stringify(gltfJson));
  const paddedJsonLen = pad4(rawJsonBytes.byteLength);
  const jsonBytes = new Uint8Array(paddedJsonLen);
  jsonBytes.set(rawJsonBytes);
  // glTF spec: JSON chunk padding must be ASCII spaces (0x20)
  for (let i = rawJsonBytes.byteLength; i < paddedJsonLen; i++) {
    jsonBytes[i] = 0x20;
  }

  const totalLength = 12 + 8 + paddedJsonLen + 8 + binLength;
  const glbBuffer = new ArrayBuffer(totalLength);
  const view = new DataView(glbBuffer);
  const out = new Uint8Array(glbBuffer);

  // Header: magic 'glTF', version 2, totalLength
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, totalLength, true);

  // Chunk 0: JSON
  view.setUint32(12, paddedJsonLen, true);
  view.setUint32(16, 0x4e4f534a, true);
  out.set(jsonBytes, 20);

  // Chunk 1: BIN
  const binChunkStart = 20 + paddedJsonLen;
  view.setUint32(binChunkStart, binLength, true);
  view.setUint32(binChunkStart + 4, 0x004e4942, true);
  out.set(binBytes, binChunkStart + 8);

  return {
    glbBytes: out,
    voxelCount: opaqueCoords.length,
    triangleCount: totalFaces * 2,
    materialCount: materials.length,
    paletteHex,
  };
}

function loadPngFileToImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Invalid PNG image: ${file.name}`));
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export async function convertPngFileToBloxdGlb(
  file: File,
  options: BatchConvertOptions,
  usedPaths: Set<string>
): Promise<BatchConvertedItem> {
  const { zipPath, outputFileName } = buildSafeOutputPath(file, usedPaths);
  const img = await loadPngFileToImage(file);
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;

  const maxRes = Math.max(8, Math.min(64, Math.round(options.maxResolution)));
  let gridW = srcW;
  let gridH = srcH;
  if (srcW > maxRes || srcH > maxRes) {
    const ratio = srcW / srcH;
    if (ratio >= 1) {
      gridW = maxRes;
      gridH = Math.max(1, Math.round(maxRes / ratio));
    } else {
      gridH = maxRes;
      gridW = Math.max(1, Math.round(maxRes * ratio));
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = gridW;
  canvas.height = gridH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('HTML5 Canvas 2D context is unavailable.');
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, gridW, gridH);
  ctx.drawImage(img, 0, 0, gridW, gridH);

  const imgData = ctx.getImageData(0, 0, gridW, gridH);
  const built = buildBloxdVoxelGlbFromRgba(
    imgData.data,
    gridW,
    gridH,
    outputFileName,
    options
  );

  return {
    id: `${zipPath}_${file.size}_${Math.random().toString(36).slice(2, 7)}`,
    sourceName: file.name,
    zipPath,
    outputFileName,
    sourceWidth: srcW,
    sourceHeight: srcH,
    gridWidth: gridW,
    gridHeight: gridH,
    voxelCount: built.voxelCount,
    triangleCount: built.triangleCount,
    materialCount: built.materialCount,
    paletteHex: built.paletteHex,
    glbBytes: built.glbBytes,
    previewDataUrl: canvas.toDataURL('image/png'),
    hasColor0: false,
  };
}

export function triggerBinaryDownload(bytes: Uint8Array, fileName: string, mimeType: string): void {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadModelsZip(items: BatchConvertedItem[]): Promise<number> {
  const validItems = items.filter((item) => !item.error && item.glbBytes.byteLength > 0);
  if (validItems.length === 0) {
    throw new Error('No converted .GLB models available to zip.');
  }

  const zip = new JSZip();
  for (const item of validItems) {
    zip.file(item.zipPath, item.glbBytes);
  }
  const blob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'models.zip';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
  return blob.size;
}
