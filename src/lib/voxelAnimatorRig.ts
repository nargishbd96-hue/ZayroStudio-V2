import * as THREE from 'three';
import {
  BloxdCharacterConfig,
  buildDownloadable64SkinSheet,
  loadRecoloredAttachableCanvas,
} from './bloxdCharacter';
import officialGeometryRaw from './bloxdOfficialGeometry.json';
import { ActorActionClip, ActorPoseFrame, VfxCue } from './animatorScriptParser';

interface OfficialBonePart {
  armour?: string | null;
  positions: number[];
  uvs: number[];
  indices: number[];
}

interface OfficialBoneDef {
  parent: string | null;
  pivot: number[];
  parts: OfficialBonePart[];
}

const OFFICIAL_GEOMETRY = officialGeometryRaw as Record<string, OfficialBoneDef>;

export interface DiscoveredGltfBones {
  head?: THREE.Object3D;
  torso?: THREE.Object3D;
  leftArm?: THREE.Object3D;
  rightArm?: THREE.Object3D;
  leftHand?: THREE.Object3D;
  rightHand?: THREE.Object3D;
  leftLeg?: THREE.Object3D;
  rightLeg?: THREE.Object3D;
  restRotations: Map<THREE.Object3D, THREE.Euler>;
}

export interface ArticulatedBloxdRig {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  headPivot: THREE.Group;
  torsoPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftHandMount: THREE.Group;
  rightHandMount: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  slashArcMesh: THREE.Mesh;
  muzzleFlashMesh: THREE.Mesh;
  skinMat: THREE.MeshStandardMaterial;
}

export type BuiltinPropKind =
  | 'swat-rifle'
  | 'riot-shield'
  | 'diamond-sword'
  | 'demon-greatsword'
  | 'portal-core'
  | 'voxel-crate'
  | 'trophy-pedestal'
  | 'hologram-table'
  | 'red-protocol-button'
  | 'blue-energy-sword'
  | 'plasma-sniper'
  | 'drop-pod';

export function detectSoftwareWebGL(
  gl: WebGLRenderingContext | WebGL2RenderingContext | null | undefined
): boolean {
  if (!gl) return true;
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const r = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
      if (/SwiftShader|llvmpipe|Software Rasterizer|Microsoft Basic Render/i.test(r)) {
        return true;
      }
    }
    const maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    return typeof maxTex === 'number' && maxTex < 4096;
  } catch {
    return false;
  }
}

export function disposeObjectTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const mat = (mesh as { material?: THREE.Material | THREE.Material[] }).material;
    if (mat) {
      const list = Array.isArray(mat) ? mat : [mat];
      for (const m of list) {
        const std = m as THREE.MeshStandardMaterial;
        if (std.map) std.map.dispose();
        if (std.emissiveMap) std.emissiveMap.dispose();
        if (std.alphaMap) std.alphaMap.dispose();
        m.dispose();
      }
    }
  });
}

function buildBloxdTriangleGeometry(
  positions: number[],
  uvs: number[],
  indices: number[],
  uvInset = 0.12 / 64
): THREE.BufferGeometry {
  const triCount = Math.floor(indices.length / 3);
  const outPos = new Float32Array(triCount * 9);
  const outUv = new Float32Array(triCount * 6);

  for (let t = 0; t < triCount; t++) {
    const i0 = indices[t * 3];
    const i1 = indices[t * 3 + 1];
    const i2 = indices[t * 3 + 2];

    const u0 = uvs[i0 * 2];
    const v0 = uvs[i0 * 2 + 1];
    const u1 = uvs[i1 * 2];
    const v1 = uvs[i1 * 2 + 1];
    const u2 = uvs[i2 * 2];
    const v2 = uvs[i2 * 2 + 1];

    const cu = (u0 + u1 + u2) / 3;
    const cv = (v0 + v1 + v2) / 3;

    const verts = [
      [i0, u0, v0],
      [i1, u1, v1],
      [i2, u2, v2],
    ];

    for (let k = 0; k < 3; k++) {
      const [vi, u, v] = verts[k];
      const pDst = (t * 3 + k) * 3;
      outPos[pDst] = positions[vi * 3];
      outPos[pDst + 1] = positions[vi * 3 + 1];
      outPos[pDst + 2] = positions[vi * 3 + 2];

      const uDst = (t * 3 + k) * 2;
      outUv[uDst] = u + Math.sign(cu - u) * uvInset;
      outUv[uDst + 1] = v + Math.sign(cv - v) * uvInset;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(outPos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(outUv, 2));
  geo.computeVertexNormals();
  return geo;
}

function createVoxelSword(accentHex: string, oversized = false): THREE.Group {
  const sword = new THREE.Group();
  const handleMat = new THREE.MeshStandardMaterial({ color: 0x3b1808, roughness: 0.78 });
  const guardMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.78 });
  const bladeMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.24,
    roughness: 0.16,
    metalness: 0.68,
  });

  const scaleLen = oversized ? 1.35 : 1.0;
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.08), handleMat);
  handle.position.set(0, 0.04, 0);
  handle.castShadow = true;

  const guard = new THREE.Mesh(new THREE.BoxGeometry(oversized ? 0.34 : 0.26, 0.06, 0.1), guardMat);
  guard.position.set(0, 0.18, 0);
  guard.castShadow = true;

  const blade = new THREE.Mesh(
    new THREE.BoxGeometry(oversized ? 0.13 : 0.09, 0.72 * scaleLen, 0.045),
    bladeMat
  );
  blade.position.set(0, 0.18 + 0.36 * scaleLen, 0);
  blade.castShadow = true;

  const tip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.13, 0.045), bladeMat);
  tip.position.set(0, 0.18 + 0.72 * scaleLen + 0.06, 0);
  tip.castShadow = true;

  sword.add(handle, guard, blade, tip);
  sword.rotation.x = Math.PI * 0.42;
  return sword;
}

