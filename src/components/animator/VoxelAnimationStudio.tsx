import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import JSZip from 'jszip';
import {
  ArrowLeft,
  Box,
  Camera,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileAudio,
  FileCode2,
  FolderOpen,
  Globe,
  Image as ImageIcon,
  Layers,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Move,
  PackagePlus,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  RotateCw,
  Save,
  SkipBack,
  SkipForward,
  Sliders,
  Sparkles,
  Square,
  Swords,
  Trash2,
  Upload,
  Users,
  Video,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  BloxdCharacterConfig,
  createCharacterFromPlayerName,
} from '../../lib/bloxdCharacter';
import { extractZipTexturesFor3D } from '../../lib/bloxdPackGenerator';
import {
  BLOXD_STORY_CAST_ROSTER,
  StoryCharacterCastSlot,
} from '../../lib/bloxdCastingRoster';
import {
  buildCityBattlefieldMap,
  buildLalmonirhatBunkerMap,
  buildStarterCourtyardMap,
  createProceduralBloxdBlockCanvas,
  ParsedSchematicMap,
  parseSchematicFile,
  resolveBlockTextureFilename,
} from '../../lib/bloxdSchemParser';
import {
  ActorActionClip,
  CameraCue,
  CameraPresetMode,
  DEFAULT_ANIMATOR_SCRIPT,
  DEFAULT_DIALOGUE_SCRIPT,
  EasingCurve,
  evaluateActorPoseAtTime,
  formatTimecode,
  formatTimecodeMs,
  LightingCue,
  MAX_ANIMATION_DURATION_SEC,
  parseAnimationScript,
  parseDialogueScript,
  ScreenOverlayCue,
  VfxCue,
  VfxKind,
} from '../../lib/animatorScriptParser';
import {
  applyCustomSkinToBloxdRig,
  applyPoseToBloxdRig,
  applyPoseToGltfRig,
  ArticulatedBloxdRig,
  buildArticulatedBloxdActor,
  buildBuiltinPropMesh,
  BuiltinPropKind,
  createVfxPoolController,
  detectSoftwareWebGL,
  discoverGltfBones,
  DiscoveredGltfBones,
  disposeObjectTree,
  VfxPoolController,
} from '../../lib/voxelAnimatorRig';
import { buildBlackoutPart2ProjectPayload } from '../../lib/blackoutPart2Preset';
import { BuiltinSfxKind, generateBuiltinSfxWavUrl } from '../../lib/proceduralSfx';
import { CharacterCastingPanel } from './CharacterCastingPanel';
import {
  MultiTrackTimelineDock,
  SelectedTimelineItem,
  TimelineAudioClip,
} from './MultiTrackTimelineDock';

export type SkyThemeId = 'daylight' | 'sunset' | 'night' | 'overcast' | 'nether';
type AspectFrameMode = '16:9' | '2.39:1' | '9:16';

interface SkyThemeConfig {
  id: SkyThemeId;
  label: string;
  skyHex: string;
  fogHex: string;
  sunHex: string;
  hemiSkyHex: string;
  hemiGroundHex: string;
  sunIntensity: number;
  ambientIntensity: number;
  fogDensity: number;
  defaultHour: number;
}

const SKY_THEMES: Record<SkyThemeId, SkyThemeConfig> = {
  daylight: {
    id: 'daylight',
    label: 'Crisp Daylight',
    skyHex: '#7fb8e6',
    fogHex: '#a5cceb',
    sunHex: '#fff4dc',
    hemiSkyHex: '#bfe3ff',
    hemiGroundHex: '#334155',
    sunIntensity: 2.35,
    ambientIntensity: 0.72,
    fogDensity: 0.008,
    defaultHour: 13.5,
  },
  sunset: {
    id: 'sunset',
    label: 'Golden Sunset',
    skyHex: '#35223d',
    fogHex: '#d97757',
    sunHex: '#ff9b54',
    hemiSkyHex: '#fdba74',
    hemiGroundHex: '#1e1b2e',
    sunIntensity: 2.1,
    ambientIntensity: 0.55,
    fogDensity: 0.011,
    defaultHour: 17.8,
  },
  night: {
    id: 'night',
    label: 'Moonlit Night',
    skyHex: '#0b1324',
    fogHex: '#0f1b33',
    sunHex: '#93c5fd',
    hemiSkyHex: '#3b82f6',
    hemiGroundHex: '#090d16',
    sunIntensity: 1.05,
    ambientIntensity: 0.38,
    fogDensity: 0.013,
    defaultHour: 22.5,
  },
  overcast: {
    id: 'overcast',
    label: 'Overcast Storm',
    skyHex: '#475569',
    fogHex: '#64748b',
    sunHex: '#e2e8f0',
    hemiSkyHex: '#94a3b8',
    hemiGroundHex: '#1e293b',
    sunIntensity: 1.35,
    ambientIntensity: 0.8,
    fogDensity: 0.016,
    defaultHour: 15.0,
  },
  nether: {
    id: 'nether',
    label: 'Portal Crisis Red',
    skyHex: '#280a0d',
    fogHex: '#450a0a',
    sunHex: '#fb923c',
    hemiSkyHex: '#ef4444',
    hemiGroundHex: '#1c0707',
    sunIntensity: 1.9,
    ambientIntensity: 0.52,
    fogDensity: 0.016,
    defaultHour: 16.0,
  },
};

export interface SceneAssetItem {
  id: string;
  name: string;
  kind: 'bloxd-character' | 'glb-character' | 'glb-prop' | 'builtin-prop';
  propKind?: BuiltinPropKind;
  visible: boolean;
  position: [number, number, number];
  rotationDeg: [number, number, number];
  scale: number;
  attachToActorId?: string | null;
  attachBone?: 'RightHand' | 'LeftHand';
  presetId?: string;
  castSlotId?: string;
  activeTimeRange?: [number, number];
  customTextureName?: string;
  hasEmbeddedClips?: boolean;
  embeddedClipNames?: string[];
  useEmbeddedClip?: boolean;
}

interface RuntimeActorHandle {
  assetId: string;
  rootObject: THREE.Object3D;
  bloxdRig?: ArticulatedBloxdRig;
  gltfBones?: DiscoveredGltfBones;
  mixer?: THREE.AnimationMixer;
  actions?: THREE.AnimationAction[];
  customTexture?: THREE.Texture | null;
}

type LeftRailTab = 'script' | 'cast' | 'moves' | 'vfx' | 'camera' | 'audio' | 'world';
type RightInspectorMode = 'details' | 'scene';
type GizmoMode = 'translate' | 'rotate' | 'scale';

interface TimelineSnapshot {
  actions: ActorActionClip[];
  cameras: CameraCue[];
  vfx: VfxCue[];
  audio: TimelineAudioClip[];
}

interface StudioProjectFileV2 {
  version: 2;
  episodePart: string;
  savedAt: string;
  startOffsetSec?: number;
  sceneSwitchSec?: number;
  secondarySchematicMapName?: string;
  assets: SceneAssetItem[];
  actionScript: string;
  dialogueScript: string;
  timelineActions: ActorActionClip[];
  timelineCameras: CameraCue[];
  timelineVfx: VfxCue[];
  screenOverlays?: ScreenOverlayCue[];
  lightingCues?: LightingCue[];
  schematicMap: ParsedSchematicMap;
  skyTheme: SkyThemeId;
  timeOfDay: number;
  sunIntensity: number;
  ambientIntensity: number;
  fogDensity: number;
  cinemaBars: boolean;
  dofBlurStrength: number;
}

export interface VoxelAnimationStudioProps {
  standalone?: boolean;
  onBackToZayro?: () => void;
  onSwitchToAiAnimator?: () => void;
  onSwitchToTextureGen?: () => void;
  onSwitchTo2dTo3d?: () => void;
  onSwitchToSkinConverter?: () => void;
}

function getSupportedRecordingFormat(): { mimeType: string; ext: 'mp4' | 'webm'; label: string } {
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: '', ext: 'webm', label: 'Unsupported' };
  }
  const candidates: Array<{ mime: string; ext: 'mp4' | 'webm'; label: string }> = [
    { mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4', label: 'MP4 (H.264 + AAC)' },
    { mime: 'video/mp4;codecs=avc1.4d002a,mp4a.40.2', ext: 'mp4', label: 'MP4 (H.264 High)' },
    { mime: 'video/mp4', ext: 'mp4', label: 'MP4 Video' },
    { mime: 'video/webm;codecs=vp9,opus', ext: 'webm', label: 'WebM (VP9 + Opus)' },
    { mime: 'video/webm;codecs=vp8,opus', ext: 'webm', label: 'WebM (VP8 + Opus)' },
    { mime: 'video/webm', ext: 'webm', label: 'WebM Video' },
  ];
  for (const c of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(c.mime)) {
        return { mimeType: c.mime, ext: c.ext, label: c.label };
      }
    } catch {
      // check next
    }
  }
  return { mimeType: 'video/webm', ext: 'webm', label: 'WebM Default' };
}

function drawSubtitleBarOnCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cue: { speaker: string; text: string } | undefined
): void {
  if (!cue || !cue.text.trim()) return;

  const fontSize = Math.max(20, Math.round(height * 0.032));
  const speakerSize = Math.max(15, Math.round(fontSize * 0.72));
  ctx.save();
  ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;

  const maxLineWidth = Math.round(width * 0.78);
  const words = cue.text.trim().split(/\s+/);
  const lines: string[] = [];
  let currentLine = '';
  for (const w of words) {
    const test = currentLine ? `${currentLine} ${w}` : w;
    if (ctx.measureText(test).width > maxLineWidth && currentLine) {
      lines.push(currentLine);
      currentLine = w;
    } else {
      currentLine = test;
    }
  }
  if (currentLine) lines.push(currentLine);

  const lineHeight = Math.round(fontSize * 1.32);
  const padX = Math.round(width * 0.025);
  const padY = Math.round(height * 0.016);
  const textMaxW = lines.reduce((acc, l) => Math.max(acc, ctx.measureText(l).width), 0);
  const boxW = Math.min(width - 48, Math.max(240, textMaxW + padX * 2));
  const speakerHeaderH = cue.speaker ? speakerSize + 8 : 0;
  const boxH = lines.length * lineHeight + speakerHeaderH + padY * 2;
  const boxX = Math.round((width - boxW) / 2);
  const boxY = Math.round(height - boxH - height * 0.075);

  ctx.fillStyle = 'rgba(7, 10, 14, 0.88)';
  ctx.strokeStyle = 'rgba(0, 229, 255, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, 10);
  ctx.fill();
  ctx.stroke();

  let cursorY = boxY + padY;
  if (cue.speaker) {
    ctx.font = `700 ${speakerSize}px "JetBrains Mono", monospace`;
    ctx.fillStyle = '#00e5ff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(cue.speaker.toUpperCase(), width / 2, cursorY);
    cursorY += speakerHeaderH;
  }

  ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (const line of lines) {
    ctx.fillText(line, width / 2, cursorY);
    cursorY += lineHeight;
  }
  ctx.restore();
}

function drawOverlayAndFadeOnCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  overlays: ScreenOverlayCue[],
  timeSec: number
): void {
  const activeTag = overlays.find(
    (o) => o.kind !== 'fade-black' && timeSec >= o.startSec && timeSec <= o.endSec
  );
  if (activeTag && activeTag.text) {
    ctx.save();
    if (activeTag.kind === 'location-tag') {
      const fz = Math.max(14, Math.round(height * 0.022));
      ctx.font = `700 ${fz}px "JetBrains Mono", monospace`;
      const tw = ctx.measureText(activeTag.text).width;
      const bw = Math.min(width - 40, tw + 28);
      const bh = fz + 16;
      const bx = 24;
      const by = Math.round(height * 0.09);
      ctx.fillStyle = 'rgba(7, 12, 18, 0.85)';
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.6)';
      ctx.lineWidth = 2;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);
      ctx.fillStyle = '#00e5ff';
      ctx.textBaseline = 'middle';
      ctx.fillText(activeTag.text, bx + 14, by + bh / 2);
    } else if (activeTag.kind === 'end-card') {
      const fz = Math.max(22, Math.round(height * 0.036));
      ctx.font = `800 ${fz}px "Space Grotesk", sans-serif`;
      ctx.fillStyle = 'rgba(4, 6, 10, 0.72)';
      ctx.fillRect(0, height * 0.36, width, height * 0.22);
      ctx.fillStyle = '#38bdf8';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(activeTag.text, width / 2, height * 0.47);
    }
    ctx.restore();
  }

  const fadeCue = overlays.find(
    (o) => o.kind === 'fade-black' && timeSec >= o.startSec && timeSec <= o.endSec
  );
  if (fadeCue) {
    const p = Math.max(
      0,
      Math.min(1, (timeSec - fadeCue.startSec) / Math.max(0.5, fadeCue.endSec - fadeCue.startSec))
    );
    ctx.save();
    ctx.fillStyle = `rgba(0, 0, 0, ${p.toFixed(3)})`;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
}

const CAPCUT_ACTION_CARDS: Array<{
  label: string;
  cmd: string;
  category: 'combat' | 'motion' | 'cinematic';
  desc: string;
}> = [
  { label: 'Walk Forward', cmd: 'walk forward 4 steps', category: 'motion', desc: 'Steady rhythmic stride' },
  { label: 'Run Sprint', cmd: 'run forward 6 steps', category: 'motion', desc: 'Fast chase sprint' },
  { label: 'Dash Forward', cmd: 'dash forward 4 steps', category: 'combat', desc: 'Burst tactical dash' },
  { label: 'Dodge Left', cmd: 'dodge left', category: 'combat', desc: 'Quick evade strafe left' },
  { label: 'Dodge Right', cmd: 'dodge right', category: 'combat', desc: 'Quick evade strafe right' },
  { label: 'Combo Slash 3', cmd: 'combo slash 3', category: 'combat', desc: '3-hit sword combo arc' },
  { label: 'Swing Sword', cmd: 'swing sword', category: 'combat', desc: 'Single clean melee strike' },
  { label: 'Aim Weapon', cmd: 'aim weapon 1.5s', category: 'combat', desc: 'Aim rifle or sidearm' },
  { label: 'Shoot Projectile', cmd: 'shoot projectile', category: 'combat', desc: 'Fire with muzzle flash' },
  { label: 'Take Hit', cmd: 'take hit', category: 'combat', desc: 'Flinch & recoil impact' },
  { label: 'Knockback', cmd: 'knockback', category: 'combat', desc: 'Heavy blasted stagger back' },
  { label: 'Fall Down', cmd: 'fall down', category: 'combat', desc: 'Collapse onto floor' },
  { label: 'Kneel', cmd: 'kneel 1.5s', category: 'cinematic', desc: 'Tactical knee pose' },
  { label: 'Turn Right 90°', cmd: 'turn right 90', category: 'motion', desc: 'Quarter-turn right' },
  { label: 'Turn Around 180°', cmd: 'turn around 180', category: 'motion', desc: 'Full 180° face turn' },
  { label: 'Slow Motion 0.3x', cmd: 'slow motion 0.3x 2.5s', category: 'cinematic', desc: 'Time-dilation bullet time' },
  { label: 'Hold Pose 2s', cmd: 'hold pose 2s', category: 'cinematic', desc: 'Freeze previous exit pose' },
  { label: 'Cast Portal', cmd: 'cast portal 2.5s', category: 'cinematic', desc: 'Two-hand rift summon' },
  { label: 'Look at Camera', cmd: 'look at camera', category: 'cinematic', desc: 'Head turns to lens' },
];

const VFX_CARDS: Array<{ kind: VfxKind; title: string; desc: string; color: string }> = [
  { kind: 'portal-vortex', title: 'Portal Vortex', desc: 'Spinning dimensional rift ring', color: 'border-fuchsia-500/45 text-fuchsia-200' },
  { kind: 'blue-energy', title: 'Blue Energy Beam', desc: 'Drop-pod cyan beam & shockwave', color: 'border-sky-500/45 text-sky-200' },
  { kind: 'sword-trail', title: 'Sword Slash Trail', desc: 'Arc energy beam flare', color: 'border-cyan-500/45 text-cyan-200' },
  { kind: 'muzzle-flash', title: 'Muzzle Flash', desc: 'Weapon barrel blast spark', color: 'border-amber-500/45 text-amber-200' },
  { kind: 'hit-sparks', title: 'Hit Sparks Burst', desc: 'Metallic impact scatter', color: 'border-orange-500/45 text-orange-200' },
  { kind: 'smoke-explosion', title: 'Smoke & Explosion', desc: 'Expanding blast smoke plume', color: 'border-rose-500/45 text-rose-200' },
];

const EMPTY_STAGE_MAP: ParsedSchematicMap = {
  name: 'Empty Stage',
  width: 24,
  height: 16,
  length: 24,
  blocks: [],
  blockTypes: [],
  sourceFormat: 'preset',
};

const INITIAL_STORY_ASSETS: SceneAssetItem[] = [];

