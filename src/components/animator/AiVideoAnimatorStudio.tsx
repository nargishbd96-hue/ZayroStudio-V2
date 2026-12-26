import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import JSZip from 'jszip';
import {
  Camera,
  Clapperboard,
  Copy,
  Download,
  FileJson,
  Layers,
  Loader2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
  Volume2,
  Wand2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { createCharacterFromPlayerName } from '../../lib/bloxdCharacter';
import {
  ArticulatedBloxdRig,
  applyCustomSkinToBloxdRig,
  applyPoseToBloxdRig,
  buildArticulatedBloxdActor,
  disposeObjectTree,
} from '../../lib/voxelAnimatorRig';
import { evaluateActorPoseAtTime, type ActorActionClip } from '../../lib/animatorScriptParser';

export interface UploadedSkinAsset {
  id: string;
  name: string;
  dataUrl: string;
}

export interface UploadedTextureAsset {
  id: string;
  name: string;
  dataUrl: string;
}

export interface AiSceneActorDirective {
  slotIndex: number;
  label: string;
  action: 'idle' | 'walk' | 'sprint' | 'attack' | 'jump' | 'wave';
  startX: number;
  startZ: number;
  endX: number;
  endZ: number;
  facingYawDeg?: number;
}

export interface AiSceneSegment {
  startSec: number;
  endSec: number;
  subtitle: string;
  cameraMode: 'orbit' | 'push-in' | 'pan-left' | 'wide-battle' | 'hero-low';
  vfx: 'none' | 'sparks' | 'shockwave' | 'portal' | 'rain';
  actors: AiSceneActorDirective[];
}

export interface AiVideoDirectorPlan {
  title: string;
  lightingTheme: 'daylight' | 'sunset' | 'night' | 'cyber';
  skyHex: string;
  groundHex: string;
  narrationScript: string;
  scenes: AiSceneSegment[];
}

const SAMPLE_PROMPTS = [
  'Two voxel warriors clash over glowing diamond blocks at sunset, jumping and swinging swords before forging peace.',
  'Night stealth raid inside an obsidian bunker — hero sprints past pillars, dodges shockwaves, and celebrates victory.',
  'Epic cyber parkour chase across emerald blocks with portal energy bursting in the finale.',
];

async function shrinkPngToDataUrl(file: Blob, maxPx = 128): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const w = Math.min(maxPx, img.naturalWidth || maxPx);
        const h = Math.min(maxPx, img.naturalHeight || maxPx);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(16, w);
        canvas.height = Math.max(16, h);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const out = canvas.toDataURL('image/png');
        URL.revokeObjectURL(url);
        resolve(out);
      } catch (e) {
        URL.revokeObjectURL(url);
        reject(e);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Invalid image'));
    };
    img.src = url;
  });
}

function buildOfflineDirectorPlan(
  prompt: string,
  durationSec: number,
  skins: UploadedSkinAsset[]
): AiVideoDirectorPlan {
  const heroA = skins[0]?.name || 'Hero_Alpha';
  const heroB = skins[1]?.name || 'Shadow_Rival';
  const count = Math.max(1, skins.length || 2);
  const s1 = Number((durationSec * 0.34).toFixed(1));
  const s2 = Number((durationSec * 0.68).toFixed(1));
  const lower = prompt.toLowerCase();
  const lightingTheme: AiVideoDirectorPlan['lightingTheme'] =
    lower.includes('night') || lower.includes('bunker')
      ? 'night'
      : lower.includes('cyber') || lower.includes('portal')
        ? 'cyber'
        : lower.includes('sunset')
          ? 'sunset'
          : 'daylight';

  return {
    title: prompt.trim().slice(0, 46) || 'Zayro Voxel Chronicle',
    lightingTheme,
    skyHex:
      lightingTheme === 'night'
        ? '#090f1f'
        : lightingTheme === 'sunset'
          ? '#3b1d36'
          : lightingTheme === 'cyber'
            ? '#081b2e'
            : '#38bdf8',
    groundHex: '#1f2937',
    narrationScript: `Heroes enter the voxel arena. ${prompt.slice(0, 90)}. Victory shines over the blocks!`,
    scenes: [
      {
        startSec: 0,
        endSec: s1,
        subtitle: `Scene 1: ${heroA} enters the arena`,
        cameraMode: 'hero-low',
        vfx: 'portal',
        actors: [
          {
            slotIndex: 0,
            label: heroA,
            action: 'walk',
            startX: -4.5,
            startZ: 2.5,
            endX: -1.5,
            endZ: 0.5,
            facingYawDeg: 75,
          },
          ...(count >= 2
            ? [
                {
                  slotIndex: 1,
                  label: heroB,
                  action: 'idle' as const,
                  startX: 3.5,
                  startZ: -0.5,
                  endX: 2.6,
                  endZ: -0.2,
                  facingYawDeg: -95,
                },
              ]
            : []),
        ],
      },
      {
        startSec: s1,
        endSec: s2,
        subtitle: `Scene 2: High-speed action showdown!`,
        cameraMode: 'wide-battle',
        vfx: 'sparks',
        actors: [
          {
            slotIndex: 0,
            label: heroA,
            action: 'attack',
            startX: -1.5,
            startZ: 0.5,
            endX: -0.4,
            endZ: 0,
            facingYawDeg: 90,
          },
          ...(count >= 2
            ? [
                {
                  slotIndex: 1,
                  label: heroB,
                  action: 'sprint' as const,
                  startX: 2.6,
                  startZ: -0.2,
                  endX: 0.6,
                  endZ: 0,
                  facingYawDeg: -90,
                },
              ]
            : []),
        ],
      },
      {
        startSec: s2,
        endSec: durationSec,
        subtitle: `Finale: Triumph in the voxel world`,
        cameraMode: 'orbit',
        vfx: 'shockwave',
        actors: [
          {
            slotIndex: 0,
            label: heroA,
            action: 'jump',
            startX: -0.4,
            startZ: 0,
            endX: 0,
            endZ: 0,
            facingYawDeg: 0,
          },
          ...(count >= 2
            ? [
                {
                  slotIndex: 1,
                  label: heroB,
                  action: 'wave' as const,
                  startX: 0.6,
                  startZ: 0,
                  endX: 2.1,
                  endZ: 0.8,
                  facingYawDeg: -20,
                },
              ]
            : []),
        ],
      },
    ],
  };
}

