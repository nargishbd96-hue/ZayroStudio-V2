import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import {
  BloxdCharacterConfig,
  BloxdPose,
  buildPartPixelTextures,
  loadRecoloredAttachableCanvas,
} from '../lib/bloxdCharacter';
import officialGeometryRaw from '../lib/bloxdOfficialGeometry.json';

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

export type StudioLightingTheme = 'emerald-void' | 'nether-lava' | 'skywars-day' | 'cyber-neon';

export interface Bloxd3DViewerHandle {
  capturePng: (transparentBg?: boolean) => string | null;
  exportGlb: () => Promise<ArrayBuffer>;
  resetCamera: () => void;
}

interface Bloxd3DViewerProps {
  config: BloxdCharacterConfig;
  pose: BloxdPose;
  autoRotate?: boolean;
  lightingTheme?: StudioLightingTheme;
  className?: string;
}

const THEME_PALETTES: Record<
  StudioLightingTheme,
  { bg: number; key: number; rim: number; hemiSky: number; hemiGround: number; pedestal: number }
> = {
  'emerald-void': {
    bg: 0x070d12,
    key: 0xfff5e4,
    rim: 0x10b981,
    hemiSky: 0x6ee7b7,
    hemiGround: 0x0f172a,
    pedestal: 0x10b981,
  },
  'nether-lava': {
    bg: 0x140808,
    key: 0xffedd5,
    rim: 0xf97316,
    hemiSky: 0xfb923c,
    hemiGround: 0x29110d,
    pedestal: 0xf97316,
  },
  'skywars-day': {
    bg: 0x0b192c,
    key: 0xffffff,
    rim: 0x38bdf8,
    hemiSky: 0xbae6fd,
    hemiGround: 0x1e293b,
    pedestal: 0x38bdf8,
  },
  'cyber-neon': {
    bg: 0x0c0718,
    key: 0xf5d0fe,
    rim: 0xec4899,
    hemiSky: 0x22d3ee,
    hemiGround: 0x1e1035,
    pedestal: 0xa855f7,
  },
};

function makePixelTexture(canvas: HTMLCanvasElement, renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  tex.needsUpdate = true;
  return tex;
}