function createSwatRifle(): THREE.Group {
  const gun = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.38, metalness: 0.72 });
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 });
  const opticMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 0.7,
    roughness: 0.15,
  });

  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.56), bodyMat);
  receiver.position.set(0, 0.02, 0.15);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.42, 8), bodyMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.04, 0.62);
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.22), gripMat);
  stock.position.set(0, 0, -0.2);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.15, 0.08), gripMat);
  grip.position.set(0, -0.1, 0.02);
  grip.rotation.x = 0.25;
  const mag = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.18, 0.09), gripMat);
  mag.position.set(0, -0.12, 0.2);
  mag.rotation.x = -0.18;
  const holo = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.1), opticMat);
  holo.position.set(0, 0.13, 0.14);

  [receiver, barrel, stock, grip, mag, holo].forEach((m) => {
    m.castShadow = true;
    gun.add(m);
  });
  return gun;
}

function createRiotShield(): THREE.Group {
  const shield = new THREE.Group();
  const plateMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.68 });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x06b6d4,
    emissive: 0x0891b2,
    emissiveIntensity: 0.35,
    roughness: 0.3,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    roughness: 0.1,
    transparent: true,
    opacity: 0.55,
  });

  const mainPlate = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.96, 0.06), plateMat);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.075), glassMat);
  visor.position.set(0, 0.22, 0);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.08, 0.075), trimMat);
  trim.position.set(0, 0, 0);

  [mainPlate, visor, trim].forEach((m) => {
    m.castShadow = true;
    shield.add(m);
  });
  return shield;
}

function createPortalCoreConsole(): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.85, 0.85),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.55 })
  );
  base.position.y = 0.425;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.38, 0.07, 10, 20),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.8 })
  );
  ring.position.set(0, 1.32, 0);
  const core = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.24, 1),
    new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0x9333ea,
      emissiveIntensity: 1.1,
      roughness: 0.15,
    })
  );
  core.position.set(0, 1.32, 0);
  base.castShadow = true;
  ring.castShadow = true;
  g.add(base, ring, core);
  return g;
}

function createHologramWarTable(): THREE.Group {
  const g = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.65 });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: 0x0284c7,
    emissiveIntensity: 0.55,
    roughness: 0.2,
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.65, 0.92, 8), baseMat);
  base.position.y = 0.46;
  base.castShadow = true;
  base.receiveShadow = true;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.46, 0.07, 8, 24), trimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.94;
  const holoDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(1.32, 1.32, 0.04, 24),
    new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.32 })
  );
  holoDisc.position.y = 0.96;
  const globe = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.56, 1),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true, transparent: true, opacity: 0.85 })
  );
  globe.position.y = 1.62;
  // Red Demon Danger Nodes on the holographic map
  const redMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  [
    [-0.55, 1.05, 0.35],
    [0.62, 1.05, -0.28],
    [0.12, 1.05, 0.68],
  ].forEach(([dx, dy, dz]) => {
    const marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), redMat);
    marker.position.set(dx, dy, dz);
    g.add(marker);
  });
  g.add(base, rim, holoDisc, globe);
  return g;
}

