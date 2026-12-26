import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Backpack,
  Camera,
  CloudLightning,
  CloudRain,
  CloudSnow,
  Compass,
  Eye,
  EyeOff,
  Flag,
  Flame,
  Hammer,
  Heart,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  Mountain,
  Play,
  RotateCcw,
  Sparkles,
  Sun,
  Timer,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  BIOME_LABELS,
  BLOCK_DEFS,
  BiomeId,
  BlockId,
  BlockNumericId,
  CHUNK_SIZE,
  ItemOrBlockId,
  SURVIVAL_RECIPES,
  VoxelAtlasHandle,
  VoxelWorld,
  WORLD_SIZE_X,
  WORLD_SIZE_Z,
  buildChunkGeometries,
  createVoxelAtlas,
  getItemDisplayMeta,
  getTextureUrl,
  matchCraftingGrid,
} from '../lib/bloxdSurvivalWorld';

type ShaderPreset = 'ultra' | 'balanced' | 'classic';
type WeatherMode = 'auto' | 'clear' | 'rain' | 'thunder' | 'snow';
type ActiveWeather = 'clear' | 'rain' | 'thunder' | 'snow';
type TimePreset = 'cycle' | 'noon' | 'sunset' | 'midnight';
type GameMode = 'survival' | 'creative';

interface InventorySlot {
  item: ItemOrBlockId;
  count: number;
}

interface ActiveExplosion {
  x: number;
  y: number;
  z: number;
  timer: number;
  mesh: THREE.Mesh;
}

interface ActiveBreakParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

interface ChunkMeshBucket {
  opaqueMesh: THREE.Mesh;
  alphaMesh: THREE.Mesh;
  waterMesh: THREE.Mesh;
}

// Pre-allocated math helpers outside render loop (zero per-frame GC)
const _v3A = new THREE.Vector3();
const _v3B = new THREE.Vector3();
const _cSkyTop = new THREE.Color();
const _cSkyHorizon = new THREE.Color();
const _cFog = new THREE.Color();
const _cSun = new THREE.Color();
const _cHemiSky = new THREE.Color();
const _cHemiGround = new THREE.Color();
const _cTmp = new THREE.Color();

const CHUNK_COUNT_X = WORLD_SIZE_X / CHUNK_SIZE;
const CHUNK_COUNT_Z = WORLD_SIZE_Z / CHUNK_SIZE;
const STORAGE_KEY_PREFIX = 'zayro_bloxd_survival_v1_';

function chunkKey(cx: number, cz: number): string {
  return `${cx},${cz}`;
}

function getDefaultStarterHotbar(): Array<InventorySlot | null> {
  return [
    { item: 'wood_pickaxe', count: 1 },
    { item: 'wood_sword', count: 1 },
    { item: BlockId.PLANKS_MAPLE, count: 24 },
    { item: BlockId.TORCH, count: 12 },
    { item: BlockId.MOONSTONE_EXPLOSIVE, count: 4 },
    { item: 'apple', count: 6 },
    { item: BlockId.CRAFTING_TABLE, count: 1 },
    { item: BlockId.GLASS, count: 16 },
    { item: BlockId.RED_WOOL, count: 16 },
  ];
}

function getCreativeBlocksList(): ItemOrBlockId[] {
  return [
    BlockId.GRASS,
    BlockId.DIRT,
    BlockId.STONE,
    BlockId.SAND,
    BlockId.SANDSTONE,
    BlockId.CHISELED_SANDSTONE,
    BlockId.LOG_MAPLE,
    BlockId.PLANKS_MAPLE,
    BlockId.LEAVES_MAPLE,
    BlockId.LOG_CHERRY,
    BlockId.PLANKS_CHERRY,
    BlockId.LEAVES_CHERRY,
    BlockId.LOG_PINE,
    BlockId.PLANKS_PINE,
    BlockId.LEAVES_PINE,
    BlockId.GLASS,
    BlockId.STONEBRICK,
    BlockId.STONEBRICK_MOSSY,
    BlockId.COBBLESTONE_MOSSY,
    BlockId.OBSIDIAN,
    BlockId.END_STONE,
    BlockId.DIAMOND_BLOCK,
    BlockId.MOONSTONE_BLOCK,
    BlockId.MOONSTONE_EXPLOSIVE,
    BlockId.CRAFTING_TABLE,
    BlockId.FURNACE,
    BlockId.CHEST,
    BlockId.TORCH,
    BlockId.RED_WOOL,
    BlockId.BLUE_WOOL,
    BlockId.GREEN_WOOL,
    BlockId.SPECTRAL_LEAVES,
    BlockId.SNOW,
    BlockId.ICE,
    BlockId.WATER,
    BlockId.LAVA,
    BlockId.GOLD_CHECKPOINT,
    BlockId.EMERALD_FINISH,
    BlockId.POPPY,
    BlockId.ALLIUM,
    'moonstone_pickaxe',
    'diamond_pickaxe',
    'diamond_sword',
    'apple',
    'watermelon_slice',
    'bread',
  ];
}