function disposeObjectTree(root: THREE.Object3D) {
  if (typeof root.userData?.__cleanup === 'function') {
    root.userData.__cleanup();
  }
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        const std = m as THREE.MeshStandardMaterial;
        if (std.map) std.map.dispose();
        if (std.emissiveMap) std.emissiveMap.dispose();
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

function buildOfficialBloxdCharacterGroup(
  config: BloxdCharacterConfig,
  renderer: THREE.WebGLRenderer
): {
  root: THREE.Group;
  headGroup: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  capePivot: THREE.Group | null;
  orbMesh: THREE.Mesh | null;
} {
  const root = new THREE.Group();
  root.position.y = 0.02;
  root.rotation.y = -0.32;

  const skinCanvas = document.createElement('canvas');
  skinCanvas.width = 64;
  skinCanvas.height = 64;
  const tex = new THREE.CanvasTexture(skinCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.flipY = false;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();

  let loadCancelled = false;
  root.userData.__cleanup = () => {
    loadCancelled = true;
  };

  if (config.customSkinDataUrl) {
    const img = new Image();
    if (!config.customSkinDataUrl.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      if (loadCancelled) return;
      const srcW = img.naturalWidth || img.width || 64;
      const srcH = img.naturalHeight || img.height || 64;
      // Preserve crisp HD skins (128x128, 256x256) and properly convert legacy 2:1 skins (64x32, 128x64)
      const isLegacyHalf = srcW >= srcH * 1.9 && srcH > 0;
      const targetDim = Math.max(64, Math.min(512, srcW));
      skinCanvas.width = targetDim;
      skinCanvas.height = targetDim;
      const ctx = skinCanvas.getContext('2d');
      if (ctx) {
        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, targetDim, targetDim);
        if (isLegacyHalf) {
          const halfH = Math.round(targetDim / 2);
          ctx.drawImage(img, 0, 0, targetDim, halfH);
          // Mirror legacy right leg (0,16,16,16) -> left leg (16,48,16,16) and right arm (40,16,16,16) -> left arm (32,48,16,16)
          const u = targetDim / 64;
          const copyMirrored = (sx: number, sy: number, sw: number, sh: number, dx: number, dy: number) => {
            ctx.save();
            ctx.translate((dx + sw) * u, dy * u);
            ctx.scale(-1, 1);
            ctx.drawImage(skinCanvas, sx * u, sy * u, sw * u, sh * u, 0, 0, sw * u, sh * u);
            ctx.restore();
          };
          copyMirrored(4, 16, 4, 4, 20, 48); // leg top
          copyMirrored(8, 16, 4, 4, 24, 48); // leg bottom
          copyMirrored(0, 20, 4, 12, 24, 52); // leg outer -> inner
          copyMirrored(4, 20, 4, 12, 20, 52); // leg front
          copyMirrored(8, 20, 4, 12, 16, 52); // leg inner -> outer
          copyMirrored(12, 20, 4, 12, 28, 52); // leg back
          copyMirrored(44, 16, 4, 4, 36, 48); // arm top
          copyMirrored(48, 16, 4, 4, 40, 48); // arm bottom
          copyMirrored(40, 20, 4, 12, 40, 52); // arm outer -> inner
          copyMirrored(44, 20, 4, 12, 36, 52); // arm front
          copyMirrored(48, 20, 4, 12, 32, 52); // arm inner -> outer
          copyMirrored(52, 20, 4, 12, 44, 52); // arm back
        } else {
          ctx.drawImage(img, 0, 0, targetDim, targetDim);
        }
        tex.needsUpdate = true;
      }
    };
    img.src = config.customSkinDataUrl;
  }

  const officialMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.95,
    metalness: 0.0,
    envMapIntensity: 0.12,
    alphaTest: 0.15,
    side: THREE.DoubleSide,
  });

  const makeBone = (boneName: string): THREE.Group => {
    const def = OFFICIAL_GEOMETRY[boneName];
    const grp = new THREE.Group();
    grp.name = boneName;
    if (!def) return grp;
    grp.position.set(def.pivot[0], def.pivot[1], def.pivot[2]);
    for (const part of def.parts) {
      // Never render armour shells (helmet, chestplate, leggings, gauntlets, boots) over base skin
      if (part.armour) continue;
      const geo = buildBloxdTriangleGeometry(part.positions, part.uvs, part.indices, 0.12 / 64);
      const mesh = new THREE.Mesh(geo, officialMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      grp.add(mesh);
    }
    return grp;
  };

  const torsoGroup = makeBone('TorsoNode');
  const headGroup = makeBone('Head');
  const leftArmPivot = makeBone('LeftArm');
  const rightArmPivot = makeBone('RightArm');
  const leftLegPivot = makeBone('LeftLeg');
  const rightLegPivot = makeBone('RightLeg');

  const leftHandMount = new THREE.Group();
  leftHandMount.name = 'LeftHand';
  leftHandMount.position.set(0.06, -0.64, 0.08);
  leftArmPivot.add(leftHandMount);

  const rightHandMount = new THREE.Group();
  rightHandMount.name = 'RightHand';
  rightHandMount.position.set(-0.06, -0.64, 0.08);
  rightArmPivot.add(rightHandMount);

  torsoGroup.add(headGroup, leftArmPivot, rightArmPivot);
  root.add(torsoGroup, leftLegPivot, rightLegPivot);

  // Attach official 3D cosmetic meshes (hats, 3D hair, boots, leg cuffs, wings, tails)
  const boneMap: Record<string, THREE.Group> = {
    TorsoNode: torsoGroup,
    Head: headGroup,
    LeftArm: leftArmPivot,
    RightArm: rightArmPivot,
    LeftLeg: leftLegPivot,
    RightLeg: rightLegPivot,
  };

  if (Array.isArray(config.officialAttachParts) && config.officialAttachParts.length > 0) {
    for (const attach of config.officialAttachParts) {
      const targetBone = boneMap[attach.bone] ?? torsoGroup;
      const attachMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.95,
        metalness: 0.0,
        envMapIntensity: 0.12,
        alphaTest: 0.5,
        side: THREE.DoubleSide,
      });

      const attachMeshes: THREE.Mesh[] = [];
      for (const part of attach.parts) {
        const geo = buildBloxdTriangleGeometry(part.positions, part.uvs, part.indices, 0.12 / 128);
        const mesh = new THREE.Mesh(geo, attachMat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.visible = false;
        targetBone.add(mesh);
        attachMeshes.push(mesh);
      }

      loadRecoloredAttachableCanvas(attach.textureUrl, attach.tint)
        .then((loadedCanvas) => {
          if (loadCancelled) return;
          const attachTex = new THREE.CanvasTexture(loadedCanvas);
          attachTex.colorSpace = THREE.SRGBColorSpace;
          attachTex.magFilter = THREE.NearestFilter;
          attachTex.minFilter = THREE.NearestFilter;
          attachTex.generateMipmaps = false;
          attachTex.flipY = false;
          attachTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
          attachTex.needsUpdate = true;

          attachMat.map = attachTex;
          attachMat.needsUpdate = true;
          for (const m of attachMeshes) {
            m.visible = true;
          }
        })
        .catch(() => {
          // ignore transient network failure
        });
    }
  }

  // Optional held item on top of official Bloxd look
  let orbMesh: THREE.Mesh | null = null;
  const accentMat = new THREE.MeshStandardMaterial({
    color: config.accentColor,
    roughness: 0.35,
    metalness: 0.4,
    emissive: config.accentColor,
    emissiveIntensity: 0.18,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    roughness: 0.28,
    metalness: 0.78,
  });

  if (config.heldItem === 'diamond-sword') {
    const swordGroup = new THREE.Group();
    swordGroup.position.set(0, -0.6, 0.08);
    swordGroup.rotation.x = Math.PI * 0.32;
    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.22, 0.06),
      new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.8 })
    );
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.08), metalMat);
    guard.position.set(0, 0.12, 0);
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.68, 0.04),
      new THREE.MeshStandardMaterial({
        color: '#22d3ee',
        roughness: 0.2,
        metalness: 0.65,
        emissive: '#06b6d4',
        emissiveIntensity: 0.28,
      })
    );
    blade.position.set(0, 0.48, 0);
    blade.castShadow = true;
    swordGroup.add(handle, guard, blade);
    rightArmPivot.add(swordGroup);
  } else if (config.heldItem === 'emerald-pickaxe') {
    const pickGroup = new THREE.Group();
    pickGroup.position.set(0, -0.6, 0.08);
    pickGroup.rotation.x = Math.PI * 0.35;
    const stick = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.72, 0.05),
      new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.85 })
    );
    stick.position.set(0, 0.22, 0);
    const headBar = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.1, 0.08), accentMat);
    headBar.position.set(0, 0.56, 0);
    pickGroup.add(stick, headBar);
    rightArmPivot.add(pickGroup);
  } else if (config.heldItem === 'void-orb') {
    orbMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.16, 0),
      new THREE.MeshStandardMaterial({
        color: config.accentColor,
        roughness: 0.15,
        metalness: 0.3,
        emissive: config.accentColor,
        emissiveIntensity: 0.7,
      })
    );
    orbMesh.position.set(0, -0.62, 0.18);
    rightArmPivot.add(orbMesh);
  } else if (config.heldItem === 'golden-apple') {
    const apple = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.18, 0.18),
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        roughness: 0.18,
        metalness: 0.85,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.3,
      })
    );
    apple.position.set(0, -0.6, 0.14);
    rightArmPivot.add(apple);
  }

  return {
    root,
    headGroup,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    capePivot: null,
    orbMesh,
  };
}