function createRedProtocolButton(): THREE.Group {
  const g = new THREE.Group();
  const stand = new THREE.Mesh(
    new THREE.BoxGeometry(0.66, 1.05, 0.66),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.7 })
  );
  stand.position.y = 0.525;
  stand.castShadow = true;
  const ring = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.26, 0.08, 12),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.8 })
  );
  ring.position.y = 1.08;
  const btn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 0.1, 12),
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 1.25,
      roughness: 0.18,
    })
  );
  btn.position.y = 1.15;
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.26, 0.46),
    new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.35, roughness: 0.1 })
  );
  glass.position.y = 1.18;
  g.add(stand, ring, btn, glass);
  return g;
}

function createPlasmaSniper(): THREE.Group {
  const gun = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x0b1120, roughness: 0.32, metalness: 0.8 });
  const plasmaMat = new THREE.MeshStandardMaterial({
    color: 0x00e5ff,
    emissive: 0x00e5ff,
    emissiveIntensity: 1.15,
    roughness: 0.12,
  });
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 0.72), bodyMat);
  chassis.position.set(0, 0.03, 0.18);
  const longBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.88, 8), bodyMat);
  longBarrel.rotation.x = Math.PI / 2;
  longBarrel.position.set(0, 0.05, 0.94);
  const railStrip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.04, 0.74), plasmaMat);
  railStrip.position.set(0, 0.09, 0.65);
  const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.32, 10), plasmaMat);
  scope.rotation.x = Math.PI / 2;
  scope.position.set(0, 0.16, 0.18);
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.28), bodyMat);
  stock.position.set(0, 0.01, -0.26);
  [chassis, longBarrel, railStrip, scope, stock].forEach((m) => {
    m.castShadow = true;
    gun.add(m);
  });
  return gun;
}

function createDropPod(): THREE.Group {
  const g = new THREE.Group();
  const armorMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.38, metalness: 0.78 });
  const cyanMat = new THREE.MeshStandardMaterial({
    color: 0x00e5ff,
    emissive: 0x00e5ff,
    emissiveIntensity: 1.1,
    roughness: 0.15,
  });
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.05, 2.35, 6), armorMat);
  shell.position.y = 1.25;
  shell.castShadow = true;
  shell.receiveShadow = true;
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.85, 0.68, 6), armorMat);
  cone.position.y = 2.75;
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.12, 0.18, 6), cyanMat);
  ring.position.y = 0.14;
  for (let i = 0; i < 3; i++) {
    const ang = (i / 3) * Math.PI * 2;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.5, 0.55), cyanMat);
    fin.position.set(Math.sin(ang) * 0.92, 1.1, Math.cos(ang) * 0.92);
    fin.rotation.y = ang;
    g.add(fin);
  }
  g.add(shell, cone, ring);
  return g;
}

/**
 * Builds a character rig using the REAL official Bloxd.io 3D skeleton & geometry (`bloxdOfficialGeometry.json`),
 * complete with `LeftHand` and `RightHand` bone attachment mounts and combat VFX anchors.
 */
