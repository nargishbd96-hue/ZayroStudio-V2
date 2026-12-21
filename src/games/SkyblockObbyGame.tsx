import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { zayroSfx } from './zayroAudio';
import { saveZayroHighScore } from './zayroGamesMeta';

type PlatKind = 'grass' | 'ice' | 'slime' | 'moving' | 'checkpoint';

interface PlatDef {
  mesh: THREE.Mesh;
  kind: PlatKind;
  baseX: number;
  baseY: number;
  baseZ: number;
  w: number;
  h: number;
  d: number;
  phase: number;
  stage: number;
}

function makeBlockTex(top: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 64; i++) {
    ctx.fillStyle = i % 2 === 0 ? accent : 'rgba(255,255,255,0.12)';
    ctx.fillRect((i * 19) % 58, (i * 11) % 58, 6, 6);
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, 61, 61);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  return tex;
}

export const SkyblockObbyGame: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [started, setStarted] = useState(false);
  const [won, setWon] = useState(false);
  const [stage, setStage] = useState(1);
  const [elapsed, setElapsed] = useState(0);
  const startFnRef = useRef<() => void>(() => {});

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x52b6f6);
    scene.fog = new THREE.Fog(0x7cc8f8, 28, 92);

    const camera = new THREE.PerspectiveCamera(74, Math.max(1, mount.clientWidth) / Math.max(1, mount.clientHeight), 0.1, 160);
    camera.rotation.order = 'YXZ';

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    mount.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x3b82f6, 1.0));
    const sun = new THREE.DirectionalLight(0xfffbeb, 1.4);
    sun.position.set(18, 42, 16);
    scene.add(sun);

    const grassTex = makeBlockTex('#22c55e', '#16a34a');
    const iceTex = makeBlockTex('#7dd3fc', '#38bdf8');
    const slimeTex = makeBlockTex('#84cc16', '#4d7c0f');
    const cpTex = makeBlockTex('#facc15', '#f59e0b');
    const moveTex = makeBlockTex('#c084fc', '#9333ea');

    const mats: Record<PlatKind, THREE.MeshStandardMaterial> = {
      grass: new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.8 }),
      ice: new THREE.MeshStandardMaterial({ map: iceTex, roughness: 0.14, metalness: 0.1 }),
      slime: new THREE.MeshStandardMaterial({ map: slimeTex, roughness: 0.35 }),
      moving: new THREE.MeshStandardMaterial({ map: moveTex, roughness: 0.4 }),
      checkpoint: new THREE.MeshStandardMaterial({ map: cpTex, emissive: 0xd97706, emissiveIntensity: 0.35, roughness: 0.35 }),
    };

    // Build 30-platform course
    const platforms: PlatDef[] = [];
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (let i = 0; i < 30; i++) {
      let kind: PlatKind = 'grass';
      if (i > 0 && (i % 5 === 0 || i === 29)) kind = 'checkpoint';
      else if (i % 7 === 2) kind = 'ice';
      else if (i % 7 === 4) kind = 'slime';
      else if (i % 6 === 3) kind = 'moving';

      const w = i === 0 || kind === 'checkpoint' ? 4.4 : 2.8;
      const d = i === 0 || kind === 'checkpoint' ? 4.4 : 2.8;
      const h = 0.8;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats[kind]);
      mesh.position.set(cx, cy, cz);
      scene.add(mesh);
      platforms.push({ mesh, kind, baseX: cx, baseY: cy, baseZ: cz, w, h, d, phase: i * 0.9, stage: i + 1 });

      cz -= 5.2 + (kind === 'slime' ? 1.4 : 0);
      cx += Math.sin(i * 1.1) * 2.1;
      cy += kind === 'slime' ? 2.4 : i % 3 === 0 ? 0.6 : 0.25;
    }

    // Procedural clouds
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.72 });
    for (let i = 0; i < 24; i++) {
      const cg = new THREE.Mesh(new THREE.BoxGeometry(6 + (i % 4) * 2, 1.2, 4 + (i % 3) * 2), cloudMat);
      cg.position.set((Math.random() - 0.5) * 90, 14 + Math.random() * 14, -Math.random() * 160);
      scene.add(cg);
    }

    const keys: Record<string, boolean> = {};
    const player = {
      x: 0, y: 2.2, z: 0,
      vx: 0, vy: 0, vz: 0,
      yaw: 0, pitch: -0.05,
      onGround: false,
      onIce: false,
      cpX: 0, cpY: 2.2, cpZ: 0,
      stage: 1,
      active: false,
      won: false,
      time: 0,
    };

    const startGame = () => {
      player.x = 0; player.y = 2.2; player.z = 0;
      player.vx = 0; player.vy = 0; player.vz = 0;
      player.yaw = 0; player.pitch = -0.05;
      player.cpX = 0; player.cpY = 2.2; player.cpZ = 0;
      player.stage = 1;
      player.time = 0;
      player.won = false;
      player.active = true;
      setStarted(true);
      setWon(false);
      setStage(1);
      setElapsed(0);
      try { renderer.domElement.requestPointerLock?.(); } catch { /* ignore */ }
    };
    startFnRef.current = startGame;

    const onKeyDown = (e: KeyboardEvent) => {
      keys[e.code] = true;
      if (e.code === 'Space' && player.active && player.onGround) {
        player.vy = 9.4;
        player.onGround = false;
        zayroSfx.jump();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => { keys[e.code] = false; };
    const onMouseMove = (e: MouseEvent) => {
      if (!player.active) return;
      if (document.pointerLockElement === renderer.domElement) {
        player.yaw -= e.movementX * 0.0024;
        player.pitch = Math.max(-1.2, Math.min(1.2, player.pitch - e.movementY * 0.0024));
      }
    };
    const onMouseDown = () => {
      if (player.active && document.pointerLockElement !== renderer.domElement) {
        try { renderer.domElement.requestPointerLock?.(); } catch { /* ignore */ }
      }
    };
    const onResize = () => {
      const w = Math.max(1, mount.clientWidth);
      const h = Math.max(1, mount.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousemove', onMouseMove);
    renderer.domElement.addEventListener('mousedown', onMouseDown);
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    let frameId = 0;
    let totalT = 0;
    let lastHud = 0;

    const tick = () => {
      const dt = Math.min(0.04, clock.getDelta());
      totalT += dt;

      // Move moving platforms
      for (const p of platforms) {
        if (p.kind === 'moving') {
          p.mesh.position.x = p.baseX + Math.sin(totalT * 1.45 + p.phase) * 2.4;
        }
      }

      if (player.active && !player.won) {
        player.time += dt;
        const fwd = (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) - (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0);
        const strafe = (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0);
        const sprint = keys['ShiftLeft'] || keys['ShiftRight'] ? 1.45 : 1.0;
        const speed = 7.4 * sprint;

        const dirX = -Math.sin(player.yaw) * fwd + Math.cos(player.yaw) * strafe;
        const dirZ = -Math.cos(player.yaw) * fwd - Math.sin(player.yaw) * strafe;
        const len = Math.hypot(dirX, dirZ) || 1;
        const targetVx = fwd || strafe ? (dirX / len) * speed : 0;
        const targetVz = fwd || strafe ? (dirZ / len) * speed : 0;
        const accel = player.onIce ? 2.1 : 12.5;
        player.vx += (targetVx - player.vx) * Math.min(1, accel * dt);
        player.vz += (targetVz - player.vz) * Math.min(1, accel * dt);

        player.vy -= 22.5 * dt;
        const prevY = player.y;
        player.x += player.vx * dt;
        player.y += player.vy * dt;
        player.z += player.vz * dt;

        player.onGround = false;
        player.onIce = false;

        for (const p of platforms) {
          const px = p.mesh.position.x;
          const py = p.mesh.position.y;
          const pz = p.mesh.position.z;
          const topY = py + p.h * 0.5;
          const withinXZ =
            Math.abs(player.x - px) <= p.w * 0.5 + 0.35 &&
            Math.abs(player.z - pz) <= p.d * 0.5 + 0.35;
          if (withinXZ && player.vy <= 0 && prevY - 1.45 >= topY - 0.35 && player.y - 1.45 <= topY + 0.12) {
            player.y = topY + 1.45;
            if (p.kind === 'slime') {
              player.vy = 13.8;
              zayroSfx.bounce(1.3);
            } else {
              player.vy = 0;
              player.onGround = true;
              player.onIce = p.kind === 'ice';
            }
            if (p.stage > player.stage) {
              player.stage = p.stage;
              setStage(p.stage);
            }
            if (p.kind === 'checkpoint') {
              if (player.cpZ !== pz) {
                player.cpX = px; player.cpY = topY + 1.8; player.cpZ = pz;
                zayroSfx.checkpoint();
              }
              if (p.stage === 30 && !player.won) {
                player.won = true;
                setWon(true);
                saveZayroHighScore('skyblock-obby', Math.max(100, Math.round(5000 - player.time * 25)));
                try { document.exitPointerLock?.(); } catch { /* ignore */ }
              }
            }
          }
        }

        // Fall into void -> respawn at checkpoint
        if (player.y < player.cpY - 16) {
          player.x = player.cpX; player.y = player.cpY; player.z = player.cpZ;
          player.vx = 0; player.vy = 0; player.vz = 0;
          zayroSfx.miss();
        }

        if (performance.now() - lastHud > 120) {
          lastHud = performance.now();
          setElapsed(player.time);
        }
      }

      camera.position.set(player.x, player.y, player.z);
      camera.rotation.y = player.yaw;
      camera.rotation.x = player.pitch;

      renderer.render(scene, camera);
      frameId = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousemove', onMouseMove);
      renderer.domElement.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('resize', onResize);
      try { if (document.pointerLockElement === renderer.domElement) document.exitPointerLock?.(); } catch { /* ignore */ }
      grassTex.dispose(); iceTex.dispose(); slimeTex.dispose(); cpTex.dispose(); moveTex.dispose();
      Object.values(mats).forEach((m) => m.dispose());
      cloudMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <div className="relative w-full h-full bg-[#38bdf8] overflow-hidden select-none">
      <div ref={mountRef} className="w-full h-full" />

      {started && !won && (
        <div className="absolute top-3 left-3 flex items-center gap-4 px-4 py-2 rounded-xl bg-slate-950/80 border border-emerald-500/40 text-xs font-mono text-white pointer-events-none">
          <span>STAGE <strong className="text-emerald-300">{stage}/30</strong></span>
          <span>TIME <strong className="text-amber-300">{elapsed.toFixed(1)}s</strong></span>
          <span className="text-slate-400">WASD · Space · Shift · Mouse</span>
        </div>
      )}

      {!started && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#06121e]/75 p-4">
          <div className="max-w-sm w-full rounded-2xl bg-[#0b1724] border border-emerald-500/40 p-6 text-center space-y-4">
            <h2 className="font-display text-2xl font-bold text-white">Skyblock 3D Obby</h2>
            <p className="text-xs text-slate-300">
              Jump across 30 floating voxel platforms: Grass, slippery Ice, bouncy Slime, Moving blocks, and Checkpoint pads every 5 stages.
            </p>
            <button
              type="button"
              onClick={() => startFnRef.current()}
              className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm"
            >
              Start Parkour
            </button>
          </div>
        </div>
      )}

      {won && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#06121e]/82 p-4">
          <div className="max-w-sm w-full rounded-2xl bg-[#0b1724] border border-amber-400/50 p-6 text-center space-y-4">
            <h2 className="font-display text-2xl font-bold text-amber-300">Course Cleared!</h2>
            <p className="font-mono text-lg text-white">Time: {elapsed.toFixed(2)}s</p>
            <button
              type="button"
              onClick={() => startFnRef.current()}
              className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm"
            >
              Run Again
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