function buildBloxdCharacterGroup(
  config: BloxdCharacterConfig,
  renderer: THREE.WebGLRenderer
): {
  root: THREE.Group;
  headGroup: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  capePivot: THREE.Group | null;
  orbMesh: THREE.Mesh | null;
} {
  if (config.useOfficialSkin && config.customSkinDataUrl) {
    return buildOfficialBloxdCharacterGroup(config, renderer);
  }

  const root = new THREE.Group();
  const textures = buildPartPixelTextures(config);

  const faceTex = makePixelTexture(textures.face, renderer);
  const headSideTex = makePixelTexture(textures.headSide, renderer);
  const torsoFrontTex = makePixelTexture(textures.torsoFront, renderer);
  const torsoBackTex = makePixelTexture(textures.torsoBack, renderer);
  const limbTex = makePixelTexture(textures.limb, renderer);
  const capeTex = makePixelTexture(textures.cape, renderer);

  // Materials with distinct PBR roughness/metalness contrast
  const skinMat = new THREE.MeshStandardMaterial({
    color: config.skinTone,
    roughness: 0.72,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: config.hairColor,
    roughness: 0.8,
    metalness: 0.05,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: config.shirtColor,
    roughness: 0.65,
    metalness: 0.08,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: config.accentColor,
    roughness: 0.35,
    metalness: 0.35,
    emissive: config.accentColor,
    emissiveIntensity: 0.22,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: config.pantsColor,
    roughness: 0.75,
    metalness: 0.05,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: config.shoeColor,
    roughness: 0.45,
    metalness: 0.2,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    roughness: 0.22,
    metalness: 0.88,
  });

  // 1. LEGS (grounded at y = 0 -> hip at y = 0.75)
  const makeLeg = (xOffset: number, boneName: string) => {
    const pivot = new THREE.Group();
    pivot.name = boneName;
    pivot.position.set(xOffset, 0.75, 0);

    const upperLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.56, 0.24), pantsMat);
    upperLeg.position.set(0, -0.28, 0);
    upperLeg.castShadow = true;
    upperLeg.receiveShadow = true;
    pivot.add(upperLeg);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.19, 0.27), shoeMat);
    boot.position.set(0, -0.655, 0.015);
    boot.castShadow = true;
    boot.receiveShadow = true;
    pivot.add(boot);

    root.add(pivot);
    return pivot;
  };
  const leftLegPivot = makeLeg(-0.13, 'LeftLeg');
  const rightLegPivot = makeLeg(0.13, 'RightLeg');

  // 2. TORSO (y = 0.75 to 1.50, center at 1.125)
  const torsoMaterials = [
    shirtMat, // +x
    shirtMat, // -x
    shirtMat, // +y
    shirtMat, // -y
    new THREE.MeshStandardMaterial({ map: torsoFrontTex, roughness: 0.62, metalness: 0.06 }), // +z front
    new THREE.MeshStandardMaterial({ map: torsoBackTex, roughness: 0.65, metalness: 0.06 }), // -z back
  ];
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.75, 0.28), torsoMaterials);
  torso.name = 'TorsoNode';
  torso.position.set(0, 1.125, 0);
  torso.castShadow = true;
  torso.receiveShadow = true;
  root.add(torso);

  // Belt trim accent
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.09, 0.3), accentMat);
  belt.position.set(0, 0.79, 0);
  belt.castShadow = true;
  root.add(belt);

  // 3. HEAD GROUP (pivot at neck y = 1.50)
  const headGroup = new THREE.Group();
  headGroup.name = 'Head';
  headGroup.position.set(0, 1.5, 0);

  const headSideMat = new THREE.MeshStandardMaterial({
    map: headSideTex,
    roughness: 0.7,
    metalness: 0.03,
  });
  const headFaceMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    roughness: 0.68,
    metalness: 0.03,
  });
  const headGeo = new THREE.BoxGeometry(0.52, 0.52, 0.52);
  const headMesh = new THREE.Mesh(headGeo, [
    headSideMat,
    headSideMat,
    hairMat,
    skinMat,
    headFaceMat,
    headSideMat,
  ]);
  headMesh.position.set(0, 0.26, 0);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headGroup.add(headMesh);

  // 3D Hair Volume
  if (config.hairStyle === 'spiky') {
    for (let i = -1; i <= 1; i++) {
      const spike = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.22), hairMat);
      spike.position.set(i * 0.16, 0.55, -0.02 + Math.abs(i) * 0.04);
      spike.rotation.x = -0.18;
      spike.castShadow = true;
      headGroup.add(spike);
    }
  } else if (config.hairStyle === 'hood') {
    const hoodShell = new THREE.Mesh(new THREE.BoxGeometry(0.57, 0.56, 0.55), shirtMat);
    hoodShell.position.set(0, 0.27, -0.03);
    hoodShell.castShadow = true;
    headGroup.add(hoodShell);
  }

  // Hats & Head Accessories
  if (config.hat === 'emerald-crown') {
    const crownMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.22,
      metalness: 0.88,
    });
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.1, 0.56), crownMat);
    band.position.set(0, 0.54, 0);
    band.castShadow = true;
    headGroup.add(band);

    const gemMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      roughness: 0.15,
      metalness: 0.1,
      emissive: 0x10b981,
      emissiveIntensity: 0.65,
    });
    [
      [-0.2, 0.26],
      [0, 0.27],
      [0.2, 0.26],
      [-0.2, -0.26],
      [0.2, -0.26],
    ].forEach(([px, pz], idx) => {
      const peak = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, idx === 1 ? 0.16 : 0.11, 0.11),
        crownMat
      );
      peak.position.set(px, 0.62, pz > 0 ? 0.22 : -0.22);
      headGroup.add(peak);
    });
    const centerGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), gemMat);
    centerGem.position.set(0, 0.55, 0.29);
    headGroup.add(centerGem);
  } else if (config.hat === 'neon-headphones') {
    const darkPlastic = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.35,
      metalness: 0.4,
    });
    const topBand = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.08, 0.12), darkPlastic);
    topBand.position.set(0, 0.56, 0);
    headGroup.add(topBand);

    [-0.31, 0.31].forEach((sideX) => {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.3, 0.1), darkPlastic);
      strut.position.set(sideX, 0.41, 0);
      headGroup.add(strut);

      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.09, 16), darkPlastic);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(sideX * 1.02, 0.26, 0);
      cup.castShadow = true;
      headGroup.add(cup);

      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.105, 16), accentMat);
      ring.rotation.z = Math.PI / 2;
      ring.position.set(sideX * 1.02, 0.26, 0);
      headGroup.add(ring);
    });
  } else if (config.hat === 'dragon-horns') {
    const hornMat = new THREE.MeshStandardMaterial({
      color: 0x1e1b4b,
      roughness: 0.35,
      metalness: 0.4,
      emissive: config.accentColor,
      emissiveIntensity: 0.25,
    });
    [-0.22, 0.22].forEach((hx) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.28, 6), hornMat);
      horn.position.set(hx, 0.62, -0.02);
      horn.rotation.z = hx < 0 ? 0.32 : -0.32;
      horn.rotation.x = -0.2;
      horn.castShadow = true;
      headGroup.add(horn);
    });
  } else if (config.hat === 'wizard-hat') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.05, 12), accentMat);
    brim.position.set(0, 0.53, 0);
    brim.castShadow = true;
    headGroup.add(brim);

    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.52, 8), shirtMat);
    cone.position.set(0, 0.78, -0.02);
    cone.rotation.x = -0.14;
    cone.castShadow = true;
    headGroup.add(cone);
  } else if (config.hat === 'cap') {
    const crown = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.56), accentMat);
    crown.position.set(0, 0.54, 0);
    headGroup.add(crown);

    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.05, 0.26), shirtMat);
    brim.position.set(0, 0.47, 0.34);
    headGroup.add(brim);
  }

  root.add(headGroup);

  // 4. ARMS (pivoting at shoulder y = 1.44)
  const limbMat = new THREE.MeshStandardMaterial({
    map: limbTex,
    roughness: 0.65,
    metalness: 0.05,
  });
  const makeArm = (xOffset: number, boneName: string, handName: string) => {
    const pivot = new THREE.Group();
    pivot.name = boneName;
    pivot.position.set(xOffset, 1.44, 0);
    const armMesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.7, 0.22), limbMat);
    armMesh.position.set(0, -0.28, 0);
    armMesh.castShadow = true;
    armMesh.receiveShadow = true;
    pivot.add(armMesh);
    const hand = new THREE.Group();
    hand.name = handName;
    hand.position.set(0, -0.62, 0.08);
    pivot.add(hand);
    root.add(pivot);
    return pivot;
  };
  const leftArmPivot = makeArm(-0.39, 'LeftArm', 'LeftHand');
  const rightArmPivot = makeArm(0.39, 'RightArm', 'RightHand');

  // 5. HELD ITEM IN RIGHT HAND
  let orbMesh: THREE.Mesh | null = null;
  if (config.heldItem === 'diamond-sword') {
    const swordGroup = new THREE.Group();
    swordGroup.position.set(0, -0.62, 0.16);
    swordGroup.rotation.x = Math.PI / 3;

    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.2, 0.055),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 })
    );
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.07), accentMat);
    guard.position.set(0, 0.11, 0);
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.68, 0.04),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        roughness: 0.15,
        metalness: 0.55,
        emissive: 0x0284c7,
        emissiveIntensity: 0.35,
      })
    );
    blade.position.set(0, 0.48, 0);
    blade.castShadow = true;
    swordGroup.add(handle, guard, blade);
    rightArmPivot.add(swordGroup);
  } else if (config.heldItem === 'emerald-pickaxe') {
    const pickGroup = new THREE.Group();
    pickGroup.position.set(0, -0.62, 0.18);
    pickGroup.rotation.x = Math.PI / 3;
    const shaft = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.66, 0.05),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 })
    );
    shaft.position.set(0, 0.24, 0);
    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.09, 0.08),
      new THREE.MeshStandardMaterial({
        color: 0x10b981,
        roughness: 0.2,
        metalness: 0.5,
        emissive: 0x059669,
        emissiveIntensity: 0.35,
      })
    );
    head.position.set(0, 0.54, 0);
    head.castShadow = true;
    pickGroup.add(shaft, head);
    rightArmPivot.add(pickGroup);
  } else if (config.heldItem === 'void-orb') {
    orbMesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.14, 1),
      new THREE.MeshStandardMaterial({
        color: config.accentColor,
        roughness: 0.1,
        metalness: 0.2,
        emissive: config.accentColor,
        emissiveIntensity: 0.9,
      })
    );
    orbMesh.position.set(0, -0.66, 0.18);
    rightArmPivot.add(orbMesh);
  } else if (config.heldItem === 'golden-apple') {
    const apple = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.18, 0.18),
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        roughness: 0.18,
        metalness: 0.85,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.3,
      })
    );
    apple.position.set(0, -0.64, 0.14);
    rightArmPivot.add(apple);
  }

  // 6. BACK GEAR
  let capePivot: THREE.Group | null = null;
  if (config.backGear === 'emerald-cape') {
    capePivot = new THREE.Group();
    capePivot.position.set(0, 1.44, -0.15);
    capePivot.rotation.x = 0.12;
    const capeMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.86, 0.04),
      new THREE.MeshStandardMaterial({ map: capeTex, roughness: 0.6, metalness: 0.1 })
    );
    capeMesh.position.set(0, -0.43, -0.02);
    capeMesh.castShadow = true;
    capePivot.add(capeMesh);
    root.add(capePivot);
  } else if (config.backGear === 'void-wings') {
    const wingMat = new THREE.MeshStandardMaterial({
      color: config.accentColor,
      roughness: 0.25,
      metalness: 0.35,
      emissive: config.accentColor,
      emissiveIntensity: 0.4,
      transparent: true,
      opacity: 0.88,
    });
    [-1, 1].forEach((dir) => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.04), wingMat);
      wing.position.set(dir * 0.44, 1.24, -0.2);
      wing.rotation.y = dir * -0.4;
      wing.rotation.z = dir * 0.22;
      wing.castShadow = true;
      root.add(wing);
    });
  } else if (config.backGear === 'back-sword') {
    const sheathGroup = new THREE.Group();
    sheathGroup.position.set(0, 1.15, -0.18);
    sheathGroup.rotation.z = Math.PI / 4;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.95, 0.05), metalMat);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.08), accentMat);
    guard.position.set(0, 0.28, 0);
    sheathGroup.add(blade, guard);
    root.add(sheathGroup);
  } else if (config.backGear === 'jetpack') {
    const packBody = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.18), metalMat);
    packBody.position.set(0, 1.16, -0.22);
    packBody.castShadow = true;
    root.add(packBody);
    [-0.12, 0.12].forEach((tx) => {
      const thruster = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.36, 10), accentMat);
      thruster.position.set(tx, 1.08, -0.24);
      root.add(thruster);
    });
  }

  return {
    root,
    headGroup,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    capePivot,
    orbMesh,
  };
}