export function buildArticulatedBloxdActor(
  config: BloxdCharacterConfig,
  overrideTexture?: THREE.Texture | null
): ArticulatedBloxdRig {
  const skinCanvas = buildDownloadable64SkinSheet(config);
  const tex = overrideTexture || new THREE.CanvasTexture(skinCanvas);
  if (!overrideTexture) {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.flipY = false;
    tex.needsUpdate = true;
  }

  const officialMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.88,
    metalness: 0.04,
    envMapIntensity: 0.18,
    alphaTest: 0.15,
    side: THREE.DoubleSide,
  });

  if (config.customSkinDataUrl && !overrideTexture) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const ctx = skinCanvas.getContext('2d');
      if (!ctx) return;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, skinCanvas.width, skinCanvas.height);
      ctx.drawImage(img, 0, 0, skinCanvas.width, skinCanvas.height);
      tex.needsUpdate = true;
    };
    img.src = config.customSkinDataUrl;
  }

  const makeOfficialBone = (boneName: string): THREE.Group => {
    const def = OFFICIAL_GEOMETRY[boneName];
    const grp = new THREE.Group();
    grp.name = boneName;
    if (!def) return grp;
    grp.position.set(def.pivot[0], def.pivot[1], def.pivot[2]);
    for (const part of def.parts) {
      if (part.armour) continue;
      const geo = buildBloxdTriangleGeometry(part.positions, part.uvs, part.indices, 0.12 / 64);
      const mesh = new THREE.Mesh(geo, officialMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      grp.add(mesh);
    }
    return grp;
  };

  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const torsoPivot = makeOfficialBone('TorsoNode');
  const headPivot = makeOfficialBone('Head');
  const leftArmPivot = makeOfficialBone('LeftArm');
  const rightArmPivot = makeOfficialBone('RightArm');
  const leftLegPivot = makeOfficialBone('LeftLeg');
  const rightLegPivot = makeOfficialBone('RightLeg');

  torsoPivot.add(headPivot, leftArmPivot, rightArmPivot);
  bodyPivot.add(torsoPivot, leftLegPivot, rightLegPivot);

  // Attach official Bloxd 3D cosmetic parts if resolved
  if (Array.isArray(config.officialAttachParts) && config.officialAttachParts.length > 0) {
    const boneLookup: Record<string, THREE.Group> = {
      TorsoNode: torsoPivot,
      Head: headPivot,
      LeftArm: leftArmPivot,
      RightArm: rightArmPivot,
      LeftLeg: leftLegPivot,
      RightLeg: rightLegPivot,
    };
    for (const attach of config.officialAttachParts) {
      const target = boneLookup[attach.bone] ?? torsoPivot;
      const attachMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.9,
        alphaTest: 0.5,
        side: THREE.DoubleSide,
      });
      const meshes: THREE.Mesh[] = [];
      for (const p of attach.parts) {
        const mesh = new THREE.Mesh(
          buildBloxdTriangleGeometry(p.positions, p.uvs, p.indices, 0.12 / 128),
          attachMat
        );
        mesh.visible = false;
        mesh.castShadow = true;
        target.add(mesh);
        meshes.push(mesh);
      }
      loadRecoloredAttachableCanvas(attach.textureUrl, attach.tint)
        .then((c) => {
          const aTex = new THREE.CanvasTexture(c);
          aTex.colorSpace = THREE.SRGBColorSpace;
          aTex.magFilter = THREE.NearestFilter;
          aTex.minFilter = THREE.NearestFilter;
          aTex.flipY = false;
          aTex.needsUpdate = true;
          attachMat.map = aTex;
          attachMat.needsUpdate = true;
          meshes.forEach((m) => (m.visible = true));
        })
        .catch(() => {});
    }
  }

  // Stylized accessories for Story Roles (Horns / SWAT Visor / Headphones) on Head
  const accentMat = new THREE.MeshStandardMaterial({
    color: config.accentColor,
    emissive: config.accentColor,
    emissiveIntensity: 0.35,
    roughness: 0.25,
    metalness: 0.45,
  });
  if (config.hat === 'dragon-horns') {
    const hornMat = new THREE.MeshStandardMaterial({
      color: 0x1c0707,
      emissive: config.accentColor,
      emissiveIntensity: 0.25,
      roughness: 0.35,
    });
    [-0.22, 0.22].forEach((hx) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.32, 6), hornMat);
      horn.position.set(hx, 0.65, -0.02);
      horn.rotation.z = hx < 0 ? 0.32 : -0.32;
      horn.rotation.x = -0.18;
      horn.castShadow = true;
      headPivot.add(horn);
    });
  } else if (config.hat === 'neon-headphones') {
    const bandMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.5 });
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.08, 0.12), bandMat);
    band.position.set(0, 0.6, 0);
    headPivot.add(band);
    [-0.31, 0.31].forEach((sx) => {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 12), accentMat);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(sx, 0.28, 0);
      headPivot.add(cup);
    });
  }

  // Bone Hand Attachment Mounts (`LeftHand` & `RightHand`)
  const leftHandMount = new THREE.Group();
  leftHandMount.name = 'LeftHand';
  leftHandMount.position.set(0.06, -0.64, 0.08);
  leftArmPivot.add(leftHandMount);

  const rightHandMount = new THREE.Group();
  rightHandMount.name = 'RightHand';
  rightHandMount.position.set(-0.06, -0.64, 0.08);
  rightArmPivot.add(rightHandMount);

  // Default role weapon / prop in hand based on config
  const pLower = config.playerName.toLowerCase();
  if (pLower.includes('black_tracer_lead')) {
    rightHandMount.add(createVoxelSword('#00e5ff', true));
  } else if (pLower.includes('tracer_sniper')) {
    rightHandMount.add(createPlasmaSniper());
  } else if (pLower.includes('tracer_heavy') || pLower.includes('blacktracer')) {
    rightHandMount.add(createSwatRifle());
  } else if (config.heldItem === 'diamond-sword') {
    const isDemon = pLower.includes('demon');
    rightHandMount.add(createVoxelSword(isDemon ? '#ef4444' : '#00e5ff', isDemon));
  } else if (config.heldItem === 'emerald-pickaxe') {
    rightHandMount.add(createVoxelSword('#10b981', false));
  } else if (config.heldItem === 'void-orb') {
    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.15, 0),
      new THREE.MeshStandardMaterial({
        color: config.accentColor,
        emissive: config.accentColor,
        emissiveIntensity: 0.9,
        roughness: 0.15,
      })
    );
    rightHandMount.add(orb);
  }

  // Sword slash energy arc VFX
  const arcGeo = new THREE.RingGeometry(0.85, 1.45, 24, 1, -Math.PI * 0.45, Math.PI * 0.9);
  const arcMat = new THREE.MeshBasicMaterial({
    color: config.accentColor,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const slashArcMesh = new THREE.Mesh(arcGeo, arcMat);
  slashArcMesh.rotation.x = Math.PI / 2;
  slashArcMesh.position.set(0, 1.05, 0.45);
  slashArcMesh.visible = false;
  bodyPivot.add(slashArcMesh);

  // Muzzle flash star right at RightHand barrel front
  const muzzleMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  });
  const muzzleFlashMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), muzzleMat);
  muzzleFlashMesh.position.set(0, 0.04, 0.9);
  muzzleFlashMesh.visible = false;
  rightHandMount.add(muzzleFlashMesh);

  return {
    group,
    bodyPivot,
    headPivot,
    torsoPivot,
    leftArmPivot,
    rightArmPivot,
    leftHandMount,
    rightHandMount,
    leftLegPivot,
    rightLegPivot,
    slashArcMesh,
    muzzleFlashMesh,
    skinMat: officialMat,
  };
}

