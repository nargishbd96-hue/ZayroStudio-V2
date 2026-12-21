import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { zayroSfx } from './zayroAudio';
import { getZayroHighScore, saveZayroHighScore } from './zayroGamesMeta';

type AimMode = 'gridshot' | 'tracking' | 'flick';
type Phase = 'menu' | 'playing' | 'summary';

function detectSoftwareGl(): boolean {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

function makeArenaGridTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#070d16';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = 'rgba(34,211,238,0.22)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 8; i++) {
    const p = i * 64;
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 512); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(512, p); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

export const ProReflexAimTrainer: React.FC<{ onBack?: () => void }> = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [phase, setPhase] = useState<Phase>('menu');
  const [mode, setMode] = useState<AimMode>('gridshot');
  const [sensitivity, setSensitivity] = useState(1.0);
  const [crosshairColor, setCrosshairColor] = useState('#10b981');
  const [hud, setHud] = useState({ score: 0, time: 60, accuracy: 100, streak: 0, best: 0, hits: 0, shots: 0 });
  const [locked, setLocked] = useState(false);

  const stateRef = useRef({
    phase: 'menu' as Phase,
    mode: 'gridshot' as AimMode,
    sensitivity: 1.0,
    score: 0,
    timeLeft: 60,
    hits: 0,
    shots: 0,
    streak: 0,
    maxStreak: 0,
    holding: false,
    yaw: 0,
    pitch: 0,
    flickAtCenter: true,
    trackPhase: 0,
    trackTick: 0,
  });

  useEffect(() => { stateRef.current.mode = mode; }, [mode]);
  useEffect(() => { stateRef.current.sensitivity = sensitivity; }, [sensitivity]);

  const startFnRef = useRef<() => void>(() => {});

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const isSoftwareGl = detectSoftwareGl();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050a12);
    scene.fog = new THREE.Fog(0x050a12, 16, 42);

    const camera = new THREE.PerspectiveCamera(72, Math.max(1, mount.clientWidth) / Math.max(1, mount.clientHeight), 0.1, 80);
    camera.position.set(0, 2.2, 6);
    camera.rotation.order = 'YXZ';

    const renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    mount.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const gridTex = makeArenaGridTexture();
    gridTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    const wallMat = new THREE.MeshStandardMaterial({ map: gridTex, roughness: 0.72, metalness: 0.25 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), wallMat);
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(30, 14), wallMat);
    backWall.position.set(0, 7, -12);
    scene.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(24, 14), wallMat);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-14, 7, 0);
    scene.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(24, 14), wallMat);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(14, 7, 0);
    scene.add(rightWall);

    // Neon trim rails
    const railMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 1.2, roughness: 0.25, metalness: 0.6 });
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(28, 0.14, 0.2), railMat);
    topRail.position.set(0, 9.2, -11.9);
    scene.add(topRail);
    const botRail = new THREE.Mesh(new THREE.BoxGeometry(28, 0.14, 0.2), railMat);
    botRail.position.set(0, 0.15, -11.9);
    scene.add(botRail);

    const hemi = new THREE.HemisphereLight(0x7dd3fc, 0x0f172a, 0.85);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xffffff, 1.4);
    key.position.set(6, 12, 8);
    scene.add(key);

    const targetGeo = new THREE.SphereGeometry(0.68, 22, 18);
    const targets: THREE.Mesh[] = [];
    const targetMatA = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x0891b2, emissiveIntensity: 1.1, roughness: 0.18, metalness: 0.35 });
    const targetMatB = new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 1.1, roughness: 0.18, metalness: 0.35 });

    const randomTargetPos = (avoid: THREE.Mesh[]) => {
      for (let tries = 0; tries < 25; tries++) {
        const x = (Math.random() - 0.5) * 11.5;
        const y = 1.6 + Math.random() * 5.2;
        const z = -9.8;
        if (avoid.every((t) => Math.hypot(t.position.x - x, t.position.y - y) > 1.85)) {
          return { x, y, z };
        }
      }
      return { x: (Math.random() - 0.5) * 10, y: 4, z: -9.8 };
    };

    const spawnModeTargets = () => {
      targets.forEach((t) => scene.remove(t));
      targets.length = 0;
      const st = stateRef.current;
      if (st.mode === 'gridshot') {
        for (let i = 0; i < 3; i++) {
          const m = new THREE.Mesh(targetGeo, i === 0 ? targetMatA : targetMatB);
          const p = randomTargetPos(targets);
          m.position.set(p.x, p.y, p.z);
          scene.add(m);
          targets.push(m);
        }
      } else if (st.mode === 'tracking') {
        const m = new THREE.Mesh(targetGeo, targetMatA);
        m.scale.setScalar(1.12);
        m.position.set(0, 4, -9.8);
        scene.add(m);
        targets.push(m);
      } else {
        st.flickAtCenter = true;
        const m = new THREE.Mesh(targetGeo, targetMatB);
        m.scale.setScalar(0.88);
        m.position.set(0, 3.8, -9.8);
        scene.add(m);
        targets.push(m);
      }
    };

    const raycaster = new THREE.Raycaster();
    const centerNdc = new THREE.Vector2(0, 0);

    const syncHud = () => {
      const st = stateRef.current;
      const accuracy = st.shots > 0 ? Math.round((st.hits / st.shots) * 100) : 100;
      setHud({
        score: Math.round(st.score),
        time: Math.max(0, Math.ceil(st.timeLeft)),
        accuracy,
        streak: st.streak,
        best: getZayroHighScore('pro-reflex'),
        hits: st.hits,
        shots: st.shots,
      });
    };

    const startGame = () => {
      const st = stateRef.current;
      st.phase = 'playing';
      st.score = 0;
      st.timeLeft = 60;
      st.hits = 0;
      st.shots = 0;
      st.streak = 0;
      st.maxStreak = 0;
      st.yaw = 0;
      st.pitch = 0.08;
      st.trackPhase = 0;
      st.holding = false;
      spawnModeTargets();
      setPhase('playing');
      syncHud();
      zayroSfx.beep(true);
      try {
        renderer.domElement.requestPointerLock?.();
      } catch {
        // fallback drag/hover works too
      }
    };
    startFnRef.current = startGame;

    const fireShot = () => {
      const st = stateRef.current;
      if (st.phase !== 'playing') return;
      raycaster.setFromCamera(centerNdc, camera);
      const hits = raycaster.intersectObjects(targets, false);
      st.shots += 1;
      if (hits.length > 0) {
        const hitObj = hits[0].object as THREE.Mesh;
        st.hits += 1;
        st.streak += 1;
        st.maxStreak = Math.max(st.maxStreak, st.streak);
        st.score += 100 + Math.min(st.streak * 10, 150);
        zayroSfx.hit();
        if (st.mode === 'gridshot') {
          const p = randomTargetPos(targets.filter((t) => t !== hitObj));
          hitObj.position.set(p.x, p.y, p.z);
        } else if (st.mode === 'flick') {
          st.flickAtCenter = !st.flickAtCenter;
          if (st.flickAtCenter) {
            hitObj.position.set(0, 3.8, -9.8);
            hitObj.material = targetMatB;
          } else {
            const p = randomTargetPos([]);
            hitObj.position.set(p.x, p.y, p.z);
            hitObj.material = targetMatA;
          }
        }
      } else {
        st.streak = 0;
        zayroSfx.miss();
      }
      syncHud();
    };

    const onMouseMove = (e: MouseEvent) => {
      const st = stateRef.current;
      if (st.phase !== 'playing') return;
      const sens = 0.0022 * st.sensitivity;
      if (document.pointerLockElement === renderer.domElement) {
        st.yaw -= e.movementX * sens;
        st.pitch -= e.movementY * sens;
      } else {
        const rect = renderer.domElement.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
        const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
        st.yaw = -nx * 1.15;
        st.pitch = -ny * 0.72 + 0.14;
      }
      st.yaw = Math.max(-0.95, Math.min(0.95, st.yaw));
      st.pitch = Math.max(-0.45, Math.min(0.62, st.pitch));
    };

    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0 || stateRef.current.phase !== 'playing') return;
      stateRef.current.holding = true;
      if (document.pointerLockElement !== renderer.domElement) {
        try { renderer.domElement.requestPointerLock?.(); } catch { /* ignore */ }
      }
      if (stateRef.current.mode !== 'tracking') {
        fireShot();
      }
    };
    const onMouseUp = () => { stateRef.current.holding = false; };
    const onPointerLock = () => setLocked(document.pointerLockElement === renderer.domElement);

    const onResize = () => {
      if (!mount) return;
      const w = Math.max(1, mount.clientWidth);
      const h = Math.max(1, mount.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    renderer.domElement.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('mousemove', onMouseMove);
    document.addEventListener('pointerlockchange', onPointerLock);
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    let frameId = 0;
    let lastUiSync = 0;

    const tick = () => {
      const dt = Math.min(0.05, clock.getDelta());
      const st = stateRef.current;

      camera.rotation.y = st.yaw;
      camera.rotation.x = st.pitch;

      if (st.phase === 'playing') {
        st.timeLeft -= dt;
        if (st.mode === 'tracking' && targets[0]) {
          st.trackPhase += dt * 1.4;
          targets[0].position.x = Math.sin(st.trackPhase * 1.15) * 4.8 + Math.sin(st.trackPhase * 2.3) * 1.2;
          targets[0].position.y = 3.8 + Math.cos(st.trackPhase * 1.7) * 1.9;
          st.trackTick += dt;
          if (st.holding && st.trackTick >= 0.08) {
            st.trackTick = 0;
            st.shots += 1;
            raycaster.setFromCamera(centerNdc, camera);
            if (raycaster.intersectObjects(targets, false).length > 0) {
              st.hits += 1;
              st.streak += 1;
              st.score += 35;
              targets[0].material = targetMatB;
              zayroSfx.hit();
            } else {
              st.streak = 0;
              targets[0].material = targetMatA;
            }
          }
        }

        if (st.timeLeft <= 0) {
          st.timeLeft = 0;
          st.phase = 'summary';
          saveZayroHighScore('pro-reflex', st.score);
          try { document.exitPointerLock?.(); } catch { /* ignore */ }
          setPhase('summary');
          syncHud();
          zayroSfx.checkpoint();
        } else if (performance.now() - lastUiSync > 120) {
          lastUiSync = performance.now();
          syncHud();
        }
      }

      renderer.render(scene, camera);
      frameId = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      cancelAnimationFrame(frameId);
      renderer.domElement.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('pointerlockchange', onPointerLock);
      window.removeEventListener('resize', onResize);
      try { if (document.pointerLockElement === renderer.domElement) document.exitPointerLock?.(); } catch { /* ignore */ }
      gridTex.dispose();
      wallMat.dispose();
      railMat.dispose();
      targetGeo.dispose();
      targetMatA.dispose();
      targetMatB.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <div className="relative w-full h-full bg-[#050a12] overflow-hidden select-none">
      <div ref={mountRef} className="w-full h-full" />

      {/* Live HUD */}
      {phase === 'playing' && (
        <>
          <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
            <div className="flex items-center gap-4 px-4 py-2 rounded-xl bg-slate-950/80 border border-cyan-500/35 text-xs font-mono">
              <div><span className="text-slate-400">SCORE </span><span className="text-cyan-300 font-bold">{hud.score}</span></div>
              <div><span className="text-slate-400">TIME </span><span className="text-white font-bold">{hud.time}s</span></div>
              <div><span className="text-slate-400">ACC </span><span className="text-emerald-300 font-bold">{hud.accuracy}%</span></div>
              <div><span className="text-slate-400">STREAK </span><span className="text-amber-300 font-bold">{hud.streak}</span></div>
            </div>
            <div className="px-3 py-1.5 rounded-lg bg-slate-950/75 border border-slate-700 text-[11px] text-slate-300">
              {locked ? 'Pointer Locked (ESC to unlock)' : 'Click arena to lock aim'}
            </div>
          </div>

          {/* Center Crosshair */}
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
            <div className="relative w-6 h-6">
              <div className="absolute left-1/2 top-0 -translate-x-1/2 w-0.5 h-2 rounded" style={{ backgroundColor: crosshairColor }} />
              <div className="absolute left-1/2 bottom-0 -translate-x-1/2 w-0.5 h-2 rounded" style={{ backgroundColor: crosshairColor }} />
              <div className="absolute top-1/2 left-0 -translate-y-1/2 h-0.5 w-2 rounded" style={{ backgroundColor: crosshairColor }} />
              <div className="absolute top-1/2 right-0 -translate-y-1/2 h-0.5 w-2 rounded" style={{ backgroundColor: crosshairColor }} />
            </div>
          </div>
        </>
      )}

      {/* Start Menu Overlay */}
      {phase === 'menu' && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#04080e]/80 p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#0b131e] border border-cyan-500/40 p-6 space-y-5 text-center shadow-2xl">
            <div>
              <h2 className="font-display text-2xl font-bold text-white">Pro Reflex Aim Trainer</h2>
              <p className="text-xs text-slate-400 mt-1">3D FPS Precision Arena · Best: {getZayroHighScore('pro-reflex')}</p>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {([['gridshot', 'Gridshot'], ['tracking', 'Tracking'], ['flick', 'Flick Shot']] as const).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setMode(id)}
                  className={`py-2.5 px-2 rounded-lg text-xs font-bold border transition-colors ${
                    mode === id
                      ? 'bg-cyan-500 border-cyan-400 text-slate-950'
                      : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="space-y-2 text-left">
              <div className="flex justify-between text-xs text-slate-300">
                <span>Mouse Sensitivity</span>
                <span className="font-mono text-cyan-300">{sensitivity.toFixed(1)}x</span>
              </div>
              <input
                type="range" min="0.3" max="2.5" step="0.1" value={sensitivity}
                onChange={(e) => setSensitivity(Number(e.target.value))}
                className="w-full accent-cyan-400"
              />
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-slate-300">Crosshair Color</span>
                <div className="flex gap-2">
                  {['#10b981', '#22d3ee', '#f43f5e', '#facc15'].map((c) => (
                    <button
                      key={c} type="button" onClick={() => setCrosshairColor(c)}
                      className={`w-5 h-5 rounded-full border-2 ${crosshairColor === c ? 'border-white scale-110' : 'border-transparent'}`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => startFnRef.current()}
              className="w-full py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm transition-colors"
            >
              Start Training (60s)
            </button>
          </div>
        </div>
      )}

      {/* Summary Overlay */}
      {phase === 'summary' && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#04080e]/85 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#0b131e] border border-emerald-500/40 p-6 space-y-4 text-center">
            <h2 className="font-display text-2xl font-bold text-white">Session Complete</h2>
            <div className="grid grid-cols-2 gap-3 text-xs font-mono">
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800"><div className="text-slate-400">Score</div><div className="text-xl text-cyan-300 font-bold">{hud.score}</div></div>
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800"><div className="text-slate-400">Accuracy</div><div className="text-xl text-emerald-300 font-bold">{hud.accuracy}%</div></div>
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800"><div className="text-slate-400">Hits / Shots</div><div className="text-base text-white font-bold">{hud.hits} / {hud.shots}</div></div>
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800"><div className="text-slate-400">Best Score</div><div className="text-base text-amber-300 font-bold">{hud.best}</div></div>
            </div>
            <button
              type="button"
              onClick={() => startFnRef.current()}
              className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm"
            >
              Play Again
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