export const Bloxd3DViewer = forwardRef<Bloxd3DViewerHandle, Bloxd3DViewerProps>(
  (
    {
      config,
      pose,
      autoRotate = true,
      lightingTheme = 'emerald-void',
      className = 'w-full h-[380px] sm:h-[440px]',
    },
    ref
  ) => {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const configRef = useRef(config);
    const poseRef = useRef(pose);
    const autoRotateRef = useRef(autoRotate);
    const themeRef = useRef(lightingTheme);

    configRef.current = config;
    poseRef.current = pose;
    autoRotateRef.current = autoRotate;
    themeRef.current = lightingTheme;

    const runtimeRef = useRef<{
      renderer: THREE.WebGLRenderer;
      scene: THREE.Scene;
      camera: THREE.PerspectiveCamera;
      controls: OrbitControls;
      keyLight: THREE.DirectionalLight;
      rimLight: THREE.PointLight;
      hemiLight: THREE.HemisphereLight;
      pedestal: THREE.Mesh;
      pedestalRing: THREE.Mesh;
      characterGroup: ReturnType<typeof buildBloxdCharacterGroup> | null;
      rebuildCharacter: (nextConfig: BloxdCharacterConfig) => void;
      applyTheme: (theme: StudioLightingTheme) => void;
    } | null>(null);

    useImperativeHandle(ref, () => ({
      capturePng: (transparentBg = false) => {
        const rt = runtimeRef.current;
        if (!rt) return null;
        const prevBg = rt.scene.background;
        const prevClearAlpha = rt.renderer.getClearAlpha();
        if (transparentBg) {
          rt.scene.background = null;
          rt.renderer.setClearAlpha(0);
          rt.pedestal.visible = false;
          rt.pedestalRing.visible = false;
        }
        rt.renderer.render(rt.scene, rt.camera);
        const dataUrl = rt.renderer.domElement.toDataURL('image/png');
        if (transparentBg) {
          rt.scene.background = prevBg;
          rt.renderer.setClearAlpha(prevClearAlpha);
          rt.pedestal.visible = true;
          rt.pedestalRing.visible = true;
          rt.renderer.render(rt.scene, rt.camera);
        }
        return dataUrl;
      },
      exportGlb: async () => {
        const rt = runtimeRef.current;
        if (!rt || !rt.characterGroup) {
          throw new Error('3D character is still loading.');
        }
        const clone = rt.characterGroup.root.clone(true);
        clone.position.set(0, 0, 0);
        clone.rotation.set(0, 0, 0);
        clone.traverse((obj) => {
          if (
            obj.name === 'Head' ||
            obj.name === 'LeftArm' ||
            obj.name === 'RightArm' ||
            obj.name === 'LeftLeg' ||
            obj.name === 'RightLeg'
          ) {
            obj.rotation.set(0, 0, 0);
          }
        });
        const exporter = new GLTFExporter();
        return new Promise<ArrayBuffer>((resolve, reject) => {
          exporter.parse(
            clone,
            (result) => {
              if (result instanceof ArrayBuffer) {
                resolve(result);
              } else {
                const json = JSON.stringify(result);
                resolve(new TextEncoder().encode(json).buffer);
              }
            },
            (err) => reject(err instanceof Error ? err : new Error('Failed to export GLB')),
            { binary: true }
          );
        });
      },
      resetCamera: () => {
        const rt = runtimeRef.current;
        if (!rt) return;
        rt.camera.position.set(0.42, 1.52, 4.15);
        rt.controls.target.set(0, 1.12, 0);
        rt.controls.update();
      },
    }));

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

      const width = container.clientWidth || 480;
      const height = container.clientHeight || 420;

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.toneMappingExposure = 1.0;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5));
      renderer.setSize(width, height);
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFShadowMap;

      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const palette = THEME_PALETTES[themeRef.current];
      scene.background = new THREE.Color(palette.bg);

      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      pmremGenerator.dispose();

      const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
      camera.position.set(0.32, 1.52, 4.15);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(0, 1.15, 0);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.06;
      controls.minDistance = 1.8;
      controls.maxDistance = 6.8;
      controls.maxPolarAngle = Math.PI * 0.56;
      controls.update();

      const ambientFill = new THREE.AmbientLight(0xffffff, 0.55);
      scene.add(ambientFill);

      const hemiLight = new THREE.HemisphereLight(palette.hemiSky, palette.hemiGround, 0.75);
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight(palette.key, 1.05);
      keyLight.position.set(-2.2, 4.2, 4.2);
      keyLight.castShadow = !isSoftwareGl;
      keyLight.shadow.mapSize.width = 512;
      keyLight.shadow.mapSize.height = 512;
      keyLight.shadow.camera.left = -2;
      keyLight.shadow.camera.right = 2;
      keyLight.shadow.camera.top = 2.8;
      keyLight.shadow.camera.bottom = -1.5;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
      scene.add(keyLight);

      const rimLight = new THREE.PointLight(palette.rim, 1.25, 12);
      rimLight.position.set(2.4, 2.2, -2.5);
      scene.add(rimLight);

      // Grounded Pedestal + Soft Contact Shadow
      const pedestalGeo = new THREE.CylinderGeometry(0.95, 1.08, 0.1, 8);
      const pedestalMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.45,
        metalness: 0.55,
      });
      const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
      pedestal.position.set(0, -0.05, 0);
      pedestal.receiveShadow = true;
      scene.add(pedestal);

      const ringGeo = new THREE.RingGeometry(0.82, 0.92, 8);
      const ringMat = new THREE.MeshBasicMaterial({
        color: palette.pedestal,
        side: THREE.DoubleSide,
      });
      const pedestalRing = new THREE.Mesh(ringGeo, ringMat);
      pedestalRing.rotation.x = -Math.PI / 2;
      pedestalRing.position.set(0, 0.004, 0);
      scene.add(pedestalRing);

      // Build initial character
      let characterGroup = buildBloxdCharacterGroup(configRef.current, renderer);
      scene.add(characterGroup.root);

      const rebuildCharacter = (nextConfig: BloxdCharacterConfig) => {
        const prevY = characterGroup.root.rotation.y;
        scene.remove(characterGroup.root);
        disposeObjectTree(characterGroup.root);
        characterGroup = buildBloxdCharacterGroup(nextConfig, renderer);
        characterGroup.root.rotation.y = prevY;
        scene.add(characterGroup.root);
        if (runtimeRef.current) {
          runtimeRef.current.characterGroup = characterGroup;
        }
      };

      const applyTheme = (theme: StudioLightingTheme) => {
        const pal = THEME_PALETTES[theme];
        scene.background = new THREE.Color(pal.bg);
        keyLight.color.setHex(pal.key);
        rimLight.color.setHex(pal.rim);
        hemiLight.color.setHex(pal.hemiSky);
        hemiLight.groundColor.setHex(pal.hemiGround);
        (pedestalRing.material as THREE.MeshBasicMaterial).color.setHex(pal.pedestal);
      };

      runtimeRef.current = {
        renderer,
        scene,
        camera,
        controls,
        keyLight,
        rimLight,
        hemiLight,
        pedestal,
        pedestalRing,
        characterGroup,
        rebuildCharacter,
        applyTheme,
      };

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      const clock = new THREE.Clock();
      let frameId = 0;
      let disposed = false;

      function afterDraw(cb: () => void) {
        try {
          const gl = renderer.getContext() as WebGL2RenderingContext;
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (disposed) return;
            const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
            if (state === gl.UNSIGNALED) {
              frameId = window.setTimeout(poll, 5);
            } else {
              if (sync) gl.deleteSync(sync);
              frameId = window.setTimeout(cb, 80);
            }
          };
          frameId = window.setTimeout(poll, 5);
        } catch {
          frameId = window.setTimeout(cb, 80);
        }
      }

      function animatePose(elapsed: number, delta: number) {
        const p = poseRef.current;
        const ch = characterGroup;
        if (autoRotateRef.current) {
          ch.root.rotation.y += delta * 0.45;
        }

        // Smooth reset targets
        let lArmX = 0;
        let lArmZ = 0.08;
        let rArmX = 0;
        let rArmZ = -0.08;
        let lLegX = 0;
        let rLegX = 0;
        let headX = 0;
        let headY = 0;
        let headZ = 0;
        let capeX = 0.12;

        if (p === 'idle') {
          lArmX = Math.sin(elapsed * 2) * 0.06;
          rArmX = -Math.sin(elapsed * 2) * 0.06;
          headX = Math.sin(elapsed * 1.4) * 0.04;
          capeX = 0.1 + Math.sin(elapsed * 2.2) * 0.04;
        } else if (p === 'walk') {
          const s = Math.sin(elapsed * 5.2);
          lArmX = s * 0.55;
          rArmX = -s * 0.55;
          lLegX = -s * 0.5;
          rLegX = s * 0.5;
          capeX = 0.25 + Math.abs(s) * 0.12;
        } else if (p === 'sprint') {
          const s = Math.sin(elapsed * 9.5);
          lArmX = s * 0.95;
          rArmX = -s * 0.95;
          lLegX = -s * 0.85;
          rLegX = s * 0.85;
          headX = -0.15;
          capeX = 0.65 + Math.sin(elapsed * 12) * 0.12;
        } else if (p === 'wave') {
          rArmX = -2.35;
          rArmZ = -0.45 + Math.sin(elapsed * 8) * 0.35;
          headZ = -0.08;
        } else if (p === 'sword-slash') {
          rArmX = -1.45 + Math.sin(elapsed * 7) * 0.55;
          rArmZ = 0.35;
          lArmX = 0.35;
          lArmZ = 0.25;
          lLegX = -0.22;
          rLegX = 0.22;
          headY = -0.15;
          capeX = 0.35;
        } else if (p === 'victory') {
          lArmX = -2.75 + Math.sin(elapsed * 6) * 0.12;
          rArmX = -2.75 - Math.sin(elapsed * 6) * 0.12;
          lArmZ = 0.35;
          rArmZ = -0.35;
          headX = -0.1;
          capeX = 0.25;
        } else if (p === 'dab') {
          lArmX = -1.45;
          lArmZ = 1.1;
          rArmX = -2.1;
          rArmZ = -1.2;
          headX = 0.35;
          headY = 0.45;
        }

        const k = Math.min(1, delta * 12);
        ch.leftArmPivot.rotation.x = THREE.MathUtils.lerp(ch.leftArmPivot.rotation.x, lArmX, k);
        ch.leftArmPivot.rotation.z = THREE.MathUtils.lerp(ch.leftArmPivot.rotation.z, lArmZ, k);
        ch.rightArmPivot.rotation.x = THREE.MathUtils.lerp(ch.rightArmPivot.rotation.x, rArmX, k);
        ch.rightArmPivot.rotation.z = THREE.MathUtils.lerp(ch.rightArmPivot.rotation.z, rArmZ, k);
        ch.leftLegPivot.rotation.x = THREE.MathUtils.lerp(ch.leftLegPivot.rotation.x, lLegX, k);
        ch.rightLegPivot.rotation.x = THREE.MathUtils.lerp(ch.rightLegPivot.rotation.x, rLegX, k);
        ch.headGroup.rotation.x = THREE.MathUtils.lerp(ch.headGroup.rotation.x, headX, k);
        ch.headGroup.rotation.y = THREE.MathUtils.lerp(ch.headGroup.rotation.y, headY, k);
        ch.headGroup.rotation.z = THREE.MathUtils.lerp(ch.headGroup.rotation.z, headZ, k);
        if (ch.capePivot) {
          ch.capePivot.rotation.x = THREE.MathUtils.lerp(ch.capePivot.rotation.x, capeX, k);
        }
        if (ch.orbMesh) {
          ch.orbMesh.rotation.y += delta * 2.4;
          ch.orbMesh.rotation.x += delta * 1.4;
        }
      }

      const tick = () => {
        if (disposed) return;
        if (document.hidden) {
          frameId = window.setTimeout(tick, 250);
          return;
        }
        const delta = Math.min(clock.getDelta(), 0.1);
        const elapsed = clock.getElapsedTime();
        animatePose(elapsed, delta);
        controls.update();
        renderer.render(scene, camera);
        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = requestAnimationFrame(tick);
        }
      };

      tick();

      const onResize = () => {
        if (!container || disposed) return;
        const w = container.clientWidth || 480;
        const h = container.clientHeight || 420;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      const resizeObs = new ResizeObserver(onResize);
      resizeObs.observe(container);

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        resizeObs.disconnect();
        controls.dispose();
        disposeObjectTree(characterGroup.root);
        pedestalGeo.dispose();
        pedestalMat.dispose();
        ringGeo.dispose();
        ringMat.dispose();
        envTex.dispose();
        renderer.dispose();
        runtimeRef.current = null;
      };
    }, []);

    useEffect(() => {
      runtimeRef.current?.rebuildCharacter(config);
    }, [config]);

    useEffect(() => {
      runtimeRef.current?.applyTheme(lightingTheme);
    }, [lightingTheme]);

    return (
      <div className={`relative rounded-xl overflow-hidden border border-slate-800 bg-slate-950 ${className}`}>
        <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
      </div>
    );
  }
);

Bloxd3DViewer.displayName = 'Bloxd3DViewer';
