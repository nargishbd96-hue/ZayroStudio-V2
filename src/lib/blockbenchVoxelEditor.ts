import * as THREE from 'three';
import type { LoadedImageSource, VoxelDepthMode } from './imageToVoxelGlb';

/** Standard Blockbench / Minecraft scale: 16 units = 1.0 meter. */
export const BLOCKBENCH_UNIT_M = 1 / 16;

export interface BlockbenchCube {
  id: string;
  name: string;
  /** Center position [x, y, z] in Blockbench grid units (y=0 is floor plane). */
  position: [number, number, number];
  /** Box dimensions [width, height, depth] in Blockbench grid units. */
  size: [number, number, number];
  /** Euler rotation [rx, ry, rz] in degrees. */
  rotation: [number, number, number];
  color: string;
  roughness: number;
  metalness: number;
  visible: boolean;
}

export interface BlockbenchImageImportOptions {
  resolution: number;
  depthMode: VoxelDepthMode;
  thickness: number;
  alphaThreshold: number;
  removeBackground: boolean;
  bgTolerance: number;
  roughness: number;
  metalness: number;
  mergeRuns: boolean;
}

let cubeSeq = 1;
export function nextBlockbenchCubeId(prefix = 'cube'): string {
  cubeSeq += 1;
  return `${prefix}_${Date.now().toString(36)}_${cubeSeq}`;
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
  );
}

export function roundSnap(value: number, step: number): number {
  if (step <= 0) return Number(value.toFixed(3));
  return Number((Math.round(value / step) * step).toFixed(3));
}

function floodRemoveBorderBackground(
  rgba: Uint8ClampedArray,
  w: number,
  h: number,
  tolerance: number
): void {
  if (tolerance <= 0) return;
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
      } else if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
        dist[p] = 1;
        queue.push(p);
      } else {
        dist[p] = INF;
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

/**
 * Converts a 2D image into editable Blockbench Cube elements.
 * Supports either Smart Run Merging (fast box modeling, e.g. bars per color/depth run)
 * or Per-Pixel Cubes (1 voxel = 1 cube for voxel sculpting).
 */
export function convertImageToBlockbenchCubes(
  source: LoadedImageSource,
  options: BlockbenchImageImportOptions
): { cubes: BlockbenchCube[]; palette: string[] } {
  const res = Math.max(8, Math.min(48, Math.round(options.resolution)));
  const maxThick = Math.max(1, Math.min(8, Math.round(options.thickness)));
  const srcW = source.width || 1;
  const srcH = source.height || 1;
  const aspect = srcW / srcH;

  const gridW = aspect >= 1 ? res : Math.max(4, Math.round(res * aspect));
  const gridH = aspect >= 1 ? Math.max(4, Math.round(res / aspect)) : res;

  const canvas = document.createElement('canvas');
  canvas.width = gridW;
  canvas.height = gridH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D context unavailable.');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(source.image, 0, 0, gridW, gridH);

  const imgData = ctx.getImageData(0, 0, gridW, gridH);
  const rgba = imgData.data;

  if (options.removeBackground) {
    floodRemoveBorderBackground(rgba, gridW, gridH, options.bgTolerance);
  }

  const opaque = new Uint8Array(gridW * gridH);
  let minX = gridW;
  let maxX = -1;
  let minY = gridH;
  let maxY = -1;
  const colorCounts = new Map<string, number>();

  for (let y = 0; y < gridH; y++) {
    for (let x = 0; x < gridW; x++) {
      const i = (y * gridW + x) * 4;
      if (rgba[i + 3] >= options.alphaThreshold) {
        opaque[y * gridW + x] = 1;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        const hex = rgbToHex(rgba[i], rgba[i + 1], rgba[i + 2]);
        colorCounts.set(hex, (colorCounts.get(hex) ?? 0) + 1);
      }
    }
  }

  const palette = Array.from(colorCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 18)
    .map(([hex]) => hex);

  if (maxX < minX || maxY < minY) {
    return { cubes: [], palette };
  }

  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;

  const depthMap = new Int16Array(gridW * gridH);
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
        depthMap[p] = maxThick;
      } else if (options.depthMode === 'beveled' && distField) {
        const t = Math.min(1, distField[p] / Math.max(2, Math.min(maxDist, 5)));
        depthMap[p] = Math.max(1, Math.round(1 + (maxThick - 1) * t));
      } else {
        const i = p * 4;
        const lum = (0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2]) / 255;
        depthMap[p] = Math.max(1, Math.round(1 + (maxThick - 1) * lum));
      }
    }
  }

  const cubes: BlockbenchCube[] = [];
  const halfCropW = cropW * 0.5;
  let partNum = 1;

  // Center X around 0, Y starts at ground (0.5, 1.5, ...), Z centered around 0
  if (options.mergeRuns) {
    // Horizontal run-length greedy merge on each row for super responsive Blockbench cube editing!
    for (let cy = 0; cy < cropH; cy++) {
      const sy = maxY - cy;
      let cx = 0;
      while (cx < cropW) {
        const sx = minX + cx;
        const p = sy * gridW + sx;
        if (!opaque[p]) {
          cx++;
          continue;
        }
        const i = p * 4;
        const hex = rgbToHex(rgba[i], rgba[i + 1], rgba[i + 2]);
        const d = depthMap[p];
        let runLen = 1;
        while (cx + runLen < cropW) {
          const np = sy * gridW + (minX + cx + runLen);
          if (!opaque[np]) break;
          const ni = np * 4;
          const nHex = rgbToHex(rgba[ni], rgba[ni + 1], rgba[ni + 2]);
          if (nHex !== hex || depthMap[np] !== d) break;
          runLen++;
        }

        const centerX = Number((cx + runLen * 0.5 - halfCropW).toFixed(3));
        const centerY = Number((cy + 0.5).toFixed(3));
        cubes.push({
          id: nextBlockbenchCubeId('part'),
          name: `part_${partNum++}`,
          position: [centerX, centerY, 0],
          size: [runLen, 1, d],
          rotation: [0, 0, 0],
          color: hex,
          roughness: options.roughness,
          metalness: options.metalness,
          visible: true,
        });
        cx += runLen;
      }
    }
  } else {
    // Strict per-pixel cubes capped at 1200 cubes to preserve 60fps interaction
    const maxCubes = 1200;
    for (let cy = 0; cy < cropH && cubes.length < maxCubes; cy++) {
      const sy = maxY - cy;
      for (let cx = 0; cx < cropW && cubes.length < maxCubes; cx++) {
        const sx = minX + cx;
        const p = sy * gridW + sx;
        if (!opaque[p]) continue;
        const i = p * 4;
        const hex = rgbToHex(rgba[i], rgba[i + 1], rgba[i + 2]);
        const d = depthMap[p];
        cubes.push({
          id: nextBlockbenchCubeId('vox'),
          name: `voxel_${partNum++}`,
          position: [Number((cx + 0.5 - halfCropW).toFixed(3)), Number((cy + 0.5).toFixed(3)), 0],
          size: [1, 1, d],
          rotation: [0, 0, 0],
          color: hex,
          roughness: options.roughness,
          metalness: options.metalness,
          visible: true,
        });
      }
    }
  }

  return { cubes, palette };
}

