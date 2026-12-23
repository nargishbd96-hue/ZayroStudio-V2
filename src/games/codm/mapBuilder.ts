import * as THREE from 'three';
import { CODM_FLOORS, CODM_RAMPS } from '../../lib/codmMap';
import type { CodmTextureSet } from './textures';

export interface CodmWorldBuildResult {
  root: THREE.Group;
  reactorRingA: THREE.Mesh;
  reactorRingB: THREE.Mesh;
  reactorCore: THREE.Mesh;
  reactorPointLight: THREE.PointLight;
  radarDishGroup: THREE.Group;
  dispose: () => void;
}

function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  castShadow = true,
  receiveShadow = true
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  parent.add(mesh);
  return mesh;
}

export function buildCodmWorld(
  tex: CodmTextureSet,
  enableLights = true
): CodmWorldBuildResult {
  const root = new THREE.Group();
  const mats: THREE.Material[] = [];

  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const asphaltMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.asphalt,
      roughness: 0.85,
      metalness: 0.08,
    })
  );
  const concreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.concrete,
      roughness: 0.86,
      metalness: 0.05,
    })
  );
  const darkConcreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.concrete,
      color: 0x64748b,
      roughness: 0.9,
      metalness: 0.05,
    })
  );
  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.42,
      metalness: 0.82,
    })
  );
  const darkSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.38,
      metalness: 0.85,
    })
  );
  const grateMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.steelGrate,
      roughness: 0.45,
      metalness: 0.78,
    })
  );
  const solarMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.solarCell,
      roughness: 0.16,
      metalness: 0.65,
    })
  );
  const hazardMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.hazardStripe,
      roughness: 0.6,
      metalness: 0.2,
    })
  );
  const metroTileMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.metroTile,
      roughness: 0.78,
      metalness: 0.12,
    })
  );
  const crateMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.crateWood,
      roughness: 0.85,
      metalness: 0.05,
    })
  );
  const sandbagMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.sandbag,
      roughness: 0.94,
      metalness: 0.02,
    })
  );
  const teamABlueGlow = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: 1.5,
      roughness: 0.25,
    })
  );
  const teamBRedGlow = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 1.5,
      roughness: 0.25,
    })
  );
  const reactorGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: 0x06b6d4,
      emissiveIntensity: 2.2,
      roughness: 0.15,
      metalness: 0.2,
    })
  );
  const metroNeonMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc084fc,
      emissive: 0x9333ea,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    })
  );
  const amberGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 1.5,
      roughness: 0.25,
    })
  );

  const containerMats = [
    trackMat(new THREE.MeshStandardMaterial({ map: tex.containerRed, roughness: 0.55, metalness: 0.45 })),
    trackMat(new THREE.MeshStandardMaterial({ map: tex.containerBlue, roughness: 0.55, metalness: 0.45 })),
    trackMat(new THREE.MeshStandardMaterial({ map: tex.containerAmber, roughness: 0.55, metalness: 0.45 })),
    trackMat(new THREE.MeshStandardMaterial({ map: tex.containerOlive, roughness: 0.55, metalness: 0.45 })),
  ];

  // =========================================================================
  // 1. CONTINUOUS PERIMETER VALLEY TERRAIN & HORIZON BACKDROP
  // =========================================================================
  const outerGroundMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x262932, roughness: 0.96, metalness: 0.02 })
  );
  addBox(root, 420, 1, 420, 0, -5.6, 0, outerGroundMat, false, true);

  // Surrounding valley cliffs & industrial skyline silhouettes
  const ridgeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.92, metalness: 0.05 })
  );
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2;
    const dist = 105 + (i % 3) * 18;
    const w = 32 + (i % 4) * 10;
    const h = 14 + (i % 5) * 7;
    const m = addBox(
      root,
      w,
      h,
      26,
      Math.cos(angle) * dist,
      h * 0.5 - 2,
      Math.sin(angle) * dist,
      ridgeMat,
      false,
      false
    );
    m.rotation.y = -angle;
  }

  // Arena Outer Tactical Perimeter Wall
  addBox(root, 126, 7.5, 2.5, 0, 3.75, -64.5, darkConcreteMat);
  addBox(root, 126, 7.5, 2.5, 0, 3.75, 64.5, darkConcreteMat);
  addBox(root, 2.5, 7.5, 129, -61, 3.75, 0, darkConcreteMat);
  addBox(root, 2.5, 7.5, 129, 61, 3.75, 0, darkConcreteMat);

  // =========================================================================
  // 2. WALKABLE FLOORS & RAMPS FROM CODM_FLOORS / CODM_RAMPS
  // =========================================================================
  for (const f of CODM_FLOORS) {
    const w = f.maxX - f.minX;
    const d = f.maxZ - f.minZ;
    const cx = (f.minX + f.maxX) * 0.5;
    const cz = (f.minZ + f.maxZ) * 0.5;
    const isMetro = f.id === 'metro-floor';
    const isGrate = f.id.includes('catwalk') || f.id.includes('bridge') || f.id.includes('tower');
    const thickness = f.y > 0.2 ? 0.35 : 0.6;
    const mat = isMetro ? metroTileMat : isGrate ? grateMat : asphaltMat;
    addBox(root, w, thickness, d, cx, f.y - thickness * 0.5, cz, mat, !isMetro && f.y > 0, true);
  }

  for (const r of CODM_RAMPS) {
    const w = r.maxX - r.minX;
    const d = r.maxZ - r.minZ;
    const cx = (r.minX + r.maxX) * 0.5;
    const cz = (r.minZ + r.maxZ) * 0.5;
    const dy = r.yEnd - r.yStart;
    const run = r.axis === 'z' ? d : w;
    const length = Math.hypot(run, dy);
    const pitchAngle = Math.atan2(dy, run);

    const isMetroRamp = r.id.includes('metro');
    const rampMat = isMetroRamp ? metroTileMat : grateMat;
    const geo = new THREE.BoxGeometry(
      r.axis === 'x' ? length : w,
      0.34,
      r.axis === 'z' ? length : d
    );
    const mesh = new THREE.Mesh(geo, rampMat);
    mesh.position.set(cx, (r.yStart + r.yEnd) * 0.5 - 0.16, cz);
    if (r.axis === 'z') {
      mesh.rotation.x = -pitchAngle;
    } else {
      mesh.rotation.z = pitchAngle;
    }
    mesh.castShadow = !isMetroRamp;
    mesh.receiveShadow = true;
    root.add(mesh);

    // Side rails & metro entrance lighting
    if (isMetroRamp) {
      addBox(root, w + 0.5, 0.25, 0.4, cx, 0.15, r.yStart === 0 ? r.minZ : r.maxZ, metroNeonMat, false, false);
    }
  }

  // =========================================================================
  // 3. TEAM A: NORTH BASE (FORT) — Watchtowers, Battlements & Armored Garage
  // =========================================================================
  const fortGroup = new THREE.Group();
  root.add(fortGroup);

  // Fort Gate Walls (matches fort-wall-*)
  addBox(fortGroup, 9, 4.0, 2.5, -43.5, 2.0, -39.75, concreteMat);
  addBox(fortGroup, 13, 3.4, 2.5, -20.5, 1.7, -39.75, concreteMat);
  addBox(fortGroup, 13, 3.4, 2.5, 20.5, 1.7, -39.75, concreteMat);
  addBox(fortGroup, 9, 4.0, 2.5, 43.5, 2.0, -39.75, concreteMat);
  // Battlement accent stripes & Team A cyan holographic beacons
  addBox(fortGroup, 28, 0.35, 0.4, 0, 3.5, -38.4, teamABlueGlow, false, false);

  // Sniper Watchtowers (West & East)
  for (const side of [-1, 1]) {
    const tx = side * 33;
    const tz = -47;
    addBox(fortGroup, 9, 4.3, 9, tx, 2.15, tz, concreteMat);
    // Corner Steel Support Posts to Roof
    for (const cx of [-4.1, 4.1]) {
      for (const cz of [-4.1, 4.1]) {
        addBox(fortGroup, 0.45, 3.1, 0.45, tx + cx, 5.95, tz + cz, steelMat);
      }
    }
    // Sniper Roof & Parapets
    addBox(fortGroup, 10.4, 0.5, 10.4, tx, 7.65, tz, darkSteelMat);
    addBox(fortGroup, 9.6, 0.9, 0.45, tx, 4.85, tz + 4.7, sandbagMat);
    addBox(fortGroup, 0.45, 0.9, 9.6, tx - 4.7, 4.85, tz, sandbagMat);
    addBox(fortGroup, 0.45, 0.9, 9.6, tx + 4.7, 4.85, tz, sandbagMat);
    addBox(fortGroup, 9.6, 0.25, 0.25, tx, 7.55, tz + 5.1, teamABlueGlow, false, false);
  }

  // North Base Garage + Parked Armored Tactical APC Vehicle
  addBox(fortGroup, 24, 4.8, 1.5, 0, 2.4, -57.25, darkConcreteMat);
  addBox(fortGroup, 1.5, 4.8, 11, -11.25, 2.4, -52.5, darkConcreteMat);
  addBox(fortGroup, 1.5, 4.8, 11, 11.25, 2.4, -52.5, darkConcreteMat);
  addBox(fortGroup, 24.8, 0.5, 11.8, 0, 4.95, -52.5, steelMat);
  // Partially rolled-up shutter header at garage entrance
  addBox(fortGroup, 21, 1.1, 0.4, 0, 4.15, -47.0, hazardMat);

  // Armored Tactical Vehicle (Composite Mesh inside Garage)
  const apc = new THREE.Group();
  apc.position.set(-1.2, 0, -51.2);
  const apcHullMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x364152, roughness: 0.48, metalness: 0.65 }));
  const tireMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9, metalness: 0.1 }));
  const glassMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.12, metalness: 0.8 }));
  addBox(apc, 5.8, 1.35, 3.0, 0, 1.05, 0, apcHullMat);
  addBox(apc, 3.4, 0.85, 2.6, -0.3, 1.95, 0, apcHullMat);
  addBox(apc, 0.35, 0.5, 2.2, 1.45, 1.85, 0, glassMat);
  addBox(apc, 1.2, 0.45, 1.2, -0.3, 2.55, 0, darkSteelMat); // roof turret
  addBox(apc, 1.8, 0.16, 0.16, 0.9, 2.58, 0, darkSteelMat); // barrel
  for (const wx of [-1.9, 1.9]) {
    for (const wz of [-1.45, 1.45]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.5, 14), tireMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wx, 0.62, wz);
      wheel.castShadow = true;
      apc.add(wheel);
    }
  }
  fortGroup.add(apc);
  // Sandbag covers
  addBox(fortGroup, 5, 1.4, 2, -19.5, 0.7, -48, sandbagMat);
  addBox(fortGroup, 5, 1.4, 2, 19.5, 0.7, -48, sandbagMat);

  // =========================================================================
  // 4. ZONE 1: SOLAR FARM (WEST) + BRIDGE TO REACTOR
  // =========================================================================
  const solarGroup = new THREE.Group();
  root.add(solarGroup);
  const solarConfigs = [
    { x: -45, z: -18.25 },
    { x: -45, z: -5.25 },
    { x: -45, z: 7.75 },
    { x: -45, z: 19.75 },
    { x: -32, z: -10.25 },
    { x: -32, z: 10.25 },
  ];
  for (const sc of solarConfigs) {
    // Support stanchions
    addBox(solarGroup, 0.35, 1.35, 0.35, sc.x - 2.8, 0.67, sc.z, steelMat);
    addBox(solarGroup, 0.35, 1.35, 0.35, sc.x + 2.8, 0.67, sc.z, steelMat);
    // Angled photovoltaic solar panel wing
    const panel = new THREE.Mesh(new THREE.BoxGeometry(8.0, 0.16, 3.6), solarMat);
    panel.position.set(sc.x, 1.48, sc.z);
    panel.rotation.x = 0.34;
    panel.castShadow = true;
    panel.receiveShadow = true;
    solarGroup.add(panel);
    // Aluminum frame trim
    const frame = new THREE.Mesh(new THREE.BoxGeometry(8.16, 0.12, 3.74), steelMat);
    frame.position.set(sc.x, 1.44, sc.z);
    frame.rotation.x = 0.34;
    solarGroup.add(frame);
  }
  // Solar Substations
  addBox(solarGroup, 5, 2.8, 5, -22.5, 1.4, -21.5, darkConcreteMat);
  addBox(solarGroup, 5, 2.8, 5, -22.5, 1.4, 21.5, darkConcreteMat);
  addBox(solarGroup, 5.2, 0.25, 5.2, -22.5, 2.85, -21.5, hazardMat);
  addBox(solarGroup, 5.2, 0.25, 5.2, -22.5, 2.85, 21.5, hazardMat);
  // Bridge Guardrails (Zone 1 <-> Zone 2 Bridge at x:-19..-13, y=1.2)
  addBox(solarGroup, 6.2, 0.95, 0.22, -16, 1.65, -4.1, steelMat);
  addBox(solarGroup, 6.2, 0.95, 0.22, -16, 1.65, 4.1, steelMat);

  // =========================================================================
  // 5. ZONE 2: THE REACTOR (MULTI-LEVEL CENTER HUB) + BLAST TUNNEL
  // =========================================================================
  const reactorGroup = new THREE.Group();
  root.add(reactorGroup);

  // Lower & Upper Reactor Containment Caps
  addBox(reactorGroup, 6.8, 1.2, 6.8, 0, 0.6, 0, darkSteelMat);
  addBox(reactorGroup, 6.8, 1.4, 6.8, 0, 8.8, 0, darkSteelMat);
  addBox(reactorGroup, 7.1, 0.3, 7.1, 0, 1.25, 0, hazardMat);

  const reactorCore = new THREE.Mesh(
    new THREE.CylinderGeometry(2.0, 2.0, 7.6, 20),
    reactorGlowMat
  );
  reactorCore.position.set(0, 4.9, 0);
  reactorGroup.add(reactorCore);

  const reactorRingA = new THREE.Mesh(
    new THREE.TorusGeometry(3.4, 0.24, 12, 32),
    steelMat
  );
  reactorRingA.position.set(0, 4.8, 0);
  reactorGroup.add(reactorRingA);

  const reactorRingB = new THREE.Mesh(
    new THREE.TorusGeometry(4.1, 0.2, 12, 32),
    reactorGlowMat
  );
  reactorRingB.position.set(0, 4.8, 0);
  reactorRingB.rotation.x = Math.PI / 3;
  reactorGroup.add(reactorRingB);

  const reactorPointLight = new THREE.PointLight(0x22d3ee, enableLights ? 28 : 0, 36, 1.4);
  reactorPointLight.position.set(0, 5.2, 0);
  reactorGroup.add(reactorPointLight);

  // 4 Structural Corner Pillars holding Upper Catwalk
  for (const px of [-11.2, 11.2]) {
    for (const pz of [-11.2, 11.2]) {
      addBox(reactorGroup, 2.0, 4.5, 2.0, px, 2.25, pz, concreteMat);
      addBox(reactorGroup, 2.15, 0.35, 2.15, px, 4.4, pz, hazardMat);
    }
  }
  // Upper Catwalk Safety Railings
  addBox(reactorGroup, 14.4, 0.85, 0.16, 0, 4.2, -7.2, steelMat);
  addBox(reactorGroup, 14.4, 0.85, 0.16, 0, 4.2, 7.2, steelMat);
  addBox(reactorGroup, 0.16, 0.85, 14.4, -7.2, 4.2, 0, steelMat);
  addBox(reactorGroup, 0.16, 0.85, 14.4, 7.2, 4.2, 0, steelMat);

  // Zone 2 <-> Zone 3 East Blast Tunnel (x: 13..19)
  addBox(reactorGroup, 6.0, 4.2, 1.6, 16, 2.1, -4.6, concreteMat);
  addBox(reactorGroup, 6.0, 4.2, 1.6, 16, 2.1, 4.6, concreteMat);
  addBox(reactorGroup, 6.0, 0.8, 10.8, 16, 4.2, 0, darkConcreteMat);
  addBox(reactorGroup, 5.6, 0.25, 0.3, 16, 3.65, -3.7, amberGlowMat, false, false);
  addBox(reactorGroup, 5.6, 0.25, 0.3, 16, 3.65, 3.7, amberGlowMat, false, false);

  // =========================================================================
  // 6. ZONE 3: CARGO DOCKS (EAST) — Shipping Containers & Port Gantry Crane
  // =========================================================================
  const docksGroup = new THREE.Group();
  root.add(docksGroup);
  const containers = [
    { x: 29, y: 1.5, z: -7, w: 8, h: 3, d: 6, m: 0 },
    { x: 29, y: 1.5, z: -1, w: 8, h: 3, d: 6, m: 1 },
    { x: 39, y: 1.5, z: 7, w: 8, h: 3, d: 6, m: 2 },
    { x: 39, y: 1.5, z: 13, w: 8, h: 3, d: 6, m: 3 },
    { x: 23, y: 1.5, z: -21, w: 4, h: 3, d: 8, m: 1 },
    { x: 41.5, y: 1.5, z: -21.5, w: 9, h: 3, d: 7, m: 0 },
    { x: 41.5, y: 4.5, z: -21.5, w: 9, h: 3, d: 7, m: 2 },
    { x: 50, y: 1.5, z: -5.5, w: 8, h: 3, d: 9, m: 3 },
    { x: 50, y: 4.5, z: -5.5, w: 8, h: 3, d: 9, m: 1 },
    { x: 50, y: 1.5, z: 18.5, w: 8, h: 3, d: 9, m: 0 },
    { x: 23, y: 1.5, z: 17.5, w: 6, h: 3, d: 9, m: 2 },
  ];
  for (const c of containers) {
    addBox(docksGroup, c.w, c.h, c.d, c.x, c.y, c.z, containerMats[c.m % containerMats.length]);
  }
  // Cargo Crates
  addBox(docksGroup, 3, 1.8, 3, 39.5, 0.9, -6.5, crateMat);
  addBox(docksGroup, 3, 1.8, 3, 23.5, 0.9, 6.5, crateMat);
  // Overhead Yellow Industrial Port Gantry Crane
  const craneMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.45, metalness: 0.65 }));
  addBox(docksGroup, 1.4, 13.5, 1.4, 21, 6.75, -14, craneMat);
  addBox(docksGroup, 1.4, 13.5, 1.4, 54, 6.75, -14, craneMat);
  addBox(docksGroup, 36, 1.6, 2.2, 37.5, 13.2, -14, craneMat);
  addBox(docksGroup, 3.2, 1.2, 2.8, 38, 11.8, -14, darkSteelMat);

  // =========================================================================
  // 7. ZONE 4: UNDERGROUND SEWER / METRO TUNNELS (y = -4.8)
  // =========================================================================
  const metroGroup = new THREE.Group();
  root.add(metroGroup);

  // Ceiling structural slabs matching metro-ceil-* colliders
  const metroCeilBoxes = [
    { x: -36.5, w: 7, z: 0, d: 72 },
    { x: 36.5, w: 7, z: 0, d: 72 },
    { x: -15.25, w: 23.5, z: 0, d: 72 },
    { x: 15.25, w: 23.5, z: 0, d: 72 },
    { x: 0, w: 7, z: 0, d: 36 },
    { x: -30, w: 6, z: 0, d: 34 },
    { x: 30, w: 6, z: 0, d: 34 },
  ];
  for (const mc of metroCeilBoxes) {
    addBox(metroGroup, mc.w, 0.5, mc.d, mc.x, -0.35, mc.z, darkConcreteMat, false, true);
  }

  // Metro Walls (x: -40..40, z: -36..36)
  addBox(metroGroup, 82, 4.7, 2, 0, -2.65, -36, darkConcreteMat, false, true);
  addBox(metroGroup, 82, 4.7, 2, 0, -2.65, 36, darkConcreteMat, false, true);
  addBox(metroGroup, 2, 4.7, 72, -40, -2.65, 0, darkConcreteMat, false, true);
  addBox(metroGroup, 2, 4.7, 72, 40, -2.65, 0, darkConcreteMat, false, true);

  // Metro Steel Rails running East-West at y=-4.78
  addBox(metroGroup, 76, 0.12, 0.25, 0, -4.74, -1.2, steelMat, false, false);
  addBox(metroGroup, 76, 0.12, 0.25, 0, -4.74, 1.2, steelMat, false, false);

  // 2 Parked Subway Metro Cars for Flanking Cover
  const subwayBodyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.72 }));
  const subwayAccentMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.4, metalness: 0.4 }));
  for (const sx of [-10.5, 10.5]) {
    addBox(metroGroup, 11, 2.95, 4.2, sx, -3.3, 0, subwayBodyMat, false, true);
    addBox(metroGroup, 11.1, 0.32, 4.3, sx, -3.6, 0, subwayAccentMat, false, false);
    // Glowing subway windows
    addBox(metroGroup, 8.8, 0.75, 4.26, sx, -2.75, 0, amberGlowMat, false, false);
  }
  // Support Columns & Purple/Cyan Neon Strip Lighting inside Metro
  for (const px of [-21, 21]) {
    for (const pz of [-11, 11]) {
      addBox(metroGroup, 2.0, 4.3, 2.0, px, -2.65, pz, concreteMat, false, true);
      addBox(metroGroup, 2.1, 0.24, 2.1, px, -1.2, pz, metroNeonMat, false, false);
    }
  }
  for (const lx of [-24, 0, 24]) {
    addBox(metroGroup, 8, 0.18, 0.45, lx, -0.7, -8, metroNeonMat, false, false);
    addBox(metroGroup, 8, 0.18, 0.45, lx, -0.7, 8, metroNeonMat, false, false);
  }
  if (enableLights) {
    const ml1 = new THREE.PointLight(0xa855f7, 14, 34, 1.5);
    ml1.position.set(-18, -1.4, 0);
    metroGroup.add(ml1);
    const ml2 = new THREE.PointLight(0x22d3ee, 14, 34, 1.5);
    ml2.position.set(18, -1.4, 0);
    metroGroup.add(ml2);
  }

  // =========================================================================
  // 8. TEAM B: SOUTH BASE (BUNKER) — Reinforced Bunker, Radar Dish & Supply Depot
  // =========================================================================
  const bunkerGroup = new THREE.Group();
  root.add(bunkerGroup);

  // Main Bunker Core Walls & Roof
  addBox(bunkerGroup, 10, 3.5, 2, -9, 1.75, 45, darkConcreteMat);
  addBox(bunkerGroup, 10, 3.5, 2, 9, 1.75, 45, darkConcreteMat);
  addBox(bunkerGroup, 2, 3.5, 10, -13, 1.75, 49, darkConcreteMat);
  addBox(bunkerGroup, 2, 3.5, 10, 13, 1.75, 49, darkConcreteMat);
  addBox(bunkerGroup, 28.4, 0.45, 10, 0, 3.52, 49, darkConcreteMat);
  addBox(bunkerGroup, 26, 0.3, 0.35, 0, 3.25, 43.9, teamBRedGlow, false, false);

  // Bunker Forward Barricades
  addBox(bunkerGroup, 14, 2.2, 2.5, -31, 1.1, 40.25, concreteMat);
  addBox(bunkerGroup, 14, 2.2, 2.5, 31, 1.1, 40.25, concreteMat);

  // Supply Depots (East & West Ammo Crates + Sandbags)
  addBox(bunkerGroup, 8, 2.4, 6, 30, 1.2, 51, crateMat);
  addBox(bunkerGroup, 8, 2.4, 6, -30, 1.2, 51, crateMat);
  addBox(bunkerGroup, 9, 1.1, 1.4, -30, 0.55, 46.5, sandbagMat);
  addBox(bunkerGroup, 9, 1.1, 1.4, 30, 0.55, 46.5, sandbagMat);

  // Rotating Radar Dish Array on Bunker Roof
  addBox(bunkerGroup, 4, 2.8, 4, 0, 5.0, 50, darkSteelMat);
  const radarDishGroup = new THREE.Group();
  radarDishGroup.position.set(0, 7.1, 50);
  const dishBowl = new THREE.Mesh(
    new THREE.SphereGeometry(2.6, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.42),
    steelMat
  );
  dishBowl.rotation.x = Math.PI * 0.65;
  dishBowl.castShadow = true;
  radarDishGroup.add(dishBowl);
  addBox(radarDishGroup, 0.3, 2.0, 0.3, 0, 0.9, 1.1, teamBRedGlow, false, false);
  bunkerGroup.add(radarDishGroup);

  return {
    root,
    reactorRingA,
    reactorRingB,
    reactorCore,
    reactorPointLight,
    radarDishGroup,
    dispose: () => {
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).geometry) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
      for (const m of mats) m.dispose();
    },
  };
}