export function applyCustomSkinToBloxdRig(
  rig: ArticulatedBloxdRig,
  dataUrl: string
): void {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.flipY = false;
    tex.needsUpdate = true;
    if (rig.skinMat.map) rig.skinMat.map.dispose();
    rig.skinMat.map = tex;
    rig.skinMat.needsUpdate = true;
  };
  img.src = dataUrl;
}

export function discoverGltfBones(root: THREE.Object3D): DiscoveredGltfBones {
  const result: DiscoveredGltfBones = {
    restRotations: new Map(),
  };

  root.traverse((obj) => {
    const n = obj.name.toLowerCase();
    if (!n) return;
    if (!result.head && /(^|[_.\-\s])(head|neck)($|[_.\-\s])/.test(n)) {
      result.head = obj;
      result.restRotations.set(obj, obj.rotation.clone());
    } else if (!result.torso && /(spine|chest|torso|upperbody|body)/.test(n)) {
      result.torso = obj;
      result.restRotations.set(obj, obj.rotation.clone());
    } else if (
      !result.rightHand &&
      /(right|r[_.\-])?(hand|wrist|weapon|grip)/.test(n) &&
      /(r|right|\.r|_r)/.test(n)
    ) {
      result.rightHand = obj;
      result.restRotations.set(obj, obj.rotation.clone());
    } else if (
      !result.leftHand &&
      /(left|l[_.\-])?(hand|wrist|shield)/.test(n) &&
      /(l|left|\.l|_l)/.test(n)
    ) {
      result.leftHand = obj;
      result.restRotations.set(obj, obj.rotation.clone());
    } else if (
      !result.leftArm &&
      /(left|l[_.\-])?(arm|shoulder|upperarm)/.test(n) &&
      /(left|arm_l|\.l|_l)/.test(n)
    ) {
      result.leftArm = obj;
      result.restRotations.set(obj, obj.rotation.clone());
    } else if (
      !result.rightArm &&
      /(right|r[_.\-])?(arm|shoulder|upperarm)/.test(n) &&
      /(right|arm_r|\.r|_r)/.test(n)
    ) {
      result.rightArm = obj;
      result.restRotations.set(obj, obj.rotation.clone());
    } else if (
      !result.leftLeg &&
      /(left|l[_.\-])?(leg|thigh|upleg)/.test(n) &&
      /(left|leg_l|\.l|_l)/.test(n)
    ) {
      result.leftLeg = obj;
      result.restRotations.set(obj, obj.rotation.clone());
    } else if (
      !result.rightLeg &&
      /(right|r[_.\-])?(leg|thigh|upleg)/.test(n) &&
      /(right|leg_r|\.r|_r)/.test(n)
    ) {
      result.rightLeg = obj;
      result.restRotations.set(obj, obj.rotation.clone());
    }
  });

  return result;
}