export const AiVideoAnimatorStudio: React.FC = () => {
  const { isOfflineMode, enterOnlineMode } = useAuth();

  const [skins, setSkins] = useState<UploadedSkinAsset[]>([]);
  const [packTextures, setPackTextures] = useState<UploadedTextureAsset[]>([]);
  const [prompt, setPrompt] = useState(SAMPLE_PROMPTS[0]);
  const [durationSec, setDurationSec] = useState(12);
  const [style, setStyle] = useState('Action Movie');
  const [withVoiceover, setWithVoiceover] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const [directorPlan, setDirectorPlan] = useState<AiVideoDirectorPlan>(() =>
    buildOfflineDirectorPlan(SAMPLE_PROMPTS[0], 12, [])
  );
  const [narrationAudioUrl, setNarrationAudioUrl] = useState<string | null>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);

  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [exportingVideo, setExportingVideo] = useState(false);
  const [freeOrbit, setFreeOrbit] = useState(false);
  const [showDirectorEditor, setShowDirectorEditor] = useState(true);
  const [selectedSceneIdx, setSelectedSceneIdx] = useState(0);
  const [ttsBusy, setTtsBusy] = useState(false);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const planRef = useRef(directorPlan);
  planRef.current = directorPlan;
  const playingRef = useRef(playing);
  playingRef.current = playing;
  const freeOrbitRef = useRef(freeOrbit);
  freeOrbitRef.current = freeOrbit;
  const currentTimeRef = useRef(currentTime);
  currentTimeRef.current = currentTime;
  const durationRef = useRef(durationSec);
  durationRef.current = durationSec;

  const totalPlanDuration = useMemo(() => {
    if (!directorPlan.scenes.length) return durationSec;
    return Math.max(durationSec, directorPlan.scenes[directorPlan.scenes.length - 1].endSec || durationSec);
  }, [directorPlan, durationSec]);

  const activeScene = useMemo(() => {
    return (
      directorPlan.scenes.find((s) => currentTime >= s.startSec && currentTime <= s.endSec) ||
      directorPlan.scenes[directorPlan.scenes.length - 1] ||
      null
    );
  }, [directorPlan, currentTime]);

  const safeSceneIdx = Math.max(0, Math.min(directorPlan.scenes.length - 1, selectedSceneIdx));
  const editingScene = directorPlan.scenes[safeSceneIdx] || null;

  const updateDirectorPlanField = <K extends keyof AiVideoDirectorPlan>(
    field: K,
    value: AiVideoDirectorPlan[K]
  ) => {
    setDirectorPlan((prev) => ({ ...prev, [field]: value }));
  };

  const updateSceneAt = (idx: number, patch: Partial<AiSceneSegment>) => {
    setDirectorPlan((prev) => ({
      ...prev,
      scenes: prev.scenes.map((sc, i) => (i === idx ? { ...sc, ...patch } : sc)),
    }));
  };

  const updateSceneActorAt = (
    sceneIdx: number,
    actorIdx: number,
    patch: Partial<AiSceneActorDirective>
  ) => {
    setDirectorPlan((prev) => ({
      ...prev,
      scenes: prev.scenes.map((sc, i) =>
        i === sceneIdx
          ? {
              ...sc,
              actors: sc.actors.map((act, ai) => (ai === actorIdx ? { ...act, ...patch } : act)),
            }
          : sc
      ),
    }));
  };

  const handleAddScene = () => {
    setDirectorPlan((prev) => {
      const lastEnd = prev.scenes[prev.scenes.length - 1]?.endSec ?? 0;
      const nextDur = 4;
      const newScene: AiSceneSegment = {
        startSec: Number(lastEnd.toFixed(1)),
        endSec: Number((lastEnd + nextDur).toFixed(1)),
        subtitle: `Scene ${prev.scenes.length + 1}: New action beat`,
        cameraMode: 'orbit',
        vfx: 'sparks',
        actors: [
          {
            slotIndex: 0,
            label: skins[0]?.name || 'Hero_Alpha',
            action: 'walk',
            startX: -2,
            startZ: 1,
            endX: 1,
            endZ: 0,
            facingYawDeg: 75,
          },
        ],
      };
      setSelectedSceneIdx(prev.scenes.length);
      return { ...prev, scenes: [...prev.scenes, newScene] };
    });
  };

  const handleDuplicateScene = (idx: number) => {
    setDirectorPlan((prev) => {
      const src = prev.scenes[idx];
      if (!src) return prev;
      const span = Math.max(1, Number((src.endSec - src.startSec).toFixed(1)));
      const lastEnd = prev.scenes[prev.scenes.length - 1]?.endSec ?? src.endSec;
      const copy: AiSceneSegment = {
        ...src,
        startSec: Number(lastEnd.toFixed(1)),
        endSec: Number((lastEnd + span).toFixed(1)),
        subtitle: `${src.subtitle} (Copy)`,
        actors: src.actors.map((a) => ({ ...a })),
      };
      setSelectedSceneIdx(prev.scenes.length);
      return { ...prev, scenes: [...prev.scenes, copy] };
    });
  };

  const handleDeleteScene = (idx: number) => {
    setDirectorPlan((prev) => {
      if (prev.scenes.length <= 1) return prev;
      const nextScenes = prev.scenes.filter((_, i) => i !== idx);
      setSelectedSceneIdx((cur) => Math.max(0, Math.min(nextScenes.length - 1, cur)));
      return { ...prev, scenes: nextScenes };
    });
  };

  const handleAddActorToScene = (sceneIdx: number) => {
    setDirectorPlan((prev) => ({
      ...prev,
      scenes: prev.scenes.map((sc, i) => {
        if (i !== sceneIdx) return sc;
        const usedSlots = new Set(sc.actors.map((a) => a.slotIndex));
        let slotIndex = 0;
        while (usedSlots.has(slotIndex)) slotIndex++;
        const maxActors = Math.max(2, skins.length);
        if (slotIndex >= maxActors) {
          setStatusNote(`Upload more Character Skins on the left to add Actor slot #${slotIndex + 1}.`);
          return sc;
        }
        return {
          ...sc,
          actors: [
            ...sc.actors,
            {
              slotIndex,
              label: skins[slotIndex]?.name || `Fighter_${slotIndex + 1}`,
              action: 'idle',
              startX: slotIndex === 0 ? -2 : 2,
              startZ: 0,
              endX: slotIndex === 0 ? -1 : 1,
              endZ: 0,
              facingYawDeg: slotIndex === 0 ? 75 : -75,
            },
          ],
        };
      }),
    }));
  };

  const handleRemoveActorFromScene = (sceneIdx: number, actorIdx: number) => {
    setDirectorPlan((prev) => ({
      ...prev,
      scenes: prev.scenes.map((sc, i) =>
        i === sceneIdx ? { ...sc, actors: sc.actors.filter((_, ai) => ai !== actorIdx) } : sc
      ),
    }));
  };

  const handlePreviewVoiceOffline = () => {
    if (!directorPlan.narrationScript || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(directorPlan.narrationScript);
    utter.rate = 1.0;
    window.speechSynthesis.speak(utter);
  };

  const handleRegenerateTts = async () => {
    if (!directorPlan.narrationScript.trim()) return;
    if (isOfflineMode) {
      handlePreviewVoiceOffline();
      setStatusNote('Played browser voiceover preview (Switch to Online Mode for Gemini HD Voice).');
      return;
    }
    setTtsBusy(true);
    setErrorMsg(null);
    try {
      const ttsRes = await fetch('/api/ai-animator/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: directorPlan.narrationScript,
          voiceName: 'Charon',
        }),
      });
      const ttsData = (await ttsRes.json().catch(() => ({}))) as {
        ok?: boolean;
        audioBase64?: string;
        error?: string;
      };
      if (ttsRes.ok && ttsData.audioBase64) {
        setNarrationAudioUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          const bytes = Uint8Array.from(atob(ttsData.audioBase64!), (c) => c.charCodeAt(0));
          const blob = new Blob([bytes], { type: 'audio/wav' });
          return URL.createObjectURL(blob);
        });
        setStatusNote('Updated narrator voiceover audio!');
      } else {
        setErrorMsg(ttsData.error || 'Could not generate TTS audio.');
      }
    } catch {
      setErrorMsg('Network error generating narrator audio.');
    } finally {
      setTtsBusy(false);
    }
  };

  const handleExportStoryboardJson = () => {
    const json = JSON.stringify(directorPlan, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(directorPlan.title || 'storyboard').replace(/[^a-z0-9-_]+/gi, '_')}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setStatusNote('Exported editable storyboard .JSON!');
  };

  const handleImportStoryboardJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as AiVideoDirectorPlan;
      if (!parsed || !Array.isArray(parsed.scenes) || parsed.scenes.length === 0) {
        setErrorMsg('Invalid storyboard JSON format.');
        return;
      }
      setDirectorPlan(parsed);
      setSelectedSceneIdx(0);
      setCurrentTime(0);
      currentTimeRef.current = 0;
      setStatusNote(`Loaded storyboard "${parsed.title || file.name}".`);
      setErrorMsg(null);
    } catch {
      setErrorMsg('Failed to read storyboard JSON file.');
    }
  };

  const handleUploadSkins = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    const added: UploadedSkinAsset[] = [];
    for (const f of files.slice(0, 6)) {
      if (!f.name.toLowerCase().endsWith('.png')) continue;
      try {
        const dataUrl = await shrinkPngToDataUrl(f, 128);
        added.push({
          id: `skin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: f.name.replace(/\.png$/i, ''),
          dataUrl,
        });
      } catch {
        // skip unreadable skin
      }
    }
    if (added.length > 0) {
      setSkins((prev) => [...prev, ...added].slice(0, 6));
    }
  };

  const handleUploadTextures = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    const added: UploadedTextureAsset[] = [];
    for (const f of files) {
      const low = f.name.toLowerCase();
      if (low.endsWith('.zip')) {
        try {
          const zip = await JSZip.loadAsync(await f.arrayBuffer());
          const entries = Object.values(zip.files).filter(
            (ze) => !ze.dir && ze.name.toLowerCase().endsWith('.png')
          );
          for (const ze of entries.slice(0, 12)) {
            const blob = await ze.async('blob');
            const dataUrl = await shrinkPngToDataUrl(blob, 64);
            const cleanName = ze.name.split('/').pop() || ze.name;
            added.push({
              id: `tex-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              name: cleanName,
              dataUrl,
            });
          }
        } catch {
          // ignore bad zip
        }
      } else if (low.endsWith('.png')) {
        try {
          const dataUrl = await shrinkPngToDataUrl(f, 64);
          added.push({
            id: `tex-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: f.name,
            dataUrl,
          });
        } catch {
          // skip invalid png
        }
      }
    }
    if (added.length > 0) {
      setPackTextures((prev) => [...prev, ...added].slice(0, 16));
    }
  };

  const handleGenerateVideo = async () => {
    setErrorMsg(null);
    setStatusNote(null);

    if (isOfflineMode) {
      const offlinePlan = buildOfflineDirectorPlan(prompt, durationSec, skins);
      setDirectorPlan(offlinePlan);
      setCurrentTime(0);
      setPlaying(true);
      setStatusNote('Offline Procedural Movie Generated (Switch to Online Mode for Gemini Flash AI).');
      return;
    }

    setGenerating(true);
    setPlaying(false);
    try {
      const res = await fetch('/api/ai-animator/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          durationSec,
          style,
          skins: skins.map((s) => ({ name: s.name, dataUrl: s.dataUrl })),
          resourceTextures: packTextures.slice(0, 6).map((t) => ({ name: t.name, dataUrl: t.dataUrl })),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        plan?: AiVideoDirectorPlan;
        error?: string;
      };

      if (!res.ok || !data.plan) {
        // Graceful fallback if API key is missing while surfacing helpful message
        const fallback = buildOfflineDirectorPlan(prompt, durationSec, skins);
        setDirectorPlan(fallback);
        setErrorMsg(data.error || 'Gemini service unavailable — loaded local storyboard preview.');
        setCurrentTime(0);
        setPlaying(true);
        return;
      }

      setDirectorPlan(data.plan);
      setCurrentTime(0);
      setPlaying(true);
      setStatusNote('Gemini Flash AI directed your 3D voxel video! Press Export .WebM to download.');

      // Optional TTS Narrator Voiceover
      if (withVoiceover && data.plan.narrationScript) {
        try {
          const ttsRes = await fetch('/api/ai-animator/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              text: data.plan.narrationScript,
              voiceName: 'Charon',
            }),
          });
          const ttsData = (await ttsRes.json().catch(() => ({}))) as {
            ok?: boolean;
            audioBase64?: string;
          };
          if (ttsRes.ok && ttsData.audioBase64) {
            setNarrationAudioUrl((prev) => {
              if (prev) URL.revokeObjectURL(prev);
              const bytes = Uint8Array.from(atob(ttsData.audioBase64!), (c) => c.charCodeAt(0));
              const blob = new Blob([bytes], { type: 'audio/wav' });
              return URL.createObjectURL(blob);
            });
          }
        } catch {
          // optional voiceover failure is non-blocking
        }
      }
    } catch {
      const fallback = buildOfflineDirectorPlan(prompt, durationSec, skins);
      setDirectorPlan(fallback);
      setErrorMsg('Network error contacting AI backend — loaded offline storyboard preview.');
      setCurrentTime(0);
      setPlaying(true);
    } finally {
      setGenerating(false);
    }
  };

  // Sync audio playback when timeline restarts/pauses
  useEffect(() => {
    const audio = audioPlayerRef.current;
    if (!audio || !narrationAudioUrl) return;
    if (playing) {
      if (currentTime < 0.25) audio.currentTime = 0;
      void audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  }, [playing, narrationAudioUrl, currentTime]);

  // Build & Drive the Live 3D Voxel Movie Stage
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 880;
    const height = container.clientHeight || 480;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(directorPlan.skyHex || '#0f172a');
    scene.fog = new THREE.FogExp2(directorPlan.skyHex || '#0f172a', 0.025);

    const camera = new THREE.PerspectiveCamera(52, width / height, 0.1, 160);
    camera.position.set(0, 4.2, 10.5);

    const orbit = new OrbitControls(camera, renderer.domElement);
    orbit.target.set(0, 1.3, 0);
    orbit.enableDamping = true;
    orbit.dampingFactor = 0.08;
    orbit.minDistance = 2.5;
    orbit.maxDistance = 24;
    orbit.maxPolarAngle = Math.PI * 0.49;
    orbit.enabled = freeOrbitRef.current;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.9);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff5e4, 1.9);
    sun.position.set(12, 18, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    scene.add(sun);

    // Helper: create pixel-crisp Three Texture from uploaded .PNG dataUrl
    const createdTextures: THREE.Texture[] = [];
    const createdMats: THREE.Material[] = [];
    const createdGeos: THREE.BufferGeometry[] = [];

    const makeTexMat = (texDataUrl: string | undefined, fallbackHex: number, repeat = 1) => {
      const mat = new THREE.MeshStandardMaterial({
        color: texDataUrl ? 0xffffff : fallbackHex,
        roughness: 0.85,
        metalness: 0.05,
      });
      if (texDataUrl) {
        const img = new Image();
        img.onload = () => {
          const tex = new THREE.Texture(img);
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.magFilter = THREE.NearestFilter;
          tex.minFilter = THREE.NearestFilter;
          tex.generateMipmaps = false;
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.RepeatWrapping;
          tex.repeat.set(repeat, repeat);
          tex.needsUpdate = true;
          createdTextures.push(tex);
          mat.map = tex;
          mat.needsUpdate = true;
        };
        img.src = texDataUrl;
      }
      createdMats.push(mat);
      return mat;
    };

    // Ground platform textured with 1st uploaded resource pack PNG (or clean editable ground color)
    const groundGeo = new THREE.PlaneGeometry(24, 24);
    const groundMat = makeTexMat(packTextures[0]?.dataUrl, 0x1e293b, 12);
    const hasCustomGroundTex = Boolean(packTextures[0]?.dataUrl);
    createdGeos.push(groundGeo);
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Textured Resource Pack Props around the Arena (crates, pillars, podiums)
    const propCoords = [
      [-6, 0.5, -5],
      [-6, 1.5, -5],
      [-5, 0.5, -5],
      [6, 0.5, -5],
      [6, 1.5, -5],
      [5, 0.5, -4.5],
      [-5.5, 0.5, 4.5],
      [5.5, 0.5, 4.5],
      [0, 0.5, -6],
      [-1, 0.5, -6],
      [1, 0.5, -6],
      [0, 1.5, -6],
    ];
    const blockGeo = new THREE.BoxGeometry(1, 1, 1);
    createdGeos.push(blockGeo);
    propCoords.forEach(([x, y, z], idx) => {
      const texAsset = packTextures.length > 0 ? packTextures[(idx + 1) % packTextures.length] : undefined;
      const bMat = makeTexMat(texAsset?.dataUrl, idx % 2 === 0 ? 0x334155 : 0x0ea5e9, 1);
      const mesh = new THREE.Mesh(blockGeo, bMat);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
    });

    // Build Articulated 3D Voxel Actors from uploaded Character Skins
    const actorSlotsCount = Math.max(2, skins.length);
    const actorRigs: ArticulatedBloxdRig[] = [];
    for (let i = 0; i < actorSlotsCount; i++) {
      const cfg = createCharacterFromPlayerName(skins[i]?.name || (i === 0 ? 'ZayroYT' : `Fighter_${i + 1}`));
      const rig = buildArticulatedBloxdActor(cfg);
      if (skins[i]?.dataUrl) {
        applyCustomSkinToBloxdRig(rig, skins[i].dataUrl);
      }
      rig.group.position.set((i - 0.5) * 3, 0, 0);
      scene.add(rig.group);
      actorRigs.push(rig);
    }

    // VFX Glow Core (sparks / shockwave / portal)
    const vfxGeo = new THREE.TorusGeometry(1.5, 0.09, 10, 32);
    const vfxMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.75 });
    createdGeos.push(vfxGeo);
    createdMats.push(vfxMat);
    const vfxRing = new THREE.Mesh(vfxGeo, vfxMat);
    vfxRing.rotation.x = Math.PI / 2;
    vfxRing.position.set(0, 0.12, 0);
    vfxRing.visible = false;
    scene.add(vfxRing);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const rw = Math.max(320, entry.contentRect.width);
        const rh = Math.max(240, entry.contentRect.height);
        camera.aspect = rw / rh;
        camera.updateProjectionMatrix();
        renderer.setSize(rw, rh, false);
      }
    });
    resizeObserver.observe(container);

    let rafId = 0;
    let prevNow = performance.now();
    const camTarget = new THREE.Vector3(0, 1.3, 0);
    const basePosVec = new THREE.Vector3();

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      if (document.hidden) {
        prevNow = now;
        return;
      }

      const dt = Math.min(0.05, (now - prevNow) / 1000);
      prevNow = now;

      const plan = planRef.current;
      const totalDur = Math.max(4, plan.scenes[plan.scenes.length - 1]?.endSec || durationRef.current);

      let t = currentTimeRef.current;
      if (playingRef.current) {
        t += dt;
        if (t >= totalDur) {
          t = 0;
        }
        currentTimeRef.current = t;
        setCurrentTime(t);
      }

      const seg =
        plan.scenes.find((s) => t >= s.startSec && t <= s.endSec) ||
        plan.scenes[plan.scenes.length - 1] ||
        null;

      // Update sky, ground & lighting theme dynamically without tearing down WebGL
      if (plan.skyHex) {
        (scene.background as THREE.Color).set(plan.skyHex);
        if (scene.fog instanceof THREE.FogExp2) scene.fog.color.set(plan.skyHex);
      }
      if (!hasCustomGroundTex && plan.groundHex) {
        groundMat.color.set(plan.groundHex);
      }
      sun.color.setHex(
        plan.lightingTheme === 'sunset'
          ? 0xffb37a
          : plan.lightingTheme === 'cyber'
            ? 0x38bdf8
            : 0xfff5e4
      );
      sun.intensity = plan.lightingTheme === 'night' ? 0.95 : 1.9;

      // Animate actors along scene directives using BloxdCut skeletal animator
      if (seg) {
        const segDur = Math.max(0.2, seg.endSec - seg.startSec);
        const segP = Math.max(0, Math.min(1, (t - seg.startSec) / segDur));

        actorRigs.forEach((rig, slotIdx) => {
          const directive = seg.actors.find((a) => a.slotIndex === slotIdx);
          if (!directive) {
            rig.group.visible = false;
            return;
          }
          rig.group.visible = true;
          const px = THREE.MathUtils.lerp(directive.startX, directive.endX, segP);
          const pz = THREE.MathUtils.lerp(directive.startZ, directive.endZ, segP);
          const mappedKind =
            directive.action === 'sprint'
              ? 'run'
              : directive.action === 'attack'
                ? 'combo-slash-3'
                : directive.action;

          const syntheticClip: ActorActionClip = {
            id: `ai-${slotIdx}`,
            actorName: directive.label,
            kind: mappedKind,
            label: directive.action,
            startSec: seg.startSec,
            endSec: seg.endSec,
            durationSec: segDur,
            easing: 'ease-in-out',
            blendSec: 0.2,
            moveDirZ: 0,
            moveDirX: 0,
            distance: 0,
            turnDeg: 0,
            timeScale: 1,
          };
          const pose = evaluateActorPoseAtTime(directive.label, [syntheticClip], t, 0);
          basePosVec.set(px, 0, pz);
          const yawRad = ((directive.facingYawDeg ?? (slotIdx === 0 ? 75 : -75)) * Math.PI) / 180;
          applyPoseToBloxdRig(rig, pose, basePosVec, yawRad, camera.position, 0.28);
        });

        // Camera Choreography vs Free Orbit Camera
        if (freeOrbitRef.current) {
          orbit.enabled = true;
          orbit.update();
        } else {
          orbit.enabled = false;
          if (seg.cameraMode === 'orbit') {
            const ang = t * 0.65;
            camera.position.set(Math.sin(ang) * 9.5, 4.2, Math.cos(ang) * 9.5);
          } else if (seg.cameraMode === 'push-in') {
            camera.position.set(0, 2.8, THREE.MathUtils.lerp(11, 5.4, segP));
          } else if (seg.cameraMode === 'pan-left') {
            camera.position.set(THREE.MathUtils.lerp(5, -5, segP), 3.6, 9.2);
          } else if (seg.cameraMode === 'hero-low') {
            camera.position.set(-2.5, 1.35, 6.2);
          } else {
            camera.position.set(0, 5.2, 11.2);
          }
          camera.lookAt(camTarget);
        }

        // VFX Ring Overlay
        if (seg.vfx && seg.vfx !== 'none') {
          vfxRing.visible = true;
          vfxRing.scale.setScalar(1 + Math.sin(t * 6) * 0.35);
          vfxMat.color.set(
            seg.vfx === 'portal' ? 0xa855f7 : seg.vfx === 'shockwave' ? 0xf59e0b : 0x00e5ff
          );
        } else {
          vfxRing.visible = false;
        }
      }

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      orbit.dispose();
      for (const rig of actorRigs) {
        scene.remove(rig.group);
        disposeObjectTree(rig.group);
      }
      for (const t of createdTextures) t.dispose();
      for (const m of createdMats) m.dispose();
      for (const g of createdGeos) g.dispose();
      envTarget.dispose();
      renderer.dispose();
      rendererRef.current = null;
      container.innerHTML = '';
    };
  }, [skins, packTextures]);

  const handleExportVideo = useCallback(async () => {
    const canvas = rendererRef.current?.domElement;
    if (!canvas || typeof MediaRecorder === 'undefined') {
      setErrorMsg('Video recording is not supported in this browser.');
      return;
    }
    setExportingVideo(true);
    setErrorMsg(null);
    setCurrentTime(0);
    currentTimeRef.current = 0;
    setPlaying(true);

    const stream = canvas.captureStream(30);
    const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';
    const recorder = new MediaRecorder(stream, { mimeType: mime });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(directorPlan.title || 'zayro-ai-video').replace(/[^a-z0-9-_]+/gi, '_')}.webm`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 25_000);
      setExportingVideo(false);
    };

    recorder.start();
    const recordMs = Math.min(25_000, Math.round(totalPlanDuration * 1000));
    window.setTimeout(() => {
      if (recorder.state === 'recording') recorder.stop();
    }, recordMs);
  }, [directorPlan.title, totalPlanDuration]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-full">
      {/* LEFT PANEL: Resource Pack Textures + Character Skins + Gemini Prompt */}
      <div className="lg:col-span-4 space-y-4 bg-[#14171f] border border-white/[0.08] rounded-2xl p-4 overflow-y-auto">
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#00e5ff]/20 border border-[#00e5ff]/40 flex items-center justify-center">
              <Wand2 className="w-4 h-4 text-[#00e5ff]" />
            </div>
            <div>
              <h2 className="text-sm font-black text-white">AI Video Animator</h2>
              <p className="text-[11px] text-slate-400">Powered by Gemini Flash</p>
            </div>
          </div>
          {isOfflineMode && (
            <button
              type="button"
              onClick={enterOnlineMode}
              className="px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 text-[10px] font-bold"
            >
              Go Online
            </button>
          )}
        </div>

        {/* 1. Upload Character Skins */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
              <UserPlus className="w-3.5 h-3.5 text-cyan-400" />
              Character Skins (.PNG)
            </span>
            <label className="px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-500/40 text-cyan-300 text-[11px] font-bold cursor-pointer hover:bg-cyan-500/25 inline-flex items-center gap-1">
              <Upload className="w-3 h-3" /> Add Skins
              <input type="file" accept=".png" multiple onChange={(e) => void handleUploadSkins(e)} className="hidden" />
            </label>
          </div>
          {skins.length === 0 ? (
            <p className="text-[11px] text-slate-500 bg-[#0c0e13] border border-white/[0.06] rounded-lg p-2.5">
              Optional: Upload 64×64 Minecraft/Bloxd character `.png` skins or leave blank for built-in Heroes.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {skins.map((s) => (
                <div key={s.id} className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#0c0e13] border border-white/[0.08]">
                  <img src={s.dataUrl} alt={s.name} className="w-6 h-6 rounded" style={{ imageRendering: 'pixelated' }} />
                  <span className="text-[11px] text-slate-200 max-w-[85px] truncate">{s.name}</span>
                  <button type="button" onClick={() => setSkins((p) => p.filter((x) => x.id !== s.id))} className="text-slate-500 hover:text-rose-400">
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 2. Upload Minecraft Resource Pack Textures */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-emerald-400" />
              Resource Pack Textures (.PNG / .ZIP)
            </span>
            <label className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-[11px] font-bold cursor-pointer hover:bg-emerald-500/25 inline-flex items-center gap-1">
              <Plus className="w-3 h-3" /> Upload Pack
              <input type="file" accept=".png,.zip" multiple onChange={(e) => void handleUploadTextures(e)} className="hidden" />
            </label>
          </div>
          {packTextures.length === 0 ? (
            <p className="text-[11px] text-slate-500 bg-[#0c0e13] border border-white/[0.06] rounded-lg p-2.5">
              Upload Minecraft `.png` block textures (`grass.png`, `stone.png`) or a `.zip` pack to style the 3D movie world!
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {packTextures.map((t) => (
                <div key={t.id} className="relative group" title={t.name}>
                  <img
                    src={t.dataUrl}
                    alt={t.name}
                    className="w-8 h-8 rounded border border-white/[0.12] bg-slate-900"
                    style={{ imageRendering: 'pixelated' }}
                  />
                  <button
                    type="button"
                    onClick={() => setPackTextures((p) => p.filter((x) => x.id !== t.id))}
                    className="hidden group-hover:flex absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-600 text-white text-[9px] items-center justify-center"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 3. Prompt & Director Settings */}
        <div className="space-y-2 pt-2 border-t border-white/[0.08]">
          <label className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
            <Clapperboard className="w-3.5 h-3.5 text-amber-400" />
            Animation Story Prompt
          </label>
          <textarea
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Describe your Minecraft/Bloxd animated video scene..."
            className="w-full rounded-xl bg-[#0c0e13] border border-white/[0.1] p-2.5 text-xs text-slate-100 placeholder:text-slate-500"
          />
          <div className="flex flex-wrap gap-1">
            {SAMPLE_PROMPTS.map((sp, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setPrompt(sp)}
                className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300"
              >
                Idea {idx + 1}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Duration</span>
              <select
                value={durationSec}
                onChange={(e) => setDurationSec(Number(e.target.value))}
                className="w-full rounded-lg bg-[#0c0e13] border border-white/[0.1] px-2.5 py-1.5 text-xs text-slate-200"
              >
                <option value={8}>8 Seconds</option>
                <option value={12}>12 Seconds</option>
                <option value={18}>18 Seconds</option>
                <option value={24}>24 Seconds</option>
              </select>
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Movie Style</span>
              <select
                value={style}
                onChange={(e) => setStyle(e.target.value)}
                className="w-full rounded-lg bg-[#0c0e13] border border-white/[0.1] px-2.5 py-1.5 text-xs text-slate-200"
              >
                <option value="Action Movie">Action Movie</option>
                <option value="Cinematic Drama">Cinematic Drama</option>
                <option value="Parkour Chase">Parkour Chase</option>
                <option value="Comedy Skit">Comedy Skit</option>
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-300 pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={withVoiceover}
              onChange={(e) => setWithVoiceover(e.target.checked)}
              className="rounded border-slate-600"
            />
            Generate AI Narrator Voiceover (Gemini TTS)
          </label>

          <button
            type="button"
            disabled={generating}
            onClick={() => void handleGenerateVideo()}
            className="w-full py-2.5 rounded-xl bg-[#00e5ff] hover:bg-cyan-300 text-slate-950 font-black text-xs flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Directing with Gemini Flash...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Generate AI Video (Gemini Flash)
              </>
            )}
          </button>

          {errorMsg && (
            <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/35 text-[11px] text-amber-200">
              {errorMsg}
            </div>
          )}
          {statusNote && (
            <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/35 text-[11px] text-emerald-200">
              {statusNote}
            </div>
          )}
        </div>
      </div>

      {/* RIGHT STAGE: Live 3D Voxel Video Preview + Controls + Export */}
      <div className="lg:col-span-8 flex flex-col gap-3 min-h-[520px]">
        <div className="relative flex-1 min-h-[380px] rounded-2xl border border-white/[0.08] bg-[#090d16] overflow-hidden">
          <div ref={mountRef} className="w-full h-full" />

          {/* Movie Title Tag */}
          <div className="pointer-events-none absolute top-3 left-3 px-3 py-1.5 rounded-lg bg-black/70 border border-white/10">
            <div className="text-xs font-black text-white">{directorPlan.title}</div>
            <div className="text-[10px] text-cyan-300">
              {directorPlan.lightingTheme.toUpperCase()} • {activeScene?.cameraMode.toUpperCase() || 'CAM'}
            </div>
          </div>

          {/* Subtitle Overlay */}
          {activeScene?.subtitle && (
            <div className="pointer-events-none absolute bottom-4 inset-x-6 flex justify-center">
              <div className="px-4 py-2 rounded-xl bg-black/80 border border-white/15 text-xs sm:text-sm font-bold text-white text-center shadow-xl">
                {activeScene.subtitle}
              </div>
            </div>
          )}
        </div>

        {/* Playback & Export Controls */}
        <div className="bg-[#14171f] border border-white/[0.08] rounded-2xl p-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                className="px-3.5 py-2 rounded-xl bg-[#00e5ff] text-slate-950 font-black text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {playing ? 'Pause' : 'Play'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setCurrentTime(0);
                  currentTimeRef.current = 0;
                  setPlaying(true);
                }}
                className="p-2 rounded-xl bg-slate-800 border border-white/[0.08] text-slate-300 hover:text-white"
                title="Restart Video"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setFreeOrbit((v) => !v)}
                className={`px-2.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap ${
                  freeOrbit
                    ? 'bg-[#00e5ff]/20 border-[#00e5ff]/60 text-[#99f6ff]'
                    : 'bg-slate-800 border-white/[0.08] text-slate-300 hover:text-white'
                }`}
                title="Toggle mouse drag to freely orbit 3D stage"
              >
                <Camera className="w-3.5 h-3.5" />
                {freeOrbit ? 'Orbit Camera: ON' : 'Auto Camera'}
              </button>
              <button
                type="button"
                onClick={() => setShowDirectorEditor((v) => !v)}
                className={`px-2.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap ${
                  showDirectorEditor
                    ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                    : 'bg-slate-800 border-white/[0.08] text-slate-300 hover:text-white'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Edit Scenes
              </button>
              <span className="text-xs font-mono text-slate-300 px-1.5 tabular-nums">
                {currentTime.toFixed(1)}s / {totalPlanDuration.toFixed(1)}s
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {narrationAudioUrl && (
                <audio ref={audioPlayerRef} src={narrationAudioUrl} controls className="h-8 max-w-[180px]" />
              )}
              <button
                type="button"
                onClick={handleExportStoryboardJson}
                className="px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/[0.08] text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                title="Export editable Storyboard JSON"
              >
                <FileJson className="w-3.5 h-3.5 text-amber-400" />
                Export JSON
              </button>
              <label className="px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/[0.08] text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                <Upload className="w-3.5 h-3.5 text-cyan-400" />
                Import JSON
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={(e) => void handleImportStoryboardJson(e)}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                disabled={exportingVideo}
                onClick={() => void handleExportVideo()}
                className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs inline-flex items-center gap-1.5 disabled:opacity-60 whitespace-nowrap"
              >
                {exportingVideo ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Recording .WebM...
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5" /> Export Video (.WebM)
                  </>
                )}
              </button>
            </div>
          </div>

          <input
            type="range"
            min={0}
            max={totalPlanDuration}
            step={0.1}
            value={Math.min(currentTime, totalPlanDuration)}
            onChange={(e) => {
              const v = Number(e.target.value);
              setCurrentTime(v);
              currentTimeRef.current = v;
            }}
            className="w-full accent-[#00e5ff]"
          />

          {/* Scene Storyboard Strip */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Scenes ({directorPlan.scenes.length})
            </span>
            <button
              type="button"
              onClick={handleAddScene}
              className="px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-200 text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap"
            >
              <Plus className="w-3 h-3" /> Add Scene
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {directorPlan.scenes.map((sc, idx) => {
              const isCur = currentTime >= sc.startSec && currentTime <= sc.endSec;
              const isEditing = safeSceneIdx === idx;
              return (
                <div
                  key={idx}
                  onClick={() => {
                    setSelectedSceneIdx(idx);
                    setCurrentTime(sc.startSec + 0.05);
                    currentTimeRef.current = sc.startSec + 0.05;
                  }}
                  className={`p-2 rounded-xl border text-left transition-colors cursor-pointer ${
                    isEditing
                      ? 'bg-[#00e5ff]/15 border-[#00e5ff]/70'
                      : isCur
                        ? 'bg-emerald-500/10 border-emerald-400/50'
                        : 'bg-[#0c0e13] border-white/[0.06] hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-mono text-cyan-300">
                    <span>Scene {idx + 1}</span>
                    <span>
                      {sc.startSec}s–{sc.endSec}s
                    </span>
                  </div>
                  <div className="text-[11px] font-semibold text-slate-200 truncate mt-0.5">
                    {sc.subtitle}
                  </div>
                </div>
              );
            })}
          </div>

          {/* LIVE DIRECTOR & SCENE EDITOR */}
          {showDirectorEditor && (
            <div className="pt-3 border-t border-white/[0.08] space-y-3">
              {/* World & Movie Settings */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <label className="sm:col-span-2 space-y-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Movie Title</span>
                  <input
                    type="text"
                    value={directorPlan.title}
                    onChange={(e) => updateDirectorPlanField('title', e.target.value)}
                    className="w-full h-8 rounded-lg bg-[#0c0e13] border border-white/[0.1] px-2.5 text-xs text-slate-100"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Lighting</span>
                  <select
                    value={directorPlan.lightingTheme}
                    onChange={(e) =>
                      updateDirectorPlanField(
                        'lightingTheme',
                        e.target.value as AiVideoDirectorPlan['lightingTheme']
                      )
                    }
                    className="w-full h-8 rounded-lg bg-[#0c0e13] border border-white/[0.1] px-2 text-xs text-slate-100"
                  >
                    <option value="daylight">Daylight</option>
                    <option value="sunset">Sunset</option>
                    <option value="night">Night</option>
                    <option value="cyber">Cyber</option>
                  </select>
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <label className="space-y-1">
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Sky</span>
                    <input
                      type="color"
                      value={directorPlan.skyHex || '#0f172a'}
                      onChange={(e) => updateDirectorPlanField('skyHex', e.target.value)}
                      className="w-full h-8 rounded bg-[#0c0e13] border border-white/[0.1] cursor-pointer p-0.5"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Ground</span>
                    <input
                      type="color"
                      value={directorPlan.groundHex || '#1f2937'}
                      onChange={(e) => updateDirectorPlanField('groundHex', e.target.value)}
                      className="w-full h-8 rounded bg-[#0c0e13] border border-white/[0.1] cursor-pointer p-0.5"
                    />
                  </label>
                </div>
              </div>

              {/* Narrator Script Editor + Audio Preview */}
              <div className="rounded-xl bg-[#0c0e13] border border-white/[0.06] p-2.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5">
                    <Volume2 className="w-3.5 h-3.5 text-cyan-400" />
                    Narrator Voiceover Script
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handlePreviewVoiceOffline}
                      className="h-7 px-2.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-white/[0.08] text-[11px] font-semibold text-slate-200 whitespace-nowrap"
                    >
                      Speak Preview
                    </button>
                    <button
                      type="button"
                      disabled={ttsBusy}
                      onClick={() => void handleRegenerateTts()}
                      className="h-7 px-2.5 rounded-md bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-[11px] font-semibold text-cyan-200 disabled:opacity-50 whitespace-nowrap"
                    >
                      {ttsBusy ? 'Generating...' : 'Regen AI Voice'}
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  value={directorPlan.narrationScript}
                  onChange={(e) => updateDirectorPlanField('narrationScript', e.target.value)}
                  className="w-full h-8 rounded-lg bg-[#14171f] border border-white/[0.08] px-2.5 text-xs text-slate-100"
                />
              </div>

              {/* Selected Scene Properties & Actors */}
              {editingScene && (
                <div className="rounded-xl bg-[#0c0e13] border border-white/[0.06] p-3 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#00e5ff]">
                      Editing Scene {safeSceneIdx + 1}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleDuplicateScene(safeSceneIdx)}
                        className="h-7 px-2 rounded bg-slate-800 hover:bg-slate-700 border border-white/[0.08] text-[11px] text-slate-200 inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <Copy className="w-3 h-3" /> Duplicate
                      </button>
                      <button
                        type="button"
                        disabled={directorPlan.scenes.length <= 1}
                        onClick={() => handleDeleteScene(safeSceneIdx)}
                        className="h-7 px-2 rounded bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-[11px] text-rose-300 disabled:opacity-40 inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <Trash2 className="w-3 h-3" /> Delete
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-6 gap-2">
                    <label className="sm:col-span-2 space-y-1">
                      <span className="text-[10px] text-slate-400">Subtitle</span>
                      <input
                        type="text"
                        value={editingScene.subtitle}
                        onChange={(e) => updateSceneAt(safeSceneIdx, { subtitle: e.target.value })}
                        className="w-full h-7 rounded bg-[#14171f] border border-white/[0.08] px-2 text-xs text-slate-100"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-400">Start (s)</span>
                      <input
                        type="number"
                        step={0.5}
                        min={0}
                        value={editingScene.startSec}
                        onChange={(e) =>
                          updateSceneAt(safeSceneIdx, { startSec: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="w-full h-7 rounded bg-[#14171f] border border-white/[0.08] px-2 text-xs font-mono text-slate-100"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-400">End (s)</span>
                      <input
                        type="number"
                        step={0.5}
                        min={0.5}
                        value={editingScene.endSec}
                        onChange={(e) =>
                          updateSceneAt(safeSceneIdx, {
                            endSec: Math.max(editingScene.startSec + 0.5, Number(e.target.value) || 1),
                          })
                        }
                        className="w-full h-7 rounded bg-[#14171f] border border-white/[0.08] px-2 text-xs font-mono text-slate-100"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-400">Camera</span>
                      <select
                        value={editingScene.cameraMode}
                        onChange={(e) =>
                          updateSceneAt(safeSceneIdx, {
                            cameraMode: e.target.value as AiSceneSegment['cameraMode'],
                          })
                        }
                        className="w-full h-7 rounded bg-[#14171f] border border-white/[0.08] px-1.5 text-xs text-slate-100"
                      >
                        <option value="orbit">Orbit</option>
                        <option value="push-in">Push-In</option>
                        <option value="pan-left">Pan Left</option>
                        <option value="wide-battle">Wide Battle</option>
                        <option value="hero-low">Hero Low</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-400">VFX</span>
                      <select
                        value={editingScene.vfx}
                        onChange={(e) =>
                          updateSceneAt(safeSceneIdx, { vfx: e.target.value as AiSceneSegment['vfx'] })
                        }
                        className="w-full h-7 rounded bg-[#14171f] border border-white/[0.08] px-1.5 text-xs text-slate-100"
                      >
                        <option value="none">None</option>
                        <option value="sparks">Sparks</option>
                        <option value="shockwave">Shockwave</option>
                        <option value="portal">Portal</option>
                        <option value="rain">Rain</option>
                      </select>
                    </label>
                  </div>

                  {/* Scene Actors Choreography List */}
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-slate-300">
                        Actors in Scene ({editingScene.actors.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => handleAddActorToScene(safeSceneIdx)}
                        className="px-2 py-0.5 rounded bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-[10px] font-bold text-emerald-200 inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <Plus className="w-3 h-3" /> Add Actor
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      {editingScene.actors.map((act, actorIdx) => (
                        <div
                          key={`${act.slotIndex}-${actorIdx}`}
                          className="grid grid-cols-2 sm:grid-cols-8 gap-1.5 items-center bg-[#14171f] border border-white/[0.06] rounded-lg p-2 text-[11px]"
                        >
                          <input
                            type="text"
                            value={act.label}
                            onChange={(e) =>
                              updateSceneActorAt(safeSceneIdx, actorIdx, { label: e.target.value })
                            }
                            className="h-7 rounded bg-[#0c0e13] border border-white/[0.08] px-2 text-slate-100 sm:col-span-2"
                            title="Actor Label"
                          />
                          <select
                            value={act.action}
                            onChange={(e) =>
                              updateSceneActorAt(safeSceneIdx, actorIdx, {
                                action: e.target.value as AiSceneActorDirective['action'],
                              })
                            }
                            className="h-7 rounded bg-[#0c0e13] border border-white/[0.08] px-1.5 text-slate-100"
                          >
                            <option value="idle">Idle</option>
                            <option value="walk">Walk</option>
                            <option value="sprint">Sprint</option>
                            <option value="attack">Attack</option>
                            <option value="jump">Jump</option>
                            <option value="wave">Wave</option>
                          </select>
                          <input
                            type="number"
                            step={0.5}
                            value={act.startX}
                            onChange={(e) =>
                              updateSceneActorAt(safeSceneIdx, actorIdx, {
                                startX: Number(e.target.value) || 0,
                              })
                            }
                            className="h-7 rounded bg-[#0c0e13] border border-white/[0.08] px-1.5 font-mono text-slate-100"
                            title="Start X"
                          />
                          <input
                            type="number"
                            step={0.5}
                            value={act.startZ}
                            onChange={(e) =>
                              updateSceneActorAt(safeSceneIdx, actorIdx, {
                                startZ: Number(e.target.value) || 0,
                              })
                            }
                            className="h-7 rounded bg-[#0c0e13] border border-white/[0.08] px-1.5 font-mono text-slate-100"
                            title="Start Z"
                          />
                          <input
                            type="number"
                            step={0.5}
                            value={act.endX}
                            onChange={(e) =>
                              updateSceneActorAt(safeSceneIdx, actorIdx, {
                                endX: Number(e.target.value) || 0,
                              })
                            }
                            className="h-7 rounded bg-[#0c0e13] border border-white/[0.08] px-1.5 font-mono text-slate-100"
                            title="End X"
                          />
                          <input
                            type="number"
                            step={15}
                            value={act.facingYawDeg ?? 0}
                            onChange={(e) =>
                              updateSceneActorAt(safeSceneIdx, actorIdx, {
                                facingYawDeg: Number(e.target.value) || 0,
                              })
                            }
                            className="h-7 rounded bg-[#0c0e13] border border-white/[0.08] px-1.5 font-mono text-slate-100"
                            title="Yaw Deg"
                          />
                          <div className="flex justify-end">
                            <button
                              type="button"
                              onClick={() => handleRemoveActorFromScene(safeSceneIdx, actorIdx)}
                              className="h-7 w-7 rounded bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 inline-flex items-center justify-center"
                              title="Remove Actor from Scene"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
