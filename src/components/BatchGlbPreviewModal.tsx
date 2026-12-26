import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Download, Loader2, X } from 'lucide-react';
import { triggerBinaryDownload } from '../lib/bloxdBatchGlb';
import { formatBytes } from '../lib/imageToVoxelGlb';

interface BatchGlbPreviewModalProps {
  fileName: string;
  glbBytes: Uint8Array;
  subtitle?: string;
  onClose: () => void;
}

export const BatchGlbPreviewModal: React.FC<BatchGlbPreviewModalProps> = ({
  fileName,
  glbBytes,
  subtitle,
  onClose,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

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
    scene.background = new THREE.Color('#090e16');

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(40, w / h, 0.02, 40);
    camera.position.set(1.5, 1.15, 2.2);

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
    scene.environmentIntensity = 0.78;
    room.dispose();
    pmrem.dispose();

    scene.add(new THREE.HemisphereLight('#ffffff', '#1e293b', 0.95));
    const key = new THREE.DirectionalLight('#ffffff', 2.0);
    key.position.set(3, 5, 4);
    scene.add(key);
    const rim = new THREE.DirectionalLight('#00e5ff', 0.7);
    rim.position.set(-3, 2, -3);
    scene.add(rim);

    const grid = new THREE.GridHelper(4, 12, '#1f3a4d', '#132030');
    scene.add(grid);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.autoRotate = !isSoftwareGl;
    controls.autoRotateSpeed = 2.0;

    let disposed = false;
    let rafId = 0;
    let loadedRoot: THREE.Object3D | null = null;
    const blobUrl = URL.createObjectURL(
      new Blob([new Uint8Array(glbBytes)], { type: 'model/gltf-binary' })
    );

    const tick = () => {
      rafId = 0;
      if (disposed) return;
      controls.update();
      renderer.render(scene, camera);
      if (!isSoftwareGl) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const requestRender = () => {
      if (!rafId && !disposed) rafId = window.requestAnimationFrame(tick);
    };

    controls.addEventListener('change', () => {
      if (isSoftwareGl) requestRender();
    });

    const loader = new GLTFLoader();
    loader.load(
      blobUrl,
      (gltf) => {
        if (disposed) return;
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z, 0.1);
        const scale = 1.4 / maxDim;
        root.scale.setScalar(scale);
        root.position.set(-center.x * scale, -box.min.y * scale + 0.01, -center.z * scale);
        scene.add(root);
        loadedRoot = root;

        controls.target.set(0, (size.y * scale) * 0.5, 0);
        camera.position.set(1.5, Math.max(0.9, size.y * scale * 0.9), 2.1);
        controls.update();
        setLoading(false);
        requestRender();
      },
      undefined,
      (err) => {
        if (disposed) return;
        setLoading(false);
        setError(err instanceof Error ? err.message : 'Failed to parse .GLB preview.');
      }
    );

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

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.dispose();
      if (loadedRoot) {
        loadedRoot.traverse((obj) => {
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
      }
      URL.revokeObjectURL(blobUrl);
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, [glbBytes]);

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/85 flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Preview ${fileName}`}
    >
      <div
        className="w-full max-w-xl rounded-2xl bg-[#0f1620] border border-white/[0.12] overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-12 px-4 bg-[#141d2b] border-b border-white/[0.08] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-bold text-white truncate">{fileName}</div>
            <div className="text-[11px] text-slate-400 font-mono truncate">
              {subtitle ? `${subtitle} · ` : ''}
              {formatBytes(glbBytes.byteLength)}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => triggerBinaryDownload(glbBytes, fileName, 'model/gltf-binary')}
              className="h-8 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="h-8 w-8 rounded-lg bg-[#1d2738] hover:bg-[#27354b] text-slate-200 inline-flex items-center justify-center"
              aria-label="Close preview"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="relative h-80 bg-[#090e16]">
          <div ref={mountRef} className="absolute inset-0" />
          {loading && !error && (
            <div className="absolute inset-0 flex items-center justify-center gap-2 text-xs text-slate-200 bg-[#090e16]/80">
              <Loader2 className="w-4 h-4 text-[#00e5ff] animate-spin" />
              <span>Loading 3D preview...</span>
            </div>
          )}
          {error && (
            <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-xs text-rose-400">
              {error}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
