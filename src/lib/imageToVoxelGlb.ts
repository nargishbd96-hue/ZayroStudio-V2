import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

export type ConverterMode = 'auto' | 'voxel' | 'skin';
export type VoxelDepthMode = 'flat' | 'beveled' | 'relief';
export type SkinArmStyle = 'classic' | 'slim';
export type SamplePresetId = 'sword' | 'shield' | 'heart' | 'skin';

export interface VoxelBuildOptions {
  resolution: number; // 16 | 24 | 32 | 48 | 64
  depthMode: VoxelDepthMode;
  thickness: number; // 1..8 voxels (max thickness)
  alphaThreshold: number; // 1..250
  removeBackground: boolean;
  bgTolerance: number; // 0..100
  roughness: number; // 0..1
  metalness: number; // 0..1
  hollowBack?: boolean;
}

export interface SkinBuildOptions {
  armStyle: SkinArmStyle;
  showOverlay: boolean;
  heroPose: boolean;
  /** Optional live canvas to bind directly as a CanvasTexture (zero-copy live painting). */
  liveTextureCanvas?: HTMLCanvasElement;
}

export interface GeneratedModelResult {
  group: THREE.Group;
  modeUsed: 'voxel' | 'skin';
  voxelCount: number;
  triangleCount: number;
  widthUnits: number;
  heightUnits: number;
  depthUnits: number;
  previewDataUrl: string;
  dispose: () => void;
}

export interface LoadedImageSource {
  image: HTMLImageElement;
  width: number;
  height: number;
  dataUrl: string;
  fileName: string;
}

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);

export function sanitizeGlbFileName(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/\.(png|jpg|jpeg|webp|gif|glb|gltf)$/i, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
  return `${cleaned || 'minecraft_3d_model'}.glb`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function validateImageFile(file: File): string | null {
  if (file.size === 0) return 'Selected image file is empty.';
  if (file.size > MAX_UPLOAD_BYTES) return 'Image is too large. Please upload a file under 15 MB.';
  const extOk = /\.(png|jpe?g|webp|gif)$/i.test(file.name);
  if (!ALLOWED_MIME_TYPES.has(file.type) && !extOk) {
    return 'Please upload a valid .PNG, .JPG, or .WebP image.';
  }
  return null;
}

export function loadImageFromDataUrl(dataUrl: string, fileName: string): Promise<LoadedImageSource> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      resolve({
        image: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        dataUrl,
        fileName,
      });
    };
    img.onerror = () => reject(new Error('Could not decode image file.'));
    img.src = dataUrl;
  });
}

export function loadImageFromFile(file: File): Promise<LoadedImageSource> {
  const err = validateImageFile(file);
  if (err) return Promise.reject(new Error(err));

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        reject(new Error('Could not read image data.'));
        return;
      }
      loadImageFromDataUrl(dataUrl, file.name).then(resolve, reject);
    };
    reader.readAsDataURL(file);
  });
}

function getImagePixelData(img: HTMLImageElement, targetW: number, targetH: number): ImageData {
  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D context is unavailable.');
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);
  return ctx.getImageData(0, 0, targetW, targetH);
}

/**
 * Detects whether an uploaded image is likely a standard Minecraft/Bloxd skin sheet
 * (64x64, 64x32, or clean HD multiples like 128x128 / 128x64 with classic transparent corner regions).
 */
export function detectMinecraftSkin(img: HTMLImageElement): boolean {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (w < 64 || h < 32) return false;
  const ratio = w / h;
  const isModernSquare = Math.abs(ratio - 1) < 0.01;
  const isLegacyWide = Math.abs(ratio - 2) < 0.01;
  if (!isModernSquare && !isLegacyWide) return false;
  if (![64, 128, 256, 512].includes(w)) return false;

  try {
    const sample = getImagePixelData(img, 64, isLegacyWide ? 32 : 64).data;
    const isTransparent = (x: number, y: number) => sample[(y * 64 + x) * 4 + 3] < 20;
    // Standard Minecraft skins have empty space in the top-left of the head row (0,0) and (24,0)
    const cornerEmpty = isTransparent(0, 0) && isTransparent(1, 0) && isTransparent(24, 0);
    const hasSolidFace =
      !isTransparent(10, 10) || !isTransparent(12, 12) || !isTransparent(22, 22);
    return cornerEmpty && hasSolidFace;
  } catch {
    return isLegacyWide;
  }
}

/**
 * Flood-fills solid background pixels starting strictly from the outer border
 * so interior pixels sharing the background color (e.g. white eyes) are preserved.
 */
