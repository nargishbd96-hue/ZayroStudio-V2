import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Box,
  Flame,
  Globe,
  Layers,
  Moon,
  RotateCcw,
  Sparkles,
  Sun,
  Sunrise,
} from 'lucide-react';
import { createStarterDemoPackInputs, vibrantTintToDataUrl } from '../lib/bloxdPackGenerator';

export type PackPreviewMode = 'single' | 'world';
export type PackWorldLighting = 'day' | 'sunset' | 'night' | 'end-void';

export type PreviewBlockId =
  | 'grass'
  | 'pine_grass'
  | 'crafting_table'
  | 'furnace'
  | 'chest'
  | 'moonstone_chest'
  | 'log_maple'
  | 'planks_maple'
  | 'planks_cherry'
  | 'apple_barrel'
  | 'bread_barrel'
  | 'diamond_block'
  | 'diamond_ore'
  | 'glass'
  | 'leaves';

interface BlockFaceSpec {
  id: PreviewBlockId;
  label: string;
  right: string; // +X
  left: string; // -X
  top: string; // +Y
  bottom: string; // -Y
  front: string; // +Z
  back: string; // -Z
  transparent?: boolean;
  alphaTest?: number;
}

export const PREVIEW_BLOCK_SPECS: BlockFaceSpec[] = [
  {
    id: 'grass',
    label: 'Grass Block',
    right: 'grass_block_side.png',
    left: 'grass_block_side.png',
    top: 'grass_top.png',
    bottom: 'dirt.png',
    front: 'grass_block_side.png',
    back: 'grass_block_side.png',
  },
  {
    id: 'pine_grass',
    label: 'Pine Grass',
    right: 'pine_grass_block_side.png',
    left: 'pine_grass_block_side.png',
    top: 'pine_grass.png',
    bottom: 'dirt.png',
    front: 'pine_grass_block_side.png',
    back: 'pine_grass_block_side.png',
  },
  {
    id: 'crafting_table',
    label: 'Crafting Table',
    right: 'crafting_table_side.png',
    left: 'crafting_table_side.png',
    top: 'crafting_table_top.png',
    bottom: 'planks_maple.png',
    front: 'crafting_table_side.png',
    back: 'crafting_table_side.png',
  },
  {
    id: 'furnace',
    label: 'Furnace',
    right: 'furnace_side.png',
    left: 'furnace_side.png',
    top: 'furnace_top.png',
    bottom: 'furnace_top.png',
    front: 'furnace_front.png',
    back: 'furnace_side.png',
  },
  {
    id: 'chest',
    label: 'Wooden Chest',
    right: 'chest_side.png',
    left: 'chest_side.png',
    top: 'chest_top.png',
    bottom: 'chest_top.png',
    front: 'chest_front.png',
    back: 'chest_back.png',
  },
  {
    id: 'moonstone_chest',
    label: 'Moonstone Chest',
    right: 'moonstone_chest_side.png',
    left: 'moonstone_chest_side.png',
    top: 'moonstone_chest_top.png',
    bottom: 'moonstone_chest_bottom.png',
    front: 'moonstone_chest_front.png',
    back: 'moonstone_chest_back.png',
  },
  {
    id: 'log_maple',
    label: 'Maple Log',
    right: 'log_maple.png',
    left: 'log_maple.png',
    top: 'log_maple.png',
    bottom: 'log_maple.png',
    front: 'log_maple.png',
    back: 'log_maple.png',
  },
  {
    id: 'planks_maple',
    label: 'Maple Planks',
    right: 'planks_maple.png',
    left: 'planks_maple.png',
    top: 'planks_maple.png',
    bottom: 'planks_maple.png',
    front: 'planks_maple.png',
    back: 'planks_maple.png',
  },
  {
    id: 'planks_cherry',
    label: 'Cherry Planks',
    right: 'planks_cherry.png',
    left: 'planks_cherry.png',
    top: 'planks_cherry.png',
    bottom: 'planks_cherry.png',
    front: 'planks_cherry.png',
    back: 'planks_cherry.png',
  },
  {
    id: 'apple_barrel',
    label: 'Apple Barrel',
    right: 'apple_block_side.png',
    left: 'apple_block_side.png',
    top: 'apple_block_top.png',
    bottom: 'apple_block_bottom.png',
    front: 'apple_block_side.png',
    back: 'apple_block_side.png',
  },
  {
    id: 'bread_barrel',
    label: 'Bread Barrel',
    right: 'bread_block_side.png',
    left: 'bread_block_side.png',
    top: 'bread_block_top.png',
    bottom: 'bread_block_bottom.png',
    front: 'bread_block_front.png',
    back: 'bread_block_back.png',
  },
  {
    id: 'diamond_block',
    label: 'Diamond Block',
    right: 'diamond_block.png',
    left: 'diamond_block.png',
    top: 'diamond_block.png',
    bottom: 'diamond_block.png',
    front: 'diamond_block.png',
    back: 'diamond_block.png',
  },
  {
    id: 'diamond_ore',
    label: 'Diamond Ore',
    right: 'diamond_ore.png',
    left: 'diamond_ore.png',
    top: 'diamond_ore.png',
    bottom: 'diamond_ore.png',
    front: 'diamond_ore.png',
    back: 'diamond_ore.png',
  },
  {
    id: 'glass',
    label: 'Glass Block',
    right: 'glass.png',
    left: 'glass.png',
    top: 'glass.png',
    bottom: 'glass.png',
    front: 'glass.png',
    back: 'glass.png',
    transparent: true,
  },
  {
    id: 'leaves',
    label: 'Maple Leaves',
    right: 'leaves_maple.png',
    left: 'leaves_maple.png',
    top: 'leaves_maple.png',
    bottom: 'leaves_maple.png',
    front: 'leaves_maple.png',
    back: 'leaves_maple.png',
    alphaTest: 0.45,
  },
];