export function createBlockbenchStarter(
  preset: 'sword-cubes' | 'robot-buddy' | 'crate' | 'empty'
): { cubes: BlockbenchCube[]; palette: string[]; name: string } {
  if (preset === 'empty') {
    return {
      name: 'custom_blockbench_model',
      palette: ['#00e5ff', '#10b981', '#f59e0b', '#f43f5e', '#e2e8f0', '#334155', '#1e293b', '#8b5cf6'],
      cubes: [
        {
          id: nextBlockbenchCubeId('base'),
          name: 'base_cube',
          position: [0, 2, 0],
          size: [4, 4, 4],
          rotation: [0, 0, 0],
          color: '#00e5ff',
          roughness: 0.65,
          metalness: 0.12,
          visible: true,
        },
      ],
    };
  }

  if (preset === 'crate') {
    return {
      name: 'tactical_supply_crate',
      palette: ['#8b5a2b', '#a47148', '#5c3a21', '#00e5ff', '#334155', '#cbd5e1', '#f59e0b'],
      cubes: [
        {
          id: nextBlockbenchCubeId('crate'),
          name: 'crate_core',
          position: [0, 6, 0],
          size: [10, 10, 10],
          rotation: [0, 0, 0],
          color: '#8b5a2b',
          roughness: 0.85,
          metalness: 0.04,
          visible: true,
        },
        {
          id: nextBlockbenchCubeId('crate'),
          name: 'rim_bottom',
          position: [0, 0.5, 0],
          size: [12, 1, 12],
          rotation: [0, 0, 0],
          color: '#334155',
          roughness: 0.45,
          metalness: 0.65,
          visible: true,
        },
        {
          id: nextBlockbenchCubeId('crate'),
          name: 'rim_top',
          position: [0, 11.5, 0],
          size: [12, 1, 12],
          rotation: [0, 0, 0],
          color: '#334155',
          roughness: 0.45,
          metalness: 0.65,
          visible: true,
        },
        {
          id: nextBlockbenchCubeId('crate'),
          name: 'corner_trim_front',
          position: [0, 6, 5.2],
          size: [11, 2, 1],
          rotation: [0, 0, 45],
          color: '#5c3a21',
          roughness: 0.8,
          metalness: 0.08,
          visible: true,
        },
        {
          id: nextBlockbenchCubeId('crate'),
          name: 'energy_lock',
          position: [0, 6, 5.7],
          size: [3, 3, 1],
          rotation: [0, 0, 0],
          color: '#00e5ff',
          roughness: 0.25,
          metalness: 0.2,
          visible: true,
        },
      ],
    };
  }

  if (preset === 'robot-buddy') {
    return {
      name: 'mini_voxel_drone',
      palette: ['#e2e8f0', '#334155', '#0f172a', '#00e5ff', '#10b981', '#f59e0b'],
      cubes: [
        {
          id: nextBlockbenchCubeId('bot'),
          name: 'foot_left',
          position: [-2, 1, 0],
          size: [3, 2, 4],
          rotation: [0, 0, 0],
          color: '#334155',
          roughness: 0.6,
          metalness: 0.35,
          visible: true,
        },
        {
          id: nextBlockbenchCubeId('bot'),
          name: 'foot_right',
          position: [2, 1, 0],
          size: [3, 2, 4],
          rotation: [0, 0, 0],
          color: '#334155',
          roughness: 0.6,
          metalness: 0.35,
          visible: true,
        },
        {
          id: nextBlockbenchCubeId('bot'),
          name: 'body_chassis',
          position: [0, 5.5, 0],
          size: [7, 7, 5],
          rotation: [0, 0, 0],
          color: '#e2e8f0',
          roughness: 0.45,
          metalness: 0.25,
          visible: true,
        },
        {
          id: nextBlockbenchCubeId('bot'),
          name: 'chest_core',
          position: [0, 5.5, 2.7],
          size: [3, 3, 0.8],
          rotation: [0, 0, 0],
          color: '#00e5ff',
          roughness: 0.2,
          metalness: 0.15,
          visible: true,
        },
        {
          id: nextBlockbenchCubeId('bot'),
          name: 'head_shell',
          position: [0, 11.5, 0],
          size: [6, 5, 5],
          rotation: [0, 0, 0],
          color: '#e2e8f0',
          roughness: 0.4,
          metalness: 0.25,
          visible: true,
        },
        {
          id: nextBlockbenchCubeId('bot'),
          name: 'visor',
          position: [0, 11.5, 2.6],
          size: [4.5, 2, 0.6],
          rotation: [0, 0, 0],
          color: '#0f172a',
          roughness: 0.2,
          metalness: 0.6,
          visible: true,
        },
        {
          id: nextBlockbenchCubeId('bot'),
          name: 'antenna',
          position: [0, 15.5, 0],
          size: [1, 3, 1],
          rotation: [0, 0, 0],
          color: '#10b981',
          roughness: 0.35,
          metalness: 0.5,
          visible: true,
        },
      ],
    };
  }

  // sword-cubes default composite multi-part Blockbench weapon
  return {
    name: 'blockbench_plasma_blade',
    palette: ['#00e5ff', '#a8f6ff', '#0e3746', '#f5b041', '#5b3a29', '#cbd5e1', '#1e293b'],
    cubes: [
      {
        id: nextBlockbenchCubeId('hilt'),
        name: 'pommel',
        position: [0, 1, 0],
        size: [3, 2, 2],
        rotation: [0, 0, 0],
        color: '#f5b041',
        roughness: 0.35,
        metalness: 0.7,
        visible: true,
      },
      {
        id: nextBlockbenchCubeId('hilt'),
        name: 'grip',
        position: [0, 4.5, 0],
        size: [2, 5, 1.5],
        rotation: [0, 0, 0],
        color: '#5b3a29',
        roughness: 0.85,
        metalness: 0.05,
        visible: true,
      },
      {
        id: nextBlockbenchCubeId('guard'),
        name: 'crossguard',
        position: [0, 7.5, 0],
        size: [8, 1.5, 2.5],
        rotation: [0, 0, 0],
        color: '#f5b041',
        roughness: 0.32,
        metalness: 0.75,
        visible: true,
      },
      {
        id: nextBlockbenchCubeId('guard'),
        name: 'guard_wing_left',
        position: [-4.5, 8.2, 0],
        size: [2, 2, 2],
        rotation: [0, 0, 20],
        color: '#cbd5e1',
        roughness: 0.35,
        metalness: 0.7,
        visible: true,
      },
      {
        id: nextBlockbenchCubeId('guard'),
        name: 'guard_wing_right',
        position: [4.5, 8.2, 0],
        size: [2, 2, 2],
        rotation: [0, 0, -20],
        color: '#cbd5e1',
        roughness: 0.35,
        metalness: 0.7,
        visible: true,
      },
      {
        id: nextBlockbenchCubeId('blade'),
        name: 'blade_core',
        position: [0, 14, 0],
        size: [2.5, 11.5, 1],
        rotation: [0, 0, 0],
        color: '#a8f6ff',
        roughness: 0.25,
        metalness: 0.2,
        visible: true,
      },
      {
        id: nextBlockbenchCubeId('blade'),
        name: 'blade_edge_left',
        position: [-1.5, 13.5, 0],
        size: [1, 10.5, 0.7],
        rotation: [0, 0, 0],
        color: '#00e5ff',
        roughness: 0.3,
        metalness: 0.4,
        visible: true,
      },
      {
        id: nextBlockbenchCubeId('blade'),
        name: 'blade_edge_right',
        position: [1.5, 13.5, 0],
        size: [1, 10.5, 0.7],
        rotation: [0, 0, 0],
        color: '#00e5ff',
        roughness: 0.3,
        metalness: 0.4,
        visible: true,
      },
      {
        id: nextBlockbenchCubeId('blade'),
        name: 'blade_tip',
        position: [0, 20.5, 0],
        size: [2, 2, 0.8],
        rotation: [0, 0, 45],
        color: '#a8f6ff',
        roughness: 0.22,
        metalness: 0.35,
        visible: true,
      },
    ],
  };
}