function floodFillRemoveBorderBg(
  rgba: Uint8ClampedArray,
  w: number,
  h: number,
  tolerance: number
): void {
  if (tolerance <= 0) return;

  // Sample border corners to find the dominant opaque border color
  const samples: Array<[number, number, number]> = [];
  const sampleCoords: Array<[number, number]> = [
    [0, 0],
    [w - 1, 0],
    [0, h - 1],
    [w - 1, h - 1],
    [Math.floor(w / 2), 0],
    [Math.floor(w / 2), h - 1],
  ];
  for (const [sx, sy] of sampleCoords) {
    const idx = (sy * w + sx) * 4;
    if (rgba[idx + 3] > 200) {
      samples.push([rgba[idx], rgba[idx + 1], rgba[idx + 2]]);
    }
  }
  if (samples.length === 0) return;

  const refR = Math.round(samples.reduce((s, c) => s + c[0], 0) / samples.length);
  const refG = Math.round(samples.reduce((s, c) => s + c[1], 0) / samples.length);
  const refB = Math.round(samples.reduce((s, c) => s + c[2], 0) / samples.length);
  const maxDistSq = (tolerance * 4.4) ** 2;

  const visited = new Uint8Array(w * h);
  const queue: number[] = [];

  const matchesBg = (x: number, y: number): boolean => {
    const i = (y * w + x) * 4;
    if (rgba[i + 3] < 20) return true;
    const dr = rgba[i] - refR;
    const dg = rgba[i + 1] - refG;
    const db = rgba[i + 2] - refB;
    return dr * dr + dg * dg + db * db <= maxDistSq;
  };

  for (let x = 0; x < w; x++) {
    queue.push(x, (h - 1) * w + x);
  }
  for (let y = 1; y < h - 1; y++) {
    queue.push(y * w, y * w + (w - 1));
  }

  let head = 0;
  while (head < queue.length) {
    const p = queue[head++];
    if (visited[p]) continue;
    const x = p % w;
    const y = Math.floor(p / w);
    if (!matchesBg(x, y)) continue;
    visited[p] = 1;
    rgba[p * 4 + 3] = 0;

    if (x > 0 && !visited[p - 1]) queue.push(p - 1);
    if (x < w - 1 && !visited[p + 1]) queue.push(p + 1);
    if (y > 0 && !visited[p - w]) queue.push(p - w);
    if (y < h - 1 && !visited[p + w]) queue.push(p + w);
  }
}

function computeDistanceFromEmpty(opaque: Uint8Array, w: number, h: number): Uint16Array {
  const dist = new Uint16Array(w * h);
  const INF = 65535;
  const queue: number[] = [];

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      if (!opaque[p]) {
        dist[p] = 0;
        queue.push(p);
      } else {
        const onEdge = x === 0 || y === 0 || x === w - 1 || y === h - 1;
        if (onEdge) {
          dist[p] = 1;
          queue.push(p);
        } else {
          dist[p] = INF;
        }
      }
    }
  }

  let head = 0;
  while (head < queue.length) {
    const p = queue[head++];
    const d = dist[p];
    const x = p % w;
    const y = Math.floor(p / w);
    const neighbors = [
      x > 0 ? p - 1 : -1,
      x < w - 1 ? p + 1 : -1,
      y > 0 ? p - w : -1,
      y < h - 1 ? p + w : -1,
    ];
    for (const np of neighbors) {
      if (np >= 0 && dist[np] > d + 1) {
        dist[np] = d + 1;
        queue.push(np);
      }
    }
  }

  return dist;
}

function disposeGroupResources(group: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) geometries.add(mesh.geometry);
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        if (!mat) continue;
        materials.add(mat);
        const std = mat as THREE.MeshStandardMaterial;
        if (std.map) textures.add(std.map);
      }
    }
  });

  textures.forEach((t) => t.dispose());
  materials.forEach((m) => m.dispose());
  geometries.forEach((g) => g.dispose());
}

/**
 * Generates a clean, face-culled Minecraft-style 3D voxel mesh from any 2D image.
 * Uses linear vertex colors for 100% lossless .glb export with zero UV bleeding.
 */
