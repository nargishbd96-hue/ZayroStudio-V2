import * as THREE from 'three';
import type { CodmGrenadeId, CodmMuzzleId, CodmOpticId, CodmTeam, CodmWeaponId } from '../../lib/codmTypes';

// =========================================================================
// PROCEDURAL WEB AUDIO ENGINE FOR CODM TACTICAL OPS
// =========================================================================
let audioCtx: AudioContext | null = null;
function getAudioCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (Ctor) audioCtx = new Ctor();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playCodmGunshot(weaponId: CodmWeaponId, muted: boolean, silenced = false): void {
  if (muted) return;
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // Noise burst
  const len = silenced ? 0.08 : weaponId === 'dlq33' ? 0.24 : weaponId === 'by15' ? 0.2 : 0.11;
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * len), ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (data.length * (silenced ? 0.18 : 0.28)));
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(
    silenced
      ? 920
      : weaponId === 'dlq33'
        ? 1400
        : weaponId === 'by15'
          ? 1100
          : weaponId === 'qq9'
            ? 2600
            : 1900,
    now
  );

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(silenced ? 0.095 : weaponId === 'dlq33' ? 0.28 : 0.18, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + len);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(now);

  // Low-end mechanical punch
  const osc = ctx.createOscillator();
  const oscGain = ctx.createGain();
  osc.type = silenced ? 'sine' : 'triangle';
  osc.frequency.setValueAtTime(silenced ? 260 : weaponId === 'dlq33' ? 130 : weaponId === 'by15' ? 110 : 175, now);
  osc.frequency.exponentialRampToValueAtTime(silenced ? 95 : 38, now + 0.08);
  oscGain.gain.setValueAtTime(silenced ? 0.09 : 0.22, now);
  oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
  osc.connect(oscGain);
  oscGain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.1);
}

export function playCodmHitmarker(headshot: boolean, killed: boolean, muted: boolean): void {
  if (muted) return;
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = headshot ? 'sine' : 'triangle';
  osc.frequency.setValueAtTime(headshot ? 1680 : 940, now);
  if (killed) {
    osc.frequency.setValueAtTime(headshot ? 2100 : 1240, now + 0.04);
  }
  gain.gain.setValueAtTime(headshot ? 0.16 : 0.1, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + (killed ? 0.14 : 0.07));
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.15);
}

export function playCodmReloadSound(muted: boolean): void {
  if (muted) return;
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  for (const [delay, freq] of [
    [0, 320],
    [0.35, 520],
    [0.65, 420],
  ]) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, now + delay);
    gain.gain.setValueAtTime(0.045, now + delay);
    gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.06);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + delay);
    osc.stop(now + delay + 0.07);
  }
}

export function playCodmVoteTick(finalStart: boolean, muted: boolean): void {
  if (muted) return;
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(finalStart ? 1046 : 660, now);
  gain.gain.setValueAtTime(0.09, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + (finalStart ? 0.25 : 0.08));
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + (finalStart ? 0.26 : 0.09));
}

export function playCodmGrenadeSfx(kind: CodmGrenadeId, muted: boolean): void {
  if (muted) return;
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  if (kind === 'frag') {
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.5), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (data.length * 0.35));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  } else if (kind === 'smoke') {
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.6), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (data.length * 0.5));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2200, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  } else {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2900, now);
    osc.frequency.exponentialRampToValueAtTime(2400, now + 0.55);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.56);
  }
}

export function playCodmKillstreakSfx(
  kind: 'uav' | 'boost' | 'airstrike',
  muted: boolean
): void {
  if (muted) return;
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notes = kind === 'uav' ? [660, 880, 1100] : kind === 'boost' ? [523, 784, 1046] : [220, 180, 140];
  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = kind === 'airstrike' ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(freq, now + idx * 0.08);
    gain.gain.setValueAtTime(0.11, now + idx * 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + idx * 0.08);
    osc.stop(now + idx * 0.08 + 0.15);
  });
}

// =========================================================================
// 3D PROCEDURAL WEAPON VIEWMODEL BUILDER
// =========================================================================
export interface WeaponViewModel {
  group: THREE.Group;
  muzzleTip: THREE.Object3D;
  muzzleFlash: THREE.Mesh;
  dispose: () => void;
}

