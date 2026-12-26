import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  Box,
  CheckCircle2,
  Download,
  Eraser,
  FlipHorizontal2,
  Grid3x3,
  ImagePlus,
  Layers,
  Loader2,
  PaintBucket,
  Paintbrush,
  Pipette,
  Redo2,
  RotateCcw,
  RotateCw,
  Sparkles,
  Tag,
  Trash2,
  Undo2,
  Wand2,
} from 'lucide-react';
import {
  buildMinecraftSkinRigModel,
  exportObjectAsGlb,
  LoadedImageSource,
  sanitizeGlbFileName,
} from '../lib/imageToVoxelGlb';

type DrawTool = 'brush' | 'eraser' | 'eyedropper' | 'fill';
type GlbAngle = 'front' | 'back' | 'left' | 'right';

interface UvRegionLabel {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
}

const UV_REGION_LABELS: UvRegionLabel[] = [
  { id: 'head', label: 'HEAD', x: 0, y: 0, w: 32, h: 16, color: 'rgba(0, 229, 255, 0.72)' },
  { id: 'hat', label: 'HAT', x: 32, y: 0, w: 32, h: 16, color: 'rgba(56, 189, 248, 0.55)' },
  { id: 'rleg', label: 'R-LEG', x: 0, y: 16, w: 16, h: 16, color: 'rgba(251, 191, 36, 0.7)' },
  { id: 'body', label: 'BODY', x: 16, y: 16, w: 24, h: 16, color: 'rgba(16, 185, 129, 0.75)' },
  { id: 'rarm', label: 'R-ARM', x: 40, y: 16, w: 16, h: 16, color: 'rgba(244, 114, 182, 0.72)' },
  { id: 'rpant', label: 'R-PANT', x: 0, y: 32, w: 16, h: 16, color: 'rgba(251, 191, 36, 0.45)' },
  { id: 'jacket', label: 'JACKET', x: 16, y: 32, w: 24, h: 16, color: 'rgba(16, 185, 129, 0.48)' },
  { id: 'rsleeve', label: 'R-SLV', x: 40, y: 32, w: 16, h: 16, color: 'rgba(244, 114, 182, 0.48)' },
  { id: 'lpant', label: 'L-PANT', x: 0, y: 48, w: 16, h: 16, color: 'rgba(251, 146, 60, 0.45)' },
  { id: 'lleg', label: 'L-LEG', x: 16, y: 48, w: 16, h: 16, color: 'rgba(251, 146, 60, 0.7)' },
  { id: 'larm', label: 'L-ARM', x: 32, y: 48, w: 16, h: 16, color: 'rgba(167, 139, 250, 0.72)' },
  { id: 'lsleeve', label: 'L-SLV', x: 48, y: 48, w: 16, h: 16, color: 'rgba(167, 139, 250, 0.48)' },
];

const UV_FACES: Array<{ x: number; y: number; w: number; h: number }> = [
  // Head
  { x: 8, y: 0, w: 8, h: 8 }, { x: 16, y: 0, w: 8, h: 8 },
  { x: 0, y: 8, w: 8, h: 8 }, { x: 8, y: 8, w: 8, h: 8 }, { x: 16, y: 8, w: 8, h: 8 }, { x: 24, y: 8, w: 8, h: 8 },
  // Hat
  { x: 40, y: 0, w: 8, h: 8 }, { x: 48, y: 0, w: 8, h: 8 },
  { x: 32, y: 8, w: 8, h: 8 }, { x: 40, y: 8, w: 8, h: 8 }, { x: 48, y: 8, w: 8, h: 8 }, { x: 56, y: 8, w: 8, h: 8 },
  // Body
  { x: 20, y: 16, w: 8, h: 4 }, { x: 28, y: 16, w: 8, h: 4 },
  { x: 16, y: 20, w: 4, h: 12 }, { x: 20, y: 20, w: 8, h: 12 }, { x: 28, y: 20, w: 4, h: 12 }, { x: 32, y: 20, w: 8, h: 12 },
  // R-Leg
  { x: 4, y: 16, w: 4, h: 4 }, { x: 8, y: 16, w: 4, h: 4 },
  { x: 0, y: 20, w: 4, h: 12 }, { x: 4, y: 20, w: 4, h: 12 }, { x: 8, y: 20, w: 4, h: 12 }, { x: 12, y: 20, w: 4, h: 12 },
  // L-Leg
  { x: 20, y: 48, w: 4, h: 4 }, { x: 24, y: 48, w: 4, h: 4 },
  { x: 16, y: 52, w: 4, h: 12 }, { x: 20, y: 52, w: 4, h: 12 }, { x: 24, y: 52, w: 4, h: 12 }, { x: 28, y: 52, w: 4, h: 12 },
  // R-Arm
  { x: 44, y: 16, w: 4, h: 4 }, { x: 48, y: 16, w: 4, h: 4 },
  { x: 40, y: 20, w: 4, h: 12 }, { x: 44, y: 20, w: 4, h: 12 }, { x: 48, y: 20, w: 4, h: 12 }, { x: 52, y: 20, w: 4, h: 12 },
  // L-Arm
  { x: 36, y: 48, w: 4, h: 4 }, { x: 40, y: 48, w: 4, h: 4 },
  { x: 32, y: 52, w: 4, h: 12 }, { x: 36, y: 52, w: 4, h: 12 }, { x: 40, y: 52, w: 4, h: 12 }, { x: 44, y: 52, w: 4, h: 12 },
];

const QUICK_SWATCHES = [
  '#00e5ff',
  '#10b981',
  '#0f172a',
  '#1e293b',
  '#64748b',
  '#f8fafc',
  '#f1c27d',
  '#d4a373',
  '#8d5524',
  '#ef4444',
  '#f59e0b',
  '#8b5cf6',
];

function rgbaToHex(r: number, g: number, b: number): string {
  const h = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

function varyHexShade(hex: string, maxDelta = 18): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const shift = Math.round((Math.random() * 2 - 1) * maxDelta);
  return rgbaToHex(r + shift, g + shift, b + shift);
}

function createBaseMannequinCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.clearRect(0, 0, 64, 64);

  const fill = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };

  // Head
  fill(8, 0, 8, 8, '#1e293b');
  fill(16, 0, 8, 8, '#c69365');
  fill(0, 8, 8, 8, '#1e293b');
  fill(16, 8, 8, 8, '#1e293b');
  fill(24, 8, 8, 8, '#17202e');
  fill(8, 8, 8, 8, '#d4a373');
  fill(8, 8, 8, 3, '#1e293b');
  fill(9, 11, 2, 1, '#0f172a');
  fill(10, 11, 1, 1, '#00e5ff');
  fill(13, 11, 2, 1, '#0f172a');
  fill(13, 11, 1, 1, '#00e5ff');
  fill(11, 14, 2, 1, '#a9744d');

  // Torso
  fill(20, 16, 8, 4, '#334155');
  fill(28, 16, 8, 4, '#1e293b');
  fill(16, 20, 4, 12, '#1f2937');
  fill(28, 20, 4, 12, '#1f2937');
  fill(20, 20, 8, 12, '#243244');
  fill(22, 22, 4, 4, '#334155');
  fill(23, 23, 2, 2, '#00e5ff');
  fill(32, 20, 8, 12, '#1b2636');
  fill(34, 23, 4, 2, '#10b981');

  // Right arm
  fill(44, 16, 4, 4, '#334155');
  fill(48, 16, 4, 4, '#d4a373');
  fill(40, 20, 16, 8, '#243244');
  fill(40, 28, 16, 4, '#d4a373');
  fill(44, 22, 4, 1, '#00e5ff');

  // Left arm
  fill(36, 48, 4, 4, '#334155');
  fill(40, 48, 4, 4, '#d4a373');
  fill(32, 52, 16, 8, '#243244');
  fill(32, 60, 16, 4, '#d4a373');
  fill(36, 54, 4, 1, '#10b981');

  // Right leg
  fill(4, 16, 4, 4, '#111827');
  fill(8, 16, 4, 4, '#0f172a');
  fill(0, 20, 16, 9, '#17202e');
  fill(0, 29, 16, 3, '#0f172a');

  // Left leg
  fill(20, 48, 4, 4, '#111827');
  fill(24, 48, 4, 4, '#0f172a');
  fill(16, 52, 16, 9, '#17202e');
  fill(16, 61, 16, 3, '#0f172a');

  return canvas;
}