export function buildVoxelExtrudeModel(
  source: LoadedImageSource,
  options: VoxelBuildOptions
): GeneratedModelResult {
  const res = Math.max(8, Math.min(64, Math.round(options.resolution)));
  const maxThick = Math.max(1, Math.min(10, Math.round(options.thickness)));
  const srcW = source.width || 1;
  const srcH = source.height || 1;
  const aspect = srcW / srcH;

  let gridW = res;
  let gridH = res;
  if (aspect >= 1) {
    gridW = res;
    gridH = Math.max(4, Math.round(res / aspect));
  } else {
    gridH = res;
    gridW = Math.max(4, Math.round(res * aspect));
  }

  const canvas = document.createElement('canvas');
  canvas.width = gridW;
  canvas.height = gridH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Could not initialize 2D pixel processor.');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(source.image, 0, 0, gridW, gridH);

  const imgData = ctx.getImageData(0, 0, gridW, gridH);
  const rgba = imgData.data;

  if (options.removeBackground) {
    floodFillRemoveBorderBg(rgba, gridW, gridH, options.bgTolerance);
    ctx.putImageData(imgData, 0, 0);
  }

  const previewDataUrl = canvas.toDataURL('image/png');

  const opaque = new Uint8Array(gridW * gridH);
  let minX = gridW;
  let maxX = -1;
  let minY = gridH;
  let maxY = -1;

  for (let y = 0; y < gridH; y++) {
    for (let x = 0; x < gridW; x++) {
      const i = (y * gridW + x) * 4;
      if (rgba[i + 3] >= options.alphaThreshold) {
        opaque[y * gridW + x] = 1;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  // Fallback if image is fully transparent after threshold
  if (maxX < minX || maxY < minY) {
    const emptyGroup = new THREE.Group();
    emptyGroup.name = 'EmptyVoxelModel';
    return {
      group: emptyGroup,
      modeUsed: 'voxel',
      voxelCount: 0,
      triangleCount: 0,
      widthUnits: 0,
      heightUnits: 0,
      depthUnits: 0,
      previewDataUrl,
      dispose: () => {},
    };
  }

  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;

  // Per-pixel depth layer bounds [zStart, zEnd] centered around 0
  const maxLayer = maxThick;
  const halfDepth = new Int16Array(gridW * gridH); // thickness count >= 1

  const distField =
    options.depthMode === 'beveled' ? computeDistanceFromEmpty(opaque, gridW, gridH) : null;
  let maxDist = 1;
  if (distField) {
    for (let i = 0; i < distField.length; i++) {
      if (distField[i] > maxDist) maxDist = distField[i];
    }
  }

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const p = y * gridW + x;
      if (!opaque[p]) continue;
      if (options.depthMode === 'flat') {
        halfDepth[p] = maxLayer;
      } else if (options.depthMode === 'beveled' && distField) {
        const t = Math.min(1, distField[p] / Math.max(2, Math.min(maxDist, 5)));
        halfDepth[p] = Math.max(1, Math.round(1 + (maxLayer - 1) * t));
      } else {
        // relief: brighter pixels protrude more
        const i = p * 4;
        const lum = (0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2]) / 255;
        halfDepth[p] = Math.max(1, Math.round(1 + (maxLayer - 1) * lum));
      }
    }
  }

  // Build compact 3D occupancy & color buffers indexed within crop bounds
  const zRange = maxLayer;
  const occupied = new Uint8Array(cropW * cropH * zRange);
  const voxelRgb = new Uint8Array(cropW * cropH * 3); // stored per (cx, cy)

  let voxelCount = 0;
  for (let cy = 0; cy < cropH; cy++) {
    const sy = maxY - cy; // flip Y so top of image is +Y in 3D space
    for (let cx = 0; cx < cropW; cx++) {
      const sx = minX + cx;
      const p = sy * gridW + sx;
      if (!opaque[p]) continue;

      const cIdx = (cy * cropW + cx) * 3;
      const pIdx = p * 4;
      voxelRgb[cIdx] = rgba[pIdx];
      voxelRgb[cIdx + 1] = rgba[pIdx + 1];
      voxelRgb[cIdx + 2] = rgba[pIdx + 2];

      const dCount = halfDepth[p];
      const zStart = Math.floor((zRange - dCount) / 2);
      const zEnd = zStart + dCount - 1;
      for (let z = zStart; z <= zEnd; z++) {
        occupied[(cy * cropW + cx) * zRange + z] = 1;
        voxelCount++;
      }
    }
  }

  const isFilled = (cx: number, cy: number, z: number): boolean => {
    if (cx < 0 || cx >= cropW || cy < 0 || cy >= cropH || z < 0 || z >= zRange) return false;
    return occupied[(cy * cropW + cx) * zRange + z] === 1;
  };

  // Scale model so its largest dimension is ~2.2 world units (nice Bloxd/Minecraft scale)
  const maxDim = Math.max(cropW, cropH, 1);
  const voxelSize = 2.2 / maxDim;
  const offsetX = -cropW * 0.5;
  const offsetZ = -zRange * 0.5;

  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const tempColor = new THREE.Color();

  const pushQuad = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    nx: number,
    ny: number,
    nz: number,
    r: number,
    g: number,
    b: number,
    shade: number
  ) => {
    // Convert sRGB byte values to linear space for accurate GLTF / PBR colors
    tempColor.setRGB(
      Math.min(1, (r / 255) * shade),
      Math.min(1, (g / 255) * shade),
      Math.min(1, (b / 255) * shade),
      THREE.SRGBColorSpace
    );
    const cr = tempColor.r;
    const cg = tempColor.g;
    const cb = tempColor.b;

    // Two CCW triangles: (0, 1, 2) and (0, 2, 3)
    positions.push(
      p0[0], p0[1], p0[2],
      p1[0], p1[1], p1[2],
      p2[0], p2[1], p2[2],
      p0[0], p0[1], p0[2],
      p2[0], p2[1], p2[2],
      p3[0], p3[1], p3[2]
    );
    for (let k = 0; k < 6; k++) {
      normals.push(nx, ny, nz);
      colors.push(cr, cg, cb);
    }
  };

  for (let cy = 0; cy < cropH; cy++) {
    for (let cx = 0; cx < cropW; cx++) {
      const cIdx = (cy * cropW + cx) * 3;
      const r = voxelRgb[cIdx];
      const g = voxelRgb[cIdx + 1];
      const b = voxelRgb[cIdx + 2];

      const x0 = (cx + offsetX) * voxelSize;
      const x1 = x0 + voxelSize;
      const y0 = cy * voxelSize; // flush to y = 0 ground plane
      const y1 = y0 + voxelSize;

      for (let z = 0; z < zRange; z++) {
        if (!isFilled(cx, cy, z)) continue;
        const z0 = (z + offsetZ) * voxelSize;
        const z1 = z0 + voxelSize;

        // +Z Front
        if (!isFilled(cx, cy, z + 1)) {
          pushQuad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0, 0, 1, r, g, b, 1.0);
        }
        // -Z Back
        if (!isFilled(cx, cy, z - 1)) {
          pushQuad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0, 0, -1, r, g, b, 0.96);
        }
        // +Y Top
        if (!isFilled(cx, cy + 1, z)) {
          pushQuad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], 0, 1, 0, r, g, b, 1.04);
        }
        // -Y Bottom
        if (!isFilled(cx, cy - 1, z)) {
          pushQuad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], 0, -1, 0, r, g, b, 0.86);
        }
        // +X Right
        if (!isFilled(cx + 1, cy, z)) {
          pushQuad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 1, 0, 0, r, g, b, 0.93);
        }
        // -X Left
        if (!isFilled(cx - 1, cy, z)) {
          pushQuad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0, r, g, b, 0.93);
        }
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeBoundingBox();

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: options.roughness,
    metalness: options.metalness,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'VoxelExtrudeMesh';
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  const group = new THREE.Group();
  group.name = 'MinecraftVoxelModel';
  group.add(mesh);

  const triangleCount = Math.floor(positions.length / 9);
  const widthUnits = Number((cropW * voxelSize).toFixed(2));
  const heightUnits = Number((cropH * voxelSize).toFixed(2));
  const depthUnits = Number((zRange * voxelSize).toFixed(2));

  return {
    group,
    modeUsed: 'voxel',
    voxelCount,
    triangleCount,
    widthUnits,
    heightUnits,
    depthUnits,
    previewDataUrl,
    dispose: () => disposeGroupResources(group),
  };
}