// Fallback alias keys when user loads external .zip packs with alternative filenames
const TEXTURE_ALIAS_FALLBACKS: Record<string, string[]> = {
  'grass_top.png': ['grass.png', 'grass_block.png'],
  'grass_block_side.png': ['grass_side.png'],
  'grass_side.png': ['grass_block_side.png'],
  'pine_grass_block_side.png': ['pine_grass_side.png', 'grass_block_side.png'],
  'pine_grass.png': ['pine_grass_block.png', 'grass_top.png'],
  'furnace_front_on.png': ['furnace_front.png'],
  'log_maple.png': ['log_oak.png', 'oak_log.png', 'log.png'],
  'planks_maple.png': ['oak_planks.png', 'planks_oak.png', 'planks.png'],
  'leaves_maple.png': ['leaves_oak.png', 'oak_leaves.png', 'leaves.png'],
  'stonebrick.png': ['stone_bricks.png', 'stone_brick.png'],
};

const LIGHTING_PRESETS: Record<
  PackWorldLighting,
  {
    bg: number;
    fog: number;
    keyColor: number;
    keyIntensity: number;
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    rimColor: number;
    rimIntensity: number;
    ambientIntensity: number;
  }
> = {
  day: {
    bg: 0x16293d,
    fog: 0x16293d,
    keyColor: 0xfffaf0,
    keyIntensity: 1.4,
    hemiSky: 0xdbeafe,
    hemiGround: 0x263529,
    hemiIntensity: 0.85,
    rimColor: 0x38bdf8,
    rimIntensity: 0.55,
    ambientIntensity: 0.42,
  },
  sunset: {
    bg: 0x271521,
    fog: 0x271521,
    keyColor: 0xffb36b,
    keyIntensity: 1.4,
    hemiSky: 0xfb923c,
    hemiGround: 0x1e1326,
    hemiIntensity: 0.82,
    rimColor: 0xf43f5e,
    rimIntensity: 0.85,
    ambientIntensity: 0.38,
  },
  night: {
    bg: 0x070d17,
    fog: 0x070d17,
    keyColor: 0x93c5fd,
    keyIntensity: 0.9,
    hemiSky: 0x38bdf8,
    hemiGround: 0x090e1a,
    hemiIntensity: 0.55,
    rimColor: 0x10b981,
    rimIntensity: 1.15,
    ambientIntensity: 0.3,
  },
  'end-void': {
    bg: 0x0c0716,
    fog: 0x0c0716,
    keyColor: 0xe9d5ff,
    keyIntensity: 1.15,
    hemiSky: 0xa855f7,
    hemiGround: 0x11081d,
    hemiIntensity: 0.7,
    rimColor: 0x22d3ee,
    rimIntensity: 1.25,
    ambientIntensity: 0.35,
  },
};

