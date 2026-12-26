import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Download,
  Eraser,
  ExternalLink,
  FlipHorizontal2,
  FlipVertical2,
  Grid,
  ImagePlus,
  PaintBucket,
  Palette,
  Pencil,
  Pipette,
  RotateCw,
  Sparkles,
  Trash2,
  Undo2,
} from 'lucide-react';
import { BatchTextureConverterPanel } from './BatchTextureConverterPanel';

export interface TextureMakerSectionProps {
  onCanvasChange?: (dataUrl: string) => void;
  pendingImport?: { dataUrl: string; fileName: string; nonce: number } | null;
  onPendingImportHandled?: () => void;
}

type PaintBrush = 'pencil' | 'eraser' | 'fill' | 'eyedropper';
type GridResolution = 16 | 32 | 64 | 128;

const PISKEL_URL = 'https://www.piskelapp.com/p/create/sprite/';

const MC_PALETTE = [
  '#10b981',
  '#059669',
  '#34d399',
  '#38bdf8',
  '#0284c7',
  '#f59e0b',
  '#d97706',
  '#ef4444',
  '#991b1b',
  '#a855f7',
  '#7c3aed',
  '#84cc16',
  '#78350f',
  '#451a03',
  '#f8fafc',
  '#94a3b8',
  '#475569',
  '#0f172a',
];

const BLOXD_STARTER_TEXTURES = [
  { file: 'grass_top.png', label: 'Grass Top' },
  { file: 'grass_side.png', label: 'Grass Side' },
  { file: 'moonstone_ore.png', label: 'Moonstone Ore' },
  { file: 'moonstone_explosive_side.png', label: 'Moonstone TNT' },
  { file: 'diamond_sword.png', label: 'Diamond Sword' },
  { file: 'crafting_table_top.png', label: 'Crafting Top' },
  { file: 'log_maple.png', label: 'Maple Log' },
  { file: 'watermelon_slice.png', label: 'Melon Slice' },
] as const;

function sanitizeExportStem(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/\.png$/i, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || 'zayro-texture';
}

function getStampBounds(cx: number, cy: number, size: number, gridSize: number) {
  const radius = size === 1 ? 0 : Math.floor(size / 2);
  const minX = Math.max(0, cx - radius);
  const maxX = Math.min(gridSize - 1, cx - radius + size - 1);
  const minY = Math.max(0, cy - radius);
  const maxY = Math.min(gridSize - 1, cy - radius + size - 1);
  return { minX, maxX, minY, maxY };
}

function createPresetPixels(
  preset: 'blank' | 'emerald-ore' | 'diamond-sword' | 'creeper'
): string[] {
  const arr = Array(16 * 16).fill('');
  const set = (x: number, y: number, color: string) => {
    if (x >= 0 && x < 16 && y >= 0 && y < 16) arr[y * 16 + x] = color;
  };

  if (preset === 'emerald-ore') {
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const shade = (x * 7 + y * 13) % 4;
        arr[y * 16 + x] =
          shade === 0 ? '#475569' : shade === 1 ? '#334155' : shade === 2 ? '#64748b' : '#3f4b5b';
      }
    }
    const gems: Array<[number, number, string]> = [
      [3, 3, '#10b981'],
      [4, 3, '#34d399'],
      [3, 4, '#059669'],
      [4, 4, '#10b981'],
      [10, 4, '#34d399'],
      [11, 4, '#10b981'],
      [10, 5, '#059669'],
      [6, 8, '#10b981'],
      [7, 8, '#34d399'],
      [7, 9, '#10b981'],
      [6, 9, '#059669'],
      [11, 11, '#34d399'],
      [12, 11, '#10b981'],
      [11, 12, '#059669'],
      [3, 11, '#10b981'],
      [4, 12, '#34d399'],
    ];
    gems.forEach(([x, y, c]) => set(x, y, c));
  } else if (preset === 'diamond-sword') {
    for (let i = 0; i < 9; i++) {
      const x = 13 - i;
      const y = 2 + i;
      set(x, y, '#38bdf8');
      set(x - 1, y, '#7dd3fc');
      set(x, y + 1, '#0284c7');
    }
    set(14, 1, '#bae6fd');
    set(13, 1, '#38bdf8');
    set(14, 2, '#0284c7');
    [
      [3, 9],
      [4, 10],
      [5, 11],
      [6, 12],
      [2, 10],
      [5, 12],
    ].forEach(([x, y]) => set(x, y, '#0f766e'));
    set(3, 12, '#78350f');
    set(2, 13, '#78350f');
    set(1, 14, '#f59e0b');
  } else if (preset === 'creeper') {
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const tone = (x + y * 3) % 3;
        arr[y * 16 + x] = tone === 0 ? '#16a34a' : tone === 1 ? '#22c55e' : '#15803d';
      }
    }
    const face = [
      [3, 4], [4, 4], [5, 4], [10, 4], [11, 4], [12, 4],
      [3, 5], [4, 5], [5, 5], [10, 5], [11, 5], [12, 5],
      [3, 6], [4, 6], [5, 6], [10, 6], [11, 6], [12, 6],
      [6, 7], [7, 7], [8, 7], [9, 7],
      [6, 8], [7, 8], [8, 8], [9, 8],
      [5, 9], [6, 9], [7, 9], [8, 9], [9, 9], [10, 9],
      [5, 10], [6, 10], [7, 10], [8, 10], [9, 10], [10, 10],
      [5, 11], [6, 11], [9, 11], [10, 11],
      [5, 12], [6, 12], [9, 12], [10, 12],
    ];
    face.forEach(([x, y]) => set(x, y, '#090e12'));
  }

  return arr;
}