export const VoxelAnimationStudio: React.FC<VoxelAnimationStudioProps> = ({
  standalone = false,
  onBackToZayro,
  onSwitchToAiAnimator,
  onSwitchToTextureGen,
  onSwitchTo2dTo3d,
  onSwitchToSkinConverter,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const orbitRef = useRef<OrbitControls | null>(null);
  const transformRef = useRef<TransformControls | null>(null);
  const mapGroupRef = useRef<THREE.Group | null>(null);
  const groundMeshRef = useRef<THREE.Mesh | null>(null);
  const sunLightRef = useRef<THREE.DirectionalLight | null>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight | null>(null);
  const vfxCtrlRef = useRef<VfxPoolController | null>(null);

  const actorHandlesRef = useRef<Map<string, RuntimeActorHandle>>(new Map());
  const textureLoaderRef = useRef<THREE.TextureLoader | null>(null);
  const gltfLoaderRef = useRef<GLTFLoader | null>(null);

  // Studio Project / Part state (starts completely blank for user uploads)
  const [episodePart, setEpisodePart] = useState<string>('Untitled Project');
  const [aspectFrame, setAspectFrame] = useState<AspectFrameMode>('16:9');
  const [assets, setAssets] = useState<SceneAssetItem[]>(INITIAL_STORY_ASSETS);
  const [selectedAssetId, setSelectedAssetId] = useState<string>('');
  const [targetMoveActor, setTargetMoveActor] = useState<string>('');
  const [uploadedGlbByActor, setUploadedGlbByActor] = useState<Record<string, string>>({});
  const [gizmoMode, setGizmoMode] = useState<GizmoMode>('translate');
  const [gizmoEnabled, setGizmoEnabled] = useState<boolean>(true);

  // Map & Texture Pack (empty stage until user uploads a map/background)
  const [schematicMap, setSchematicMap] = useState<ParsedSchematicMap>(() => EMPTY_STAGE_MAP);
  const primaryMapRef = useRef<ParsedSchematicMap>(schematicMap);
  const activeStageZoneRef = useRef<'primary' | 'secondary'>('primary');
  const [sceneSwitchSec, setSceneSwitchSec] = useState<number | null>(null);
  const [secondaryMapName, setSecondaryMapName] = useState<string | null>(null);
  const [packTextures, setPackTextures] = useState<Record<string, string>>({});
  const [packLabel, setPackLabel] = useState<string>('No Pack Loaded');
  const [customGroundPngUrl, setCustomGroundPngUrl] = useState<string | null>(null);

  // Script & Multi-Track NLE Timeline (starts completely empty)
  const [actionScript, setActionScript] = useState<string>('');
  const [dialogueScript, setDialogueScript] = useState<string>('');
  const [showSubtitles, setShowSubtitles] = useState<boolean>(true);
  const [savingToAdmin, setSavingToAdmin] = useState<boolean>(false);
  const [loadedProjectId, setLoadedProjectId] = useState<string | null>(null);

  const [timelineActions, setTimelineActions] = useState<ActorActionClip[]>([]);
  const [timelineCameras, setTimelineCameras] = useState<CameraCue[]>([]);
  const [timelineVfx, setTimelineVfx] = useState<VfxCue[]>([]);
  const [screenOverlays, setScreenOverlays] = useState<ScreenOverlayCue[]>([]);
  const [lightingCues, setLightingCues] = useState<LightingCue[]>([]);
  const [audioTracks, setAudioTracks] = useState<TimelineAudioClip[]>([]);
  const [undoStack, setUndoStack] = useState<TimelineSnapshot[]>([]);
  const [selectedTimelineItem, setSelectedTimelineItem] = useState<SelectedTimelineItem>(null);
  const audioElementsRef = useRef<Map<string, HTMLAudioElement>>(new Map());

  const parsedDialogues = useMemo(() => parseDialogueScript(dialogueScript), [dialogueScript]);

  // Camera & Lighting
  const [cameraPreset, setCameraPreset] = useState<CameraPresetMode>('free');
  const [cameraTargetId, setCameraTargetId] = useState<string>('');
  const [cameraShake, setCameraShake] = useState<number>(0);
  const [dofBlurStrength, setDofBlurStrength] = useState<number>(0.35);
  const [cinemaBars, setCinemaBars] = useState<boolean>(true);

  const [skyTheme, setSkyTheme] = useState<SkyThemeId>('daylight');
  const [timeOfDay, setTimeOfDay] = useState<number>(14.0);
  const [sunIntensity, setSunIntensity] = useState<number>(1.85);
  const [ambientIntensity, setAmbientIntensity] = useState<number>(0.65);
  const [fogDensity, setFogDensity] = useState<number>(0.008);
  const [shadowsEnabled, setShadowsEnabled] = useState<boolean>(true);

  // Playback & Export
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isLooping, setIsLooping] = useState<boolean>(true);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [customMaxDuration, setCustomMaxDuration] = useState<number | null>(null);

  // CapCut Panels (default to Cast/Upload so users can immediately upload characters & backgrounds)
  const [leftTab, setLeftTab] = useState<LeftRailTab>('cast');
  const [rightMode, setRightMode] = useState<RightInspectorMode>('details');
  const [expandPlayer, setExpandPlayer] = useState<boolean>(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [loadingAsset, setLoadingAsset] = useState<boolean>(false);

  const [exportRes, setExportRes] = useState<'720p' | '1080p'>('1080p');
  const [exportFps, setExportFps] = useState<30 | 60>(60);
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordElapsedSec, setRecordElapsedSec] = useState<number>(0);
  const [exportedVideoUrl, setExportedVideoUrl] = useState<string | null>(null);
  const [exportedFileName, setExportedFileName] = useState<string>('animation-export.mp4');
  const [exportStreamMode, setExportStreamMode] = useState<'disk' | 'memory'>('memory');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<BlobPart[]>([]);
  const diskWritableRef = useRef<FileSystemWritableFileStream | null>(null);
  const exportCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const recordIntervalRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioDestRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const audioSourceMapRef = useRef<Map<string, MediaElementAudioSourceNode>>(new Map());

  // Automatically switch Right Inspector to Clip Details whenever a timeline clip is clicked
  const handleSelectTimelineItem = useCallback((item: SelectedTimelineItem) => {
    setSelectedTimelineItem(item);
    if (item) setRightMode('details');
  }, []);

  const totalDurationSec = useMemo(() => {
    if (customMaxDuration !== null) {
      return Math.min(MAX_ANIMATION_DURATION_SEC, Math.max(2, customMaxDuration));
    }
    let maxEnd = 8;
    timelineActions.forEach((a) => (maxEnd = Math.max(maxEnd, a.endSec)));
    timelineCameras.forEach((c) => (maxEnd = Math.max(maxEnd, c.endSec)));
    timelineVfx.forEach((v) => (maxEnd = Math.max(maxEnd, v.endSec)));
    screenOverlays.forEach((o) => (maxEnd = Math.max(maxEnd, o.endSec)));
    parsedDialogues.forEach((d) => (maxEnd = Math.max(maxEnd, d.endSec)));
    audioTracks.forEach((a) => (maxEnd = Math.max(maxEnd, a.startSec + a.durationSec)));
    return Math.min(MAX_ANIMATION_DURATION_SEC, Math.ceil(maxEnd * 10) / 10);
  }, [
    customMaxDuration,
    timelineActions,
    timelineCameras,
    timelineVfx,
    screenOverlays,
    parsedDialogues,
    audioTracks,
  ]);

  const activeDialogueCue = useMemo(
    () =>
      showSubtitles
        ? parsedDialogues.find((d) => currentTime >= d.startSec && currentTime <= d.endSec)
        : undefined,
    [parsedDialogues, currentTime, showSubtitles]
  );

  const activeScreenOverlay = useMemo(
    () =>
      screenOverlays.find(
        (o) => o.kind !== 'fade-black' && currentTime >= o.startSec && currentTime <= o.endSec
      ),
    [screenOverlays, currentTime]
  );

  const activeFadeOpacity = useMemo(() => {
    const fade = screenOverlays.find(
      (o) => o.kind === 'fade-black' && currentTime >= o.startSec && currentTime <= o.endSec
    );
    if (!fade) return 0;
    return Math.max(
      0,
      Math.min(1, (currentTime - fade.startSec) / Math.max(0.5, fade.endSec - fade.startSec))
    );
  }, [screenOverlays, currentTime]);

  const activeLightingCue = useMemo(
    () => lightingCues.find((l) => currentTime >= l.startSec && currentTime <= l.endSec),
    [lightingCues, currentTime]
  );

  const activeCameraCue = useMemo(
    () => timelineCameras.find((c) => currentTime >= c.startSec && currentTime <= c.endSec),
    [timelineCameras, currentTime]
  );

  const effectiveDof = Math.max(
    cameraPreset === 'depth-of-field' ? dofBlurStrength : 0,
    activeCameraCue?.preset === 'depth-of-field'
      ? Math.max(dofBlurStrength, activeCameraCue.dofAmount || 0.75)
      : activeCameraCue?.dofAmount || 0
  );

  const pushUndo = useCallback(() => {
    setUndoStack((prev) => [
      ...prev.slice(-24),
      {
        actions: timelineActions.map((c) => ({ ...c })),
        cameras: timelineCameras.map((c) => ({ ...c })),
        vfx: timelineVfx.map((v) => ({ ...v })),
        audio: audioTracks.map((a) => ({ ...a })),
      },
    ]);
  }, [timelineActions, timelineCameras, timelineVfx, audioTracks]);

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setTimelineActions(last.actions);
      setTimelineCameras(last.cameras);
      setTimelineVfx(last.vfx);
      setAudioTracks(last.audio);
      return prev.slice(0, -1);
    });
  }, []);

  const applyScriptToTimeline = useCallback(
    (scriptText: string) => {
      pushUndo();
      const parsed = parseAnimationScript(scriptText, dialogueScript, targetMoveActor || 'BlackTracer');
      setTimelineActions(parsed.actions);
      setTimelineCameras(parsed.cameraCues);
      setTimelineVfx(parsed.vfxCues);
      setScreenOverlays(parsed.screenOverlays);
      setLightingCues(parsed.lightingCues);
      setStatusNotice(
        `Synced script: ${parsed.actions.length} actions · ${parsed.cameraCues.length} camera keys · ${parsed.vfxCues.length} VFX`
      );
    },
    [dialogueScript, pushUndo, targetMoveActor]
  );

  // Drop an action clip directly onto any actor's timeline lane at Playhead!
  const handleDropActionAtPlayhead = useCallback(
    (actorName: string, cmd: string) => {
      const parsed = parseAnimationScript(`@${actorName}: ${cmd}`, '', actorName);
      const template = parsed.actions[0];
      if (!template) return;
      pushUndo();
      const startSec = Number(currentTime.toFixed(2));
      const newClip: ActorActionClip = {
        ...template,
        id: `act-${Date.now()}-${Math.floor(Math.random() * 999)}`,
        actorName,
        startSec,
        endSec: Number((startSec + template.durationSec).toFixed(2)),
      };
      setTimelineActions((prev) => [...prev, newClip]);
      setSelectedTimelineItem({ trackType: 'action', id: newClip.id });
      setRightMode('details');
      setStatusNotice(`Inserted "${template.kind}" for @${actorName} at ${formatTimecode(startSec)}`);
    },
    [currentTime, pushUndo]
  );

  const handleDropVfxAtPlayhead = useCallback(
    (kind: VfxKind) => {
      pushUndo();
      const startSec = Number(currentTime.toFixed(2));
      const dur = kind === 'portal-vortex' ? 4.0 : kind === 'smoke-explosion' ? 1.6 : 0.9;
      const newVfx: VfxCue = {
        id: `vfx-${Date.now()}-${Math.floor(Math.random() * 999)}`,
        kind,
        label: kind.replace('-', ' '),
        startSec,
        endSec: Number((startSec + dur).toFixed(2)),
        durationSec: dur,
        actorName: targetMoveActor,
        position: [0, 1.2, kind === 'portal-vortex' ? -5 : 0],
        color: kind === 'portal-vortex' ? '#a855f7' : kind === 'sword-trail' ? '#00e5ff' : '#f97316',
        intensity: 1,
      };
      setTimelineVfx((prev) => [...prev, newVfx]);
      setSelectedTimelineItem({ trackType: 'vfx', id: newVfx.id });
      setRightMode('details');
      setStatusNotice(`Added "${kind}" VFX at ${formatTimecode(startSec)}`);
    },
    [currentTime, pushUndo, targetMoveActor]
  );

  const handleDropCameraCueAtPlayhead = useCallback(
    (preset: CameraPresetMode) => {
      pushUndo();
      const startSec = Number(currentTime.toFixed(2));
      const newCam: CameraCue = {
        id: `cam-${Date.now()}-${Math.floor(Math.random() * 999)}`,
        startSec,
        endSec: Number((startSec + 2.5).toFixed(2)),
        durationSec: 2.5,
        preset,
        shakeIntensity: preset === 'pan' ? 0 : 0.25,
        dofAmount: preset === 'depth-of-field' ? 0.8 : 0,
        panX: 2.4,
        panY: 0.4,
        zoomDistance: 4.5,
      };
      setTimelineCameras((prev) => [...prev, newCam]);
      setSelectedTimelineItem({ trackType: 'camera', id: newCam.id });
      setRightMode('details');
      setStatusNotice(`Added Camera key "${preset}" at ${formatTimecode(startSec)}`);
    },
    [currentTime, pushUndo]
  );

  const playStateRef = useRef({
    isPlaying: false,
    isLooping: true,
    playbackSpeed: 1,
    currentTime: 0,
    totalDurationSec: 12,
    assets,
    actions: timelineActions,
    dialogues: parsedDialogues,
    cameraCues: timelineCameras,
    vfxCues: timelineVfx,
    screenOverlays,
    cameraPreset,
    cameraTargetId,
    cameraShake,
    dofBlurStrength,
    cinemaBars,
    showSubtitles,
    isRecording: false,
  });

  useEffect(() => {
    playStateRef.current.isPlaying = isPlaying;
    playStateRef.current.isLooping = isLooping;
    playStateRef.current.playbackSpeed = playbackSpeed;
    playStateRef.current.totalDurationSec = totalDurationSec;
    playStateRef.current.assets = assets;
    playStateRef.current.actions = timelineActions;
    playStateRef.current.dialogues = parsedDialogues;
    playStateRef.current.cameraCues = timelineCameras;
    playStateRef.current.vfxCues = timelineVfx;
    playStateRef.current.screenOverlays = screenOverlays;
    playStateRef.current.cameraPreset = cameraPreset;
    playStateRef.current.cameraTargetId = cameraTargetId;
    playStateRef.current.cameraShake = cameraShake;
    playStateRef.current.dofBlurStrength = dofBlurStrength;
    playStateRef.current.cinemaBars = cinemaBars;
    playStateRef.current.showSubtitles = showSubtitles;
    playStateRef.current.isRecording = isRecording;
  }, [
    isPlaying,
    isLooping,
    playbackSpeed,
    totalDurationSec,
    assets,
    timelineActions,
    parsedDialogues,
    timelineCameras,
    timelineVfx,
    screenOverlays,
    cameraPreset,
    cameraTargetId,
    cameraShake,
    dofBlurStrength,
    cinemaBars,
    showSubtitles,
    isRecording,
  ]);

  const setTimeImmediate = useCallback(
    (nextTime: number) => {
      const clamped = Math.max(0, Math.min(playStateRef.current.totalDurationSec, nextTime));
      playStateRef.current.currentTime = clamped;
      setCurrentTime(clamped);

      audioElementsRef.current.forEach((audio, id) => {
        const meta = audioTracks.find((t) => t.id === id);
        if (!meta) return;
        const offset = clamped - meta.startSec;
        if (offset >= 0 && offset <= meta.durationSec) {
          if (Math.abs(audio.currentTime - offset) > 0.25) {
            try {
              audio.currentTime = offset;
            } catch {
              // ignore seek before ready
            }
          }
        } else if (!audio.paused) {
          audio.pause();
        }
      });
    },
    [audioTracks]
  );

  const updateAssetTransformState = useCallback(
    (id: string, pos: [number, number, number], rotDeg: [number, number, number], scl: number) => {
      setAssets((prev) =>
        prev.map((a) => (a.id === id ? { ...a, position: pos, rotationDeg: rotDeg, scale: scl } : a))
      );
    },
    []
  );

  // Initialize Three.js WebGL Stage
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareProbe = (() => {
      try {
        const c = document.createElement('canvas');
        const gl = c.getContext('webgl2') || c.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return false;
      }
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareProbe,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });

    const softwareGl = isSoftwareProbe || detectSoftwareWebGL(renderer.getContext());
    renderer.setPixelRatio(softwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(container.clientWidth || 960, container.clientHeight || 540);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !softwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#280a0d');
    scene.fog = new THREE.FogExp2('#450a0a', 0.012);
    sceneRef.current = scene;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      46,
      (container.clientWidth || 960) / (container.clientHeight || 540),
      0.1,
      400
    );
    camera.position.set(7.5, 4.6, 10.2);
    cameraRef.current = camera;

    const orbit = new OrbitControls(camera, renderer.domElement);
    orbit.enableDamping = true;
    orbit.dampingFactor = 0.07;
    orbit.target.set(0, 1.4, -1.5);
    orbit.maxPolarAngle = Math.PI * 0.495;
    orbitRef.current = orbit;

    const transform = new TransformControls(camera, renderer.domElement);
    transform.setSize(0.75);
    transform.addEventListener('dragging-changed', (event) => {
      orbit.enabled = !event.value;
    });
    transform.addEventListener('objectChange', () => {
      const obj = transform.object;
      if (!obj) return;
      const assetId = obj.userData?.assetId as string | undefined;
      if (!assetId) return;
      const p: [number, number, number] = [
        Number(obj.position.x.toFixed(2)),
        Number(obj.position.y.toFixed(2)),
        Number(obj.position.z.toFixed(2)),
      ];
      const r: [number, number, number] = [
        Number(THREE.MathUtils.radToDeg(obj.rotation.x).toFixed(1)),
        Number(THREE.MathUtils.radToDeg(obj.rotation.y).toFixed(1)),
        Number(THREE.MathUtils.radToDeg(obj.rotation.z).toFixed(1)),
      ];
      const s = Number(obj.scale.x.toFixed(2));
      updateAssetTransformState(assetId, p, r, s);
    });
    scene.add(transform.getHelper());
    transformRef.current = transform;

    const hemi = new THREE.HemisphereLight('#ef4444', '#1c0707', 0.55);
    scene.add(hemi);
    hemiLightRef.current = hemi;

    const sun = new THREE.DirectionalLight('#fb923c', 1.95);
    sun.position.set(16, 28, 14);
    sun.castShadow = !softwareGl;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 90;
    const sc = 24;
    sun.shadow.camera.left = -sc;
    sun.shadow.camera.right = sc;
    sun.shadow.camera.top = sc;
    sun.shadow.camera.bottom = -sc;
    sun.shadow.bias = -0.0005;
    scene.add(sun);
    sunLightRef.current = sun;

    const fill = new THREE.DirectionalLight('#38bdf8', 0.5);
    fill.position.set(-14, 9, 14);
    scene.add(fill);

    const groundGeo = new THREE.PlaneGeometry(180, 180);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x161b26,
      roughness: 0.9,
      metalness: 0.05,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.01;
    ground.receiveShadow = true;
    scene.add(ground);
    groundMeshRef.current = ground;

    const grid = new THREE.GridHelper(60, 60, 0x334155, 0x1e293b);
    grid.position.y = 0.005;
    scene.add(grid);

    const mapGroup = new THREE.Group();
    scene.add(mapGroup);
    mapGroupRef.current = mapGroup;

    const vfxCtrl = createVfxPoolController();
    scene.add(vfxCtrl.root);
    vfxCtrlRef.current = vfxCtrl;

    textureLoaderRef.current = new THREE.TextureLoader();
    gltfLoaderRef.current = new GLTFLoader();

    // Stage starts completely empty — users upload their own characters, props, and maps/backgrounds.

    const resizeObserver = new ResizeObserver(() => {
      if (!container || !rendererRef.current || !cameraRef.current) return;
      const w = Math.max(240, container.clientWidth);
      const h = Math.max(180, container.clientHeight);
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h);
    });
    resizeObserver.observe(container);

    const scratchCamTarget = new THREE.Vector3();
    const scratchDesiredCam = new THREE.Vector3();
    const scratchBasePos = new THREE.Vector3();
    const scratchCamWorld = new THREE.Vector3();
    const scratchActorPos = new THREE.Vector3();

    let rafId = 0;
    let lastMs = performance.now();
    let lastUiSyncMs = 0;
    let idleCooldown = 0;
    let lastIdleSig = '';
    let forceRenderFrames = 12;

    orbit.addEventListener('change', () => {
      forceRenderFrames = Math.max(forceRenderFrames, 18);
    });
    transform.addEventListener('objectChange', () => {
      forceRenderFrames = Math.max(forceRenderFrames, 8);
    });

    const tick = (nowMs: number) => {
      rafId = requestAnimationFrame(tick);
      const rawDt = Math.min(0.1, Math.max(0.001, (nowMs - lastMs) / 1000));
      lastMs = nowMs;

      const st = playStateRef.current;

      if (st.isPlaying) {
        const activeSloMo = st.actions.find(
          (a) => a.kind === 'slow-motion' && st.currentTime >= a.startSec && st.currentTime <= a.endSec
        );
        const effSpeed = st.playbackSpeed * (activeSloMo?.timeScale ?? 1);
        let nextT = st.currentTime + rawDt * effSpeed;
        let ended = false;
        if (nextT >= st.totalDurationSec) {
          if (st.isLooping && !st.isRecording) {
            nextT = 0;
          } else {
            nextT = st.totalDurationSec;
            st.isPlaying = false;
            ended = true;
            setIsPlaying(false);
          }
        }
        st.currentTime = nextT;
        // Throttle React timeline re-renders to ~15fps while 3D WebGL stage stays at 60fps
        if (ended || nowMs - lastUiSyncMs >= 66) {
          lastUiSyncMs = nowMs;
          setCurrentTime(nextT);
        }
      } else {
        // When paused, skip heavy scene updates & WebGL draws if nothing changed
        const idleSig = `${st.currentTime.toFixed(3)}|${st.assets.length}|${st.actions.length}|${st.vfxCues.length}|${st.cameraCues.length}|${st.cameraPreset}|${st.cameraShake}|${actorHandlesRef.current.size}|${container.clientWidth}x${container.clientHeight}`;
        if (idleSig !== lastIdleSig) {
          lastIdleSig = idleSig;
          forceRenderFrames = Math.max(forceRenderFrames, 8);
        }
        const activeIdle =
          st.isRecording ||
          transform.dragging ||
          st.cameraPreset !== 'free' ||
          st.cameraShake > 0.005 ||
          forceRenderFrames > 0;
        if (!activeIdle) {
          idleCooldown += 1;
          if (idleCooldown % 15 !== 0) return;
        } else {
          idleCooldown = 0;
          if (forceRenderFrames > 0) forceRenderFrames -= 1;
        }
      }

      const t = st.currentTime;
      camera.getWorldPosition(scratchCamWorld);

      actorHandlesRef.current.forEach((handle, assetId) => {
        const asset = st.assets.find((a) => a.id === assetId);
        if (!asset) return;
        const inTimeRange =
          !asset.activeTimeRange ||
          (t >= asset.activeTimeRange[0] && t <= asset.activeTimeRange[1]);
        handle.rootObject.visible = asset.visible && inTimeRange;
        if (!handle.rootObject.visible) return;

        if (asset.attachToActorId) {
          const host = actorHandlesRef.current.get(asset.attachToActorId);
          const boneSide = asset.attachBone === 'LeftHand' ? 'left' : 'right';
          const mountNode =
            boneSide === 'left'
              ? host?.bloxdRig?.leftHandMount || host?.gltfBones?.leftHand || host?.gltfBones?.leftArm
              : host?.bloxdRig?.rightHandMount || host?.gltfBones?.rightHand || host?.gltfBones?.rightArm;

          if (mountNode) {
            if (handle.rootObject.parent !== mountNode) {
              mountNode.add(handle.rootObject);
            }
            handle.rootObject.position.set(asset.position[0], asset.position[1], asset.position[2]);
            handle.rootObject.rotation.set(
              THREE.MathUtils.degToRad(asset.rotationDeg[0]),
              THREE.MathUtils.degToRad(asset.rotationDeg[1]),
              THREE.MathUtils.degToRad(asset.rotationDeg[2])
            );
            handle.rootObject.scale.setScalar(asset.scale);
            return;
          }
        } else if (handle.rootObject.parent !== scene) {
          scene.add(handle.rootObject);
        }

        const isActor = asset.kind === 'bloxd-character' || asset.kind === 'glb-character';
        const baseYaw = THREE.MathUtils.degToRad(asset.rotationDeg[1]);
        scratchBasePos.set(asset.position[0], asset.position[1], asset.position[2]);

        if (handle.mixer && asset.useEmbeddedClip && handle.actions?.length) {
          handle.mixer.setTime(t);
        }

        if (isActor) {
          const pose = evaluateActorPoseAtTime(asset.name, st.actions, t, baseYaw);
          if (handle.bloxdRig) {
            applyPoseToBloxdRig(
              handle.bloxdRig,
              pose,
              scratchBasePos,
              baseYaw,
              scratchCamWorld,
              st.isPlaying ? 0.38 : 0.72
            );
          } else if (handle.gltfBones && !asset.useEmbeddedClip) {
            applyPoseToGltfRig(
              handle.rootObject,
              handle.gltfBones,
              pose,
              scratchBasePos,
              baseYaw,
              scratchCamWorld,
              st.isPlaying ? 0.35 : 0.68
            );
          } else {
            handle.rootObject.position.set(
              scratchBasePos.x + pose.offsetX,
              scratchBasePos.y + pose.offsetY,
              scratchBasePos.z + pose.offsetZ
            );
            handle.rootObject.rotation.y = baseYaw + pose.yawOffsetRad;
          }
        } else if (!transform.dragging) {
          handle.rootObject.position.copy(scratchBasePos);
          handle.rootObject.rotation.set(
            THREE.MathUtils.degToRad(asset.rotationDeg[0]),
            baseYaw,
            THREE.MathUtils.degToRad(asset.rotationDeg[2])
          );
        }
        handle.rootObject.scale.setScalar(asset.scale);
      });

      vfxCtrlRef.current?.update(t, st.vfxCues, st.actions, (actorName) => {
        const assetMatch = st.assets.find(
          (a) => a.name.toLowerCase() === actorName.toLowerCase()
        );
        const h = assetMatch ? actorHandlesRef.current.get(assetMatch.id) : undefined;
        if (!h) return null;
        h.rootObject.getWorldPosition(scratchActorPos);
        return { pos: scratchActorPos, yaw: h.rootObject.rotation.y };
      });

      const camCue = st.cameraCues.find((c) => t >= c.startSec && t <= c.endSec);
      const effPreset = camCue ? camCue.preset : st.cameraPreset;
      const effShake = Math.max(st.cameraShake, camCue?.shakeIntensity || 0);
      const desiredFov = effPreset === 'depth-of-field' ? 32 : 46;
      if (Math.abs(camera.fov - desiredFov) > 0.05) {
        camera.fov = THREE.MathUtils.lerp(camera.fov, desiredFov, 0.08);
        camera.updateProjectionMatrix();
      }

      if (effPreset !== 'free' && !transform.dragging) {
        const configuredTarget = actorHandlesRef.current.get(st.cameraTargetId);
        let targetHandle = configuredTarget?.rootObject.visible ? configuredTarget : undefined;
        if (!targetHandle) {
          const activeAction = st.actions.find(
            (a) => t >= a.startSec && t <= a.endSec
          );
          if (activeAction) {
            const matchedAsset = st.assets.find(
              (a) => a.name.toLowerCase() === activeAction.actorName.toLowerCase()
            );
            const h = matchedAsset ? actorHandlesRef.current.get(matchedAsset.id) : undefined;
            if (h?.rootObject.visible) targetHandle = h;
          }
        }
        if (!targetHandle) {
          for (const h of actorHandlesRef.current.values()) {
            if (h.rootObject.visible && h.bloxdRig) {
              targetHandle = h;
              break;
            }
          }
        }
        if (!targetHandle) targetHandle = actorHandlesRef.current.values().next().value;
        const tx = targetHandle ? targetHandle.rootObject.position.x : 0;
        const ty = targetHandle ? targetHandle.rootObject.position.y + 1.25 : 1.4;
        const tz = targetHandle ? targetHandle.rootObject.position.z : 0;
        const tYaw = targetHandle ? targetHandle.rootObject.rotation.y : 0;

        scratchCamTarget.set(tx, ty, tz);

        if (effPreset === 'pan') {
          const p = camCue
            ? (t - camCue.startSec) / Math.max(0.1, camCue.durationSec)
            : (t % 6) / 6;
          scratchDesiredCam.set(tx + THREE.MathUtils.lerp(-4.5, 4.5, p), ty + 1.6, tz + 8.5);
        } else if (effPreset === 'cinematic-zoom' || effPreset === 'depth-of-field') {
          const p = camCue
            ? (t - camCue.startSec) / Math.max(0.1, camCue.durationSec)
            : Math.min(1, t / Math.max(1, st.totalDurationSec));
          const dist = THREE.MathUtils.lerp(10.5, 4.2, p);
          scratchDesiredCam.set(tx + Math.sin(p * 0.5) * 2.2, ty + 0.9, tz + dist);
        } else if (effPreset === 'follow-character') {
          scratchDesiredCam.set(tx - Math.sin(tYaw) * 5.6, ty + 2.0, tz - Math.cos(tYaw) * 5.6);
        } else if (effPreset === 'over-shoulder') {
          scratchDesiredCam.set(
            tx - Math.sin(tYaw) * 2.4 + Math.cos(tYaw) * 0.75,
            ty + 0.55,
            tz - Math.cos(tYaw) * 2.4 - Math.sin(tYaw) * 0.75
          );
        } else if (effPreset === 'low-hero') {
          scratchDesiredCam.set(tx + 2.6, Math.max(0.45, ty - 0.8), tz + 3.6);
        } else if (effPreset === 'orbit-turntable') {
          const ang = t * 0.55;
          scratchDesiredCam.set(tx + Math.sin(ang) * 7.8, ty + 2.4, tz + Math.cos(ang) * 7.8);
        } else if (effPreset === 'top-down') {
          scratchDesiredCam.set(tx, ty + 17, tz + 0.01);
        }

        camera.position.lerp(scratchDesiredCam, 0.09);
        orbit.target.lerp(scratchCamTarget, 0.11);
      }

      orbit.update();

      if (effShake > 0.005) {
        const amp = effShake * 0.16;
        camera.position.x += Math.sin(nowMs * 0.037) * amp;
        camera.position.y += Math.cos(nowMs * 0.049) * amp * 0.7;
      }

      renderer.render(scene, camera);

      if (st.isRecording && exportCanvasRef.current) {
        const eCanvas = exportCanvasRef.current;
        const eCtx = eCanvas.getContext('2d');
        if (eCtx) {
          eCtx.clearRect(0, 0, eCanvas.width, eCanvas.height);
          eCtx.drawImage(renderer.domElement, 0, 0, eCanvas.width, eCanvas.height);

          if (st.cinemaBars) {
            const barH = Math.round(eCanvas.height * 0.065);
            eCtx.fillStyle = '#030507';
            eCtx.fillRect(0, 0, eCanvas.width, barH);
            eCtx.fillRect(0, eCanvas.height - barH, eCanvas.width, barH);
          }

          if (st.showSubtitles) {
            const cue = st.dialogues.find((d) => t >= d.startSec && t <= d.endSec);
            drawSubtitleBarOnCanvas(eCtx, eCanvas.width, eCanvas.height, cue);
          }

          drawOverlayAndFadeOnCanvas(
            eCtx,
            eCanvas.width,
            eCanvas.height,
            st.screenOverlays,
            t
          );
        }
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      transform.dispose();
      orbit.dispose();

      actorHandlesRef.current.forEach((h) => {
        disposeObjectTree(h.rootObject);
        h.customTexture?.dispose();
      });
      actorHandlesRef.current.clear();

      vfxCtrlRef.current?.dispose();
      if (mapGroupRef.current) disposeObjectTree(mapGroupRef.current);
      if (groundMeshRef.current) disposeObjectTree(groundMeshRef.current);

      envTarget.dispose();
      renderer.dispose();
    };
  }, [updateAssetTransformState]);

  useEffect(() => {
    const transform = transformRef.current;
    if (!transform) return;
    transform.setMode(gizmoMode);
    if (!gizmoEnabled) {
      transform.detach();
      return;
    }
    const handle = actorHandlesRef.current.get(selectedAssetId);
    if (handle?.rootObject) {
      transform.attach(handle.rootObject);
    } else {
      transform.detach();
    }
  }, [selectedAssetId, gizmoMode, gizmoEnabled, assets]);

  useEffect(() => {
    const scene = sceneRef.current;
    const sun = sunLightRef.current;
    const hemi = hemiLightRef.current;
    if (!scene || !sun || !hemi) return;

    const theme = SKY_THEMES[skyTheme];
    let bgHex = theme.skyHex;
    let fogHex = theme.fogHex;
    let sunHex = theme.sunHex;
    let hemiSkyHex = theme.hemiSkyHex;
    let effSunInt = sunIntensity;
    let effAmbInt = ambientIntensity;

    if (activeLightingCue) {
      if (activeLightingCue.preset === 'bunker-blue') {
        bgHex = '#071326';
        fogHex = '#0b1e3d';
        sunHex = '#60a5fa';
        hemiSkyHex = '#38bdf8';
        effSunInt = Math.max(1.2, sunIntensity);
      } else if (activeLightingCue.preset === 'cyan-alert') {
        bgHex = '#061a2e';
        fogHex = '#083344';
        sunHex = '#22d3ee';
        hemiSkyHex = '#00e5ff';
        effSunInt = 1.65;
        effAmbInt = 0.65;
      } else if (activeLightingCue.preset === 'city-storm') {
        bgHex = '#090d16';
        fogHex = '#111827';
        sunHex = '#93c5fd';
        hemiSkyHex = '#3b82f6';
        effSunInt = 1.15;
      } else if (activeLightingCue.preset === 'fire-clash') {
        bgHex = '#1f0b10';
        fogHex = '#3b0d14';
        sunHex = '#fb923c';
        hemiSkyHex = '#f97316';
        effSunInt = 1.85;
      }
    }

    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(fogHex, fogDensity);
    sun.color = new THREE.Color(sunHex);
    sun.intensity = effSunInt;
    sun.castShadow = shadowsEnabled;
    hemi.color = new THREE.Color(hemiSkyHex);
    hemi.groundColor = new THREE.Color(theme.hemiGroundHex);
    hemi.intensity = effAmbInt;

    const sunAngle = ((timeOfDay - 6) / 12) * Math.PI;
    const elev = Math.max(0.18, Math.sin(sunAngle)) * 34;
    const horiz = Math.cos(sunAngle) * 28;
    sun.position.set(horiz, elev, 16);
  }, [skyTheme, timeOfDay, sunIntensity, ambientIntensity, fogDensity, shadowsEnabled, activeLightingCue]);

  // Automatic multi-scene map switch (e.g. Lalmonirhat_Bunker <-> City_Battlefield at 08:10 / 490s)
  useEffect(() => {
    if (sceneSwitchSec === null || secondaryMapName !== 'City_Battlefield') return;
    const targetZone = currentTime >= sceneSwitchSec ? 'secondary' : 'primary';
    if (activeStageZoneRef.current === targetZone) return;
    activeStageZoneRef.current = targetZone;
    if (targetZone === 'secondary') {
      setSchematicMap(buildCityBattlefieldMap());
    } else {
      setSchematicMap(primaryMapRef.current);
    }
  }, [currentTime, sceneSwitchSec, secondaryMapName]);

  useEffect(() => {
    const ground = groundMeshRef.current;
    const loader = textureLoaderRef.current;
    if (!ground || !loader) return;
    const mat = ground.material as THREE.MeshStandardMaterial;
    if (!customGroundPngUrl) {
      if (mat.map) {
        mat.map.dispose();
        mat.map = null;
      }
      mat.color.setHex(0x161b26);
      mat.needsUpdate = true;
      return;
    }
    loader.load(customGroundPngUrl, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(60, 60);
      tex.magFilter = THREE.NearestFilter;
      if (mat.map) mat.map.dispose();
      mat.map = tex;
      mat.color.setHex(0xffffff);
      mat.needsUpdate = true;
    });
  }, [customGroundPngUrl]);

  useEffect(() => {
    const mapGroup = mapGroupRef.current;
    const loader = textureLoaderRef.current;
    if (!mapGroup || !loader) return;

    disposeObjectTree(mapGroup);
    mapGroup.clear();
    if (schematicMap.blocks.length === 0) return;

    const grouped = new Map<string, Array<{ x: number; y: number; z: number }>>();
    for (const blk of schematicMap.blocks) {
      const texFile = resolveBlockTextureFilename(blk.type).toLowerCase();
      let arr = grouped.get(texFile);
      if (!arr) {
        arr = [];
        grouped.set(texFile, arr);
      }
      arr.push({ x: blk.x, y: blk.y, z: blk.z });
    }

    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const dummy = new THREE.Object3D();

    grouped.forEach((coords, texFile) => {
      const texUrl = packTextures[texFile] || `/assets/bloxd/default/${texFile}`;
      const isTranslucent = texFile.includes('glass') || texFile.includes('water');
      const mat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.78,
        metalness: 0.04,
        transparent: isTranslucent,
        opacity: texFile.includes('water') ? 0.78 : isTranslucent ? 0.65 : 1,
      });

      loader.load(
        texUrl,
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.magFilter = THREE.NearestFilter;
          tex.minFilter = THREE.NearestFilter;
          tex.generateMipmaps = false;
          mat.map = tex;
          mat.needsUpdate = true;
        },
        undefined,
        () => {
          const fallbackCanvas = createProceduralBloxdBlockCanvas(texFile);
          if (fallbackCanvas) {
            const fbTex = new THREE.CanvasTexture(fallbackCanvas);
            fbTex.colorSpace = THREE.SRGBColorSpace;
            fbTex.magFilter = THREE.NearestFilter;
            fbTex.minFilter = THREE.NearestFilter;
            fbTex.generateMipmaps = false;
            mat.map = fbTex;
            mat.color.setHex(0xffffff);
            mat.needsUpdate = true;
          } else {
            mat.color.setHex(0x64748b);
          }
        }
      );

      const inst = new THREE.InstancedMesh(boxGeo, mat, coords.length);
      inst.castShadow = true;
      inst.receiveShadow = true;
      coords.forEach((c, idx) => {
        dummy.position.set(c.x, c.y + 0.5, c.z);
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      mapGroup.add(inst);
    });

    return () => boxGeo.dispose();
  }, [schematicMap, packTextures]);

  const handleSpawnCastActor = (slot: StoryCharacterCastSlot) => {
    const scene = sceneRef.current;
    if (!scene) return;
    const sameCount = assets.filter((a) =>
      a.name.toLowerCase().startsWith(slot.actorName.toLowerCase())
    ).length;
    const actorName = sameCount === 0 ? slot.actorName : `${slot.actorName}_${sameCount + 1}`;
    const id = `bloxd-${Date.now()}-${Math.floor(Math.random() * 999)}`;
    const rig = buildArticulatedBloxdActor({ ...slot.config, playerName: actorName });
    const posX = Number(((assets.length % 4) * 1.8 - 2.5).toFixed(2));
    rig.group.userData.assetId = id;
    rig.group.position.set(posX, 1, 0);
    scene.add(rig.group);

    actorHandlesRef.current.set(id, {
      assetId: id,
      rootObject: rig.group,
      bloxdRig: rig,
    });

    setAssets((prev) => [
      ...prev,
      {
        id,
        name: actorName,
        kind: 'bloxd-character',
        visible: true,
        position: [posX, 1, 0],
        rotationDeg: [0, 0, 0],
        scale: 1,
        castSlotId: slot.slotId,
      },
    ]);
    setSelectedAssetId(id);
    setTargetMoveActor(actorName);
    setStatusNotice(`Spawned official Bloxd character "@${actorName}"`);
  };

  const loadGltfFileIntoScene = async (
    file: File,
    forcedActorName?: string,
    replaceActorIfExists?: boolean
  ) => {
    const loader = gltfLoaderRef.current;
    const scene = sceneRef.current;
    if (!loader || !scene) return;

    const buffer = await file.arrayBuffer();
    const gltf = await new Promise<{
      scene: THREE.Group;
      animations: THREE.AnimationClip[];
    }>((resolve, reject) => {
      loader.parse(buffer, '', (res) => resolve(res), (err) => reject(err));
    });

    const root = gltf.scene;
    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const targetSize = /sword|blade|rifle|gun|shield|axe|pick|bow|staff|wand/i.test(file.name)
      ? 1.1
      : 2.0;
    const normScale = targetSize / maxDim;
    root.scale.setScalar(normScale);

    box.setFromObject(root);
    const center = new THREE.Vector3();
    box.getCenter(center);
    root.children.forEach((c) => {
      c.position.x -= center.x / normScale;
      c.position.z -= center.z / normScale;
      c.position.y -= box.min.y / normScale;
    });

    root.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
      }
    });

    const bones = discoverGltfBones(root);
    const isWeaponOrProp =
      !forcedActorName &&
      /sword|blade|rifle|gun|shield|axe|pick|block|crate|prop/i.test(file.name) &&
      !bones.leftLeg;
    const kind: SceneAssetItem['kind'] = isWeaponOrProp ? 'glb-prop' : 'glb-character';

    const cleanName =
      forcedActorName ||
      file.name.replace(/\.(glb|gltf)$/i, '').replace(/[_-]+/g, ' ').trim() ||
      'Model';

    let spawnPos: [number, number, number] = [0, 1, 0];
    let spawnRot: [number, number, number] = [0, 0, 0];

    if (replaceActorIfExists && forcedActorName) {
      const existing = assets.find(
        (a) => a.name.toLowerCase() === forcedActorName.toLowerCase()
      );
      if (existing) {
        spawnPos = existing.position;
        spawnRot = existing.rotationDeg;
        const oldH = actorHandlesRef.current.get(existing.id);
        if (oldH) {
          oldH.rootObject.parent?.remove(oldH.rootObject);
          disposeObjectTree(oldH.rootObject);
          actorHandlesRef.current.delete(existing.id);
        }
        setAssets((prev) => prev.filter((a) => a.id !== existing.id));
      }
    }

    const id = `glb-${Date.now()}-${Math.floor(Math.random() * 999)}`;
    root.userData.assetId = id;
    root.position.set(spawnPos[0], spawnPos[1], spawnPos[2]);
    root.rotation.set(
      THREE.MathUtils.degToRad(spawnRot[0]),
      THREE.MathUtils.degToRad(spawnRot[1]),
      THREE.MathUtils.degToRad(spawnRot[2])
    );
    scene.add(root);

    let mixer: THREE.AnimationMixer | undefined;
    const actions: THREE.AnimationAction[] = [];
    if (gltf.animations && gltf.animations.length > 0) {
      mixer = new THREE.AnimationMixer(root);
      gltf.animations.forEach((clip) => {
        const act = mixer!.clipAction(clip);
        act.play();
        actions.push(act);
      });
    }

    actorHandlesRef.current.set(id, {
      assetId: id,
      rootObject: root,
      gltfBones: bones,
      mixer,
      actions,
    });

    setAssets((prev) => [
      ...prev,
      {
        id,
        name: cleanName,
        kind,
        visible: true,
        position: spawnPos,
        rotationDeg: spawnRot,
        scale: 1,
        hasEmbeddedClips: gltf.animations.length > 0,
        embeddedClipNames: gltf.animations.map((a) => a.name || 'Clip'),
        useEmbeddedClip: false,
      },
    ]);
    if (forcedActorName) {
      setUploadedGlbByActor((prev) => ({ ...prev, [forcedActorName]: file.name }));
    }
    setSelectedAssetId(id);
  };

  const handleUploadGltfModels = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    setLoadingAsset(true);
    setStatusError(null);
    try {
      for (const f of files) {
        await loadGltfFileIntoScene(f);
      }
      setStatusNotice(`Imported ${files.length} .GLB/.GLTF asset(s) into the 3D scene.`);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Failed to parse .GLB/.GLTF file.');
    } finally {
      setLoadingAsset(false);
    }
  };

  const handleUploadGlbForCastActor = async (slot: StoryCharacterCastSlot, file: File) => {
    setLoadingAsset(true);
    setStatusError(null);
    try {
      await loadGltfFileIntoScene(file, slot.actorName, true);
      setStatusNotice(`Bound "${file.name}" to "@${slot.actorName}".`);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Invalid .GLB/.GLTF model.');
    } finally {
      setLoadingAsset(false);
    }
  };

  const handleSpawnBuiltinProp = (propKind: BuiltinPropKind) => {
    const scene = sceneRef.current;
    if (!scene) return;
    const id = `prop-${Date.now()}-${Math.floor(Math.random() * 999)}`;
    const mesh = buildBuiltinPropMesh(propKind);
    mesh.userData.assetId = id;
    mesh.position.set(1.2, 1, 1);
    scene.add(mesh);

    actorHandlesRef.current.set(id, {
      assetId: id,
      rootObject: mesh,
    });

    const labelMap: Record<BuiltinPropKind, string> = {
      'swat-rifle': 'SWAT Pulse Rifle',
      'riot-shield': 'BlackTracer Riot Shield',
      'diamond-sword': 'Diamond Blade',
      'demon-greatsword': 'Abyss Demon Greatsword',
      'portal-core': 'Portal Rift Console',
      'voxel-crate': 'Supply Crate',
      'trophy-pedestal': 'Victory Trophy',
      'hologram-table': 'Hologram_War_Table',
      'red-protocol-button': 'Red_Protocol_Button',
      'blue-energy-sword': 'Blue_Energy_Sword',
      'plasma-sniper': 'Plasma_Sniper',
      'drop-pod': 'Drop_Pod',
    };

    setAssets((prev) => [
      ...prev,
      {
        id,
        name: labelMap[propKind],
        kind: 'builtin-prop',
        propKind,
        visible: true,
        position: [1.2, 1, 1],
        rotationDeg: [0, 0, 0],
        scale: 1,
        attachBone: propKind === 'riot-shield' ? 'LeftHand' : 'RightHand',
      },
    ]);
    setSelectedAssetId(id);
    setRightMode('scene');
    setStatusNotice(`Spawned "${labelMap[propKind]}" — attach to RightHand or LeftHand bone.`);
  };

  const handleUploadPngTexture = (
    e: React.ChangeEvent<HTMLInputElement>,
    targetMode: 'selected' | 'ground'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !textureLoaderRef.current) return;
    setStatusError(null);

    const url = URL.createObjectURL(file);
    if (targetMode === 'ground') {
      if (customGroundPngUrl) URL.revokeObjectURL(customGroundPngUrl);
      setCustomGroundPngUrl(url);
      setStatusNotice(`Applied "${file.name}" to ground stage.`);
      return;
    }

    const handle = actorHandlesRef.current.get(selectedAssetId);
    if (!handle) {
      URL.revokeObjectURL(url);
      setStatusError('Select an actor or prop in Scene / Bones tab first.');
      return;
    }

    textureLoaderRef.current.load(url, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      tex.flipY = false;
      tex.needsUpdate = true;

      if (handle.customTexture) handle.customTexture.dispose();
      handle.customTexture = tex;

      handle.rootObject.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (!m.isMesh || !m.material) return;
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        for (const mat of mats) {
          const std = mat as THREE.MeshStandardMaterial;
          if ('map' in std) {
            std.map = tex;
            std.color.setHex(0xffffff);
            std.needsUpdate = true;
          }
        }
      });

      setAssets((prev) =>
        prev.map((a) => (a.id === selectedAssetId ? { ...a, customTextureName: file.name } : a))
      );
      URL.revokeObjectURL(url);
      setStatusNotice(`Applied "${file.name}" skin texture to selected model.`);
    });
  };

  const handleUploadSchematic = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLoadingAsset(true);
    setStatusError(null);
    try {
      const parsed = await parseSchematicFile(file);
      setSchematicMap(parsed);
      setStatusNotice(
        parsed.warning ||
          `Loaded "${parsed.name}" (${parsed.blocks.length.toLocaleString()} blocks)`
      );
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Failed to parse schematic.');
    } finally {
      setLoadingAsset(false);
    }
  };

  const handleUploadTexturePackZip = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLoadingAsset(true);
    setStatusError(null);
    try {
      const zip = await JSZip.loadAsync(await file.arrayBuffer());
      const map = await extractZipTexturesFor3D(zip);
      const count = Object.keys(map).length;
      if (count === 0) {
        setStatusError('No .png block textures found inside .zip pack.');
        return;
      }
      setPackTextures(map);
      setPackLabel(`${file.name} (${count} PNGs)`);
      setStatusNotice(`Applied pack "${file.name}" (${count} PNGs)`);
    } catch {
      setStatusError('Could not read .zip texture pack.');
    } finally {
      setLoadingAsset(false);
    }
  };

  const handleUploadTextScript = async (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: 'action' | 'dialogue'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      if (kind === 'action') {
        setActionScript(text);
        applyScriptToTimeline(text);
      } else {
        setDialogueScript(text);
        setStatusNotice(`Loaded dialogue cues from "${file.name}".`);
      }
    } catch {
      setStatusError(`Could not read "${file.name}".`);
    }
  };

  const registerAudioClipFromUrl = (name: string, url: string, durationSecFallback = 1.5) => {
    const id = `aud-${Date.now()}-${Math.floor(Math.random() * 999)}`;
    const audio = new Audio(url);
    audio.crossOrigin = 'anonymous';
    audio.preload = 'auto';
    audio.volume = 0.9;

    audio.addEventListener('loadedmetadata', () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setAudioTracks((prev) =>
          prev.map((t) =>
            t.id === id ? { ...t, durationSec: Number(audio.duration.toFixed(2)) } : t
          )
        );
      }
    });

    audioElementsRef.current.set(id, audio);
    pushUndo();
    setAudioTracks((prev) => [
      ...prev,
      {
        id,
        name,
        url,
        startSec: Number(currentTime.toFixed(2)),
        volume: 0.9,
        muted: false,
        durationSec: durationSecFallback,
      },
    ]);
    setSelectedTimelineItem({ trackType: 'audio', id });
    setRightMode('details');
  };

  const handleUploadAudioTrack = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const url = URL.createObjectURL(file);
    registerAudioClipFromUrl(file.name, url, 8);
    setStatusNotice(`Added audio "${file.name}" at ${formatTimecode(currentTime)}.`);
  };

  const handleAddBuiltinSfx = (kind: BuiltinSfxKind) => {
    const sfx = generateBuiltinSfxWavUrl(kind);
    registerAudioClipFromUrl(sfx.label, sfx.url, sfx.durationSec);
    setStatusNotice(`Added "${sfx.label}" SFX at ${formatTimecode(currentTime)}.`);
  };

  useEffect(() => {
    if (!isPlaying) {
      audioElementsRef.current.forEach((a) => {
        if (!a.paused) a.pause();
      });
      return;
    }

    const syncInterval = window.setInterval(() => {
      const t = playStateRef.current.currentTime;
      audioTracks.forEach((track) => {
        const el = audioElementsRef.current.get(track.id);
        if (!el) return;
        el.volume = track.muted ? 0 : track.volume;
        el.playbackRate = playbackSpeed;
        const offset = t - track.startSec;
        if (offset >= 0 && offset < track.durationSec) {
          if (el.paused) {
            try {
              el.currentTime = offset;
              void el.play().catch(() => {});
            } catch {
              // ignore autoplay restriction
            }
          }
        } else if (!el.paused) {
          el.pause();
        }
      });
    }, 100);

    return () => window.clearInterval(syncInterval);
  }, [isPlaying, audioTracks, playbackSpeed]);

  useEffect(() => {
    return () => {
      audioElementsRef.current.forEach((a) => {
        a.pause();
        if (a.src) URL.revokeObjectURL(a.src);
      });
      audioElementsRef.current.clear();
      if (exportedVideoUrl) URL.revokeObjectURL(exportedVideoUrl);
    };
  }, [exportedVideoUrl]);

  const buildProjectPayloadSnapshot = useCallback((): StudioProjectFileV2 => {
    return {
      version: 2,
      episodePart,
      savedAt: new Date().toISOString(),
      startOffsetSec: sceneSwitchSec ? 360 : 0,
      sceneSwitchSec: sceneSwitchSec ?? undefined,
      secondarySchematicMapName: secondaryMapName ?? undefined,
      assets,
      actionScript,
      dialogueScript,
      timelineActions,
      timelineCameras,
      timelineVfx,
      screenOverlays,
      lightingCues,
      schematicMap: primaryMapRef.current || schematicMap,
      skyTheme,
      timeOfDay,
      sunIntensity,
      ambientIntensity,
      fogDensity,
      cinemaBars,
      dofBlurStrength,
    };
  }, [
    episodePart,
    sceneSwitchSec,
    secondaryMapName,
    assets,
    actionScript,
    dialogueScript,
    timelineActions,
    timelineCameras,
    timelineVfx,
    screenOverlays,
    lightingCues,
    schematicMap,
    skyTheme,
    timeOfDay,
    sunIntensity,
    ambientIntensity,
    fogDensity,
    cinemaBars,
    dofBlurStrength,
  ]);

  const loadProjectPayload = useCallback(
    (data: StudioProjectFileV2, noticeText?: string) => {
      const scene = sceneRef.current;
      if (!scene) return;
      actorHandlesRef.current.forEach((h) => {
        h.rootObject.parent?.remove(h.rootObject);
        disposeObjectTree(h.rootObject);
      });
      actorHandlesRef.current.clear();

      const restoredAssets: SceneAssetItem[] = [];
      for (const a of data.assets) {
        if (a.kind === 'bloxd-character') {
          const castSlot = BLOXD_STORY_CAST_ROSTER.find((c) => c.slotId === a.castSlotId);
          const cfg = castSlot
            ? { ...castSlot.config, playerName: a.name }
            : createCharacterFromPlayerName(a.name);
          const rig = buildArticulatedBloxdActor(cfg);
          rig.group.userData.assetId = a.id;
          scene.add(rig.group);
          actorHandlesRef.current.set(a.id, { assetId: a.id, rootObject: rig.group, bloxdRig: rig });
          restoredAssets.push(a);
        } else if (a.kind === 'builtin-prop') {
          const pk: BuiltinPropKind =
            a.propKind ||
            (a.name.toLowerCase().includes('hologram')
              ? 'hologram-table'
              : a.name.toLowerCase().includes('button')
                ? 'red-protocol-button'
                : a.name.toLowerCase().includes('drop')
                  ? 'drop-pod'
                  : a.name.toLowerCase().includes('sniper')
                    ? 'plasma-sniper'
                    : a.name.toLowerCase().includes('energy')
                      ? 'blue-energy-sword'
                      : 'swat-rifle');
          const mesh = buildBuiltinPropMesh(pk);
          mesh.userData.assetId = a.id;
          scene.add(mesh);
          actorHandlesRef.current.set(a.id, { assetId: a.id, rootObject: mesh });
          restoredAssets.push({ ...a, propKind: pk });
        }
      }

      if (restoredAssets.length > 0) {
        setAssets(restoredAssets);
        const firstHero =
          restoredAssets.find((r) => r.kind === 'bloxd-character') || restoredAssets[0];
        setSelectedAssetId(firstHero.id);
        setTargetMoveActor(firstHero.name);
        setCameraTargetId(firstHero.id);
      }

      const nextAct = typeof data.actionScript === 'string' ? data.actionScript : '';
      const nextDlg = typeof data.dialogueScript === 'string' ? data.dialogueScript : '';
      if (data.episodePart) setEpisodePart(data.episodePart);
      if (typeof data.actionScript === 'string') setActionScript(data.actionScript);
      if (typeof data.dialogueScript === 'string') setDialogueScript(data.dialogueScript);
      if (Array.isArray(data.timelineActions)) setTimelineActions(data.timelineActions);
      if (Array.isArray(data.timelineCameras)) setTimelineCameras(data.timelineCameras);
      if (Array.isArray(data.timelineVfx)) setTimelineVfx(data.timelineVfx);

      if (Array.isArray(data.screenOverlays) && Array.isArray(data.lightingCues)) {
        setScreenOverlays(data.screenOverlays);
        setLightingCues(data.lightingCues);
      } else {
        const reparsed = parseAnimationScript(nextAct, nextDlg, 'Black_Tracer_Lead');
        setScreenOverlays(reparsed.screenOverlays);
        setLightingCues(reparsed.lightingCues);
      }

      setSceneSwitchSec(typeof data.sceneSwitchSec === 'number' ? data.sceneSwitchSec : null);
      setSecondaryMapName(data.secondarySchematicMapName || null);
      activeStageZoneRef.current = 'primary';

      if (data.schematicMap) {
        primaryMapRef.current = data.schematicMap;
        setSchematicMap(data.schematicMap);
      }
      if (data.skyTheme) setSkyTheme(data.skyTheme);
      if (typeof data.timeOfDay === 'number') setTimeOfDay(data.timeOfDay);
      if (typeof data.sunIntensity === 'number') setSunIntensity(data.sunIntensity);
      if (typeof data.ambientIntensity === 'number') setAmbientIntensity(data.ambientIntensity);
      if (typeof data.fogDensity === 'number') setFogDensity(data.fogDensity);
      setCinemaBars(Boolean(data.cinemaBars));
      if (typeof data.dofBlurStrength === 'number') setDofBlurStrength(data.dofBlurStrength);

      const startT = typeof data.startOffsetSec === 'number' ? data.startOffsetSec : 0;
      playStateRef.current.currentTime = startT;
      setCurrentTime(startT);
      setIsPlaying(false);
      if (noticeText) setStatusNotice(noticeText);
    },
    []
  );

  // Check if Admin Panel requested opening a saved animation right on mount
  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem('zayro_load_anim_project');
      if (!raw) return;
      window.sessionStorage.removeItem('zayro_load_anim_project');
      const parsedWrapper = JSON.parse(raw) as {
        id?: string;
        title?: string;
        projectJson?: string;
      };
      if (parsedWrapper.projectJson) {
        const data = JSON.parse(parsedWrapper.projectJson) as StudioProjectFileV2;
        if (parsedWrapper.id) setLoadedProjectId(parsedWrapper.id);
        loadProjectPayload(
          data,
          `Opened "${parsedWrapper.title || data.episodePart}" from Admin Panel.`
        );
      }
    } catch {
      // ignore invalid sessionStorage payload
    }
  }, [loadProjectPayload]);

  const handleUploadHeroSkinPng = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const targetAsset =
        assets.find((a) => a.name === 'Black_Tracer_Lead' || a.name === 'BlackTracer') ||
        assets.find((a) => a.id === selectedAssetId && a.kind === 'bloxd-character') ||
        assets.find((a) => a.kind === 'bloxd-character');
      if (!targetAsset) {
        setStatusError('Add or upload a Bloxd character first to apply a custom skin .PNG.');
        return;
      }
      const handle = actorHandlesRef.current.get(targetAsset.id);
      if (!handle?.bloxdRig) {
        setStatusError('Custom skin .PNG requires a Bloxd character rig.');
        return;
      }
      applyCustomSkinToBloxdRig(handle.bloxdRig, dataUrl);
      setAssets((prev) =>
        prev.map((a) =>
          a.id === targetAsset.id ? { ...a, customTextureName: file.name } : a
        )
      );
      setStatusNotice(`Applied hero skin "${file.name}" onto @${targetAsset.name}!`);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveToAdmin = async () => {
    setSavingToAdmin(true);
    setStatusError(null);
    try {
      const snapshot = buildProjectPayloadSnapshot();
      const actorCount = assets.filter(
        (a) => a.kind === 'bloxd-character' || a.kind === 'glb-character'
      ).length;
      const res = await fetch('/api/admin/animations', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'ZayroStudio',
        },
        body: JSON.stringify({
          id: loadedProjectId || (episodePart.includes('Part 2') ? 'anim-blackout-part-2' : undefined),
          title: episodePart.includes('Part 2')
            ? 'BLACKOUT: A BLOXD MOVIE — PART 2 (06:00 - 10:00)'
            : episodePart,
          episodePart,
          description: `${actorCount} Actors · ${timelineActions.length} Action Clips · Saved from BloxdCut 3D`,
          durationSec: Math.round(totalDurationSec),
          startOffsetSec: snapshot.startOffsetSec ?? 0,
          actorCount,
          projectJson: JSON.stringify(snapshot),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        animation?: { id: string; title: string };
      };
      if (!res.ok) {
        setStatusError(data.error || 'Admin login required to save to Admin Panel.');
        return;
      }
      if (data.animation?.id) setLoadedProjectId(data.animation.id);
      setStatusNotice(`Saved "${data.animation?.title || episodePart}" to Admin Panel!`);
    } catch {
      setStatusError('Network error while saving animation to Admin Panel.');
    } finally {
      setSavingToAdmin(false);
    }
  };

  const handleSaveProjectJson = () => {
    const payload = buildProjectPayloadSnapshot();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safePart = episodePart.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 32);
    a.download = `BloxdStudio_${safePart}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatusNotice(`Saved project "BloxdStudio_${safePart}.json"`);
  };

  const handleLoadProjectJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !sceneRef.current) return;
    setStatusError(null);
    try {
      const data = JSON.parse(await file.text()) as StudioProjectFileV2;
      if (data.version !== 2) throw new Error('Incompatible project JSON version.');
      loadProjectPayload(data, `Loaded "${file.name}".`);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Failed to load project JSON.');
    }
  };

  const handleDuplicateAsset = (src: SceneAssetItem) => {
    const scene = sceneRef.current;
    const srcHandle = actorHandlesRef.current.get(src.id);
    if (!scene) return;
    const id = `${src.kind}-dup-${Date.now()}-${Math.floor(Math.random() * 999)}`;
    const nextName = `${src.name}_copy`;
    const nextPos: [number, number, number] = [
      Number((src.position[0] + 1.2).toFixed(2)),
      src.position[1],
      src.position[2],
    ];

    if (src.kind === 'bloxd-character') {
      const slotCfg =
        BLOXD_STORY_CAST_ROSTER.find((s) => s.slotId === src.castSlotId)?.config ||
        createCharacterFromPlayerName(src.name);
      const rig = buildArticulatedBloxdActor({ ...slotCfg, playerName: nextName });
      rig.group.userData.assetId = id;
      rig.group.position.set(nextPos[0], nextPos[1], nextPos[2]);
      rig.group.scale.setScalar(src.scale);
      scene.add(rig.group);
      actorHandlesRef.current.set(id, { assetId: id, rootObject: rig.group, bloxdRig: rig });
    } else if (src.kind === 'builtin-prop' && src.propKind) {
      const mesh = buildBuiltinPropMesh(src.propKind);
      mesh.userData.assetId = id;
      mesh.position.set(nextPos[0], nextPos[1], nextPos[2]);
      mesh.scale.setScalar(src.scale);
      scene.add(mesh);
      actorHandlesRef.current.set(id, { assetId: id, rootObject: mesh });
    } else if (srcHandle) {
      const cloned = srcHandle.rootObject.clone(true);
      cloned.userData.assetId = id;
      cloned.position.set(nextPos[0], nextPos[1], nextPos[2]);
      cloned.scale.setScalar(src.scale);
      scene.add(cloned);
      actorHandlesRef.current.set(id, { assetId: id, rootObject: cloned });
    } else {
      return;
    }

    setAssets((prev) => [
      ...prev,
      {
        ...src,
        id,
        name: nextName,
        position: nextPos,
        attachToActorId: null,
      },
    ]);
    setSelectedAssetId(id);
    if (src.kind === 'bloxd-character' || src.kind === 'glb-character') {
      setTargetMoveActor(nextName);
    }
    setStatusNotice(`Cloned "${src.name}" as "${nextName}".`);
  };

  const handleSwapSkinForSelectedAsset = (file: File) => {
    if (!selectedAsset || selectedAsset.kind !== 'bloxd-character') return;
    const handle = actorHandlesRef.current.get(selectedAsset.id);
    if (!handle?.bloxdRig) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl || !handle.bloxdRig) return;
      applyCustomSkinToBloxdRig(handle.bloxdRig, dataUrl);
      setAssets((prev) =>
        prev.map((a) => (a.id === selectedAsset.id ? { ...a, customTextureName: file.name } : a))
      );
      setStatusNotice(`Updated skin "${file.name}" on @${selectedAsset.name}.`);
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveAsset = (id: string) => {
    const handle = actorHandlesRef.current.get(id);
    if (handle) {
      if (transformRef.current?.object === handle.rootObject) {
        transformRef.current.detach();
      }
      handle.rootObject.parent?.remove(handle.rootObject);
      disposeObjectTree(handle.rootObject);
      handle.customTexture?.dispose();
      actorHandlesRef.current.delete(id);
    }
    setAssets((prev) => {
      const next = prev
        .filter((a) => a.id !== id)
        .map((a) => (a.attachToActorId === id ? { ...a, attachToActorId: null } : a));
      if (selectedAssetId === id && next[0]) setSelectedAssetId(next[0].id);
      return next;
    });
  };

  const stopVideoRecording = useCallback(() => {
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') rec.stop();
    if (recordIntervalRef.current) {
      window.clearInterval(recordIntervalRef.current);
      recordIntervalRef.current = null;
    }
    setIsRecording(false);
    setIsPlaying(false);
  }, []);

  const startVideoRecording = async () => {
    const glCanvas = rendererRef.current?.domElement;
    if (!glCanvas) return;
    setStatusError(null);

    const fmt = getSupportedRecordingFormat();
    if (!fmt.mimeType && typeof MediaRecorder === 'undefined') {
      setStatusError('MediaRecorder API is not supported in this browser.');
      return;
    }

    const outW = aspectFrame === '9:16' ? (exportRes === '1080p' ? 1080 : 720) : exportRes === '1080p' ? 1920 : 1280;
    const outH = aspectFrame === '9:16' ? (exportRes === '1080p' ? 1920 : 1280) : exportRes === '1080p' ? 1080 : 720;
    const fileName = `BloxdStudio-${episodePart.replace(/[^a-zA-Z0-9]+/g, '-')}.${fmt.ext}`;
    setExportedFileName(fileName);

    const winWithPicker = window as unknown as {
      showSaveFilePicker?: (opts: unknown) => Promise<FileSystemFileHandle>;
    };
    if (typeof winWithPicker.showSaveFilePicker === 'function') {
      try {
        const handle = await winWithPicker.showSaveFilePicker({
          suggestedName: fileName,
          types: [
            {
              description: `${fmt.label} Video`,
              accept: { [fmt.mimeType.split(';')[0] || `video/${fmt.ext}`]: [`.${fmt.ext}`] },
            },
          ],
        });
        diskWritableRef.current = await handle.createWritable();
        setExportStreamMode('disk');
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setExportStreamMode('memory');
      }
    } else {
      setExportStreamMode('memory');
    }

    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = outW;
    exportCanvas.height = outH;
    exportCanvasRef.current = exportCanvas;

    const eCtx = exportCanvas.getContext('2d');
    if (eCtx) {
      eCtx.drawImage(glCanvas, 0, 0, outW, outH);
      if (cinemaBars || aspectFrame === '2.39:1') {
        const barH = Math.round(outH * 0.065);
        eCtx.fillStyle = '#030507';
        eCtx.fillRect(0, 0, outW, barH);
        eCtx.fillRect(0, outH - barH, outW, barH);
      }
      if (showSubtitles && activeDialogueCue) {
        drawSubtitleBarOnCanvas(eCtx, outW, outH, activeDialogueCue);
      }
    }

    const videoStream = exportCanvas.captureStream(exportFps);
    const combinedTracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];

    if (audioTracks.length > 0) {
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          if (!audioCtxRef.current) audioCtxRef.current = new AudioCtx();
          const ctx = audioCtxRef.current;
          if (ctx.state === 'suspended') await ctx.resume();
          if (!audioDestRef.current) audioDestRef.current = ctx.createMediaStreamDestination();
          audioElementsRef.current.forEach((el, id) => {
            if (!audioSourceMapRef.current.has(id)) {
              const src = ctx.createMediaElementSource(el);
              src.connect(audioDestRef.current!);
              src.connect(ctx.destination);
              audioSourceMapRef.current.set(id, src);
            }
          });
          combinedTracks.push(...audioDestRef.current.stream.getAudioTracks());
        }
      } catch {
        // continue video-only
      }
    }

    const finalStream = new MediaStream(combinedTracks);
    recordedChunksRef.current = [];

    const recOptions: MediaRecorderOptions = {
      videoBitsPerSecond: exportRes === '1080p' ? 10_000_000 : 5_000_000,
    };
    if (fmt.mimeType) recOptions.mimeType = fmt.mimeType;

    const recorder = new MediaRecorder(finalStream, recOptions);
    mediaRecorderRef.current = recorder;

    recorder.ondataavailable = async (evt) => {
      if (!evt.data || evt.data.size === 0) return;
      if (diskWritableRef.current) {
        try {
          await diskWritableRef.current.write(evt.data);
        } catch {
          recordedChunksRef.current.push(evt.data);
        }
      } else {
        recordedChunksRef.current.push(evt.data);
      }
    };

    recorder.onstop = async () => {
      if (diskWritableRef.current) {
        try {
          await diskWritableRef.current.close();
          diskWritableRef.current = null;
          setStatusNotice(`Saved ${exportRes} ${exportFps}fps video directly to PC: "${fileName}"`);
        } catch {
          // ignore close failure
        }
      } else if (recordedChunksRef.current.length > 0) {
        const blob = new Blob(recordedChunksRef.current, {
          type: fmt.mimeType || `video/${fmt.ext}`,
        });
        if (exportedVideoUrl) URL.revokeObjectURL(exportedVideoUrl);
        const url = URL.createObjectURL(blob);
        setExportedVideoUrl(url);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        a.click();
        setStatusNotice(
          `Exported "${fileName}" (${(blob.size / (1024 * 1024)).toFixed(2)} MB)!`
        );
      }
      exportCanvasRef.current = null;
    };

    setTimeImmediate(0);
    setRecordElapsedSec(0);
    setIsRecording(true);
    setIsPlaying(true);
    recorder.start(1000);

    const startWallMs = Date.now();
    recordIntervalRef.current = window.setInterval(() => {
      setRecordElapsedSec(Math.floor((Date.now() - startWallMs) / 1000));
      if (
        !playStateRef.current.isPlaying &&
        playStateRef.current.currentTime >= playStateRef.current.totalDurationSec - 0.05
      ) {
        stopVideoRecording();
      }
    }, 250);
  };

  const selectedAsset = assets.find((a) => a.id === selectedAssetId) || null;
  const actorAssets = assets.filter(
    (a) => a.kind === 'bloxd-character' || a.kind === 'glb-character'
  );
  const hiddenActorNames = actorAssets.filter((a) => !a.visible).map((a) => a.name);
  const formatInfo = useMemo(() => getSupportedRecordingFormat(), []);

  // Selected Timeline Clip references for Right Details Inspector
  const selectedActionClip =
    selectedTimelineItem?.trackType === 'action'
      ? timelineActions.find((c) => c.id === selectedTimelineItem.id) || null
      : null;
  const selectedCameraClip =
    selectedTimelineItem?.trackType === 'camera'
      ? timelineCameras.find((c) => c.id === selectedTimelineItem.id) || null
      : null;
  const selectedVfxClip =
    selectedTimelineItem?.trackType === 'vfx'
      ? timelineVfx.find((v) => v.id === selectedTimelineItem.id) || null
      : null;
  const selectedAudioClip =
    selectedTimelineItem?.trackType === 'audio'
      ? audioTracks.find((a) => a.id === selectedTimelineItem.id) || null
      : null;

  const leftRailButtons: Array<{
    id: LeftRailTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'script', label: 'Script', icon: FileCode2 },
    { id: 'cast', label: 'Cast', icon: Users },
    { id: 'moves', label: 'Moves', icon: Zap },
    { id: 'vfx', label: 'Effects', icon: Sparkles },
    { id: 'camera', label: 'Camera', icon: Camera },
    { id: 'audio', label: 'Audio', icon: FileAudio },
    { id: 'world', label: 'World', icon: Globe },
  ];

  return (
    <div
      className={`bg-[#0b0d12] text-slate-100 flex flex-col overflow-hidden ${
        standalone
          ? 'w-full h-screen'
          : 'border border-white/[0.08] rounded-xl min-h-[780px] lg:h-[calc(100vh-140px)]'
      }`}
    >
      {/* 1. CAPCUT TOP MENU BAR */}
      <header className="h-12 px-3 bg-[#14171f] border-b border-white/[0.08] flex items-center justify-between gap-2 shrink-0 overflow-x-auto">
        {/* Zone 1: Brand & Project Episode Switcher */}
        <div className="flex items-center gap-2 shrink-0">
          {standalone && onBackToZayro && (
            <button
              type="button"
              onClick={onBackToZayro}
              className="h-8 px-2.5 rounded-lg bg-[#1c202b] hover:bg-[#252a38] border border-white/[0.08] text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap"
              title="Return to Zayro Studio Community Hub"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-slate-400" />
              <span className="hidden md:inline">Zayro Studio</span>
            </button>
          )}

          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-[#00e5ff] flex items-center justify-center text-slate-950 shrink-0">
              <Clapperboard className="w-4 h-4" />
            </div>
            <span className="font-display text-sm font-bold text-white whitespace-nowrap">
              BloxdCut 3D
            </span>
          </div>

          <select
            value={episodePart}
            onChange={(e) => {
              const nextPart = e.target.value;
              setEpisodePart(nextPart);
              if (nextPart === 'BLACKOUT Part 2 (06:00 - 10:00)') {
                setLoadedProjectId('anim-blackout-part-2');
                loadProjectPayload(
                  buildBlackoutPart2ProjectPayload() as unknown as StudioProjectFileV2,
                  'Loaded BLACKOUT: A BLOXD MOVIE — PART 2 (06:00 - 10:00) · 11 Actors · 2 Maps!'
                );
              }
            }}
            className="h-7 px-2 rounded bg-[#0c0e13] border border-white/[0.08] text-[11px] font-mono text-cyan-300"
            title="Select Movie Episode Part"
          >
            <option value="Part 1 — The Portal Breach">Part 1 — The Portal Breach</option>
            <option value="BLACKOUT Part 2 (06:00 - 10:00)">BLACKOUT Part 2 (06:00 - 10:00)</option>
            <option value="Part 3 — Abyss Siege">Part 3 — Abyss Siege</option>
            <option value="Part 4 — Final Gate Shutdown">Part 4 — Final Gate Shutdown</option>
          </select>

          <button
            type="button"
            onClick={() => {
              setLoadedProjectId('anim-blackout-part-2');
              loadProjectPayload(
                buildBlackoutPart2ProjectPayload() as unknown as StudioProjectFileV2,
                'Loaded BLACKOUT Part 2 (06:00 - 10:00) — Press Play to preview Scenes 6–9!'
              );
            }}
            className="h-7 px-2.5 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-[11px] font-semibold text-amber-200 whitespace-nowrap"
            title="Load full BLACKOUT Part 2 (06:00 - 10:00) War Room & City Battlefield"
          >
            Part 2 (06:00-10:00)
          </button>

          {standalone && onSwitchToAiAnimator && (
            <button
              type="button"
              onClick={onSwitchToAiAnimator}
              className="h-7 px-2 rounded bg-[#00e5ff]/15 hover:bg-[#00e5ff]/25 border border-[#00e5ff]/40 text-[11px] font-semibold text-[#99f6ff] inline-flex items-center gap-1 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">AI Video</span>
            </button>
          )}
          {standalone && onSwitchTo2dTo3d && (
            <button
              type="button"
              onClick={onSwitchTo2dTo3d}
              className="h-7 px-2 rounded bg-[#1b202b] hover:bg-[#252c3b] border border-white/[0.08] text-[11px] font-medium text-[#99f6ff] inline-flex items-center gap-1 whitespace-nowrap"
            >
              <Box className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">2D → 3D</span>
            </button>
          )}
          {standalone && onSwitchToSkinConverter && (
            <button
              type="button"
              onClick={onSwitchToSkinConverter}
              className="h-7 px-2 rounded bg-[#1b202b] hover:bg-[#252c3b] border border-white/[0.08] text-[11px] font-medium text-cyan-300 inline-flex items-center gap-1 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Skin Converter</span>
            </button>
          )}
          {standalone && onSwitchToTextureGen && (
            <button
              type="button"
              onClick={onSwitchToTextureGen}
              className="h-7 px-2.5 rounded bg-[#1b202b] hover:bg-[#252c3b] border border-white/[0.08] text-[11px] font-medium text-emerald-300 inline-flex items-center gap-1 whitespace-nowrap"
            >
              <Layers className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Auto Texture Gen</span>
            </button>
          )}
        </div>

        {/* Zone 2: Quick Asset Import & Save/Load JSON */}
        <div className="flex items-center gap-1.5 shrink-0">
          <label className="h-7 px-2 rounded bg-[#1c202b] hover:bg-[#262c3a] border border-white/[0.07] text-[11px] text-slate-200 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap">
            <Box className="w-3.5 h-3.5 text-cyan-400" />
            <span>+ .GLB</span>
            <input
              type="file"
              accept=".glb,.gltf"
              multiple
              onChange={(e) => void handleUploadGltfModels(e)}
              className="hidden"
            />
          </label>

          <label className="h-7 px-2 rounded bg-[#1c202b] hover:bg-[#262c3a] border border-white/[0.07] text-[11px] text-slate-200 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap" title="Upload Zayro / Black_Tracer_Lead Skin (.PNG)">
            <ImageIcon className="w-3.5 h-3.5 text-emerald-400" />
            <span>+ Skin</span>
            <input
              type="file"
              accept=".png,.jpg,.jpeg,.webp"
              onChange={handleUploadHeroSkinPng}
              className="hidden"
            />
          </label>

          <label className="h-7 px-2 rounded bg-[#1c202b] hover:bg-[#262c3a] border border-white/[0.07] text-[11px] text-slate-200 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap">
            <MapIcon className="w-3.5 h-3.5 text-amber-400" />
            <span>+ .schem</span>
            <input
              type="file"
              accept=".bloxdschem,.schem,.schematic,.json"
              onChange={(e) => void handleUploadSchematic(e)}
              className="hidden"
            />
          </label>

          <label className="h-7 px-2 rounded bg-[#1c202b] hover:bg-[#262c3a] border border-white/[0.07] text-[11px] text-slate-200 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap">
            <FolderOpen className="w-3.5 h-3.5 text-violet-400" />
            <span>+ Pack</span>
            <input
              type="file"
              accept=".zip,.mcpack"
              onChange={(e) => void handleUploadTexturePackZip(e)}
              className="hidden"
            />
          </label>

          <button
            type="button"
            onClick={() => void handleSaveToAdmin()}
            disabled={savingToAdmin}
            className="h-7 px-2 rounded bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-[11px] font-semibold text-cyan-200 inline-flex items-center gap-1 whitespace-nowrap disabled:opacity-50"
            title="Save animation directly into Admin Panel"
          >
            <Save className="w-3 h-3" />
            <span>{savingToAdmin ? 'Saving...' : 'Save Admin'}</span>
          </button>

          <button
            type="button"
            onClick={handleSaveProjectJson}
            className="h-7 px-2 rounded bg-[#1c202b] hover:bg-[#262c3a] border border-white/[0.07] text-[11px] text-emerald-300 inline-flex items-center gap-1 whitespace-nowrap"
          >
            <Download className="w-3 h-3" />
            <span>.JSON</span>
          </button>

          <label className="h-7 px-2 rounded bg-[#1c202b] hover:bg-[#262c3a] border border-white/[0.07] text-[11px] text-sky-300 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap">
            <Upload className="w-3 h-3" />
            <span>Load</span>
            <input
              type="file"
              accept=".json"
              onChange={(e) => void handleLoadProjectJson(e)}
              className="hidden"
            />
          </label>
        </div>

        {/* Zone 3: Format & CapCut Cyan Export Button */}
        <div className="flex items-center gap-1.5 shrink-0">
          <select
            value={`${exportRes}-${exportFps}`}
            onChange={(e) => {
              const [r, f] = e.target.value.split('-');
              setExportRes(r as '720p' | '1080p');
              setExportFps(Number(f) as 30 | 60);
            }}
            disabled={isRecording}
            className="h-7 px-2 rounded bg-[#0c0e13] border border-white/[0.08] text-[11px] font-mono text-slate-200"
          >
            <option value="1080p-60">1080p · 60fps</option>
            <option value="1080p-30">1080p · 30fps</option>
            <option value="720p-60">720p · 60fps</option>
            <option value="720p-30">720p · 30fps</option>
          </select>

          {isRecording ? (
            <button
              type="button"
              onClick={stopVideoRecording}
              className="h-8 px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span className="font-mono tabular-nums">
                Stop ({formatTimecode(recordElapsedSec, true)})
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void startVideoRecording()}
              className="h-8 px-3.5 rounded-lg bg-[#00e5ff] hover:bg-[#3deeff] text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shadow-sm"
              title={`Export ${exportRes} ${exportFps}fps (${formatInfo.label})`}
            >
              <Video className="w-3.5 h-3.5" />
              <span>Export {formatInfo.ext.toUpperCase()}</span>
            </button>
          )}
        </div>
      </header>

      {/* Notice / Download Toast Strip */}
      {(statusNotice || statusError || loadingAsset || exportedVideoUrl) && (
        <div className="h-7 px-3 bg-[#0d1016] border-b border-white/[0.06] flex items-center justify-between gap-2 text-[11px] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {loadingAsset && <RefreshCw className="w-3 h-3 text-cyan-400 animate-spin shrink-0" />}
            {statusError && <span className="text-rose-400 truncate">{statusError}</span>}
            {!statusError && statusNotice && (
              <span className="text-cyan-300 truncate">{statusNotice}</span>
            )}
            {isRecording && (
              <span className="text-rose-300 font-mono shrink-0">
                REC ({exportStreamMode === 'disk' ? 'Streaming to PC' : 'Buffer'})
              </span>
            )}
          </div>
          {exportedVideoUrl && (
            <a
              href={exportedVideoUrl}
              download={exportedFileName}
              className="inline-flex items-center gap-1 text-[#00e5ff] hover:underline font-semibold shrink-0"
            >
              <Download className="w-3 h-3" />
              <span>Download {exportedFileName}</span>
            </a>
          )}
        </div>
      )}

      {/* 2. CAPCUT 3-COLUMN WORKSPACE (Left Library | Center Player | Right Inspector) */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* LEFT: CapCut Vertical Icon Rail + Resource Browser */}
        {!expandPlayer && (
          <aside className="lg:w-[345px] xl:w-[375px] shrink-0 flex bg-[#12141a] border-b lg:border-b-0 lg:border-r border-white/[0.07] max-h-[340px] lg:max-h-none overflow-hidden">
            {/* Vertical Icon Navigation */}
            <nav className="w-14 shrink-0 bg-[#0e1015] border-r border-white/[0.06] flex lg:flex-col items-center py-2 px-1 gap-1 overflow-x-auto lg:overflow-y-auto">
              {leftRailButtons.map((btn) => {
                const Icon = btn.icon;
                const active = leftTab === btn.id;
                return (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => setLeftTab(btn.id)}
                    className={`w-12 py-2 rounded-lg flex flex-col items-center gap-1 text-[10px] font-medium transition-colors shrink-0 ${
                      active
                        ? 'bg-[#1c222e] text-[#00e5ff]'
                        : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{btn.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* Drawer Body */}
            <div className="flex-1 min-w-0 p-3 overflow-y-auto space-y-3 text-xs">
              {leftTab === 'script' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-bold text-white">Director Script &amp; Notepad</h3>
                      <p className="text-[11px] text-slate-400">
                        Paste 5-min or 1-hr script below &amp; Sync
                      </p>
                    </div>
                    <label className="px-2 py-1 rounded bg-[#1d222e] hover:bg-[#272e3d] border border-white/[0.08] text-[11px] text-cyan-300 inline-flex items-center gap-1 cursor-pointer shrink-0">
                      <Upload className="w-3 h-3" />
                      <span>Load .TXT</span>
                      <input
                        type="file"
                        accept=".txt,.script"
                        onChange={(e) => void handleUploadTextScript(e, 'action')}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <textarea
                    value={actionScript}
                    onChange={(e) => setActionScript(e.target.value)}
                    rows={8}
                    spellCheck={false}
                    placeholder="@BlackTracer: dash forward 4 steps, combo slash 3..."
                    className="w-full p-2.5 rounded-lg bg-[#0b0d12] border border-white/[0.1] focus:border-[#00e5ff] focus:outline-none font-mono text-[11px] text-slate-100 leading-relaxed"
                  />

                  <button
                    type="button"
                    onClick={() => applyScriptToTimeline(actionScript)}
                    className="w-full py-2 rounded-lg bg-[#00e5ff] hover:bg-[#3eeeff] text-slate-950 font-bold text-xs"
                  >
                    Sync Script to Timeline Tracks
                  </button>

                  <div className="pt-2 border-t border-white/[0.07] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-200">Dialogue &amp; Subtitles</span>
                      <label className="px-2 py-1 rounded bg-[#1d222e] hover:bg-[#272e3d] border border-white/[0.08] text-[11px] text-amber-300 cursor-pointer">
                        + .SRT/.TXT
                        <input
                          type="file"
                          accept=".srt,.txt,.json"
                          onChange={(e) => void handleUploadTextScript(e, 'dialogue')}
                          className="hidden"
                        />
                      </label>
                    </div>
                    <textarea
                      value={dialogueScript}
                      onChange={(e) => setDialogueScript(e.target.value)}
                      rows={5}
                      spellCheck={false}
                      className="w-full p-2 rounded-lg bg-[#0b0d12] border border-white/[0.1] focus:border-amber-400 focus:outline-none font-mono text-[11px] text-slate-100"
                    />
                    <label className="flex items-center justify-between text-[11px] text-slate-300">
                      <span>Burn Subtitles on Export</span>
                      <input
                        type="checkbox"
                        checked={showSubtitles}
                        onChange={(e) => setShowSubtitles(e.target.checked)}
                        className="accent-[#00e5ff]"
                      />
                    </label>
                  </div>
                </div>
              )}

              {leftTab === 'cast' && (
                <CharacterCastingPanel
                  activeActorNames={actorAssets.map((a) => a.name)}
                  uploadedGlbByActor={uploadedGlbByActor}
                  onSpawnCastActor={handleSpawnCastActor}
                  onUploadGlbForCastActor={(slot, file) =>
                    void handleUploadGlbForCastActor(slot, file)
                  }
                />
              )}

              {leftTab === 'moves' && (
                <div className="space-y-3">
                  <div>
                    <h3 className="text-xs font-bold text-white">Action &amp; Combat Cards</h3>
                    <p className="text-[11px] text-slate-400">
                      Click any card to drop onto Timeline at Playhead ({formatTimecode(currentTime)})
                    </p>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-[10px] font-mono text-slate-400">TARGET CHARACTER</span>
                    <select
                      value={targetMoveActor}
                      onChange={(e) => setTargetMoveActor(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#0b0d12] border border-white/[0.1] text-xs font-mono text-cyan-300"
                    >
                      {actorAssets.map((a) => (
                        <option key={a.id} value={a.name}>
                          @{a.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="grid grid-cols-2 gap-1.5">
                    {CAPCUT_ACTION_CARDS.map((card) => (
                      <button
                        key={card.label}
                        type="button"
                        onClick={() => handleDropActionAtPlayhead(targetMoveActor, card.cmd)}
                        className="p-2 rounded-lg bg-[#181b24] hover:bg-[#202532] border border-white/[0.07] hover:border-[#00e5ff]/55 text-left transition-colors group"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-semibold text-[11px] text-slate-100 group-hover:text-[#00e5ff] truncate">
                            {card.label}
                          </span>
                          <Plus className="w-3 h-3 text-slate-400 group-hover:text-[#00e5ff] shrink-0" />
                        </div>
                        <div className="text-[10px] text-slate-500 truncate mt-0.5">{card.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {leftTab === 'vfx' && (
                <div className="space-y-2.5">
                  <div>
                    <h3 className="text-xs font-bold text-white">VFX &amp; Particle Triggers</h3>
                    <p className="text-[11px] text-slate-400">
                      Click to add particle effects at Playhead ({formatTimecode(currentTime)})
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    {VFX_CARDS.map((fx) => (
                      <button
                        key={fx.kind}
                        type="button"
                        onClick={() => handleDropVfxAtPlayhead(fx.kind)}
                        className={`w-full p-2.5 rounded-lg bg-[#181b24] hover:bg-[#202532] border ${fx.color} text-left flex items-center justify-between gap-2`}
                      >
                        <div>
                          <div className="font-semibold text-xs">{fx.title}</div>
                          <div className="text-[10px] text-slate-400">{fx.desc}</div>
                        </div>
                        <Plus className="w-4 h-4 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {leftTab === 'camera' && (
                <div className="space-y-3">
                  <div>
                    <h3 className="text-xs font-bold text-white">Camera Framing &amp; Keys</h3>
                    <p className="text-[11px] text-slate-400">
                      Set live camera or insert keyframe at Playhead
                    </p>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-[10px] font-mono text-slate-400">TRACK ACTOR</span>
                    <select
                      value={cameraTargetId}
                      onChange={(e) => setCameraTargetId(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-white/[0.1] text-xs text-slate-100"
                    >
                      {assets.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="space-y-1.5">
                    {(
                      [
                        { id: 'free', label: 'Free Orbit' },
                        { id: 'pan', label: 'Cinematic Pan' },
                        { id: 'cinematic-zoom', label: 'Dolly Zoom' },
                        { id: 'depth-of-field', label: 'Depth of Field' },
                        { id: 'follow-character', label: 'Follow Actor' },
                        { id: 'over-shoulder', label: 'Over-Shoulder' },
                        { id: 'low-hero', label: 'Low-Angle Hero' },
                        { id: 'orbit-turntable', label: 'Orbit 360°' },
                      ] as Array<{ id: CameraPresetMode; label: string }>
                    ).map((preset) => (
                      <div
                        key={preset.id}
                        className="flex items-center gap-1.5"
                      >
                        <button
                          type="button"
                          onClick={() => setCameraPreset(preset.id)}
                          className={`flex-1 px-2.5 py-1.5 rounded-lg border text-left text-[11px] font-semibold ${
                            cameraPreset === preset.id
                              ? 'bg-[#00e5ff]/20 border-[#00e5ff] text-[#00e5ff]'
                              : 'bg-[#181b24] border-white/[0.07] text-slate-200 hover:bg-[#202532]'
                          }`}
                        >
                          {preset.label}
                        </button>
                        {preset.id !== 'free' && (
                          <button
                            type="button"
                            onClick={() => handleDropCameraCueAtPlayhead(preset.id)}
                            title="Add Camera Keyframe to Timeline at Playhead"
                            className="px-2 py-1.5 rounded-lg bg-violet-500/20 hover:bg-violet-500/35 border border-violet-500/40 text-violet-200 text-[10px] font-mono"
                          >
                            + Key
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="p-2.5 rounded-lg bg-[#0b0d12] border border-white/[0.07] space-y-2">
                    <label className="block space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-slate-300">Camera Shake</span>
                        <span className="font-mono text-[#00e5ff]">
                          {Math.round(cameraShake * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={cameraShake}
                        onChange={(e) => setCameraShake(Number(e.target.value))}
                        className="w-full accent-[#00e5ff]"
                      />
                    </label>
                    <label className="block space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-slate-300">DOF Vignette</span>
                        <span className="font-mono text-violet-300">
                          {Math.round(dofBlurStrength * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={dofBlurStrength}
                        onChange={(e) => setDofBlurStrength(Number(e.target.value))}
                        className="w-full accent-violet-400"
                      />
                    </label>
                  </div>
                </div>
              )}

              {leftTab === 'audio' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-bold text-white">Audio &amp; Combat SFX</h3>
                      <p className="text-[11px] text-slate-400">Add to timeline at Playhead</p>
                    </div>
                    <label className="px-2 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/45 text-[11px] font-semibold text-emerald-300 cursor-pointer shrink-0">
                      + .MP3/.WAV
                      <input
                        type="file"
                        accept="audio/*,.mp3,.wav,.ogg"
                        onChange={handleUploadAudioTrack}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 gap-1.5">
                    {(
                      [
                        ['sword-clash', 'Sword Clash SFX', 'Metallic steel parry ring'],
                        ['gunshot', 'Pulse Rifle Shot', 'Crisp sci-fi SWAT rifle blast'],
                        ['explosion', 'Explosion Boom', 'Heavy deep impact rumble'],
                        ['footsteps', 'Tactical Footsteps', 'Stepped boot thuds'],
                        ['portal-rift', 'Portal Rift Hum', 'Resonant dimensional warp'],
                      ] as Array<[BuiltinSfxKind, string, string]>
                    ).map(([kind, title, desc]) => (
                      <button
                        key={kind}
                        type="button"
                        onClick={() => handleAddBuiltinSfx(kind)}
                        className="p-2 rounded-lg bg-[#181b24] hover:bg-[#202532] border border-emerald-500/30 text-left flex items-center justify-between"
                      >
                        <div>
                          <div className="font-semibold text-emerald-200">{title}</div>
                          <div className="text-[10px] text-slate-400">{desc}</div>
                        </div>
                        <Plus className="w-4 h-4 text-emerald-300" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {leftTab === 'world' && (
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <h3 className="text-xs font-bold text-white">Weapons &amp; Props Spawner</h3>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleSpawnBuiltinProp('swat-rifle')}
                        className="p-2 rounded-lg bg-[#181b24] hover:bg-[#202532] border border-white/[0.08] text-cyan-300 font-semibold text-[11px] flex items-center gap-1"
                      >
                        <Swords className="w-3.5 h-3.5" /> + SWAT Rifle
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSpawnBuiltinProp('riot-shield')}
                        className="p-2 rounded-lg bg-[#181b24] hover:bg-[#202532] border border-white/[0.08] text-emerald-300 font-semibold text-[11px] flex items-center gap-1"
                      >
                        <PackagePlus className="w-3.5 h-3.5" /> + Riot Shield
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSpawnBuiltinProp('portal-core')}
                        className="p-2 rounded-lg bg-[#181b24] hover:bg-[#202532] border border-white/[0.08] text-fuchsia-300 font-semibold text-[11px] flex items-center gap-1"
                      >
                        <PackagePlus className="w-3.5 h-3.5" /> + Portal Core
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSpawnBuiltinProp('demon-greatsword')}
                        className="p-2 rounded-lg bg-[#181b24] hover:bg-[#202532] border border-white/[0.08] text-rose-300 font-semibold text-[11px] flex items-center gap-1"
                      >
                        <Swords className="w-3.5 h-3.5" /> + Demon Blade
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSpawnBuiltinProp('hologram-table')}
                        className="p-2 rounded-lg bg-[#181b24] hover:bg-[#202532] border border-white/[0.08] text-sky-300 font-semibold text-[11px] flex items-center gap-1"
                      >
                        <PackagePlus className="w-3.5 h-3.5" /> + War Table
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSpawnBuiltinProp('drop-pod')}
                        className="p-2 rounded-lg bg-[#181b24] hover:bg-[#202532] border border-white/[0.08] text-cyan-200 font-semibold text-[11px] flex items-center gap-1"
                      >
                        <PackagePlus className="w-3.5 h-3.5" /> + Drop Pod
                      </button>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-white/[0.07] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-200">Built-in Stages &amp; Sky</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const m = buildLalmonirhatBunkerMap();
                            primaryMapRef.current = m;
                            setSchematicMap(m);
                          }}
                          className="text-[11px] text-cyan-300 hover:underline"
                        >
                          Bunker
                        </button>
                        <button
                          type="button"
                          onClick={() => setSchematicMap(buildCityBattlefieldMap())}
                          className="text-[11px] text-amber-300 hover:underline"
                        >
                          City
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const m = buildStarterCourtyardMap();
                            primaryMapRef.current = m;
                            setSchematicMap(m);
                          }}
                          className="text-[11px] text-[#00e5ff] hover:underline"
                        >
                          Reset
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {Object.values(SKY_THEMES).map((theme) => (
                        <button
                          key={theme.id}
                          type="button"
                          onClick={() => {
                            setSkyTheme(theme.id);
                            setTimeOfDay(theme.defaultHour);
                            setSunIntensity(theme.sunIntensity);
                            setAmbientIntensity(theme.ambientIntensity);
                            setFogDensity(theme.fogDensity);
                          }}
                          className={`px-2 py-1.5 rounded-lg border text-left text-[11px] font-semibold ${
                            skyTheme === theme.id
                              ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                              : 'bg-[#181b24] border-white/[0.07] text-slate-300'
                          }`}
                        >
                          {theme.label}
                        </button>
                      ))}
                    </div>

                    <div className="p-2.5 rounded-lg bg-[#0b0d12] border border-white/[0.07] space-y-2">
                      <label className="block space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-slate-300">Sun Hour</span>
                          <span className="font-mono text-amber-300">{timeOfDay.toFixed(1)}h</span>
                        </div>
                        <input
                          type="range"
                          min={6}
                          max={22}
                          step={0.25}
                          value={timeOfDay}
                          onChange={(e) => setTimeOfDay(Number(e.target.value))}
                          className="w-full accent-amber-400"
                        />
                      </label>
                      <label className="block space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-slate-300">Sun Intensity</span>
                          <span className="font-mono text-slate-300">{sunIntensity.toFixed(2)}</span>
                        </div>
                        <input
                          type="range"
                          min={0.2}
                          max={4}
                          step={0.05}
                          value={sunIntensity}
                          onChange={(e) => setSunIntensity(Number(e.target.value))}
                          className="w-full accent-[#00e5ff]"
                        />
                      </label>
                      <label className="block space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-slate-300">Horizon Fog</span>
                          <span className="font-mono text-slate-300">{fogDensity.toFixed(3)}</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={0.04}
                          step={0.001}
                          value={fogDensity}
                          onChange={(e) => setFogDensity(Number(e.target.value))}
                          className="w-full accent-cyan-400"
                        />
                      </label>
                      <label className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-300">Soft Shadows</span>
                        <input
                          type="checkbox"
                          checked={shadowsEnabled}
                          onChange={(e) => setShadowsEnabled(e.target.checked)}
                          className="accent-[#00e5ff]"
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <label className="px-2 py-1 rounded bg-[#181b24] hover:bg-[#202532] border border-white/[0.08] text-[11px] text-slate-200 inline-flex items-center gap-1 cursor-pointer">
                        <ImageIcon className="w-3 h-3 text-emerald-400" />
                        <span>Model .PNG</span>
                        <input
                          type="file"
                          accept=".png,.jpg,.jpeg,.webp"
                          onChange={(e) => handleUploadPngTexture(e, 'selected')}
                          className="hidden"
                        />
                      </label>
                      <label className="px-2 py-1 rounded bg-[#181b24] hover:bg-[#202532] border border-white/[0.08] text-[11px] text-slate-200 inline-flex items-center gap-1 cursor-pointer">
                        <ImageIcon className="w-3 h-3 text-amber-400" />
                        <span>Ground .PNG</span>
                        <input
                          type="file"
                          accept=".png,.jpg,.jpeg,.webp"
                          onChange={(e) => handleUploadPngTexture(e, 'ground')}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}

        {/* CENTER: CapCut 3D Preview Player */}
        <section className="flex-1 min-w-0 flex flex-col bg-[#08090d] overflow-hidden">
          {/* Player Framing & Gizmo Top Bar */}
          <div className="h-9 px-3 bg-[#101218] border-b border-white/[0.06] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setGizmoEnabled((v) => !v)}
                className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${
                  gizmoEnabled
                    ? 'bg-[#00e5ff]/20 border-[#00e5ff]/55 text-[#00e5ff]'
                    : 'bg-[#1a1d26] border-white/[0.08] text-slate-400'
                }`}
              >
                Gizmo {gizmoEnabled ? 'On' : 'Off'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setGizmoEnabled(true);
                  setGizmoMode('translate');
                }}
                className={`p-1 rounded border ${
                  gizmoMode === 'translate'
                    ? 'bg-cyan-500/20 border-cyan-400/55 text-cyan-300'
                    : 'bg-[#1a1d26] border-white/[0.06] text-slate-400'
                }`}
                title="Move Tool"
              >
                <Move className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setGizmoEnabled(true);
                  setGizmoMode('rotate');
                }}
                className={`p-1 rounded border ${
                  gizmoMode === 'rotate'
                    ? 'bg-cyan-500/20 border-cyan-400/55 text-cyan-300'
                    : 'bg-[#1a1d26] border-white/[0.06] text-slate-400'
                }`}
                title="Rotate Tool"
              >
                <RotateCw className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setGizmoEnabled(true);
                  setGizmoMode('scale');
                }}
                className={`p-1 rounded border ${
                  gizmoMode === 'scale'
                    ? 'bg-cyan-500/20 border-cyan-400/55 text-cyan-300'
                    : 'bg-[#1a1d26] border-white/[0.06] text-slate-400'
                }`}
                title="Scale Tool"
              >
                <Maximize2 className="w-3 h-3" />
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              {episodePart.includes('Part 2') && (
                <div className="hidden xl:inline-flex items-center gap-1 mr-1">
                  {[
                    { label: '06:00 Sc6', sec: 360 },
                    { label: '07:15 Sc7', sec: 435 },
                    { label: '08:10 Sc8', sec: 490 },
                    { label: '09:00 Sc9', sec: 540 },
                  ].map((sc) => (
                    <button
                      key={sc.sec}
                      type="button"
                      onClick={() => setTimeImmediate(sc.sec)}
                      className="px-1.5 py-0.5 rounded bg-[#181b24] hover:bg-[#232836] border border-white/[0.08] text-[10px] font-mono text-cyan-300 whitespace-nowrap"
                    >
                      {sc.label}
                    </button>
                  ))}
                </div>
              )}

              <div className="inline-flex rounded bg-[#181b24] p-0.5 border border-white/[0.07]">
                {(['16:9', '2.39:1', '9:16'] as AspectFrameMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      setAspectFrame(mode);
                      if (mode === '2.39:1') setCinemaBars(true);
                    }}
                    className={`px-2 py-0.5 rounded text-[10px] font-mono ${
                      aspectFrame === mode
                        ? 'bg-[#00e5ff] text-slate-950 font-bold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setExpandPlayer((e) => !e)}
                className="p-1 rounded bg-[#181b24] hover:bg-[#222734] border border-white/[0.07] text-slate-300"
                title={expandPlayer ? 'Restore Studio Side Panels' : 'Expand Player'}
              >
                {expandPlayer ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          {/* 3D Cinema Matte Viewport */}
          <div className="flex-1 min-h-[240px] flex items-center justify-center p-2 bg-[#06070a] overflow-hidden">
            <div
              className={`relative w-full h-full flex items-center justify-center overflow-hidden rounded-lg border border-white/[0.08] bg-[#040507] ${
                aspectFrame === '9:16' ? 'max-w-[320px] aspect-[9/16]' : 'max-w-full'
              }`}
            >
              <div ref={mountRef} className="w-full h-full" />

              {effectiveDof > 0.05 && (
                <div
                  style={{
                    background: `radial-gradient(circle, transparent 52%, rgba(4, 7, 12, ${(
                      effectiveDof * 0.62
                    ).toFixed(2)}) 100%)`,
                  }}
                  className="pointer-events-none absolute inset-0"
                />
              )}

              {(cinemaBars || aspectFrame === '2.39:1') && (
                <>
                  <div className="pointer-events-none absolute top-0 left-0 right-0 h-[6.5%] bg-[#030507]" />
                  <div className="pointer-events-none absolute bottom-0 left-0 right-0 h-[6.5%] bg-[#030507]" />
                </>
              )}

              {activeScreenOverlay?.kind === 'location-tag' && (
                <div className="pointer-events-none absolute top-[8.5%] left-4 px-3 py-1.5 bg-[#070c12d9] border border-[#00e5ff]/60 text-[11px] font-mono font-bold text-[#00e5ff] shadow-lg">
                  {activeScreenOverlay.text}
                </div>
              )}

              {activeScreenOverlay?.kind === 'end-card' && (
                <div className="pointer-events-none absolute inset-x-0 top-[38%] py-4 bg-[#04060ac4] border-y border-cyan-500/40 text-center">
                  <div className="text-base sm:text-xl font-display font-extrabold tracking-wide text-sky-300">
                    {activeScreenOverlay.text}
                  </div>
                </div>
              )}

              {activeFadeOpacity > 0.01 && (
                <div
                  style={{ opacity: activeFadeOpacity }}
                  className="pointer-events-none absolute inset-0 bg-black"
                />
              )}

              {activeDialogueCue && (
                <div className="pointer-events-none absolute bottom-[9%] left-1/2 -translate-x-1/2 max-w-[85%] px-4 py-1.5 rounded-lg bg-[#070a0ee8] border border-[#00e5ff]/55 text-center shadow-xl">
                  {activeDialogueCue.speaker && (
                    <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#00e5ff]">
                      {activeDialogueCue.speaker}
                    </div>
                  )}
                  <div className="text-xs sm:text-sm font-semibold text-slate-50 leading-snug">
                    {activeDialogueCue.text}
                  </div>
                </div>
              )}

              {isRecording && (
                <div className="pointer-events-none absolute top-[8%] left-3 px-2.5 py-1 rounded bg-rose-600 text-white text-[11px] font-mono font-bold">
                  REC {formatTimecode(recordElapsedSec, true)} · {exportRes} {exportFps}fps
                </div>
              )}
            </div>
          </div>

          {/* CapCut Player Transport Bar directly beneath the canvas */}
          <div className="h-10 px-3 bg-[#12141a] border-t border-white/[0.06] flex items-center justify-between gap-2 shrink-0">
            <div className="font-mono text-[11px] tabular-nums flex items-center gap-1.5">
              <span className="text-[#00e5ff] font-bold">{formatTimecodeMs(currentTime)}</span>
              <span className="text-slate-600">/</span>
              <span className="text-slate-400">
                {formatTimecode(totalDurationSec, totalDurationSec >= 3600)}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setTimeImmediate(0)}
                className="p-1.5 rounded hover:bg-white/[0.08] text-slate-300"
                title="Jump to Start"
              >
                <SkipBack className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setTimeImmediate(currentTime - 1 / exportFps)}
                className="p-1.5 rounded hover:bg-white/[0.08] text-slate-300"
                title="Previous Frame (←)"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!isPlaying && currentTime >= totalDurationSec - 0.05) setTimeImmediate(0);
                  setIsPlaying((p) => !p);
                }}
                className="h-7 px-3 rounded-full bg-white hover:bg-[#00e5ff] text-slate-950 font-bold text-xs inline-flex items-center gap-1 transition-colors"
                title="Play / Pause (Space)"
              >
                {isPlaying ? (
                  <Pause className="w-3.5 h-3.5 fill-current" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setTimeImmediate(currentTime + 1 / exportFps)}
                className="p-1.5 rounded hover:bg-white/[0.08] text-slate-300"
                title="Next Frame (→)"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setTimeImmediate(0);
                }}
                className="p-1.5 rounded hover:bg-white/[0.08] text-slate-300"
                title="Stop & Rewind"
              >
                <Square className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => setTimeImmediate(totalDurationSec)}
                className="p-1.5 rounded hover:bg-white/[0.08] text-slate-300"
                title="Jump to End"
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIsLooping((l) => !l)}
                className={`p-1.5 rounded border text-xs ${
                  isLooping
                    ? 'bg-[#00e5ff]/15 border-[#00e5ff]/45 text-[#00e5ff]'
                    : 'bg-[#1a1d26] border-white/[0.07] text-slate-400'
                }`}
                title="Loop Playback"
              >
                <Repeat className="w-3.5 h-3.5" />
              </button>
              <select
                value={playbackSpeed}
                onChange={(e) => setPlaybackSpeed(Number(e.target.value))}
                className="h-7 px-1.5 rounded bg-[#0c0e13] border border-white/[0.08] text-[11px] font-mono text-slate-200"
              >
                <option value={0.3}>0.3x</option>
                <option value={0.5}>0.5x</option>
                <option value={1}>1.0x</option>
                <option value={1.5}>1.5x</option>
                <option value={2}>2.0x</option>
              </select>
            </div>
          </div>
        </section>

        {/* RIGHT: CapCut Details & Bone Inspector */}
        {!expandPlayer && (
          <aside className="lg:w-[290px] xl:w-[320px] shrink-0 bg-[#12141a] border-t lg:border-t-0 lg:border-l border-white/[0.07] flex flex-col max-h-[320px] lg:max-h-none overflow-hidden">
            <div className="grid grid-cols-2 border-b border-white/[0.07] bg-[#0e1015] shrink-0">
              <button
                type="button"
                onClick={() => setRightMode('details')}
                className={`py-2.5 text-xs font-semibold border-b-2 transition-colors ${
                  rightMode === 'details'
                    ? 'border-[#00e5ff] text-[#00e5ff] bg-[#161922]'
                    : 'border-transparent text-slate-400 hover:text-slate-100'
                }`}
              >
                Clip Details
              </button>
              <button
                type="button"
                onClick={() => setRightMode('scene')}
                className={`py-2.5 text-xs font-semibold border-b-2 transition-colors ${
                  rightMode === 'scene'
                    ? 'border-[#00e5ff] text-[#00e5ff] bg-[#161922]'
                    : 'border-transparent text-slate-400 hover:text-slate-100'
                }`}
              >
                Scene &amp; Bones
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-3 text-xs">
              {rightMode === 'details' ? (
                selectedActionClip ? (
                  <div className="space-y-3">
                    <div className="p-2.5 rounded-lg bg-[#181b24] border border-[#00e5ff]/40">
                      <div className="text-[10px] font-mono text-[#00e5ff]">ACTION CLIP</div>
                      <div className="font-bold text-sm text-white">
                        @{selectedActionClip.actorName} · {selectedActionClip.kind}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 font-mono">
                      <label className="space-y-1">
                        <span className="text-[10px] text-slate-400">Start (s)</span>
                        <input
                          type="number"
                          step={0.1}
                          min={0}
                          value={selectedActionClip.startSec}
                          onChange={(e) => {
                            const startSec = Math.max(0, Number(e.target.value) || 0);
                            setTimelineActions((prev) =>
                              prev.map((c) =>
                                c.id === selectedActionClip.id
                                  ? {
                                      ...c,
                                      startSec,
                                      endSec: Number((startSec + c.durationSec).toFixed(2)),
                                    }
                                  : c
                              )
                            );
                          }}
                          className="w-full px-2 py-1.5 rounded bg-[#0b0d12] border border-white/[0.1] text-slate-100"
                        />
                      </label>

                      <label className="space-y-1">
                        <span className="text-[10px] text-slate-400">Duration (s)</span>
                        <input
                          type="number"
                          step={0.1}
                          min={0.2}
                          value={selectedActionClip.durationSec}
                          onChange={(e) => {
                            const durationSec = Math.max(0.2, Number(e.target.value) || 0.5);
                            setTimelineActions((prev) =>
                              prev.map((c) =>
                                c.id === selectedActionClip.id
                                  ? {
                                      ...c,
                                      durationSec,
                                      endSec: Number((c.startSec + durationSec).toFixed(2)),
                                    }
                                  : c
                              )
                            );
                          }}
                          className="w-full px-2 py-1.5 rounded bg-[#0b0d12] border border-white/[0.1] text-slate-100"
                        />
                      </label>
                    </div>

                    <label className="block space-y-1">
                      <span className="text-[10px] font-mono text-slate-400">EASING CURVE</span>
                      <select
                        value={selectedActionClip.easing}
                        onChange={(e) => {
                          pushUndo();
                          const easing = e.target.value as EasingCurve;
                          setTimelineActions((prev) =>
                            prev.map((c) =>
                              c.id === selectedActionClip.id ? { ...c, easing } : c
                            )
                          );
                        }}
                        className="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-white/[0.1] text-slate-100"
                      >
                        <option value="ease-in-out">Ease-In-Out (Smooth Cinema)</option>
                        <option value="ease-in">Ease-In</option>
                        <option value="ease-out">Ease-Out</option>
                        <option value="linear">Linear</option>
                      </select>
                    </label>

                    <label className="block space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-slate-300">Cross-Fade Blend</span>
                        <span className="font-mono text-[#00e5ff]">
                          {selectedActionClip.blendSec.toFixed(2)}s
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={selectedActionClip.blendSec}
                        onChange={(e) => {
                          const blendSec = Number(e.target.value);
                          setTimelineActions((prev) =>
                            prev.map((c) =>
                              c.id === selectedActionClip.id ? { ...c, blendSec } : c
                            )
                          );
                        }}
                        className="w-full accent-[#00e5ff]"
                      />
                    </label>

                    <div className="grid grid-cols-2 gap-2 font-mono">
                      <label className="space-y-1">
                        <span className="text-[10px] text-slate-400">Distance</span>
                        <input
                          type="number"
                          step={0.5}
                          value={selectedActionClip.distance}
                          onChange={(e) => {
                            const distance = Number(e.target.value) || 0;
                            setTimelineActions((prev) =>
                              prev.map((c) =>
                                c.id === selectedActionClip.id ? { ...c, distance } : c
                              )
                            );
                          }}
                          className="w-full px-2 py-1 rounded bg-[#0b0d12] border border-white/[0.1] text-slate-100"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[10px] text-slate-400">Turn Deg °</span>
                        <input
                          type="number"
                          step={15}
                          value={selectedActionClip.turnDeg}
                          onChange={(e) => {
                            const turnDeg = Number(e.target.value) || 0;
                            setTimelineActions((prev) =>
                              prev.map((c) =>
                                c.id === selectedActionClip.id ? { ...c, turnDeg } : c
                              )
                            );
                          }}
                          className="w-full px-2 py-1 rounded bg-[#0b0d12] border border-white/[0.1] text-slate-100"
                        />
                      </label>
                    </div>
                  </div>
                ) : selectedCameraClip ? (
                  <div className="space-y-3">
                    <div className="p-2.5 rounded-lg bg-[#181b24] border border-violet-400/45">
                      <div className="text-[10px] font-mono text-violet-300">CAMERA KEYFRAME</div>
                      <div className="font-bold text-sm text-white">{selectedCameraClip.preset}</div>
                    </div>
                    <label className="block space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span>Shake Intensity</span>
                        <span className="font-mono text-violet-300">
                          {Math.round(selectedCameraClip.shakeIntensity * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={selectedCameraClip.shakeIntensity}
                        onChange={(e) => {
                          const shakeIntensity = Number(e.target.value);
                          setTimelineCameras((prev) =>
                            prev.map((c) =>
                              c.id === selectedCameraClip.id ? { ...c, shakeIntensity } : c
                            )
                          );
                        }}
                        className="w-full accent-violet-400"
                      />
                    </label>
                    <label className="block space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span>Depth of Field</span>
                        <span className="font-mono text-[#00e5ff]">
                          {Math.round(selectedCameraClip.dofAmount * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={selectedCameraClip.dofAmount}
                        onChange={(e) => {
                          const dofAmount = Number(e.target.value);
                          setTimelineCameras((prev) =>
                            prev.map((c) =>
                              c.id === selectedCameraClip.id ? { ...c, dofAmount } : c
                            )
                          );
                        }}
                        className="w-full accent-[#00e5ff]"
                      />
                    </label>
                  </div>
                ) : selectedVfxClip ? (
                  <div className="space-y-3">
                    <div className="p-2.5 rounded-lg bg-[#181b24] border border-orange-400/45">
                      <div className="text-[10px] font-mono text-orange-300">VFX TRIGGER</div>
                      <div className="font-bold text-sm text-white">{selectedVfxClip.kind}</div>
                    </div>
                    <label className="block space-y-1">
                      <span className="text-[10px] font-mono text-slate-400">SCALE / POWER</span>
                      <input
                        type="number"
                        step={0.1}
                        min={0.2}
                        max={4}
                        value={selectedVfxClip.intensity}
                        onChange={(e) => {
                          const intensity = Math.max(0.2, Number(e.target.value) || 1);
                          setTimelineVfx((prev) =>
                            prev.map((v) =>
                              v.id === selectedVfxClip.id ? { ...v, intensity } : v
                            )
                          );
                        }}
                        className="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-white/[0.1] text-slate-100"
                      />
                    </label>
                  </div>
                ) : selectedAudioClip ? (
                  <div className="space-y-3">
                    <div className="p-2.5 rounded-lg bg-[#181b24] border border-emerald-400/45">
                      <div className="text-[10px] font-mono text-emerald-300">AUDIO / SFX CLIP</div>
                      <div className="font-bold text-sm text-white truncate">
                        {selectedAudioClip.name}
                      </div>
                    </div>
                    <label className="block space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span>Volume</span>
                        <span className="font-mono text-emerald-300">
                          {Math.round(selectedAudioClip.volume * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={selectedAudioClip.volume}
                        onChange={(e) => {
                          const volume = Number(e.target.value);
                          setAudioTracks((prev) =>
                            prev.map((a) =>
                              a.id === selectedAudioClip.id ? { ...a, volume } : a
                            )
                          );
                        }}
                        className="w-full accent-emerald-400"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setAudioTracks((prev) =>
                          prev.map((a) =>
                            a.id === selectedAudioClip.id ? { ...a, muted: !a.muted } : a
                          )
                        )
                      }
                      className="w-full py-1.5 rounded bg-[#181b24] border border-white/[0.08] text-xs font-semibold flex items-center justify-center gap-1.5"
                    >
                      {selectedAudioClip.muted ? (
                        <>
                          <VolumeX className="w-3.5 h-3.5 text-rose-400" /> Unmute Clip
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-3.5 h-3.5 text-emerald-400" /> Mute Clip
                        </>
                      )}
                    </button>
                  </div>
                ) : (
                  <div className="p-3 rounded-lg bg-[#161922] border border-white/[0.07] space-y-2 text-slate-300">
                    <div className="font-bold text-white">No Clip Selected</div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Click any block on the timeline below to inspect easing curves, cross-fade blending, camera shake, VFX power, or audio volume.
                    </p>
                    <div className="pt-2 border-t border-white/[0.06] text-[10px] font-mono text-slate-400 space-y-1">
                      <div>Space · Play / Pause</div>
                      <div>S · Split Action Clip at Playhead</div>
                      <div>Ctrl+C / Ctrl+V · Copy &amp; Paste</div>
                      <div>Del · Remove Selected Clip</div>
                    </div>
                  </div>
                )
              ) : (
                /* SCENE & BONES TAB */
                <div className="space-y-3">
                  <div className="space-y-1 max-h-40 overflow-y-auto pr-1">
                    {assets.map((asset) => (
                      <div
                        key={asset.id}
                        onClick={() => setSelectedAssetId(asset.id)}
                        className={`p-2 rounded-lg border flex items-center justify-between gap-2 cursor-pointer ${
                          asset.id === selectedAssetId
                            ? 'bg-[#00e5ff]/15 border-[#00e5ff]/60 text-white'
                            : 'bg-[#161922] border-white/[0.06] text-slate-300'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-semibold truncate">{asset.name}</div>
                          <div className="text-[10px] font-mono text-slate-400">
                            {asset.kind}
                            {asset.attachToActorId
                              ? ` · ${asset.attachBone || 'RightHand'}`
                              : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={(ev) => {
                              ev.stopPropagation();
                              setAssets((prev) =>
                                prev.map((x) =>
                                  x.id === asset.id ? { ...x, visible: !x.visible } : x
                                )
                              );
                            }}
                            className="p-1 text-slate-400 hover:text-white"
                          >
                            {asset.visible ? (
                              <Eye className="w-3.5 h-3.5" />
                            ) : (
                              <EyeOff className="w-3.5 h-3.5" />
                            )}
                          </button>
                          {assets.length > 1 && (
                            <button
                              type="button"
                              onClick={(ev) => {
                                ev.stopPropagation();
                                handleRemoveAsset(asset.id);
                              }}
                              className="p-1 text-rose-400 hover:text-rose-300"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {selectedAsset && (
                    <div className="p-2.5 rounded-lg bg-[#161922] border border-white/[0.08] space-y-2.5">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="font-bold text-[#00e5ff] flex items-center gap-1">
                          <Sliders className="w-3.5 h-3.5" />
                          <span>Transform</span>
                        </span>
                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            value={selectedAsset.name}
                            onChange={(e) =>
                              setAssets((prev) =>
                                prev.map((a) =>
                                  a.id === selectedAsset.id ? { ...a, name: e.target.value } : a
                                )
                              )
                            }
                            className="px-2 py-1 rounded bg-[#0b0d12] border border-white/[0.1] text-[11px] font-mono text-white w-24"
                          />
                          <button
                            type="button"
                            onClick={() => handleDuplicateAsset(selectedAsset)}
                            title="Clone Selected Actor or Prop"
                            className="p-1.5 rounded bg-[#0b0d12] hover:bg-slate-800 border border-white/[0.1] text-cyan-300"
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      {selectedAsset.kind === 'bloxd-character' && (
                        <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/[0.06]">
                          <span className="text-[10px] text-slate-400 truncate">
                            Skin: {selectedAsset.customTextureName || 'Default'}
                          </span>
                          <label className="px-2 py-1 rounded bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-[10px] font-semibold text-cyan-200 cursor-pointer whitespace-nowrap">
                            Swap Skin .PNG
                            <input
                              type="file"
                              accept=".png,image/png"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                e.target.value = '';
                                if (f) handleSwapSkinForSelectedAsset(f);
                              }}
                            />
                          </label>
                        </div>
                      )}

                      {(selectedAsset.kind === 'bloxd-character' ||
                        selectedAsset.kind === 'glb-character') && (
                        <div className="space-y-1 pt-1 border-t border-white/[0.06]">
                          <span className="text-[10px] text-slate-400 block">
                            Quick Action at {formatTimecode(currentTime)}
                          </span>
                          <div className="grid grid-cols-3 gap-1">
                            {(
                              [
                                { label: 'Idle', cmd: 'idle pose' },
                                { label: 'Walk', cmd: 'walk forward 3 steps' },
                                { label: 'Run', cmd: 'sprint forward fast' },
                                { label: 'Jump', cmd: 'jump high' },
                                { label: 'Slash', cmd: 'combo slash attack' },
                                { label: 'Wave', cmd: 'wave hand friendly' },
                              ] as const
                            ).map((act) => (
                              <button
                                key={act.label}
                                type="button"
                                onClick={() =>
                                  handleDropActionAtPlayhead(selectedAsset.name, act.cmd)
                                }
                                className="py-1 rounded bg-[#0b0d12] hover:bg-cyan-500/20 border border-white/[0.08] text-[10px] font-semibold text-slate-200 whitespace-nowrap"
                              >
                                + {act.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="grid grid-cols-3 gap-1.5 font-mono text-[11px]">
                        {(['X', 'Y', 'Z'] as const).map((axis, idx) => (
                          <label key={axis} className="space-y-0.5">
                            <span className="text-slate-400 text-[10px]">Pos {axis}</span>
                            <input
                              type="number"
                              step={0.1}
                              value={selectedAsset.position[idx]}
                              onChange={(e) => {
                                const val = Number(e.target.value) || 0;
                                const nextPos = [...selectedAsset.position] as [
                                  number,
                                  number,
                                  number,
                                ];
                                nextPos[idx] = val;
                                updateAssetTransformState(
                                  selectedAsset.id,
                                  nextPos,
                                  selectedAsset.rotationDeg,
                                  selectedAsset.scale
                                );
                              }}
                              className="w-full px-1.5 py-1 rounded bg-[#0b0d12] border border-white/[0.1] text-slate-100"
                            />
                          </label>
                        ))}
                      </div>

                      <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
                        <label className="space-y-0.5">
                          <span className="text-slate-400 text-[10px]">Yaw °</span>
                          <input
                            type="number"
                            step={5}
                            value={selectedAsset.rotationDeg[1]}
                            onChange={(e) => {
                              const rot: [number, number, number] = [
                                selectedAsset.rotationDeg[0],
                                Number(e.target.value) || 0,
                                selectedAsset.rotationDeg[2],
                              ];
                              updateAssetTransformState(
                                selectedAsset.id,
                                selectedAsset.position,
                                rot,
                                selectedAsset.scale
                              );
                            }}
                            className="w-full px-1.5 py-1 rounded bg-[#0b0d12] border border-white/[0.1] text-slate-100"
                          />
                        </label>
                        <label className="space-y-0.5">
                          <span className="text-slate-400 text-[10px]">Scale</span>
                          <input
                            type="number"
                            step={0.05}
                            min={0.05}
                            max={10}
                            value={selectedAsset.scale}
                            onChange={(e) =>
                              updateAssetTransformState(
                                selectedAsset.id,
                                selectedAsset.position,
                                selectedAsset.rotationDeg,
                                Math.max(0.05, Number(e.target.value) || 1)
                              )
                            }
                            className="w-full px-1.5 py-1 rounded bg-[#0b0d12] border border-white/[0.1] text-slate-100"
                          />
                        </label>
                      </div>

                      {(selectedAsset.kind === 'glb-prop' ||
                        selectedAsset.kind === 'builtin-prop') &&
                        actorAssets.length > 0 && (
                          <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-white/[0.06]">
                            <label className="space-y-1">
                              <span className="text-[10px] text-slate-400">Attach to Actor</span>
                              <select
                                value={selectedAsset.attachToActorId || ''}
                                onChange={(e) => {
                                  const targetId = e.target.value || null;
                                  setAssets((prev) =>
                                    prev.map((a) =>
                                      a.id === selectedAsset.id
                                        ? {
                                            ...a,
                                            attachToActorId: targetId,
                                            position: targetId ? [0, 0, 0] : [1.2, 1, 1],
                                          }
                                        : a
                                    )
                                  );
                                }}
                                className="w-full px-1.5 py-1 rounded bg-[#0b0d12] border border-white/[0.1] text-[11px] text-slate-100"
                              >
                                <option value="">World Space</option>
                                {actorAssets.map((act) => (
                                  <option key={act.id} value={act.id}>
                                    {act.name}
                                  </option>
                                ))}
                              </select>
                            </label>

                            <label className="space-y-1">
                              <span className="text-[10px] text-slate-400">Hand Bone</span>
                              <select
                                value={selectedAsset.attachBone || 'RightHand'}
                                onChange={(e) => {
                                  const bone = e.target.value as 'RightHand' | 'LeftHand';
                                  setAssets((prev) =>
                                    prev.map((a) =>
                                      a.id === selectedAsset.id ? { ...a, attachBone: bone } : a
                                    )
                                  );
                                }}
                                className="w-full px-1.5 py-1 rounded bg-[#0b0d12] border border-white/[0.1] text-[11px] text-slate-100"
                              >
                                <option value="RightHand">RightHand Bone</option>
                                <option value="LeftHand">LeftHand Bone</option>
                              </select>
                            </label>
                          </div>
                        )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* 3. BOTTOM FULL-WIDTH CAPCUT MULTI-TRACK TIMELINE */}
      <MultiTrackTimelineDock
        actorNames={actorAssets.map((a) => a.name)}
        hiddenActorNames={hiddenActorNames}
        actionClips={timelineActions}
        cameraCues={timelineCameras}
        vfxCues={timelineVfx}
        audioClips={audioTracks}
        dialogues={parsedDialogues}
        currentTime={currentTime}
        totalDurationSec={totalDurationSec}
        isPlaying={isPlaying}
        exportFps={exportFps}
        customMaxDuration={customMaxDuration}
        selectedItem={selectedTimelineItem}
        onSelectItem={handleSelectTimelineItem}
        onSeek={setTimeImmediate}
        onTogglePlay={() => {
          if (!isPlaying && currentTime >= totalDurationSec - 0.05) setTimeImmediate(0);
          setIsPlaying((p) => !p);
        }}
        onChangeMaxDuration={setCustomMaxDuration}
        onToggleActorVisible={(actorName) =>
          setAssets((prev) =>
            prev.map((a) =>
              a.name.toLowerCase() === actorName.toLowerCase()
                ? { ...a, visible: !a.visible }
                : a
            )
          )
        }
        onQuickAddActionForActor={(actorName) =>
          handleDropActionAtPlayhead(actorName, 'walk forward 3 steps')
        }
        onUpdateActionClips={setTimelineActions}
        onUpdateCameraCues={setTimelineCameras}
        onUpdateVfxCues={setTimelineVfx}
        onUpdateAudioClips={setAudioTracks}
        onPushUndo={pushUndo}
        onUndo={handleUndo}
        canUndo={undoStack.length > 0}
      />
    </div>
  );
};
