import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { zayroSfx } from './zayroAudio';
import { getZayroHighScore, saveZayroHighScore } from './zayroGamesMeta';

interface RunnerItem {
  mesh: THREE.Mesh;
  kind: 'barrier' | 'high' | 'coin' | 'magnet' | 'x2';
  lane: number;
  z: number;
}

export const CyberRunner3DGame: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [phase, setPhase] = useState<'menu' | 'playing' | 'gameover'>('menu');
  const [hud, setHud] = useState({ score: 0, coins: 0, best: 0, magnet: 0, x2: 0 });
  const startFnRef = useRef<() => void>(() => {});

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x090418);
    scene.fog = new THREE.Fog(0x090418, 18, 76);

    const camera = new THREE.PerspectiveCamera(68, Math.max(1, mount.clientWidth) / Math.max(1, mount.clientHeight), 0.1, 120);
    camera.position.set(0, 4.4, 8.2);
    camera.lookAt(0, 1.4, -10);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    mount.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    scene.add(new THREE.HemisphereLight(0xc084fc, 0x0f172a, 1.0));
    const dir = new THREE.DirectionalLight(0x38bdf8, 1.5);
    dir.position.set(6, 12, 8);
    scene.add(dir);

    const laneX = [-2.6, 0, 2.6];

    // Road deck & neon rails
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(9.6, 180),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.72, metalness: 0.35 })
    );
    road.rotation.x = -Math.PI / 2;
    road.position.z = -70;
    scene.add(road);

    const railMat = new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0x9333ea, emissiveIntensity: 1.4, roughness: 0.25 });
    [-4.6, 4.6].forEach((rx) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 180), railMat);
      rail.position.set(rx, 0.14, -70);
      scene.add(rail);
    });
    const divMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x0891b2, emissiveIntensity: 0.9 });
    [-1.3, 1.3].forEach((dx) => {
      const d = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 180), divMat);
      d.position.set(dx, 0.02, -70);
      scene.add(d);
    });

    // City tunnel pillars
    const arches: THREE.Mesh[] = [];
    const archMat = new THREE.MeshStandardMaterial({ color: 0x1e1b4b, emissive: 0x4c1d95, emissiveIntensity: 0.45 });
    for (let i = 0; i < 14; i++) {
      const a = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.22, 8, 24, Math.PI), archMat);
      a.position.set(0, 0, -i * 12);
      scene.add(a);
      arches.push(a);
    }

    // Player composite hover-runner group
    const playerGroup = new THREE.Group();
    const torso = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 1.25, 0.55),
      new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x0891b2, emissiveIntensity: 0.6, roughness: 0.25, metalness: 0.5 })
    );
    torso.position.y = 0.85;
    playerGroup.add(torso);
    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.62, 0.62),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 })
    );
    head.position.y = 1.8;
    playerGroup.add(head);
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.18, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xec4899, emissive: 0xdb2777, emissiveIntensity: 1.5 })
    );
    visor.position.set(0, 1.82, -0.28);
    playerGroup.add(visor);
    scene.add(playerGroup);

    const barrierGeo = new THREE.BoxGeometry(2.0, 1.35, 0.65);
    const highGeo = new THREE.BoxGeometry(2.1, 1.3, 0.6);
    const coinGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.14, 14);
    coinGeo.rotateX(Math.PI / 2);
    const powGeo = new THREE.OctahedronGeometry(0.48);

    const barrierMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xbe123c, emissiveIntensity: 0.9, roughness: 0.3 });
    const highMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.8, roughness: 0.3 });
    const coinMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.9, metalness: 0.85, roughness: 0.2 });
    const magMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 1.2 });
    const x2Mat = new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 1.2 });

    const items: RunnerItem[] = [];
    const st = {
      active: false,
      lane: 1,
      x: 0,
      y: 0,
      vy: 0,
      sliding: 0,
      speed: 20,
      score: 0,
      coins: 0,
      magnet: 0,
      x2: 0,
      spawnTimer: 0,
    };

    const clearItems = () => {
      for (const it of items) scene.remove(it.mesh);
      items.length = 0;
    };

    const spawnRow = () => {
      const blockedLane = Math.floor(Math.random() * 3);
      const isHigh = Math.random() < 0.38;
      const b = new THREE.Mesh(isHigh ? highGeo : barrierGeo, isHigh ? highMat : barrierMat);
      b.position.set(laneX[blockedLane], isHigh ? 2.05 : 0.68, -74);
      scene.add(b);
      items.push({ mesh: b, kind: isHigh ? 'high' : 'barrier', lane: blockedLane, z: -74 });

      const freeLane = (blockedLane + 1 + Math.floor(Math.random() * 2)) % 3;
      const r = Math.random();
      if (r < 0.1) {
        const isMag = Math.random() < 0.5;
        const pm = new THREE.Mesh(powGeo, isMag ? magMat : x2Mat);
        pm.position.set(laneX[freeLane], 1.1, -74);
        scene.add(pm);
        items.push({ mesh: pm, kind: isMag ? 'magnet' : 'x2', lane: freeLane, z: -74 });
      } else {
        for (let k = 0; k < 3; k++) {
          const cm = new THREE.Mesh(coinGeo, coinMat);
          cm.position.set(laneX[freeLane], 0.9, -70 - k * 2.4);
          scene.add(cm);
          items.push({ mesh: cm, kind: 'coin', lane: freeLane, z: -70 - k * 2.4 });
        }
      }
    };

    const startGame = () => {
      clearItems();
      st.active = true;
      st.lane = 1;
      st.x = 0; st.y = 0; st.vy = 0;
      st.sliding = 0;
      st.speed = 21;
      st.score = 0;
      st.coins = 0;
      st.magnet = 0;
      st.x2 = 0;
      st.spawnTimer = 0.2;
      setPhase('playing');
      setHud({ score: 0, coins: 0, best: getZayroHighScore('cyber-runner-3d'), magnet: 0, x2: 0 });
      zayroSfx.beep(true);
    };
    startFnRef.current = startGame;

    const onKeyDown = (e: KeyboardEvent) => {
      if (!st.active) return;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        st.lane = Math.max(0, st.lane - 1);
        zayroSfx.whoosh();
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        st.lane = Math.min(2, st.lane + 1);
        zayroSfx.whoosh();
      } else if ((e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') && st.y <= 0.05) {
        st.vy = 12.6;
        st.sliding = 0;
        zayroSfx.jump();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        st.sliding = 0.65;
        if (st.y > 0.2) st.vy = -14;
        zayroSfx.whoosh();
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
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    let frameId = 0;
    let lastHud = 0;

    const tick = () => {
      const dt = Math.min(0.05, clock.getDelta());

      if (st.active) {
        st.speed = Math.min(46, st.speed + dt * 0.45);
        st.score += dt * st.speed * (st.x2 > 0 ? 2 : 1);
        if (st.magnet > 0) st.magnet = Math.max(0, st.magnet - dt);
        if (st.x2 > 0) st.x2 = Math.max(0, st.x2 - dt);
        if (st.sliding > 0) st.sliding = Math.max(0, st.sliding - dt);

        st.x += (laneX[st.lane] - st.x) * Math.min(1, dt * 14);
        st.vy -= 30 * dt;
        st.y = Math.max(0, st.y + st.vy * dt);
        if (st.y === 0 && st.vy < 0) st.vy = 0;

        playerGroup.position.set(st.x, st.y, 0);
        playerGroup.scale.y = st.sliding > 0 ? 0.5 : 1.0;

        for (const a of arches) {
          a.position.z += st.speed * dt;
          if (a.position.z > 12) a.position.z -= arches.length * 12;
        }

        st.spawnTimer -= dt;
        if (st.spawnTimer <= 0) {
          spawnRow();
          st.spawnTimer = Math.max(0.62, 1.38 - (st.speed - 20) * 0.025);
        }

        for (let i = items.length - 1; i >= 0; i--) {
          const it = items[i];
          it.z += st.speed * dt;
          it.mesh.position.z = it.z;
          if (it.kind === 'coin' || it.kind === 'magnet' || it.kind === 'x2') {
            it.mesh.rotation.y += dt * 4.5;
            if (it.kind === 'coin' && st.magnet > 0 && Math.abs(it.z) < 9) {
              it.mesh.position.x += (st.x - it.mesh.position.x) * Math.min(1, dt * 10);
            }
          }

          const dx = Math.abs(it.mesh.position.x - st.x);
          const dz = Math.abs(it.z);
          if (dz < 1.05 && dx < 1.1) {
            if (it.kind === 'coin') {
              st.coins += 1;
              st.score += st.x2 > 0 ? 40 : 20;
              zayroSfx.coin();
              scene.remove(it.mesh);
              items.splice(i, 1);
              continue;
            } else if (it.kind === 'magnet') {
              st.magnet = 8;
              zayroSfx.powerup();
              scene.remove(it.mesh);
              items.splice(i, 1);
              continue;
            } else if (it.kind === 'x2') {
              st.x2 = 8;
              zayroSfx.powerup();
              scene.remove(it.mesh);
              items.splice(i, 1);
              continue;
            } else if (it.kind === 'barrier' && st.y < 1.05) {
              st.active = false;
              saveZayroHighScore('cyber-runner-3d', st.score);
              setPhase('gameover');
              setHud({ score: Math.round(st.score), coins: st.coins, best: getZayroHighScore('cyber-runner-3d'), magnet: 0, x2: 0 });
              zayroSfx.crash();
              break;
            } else if (it.kind === 'high' && st.sliding <= 0) {
              st.active = false;
              saveZayroHighScore('cyber-runner-3d', st.score);
              setPhase('gameover');
              setHud({ score: Math.round(st.score), coins: st.coins, best: getZayroHighScore('cyber-runner-3d'), magnet: 0, x2: 0 });
              zayroSfx.crash();
              break;
            }
          }
          if (it.z > 10) {
            scene.remove(it.mesh);
            items.splice(i, 1);
          }
        }

        if (performance.now() - lastHud > 120) {
          lastHud = performance.now();
          setHud({
            score: Math.round(st.score),
            coins: st.coins,
            best: getZayroHighScore('cyber-runner-3d'),
            magnet: Math.ceil(st.magnet),
            x2: Math.ceil(st.x2),
          });
        }
      }

      renderer.render(scene, camera);
      frameId = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
      clearItems();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <div className="relative w-full h-full bg-[#090418] overflow-hidden select-none">
      <div ref={mountRef} className="w-full h-full" />

      {phase === 'playing' && (
        <div className="absolute top-3 left-3 flex items-center gap-4 px-4 py-2 rounded-xl bg-slate-950/80 border border-purple-500/40 text-xs font-mono text-white pointer-events-none">
          <span>SCORE <strong className="text-cyan-300">{hud.score}</strong></span>
          <span>COINS <strong className="text-amber-300">{hud.coins}</strong></span>
          {hud.magnet > 0 && <span className="text-sky-300">MAGNET {hud.magnet}s</span>}
          {hud.x2 > 0 && <span className="text-emerald-300">2x {hud.x2}s</span>}
        </div>
      )}

      {phase === 'menu' && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#090418]/78 p-4">
          <div className="max-w-sm w-full rounded-2xl bg-[#110a26] border border-purple-500/45 p-6 text-center space-y-4">
            <h2 className="font-display text-2xl font-bold text-white">Cyber Runner 3D</h2>
            <p className="text-xs text-slate-300">A/D or Arrows switch lanes · W/Up/Space jump · S/Down slide</p>
            <p className="font-mono text-xs text-amber-300">Best Score: {getZayroHighScore('cyber-runner-3d')}</p>
            <button type="button" onClick={() => startFnRef.current()} className="w-full py-3 rounded-xl bg-purple-500 hover:bg-purple-400 text-white font-bold text-sm">
              Start Run
            </button>
          </div>
        </div>
      )}

      {phase === 'gameover' && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#090418]/84 p-4">
          <div className="max-w-sm w-full rounded-2xl bg-[#110a26] border border-rose-500/45 p-6 text-center space-y-4">
            <h2 className="font-display text-2xl font-bold text-rose-400">Crashed!</h2>
            <div className="grid grid-cols-3 gap-2 text-xs font-mono">
              <div className="p-2.5 rounded-lg bg-slate-900"><div className="text-slate-400">Score</div><div className="text-cyan-300 font-bold">{hud.score}</div></div>
              <div className="p-2.5 rounded-lg bg-slate-900"><div className="text-slate-400">Coins</div><div className="text-amber-300 font-bold">{hud.coins}</div></div>
              <div className="p-2.5 rounded-lg bg-slate-900"><div className="text-slate-400">Best</div><div className="text-emerald-300 font-bold">{hud.best}</div></div>
            </div>
            <button type="button" onClick={() => startFnRef.current()} className="w-full py-2.5 rounded-xl bg-purple-500 hover:bg-purple-400 text-white font-bold text-sm">
              Run Again
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