/**
 * Sets standard Minecraft 64x64 pixel-art UVs onto a Three.js BoxGeometry.
 * Face order in BoxGeometry: +X (right), -X (left), +Y (top), -Y (bottom), +Z (front), -Z (back)
 */
function applySkinBoxUVs(
  geom: THREE.BoxGeometry,
  uOrigin: number,
  vOrigin: number,
  w: number,
  h: number,
  d: number,
  texW = 64,
  texH = 64,
  mirrorX = false
): void {
  const uv = geom.attributes.uv;
  const setFace = (
    faceIdx: number,
    px: number,
    py: number,
    pw: number,
    ph: number,
    flipU = false
  ) => {
    const eps = 0.02;
    let u0 = (px + eps) / texW;
    let u1 = (px + pw - eps) / texW;
    // Canvas textures have V=1 at top, V=0 at bottom
    const vTop = 1 - (py + eps) / texH;
    const vBot = 1 - (py + ph - eps) / texH;

    if (flipU) {
      const tmp = u0;
      u0 = u1;
      u1 = tmp;
    }

    const base = faceIdx * 4;
    // Three.js BoxGeometry quad UV order: (0,1), (1,1), (0,0), (1,0)
    uv.setXY(base + 0, u0, vTop);
    uv.setXY(base + 1, u1, vTop);
    uv.setXY(base + 2, u0, vBot);
    uv.setXY(base + 3, u1, vBot);
  };

  // Standard Minecraft UV net for box (w, h, d) starting at (uOrigin, vOrigin)
  // Row 1: [empty d] [top w] [bottom w]
  // Row 2: [right d] [front w] [left d] [back w]
  if (!mirrorX) {
    setFace(0, uOrigin + d + w, vOrigin + d, d, h); // +X (character's left side)
    setFace(1, uOrigin, vOrigin + d, d, h); // -X (character's right side)
    setFace(2, uOrigin + d, vOrigin, w, d); // +Y top
    setFace(3, uOrigin + d + w, vOrigin, w, d); // -Y bottom
    setFace(4, uOrigin + d, vOrigin + d, w, h); // +Z front
    setFace(5, uOrigin + d + w + d, vOrigin + d, w, h); // -Z back
  } else {
    // Legacy 64x32 mirror for left limbs
    setFace(0, uOrigin, vOrigin + d, d, h, true);
    setFace(1, uOrigin + d + w, vOrigin + d, d, h, true);
    setFace(2, uOrigin + d, vOrigin, w, d, true);
    setFace(3, uOrigin + d + w, vOrigin, w, d, true);
    setFace(4, uOrigin + d, vOrigin + d, w, h, true);
    setFace(5, uOrigin + d + w + d, vOrigin + d, w, h, true);
  }
  uv.needsUpdate = true;
}