/**
 * Builds a clean, exportable Three.js Group from Blockbench cubes.
 * Shares materials across identical (color, roughness, metalness) pairs to keep draw calls & GLB material count compact.
 */
export function buildBlockbenchExportGroup(
  cubes: BlockbenchCube[],
  options?: { bloxdGripTransform?: boolean; modelName?: string }
): THREE.Group {
  const root = new THREE.Group();
  root.name = options?.modelName || 'BlockbenchModel';

  const container = new THREE.Group();
  container.name = 'ModelPivot';

  const matCache = new Map<string, THREE.MeshStandardMaterial>();
  const getMat = (color: string, roughness: number, metalness: number) => {
    const key = `${color.toLowerCase()}|${roughness.toFixed(2)}|${metalness.toFixed(2)}`;
    let m = matCache.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({
        color: new THREE.Color(color),
        roughness,
        metalness,
      });
      matCache.set(key, m);
    }
    return m;
  };

  for (const cube of cubes) {
    if (!cube.visible) continue;
    const w = Math.max(0.05, cube.size[0]) * BLOCKBENCH_UNIT_M;
    const h = Math.max(0.05, cube.size[1]) * BLOCKBENCH_UNIT_M;
    const d = Math.max(0.05, cube.size[2]) * BLOCKBENCH_UNIT_M;

    const geom = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geom, getMat(cube.color, cube.roughness, cube.metalness));
    mesh.name = cube.name || cube.id;
    mesh.position.set(
      cube.position[0] * BLOCKBENCH_UNIT_M,
      cube.position[1] * BLOCKBENCH_UNIT_M,
      cube.position[2] * BLOCKBENCH_UNIT_M
    );
    mesh.rotation.set(
      THREE.MathUtils.degToRad(cube.rotation[0]),
      THREE.MathUtils.degToRad(cube.rotation[1]),
      THREE.MathUtils.degToRad(cube.rotation[2])
    );
    container.add(mesh);
  }

  if (options?.bloxdGripTransform) {
    // Center around origin & apply standard Bloxd.io Y=45deg, Z=15deg held grip
    const box = new THREE.Box3().setFromObject(container);
    const center = box.getCenter(new THREE.Vector3());
    container.position.sub(center);
    container.rotation.set(0, THREE.MathUtils.degToRad(45), THREE.MathUtils.degToRad(15));
  }

  root.add(container);
  return root;
}