export function createWeaponViewModel(
  weaponId: CodmWeaponId,
  optic: CodmOpticId = 'iron',
  muzzle: CodmMuzzleId = 'standard'
): WeaponViewModel {
  const group = new THREE.Group();
  const mats: THREE.Material[] = [];
  const geos: THREE.BufferGeometry[] = [];

  const part = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    color: number,
    metalness = 0.72,
    roughness = 0.32
  ) => {
    const g = new THREE.BoxGeometry(w, h, d);
    const m = new THREE.MeshStandardMaterial({ color, metalness, roughness });
    geos.push(g);
    mats.push(m);
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };

  if (weaponId === 'm4a1') {
    part(0.06, 0.08, 0.36, 0, 0, -0.1, 0x1e293b); // upper/lower receiver
    part(0.052, 0.058, 0.26, 0, 0.01, -0.4, 0x334155); // quad rail handguard
    part(0.022, 0.022, 0.28, 0, 0.015, -0.58, 0x0f172a, 0.9, 0.25); // barrel
    part(0.04, 0.14, 0.06, 0, -0.09, -0.06, 0x0f172a, 0.3, 0.7); // pistol grip
    part(0.036, 0.16, 0.065, 0, -0.1, -0.19, 0x475569); // curved mag
    part(0.055, 0.09, 0.2, 0, -0.01, 0.16, 0x1e293b, 0.25, 0.65); // stock
    // Holo red-dot optic
    part(0.044, 0.042, 0.075, 0, 0.058, -0.08, 0x0f172a);
    const dotGeo = new THREE.SphereGeometry(0.005, 8, 8);
    const dotMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    geos.push(dotGeo);
    mats.push(dotMat);
    const dot = new THREE.Mesh(dotGeo, dotMat);
    dot.position.set(0, 0.06, -0.08);
    group.add(dot);
  } else if (weaponId === 'dlq33') {
    part(0.065, 0.085, 0.44, 0, 0, -0.06, 0x3f4a3c, 0.45, 0.52); // sniper chassis
    part(0.024, 0.024, 0.54, 0, 0.02, -0.52, 0x0f172a, 0.9, 0.2); // long fluted barrel
    part(0.045, 0.045, 0.09, 0, 0.02, -0.78, 0x1e293b); // muzzle brake
    // Heavy Sniper Scope
    const scopeGeo = new THREE.CylinderGeometry(0.026, 0.024, 0.28, 14);
    const scopeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.85, roughness: 0.25 });
    geos.push(scopeGeo);
    mats.push(scopeMat);
    const scope = new THREE.Mesh(scopeGeo, scopeMat);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.072, -0.08);
    group.add(scope);
    part(0.036, 0.09, 0.09, 0, -0.06, -0.18, 0x1e293b); // box mag
  } else if (weaponId === 'qq9') {
    part(0.052, 0.075, 0.28, 0, 0, -0.08, 0x0f172a, 0.6, 0.4); // compact body
    part(0.034, 0.034, 0.16, 0, 0.01, -0.28, 0x1e293b); // shrouded barrel
    part(0.03, 0.18, 0.048, 0, -0.11, -0.15, 0x334155); // long stick mag
    part(0.036, 0.036, 0.06, 0, 0.055, -0.07, 0x0284c7, 0.4, 0.3); // reflex sight
  } else {
    // BY15 Shotgun
    part(0.065, 0.082, 0.34, 0, 0, -0.08, 0x334155); // receiver
    part(0.028, 0.028, 0.42, 0, 0.025, -0.42, 0x1e293b, 0.88, 0.26); // top barrel
    part(0.026, 0.026, 0.36, 0, -0.005, -0.39, 0x475569); // tube mag
    part(0.054, 0.056, 0.14, 0, -0.012, -0.34, 0x991b1b, 0.2, 0.72); // pump grip
  }

  // Gunsmith Optic Attachment
  if (optic === 'red-dot') {
    part(0.048, 0.046, 0.085, 0, 0.068, -0.09, 0x0f172a, 0.85, 0.28);
    const dotGeo = new THREE.SphereGeometry(0.007, 8, 8);
    const dotMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
    geos.push(dotGeo);
    mats.push(dotMat);
    const dot = new THREE.Mesh(dotGeo, dotMat);
    dot.position.set(0, 0.072, -0.09);
    group.add(dot);
  } else if (optic === 'scope-4x') {
    const scopeGeo = new THREE.CylinderGeometry(0.028, 0.025, 0.26, 14);
    const scopeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.88, roughness: 0.22 });
    geos.push(scopeGeo);
    mats.push(scopeMat);
    const sc = new THREE.Mesh(scopeGeo, scopeMat);
    sc.rotation.x = Math.PI / 2;
    sc.position.set(0, 0.082, -0.09);
    group.add(sc);
  }

  const baseMuzzleZ = weaponId === 'dlq33' ? -0.82 : weaponId === 'qq9' ? -0.37 : -0.72;
  let finalMuzzleZ = baseMuzzleZ;

  // Gunsmith Tactical Silencer Attachment
  if (muzzle === 'silencer') {
    const silGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.22, 14);
    const silMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.82, roughness: 0.3 });
    geos.push(silGeo);
    mats.push(silMat);
    const sil = new THREE.Mesh(silGeo, silMat);
    sil.rotation.x = Math.PI / 2;
    sil.position.set(0, 0.018, baseMuzzleZ - 0.1);
    group.add(sil);
    finalMuzzleZ -= 0.22;
  }

  const muzzleTip = new THREE.Object3D();
  muzzleTip.position.set(0, 0.018, finalMuzzleZ);
  group.add(muzzleTip);

  const flashGeo = new THREE.OctahedronGeometry(muzzle === 'silencer' ? 0.032 : 0.075, 0);
  const flashMat = new THREE.MeshBasicMaterial({
    color: muzzle === 'silencer' ? 0x38bdf8 : 0xfde047,
    transparent: true,
    opacity: muzzle === 'silencer' ? 0.45 : 0.9,
  });
  geos.push(flashGeo);
  mats.push(flashMat);
  const muzzleFlash = new THREE.Mesh(flashGeo, flashMat);
  muzzleFlash.position.copy(muzzleTip.position);
  muzzleFlash.visible = false;
  group.add(muzzleFlash);

  return {
    group,
    muzzleTip,
    muzzleFlash,
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}