/**
 * Wraps a 64x64 (or legacy 64x32) Minecraft/Bloxd skin sheet onto an articulated
 * humanoid rig with BloxdCut 3D compatible bone names:
 * Head, TorsoNode, RightArm, LeftArm, RightLeg, LeftLeg, RightHand, LeftHand.
 */
export function buildMinecraftSkinRigModel(
  source: LoadedImageSource,
  options: SkinBuildOptions
): GeneratedModelResult {
  const isLegacy = Math.abs(source.width / Math.max(1, source.height) - 2) < 0.05;
  const canvasW = 64;
  const canvasH = isLegacy ? 32 : 64;

  let canvas: HTMLCanvasElement;
  if (options.liveTextureCanvas) {
    canvas = options.liveTextureCanvas;
  } else {
    canvas = document.createElement('canvas');
    canvas.width = source.width >= 64 ? source.width : canvasW;
    canvas.height = source.height >= 32 ? source.height : canvasH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize skin canvas.');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(source.image, 0, 0, canvas.width, canvas.height);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  const baseMat = new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 0.85,
    metalness: 0.04,
    alphaTest: 0.1,
    side: THREE.FrontSide,
  });

  const overlayMat = new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 0.85,
    metalness: 0.04,
    transparent: true,
    alphaTest: 0.1,
    side: THREE.DoubleSide,
  });

  const unit = 1 / 16; // 1 Minecraft pixel = 0.0625m (total height = 2.0m)
  const armPx = options.armStyle === 'slim' ? 3 : 4;
  const texH = isLegacy ? 32 : 64;
  const inflate = 0.45 * unit;

  const makePart = (
    name: string,
    wPx: number,
    hPx: number,
    dPx: number,
    u: number,
    v: number,
    mirror = false,
    isOverlay = false
  ) => {
    const pad = isOverlay ? inflate * 2 : 0;
    const geom = new THREE.BoxGeometry(wPx * unit + pad, hPx * unit + pad, dPx * unit + pad);
    applySkinBoxUVs(geom, u, v, wPx, hPx, dPx, 64, texH, mirror);
    const mesh = new THREE.Mesh(geom, isOverlay ? overlayMat : baseMat);
    mesh.name = name;
    mesh.castShadow = !isOverlay;
    mesh.receiveShadow = true;
    return mesh;
  };

  const root = new THREE.Group();
  root.name = 'MinecraftCharacterRig';

  // Torso (centered at y = 18px from ground = 1.125m)
  const torsoPivot = new THREE.Group();
  torsoPivot.name = 'TorsoNode';
  torsoPivot.position.set(0, 18 * unit, 0);
  torsoPivot.add(makePart('TorsoMesh', 8, 12, 4, 16, 16));
  if (options.showOverlay && !isLegacy) {
    torsoPivot.add(makePart('TorsoOverlay', 8, 12, 4, 16, 32, false, true));
  }
  root.add(torsoPivot);

  // Head (pivot at neck y = 24px from ground)
  const headPivot = new THREE.Group();
  headPivot.name = 'Head';
  headPivot.position.set(0, 6 * unit, 0);
  const headMesh = makePart('HeadMesh', 8, 8, 8, 0, 0);
  headMesh.position.set(0, 4 * unit, 0);
  headPivot.add(headMesh);
  if (options.showOverlay) {
    const hatMesh = makePart('HatOverlay', 8, 8, 8, 32, 0, false, true);
    hatMesh.position.set(0, 4 * unit, 0);
    headPivot.add(hatMesh);
  }
  torsoPivot.add(headPivot);

  // Right Arm (viewer's left side, character's right = -X)
  const armOffsetX = (4 + armPx * 0.5) * unit;
  const rightArmPivot = new THREE.Group();
  rightArmPivot.name = 'RightArm';
  rightArmPivot.position.set(-armOffsetX, 4 * unit, 0);
  const rightArmMesh = makePart('RightArmMesh', armPx, 12, 4, 40, 16);
  rightArmMesh.position.set(0, -4 * unit, 0);
  rightArmPivot.add(rightArmMesh);
  if (options.showOverlay && !isLegacy) {
    const rSleeve = makePart('RightSleeveOverlay', armPx, 12, 4, 40, 32, false, true);
    rSleeve.position.set(0, -4 * unit, 0);
    rightArmPivot.add(rSleeve);
  }
  const rightHandAnchor = new THREE.Group();
  rightHandAnchor.name = 'RightHand';
  rightHandAnchor.position.set(0, -9.5 * unit, 0);
  rightArmPivot.add(rightHandAnchor);
  torsoPivot.add(rightArmPivot);

  // Left Arm (viewer's right side, character's left = +X)
  const leftArmPivot = new THREE.Group();
  leftArmPivot.name = 'LeftArm';
  leftArmPivot.position.set(armOffsetX, 4 * unit, 0);
  const leftArmMesh = isLegacy
    ? makePart('LeftArmMesh', armPx, 12, 4, 40, 16, true)
    : makePart('LeftArmMesh', armPx, 12, 4, 32, 48);
  leftArmMesh.position.set(0, -4 * unit, 0);
  leftArmPivot.add(leftArmMesh);
  if (options.showOverlay && !isLegacy) {
    const lSleeve = makePart('LeftSleeveOverlay', armPx, 12, 4, 48, 48, false, true);
    lSleeve.position.set(0, -4 * unit, 0);
    leftArmPivot.add(lSleeve);
  }
  const leftHandAnchor = new THREE.Group();
  leftHandAnchor.name = 'LeftHand';
  leftHandAnchor.position.set(0, -9.5 * unit, 0);
  leftArmPivot.add(leftHandAnchor);
  torsoPivot.add(leftArmPivot);

  // Right Leg (pivot at hip y = 12px)
  const rightLegPivot = new THREE.Group();
  rightLegPivot.name = 'RightLeg';
  rightLegPivot.position.set(-2 * unit, 12 * unit, 0);
  const rightLegMesh = makePart('RightLegMesh', 4, 12, 4, 0, 16);
  rightLegMesh.position.set(0, -6 * unit, 0);
  rightLegPivot.add(rightLegMesh);
  if (options.showOverlay && !isLegacy) {
    const rPants = makePart('RightPantsOverlay', 4, 12, 4, 0, 32, false, true);
    rPants.position.set(0, -6 * unit, 0);
    rightLegPivot.add(rPants);
  }
  root.add(rightLegPivot);

  // Left Leg (pivot at hip y = 12px)
  const leftLegPivot = new THREE.Group();
  leftLegPivot.name = 'LeftLeg';
  leftLegPivot.position.set(2 * unit, 12 * unit, 0);
  const leftLegMesh = isLegacy
    ? makePart('LeftLegMesh', 4, 12, 4, 0, 16, true)
    : makePart('LeftLegMesh', 4, 12, 4, 16, 48);
  leftLegMesh.position.set(0, -6 * unit, 0);
  leftLegPivot.add(leftLegMesh);
  if (options.showOverlay && !isLegacy) {
    const lPants = makePart('LeftPantsOverlay', 4, 12, 4, 0, 48, false, true);
    lPants.position.set(0, -6 * unit, 0);
    leftLegPivot.add(lPants);
  }
  root.add(leftLegPivot);

  if (options.heroPose) {
    headPivot.rotation.set(-0.04, 0.14, 0);
    rightArmPivot.rotation.set(-0.28, 0, -0.14);
    leftArmPivot.rotation.set(0.22, 0, 0.12);
    rightLegPivot.rotation.set(0.16, 0, 0);
    leftLegPivot.rotation.set(-0.16, 0, 0);
  }

  let triangleCount = 0;
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      const idx = m.geometry.index;
      triangleCount += idx ? idx.count / 3 : (m.geometry.attributes.position?.count || 0) / 3;
    }
  });

  // Skip generating a thumbnail data URL when binding a live painting canvas
  let previewDataUrl = '';
  if (!options.liveTextureCanvas) {
    const previewCanvas = document.createElement('canvas');
    previewCanvas.width = canvasW;
    previewCanvas.height = canvasH;
    const pCtx = previewCanvas.getContext('2d');
    if (pCtx) {
      pCtx.imageSmoothingEnabled = false;
      pCtx.drawImage(canvas, 0, 0, canvasW, canvasH);
    }
    previewDataUrl = previewCanvas.toDataURL('image/png');
  }

  return {
    group: root,
    modeUsed: 'skin',
    voxelCount: 6,
    triangleCount: Math.round(triangleCount),
    widthUnits: Number(((8 + armPx * 2) * unit).toFixed(2)),
    heightUnits: Number((32 * unit).toFixed(2)),
    depthUnits: Number((8 * unit).toFixed(2)),
    previewDataUrl,
    dispose: () => disposeGroupResources(root),
  };
}