// Lightweight Web Audio synth for voxel actions + thunder (zero 404 audio dependencies)
class SurvivalSfxEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public playTone(
    freqStart: number,
    freqEnd: number,
    duration = 0.08,
    type: OscillatorType = 'triangle',
    vol = 0.08
  ) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), ctx.currentTime + duration);
      gain.gain.setValueAtTime(vol, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration + 0.01);
    } catch {
      // ignore audio block
    }
  }

  public playNoiseBurst(duration = 0.25, cutoff = 420, vol = 0.14) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    try {
      const len = Math.floor(ctx.sampleRate * duration);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp((-i / len) * 2.4);
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = cutoff;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.002, ctx.currentTime + duration);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start();
    } catch {
      // ignore audio block
    }
  }

  public playBreak() {
    this.playTone(250, 120, 0.08, 'triangle', 0.06);
  }
  public playPlace() {
    this.playTone(190, 320, 0.06, 'sine', 0.065);
  }
  public playStep() {
    this.playTone(105, 75, 0.035, 'sine', 0.02);
  }
  public playHurt() {
    this.playTone(190, 75, 0.15, 'sawtooth', 0.09);
  }
  public playEat() {
    this.playTone(360, 520, 0.08, 'sine', 0.065);
  }
  public playExplosion() {
    this.playNoiseBurst(0.55, 240, 0.24);
    this.playTone(110, 32, 0.36, 'sawtooth', 0.14);
  }
  public playThunder() {
    this.playNoiseBurst(0.95, 190, 0.18);
  }

  public dispose() {
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

// Composite 6-part 3D Bloxd-style player rig
function createBloxdPlayerRig(accentHex: string): {
  group: THREE.Group;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  head: THREE.Mesh;
  disposables: Array<{ dispose: () => void }>;
} {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const skinMat = new THREE.MeshStandardMaterial({ color: '#f2c19c', roughness: 0.72, metalness: 0.02 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.52, metalness: 0.08 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.85, metalness: 0.05 });
  const visorMat = new THREE.MeshStandardMaterial({
    color: '#22d3ee',
    emissive: '#0891b2',
    emissiveIntensity: 0.45,
    roughness: 0.2,
    metalness: 0.65,
  });
  disposables.push(skinMat, shirtMat, pantsMat, visorMat);

  const legGeo = new THREE.BoxGeometry(0.24, 0.62, 0.24);
  disposables.push(legGeo);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.set(-0.13, 0.31, 0);
  leftLeg.castShadow = true;
  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.set(0.13, 0.31, 0);
  rightLeg.castShadow = true;

  const torsoGeo = new THREE.BoxGeometry(0.52, 0.68, 0.28);
  disposables.push(torsoGeo);
  const torso = new THREE.Mesh(torsoGeo, shirtMat);
  torso.position.set(0, 0.96, 0);
  torso.castShadow = true;

  const armGeo = new THREE.BoxGeometry(0.2, 0.64, 0.22);
  disposables.push(armGeo);
  const leftArm = new THREE.Mesh(armGeo, shirtMat);
  leftArm.position.set(-0.37, 0.96, 0);
  leftArm.castShadow = true;
  const rightArm = new THREE.Mesh(armGeo, shirtMat);
  rightArm.position.set(0.37, 0.96, 0);
  rightArm.castShadow = true;

  const headGeo = new THREE.BoxGeometry(0.46, 0.46, 0.46);
  const visorGeo = new THREE.BoxGeometry(0.48, 0.11, 0.14);
  disposables.push(headGeo, visorGeo);
  const head = new THREE.Mesh(headGeo, skinMat);
  head.position.set(0, 1.54, 0);
  head.castShadow = true;
  const visor = new THREE.Mesh(visorGeo, visorMat);
  visor.position.set(0, 0.04, 0.18);
  head.add(visor);

  group.add(leftLeg, rightLeg, torso, leftArm, rightArm, head);
  return { group, leftArm, rightArm, leftLeg, rightLeg, head, disposables };
}

export const BloxdSurvivalSection: React.FC = () => {
  const { studioUser } = useAuth();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const frameWrapRef = useRef<HTMLDivElement | null>(null);
  const zipInputRef = useRef<HTMLInputElement | null>(null);

  // Direct DOM refs for 60 FPS telemetry (zero per-frame React re-renders!)
  const coordsSpanRef = useRef<HTMLSpanElement | null>(null);
  const fpsSpanRef = useRef<HTMLSpanElement | null>(null);
  const targetSpanRef = useRef<HTMLSpanElement | null>(null);
  const breakBarWrapRef = useRef<HTMLDivElement | null>(null);
  const breakBarFillRef = useRef<HTMLDivElement | null>(null);

  const [seed, setSeed] = useState<number>(2026);
  const [gameMode, setGameMode] = useState<GameMode>('survival');
  const [shaderPreset, setShaderPreset] = useState<ShaderPreset>('ultra');
  const [weatherMode, setWeatherMode] = useState<WeatherMode>('auto');
  const [timePreset, setTimePreset] = useState<TimePreset>('cycle');
  const [autoStep, setAutoStep] = useState<boolean>(true);
  const [mouseSens, setMouseSens] = useState<number>(1.0);
  const [thirdPerson, setThirdPerson] = useState(false);
  const [hudCompact, setHudCompact] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [pointerLocked, setPointerLocked] = useState(false);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [packStatus, setPackStatus] = useState<string>('Official Bloxd.io Default2');

  // Low-frequency discrete React UI state
  const [hp, setHp] = useState(20);
  const [hunger, setHunger] = useState(20);
  const [currentBiome, setCurrentBiome] = useState<BiomeId>('maple-meadows');
  const [activeWeather, setActiveWeather] = useState<ActiveWeather>('clear');
  const [timeLabel, setTimeLabel] = useState('Daylight');
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  // Parkour Mode & Live Speedrun Timer
  const [parkourMode, setParkourMode] = useState(false);
  const [parkourFinished, setParkourFinished] = useState(false);
  const [parkourBestMs, setParkourBestMs] = useState<number | null>(() => {
    try {
      const v = Number(localStorage.getItem('zayro_bloxd_parkour_best') || '0');
      return Number.isFinite(v) && v > 0 ? v : null;
    } catch {
      return null;
    }
  });
  const parkourTimerSpanRef = useRef<HTMLSpanElement | null>(null);
  const parkourModeRef = useRef(parkourMode);
  parkourModeRef.current = parkourMode;
  const parkourStateRef = useRef({
    active: false,
    startedAt: 0,
    finished: false,
    checkpointX: 48.5,
    checkpointY: 24,
    checkpointZ: 48.5,
    lastCheckpointKey: '',
  });

  // 3x3 Crafting Grid state
  const [craftGrid, setCraftGrid] = useState<Array<ItemOrBlockId | null>>(() => Array(9).fill(null));
  const [activeCraftBrush, setActiveCraftBrush] = useState<ItemOrBlockId | null>(BlockId.PLANKS_MAPLE);

  // Inventory & Hotbar State
  const [hotbar, setHotbar] = useState<Array<InventorySlot | null>>(() => getDefaultStarterHotbar());
  const [backpack, setBackpack] = useState<InventorySlot[]>([
    { item: BlockId.LOG_MAPLE, count: 8 },
    { item: BlockId.SANDSTONE, count: 12 },
    { item: 'coal', count: 6 },
    { item: 'stick', count: 4 },
    { item: 'iron_ingot', count: 4 },
    { item: 'diamond', count: 2 },
    { item: 'moonstone', count: 2 },
  ]);
  const [selectedSlot, setSelectedSlot] = useState<number>(0);

  // Mutable refs read smoothly by WebGL loop
  const gameModeRef = useRef(gameMode);
  const shaderPresetRef = useRef(shaderPreset);
  const weatherModeRef = useRef(weatherMode);
  const timePresetRef = useRef(timePreset);
  const autoStepRef = useRef(autoStep);
  const mouseSensRef = useRef(mouseSens);
  const thirdPersonRef = useRef(thirdPerson);
  const inventoryOpenRef = useRef(inventoryOpen);
  const settingsOpenRef = useRef(settingsOpen);
  const hotbarRef = useRef(hotbar);
  const selectedSlotRef = useRef(selectedSlot);
  const sfxRef = useRef<SurvivalSfxEngine | null>(null);
  const atlasRef = useRef<VoxelAtlasHandle | null>(null);
  const worldRef = useRef<VoxelWorld | null>(null);
  const respawnPlayerRef = useRef<(() => void) | null>(null);
  const launchParkourCourseRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    gameModeRef.current = gameMode;
  }, [gameMode]);
  useEffect(() => {
    shaderPresetRef.current = shaderPreset;
  }, [shaderPreset]);
  useEffect(() => {
    weatherModeRef.current = weatherMode;
  }, [weatherMode]);
  useEffect(() => {
    timePresetRef.current = timePreset;
  }, [timePreset]);
  useEffect(() => {
    autoStepRef.current = autoStep;
  }, [autoStep]);
  useEffect(() => {
    mouseSensRef.current = mouseSens;
  }, [mouseSens]);
  useEffect(() => {
    thirdPersonRef.current = thirdPerson;
  }, [thirdPerson]);
  useEffect(() => {
    inventoryOpenRef.current = inventoryOpen;
    if (inventoryOpen && document.pointerLockElement) {
      document.exitPointerLock?.();
    }
  }, [inventoryOpen]);
  useEffect(() => {
    settingsOpenRef.current = settingsOpen;
    if (settingsOpen && document.pointerLockElement) {
      document.exitPointerLock?.();
    }
  }, [settingsOpen]);
  useEffect(() => {
    hotbarRef.current = hotbar;
  }, [hotbar]);
  useEffect(() => {
    selectedSlotRef.current = selectedSlot;
  }, [selectedSlot]);
  useEffect(() => {
    if (sfxRef.current) sfxRef.current.muted = muted;
  }, [muted]);

  const showBanner = useCallback((msg: string) => {
    setStatusBanner(msg);
  }, []);

  useEffect(() => {
    if (!statusBanner) return;
    const t = window.setTimeout(() => setStatusBanner(null), 3000);
    return () => window.clearTimeout(t);
  }, [statusBanner]);

  const addItemToInventory = useCallback((item: ItemOrBlockId, amount = 1) => {
    if (item === BlockId.AIR) return;
    setHotbar((prev) => {
      const next = [...prev];
      const existingIdx = next.findIndex((s) => s && s.item === item && s.count < 64);
      if (existingIdx !== -1 && next[existingIdx]) {
        next[existingIdx] = {
          ...next[existingIdx]!,
          count: Math.min(64, next[existingIdx]!.count + amount),
        };
        return next;
      }
      const emptyIdx = next.findIndex((s) => s === null);
      if (emptyIdx !== -1) {
        next[emptyIdx] = { item, count: amount };
        return next;
      }
      setBackpack((bp) => {
        const idx = bp.findIndex((s) => s.item === item);
        if (idx !== -1) {
          return bp.map((s, i) => (i === idx ? { ...s, count: s.count + amount } : s));
        }
        return [...bp, { item, count: amount }];
      });
      return next;
    });
  }, []);

  const consumeSelectedHotbarItem = useCallback((slotIndex: number, count = 1) => {
    if (gameModeRef.current === 'creative') return;
    setHotbar((prev) =>
      prev.map((slot, i) => {
        if (i !== slotIndex || !slot) return slot;
        const left = slot.count - count;
        return left > 0 ? { ...slot, count: left } : null;
      })
    );
  }, []);

  const totalCountOf = useMemo(() => {
    const counts = new Map<ItemOrBlockId, number>();
    hotbar.forEach((s) => {
      if (s) counts.set(s.item, (counts.get(s.item) ?? 0) + s.count);
    });
    backpack.forEach((s) => {
      counts.set(s.item, (counts.get(s.item) ?? 0) + s.count);
    });
    return counts;
  }, [hotbar, backpack]);

  const craftRecipe = useCallback(
    (recipeId: string) => {
      const recipe = SURVIVAL_RECIPES.find((r) => r.id === recipeId);
      if (!recipe) return;

      if (gameModeRef.current !== 'creative') {
        const hasAll = recipe.ingredients.every(
          (ing) => (totalCountOf.get(ing.item) ?? 0) >= ing.count
        );
        if (!hasAll) {
          showBanner('Not enough resources to craft!');
          return;
        }

        const remainingToDeduct = new Map<ItemOrBlockId, number>();
        recipe.ingredients.forEach((ing) => remainingToDeduct.set(ing.item, ing.count));

        setHotbar((prev) =>
          prev.map((slot) => {
            if (!slot) return null;
            const need = remainingToDeduct.get(slot.item) ?? 0;
            if (need <= 0) return slot;
            const take = Math.min(need, slot.count);
            remainingToDeduct.set(slot.item, need - take);
            return slot.count - take > 0 ? { ...slot, count: slot.count - take } : null;
          })
        );

        setBackpack((prev) =>
          prev
            .map((slot) => {
              const need = remainingToDeduct.get(slot.item) ?? 0;
              if (need <= 0) return slot;
              const take = Math.min(need, slot.count);
              remainingToDeduct.set(slot.item, need - take);
              return { ...slot, count: slot.count - take };
            })
            .filter((s) => s.count > 0)
        );
      }

      addItemToInventory(recipe.output, recipe.count);
      sfxRef.current?.playPlace();
      showBanner(`Crafted ${recipe.count}x ${getItemDisplayMeta(recipe.output).name}`);
    },
    [totalCountOf, addItemToInventory, showBanner]
  );

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFullscreen = async () => {
    const el = frameWrapRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) await el.requestFullscreen();
      else await document.exitFullscreen();
    } catch {
      // ignore
    }
  };

  const matchedGridRecipe = useMemo(() => matchCraftingGrid(craftGrid), [craftGrid]);

  const craftFromGrid = useCallback(() => {
    if (!matchedGridRecipe) return;
    if (gameModeRef.current !== 'creative') {
      const need = new Map<ItemOrBlockId, number>();
      matchedGridRecipe.ingredients.forEach((ing) => need.set(ing.item, ing.count));
      const hasAll = matchedGridRecipe.ingredients.every(
        (ing) => (totalCountOf.get(ing.item) ?? 0) >= ing.count
      );
      if (!hasAll) {
        showBanner('Not enough resources in inventory for this grid recipe!');
        return;
      }
      const rem = new Map<ItemOrBlockId, number>(need);
      setHotbar((prev) =>
        prev.map((slot) => {
          if (!slot) return null;
          const n = rem.get(slot.item) ?? 0;
          if (n <= 0) return slot;
          const t = Math.min(n, slot.count);
          rem.set(slot.item, n - t);
          return slot.count - t > 0 ? { ...slot, count: slot.count - t } : null;
        })
      );
      setBackpack((prev) =>
        prev
          .map((slot) => {
            const n = rem.get(slot.item) ?? 0;
            if (n <= 0) return slot;
            const t = Math.min(n, slot.count);
            rem.set(slot.item, n - t);
            return { ...slot, count: slot.count - t };
          })
          .filter((s) => s.count > 0)
      );
    }
    addItemToInventory(matchedGridRecipe.output, matchedGridRecipe.count);
    sfxRef.current?.playPlace();
    showBanner(`Crafted ${matchedGridRecipe.count}x ${getItemDisplayMeta(matchedGridRecipe.output).name} from 3x3 grid!`);
    setCraftGrid(Array(9).fill(null));
  }, [matchedGridRecipe, totalCountOf, addItemToInventory, showBanner]);

  const handlePackFilesUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !atlasRef.current) return;
    const fileArr = Array.from(files);
    e.target.value = '';
    try {
      const zipFile = fileArr.find((f) => /\.zip$/i.test(f.name));
      if (zipFile) {
        const replaced = await atlasRef.current.applyCustomZip(zipFile);
        setPackStatus(`${zipFile.name} (${replaced} textures)`);
        showBanner(`Loaded ${replaced} custom textures from ${zipFile.name}!`);
      } else {
        const replaced = await atlasRef.current.applyCustomPngFiles(fileArr);
        setPackStatus(`${fileArr.length} .png (${replaced} mapped)`);
        showBanner(`Applied ${replaced} custom .PNG pixel textures!`);
      }
    } catch {
      showBanner('Could not parse custom texture pack (.zip or .png)');
    }
  };

  const handleResetDefaultPack = async () => {
    if (!atlasRef.current) return;
    await atlasRef.current.resetToDefault();
    setPackStatus('Official Bloxd.io Default2');
    showBanner('Restored official Bloxd.io default textures');
  };

  // =========================================================================
  // HIGH-FPS BLOXD-SMOOTH THREE.JS VOXEL ENGINE
  // =========================================================================
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let disposed = false;
    let frameId = 0;

    // 1. Software WebGL detection per skill guidelines
    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // Smart throttled shadow map update (massive GPU win, zero shadow jitter!)
    renderer.shadowMap.autoUpdate = false;
    renderer.setSize(mount.clientWidth || 960, mount.clientHeight || 540, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    mount.appendChild(renderer.domElement);

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2('#c2e4ff', 0.0068);

    const baseFov = 75;
    const camera = new THREE.PerspectiveCamera(
      baseFov,
      (mount.clientWidth || 960) / (mount.clientHeight || 540),
      0.1,
      260
    );

    // 2. Mandatory RoomEnvironment IBL
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    // 3. Built-in Bloxd Atmospheric Sky Dome Shader
    const skyUniforms = {
      uTopColor: { value: new THREE.Color('#2563eb') },
      uHorizonColor: { value: new THREE.Color('#cfe9ff') },
      uSunDir: { value: new THREE.Vector3(0.4, 0.8, 0.3).normalize() },
      uStorminess: { value: 0 },
      uLightning: { value: 0 },
      uTime: { value: 0 },
    };
    const skyGeo = new THREE.SphereGeometry(195, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: skyUniforms,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDir;
        uniform float uStorminess;
        uniform float uLightning;
        uniform float uTime;
        varying vec3 vWorldDir;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float grad = pow(clamp(dir.y, 0.0, 1.0), 0.52);
          vec3 sky = mix(uHorizonColor, uTopColor, grad);

          if (dir.y > 0.02) {
            vec2 cloudUv = dir.xz / (dir.y + 0.3) * 1.35 + vec2(uTime * 0.012, uTime * 0.004);
            float cNoise = sin(cloudUv.x * 2.2) * cos(cloudUv.y * 2.0) * 0.5 + 0.5;
            float cloudMask = smoothstep(0.56 - uStorminess * 0.24, 0.92, cNoise);
            vec3 cloudCol = mix(vec3(0.99, 0.995, 1.0), vec3(0.35, 0.41, 0.50), uStorminess);
            sky = mix(sky, cloudCol, cloudMask * clamp(dir.y * 2.5, 0.0, 0.68));
          }

          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          sky += vec3(1.0, 0.88, 0.62) * pow(sunDot, 24.0) * (1.0 - uStorminess * 0.8) * 0.55;
          sky += vec3(1.0, 0.98, 0.90) * smoothstep(0.997, 0.9992, sunDot) * (1.0 - uStorminess * 0.85);

          float nightFactor = clamp(-uSunDir.y * 2.2, 0.0, 1.0) * (1.0 - uStorminess);
          if (nightFactor > 0.05 && dir.y > 0.05) {
            float star = step(0.994, hash(floor(dir.xz / max(dir.y, 0.15) * 90.0)));
            sky += vec3(0.86, 0.93, 1.0) * star * nightFactor * 0.88;
          }

          sky += vec3(0.84, 0.91, 1.0) * uLightning * 0.8;
          gl_FragColor = vec4(sky, 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    scene.add(skyDome);

    // 4. Crisp Bright Bloxd-Tuned Lighting Rig
    const hemiLight = new THREE.HemisphereLight('#d6eeff', '#4d7c0f', 1.15);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#fff7e2', 1.45);
    sunLight.position.set(60, 85, 45);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 155;
    const dShadow = 42;
    sunLight.shadow.camera.left = -dShadow;
    sunLight.shadow.camera.right = dShadow;
    sunLight.shadow.camera.top = dShadow;
    sunLight.shadow.camera.bottom = -dShadow;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.025;
    scene.add(sunLight);
    scene.add(sunLight.target);

    // Dynamic Torch PointLight Pool (illuminates dark caves & night!)
    const torchLights = Array.from({ length: 4 }, () => {
      const pl = new THREE.PointLight('#ffb74d', 0, 10.5, 1.6);
      scene.add(pl);
      return pl;
    });
    let torchScanTimer = 0;

    // 5. Voxel World + Saved Diffs
    const world = new VoxelWorld(seed);
    worldRef.current = world;
    const diffStorageKey = `${STORAGE_KEY_PREFIX}${seed}`;
    const savedDiffs: Record<string, number> = (() => {
      try {
        const raw = localStorage.getItem(diffStorageKey);
        return raw ? (JSON.parse(raw) as Record<string, number>) : {};
      } catch {
        return {};
      }
    })();

    Object.entries(savedDiffs).forEach(([k, val]) => {
      const [bx, by, bz] = k.split(',').map(Number);
      if (Number.isFinite(bx) && Number.isFinite(by) && Number.isFinite(bz)) {
        world.set(bx, by, bz, val as BlockNumericId);
      }
    });

    let shadowDirty = true;

    const recordBlockChange = (x: number, y: number, z: number, id: BlockNumericId) => {
      world.set(x, y, z, id);
      shadowDirty = true;
      savedDiffs[`${x},${y},${z}`] = id;
      try {
        localStorage.setItem(diffStorageKey, JSON.stringify(savedDiffs));
      } catch {
        // ignore
      }
    };

    // 6. Clean Bloxd Block Selection Outline + Placement Face Highlight
    const outlineGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004));
    const outlineMat = new THREE.LineBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.72,
    });
    const targetOutline = new THREE.LineSegments(outlineGeo, outlineMat);
    targetOutline.visible = false;
    scene.add(targetOutline);

    const faceHighlightGeo = new THREE.PlaneGeometry(0.96, 0.96);
    const faceHighlightMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const faceHighlightMesh = new THREE.Mesh(faceHighlightGeo, faceHighlightMat);
    faceHighlightMesh.visible = false;
    scene.add(faceHighlightMesh);

    const playerRig = createBloxdPlayerRig('#10b981');
    playerRig.group.visible = false;
    scene.add(playerRig.group);

    // First-person held item mesh (uses official texture map when available)
    const heldGroup = new THREE.Group();
    const heldBoxGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
    const heldBoxMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.65 });
    const heldBoxMesh = new THREE.Mesh(heldBoxGeo, heldBoxMat);
    heldBoxMesh.position.set(0.38, -0.34, -0.52);
    heldBoxMesh.rotation.set(0.2, -0.45, 0.1);
    heldGroup.add(heldBoxMesh);
    camera.add(heldGroup);
    scene.add(camera);

    // 7. Zero-CPU GPU Shader Weather Particle System (0 CPU loops per frame!)
    const WEATHER_COUNT = 1200;
    const weatherOffsets = new Float32Array(WEATHER_COUNT * 3);
    for (let i = 0; i < WEATHER_COUNT; i++) {
      weatherOffsets[i * 3] = (Math.random() - 0.5) * 44;
      weatherOffsets[i * 3 + 1] = Math.random() * 26;
      weatherOffsets[i * 3 + 2] = (Math.random() - 0.5) * 44;
    }
    const weatherGeo = new THREE.BufferGeometry();
    weatherGeo.setAttribute('position', new THREE.BufferAttribute(weatherOffsets, 3));
    const weatherUniforms = {
      uTime: { value: 0 },
      uPlayerPos: { value: new THREE.Vector3(48, 22, 48) },
      uFallSpeed: { value: 16.0 },
      uWindDrift: { value: 1.8 },
      uPointSize: { value: 5.5 },
      uColor: { value: new THREE.Color('#93c5fd') },
      uOpacity: { value: 0.72 },
    };
    const weatherMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: weatherUniforms,
      vertexShader: `
        uniform float uTime;
        uniform vec3 uPlayerPos;
        uniform float uFallSpeed;
        uniform float uWindDrift;
        uniform float uPointSize;
        varying float vAlpha;

        void main() {
          vec3 p = position;
          float boxW = 42.0;
          float boxH = 24.0;
          p.x = mod(p.x + uTime * uWindDrift - uPlayerPos.x + boxW * 0.5, boxW) - boxW * 0.5 + uPlayerPos.x;
          p.z = mod(p.z - uPlayerPos.z + boxW * 0.5, boxW) - boxW * 0.5 + uPlayerPos.z;
          p.y = mod(p.y - uTime * uFallSpeed - (uPlayerPos.y - 4.0), boxH) + (uPlayerPos.y - 4.0);

          vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = uPointSize * (22.0 / max(1.0, -mvPosition.z));
          vAlpha = smoothstep(22.0, 4.0, -mvPosition.z);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying float vAlpha;
        void main() {
          vec2 c = gl_PointCoord - vec2(0.5);
          if (dot(c, c) > 0.25) discard;
          gl_FragColor = vec4(uColor, uOpacity * vAlpha);
        }
      `,
    });
    const weatherPoints = new THREE.Points(weatherGeo, weatherMat);
    weatherPoints.frustumCulled = false;
    weatherPoints.visible = false;
    scene.add(weatherPoints);

    const sfx = new SurvivalSfxEngine();
    sfx.muted = muted;
    sfxRef.current = sfx;

    // 8. Bloxd-Tuned Player State
    const spawnX = 48.5;
    const spawnZ = 48.5;
    const spawnY = world.getSurfaceY(48, 48) + 1.2;
    const player = {
      x: spawnX,
      y: spawnY,
      z: spawnZ,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: -Math.PI * 0.25,
      pitch: -0.08,
      onGround: false,
      inWater: false,
      hp: 20,
      hunger: 20,
      fallPeakY: spawnY,
      walkPhase: 0,
      swingTime: 0,
      hurtCooldown: 0,
      stepTimer: 0,
      jumpBuffer: 0,
      eyeHeight: 1.56,
      smoothY: spawnY,
      fov: baseFov,
    };

    respawnPlayerRef.current = () => {
      if (parkourStateRef.current.active) {
        player.x = parkourStateRef.current.checkpointX;
        player.y = parkourStateRef.current.checkpointY;
        player.z = parkourStateRef.current.checkpointZ;
        player.smoothY = player.y;
        player.vx = 0;
        player.vy = 0;
        player.vz = 0;
        player.fallPeakY = player.y;
        showBanner('Returned to Gold Parkour Checkpoint!');
        return;
      }
      player.x = spawnX;
      player.z = spawnZ;
      player.y = world.getSurfaceY(48, 48) + 1.5;
      player.smoothY = player.y;
      player.vx = 0;
      player.vy = 0;
      player.vz = 0;
      player.hp = 20;
      player.hunger = 20;
      player.fallPeakY = player.y;
      setHp(20);
      setHunger(20);
      showBanner('Respawned at Maple Outpost Plaza!');
    };

    launchParkourCourseRef.current = () => {
      const course = world.buildParkourCourse();
      course.dirtyChunks.forEach(([cx, cz]) => rebuildChunk(cx, cz));
      parkourStateRef.current = {
        active: true,
        startedAt: performance.now(),
        finished: false,
        checkpointX: course.startX,
        checkpointY: course.startY,
        checkpointZ: course.startZ,
        lastCheckpointKey: `${Math.floor(course.startX)},${Math.floor(course.startZ)}`,
      };
      player.x = course.startX;
      player.y = course.startY;
      player.z = course.startZ;
      player.smoothY = course.startY;
      player.vx = 0;
      player.vy = 0;
      player.vz = 0;
      player.fallPeakY = course.startY;
      setParkourMode(true);
      setParkourFinished(false);
      showBanner('Parkour Course Ready! Reach Emerald Finish — Gold Blocks save Checkpoint!');
    };

    const activeExplosions: ActiveExplosion[] = [];
    const activeParticles: ActiveBreakParticle[] = [];
    const particleGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);

    // 9. Chunk Meshing + Built-in Water Caustic Shaders
    const chunks = new Map<string, ChunkMeshBucket>();
    const waterTimeUniform = { value: 0 };
    let opaqueMat: THREE.MeshStandardMaterial | null = null;
    let alphaMat: THREE.MeshStandardMaterial | null = null;
    let waterMat: THREE.MeshStandardMaterial | null = null;
    let atlas: VoxelAtlasHandle | null = null;

    const rebuildChunk = (cx: number, cz: number) => {
      if (!atlas || !opaqueMat || !alphaMat || !waterMat) return;
      const key = chunkKey(cx, cz);
      const old = chunks.get(key);
      if (old) {
        scene.remove(old.opaqueMesh, old.alphaMesh, old.waterMesh);
        old.opaqueMesh.geometry.dispose();
        old.alphaMesh.geometry.dispose();
        old.waterMesh.geometry.dispose();
      }
      const { opaqueGeo, alphaGeo, waterGeo } = buildChunkGeometries(world, cx, cz, atlas);

      const opaqueMesh = new THREE.Mesh(opaqueGeo, opaqueMat);
      opaqueMesh.castShadow = !isSoftwareGl;
      opaqueMesh.receiveShadow = !isSoftwareGl;

      const alphaMesh = new THREE.Mesh(alphaGeo, alphaMat);
      alphaMesh.castShadow = false;
      alphaMesh.receiveShadow = !isSoftwareGl;

      const waterMesh = new THREE.Mesh(waterGeo, waterMat);
      waterMesh.renderOrder = 2;

      scene.add(opaqueMesh, alphaMesh, waterMesh);
      chunks.set(key, { opaqueMesh, alphaMesh, waterMesh });
    };

    const markNeighborsAndRebuild = (wx: number, wz: number) => {
      const dirty = new Set<string>();
      const cx = Math.floor(wx / CHUNK_SIZE);
      const cz = Math.floor(wz / CHUNK_SIZE);
      dirty.add(chunkKey(cx, cz));
      if (wx % CHUNK_SIZE === 0 && cx > 0) dirty.add(chunkKey(cx - 1, cz));
      if (wx % CHUNK_SIZE === CHUNK_SIZE - 1 && cx < CHUNK_COUNT_X - 1) dirty.add(chunkKey(cx + 1, cz));
      if (wz % CHUNK_SIZE === 0 && cz > 0) dirty.add(chunkKey(cx, cz - 1));
      if (wz % CHUNK_SIZE === CHUNK_SIZE - 1 && cz < CHUNK_COUNT_Z - 1) dirty.add(chunkKey(cx, cz + 1));
      dirty.forEach((k) => {
        const [rx, rz] = k.split(',').map(Number);
        rebuildChunk(rx, rz);
      });
    };

    void initAtlasAndChunks();

    async function initAtlasAndChunks() {
      const loadedAtlas = await createVoxelAtlas(renderer.capabilities.getMaxAnisotropy());
      if (disposed) {
        loadedAtlas.dispose();
        return;
      }
      atlas = loadedAtlas;
      atlasRef.current = loadedAtlas;

      opaqueMat = new THREE.MeshStandardMaterial({
        map: loadedAtlas.texture,
        vertexColors: true,
        roughness: 0.85,
        metalness: 0.03,
        envMapIntensity: 0.35,
      });

      alphaMat = new THREE.MeshStandardMaterial({
        map: loadedAtlas.texture,
        vertexColors: true,
        alphaTest: 0.35,
        transparent: true,
        side: THREE.DoubleSide,
        roughness: 0.8,
        metalness: 0.02,
        envMapIntensity: 0.3,
      });

      waterMat = new THREE.MeshStandardMaterial({
        map: loadedAtlas.texture,
        vertexColors: true,
        transparent: true,
        opacity: 0.74,
        roughness: 0.12,
        metalness: 0.25,
        depthWrite: false,
      });
      waterMat.onBeforeCompile = (shader) => {
        shader.uniforms.uWaterTime = waterTimeUniform;
        shader.vertexShader = `uniform float uWaterTime;\nvarying vec3 vWPos;\n` + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          vWPos = position;
          if (normal.y > 0.5) {
            transformed.y += sin(position.x * 1.45 + uWaterTime * 2.7) * 0.045
                           + cos(position.z * 1.35 - uWaterTime * 2.2) * 0.035;
          }
          `
        );
        shader.fragmentShader = `uniform float uWaterTime;\nvarying vec3 vWPos;\n` + shader.fragmentShader;
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <color_fragment>',
          `
          #include <color_fragment>
          float caustic = sin(vWPos.x * 2.4 + uWaterTime * 3.1) * sin(vWPos.z * 2.4 - uWaterTime * 2.5);
          diffuseColor.rgb += vec3(0.07, 0.16, 0.24) * max(caustic, 0.0);
          `
        );
      };

      for (let cz = 0; cz < CHUNK_COUNT_Z; cz++) {
        for (let cx = 0; cx < CHUNK_COUNT_X; cx++) {
          rebuildChunk(cx, cz);
        }
      }

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }
      shadowDirty = true;
    }

    // 10. Voxel Collision + DDA Raycaster
    const isSolidAt = (bx: number, by: number, bz: number): boolean => {
      const id = world.get(bx, by, bz);
      return Boolean(BLOCK_DEFS[id]?.solid);
    };

    const collidesPlayer = (px: number, py: number, pz: number): boolean => {
      const r = 0.27;
      const minX = Math.floor(px - r);
      const maxX = Math.floor(px + r);
      const minY = Math.floor(py);
      const maxY = Math.floor(py + 1.72);
      const minZ = Math.floor(pz - r);
      const maxZ = Math.floor(pz + r);
      for (let y = minY; y <= maxY; y++) {
        for (let z = minZ; z <= maxZ; z++) {
          for (let x = minX; x <= maxX; x++) {
            if (isSolidAt(x, y, z)) return true;
          }
        }
      }
      return false;
    };

    const raycastVoxel = (maxDist = 5.8) => {
      const eyeY = player.smoothY + player.eyeHeight;
      const cosPitch = Math.cos(player.pitch);
      const dx = -Math.sin(player.yaw) * cosPitch;
      const dy = Math.sin(player.pitch);
      const dz = -Math.cos(player.yaw) * cosPitch;

      const step = 0.04;
      let prevX = Math.floor(player.x);
      let prevY = Math.floor(eyeY);
      let prevZ = Math.floor(player.z);

      for (let t = 0.14; t <= maxDist; t += step) {
        const rx = player.x + dx * t;
        const ry = eyeY + dy * t;
        const rz = player.z + dz * t;
        const bx = Math.floor(rx);
        const by = Math.floor(ry);
        const bz = Math.floor(rz);
        if (bx === prevX && by === prevY && bz === prevZ) continue;
        const id = world.get(bx, by, bz);
        if (id !== BlockId.AIR && id !== BlockId.WATER && id !== BlockId.LAVA) {
          return {
            x: bx,
            y: by,
            z: bz,
            nx: prevX - bx,
            ny: prevY - by,
            nz: prevZ - bz,
            id,
          };
        }
        prevX = bx;
        prevY = by;
        prevZ = bz;
      }
      return null;
    };

    const spawnBreakBurst = (wx: number, wy: number, wz: number, hexColor: string, count = 6) => {
      const mat = new THREE.MeshStandardMaterial({ color: hexColor, roughness: 0.8 });
      for (let i = 0; i < count; i++) {
        const m = new THREE.Mesh(particleGeo, mat);
        m.position.set(
          wx + 0.5 + (Math.random() - 0.5) * 0.4,
          wy + 0.5,
          wz + 0.5 + (Math.random() - 0.5) * 0.4
        );
        scene.add(m);
        activeParticles.push({
          mesh: m,
          vx: (Math.random() - 0.5) * 3.8,
          vy: 1.8 + Math.random() * 2.5,
          vz: (Math.random() - 0.5) * 3.8,
          life: 0.48 + Math.random() * 0.22,
        });
      }
    };

    const igniteExplosionAt = (bx: number, by: number, bz: number) => {
      recordBlockChange(bx, by, bz, BlockId.AIR);
      markNeighborsAndRebuild(bx, bz);
      const fuseGeo = new THREE.BoxGeometry(1.02, 1.02, 1.02);
      const fuseMat = new THREE.MeshStandardMaterial({
        color: '#f8fafc',
        emissive: '#ef4444',
        emissiveIntensity: 0.85,
      });
      const fuseMesh = new THREE.Mesh(fuseGeo, fuseMat);
      fuseMesh.position.set(bx + 0.5, by + 0.5, bz + 0.5);
      scene.add(fuseMesh);
      activeExplosions.push({ x: bx, y: by, z: bz, timer: 1.4, mesh: fuseMesh });
      sfx.playTone(540, 260, 0.18, 'sine', 0.08);
      showBanner('Moonstone Explosive primed!');
    };

    // 11. Input Handling with Rapid Bloxd Bridge Placement + Jump Buffering
    const keys = new Set<string>();
    let miningHeld = false;
    let placeHeld = false;
    let placeCooldown = 0;
    let miningTargetKey = '';
    let miningProgress = 0;
    let draggingLook = false;
    let lastMouseX = 0;
    let lastMouseY = 0;

    const performPrimaryActionStart = () => {
      miningHeld = true;
      player.swingTime = 0.2;
    };

    const performSecondaryAction = () => {
      if (inventoryOpenRef.current || settingsOpenRef.current) return;
      const hit = raycastVoxel();
      const slotIdx = selectedSlotRef.current;
      const held = hotbarRef.current[slotIdx];

      if (hit && hit.id === BlockId.CRAFTING_TABLE) {
        placeHeld = false;
        setInventoryOpen(true);
        return;
      }

      if (hit && hit.id === BlockId.MOONSTONE_EXPLOSIVE) {
        igniteExplosionAt(hit.x, hit.y, hit.z);
        return;
      }

      if (!held) return;
      const meta = getItemDisplayMeta(held.item);

      if (meta.foodHeal && (player.hunger < 20 || player.hp < 20)) {
        player.hunger = Math.min(20, player.hunger + meta.foodHeal);
        player.hp = Math.min(20, player.hp + Math.ceil(meta.foodHeal * 0.5));
        setHunger(player.hunger);
        setHp(player.hp);
        consumeSelectedHotbarItem(slotIdx, 1);
        sfx.playEat();
        showBanner(`Ate ${meta.name} (+${meta.foodHeal} Hunger)`);
        return;
      }

      if (meta.isBlock && hit) {
        const px = hit.x + hit.nx;
        const py = hit.y + hit.ny;
        const pz = hit.z + hit.nz;
        if (!world.inBounds(px, py, pz)) return;
        const blockOverlapsPlayer =
          px + 1 > player.x - 0.27 &&
          px < player.x + 0.27 &&
          pz + 1 > player.z - 0.27 &&
          pz < player.z + 0.27 &&
          py + 1 > player.y &&
          py < player.y + 1.72;
        if (blockOverlapsPlayer && BLOCK_DEFS[held.item as number]?.solid) return;

        recordBlockChange(px, py, pz, held.item as BlockNumericId);
        markNeighborsAndRebuild(px, pz);
        consumeSelectedHotbarItem(slotIdx, 1);
        player.swingTime = 0.16;
        sfx.playPlace();
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) return;
      const code = e.code;

      if (code === 'KeyE') {
        e.preventDefault();
        setSettingsOpen(false);
        setInventoryOpen((v) => !v);
        return;
      }
      if (code === 'Escape') {
        if (inventoryOpenRef.current) setInventoryOpen(false);
        else setSettingsOpen((v) => !v);
        return;
      }
      if (code === 'F5') {
        e.preventDefault();
        setThirdPerson((v) => !v);
        return;
      }
      if (code === 'KeyH') {
        setHudCompact((v) => !v);
        return;
      }
      if (code === 'Space') {
        player.jumpBuffer = 0.14; // crisp Bloxd bunny-hop jump buffer
      }
      if (code === 'KeyF') {
        if (!e.repeat) {
          performSecondaryAction();
          placeCooldown = 0.17;
        }
        placeHeld = true;
      }
      if (code.startsWith('Digit')) {
        const n = Number(code.slice(5));
        if (n >= 1 && n <= 9) setSelectedSlot(n - 1);
      }

      keys.add(code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'KeyF') placeHeld = false;
      keys.delete(e.code);
    };

    const onWheel = (e: WheelEvent) => {
      if (inventoryOpenRef.current || settingsOpenRef.current) return;
      const dir = e.deltaY > 0 ? 1 : -1;
      setSelectedSlot((s) => (s + dir + 9) % 9);
    };

    const onPointerLockChange = () => {
      setPointerLocked(document.pointerLockElement === renderer.domElement);
    };

    const onMouseMove = (e: MouseEvent) => {
      if (inventoryOpenRef.current || settingsOpenRef.current) return;
      const sens = 0.0022 * mouseSensRef.current;
      if (document.pointerLockElement === renderer.domElement) {
        player.yaw -= e.movementX * sens;
        player.pitch = Math.max(-1.48, Math.min(1.48, player.pitch - e.movementY * sens));
      } else if (draggingLook) {
        const dx = e.clientX - lastMouseX;
        const dy = e.clientY - lastMouseY;
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
        player.yaw -= dx * sens * 1.65;
        player.pitch = Math.max(-1.48, Math.min(1.48, player.pitch - dy * sens * 1.65));
      }
    };

    const onMouseDown = (e: MouseEvent) => {
      if (inventoryOpenRef.current || settingsOpenRef.current) return;
      if (e.button === 0) {
        if (document.pointerLockElement !== renderer.domElement) {
          renderer.domElement.requestPointerLock?.();
          draggingLook = true;
          lastMouseX = e.clientX;
          lastMouseY = e.clientY;
        }
        performPrimaryActionStart();
      } else if (e.button === 2) {
        e.preventDefault();
        performSecondaryAction();
        placeHeld = true;
        placeCooldown = 0.16;
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 0) {
        miningHeld = false;
        draggingLook = false;
      } else if (e.button === 2) {
        placeHeld = false;
      }
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    const onResize = () => {
      const w = mount.clientWidth || 960;
      const h = mount.clientHeight || 540;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('resize', onResize);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    renderer.domElement.addEventListener('mousemove', onMouseMove);
    renderer.domElement.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    renderer.domElement.addEventListener('contextmenu', onContextMenu);

    // 12. Silky 60 FPS Loop (zero per-frame React setState!)
    let lastTime = performance.now();
    let hudSyncAccum = 0;
    let fpsFrames = 0;
    let fpsAccum = 0;
    let worldClock = 0.2;
    let autoWeatherTimer = 0;
    let autoWeatherIdx = 0;
    const AUTO_WEATHER_ROTATION: ActiveWeather[] = ['clear', 'clear', 'rain', 'thunder', 'clear', 'snow'];
    let lightningIntensity = 0;
    let thunderCooldown = 4;
    let lastShadowX = spawnX;
    let lastShadowZ = spawnZ;
    let shadowTimer = 0;

    let lastBiomeVal: BiomeId = 'maple-meadows';
    let lastWeatherVal: ActiveWeather = 'clear';
    let lastTimeLbl = 'Daylight';
    let lastTargetLbl = '';

    function afterDraw(cb: () => void) {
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
    }

    const tick = (now = performance.now()) => {
      if (disposed) return;
      if (typeof document !== 'undefined' && document.hidden) {
        lastTime = now;
        frameId = window.setTimeout(() => tick(performance.now()), 250);
        return;
      }
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));

      waterTimeUniform.value += dt;
      skyUniforms.uTime.value += dt;
      weatherUniforms.uTime.value += dt;

      // Sky Time
      const tPreset = timePresetRef.current;
      if (tPreset === 'noon') worldClock = 0.25;
      else if (tPreset === 'sunset') worldClock = 0.49;
      else if (tPreset === 'midnight') worldClock = 0.76;
      else worldClock = (worldClock + dt * 0.0038) % 1;

      const sunAngle = worldClock * Math.PI * 2;
      const sunY = Math.sin(sunAngle);
      const sunX = Math.cos(sunAngle) * 0.85;
      const sunZ = 0.32;
      _v3A.set(sunX, sunY, sunZ).normalize();
      skyUniforms.uSunDir.value.copy(_v3A);

      const daylight = THREE.MathUtils.clamp((sunY + 0.18) / 0.55, 0, 1);
      const sunsetFactor = THREE.MathUtils.clamp(1 - Math.abs(sunY) * 4.5, 0, 1);

      // Weather Evaluation
      let weather: ActiveWeather = 'clear';
      const wMode = weatherModeRef.current;
      if (wMode === 'auto') {
        autoWeatherTimer += dt;
        if (autoWeatherTimer > 45) {
          autoWeatherTimer = 0;
          autoWeatherIdx = (autoWeatherIdx + 1) % AUTO_WEATHER_ROTATION.length;
        }
        weather = AUTO_WEATHER_ROTATION[autoWeatherIdx];
        const standBiome = world.getBiomeAt(player.x, player.z);
        if (standBiome === 'palm-desert' && weather === 'snow') weather = 'clear';
        if (standBiome === 'alpine-taiga' && weather === 'rain') weather = 'snow';
      } else {
        weather = wMode;
      }

      const isStorm = weather === 'thunder';
      const isWet = weather === 'rain' || weather === 'thunder';
      const isSnow = weather === 'snow';
      const targetStorm = isStorm ? 0.9 : isWet ? 0.54 : isSnow ? 0.38 : 0;
      skyUniforms.uStorminess.value = THREE.MathUtils.damp(skyUniforms.uStorminess.value, targetStorm, 2.2, dt);

      if (isStorm) {
        thunderCooldown -= dt;
        if (thunderCooldown <= 0) {
          thunderCooldown = 5 + Math.random() * 8;
          lightningIntensity = 1.0;
          sfx.playThunder();
        }
      }
      lightningIntensity = Math.max(0, lightningIntensity - dt * 3.4);
      skyUniforms.uLightning.value = lightningIntensity;

      // Crisp Bloxd-inspired airy sky & soft horizon fog
      _cSkyTop.set('#2563eb').lerp(_cTmp.set('#0f172a'), 1 - daylight);
      _cSkyHorizon
        .set('#cfe9ff')
        .lerp(_cTmp.set('#fb923c'), sunsetFactor * 0.68)
        .lerp(_cTmp.set('#1e293b'), (1 - daylight) * 0.85);
      if (targetStorm > 0.1) {
        _cSkyTop.lerp(_cTmp.set('#475569'), targetStorm * 0.7);
        _cSkyHorizon.lerp(_cTmp.set('#64748b'), targetStorm * 0.6);
      }
      skyUniforms.uTopColor.value.copy(_cSkyTop);
      skyUniforms.uHorizonColor.value.copy(_cSkyHorizon);

      _cFog.copy(_cSkyHorizon);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(_cFog);
        scene.fog.density = 0.0068 + targetStorm * 0.011;
      }

      const sPreset = shaderPresetRef.current;
      const shadowsAllowed = !isSoftwareGl && sPreset !== 'classic';
      sunLight.castShadow = shadowsAllowed;
      if (waterMat) {
        waterMat.opacity = sPreset === 'classic' ? 0.86 : 0.74;
      }

      // Snap shadow target to 2-block increments to eliminate shadow shimmering & re-renders!
      const snapX = Math.round(player.x * 0.5) * 2;
      const snapZ = Math.round(player.z * 0.5) * 2;
      const activeDirY = sunY > -0.05 ? sunY : -sunY * 0.65 + 0.35;
      sunLight.position.set(snapX + sunX * 55, player.y + activeDirY * 65, snapZ + sunZ * 45);
      sunLight.target.position.set(snapX, Math.round(player.y * 0.5) * 2, snapZ);

      _cSun
        .set(sunY > -0.05 ? '#fff8e7' : '#93c5fd')
        .lerp(_cTmp.set('#fb923c'), sunsetFactor * 0.65);
      sunLight.color.copy(_cSun);
      sunLight.intensity =
        (sunY > -0.05 ? 0.65 + daylight * 1.15 : 0.5) * (1 - targetStorm * 0.35) + lightningIntensity * 2.0;

      _cHemiSky.set('#d8f0ff').lerp(_cTmp.set('#1e293b'), (1 - daylight) * 0.72);
      _cHemiGround.set('#4d7c0f').lerp(_cTmp.set('#0f172a'), (1 - daylight) * 0.72);
      hemiLight.color.copy(_cHemiSky);
      hemiLight.groundColor.copy(_cHemiGround);
      hemiLight.intensity = 0.85 + daylight * 0.4 + lightningIntensity * 0.75;

      // Dynamic Torch PointLight scanner (every 0.35s)
      torchScanTimer += dt;
      if (torchScanTimer >= 0.35) {
        torchScanTimer = 0;
        const foundTorches: Array<{ x: number; y: number; z: number; d: number }> = [];
        const px0 = Math.floor(player.x);
        const py0 = Math.floor(player.y);
        const pz0 = Math.floor(player.z);
        for (let ty = Math.max(1, py0 - 4); ty <= Math.min(54, py0 + 5); ty++) {
          for (let tz = Math.max(1, pz0 - 9); tz <= Math.min(WORLD_SIZE_Z - 2, pz0 + 9); tz++) {
            for (let tx = Math.max(1, px0 - 9); tx <= Math.min(WORLD_SIZE_X - 2, px0 + 9); tx++) {
              const bid = world.get(tx, ty, tz);
              if (bid === BlockId.TORCH || bid === BlockId.LAVA) {
                foundTorches.push({
                  x: tx + 0.5,
                  y: ty + 0.72,
                  z: tz + 0.5,
                  d: Math.hypot(tx - player.x, ty - player.y, tz - player.z),
                });
              }
            }
          }
        }
        foundTorches.sort((a, b) => a.d - b.d);
        const torchStrength = 0.8 + (1 - daylight) * 1.6;
        for (let li = 0; li < torchLights.length; li++) {
          const t = foundTorches[li];
          if (t) {
            torchLights[li].position.set(t.x, t.y, t.z);
            torchLights[li].intensity = torchStrength;
          } else {
            torchLights[li].intensity = 0;
          }
        }
      }

      // Parkour Mode Checkpoint + Finish + Speedrun Timer checks
      if (parkourStateRef.current.active) {
        const underId = world.get(Math.floor(player.x), Math.floor(player.y - 0.25), Math.floor(player.z));
        if (underId === BlockId.GOLD_CHECKPOINT && player.onGround) {
          const cKey = `${Math.floor(player.x)},${Math.floor(player.z)}`;
          if (cKey !== parkourStateRef.current.lastCheckpointKey) {
            parkourStateRef.current.lastCheckpointKey = cKey;
            parkourStateRef.current.checkpointX = Math.floor(player.x) + 0.5;
            parkourStateRef.current.checkpointY = Math.floor(player.y) + 0.2;
            parkourStateRef.current.checkpointZ = Math.floor(player.z) + 0.5;
            sfx.playPlace();
            showBanner('Gold Checkpoint Saved!');
          }
        } else if (underId === BlockId.EMERALD_FINISH && player.onGround && !parkourStateRef.current.finished) {
          parkourStateRef.current.finished = true;
          const finishMs = Math.max(100, Math.round(now - parkourStateRef.current.startedAt));
          setParkourFinished(true);
          sfx.playEat();
          try {
            const prevBest = Number(localStorage.getItem('zayro_bloxd_parkour_best') || '0');
            if (!prevBest || finishMs < prevBest) {
              localStorage.setItem('zayro_bloxd_parkour_best', String(finishMs));
              setParkourBestMs(finishMs);
            }
          } catch {
            // ignore
          }
          showBanner(`PARKOUR COMPLETE in ${(finishMs / 1000).toFixed(2)}s!`);
        }

        if (player.y < 14 && !parkourStateRef.current.finished) {
          respawnPlayerRef.current?.();
        }

        if (parkourTimerSpanRef.current && !parkourStateRef.current.finished) {
          const elMs = Math.max(0, now - parkourStateRef.current.startedAt);
          parkourTimerSpanRef.current.textContent = `${(elMs / 1000).toFixed(2)}s`;
        }
      }

      // Throttled shadow pass update (every ~0.25s or 2-block travel or block change)
      shadowTimer += dt;
      if (shadowsAllowed && (shadowDirty || Math.abs(snapX - lastShadowX) >= 2 || Math.abs(snapZ - lastShadowZ) >= 2 || shadowTimer > 0.25)) {
        renderer.shadowMap.needsUpdate = true;
        lastShadowX = snapX;
        lastShadowZ = snapZ;
        shadowDirty = false;
        shadowTimer = 0;
      }

      // Update GPU Weather Uniforms (Zero CPU particle iteration!)
      weatherPoints.visible = isWet || isSnow;
      if (weatherPoints.visible) {
        weatherUniforms.uPlayerPos.value.set(player.x, player.y, player.z);
        weatherUniforms.uFallSpeed.value = isSnow ? 3.1 : isStorm ? 21.0 : 16.5;
        weatherUniforms.uWindDrift.value = isSnow ? 1.1 : isStorm ? 4.2 : 1.6;
        weatherUniforms.uPointSize.value = isSnow ? 6.5 : 4.8;
        weatherUniforms.uColor.value.set(isSnow ? '#f8fafc' : '#93c5fd');
        weatherUniforms.uOpacity.value = isSnow ? 0.88 : 0.7;
      }

      // Bloxd.io Snappy Movement + Auto-Step + Dynamic Sprint FOV
      const pausedUI = inventoryOpenRef.current || settingsOpenRef.current;
      const sprinting = !pausedUI && (keys.has('ShiftLeft') || keys.has('ShiftRight'));
      const sneaking = !pausedUI && (keys.has('KeyC') || keys.has('ControlLeft'));

      if (!pausedUI) {
        const feetBlock = world.get(Math.floor(player.x), Math.floor(player.y + 0.3), Math.floor(player.z));
        player.inWater = feetBlock === BlockId.WATER;
        const inLava = feetBlock === BlockId.LAVA;

        if (inLava && gameModeRef.current === 'survival' && player.hurtCooldown <= 0) {
          player.hp = Math.max(0, player.hp - 3);
          player.hurtCooldown = 0.6;
          setHp(player.hp);
          sfx.playHurt();
        }
        player.hurtCooldown = Math.max(0, player.hurtCooldown - dt);

        const fwdInput =
          (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) -
          (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
        const strafeInput =
          (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) -
          (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);

        const moveSpeed = sneaking ? 2.8 : sprinting && !player.inWater ? 8.1 : 5.4;
        const sinY = Math.sin(player.yaw);
        const cosY = Math.cos(player.yaw);

        let moveX = -sinY * fwdInput + cosY * strafeInput;
        let moveZ = -cosY * fwdInput - sinY * strafeInput;
        const mag = Math.hypot(moveX, moveZ);
        if (mag > 0) {
          moveX /= mag;
          moveZ /= mag;
          player.walkPhase += dt * (sprinting ? 14.5 : 10);
          player.stepTimer -= dt;
          if (player.onGround && player.stepTimer <= 0) {
            player.stepTimer = sprinting ? 0.27 : 0.4;
            sfx.playStep();
          }
        }

        const accelLambda = player.onGround ? 22 : 13; // Bloxd crisp air control!
        player.vx = THREE.MathUtils.damp(player.vx, moveX * moveSpeed, accelLambda, dt);
        player.vz = THREE.MathUtils.damp(player.vz, moveZ * moveSpeed, accelLambda, dt);

        if (player.jumpBuffer > 0) player.jumpBuffer -= dt;

        if (player.inWater) {
          player.vy -= 8.5 * dt;
          if (keys.has('Space')) player.vy = Math.min(5.2, player.vy + 20 * dt);
          player.vy = Math.max(-4.5, player.vy);
        } else {
          player.vy -= 21.8 * dt;
          if (player.jumpBuffer > 0 && player.onGround) {
            player.vy = 8.3;
            player.onGround = false;
            player.jumpBuffer = 0;
          }
        }

        // X Axis + Edge-Sneak + Smooth Bloxd Auto-Step
        const nextX = player.x + player.vx * dt;
        const sneakBlockedX =
          sneaking &&
          player.onGround &&
          !isSolidAt(Math.floor(nextX), Math.floor(player.y - 0.15), Math.floor(player.z));
        if (!sneakBlockedX) {
          if (!collidesPlayer(nextX, player.y, player.z)) {
            player.x = Math.max(0.6, Math.min(WORLD_SIZE_X - 0.6, nextX));
          } else if (
            autoStepRef.current &&
            !sneaking &&
            player.onGround &&
            !collidesPlayer(nextX, player.y + 1.05, player.z)
          ) {
            player.y += 1.02;
            player.x = Math.max(0.6, Math.min(WORLD_SIZE_X - 0.6, nextX));
          } else {
            player.vx = 0;
          }
        } else {
          player.vx = 0;
        }

        // Z Axis + Edge-Sneak + Smooth Bloxd Auto-Step
        const nextZ = player.z + player.vz * dt;
        const sneakBlockedZ =
          sneaking &&
          player.onGround &&
          !isSolidAt(Math.floor(player.x), Math.floor(player.y - 0.15), Math.floor(nextZ));
        if (!sneakBlockedZ) {
          if (!collidesPlayer(player.x, player.y, nextZ)) {
            player.z = Math.max(0.6, Math.min(WORLD_SIZE_Z - 0.6, nextZ));
          } else if (
            autoStepRef.current &&
            !sneaking &&
            player.onGround &&
            !collidesPlayer(player.x, player.y + 1.05, nextZ)
          ) {
            player.y += 1.02;
            player.z = Math.max(0.6, Math.min(WORLD_SIZE_Z - 0.6, nextZ));
          } else {
            player.vz = 0;
          }
        } else {
          player.vz = 0;
        }

        // Y Axis + Fall Damage
        const nextY = player.y + player.vy * dt;
        if (!collidesPlayer(player.x, nextY, player.z)) {
          player.y = nextY;
          if (player.y > player.fallPeakY || player.inWater) player.fallPeakY = player.y;
          player.onGround = false;
        } else {
          if (player.vy < 0) {
            const dropHeight = player.fallPeakY - player.y;
            if (gameModeRef.current === 'survival' && !player.inWater && dropHeight > 4.4) {
              const dmg = Math.floor(dropHeight - 3.4);
              player.hp = Math.max(0, player.hp - dmg);
              setHp(player.hp);
              sfx.playHurt();
            }
            player.onGround = true;
            player.fallPeakY = player.y;
          }
          player.vy = 0;
        }

        // Rapid Block Bridging/Placement while holding Right-Click / F
        if (placeHeld) {
          placeCooldown -= dt;
          if (placeCooldown <= 0) {
            placeCooldown = 0.16;
            performSecondaryAction();
          }
        }

        if (player.hp <= 0 || player.y < -4) {
          respawnPlayerRef.current?.();
        }
      }

      // Smooth camera eye-height & sprint FOV interpolation (silky Bloxd glide!)
      player.smoothY = THREE.MathUtils.damp(player.smoothY, player.y, 20, dt);
      const targetEye = sneaking ? 1.24 : 1.56;
      player.eyeHeight = THREE.MathUtils.damp(player.eyeHeight, targetEye, 16, dt);

      const targetFov = sneaking
        ? baseFov - 4
        : sprinting && Math.hypot(player.vx, player.vz) > 4.5
          ? baseFov + 9
          : baseFov;
      if (Math.abs(player.fov - targetFov) > 0.05) {
        player.fov = THREE.MathUtils.damp(player.fov, targetFov, 11, dt);
        camera.fov = player.fov;
        camera.updateProjectionMatrix();
      }

      // Target Voxel Raycast & Direct-DOM Break Progress (0 React re-renders!)
      const hit = pausedUI ? null : raycastVoxel();
      if (hit) {
        targetOutline.visible = true;
        targetOutline.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);

        faceHighlightMesh.visible = true;
        faceHighlightMesh.position.set(
          hit.x + 0.5 + hit.nx * 0.503,
          hit.y + 0.5 + hit.ny * 0.503,
          hit.z + 0.5 + hit.nz * 0.503
        );
        faceHighlightMesh.lookAt(
          hit.x + 0.5 + hit.nx * 2,
          hit.y + 0.5 + hit.ny * 2,
          hit.z + 0.5 + hit.nz * 2
        );

        const nextTargetLbl = BLOCK_DEFS[hit.id]?.name ?? '';
        if (nextTargetLbl !== lastTargetLbl) {
          lastTargetLbl = nextTargetLbl;
          if (targetSpanRef.current) targetSpanRef.current.textContent = nextTargetLbl ? `· ${nextTargetLbl}` : '';
        }

        if (miningHeld) {
          const def = BLOCK_DEFS[hit.id];
          const key = `${hit.x},${hit.y},${hit.z}`;
          if (key !== miningTargetKey) {
            miningTargetKey = key;
            miningProgress = 0;
          }
          if (def && hit.id !== BlockId.BEDROCK) {
            const heldItem = hotbarRef.current[selectedSlotRef.current];
            const heldMeta = heldItem ? getItemDisplayMeta(heldItem.item) : null;
            let mult = 1.25; // snappier Bloxd mining speed
            if (gameModeRef.current === 'creative') mult = 99;
            else if (heldMeta?.isTool === 'pickaxe' && def.tool === 'pickaxe') {
              mult = (heldMeta.miningMultiplier ?? 2) * 1.2;
            }
            miningProgress += (dt * mult) / Math.max(0.07, def.hardness);
            const pct = Math.min(100, Math.round(miningProgress * 100));
            if (breakBarWrapRef.current && breakBarFillRef.current) {
              breakBarWrapRef.current.style.opacity = '1';
              breakBarFillRef.current.style.width = `${pct}%`;
            }

            if (miningProgress >= 1) {
              if (hit.id === BlockId.MOONSTONE_EXPLOSIVE && gameModeRef.current === 'survival') {
                igniteExplosionAt(hit.x, hit.y, hit.z);
              } else {
                recordBlockChange(hit.x, hit.y, hit.z, BlockId.AIR);
                markNeighborsAndRebuild(hit.x, hit.z);
                if (gameModeRef.current === 'survival') {
                  addItemToInventory(def.drop, 1);
                }
                spawnBreakBurst(hit.x, hit.y, hit.z, def.fallbackColor, 6);
                sfx.playBreak();
              }
              miningProgress = 0;
              miningTargetKey = '';
              if (breakBarWrapRef.current) breakBarWrapRef.current.style.opacity = '0';
            }
          }
        } else {
          miningProgress = 0;
          if (breakBarWrapRef.current) breakBarWrapRef.current.style.opacity = '0';
        }
      } else {
        targetOutline.visible = false;
        faceHighlightMesh.visible = false;
        if (lastTargetLbl !== '') {
          lastTargetLbl = '';
          if (targetSpanRef.current) targetSpanRef.current.textContent = '';
        }
        miningProgress = 0;
        if (breakBarWrapRef.current) breakBarWrapRef.current.style.opacity = '0';
      }

      // Explosions countdown
      for (let i = activeExplosions.length - 1; i >= 0; i--) {
        const exp = activeExplosions[i];
        exp.timer -= dt;
        exp.mesh.scale.setScalar(1 + Math.sin(exp.timer * 26) * 0.08);
        if (exp.timer <= 0) {
          scene.remove(exp.mesh);
          exp.mesh.geometry.dispose();
          (exp.mesh.material as THREE.Material).dispose();
          activeExplosions.splice(i, 1);

          const dirty = new Set<string>();
          const rad = 3;
          for (let dz = -rad; dz <= rad; dz++) {
            for (let dy = -rad; dy <= rad; dy++) {
              for (let dx = -rad; dx <= rad; dx++) {
                if (dx * dx + dy * dy + dz * dz > 10) continue;
                const bx = exp.x + dx;
                const by = exp.y + dy;
                const bz = exp.z + dz;
                const bid = world.get(bx, by, bz);
                if (bid === BlockId.AIR || bid === BlockId.BEDROCK) continue;
                recordBlockChange(bx, by, bz, BlockId.AIR);
                dirty.add(chunkKey(Math.floor(bx / CHUNK_SIZE), Math.floor(bz / CHUNK_SIZE)));
                if (Math.random() < 0.25 && gameModeRef.current === 'survival') {
                  addItemToInventory(BLOCK_DEFS[bid]?.drop ?? bid, 1);
                }
              }
            }
          }
          dirty.forEach((k) => {
            const [cx, cz] = k.split(',').map(Number);
            rebuildChunk(cx, cz);
          });
          spawnBreakBurst(exp.x, exp.y, exp.z, '#38bdf8', 16);
          sfx.playExplosion();
        }
      }

      // Break particles
      for (let i = activeParticles.length - 1; i >= 0; i--) {
        const p = activeParticles[i];
        p.life -= dt;
        p.vy -= 14 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mesh.rotation.x += 5 * dt;
        p.mesh.rotation.y += 4 * dt;
        p.mesh.scale.setScalar(Math.max(0.05, p.life * 1.4));
        if (p.life <= 0) {
          scene.remove(p.mesh);
          activeParticles.splice(i, 1);
        }
      }

      // Camera & 3D Player Rig Update (1st vs 3rd Person)
      const eyeY = player.smoothY + player.eyeHeight;
      const is3P = thirdPersonRef.current;
      playerRig.group.visible = is3P;
      heldGroup.visible = !is3P;

      playerRig.group.position.set(player.x, player.smoothY, player.z);
      playerRig.group.rotation.y = player.yaw;
      const swingSin = Math.sin(player.walkPhase) * (Math.hypot(player.vx, player.vz) > 0.35 ? 0.55 : 0);
      playerRig.leftLeg.rotation.x = swingSin;
      playerRig.rightLeg.rotation.x = -swingSin;
      playerRig.leftArm.rotation.x = -swingSin * 0.85;
      playerRig.rightArm.rotation.x = swingSin * 0.85 - (player.swingTime > 0 ? 1.1 : 0);

      if (player.swingTime > 0) player.swingTime = Math.max(0, player.swingTime - dt);

      const curHeld = hotbarRef.current[selectedSlotRef.current];
      if (curHeld && !is3P) {
        heldBoxMesh.visible = true;
        const hex =
          typeof curHeld.item === 'number'
            ? BLOCK_DEFS[curHeld.item]?.fallbackColor ?? '#10b981'
            : '#38bdf8';
        heldBoxMat.color.set(hex);
        const punch = player.swingTime > 0 ? Math.sin(player.swingTime * 28) * 0.24 : 0;
        heldBoxMesh.position.set(0.38 - punch * 0.14, -0.34 + Math.abs(swingSin) * 0.015, -0.52 - punch * 0.18);
        heldBoxMesh.rotation.set(0.2 - punch * 1.2, -0.45, 0.1);
      } else {
        heldBoxMesh.visible = false;
      }

      if (is3P) {
        const backDist = 3.8;
        const camDirX = Math.sin(player.yaw) * Math.cos(player.pitch);
        const camDirY = -Math.sin(player.pitch);
        const camDirZ = Math.cos(player.yaw) * Math.cos(player.pitch);
        let camX = player.x + camDirX * backDist;
        let camY = eyeY + 0.5 + camDirY * backDist;
        let camZ = player.z + camDirZ * backDist;
        for (let step = 0.5; step <= backDist; step += 0.35) {
          const tx = player.x + camDirX * step;
          const ty = eyeY + 0.5 + camDirY * step;
          const tz = player.z + camDirZ * step;
          if (isSolidAt(Math.floor(tx), Math.floor(ty), Math.floor(tz))) {
            camX = player.x + camDirX * Math.max(0.4, step - 0.4);
            camY = eyeY + 0.5 + camDirY * Math.max(0.4, step - 0.4);
            camZ = player.z + camDirZ * Math.max(0.4, step - 0.4);
            break;
          }
        }
        camera.position.set(camX, camY, camZ);
        camera.lookAt(player.x, eyeY + 0.15, player.z);
      } else {
        camera.position.set(player.x, eyeY, player.z);
        camera.rotation.order = 'YXZ';
        camera.rotation.y = player.yaw;
        camera.rotation.x = player.pitch;
        camera.rotation.z = 0;
      }

      skyDome.position.copy(camera.position);

      // Update lightweight DOM spans directly (0 React re-renders!) & fire setState ONLY on discrete state transitions
      hudSyncAccum += dt;
      fpsFrames++;
      fpsAccum += rawDt;
      if (hudSyncAccum >= 0.2) {
        hudSyncAccum = 0;
        if (coordsSpanRef.current) {
          coordsSpanRef.current.textContent = `X:${Math.floor(player.x)} Y:${Math.floor(player.y)} Z:${Math.floor(player.z)}`;
        }
        if (fpsAccum > 0 && fpsSpanRef.current) {
          fpsSpanRef.current.textContent = `${Math.round(fpsFrames / fpsAccum)} FPS`;
          fpsFrames = 0;
          fpsAccum = 0;
        }
        const b = world.getBiomeAt(player.x, player.z);
        if (b !== lastBiomeVal) {
          lastBiomeVal = b;
          setCurrentBiome(b);
        }
        if (weather !== lastWeatherVal) {
          lastWeatherVal = weather;
          setActiveWeather(weather);
        }
        const tLbl = sunY > 0.2 ? 'Daylight' : sunY > -0.1 ? 'Sunset / Dawn' : 'Moonlit Night';
        if (tLbl !== lastTimeLbl) {
          lastTimeLbl = tLbl;
          setTimeLabel(tLbl);
        }
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(() => tick(performance.now()));
      else frameId = requestAnimationFrame(tick);
    };

    if (isSoftwareGl) afterDraw(() => tick(performance.now()));
    else frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);

      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      renderer.domElement.removeEventListener('mousemove', onMouseMove);
      renderer.domElement.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);

      if (document.pointerLockElement === renderer.domElement) {
        document.exitPointerLock?.();
      }

      chunks.forEach((b) => {
        b.opaqueMesh.geometry.dispose();
        b.alphaMesh.geometry.dispose();
        b.waterMesh.geometry.dispose();
      });
      chunks.clear();
      opaqueMat?.dispose();
      alphaMat?.dispose();
      waterMat?.dispose();
      atlas?.dispose();
      skyGeo.dispose();
      skyMat.dispose();
      outlineGeo.dispose();
      outlineMat.dispose();
      faceHighlightGeo.dispose();
      faceHighlightMat.dispose();
      heldBoxGeo.dispose();
      heldBoxMat.dispose();
      weatherGeo.dispose();
      weatherMat.dispose();
      particleGeo.dispose();
      playerRig.disposables.forEach((d) => d.dispose());
      envRT.dispose();
      sfx.dispose();

      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [seed]);

  const handleResetWorldSave = () => {
    try {
      localStorage.removeItem(`${STORAGE_KEY_PREFIX}${seed}`);
    } catch {
      // ignore
    }
    setSeed((s) => (s === 2026 ? 2027 : 2026));
    setHotbar(getDefaultStarterHotbar());
    setSettingsOpen(false);
    showBanner('Generated fresh mixed Minecraft + Bloxd.io world!');
  };

  return (
    <div ref={frameWrapRef} className="space-y-2.5">
      {/* Compact Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0c1419] border border-slate-800 rounded-xl px-4 py-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-300 shrink-0">
            <Mountain className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-sm sm:text-base font-bold text-slate-50 truncate">
                Bloxd.io Survival · Smooth Shaders
              </h2>
              <span className="text-[11px] font-mono text-emerald-300 hidden sm:inline">
                {gameMode === 'survival' ? 'SURVIVAL' : 'CREATIVE'}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 truncate">
              Snappy Bloxd movement · Auto-Step · Built-in Sky/Water Shaders · Weather
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => launchParkourCourseRef.current?.()}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
              parkourMode
                ? 'bg-amber-400 text-slate-950 border-amber-300'
                : 'bg-slate-900 border-amber-500/40 text-amber-300 hover:border-amber-400'
            }`}
            title="Launch Sky Parkour Course with Checkpoints & Speedrun Timer"
          >
            <Flag className="w-3.5 h-3.5" />
            <span>{parkourMode ? 'Restart Parkour' : 'Parkour Mode'}</span>
          </button>

          <button
            type="button"
            onClick={() => setThirdPerson((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
              thirdPerson
                ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-slate-500'
            }`}
            title="Toggle 1st / 3rd Person (F5)"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>{thirdPerson ? '3rd Person' : '1st Person'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSettingsOpen(false);
              setInventoryOpen((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 border border-slate-700 hover:border-emerald-500/50 text-slate-200 transition-colors"
            title="Inventory & Crafting (E)"
          >
            <Backpack className="w-3.5 h-3.5 text-emerald-400" />
            <span>Craft (E)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setInventoryOpen(false);
              setSettingsOpen((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 border border-slate-700 hover:border-cyan-500/50 text-slate-200 transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
            <span>Shaders & Settings</span>
          </button>

          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 hover:text-white"
            aria-label={muted ? 'Unmute game audio' : 'Mute game audio'}
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
          </button>

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 hover:text-white"
            aria-label="Toggle fullscreen"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* 16:9 WebGL Game Stage */}
      <div
        className={`relative w-full overflow-hidden rounded-xl border border-emerald-900/60 bg-slate-950 ${
          isFullscreen ? 'h-[calc(100vh-5rem)]' : 'aspect-video max-h-[68vh]'
        }`}
      >
        <div ref={mountRef} className="w-full h-full cursor-crosshair select-none" />

        {/* Top-Left Telemetry (Direct-DOM refs for coords/fps/target) */}
        <div className="pointer-events-none absolute top-3 left-3 flex flex-col gap-1 text-[11px] font-mono tabular-nums">
          <div className="px-2.5 py-1.5 rounded-lg bg-[#091117]/88 border border-slate-700/80 text-slate-100 flex items-center gap-2.5">
            <span className="text-emerald-300 font-semibold">{BIOME_LABELS[currentBiome]}</span>
            <span className="text-slate-600">|</span>
            <span ref={coordsSpanRef}>X:48 Y:22 Z:48</span>
            <span className="text-slate-600 hidden sm:inline">|</span>
            <span ref={fpsSpanRef} className="hidden sm:inline text-cyan-300">
              60 FPS
            </span>
          </div>

          <div className="px-2.5 py-1 rounded-lg bg-[#091117]/82 border border-slate-800 text-slate-300 flex items-center gap-2 w-fit">
            {activeWeather === 'rain' && <CloudRain className="w-3.5 h-3.5 text-sky-400" />}
            {activeWeather === 'thunder' && <CloudLightning className="w-3.5 h-3.5 text-amber-300" />}
            {activeWeather === 'snow' && <CloudSnow className="w-3.5 h-3.5 text-slate-100" />}
            {activeWeather === 'clear' && <Sun className="w-3.5 h-3.5 text-amber-300" />}
            <span className="capitalize">{activeWeather}</span>
            <span className="text-slate-600">·</span>
            <span>{timeLabel}</span>
            <span ref={targetSpanRef} className="text-emerald-300" />
          </div>
        </div>

        {/* Top-Right Compact Parkour Timer + Zen Toggle */}
        <div className="absolute top-3 right-3 flex items-center gap-1.5">
          {parkourMode && (
            <div className="px-2.5 py-1.5 rounded-lg bg-[#091117]/92 border border-amber-400/70 text-[11px] font-mono tabular-nums text-amber-300 flex items-center gap-1.5">
              <Timer className="w-3.5 h-3.5" />
              <span ref={parkourTimerSpanRef}>0.00s</span>
              {parkourBestMs !== null && (
                <span className="text-emerald-300 ml-1">
                  · Best {(parkourBestMs / 1000).toFixed(2)}s
                </span>
              )}
              {parkourFinished && <span className="text-emerald-400 font-bold">DONE!</span>}
            </div>
          )}
          <button
            type="button"
            onClick={() => setHudCompact((c) => !c)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#091117]/88 border border-slate-700/80 text-[11px] font-semibold text-slate-200 hover:border-emerald-500/50"
            title="Toggle Dock (H)"
          >
            {hudCompact ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>{hudCompact ? 'Show HUD' : 'Zen (H)'}</span>
          </button>
        </div>

        {/* Center Crosshair + Direct-DOM Mining Progress Bar */}
        {!inventoryOpen && !settingsOpen && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <div className="relative w-5 h-5 flex items-center justify-center">
              <div className="w-3.5 h-0.5 bg-white/90 shadow" />
              <div className="h-3.5 w-0.5 bg-white/90 shadow absolute" />
            </div>
            <div
              ref={breakBarWrapRef}
              style={{ opacity: 0 }}
              className="mt-3 w-20 h-1.5 rounded-full bg-slate-900/90 border border-slate-700 overflow-hidden transition-opacity duration-75"
            >
              <div ref={breakBarFillRef} className="h-full bg-emerald-400" style={{ width: '0%' }} />
            </div>
            {!pointerLocked && (
              <div className="mt-5 px-3 py-1 rounded-md bg-[#091117]/85 border border-slate-700/80 text-[11px] text-slate-200">
                Click viewport to lock mouse · WASD Move · Shift Sprint · Hold Right-Click/F to Bridge
              </div>
            )}
          </div>
        )}

        {/* Action Toast Banner */}
        {statusBanner && (
          <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-lg bg-[#091117]/92 border border-emerald-500/60 text-xs font-semibold text-emerald-300 shadow-lg">
            {statusBanner}
          </div>
        )}

        {/* Bottom Dock: Health/Hunger + 9-Slot Hotbar */}
        {!hudCompact && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 max-w-[96%] flex flex-col items-center gap-1.5">
            {gameMode === 'survival' && (
              <div className="w-full max-w-[432px] flex items-center justify-between gap-4 px-2">
                <div className="flex items-center gap-1 bg-[#091117]/88 border border-slate-800 px-2 py-0.5 rounded text-[11px] font-mono tabular-nums text-rose-300">
                  <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500" />
                  <span>{hp}/20</span>
                </div>
                <div className="flex items-center gap-1 bg-[#091117]/88 border border-slate-800 px-2 py-0.5 rounded text-[11px] font-mono tabular-nums text-amber-300">
                  <Flame className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  <span>{hunger}/20</span>
                </div>
              </div>
            )}

            <div className="flex items-center gap-1 p-1.5 rounded-xl bg-[#091117]/92 border border-slate-700 shadow-2xl">
              {hotbar.map((slot, i) => {
                const selected = selectedSlot === i;
                const meta = slot ? getItemDisplayMeta(slot.item) : null;
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setSelectedSlot(i)}
                    className={`relative w-10 h-10 sm:w-11 sm:h-11 rounded-lg border flex items-center justify-center transition-all ${
                      selected
                        ? 'border-emerald-400 bg-emerald-500/20 -translate-y-0.5'
                        : 'border-slate-800 bg-slate-950/90 hover:border-slate-600'
                    }`}
                    title={meta ? meta.name : `Slot ${i + 1}`}
                  >
                    <span className="absolute top-0.5 left-1 text-[9px] font-mono text-slate-500">
                      {i + 1}
                    </span>
                    {meta && (
                      <img
                        src={getTextureUrl(meta.iconTex)}
                        alt={meta.name}
                        className="w-6 h-6 sm:w-7 sm:h-7 object-contain"
                        style={{ imageRendering: 'pixelated' }}
                      />
                    )}
                    {slot && slot.count > 1 && (
                      <span className="absolute bottom-0.5 right-1 text-[10px] font-mono font-bold text-slate-100 drop-shadow">
                        {slot.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Inventory & Crafting Modal (E) */}
        {inventoryOpen && (
          <div className="absolute inset-0 bg-[#05090d]/88 z-20 flex items-center justify-center p-3 sm:p-5">
            <div className="w-full max-w-3xl max-h-full overflow-y-auto bg-[#0b1318] border border-emerald-700/60 rounded-xl p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
                <div className="flex items-center gap-2">
                  <Hammer className="w-4 h-4 text-emerald-400" />
                  <h3 className="font-display text-sm sm:text-base font-bold text-slate-100">
                    {gameMode === 'creative' ? 'Creative Blocks & Crafting' : 'Survival Inventory & Crafting'}
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setGameMode((m) => (m === 'survival' ? 'creative' : 'survival'))}
                    className="px-2.5 py-1 rounded-md bg-slate-900 border border-slate-700 text-xs font-semibold text-cyan-300 hover:border-cyan-400"
                  >
                    Switch to {gameMode === 'survival' ? 'Creative' : 'Survival'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setInventoryOpen(false)}
                    className="p-1 text-slate-400 hover:text-white"
                    aria-label="Close inventory"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-3">
                  {/* 3x3 Interactive Crafting Grid */}
                  <div className="rounded-xl bg-slate-950/90 border border-slate-800 p-3 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold uppercase tracking-wider text-amber-300">
                        3×3 Crafting Grid
                      </span>
                      <button
                        type="button"
                        onClick={() => setCraftGrid(Array(9).fill(null))}
                        className="text-[11px] text-slate-400 hover:text-white underline"
                      >
                        Clear Grid
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {[BlockId.LOG_MAPLE, BlockId.PLANKS_MAPLE, BlockId.STONE, 'stick' as const, 'coal' as const, 'iron_ingot' as const, 'diamond' as const, 'moonstone' as const].map((brushItem) => {
                        const bm = getItemDisplayMeta(brushItem);
                        return (
                          <button
                            key={String(brushItem)}
                            type="button"
                            onClick={() => setActiveCraftBrush(brushItem)}
                            className={`p-1 rounded border flex items-center gap-1 text-[10px] ${
                              activeCraftBrush === brushItem
                                ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                                : 'bg-slate-900 border-slate-800 text-slate-400'
                            }`}
                            title={`Paint ${bm.name} into 3x3 grid`}
                          >
                            <img src={getTextureUrl(bm.iconTex)} alt={bm.name} className="w-4 h-4" style={{ imageRendering: 'pixelated' }} />
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="grid grid-cols-3 gap-1">
                        {craftGrid.map((cell, ci) => {
                          const cm = cell ? getItemDisplayMeta(cell) : null;
                          return (
                            <button
                              key={ci}
                              type="button"
                              onClick={() =>
                                setCraftGrid((prev) =>
                                  prev.map((v, idx) => (idx === ci ? (v ? null : activeCraftBrush) : v))
                                )
                              }
                              className="w-10 h-10 rounded-lg bg-slate-900 border border-slate-700 hover:border-amber-400 flex items-center justify-center"
                              title={cm ? `${cm.name} (click to remove)` : 'Click to place selected ingredient'}
                            >
                              {cm && (
                                <img
                                  src={getTextureUrl(cm.iconTex)}
                                  alt={cm.name}
                                  className="w-6 h-6"
                                  style={{ imageRendering: 'pixelated' }}
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      <div className="text-slate-500 font-bold">→</div>

                      <button
                        type="button"
                        disabled={!matchedGridRecipe}
                        onClick={craftFromGrid}
                        className={`flex-1 min-h-[76px] rounded-xl border p-2 flex flex-col items-center justify-center gap-1 ${
                          matchedGridRecipe
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200 hover:bg-emerald-500/30'
                            : 'bg-slate-900/50 border-slate-800 text-slate-500'
                        }`}
                      >
                        {matchedGridRecipe ? (
                          <>
                            <img
                              src={getTextureUrl(getItemDisplayMeta(matchedGridRecipe.output).iconTex)}
                              alt=""
                              className="w-7 h-7"
                              style={{ imageRendering: 'pixelated' }}
                            />
                            <span className="text-[11px] font-bold">
                              Craft {matchedGridRecipe.count}x {getItemDisplayMeta(matchedGridRecipe.output).name}
                            </span>
                          </>
                        ) : (
                          <span className="text-[10px]">Place ingredients in 3×3 grid</span>
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                    Quick Recipes ({SURVIVAL_RECIPES.length})
                  </div>
                  <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                    {SURVIVAL_RECIPES.map((rec) => {
                      const outMeta = getItemDisplayMeta(rec.output);
                      const canCraft =
                        gameMode === 'creative' ||
                        rec.ingredients.every((ing) => (totalCountOf.get(ing.item) ?? 0) >= ing.count);
                      return (
                        <button
                          key={rec.id}
                          type="button"
                          onClick={() => craftRecipe(rec.id)}
                          disabled={!canCraft}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-left transition-colors ${
                            canCraft
                              ? 'bg-slate-950 border-slate-700 hover:border-emerald-400'
                              : 'bg-slate-950/40 border-slate-900 opacity-50 cursor-not-allowed'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <img
                              src={getTextureUrl(outMeta.iconTex)}
                              alt={outMeta.name}
                              className="w-6 h-6 shrink-0"
                              style={{ imageRendering: 'pixelated' }}
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-100 truncate">
                                {rec.count}x {outMeta.name}
                              </div>
                              <div className="text-[10px] text-slate-400 truncate">
                                {rec.ingredients
                                  .map((i) => `${i.count}x ${getItemDisplayMeta(i.item).name}`)
                                  .join(' + ')}
                              </div>
                            </div>
                          </div>
                          <span className="text-[11px] font-semibold text-emerald-400 shrink-0">
                            Craft
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                    {gameMode === 'creative'
                      ? `Creative Palette (Click to put in Slot ${selectedSlot + 1})`
                      : `Backpack (Click item to equip into Slot ${selectedSlot + 1})`}
                  </div>
                  <div className="max-h-60 overflow-y-auto grid grid-cols-4 sm:grid-cols-5 gap-1.5 pr-1">
                    {(gameMode === 'creative'
                      ? getCreativeBlocksList().map((id) => ({ item: id, count: 64 }))
                      : backpack
                    ).map((slot, idx) => {
                      const meta = getItemDisplayMeta(slot.item);
                      return (
                        <button
                          key={`${String(slot.item)}-${idx}`}
                          type="button"
                          onClick={() => {
                            if (gameMode === 'creative') {
                              setHotbar((prev) =>
                                prev.map((s, i) =>
                                  i === selectedSlot ? { item: slot.item, count: 64 } : s
                                )
                              );
                            } else {
                              const displaced = hotbar[selectedSlot];
                              setHotbar((prev) =>
                                prev.map((s, i) => (i === selectedSlot ? slot : s))
                              );
                              setBackpack((prev) => {
                                const rest = prev.filter((_, i) => i !== idx);
                                return displaced ? [...rest, displaced] : rest;
                              });
                            }
                          }}
                          className="relative p-2 rounded-lg bg-slate-950 border border-slate-800 hover:border-cyan-400 flex flex-col items-center gap-1"
                          title={meta.name}
                        >
                          <img
                            src={getTextureUrl(meta.iconTex)}
                            alt={meta.name}
                            className="w-7 h-7"
                            style={{ imageRendering: 'pixelated' }}
                          />
                          <span className="text-[9px] text-slate-300 truncate w-full text-center">
                            {meta.name}
                          </span>
                          <span className="absolute top-0.5 right-1 text-[9px] font-mono text-amber-300">
                            {slot.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Shaders, Weather & Bloxd Movement Settings Modal */}
        {settingsOpen && (
          <div className="absolute inset-0 bg-[#05090d]/88 z-20 flex items-center justify-center p-3 sm:p-5">
            <div className="w-full max-w-2xl max-h-full overflow-y-auto bg-[#0b1318] border border-cyan-700/60 rounded-xl p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-cyan-400" />
                  <h3 className="font-display text-sm sm:text-base font-bold text-slate-100">
                    Shaders, Weather & Bloxd Feel Settings
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(false)}
                  className="p-1 text-slate-400 hover:text-white"
                  aria-label="Close settings"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="space-y-1.5">
                  <div className="font-bold text-slate-300">Built-in Shaders Quality</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'ultra', label: 'Ultra Shaders' },
                        { id: 'balanced', label: 'Balanced' },
                        { id: 'classic', label: 'Classic' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setShaderPreset(opt.id)}
                        className={`px-2 py-2 rounded-lg border font-semibold ${
                          shaderPreset === opt.id
                            ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                            : 'bg-slate-950 border-slate-800 text-slate-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="font-bold text-slate-300">Dynamic Weather</div>
                  <div className="grid grid-cols-5 gap-1">
                    {(
                      [
                        { id: 'auto', label: 'Auto' },
                        { id: 'clear', label: 'Clear' },
                        { id: 'rain', label: 'Rain' },
                        { id: 'thunder', label: 'Storm' },
                        { id: 'snow', label: 'Snow' },
                      ] as const
                    ).map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => setWeatherMode(w.id)}
                        className={`px-1.5 py-2 rounded-lg border font-semibold ${
                          weatherMode === w.id
                            ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                            : 'bg-slate-950 border-slate-800 text-slate-300'
                        }`}
                      >
                        {w.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="font-bold text-slate-300">Sky Cycle</div>
                  <div className="grid grid-cols-4 gap-1">
                    {(
                      [
                        { id: 'cycle', label: 'Cycle' },
                        { id: 'noon', label: 'Noon' },
                        { id: 'sunset', label: 'Sunset' },
                        { id: 'midnight', label: 'Night' },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTimePreset(t.id)}
                        className={`px-2 py-2 rounded-lg border font-semibold ${
                          timePreset === t.id
                            ? 'bg-amber-400 text-slate-950 border-amber-300'
                            : 'bg-slate-950 border-slate-800 text-slate-300'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="font-bold text-slate-300">Bloxd Movement & Mouse</div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setAutoStep((v) => !v)}
                      className={`px-3 py-2 rounded-lg border font-semibold whitespace-nowrap ${
                        autoStep
                          ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                          : 'bg-slate-950 border-slate-800 text-slate-400'
                      }`}
                    >
                      Auto-Step: {autoStep ? 'On' : 'Off'}
                    </button>
                    <label className="flex-1 flex flex-col gap-0.5 text-[11px] text-slate-400">
                      <span>Sens: {mouseSens.toFixed(1)}x</span>
                      <input
                        type="range"
                        min={0.4}
                        max={2.4}
                        step={0.1}
                        value={mouseSens}
                        onChange={(e) => setMouseSens(Number(e.target.value))}
                        className="accent-emerald-400"
                      />
                    </label>
                  </div>
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <div className="font-bold text-slate-300">
                    Texture Pack: <span className="text-emerald-300 font-normal">{packStatus}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      ref={zipInputRef}
                      type="file"
                      accept=".zip,.png"
                      multiple
                      onChange={handlePackFilesUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => zipInputRef.current?.click()}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 hover:border-emerald-400 text-slate-200 font-semibold"
                    >
                      <ImageIcon className="w-3.5 h-3.5 text-emerald-400" />
                      Upload Custom .PNGs or .ZIP Pack
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleResetDefaultPack()}
                      className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 hover:border-slate-600 text-slate-300 font-semibold"
                    >
                      Default2
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800 text-xs">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      respawnPlayerRef.current?.();
                      setSettingsOpen(false);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 hover:border-emerald-500 font-semibold"
                  >
                    <Compass className="w-3.5 h-3.5 text-emerald-400" />
                    Teleport to Spawn Outpost
                  </button>
                  <button
                    type="button"
                    onClick={handleResetWorldSave}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-300 hover:bg-rose-500/25 font-semibold"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    New World Seed
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setSettingsOpen(false)}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold"
                >
                  <Play className="w-3.5 h-3.5" />
                  Resume Game
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Compact Controls Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 bg-[#0c1419] border border-slate-800 rounded-xl px-4 py-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>
            <strong className="text-slate-200">WASD</strong> Move · <strong className="text-slate-200">Shift</strong> Sprint (FOV Boost) · <strong className="text-slate-200">C</strong> Edge-Sneak
          </span>
          <span>
            <strong className="text-slate-200">Hold Left-Click</strong> Mine · <strong className="text-slate-200">Hold Right-Click / F</strong> Speed-Bridge / Place / Craft / TNT
          </span>
          <span>
            <strong className="text-slate-200">1–9</strong> Hotbar · <strong className="text-slate-200">E</strong> Craft · <strong className="text-slate-200">F5</strong> 3rd Person
          </span>
        </div>
        <div className="font-mono text-emerald-300/90 shrink-0">
          Player: @{studioUser?.username ?? 'guest'}
        </div>
      </div>
    </div>
  );
};
