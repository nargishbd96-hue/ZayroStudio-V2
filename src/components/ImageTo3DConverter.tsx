import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Archive,
  Box,
  CheckCircle2,
  Download,
  Grid3x3,
  ImagePlus,
  Move,
  RotateCcw,
  RotateCw,
  Shield,
  Sparkles,
  Sword,
  User,
} from 'lucide-react';
import { BatchVoxelGlbPanel } from './BatchVoxelGlbPanel';
import { BlockbenchModelEditor } from './BlockbenchModelEditor';
import {
  buildMinecraftSkinRigModel,
  buildVoxelExtrudeModel,
  ConverterMode,
  createSamplePreset,
  detectMinecraftSkin,
  exportObjectAsGlb,
  formatBytes,
  GeneratedModelResult,
  LoadedImageSource,
  loadImageFromFile,
  SamplePresetId,
  sanitizeGlbFileName,
  SkinArmStyle,
  VoxelDepthMode,
} from '../lib/imageToVoxelGlb';

export interface BlockbenchHandoffPayload {
  source: LoadedImageSource;
  modelName: string;
  options: {
    resolution: number;
    depthMode: VoxelDepthMode;
    thickness: number;
    alphaThreshold: number;
    removeBackground: boolean;
    bgTolerance: number;
    roughness: number;
    metalness: number;
  };
}

interface ImageTo3DConverterProps {
  onOpenAnimator?: () => void;
  fullHeight?: boolean;
  onEditInBlockbench?: (payload: BlockbenchHandoffPayload) => void;
}

const RESOLUTIONS = [16, 24, 32, 48, 64] as const;