// =========================================================================
// 3D REMOTE PLAYER / BOT SOLDIER MODEL BUILDER (With Head & Torso Hitboxes)
// =========================================================================
export interface TacticalSoldierMesh {
  group: THREE.Group;
  headMesh: THREE.Mesh;
  torsoMesh: THREE.Mesh;
  dispose: () => void;
}

export function createTacticalSoldierMesh(
  id: string,
  team: CodmTeam,
  isLocalTeammate = false
): TacticalSoldierMesh {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const armorHex =
    team === 'A'
      ? isLocalTeammate
        ? 0x0ea5e9
        : 0x0284c7
      : team === 'B'
        ? 0xe11d48
        : 0xd97706;

  const uniformMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.72,
    metalness: 0.25,
  });
  const vestMat = new THREE.MeshStandardMaterial({
    color: armorHex,
    roughness: 0.45,
    metalness: 0.45,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: team === 'A' ? 0x38bdf8 : team === 'B' ? 0xfb7185 : 0xfbbf24,
    emissive: team === 'A' ? 0x0284c7 : team === 'B' ? 0xe11d48 : 0xd97706,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });
  mats.push(uniformMat, vestMat, visorMat);

  // Legs
  const legGeo = new THREE.BoxGeometry(0.24, 0.78, 0.26);
  geos.push(legGeo);
  const legL = new THREE.Mesh(legGeo, uniformMat);
  legL.position.set(-0.16, 0.39, 0);
  legL.castShadow = true;
  const legR = new THREE.Mesh(legGeo, uniformMat);
  legR.position.set(0.16, 0.39, 0);
  legR.castShadow = true;
  group.add(legL, legR);

  // Torso (hit target)
  const torsoGeo = new THREE.BoxGeometry(0.62, 0.68, 0.36);
  geos.push(torsoGeo);
  const torsoMesh = new THREE.Mesh(torsoGeo, vestMat);
  torsoMesh.position.set(0, 1.12, 0);
  torsoMesh.castShadow = true;
  torsoMesh.userData = { playerId: id, bodyPart: 'body' };
  group.add(torsoMesh);

  // Arms + Gun silhouette
  const armGeo = new THREE.BoxGeometry(0.18, 0.56, 0.18);
  geos.push(armGeo);
  const armL = new THREE.Mesh(armGeo, uniformMat);
  armL.position.set(-0.4, 1.12, -0.06);
  armL.rotation.x = 0.6;
  const armR = new THREE.Mesh(armGeo, uniformMat);
  armR.position.set(0.4, 1.12, -0.06);
  armR.rotation.x = 0.6;
  group.add(armL, armR);

  const gunGeo = new THREE.BoxGeometry(0.1, 0.12, 0.66);
  geos.push(gunGeo);
  const gun = new THREE.Mesh(gunGeo, uniformMat);
  gun.position.set(0.18, 1.12, -0.36);
  group.add(gun);

  // Helmet / Head (headshot target)
  const headGeo = new THREE.BoxGeometry(0.38, 0.38, 0.38);
  geos.push(headGeo);
  const headMesh = new THREE.Mesh(headGeo, vestMat);
  headMesh.position.set(0, 1.67, 0);
  headMesh.castShadow = true;
  headMesh.userData = { playerId: id, bodyPart: 'head' };
  group.add(headMesh);

  const visorGeo = new THREE.BoxGeometry(0.34, 0.12, 0.08);
  geos.push(visorGeo);
  const visor = new THREE.Mesh(visorGeo, visorMat);
  visor.position.set(0, 1.68, -0.18);
  group.add(visor);

  return {
    group,
    headMesh,
    torsoMesh,
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}