/**
 * Generates crisp procedural pixel-art starter samples on HTML5 Canvas
 * so users can immediately test the 2D-to-3D converter with zero external assets.
 */
export function createSamplePreset(preset: SamplePresetId): Promise<LoadedImageSource> {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.reject(new Error('Canvas context unavailable.'));
  ctx.imageSmoothingEnabled = false;

  const px = (x: number, y: number, color: string, w = 1, h = 1) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };

  if (preset === 'sword') {
    canvas.width = 16;
    canvas.height = 16;
    // Cyber Diamond Energy Sword (diagonal)
    const rows = [
      '..............XX',
      '.............XBX',
      '............XBBX',
      '...........XBCBX',
      '..........XBCBX.',
      '.........XBCBX..',
      '........XBCBX...',
      '.......XBCBX....',
      '..GG..XBCBX.....',
      '..GGGXBCBX......',
      '...GGEGGX.......',
      '....GDDG........',
      '...GDDGGG.......',
      '..GDD...G.......',
      '.RDD............',
      '.RR.............',
    ];
    const palette: Record<string, string> = {
      X: '#0e3746',
      B: '#00d8ff',
      C: '#a8f6ff',
      G: '#f5b041',
      E: '#ffd97a',
      D: '#5b3a29',
      R: '#8b4513',
    };
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch !== '.' && palette[ch]) px(x, y, palette[ch]);
      }
    });
    return loadImageFromDataUrl(canvas.toDataURL('image/png'), 'cyber_diamond_sword.png');
  }

  if (preset === 'shield') {
    canvas.width = 16;
    canvas.height = 16;
    const rows = [
      '..XXXXXXXXXXXX..',
      '.XGGGGGGGGGGGGX.',
      '.XGBBBBBBBBBBGX.',
      '.XGBCCCBBCCCBGX.',
      '.XGBCCCCCCCCC GX'.replace(' ', 'B'),
      '.XGBBBCBBCCBBGX.',
      '.XGBBBCCCCBBBGX.',
      '.XGBBBBCCBBBBGX.',
      '..XGBBBBBBBBGX..',
      '..XGBBEEEEBBGX..',
      '...XGBBBBBBGX...',
      '...XGBBBBBBGX...',
      '....XGBBBBGX....',
      '.....XGBBGX.....',
      '......XGGX......',
      '.......XX.......',
    ];
    const palette: Record<string, string> = {
      X: '#1a2230',
      G: '#cbd5e1',
      B: '#1e3a5f',
      C: '#00e5ff',
      E: '#10b981',
    };
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch !== '.' && palette[ch]) px(x, y, palette[ch]);
      }
    });
    return loadImageFromDataUrl(canvas.toDataURL('image/png'), 'aegis_cyber_shield.png');
  }

  if (preset === 'heart') {
    canvas.width = 16;
    canvas.height = 16;
    const rows = [
      '................',
      '..XXXX....XXXX..',
      '.XRRRRX..XRRRRX.',
      'XRWWWRRXXRRRRRRX',
      'XRWWRRRRRRRRRDDX',
      'XRWRRRRRRRRRDDDX',
      'XRRRRRRRRRRDDDDX',
      'XRRRRRRRRRDDDDDX',
      '.XRRRRRRRDDDDDX.',
      '..XRRRRRDDDDDX..',
      '...XRRRDDDDDX...',
      '....XRDDDDDX....',
      '.....XDDDDX.....',
      '......XDDX......',
      '.......XX.......',
      '................',
    ];
    const palette: Record<string, string> = {
      X: '#3b0712',
      R: '#f43f5e',
      W: '#ffe4e6',
      D: '#be123c',
    };
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch !== '.' && palette[ch]) px(x, y, palette[ch]);
      }
    });
    return loadImageFromDataUrl(canvas.toDataURL('image/png'), 'ruby_pixel_heart.png');
  }

  // Sample 64x64 tactical hero skin (Black Tracer style)
  canvas.width = 64;
  canvas.height = 64;
  // Head base (8x8x8 at 0,0)
  px(8, 0, '#18202c', 8, 8); // top
  px(16, 0, '#1e293b', 8, 8); // bottom
  px(0, 8, '#1e293b', 8, 8); // right
  px(16, 8, '#1e293b', 8, 8); // left
  px(24, 8, '#141b25', 8, 8); // back
  px(8, 8, '#d4a373', 8, 8); // face skin
  px(8, 8, '#1e293b', 8, 3); // tactical helmet top
  px(8, 11, '#0f172a', 8, 2); // visor band
  px(9, 11, '#00e5ff', 2, 1); // left glowing eye
  px(13, 11, '#00e5ff', 2, 1); // right glowing eye
  // Hat overlay (32,0)
  px(40, 0, '#00e5ff', 8, 1);
  px(40, 8, '#0b111b', 8, 2);
  px(41, 9, '#10b981', 6, 1);

  // Torso (8x12x4 at 16,16)
  px(20, 16, '#1f2937', 8, 4); // top
  px(28, 16, '#111827', 8, 4); // bottom
  px(16, 20, '#1f2937', 4, 12); // right
  px(20, 20, '#1f2937', 8, 12); // front armor
  px(21, 21, '#334155', 6, 6); // chest plate
  px(23, 23, '#00e5ff', 2, 2); // core emblem
  px(20, 28, '#0f172a', 8, 2); // belt
  px(23, 28, '#10b981', 2, 2); // buckle
  px(28, 20, '#1f2937', 4, 12); // left
  px(32, 20, '#17202e', 8, 12); // back
  px(34, 22, '#00e5ff', 4, 1); // back strip

  // Right arm (4x12x4 at 40,16)
  px(44, 16, '#334155', 4, 4);
  px(48, 16, '#d4a373', 4, 4);
  px(40, 20, '#1f2937', 16, 12);
  px(40, 28, '#0f172a', 16, 4); // gloves
  px(45, 23, '#00e5ff', 2, 1); // shoulder stripe

  // Left arm (4x12x4 at 32,48)
  px(36, 48, '#334155', 4, 4);
  px(40, 48, '#d4a373', 4, 4);
  px(32, 52, '#1f2937', 16, 12);
  px(32, 60, '#0f172a', 16, 4); // gloves
  px(37, 55, '#10b981', 2, 1); // shoulder stripe

  // Right leg (4x12x4 at 0,16)
  px(4, 16, '#111827', 4, 4);
  px(8, 16, '#090d16', 4, 4);
  px(0, 20, '#111827', 16, 12);
  px(0, 28, '#1f2937', 16, 4); // boots
  px(5, 24, '#334155', 2, 2); // knee pad

  // Left leg (4x12x4 at 16,48)
  px(20, 48, '#111827', 4, 4);
  px(24, 48, '#090d16', 4, 4);
  px(16, 52, '#111827', 16, 12);
  px(16, 60, '#1f2937', 16, 4); // boots
  px(21, 56, '#334155', 2, 2); // knee pad

  return loadImageFromDataUrl(canvas.toDataURL('image/png'), 'black_tracer_skin.png');
}

/**
 * Exports any Three.js Object3D into a standard binary .glb file and triggers download.
 */
export async function exportObjectAsGlb(object: THREE.Object3D, fileName: string): Promise<number> {
  const exporter = new GLTFExporter();
  const safeName = sanitizeGlbFileName(fileName);

  const arrayBuffer = await new Promise<ArrayBuffer>((resolve, reject) => {
    exporter.parse(
      object,
      (result) => {
        if (result instanceof ArrayBuffer) {
          resolve(result);
        } else {
          const json = JSON.stringify(result);
          resolve(new TextEncoder().encode(json).buffer);
        }
      },
      (err) => reject(err instanceof Error ? err : new Error('Failed to export .GLB model.')),
      { binary: true, onlyVisible: true }
    );
  });

  const blob = new Blob([arrayBuffer], { type: 'model/gltf-binary' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safeName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return arrayBuffer.byteLength;
}