export const SingleImageTo3DConverter: React.FC<ImageTo3DConverterProps> = ({
  onOpenAnimator,
  fullHeight = false,
  onEditInBlockbench,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const currentModelRef = useRef<GeneratedModelResult | null>(null);
  const sceneRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    controls: OrbitControls;
    modelHolder: THREE.Group;
    requestRender: () => void;
    isSoftwareGl: boolean;
    autoRotate: boolean;
    setAutoRotate: (on: boolean) => void;
    resetView: () => void;
  } | null>(null);

  const [source, setSource] = useState<LoadedImageSource | null>(null);
  const [activePreset, setActivePreset] = useState<SamplePresetId | null>('sword');
  const [isDragging, setIsDragging] = useState(false);

  // Mode & Export options
  const [mode, setMode] = useState<ConverterMode>('auto');
  const [detectedAsSkin, setDetectedAsSkin] = useState(false);
  const [modelName, setModelName] = useState('cyber_diamond_sword');

  // Voxel extrusion settings
  const [resolution, setResolution] = useState<number>(32);
  const [depthMode, setDepthMode] = useState<VoxelDepthMode>('beveled');
  const [thickness, setThickness] = useState<number>(3);
  const [alphaThreshold, setAlphaThreshold] = useState<number>(40);
  const [removeBackground, setRemoveBackground] = useState<boolean>(true);
  const [bgTolerance, setBgTolerance] = useState<number>(18);
  const [roughness, setRoughness] = useState<number>(0.72);
  const [metalness, setMetalness] = useState<number>(0.08);

  // Minecraft skin rig settings
  const [armStyle, setArmStyle] = useState<SkinArmStyle>('classic');
  const [showOverlay, setShowOverlay] = useState<boolean>(true);
  const [heroPose, setHeroPose] = useState<boolean>(false);

  // Preview toolbar state
  const [wireframe, setWireframe] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [previewThumb, setPreviewThumb] = useState<string | null>(null);
  const [stats, setStats] = useState<{
    modeUsed: 'voxel' | 'skin';
    voxelCount: number;
    triangleCount: number;
    widthUnits: number;
    heightUnits: number;
    depthUnits: number;
  } | null>(null);

  const [isExporting, setIsExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const effectiveMode: 'voxel' | 'skin' =
    mode === 'auto' ? (detectedAsSkin ? 'skin' : 'voxel') : mode;

  // Load initial starter sample so the viewport looks alive immediately
  useEffect(() => {
    let cancelled = false;
    createSamplePreset('sword')
      .then((src) => {
        if (cancelled) return;
        setSource(src);
        setDetectedAsSkin(detectMinecraftSkin(src.image));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Initialize Three.js preview viewport with RoomEnvironment + software-GL guard + on-demand render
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

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0c1118');
    scene.fog = new THREE.Fog('#0c1118', 11, 24);

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.05, 80);
    camera.position.set(2.4, 2.0, 3.6);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    // RoomEnvironment for clean PBR reflections on metallic/glossy voxels
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.72;
    roomEnv.dispose();
    pmrem.dispose();

    // Subtle balanced lighting rig
    const hemi = new THREE.HemisphereLight('#d9eeff', '#1a2230', 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#ffffff', 2.2);
    keyLight.position.set(4.5, 6.5, 4.5);
    keyLight.castShadow = !isSoftwareGl;
    if (!isSoftwareGl) {
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0004;
      keyLight.shadow.normalBias = 0.025;
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 20;
      keyLight.shadow.camera.left = -3.5;
      keyLight.shadow.camera.right = 3.5;
      keyLight.shadow.camera.top = 3.5;
      keyLight.shadow.camera.bottom = -1.5;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#38bdf8', 0.9);
    rimLight.position.set(-4, 3, -4);
    scene.add(rimLight);

    // Ground disc & crisp voxel grid
    const floorGeom = new THREE.CircleGeometry(8.5, 48);
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#111824',
      roughness: 0.92,
      metalness: 0.06,
    });
    const floor = new THREE.Mesh(floorGeom, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.004;
    floor.receiveShadow = !isSoftwareGl;
    scene.add(floor);

    const grid = new THREE.GridHelper(10, 20, '#1f3a4d', '#152330');
    grid.position.y = 0.001;
    scene.add(grid);

    const modelHolder = new THREE.Group();
    scene.add(modelHolder);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.05, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 1.2;
    controls.maxDistance = 10;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.autoRotate = false;
    controls.autoRotateSpeed = 1.3;
    controls.update();

    let disposed = false;
    let rafId = 0;
    let needsRender = true;
    let pendingAutoRotate = false;
    const rawGl = renderer.getContext();
    let fence: WebGLSync | null = null;

    const renderFrame = () => {
      rafId = 0;
      if (disposed) return;

      if (isSoftwareGl && fence && rawGl instanceof WebGL2RenderingContext) {
        const status = rawGl.clientWaitSync(fence, 0, 0);
        if (status === rawGl.TIMEOUT_EXPIRED) {
          rafId = window.requestAnimationFrame(renderFrame);
          return;
        }
        rawGl.deleteSync(fence);
        fence = null;
      }

      if (pendingAutoRotate && !isSoftwareGl) {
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

      if (isSoftwareGl && rawGl instanceof WebGL2RenderingContext) {
        fence = rawGl.fenceSync(rawGl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        rawGl.flush();
      }

      if (pendingAutoRotate && !isSoftwareGl) {
        needsRender = true;
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    const requestRender = () => {
      needsRender = true;
      if (!rafId && !disposed) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    const setAutoRotateInternal = (on: boolean) => {
      pendingAutoRotate = on && !isSoftwareGl;
      controls.autoRotate = pendingAutoRotate;
      requestRender();
    };

    const resetView = () => {
      camera.position.set(2.4, 2.0, 3.6);
      controls.target.set(0, 1.05, 0);
      controls.update();
      requestRender();
    };

    controls.addEventListener('change', requestRender);

    const onResize = () => {
      if (disposed) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      requestRender();
    };

    const observer = new ResizeObserver(onResize);
    observer.observe(container);

    // Attach already-built model if effect ran after model effect
    if (currentModelRef.current) {
      modelHolder.add(currentModelRef.current.group);
    }

    sceneRef.current = {
      scene,
      camera,
      renderer,
      controls,
      modelHolder,
      requestRender,
      isSoftwareGl,
      autoRotate: pendingAutoRotate,
      setAutoRotate: setAutoRotateInternal,
      resetView,
    };

    requestRender();

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (fence && rawGl instanceof WebGL2RenderingContext) {
        rawGl.deleteSync(fence);
      }
      observer.disconnect();
      controls.removeEventListener('change', requestRender);
      controls.dispose();
      modelHolder.clear();
      floorGeom.dispose();
      floorMat.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneRef.current = null;
    };
  }, []);

  // Sync Auto-Rotate toggle to Three.js controller
  useEffect(() => {
    sceneRef.current?.setAutoRotate(autoRotate);
  }, [autoRotate]);

  // Rebuild 3D geometry whenever image source or settings change (debounced for smooth sliders)
  useEffect(() => {
    if (!source) return;
    setErrorMsg(null);

    const timer = window.setTimeout(() => {
      try {
        const nextResult =
          effectiveMode === 'skin'
            ? buildMinecraftSkinRigModel(source, {
                armStyle,
                showOverlay,
                heroPose,
              })
            : buildVoxelExtrudeModel(source, {
                resolution,
                depthMode,
                thickness,
                alphaThreshold,
                removeBackground,
                bgTolerance,
                roughness,
                metalness,
              });

        // Apply wireframe state
        nextResult.group.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mat = (obj as THREE.Mesh).material;
            if (Array.isArray(mat)) {
              mat.forEach((m) => {
                if ('wireframe' in m) (m as THREE.MeshStandardMaterial).wireframe = wireframe;
              });
            } else if (mat && 'wireframe' in mat) {
              (mat as THREE.MeshStandardMaterial).wireframe = wireframe;
            }
          }
        });

        const rt = sceneRef.current;
        if (rt) {
          if (currentModelRef.current) {
            rt.modelHolder.remove(currentModelRef.current.group);
            currentModelRef.current.dispose();
          }
          rt.modelHolder.add(nextResult.group);
          rt.requestRender();
        } else {
          currentModelRef.current?.dispose();
        }

        currentModelRef.current = nextResult;
        setPreviewThumb(nextResult.previewDataUrl);
        setStats({
          modeUsed: nextResult.modeUsed,
          voxelCount: nextResult.voxelCount,
          triangleCount: nextResult.triangleCount,
          widthUnits: nextResult.widthUnits,
          heightUnits: nextResult.heightUnits,
          depthUnits: nextResult.depthUnits,
        });
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Failed to build 3D model from image.');
      }
    }, 60);

    return () => window.clearTimeout(timer);
  }, [
    source,
    effectiveMode,
    resolution,
    depthMode,
    thickness,
    alphaThreshold,
    removeBackground,
    bgTolerance,
    roughness,
    metalness,
    armStyle,
    showOverlay,
    heroPose,
    wireframe,
  ]);

  // Cleanup active model on unmount
  useEffect(() => {
    return () => {
      currentModelRef.current?.dispose();
      currentModelRef.current = null;
    };
  }, []);

  const handleFile = useCallback(async (file: File) => {
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const loaded = await loadImageFromFile(file);
      const isSkin = detectMinecraftSkin(loaded.image);
      setSource(loaded);
      setDetectedAsSkin(isSkin);
      setActivePreset(null);
      setModelName(file.name.replace(/\.(png|jpe?g|webp|gif)$/i, ''));
      setMode('auto');
      setNoticeMsg(
        isSkin
          ? '64×64 Minecraft skin detected — switched to Character Rig mode.'
          : 'Image loaded — converted into a 3D Minecraft voxel model.'
      );
      sceneRef.current?.resetView();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not load image file.');
    }
  }, []);

  const handleSelectPreset = async (preset: SamplePresetId) => {
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const loaded = await createSamplePreset(preset);
      const isSkin = detectMinecraftSkin(loaded.image);
      setSource(loaded);
      setDetectedAsSkin(isSkin);
      setActivePreset(preset);
      setModelName(loaded.fileName.replace(/\.png$/i, ''));
      setMode('auto');
      sceneRef.current?.resetView();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not load preset.');
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFile(file);
    }
  };

  const handleExportGlb = async () => {
    const built = currentModelRef.current;
    if (!built || built.triangleCount === 0) {
      setErrorMsg('No 3D geometry to export. Adjust Alpha Cutoff or upload a clearer image.');
      return;
    }

    setIsExporting(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      // Export clean non-wireframe clone so downloaded .glb always renders solid in Blender/BloxdCut
      const clone = built.group.clone(true);
      clone.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          if (Array.isArray(m.material)) {
            m.material = m.material.map((mat) => {
              const c = mat.clone();
              if ('wireframe' in c) (c as THREE.MeshStandardMaterial).wireframe = false;
              return c;
            });
          } else if (m.material) {
            const c = m.material.clone();
            if ('wireframe' in c) (c as THREE.MeshStandardMaterial).wireframe = false;
            m.material = c;
          }
        }
      });

      const safeFile = sanitizeGlbFileName(modelName || source?.fileName || 'minecraft_3d_model');
      const byteSize = await exportObjectAsGlb(clone, safeFile);

      // Dispose cloned materials created during export
      clone.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mat = (obj as THREE.Mesh).material;
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
          else mat?.dispose();
        }
      });

      setNoticeMsg(`Downloaded ${safeFile} (${formatBytes(byteSize)})`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to export .GLB file.');
    } finally {
      setIsExporting(false);
    }
  };

  const presetItems: Array<{ id: SamplePresetId; label: string; icon: React.ReactNode }> = [
    { id: 'sword', label: 'Sword', icon: <Sword className="w-3.5 h-3.5" /> },
    { id: 'shield', label: 'Shield', icon: <Shield className="w-3.5 h-3.5" /> },
    { id: 'heart', label: 'Heart', icon: <Sparkles className="w-3.5 h-3.5" /> },
    { id: 'skin', label: 'Skin Rig', icon: <User className="w-3.5 h-3.5" /> },
  ];

  return (
    <div
      className={`grid grid-cols-1 lg:grid-cols-12 gap-5 ${
        fullHeight ? 'h-full min-h-[600px]' : ''
      }`}
    >
      {/* Left Column: Controls */}
      <aside className="lg:col-span-4 xl:col-span-4 bg-[#10151f] border border-white/[0.08] rounded-xl p-4 sm:p-5 flex flex-col gap-4 overflow-y-auto">
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Box className="w-4 h-4 text-[#00e5ff]" />
            <span>2D to 3D Converter (.GLB)</span>
          </h3>
          <p className="text-xs text-slate-400">
            Upload any 2D PNG/JPG/WebP image or 64×64 Minecraft skin to export a crisp voxel .glb.
          </p>
        </div>

        {/* Drag & Drop Upload Zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`relative rounded-xl border border-dashed transition-colors p-3.5 ${
            isDragging
              ? 'border-[#00e5ff] bg-[#00e5ff]/10'
              : 'border-slate-700 hover:border-emerald-400/70 bg-[#0b0f17]'
          }`}
        >
          <label className="flex items-center gap-3 cursor-pointer">
            <div className="w-12 h-12 rounded-lg bg-[#141c28] border border-white/[0.08] flex items-center justify-center shrink-0 overflow-hidden">
              {source ? (
                <img
                  src={source.dataUrl}
                  alt="Uploaded 2D source"
                  className="w-full h-full object-contain p-1"
                  style={{ imageRendering: 'pixelated' }}
                />
              ) : (
                <ImagePlus className="w-5 h-5 text-emerald-400" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-slate-100 truncate">
                {source ? source.fileName : 'Drop 2D image or click to browse'}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                {source
                  ? `${source.width}×${source.height}px · PNG / JPG / WebP`
                  : 'Items, weapons, logos, or 64×64 skins'}
              </div>
            </div>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) void handleFile(file);
              }}
            />
          </label>
        </div>

        {/* Starter Samples */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-medium text-slate-400">Quick Samples</div>
          <div className="grid grid-cols-4 gap-1.5">
            {presetItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => void handleSelectPreset(item.id)}
                className={`h-8 rounded-lg text-[11px] font-medium inline-flex items-center justify-center gap-1 border transition-colors whitespace-nowrap ${
                  activePreset === item.id
                    ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                    : 'bg-[#141a24] border-white/[0.06] text-slate-300 hover:text-white hover:border-white/20'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Conversion Mode */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span className="font-medium">Conversion Mode</span>
            <span className="text-slate-500">
              Active: {effectiveMode === 'skin' ? 'Skin Rig' : 'Voxel 3D'}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#0b0f17] border border-white/[0.06]">
            {([
              { id: 'auto', label: 'Auto' },
              { id: 'voxel', label: 'Voxel Item' },
              { id: 'skin', label: '64×64 Skin' },
            ] as const).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMode(opt.id)}
                className={`h-7 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  mode === opt.id
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Dynamic Controls */}
        {effectiveMode === 'voxel' ? (
          <div className="space-y-3.5 pt-2 border-t border-white/[0.06]">
            {/* Resolution */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-300 font-medium">Voxel Resolution</span>
                <span className="text-emerald-300 font-mono tabular-nums">{resolution}px</span>
              </div>
              <div className="grid grid-cols-5 gap-1">
                {RESOLUTIONS.map((res) => (
                  <button
                    key={res}
                    type="button"
                    onClick={() => setResolution(res)}
                    className={`h-7 rounded-md text-[11px] font-mono tabular-nums border transition-colors ${
                      resolution === res
                        ? 'bg-[#00e5ff]/20 border-[#00e5ff]/60 text-[#99f6ff]'
                        : 'bg-[#141a24] border-white/[0.06] text-slate-300 hover:text-white'
                    }`}
                  >
                    {res}
                  </button>
                ))}
              </div>
            </div>

            {/* Depth Style */}
            <div className="space-y-1.5">
              <span className="text-[11px] text-slate-300 font-medium block">3D Depth Style</span>
              <div className="grid grid-cols-3 gap-1">
                {([
                  { id: 'flat', label: 'Flat Block' },
                  { id: 'beveled', label: 'Beveled' },
                  { id: 'relief', label: 'Relief' },
                ] as const).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDepthMode(d.id)}
                    className={`h-7 rounded-md text-[11px] font-medium border transition-colors whitespace-nowrap ${
                      depthMode === d.id
                        ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                        : 'bg-[#141a24] border-white/[0.06] text-slate-300 hover:text-white'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Thickness */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-300">Thickness (Layers)</span>
                <span className="font-mono tabular-nums text-slate-200">{thickness}</span>
              </div>
              <input
                type="range"
                min={1}
                max={8}
                step={1}
                value={thickness}
                onChange={(e) => setThickness(Number(e.target.value))}
                className="w-full accent-emerald-400"
              />
            </div>

            {/* Alpha Threshold */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-300">Alpha Cutoff</span>
                <span className="font-mono tabular-nums text-slate-200">{alphaThreshold}</span>
              </div>
              <input
                type="range"
                min={1}
                max={240}
                step={1}
                value={alphaThreshold}
                onChange={(e) => setAlphaThreshold(Number(e.target.value))}
                className="w-full accent-emerald-400"
              />
            </div>

            {/* Border Background Removal */}
            <div className="space-y-2 rounded-lg bg-[#0b0f17] border border-white/[0.06] p-2.5">
              <label className="flex items-center justify-between text-xs text-slate-200 cursor-pointer">
                <span>Remove Solid Background</span>
                <input
                  type="checkbox"
                  checked={removeBackground}
                  onChange={(e) => setRemoveBackground(e.target.checked)}
                  className="accent-emerald-400 w-3.5 h-3.5"
                />
              </label>
              {removeBackground && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>Color Tolerance</span>
                    <span className="font-mono tabular-nums">{bgTolerance}%</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={65}
                    step={1}
                    value={bgTolerance}
                    onChange={(e) => setBgTolerance(Number(e.target.value))}
                    className="w-full accent-[#00e5ff]"
                  />
                </div>
              )}
            </div>

            {/* Material Finish */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">Roughness</span>
                  <span className="font-mono tabular-nums text-slate-200">
                    {roughness.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.02}
                  value={roughness}
                  onChange={(e) => setRoughness(Number(e.target.value))}
                  className="w-full accent-emerald-400"
                />
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">Metalness</span>
                  <span className="font-mono tabular-nums text-slate-200">
                    {metalness.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={metalness}
                  onChange={(e) => setMetalness(Number(e.target.value))}
                  className="w-full accent-emerald-400"
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3 pt-2 border-t border-white/[0.06]">
            <div className="space-y-1.5">
              <span className="text-[11px] text-slate-300 font-medium block">Arm Model</span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setArmStyle('classic')}
                  className={`h-8 rounded-md text-xs font-medium border transition-colors ${
                    armStyle === 'classic'
                      ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                      : 'bg-[#141a24] border-white/[0.06] text-slate-300 hover:text-white'
                  }`}
                >
                  Classic (4px)
                </button>
                <button
                  type="button"
                  onClick={() => setArmStyle('slim')}
                  className={`h-8 rounded-md text-xs font-medium border transition-colors ${
                    armStyle === 'slim'
                      ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                      : 'bg-[#141a24] border-white/[0.06] text-slate-300 hover:text-white'
                  }`}
                >
                  Slim / Alex (3px)
                </button>
              </div>
            </div>

            <div className="space-y-2 rounded-lg bg-[#0b0f17] border border-white/[0.06] p-3">
              <label className="flex items-center justify-between text-xs text-slate-200 cursor-pointer">
                <span>Outer Overlay Layer (Hat / Jacket)</span>
                <input
                  type="checkbox"
                  checked={showOverlay}
                  onChange={(e) => setShowOverlay(e.target.checked)}
                  className="accent-emerald-400 w-3.5 h-3.5"
                />
              </label>
              <label className="flex items-center justify-between text-xs text-slate-200 cursor-pointer">
                <span>Action Pose (Off = Clean T-Pose)</span>
                <input
                  type="checkbox"
                  checked={heroPose}
                  onChange={(e) => setHeroPose(e.target.checked)}
                  className="accent-emerald-400 w-3.5 h-3.5"
                />
              </label>
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed">
              Exported .glb includes named bones (Head, TorsoNode, LeftArm, RightArm, LeftLeg,
              RightLeg, LeftHand, RightHand) ready for BloxdCut 3D and Blender.
            </p>
          </div>
        )}

        {/* Export Controls */}
        <div className="mt-auto pt-3 border-t border-white/[0.06] space-y-2.5">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Output Filename</label>
            <div className="flex items-center rounded-lg bg-[#0b0f17] border border-white/[0.08] overflow-hidden focus-within:border-emerald-400/70">
              <input
                type="text"
                value={modelName}
                onChange={(e) => setModelName(e.target.value)}
                placeholder="minecraft_3d_model"
                maxLength={60}
                className="flex-1 bg-transparent px-3 py-1.5 text-xs text-slate-100 focus:outline-none"
              />
              <span className="px-2.5 text-[11px] font-mono text-slate-500 border-l border-white/[0.06]">
                .glb
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={isExporting || !stats || stats.triangleCount === 0}
            onClick={() => void handleExportGlb()}
            className="w-full h-10 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-xs inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>{isExporting ? 'Exporting .GLB...' : 'Download 3D Model (.GLB)'}</span>
          </button>

          {onEditInBlockbench && source && (
            <button
              type="button"
              onClick={() =>
                onEditInBlockbench({
                  source,
                  modelName,
                  options: {
                    resolution,
                    depthMode,
                    thickness,
                    alphaThreshold,
                    removeBackground,
                    bgTolerance,
                    roughness,
                    metalness,
                  },
                })
              }
              className="w-full h-9 rounded-lg bg-[#00e5ff]/15 hover:bg-[#00e5ff]/25 border border-[#00e5ff]/50 text-[#99f6ff] font-semibold text-xs inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Move className="w-3.5 h-3.5" />
              <span>Edit in Blockbench 3D</span>
            </button>
          )}

          {onOpenAnimator && (
            <button
              type="button"
              onClick={onOpenAnimator}
              className="w-full h-8 rounded-lg bg-[#141c28] hover:bg-[#1b2636] border border-white/[0.08] text-[11px] font-medium text-[#00e5ff] transition-colors"
            >
              Open BloxdCut 3D Animation Studio
            </button>
          )}

          {errorMsg && <p className="text-xs text-rose-400 leading-snug">{errorMsg}</p>}
          {noticeMsg && (
            <p className="text-xs text-emerald-300 flex items-center gap-1.5 leading-snug">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{noticeMsg}</span>
            </p>
          )}
        </div>
      </aside>

      {/* Right Column: Live Three.js Viewport */}
      <section className="lg:col-span-8 xl:col-span-8 flex flex-col bg-[#0c1118] border border-white/[0.08] rounded-xl overflow-hidden min-h-[440px] lg:min-h-[600px]">
        {/* Viewport Header Toolbar */}
        <div className="h-11 px-3.5 bg-[#121824] border-b border-white/[0.07] flex items-center justify-between gap-2 shrink-0">
          <div className="text-xs font-mono tabular-nums text-slate-300 truncate">
            {stats ? (
              stats.modeUsed === 'skin' ? (
                <span>
                  6-part rig · {stats.triangleCount.toLocaleString()} tris · {stats.heightUnits}m
                  tall
                </span>
              ) : (
                <span>
                  {stats.voxelCount.toLocaleString()} voxels ·{' '}
                  {stats.triangleCount.toLocaleString()} tris · {stats.widthUnits}×
                  {stats.heightUnits}×{stats.depthUnits}m
                </span>
              )
            ) : (
              <span>Waiting for 2D input...</span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onEditInBlockbench && source && (
              <button
                type="button"
                onClick={() =>
                  onEditInBlockbench({
                    source,
                    modelName,
                    options: {
                      resolution,
                      depthMode,
                      thickness,
                      alphaThreshold,
                      removeBackground,
                      bgTolerance,
                      roughness,
                      metalness,
                    },
                  })
                }
                className="h-7 px-2.5 rounded-md text-[11px] font-semibold border bg-[#00e5ff]/15 border-[#00e5ff]/55 text-[#99f6ff] hover:bg-[#00e5ff]/25 inline-flex items-center gap-1 transition-colors whitespace-nowrap"
              >
                <Move className="w-3.5 h-3.5" />
                <span>Edit 3D</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setWireframe((v) => !v)}
              className={`h-7 px-2.5 rounded-md text-[11px] font-medium border inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                wireframe
                  ? 'bg-[#00e5ff]/20 border-[#00e5ff]/55 text-[#99f6ff]'
                  : 'bg-[#1a2232] border-white/[0.08] text-slate-300 hover:text-white'
              }`}
            >
              <Grid3x3 className="w-3.5 h-3.5" />
              <span>Wireframe</span>
            </button>
            <button
              type="button"
              onClick={() => setAutoRotate((v) => !v)}
              className={`h-7 px-2.5 rounded-md text-[11px] font-medium border inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                autoRotate
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                  : 'bg-[#1a2232] border-white/[0.08] text-slate-300 hover:text-white'
              }`}
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>Spin</span>
            </button>
            <button
              type="button"
              onClick={() => sceneRef.current?.resetView()}
              className="h-7 px-2.5 rounded-md text-[11px] font-medium border bg-[#1a2232] border-white/[0.08] text-slate-300 hover:text-white inline-flex items-center gap-1 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {/* WebGL Canvas Mount */}
        <div className="relative flex-1 min-h-[380px]">
          <div ref={mountRef} className="absolute inset-0" />

          {/* Clean corner comparison preview showing exact quantized 2D map */}
          {previewThumb && (
            <div className="pointer-events-none absolute bottom-3 left-3 bg-[#0b0f17]/85 backdrop-blur-sm border border-white/[0.1] rounded-lg p-1.5 flex items-center gap-2">
              <img
                src={previewThumb}
                alt="Quantized 2D input"
                className="w-12 h-12 object-contain rounded bg-[#141c28]"
                style={{ imageRendering: 'pixelated' }}
              />
              <div className="pr-1.5 text-[10px] leading-tight text-slate-300">
                <div className="font-semibold text-slate-100">
                  {effectiveMode === 'skin' ? 'Skin UV Sheet' : `${resolution}px Pixel Grid`}
                </div>
                <div className="text-slate-400">Drag to orbit · Scroll zoom</div>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

export const ImageTo3DConverter: React.FC<ImageTo3DConverterProps> = ({
  onOpenAnimator,
  fullHeight = false,
}) => {
  const [converterView, setConverterView] = useState<'batch' | 'single' | 'blockbench'>('single');
  const [blockbenchHandoff, setBlockbenchHandoff] = useState<BlockbenchHandoffPayload | null>(null);
  const [importTriggerKey, setImportTriggerKey] = useState(0);

  const handleOpenBlockbench = useCallback((payload: BlockbenchHandoffPayload) => {
    setBlockbenchHandoff(payload);
    setImportTriggerKey((k) => k + 1);
    setConverterView('blockbench');
  }, []);

  return (
    <div className={`flex flex-col gap-4 ${fullHeight ? 'h-full min-h-[600px]' : ''}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#10151f] border border-white/[0.08] rounded-xl px-4 py-2.5 shrink-0">
        <div className="inline-flex flex-wrap rounded-lg bg-[#0b0f17] p-0.5 border border-white/[0.06] gap-0.5">
          <button
            type="button"
            onClick={() => setConverterView('single')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              converterView === 'single'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            <span>Single 2D → 3D &amp; Skin Rig</span>
          </button>
          <button
            type="button"
            onClick={() => setConverterView('blockbench')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              converterView === 'blockbench'
                ? 'bg-[#00e5ff] text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Move className="w-3.5 h-3.5" />
            <span>Blockbench 3D Editor</span>
          </button>
          <button
            type="button"
            onClick={() => setConverterView('batch')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              converterView === 'batch'
                ? 'bg-[#00e5ff] text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Archive className="w-3.5 h-3.5" />
            <span>Batch PNG → models.zip (Bloxd.io)</span>
          </button>
        </div>

        <span className="text-[11px] text-slate-400">
          {converterView === 'batch'
            ? 'Max 7 PBR baseColorFactor materials · No COLOR_0 · Y=45° Z=15° grip'
            : converterView === 'blockbench'
              ? 'Move (G) · Rotate (R) · Resize (S) · Add Voxel (A) · Paint (B) · Mirror X (M)'
              : 'Interactive Three.js preview · Click Edit in Blockbench 3D to sculpt & transform'}
        </span>
      </div>

      <div className={fullHeight ? 'flex-1 min-h-0' : ''}>
        {converterView === 'batch' ? (
          <BatchVoxelGlbPanel />
        ) : converterView === 'blockbench' ? (
          <BlockbenchModelEditor
            initialSource={blockbenchHandoff?.source}
            initialModelName={blockbenchHandoff?.modelName}
            initialImportOptions={blockbenchHandoff?.options}
            importTriggerKey={importTriggerKey}
            onOpenAnimator={onOpenAnimator}
            fullHeight={fullHeight}
          />
        ) : (
          <SingleImageTo3DConverter
            onOpenAnimator={onOpenAnimator}
            fullHeight={fullHeight}
            onEditInBlockbench={handleOpenBlockbench}
          />
        )}
      </div>
    </div>
  );
};
