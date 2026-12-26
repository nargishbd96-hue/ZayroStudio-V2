import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  FlipHorizontal,
  Frame,
  Image as ImageIcon,
  Layers,
  Loader2,
  Move,
  Package,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Swords,
  Type,
  Upload,
  UserCheck,
  Wand2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { MINECRAFT_BACKGROUNDS } from '../lib/backgrounds';
import {
  BLOXD_OUTFIT_PRESETS,
  BloxdCharacterConfig,
  BloxdHeldItem,
  BloxdPose,
  OfficialBloxdLookResponse,
  composeOfficialBloxdSkin,
  createCharacterFromPlayerName,
} from '../lib/bloxdCharacter';
import { createStarterDemoPackInputs, vibrantTintToDataUrl } from '../lib/bloxdPackGenerator';
import { Bloxd3DViewer, Bloxd3DViewerHandle, StudioLightingTheme } from './Bloxd3DViewer';

type OutputFormat = 'thumbnail' | 'banner';
type InspectorTab = 'skins' | 'background' | 'text' | 'props';
type DragTargetId = 'player1' | 'player2' | 'text' | 'prop' | 'arrow';
type BlockPropId =
  | 'diamond_block'
  | 'grass_block'
  | 'crafting_table'
  | 'furnace_lit'
  | 'wooden_chest'
  | 'apple_barrel';
type TextPaletteId = 'emerald-gold' | 'fire-amber' | 'cyber-cyan' | 'pure-white';
type FontMode = 'youtube-impact' | 'arcade-comic' | 'pixel-retro';

interface PlayerLayerState {
  enabled: boolean;
  label: string;
  x: number;
  y: number;
  scale: number;
  tiltDeg: number;
  flipX: boolean;
  glowColor: string;
  glowStrength: number;
  snapshotUrl: string | null;
}

interface ThumbnailSceneState {
  format: OutputFormat;
  showSafeZone: boolean;
  bgUrl: string;
  bgBlur: number;
  bgDarken: number;
  vignette: number;
  spotlightColor: string;
  spotlightAlpha: number;
  speedLines: boolean;
  speedLinesColor: string;
  headline: string;
  kicker: string;
  textPalette: TextPaletteId;
  fontMode: FontMode;
  textSize: number;
  strokeWidth: number;
  textX: number;
  textY: number;
  textTiltDeg: number;
  textAlign: 'left' | 'center' | 'right';
  showVsBadge: boolean;
  showArrow: boolean;
  arrowColor: string;
  arrowX: number;
  arrowY: number;
  arrowAngleDeg: number;
  propEnabled: boolean;
  propBlockId: BlockPropId;
  customPropUrl: string | null;
  propX: number;
  propY: number;
  propScale: number;
  propTiltDeg: number;
  propGlowColor: string;
  player1: PlayerLayerState;
  player2: PlayerLayerState;
}

interface SlotStudioState {
  query: string;
  pose: BloxdPose;
  config: BloxdCharacterConfig;
}

const LOGICAL_W = 1280;
const LOGICAL_H = 720;

const TEXT_PALETTES: Record<
  TextPaletteId,
  { label: string; top: string; mid: string; bottom: string; kickerBg: string; kickerText: string }
> = {
  'emerald-gold': {
    label: 'Emerald Gold',
    top: '#fef08a',
    mid: '#4ade80',
    bottom: '#059669',
    kickerBg: '#10b981',
    kickerText: '#03150e',
  },
  'fire-amber': {
    label: 'Fire Amber',
    top: '#fef9c3',
    mid: '#fbbf24',
    bottom: '#ef4444',
    kickerBg: '#f97316',
    kickerText: '#1a0602',
  },
  'cyber-cyan': {
    label: 'Cyber Cyan',
    top: '#ffffff',
    mid: '#67e8f9',
    bottom: '#0284c7',
    kickerBg: '#22d3ee',
    kickerText: '#04171f',
  },
  'pure-white': {
    label: 'Clean White',
    top: '#ffffff',
    mid: '#f1f5f9',
    bottom: '#94a3b8',
    kickerBg: '#facc15',
    kickerText: '#090d16',
  },
};

const POSES: { id: BloxdPose; label: string }[] = [
  { id: 'sword-slash', label: 'Sword Slash' },
  { id: 'victory', label: 'Victory' },
  { id: 'sprint', label: 'Sprint' },
  { id: 'wave', label: 'Wave' },
  { id: 'idle', label: 'Idle' },
  { id: 'dab', label: 'Dab' },
];

const HELD_ITEMS: { id: BloxdHeldItem; label: string }[] = [
  { id: 'diamond-sword', label: 'Diamond Sword' },
  { id: 'emerald-pickaxe', label: 'Emerald Pickaxe' },
  { id: 'void-orb', label: 'Void Orb' },
  { id: 'golden-apple', label: 'Golden Apple' },
  { id: 'none', label: 'Empty' },
];

const BLOCK_PROP_OPTIONS: { id: BlockPropId; label: string }[] = [
  { id: 'diamond_block', label: 'Diamond Block' },
  { id: 'grass_block', label: 'Grass Block' },
  { id: 'crafting_table', label: 'Crafting Table' },
  { id: 'furnace_lit', label: 'Lit Furnace' },
  { id: 'wooden_chest', label: 'Wooden Chest' },
  { id: 'apple_barrel', label: 'Apple Barrel' },
];

/**
 * Strips excess transparent padding from a WebGL character cutout screenshot
 * so positioning & scaling center directly on the character silhouette.
 */
function trimTransparentPng(dataUrl: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      if (!w || !h) {
        resolve(dataUrl);
        return;
      }
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0);
      const { data } = ctx.getImageData(0, 0, w, h);

      let minX = w;
      let minY = h;
      let maxX = -1;
      let maxY = -1;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (data[(y * w + x) * 4 + 3] > 14) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }

      if (maxX <= minX || maxY <= minY) {
        resolve(dataUrl);
        return;
      }

      const pad = 10;
      const sx = Math.max(0, minX - pad);
      const sy = Math.max(0, minY - pad);
      const sw = Math.min(w - sx, maxX - minX + 1 + pad * 2);
      const sh = Math.min(h - sy, maxY - minY + 1 + pad * 2);

      const out = document.createElement('canvas');
      out.width = sw;
      out.height = sh;
      const oCtx = out.getContext('2d');
      if (!oCtx) {
        resolve(dataUrl);
        return;
      }
      oCtx.drawImage(c, sx, sy, sw, sh, 0, 0, sw, sh);
      resolve(out.toDataURL('image/png'));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

function drawIsometricBlockCanvas(blockId: BlockPropId): HTMLCanvasElement {
  const demo = createStarterDemoPackInputs();

  const getFace = (key: string): HTMLCanvasElement => {
    const standalone = demo.standaloneImages[key];
    if (standalone) return standalone;
    const base = demo.baseImages[key];
    if (base) return base;
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 16;
    return c;
  };

  const makeTintedFace = (base: HTMLCanvasElement, color: string): HTMLCanvasElement => {
    const out = document.createElement('canvas');
    out.width = 16;
    out.height = 16;
    const ctx = out.getContext('2d');
    if (!ctx) return base;
    ctx.drawImage(base, 0, 0);
    const imgData = ctx.getImageData(0, 0, 16, 16);
    const cleanHex = color.trim().startsWith('#') ? color.trim() : `#${color.trim()}`;
    const rParsed = parseInt(cleanHex.slice(1, 3), 16);
    const gParsed = parseInt(cleanHex.slice(3, 5), 16);
    const bParsed = parseInt(cleanHex.slice(5, 7), 16);
    const rT = Number.isFinite(rParsed) ? rParsed : 255;
    const gT = Number.isFinite(gParsed) ? gParsed : 255;
    const bT = Number.isFinite(bParsed) ? bParsed : 255;
    for (let i = 0; i < imgData.data.length; i += 4) {
      if (imgData.data[i + 3] === 0) continue;
      const r = imgData.data[i];
      const g = imgData.data[i + 1];
      const b = imgData.data[i + 2];
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const chroma = maxC - minC;
      const sat = maxC === 0 ? 0 : chroma / maxC;
      // Only tint gray/desaturated pixels
      if (!(chroma <= 26 || (chroma <= 40 && sat <= 0.2))) continue;
      const lum = (r * 77 + g * 150 + b * 29) >> 8;
      imgData.data[i] = Math.min(255, Math.round((lum * rT) / 205));
      imgData.data[i + 1] = Math.min(255, Math.round((lum * gT) / 205));
      imgData.data[i + 2] = Math.min(255, Math.round((lum * bT) / 205));
    }
    ctx.putImageData(imgData, 0, 0);
    void vibrantTintToDataUrl;
    return out;
  };

  let topFace = getFace('grass');
  let leftFace = getFace('grass_side');
  let rightFace = leftFace;

  if (blockId === 'diamond_block') {
    const d = makeTintedFace(getFace('mineral_blocks'), '#38bdf8');
    topFace = d;
    leftFace = d;
    rightFace = d;
  } else if (blockId === 'crafting_table') {
    topFace = getFace('crafting_table_top.png');
    leftFace = getFace('crafting_table_side.png');
    rightFace = getFace('crafting_table_side.png');
  } else if (blockId === 'furnace_lit') {
    topFace = getFace('furnace_top.png');
    leftFace = getFace('furnace_front.png');
    rightFace = getFace('furnace_side.png');
  } else if (blockId === 'wooden_chest') {
    const chestTop = document.createElement('canvas');
    chestTop.width = 16;
    chestTop.height = 16;
    const tCtx = chestTop.getContext('2d')!;
    tCtx.fillStyle = '#a16207';
    tCtx.fillRect(0, 0, 16, 16);
    tCtx.strokeStyle = '#1e293b';
    tCtx.lineWidth = 2;
    tCtx.strokeRect(1, 1, 14, 14);

    const chestFront = document.createElement('canvas');
    chestFront.width = 16;
    chestFront.height = 16;
    const fCtx = chestFront.getContext('2d')!;
    fCtx.fillStyle = '#b45309';
    fCtx.fillRect(0, 0, 16, 16);
    fCtx.strokeStyle = '#1e293b';
    fCtx.lineWidth = 2;
    fCtx.strokeRect(1, 1, 14, 14);
    fCtx.fillStyle = '#0f172a';
    fCtx.fillRect(0, 5, 16, 1);
    fCtx.fillStyle = '#f8fafc';
    fCtx.fillRect(7, 4, 2, 3);

    topFace = chestTop;
    leftFace = chestFront;
    rightFace = chestTop;
  } else if (blockId === 'apple_barrel') {
    topFace = makeTintedFace(demo.barrelImages.top, '#ef4444');
    leftFace = makeTintedFace(demo.barrelImages.side, '#ef4444');
    rightFace = leftFace;
  }

  // Upscale 16x16 to crisp 128x128 nearest-neighbor first so affine skew never leaves gaps
  const crisp = (src: HTMLCanvasElement) => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const x = c.getContext('2d')!;
    x.imageSmoothingEnabled = false;
    x.drawImage(src, 0, 0, 128, 128);
    return c;
  };
  const topHi = crisp(topFace);
  const leftHi = crisp(leftFace);
  const rightHi = crisp(rightFace);

  // 512x512 high-res isometric block render with tiny 1px seam overlap
  const out = document.createElement('canvas');
  out.width = 512;
  out.height = 512;
  const ctx = out.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;

  const cx = 256;
  const topY = 52;
  const halfW = 186;
  const qH = 93;
  const height = 212;

  // Top face (+1px bleed eliminates diagonal seam)
  ctx.save();
  ctx.transform(halfW / 128, qH / 128, -halfW / 128, qH / 128, cx, topY);
  ctx.drawImage(topHi, -0.8, -0.8, 129.6, 129.6);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(0, 0, 128, 128);
  ctx.restore();

  // Left face
  ctx.save();
  ctx.transform(halfW / 128, qH / 128, 0, height / 128, cx - halfW, topY + qH);
  ctx.drawImage(leftHi, -0.6, -0.6, 129.2, 129.2);
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(0, 0, 128, 128);
  ctx.restore();

  // Right face
  ctx.save();
  ctx.transform(halfW / 128, -qH / 128, 0, height / 128, cx, topY + 2 * qH);
  ctx.drawImage(rightHi, -0.6, -0.6, 129.2, 129.2);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(0, 0, 128, 128);
  ctx.restore();

  // Crisp outer contour highlight
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, topY);
  ctx.lineTo(cx + halfW, topY + qH);
  ctx.lineTo(cx + halfW, topY + qH + height);
  ctx.lineTo(cx, topY + 2 * qH + height);
  ctx.lineTo(cx - halfW, topY + qH + height);
  ctx.lineTo(cx - halfW, topY + qH);
  ctx.closePath();
  ctx.stroke();

  return out;
}