export function applyPoseToBloxdRig(
  rig: ArticulatedBloxdRig,
  pose: ActorPoseFrame,
  basePos: THREE.Vector3,
  baseYawRad: number,
  cameraWorldPos: THREE.Vector3,
  smoothFactor = 0.32
): void {
  rig.group.position.set(
    basePos.x + pose.offsetX,
    basePos.y + pose.offsetY,
    basePos.z + pose.offsetZ
  );
  rig.group.rotation.y = baseYawRad + pose.yawOffsetRad;

  const lerp = THREE.MathUtils.lerp;
  rig.torsoPivot.rotation.x = lerp(rig.torsoPivot.rotation.x, pose.torsoPitch, smoothFactor);
  rig.torsoPivot.rotation.z = lerp(rig.torsoPivot.rotation.z, pose.torsoRoll, smoothFactor);

  rig.leftArmPivot.rotation.x = lerp(rig.leftArmPivot.rotation.x, pose.leftArmX, smoothFactor);
  rig.leftArmPivot.rotation.y = lerp(rig.leftArmPivot.rotation.y, pose.leftArmY, smoothFactor);
  rig.leftArmPivot.rotation.z = lerp(rig.leftArmPivot.rotation.z, pose.leftArmZ, smoothFactor);

  rig.rightArmPivot.rotation.x = lerp(rig.rightArmPivot.rotation.x, pose.rightArmX, smoothFactor);
  rig.rightArmPivot.rotation.y = lerp(rig.rightArmPivot.rotation.y, pose.rightArmY, smoothFactor);
  rig.rightArmPivot.rotation.z = lerp(rig.rightArmPivot.rotation.z, pose.rightArmZ, smoothFactor);

  rig.leftLegPivot.rotation.x = lerp(rig.leftLegPivot.rotation.x, pose.leftLegX, smoothFactor);
  rig.rightLegPivot.rotation.x = lerp(rig.rightLegPivot.rotation.x, pose.rightLegX, smoothFactor);

  let targetHeadYaw = pose.headYawOffset;
  if (pose.lookAtCamera) {
    const dx = cameraWorldPos.x - rig.group.position.x;
    const dz = cameraWorldPos.z - rig.group.position.z;
    const worldAngle = Math.atan2(dx, dz);
    let rel = worldAngle - rig.group.rotation.y;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    targetHeadYaw = Math.max(-1.05, Math.min(1.05, rel));
  }
  rig.headPivot.rotation.y = lerp(rig.headPivot.rotation.y, targetHeadYaw, smoothFactor);
  rig.headPivot.rotation.x = lerp(rig.headPivot.rotation.x, pose.headPitch, smoothFactor);

  rig.slashArcMesh.visible = pose.swordSlashActive;
  if (pose.swordSlashActive) {
    const mat = rig.slashArcMesh.material as THREE.MeshBasicMaterial;
    mat.opacity = Math.sin(pose.swordSlashProgress * Math.PI) * 0.88;
    const dirSign = pose.slashComboIndex === 1 ? -1 : 1;
    rig.slashArcMesh.rotation.z = dirSign * (-0.9 + pose.swordSlashProgress * 2.1);
  }

  rig.muzzleFlashMesh.visible = pose.muzzleFlashActive;
  if (pose.muzzleFlashActive) {
    rig.muzzleFlashMesh.rotation.z += 0.6;
    rig.muzzleFlashMesh.scale.setScalar(0.8 + Math.sin(pose.actionProgress * 30) * 0.35);
  }
}

export function applyPoseToGltfRig(
  root: THREE.Object3D,
  bones: DiscoveredGltfBones,
  pose: ActorPoseFrame,
  basePos: THREE.Vector3,
  baseYawRad: number,
  cameraWorldPos: THREE.Vector3,
  smoothFactor = 0.28
): void {
  root.position.set(
    basePos.x + pose.offsetX,
    basePos.y + pose.offsetY,
    basePos.z + pose.offsetZ
  );
  root.rotation.y = baseYawRad + pose.yawOffsetRad;

  const blendBone = (obj: THREE.Object3D | undefined, dx: number, dy: number, dz: number) => {
    if (!obj) return;
    const rest = bones.restRotations.get(obj) || new THREE.Euler(0, 0, 0);
    obj.rotation.x = THREE.MathUtils.lerp(obj.rotation.x, rest.x + dx, smoothFactor);
    obj.rotation.y = THREE.MathUtils.lerp(obj.rotation.y, rest.y + dy, smoothFactor);
    obj.rotation.z = THREE.MathUtils.lerp(obj.rotation.z, rest.z + dz, smoothFactor);
  };

  let headYaw = pose.headYawOffset;
  if (pose.lookAtCamera) {
    const dx = cameraWorldPos.x - root.position.x;
    const dz = cameraWorldPos.z - root.position.z;
    let rel = Math.atan2(dx, dz) - root.rotation.y;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    headYaw = Math.max(-0.95, Math.min(0.95, rel));
  }

  blendBone(bones.torso, pose.torsoPitch, 0, pose.torsoRoll);
  blendBone(bones.head, pose.headPitch, headYaw, 0);
  blendBone(bones.leftArm, pose.leftArmX, pose.leftArmY, pose.leftArmZ);
  blendBone(bones.rightArm, pose.rightArmX, pose.rightArmY, pose.rightArmZ);
  blendBone(bones.leftLeg, pose.leftLegX, 0, 0);
  blendBone(bones.rightLeg, pose.rightLegX, 0, 0);
}