/**
 * Finds the tight opaque bounding box of a canvas image,
 * automatically ignoring a uniform solid outer background color if present.
 */
function findSubjectBounds(imgData: ImageData): {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
} {
  const { width, height, data } = imgData;
  const cornerIdx = (cx: number, cy: number) => (cy * width + cx) * 4;
  const corners = [
    cornerIdx(0, 0),
    cornerIdx(width - 1, 0),
    cornerIdx(0, height - 1),
    cornerIdx(width - 1, height - 1),
  ];
  const hasTransparency = corners.some((i) => data[i + 3] < 40);

  let bgR = 0;
  let bgG = 0;
  let bgB = 0;
  if (!hasTransparency) {
    bgR = Math.round(corners.reduce((s, i) => s + data[i], 0) / 4);
    bgG = Math.round(corners.reduce((s, i) => s + data[i + 1], 0) / 4);
    bgB = Math.round(corners.reduce((s, i) => s + data[i + 2], 0) / 4);
  }

  const isSubject = (idx: number): boolean => {
    if (data[idx + 3] < 40) return false;
    if (hasTransparency) return true;
    const dr = data[idx] - bgR;
    const dg = data[idx + 1] - bgG;
    const db = data[idx + 2] - bgB;
    return dr * dr + dg * dg + db * db > 38 * 38;
  };

  let minX = width;
  let maxX = 0;
  let minY = height;
  let maxY = 0;
  let found = false;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (isSubject((y * width + x) * 4)) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        found = true;
      }
    }
  }

  if (!found || maxX - minX < 8 || maxY - minY < 8) {
    return { x0: 0, y0: 0, x1: width, y1: height };
  }
  return { x0: minX, y0: minY, x1: maxX + 1, y1: maxY + 1 };
}

function sampleRegionIntoRect(
  src: HTMLCanvasElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  dstCtx: CanvasRenderingContext2D,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  fallbackColor: string
): void {
  const safeSw = Math.max(1, Math.round(sw));
  const safeSh = Math.max(1, Math.round(sh));
  const tmp = document.createElement('canvas');
  tmp.width = dw;
  tmp.height = dh;
  const tCtx = tmp.getContext('2d', { willReadFrequently: true });
  if (!tCtx) return;

  tCtx.fillStyle = fallbackColor;
  tCtx.fillRect(0, 0, dw, dh);
  tCtx.imageSmoothingEnabled = true;
  tCtx.drawImage(src, sx, sy, safeSw, safeSh, 0, 0, dw, dh);

  const img = tCtx.getImageData(0, 0, dw, dh);
  const d = img.data;
  // Ensure clean opaque pixels on base skin layer (fill transparent holes with fallback)
  const fr = parseInt(fallbackColor.slice(1, 3), 16) || 120;
  const fg = parseInt(fallbackColor.slice(3, 5), 16) || 120;
  const fb = parseInt(fallbackColor.slice(5, 7), 16) || 120;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 90) {
      d[i] = fr;
      d[i + 1] = fg;
      d[i + 2] = fb;
      d[i + 3] = 255;
    } else {
      d[i + 3] = 255;
    }
  }
  dstCtx.putImageData(img, dx, dy);
}

function averageColorFromCanvas(
  canvas: HTMLCanvasElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  fallback = '#475569'
): string {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return fallback;
  const x0 = Math.max(0, Math.floor(sx));
  const y0 = Math.max(0, Math.floor(sy));
  const w = Math.max(1, Math.min(canvas.width - x0, Math.round(sw)));
  const h = Math.max(1, Math.min(canvas.height - y0, Math.round(sh)));
  const data = ctx.getImageData(x0, y0, w, h).data;
  let r = 0;
  let g = 0;
  let b = 0;
  let count = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] > 100) {
      r += data[i];
      g += data[i + 1];
      b += data[i + 2];
      count++;
    }
  }
  if (count === 0) return fallback;
  return rgbaToHex(r / count, g / count, b / count);
}

/**
 * Renders an uploaded .glb/.gltf model from Front, Back, Left, and Right views
 * onto clean 256×256 transparent canvases for eyedropper picking and multi-angle UV auto-mapping.
 */
async function renderGlbFourViews(file: File): Promise<Record<GlbAngle, HTMLCanvasElement>> {
  const size = 256;
  const url = URL.createObjectURL(file);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(1);
  renderer.setSize(size, size, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRoom = new RoomEnvironment();
  const envTex = pmrem.fromScene(envRoom, 0.04);
  scene.environment = envTex.texture;
  scene.environmentIntensity = 0.85;
  envRoom.dispose();
  pmrem.dispose();

  const hemi = new THREE.HemisphereLight('#ffffff', '#334155', 1.1);
  scene.add(hemi);
  const key = new THREE.DirectionalLight('#ffffff', 2.0);
  key.position.set(3, 5, 4);
  scene.add(key);

  const loader = new GLTFLoader();
  try {
    const gltf = await loader.loadAsync(url);
    const model = gltf.scene;

    // Fit model cleanly into orthographic camera frame centered at origin
    const box = new THREE.Box3().setFromObject(model);
    const center = box.getCenter(new THREE.Vector3());
    const dims = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(dims.x, dims.y, dims.z, 0.1);
    model.position.sub(center);
    scene.add(model);

    const halfH = maxDim * 0.56;
    const camera = new THREE.OrthographicCamera(-halfH, halfH, halfH, -halfH, 0.01, maxDim * 12);
    const dist = maxDim * 3;

    const views: Record<GlbAngle, [number, number, number]> = {
      front: [0, 0, dist],
      back: [0, 0, -dist],
      right: [dist, 0, 0],
      left: [-dist, 0, 0],
    };

    const output = {} as Record<GlbAngle, HTMLCanvasElement>;
    for (const angle of ['front', 'back', 'left', 'right'] as GlbAngle[]) {
      const [cx, cy, cz] = views[angle];
      camera.position.set(cx, cy, cz);
      camera.lookAt(0, 0, 0);
      renderer.clear();
      renderer.render(scene, camera);

      const snap = document.createElement('canvas');
      snap.width = size;
      snap.height = size;
      const ctx = snap.getContext('2d');
      if (ctx) ctx.drawImage(renderer.domElement, 0, 0);
      output[angle] = snap;
    }

    // Dispose loaded model resources cleanly
    model.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((mat) => {
          const std = mat as THREE.MeshStandardMaterial;
          std.map?.dispose();
          mat?.dispose();
        });
      }
    });

    return output;
  } finally {
    envTex.dispose();
    renderer.dispose();
    URL.revokeObjectURL(url);
  }
}

