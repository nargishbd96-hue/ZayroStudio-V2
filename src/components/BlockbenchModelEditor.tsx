import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Box,
  CheckCircle2,
  Copy,
  Download,
  Eraser,
  Eye,
  EyeOff,
  FlipHorizontal2,
  Grid3x3,
  ImagePlus,
  Layers,
  Move,
  Paintbrush,
  Pipette,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  Scaling,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react';
import {
  BLOCKBENCH_UNIT_M,
  BlockbenchCube,
  buildBlockbenchExportGroup,
  convertImageToBlockbenchCubes,
  createBlockbenchStarter,
  nextBlockbenchCubeId,
  roundSnap,
} from '../lib/blockbenchVoxelEditor';
import {
  exportObjectAsGlb,
  formatBytes,
  LoadedImageSource,
  loadImageFromFile,
  sanitizeGlbFileName,
  VoxelDepthMode,
} from '../lib/imageToVoxelGlb';

export type BlockbenchTool =
  | 'move'
  | 'rotate'
  | 'scale'
  | 'add'
  | 'paint'
  | 'eyedropper'
  | 'erase';

interface BlockbenchModelEditorProps {
  initialSource?: LoadedImageSource | null;
  initialModelName?: string;
  initialImportOptions?: {
    resolution?: number;
    depthMode?: VoxelDepthMode;
    thickness?: number;
    alphaThreshold?: number;
    removeBackground?: boolean;
    bgTolerance?: number;
    roughness?: number;
    metalness?: number;
  };
  importTriggerKey?: number;
  onOpenAnimator?: () => void;
  fullHeight?: boolean;
}

const DEFAULT_SWATCHES = [
  '#00e5ff',
  '#10b981',
  '#3b82f6',
  '#8b5cf6',
  '#f43f5e',
  '#f59e0b',
  '#eab308',
  '#ffffff',
  '#cbd5e1',
  '#64748b',
  '#334155',
  '#1e293b',
  '#0f172a',
  '#8b5a2b',
  '#5b3a29',
  '#a8f6ff',
];

const MAX_HISTORY = 40;