export function buildBuiltinPropMesh(propKind: BuiltinPropKind): THREE.Group {
  if (propKind === 'swat-rifle') return createSwatRifle();
  if (propKind === 'riot-shield') return createRiotShield();
  if (propKind === 'diamond-sword') return createVoxelSword('#38bdf8', false);
  if (propKind === 'blue-energy-sword') return createVoxelSword('#00e5ff', true);
  if (propKind === 'demon-greatsword') return createVoxelSword('#ef4444', true);
  if (propKind === 'plasma-sniper') return createPlasmaSniper();
  if (propKind === 'portal-core') return createPortalCoreConsole();
  if (propKind === 'hologram-table') return createHologramWarTable();
  if (propKind === 'red-protocol-button') return createRedProtocolButton();
  if (propKind === 'drop-pod') return createDropPod();

  if (propKind === 'voxel-crate') {
    const g = new THREE.Group();
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.72 })
    );
    m.position.y = 0.5;
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
    return g;
  }

  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 0.3, 0.9),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.4 })
  );
  base.position.y = 0.15;
  const cup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.14, 0.55, 8),
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.2, metalness: 0.85 })
  );
  cup.position.y = 0.58;
  base.castShadow = true;
  cup.castShadow = true;
  g.add(base, cup);
  return g;
}

/**
 * Deterministic 3D VFX Renderer driven directly by Timeline VFX Cues & Combat Projectiles.
 */
export interface VfxPoolController {
  root: THREE.Group;
  update: (
    timeSec: number,
    vfxCues: VfxCue[],
    actions: ActorActionClip[],
    getActorWorldPosAndYaw: (actorName: string) => { pos: THREE.Vector3; yaw: number } | null
  ) => void;
  dispose: () => void;
}