function resamplePixels(src: string[], srcSize: number, dstSize: number): string[] {
  if (srcSize === dstSize) return [...src];
  const out = Array(dstSize * dstSize).fill('');
  for (let y = 0; y < dstSize; y++) {
    const sy = Math.min(srcSize - 1, Math.floor((y * srcSize) / dstSize));
    for (let x = 0; x < dstSize; x++) {
      const sx = Math.min(srcSize - 1, Math.floor((x * srcSize) / dstSize));
      out[y * dstSize + x] = src[sy * srcSize + sx] || '';
    }
  }
  return out;
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (v: number) => v.toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function varyTextureHexShade(hex: string, maxDelta = 16): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const shift = Math.round((Math.random() * 2 - 1) * maxDelta);
  const clamp = (v: number) => Math.max(0, Math.min(255, v));
  return rgbToHex(clamp(r + shift), clamp(g + shift), clamp(b + shift));
}

export const TextureMakerSection: React.FC<TextureMakerSectionProps> = ({
  onCanvasChange,
  pendingImport,
  onPendingImportHandled,
}) => {
  const [studioTab, setStudioTab] = useState<'editor' | 'converter'>('editor');
  const [gridSize, setGridSize] = useState<GridResolution>(16);
  const [pixels, setPixels] = useState<string[]>(() => createPresetPixels('emerald-ore'));
  const [history, setHistory] = useState<Array<{ size: GridResolution; pixels: string[] }>>([]);
  const [activeColor, setActiveColor] = useState('#10b981');
  const [brush, setBrush] = useState<PaintBrush>('pencil');
  const [brushSize, setBrushSize] = useState<1 | 2 | 4 | 8>(1);
  const [shadeNoise, setShadeNoise] = useState(false);
  const [mirrorX, setMirrorX] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [keepSizeOnImport, setKeepSizeOnImport] = useState(false);
  const [textureName, setTextureName] = useState('emerald_ore');
  const [hoverCoord, setHoverCoord] = useState<{ x: number; y: number } | null>(null);
  const [importStatus, setImportStatus] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gridOverlayRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isDrawingRef = useRef(false);
  const isRightEraseRef = useRef(false);
  const strokeSavedRef = useRef(false);
  const lastCoordRef = useRef<{ x: number; y: number } | null>(null);

  // Synced refs ensure pure state updates without calling setState inside state updaters
  const gridSizeRef = useRef<GridResolution>(gridSize);
  const pixelsRef = useRef<string[]>(pixels);
  const historyRef = useRef<Array<{ size: GridResolution; pixels: string[] }>>(history);
  gridSizeRef.current = gridSize;
  pixelsRef.current = pixels;
  historyRef.current = history;

  const commitCanvasState = useCallback(
    (nextPixels: string[], nextSize: GridResolution, pushSnapshot?: { size: GridResolution; pixels: string[] }) => {
      if (pushSnapshot) {
        const nextHistory = [...historyRef.current.slice(-29), pushSnapshot];
        historyRef.current = nextHistory;
        setHistory(nextHistory);
      }
      pixelsRef.current = nextPixels;
      gridSizeRef.current = nextSize;
      setPixels(nextPixels);
      if (nextSize !== gridSize) {
        setGridSize(nextSize);
      }
    },
    [gridSize]
  );

  useEffect(() => {
    const onPointerUp = () => {
      isDrawingRef.current = false;
      isRightEraseRef.current = false;
      strokeSavedRef.current = false;
      lastCoordRef.current = null;
    };
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, []);

  // Render pixel array to main canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, gridSize, gridSize);
    for (let i = 0; i < pixels.length; i++) {
      const col = pixels[i];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(i % gridSize, Math.floor(i / gridSize), 1, 1);
    }
  }, [pixels, gridSize]);

  // Render crisp grid lines + exact hover cursor & mirror preview overlay
  useEffect(() => {
    const overlay = gridOverlayRef.current;
    if (!overlay) return;
    const ctx = overlay.getContext('2d');
    if (!ctx) return;

    const w = overlay.width;
    const h = overlay.height;
    ctx.clearRect(0, 0, w, h);

    const cell = w / gridSize;

    if (showGrid && gridSize <= 64) {
      ctx.strokeStyle = gridSize === 64 ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.09)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 1; i < gridSize; i++) {
        const pos = Math.round(i * cell) + 0.5;
        ctx.moveTo(pos, 0);
        ctx.lineTo(pos, h);
        ctx.moveTo(0, pos);
        ctx.lineTo(w, pos);
      }
      ctx.stroke();
    } else if (showGrid && gridSize === 128) {
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 8; i < gridSize; i += 8) {
        const pos = Math.round(i * cell) + 0.5;
        ctx.moveTo(pos, 0);
        ctx.lineTo(pos, h);
        ctx.moveTo(0, pos);
        ctx.lineTo(w, pos);
      }
      ctx.stroke();
    }

    if (mirrorX) {
      const midX = Math.round((gridSize / 2) * cell) + 0.5;
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.38)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(midX, 0);
      ctx.lineTo(midX, h);
      ctx.stroke();
      ctx.restore();
    }

    if (hoverCoord) {
      const effectiveSize = brush === 'fill' || brush === 'eyedropper' ? 1 : brushSize;
      const { minX, maxX, minY, maxY } = getStampBounds(
        hoverCoord.x,
        hoverCoord.y,
        effectiveSize,
        gridSize
      );
      const spanX = maxX - minX + 1;
      const spanY = maxY - minY + 1;

      ctx.strokeStyle = brush === 'eraser' ? '#f43f5e' : '#34d399';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(minX * cell, minY * cell, spanX * cell, spanY * cell);

      if (mirrorX && brush !== 'eyedropper') {
        const mxMin = gridSize - 1 - maxX;
        ctx.save();
        ctx.strokeStyle = brush === 'eraser' ? 'rgba(244,63,94,0.7)' : 'rgba(56,189,248,0.85)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([3, 2]);
        ctx.strokeRect(mxMin * cell, minY * cell, spanX * cell, spanY * cell);
        ctx.restore();
      }
    }
  }, [gridSize, showGrid, hoverCoord, brushSize, brush, mirrorX]);

  const handleUndo = useCallback(() => {
    const prevHist = historyRef.current;
    if (prevHist.length === 0) return;
    const last = prevHist[prevHist.length - 1];
    const remaining = prevHist.slice(0, -1);
    historyRef.current = remaining;
    pixelsRef.current = last.pixels;
    gridSizeRef.current = last.size;
    setHistory(remaining);
    setGridSize(last.size);
    setPixels(last.pixels);
  }, []);

  const handleGridSizeChange = (nextSize: GridResolution) => {
    const curSize = gridSizeRef.current;
    if (nextSize === curSize) return;
    const curPixels = pixelsRef.current;
    const hasArt = curPixels.some((p) => p !== '');
    const resized = hasArt
      ? resamplePixels(curPixels, curSize, nextSize)
      : Array(nextSize * nextSize).fill('');
    commitCanvasState(resized, nextSize, { size: curSize, pixels: [...curPixels] });
  };

  const handleTransformCanvas = (op: 'rotate90' | 'flipH' | 'flipV' | 'shiftL' | 'shiftR' | 'shiftU' | 'shiftD') => {
    const sz = gridSizeRef.current;
    const src = pixelsRef.current;
    const out = Array(sz * sz).fill('');
    for (let y = 0; y < sz; y++) {
      for (let x = 0; x < sz; x++) {
        const col = src[y * sz + x];
        let nx = x;
        let ny = y;
        if (op === 'rotate90') {
          nx = sz - 1 - y;
          ny = x;
        } else if (op === 'flipH') {
          nx = sz - 1 - x;
        } else if (op === 'flipV') {
          ny = sz - 1 - y;
        } else if (op === 'shiftL') {
          nx = (x - 1 + sz) % sz;
        } else if (op === 'shiftR') {
          nx = (x + 1) % sz;
        } else if (op === 'shiftU') {
          ny = (y - 1 + sz) % sz;
        } else if (op === 'shiftD') {
          ny = (y + 1) % sz;
        }
        out[ny * sz + nx] = col;
      }
    }
    commitCanvasState(out, sz, { size: sz, pixels: [...src] });
  };

  const loadPreset = (preset: 'blank' | 'emerald-ore' | 'diamond-sword' | 'creeper') => {
    const curSize = gridSizeRef.current;
    const curPixels = pixelsRef.current;
    const nextName =
      preset === 'blank' ? 'custom_texture' : preset.replace(/-/g, '_');
    setTextureName(nextName);
    if (preset === 'blank') {
      commitCanvasState(Array(curSize * curSize).fill(''), curSize, {
        size: curSize,
        pixels: [...curPixels],
      });
      return;
    }
    const base16 = createPresetPixels(preset);
    const nextPixels = curSize === 16 ? base16 : resamplePixels(base16, 16, curSize);
    commitCanvasState(nextPixels, curSize, { size: curSize, pixels: [...curPixels] });
    setImportStatus(`Loaded template: ${nextName}.png (${curSize}×${curSize}px)`);
  };

  const importImageSrc = useCallback(
    (srcUrl: string, labelName: string, revokeAfter = false) => {
      const img = new Image();
      img.onload = () => {
        if (revokeAfter) URL.revokeObjectURL(srcUrl);

        const curSize = gridSizeRef.current;
        const curPixels = pixelsRef.current;

        let targetSize: GridResolution = curSize;
        if (
          !keepSizeOnImport &&
          img.width === img.height &&
          (img.width === 16 || img.width === 32 || img.width === 64 || img.width === 128)
        ) {
          targetSize = img.width;
        }

        const offscreen = document.createElement('canvas');
        offscreen.width = targetSize;
        offscreen.height = targetSize;
        const ctx = offscreen.getContext('2d');
        if (!ctx) return;

        ctx.clearRect(0, 0, targetSize, targetSize);
        // Always enforce Nearest-Neighbor (no blurry bilinear smoothing)
        ctx.imageSmoothingEnabled = false;

        const scale = Math.min(targetSize / img.width, targetSize / img.height);
        const drawW = Math.max(1, Math.round(img.width * scale));
        const drawH = Math.max(1, Math.round(img.height * scale));
        const offsetX = Math.floor((targetSize - drawW) / 2);
        const offsetY = Math.floor((targetSize - drawH) / 2);
        ctx.drawImage(img, offsetX, offsetY, drawW, drawH);

        const imageData = ctx.getImageData(0, 0, targetSize, targetSize).data;
        const imported: string[] = Array(targetSize * targetSize).fill('');
        for (let i = 0; i < targetSize * targetSize; i++) {
          const a = imageData[i * 4 + 3];
          if (a < 128) continue;
          imported[i] = rgbToHex(imageData[i * 4], imageData[i * 4 + 1], imageData[i * 4 + 2]);
        }

        commitCanvasState(imported, targetSize, { size: curSize, pixels: [...curPixels] });
        setTextureName(sanitizeExportStem(labelName));
        setImportStatus(
          `Loaded ${labelName} (${img.width}×${img.height}) → ${targetSize}×${targetSize}px`
        );
      };
      img.onerror = () => {
        if (revokeAfter) URL.revokeObjectURL(srcUrl);
        setImportStatus(`Could not load ${labelName}.`);
      };
      img.src = srcUrl;
    },
    [keepSizeOnImport, commitCanvasState]
  );

  // Consume incoming texture edits from Auto Texture Generator / Bloxd Studio
  useEffect(() => {
    if (!pendingImport) return;
    setStudioTab('editor');
    importImageSrc(pendingImport.dataUrl, pendingImport.fileName, false);
    onPendingImportHandled?.();
  }, [pendingImport, importImageSrc, onPendingImportHandled]);

  // Keyboard shortcuts (Ctrl+Z Undo, B/E/G/I tools, M Mirror, H Grid)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (studioTab !== 'editor') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === 'b') setBrush('pencil');
      else if (key === 'e') setBrush('eraser');
      else if (key === 'g') setBrush('fill');
      else if (key === 'i') setBrush('eyedropper');
      else if (key === 'm') setMirrorX((m) => !m);
      else if (key === 'h') setShowGrid((g) => !g);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [studioTab, handleUndo]);

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    importImageSrc(objectUrl, file.name, true);
  };

  const floodFill = (startX: number, startY: number, replacementColor: string) => {
    const curSize = gridSizeRef.current;
    const prev = pixelsRef.current;
    const startIdx = startY * curSize + startX;
    const targetColor = prev[startIdx];
    const next = [...prev];
    let modified = false;

    const runFillFrom = (seedIdx: number, matchColor: string) => {
      if (matchColor === replacementColor) return;
      const queue = [seedIdx];
      const visited = new Uint8Array(curSize * curSize);
      let head = 0;

      while (head < queue.length) {
        const idx = queue[head++];
        if (visited[idx]) continue;
        visited[idx] = 1;
        if (next[idx] !== matchColor) continue;
        next[idx] = replacementColor;
        modified = true;

        const x = idx % curSize;
        const y = Math.floor(idx / curSize);
        if (x > 0) queue.push(idx - 1);
        if (x < curSize - 1) queue.push(idx + 1);
        if (y > 0) queue.push(idx - curSize);
        if (y < curSize - 1) queue.push(idx + curSize);
      }
    };

    runFillFrom(startIdx, targetColor);

    if (mirrorX) {
      const mx = curSize - 1 - startX;
      const mirrorIdx = startY * curSize + mx;
      const mirrorTarget = next[mirrorIdx];
      if (mirrorTarget !== replacementColor) {
        runFillFrom(mirrorIdx, mirrorTarget);
      }
    }

    if (!modified) return;
    commitCanvasState(next, curSize, { size: curSize, pixels: [...prev] });
  };

  const paintPoints = (
    points: Array<{ x: number; y: number }>,
    isClick: boolean,
    forceErase = false
  ) => {
    if (points.length === 0) return;
    const curSize = gridSizeRef.current;
    const prev = pixelsRef.current;
    const first = points[0];
    const firstIdx = first.y * curSize + first.x;

    if (!forceErase && brush === 'eyedropper') {
      const picked = prev[firstIdx];
      if (picked) {
        setActiveColor(picked);
        setBrush('pencil');
      }
      return;
    }

    if (!forceErase && brush === 'fill') {
      if (isClick) floodFill(first.x, first.y, activeColor);
      return;
    }

    const isErasing = forceErase || brush === 'eraser';
    const copy = [...prev];
    let modified = false;

    const setStamp = (cx: number, cy: number) => {
      const { minX, maxX, minY, maxY } = getStampBounds(cx, cy, brushSize, curSize);
      for (let py = minY; py <= maxY; py++) {
        for (let px = minX; px <= maxX; px++) {
          const val = isErasing ? '' : shadeNoise ? varyTextureHexShade(activeColor, 16) : activeColor;
          const idx = py * curSize + px;
          if (copy[idx] !== val) {
            copy[idx] = val;
            modified = true;
          }
          if (mirrorX) {
            const mx = curSize - 1 - px;
            const mIdx = py * curSize + mx;
            if (copy[mIdx] !== val) {
              copy[mIdx] = val;
              modified = true;
            }
          }
        }
      }
    };

    points.forEach((pt) => setStamp(pt.x, pt.y));
    if (!modified) return;

    if (!strokeSavedRef.current) {
      strokeSavedRef.current = true;
      commitCanvasState(copy, curSize, { size: curSize, pixels: [...prev] });
    } else {
      commitCanvasState(copy, curSize);
    }
  };

  const getCoordFromEvent = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const curSize = gridSizeRef.current;
    const x = Math.max(
      0,
      Math.min(curSize - 1, Math.floor(((e.clientX - rect.left) / rect.width) * curSize))
    );
    const y = Math.max(
      0,
      Math.min(curSize - 1, Math.floor(((e.clientY - rect.top) / rect.height) * curSize))
    );
    return { x, y };
  };

  const getLinePoints = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const pts: Array<{ x: number; y: number }> = [];
    let x0 = a.x;
    let y0 = a.y;
    const x1 = b.x;
    const y1 = b.y;
    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;

    while (true) {
      pts.push({ x: x0, y: y0 });
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        x0 += sx;
      }
      if (e2 < dx) {
        err += dx;
        y0 += sy;
      }
    }
    return pts;
  };

  const previewDataUrl = useMemo(() => {
    if (typeof document === 'undefined') return '';
    const canvas = document.createElement('canvas');
    canvas.width = gridSize;
    canvas.height = gridSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    for (let i = 0; i < pixels.length; i++) {
      const col = pixels[i];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(i % gridSize, Math.floor(i / gridSize), 1, 1);
    }
    return canvas.toDataURL('image/png');
  }, [pixels, gridSize]);

  useEffect(() => {
    if (!previewDataUrl) return;
    onCanvasChange?.(previewDataUrl);
    try {
      window.localStorage.setItem('zayro_editor_canvas_png', previewDataUrl);
    } catch {
      // ignore storage quota failure
    }
  }, [previewDataUrl, onCanvasChange]);

  const handleDownloadPng = (hd: boolean) => {
    const scale = hd ? Math.max(1, Math.floor(512 / gridSize)) : 1;
    const outSize = gridSize * scale;
    const canvas = document.createElement('canvas');
    canvas.width = outSize;
    canvas.height = outSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    for (let i = 0; i < pixels.length; i++) {
      const col = pixels[i];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect((i % gridSize) * scale, Math.floor(i / gridSize) * scale, scale, scale);
    }
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    const stem = sanitizeExportStem(textureName);
    a.href = url;
    a.download = hd ? `${stem}-${gridSize}x${gridSize}-hd.png` : `${stem}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  return (
    <div className="space-y-6">
      {/* Hidden File Input for Import */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/bmp"
        onChange={handleImportFile}
        className="hidden"
      />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#0c1419]/92 backdrop-blur-md border border-emerald-900/60 rounded-xl p-5">
        <div>
          <h2 className="text-xl font-bold text-slate-50 flex items-center gap-2">
            <Palette className="w-5 h-5 text-emerald-400" />
            Zayro Texture & Sprite Studio
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Create or import 16×16 up to 128×128 Minecraft & Bloxd.io textures with live tile preview
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setStudioTab('editor')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                studioTab === 'editor'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Palette className="w-3.5 h-3.5" />
              Pixel Editor
            </button>
            <button
              type="button"
              onClick={() => setStudioTab('converter')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                studioTab === 'converter'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Archive className="w-3.5 h-3.5" />
              16/32/64px Converter
            </button>
          </div>

          {studioTab === 'editor' && (
            <>
              <button
                type="button"
                onClick={() => setKeepSizeOnImport((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                  keepSizeOnImport
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
                }`}
                title="When active, imported images convert into your current grid size instead of resizing the grid"
              >
                {keepSizeOnImport ? `Lock ${gridSize}×${gridSize}` : 'Auto Size'}
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <ImagePlus className="w-4 h-4 text-emerald-400" />
                Import Image
              </button>
            </>
          )}
          <a
            href={PISKEL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 border border-emerald-500/40 text-xs font-semibold text-emerald-300 hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Open Piskel
          </a>
        </div>
      </div>

      {/* Keep Converter mounted via CSS hidden so loaded ZIP / folder packs survive tab switches */}
      <div className={studioTab === 'converter' ? 'block' : 'hidden'}>
        <BatchTextureConverterPanel
          onSendToEditor={(dataUrl, fileName) => {
            setStudioTab('editor');
            importImageSrc(dataUrl, fileName, false);
          }}
        />
      </div>

      <div className={studioTab === 'editor' ? 'space-y-6' : 'hidden'}>

      {/* Starter Presets + Official Bloxd.io Default2 Starters */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-400 mr-1">Starter Canvas:</span>
            {(
              [
                { id: 'emerald-ore', label: 'Emerald Ore' },
                { id: 'diamond-sword', label: 'Diamond Sword' },
                { id: 'creeper', label: 'Creeper Block' },
                { id: 'blank', label: 'Blank Canvas' },
              ] as const
            ).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => loadPreset(preset.id)}
                className="px-3 py-1.5 rounded-lg bg-[#0c1419]/90 border border-slate-800 hover:border-emerald-500/50 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
              >
                {preset.label}
              </button>
            ))}
          </div>

          {importStatus && (
            <div className="text-xs text-emerald-300 font-mono">{importStatus}</div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-medium text-slate-400 mr-1">Bloxd Default2 Base:</span>
          {BLOXD_STARTER_TEXTURES.map((tex) => (
            <button
              key={tex.file}
              type="button"
              onClick={() => importImageSrc(`/assets/bloxd/default/${tex.file}`, tex.file, false)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950/90 border border-slate-800 hover:border-emerald-500/50 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
            >
              <img
                src={`/assets/bloxd/default/${tex.file}`}
                alt={tex.label}
                className="w-4 h-4 rounded-sm object-contain"
                style={{ imageRendering: 'pixelated' }}
              />
              <span>{tex.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Studio Workspace */}
      <div className="bg-[#0c1419]/92 backdrop-blur-md border border-slate-800 rounded-xl p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Interactive Pixel Canvas */}
        <div className="lg:col-span-7 flex flex-col items-center space-y-4">
          <div className="w-full flex flex-wrap items-center justify-between gap-2">
            {/* Resolution Switcher up to 128x128 */}
            <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg">
              {([16, 32, 64, 128] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => handleGridSizeChange(sz)}
                  className={`px-2.5 py-1 rounded text-xs font-mono font-semibold tabular-nums transition-colors whitespace-nowrap ${
                    gridSize === sz
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {sz}×{sz}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setBrush((b) => (b === 'eraser' ? 'pencil' : 'eraser'))}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap ${
                  brush === 'eraser'
                    ? 'bg-rose-500 border-rose-400 text-white'
                    : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                <Eraser className="w-3.5 h-3.5" />
                Eraser
              </button>
              <button
                type="button"
                onClick={handleUndo}
                disabled={history.length === 0}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
              >
                <Undo2 className="w-3.5 h-3.5" />
                Undo
              </button>
              <button
                type="button"
                onClick={() => setMirrorX((m) => !m)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap ${
                  mirrorX
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-slate-900 border-slate-800 text-slate-300'
                }`}
              >
                <FlipHorizontal2 className="w-3.5 h-3.5" />
                Mirror
              </button>
              <button
                type="button"
                onClick={() => setShowGrid((g) => !g)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap ${
                  showGrid
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-slate-900 border-slate-800 text-slate-300'
                }`}
              >
                <Grid className="w-3.5 h-3.5" />
                Grid
              </button>
              <button
                type="button"
                onClick={() => setShadeNoise((s) => !s)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap ${
                  shadeNoise
                    ? 'bg-amber-500/20 border-amber-400/55 text-amber-200'
                    : 'bg-slate-900 border-slate-800 text-slate-300'
                }`}
                title="Shading Noise Brush (natural stone/ore texture variation)"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Shade
              </button>
              <button
                type="button"
                onClick={() => {
                  const curSize = gridSizeRef.current;
                  const curPixels = pixelsRef.current;
                  commitCanvasState(Array(curSize * curSize).fill(''), curSize, {
                    size: curSize,
                    pixels: [...curPixels],
                  });
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs font-medium text-rose-300 hover:border-rose-500/40 whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear
              </button>
            </div>
          </div>

          {/* Seamless Tile Wrap Shift, Rotate & Flip Strip */}
          <div className="w-full flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-950/90 border border-slate-800/80">
            <div className="flex items-center gap-1">
              <span className="text-[11px] font-medium text-slate-400 mr-1">Transform:</span>
              <button
                type="button"
                onClick={() => handleTransformCanvas('rotate90')}
                className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[11px] text-slate-200 inline-flex items-center gap-1 whitespace-nowrap"
              >
                <RotateCw className="w-3 h-3" /> 90°
              </button>
              <button
                type="button"
                onClick={() => handleTransformCanvas('flipH')}
                className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[11px] text-slate-200 inline-flex items-center gap-1 whitespace-nowrap"
              >
                <FlipHorizontal2 className="w-3 h-3" /> Flip H
              </button>
              <button
                type="button"
                onClick={() => handleTransformCanvas('flipV')}
                className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[11px] text-slate-200 inline-flex items-center gap-1 whitespace-nowrap"
              >
                <FlipVertical2 className="w-3 h-3" /> Flip V
              </button>
            </div>

            <div className="flex items-center gap-1">
              <span className="text-[11px] font-medium text-slate-400 mr-1">Tile Wrap:</span>
              <button
                type="button"
                onClick={() => handleTransformCanvas('shiftL')}
                className="p-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200"
                title="Wrap shift left"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleTransformCanvas('shiftU')}
                className="p-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200"
                title="Wrap shift up"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleTransformCanvas('shiftD')}
                className="p-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200"
                title="Wrap shift down"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleTransformCanvas('shiftR')}
                className="p-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200"
                title="Wrap shift right"
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Dual Canvas Stack (Crisp Pixel Layer + Overlay Grid/Cursor Layer) */}
          <div
            className="relative w-full max-w-[448px] aspect-square bg-[#070b0e] border-2 border-emerald-900/60 rounded-lg overflow-hidden select-none touch-none"
            style={{
              backgroundImage:
                'linear-gradient(45deg, #101920 25%, transparent 25%), linear-gradient(-45deg, #101920 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #101920 75%), linear-gradient(-45deg, transparent 75%, #101920 75%)',
              backgroundSize: '16px 16px',
              backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
            }}
          >
            <canvas
              ref={canvasRef}
              width={gridSize}
              height={gridSize}
              className="w-full h-full block"
              style={{ imageRendering: 'pixelated' }}
            />
            <canvas
              ref={gridOverlayRef}
              width={448}
              height={448}
              onContextMenu={(e) => e.preventDefault()}
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                isDrawingRef.current = true;
                isRightEraseRef.current = e.button === 2;
                const pt = getCoordFromEvent(e);
                lastCoordRef.current = pt;
                setHoverCoord(pt);
                paintPoints([pt], true, e.button === 2);
              }}
              onPointerMove={(e) => {
                const pt = getCoordFromEvent(e);
                setHoverCoord(pt);
                if (!isDrawingRef.current) return;
                const prev = lastCoordRef.current ?? pt;
                const pts = getLinePoints(prev, pt);
                lastCoordRef.current = pt;
                paintPoints(pts, false, isRightEraseRef.current || (e.buttons & 2) !== 0);
              }}
              onPointerLeave={() => {
                setHoverCoord(null);
              }}
              className="absolute inset-0 w-full h-full cursor-crosshair"
            />
          </div>

          <div className="w-full max-w-[448px] flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 font-mono tabular-nums">
            <span>
              Resolution: {gridSize}×{gridSize} · Ctrl+Z Undo · B/E/G/I/M/H
            </span>
            <span>
              {hoverCoord ? `X: ${hoverCoord.x}, Y: ${hoverCoord.y}` : 'Hover canvas to draw'}
            </span>
          </div>
        </div>

        {/* Right: Brushes, Brush Size, Palette, Import/Export & Tiled Block Preview */}
        <div className="lg:col-span-5 space-y-5">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-300">Drawing Tools</span>
              <div className="flex items-center gap-1">
                <span className="text-[11px] text-slate-400 mr-1">Size:</span>
                {([1, 2, 4, 8] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setBrushSize(sz)}
                    className={`px-2 py-0.5 rounded text-[11px] font-mono tabular-nums border ${
                      brushSize === sz
                        ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {sz}px
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  { id: 'pencil', label: 'Draw', icon: Pencil },
                  { id: 'fill', label: 'Fill', icon: PaintBucket },
                  { id: 'eyedropper', label: 'Pick', icon: Pipette },
                  { id: 'eraser', label: 'Eraser', icon: Eraser },
                ] as const
              ).map((tool) => {
                const Icon = tool.icon;
                const isActive = brush === tool.id;
                const activeClasses =
                  tool.id === 'eraser'
                    ? 'bg-rose-500 text-white border-rose-400'
                    : 'bg-emerald-500 text-slate-950 border-emerald-400';
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => setBrush(tool.id)}
                    className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold whitespace-nowrap ${
                      isActive
                        ? activeClasses
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {tool.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-300">Minecraft Ore & Block Palette</span>
              <label className="inline-flex items-center gap-2 text-xs text-slate-400 cursor-pointer">
                <span>Custom</span>
                <input
                  type="color"
                  value={activeColor}
                  onChange={(e) => {
                    setActiveColor(e.target.value);
                    if (brush === 'eraser') setBrush('pencil');
                  }}
                  className="w-7 h-7 rounded bg-transparent border border-slate-700 cursor-pointer"
                />
              </label>
            </div>
            <div className="grid grid-cols-6 gap-2">
              {MC_PALETTE.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => {
                    setActiveColor(hex);
                    if (brush === 'eraser') setBrush('pencil');
                  }}
                  className={`h-8 rounded-md border-2 transition-transform ${
                    activeColor === hex && brush !== 'eraser'
                      ? 'border-white scale-105'
                      : 'border-slate-800 hover:border-slate-500'
                  }`}
                  style={{ backgroundColor: hex }}
                  aria-label={`Color ${hex}`}
                />
              ))}
            </div>
          </div>

          {/* 3x3 In-Game Tiled Block Preview */}
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-slate-200">3×3 Block Tile Preview</div>
              <p className="text-[11px] text-slate-400">
                Check seamless tiling &amp; transparency across block faces
              </p>
            </div>
            <div
              className="relative w-24 h-24 rounded-lg border border-slate-700 shrink-0 overflow-hidden"
              style={{
                backgroundImage:
                  'linear-gradient(45deg, #101920 25%, #070b0e 25%), linear-gradient(-45deg, #101920 25%, #070b0e 25%), linear-gradient(45deg, transparent 75%, #101920 75%), linear-gradient(-45deg, transparent 75%, #101920 75%)',
                backgroundSize: '12px 12px',
                backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0px',
              }}
            >
              {previewDataUrl && (
                <div
                  className="absolute inset-0"
                  style={{
                    backgroundImage: `url(${previewDataUrl})`,
                    backgroundSize: '32px 32px',
                    backgroundRepeat: 'repeat',
                    imageRendering: 'pixelated',
                  }}
                />
              )}
            </div>
          </div>

          <div className="space-y-2">
            <label className="flex items-center justify-between gap-2 text-xs text-slate-300">
              <span className="font-semibold shrink-0">Export Filename:</span>
              <div className="flex items-center flex-1 max-w-[230px] bg-slate-950 border border-slate-800 rounded-lg overflow-hidden focus-within:border-emerald-500">
                <input
                  type="text"
                  value={textureName}
                  onChange={(e) => setTextureName(e.target.value)}
                  placeholder="grass_top"
                  className="w-full px-2.5 py-1.5 bg-transparent text-xs font-mono text-slate-100 focus:outline-none"
                />
                <span className="px-2 text-[11px] font-mono text-slate-500">.png</span>
              </div>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-slate-800 border border-slate-700 hover:bg-slate-700 text-slate-100 text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <ImagePlus className="w-4 h-4 text-emerald-400" />
                Import
              </button>
              <button
                type="button"
                onClick={() => handleDownloadPng(false)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                Export {gridSize}px
              </button>
              <button
                type="button"
                onClick={() => handleDownloadPng(true)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-slate-800 border border-slate-700 hover:bg-slate-700 text-slate-100 text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <Download className="w-4 h-4 text-emerald-400" />
                HD PNG
              </button>
            </div>
          </div>
        </div>
      </div>
      </div>
    </div>
  );
};