interface SkinConverterStudioProps {
  fullHeight?: boolean;
}

export const SkinConverterStudio: React.FC<SkinConverterStudioProps> = ({ fullHeight = false }) => {
  const sourceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const uvCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const skinBufferRef = useRef<HTMLCanvasElement>(createBaseMannequinCanvas());
  const previewMountRef = useRef<HTMLDivElement | null>(null);
  const glbViewsRef = useRef<Record<GlbAngle, HTMLCanvasElement> | null>(null);

  const [sourceKind, setSourceKind] = useState<'none' | 'image' | 'glb'>('none');
  const [sourceFileName, setSourceFileName] = useState<string>('');
  const [activeGlbAngle, setActiveGlbAngle] = useState<GlbAngle>('front');
  const [loadingSource, setLoadingSource] = useState(false);
  const [hoverColor, setHoverColor] = useState<string | null>(null);

  // UV editor tools
  const [activeTool, setActiveTool] = useState<DrawTool>('brush');
  const [activeColor, setActiveColor] = useState<string>('#00e5ff');
  const [brushSize, setBrushSize] = useState<1 | 2 | 3>(1);
  const [shadeNoise, setShadeNoise] = useState<boolean>(false);
  const [mirrorSymmetry, setMirrorSymmetry] = useState<boolean>(false);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [isPainting, setIsPainting] = useState(false);
  const [hoverUv, setHoverUv] = useState<{ x: number; y: number } | null>(null);
  const [skinVersion, setSkinVersion] = useState(0);

  // Undo / Redo history (stored as ImageData snapshots of the 64×64 buffer)
  const historyRef = useRef<ImageData[]>([]);
  const redoRef = useRef<ImageData[]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  // 3D Preview settings
  const [autoRotate, setAutoRotate] = useState(false);
  const [showOverlay, setShowOverlay] = useState(true);
  const [slimArms, setSlimArms] = useState(false);
  const [heroPose, setHeroPose] = useState(false);
  const [exportingGlb, setExportingGlb] = useState(false);
  const [downloadName, setDownloadName] = useState('zayro_minecraft_skin');
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const lastHoverRef = useRef<{ x: number; y: number } | null>(null);

  const previewRuntimeRef = useRef<{
    modelHolder: THREE.Group;
    liveTextures: THREE.CanvasTexture[];
    currentDispose: (() => void) | null;
    requestRender: () => void;
    setAutoRotate: (on: boolean) => void;
    resetCamera: () => void;
  } | null>(null);

  const pushHistorySnapshot = useCallback(() => {
    const ctx = skinBufferRef.current.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    historyRef.current.push(ctx.getImageData(0, 0, 64, 64));
    if (historyRef.current.length > 40) historyRef.current.shift();
    redoRef.current = [];
    setCanUndo(historyRef.current.length > 0);
    setCanRedo(false);
  }, []);

  const syncUvDisplayCanvas = useCallback(() => {
    const dst = uvCanvasRef.current;
    if (!dst) return;
    const ctx = dst.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 64, 64);
    ctx.drawImage(skinBufferRef.current, 0, 0);
  }, []);

  const refreshLiveTextureAndUv = useCallback(() => {
    syncUvDisplayCanvas();
    const rt = previewRuntimeRef.current;
    if (!rt) return;
    rt.liveTextures.forEach((tex) => {
      tex.needsUpdate = true;
    });
    rt.requestRender();
  }, [syncUvDisplayCanvas]);

  const rebuild3DSkinPreview = useCallback(() => {
    const rt = previewRuntimeRef.current;
    if (!rt) return;

    const fakeSource: LoadedImageSource = {
      image: new Image(),
      width: 64,
      height: 64,
      dataUrl: '',
      fileName: 'skin.png',
    };
    const built = buildMinecraftSkinRigModel(fakeSource, {
      armStyle: slimArms ? 'slim' : 'classic',
      showOverlay,
      heroPose,
      liveTextureCanvas: skinBufferRef.current,
    });

    const textures = new Set<THREE.CanvasTexture>();
    built.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mats = Array.isArray((obj as THREE.Mesh).material)
          ? ((obj as THREE.Mesh).material as THREE.Material[])
          : [(obj as THREE.Mesh).material as THREE.Material];
        mats.forEach((m) => {
          const map = (m as THREE.MeshStandardMaterial).map;
          if (map && (map as THREE.CanvasTexture).isCanvasTexture) {
            textures.add(map as THREE.CanvasTexture);
          }
        });
      }
    });

    rt.currentDispose?.();
    rt.modelHolder.clear();
    rt.modelHolder.add(built.group);
    rt.liveTextures = Array.from(textures);
    rt.currentDispose = built.dispose;
    rt.requestRender();
  }, [showOverlay, slimArms, heroPose]);

  const rebuild3DSkinPreviewRef = useRef<() => void>(() => {});
  rebuild3DSkinPreviewRef.current = rebuild3DSkinPreview;

  // Rebuild 3D rig ONLY when geometry options change (slimArms / showOverlay)
  useEffect(() => {
    rebuild3DSkinPreview();
  }, [rebuild3DSkinPreview]);

  // Update live CanvasTexture + UV display when skin data changes (zero rig rebuild!)
  useEffect(() => {
    refreshLiveTextureAndUv();
  }, [skinVersion, refreshLiveTextureAndUv]);

  // Initialize Three.js live rotating 3D blocky character preview ONCE (no flicker on toggle/paint)
  useEffect(() => {
    const container = previewMountRef.current;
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

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#090e16');

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(36, w / h, 0.05, 50);
    camera.position.set(1.4, 1.5, 3.2);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(w, h, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const envTarget = pmrem.fromScene(room, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.72;
    room.dispose();
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight('#d9eeff', '#1a2230', 0.9);
    scene.add(hemi);
    const key = new THREE.DirectionalLight('#ffffff', 2.0);
    key.position.set(4, 6, 4);
    scene.add(key);
    const rim = new THREE.DirectionalLight('#00e5ff', 0.75);
    rim.position.set(-4, 2.5, -3);
    scene.add(rim);

    const grid = new THREE.GridHelper(6, 12, '#1f3a4d', '#121d2b');
    grid.position.y = 0.001;
    scene.add(grid);

    const modelHolder = new THREE.Group();
    scene.add(modelHolder);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.0, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.minDistance = 1.5;
    controls.maxDistance = 7;
    controls.maxPolarAngle = Math.PI * 0.5;
    controls.autoRotate = false;
    controls.autoRotateSpeed = 1.8;
    controls.update();

    let disposed = false;
    let rafId = 0;
    let needsRender = true;
    let spinning = false;

    const tick = () => {
      rafId = 0;
      if (disposed) return;
      if (spinning && !isSoftwareGl) {
        controls.autoRotate = true;
        controls.update();
        needsRender = true;
      } else {
        controls.autoRotate = false;
        if (controls.enableDamping) controls.update();
      }
      if (!needsRender) return;
      needsRender = false;
      renderer.render(scene, camera);
      if (spinning && !isSoftwareGl) {
        needsRender = true;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const requestRender = () => {
      needsRender = true;
      if (!rafId && !disposed) rafId = window.requestAnimationFrame(tick);
    };

    const setSpin = (on: boolean) => {
      spinning = on && !isSoftwareGl;
      controls.autoRotate = spinning;
      requestRender();
    };

    const resetCamera = () => {
      camera.position.set(1.4, 1.5, 3.2);
      controls.target.set(0, 1.0, 0);
      controls.update();
      requestRender();
    };

    controls.addEventListener('change', requestRender);
    const ro = new ResizeObserver(() => {
      if (disposed) return;
      const cw = Math.max(1, container.clientWidth);
      const ch = Math.max(1, container.clientHeight);
      camera.aspect = cw / ch;
      camera.updateProjectionMatrix();
      renderer.setSize(cw, ch, false);
      requestRender();
    });
    ro.observe(container);

    previewRuntimeRef.current = {
      modelHolder,
      liveTextures: [],
      currentDispose: null,
      requestRender,
      setAutoRotate: setSpin,
      resetCamera,
    };

    rebuild3DSkinPreviewRef.current();
    syncUvDisplayCanvas();
    requestRender();

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.removeEventListener('change', requestRender);
      controls.dispose();
      previewRuntimeRef.current?.currentDispose?.();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
      previewRuntimeRef.current = null;
    };
  }, []);

  useEffect(() => {
    previewRuntimeRef.current?.setAutoRotate(autoRotate);
  }, [autoRotate]);

  const drawCanvasToSourcePanel = useCallback((srcCanvas: HTMLCanvasElement) => {
    const dst = sourceCanvasRef.current;
    if (!dst) return;
    const size = 280;
    dst.width = size;
    dst.height = size;
    const ctx = dst.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, size, size);
    const scale = Math.min(size / srcCanvas.width, size / srcCanvas.height);
    const drawW = Math.round(srcCanvas.width * scale);
    const drawH = Math.round(srcCanvas.height * scale);
    const ox = Math.floor((size - drawW) / 2);
    const oy = Math.floor((size - drawH) / 2);
    ctx.drawImage(srcCanvas, ox, oy, drawW, drawH);
  }, []);

  const handleGlbAngleSwitch = (angle: GlbAngle) => {
    setActiveGlbAngle(angle);
    const view = glbViewsRef.current?.[angle];
    if (view) drawCanvasToSourcePanel(view);
  };

  const handleUploadSource = async (file: File) => {
    setErrorMsg(null);
    setNoticeMsg(null);
    setLoadingSource(true);

    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.glb') || lower.endsWith('.gltf')) {
        const views = await renderGlbFourViews(file);
        glbViewsRef.current = views;
        setSourceKind('glb');
        setSourceFileName(file.name);
        setActiveGlbAngle('front');
        drawCanvasToSourcePanel(views.front);
        setDownloadName(file.name.replace(/\.(glb|gltf)$/i, '') + '_skin');
        setNoticeMsg(`Loaded 3D model "${file.name}" (4 angles captured). Pick colors or click Smart Auto-Map.`);
      } else {
        const url = URL.createObjectURL(file);
        try {
          const img = await new Promise<HTMLImageElement>((resolve, reject) => {
            const el = new Image();
            el.onload = () => resolve(el);
            el.onerror = () => reject(new Error('Invalid image file.'));
            el.src = url;
          });
          const off = document.createElement('canvas');
          off.width = Math.min(512, img.naturalWidth || 256);
          off.height = Math.min(512, img.naturalHeight || 256);
          const ctx = off.getContext('2d');
          if (ctx) ctx.drawImage(img, 0, 0, off.width, off.height);
          glbViewsRef.current = { front: off, back: off, left: off, right: off };
          setSourceKind('image');
          setSourceFileName(file.name);
          drawCanvasToSourcePanel(off);
          setDownloadName(file.name.replace(/\.(png|jpe?g|webp)$/i, '') + '_skin');
          setNoticeMsg(`Loaded "${file.name}". Click on the image to pick colors or hit Smart Auto-Map.`);
        } finally {
          URL.revokeObjectURL(url);
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not load uploaded file.');
    } finally {
      setLoadingSource(false);
    }
  };

  const sampleSourcePixel = (e: React.MouseEvent<HTMLCanvasElement>): string | null => {
    const canvas = sourceCanvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / canvas.width, rect.height / canvas.height);
    const drawnW = canvas.width * scale;
    const drawnH = canvas.height * scale;
    const offX = (rect.width - drawnW) * 0.5;
    const offY = (rect.height - drawnH) * 0.5;
    const lx = (e.clientX - rect.left - offX) / Math.max(1, drawnW);
    const ly = (e.clientY - rect.top - offY) / Math.max(1, drawnH);
    if (lx < 0 || lx > 1 || ly < 0 || ly > 1) return null;
    const x = Math.max(0, Math.min(canvas.width - 1, Math.floor(lx * canvas.width)));
    const y = Math.max(0, Math.min(canvas.height - 1, Math.floor(ly * canvas.height)));
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    const d = ctx.getImageData(x, y, 1, 1).data;
    if (d[3] < 10) return null;
    return rgbaToHex(d[0], d[1], d[2]);
  };

  const handleSmartAutoMap = () => {
    const views = glbViewsRef.current;
    if (!views) {
      setErrorMsg('Upload a character screenshot or .GLB 3D model first.');
      return;
    }

    pushHistorySnapshot();
    const dstCtx = skinBufferRef.current.getContext('2d');
    if (!dstCtx) return;
    dstCtx.clearRect(0, 0, 64, 64);

    const frontCanvas = views.front;
    const backCanvas = views.back;
    const leftCanvas = views.left;
    const rightCanvas = views.right;

    const fCtx = frontCanvas.getContext('2d', { willReadFrequently: true });
    if (!fCtx) return;
    const bounds = findSubjectBounds(fCtx.getImageData(0, 0, frontCanvas.width, frontCanvas.height));
    const bw = Math.max(8, bounds.x1 - bounds.x0);
    const bh = Math.max(8, bounds.y1 - bounds.y0);
    const bx = bounds.x0;
    const by = bounds.y0;

    // Sample dominant region colors for crisp fallback & side fills
    const headBase = averageColorFromCanvas(frontCanvas, bx + bw * 0.25, by, bw * 0.5, bh * 0.28, '#d4a373');
    const torsoBase = averageColorFromCanvas(frontCanvas, bx + bw * 0.28, by + bh * 0.28, bw * 0.44, bh * 0.34, '#334155');
    const armRBase = averageColorFromCanvas(frontCanvas, bx, by + bh * 0.28, bw * 0.28, bh * 0.34, torsoBase);
    const armLBase = averageColorFromCanvas(frontCanvas, bx + bw * 0.72, by + bh * 0.28, bw * 0.28, bh * 0.34, torsoBase);
    const legRBase = averageColorFromCanvas(frontCanvas, bx + bw * 0.22, by + bh * 0.62, bw * 0.28, bh * 0.38, '#1e293b');
    const legLBase = averageColorFromCanvas(frontCanvas, bx + bw * 0.5, by + bh * 0.62, bw * 0.28, bh * 0.38, '#1e293b');

    // HEAD (8×8×8 at 0,0)
    sampleRegionIntoRect(frontCanvas, bx + bw * 0.24, by, bw * 0.52, bh * 0.28, dstCtx, 8, 8, 8, 8, headBase); // Front
    sampleRegionIntoRect(backCanvas, bx + bw * 0.24, by, bw * 0.52, bh * 0.28, dstCtx, 24, 8, 8, 8, headBase); // Back
    sampleRegionIntoRect(rightCanvas, bx + bw * 0.24, by, bw * 0.52, bh * 0.28, dstCtx, 0, 8, 8, 8, headBase); // Right
    sampleRegionIntoRect(leftCanvas, bx + bw * 0.24, by, bw * 0.52, bh * 0.28, dstCtx, 16, 8, 8, 8, headBase); // Left
    sampleRegionIntoRect(frontCanvas, bx + bw * 0.24, by, bw * 0.52, bh * 0.1, dstCtx, 8, 0, 8, 8, headBase); // Top
    dstCtx.fillStyle = headBase;
    dstCtx.fillRect(16, 0, 8, 8); // Bottom

    // BODY (8×12×4 at 16,16)
    sampleRegionIntoRect(frontCanvas, bx + bw * 0.26, by + bh * 0.28, bw * 0.48, bh * 0.35, dstCtx, 20, 20, 8, 12, torsoBase);
    sampleRegionIntoRect(backCanvas, bx + bw * 0.26, by + bh * 0.28, bw * 0.48, bh * 0.35, dstCtx, 32, 20, 8, 12, torsoBase);
    sampleRegionIntoRect(rightCanvas, bx + bw * 0.32, by + bh * 0.28, bw * 0.36, bh * 0.35, dstCtx, 16, 20, 4, 12, torsoBase);
    sampleRegionIntoRect(leftCanvas, bx + bw * 0.32, by + bh * 0.28, bw * 0.36, bh * 0.35, dstCtx, 28, 20, 4, 12, torsoBase);
    dstCtx.fillStyle = torsoBase;
    dstCtx.fillRect(20, 16, 16, 4);

    // RIGHT ARM (4×12×4 at 40,16)
    sampleRegionIntoRect(frontCanvas, bx, by + bh * 0.28, bw * 0.28, bh * 0.36, dstCtx, 44, 20, 4, 12, armRBase);
    sampleRegionIntoRect(backCanvas, bx + bw * 0.72, by + bh * 0.28, bw * 0.28, bh * 0.36, dstCtx, 52, 20, 4, 12, armRBase);
    sampleRegionIntoRect(rightCanvas, bx + bw * 0.35, by + bh * 0.28, bw * 0.3, bh * 0.36, dstCtx, 40, 20, 4, 12, armRBase);
    dstCtx.fillStyle = armRBase;
    dstCtx.fillRect(48, 20, 4, 12);
    dstCtx.fillRect(44, 16, 8, 4);

    // LEFT ARM (4×12×4 at 32,48)
    sampleRegionIntoRect(frontCanvas, bx + bw * 0.72, by + bh * 0.28, bw * 0.28, bh * 0.36, dstCtx, 36, 52, 4, 12, armLBase);
    sampleRegionIntoRect(backCanvas, bx, by + bh * 0.28, bw * 0.28, bh * 0.36, dstCtx, 44, 52, 4, 12, armLBase);
    sampleRegionIntoRect(leftCanvas, bx + bw * 0.35, by + bh * 0.28, bw * 0.3, bh * 0.36, dstCtx, 40, 52, 4, 12, armLBase);
    dstCtx.fillStyle = armLBase;
    dstCtx.fillRect(32, 52, 4, 12);
    dstCtx.fillRect(36, 48, 8, 4);

    // RIGHT LEG (4×12×4 at 0,16)
    sampleRegionIntoRect(frontCanvas, bx + bw * 0.2, by + bh * 0.62, bw * 0.3, bh * 0.38, dstCtx, 4, 20, 4, 12, legRBase);
    sampleRegionIntoRect(backCanvas, bx + bw * 0.5, by + bh * 0.62, bw * 0.3, bh * 0.38, dstCtx, 12, 20, 4, 12, legRBase);
    sampleRegionIntoRect(rightCanvas, bx + bw * 0.35, by + bh * 0.62, bw * 0.3, bh * 0.38, dstCtx, 0, 20, 4, 12, legRBase);
    dstCtx.fillStyle = legRBase;
    dstCtx.fillRect(8, 20, 4, 12);
    dstCtx.fillRect(4, 16, 8, 4);

    // LEFT LEG (4×12×4 at 16,48)
    sampleRegionIntoRect(frontCanvas, bx + bw * 0.5, by + bh * 0.62, bw * 0.3, bh * 0.38, dstCtx, 20, 52, 4, 12, legLBase);
    sampleRegionIntoRect(backCanvas, bx + bw * 0.2, by + bh * 0.62, bw * 0.3, bh * 0.38, dstCtx, 28, 52, 4, 12, legLBase);
    sampleRegionIntoRect(leftCanvas, bx + bw * 0.35, by + bh * 0.62, bw * 0.3, bh * 0.38, dstCtx, 24, 52, 4, 12, legLBase);
    dstCtx.fillStyle = legLBase;
    dstCtx.fillRect(16, 52, 4, 12);
    dstCtx.fillRect(20, 48, 8, 4);

    setSkinVersion((v) => v + 1);
    setNoticeMsg(
      sourceKind === 'glb'
        ? 'Smart Auto-Map sampled all 4 angles of your .GLB into the 64×64 skin!'
        : 'Smart Auto-Map filled the 64×64 skin from your screenshot! Fine-tune with Brush/Eraser.'
    );
    setErrorMsg(null);
  };

  const applyUvToolAt = (clientX: number, clientY: number, isInitialClick: boolean) => {
    const canvas = uvCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const px = Math.floor(((clientX - rect.left) / rect.width) * 64);
    const py = Math.floor(((clientY - rect.top) / rect.height) * 64);
    if (px < 0 || px > 63 || py < 0 || py > 63) return;

    const ctx = skinBufferRef.current.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    if (activeTool === 'eyedropper') {
      const d = ctx.getImageData(px, py, 1, 1).data;
      if (d[3] > 0) setActiveColor(rgbaToHex(d[0], d[1], d[2]));
      setActiveTool('brush');
      return;
    }

    if (isInitialClick) pushHistorySnapshot();

    if (activeTool === 'fill') {
      const hit = UV_FACES.find((f) => px >= f.x && px < f.x + f.w && py >= f.y && py < f.y + f.h);
      if (hit) {
        ctx.fillStyle = activeColor;
        ctx.fillRect(hit.x, hit.y, hit.w, hit.h);
      } else {
        ctx.fillStyle = activeColor;
        ctx.fillRect(px, py, 1, 1);
      }
      setSkinVersion((v) => v + 1);
      return;
    }

    const paintOne = (cx: number, cy: number) => {
      const startOff = brushSize === 3 ? -1 : 0;
      const endOff = brushSize === 1 ? 0 : brushSize === 2 ? 1 : 1;
      for (let dy = startOff; dy <= endOff; dy++) {
        for (let dx = startOff; dx <= endOff; dx++) {
          const x = cx + dx;
          const y = cy + dy;
          if (x < 0 || x > 63 || y < 0 || y > 63) continue;
          if (activeTool === 'eraser') {
            ctx.clearRect(x, y, 1, 1);
          } else {
            ctx.fillStyle = shadeNoise ? varyHexShade(activeColor, 18) : activeColor;
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    };

    paintOne(px, py);
    // Optional horizontal mirror inside Head/Body front faces
    if (mirrorSymmetry) {
      if (px >= 8 && px < 16 && py >= 8 && py < 16) paintOne(23 - px, py);
      else if (px >= 20 && px < 28 && py >= 20 && py < 32) paintOne(47 - px, py);
    }

    // Direct GPU texture + UV update with zero React re-render during drag strokes
    refreshLiveTextureAndUv();
  };

  const handleUndo = useCallback(() => {
    const prev = historyRef.current.pop();
    if (!prev) return;
    const ctx = skinBufferRef.current.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    redoRef.current.push(ctx.getImageData(0, 0, 64, 64));
    ctx.putImageData(prev, 0, 0);
    setCanUndo(historyRef.current.length > 0);
    setCanRedo(true);
    setSkinVersion((v) => v + 1);
  }, []);

  const handleRedo = useCallback(() => {
    const next = redoRef.current.pop();
    if (!next) return;
    const ctx = skinBufferRef.current.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    historyRef.current.push(ctx.getImageData(0, 0, 64, 64));
    ctx.putImageData(next, 0, 0);
    setCanUndo(true);
    setCanRedo(redoRef.current.length > 0);
    setSkinVersion((v) => v + 1);
  }, []);

  // Keyboard shortcuts: Ctrl/Cmd+Z for Undo, Ctrl/Cmd+Y or Shift+Z for Redo
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey)) {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo]);

  const handleClearCanvas = () => {
    pushHistorySnapshot();
    const ctx = skinBufferRef.current.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, 64, 64);
    setSkinVersion((v) => v + 1);
    setNoticeMsg('Cleared 64×64 canvas.');
  };

  const handleResetSample = () => {
    pushHistorySnapshot();
    const sample = createBaseMannequinCanvas();
    const ctx = skinBufferRef.current.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 64, 64);
      ctx.drawImage(sample, 0, 0);
    }
    setSkinVersion((v) => v + 1);
  };

  const handleDownloadPng = () => {
    const cleanName =
      downloadName
        .trim()
        .replace(/\.png$/i, '')
        .replace(/[^a-zA-Z0-9_-]+/g, '_')
        .slice(0, 64) || 'zayro_minecraft_skin';
    const url = skinBufferRef.current.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${cleanName}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setNoticeMsg(`Downloaded ${cleanName}.png (64×64 Mine-imator & Bloxd.io ready!)`);
  };

  const handleFlipSkinHorizontal = () => {
    pushHistorySnapshot();
    const canvas = skinBufferRef.current;
    const tmp = document.createElement('canvas');
    tmp.width = 64;
    tmp.height = 64;
    const tCtx = tmp.getContext('2d');
    const dstCtx = canvas.getContext('2d');
    if (!tCtx || !dstCtx) return;
    tCtx.drawImage(canvas, 0, 0);
    dstCtx.clearRect(0, 0, 64, 64);
    dstCtx.save();
    dstCtx.translate(64, 0);
    dstCtx.scale(-1, 1);
    dstCtx.drawImage(tmp, 0, 0);
    dstCtx.restore();
    setSkinVersion((v) => v + 1);
    setNoticeMsg('Flipped 64×64 UV sheet horizontally.');
  };

  const handleExportSkinGlb = async () => {
    setExportingGlb(true);
    setErrorMsg(null);
    try {
      const fakeSource: LoadedImageSource = {
        image: new Image(),
        width: 64,
        height: 64,
        dataUrl: '',
        fileName: 'skin.png',
      };
      const built = buildMinecraftSkinRigModel(fakeSource, {
        armStyle: slimArms ? 'slim' : 'classic',
        showOverlay,
        heroPose,
        liveTextureCanvas: skinBufferRef.current,
      });
      const outFile = sanitizeGlbFileName(downloadName || 'zayro_minecraft_skin');
      await exportObjectAsGlb(built.group, outFile);
      built.dispose();
      setNoticeMsg(`Exported 3D Character Rig: ${outFile}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to export 3D .GLB skin rig.');
    } finally {
      setExportingGlb(false);
    }
  };

  return (
    <div className={`flex flex-col gap-4 ${fullHeight ? 'h-full min-h-[620px]' : ''}`}>
      {/* Studio Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0f1620] border border-white/[0.08] rounded-xl px-4 py-3 shrink-0">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
            <Layers className="w-5 h-5 text-[#00e5ff]" />
            <span>Zayro Studio Skin Converter</span>
          </h2>
          <p className="text-xs text-slate-400">
            Convert any character screenshot or 3D .GLB model into a 64×64 Minecraft/Bloxd.io skin for Mine-imator
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-lg bg-[#090d14] border border-white/[0.08] overflow-hidden">
            <input
              type="text"
              value={downloadName}
              onChange={(e) => setDownloadName(e.target.value)}
              placeholder="skin_name"
              maxLength={48}
              className="w-32 sm:w-36 bg-transparent px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none"
            />
            <span className="px-2 text-[11px] font-mono text-slate-500 border-l border-white/[0.06]">
              .png/.glb
            </span>
          </div>

          <button
            type="button"
            disabled={exportingGlb}
            onClick={() => void handleExportSkinGlb()}
            className="h-9 px-3.5 rounded-lg bg-[#00e5ff] hover:bg-cyan-300 disabled:opacity-50 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Box className="w-4 h-4" />
            <span>{exportingGlb ? 'Exporting...' : 'Export 3D Rig (.GLB)'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPng}
            className="h-9 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>Download 64×64 .PNG</span>
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 flex-1 min-h-0">
        {/* LEFT PANEL: Reference Screenshot / .GLB Model + Eyedropper + Smart Auto-Map */}
        <section className="lg:col-span-5 bg-[#0f1620] border border-white/[0.08] rounded-xl p-4 flex flex-col gap-3.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Source Reference (Image or .GLB)
            </h3>
            {sourceFileName && (
              <span className="text-[11px] text-slate-400 truncate max-w-[160px]">
                {sourceFileName}
              </span>
            )}
          </div>

          {/* Upload Buttons */}
          <div className="grid grid-cols-2 gap-2">
            <label className="h-9 px-3 rounded-lg bg-[#16202e] hover:bg-[#1d2b3e] border border-white/[0.08] text-xs font-medium text-slate-100 inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap">
              <ImagePlus className="w-3.5 h-3.5 text-emerald-400" />
              <span>Upload Screenshot</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) void handleUploadSource(f);
                }}
              />
            </label>

            <label className="h-9 px-3 rounded-lg bg-[#16202e] hover:bg-[#1d2b3e] border border-[#00e5ff]/35 text-xs font-medium text-[#99f6ff] inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap">
              <Box className="w-3.5 h-3.5 text-[#00e5ff]" />
              <span>Upload .GLB 3D</span>
              <input
                type="file"
                accept=".glb,.gltf"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) void handleUploadSource(f);
                }}
              />
            </label>
          </div>

          {/* Angle switcher when a 3D .GLB is loaded */}
          {sourceKind === 'glb' && (
            <div className="grid grid-cols-4 gap-1 p-0.5 rounded-lg bg-[#090d14] border border-white/[0.06]">
              {(['front', 'back', 'left', 'right'] as GlbAngle[]).map((ang) => (
                <button
                  key={ang}
                  type="button"
                  onClick={() => handleGlbAngleSwitch(ang)}
                  className={`h-7 rounded-md text-[11px] font-semibold capitalize transition-colors ${
                    activeGlbAngle === ang
                      ? 'bg-[#00e5ff] text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {ang}
                </button>
              ))}
            </div>
          )}

          {/* Interactive Eyedropper Source Canvas */}
          <div className="relative rounded-xl border border-white/[0.08] bg-[#090d14] aspect-square max-h-[300px] mx-auto w-full flex items-center justify-center overflow-hidden">
            {loadingSource && (
              <div className="absolute inset-0 z-10 bg-[#090d14]/85 flex flex-col items-center justify-center gap-2 text-xs text-slate-200">
                <Loader2 className="w-5 h-5 text-[#00e5ff] animate-spin" />
                <span>Capturing model angles...</span>
              </div>
            )}

            <canvas
              ref={sourceCanvasRef}
              width={280}
              height={280}
              onMouseMove={(e) => {
                if (sourceKind === 'none') return;
                setHoverColor(sampleSourcePixel(e));
              }}
              onMouseLeave={() => setHoverColor(null)}
              onClick={(e) => {
                if (sourceKind === 'none') return;
                const picked = sampleSourcePixel(e);
                if (picked) {
                  setActiveColor(picked);
                  setActiveTool('brush');
                  setNoticeMsg(`Picked color ${picked}`);
                }
              }}
              className={`w-full h-full object-contain ${
                sourceKind === 'none' ? 'opacity-0 pointer-events-none' : 'cursor-crosshair'
              }`}
            />

            {sourceKind === 'none' && !loadingSource && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center gap-2 text-slate-400">
                <Pipette className="w-7 h-7 text-[#00e5ff]/75" />
                <div className="text-xs font-medium text-slate-200">
                  Upload a character screenshot or .GLB 3D model
                </div>
                <p className="text-[11px] leading-relaxed">
                  Click anywhere to sample colors with the eyedropper, or use Smart Auto-Map to fill
                  all 64×64 Minecraft UV limbs automatically.
                </p>
              </div>
            )}

            {hoverColor && (
              <div className="pointer-events-none absolute top-2 right-2 bg-[#0b111a]/90 border border-white/15 rounded-md px-2 py-1 inline-flex items-center gap-1.5 text-[10px] font-mono text-white">
                <span
                  className="w-3 h-3 rounded-sm border border-white/25"
                  style={{ backgroundColor: hoverColor }}
                />
                <span>{hoverColor}</span>
              </div>
            )}
          </div>

          {/* Smart Auto-Map Button */}
          <button
            type="button"
            disabled={sourceKind === 'none' || loadingSource}
            onClick={handleSmartAutoMap}
            className="w-full h-10 rounded-lg bg-[#00e5ff] hover:bg-[#38ecff] disabled:opacity-45 text-slate-950 font-bold text-xs inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Wand2 className="w-4 h-4" />
            <span>Smart Auto-Map to 64×64 Skin</span>
          </button>

          {/* Active Color + Swatches */}
          <div className="space-y-2 pt-2 border-t border-white/[0.06]">
            <div className="flex items-center gap-2.5">
              <label className="relative w-9 h-9 rounded-lg border border-white/20 overflow-hidden cursor-pointer shrink-0">
                <input
                  type="color"
                  value={activeColor}
                  onChange={(e) => setActiveColor(e.target.value)}
                  className="absolute inset-0 w-12 h-12 -top-1 -left-1 cursor-pointer"
                />
              </label>
              <input
                type="text"
                value={activeColor}
                onChange={(e) => {
                  const v = e.target.value;
                  if (/^#[0-9a-fA-F]{0,6}$/.test(v)) setActiveColor(v);
                }}
                className="w-24 h-8 px-2.5 rounded-lg bg-[#090d14] border border-white/[0.08] text-xs font-mono text-slate-100 focus:outline-none focus:border-[#00e5ff]"
              />
              <span className="text-[11px] text-slate-400">Active Brush Color</span>
            </div>

            <div className="grid grid-cols-6 gap-1.5">
              {QUICK_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => {
                    setActiveColor(hex);
                    setActiveTool('brush');
                  }}
                  className={`h-6 rounded border transition-transform ${
                    activeColor.toLowerCase() === hex.toLowerCase()
                      ? 'border-white scale-105'
                      : 'border-white/15 hover:scale-105'
                  }`}
                  style={{ backgroundColor: hex }}
                  title={hex}
                />
              ))}
            </div>
          </div>

          {errorMsg && <p className="text-xs text-rose-400">{errorMsg}</p>}
          {noticeMsg && (
            <p className="text-xs text-emerald-300 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{noticeMsg}</span>
            </p>
          )}
        </section>

        {/* RIGHT PANEL: 2D 64×64 UV Editor + Live Rotating 3D Blocky Preview */}
        <section className="lg:col-span-7 flex flex-col gap-5 min-h-0">
          {/* Interactive 2D 64×64 UV Canvas */}
          <div className="bg-[#0f1620] border border-white/[0.08] rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                {([
                  { id: 'brush', label: 'Brush', icon: Paintbrush },
                  { id: 'eraser', label: 'Eraser', icon: Eraser },
                  { id: 'fill', label: 'Fill Face', icon: PaintBucket },
                  { id: 'eyedropper', label: 'Pick', icon: Pipette },
                ] as const).map((t) => {
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveTool(t.id)}
                      className={`h-7 px-2.5 rounded-md text-[11px] font-medium border inline-flex items-center gap-1 transition-colors ${
                        activeTool === t.id
                          ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                          : 'bg-[#16202e] text-slate-300 border-white/[0.07] hover:text-white'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{t.label}</span>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => setMirrorSymmetry((v) => !v)}
                  className={`h-7 px-2 rounded-md text-[11px] font-medium border ${
                    mirrorSymmetry
                      ? 'bg-[#00e5ff]/20 border-[#00e5ff]/60 text-[#99f6ff]'
                      : 'bg-[#16202e] border-white/[0.07] text-slate-300'
                  }`}
                  title="Mirror painting across front face & torso"
                >
                  Mirror
                </button>

                <button
                  type="button"
                  onClick={() => setShadeNoise((v) => !v)}
                  className={`h-7 px-2 rounded-md text-[11px] font-medium border inline-flex items-center gap-1 ${
                    shadeNoise
                      ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                      : 'bg-[#16202e] border-white/[0.07] text-slate-300'
                  }`}
                  title="Adds subtle natural shading noise per pixel while brushing"
                >
                  <Sparkles className="w-3 h-3" />
                  Shade
                </button>

                <div className="inline-flex items-center rounded-md bg-[#090d14] border border-white/[0.07] p-0.5">
                  {([1, 2, 3] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setBrushSize(sz)}
                      className={`h-6 px-1.5 rounded text-[10px] font-mono ${
                        brushSize === sz ? 'bg-emerald-500 text-slate-950 font-bold' : 'text-slate-300'
                      }`}
                    >
                      {sz}px
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={!canUndo}
                  className="h-7 w-7 rounded-md bg-[#16202e] border border-white/[0.07] text-slate-200 disabled:opacity-35 inline-flex items-center justify-center"
                  title="Undo"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleRedo}
                  disabled={!canRedo}
                  className="h-7 w-7 rounded-md bg-[#16202e] border border-white/[0.07] text-slate-200 disabled:opacity-35 inline-flex items-center justify-center"
                  title="Redo"
                >
                  <Redo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleFlipSkinHorizontal}
                  className="h-7 w-7 rounded-md bg-[#16202e] hover:bg-[#1e2c40] border border-white/[0.07] text-slate-200 inline-flex items-center justify-center"
                  title="Flip 64×64 UV Horizontally"
                >
                  <FlipHorizontal2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowLabels((v) => !v)}
                  className={`h-7 px-2 rounded-md text-[11px] border inline-flex items-center gap-1 ${
                    showLabels
                      ? 'bg-[#00e5ff]/20 border-[#00e5ff]/55 text-[#99f6ff]'
                      : 'bg-[#16202e] border-white/[0.07] text-slate-300'
                  }`}
                >
                  <Tag className="w-3 h-3" />
                  <span>Guides</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowGrid((v) => !v)}
                  className={`h-7 w-7 rounded-md border inline-flex items-center justify-center ${
                    showGrid
                      ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                      : 'bg-[#16202e] border-white/[0.07] text-slate-300'
                  }`}
                  title="Toggle pixel grid"
                >
                  <Grid3x3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleResetSample}
                  className="h-7 px-2 rounded-md bg-[#16202e] hover:bg-[#1e2c40] border border-white/[0.07] text-[11px] text-slate-300"
                >
                  Sample
                </button>
                <button
                  type="button"
                  onClick={handleClearCanvas}
                  className="h-7 w-7 rounded-md bg-[#16202e] hover:bg-rose-500/20 border border-white/[0.07] text-slate-300 hover:text-rose-300 inline-flex items-center justify-center"
                  title="Clear 64×64 canvas"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* 64×64 UV Painting Board */}
            <div className="relative w-full max-w-[448px] aspect-square mx-auto rounded-lg overflow-hidden border border-white/15 bg-[#0b1018] select-none">
              {/* Subtle checkerboard background */}
              <div
                className="absolute inset-0 opacity-35"
                style={{
                  backgroundImage:
                    'linear-gradient(45deg, #1b2434 25%, transparent 25%), linear-gradient(-45deg, #1b2434 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1b2434 75%), linear-gradient(-45deg, transparent 75%, #1b2434 75%)',
                  backgroundSize: '14px 14px',
                  backgroundPosition: '0 0, 0 7px, 7px -7px, -7px 0',
                }}
              />

              <canvas
                ref={uvCanvasRef}
                width={64}
                height={64}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setIsPainting(true);
                  applyUvToolAt(e.clientX, e.clientY, true);
                }}
                onPointerMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const px = Math.max(0, Math.min(63, Math.floor(((e.clientX - rect.left) / rect.width) * 64)));
                  const py = Math.max(0, Math.min(63, Math.floor(((e.clientY - rect.top) / rect.height) * 64)));
                  if (!lastHoverRef.current || lastHoverRef.current.x !== px || lastHoverRef.current.y !== py) {
                    lastHoverRef.current = { x: px, y: py };
                    setHoverUv({ x: px, y: py });
                  }
                  if (!isPainting) return;
                  if (activeTool === 'brush' || activeTool === 'eraser') {
                    applyUvToolAt(e.clientX, e.clientY, false);
                  }
                }}
                onPointerUp={(e) => {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                  setIsPainting(false);
                }}
                onPointerCancel={() => setIsPainting(false)}
                onPointerLeave={() => {
                  setIsPainting(false);
                  lastHoverRef.current = null;
                  setHoverUv(null);
                }}
                className="relative z-10 w-full h-full cursor-crosshair touch-none"
                style={{ imageRendering: 'pixelated' }}
              />

              {hoverUv && (
                <div className="pointer-events-none absolute bottom-1.5 right-1.5 z-40 px-1.5 py-0.5 rounded bg-black/75 border border-white/15 text-[10px] font-mono tabular-nums text-slate-200">
                  x:{hoverUv.x} y:{hoverUv.y}
                </div>
              )}

              {/* Pixel grid overlay */}
              {showGrid && (
                <div
                  className="pointer-events-none absolute inset-0 z-20 opacity-20"
                  style={{
                    backgroundImage:
                      'linear-gradient(to right, #94a3b8 1px, transparent 1px), linear-gradient(to bottom, #94a3b8 1px, transparent 1px)',
                    backgroundSize: 'calc(100% / 64) calc(100% / 64)',
                  }}
                />
              )}

              {/* Labeled Minecraft UV Guide Regions (never baked into PNG download) */}
              {showLabels && (
                <div className="pointer-events-none absolute inset-0 z-30">
                  {UV_REGION_LABELS.map((r) => (
                    <div
                      key={r.id}
                      style={{
                        left: `${(r.x / 64) * 100}%`,
                        top: `${(r.y / 64) * 100}%`,
                        width: `${(r.w / 64) * 100}%`,
                        height: `${(r.h / 64) * 100}%`,
                        borderColor: r.color,
                      }}
                      className="absolute border flex items-start justify-start p-0.5"
                    >
                      <span
                        className="px-1 rounded text-[9px] font-bold tracking-wide text-white bg-black/65"
                      >
                        {r.label}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Live Rotating 3D Blocky Character Preview */}
          <div className="bg-[#090e16] border border-white/[0.08] rounded-xl overflow-hidden flex flex-col min-h-[270px] flex-1">
            <div className="h-10 px-3.5 bg-[#121925] border-b border-white/[0.07] flex items-center justify-between gap-2 shrink-0">
              <span className="text-xs font-semibold text-slate-200">
                Live 3D Character Preview (64×64)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setHeroPose((v) => !v)}
                  className={`h-6 px-2 rounded border text-[10px] font-medium whitespace-nowrap ${
                    heroPose
                      ? 'bg-amber-500/20 border-amber-400/55 text-amber-200'
                      : 'bg-[#1b2434] border-white/[0.08] text-slate-300'
                  }`}
                >
                  {heroPose ? 'Hero Pose' : 'T-Pose'}
                </button>
                <button
                  type="button"
                  onClick={() => setSlimArms((v) => !v)}
                  className="h-6 px-2 rounded bg-[#1b2434] border border-white/[0.08] text-[10px] font-medium text-slate-200 whitespace-nowrap"
                >
                  {slimArms ? 'Slim 3px' : 'Classic 4px'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowOverlay((v) => !v)}
                  className={`h-6 px-2 rounded border text-[10px] font-medium ${
                    showOverlay
                      ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                      : 'bg-[#1b2434] border-white/[0.08] text-slate-300'
                  }`}
                >
                  Overlay
                </button>
                <button
                  type="button"
                  onClick={() => setAutoRotate((v) => !v)}
                  className={`h-6 px-2 rounded border text-[10px] font-medium inline-flex items-center gap-1 ${
                    autoRotate
                      ? 'bg-[#00e5ff]/20 border-[#00e5ff]/55 text-[#99f6ff]'
                      : 'bg-[#1b2434] border-white/[0.08] text-slate-300'
                  }`}
                >
                  <RotateCw className="w-3 h-3" />
                  <span>Spin</span>
                </button>
                <button
                  type="button"
                  onClick={() => previewRuntimeRef.current?.resetCamera()}
                  className="h-6 w-6 rounded bg-[#1b2434] border border-white/[0.08] text-slate-300 inline-flex items-center justify-center"
                  title="Reset Camera"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              </div>
            </div>
            <div ref={previewMountRef} className="flex-1 min-h-[230px] relative" />
          </div>
        </section>
      </div>
    </div>
  );
};