export const BlockbenchModelEditor: React.FC<BlockbenchModelEditorProps> = ({
  initialSource,
  initialModelName,
  initialImportOptions,
  importTriggerKey = 0,
  onOpenAnimator,
  fullHeight = false,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  // Core document state
  const starter = useMemo(() => createBlockbenchStarter('sword-cubes'), []);
  const [cubes, setCubes] = useState<BlockbenchCube[]>(starter.cubes);
  const [selectedId, setSelectedId] = useState<string | null>(starter.cubes[0]?.id ?? null);
  const [palette, setPalette] = useState<string[]>(starter.palette);
  const [activeColor, setActiveColor] = useState<string>('#00e5ff');
  const [modelName, setModelName] = useState<string>(initialModelName || starter.name);

  // Undo / Redo history stacks
  const [undoStack, setUndoStack] = useState<BlockbenchCube[][]>([]);
  const [redoStack, setRedoStack] = useState<BlockbenchCube[][]>([]);

  // Editor tool state
  const [tool, setTool] = useState<BlockbenchTool>('move');
  const [mirrorX, setMirrorX] = useState<boolean>(false);
  const [snapStep, setSnapStep] = useState<number>(1);
  const [wireframe, setWireframe] = useState<boolean>(false);
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [bloxdGripExport, setBloxdGripExport] = useState<boolean>(false);
  const [mergeRunsOnImport, setMergeRunsOnImport] = useState<boolean>(true);
  const [viewportTheme, setViewportTheme] = useState<'slate' | 'blueprint' | 'obsidian' | 'skyline'>('slate');

  // 2D-to-Blockbench import state
  const [loaded2DSource, setLoaded2DSource] = useState<LoadedImageSource | null>(
    initialSource ?? null
  );
  const [importRes, setImportRes] = useState<number>(
    Math.min(32, initialImportOptions?.resolution ?? 24)
  );
  const [importDepth, setImportDepth] = useState<VoxelDepthMode>(
    initialImportOptions?.depthMode ?? 'beveled'
  );
  const [importThickness, setImportThickness] = useState<number>(
    initialImportOptions?.thickness ?? 2
  );

  // Feedback state
  const [contextLost, setContextLost] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  // Refs synced cleanly for Three.js pointer & gizmo handlers
  const cubesRef = useRef<BlockbenchCube[]>(cubes);
  cubesRef.current = cubes;
  const selectedIdRef = useRef<string | null>(selectedId);
  selectedIdRef.current = selectedId;
  const toolRef = useRef<BlockbenchTool>(tool);
  toolRef.current = tool;
  const activeColorRef = useRef<string>(activeColor);
  activeColorRef.current = activeColor;
  const mirrorXRef = useRef<boolean>(mirrorX);
  mirrorXRef.current = mirrorX;
  const snapStepRef = useRef<number>(snapStep);
  snapStepRef.current = snapStep;

  const threeRuntimeRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    orbit: OrbitControls;
    gizmo: TransformControls;
    modelGroup: THREE.Group;
    gridHelper: THREE.GridHelper;
    groundPlaneMesh: THREE.Mesh;
    hoverGhost: THREE.Mesh;
    selectionBox: THREE.BoxHelper;
    meshById: Map<string, THREE.Mesh>;
    requestRender: () => void;
    setCameraPreset: (preset: 'persp' | 'front' | 'side' | 'top') => void;
  } | null>(null);

  const commitCubes = useCallback((next: BlockbenchCube[] | ((prev: BlockbenchCube[]) => BlockbenchCube[])) => {
    setCubes((prev) => {
      const resolved = typeof next === 'function' ? next(prev) : next;
      setUndoStack((u) => [...u.slice(-(MAX_HISTORY - 1)), prev]);
      setRedoStack([]);
      return resolved;
    });
  }, []);

  const commitCubesRef = useRef(commitCubes);
  commitCubesRef.current = commitCubes;

  const handleUndo = useCallback(() => {
    setUndoStack((u) => {
      if (u.length === 0) return u;
      const previous = u[u.length - 1];
      setCubes((cur) => {
        setRedoStack((r) => [...r.slice(-(MAX_HISTORY - 1)), cur]);
        return previous;
      });
      return u.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setRedoStack((r) => {
      if (r.length === 0) return r;
      const restored = r[r.length - 1];
      setCubes((cur) => {
        setUndoStack((u) => [...u.slice(-(MAX_HISTORY - 1)), cur]);
        return restored;
      });
      return r.slice(0, -1);
    });
  }, []);

  const import2DImageAsCubes = useCallback(
    (
      src: LoadedImageSource,
      opts?: {
        res?: number;
        depth?: VoxelDepthMode;
        thick?: number;
        merge?: boolean;
        fileName?: string;
      }
    ) => {
      setErrorMsg(null);
      setNoticeMsg(null);
      try {
        const res = opts?.res ?? importRes;
        const depthMode = opts?.depth ?? importDepth;
        const thickness = opts?.thick ?? importThickness;
        const mergeRuns = opts?.merge ?? mergeRunsOnImport;

        const converted = convertImageToBlockbenchCubes(src, {
          resolution: res,
          depthMode,
          thickness,
          alphaThreshold: initialImportOptions?.alphaThreshold ?? 40,
          removeBackground: initialImportOptions?.removeBackground ?? true,
          bgTolerance: initialImportOptions?.bgTolerance ?? 18,
          roughness: initialImportOptions?.roughness ?? 0.72,
          metalness: initialImportOptions?.metalness ?? 0.08,
          mergeRuns,
        });

        if (converted.cubes.length === 0) {
          setErrorMsg('No solid pixels found in this 2D image to convert.');
          return;
        }

        commitCubes(converted.cubes);
        setSelectedId(converted.cubes[0]?.id ?? null);
        if (converted.palette.length > 0) {
          setPalette(converted.palette);
          setActiveColor(converted.palette[0]);
        }
        if (opts?.fileName) {
          setModelName(opts.fileName.replace(/\.(png|jpe?g|webp|gif)$/i, ''));
        }
        setNoticeMsg(
          `Imported ${converted.cubes.length} editable Blockbench ${
            mergeRuns ? 'cubes' : 'voxels'
          } from ${src.fileName}.`
        );
        threeRuntimeRef.current?.setCameraPreset('persp');
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Failed to convert 2D image.');
      }
    },
    [
      commitCubes,
      importDepth,
      importRes,
      importThickness,
      initialImportOptions,
      mergeRunsOnImport,
    ]
  );

  // Automatically import when user clicks "Edit in Blockbench 3D" from Single Converter
  const lastImportKeyRef = useRef<number>(0);
  useEffect(() => {
    if (importTriggerKey > 0 && importTriggerKey !== lastImportKeyRef.current && initialSource) {
      lastImportKeyRef.current = importTriggerKey;
      setLoaded2DSource(initialSource);
      const nextRes = Math.min(32, initialImportOptions?.resolution ?? 24);
      const nextDepth = initialImportOptions?.depthMode ?? 'beveled';
      const nextThick = initialImportOptions?.thickness ?? 2;
      setImportRes(nextRes);
      setImportDepth(nextDepth);
      setImportThickness(nextThick);
      import2DImageAsCubes(initialSource, {
        res: nextRes,
        depth: nextDepth,
        thick: nextThick,
        merge: true,
        fileName: initialModelName || initialSource.fileName,
      });
    }
  }, [importTriggerKey, initialSource, initialImportOptions, initialModelName, import2DImageAsCubes]);

  // Keyboard shortcuts (Blockbench standard feel)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }

      switch (e.key.toLowerCase()) {
        case 'g':
        case 'v':
          setTool('move');
          break;
        case 'r':
          setTool('rotate');
          break;
        case 's':
          setTool('scale');
          break;
        case 'a':
          setTool('add');
          break;
        case 'b':
          setTool('paint');
          break;
        case 'i':
          setTool('eyedropper');
          break;
        case 'e':
          setTool('erase');
          break;
        case 'm':
          setMirrorX((v) => !v);
          break;
        case 'delete':
        case 'backspace':
          if (selectedIdRef.current) {
            e.preventDefault();
            const delId = selectedIdRef.current;
            commitCubesRef.current((prev) => prev.filter((c) => c.id !== delId));
            setSelectedId(null);
          }
          break;
        default:
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleRedo, handleUndo]);

  // Initialize interactive Three.js Blockbench Workbench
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
    scene.background = new THREE.Color('#131822');
    scene.fog = new THREE.Fog('#131822', 8, 22);

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.04, 60);
    camera.position.set(1.85, 1.55, 2.35);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.72;
    roomEnv.dispose();
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight('#dceeff', '#1c2331', 0.92);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#fff8ed', 2.05);
    keyLight.position.set(3.8, 5.6, 4.2);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#38bdf8', 0.75);
    rimLight.position.set(-3.5, 2.6, -3.5);
    scene.add(rimLight);

    // Blockbench 32x32 voxel modeling grid (1 square = 1/16 meter)
    const gridSizeM = 32 * BLOCKBENCH_UNIT_M; // 2.0 meters
    const gridHelper = new THREE.GridHelper(gridSizeM, 32, '#2d4b63', '#1e2b3c');
    gridHelper.position.y = 0.001;
    scene.add(gridHelper);

    // Invisible click plane on y = 0 for placing cubes directly on the Blockbench floor
    const groundPlaneGeom = new THREE.PlaneGeometry(gridSizeM * 2, gridSizeM * 2);
    groundPlaneGeom.rotateX(-Math.PI / 2);
    const groundPlaneMat = new THREE.MeshBasicMaterial({ visible: false });
    const groundPlaneMesh = new THREE.Mesh(groundPlaneGeom, groundPlaneMat);
    groundPlaneMesh.position.y = 0;
    scene.add(groundPlaneMesh);

    const axesHelper = new THREE.AxesHelper(0.35);
    axesHelper.position.set(-gridSizeM * 0.5, 0.003, -gridSizeM * 0.5);
    scene.add(axesHelper);

    const modelGroup = new THREE.Group();
    scene.add(modelGroup);

    // Ghost placement preview cube for "Add Cube (A)" tool
    const ghostGeom = new THREE.BoxGeometry(BLOCKBENCH_UNIT_M, BLOCKBENCH_UNIT_M, BLOCKBENCH_UNIT_M);
    const ghostMat = new THREE.MeshBasicMaterial({
      color: '#00e5ff',
      wireframe: true,
      transparent: true,
      opacity: 0.75,
    });
    const hoverGhost = new THREE.Mesh(ghostGeom, ghostMat);
    hoverGhost.visible = false;
    scene.add(hoverGhost);

    // Selection bounding box highlight
    const selectionBox = new THREE.BoxHelper(new THREE.Object3D(), '#00e5ff');
    selectionBox.visible = false;
    scene.add(selectionBox);

    const orbit = new OrbitControls(camera, renderer.domElement);
    orbit.target.set(0, 0.62, 0);
    orbit.enableDamping = !isSoftwareGl;
    orbit.dampingFactor = 0.08;
    orbit.minDistance = 0.5;
    orbit.maxDistance = 8;
    orbit.update();

    const gizmo = new TransformControls(camera, renderer.domElement);
    gizmo.setSize(0.75);
    gizmo.setSpace('local');
    scene.add(gizmo.getHelper());

    const meshById = new Map<string, THREE.Mesh>();

    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;
    let frameId = 0;
    const rawGl = renderer.getContext() as WebGL2RenderingContext;

    const afterDraw = (cb: () => void) => {
      if (rawGl && typeof rawGl.fenceSync === 'function') {
        const sync = rawGl.fenceSync(rawGl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        rawGl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) rawGl.deleteSync(sync);
            return;
          }
          const state = sync && rawGl.getSyncParameter(sync, rawGl.SYNC_STATUS);
          if (state === rawGl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) rawGl.deleteSync(sync);
            frameId = window.setTimeout(cb, 65);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 65);
      }
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = window.requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        orbit.update();
        if (selectionBox.visible) {
          selectionBox.update();
        }
        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (renderDirty) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    const setCameraPreset = (preset: 'persp' | 'front' | 'side' | 'top') => {
      const targetY = 0.58;
      orbit.target.set(0, targetY, 0);
      if (preset === 'front') {
        camera.position.set(0, targetY, 2.4);
      } else if (preset === 'side') {
        camera.position.set(2.4, targetY, 0);
      } else if (preset === 'top') {
        camera.position.set(0, 2.8, 0.01);
      } else {
        camera.position.set(1.85, 1.55, 2.35);
      }
      orbit.update();
      requestRender();
    };

    orbit.addEventListener('change', requestRender);
    gizmo.addEventListener('change', requestRender);

    // Sync gizmo transforms cleanly back into BlockbenchCube properties on drag release
    gizmo.addEventListener('dragging-changed', (event) => {
      const dragging = Boolean((event as { value?: unknown }).value);
      orbit.enabled = !dragging;
      if (!dragging && selectedIdRef.current) {
        const sid = selectedIdRef.current;
        const mesh = meshById.get(sid);
        const curCube = cubesRef.current.find((c) => c.id === sid);
        if (mesh && curCube) {
          const snap = snapStepRef.current;
          const rotSnap = snap > 0 ? 15 : 0;
          const nextPos: [number, number, number] = [
            roundSnap(mesh.position.x / BLOCKBENCH_UNIT_M, snap),
            roundSnap(mesh.position.y / BLOCKBENCH_UNIT_M, snap),
            roundSnap(mesh.position.z / BLOCKBENCH_UNIT_M, snap),
          ];
          const nextSize: [number, number, number] = [
            Math.max(0.25, roundSnap(curCube.size[0] * mesh.scale.x, snap > 0 ? Math.min(snap, 0.5) : 0)),
            Math.max(0.25, roundSnap(curCube.size[1] * mesh.scale.y, snap > 0 ? Math.min(snap, 0.5) : 0)),
            Math.max(0.25, roundSnap(curCube.size[2] * mesh.scale.z, snap > 0 ? Math.min(snap, 0.5) : 0)),
          ];
          const nextRot: [number, number, number] = [
            roundSnap(THREE.MathUtils.radToDeg(mesh.rotation.x), rotSnap),
            roundSnap(THREE.MathUtils.radToDeg(mesh.rotation.y), rotSnap),
            roundSnap(THREE.MathUtils.radToDeg(mesh.rotation.z), rotSnap),
          ];
          mesh.scale.set(1, 1, 1);
          commitCubesRef.current((prev) =>
            prev.map((c) =>
              c.id === sid
                ? { ...c, position: nextPos, size: nextSize, rotation: nextRot }
                : c
            )
          );
        }
      }
      requestRender();
    });

    // Raycaster for 3D Blockbench picking / voxel placement / paint / erase
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    let lastHoverRayAt = 0;

    const updateNdc = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const getAddTargetCenter = (e: PointerEvent): [number, number, number] | null => {
      updateNdc(e);
      raycaster.setFromCamera(pointerNdc, camera);
      const activeMeshes = Array.from(meshById.values()).filter((m) => m.visible);
      const meshHits = raycaster.intersectObjects(activeMeshes, false);

      const firstHit = meshHits[0];
      if (firstHit?.face) {
        const worldNormal = firstHit.face.normal
          .clone()
          .transformDirection(firstHit.object.matrixWorld)
          .round();
        const pt = firstHit.point
          .clone()
          .addScaledVector(worldNormal, BLOCKBENCH_UNIT_M * 0.45);
        const gx = Math.floor(pt.x / BLOCKBENCH_UNIT_M) + 0.5;
        const gy = Math.max(0.5, Math.floor(pt.y / BLOCKBENCH_UNIT_M) + 0.5);
        const gz = Math.floor(pt.z / BLOCKBENCH_UNIT_M) + 0.5;
        return [gx, gy, gz];
      }

      const groundHits = raycaster.intersectObject(groundPlaneMesh, false);
      if (groundHits.length > 0) {
        const pt = groundHits[0].point;
        const gx = Math.floor(pt.x / BLOCKBENCH_UNIT_M) + 0.5;
        const gz = Math.floor(pt.z / BLOCKBENCH_UNIT_M) + 0.5;
        return [gx, 0.5, gz];
      }

      return null;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (toolRef.current !== 'add') {
        if (hoverGhost.visible) {
          hoverGhost.visible = false;
          requestRender();
        }
        return;
      }
      const now = performance.now();
      if (now - lastHoverRayAt < 35) return;
      lastHoverRayAt = now;

      const cell = getAddTargetCenter(e);
      if (cell) {
        hoverGhost.position.set(
          cell[0] * BLOCKBENCH_UNIT_M,
          cell[1] * BLOCKBENCH_UNIT_M,
          cell[2] * BLOCKBENCH_UNIT_M
        );
        (hoverGhost.material as THREE.MeshBasicMaterial).color.set(activeColorRef.current);
        hoverGhost.visible = true;
      } else {
        hoverGhost.visible = false;
      }
      requestRender();
    };

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const movedDist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (movedDist > 5) return; // Was an orbit/pan drag
      if (gizmo.dragging) return;

      const activeTool = toolRef.current;

      if (activeTool === 'add') {
        const cell = getAddTargetCenter(e);
        if (!cell) return;
        const [gx, gy, gz] = cell;
        const newCubes: BlockbenchCube[] = [
          {
            id: nextBlockbenchCubeId('vox'),
            name: `voxel_${cubesRef.current.length + 1}`,
            position: [gx, gy, gz],
            size: [1, 1, 1],
            rotation: [0, 0, 0],
            color: activeColorRef.current,
            roughness: 0.7,
            metalness: 0.08,
            visible: true,
          },
        ];
        if (mirrorXRef.current && Math.abs(gx) > 0.01) {
          newCubes.push({
            id: nextBlockbenchCubeId('vox_m'),
            name: `voxel_mirror_${cubesRef.current.length + 2}`,
            position: [-gx, gy, gz],
            size: [1, 1, 1],
            rotation: [0, 0, 0],
            color: activeColorRef.current,
            roughness: 0.7,
            metalness: 0.08,
            visible: true,
          });
        }
        commitCubesRef.current((prev) => [...prev, ...newCubes]);
        setSelectedId(newCubes[0].id);
        return;
      }

      updateNdc(e);
      raycaster.setFromCamera(pointerNdc, camera);
      const activeMeshes = Array.from(meshById.values()).filter((m) => m.visible);
      const hits = raycaster.intersectObjects(activeMeshes, false);

      if (hits.length === 0) {
        if (activeTool === 'move' || activeTool === 'rotate' || activeTool === 'scale') {
          setSelectedId(null);
        }
        return;
      }

      const hitId = hits[0].object.userData.cubeId as string | undefined;
      if (!hitId) return;
      const targetCube = cubesRef.current.find((c) => c.id === hitId);
      if (!targetCube) return;

      if (activeTool === 'eyedropper') {
        setActiveColor(targetCube.color);
        setPalette((prev) => (prev.includes(targetCube.color) ? prev : [targetCube.color, ...prev].slice(0, 18)));
        setNoticeMsg(`Picked color ${targetCube.color}`);
        return;
      }

      if (activeTool === 'paint') {
        const mirrorPos = [-targetCube.position[0], targetCube.position[1], targetCube.position[2]];
        commitCubesRef.current((prev) =>
          prev.map((c) => {
            if (c.id === hitId) return { ...c, color: activeColorRef.current };
            if (
              mirrorXRef.current &&
              Math.abs(c.position[0] - mirrorPos[0]) < 0.05 &&
              Math.abs(c.position[1] - mirrorPos[1]) < 0.05 &&
              Math.abs(c.position[2] - mirrorPos[2]) < 0.05
            ) {
              return { ...c, color: activeColorRef.current };
            }
            return c;
          })
        );
        setSelectedId(hitId);
        return;
      }

      if (activeTool === 'erase') {
        const mirrorPos = [-targetCube.position[0], targetCube.position[1], targetCube.position[2]];
        commitCubesRef.current((prev) =>
          prev.filter((c) => {
            if (c.id === hitId) return false;
            if (
              mirrorXRef.current &&
              Math.abs(c.position[0] - mirrorPos[0]) < 0.05 &&
              Math.abs(c.position[1] - mirrorPos[1]) < 0.05 &&
              Math.abs(c.position[2] - mirrorPos[2]) < 0.05
            ) {
              return false;
            }
            return true;
          })
        );
        if (selectedIdRef.current === hitId) setSelectedId(null);
        return;
      }

      // Move / Rotate / Scale selection
      setSelectedId(hitId);
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (disposed) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      requestRender();
    };
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);

    threeRuntimeRef.current = {
      scene,
      camera,
      renderer,
      orbit,
      gizmo,
      modelGroup,
      gridHelper,
      groundPlaneMesh,
      hoverGhost,
      selectionBox,
      meshById,
      requestRender,
      setCameraPreset,
    };

    requestRender();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      gizmo.detach();
      gizmo.dispose();
      orbit.dispose();
      ghostGeom.dispose();
      ghostMat.dispose();
      groundPlaneGeom.dispose();
      groundPlaneMat.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      threeRuntimeRef.current = null;
    };
  }, []);

  // Rebuild interactive cube meshes + attach gizmo whenever cubes / selectedId / tool / snap / wireframe change
  useEffect(() => {
    const rt = threeRuntimeRef.current;
    if (!rt) return;

    rt.gizmo.detach();
    rt.meshById.forEach((m) => {
      m.geometry.dispose();
      if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
      else m.material.dispose();
    });
    rt.meshById.clear();
    rt.modelGroup.clear();

    for (const cube of cubes) {
      const w = Math.max(0.05, cube.size[0]) * BLOCKBENCH_UNIT_M;
      const h = Math.max(0.05, cube.size[1]) * BLOCKBENCH_UNIT_M;
      const d = Math.max(0.05, cube.size[2]) * BLOCKBENCH_UNIT_M;
      const geom = new THREE.BoxGeometry(w, h, d);
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(cube.color),
        roughness: cube.roughness,
        metalness: cube.metalness,
        wireframe,
      });
      const mesh = new THREE.Mesh(geom, mat);
      mesh.name = cube.name;
      mesh.visible = cube.visible;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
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
      mesh.userData.cubeId = cube.id;
      rt.modelGroup.add(mesh);
      rt.meshById.set(cube.id, mesh);
    }

    rt.gridHelper.visible = showGrid;
    rt.hoverGhost.visible = tool === 'add' ? rt.hoverGhost.visible : false;

    const themeHexMap: Record<'slate' | 'blueprint' | 'obsidian' | 'skyline', string> = {
      slate: '#131822',
      blueprint: '#0b223d',
      obsidian: '#06070a',
      skyline: '#1a2b44',
    };
    const bgHex = themeHexMap[viewportTheme];
    (rt.scene.background as THREE.Color).set(bgHex);
    if (rt.scene.fog instanceof THREE.Fog) {
      rt.scene.fog.color.set(bgHex);
    }

    const selectedMesh = selectedId ? rt.meshById.get(selectedId) : null;
    if (selectedMesh && selectedMesh.visible) {
      rt.selectionBox.setFromObject(selectedMesh);
      rt.selectionBox.visible = true;

      if (tool === 'move' || tool === 'rotate' || tool === 'scale') {
        rt.gizmo.setMode(
          tool === 'move' ? 'translate' : tool === 'rotate' ? 'rotate' : 'scale'
        );
        rt.gizmo.setTranslationSnap(snapStep > 0 ? snapStep * BLOCKBENCH_UNIT_M : null);
        rt.gizmo.setRotationSnap(snapStep > 0 ? THREE.MathUtils.degToRad(15) : null);
        rt.gizmo.setScaleSnap(snapStep > 0 ? 0.25 : null);
        rt.gizmo.attach(selectedMesh);
      }
    } else {
      rt.selectionBox.visible = false;
    }

    rt.requestRender();
  }, [cubes, selectedId, tool, snapStep, wireframe, showGrid, viewportTheme]);

  const selectedCube = useMemo(
    () => cubes.find((c) => c.id === selectedId) ?? null,
    [cubes, selectedId]
  );

  const updateSelectedCube = (patch: Partial<BlockbenchCube>) => {
    if (!selectedId) return;
    commitCubes((prev) => prev.map((c) => (c.id === selectedId ? { ...c, ...patch } : c)));
  };

  const handleAddNewCube = () => {
    const newCube: BlockbenchCube = {
      id: nextBlockbenchCubeId('cube'),
      name: `cube_${cubes.length + 1}`,
      position: [0, 4, 0],
      size: [4, 4, 4],
      rotation: [0, 0, 0],
      color: activeColor,
      roughness: 0.65,
      metalness: 0.12,
      visible: true,
    };
    commitCubes((prev) => [...prev, newCube]);
    setSelectedId(newCube.id);
    setTool('move');
  };

  const handleDuplicateSelected = () => {
    if (!selectedCube) return;
    const dup: BlockbenchCube = {
      ...selectedCube,
      id: nextBlockbenchCubeId('dup'),
      name: `${selectedCube.name}_copy`,
      position: [
        selectedCube.position[0] + 1,
        selectedCube.position[1],
        selectedCube.position[2],
      ],
    };
    commitCubes((prev) => [...prev, dup]);
    setSelectedId(dup.id);
  };

  const handleDeleteSelected = () => {
    if (!selectedId) return;
    commitCubes((prev) => prev.filter((c) => c.id !== selectedId));
    setSelectedId(null);
  };

  const handleMirrorSelectedFlipX = () => {
    if (!selectedCube) return;
    const mirrored: BlockbenchCube = {
      ...selectedCube,
      id: nextBlockbenchCubeId('mir'),
      name: `${selectedCube.name}_mirror`,
      position: [-selectedCube.position[0], selectedCube.position[1], selectedCube.position[2]],
      rotation: [selectedCube.rotation[0], -selectedCube.rotation[1], -selectedCube.rotation[2]],
    };
    commitCubes((prev) => [...prev, mirrored]);
    setSelectedId(mirrored.id);
  };

  const handleSubdivideSelected = () => {
    if (!selectedCube) return;
    if (selectedCube.size.some((s) => s < 0.5)) {
      setErrorMsg('Cube is already smaller than 0.5 px and cannot be subdivided further.');
      return;
    }
    setErrorMsg(null);
    const half: [number, number, number] = [
      selectedCube.size[0] * 0.5,
      selectedCube.size[1] * 0.5,
      selectedCube.size[2] * 0.5,
    ];
    const [cx, cy, cz] = selectedCube.position;
    const children: BlockbenchCube[] = [];
    let part = 1;
    for (const sx of [-0.5, 0.5]) {
      for (const sy of [-0.5, 0.5]) {
        for (const sz of [-0.5, 0.5]) {
          children.push({
            ...selectedCube,
            id: nextBlockbenchCubeId(`sub_${part}`),
            name: `${selectedCube.name}_${part++}`,
            position: [cx + sx * half[0], cy + sy * half[1], cz + sz * half[2]],
            size: half,
          });
        }
      }
    }
    commitCubes((prev) => [...prev.filter((c) => c.id !== selectedCube.id), ...children]);
    setSelectedId(children[0].id);
    setNoticeMsg(`Subdivided "${selectedCube.name}" into 8 sculptable cubes!`);
  };

  const handleCenterModelXZ = () => {
    if (cubes.length === 0) return;
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const c of cubes) {
      minX = Math.min(minX, c.position[0] - c.size[0] * 0.5);
      maxX = Math.max(maxX, c.position[0] + c.size[0] * 0.5);
      minZ = Math.min(minZ, c.position[2] - c.size[2] * 0.5);
      maxZ = Math.max(maxZ, c.position[2] + c.size[2] * 0.5);
    }
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    commitCubes((prev) =>
      prev.map((c) => ({
        ...c,
        position: [roundSnap(c.position[0] - cx, 0.25), c.position[1], roundSnap(c.position[2] - cz, 0.25)],
      }))
    );
    setNoticeMsg('Centered model cleanly at X=0, Z=0.');
  };

  const handleGroundModelY = () => {
    if (cubes.length === 0) return;
    let minY = Infinity;
    for (const c of cubes) {
      minY = Math.min(minY, c.position[1] - c.size[1] * 0.5);
    }
    commitCubes((prev) =>
      prev.map((c) => ({
        ...c,
        position: [c.position[0], roundSnap(c.position[1] - minY, 0.25), c.position[2]],
      }))
    );
    setNoticeMsg('Grounded model flat onto floor (Y = 0).');
  };

  const handleScaleAllCubes = (factor: number) => {
    if (cubes.length === 0) return;
    commitCubes((prev) =>
      prev.map((c) => ({
        ...c,
        position: [
          roundSnap(c.position[0] * factor, 0.25),
          roundSnap(c.position[1] * factor, 0.25),
          roundSnap(c.position[2] * factor, 0.25),
        ],
        size: [
          Math.max(0.25, roundSnap(c.size[0] * factor, 0.25)),
          Math.max(0.25, roundSnap(c.size[1] * factor, 0.25)),
          Math.max(0.25, roundSnap(c.size[2] * factor, 0.25)),
        ],
      }))
    );
    setNoticeMsg(`Scaled model ×${factor}.`);
  };

  const handlePaintAllCubes = () => {
    if (cubes.length === 0) return;
    commitCubes((prev) => prev.map((c) => ({ ...c, color: activeColor })));
    setNoticeMsg(`Applied ${activeColor} to all ${cubes.length} cubes.`);
  };

  const handleUpload2DToBlockbench = async (file: File) => {
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const loaded = await loadImageFromFile(file);
      setLoaded2DSource(loaded);
      import2DImageAsCubes(loaded, { fileName: loaded.fileName });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load image.');
    }
  };

  const handleExportGlb = async () => {
    const visibleCubes = cubes.filter((c) => c.visible);
    if (visibleCubes.length === 0) {
      setErrorMsg('Add or unhide at least one cube before exporting .GLB.');
      return;
    }
    setIsExporting(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const exportGroup = buildBlockbenchExportGroup(visibleCubes, {
        bloxdGripTransform: bloxdGripExport,
        modelName: sanitizeGlbFileName(modelName).replace(/\.glb$/i, ''),
      });
      const fileName = sanitizeGlbFileName(modelName || 'blockbench_model');
      const byteSize = await exportObjectAsGlb(exportGroup, fileName);

      // Dispose export group geometries & materials
      exportGroup.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
          else m.material?.dispose();
        }
      });

      setNoticeMsg(
        `Downloaded ${fileName} (${formatBytes(byteSize)}${
          bloxdGripExport ? ' · Bloxd Grip Y=45° Z=15°' : ''
        })`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to export .GLB file.');
    } finally {
      setIsExporting(false);
    }
  };

  const toolsList: Array<{
    id: BlockbenchTool;
    label: string;
    shortcut: string;
    icon: React.ReactNode;
  }> = [
    { id: 'move', label: 'Move', shortcut: 'G', icon: <Move className="w-3.5 h-3.5" /> },
    { id: 'rotate', label: 'Rotate', shortcut: 'R', icon: <RotateCw className="w-3.5 h-3.5" /> },
    { id: 'scale', label: 'Resize', shortcut: 'S', icon: <Scaling className="w-3.5 h-3.5" /> },
    { id: 'add', label: 'Add Voxel', shortcut: 'A', icon: <Plus className="w-3.5 h-3.5" /> },
    { id: 'paint', label: 'Paint', shortcut: 'B', icon: <Paintbrush className="w-3.5 h-3.5" /> },
    { id: 'eyedropper', label: 'Pick', shortcut: 'I', icon: <Pipette className="w-3.5 h-3.5" /> },
    { id: 'erase', label: 'Erase', shortcut: 'E', icon: <Eraser className="w-3.5 h-3.5" /> },
  ];

  return (
    <div
      className={`grid grid-cols-1 lg:grid-cols-12 gap-4 ${
        fullHeight ? 'h-full min-h-[640px]' : 'min-h-[660px]'
      }`}
    >
      {/* LEFT PANEL: Blockbench Outliner & 2D Sprite Importer */}
      <aside className="lg:col-span-3 bg-[#10151f] border border-white/[0.08] rounded-xl p-3.5 flex flex-col gap-3 min-h-[300px] max-h-[760px]">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-[#00e5ff]" />
            <span>Outliner ({cubes.length})</span>
          </h3>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleAddNewCube}
              title="Add Cube"
              className="h-7 px-2 rounded-md bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-[11px] font-semibold inline-flex items-center gap-1"
            >
              <Plus className="w-3 h-3" />
              <span>Cube</span>
            </button>
            <button
              type="button"
              disabled={!selectedCube}
              onClick={handleDuplicateSelected}
              title="Duplicate Selected Cube"
              className="h-7 w-7 rounded-md bg-[#161e2c] hover:bg-[#1e293b] disabled:opacity-40 border border-white/[0.08] text-slate-300 inline-flex items-center justify-center"
            >
              <Copy className="w-3 h-3" />
            </button>
            <button
              type="button"
              disabled={!selectedCube}
              onClick={handleDeleteSelected}
              title="Delete Selected Cube"
              className="h-7 w-7 rounded-md bg-rose-500/15 hover:bg-rose-500/25 disabled:opacity-40 border border-rose-500/30 text-rose-300 inline-flex items-center justify-center"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* 2D Sprite Import -> Editable Blockbench Cubes */}
        <div className="rounded-lg bg-[#0b0f17] border border-white/[0.06] p-2.5 space-y-2">
          <div className="flex items-center justify-between text-[11px] text-slate-300 font-medium">
            <span>2D Sprite to Cubes</span>
            <label className="text-[11px] text-[#00e5ff] hover:text-[#80f3ff] cursor-pointer inline-flex items-center gap-1">
              <Upload className="w-3 h-3" />
              <span>Upload PNG</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) void handleUpload2DToBlockbench(file);
                }}
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-1 text-[10px]">
            <select
              value={importRes}
              onChange={(e) => setImportRes(Number(e.target.value))}
              className="h-7 rounded bg-[#141a24] border border-white/[0.08] px-1.5 text-slate-200"
              aria-label="Sprite resolution"
            >
              <option value={16}>16px</option>
              <option value={24}>24px</option>
              <option value={32}>32px</option>
            </select>
            <select
              value={importDepth}
              onChange={(e) => setImportDepth(e.target.value as VoxelDepthMode)}
              className="h-7 rounded bg-[#141a24] border border-white/[0.08] px-1.5 text-slate-200"
              aria-label="Extrusion depth style"
            >
              <option value="flat">Flat</option>
              <option value="beveled">Beveled</option>
              <option value="relief">Relief</option>
            </select>
            <select
              value={importThickness}
              onChange={(e) => setImportThickness(Number(e.target.value))}
              className="h-7 rounded bg-[#141a24] border border-white/[0.08] px-1.5 text-slate-200"
              aria-label="Extrusion layers"
            >
              <option value={1}>1 Layer</option>
              <option value={2}>2 Layers</option>
              <option value={3}>3 Layers</option>
              <option value={4}>4 Layers</option>
            </select>
          </div>

          <label className="flex items-center justify-between text-[11px] text-slate-400 cursor-pointer">
            <span>Smart Merge Rows (Faster Edit)</span>
            <input
              type="checkbox"
              checked={mergeRunsOnImport}
              onChange={(e) => setMergeRunsOnImport(e.target.checked)}
              className="accent-[#00e5ff]"
            />
          </label>

          {loaded2DSource && (
            <button
              type="button"
              onClick={() =>
                import2DImageAsCubes(loaded2DSource, {
                  fileName: loaded2DSource.fileName,
                })
              }
              className="w-full h-7 rounded-md bg-[#162231] hover:bg-[#1e3147] border border-[#00e5ff]/35 text-[11px] font-semibold text-[#99f6ff] inline-flex items-center justify-center gap-1.5"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              <span className="truncate">Rebuild from {loaded2DSource.fileName}</span>
            </button>
          )}
        </div>

        {/* Quick Blockbench Presets */}
        <div className="grid grid-cols-4 gap-1">
          {(
            [
              { id: 'sword-cubes', label: 'Sword' },
              { id: 'robot-buddy', label: 'Drone' },
              { id: 'crate', label: 'Crate' },
              { id: 'empty', label: 'Blank' },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                const next = createBlockbenchStarter(p.id);
                commitCubes(next.cubes);
                setSelectedId(next.cubes[0]?.id ?? null);
                setPalette(next.palette);
                setModelName(next.name);
                setNoticeMsg(`Loaded ${p.label} workbench template.`);
                threeRuntimeRef.current?.setCameraPreset('persp');
              }}
              className="h-7 rounded bg-[#141a24] hover:bg-[#1c2533] border border-white/[0.06] text-[11px] text-slate-300 hover:text-white"
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Cube Outliner List */}
        <div className="flex-1 min-h-0 overflow-y-auto space-y-1 pr-0.5">
          {cubes.map((cube) => {
            const isSel = cube.id === selectedId;
            return (
              <div
                key={cube.id}
                onClick={() => setSelectedId(cube.id)}
                className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded-md text-xs cursor-pointer border transition-colors ${
                  isSel
                    ? 'bg-[#00e5ff]/15 border-[#00e5ff]/60 text-white'
                    : 'bg-[#0b0f17] border-white/[0.04] text-slate-300 hover:border-white/[0.15]'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-3 h-3 rounded-sm border border-white/25 shrink-0"
                    style={{ backgroundColor: cube.color }}
                  />
                  <span className="truncate font-medium">{cube.name}</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[10px] font-mono tabular-nums text-slate-500">
                    {cube.size.map((v) => Math.round(v * 10) / 10).join('×')}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      commitCubes((prev) =>
                        prev.map((c) => (c.id === cube.id ? { ...c, visible: !c.visible } : c))
                      );
                    }}
                    className="text-slate-400 hover:text-white p-0.5"
                    aria-label={cube.visible ? 'Hide cube' : 'Show cube'}
                  >
                    {cube.visible ? (
                      <Eye className="w-3.5 h-3.5" />
                    ) : (
                      <EyeOff className="w-3.5 h-3.5 text-slate-600" />
                    )}
                  </button>
                </div>
              </div>
            );
          })}
          {cubes.length === 0 && (
            <div className="text-center py-8 text-xs text-slate-500">
              Workbench is empty. Click + Cube or switch to Add Voxel (A).
            </div>
          )}
        </div>
      </aside>

      {/* CENTER PANEL: Blockbench 3D Viewport & Modeling Tools */}
      <section className="lg:col-span-6 flex flex-col bg-[#0c1118] border border-white/[0.08] rounded-xl overflow-hidden min-h-[460px]">
        {/* Top Modeling Toolbar */}
        <div className="px-3 py-2 bg-[#121824] border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-1">
            {toolsList.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTool(item.id)}
                title={`${item.label} (${item.shortcut})`}
                className={`h-8 px-2.5 rounded-md text-[11px] font-semibold inline-flex items-center gap-1.5 border transition-colors whitespace-nowrap ${
                  tool === item.id
                    ? 'bg-[#00e5ff] text-slate-950 border-[#00e5ff]'
                    : 'bg-[#171f2e] text-slate-300 border-white/[0.07] hover:text-white'
                }`}
              >
                {item.icon}
                <span className="hidden sm:inline">{item.label}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={undoStack.length === 0}
              onClick={handleUndo}
              title="Undo (Ctrl+Z)"
              className="h-8 w-8 rounded-md bg-[#171f2e] disabled:opacity-35 border border-white/[0.08] text-slate-200 hover:text-white inline-flex items-center justify-center"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={redoStack.length === 0}
              onClick={handleRedo}
              title="Redo (Ctrl+Y)"
              className="h-8 w-8 rounded-md bg-[#171f2e] disabled:opacity-35 border border-white/[0.08] text-slate-200 hover:text-white inline-flex items-center justify-center"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Secondary Precision Bar: Snap, Mirror X, Grid, Camera Views */}
        <div className="px-3 py-1.5 bg-[#0f141e] border-b border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-[11px] shrink-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setMirrorX((v) => !v)}
              className={`h-6 px-2 rounded border inline-flex items-center gap-1 whitespace-nowrap ${
                mirrorX
                  ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                  : 'bg-[#161e2c] border-white/[0.06] text-slate-300'
              }`}
            >
              <FlipHorizontal2 className="w-3 h-3" />
              <span>Mirror X</span>
            </button>

            <select
              value={snapStep}
              onChange={(e) => setSnapStep(Number(e.target.value))}
              className="h-6 rounded bg-[#161e2c] border border-white/[0.06] px-1.5 text-[11px] text-slate-200"
              aria-label="Grid snap precision"
            >
              <option value={1}>Snap: 1 px</option>
              <option value={0.5}>Snap: 0.5 px</option>
              <option value={0.25}>Snap: 0.25 px</option>
              <option value={0}>Snap: Free</option>
            </select>

            <button
              type="button"
              onClick={() => setShowGrid((v) => !v)}
              className={`h-6 px-2 rounded border inline-flex items-center gap-1 ${
                showGrid
                  ? 'bg-[#00e5ff]/15 border-[#00e5ff]/45 text-[#99f6ff]'
                  : 'bg-[#161e2c] border-white/[0.06] text-slate-400'
              }`}
            >
              <Box className="w-3 h-3" />
              <span>Grid</span>
            </button>

            <button
              type="button"
              onClick={() => setWireframe((v) => !v)}
              className={`h-6 px-2 rounded border inline-flex items-center gap-1 ${
                wireframe
                  ? 'bg-[#00e5ff]/15 border-[#00e5ff]/45 text-[#99f6ff]'
                  : 'bg-[#161e2c] border-white/[0.06] text-slate-400'
              }`}
            >
              <Grid3x3 className="w-3 h-3" />
              <span>Wire</span>
            </button>

            <select
              value={viewportTheme}
              onChange={(e) =>
                setViewportTheme(e.target.value as 'slate' | 'blueprint' | 'obsidian' | 'skyline')
              }
              className="h-6 rounded bg-[#161e2c] border border-white/[0.06] px-1.5 text-[11px] text-slate-200"
              aria-label="Viewport theme"
            >
              <option value="slate">Theme: Slate</option>
              <option value="blueprint">Theme: Blueprint</option>
              <option value="obsidian">Theme: Obsidian</option>
              <option value="skyline">Theme: Skyline</option>
            </select>
          </div>

          <div className="flex items-center gap-1">
            {(['persp', 'front', 'side', 'top'] as const).map((view) => (
              <button
                key={view}
                type="button"
                onClick={() => threeRuntimeRef.current?.setCameraPreset(view)}
                className="h-6 px-2 rounded bg-[#161e2c] hover:bg-[#1e293b] border border-white/[0.06] text-slate-300 hover:text-white capitalize"
              >
                {view}
              </button>
            ))}
          </div>
        </div>

        {/* Interactive Three.js Canvas Mount */}
        <div className="relative flex-1 min-h-[380px]">
          <div ref={mountRef} className="absolute inset-0" />

          {contextLost && (
            <div className="absolute inset-0 bg-[#0b0f17]/90 flex flex-col items-center justify-center gap-2 text-center p-4">
              <p className="text-sm font-semibold text-white">3D Viewport Context Paused</p>
              <p className="text-xs text-slate-400">Waiting for WebGL restoration...</p>
            </div>
          )}

          {/* Subtle bottom-left tool hint (zero backdrop-blur over WebGL per threejs skill) */}
          <div className="pointer-events-none absolute bottom-3 left-3 bg-[#0b0f17]/90 border border-white/[0.1] rounded-lg px-2.5 py-1.5 text-[11px] text-slate-300">
            {tool === 'move' && 'Click cube to select · Drag colored XYZ arrows to move · Right-drag to pan'}
            {tool === 'rotate' && 'Drag RGB rings to rotate selected cube'}
            {tool === 'scale' && 'Drag axis handles to resize Width / Height / Depth'}
            {tool === 'add' && 'Click any cube face or ground grid to place a new voxel'}
            {tool === 'paint' && 'Click any cube to paint with selected color'}
            {tool === 'eyedropper' && 'Click any cube to copy its color'}
            {tool === 'erase' && 'Click any cube to remove it'}
          </div>
        </div>
      </section>

      {/* RIGHT PANEL: Blockbench Transform Inspector, Palette & .GLB Export */}
      <aside className="lg:col-span-3 bg-[#10151f] border border-white/[0.08] rounded-xl p-3.5 flex flex-col gap-3.5 overflow-y-auto max-h-[760px]">
        {/* Transform Numeric Inspector */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-white">Element Transform</h4>
            {selectedCube && (
              <button
                type="button"
                onClick={handleMirrorSelectedFlipX}
                className="text-[11px] text-[#00e5ff] hover:text-[#80f3ff] inline-flex items-center gap-1"
              >
                <FlipHorizontal2 className="w-3 h-3" />
                <span>Mirror Copy</span>
              </button>
            )}
          </div>

          {selectedCube ? (
            <div className="space-y-2.5 rounded-lg bg-[#0b0f17] border border-white/[0.06] p-2.5">
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Element Name</label>
                <input
                  type="text"
                  value={selectedCube.name}
                  maxLength={40}
                  onChange={(e) => updateSelectedCube({ name: e.target.value })}
                  className="w-full h-7 rounded bg-[#141a24] border border-white/[0.08] px-2 text-xs text-slate-100 focus:outline-none focus:border-[#00e5ff]"
                />
              </div>

              {(
                [
                  { label: 'Position (X / Y / Z)', key: 'position', step: snapStep || 0.25 },
                  { label: 'Size (W / H / D)', key: 'size', step: snapStep || 0.25, min: 0.25 },
                  { label: 'Rotation (RX / RY / RZ)', key: 'rotation', step: 15 },
                ] as const
              ).map((group) => (
                <div key={group.key}>
                  <span className="block text-[10px] text-slate-400 mb-1">{group.label}</span>
                  <div className="grid grid-cols-3 gap-1">
                    {[0, 1, 2].map((axis) => (
                      <input
                        key={axis}
                        type="number"
                        step={group.step}
                        min={'min' in group ? group.min : undefined}
                        value={selectedCube[group.key][axis]}
                        onChange={(e) => {
                          const parsed = Number(e.target.value);
                          if (!Number.isFinite(parsed)) return;
                          const val = 'min' in group ? Math.max(group.min, parsed) : parsed;
                          const updated = [...selectedCube[group.key]] as [number, number, number];
                          updated[axis] = val;
                          updateSelectedCube({ [group.key]: updated });
                        }}
                        className="h-7 w-full rounded bg-[#141a24] border border-white/[0.08] px-1.5 text-[11px] font-mono tabular-nums text-slate-100 focus:outline-none focus:border-[#00e5ff]"
                      />
                    ))}
                  </div>
                </div>
              ))}

              {/* Per-Cube Finish */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <div>
                  <div className="flex justify-between text-[10px] text-slate-400">
                    <span>Rough</span>
                    <span className="font-mono tabular-nums">{selectedCube.roughness.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.02}
                    value={selectedCube.roughness}
                    onChange={(e) => updateSelectedCube({ roughness: Number(e.target.value) })}
                    className="w-full accent-[#00e5ff]"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[10px] text-slate-400">
                    <span>Metal</span>
                    <span className="font-mono tabular-nums">{selectedCube.metalness.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={selectedCube.metalness}
                    onChange={(e) => updateSelectedCube({ metalness: Number(e.target.value) })}
                    className="w-full accent-[#00e5ff]"
                  />
                </div>
              </div>
              {selectedCube && (
                <button
                  type="button"
                  onClick={handleSubdivideSelected}
                  className="w-full h-7 rounded bg-[#162231] hover:bg-[#1e3147] border border-[#00e5ff]/35 text-[11px] font-semibold text-[#99f6ff] transition-colors"
                >
                  Subdivide Cube (2×2×2)
                </button>
              )}
            </div>
          ) : (
            <div className="rounded-lg bg-[#0b0f17] border border-white/[0.06] p-3 text-[11px] text-slate-400">
              Select a cube in the 3D viewport or Outliner to edit its position, size, rotation, and material.
            </div>
          )}

          {/* Global Model Utilities */}
          <div className="grid grid-cols-4 gap-1 pt-1">
            <button
              type="button"
              onClick={handleCenterModelXZ}
              title="Center entire model on X=0 Z=0"
              className="h-7 rounded bg-[#141a24] hover:bg-[#1c2533] border border-white/[0.06] text-[10px] font-semibold text-slate-200 whitespace-nowrap"
            >
              Center XZ
            </button>
            <button
              type="button"
              onClick={handleGroundModelY}
              title="Snap bottom of model to Y=0"
              className="h-7 rounded bg-[#141a24] hover:bg-[#1c2533] border border-white/[0.06] text-[10px] font-semibold text-slate-200 whitespace-nowrap"
            >
              Floor Y=0
            </button>
            <button
              type="button"
              onClick={() => handleScaleAllCubes(0.5)}
              title="Halve size of whole model"
              className="h-7 rounded bg-[#141a24] hover:bg-[#1c2533] border border-white/[0.06] text-[10px] font-semibold text-slate-200 whitespace-nowrap"
            >
              Scale 0.5×
            </button>
            <button
              type="button"
              onClick={() => handleScaleAllCubes(1.5)}
              title="Scale whole model 1.5x"
              className="h-7 rounded bg-[#141a24] hover:bg-[#1c2533] border border-white/[0.06] text-[10px] font-semibold text-slate-200 whitespace-nowrap"
            >
              Scale 1.5×
            </button>
          </div>
        </div>

        {/* Color & Paint Palette */}
        <div className="space-y-2 border-t border-white/[0.06] pt-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-white">Paint &amp; Material</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handlePaintAllCubes}
                className="h-6 px-2 rounded bg-[#161e2c] hover:bg-[#1e293b] border border-white/[0.08] text-[10px] font-semibold text-slate-200 whitespace-nowrap"
                title="Paint all cubes with active color"
              >
                Paint All
              </button>
              <input
                type="color"
                value={activeColor}
                onChange={(e) => {
                  const hex = e.target.value;
                  setActiveColor(hex);
                  if (selectedCube && (tool === 'move' || tool === 'rotate' || tool === 'scale' || tool === 'paint')) {
                    updateSelectedCube({ color: hex });
                  }
                }}
                className="w-6 h-6 rounded cursor-pointer bg-transparent border-0"
                aria-label="Active color"
              />
              <span className="text-[11px] font-mono text-slate-300">{activeColor}</span>
            </div>
          </div>

          <div className="grid grid-cols-8 gap-1">
            {(palette.length > 0 ? palette : DEFAULT_SWATCHES).slice(0, 16).map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => {
                  setActiveColor(hex);
                  if (selectedCube && (tool === 'move' || tool === 'rotate' || tool === 'scale' || tool === 'paint')) {
                    updateSelectedCube({ color: hex });
                  }
                }}
                title={hex}
                className={`h-6 rounded border transition-transform ${
                  activeColor.toLowerCase() === hex.toLowerCase()
                    ? 'border-white scale-110 z-10'
                    : 'border-white/15 hover:scale-105'
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        </div>

        {/* Export .GLB Section */}
        <div className="mt-auto pt-3 border-t border-white/[0.06] space-y-2">
          <div>
            <label className="block text-[10px] text-slate-400 mb-1">Output Filename</label>
            <div className="flex items-center rounded-lg bg-[#0b0f17] border border-white/[0.08] overflow-hidden focus-within:border-emerald-400/70">
              <input
                type="text"
                value={modelName}
                onChange={(e) => setModelName(e.target.value)}
                maxLength={60}
                className="flex-1 bg-transparent px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none"
              />
              <span className="px-2 text-[11px] font-mono text-slate-500 border-l border-white/[0.06]">
                .glb
              </span>
            </div>
          </div>

          <label className="flex items-center justify-between text-[11px] text-slate-300 cursor-pointer rounded-md bg-[#0b0f17] border border-white/[0.06] px-2.5 py-1.5">
            <span>Bloxd.io Held Grip (Y=45° Z=15°)</span>
            <input
              type="checkbox"
              checked={bloxdGripExport}
              onChange={(e) => setBloxdGripExport(e.target.checked)}
              className="accent-emerald-400"
            />
          </label>

          <button
            type="button"
            disabled={isExporting || cubes.filter((c) => c.visible).length === 0}
            onClick={() => void handleExportGlb()}
            className="w-full h-9 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-xs inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>{isExporting ? 'Exporting .GLB...' : 'Export Edited .GLB'}</span>
          </button>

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
    </div>
  );
};