export function createVfxPoolController(): VfxPoolController {
  const root = new THREE.Group();

  // Portal Vortex Ring Group
  const portalGroup = new THREE.Group();
  const outerRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.1, 0.14, 12, 32),
    new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.9 })
  );
  const innerDisc = new THREE.Mesh(
    new THREE.CircleGeometry(1.95, 28),
    new THREE.MeshBasicMaterial({
      color: 0x7e22ce,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    })
  );
  const innerGlow = new THREE.Mesh(
    new THREE.TorusGeometry(1.4, 0.08, 10, 28),
    new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.75 })
  );
  portalGroup.add(outerRing, innerDisc, innerGlow);
  portalGroup.visible = false;
  root.add(portalGroup);

  // Blue Energy Surge / Drop Pod Shockwave Pool
  const blueGroup = new THREE.Group();
  const blueRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.6, 0.12, 10, 32),
    new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.9 })
  );
  blueRing.rotation.x = Math.PI / 2;
  const blueBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.95, 14, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  blueBeam.position.y = 7;
  blueGroup.add(blueRing, blueBeam);
  blueGroup.visible = false;
  root.add(blueGroup);

  // Hit Sparks Burst Group (10 spark shards)
  const sparkGroup = new THREE.Group();
  const sparkGeo = new THREE.OctahedronGeometry(0.11, 0);
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.95 });
  const sparks: THREE.Mesh[] = [];
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(sparkGeo, sparkMat);
    sparks.push(m);
    sparkGroup.add(m);
  }
  sparkGroup.visible = false;
  root.add(sparkGroup);

  // Smoke & Explosion Plume Group
  const smokeGroup = new THREE.Group();
  const smokeGeo = new THREE.DodecahedronGeometry(0.45, 1);
  const fireMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.85 });
  const smokeMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.95,
    transparent: true,
    opacity: 0.7,
  });
  const smokeSpheres: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const m = new THREE.Mesh(smokeGeo, i < 3 ? fireMat : smokeMat);
    smokeSpheres.push(m);
    smokeGroup.add(m);
  }
  smokeGroup.visible = false;
  root.add(smokeGroup);

  // Flying Projectiles (up to 4 simultaneous bolts)
  const bolts: THREE.Mesh[] = [];
  const boltGeo = new THREE.BoxGeometry(0.08, 0.08, 0.65);
  const boltMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(boltGeo, boltMat);
    b.visible = false;
    bolts.push(b);
    root.add(b);
  }

  const update: VfxPoolController['update'] = (
    timeSec,
    vfxCues,
    actions,
    getActorWorldPosAndYaw
  ) => {
    portalGroup.visible = false;
    blueGroup.visible = false;
    sparkGroup.visible = false;
    smokeGroup.visible = false;
    bolts.forEach((b) => (b.visible = false));

    for (const cue of vfxCues) {
      if (timeSec < cue.startSec || timeSec > cue.endSec) continue;
      const p = Math.max(0, Math.min(1, (timeSec - cue.startSec) / Math.max(0.05, cue.durationSec)));

      if (cue.kind === 'portal-vortex') {
        portalGroup.visible = true;
        portalGroup.position.set(cue.position[0], cue.position[1] + 0.9, cue.position[2]);
        const openScale = Math.min(1, p * 4) * (1 - Math.max(0, (p - 0.88) / 0.12));
        portalGroup.scale.setScalar(Math.max(0.05, openScale * cue.intensity));
        outerRing.rotation.z = timeSec * 2.2;
        innerGlow.rotation.z = -timeSec * 3.4;
      } else if (cue.kind === 'blue-energy' || cue.kind === 'sword-trail') {
        blueGroup.visible = true;
        const anchor = cue.actorName ? getActorWorldPosAndYaw(cue.actorName) : null;
        if (anchor) {
          blueGroup.position.set(anchor.pos.x, anchor.pos.y + 0.15, anchor.pos.z);
        } else {
          blueGroup.position.set(cue.position[0], cue.position[1], cue.position[2]);
        }
        const wave = 0.75 + Math.sin(p * Math.PI) * 1.45 * cue.intensity;
        blueRing.scale.setScalar(wave);
        blueRing.rotation.z = timeSec * 3.8;
        (blueRing.material as THREE.MeshBasicMaterial).opacity = Math.max(0.15, Math.sin(p * Math.PI));
        blueBeam.visible = cue.kind === 'blue-energy';
        (blueBeam.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - p) * 0.45);
      } else if (cue.kind === 'hit-sparks' || cue.kind === 'muzzle-flash') {
        sparkGroup.visible = true;
        const anchor = cue.actorName ? getActorWorldPosAndYaw(cue.actorName) : null;
        if (anchor) {
          sparkGroup.position.set(anchor.pos.x, anchor.pos.y + 1.15, anchor.pos.z);
        } else {
          sparkGroup.position.set(cue.position[0], cue.position[1], cue.position[2]);
        }
        sparks.forEach((s, idx) => {
          const ang = (idx / sparks.length) * Math.PI * 2;
          const r = p * 2.4 * cue.intensity;
          s.position.set(Math.cos(ang) * r, Math.sin(p * Math.PI) * 0.9 + (idx % 3) * 0.2 * p, Math.sin(ang) * r);
          s.scale.setScalar(Math.max(0.05, 1 - p));
        });
      } else if (cue.kind === 'smoke-explosion') {
        smokeGroup.visible = true;
        const anchor = cue.actorName ? getActorWorldPosAndYaw(cue.actorName) : null;
        if (anchor) {
          smokeGroup.position.set(anchor.pos.x, anchor.pos.y + 0.5, anchor.pos.z);
        } else {
          smokeGroup.position.set(cue.position[0], cue.position[1], cue.position[2]);
        }
        smokeSpheres.forEach((m, idx) => {
          const ang = (idx / smokeSpheres.length) * Math.PI * 2;
          const spread = p * 2.6 * cue.intensity;
          m.position.set(
            Math.cos(ang) * spread * 0.7,
            p * (1.2 + (idx % 3) * 0.5),
            Math.sin(ang) * spread * 0.7
          );
          m.scale.setScalar((0.55 + p * 2.2) * cue.intensity);
        });
        fireMat.opacity = Math.max(0, 1 - p * 1.4);
        smokeMat.opacity = Math.max(0, 0.75 - p * 0.75);
      }
    }

    // Active projectile flight for `shoot` actions
    let boltIdx = 0;
    for (const act of actions) {
      if (act.kind !== 'shoot') continue;
      if (timeSec < act.startSec || timeSec > act.endSec + 0.6) continue;
      if (boltIdx >= bolts.length) break;
      const flightSec = timeSec - act.startSec;
      const origin = getActorWorldPosAndYaw(act.actorName);
      if (!origin) continue;
      const bolt = bolts[boltIdx++];
      bolt.visible = true;
      const dist = 0.8 + flightSec * 16;
      bolt.position.set(
        origin.pos.x + Math.sin(origin.yaw) * dist,
        origin.pos.y + 1.25,
        origin.pos.z + Math.cos(origin.yaw) * dist
      );
      bolt.rotation.y = origin.yaw;
    }
  };

  return {
    root,
    update,
    dispose: () => disposeObjectTree(root),
  };
}