function loadImageCached(
  url: string,
  cache: Map<string, HTMLImageElement>,
  onLoaded: () => void
): HTMLImageElement | null {
  if (!url) return null;
  const existing = cache.get(url);
  if (existing && existing.complete && existing.naturalWidth > 0) {
    return existing;
  }
  if (!existing) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => onLoaded();
    img.src = url;
    cache.set(url, img);
  }
  return null;
}

function createInitialScene(format: OutputFormat = 'thumbnail'): ThumbnailSceneState {
  const isBanner = format === 'banner';
  return {
    format,
    showSafeZone: isBanner,
    bgUrl: MINECRAFT_BACKGROUNDS[0].url,
    bgBlur: 2,
    bgDarken: 0.28,
    vignette: 0.52,
    spotlightColor: '#10b981',
    spotlightAlpha: 0.48,
    speedLines: !isBanner,
    speedLinesColor: '#ffffff',
    headline: isBanner ? 'ZAYRO\nSTUDIO' : '1V1 BEDWARS\nCLUTCH!',
    kicker: isBanner ? 'BLOXD.IO CREATOR' : 'BLOXD.IO',
    textPalette: 'emerald-gold',
    fontMode: 'youtube-impact',
    textSize: isBanner ? 52 : 108,
    strokeWidth: isBanner ? 9 : 14,
    textX: isBanner ? 640 : 64,
    textY: isBanner ? 284 : 205,
    textTiltDeg: isBanner ? 0 : -3,
    textAlign: isBanner ? 'center' : 'left',
    showVsBadge: false,
    showArrow: false,
    arrowColor: '#ef4444',
    arrowX: 690,
    arrowY: 340,
    arrowAngleDeg: 14,
    propEnabled: true,
    propBlockId: 'diamond_block',
    customPropUrl: null,
    propX: isBanner ? 935 : 685,
    propY: isBanner ? 360 : 515,
    propScale: isBanner ? 0.56 : 0.88,
    propTiltDeg: -10,
    propGlowColor: '#38bdf8',
    player1: {
      enabled: true,
      label: 'Player 1',
      x: isBanner ? 345 : 985,
      y: isBanner ? 362 : 395,
      scale: isBanner ? 0.42 : 1.0,
      tiltDeg: isBanner ? 2 : -4,
      flipX: false,
      glowColor: '#10b981',
      glowStrength: 0.85,
      snapshotUrl: null,
    },
    player2: {
      enabled: false,
      label: 'Arthur',
      x: 265,
      y: 395,
      scale: 0.96,
      tiltDeg: 4,
      flipX: true,
      glowColor: '#ef4444',
      glowStrength: 0.85,
      snapshotUrl: null,
    },
  };
}

interface HitBox {
  id: DragTargetId;
  x: number;
  y: number;
  w: number;
  h: number;
}

function getFontDeclaration(mode: FontMode, size: number): string {
  if (mode === 'arcade-comic') {
    return `400 ${Math.round(size * 1.15)}px "Bangers", "Montserrat", sans-serif`;
  }
  if (mode === 'pixel-retro') {
    return `700 ${Math.round(size * 0.76)}px "Silkscreen", monospace`;
  }
  return `900 ${size}px "Montserrat", "Plus Jakarta Sans", Impact, sans-serif`;
}