function buildFallbackReferenceTextures(): Record<string, string> {
  const demo = createStarterDemoPackInputs();
  const map: Record<string, string> = {};
  const toUrl = (c: HTMLCanvasElement) => c.toDataURL('image/png');

  map['planks_maple.png'] = toUrl(demo.baseImages.planks);
  map['planks_pine.png'] = vibrantTintToDataUrl(demo.baseImages.planks, '#8c603e');
  map['planks_cherry.png'] = vibrantTintToDataUrl(demo.baseImages.planks, '#ff7081');
  map['log_maple.png'] = toUrl(demo.baseImages.logs);
  map['leaves_maple.png'] = vibrantTintToDataUrl(demo.baseImages.leaves, '#16a34a');
  map['glass.png'] = toUrl(demo.baseImages.glass);
  map['stone.png'] = toUrl(demo.baseImages.stone);
  map['stonebrick.png'] = toUrl(demo.baseImages.stonebrick);
  map['diamond_ore.png'] = vibrantTintToDataUrl(demo.baseImages.ores, '#06b6d4', false, 'ore-veins', false, false);
  map['diamond_block.png'] = vibrantTintToDataUrl(demo.baseImages.mineral_blocks, '#06b6d4');
  map['grass_top.png'] = vibrantTintToDataUrl(demo.baseImages.grass, '#22c55e');
  map['grass_block_side.png'] = vibrantTintToDataUrl(demo.baseImages.grass_side, '#22c55e', false, 'grass-side', false, false);
  map['grass_side.png'] = map['grass_block_side.png'];
  map['pine_grass.png'] = vibrantTintToDataUrl(demo.baseImages.grass, '#15803d');
  map['pine_grass_block_side.png'] = vibrantTintToDataUrl(demo.baseImages.grass_side, '#15803d', false, 'grass-side', false, false);
  map['sand.png'] = vibrantTintToDataUrl(demo.baseImages.sand, '#e2b86e');

  map['apple_block_side.png'] = toUrl(demo.barrelImages.side);
  map['apple_block_top.png'] = vibrantTintToDataUrl(demo.barrelImages.top, '#ef4444', false, 'barrel-top', false, false);
  map['apple_block_bottom.png'] = toUrl(demo.barrelImages.bottom);

  Object.entries(demo.standaloneImages).forEach(([file, canvas]) => {
    map[file.toLowerCase()] = toUrl(canvas);
  });

  const makeChestFace = (accent: string, mode: 'front' | 'top' | 'side') => {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 16;
    const ctx = c.getContext('2d');
    if (!ctx) return '';
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, 16, 16);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, 14, 14);
    if (mode === 'front') {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 5, 16, 1);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(7, 4, 2, 3);
    }
    return c.toDataURL('image/png');
  };
  map['chest_front.png'] = makeChestFace('#b45309', 'front');
  map['chest_side.png'] = makeChestFace('#92400e', 'side');
  map['chest_back.png'] = map['chest_side.png'];
  map['chest_top.png'] = makeChestFace('#a16207', 'top');
  map['chest_bottom.png'] = map['chest_top.png'];
  map['moonstone_chest_front.png'] = makeChestFace('#0284c7', 'front');
  map['moonstone_chest_side.png'] = makeChestFace('#0369a1', 'side');
  map['moonstone_chest_back.png'] = map['moonstone_chest_side.png'];
  map['moonstone_chest_top.png'] = makeChestFace('#38bdf8', 'top');
  map['moonstone_chest_bottom.png'] = map['moonstone_chest_top.png'];

  return map;
}

function resolveTextureUrl(
  fileName: string,
  customMap: Record<string, string>,
  fallbackMap: Record<string, string>
): string | undefined {
  const lower = fileName.toLowerCase();
  if (customMap[lower]) return customMap[lower];
  const aliases = TEXTURE_ALIAS_FALLBACKS[lower];
  if (aliases) {
    for (const alt of aliases) {
      if (customMap[alt]) return customMap[alt];
    }
  }
  return fallbackMap[lower];
}

function makeContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
    g.addColorStop(0, 'rgba(0,0,0,0.62)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.28)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function makeMissingTextureCanvas(label: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext('2d');
  if (ctx) {
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#1e293b' : '#334155';
        ctx.fillRect(x, y, 1, 1);
      }
    }
    ctx.fillStyle = label.includes('glass') ? 'rgba(148,163,184,0.35)' : '#475569';
    ctx.fillRect(2, 2, 12, 12);
  }
  return c;
}

function disposeGroupResources(group: THREE.Object3D) {
  const seenGeo = new Set<THREE.BufferGeometry>();
  const seenMat = new Set<THREE.Material>();
  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !seenGeo.has(mesh.geometry)) {
      seenGeo.add(mesh.geometry);
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (!seenMat.has(m)) {
          seenMat.add(m);
          m.dispose();
        }
      }
    }
  });
}

interface Bloxd3DPackPreviewProps {
  textureMap: Record<string, string>;
  hasCustomTextures: boolean;
}