function renderComposition(
  canvas: HTMLCanvasElement,
  scene: ThumbnailSceneState,
  imgCache: Map<string, HTMLImageElement>,
  blockCanvasMap: Map<BlockPropId, HTMLCanvasElement>,
  onNeedRedraw: () => void,
  options: {
    isExport: boolean;
    outputScale: number;
    selectedTarget: DragTargetId | null;
    showSelectionBox: boolean;
  }
): HitBox[] {
  const ctx = canvas.getContext('2d');
  if (!ctx) return [];

  const targetW = LOGICAL_W * options.outputScale;
  const targetH = LOGICAL_H * options.outputScale;
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }

  const hitBoxes: HitBox[] = [];

  ctx.save();
  ctx.scale(options.outputScale, options.outputScale);

  // 1. Background with blur & saturation boost
  ctx.fillStyle = '#070b0e';
  ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

  const bgImg = loadImageCached(scene.bgUrl, imgCache, onNeedRedraw);
  if (bgImg) {
    const imgRatio = bgImg.naturalWidth / bgImg.naturalHeight;
    const targetRatio = LOGICAL_W / LOGICAL_H;
    let dw = LOGICAL_W;
    let dh = LOGICAL_H;
    if (imgRatio > targetRatio) {
      dw = LOGICAL_H * imgRatio;
    } else {
      dh = LOGICAL_W / imgRatio;
    }
    const dx = (LOGICAL_W - dw) / 2;
    const dy = (LOGICAL_H - dh) / 2;
    ctx.save();
    ctx.filter =
      scene.bgBlur > 0
        ? `blur(${scene.bgBlur}px) saturate(1.22) contrast(1.06)`
        : 'saturate(1.18) contrast(1.04)';
    ctx.drawImage(bgImg, dx - 20, dy - 20, dw + 40, dh + 40);
    ctx.restore();
  }

  if (scene.bgDarken > 0) {
    ctx.fillStyle = `rgba(4, 9, 14, ${scene.bgDarken})`;
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
  }

  // Spotlight radial glow behind hero
  if (scene.spotlightAlpha > 0) {
    const spotX = scene.player1.enabled ? scene.player1.x : LOGICAL_W * 0.72;
    const spotY = scene.player1.enabled ? scene.player1.y : LOGICAL_H * 0.52;
    const rg = ctx.createRadialGradient(spotX, spotY, 24, spotX, spotY, 560);
    const hexAlpha = Math.round(scene.spotlightAlpha * 255)
      .toString(16)
      .padStart(2, '0');
    rg.addColorStop(0, `${scene.spotlightColor}${hexAlpha}`);
    rg.addColorStop(0.5, `${scene.spotlightColor}28`);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
  }

  // Anime / PvP Speed Lines
  if (scene.speedLines) {
    ctx.save();
    ctx.translate(LOGICAL_W / 2, LOGICAL_H / 2);
    ctx.strokeStyle = scene.speedLinesColor;
    for (let i = 0; i < 44; i++) {
      const ang = (i / 44) * Math.PI * 2 + 0.08;
      const rInner = 285 + ((i * 37) % 135);
      const rOuter = 920;
      ctx.globalAlpha = i % 3 === 0 ? 0.16 : 0.07;
      ctx.lineWidth = i % 4 === 0 ? 5 : 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * rInner, Math.sin(ang) * rInner);
      ctx.lineTo(Math.cos(ang) * rOuter, Math.sin(ang) * rOuter);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Vignette
  if (scene.vignette > 0) {
    const vg = ctx.createRadialGradient(
      LOGICAL_W / 2,
      LOGICAL_H / 2,
      240,
      LOGICAL_W / 2,
      LOGICAL_H / 2,
      780
    );
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, `rgba(2, 6, 10, ${scene.vignette})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
  }

  // Draw tightly-cropped 3D player cutout with strong backlit rim glow
  const drawPlayerLayer = (layer: PlayerLayerState, id: 'player1' | 'player2') => {
    if (!layer.enabled || !layer.snapshotUrl) return;
    const pImg = loadImageCached(layer.snapshotUrl, imgCache, onNeedRedraw);
    if (!pImg) return;

    const targetH = 480 * layer.scale;
    const aspect = pImg.naturalWidth / Math.max(1, pImg.naturalHeight);
    const targetW = targetH * aspect;

    ctx.save();
    ctx.translate(layer.x, layer.y);
    ctx.rotate((layer.tiltDeg * Math.PI) / 180);
    if (layer.flipX) ctx.scale(-1, 1);

    // Multi-pass outer glow silhouette so colored rim light pops strongly
    if (layer.glowStrength > 0) {
      ctx.save();
      ctx.shadowColor = layer.glowColor;
      ctx.shadowBlur = Math.round(38 * layer.glowStrength);
      ctx.drawImage(pImg, -targetW / 2, -targetH / 2, targetW, targetH);
      ctx.shadowBlur = Math.round(18 * layer.glowStrength);
      ctx.drawImage(pImg, -targetW / 2, -targetH / 2, targetW, targetH);
      ctx.restore();
    }

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.78)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 10;
    ctx.drawImage(pImg, -targetW / 2, -targetH / 2, targetW, targetH);
    ctx.restore();

    ctx.restore();

    hitBoxes.push({
      id,
      x: layer.x - targetW / 2,
      y: layer.y - targetH / 2,
      w: targetW,
      h: targetH,
    });
  };

  drawPlayerLayer(scene.player2, 'player2');
  drawPlayerLayer(scene.player1, 'player1');

  // Block / Texture Prop Overlay
  if (scene.propEnabled) {
    let propSource: HTMLCanvasElement | HTMLImageElement | null = null;
    if (scene.customPropUrl) {
      propSource = loadImageCached(scene.customPropUrl, imgCache, onNeedRedraw);
    } else {
      let cachedBlock = blockCanvasMap.get(scene.propBlockId);
      if (!cachedBlock) {
        cachedBlock = drawIsometricBlockCanvas(scene.propBlockId);
        blockCanvasMap.set(scene.propBlockId, cachedBlock);
      }
      propSource = cachedBlock;
    }

    if (propSource) {
      const size = 240 * scene.propScale;
      ctx.save();
      ctx.translate(scene.propX, scene.propY);
      ctx.rotate((scene.propTiltDeg * Math.PI) / 180);
      ctx.shadowColor = scene.propGlowColor;
      ctx.shadowBlur = 26;
      ctx.drawImage(propSource, -size / 2, -size / 2, size, size);
      ctx.restore();

      hitBoxes.push({
        id: 'prop',
        x: scene.propX - size / 2,
        y: scene.propY - size / 2,
        w: size,
        h: size,
      });
    }
  }

  // VS Clash Badge
  if (scene.showVsBadge) {
    ctx.save();
    ctx.translate(LOGICAL_W / 2, LOGICAL_H * 0.5);
    ctx.rotate(-0.08);
    ctx.shadowColor = '#f97316';
    ctx.shadowBlur = 32;

    ctx.fillStyle = '#090d16';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const vsGrad = ctx.createLinearGradient(0, -34, 0, 34);
    vsGrad.addColorStop(0, '#fef08a');
    vsGrad.addColorStop(1, '#ef4444');
    ctx.font = '900 58px "Montserrat", Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#05080c';
    ctx.strokeText('VS', 0, 3);
    ctx.fillStyle = vsGrad;
    ctx.fillText('VS', 0, 3);
    ctx.restore();
  }

  // Typography (Kicker Badge + True 3D-Extruded Gradient Headline)
  const palette = TEXT_PALETTES[scene.textPalette];
  const lines = scene.headline
    .split('\n')
    .map((l) => l.trimEnd())
    .filter((l) => l.length > 0);

  ctx.save();
  ctx.translate(scene.textX, scene.textY);
  ctx.rotate((scene.textTiltDeg * Math.PI) / 180);
  ctx.textAlign = scene.textAlign;
  ctx.textBaseline = 'top';

  const kickerText = scene.kicker.trim();
  const kickerFontSize = Math.max(13, Math.round(scene.textSize * 0.2));
  let yOffset = 0;
  let maxTextWidth = 140;

  if (kickerText) {
    ctx.font = `700 ${kickerFontSize}px "Silkscreen", "Montserrat", monospace`;
    const kw = ctx.measureText(kickerText).width;
    const padX = Math.round(kickerFontSize * 0.8);
    const boxW = kw + padX * 2;
    const boxH = Math.round(kickerFontSize * 1.72);
    maxTextWidth = Math.max(maxTextWidth, boxW);
    const bx =
      scene.textAlign === 'center' ? -boxW / 2 : scene.textAlign === 'right' ? -boxW : 0;

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = palette.kickerBg;
    ctx.beginPath();
    ctx.roundRect(bx, 0, boxW, boxH, 7);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = palette.kickerText;
    ctx.textBaseline = 'middle';
    ctx.fillText(
      kickerText,
      scene.textAlign === 'center' ? 0 : scene.textAlign === 'right' ? -padX : padX,
      boxH / 2 + 1
    );
    yOffset += boxH + Math.round(kickerFontSize * 0.55);
  }

  ctx.font = getFontDeclaration(scene.fontMode, scene.textSize);
  ctx.textBaseline = 'top';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  const lineHeight = scene.textSize * 1.03;
  lines.forEach((line, idx) => {
    const lw = ctx.measureText(line).width;
    if (lw > maxTextWidth) maxTextWidth = lw;
    const ly = yOffset + idx * lineHeight;

    // 3D stepped extrusion layers
    const extrudeSteps = Math.max(3, Math.round(scene.textSize * 0.06));
    ctx.lineWidth = scene.strokeWidth;
    for (let s = extrudeSteps; s >= 1; s--) {
      ctx.strokeStyle = '#04070c';
      ctx.fillStyle = '#04070c';
      ctx.strokeText(line, s * 1.3, ly + s * 1.7);
      ctx.fillText(line, s * 1.3, ly + s * 1.7);
    }

    // Crisp outer stroke + soft drop shadow
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 8;
    ctx.strokeStyle = '#060a10';
    ctx.lineWidth = scene.strokeWidth;
    ctx.strokeText(line, 0, ly);
    ctx.restore();

    // Inner 3-stop vibrant metallic gradient
    const grad = ctx.createLinearGradient(0, ly, 0, ly + scene.textSize * 0.94);
    grad.addColorStop(0, palette.top);
    grad.addColorStop(0.55, palette.mid);
    grad.addColorStop(1, palette.bottom);
    ctx.fillStyle = grad;
    ctx.fillText(line, 0, ly);
  });

  const totalTextH = Math.max(60, yOffset + lines.length * lineHeight);
  const boxX =
    scene.textAlign === 'center'
      ? scene.textX - maxTextWidth / 2
      : scene.textAlign === 'right'
        ? scene.textX - maxTextWidth
        : scene.textX;
  hitBoxes.push({
    id: 'text',
    x: boxX,
    y: scene.textY,
    w: maxTextWidth,
    h: totalTextH,
  });

  ctx.restore();

  // Glowing Pointer Arrow
  if (scene.showArrow) {
    ctx.save();
    ctx.translate(scene.arrowX, scene.arrowY);
    ctx.rotate((scene.arrowAngleDeg * Math.PI) / 180);
    ctx.shadowColor = scene.arrowColor;
    ctx.shadowBlur = 22;
    ctx.fillStyle = scene.arrowColor;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 7;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-75, -18);
    ctx.lineTo(15, -18);
    ctx.lineTo(15, -46);
    ctx.lineTo(85, 0);
    ctx.lineTo(15, 46);
    ctx.lineTo(15, 18);
    ctx.lineTo(-75, 18);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    ctx.restore();

    hitBoxes.push({
      id: 'arrow',
      x: scene.arrowX - 85,
      y: scene.arrowY - 52,
      w: 170,
      h: 104,
    });
  }

  // Channel Banner Safe-Zone Guide (Preview ONLY, never exported)
  if (!options.isExport && scene.format === 'banner' && scene.showSafeZone) {
    const safeW = 773; // 1546 / 2
    const safeH = 211.5; // 423 / 2
    const sx = (LOGICAL_W - safeW) / 2;
    const sy = (LOGICAL_H - safeH) / 2;

    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 10, 0.48)';
    ctx.fillRect(0, 0, LOGICAL_W, sy);
    ctx.fillRect(0, sy + safeH, LOGICAL_W, LOGICAL_H - (sy + safeH));
    ctx.fillRect(0, sy, sx, safeH);
    ctx.fillRect(sx + safeW, sy, LOGICAL_W - (sx + safeW), safeH);

    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(sx, sy, safeW, safeH);
    ctx.setLineDash([]);

    ctx.fillStyle = '#10b981';
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('SAFE ZONE (ALL DEVICES: 1546×423)', sx + 8, sy - 10);
    ctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
    ctx.fillText('TV / LARGE SCREEN BACKGROUND AREA (2560×1440)', 28, 30);
    ctx.restore();
  }

  // Interactive Selection Frame (Preview ONLY, never exported)
  if (!options.isExport && options.showSelectionBox && options.selectedTarget) {
    const box = hitBoxes.find((b) => b.id === options.selectedTarget);
    if (box) {
      ctx.save();
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([7, 5]);
      ctx.strokeRect(box.x - 6, box.y - 6, box.w + 12, box.h + 12);
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  ctx.restore();
  return hitBoxes;
}

export const ThumbnailMakerSection: React.FC = () => {
  const { studioUser, isOfflineMode } = useAuth();
  const initialName = studioUser?.name || 'ZayroYT';

  const [scene, setScene] = useState<ThumbnailSceneState>(() => createInitialScene('thumbnail'));
  const [activeInspector, setActiveInspector] = useState<InspectorTab>('skins');
  const [activeSlot, setActiveSlot] = useState<'player1' | 'player2'>('player1');
  const [selectedTarget, setSelectedTarget] = useState<DragTargetId | null>('player1');
  const [showSelectionBox, setShowSelectionBox] = useState(false);

  // Per-slot 3D skin/pose studio configs so Player 1 & Player 2 don't clobber each other
  const [slotStudios, setSlotStudios] = useState<Record<'player1' | 'player2', SlotStudioState>>({
    player1: {
      query: `bloxd.io/player/${initialName}`,
      pose: 'sword-slash',
      config: createCharacterFromPlayerName(initialName),
    },
    player2: {
      query: 'bloxd.io/player/Arthur',
      pose: 'sword-slash',
      config: {
        ...BLOXD_OUTFIT_PRESETS[4].config,
        playerName: 'Arthur',
        presetId: BLOXD_OUTFIT_PRESETS[4].id,
      },
    },
  });

  const activeStudio = slotStudios[activeSlot];
  const viewerRef = useRef<Bloxd3DViewerHandle | null>(null);
  const [fetchingLook, setFetchingLook] = useState(false);
  const [studioStatus, setStudioStatus] = useState<string | null>(null);
  const [autoRotate3D, setAutoRotate3D] = useState(false);
  const [lightingTheme, setLightingTheme] = useState<StudioLightingTheme>('emerald-void');

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const blockCanvasCacheRef = useRef<Map<BlockPropId, HTMLCanvasElement>>(new Map());
  const pendingSyncTimersRef = useRef<number[]>([]);
  const userUploadedSlotsRef = useRef<{ player1: boolean; player2: boolean }>({
    player1: false,
    player2: false,
  });
  const hitBoxesRef = useRef<HitBox[]>([]);
  const dragStateRef = useRef<{
    target: DragTargetId;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const [redrawTick, setRedrawTick] = useState(0);
  const [copiedPng, setCopiedPng] = useState(false);

  const clearPendingSyncTimers = useCallback(() => {
    pendingSyncTimersRef.current.forEach((id) => window.clearTimeout(id));
    pendingSyncTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearPendingSyncTimers();
  }, [clearPendingSyncTimers]);

  const requestCanvasRedraw = useCallback(() => {
    setRedrawTick((t) => t + 1);
  }, []);

  const captureStudioToSlot = useCallback(
    async (slot: 'player1' | 'player2', enableSlot = true) => {
      const raw = viewerRef.current?.capturePng(true);
      if (!raw) return;
      const trimmed = await trimTransparentPng(raw);
      setScene((prev) => ({
        ...prev,
        [slot]: {
          ...prev[slot],
          enabled: enableSlot ? true : prev[slot].enabled,
          snapshotUrl: trimmed,
        },
      }));
    },
    []
  );

  const loadBloxdPlayerIntoStudio = useCallback(
    async (rawInput: string, targetSlot: 'player1' | 'player2', silentOnFail = false) => {
      const trimmed = rawInput.trim();
      if (!trimmed) return;
      if (isOfflineMode) {
        if (!silentOnFail) {
          setStudioStatus('Live player lookup needs Online Mode — upload a local 64×64 .PNG skin or customize poses offline!');
        }
        return;
      }
      if (!silentOnFail) {
        userUploadedSlotsRef.current[targetSlot] = false;
      }
      setFetchingLook(true);
      setStudioStatus(null);
      try {
        const resp = await fetch(`/api/bloxd/player?input=${encodeURIComponent(trimmed)}`);
        const data = (await resp.json().catch(() => ({}))) as OfficialBloxdLookResponse & {
          error?: string;
        };
        if (!resp.ok || !data.name || !Array.isArray(data.tiles)) {
          throw new Error(data.error || 'Could not find that Bloxd.io player.');
        }

        const composed = await composeOfficialBloxdSkin(
          data.tiles,
          data.tileSize,
          data.columns,
          data.atlasUrl
        );

        // Don't overwrite a skin the user manually uploaded while this lookup was in flight
        if (silentOnFail && userUploadedSlotsRef.current[targetSlot]) {
          return;
        }

        setSlotStudios((prev) => ({
          ...prev,
          [targetSlot]: {
            ...prev[targetSlot],
            query: data.profileUrl,
            config: {
              ...prev[targetSlot].config,
              playerName: data.name,
              skinTone: composed.skinTone,
              hairColor: composed.hairColor,
              eyeColor: composed.eyeColor,
              shirtColor: composed.shirtColor,
              accentColor: composed.accentColor,
              pantsColor: composed.pantsColor,
              shoeColor: composed.shoeColor,
              customSkinDataUrl: composed.dataUrl,
              useOfficialSkin: true,
              officialProfileUrl: data.profileUrl,
              officialRanks: data.ranks,
              officialCosmetics: data.cosmetics,
              officialAttachParts: data.attachParts ?? [],
            },
          },
        }));

        setActiveSlot(targetSlot);

        setScene((prev) => ({
          ...prev,
          [targetSlot]: {
            ...prev[targetSlot],
            label: data.name,
          },
        }));

        const shouldEnable = targetSlot === 'player1' || !silentOnFail;
        setStudioStatus(`Loaded ${data.name} — syncing 3D pose...`);
        clearPendingSyncTimers();
        const t1 = window.setTimeout(() => {
          if (silentOnFail && userUploadedSlotsRef.current[targetSlot]) return;
          void captureStudioToSlot(targetSlot, shouldEnable);
        }, 420);
        const t2 = window.setTimeout(() => {
          if (silentOnFail && userUploadedSlotsRef.current[targetSlot]) return;
          void captureStudioToSlot(targetSlot, shouldEnable);
          setStudioStatus(
            `Synced ${data.name} into ${targetSlot === 'player1' ? 'Player 1' : 'Player 2'}`
          );
        }, 1050);
        pendingSyncTimersRef.current.push(t1, t2);
      } catch (err) {
        if (!silentOnFail) {
          setStudioStatus(err instanceof Error ? err.message : 'Failed to load player skin.');
        }
      } finally {
        setFetchingLook(false);
      }
    },
    [captureStudioToSlot, clearPendingSyncTimers, isOfflineMode]
  );

  // Initial Player 1 skin + cutout sync
  useEffect(() => {
    const t = window.setTimeout(() => {
      void captureStudioToSlot('player1', true);
    }, 280);
    void loadBloxdPlayerIntoStudio(initialName, 'player1', true);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-snap when pose, held item, or outfit preset changes for active slot (skip pure slot switches)
  const prevSlotSnapRef = useRef<{
    slot: 'player1' | 'player2';
    pose: BloxdPose;
    heldItem: BloxdHeldItem;
    presetId: string;
  }>({
    slot: activeSlot,
    pose: activeStudio.pose,
    heldItem: activeStudio.config.heldItem,
    presetId: activeStudio.config.presetId,
  });

  useEffect(() => {
    const prev = prevSlotSnapRef.current;
    const next = {
      slot: activeSlot,
      pose: activeStudio.pose,
      heldItem: activeStudio.config.heldItem,
      presetId: activeStudio.config.presetId,
    };
    prevSlotSnapRef.current = next;

    // Switching tabs shouldn't overwrite an already-captured hero/rival cutout
    if (prev.slot !== next.slot) return;
    if (
      prev.pose === next.pose &&
      prev.heldItem === next.heldItem &&
      prev.presetId === next.presetId
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      void captureStudioToSlot(activeSlot, false);
    }, 260);
    return () => window.clearTimeout(timer);
  }, [
    activeStudio.pose,
    activeStudio.config.heldItem,
    activeStudio.config.presetId,
    activeSlot,
    captureStudioToSlot,
  ]);

  // Live canvas redraw
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    hitBoxesRef.current = renderComposition(
      canvas,
      scene,
      imgCacheRef.current,
      blockCanvasCacheRef.current,
      requestCanvasRedraw,
      {
        isExport: false,
        outputScale: 1,
        selectedTarget,
        showSelectionBox,
      }
    );
  }, [scene, redrawTick, requestCanvasRedraw, selectedTarget, showSelectionBox]);

  // Ensure fonts trigger redraw once loaded
  useEffect(() => {
    if (document.fonts && document.fonts.ready) {
      void document.fonts.ready.then(() => requestCanvasRedraw());
    }
  }, [requestCanvasRedraw]);

  const activeLayer = scene[activeSlot];

  const updateActiveLayer = (patch: Partial<PlayerLayerState>) => {
    setScene((prev) => ({
      ...prev,
      [activeSlot]: { ...prev[activeSlot], ...patch },
    }));
  };

  // Direct canvas pointer drag-to-move
  const clientToLogical = (clientX: number, clientY: number) => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / Math.max(1, rect.width)) * LOGICAL_W,
      y: ((clientY - rect.top) / Math.max(1, rect.height)) * LOGICAL_H,
    };
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = clientToLogical(e.clientX, e.clientY);
    // Hit test in reverse draw order (topmost element first)
    const boxes = hitBoxesRef.current;
    let hit: DragTargetId | null = null;
    for (let i = boxes.length - 1; i >= 0; i--) {
      const b = boxes[i];
      if (pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h) {
        hit = b.id;
        break;
      }
    }
    if (!hit) {
      setShowSelectionBox(false);
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    setSelectedTarget(hit);
    setShowSelectionBox(true);

    let origX = 0;
    let origY = 0;
    if (hit === 'player1') {
      origX = scene.player1.x;
      origY = scene.player1.y;
      setActiveSlot('player1');
      setActiveInspector('skins');
    } else if (hit === 'player2') {
      origX = scene.player2.x;
      origY = scene.player2.y;
      setActiveSlot('player2');
      setActiveInspector('skins');
    } else if (hit === 'text') {
      origX = scene.textX;
      origY = scene.textY;
      setActiveInspector('text');
    } else if (hit === 'prop') {
      origX = scene.propX;
      origY = scene.propY;
      setActiveInspector('props');
    } else if (hit === 'arrow') {
      origX = scene.arrowX;
      origY = scene.arrowY;
      setActiveInspector('text');
    }

    dragStateRef.current = {
      target: hit,
      startClientX: pt.x,
      startClientY: pt.y,
      origX,
      origY,
    };
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragStateRef.current;
    if (!drag) return;
    const pt = clientToLogical(e.clientX, e.clientY);
    const nx = Math.round(Math.max(20, Math.min(LOGICAL_W - 20, drag.origX + (pt.x - drag.startClientX))));
    const ny = Math.round(Math.max(20, Math.min(LOGICAL_H - 20, drag.origY + (pt.y - drag.startClientY))));

    setScene((prev) => {
      if (drag.target === 'player1') return { ...prev, player1: { ...prev.player1, x: nx, y: ny } };
      if (drag.target === 'player2') return { ...prev, player2: { ...prev.player2, x: nx, y: ny } };
      if (drag.target === 'text') return { ...prev, textX: nx, textY: ny };
      if (drag.target === 'prop') return { ...prev, propX: nx, propY: ny };
      return { ...prev, arrowX: nx, arrowY: ny };
    });
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragStateRef.current) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore if already released
      }
      dragStateRef.current = null;
      window.setTimeout(() => setShowSelectionBox(false), 1200);
    }
  };

  const enablePlayer2WithRival = () => {
    const rivalName =
      scene.player1.label.toLowerCase() === 'arthur' ? 'NotNovaYT' : 'Arthur';
    setActiveSlot('player2');
    setScene((prev) => ({
      ...prev,
      player2: {
        ...prev.player2,
        enabled: !prev.player2.enabled,
        label: prev.player2.snapshotUrl ? prev.player2.label : rivalName,
        snapshotUrl: prev.player2.snapshotUrl || prev.player1.snapshotUrl,
      },
    }));
    if (!scene.player2.snapshotUrl) {
      void loadBloxdPlayerIntoStudio(rivalName, 'player2', true);
    }
  };

  const applyFormatSwitch = (fmt: OutputFormat) => {
    setScene((prev) => {
      const isBanner = fmt === 'banner';
      return {
        ...prev,
        format: fmt,
        showSafeZone: isBanner,
        speedLines: !isBanner,
        textX: isBanner ? 640 : 64,
        textY: isBanner ? 284 : 205,
        textAlign: isBanner ? 'center' : 'left',
        textSize: isBanner ? 52 : 108,
        strokeWidth: isBanner ? 9 : 14,
        textTiltDeg: isBanner ? 0 : -3,
        player1: {
          ...prev.player1,
          x: isBanner ? 345 : 985,
          y: isBanner ? 362 : 395,
          scale: isBanner ? 0.42 : 1.0,
        },
        propX: isBanner ? 935 : 685,
        propY: isBanner ? 360 : 515,
        propScale: isBanner ? 0.56 : 0.88,
      };
    });
  };

  const applyQuickPreset = (
    presetId: 'bedwars-vs' | 'pack-showcase' | 'live-hype' | 'yt-banner'
  ) => {
    const rivalName =
      scene.player1.label.toLowerCase() === 'arthur' ? 'NotNovaYT' : 'Arthur';

    if (presetId === 'bedwars-vs' && !scene.player2.snapshotUrl) {
      void loadBloxdPlayerIntoStudio(rivalName, 'player2', true);
    }

    setScene((prev) => {
      if (presetId === 'bedwars-vs') {
        return {
          ...prev,
          format: 'thumbnail',
          showSafeZone: false,
          bgUrl: MINECRAFT_BACKGROUNDS[3].url,
          bgBlur: 2,
          bgDarken: 0.3,
          vignette: 0.54,
          spotlightColor: '#f97316',
          spotlightAlpha: 0.5,
          speedLines: true,
          headline: '1V1 BEDWARS\nCLUTCH!',
          kicker: 'VS PRO PLAYER',
          textPalette: 'fire-amber',
          fontMode: 'youtube-impact',
          textSize: 102,
          strokeWidth: 14,
          textX: 640,
          textY: 42,
          textTiltDeg: -2,
          textAlign: 'center',
          showVsBadge: true,
          showArrow: false,
          propEnabled: false,
          player1: {
            ...prev.player1,
            enabled: true,
            x: 995,
            y: 430,
            scale: 1.02,
            tiltDeg: -5,
            glowColor: '#38bdf8',
          },
          player2: {
            ...prev.player2,
            enabled: true,
            label: prev.player2.snapshotUrl ? prev.player2.label : rivalName,
            x: 285,
            y: 430,
            scale: 1.02,
            tiltDeg: 5,
            flipX: true,
            glowColor: '#ef4444',
            snapshotUrl: prev.player2.snapshotUrl || prev.player1.snapshotUrl,
          },
        };
      }
      if (presetId === 'pack-showcase') {
        return {
          ...prev,
          format: 'thumbnail',
          showSafeZone: false,
          bgUrl: MINECRAFT_BACKGROUNDS[2].url,
          bgBlur: 3,
          bgDarken: 0.26,
          spotlightColor: '#10b981',
          spotlightAlpha: 0.5,
          speedLines: true,
          headline: 'OP 16×16\nPACK!',
          kicker: 'BLOXD.IO TEXTURE PACK',
          textPalette: 'emerald-gold',
          fontMode: 'youtube-impact',
          textSize: 112,
          strokeWidth: 14,
          textX: 64,
          textY: 185,
          textTiltDeg: -3,
          textAlign: 'left',
          showVsBadge: false,
          showArrow: true,
          arrowColor: '#ef4444',
          arrowX: 615,
          arrowY: 365,
          arrowAngleDeg: 18,
          propEnabled: true,
          propBlockId: 'crafting_table',
          propX: 735,
          propY: 500,
          propScale: 0.92,
          player1: {
            ...prev.player1,
            enabled: true,
            x: 1010,
            y: 400,
            scale: 1.04,
            tiltDeg: -4,
            glowColor: '#10b981',
          },
          player2: { ...prev.player2, enabled: false },
        };
      }
      if (presetId === 'live-hype') {
        return {
          ...prev,
          format: 'thumbnail',
          showSafeZone: false,
          bgUrl: MINECRAFT_BACKGROUNDS[4].url,
          bgBlur: 2,
          bgDarken: 0.25,
          spotlightColor: '#a855f7',
          spotlightAlpha: 0.55,
          speedLines: true,
          headline: 'LIVE STREAM\nGIVEAWAY!',
          kicker: 'JOIN NOW · BLOXD.IO',
          textPalette: 'cyber-cyan',
          fontMode: 'youtube-impact',
          textSize: 102,
          strokeWidth: 14,
          textX: 64,
          textY: 195,
          textTiltDeg: -2,
          textAlign: 'left',
          showVsBadge: false,
          showArrow: false,
          propEnabled: true,
          propBlockId: 'diamond_block',
          propX: 700,
          propY: 515,
          propScale: 0.86,
          player1: {
            ...prev.player1,
            enabled: true,
            x: 1005,
            y: 400,
            scale: 1.02,
            glowColor: '#a855f7',
          },
          player2: { ...prev.player2, enabled: false },
        };
      }
      // yt-banner (fits 100% cleanly inside 1546x423 center safe zone!)
      return {
        ...prev,
        format: 'banner',
        showSafeZone: true,
        bgUrl: MINECRAFT_BACKGROUNDS[0].url,
        bgBlur: 3,
        bgDarken: 0.36,
        spotlightColor: '#10b981',
        spotlightAlpha: 0.5,
        speedLines: false,
        headline: `${(prev.player1.label || 'ZAYRO').toUpperCase()}\nSTUDIO`,
        kicker: 'BLOXD.IO · PACKS · STREAMS',
        textPalette: 'emerald-gold',
        fontMode: 'youtube-impact',
        textSize: 52,
        strokeWidth: 9,
        textX: 640,
        textY: 284,
        textTiltDeg: 0,
        textAlign: 'center',
        showVsBadge: false,
        showArrow: false,
        propEnabled: true,
        propBlockId: 'diamond_block',
        propX: 935,
        propY: 360,
        propScale: 0.56,
        player1: {
          ...prev.player1,
          enabled: true,
          x: 345,
          y: 362,
          scale: 0.42,
          tiltDeg: 2,
          glowColor: '#10b981',
        },
        player2: { ...prev.player2, enabled: false },
      };
    });
  };

  const renderExportCanvas = (): HTMLCanvasElement => {
    const out = document.createElement('canvas');
    const scale = scene.format === 'banner' ? 2 : 1;
    renderComposition(
      out,
      scene,
      imgCacheRef.current,
      blockCanvasCacheRef.current,
      () => {},
      { isExport: true, outputScale: scale, selectedTarget: null, showSelectionBox: false }
    );
    return out;
  };

  const handleDownloadPng = () => {
    const exportCanvas = renderExportCanvas();
    const url = exportCanvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download =
      scene.format === 'banner'
        ? `zayro-bloxd-banner-2560x1440.png`
        : `zayro-bloxd-thumbnail-1280x720.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleCopyPng = async () => {
    const exportCanvas = renderExportCanvas();
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        exportCanvas.toBlob(resolve, 'image/png')
      );
      if (blob && navigator.clipboard && 'ClipboardItem' in window) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        setCopiedPng(true);
        window.setTimeout(() => setCopiedPng(false), 2200);
      }
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleImageFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'bg' | 'prop' | 'player'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (!dataUrl) return;
      if (target === 'bg') {
        setScene((prev) => ({ ...prev, bgUrl: dataUrl }));
      } else if (target === 'prop') {
        setScene((prev) => ({ ...prev, propEnabled: true, customPropUrl: dataUrl }));
      } else {
        const slot = activeSlot;
        const cleanName = file.name.replace(/\.[^.]+$/, '').slice(0, 24) || 'Custom Skin';
        userUploadedSlotsRef.current[slot] = true;
        clearPendingSyncTimers();

        const probeImg = new Image();
        probeImg.onload = () => {
          const w = probeImg.naturalWidth || probeImg.width;
          const h = probeImg.naturalHeight || probeImg.height;
          // Detect Bloxd / Minecraft UV skin sheets (64x64, 128x128, 256x256, 64x32, 128x64)
          const isSquareSkinSheet = w === h && w >= 32 && w <= 512;
          const isLegacySkinSheet = w >= h * 1.9 && h >= 16 && h <= 256 && w <= 512;

          if (isSquareSkinSheet || isLegacySkinSheet) {
            setSlotStudios((prev) => ({
              ...prev,
              [slot]: {
                ...prev[slot],
                config: {
                  ...prev[slot].config,
                  playerName: cleanName,
                  customSkinDataUrl: dataUrl,
                  useOfficialSkin: true,
                  officialAttachParts: [],
                },
              },
            }));
            setScene((prev) => ({
              ...prev,
              [slot]: { ...prev[slot], enabled: true, label: cleanName },
            }));
            setStudioStatus(`Uploaded ${w}×${h} skin "${cleanName}" onto 3D model...`);
            const t1 = window.setTimeout(() => {
              void captureStudioToSlot(slot, true);
            }, 260);
            const t2 = window.setTimeout(() => {
              void captureStudioToSlot(slot, true);
              setStudioStatus(`Applied skin "${cleanName}" (${w}×${h}) to 3D ${slot === 'player1' ? 'Player 1' : 'Player 2'}`);
            }, 720);
            pendingSyncTimersRef.current.push(t1, t2);
          } else {
            // Standard character cutout PNG
            setScene((prev) => ({
              ...prev,
              [slot]: { ...prev[slot], enabled: true, label: cleanName, snapshotUrl: dataUrl },
            }));
            setStudioStatus(`Loaded cutout image "${cleanName}" into ${slot === 'player1' ? 'Player 1' : 'Player 2'}`);
          }
        };
        probeImg.onerror = () => {
          setStudioStatus('Could not decode uploaded skin image. Try a PNG file.');
        };
        probeImg.src = dataUrl;
      }
    };
    reader.readAsDataURL(file);
  };

  const exportResLabel = scene.format === 'banner' ? '2560×1440' : '1280×720';

  return (
    <div className="space-y-6">
      {/* Studio Top Bar */}
      <section className="bg-[#0c1419]/92 backdrop-blur-md border border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-50 flex items-center gap-2.5">
              <Frame className="w-6 h-6 text-emerald-400 shrink-0" />
              <span>Bloxd.io Thumbnail & Banner Maker</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
              Drag characters, text & 3D blocks directly on the canvas — export crisp {exportResLabel} PNGs
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => applyFormatSwitch('thumbnail')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  scene.format === 'thumbnail'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                Thumbnail (1280×720)
              </button>
              <button
                type="button"
                onClick={() => applyFormatSwitch('banner')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  scene.format === 'banner'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                Banner (2560×1440)
              </button>
            </div>

            <button
              type="button"
              onClick={handleCopyPng}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 hover:border-emerald-500/50 text-xs font-semibold text-slate-200 transition-colors whitespace-nowrap"
            >
              {copiedPng ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedPng ? 'Copied' : 'Copy PNG'}
            </button>

            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              Export {exportResLabel} PNG
            </button>
          </div>
        </div>

        {/* One-Click Creator Presets */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800/80">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Templates:
            </span>
            <button
              type="button"
              onClick={() => applyQuickPreset('pack-showcase')}
              className="px-2.5 py-1 rounded-md bg-slate-950 border border-slate-800 hover:border-emerald-500/50 text-xs font-medium text-slate-200 transition-colors"
            >
              Texture Pack Showcase
            </button>
            <button
              type="button"
              onClick={() => applyQuickPreset('bedwars-vs')}
              className="px-2.5 py-1 rounded-md bg-slate-950 border border-slate-800 hover:border-orange-500/50 text-xs font-medium text-slate-200 transition-colors"
            >
              BedWars 1v1 VS
            </button>
            <button
              type="button"
              onClick={() => applyQuickPreset('live-hype')}
              className="px-2.5 py-1 rounded-md bg-slate-950 border border-slate-800 hover:border-purple-500/50 text-xs font-medium text-slate-200 transition-colors"
            >
              Live Stream Hype
            </button>
            <button
              type="button"
              onClick={() => applyQuickPreset('yt-banner')}
              className="px-2.5 py-1 rounded-md bg-slate-950 border border-slate-800 hover:border-cyan-500/50 text-xs font-medium text-slate-200 transition-colors"
            >
              YouTube Channel Banner
            </button>
          </div>

          {scene.format === 'banner' && (
            <button
              type="button"
              onClick={() => setScene((prev) => ({ ...prev, showSafeZone: !prev.showSafeZone }))}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium transition-colors ${
                scene.showSafeZone
                  ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {scene.showSafeZone ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              Safe-Zone Guide
            </button>
          )}
        </div>
      </section>

      {/* Main Split Stage */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Interactive Drag-to-Move Canvas */}
        <div className="xl:col-span-7 space-y-3">
          <div className="bg-[#0c1419]/92 border border-slate-800 rounded-xl p-3 sm:p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
              <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                <Move className="w-3.5 h-3.5 text-emerald-400" />
                Live {scene.format === 'banner' ? 'Channel Banner' : 'YouTube Thumbnail'} Canvas (Click & drag elements)
              </span>
              <span className="font-mono tabular-nums text-emerald-400">
                {exportResLabel} PNG
              </span>
            </div>

            <div className="relative rounded-lg overflow-hidden border border-slate-800 bg-black select-none">
              <canvas
                ref={previewCanvasRef}
                width={LOGICAL_W}
                height={LOGICAL_H}
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                onPointerCancel={handleCanvasPointerUp}
                className="w-full aspect-video block cursor-grab active:cursor-grabbing touch-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 pt-1">
              <span>
                Click any character, text, or 3D block on the preview to select & drag it anywhere.
              </span>
              <button
                type="button"
                onClick={() => setScene(createInitialScene(scene.format))}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-950 border border-slate-800 hover:text-white transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                Reset Layout
              </button>
            </div>
          </div>
        </div>

        {/* Right: Tabbed Studio Controls */}
        <div className="xl:col-span-5 bg-[#0c1419]/92 border border-slate-800 rounded-xl overflow-hidden">
          <div className="grid grid-cols-4 border-b border-slate-800 bg-slate-950/90">
            {(
              [
                { id: 'skins', label: '3D Skins', icon: Sparkles },
                { id: 'background', label: 'Backdrop', icon: ImageIcon },
                { id: 'text', label: 'Text & VS', icon: Type },
                { id: 'props', label: '3D Blocks', icon: Package },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeInspector === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveInspector(tab.id)}
                  className={`flex items-center justify-center gap-1.5 px-2 py-3 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
                    active
                      ? 'border-emerald-400 text-emerald-300 bg-emerald-500/10'
                      : 'border-transparent text-slate-400 hover:text-slate-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="p-4 sm:p-5 space-y-5 max-h-[820px] overflow-y-auto">
            {/* TAB 1: 3D SKINS & POSE STUDIO (kept mounted via CSS hidden so captures work reliably) */}
            <div className={activeInspector === 'skins' ? 'space-y-4' : 'hidden'}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg flex-1">
                  <button
                    type="button"
                    onClick={() => setActiveSlot('player1')}
                    className={`flex-1 py-1.5 px-2.5 rounded text-xs font-semibold transition-colors ${
                      activeSlot === 'player1'
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Player 1 ({scene.player1.label})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSlot('player2')}
                    className={`flex-1 py-1.5 px-2.5 rounded text-xs font-semibold transition-colors ${
                      activeSlot === 'player2'
                        ? 'bg-rose-500 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Player 2 {scene.player2.enabled ? `(${scene.player2.label})` : '(Off)'}
                  </button>
                </div>

                {activeSlot === 'player2' && (
                  <button
                    type="button"
                    onClick={enablePlayer2WithRival}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap ${
                      activeLayer.enabled
                        ? 'bg-rose-500/20 border-rose-500/50 text-rose-300'
                        : 'bg-slate-900 border-slate-700 text-slate-300'
                    }`}
                  >
                    {activeLayer.enabled ? 'Enabled' : 'Enable P2'}
                  </button>
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void loadBloxdPlayerIntoStudio(activeStudio.query, activeSlot);
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={activeStudio.query}
                  onChange={(e) =>
                    setSlotStudios((prev) => ({
                      ...prev,
                      [activeSlot]: { ...prev[activeSlot], query: e.target.value },
                    }))
                  }
                  placeholder="Bloxd IGN or bloxd.io/player/..."
                  className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="submit"
                  disabled={fetchingLook}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 text-xs font-bold whitespace-nowrap"
                >
                  {fetchingLook ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <UserCheck className="w-3.5 h-3.5" />
                  )}
                  Fetch Skin
                </button>
              </form>

              <div className="flex items-center gap-2">
                <label className="text-[11px] font-medium text-slate-400 whitespace-nowrap shrink-0">
                  Name:
                </label>
                <input
                  type="text"
                  value={activeStudio.config.playerName}
                  onChange={(e) => {
                    const nextName = e.target.value;
                    setSlotStudios((prev) => ({
                      ...prev,
                      [activeSlot]: {
                        ...prev[activeSlot],
                        config: { ...prev[activeSlot].config, playerName: nextName },
                      },
                    }));
                    setScene((prev) => ({
                      ...prev,
                      [activeSlot]: { ...prev[activeSlot], label: nextName },
                    }));
                  }}
                  placeholder="Player display name..."
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
                />
              </div>

              {studioStatus && (
                <div className="text-[11px] font-medium text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3 py-1.5">
                  {studioStatus}
                </div>
              )}

              <div className="space-y-2">
                <Bloxd3DViewer
                  ref={viewerRef}
                  config={activeStudio.config}
                  pose={activeStudio.pose}
                  autoRotate={autoRotate3D}
                  lightingTheme={lightingTheme}
                  className="w-full h-[270px]"
                />

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void captureStudioToSlot(activeSlot, true)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/50 text-emerald-200 text-xs font-semibold whitespace-nowrap"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    Snap Angle → {activeSlot === 'player1' ? 'Player 1' : 'Player 2'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setAutoRotate3D((v) => !v)}
                    className={`px-2.5 py-2 rounded-lg border text-xs font-medium whitespace-nowrap ${
                      autoRotate3D
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                        : 'bg-slate-950 border-slate-800 text-slate-300'
                    }`}
                  >
                    {autoRotate3D ? 'Spin On' : 'Spin Off'}
                  </button>

                  <button
                    type="button"
                    onClick={() => viewerRef.current?.resetCamera()}
                    className="px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-300 hover:text-white"
                    title="Reset 3D camera"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>

                  <label className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800 hover:border-slate-600 text-xs text-slate-300 cursor-pointer whitespace-nowrap" title="Upload a 64x64 / 64x32 / HD Bloxd skin PNG or cutout">
                    <Upload className="w-3.5 h-3.5 text-emerald-400" />
                    Upload Skin
                    <input
                      type="file"
                      accept="image/png,image/webp"
                      onChange={(e) => handleImageFileUpload(e, 'player')}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {/* Pose & Held Item */}
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  3D Pose & Held Weapon
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {POSES.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() =>
                        setSlotStudios((prev) => ({
                          ...prev,
                          [activeSlot]: { ...prev[activeSlot], pose: p.id },
                        }))
                      }
                      className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                        activeStudio.pose === p.id
                          ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-semibold'
                          : 'bg-slate-950 border-slate-800 text-slate-300 hover:text-white'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <select
                    value={activeStudio.config.heldItem}
                    onChange={(e) => {
                      const val = e.target.value as BloxdHeldItem;
                      setSlotStudios((prev) => ({
                        ...prev,
                        [activeSlot]: {
                          ...prev[activeSlot],
                          config: { ...prev[activeSlot].config, heldItem: val },
                        },
                      }));
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-100"
                  >
                    {HELD_ITEMS.map((item) => (
                      <option key={item.id} value={item.id}>
                        Item: {item.label}
                      </option>
                    ))}
                  </select>
                  <select
                    value={lightingTheme}
                    onChange={(e) => setLightingTheme(e.target.value as StudioLightingTheme)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-100"
                  >
                    <option value="emerald-void">3D Light: Emerald</option>
                    <option value="nether-lava">3D Light: Nether</option>
                    <option value="skywars-day">3D Light: Skywars</option>
                    <option value="cyber-neon">3D Light: Neon</option>
                  </select>
                </div>
              </div>

              {/* Transform Controls */}
              <div className="pt-3 border-t border-slate-800/80 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {activeSlot === 'player1' ? 'Player 1' : 'Player 2'} Scale, Tilt & Rim Glow
                  </span>
                  <button
                    type="button"
                    onClick={() => updateActiveLayer({ flipX: !activeLayer.flipX })}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] font-medium ${
                      activeLayer.flipX
                        ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                        : 'bg-slate-950 border-slate-800 text-slate-300'
                    }`}
                  >
                    <FlipHorizontal className="w-3 h-3" />
                    Flip X
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <label className="space-y-1">
                    <div className="flex justify-between text-slate-400">
                      <span>Scale</span>
                      <span className="font-mono">{activeLayer.scale.toFixed(2)}×</span>
                    </div>
                    <input
                      type="range"
                      min={0.35}
                      max={1.75}
                      step={0.02}
                      value={activeLayer.scale}
                      onChange={(e) => updateActiveLayer({ scale: Number(e.target.value) })}
                      className="w-full accent-emerald-500"
                    />
                  </label>
                  <label className="space-y-1">
                    <div className="flex justify-between text-slate-400">
                      <span>Tilt</span>
                      <span className="font-mono">{activeLayer.tiltDeg}°</span>
                    </div>
                    <input
                      type="range"
                      min={-24}
                      max={24}
                      value={activeLayer.tiltDeg}
                      onChange={(e) => updateActiveLayer({ tiltDeg: Number(e.target.value) })}
                      className="w-full accent-emerald-500"
                    />
                  </label>
                  <label className="space-y-1">
                    <div className="flex justify-between text-slate-400">
                      <span>X Position</span>
                      <span className="font-mono">{Math.round(activeLayer.x)}</span>
                    </div>
                    <input
                      type="range"
                      min={60}
                      max={1220}
                      value={activeLayer.x}
                      onChange={(e) => updateActiveLayer({ x: Number(e.target.value) })}
                      className="w-full accent-emerald-500"
                    />
                  </label>
                  <label className="space-y-1">
                    <div className="flex justify-between text-slate-400">
                      <span>Y Position</span>
                      <span className="font-mono">{Math.round(activeLayer.y)}</span>
                    </div>
                    <input
                      type="range"
                      min={120}
                      max={640}
                      value={activeLayer.y}
                      onChange={(e) => updateActiveLayer({ y: Number(e.target.value) })}
                      className="w-full accent-emerald-500"
                    />
                  </label>
                </div>

                <div className="flex items-center gap-3 text-xs">
                  <label className="flex items-center gap-2 text-slate-300">
                    <span>Rim Glow</span>
                    <input
                      type="color"
                      value={activeLayer.glowColor}
                      onChange={(e) => updateActiveLayer({ glowColor: e.target.value })}
                      className="w-6 h-6 rounded bg-transparent border border-slate-700 cursor-pointer"
                    />
                  </label>
                  <label className="flex-1 flex items-center gap-2 text-slate-400">
                    <span>Intensity</span>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={activeLayer.glowStrength}
                      onChange={(e) => updateActiveLayer({ glowStrength: Number(e.target.value) })}
                      className="flex-1 accent-emerald-500"
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* TAB 2: BACKDROP & LIGHTING FX */}
            {activeInspector === 'background' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    In-Game World Backdrops
                  </span>
                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 hover:border-emerald-500/50 text-xs font-medium text-emerald-300 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    Upload Screenshot
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleImageFileUpload(e, 'bg')}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {MINECRAFT_BACKGROUNDS.map((bg) => {
                    const active = scene.bgUrl === bg.url;
                    return (
                      <button
                        key={bg.id}
                        type="button"
                        onClick={() => setScene((prev) => ({ ...prev, bgUrl: bg.url }))}
                        className={`text-left rounded-lg overflow-hidden border transition-all ${
                          active
                            ? 'border-emerald-400 ring-1 ring-emerald-400/50'
                            : 'border-slate-800 hover:border-slate-600'
                        }`}
                      >
                        <div className="aspect-video bg-slate-950">
                          <img src={bg.url} alt={bg.label} className="w-full h-full object-cover" />
                        </div>
                        <div className="px-2.5 py-1.5 bg-slate-950">
                          <div className="text-xs font-semibold text-slate-100 truncate">{bg.label}</div>
                          <div className="text-[10px] text-slate-400 truncate">{bg.biome}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-3 pt-2 border-t border-slate-800/80 text-xs">
                  <label className="block space-y-1">
                    <div className="flex justify-between text-slate-400">
                      <span>Depth Blur</span>
                      <span className="font-mono">{scene.bgBlur}px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={16}
                      value={scene.bgBlur}
                      onChange={(e) => setScene((prev) => ({ ...prev, bgBlur: Number(e.target.value) }))}
                      className="w-full accent-emerald-500"
                    />
                  </label>
                  <label className="block space-y-1">
                    <div className="flex justify-between text-slate-400">
                      <span>Darken Contrast Scrim</span>
                      <span className="font-mono">{Math.round(scene.bgDarken * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={0.75}
                      step={0.05}
                      value={scene.bgDarken}
                      onChange={(e) => setScene((prev) => ({ ...prev, bgDarken: Number(e.target.value) }))}
                      className="w-full accent-emerald-500"
                    />
                  </label>
                  <label className="block space-y-1">
                    <div className="flex justify-between text-slate-400">
                      <span>Edge Vignette</span>
                      <span className="font-mono">{Math.round(scene.vignette * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={0.85}
                      step={0.05}
                      value={scene.vignette}
                      onChange={(e) => setScene((prev) => ({ ...prev, vignette: Number(e.target.value) }))}
                      className="w-full accent-emerald-500"
                    />
                  </label>

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <label className="flex items-center gap-2 text-slate-300">
                      <span>Hero Spotlight</span>
                      <input
                        type="color"
                        value={scene.spotlightColor}
                        onChange={(e) => setScene((prev) => ({ ...prev, spotlightColor: e.target.value }))}
                        className="w-6 h-6 rounded bg-transparent border border-slate-700 cursor-pointer"
                      />
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={0.8}
                      step={0.05}
                      value={scene.spotlightAlpha}
                      onChange={(e) =>
                        setScene((prev) => ({ ...prev, spotlightAlpha: Number(e.target.value) }))
                      }
                      className="flex-1 accent-emerald-500"
                    />
                  </div>

                  <label className="inline-flex items-center gap-2 text-slate-200 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={scene.speedLines}
                      onChange={(e) => setScene((prev) => ({ ...prev, speedLines: e.target.checked }))}
                      className="accent-emerald-500"
                    />
                    <span>Anime / PvP Action Speed Lines</span>
                  </label>
                </div>
              </div>
            )}

            {/* TAB 3: TYPOGRAPHY & STICKERS */}
            {activeInspector === 'text' && (
              <div className="space-y-4 text-xs">
                <div className="space-y-1.5">
                  <label className="block font-semibold text-slate-300">Headline Text (2 lines max)</label>
                  <textarea
                    rows={2}
                    value={scene.headline}
                    onChange={(e) => setScene((prev) => ({ ...prev, headline: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm font-bold text-slate-100 focus:outline-none focus:border-emerald-500"
                    placeholder="1V1 BEDWARS&#10;CLUTCH!"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="block text-slate-400">Kicker Badge</label>
                    <input
                      type="text"
                      value={scene.kicker}
                      onChange={(e) => setScene((prev) => ({ ...prev, kicker: e.target.value }))}
                      className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
                      placeholder="BLOXD.IO"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-slate-400">Font Style</label>
                    <select
                      value={scene.fontMode}
                      onChange={(e) => setScene((prev) => ({ ...prev, fontMode: e.target.value as FontMode }))}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-100"
                    >
                      <option value="youtube-impact">YouTube Impact (Bold)</option>
                      <option value="arcade-comic">Arcade Comic (Bangers)</option>
                      <option value="pixel-retro">Bloxd Pixel Retro</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-slate-400">3D Text Gradient</div>
                  <div className="grid grid-cols-2 gap-2">
                    {(Object.keys(TEXT_PALETTES) as TextPaletteId[]).map((pid) => {
                      const pal = TEXT_PALETTES[pid];
                      const active = scene.textPalette === pid;
                      return (
                        <button
                          key={pid}
                          type="button"
                          onClick={() => setScene((prev) => ({ ...prev, textPalette: pid }))}
                          className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                            active
                              ? 'border-emerald-400 bg-emerald-500/10 text-white'
                              : 'border-slate-800 bg-slate-950 text-slate-300'
                          }`}
                        >
                          <span
                            className="w-4 h-4 rounded shrink-0 border border-white/20"
                            style={{ background: `linear-gradient(180deg, ${pal.top}, ${pal.bottom})` }}
                          />
                          <span className="truncate">{pal.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg">
                  {(['left', 'center', 'right'] as const).map((al) => (
                    <button
                      key={al}
                      type="button"
                      onClick={() => setScene((prev) => ({ ...prev, textAlign: al }))}
                      className={`flex-1 py-1 rounded text-xs font-medium capitalize ${
                        scene.textAlign === al
                          ? 'bg-emerald-500 text-slate-950 font-semibold'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Align {al}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <div className="flex justify-between text-slate-400">
                      <span>Font Size</span>
                      <span className="font-mono">{scene.textSize}px</span>
                    </div>
                    <input
                      type="range"
                      min={40}
                      max={160}
                      value={scene.textSize}
                      onChange={(e) => setScene((prev) => ({ ...prev, textSize: Number(e.target.value) }))}
                      className="w-full accent-emerald-500"
                    />
                  </label>
                  <label className="space-y-1">
                    <div className="flex justify-between text-slate-400">
                      <span>Outline Stroke</span>
                      <span className="font-mono">{scene.strokeWidth}px</span>
                    </div>
                    <input
                      type="range"
                      min={4}
                      max={24}
                      value={scene.strokeWidth}
                      onChange={(e) => setScene((prev) => ({ ...prev, strokeWidth: Number(e.target.value) }))}
                      className="w-full accent-emerald-500"
                    />
                  </label>
                  <label className="space-y-1">
                    <div className="flex justify-between text-slate-400">
                      <span>Text X</span>
                      <span className="font-mono">{scene.textX}</span>
                    </div>
                    <input
                      type="range"
                      min={20}
                      max={1240}
                      value={scene.textX}
                      onChange={(e) => setScene((prev) => ({ ...prev, textX: Number(e.target.value) }))}
                      className="w-full accent-emerald-500"
                    />
                  </label>
                  <label className="space-y-1">
                    <div className="flex justify-between text-slate-400">
                      <span>Text Y</span>
                      <span className="font-mono">{scene.textY}</span>
                    </div>
                    <input
                      type="range"
                      min={20}
                      max={620}
                      value={scene.textY}
                      onChange={(e) => setScene((prev) => ({ ...prev, textY: Number(e.target.value) }))}
                      className="w-full accent-emerald-500"
                    />
                  </label>
                  <label className="col-span-2 space-y-1">
                    <div className="flex justify-between text-slate-400">
                      <span>Tilt</span>
                      <span className="font-mono">{scene.textTiltDeg}°</span>
                    </div>
                    <input
                      type="range"
                      min={-15}
                      max={15}
                      value={scene.textTiltDeg}
                      onChange={(e) => setScene((prev) => ({ ...prev, textTiltDeg: Number(e.target.value) }))}
                      className="w-full accent-emerald-500"
                    />
                  </label>
                </div>

                {/* VS Badge & Arrow */}
                <div className="pt-3 border-t border-slate-800/80 space-y-3">
                  <div className="flex flex-wrap items-center gap-4">
                    <label className="inline-flex items-center gap-2 text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={scene.showVsBadge}
                        onChange={(e) => setScene((prev) => ({ ...prev, showVsBadge: e.target.checked }))}
                        className="accent-emerald-500"
                      />
                      <Swords className="w-3.5 h-3.5 text-amber-400" />
                      <span>VS Clash Badge</span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={scene.showArrow}
                        onChange={(e) => setScene((prev) => ({ ...prev, showArrow: e.target.checked }))}
                        className="accent-emerald-500"
                      />
                      <Wand2 className="w-3.5 h-3.5 text-rose-400" />
                      <span>Glowing Pointer Arrow</span>
                    </label>
                  </div>

                  {scene.showArrow && (
                    <div className="grid grid-cols-2 gap-2.5 p-3 rounded-lg bg-slate-950 border border-slate-800">
                      <label className="flex items-center gap-2">
                        <span className="text-slate-400">Arrow Color</span>
                        <input
                          type="color"
                          value={scene.arrowColor}
                          onChange={(e) => setScene((prev) => ({ ...prev, arrowColor: e.target.value }))}
                          className="w-6 h-6 rounded bg-transparent border border-slate-700"
                        />
                      </label>
                      <label className="space-y-1">
                        <div className="flex justify-between text-slate-400">
                          <span>Angle</span>
                          <span>{scene.arrowAngleDeg}°</span>
                        </div>
                        <input
                          type="range"
                          min={-180}
                          max={180}
                          value={scene.arrowAngleDeg}
                          onChange={(e) => setScene((prev) => ({ ...prev, arrowAngleDeg: Number(e.target.value) }))}
                          className="w-full accent-emerald-500"
                        />
                      </label>
                      <label className="space-y-1">
                        <div className="flex justify-between text-slate-400">
                          <span>Arrow X</span>
                          <span>{scene.arrowX}</span>
                        </div>
                        <input
                          type="range"
                          min={80}
                          max={1200}
                          value={scene.arrowX}
                          onChange={(e) => setScene((prev) => ({ ...prev, arrowX: Number(e.target.value) }))}
                          className="w-full accent-emerald-500"
                        />
                      </label>
                      <label className="space-y-1">
                        <div className="flex justify-between text-slate-400">
                          <span>Arrow Y</span>
                          <span>{scene.arrowY}</span>
                        </div>
                        <input
                          type="range"
                          min={80}
                          max={640}
                          value={scene.arrowY}
                          onChange={(e) => setScene((prev) => ({ ...prev, arrowY: Number(e.target.value) }))}
                          className="w-full accent-emerald-500"
                        />
                      </label>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 4: 3D BLOCKS & PACK PROPS */}
            {activeInspector === 'props' && (
              <div className="space-y-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 font-semibold text-slate-100 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={scene.propEnabled}
                      onChange={(e) => setScene((prev) => ({ ...prev, propEnabled: e.target.checked }))}
                      className="accent-emerald-500"
                    />
                    <Layers className="w-4 h-4 text-emerald-400" />
                    <span>Show Block / Item Prop</span>
                  </label>

                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 hover:border-emerald-500/50 text-xs font-medium text-emerald-300 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    Custom PNG
                    <input
                      type="file"
                      accept="image/png"
                      onChange={(e) => handleImageFileUpload(e, 'prop')}
                      className="hidden"
                    />
                  </label>
                </div>

                {scene.customPropUrl && (
                  <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-950 border border-emerald-500/30">
                    <span className="text-emerald-300 font-medium">Custom texture PNG active</span>
                    <button
                      type="button"
                      onClick={() => setScene((prev) => ({ ...prev, customPropUrl: null }))}
                      className="text-slate-400 hover:text-white underline"
                    >
                      Use 3D Block
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  {BLOCK_PROP_OPTIONS.map((blk) => {
                    const active = !scene.customPropUrl && scene.propBlockId === blk.id;
                    return (
                      <button
                        key={blk.id}
                        type="button"
                        onClick={() =>
                          setScene((prev) => ({
                            ...prev,
                            propEnabled: true,
                            customPropUrl: null,
                            propBlockId: blk.id,
                          }))
                        }
                        className={`px-3 py-2 rounded-lg border text-left font-medium transition-colors ${
                          active
                            ? 'bg-emerald-500/15 border-emerald-400 text-emerald-200'
                            : 'bg-slate-950 border-slate-800 text-slate-300 hover:text-white'
                        }`}
                      >
                        {blk.label}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-800/80">
                  <label className="space-y-1">
                    <div className="flex justify-between text-slate-400">
                      <span>Prop X</span>
                      <span className="font-mono">{scene.propX}</span>
                    </div>
                    <input
                      type="range"
                      min={80}
                      max={1200}
                      value={scene.propX}
                      onChange={(e) => setScene((prev) => ({ ...prev, propX: Number(e.target.value) }))}
                      className="w-full accent-emerald-500"
                    />
                  </label>
                  <label className="space-y-1">
                    <div className="flex justify-between text-slate-400">
                      <span>Prop Y</span>
                      <span className="font-mono">{scene.propY}</span>
                    </div>
                    <input
                      type="range"
                      min={80}
                      max={640}
                      value={scene.propY}
                      onChange={(e) => setScene((prev) => ({ ...prev, propY: Number(e.target.value) }))}
                      className="w-full accent-emerald-500"
                    />
                  </label>
                  <label className="space-y-1">
                    <div className="flex justify-between text-slate-400">
                      <span>Prop Scale</span>
                      <span className="font-mono">{scene.propScale.toFixed(2)}×</span>
                    </div>
                    <input
                      type="range"
                      min={0.35}
                      max={1.65}
                      step={0.05}
                      value={scene.propScale}
                      onChange={(e) => setScene((prev) => ({ ...prev, propScale: Number(e.target.value) }))}
                      className="w-full accent-emerald-500"
                    />
                  </label>
                  <label className="space-y-1">
                    <div className="flex justify-between text-slate-400">
                      <span>Tilt</span>
                      <span className="font-mono">{scene.propTiltDeg}°</span>
                    </div>
                    <input
                      type="range"
                      min={-30}
                      max={30}
                      value={scene.propTiltDeg}
                      onChange={(e) => setScene((prev) => ({ ...prev, propTiltDeg: Number(e.target.value) }))}
                      className="w-full accent-emerald-500"
                    />
                  </label>
                </div>

                <label className="flex items-center gap-2 text-slate-300">
                  <span>Prop Outline Glow</span>
                  <input
                    type="color"
                    value={scene.propGlowColor}
                    onChange={(e) => setScene((prev) => ({ ...prev, propGlowColor: e.target.value }))}
                    className="w-6 h-6 rounded bg-transparent border border-slate-700 cursor-pointer"
                  />
                </label>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