export const Bloxd3DPackPreview: React.FC<Bloxd3DPackPreviewProps> = ({
  textureMap,
  hasCustomTextures,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [viewMode, setViewMode] = useState<PackPreviewMode>('world');
  const [selectedBlock, setSelectedBlock] = useState<PreviewBlockId>('crafting_table');
  const [lighting, setLighting] = useState<PackWorldLighting>('day');
  const [furnaceLit, setFurnaceLit] = useState(true);
  const [autoRotate, setAutoRotate] = useState(true);
  const [exploded, setExploded] = useState(false);
  const [hoveredWorldBlock, setHoveredWorldBlock] = useState<string | null>(null);

  const fallbackTextures = useMemo(() => buildFallbackReferenceTextures(), []);

  const customLowerMap = useMemo(() => {
    const out: Record<string, string> = {};
    Object.entries(textureMap).forEach(([k, v]) => {
      if (v) out[k.toLowerCase()] = v;
    });
    return out;
  }, [textureMap]);

  const customTextureCount = Object.keys(customLowerMap).length;
  const textureSignature = useMemo(() => {
    const keys = Object.keys(customLowerMap).sort();
    return keys
      .map((k) => {
        const val = customLowerMap[k];
        return `${k}:${val.length}:${val.slice(-16)}`;
      })
      .join('|');
  }, [customLowerMap]);

  const viewModeRef = useRef(viewMode);
  const selectedBlockRef = useRef(selectedBlock);
  const lightingRef = useRef(lighting);
  const furnaceLitRef = useRef(furnaceLit);
  const autoRotateRef = useRef(autoRotate);
  const explodedRef = useRef(exploded);
  const customMapRef = useRef(customLowerMap);
  const fallbackMapRef = useRef(fallbackTextures);

  viewModeRef.current = viewMode;
  selectedBlockRef.current = selectedBlock;
  lightingRef.current = lighting;
  furnaceLitRef.current = furnaceLit;
  autoRotateRef.current = autoRotate;
  explodedRef.current = exploded;
  customMapRef.current = customLowerMap;
  fallbackMapRef.current = fallbackTextures;

  const runtimeRef = useRef<{
    rebuildSceneContents: () => void;
    applyLighting: (mode: PackWorldLighting) => void;
    resetCamera: () => void;
    requestRender: () => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const width = container.clientWidth || 720;
    const height = container.clientHeight || 430;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    // Exact Bloxd pixel colors without filmic tone compression
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const initPal = LIGHTING_PRESETS[lightingRef.current];
    scene.background = new THREE.Color(initPal.bg);
    scene.fog = new THREE.FogExp2(initPal.fog, 0.042);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(5.3, 4.35, 5.7);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.45, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 2.0;
    controls.maxDistance = 14;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.update();

    const ambientLight = new THREE.AmbientLight(0xffffff, initPal.ambientIntensity);
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(
      initPal.hemiSky,
      initPal.hemiGround,
      initPal.hemiIntensity
    );
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(initPal.keyColor, initPal.keyIntensity);
    keyLight.position.set(5, 8.5, 6);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.left = -5;
    keyLight.shadow.camera.right = 5;
    keyLight.shadow.camera.top = 5;
    keyLight.shadow.camera.bottom = -5;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 22;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(initPal.rimColor, initPal.rimIntensity, 18);
    rimLight.position.set(-4.5, 3.6, -4.5);
    scene.add(rimLight);

    const furnaceGlowLight = new THREE.PointLight(0xff7b29, 2.2, 5.5, 2);
    furnaceGlowLight.position.set(0, 2.5, 1.35);
    furnaceGlowLight.visible = false;
    scene.add(furnaceGlowLight);

    const contactShadowTex = makeContactShadowTexture();
    const shadowPlaneMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.48,
    });
    const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 7.2), shadowPlaneMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -0.02;
    scene.add(shadowPlane);

    const subjectGroup = new THREE.Group();
    scene.add(subjectGroup);

    // Synchronous CanvasTexture cache so textures never render black on first frame
    const texCache = new Map<string, THREE.CanvasTexture>();
    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    const hashDataUrl = (str: string): string => {
      let h = 2166136261;
      for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      return `${(h >>> 0).toString(36)}_${str.length}`;
    };

    const getThreeTexture = (fileName: string): THREE.CanvasTexture => {
      const lower = fileName.toLowerCase();
      const dataUrl = resolveTextureUrl(lower, customMapRef.current, fallbackMapRef.current);
      const cacheKey = `${lower}::${dataUrl ? hashDataUrl(dataUrl) : 'missing'}`;
      const existing = texCache.get(cacheKey);
      if (existing) return existing;

      if (texCache.size > 260) {
        const oldestKey = texCache.keys().next().value;
        if (oldestKey) {
          texCache.get(oldestKey)?.dispose();
          texCache.delete(oldestKey);
        }
      }

      const backing = makeMissingTextureCanvas(lower);
      const tex = new THREE.CanvasTexture(backing);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
      tex.anisotropy = maxAniso;
      tex.needsUpdate = true;
      texCache.set(cacheKey, tex);

      if (dataUrl) {
        const img = new Image();
        img.onload = () => {
          const w = img.naturalWidth || 16;
          const h = img.naturalHeight || 16;
          backing.width = w;
          backing.height = h;
          const ctx = backing.getContext('2d');
          if (ctx) {
            ctx.imageSmoothingEnabled = false;
            ctx.clearRect(0, 0, w, h);
            ctx.drawImage(img, 0, 0, w, h);
          }
          tex.needsUpdate = true;
          requestRender();
        };
        img.src = dataUrl;
      }

      return tex;
    };

    const makeFaceMat = (
      fileName: string,
      opts?: { transparent?: boolean; alphaTest?: number; emissive?: boolean }
    ) => {
      const map = getThreeTexture(fileName);
      return new THREE.MeshStandardMaterial({
        map,
        roughness: opts?.transparent ? 0.2 : 0.88,
        metalness: opts?.transparent ? 0.05 : 0.02,
        envMapIntensity: opts?.transparent ? 0.35 : 0.14,
        transparent: Boolean(opts?.transparent),
        opacity: opts?.transparent ? 0.88 : 1,
        alphaTest: opts?.alphaTest ?? (opts?.transparent ? 0 : 0.05),
        side: opts?.transparent || opts?.alphaTest ? THREE.DoubleSide : THREE.FrontSide,
        emissive: opts?.emissive ? new THREE.Color(0xff6b1a) : new THREE.Color(0x000000),
        emissiveMap: opts?.emissive ? map : null,
        emissiveIntensity: opts?.emissive ? 0.55 : 0,
      });
    };

    const resolveBlockFaces = (spec: BlockFaceSpec) => {
      const frontFile = spec.front;
      const ordered = [spec.right, spec.left, spec.top, spec.bottom, frontFile, spec.back];
      return ordered.map((file, idx) =>
        makeFaceMat(file, {
          transparent: spec.transparent,
          alphaTest: spec.alphaTest,
          emissive: spec.id === 'furnace' && furnaceLitRef.current && idx === 4,
        })
      );
    };

    let singleFacePlates: Array<{ mesh: THREE.Mesh; dir: THREE.Vector3 }> = [];
    let clickableWorldMeshes: THREE.Mesh[] = [];
    let currentExplodeFactor = 0;

    const rebuildSceneContents = () => {
      while (subjectGroup.children.length > 0) {
        const child = subjectGroup.children[0];
        subjectGroup.remove(child);
        disposeGroupResources(child);
      }
      singleFacePlates = [];
      clickableWorldMeshes = [];

      const mode = viewModeRef.current;

      if (mode === 'single') {
        shadowPlane.scale.setScalar(0.55);
        const spec =
          PREVIEW_BLOCK_SPECS.find((s) => s.id === selectedBlockRef.current) ??
          PREVIEW_BLOCK_SPECS[0];

        // Grounded preview pedestal (composite group)
        const pedGroup = new THREE.Group();
        const baseDisc = new THREE.Mesh(
          new THREE.CylinderGeometry(1.12, 1.26, 0.12, 8),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.48, metalness: 0.55 })
        );
        baseDisc.position.y = 0.06;
        baseDisc.receiveShadow = true;
        const rimRing = new THREE.Mesh(
          new THREE.RingGeometry(0.96, 1.06, 8),
          new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide })
        );
        rimRing.rotation.x = -Math.PI / 2;
        rimRing.position.y = 0.124;
        pedGroup.add(baseDisc, rimRing);
        subjectGroup.add(pedGroup);

        // Seated block directly on top of pedestal (y = 0.125 + 0.65 = 0.775)
        const mats = resolveBlockFaces(spec);
        const blockRoot = new THREE.Group();
        blockRoot.position.y = 0.775;

        const faceDefs: Array<{
          pos: [number, number, number];
          rot: [number, number, number];
          dir: THREE.Vector3;
          mat: THREE.Material;
        }> = [
          { pos: [0.65, 0, 0], rot: [0, Math.PI / 2, 0], dir: new THREE.Vector3(1, 0, 0), mat: mats[0] },
          { pos: [-0.65, 0, 0], rot: [0, -Math.PI / 2, 0], dir: new THREE.Vector3(-1, 0, 0), mat: mats[1] },
          { pos: [0, 0.65, 0], rot: [-Math.PI / 2, 0, 0], dir: new THREE.Vector3(0, 1, 0), mat: mats[2] },
          { pos: [0, -0.65, 0], rot: [Math.PI / 2, 0, 0], dir: new THREE.Vector3(0, -1, 0), mat: mats[3] },
          { pos: [0, 0, 0.65], rot: [0, 0, 0], dir: new THREE.Vector3(0, 0, 1), mat: mats[4] },
          { pos: [0, 0, -0.65], rot: [0, Math.PI, 0], dir: new THREE.Vector3(0, 0, -1), mat: mats[5] },
        ];

        const faceGeo = new THREE.PlaneGeometry(1.3, 1.3);
        faceDefs.forEach((f) => {
          f.mat.side = THREE.DoubleSide;
          const m = new THREE.Mesh(faceGeo, f.mat);
          m.position.set(f.pos[0], f.pos[1], f.pos[2]);
          m.rotation.set(f.rot[0], f.rot[1], f.rot[2]);
          m.castShadow = !spec.transparent;
          m.receiveShadow = true;
          blockRoot.add(m);
          singleFacePlates.push({ mesh: m, dir: f.dir });
        });

        // Inner energy core revealed when user explodes faces
        const core = new THREE.Mesh(
          new THREE.BoxGeometry(0.42, 0.42, 0.42),
          new THREE.MeshStandardMaterial({
            color: spec.id === 'furnace' && furnaceLitRef.current ? 0xf97316 : 0x10b981,
            roughness: 0.35,
            metalness: 0.3,
            emissive: spec.id === 'furnace' && furnaceLitRef.current ? 0xf97316 : 0x059669,
            emissiveIntensity: 0.45,
          })
        );
        blockRoot.add(core);
        subjectGroup.add(blockRoot);

        furnaceGlowLight.visible = spec.id === 'furnace' && furnaceLitRef.current;
        furnaceGlowLight.position.set(0, 0.9, 1.6);
      } else {
        shadowPlane.scale.setScalar(1.05);
        const unitGeo = new THREE.BoxGeometry(1, 1, 1);

        const placeBlock = (
          specId: PreviewBlockId | 'dirt' | 'stone' | 'stonebrick' | 'sand',
          x: number,
          y: number,
          z: number,
          rotY = 0
        ) => {
          let mats: THREE.Material[] | THREE.Material;
          let transparent = false;
          let alphaTest = 0.05;
          let inspectId: PreviewBlockId | null = null;
          let label: string = specId;

          if (specId === 'dirt' || specId === 'stone' || specId === 'stonebrick' || specId === 'sand') {
            mats = makeFaceMat(`${specId}.png`);
          } else {
            const spec = PREVIEW_BLOCK_SPECS.find((s) => s.id === specId)!;
            mats = resolveBlockFaces(spec);
            transparent = Boolean(spec.transparent);
            alphaTest = spec.alphaTest ?? 0.05;
            inspectId = spec.id;
            label = spec.label;
          }

          const mesh = new THREE.Mesh(unitGeo, mats);
          mesh.position.set(x, y + 0.5, z);
          mesh.rotation.y = rotY;
          mesh.castShadow = !transparent;
          mesh.receiveShadow = alphaTest <= 0.1;
          if (inspectId) {
            mesh.userData = { inspectId, label };
            clickableWorldMeshes.push(mesh);
          }
          subjectGroup.add(mesh);
        };

        // Ground 5x5 terrain (dirt + grass + pine grass + sand corner)
        for (let gx = -2; gx <= 2; gx++) {
          for (let gz = -2; gz <= 2; gz++) {
            placeBlock('dirt', gx, 0, gz);
            if (gx >= 1 && gz >= 1) {
              placeBlock('pine_grass', gx, 1, gz);
            } else if (gx === -2 && gz === 2) {
              placeBlock('sand', gx, 1, gz);
            } else {
              placeBlock('grass', gx, 1, gz);
            }
          }
        }

        // Back stonebrick + plank + glass mini workshop corner
        placeBlock('stonebrick', -2, 2, -2);
        placeBlock('stone', -1, 2, -2);
        placeBlock('stonebrick', 0, 2, -2);
        placeBlock('planks_maple', -2, 3, -2);
        placeBlock('glass', -1, 3, -2);
        placeBlock('planks_cherry', 0, 3, -2);

        // Workstations & Chests front-and-center for easy inspection
        placeBlock('crafting_table', -1, 2, 0);
        placeBlock('furnace', 0, 2, 0);
        placeBlock('chest', 1, 2, 0);
        placeBlock('moonstone_chest', 2, 2, 1);

        // Food Barrels & Diamond showcase
        placeBlock('apple_barrel', -2, 2, 1);
        placeBlock('bread_barrel', -2, 2, 0);
        placeBlock('diamond_block', 1, 2, -1);
        placeBlock('diamond_ore', 0, 2, -1);

        // Mini Maple Tree
        placeBlock('log_maple', 2, 2, -2);
        placeBlock('log_maple', 2, 3, -2);
        placeBlock('leaves', 2, 4, -2);
        placeBlock('leaves', 1, 3, -2);
        placeBlock('leaves', 2, 3, -1);

        furnaceGlowLight.visible = furnaceLitRef.current;
        furnaceGlowLight.position.set(0, 2.5, 1.35);
      }
    };

    const applyLighting = (mode: PackWorldLighting) => {
      const pal = LIGHTING_PRESETS[mode];
      scene.background = new THREE.Color(pal.bg);
      scene.fog = new THREE.FogExp2(pal.fog, 0.042);
      ambientLight.intensity = pal.ambientIntensity;
      keyLight.color.setHex(pal.keyColor);
      keyLight.intensity = pal.keyIntensity;
      hemiLight.color.setHex(pal.hemiSky);
      hemiLight.groundColor.setHex(pal.hemiGround);
      hemiLight.intensity = pal.hemiIntensity;
      rimLight.color.setHex(pal.rimColor);
      rimLight.intensity = pal.rimIntensity;
    };

    const resetCamera = () => {
      if (viewModeRef.current === 'single') {
        camera.position.set(2.45, 1.95, 2.65);
        controls.target.set(0, 0.78, 0);
      } else {
        camera.position.set(5.3, 4.35, 5.7);
        controls.target.set(0, 1.45, 0);
      }
      controls.update();
      requestRender();
    };

    // Raycaster for hover + click-to-inspect in Mini 3D World
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownXY = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownXY = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e: PointerEvent) => {
      if (viewModeRef.current !== 'world' || clickableWorldMeshes.length === 0) {
        setHoveredWorldBlock(null);
        return;
      }
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableWorldMeshes, false);
      if (hits.length > 0 && hits[0].object.userData?.label) {
        setHoveredWorldBlock(String(hits[0].object.userData.label));
      } else {
        setHoveredWorldBlock(null);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (viewModeRef.current !== 'world' || clickableWorldMeshes.length === 0) return;
      const dist = Math.hypot(e.clientX - pointerDownXY.x, e.clientY - pointerDownXY.y);
      if (dist > 6) return; // ignore orbit drag
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableWorldMeshes, false);
      const inspectId = hits[0]?.object.userData?.inspectId as PreviewBlockId | undefined;
      if (inspectId) {
        setSelectedBlock(inspectId);
        setViewMode('single');
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    let frameId = 0;
    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      try {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } catch {
        frameId = window.setTimeout(cb, 80);
      }
    }

    function updateDynamicTransforms(delta: number): boolean {
      let needsAnotherFrame = false;

      if (autoRotateRef.current) {
        subjectGroup.rotation.y += delta * 0.45;
        needsAnotherFrame = true;
      }

      if (viewModeRef.current === 'single' && singleFacePlates.length > 0) {
        const targetExplode = explodedRef.current ? 0.55 : 0;
        if (Math.abs(currentExplodeFactor - targetExplode) > 0.002) {
          currentExplodeFactor = THREE.MathUtils.damp(
            currentExplodeFactor,
            targetExplode,
            8,
            Math.max(delta, 0.016)
          );
          needsAnotherFrame = true;
        } else {
          currentExplodeFactor = targetExplode;
        }
        const baseDist = 0.65 + currentExplodeFactor;
        for (const p of singleFacePlates) {
          p.mesh.position.set(p.dir.x * baseDist, p.dir.y * baseDist, p.dir.z * baseDist);
        }
      }

      return needsAnotherFrame;
    }

    function requestRender() {
      if (disposed || renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const delta = Math.min(clock.getDelta(), 0.08);
        const keepAnimating = updateDynamicTransforms(delta);
        const dampingActive = controls.update();
        renderer.render(scene, camera);

        const finish = () => {
          renderBusy = false;
          if (!disposed && (renderDirty || keepAnimating || dampingActive)) {
            requestRender();
          }
        };
        if (isSoftwareGl) {
          afterDraw(finish);
        } else {
          finish();
        }
      });
    }

    controls.addEventListener('change', requestRender);

    rebuildSceneContents();
    resetCamera();

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    runtimeRef.current = {
      rebuildSceneContents,
      applyLighting,
      resetCamera,
      requestRender,
    };

    const onResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || 720;
      const h = container.clientHeight || 430;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    const resizeObs = new ResizeObserver(onResize);
    resizeObs.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObs.disconnect();
      controls.removeEventListener('change', requestRender);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      while (subjectGroup.children.length > 0) {
        const c = subjectGroup.children[0];
        subjectGroup.remove(c);
        disposeGroupResources(c);
      }
      texCache.forEach((t) => t.dispose());
      texCache.clear();
      shadowPlane.geometry.dispose();
      shadowPlaneMat.dispose();
      contactShadowTex.dispose();
      envTex.dispose();
      renderer.dispose();
      runtimeRef.current = null;
    };
  }, []);

  useEffect(() => {
    runtimeRef.current?.rebuildSceneContents();
    runtimeRef.current?.requestRender();
  }, [textureSignature, viewMode, selectedBlock, furnaceLit]);

  useEffect(() => {
    runtimeRef.current?.resetCamera();
  }, [viewMode]);

  useEffect(() => {
    runtimeRef.current?.applyLighting(lighting);
    runtimeRef.current?.requestRender();
  }, [lighting]);

  useEffect(() => {
    runtimeRef.current?.requestRender();
  }, [autoRotate, exploded]);

  const activeSpec =
    PREVIEW_BLOCK_SPECS.find((b) => b.id === selectedBlock) ?? PREVIEW_BLOCK_SPECS[0];

  const facePreviewList = useMemo(() => {
    const frontFile = activeSpec.front;
    return [
      { label: 'Top', file: activeSpec.top },
      { label: 'Front', file: frontFile },
      { label: 'Side', file: activeSpec.right },
      { label: 'Back', file: activeSpec.back },
      { label: 'Bottom', file: activeSpec.bottom },
    ].map((f) => ({
      ...f,
      url: resolveTextureUrl(f.file, customLowerMap, fallbackTextures) || '',
      isCustom: Boolean(
        customLowerMap[f.file.toLowerCase()] ||
          TEXTURE_ALIAS_FALLBACKS[f.file.toLowerCase()]?.some((a) => customLowerMap[a])
      ),
    }));
  }, [activeSpec, furnaceLit, customLowerMap, fallbackTextures]);

  return (
    <div className="bg-[#0c1419]/92 border border-emerald-900/60 rounded-xl overflow-hidden">
      {/* Top Info Header */}
      <div className="px-5 py-3.5 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-bold text-slate-100 flex items-center gap-2">
            <Box className="w-4 h-4 text-emerald-400" />
            <span>Live 3D Block Previewer & Pack Tester</span>
            {hasCustomTextures && customTextureCount > 0 && (
              <span className="text-[11px] font-mono text-emerald-400">
                ({customTextureCount} live textures)
              </span>
            )}
          </h4>
          <p className="text-xs text-slate-400 mt-0.5">
            {viewMode === 'world'
              ? 'Drag to orbit · Scroll to zoom · Click any block in the world to inspect its 6 faces'
              : 'Inspecting all 6 block faces — rotate or click Explode Faces to separate sides'}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-950 border border-slate-800">
          <button
            type="button"
            onClick={() => setViewMode('world')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap ${
              viewMode === 'world'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            Mini 3D World
          </button>
          <button
            type="button"
            onClick={() => setViewMode('single')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap ${
              viewMode === 'single'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            Single Block
          </button>
        </div>
      </div>

      {/* Unobstructed 3D Viewport */}
      <div className="relative h-[380px] sm:h-[430px] bg-[#091017]">
        <div
          ref={mountRef}
          className={`w-full h-full ${
            hoveredWorldBlock ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'
          }`}
        />

        {/* Minimal Non-Intrusive Top-Left Readout */}
        <div className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-[#091017]/88 border border-slate-700/80 text-[11px] font-medium text-slate-200 pointer-events-none">
          {viewMode === 'world'
            ? hoveredWorldBlock
              ? `Click to inspect: ${hoveredWorldBlock}`
              : 'World Showcase · Click any block to inspect'
            : `${activeSpec.label} · 6-Face Inspector`}
        </div>
      </div>

      {/* Dedicated Studio Control Bar (below canvas — never covers 3D blocks) */}
      <div className="px-4 py-3 bg-[#080f14] border-t border-slate-800/80 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {viewMode === 'single' && (
              <>
                <select
                  value={selectedBlock}
                  onChange={(e) => setSelectedBlock(e.target.value as PreviewBlockId)}
                  aria-label="Inspect block"
                  className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs font-semibold text-slate-100 focus:outline-none focus:border-emerald-500"
                >
                  {PREVIEW_BLOCK_SPECS.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setExploded((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap ${
                    exploded
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                      : 'bg-slate-950 border-slate-700 text-slate-300 hover:text-white'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  {exploded ? 'Collapse Faces' : 'Explode Faces'}
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setFurnaceLit((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap ${
                furnaceLit
                  ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                  : 'bg-slate-950 border-slate-700 text-slate-400 hover:text-white'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>{furnaceLit ? 'Furnace Lit' : 'Furnace Off'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-950 border border-slate-800">
              {(
                [
                  { id: 'day', label: 'Day', icon: Sun },
                  { id: 'sunset', label: 'Sunset', icon: Sunrise },
                  { id: 'night', label: 'Night', icon: Moon },
                  { id: 'end-void', label: 'End', icon: Sparkles },
                ] as const
              ).map((l) => {
                const Icon = l.icon;
                return (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setLighting(l.id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium whitespace-nowrap ${
                      lighting === l.id
                        ? 'bg-slate-800 text-emerald-300'
                        : 'text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                    <span>{l.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setAutoRotate((v) => !v)}
              className={`px-3 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap ${
                autoRotate
                  ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                  : 'bg-slate-950 border-slate-700 text-slate-400 hover:text-white'
              }`}
            >
              {autoRotate ? 'Spin On' : 'Spin Off'}
            </button>
            <button
              type="button"
              onClick={() => runtimeRef.current?.resetCamera()}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs font-medium text-slate-200 hover:border-slate-500 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Camera</span>
            </button>
          </div>
        </div>

        {/* 6-Face Live Texture Strip in Single Block Mode */}
        {viewMode === 'single' && (
          <div className="pt-2.5 border-t border-slate-800/70 grid grid-cols-5 gap-2">
            {facePreviewList.map((f) => (
              <div
                key={f.label}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800/90 min-w-0"
              >
                {f.url && (
                  <img
                    src={f.url}
                    alt={`${f.label} texture`}
                    className="w-7 h-7 rounded border border-slate-700 shrink-0"
                    style={{ imageRendering: 'pixelated' }}
                  />
                )}
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-slate-200 flex items-center gap-1">
                    <span>{f.label}</span>
                    {f.isCustom && <span className="text-[10px] text-emerald-400">●</span>}
                  </div>
                  <div className="text-[10px] font-mono text-slate-400 truncate">{f.file}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
