// server.ts
import "dotenv/config";
import express from "express";
import http from "http";
import path3 from "path";
import fs3 from "fs";
import crypto2 from "crypto";
import vm from "vm";
import { fileURLToPath } from "url";
import { WebSocketServer, WebSocket } from "ws";
import { GoogleGenAI } from "@google/genai";

// server/codmManager.ts
import crypto from "node:crypto";

// src/lib/codmMap.ts
var CODM_MAP_BOUNDS = {
  minX: -60,
  maxX: 60,
  minZ: -64,
  maxZ: 64,
  surfaceY: 0,
  metroY: -4.8
};
var SURFACE_CUTOUTS = [
  // NW Metro Ramp (Solar / North transition)
  { minX: -33, maxX: -27, minZ: -31, maxZ: -17 },
  // SW Metro Ramp (Solar / South transition)
  { minX: -33, maxX: -27, minZ: 17, maxZ: 31 },
  // NE Metro Ramp (Docks / North transition)
  { minX: 27, maxX: 33, minZ: -31, maxZ: -17 },
  // SE Metro Ramp (Docks / South transition)
  { minX: 27, maxX: 33, minZ: 17, maxZ: 31 },
  // Reactor Central North Shaft Ramp
  { minX: -3.5, maxX: 3.5, minZ: -30, maxZ: -18 },
  // Reactor Central South Shaft Ramp
  { minX: -3.5, maxX: 3.5, minZ: 18, maxZ: 30 }
];
var CODM_BOX_COLLIDERS = [
  // Outer Perimeter Boundary Walls
  { id: "bound-n", minX: -62, maxX: 62, minY: -6, maxY: 14, minZ: -66, maxZ: -63, blocksBullets: true },
  { id: "bound-s", minX: -62, maxX: 62, minY: -6, maxY: 14, minZ: 63, maxZ: 66, blocksBullets: true },
  { id: "bound-w", minX: -63, maxX: -59, minY: -6, maxY: 14, minZ: -64, maxZ: 64, blocksBullets: true },
  { id: "bound-e", minX: 59, maxX: 63, minY: -6, maxY: 14, minZ: -64, maxZ: 64, blocksBullets: true },
  // Underground Zone 4 Ceiling Separation Slab (leaves ramp shafts open, blocks bullets between surface & metro)
  { id: "metro-ceil-w", minX: -40, maxX: -33, minY: -0.6, maxY: 0.05, minZ: -36, maxZ: 36, blocksBullets: true, zone: "metro-tunnels" },
  { id: "metro-ceil-e", minX: 33, maxX: 40, minY: -0.6, maxY: 0.05, minZ: -36, maxZ: 36, blocksBullets: true, zone: "metro-tunnels" },
  { id: "metro-ceil-c1", minX: -27, maxX: -3.5, minY: -0.6, maxY: 0.05, minZ: -36, maxZ: 36, blocksBullets: true, zone: "metro-tunnels" },
  { id: "metro-ceil-c2", minX: 3.5, maxX: 27, minY: -0.6, maxY: 0.05, minZ: -36, maxZ: 36, blocksBullets: true, zone: "metro-tunnels" },
  { id: "metro-ceil-c3", minX: -3.5, maxX: 3.5, minY: -0.6, maxY: 0.05, minZ: -18, maxZ: 18, blocksBullets: true, zone: "metro-tunnels" },
  { id: "metro-ceil-sm", minX: -33, maxX: -27, minY: -0.6, maxY: 0.05, minZ: -17, maxZ: 17, blocksBullets: true, zone: "metro-tunnels" },
  { id: "metro-ceil-dm", minX: 27, maxX: 33, minY: -0.6, maxY: 0.05, minZ: -17, maxZ: 17, blocksBullets: true, zone: "metro-tunnels" },
  // Underground Metro Perimeter Walls (y: -4.8 .. -0.3)
  { id: "metro-wall-n", minX: -41, maxX: 41, minY: -5, maxY: -0.3, minZ: -37, maxZ: -35, blocksBullets: true, zone: "metro-tunnels" },
  { id: "metro-wall-s", minX: -41, maxX: 41, minY: -5, maxY: -0.3, minZ: 35, maxZ: 37, blocksBullets: true, zone: "metro-tunnels" },
  { id: "metro-wall-w", minX: -41, maxX: -39, minY: -5, maxY: -0.3, minZ: -36, maxZ: 36, blocksBullets: true, zone: "metro-tunnels" },
  { id: "metro-wall-e", minX: 39, maxX: 41, minY: -5, maxY: -0.3, minZ: -36, maxZ: 36, blocksBullets: true, zone: "metro-tunnels" },
  // Underground Parked Subway Car Cover (Central East-West)
  { id: "metro-subway-car-1", minX: -16, maxX: -5, minY: -4.8, maxY: -1.8, minZ: -2.2, maxZ: 2.2, blocksBullets: true, zone: "metro-tunnels" },
  { id: "metro-subway-car-2", minX: 5, maxX: 16, minY: -4.8, maxY: -1.8, minZ: -2.2, maxZ: 2.2, blocksBullets: true, zone: "metro-tunnels" },
  // Underground Pillars
  { id: "metro-pil-1", minX: -22, maxX: -20, minY: -4.8, maxY: -0.5, minZ: -12, maxZ: -10, blocksBullets: true, zone: "metro-tunnels" },
  { id: "metro-pil-2", minX: -22, maxX: -20, minY: -4.8, maxY: -0.5, minZ: 10, maxZ: 12, blocksBullets: true, zone: "metro-tunnels" },
  { id: "metro-pil-3", minX: 20, maxX: 22, minY: -4.8, maxY: -0.5, minZ: -12, maxZ: -10, blocksBullets: true, zone: "metro-tunnels" },
  { id: "metro-pil-4", minX: 20, maxX: 22, minY: -4.8, maxY: -0.5, minZ: 10, maxZ: 12, blocksBullets: true, zone: "metro-tunnels" },
  // --- TEAM A: NORTH BASE (FORT) ---
  // Fort Wall Segments (leaving 3 tactical lane gates: West, Center, East)
  { id: "fort-wall-wl", minX: -48, maxX: -39, minY: 0, maxY: 4, minZ: -41, maxZ: -38.5, blocksBullets: true, zone: "north-base" },
  { id: "fort-wall-wmid", minX: -27, maxX: -14, minY: 0, maxY: 3.4, minZ: -41, maxZ: -38.5, blocksBullets: true, zone: "north-base" },
  { id: "fort-wall-emid", minX: 14, maxX: 27, minY: 0, maxY: 3.4, minZ: -41, maxZ: -38.5, blocksBullets: true, zone: "north-base" },
  { id: "fort-wall-er", minX: 39, maxX: 48, minY: 0, maxY: 4, minZ: -41, maxZ: -38.5, blocksBullets: true, zone: "north-base" },
  // Watchtower West support core + roof
  { id: "ntower-w-base", minX: -37.5, maxX: -28.5, minY: 0, maxY: 4.3, minZ: -51.5, maxZ: -42.5, blocksBullets: true, zone: "north-base" },
  { id: "ntower-w-roof", minX: -38.2, maxX: -27.8, minY: 7.4, maxY: 7.9, minZ: -52.2, maxZ: -41.8, blocksBullets: true, zone: "north-base" },
  // Watchtower East support core + roof
  { id: "ntower-e-base", minX: 28.5, maxX: 37.5, minY: 0, maxY: 4.3, minZ: -51.5, maxZ: -42.5, blocksBullets: true, zone: "north-base" },
  { id: "ntower-e-roof", minX: 27.8, maxX: 38.2, minY: 7.4, maxY: 7.9, minZ: -52.2, maxZ: -41.8, blocksBullets: true, zone: "north-base" },
  // Garage Structure + Armored Tactical Vehicle inside Garage
  { id: "north-garage-back", minX: -12, maxX: 12, minY: 0, maxY: 4.8, minZ: -58, maxZ: -56.5, blocksBullets: true, zone: "north-base" },
  { id: "north-garage-lw", minX: -12, maxX: -10.5, minY: 0, maxY: 4.8, minZ: -58, maxZ: -47, blocksBullets: true, zone: "north-base" },
  { id: "north-garage-rw", minX: 10.5, maxX: 12, minY: 0, maxY: 4.8, minZ: -58, maxZ: -47, blocksBullets: true, zone: "north-base" },
  { id: "north-garage-roof", minX: -12.4, maxX: 12.4, minY: 4.7, maxY: 5.2, minZ: -58.4, maxZ: -46.6, blocksBullets: true, zone: "north-base" },
  { id: "north-garage-apc", minX: -4.2, maxX: 1.8, minY: 0, maxY: 2.3, minZ: -54, maxZ: -48.5, blocksBullets: true, zone: "north-base" },
  // Fort Sandbag & Cover Crates
  { id: "north-cov-1", minX: -22, maxX: -17, minY: 0, maxY: 1.4, minZ: -49, maxZ: -47, blocksBullets: true, zone: "north-base" },
  { id: "north-cov-2", minX: 17, maxX: 22, minY: 0, maxY: 1.4, minZ: -49, maxZ: -47, blocksBullets: true, zone: "north-base" },
  // --- ZONE 1: SOLAR FARM (WEST) ---
  // Solar Panel Arrays (Low cover / crouch cover rows with long sightlines)
  { id: "solar-arr-1", minX: -49, maxX: -41, minY: 0, maxY: 1.9, minZ: -20, maxZ: -16.5, blocksBullets: true, zone: "solar-farm" },
  { id: "solar-arr-2", minX: -49, maxX: -41, minY: 0, maxY: 1.9, minZ: -7, maxZ: -3.5, blocksBullets: true, zone: "solar-farm" },
  { id: "solar-arr-3", minX: -49, maxX: -41, minY: 0, maxY: 1.9, minZ: 6, maxZ: 9.5, blocksBullets: true, zone: "solar-farm" },
  { id: "solar-arr-4", minX: -49, maxX: -41, minY: 0, maxY: 1.9, minZ: 18, maxZ: 21.5, blocksBullets: true, zone: "solar-farm" },
  { id: "solar-arr-5", minX: -36, maxX: -28, minY: 0, maxY: 1.9, minZ: -12, maxZ: -8.5, blocksBullets: true, zone: "solar-farm" },
  { id: "solar-arr-6", minX: -36, maxX: -28, minY: 0, maxY: 1.9, minZ: 8.5, maxZ: 12, blocksBullets: true, zone: "solar-farm" },
  // Solar Transformer Substation Shack
  { id: "solar-sub-1", minX: -25, maxX: -20, minY: 0, maxY: 2.8, minZ: -24, maxZ: -19, blocksBullets: true, zone: "solar-farm" },
  { id: "solar-sub-2", minX: -25, maxX: -20, minY: 0, maxY: 2.8, minZ: 19, maxZ: 24, blocksBullets: true, zone: "solar-farm" },
  // --- ZONE 2: THE REACTOR (CENTER HUB) ---
  // Central Glowing Plasma Reactor Core Column
  { id: "reactor-core", minX: -3.4, maxX: 3.4, minY: 0, maxY: 9.5, minZ: -3.4, maxZ: 3.4, blocksBullets: true, zone: "reactor" },
  // Reactor Support Pillars (4 corners of upper catwalk)
  { id: "reactor-pil-nw", minX: -12.2, maxX: -10.2, minY: 0, maxY: 4.5, minZ: -12.2, maxZ: -10.2, blocksBullets: true, zone: "reactor" },
  { id: "reactor-pil-ne", minX: 10.2, maxX: 12.2, minY: 0, maxY: 4.5, minZ: -12.2, maxZ: -10.2, blocksBullets: true, zone: "reactor" },
  { id: "reactor-pil-sw", minX: -12.2, maxX: -10.2, minY: 0, maxY: 4.5, minZ: 10.2, maxZ: 12.2, blocksBullets: true, zone: "reactor" },
  { id: "reactor-pil-se", minX: 10.2, maxX: 12.2, minY: 0, maxY: 4.5, minZ: 10.2, maxZ: 12.2, blocksBullets: true, zone: "reactor" },
  // Zone 2 <-> Zone 3 Blast Tunnel Walls & Roof (x: 13..19)
  { id: "tunnel-n-wall", minX: 13, maxX: 19, minY: 0, maxY: 4.2, minZ: -5.4, maxZ: -3.8, blocksBullets: true, zone: "reactor" },
  { id: "tunnel-s-wall", minX: 13, maxX: 19, minY: 0, maxY: 4.2, minZ: 3.8, maxZ: 5.4, blocksBullets: true, zone: "reactor" },
  { id: "tunnel-roof", minX: 13, maxX: 19, minY: 3.8, maxY: 4.6, minZ: -5.4, maxZ: 5.4, blocksBullets: true, zone: "reactor" },
  // --- ZONE 3: CARGO DOCKS (EAST CONTAINER MAZE) ---
  { id: "dock-cont-1", minX: 25, maxX: 33, minY: 0, maxY: 3, minZ: -10, maxZ: -4, blocksBullets: true, zone: "cargo-docks" },
  { id: "dock-cont-2", minX: 25, maxX: 33, minY: 0, maxY: 3, minZ: -4, maxZ: 2, blocksBullets: true, zone: "cargo-docks" },
  { id: "dock-cont-3", minX: 35, maxX: 43, minY: 0, maxY: 3, minZ: 4, maxZ: 10, blocksBullets: true, zone: "cargo-docks" },
  { id: "dock-cont-4", minX: 35, maxX: 43, minY: 0, maxY: 3, minZ: 10, maxZ: 16, blocksBullets: true, zone: "cargo-docks" },
  { id: "dock-cont-5", minX: 21, maxX: 25, minY: 0, maxY: 3, minZ: -25, maxZ: -17, blocksBullets: true, zone: "cargo-docks" },
  { id: "dock-cont-6", minX: 37, maxX: 46, minY: 0, maxY: 3, minZ: -25, maxZ: -18, blocksBullets: true, zone: "cargo-docks" },
  { id: "dock-cont-7", minX: 46, maxX: 54, minY: 0, maxY: 3, minZ: -10, maxZ: -1, blocksBullets: true, zone: "cargo-docks" },
  { id: "dock-cont-8", minX: 46, maxX: 54, minY: 0, maxY: 3, minZ: 14, maxZ: 23, blocksBullets: true, zone: "cargo-docks" },
  { id: "dock-cont-9", minX: 20, maxX: 26, minY: 0, maxY: 3, minZ: 13, maxZ: 22, blocksBullets: true, zone: "cargo-docks" },
  // Double-height upper obstacle containers
  { id: "dock-cont-hi1", minX: 46, maxX: 54, minY: 3, maxY: 6, minZ: -10, maxZ: -1, blocksBullets: true, zone: "cargo-docks" },
  { id: "dock-cont-hi2", minX: 37, maxX: 46, minY: 3, maxY: 6, minZ: -25, maxZ: -18, blocksBullets: true, zone: "cargo-docks" },
  // Cargo Crates
  { id: "dock-crate-1", minX: 38, maxX: 41, minY: 0, maxY: 1.8, minZ: -8, maxZ: -5, blocksBullets: true, zone: "cargo-docks" },
  { id: "dock-crate-2", minX: 22, maxX: 25, minY: 0, maxY: 1.8, minZ: 5, maxZ: 8, blocksBullets: true, zone: "cargo-docks" },
  // --- TEAM B: SOUTH BASE (BUNKER) ---
  // Main Bunker Core Walls (open wide front & side doorways to bunker interior & roof ramps)
  { id: "bunker-front-w", minX: -14, maxX: -4, minY: 0, maxY: 3.5, minZ: 44, maxZ: 46, blocksBullets: true, zone: "south-base" },
  { id: "bunker-front-e", minX: 4, maxX: 14, minY: 0, maxY: 3.5, minZ: 44, maxZ: 46, blocksBullets: true, zone: "south-base" },
  { id: "bunker-side-w", minX: -14, maxX: -12, minY: 0, maxY: 3.5, minZ: 44, maxZ: 54, blocksBullets: true, zone: "south-base" },
  { id: "bunker-side-e", minX: 12, maxX: 14, minY: 0, maxY: 3.5, minZ: 44, maxZ: 54, blocksBullets: true, zone: "south-base" },
  { id: "bunker-roof-cap", minX: -14.2, maxX: 14.2, minY: 3.3, maxY: 3.6, minZ: 44, maxZ: 54, blocksBullets: true, zone: "south-base" },
  // Bunker Perimeter Defenses
  { id: "bunker-bar-w", minX: -38, maxX: -24, minY: 0, maxY: 2.2, minZ: 39, maxZ: 41.5, blocksBullets: true, zone: "south-base" },
  { id: "bunker-bar-e", minX: 24, maxX: 38, minY: 0, maxY: 2.2, minZ: 39, maxZ: 41.5, blocksBullets: true, zone: "south-base" },
  // Supply Depot (East & West Ammo/Fuel Clusters)
  { id: "supply-east-1", minX: 26, maxX: 34, minY: 0, maxY: 2.4, minZ: 48, maxZ: 54, blocksBullets: true, zone: "south-base" },
  { id: "supply-west-1", minX: -34, maxX: -26, minY: 0, maxY: 2.4, minZ: 48, maxZ: 54, blocksBullets: true, zone: "south-base" },
  // Radar Dish Pedestal on Roof
  { id: "radar-pedestal", minX: -2, maxX: 2, minY: 3.6, maxY: 6.4, minZ: 48, maxZ: 52, blocksBullets: true, zone: "south-base" }
];
var TEAM_A_SPAWNS = [
  { x: -16, y: 0, z: -52, yaw: Math.PI, label: "North Fort West Plaza" },
  { x: 16, y: 0, z: -52, yaw: Math.PI, label: "North Fort East Plaza" },
  { x: -5, y: 0, z: -45, yaw: Math.PI, label: "North Fort Garage Apron" },
  { x: 5, y: 0, z: -45, yaw: Math.PI, label: "North Fort Command Gate" },
  { x: -42, y: 0, z: -48, yaw: Math.PI, label: "North West Watchtower Base" },
  { x: 42, y: 0, z: -48, yaw: Math.PI, label: "North East Watchtower Base" }
];
var TEAM_B_SPAWNS = [
  { x: -16, y: 0, z: 54, yaw: 0, label: "South Bunker West Apron" },
  { x: 16, y: 0, z: 54, yaw: 0, label: "South Bunker East Apron" },
  { x: 0, y: 0, z: 57, yaw: 0, label: "South Bunker Command Rear" },
  { x: -30, y: 0, z: 45, yaw: 0, label: "South West Supply Depot" },
  { x: 30, y: 0, z: 45, yaw: 0, label: "South East Supply Depot" },
  { x: 0, y: 0, z: 40, yaw: 0, label: "South Bunker Forward Wall" }
];
var SOLO_FFA_SPAWNS = [
  { x: -18, y: 0, z: -52, yaw: Math.PI, label: "North Fort" },
  { x: 18, y: 0, z: 54, yaw: 0, label: "South Bunker" },
  { x: -45, y: 0, z: -12, yaw: -Math.PI / 2, label: "Solar Farm North" },
  { x: -45, y: 0, z: 14, yaw: -Math.PI / 2, label: "Solar Farm South" },
  { x: 43, y: 0, z: -14, yaw: Math.PI / 2, label: "Cargo Docks North" },
  { x: 44, y: 0, z: 18, yaw: Math.PI / 2, label: "Cargo Docks South" },
  { x: -8, y: 3.8, z: -10, yaw: Math.PI, label: "Reactor Upper Catwalk" },
  { x: 8, y: 3.8, z: 10, yaw: 0, label: "Reactor South Catwalk" },
  { x: -18, y: -4.8, z: 10, yaw: -Math.PI / 2, label: "Zone 4 Metro West" },
  { x: 18, y: -4.8, z: -10, yaw: Math.PI / 2, label: "Zone 4 Metro East" },
  { x: -33, y: 4.4, z: -47, yaw: Math.PI, label: "North Watchtower" },
  { x: 0, y: 3.6, z: 46, yaw: 0, label: "South Radar Roof" }
];
function raycastMapGeometry(origin, dir, maxDist) {
  let closestT = maxDist;
  const invX = Math.abs(dir.x) > 1e-8 ? 1 / dir.x : 1e8;
  const invY = Math.abs(dir.y) > 1e-8 ? 1 / dir.y : 1e8;
  const invZ = Math.abs(dir.z) > 1e-8 ? 1 / dir.z : 1e8;
  if (Math.abs(dir.y) > 1e-6) {
    const tGround = -origin.y / dir.y;
    if (tGround > 0.05 && tGround < closestT) {
      const gx = origin.x + dir.x * tGround;
      const gz = origin.z + dir.z * tGround;
      let inCutout = false;
      for (let c = 0; c < SURFACE_CUTOUTS.length; c++) {
        const cut = SURFACE_CUTOUTS[c];
        if (gx >= cut.minX && gx <= cut.maxX && gz >= cut.minZ && gz <= cut.maxZ) {
          inCutout = true;
          break;
        }
      }
      if (!inCutout) closestT = tGround;
    }
    const tMetro = (CODM_MAP_BOUNDS.metroY - origin.y) / dir.y;
    if (tMetro > 0.05 && tMetro < closestT) {
      closestT = tMetro;
    }
  }
  for (let i = 0; i < CODM_BOX_COLLIDERS.length; i++) {
    const b = CODM_BOX_COLLIDERS[i];
    if (b.blocksBullets === false) continue;
    const tx1 = (b.minX - origin.x) * invX;
    const tx2 = (b.maxX - origin.x) * invX;
    let tmin = Math.min(tx1, tx2);
    let tmax = Math.max(tx1, tx2);
    const ty1 = (b.minY - origin.y) * invY;
    const ty2 = (b.maxY - origin.y) * invY;
    tmin = Math.max(tmin, Math.min(ty1, ty2));
    tmax = Math.min(tmax, Math.max(ty1, ty2));
    const tz1 = (b.minZ - origin.z) * invZ;
    const tz2 = (b.maxZ - origin.z) * invZ;
    tmin = Math.max(tmin, Math.min(tz1, tz2));
    tmax = Math.min(tmax, Math.max(tz1, tz2));
    if (tmax >= Math.max(0.02, tmin) && tmin < closestT) {
      closestT = tmin;
    }
  }
  return closestT;
}

// src/lib/codmTypes.ts
var CODM_WEAPONS = {
  m4a1: {
    id: "m4a1",
    name: "M4A1 Tactical",
    role: "Assault Rifle \u2022 Mid-Long Range",
    damageBody: 28,
    damageHead: 48,
    fireRateMs: 105,
    magSize: 30,
    reserveMax: 150,
    reloadMs: 1450,
    pellets: 1,
    spreadHip: 0.022,
    spreadAds: 25e-4,
    adsFov: 52,
    range: 135,
    auto: true,
    moveSpeedMult: 1,
    recoilKick: 0.016,
    accentHex: "#38bdf8"
  },
  dlq33: {
    id: "dlq33",
    name: "DL-Q33 Recon",
    role: "Bolt Sniper \u2022 Watchtower & Solar Long-Range",
    damageBody: 88,
    damageHead: 140,
    fireRateMs: 920,
    magSize: 6,
    reserveMax: 30,
    reloadMs: 1850,
    pellets: 1,
    spreadHip: 0.06,
    spreadAds: 5e-4,
    adsFov: 24,
    range: 200,
    auto: false,
    moveSpeedMult: 0.9,
    recoilKick: 0.055,
    accentHex: "#f59e0b"
  },
  qq9: {
    id: "qq9",
    name: "QQ9 Viper",
    role: "Rapid SMG \u2022 Reactor & Metro Stealth",
    damageBody: 21,
    damageHead: 36,
    fireRateMs: 72,
    magSize: 36,
    reserveMax: 180,
    reloadMs: 1200,
    pellets: 1,
    spreadHip: 0.028,
    spreadAds: 7e-3,
    adsFov: 56,
    range: 85,
    auto: true,
    moveSpeedMult: 1.12,
    recoilKick: 0.011,
    accentHex: "#22d3ee"
  },
  by15: {
    id: "by15",
    name: "BY15 Breacher",
    role: "Pump Shotgun \u2022 Cargo Docks & CQB",
    damageBody: 17,
    damageHead: 26,
    fireRateMs: 680,
    magSize: 8,
    reserveMax: 40,
    reloadMs: 1650,
    pellets: 7,
    spreadHip: 0.055,
    spreadAds: 0.032,
    adsFov: 58,
    range: 46,
    auto: false,
    moveSpeedMult: 1.05,
    recoilKick: 0.044,
    accentHex: "#f43f5e"
  }
};

// server/codmManager.ts
var VOTE_DURATION_MS = 5e3;
var MATCH_DURATION_MS = 24e4;
var RESPAWN_DELAY_MS = 3e3;
var CodmRoomManager = class {
  constructor(sendFn, getSocketWs) {
    this.rooms = /* @__PURE__ */ new Map();
    this.socketToRoom = /* @__PURE__ */ new Map();
    this.sendFn = sendFn;
    this.getSocketWs = getSocketWs;
    this.rooms.set("reactor-alpha", {
      id: "reactor-alpha",
      name: "Reactor Alpha \u2022 Public Lobby",
      hostSocketId: "",
      hostUsername: "ZayroOps",
      phase: "lobby",
      mode: "team",
      modeReason: "Vote Team (even players) or Solo FFA in 5s pre-match vote.",
      maxPlayers: 12,
      scoreLimit: 25,
      voteEndsAt: null,
      matchEndsAt: null,
      teamAScore: 0,
      teamBScore: 0,
      winnerText: null,
      players: /* @__PURE__ */ new Map(),
      persistent: true
    });
  }
  getRoomSummaries() {
    return Array.from(this.rooms.values()).map((r) => ({
      id: r.id,
      name: r.name,
      hostUsername: r.hostUsername,
      phase: r.phase,
      mode: r.mode,
      playerCount: r.players.size,
      maxPlayers: r.maxPlayers,
      scoreLimit: r.scoreLimit
    }));
  }
  toSnapshot(room) {
    const players = Array.from(room.players.values()).map(
      ({ lastStimAt: _ls, spawnIndex: _si, ...pub }) => pub
    );
    let teamVotes = 0;
    let soloVotes = 0;
    for (const p of players) {
      if (p.vote === "team") teamVotes++;
      else if (p.vote === "solo") soloVotes++;
    }
    return {
      id: room.id,
      name: room.name,
      hostSocketId: room.hostSocketId,
      hostUsername: room.hostUsername,
      phase: room.phase,
      mode: room.mode,
      modeReason: room.modeReason,
      voteEndsAt: room.voteEndsAt,
      matchEndsAt: room.matchEndsAt,
      scoreLimit: room.scoreLimit,
      teamAScore: room.teamAScore,
      teamBScore: room.teamBScore,
      winnerText: room.winnerText,
      teamVotes,
      soloVotes,
      isEvenPlayers: players.length >= 2 && players.length % 2 === 0,
      players
    };
  }
  broadcastRoom(room, event, payload, exceptSocketId) {
    for (const sockId of room.players.keys()) {
      if (exceptSocketId && sockId === exceptSocketId) continue;
      const ws = this.getSocketWs(sockId);
      if (ws) this.sendFn(ws, event, payload);
    }
  }
  pickSpawn(team, index) {
    if (team === "A") return TEAM_A_SPAWNS[index % TEAM_A_SPAWNS.length];
    if (team === "B") return TEAM_B_SPAWNS[index % TEAM_B_SPAWNS.length];
    return SOLO_FFA_SPAWNS[index % SOLO_FFA_SPAWNS.length];
  }
  listRooms(ws) {
    this.sendFn(ws, "codm:rooms", this.getRoomSummaries());
  }
  createRoom(client, nameRaw, scoreLimitRaw) {
    const cleanName = String(nameRaw || "").trim().slice(0, 36) || `${client.username}'s Squad`;
    const scoreLimit = Math.max(10, Math.min(50, Number(scoreLimitRaw) || 25));
    const roomId = `codm-${crypto.randomUUID().slice(0, 8)}`;
    const room = {
      id: roomId,
      name: cleanName,
      hostSocketId: client.socketId,
      hostUsername: client.username,
      phase: "lobby",
      mode: "team",
      modeReason: "Ready for 5-second Team/Solo vote.",
      maxPlayers: 12,
      scoreLimit,
      voteEndsAt: null,
      matchEndsAt: null,
      teamAScore: 0,
      teamBScore: 0,
      winnerText: null,
      players: /* @__PURE__ */ new Map(),
      persistent: false
    };
    this.rooms.set(roomId, room);
    this.joinRoom(client, roomId);
  }
  joinRoom(client, roomIdRaw) {
    const roomId = String(roomIdRaw || "reactor-alpha");
    const room = this.rooms.get(roomId);
    if (!room) {
      this.sendFn(client.ws, "codm:error", { message: "Room not found." });
      return;
    }
    const prevRoomId = this.socketToRoom.get(client.socketId);
    if (prevRoomId && prevRoomId !== roomId) {
      this.leaveRoom(client.socketId);
    }
    if (!room.players.has(client.socketId) && room.players.size >= room.maxPlayers) {
      this.sendFn(client.ws, "codm:error", { message: "Room is full." });
      return;
    }
    if (!room.hostSocketId || !room.players.has(room.hostSocketId)) {
      room.hostSocketId = client.socketId;
      room.hostUsername = client.username;
    }
    let assignedTeam = "FFA";
    if (room.phase === "playing" && room.mode === "team") {
      let aCount = 0;
      let bCount = 0;
      for (const p of room.players.values()) {
        if (p.team === "A") aCount++;
        else if (p.team === "B") bCount++;
      }
      assignedTeam = aCount <= bCount ? "A" : "B";
    } else if (room.mode === "team") {
      assignedTeam = room.players.size % 2 === 0 ? "A" : "B";
    }
    const spawn = this.pickSpawn(assignedTeam, room.players.size);
    const existing = room.players.get(client.socketId);
    if (!existing) {
      room.players.set(client.socketId, {
        socketId: client.socketId,
        userId: client.userId,
        username: client.username,
        name: client.name,
        avatarUrl: client.avatarUrl,
        team: assignedTeam,
        vote: null,
        weaponId: "m4a1",
        x: spawn.x,
        y: spawn.y,
        z: spawn.z,
        yaw: spawn.yaw,
        pitch: 0,
        crouching: false,
        hp: 100,
        armor: 50,
        alive: true,
        respawnAt: 0,
        kills: 0,
        deaths: 0,
        headshots: 0,
        score: 0,
        streak: 0,
        lastFiredAt: 0,
        lastStimAt: 0,
        spawnIndex: room.players.size
      });
    }
    this.socketToRoom.set(client.socketId, room.id);
    const snap = this.toSnapshot(room);
    this.sendFn(client.ws, "codm:joined", snap);
    this.broadcastRoom(room, "codm:room_snapshot", snap, client.socketId);
  }
  leaveRoom(socketId) {
    const roomId = this.socketToRoom.get(socketId);
    if (!roomId) return;
    this.socketToRoom.delete(socketId);
    const room = this.rooms.get(roomId);
    if (!room) return;
    room.players.delete(socketId);
    if (room.players.size === 0) {
      if (room.voteTimer) clearTimeout(room.voteTimer);
      if (room.matchTimer) clearTimeout(room.matchTimer);
      room.voteTimer = void 0;
      room.matchTimer = void 0;
      if (room.persistent) {
        room.phase = "lobby";
        room.voteEndsAt = null;
        room.matchEndsAt = null;
        room.teamAScore = 0;
        room.teamBScore = 0;
        room.winnerText = null;
        room.hostSocketId = "";
        room.hostUsername = "ZayroOps";
      } else {
        this.rooms.delete(roomId);
      }
      return;
    }
    if (room.hostSocketId === socketId) {
      const nextHost = room.players.values().next().value;
      if (nextHost) {
        room.hostSocketId = nextHost.socketId;
        room.hostUsername = nextHost.username;
      }
    }
    this.broadcastRoom(room, "codm:room_snapshot", this.toSnapshot(room));
  }
  startVote(socketId) {
    const roomId = this.socketToRoom.get(socketId);
    if (!roomId) return;
    const room = this.rooms.get(roomId);
    if (!room) return;
    if (room.phase === "voting") return;
    if (room.voteTimer) clearTimeout(room.voteTimer);
    if (room.matchTimer) clearTimeout(room.matchTimer);
    room.phase = "voting";
    room.voteEndsAt = Date.now() + VOTE_DURATION_MS;
    room.matchEndsAt = null;
    room.winnerText = null;
    room.teamAScore = 0;
    room.teamBScore = 0;
    room.modeReason = "5-Second Vote Active! Vote Team (Even players required) or Solo FFA.";
    for (const p of room.players.values()) {
      p.vote = null;
    }
    this.broadcastRoom(room, "codm:room_snapshot", this.toSnapshot(room));
    room.voteTimer = setTimeout(() => {
      this.finalizeVoteAndStartMatch(room.id);
    }, VOTE_DURATION_MS + 60);
  }
  castVote(socketId, voteRaw) {
    const roomId = this.socketToRoom.get(socketId);
    if (!roomId) return;
    const room = this.rooms.get(roomId);
    if (!room || room.phase !== "voting" && room.phase !== "lobby") return;
    const player = room.players.get(socketId);
    if (!player) return;
    const vote = voteRaw === "solo" ? "solo" : "team";
    player.vote = vote;
    this.broadcastRoom(room, "codm:room_snapshot", this.toSnapshot(room));
  }
  finalizeVoteAndStartMatch(roomId) {
    const room = this.rooms.get(roomId);
    if (!room || room.phase !== "voting") return;
    const list = Array.from(room.players.values());
    const n = list.length;
    if (n === 0) {
      room.phase = "lobby";
      room.voteEndsAt = null;
      return;
    }
    let teamVotes = 0;
    let soloVotes = 0;
    for (const p of list) {
      if (p.vote === "team") teamVotes++;
      else if (p.vote === "solo") soloVotes++;
    }
    const isEvenPlayers = n >= 2 && n % 2 === 0;
    const votedTeamWins = teamVotes > soloVotes || teamVotes === soloVotes && isEvenPlayers;
    if (votedTeamWins && isEvenPlayers) {
      room.mode = "team";
      room.modeReason = `TEAM MODE (${n / 2}v${n / 2}) \u2022 North Fort (Team A) vs South Bunker (Team B)`;
      const shuffled = [...list].sort(() => Math.random() - 0.5);
      const half = n / 2;
      shuffled.forEach((p, idx) => {
        const team = idx < half ? "A" : "B";
        const teamIdx = idx < half ? idx : idx - half;
        const spawn = this.pickSpawn(team, teamIdx);
        p.team = team;
        p.spawnIndex = teamIdx;
        p.x = spawn.x;
        p.y = spawn.y;
        p.z = spawn.z;
        p.yaw = spawn.yaw;
        p.pitch = 0;
        p.crouching = false;
        p.hp = 100;
        p.armor = 50;
        p.alive = true;
        p.respawnAt = 0;
        p.kills = 0;
        p.deaths = 0;
        p.headshots = 0;
        p.score = 0;
        p.streak = 0;
      });
    } else {
      room.mode = "solo";
      if (votedTeamWins && !isEvenPlayers) {
        room.modeReason = n < 2 ? "Team vote needs at least 2 players \u2014 Auto-started Solo FFA!" : `Team won vote, but ${n} players is ODD \u2014 Auto-switched to Solo FFA (Team requires even players)!`;
      } else {
        room.modeReason = `SOLO FFA WON VOTE (${soloVotes} vs ${teamVotes}) \u2022 Free-For-All!`;
      }
      list.forEach((p, idx) => {
        const spawn = this.pickSpawn("FFA", idx);
        p.team = "FFA";
        p.spawnIndex = idx;
        p.x = spawn.x;
        p.y = spawn.y;
        p.z = spawn.z;
        p.yaw = spawn.yaw;
        p.pitch = 0;
        p.crouching = false;
        p.hp = 100;
        p.armor = 50;
        p.alive = true;
        p.respawnAt = 0;
        p.kills = 0;
        p.deaths = 0;
        p.headshots = 0;
        p.score = 0;
        p.streak = 0;
      });
    }
    room.phase = "playing";
    room.voteEndsAt = null;
    room.matchEndsAt = Date.now() + MATCH_DURATION_MS;
    room.teamAScore = 0;
    room.teamBScore = 0;
    room.winnerText = null;
    if (room.matchTimer) clearTimeout(room.matchTimer);
    room.matchTimer = setTimeout(() => {
      this.endMatch(room.id, "Time Expired");
    }, MATCH_DURATION_MS);
    const snap = this.toSnapshot(room);
    this.broadcastRoom(room, "codm:match_started", snap);
    this.broadcastRoom(room, "codm:room_snapshot", snap);
  }
  endMatch(roomId, reason) {
    const room = this.rooms.get(roomId);
    if (!room || room.phase !== "playing") return;
    if (room.matchTimer) clearTimeout(room.matchTimer);
    room.matchTimer = void 0;
    room.phase = "ended";
    if (room.mode === "team") {
      if (room.teamAScore > room.teamBScore) {
        room.winnerText = `TEAM A (NORTH FORT) VICTORY! (${room.teamAScore} - ${room.teamBScore}) \u2022 ${reason}`;
      } else if (room.teamBScore > room.teamAScore) {
        room.winnerText = `TEAM B (SOUTH BUNKER) VICTORY! (${room.teamBScore} - ${room.teamAScore}) \u2022 ${reason}`;
      } else {
        room.winnerText = `TACTICAL DRAW (${room.teamAScore} - ${room.teamBScore}) \u2022 ${reason}`;
      }
    } else {
      const sorted = Array.from(room.players.values()).sort((a, b) => b.kills - a.kills || b.score - a.score);
      const top = sorted[0];
      room.winnerText = top ? `SOLO MVP: @${top.username} (${top.kills} Kills \xB7 ${top.score} Score)` : `Match Complete \u2022 ${reason}`;
    }
    this.broadcastRoom(room, "codm:room_snapshot", this.toSnapshot(room));
  }
  updatePlayerState(socketId, payload) {
    const roomId = this.socketToRoom.get(socketId);
    if (!roomId) return;
    const room = this.rooms.get(roomId);
    if (!room) return;
    const player = room.players.get(socketId);
    if (!player) return;
    if (!player.alive && player.respawnAt > 0 && Date.now() >= player.respawnAt) {
      const spawn = this.pickSpawn(player.team, player.spawnIndex + Math.floor(Math.random() * 5));
      player.alive = true;
      player.hp = 100;
      player.armor = 50;
      player.respawnAt = 0;
      player.x = spawn.x;
      player.y = spawn.y;
      player.z = spawn.z;
      player.yaw = spawn.yaw;
      const ws = this.getSocketWs(socketId);
      if (ws) {
        this.sendFn(ws, "codm:respawned", { x: spawn.x, y: spawn.y, z: spawn.z, yaw: spawn.yaw });
      }
      this.broadcastRoom(room, "codm:room_snapshot", this.toSnapshot(room));
      return;
    }
    if (typeof payload.weaponId === "string" && payload.weaponId in CODM_WEAPONS) {
      player.weaponId = payload.weaponId;
    }
    if (!player.alive) return;
    const nx = Number(payload.x);
    const ny = Number(payload.y);
    const nz = Number(payload.z);
    if (Number.isFinite(nx) && Number.isFinite(ny) && Number.isFinite(nz)) {
      player.x = Math.max(CODM_MAP_BOUNDS.minX, Math.min(CODM_MAP_BOUNDS.maxX, nx));
      player.y = Math.max(-6, Math.min(12, ny));
      player.z = Math.max(CODM_MAP_BOUNDS.minZ, Math.min(CODM_MAP_BOUNDS.maxZ, nz));
    }
    if (Number.isFinite(Number(payload.yaw))) player.yaw = Number(payload.yaw);
    if (Number.isFinite(Number(payload.pitch))) player.pitch = Number(payload.pitch);
    if (typeof payload.crouching === "boolean") player.crouching = payload.crouching;
    this.broadcastRoom(
      room,
      "codm:pose",
      {
        socketId: player.socketId,
        x: player.x,
        y: player.y,
        z: player.z,
        yaw: player.yaw,
        pitch: player.pitch,
        crouching: player.crouching,
        weaponId: player.weaponId,
        team: player.team,
        hp: player.hp,
        armor: player.armor,
        alive: player.alive
      },
      socketId
    );
  }
  handleFire(socketId, payload) {
    const roomId = this.socketToRoom.get(socketId);
    if (!roomId) return;
    const room = this.rooms.get(roomId);
    if (!room || room.phase !== "playing") return;
    const shooter = room.players.get(socketId);
    if (!shooter || !shooter.alive) return;
    const weaponId = typeof payload.weaponId === "string" && payload.weaponId in CODM_WEAPONS ? payload.weaponId : shooter.weaponId;
    const spec = CODM_WEAPONS[weaponId];
    const now = Date.now();
    if (now - shooter.lastFiredAt < spec.fireRateMs * 0.72) return;
    shooter.lastFiredAt = now;
    const ox = Number(payload.ox);
    const oy = Number(payload.oy);
    const oz = Number(payload.oz);
    const dx = Number(payload.dx);
    const dy = Number(payload.dy);
    const dz = Number(payload.dz);
    if (!Number.isFinite(ox) || !Number.isFinite(oy) || !Number.isFinite(oz) || !Number.isFinite(dx) || !Number.isFinite(dy) || !Number.isFinite(dz)) {
      return;
    }
    const originDistSq = (ox - shooter.x) ** 2 + (oy - (shooter.y + 1.55)) ** 2 + (oz - shooter.z) ** 2;
    if (originDistSq > 12) return;
    const len = Math.hypot(dx, dy, dz) || 1;
    const dir = { x: dx / len, y: dy / len, z: dz / len };
    const origin = { x: ox, y: oy, z: oz };
    const wallDist = raycastMapGeometry(origin, dir, spec.range);
    let endPoint = {
      x: origin.x + dir.x * wallDist,
      y: origin.y + dir.y * wallDist,
      z: origin.z + dir.z * wallDist
    };
    this.broadcastRoom(room, "codm:tracer", {
      shooterId: shooter.socketId,
      team: shooter.team,
      weaponId,
      from: origin,
      to: endPoint,
      shooterPos: { x: shooter.x, z: shooter.z }
    });
    const rawHits = Array.isArray(payload.hits) ? payload.hits.slice(0, spec.pellets) : [];
    const hitClaims = [];
    if (rawHits.length > 0) {
      for (const h of rawHits) {
        if (h && typeof h === "object") {
          const rec = h;
          if (typeof rec.targetSocketId === "string") {
            hitClaims.push({
              targetSocketId: rec.targetSocketId,
              headshot: Boolean(rec.headshot)
            });
          }
        }
      }
    } else {
      let bestT = wallDist;
      let hitTarget = null;
      let isHead = false;
      for (const target of room.players.values()) {
        if (target.socketId === shooter.socketId || !target.alive) continue;
        if (room.mode === "team" && target.team === shooter.team) continue;
        const targetHeight = target.crouching ? 1.25 : 1.8;
        const headY = target.y + targetHeight - 0.25;
        const bodyCenter = { x: target.x, y: target.y + targetHeight * 0.5, z: target.z };
        const vx = bodyCenter.x - origin.x;
        const vy = bodyCenter.y - origin.y;
        const vz = bodyCenter.z - origin.z;
        const proj = vx * dir.x + vy * dir.y + vz * dir.z;
        if (proj < 0.3 || proj > bestT) continue;
        const px = origin.x + dir.x * proj;
        const py = origin.y + dir.y * proj;
        const pz = origin.z + dir.z * proj;
        const horizDist = Math.hypot(px - target.x, pz - target.z);
        if (horizDist <= 0.52 && py >= target.y - 0.1 && py <= target.y + targetHeight + 0.2) {
          bestT = proj;
          hitTarget = target.socketId;
          isHead = Math.abs(py - headY) <= 0.26;
        }
      }
      if (hitTarget) {
        hitClaims.push({ targetSocketId: hitTarget, headshot: isHead });
      }
    }
    let snapshotChanged = false;
    let totalDamageDealt = 0;
    for (const claim of hitClaims) {
      const target = room.players.get(claim.targetSocketId);
      if (!target || !target.alive || target.socketId === shooter.socketId) continue;
      if (room.mode === "team" && target.team === shooter.team) continue;
      const toTargetX = target.x - origin.x;
      const toTargetY = target.y + 1 - origin.y;
      const toTargetZ = target.z - origin.z;
      const targetDist = Math.hypot(toTargetX, toTargetY, toTargetZ);
      if (targetDist > spec.range + 1.5) continue;
      const losDir = {
        x: toTargetX / Math.max(1e-3, targetDist),
        y: toTargetY / Math.max(1e-3, targetDist),
        z: toTargetZ / Math.max(1e-3, targetDist)
      };
      const occludeDist = raycastMapGeometry(origin, losDir, targetDist);
      if (occludeDist + 0.35 < targetDist) continue;
      const baseDmg = claim.headshot ? spec.damageHead : spec.damageBody;
      let remainingDmg = baseDmg;
      if (target.armor > 0) {
        const absorb = Math.min(target.armor, Math.round(baseDmg * 0.4));
        target.armor -= absorb;
        remainingDmg -= Math.round(absorb * 0.75);
      }
      target.hp = Math.max(0, target.hp - remainingDmg);
      totalDamageDealt += remainingDmg;
      snapshotChanged = true;
      const targetWs = this.getSocketWs(target.socketId);
      if (targetWs) {
        this.sendFn(targetWs, "codm:damaged", {
          attackerPos: { x: shooter.x, z: shooter.z },
          hp: target.hp,
          armor: target.armor,
          damage: remainingDmg
        });
      }
      const killed = target.hp <= 0;
      const shooterWs = this.getSocketWs(shooter.socketId);
      if (shooterWs) {
        this.sendFn(shooterWs, "codm:hit_confirm", {
          headshot: claim.headshot,
          killed,
          damage: remainingDmg,
          victimUsername: target.username
        });
      }
      if (killed) {
        target.alive = false;
        target.deaths += 1;
        target.streak = 0;
        target.respawnAt = now + RESPAWN_DELAY_MS;
        shooter.kills += 1;
        shooter.streak += 1;
        if (claim.headshot) shooter.headshots += 1;
        shooter.score += 100 + (claim.headshot ? 50 : 0) + (shooter.streak >= 3 ? 50 : 0);
        if (room.mode === "team") {
          if (shooter.team === "A") room.teamAScore += 1;
          else if (shooter.team === "B") room.teamBScore += 1;
        }
        const killItem = {
          id: crypto.randomUUID(),
          killerName: shooter.username,
          killerTeam: shooter.team,
          victimName: target.username,
          victimTeam: target.team,
          weaponId,
          headshot: claim.headshot,
          timestamp: now
        };
        this.broadcastRoom(room, "codm:killfeed", killItem);
        const targetId = target.socketId;
        setTimeout(() => {
          const curRoom = this.rooms.get(room.id);
          const curTarget = curRoom?.players.get(targetId);
          if (!curRoom || !curTarget || curRoom.phase !== "playing") return;
          if (!curTarget.alive) {
            const sp = this.pickSpawn(
              curTarget.team,
              curTarget.spawnIndex + Math.floor(Math.random() * 5)
            );
            curTarget.alive = true;
            curTarget.hp = 100;
            curTarget.armor = 50;
            curTarget.respawnAt = 0;
            curTarget.x = sp.x;
            curTarget.y = sp.y;
            curTarget.z = sp.z;
            curTarget.yaw = sp.yaw;
            const tws = this.getSocketWs(targetId);
            if (tws) {
              this.sendFn(tws, "codm:respawned", {
                x: sp.x,
                y: sp.y,
                z: sp.z,
                yaw: sp.yaw
              });
            }
            this.broadcastRoom(curRoom, "codm:room_snapshot", this.toSnapshot(curRoom));
          }
        }, RESPAWN_DELAY_MS + 50);
        if (room.mode === "team") {
          if (room.teamAScore >= room.scoreLimit || room.teamBScore >= room.scoreLimit) {
            this.endMatch(room.id, `Score Limit (${room.scoreLimit}) Reached`);
            return;
          }
        } else if (shooter.kills >= room.scoreLimit) {
          this.endMatch(room.id, `Kill Limit (${room.scoreLimit}) Reached`);
          return;
        }
      }
    }
    if (snapshotChanged || totalDamageDealt > 0) {
      this.broadcastRoom(room, "codm:room_snapshot", this.toSnapshot(room));
    }
  }
  useStim(socketId) {
    const roomId = this.socketToRoom.get(socketId);
    if (!roomId) return;
    const room = this.rooms.get(roomId);
    if (!room || room.phase !== "playing") return;
    const player = room.players.get(socketId);
    if (!player || !player.alive) return;
    const now = Date.now();
    if (now - player.lastStimAt < 16e3) return;
    player.lastStimAt = now;
    player.hp = Math.min(100, player.hp + 45);
    player.armor = Math.min(50, player.armor + 15);
    this.broadcastRoom(room, "codm:room_snapshot", this.toSnapshot(room));
  }
};

// server/windowsPackage.ts
import fs from "fs";
import path from "path";
import JSZip from "jszip";
var ALREADY_COMPRESSED_EXT = /* @__PURE__ */ new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".gif",
  ".mp4",
  ".webm",
  ".mp3",
  ".zip",
  ".woff",
  ".woff2"
]);
var SKIP_DIST_FILES = /* @__PURE__ */ new Set(["sw.js"]);
function isSafeOrigin(raw) {
  try {
    const parsed = new URL(raw);
    if ((parsed.protocol === "https:" || parsed.protocol === "http:") && /^https?:\/\/[a-zA-Z0-9.-]+(?::\d{1,5})?$/.test(parsed.origin)) {
      return parsed.origin;
    }
  } catch {
  }
  return "";
}
function collectFiles(rootDir, currentDir, out = []) {
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });
  for (const entry of entries) {
    const abs = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(rootDir, abs, out);
    } else if (entry.isFile()) {
      const rel = path.relative(rootDir, abs).replace(/\\/g, "/");
      if (SKIP_DIST_FILES.has(rel) || /^workbox-[^/]+\.js$/i.test(rel)) {
        continue;
      }
      out.push(abs);
    }
  }
  return out;
}
function buildPowerShellServerScript() {
  return [
    "param([int]$PreferredPort = 4173)",
    '$ErrorActionPreference = "SilentlyContinue"',
    "$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path",
    '$appDir = Join-Path $scriptDir "app"',
    "$appRootFull = [System.IO.Path]::GetFullPath($appDir)",
    'if (-not (Test-Path (Join-Path $appRootFull "index.html"))) {',
    "  Add-Type -AssemblyName PresentationFramework",
    '  [System.Windows.MessageBox]::Show("The app folder is missing index.html. Please re-extract the entire ZIP file first.", "Zayro Studio") | Out-Null',
    "  exit 1",
    "}",
    "",
    "function Open-AppWindow([string]$Url) {",
    "  $candidates = @(",
    '    "$env:ProgramFiles\\Google\\Chrome\\Application\\chrome.exe",',
    '    "${env:ProgramFiles(x86)}\\Google\\Chrome\\Application\\chrome.exe",',
    '    "$env:LocalAppData\\Google\\Chrome\\Application\\chrome.exe",',
    '    "${env:ProgramFiles(x86)}\\Microsoft\\Edge\\Application\\msedge.exe",',
    '    "$env:ProgramFiles\\Microsoft\\Edge\\Application\\msedge.exe"',
    "  )",
    "  foreach ($exe in $candidates) {",
    "    if ($exe -and (Test-Path $exe)) {",
    '      Start-Process -FilePath $exe -ArgumentList "--app=$Url","--window-size=1280,760" | Out-Null',
    "      return",
    "    }",
    "  }",
    "  Start-Process $Url | Out-Null",
    "}",
    "",
    "# Reuse already-running local server if present",
    "try {",
    '  $ping = Invoke-WebRequest -Uri "http://127.0.0.1:$PreferredPort/api/desktop-ping" -TimeoutSec 1 -UseBasicParsing',
    "  if ($ping.StatusCode -eq 200) {",
    '    Open-AppWindow "http://127.0.0.1:$PreferredPort/"',
    "    exit 0",
    "  }",
    "} catch {}",
    "",
    "# Bind first available localhost port",
    "$listener = $null",
    "$port = $PreferredPort",
    "for ($p = $PreferredPort; $p -lt ($PreferredPort + 30); $p++) {",
    "  try {",
    "    $l = New-Object System.Net.HttpListener",
    '    $l.Prefixes.Add("http://127.0.0.1:$p/")',
    "    $l.Start()",
    "    $listener = $l",
    "    $port = $p",
    "    break",
    "  } catch {}",
    "}",
    "if (-not $listener) {",
    "  Add-Type -AssemblyName PresentationFramework",
    '  [System.Windows.MessageBox]::Show("Could not start local offline server on ports 4173-4202.", "Zayro Studio") | Out-Null',
    "  exit 1",
    "}",
    "",
    "$mime = @{",
    '  ".html" = "text/html; charset=utf-8"',
    '  ".js" = "application/javascript; charset=utf-8"',
    '  ".mjs" = "application/javascript; charset=utf-8"',
    '  ".css" = "text/css; charset=utf-8"',
    '  ".json" = "application/json; charset=utf-8"',
    '  ".webmanifest" = "application/manifest+json; charset=utf-8"',
    '  ".svg" = "image/svg+xml"',
    '  ".png" = "image/png"',
    '  ".jpg" = "image/jpeg"',
    '  ".jpeg" = "image/jpeg"',
    '  ".webp" = "image/webp"',
    '  ".gif" = "image/gif"',
    '  ".ico" = "image/x-icon"',
    '  ".woff" = "font/woff"',
    '  ".woff2" = "font/woff2"',
    '  ".ttf" = "font/ttf"',
    '  ".glb" = "model/gltf-binary"',
    '  ".gltf" = "model/gltf+json"',
    '  ".wasm" = "application/wasm"',
    '  ".mp3" = "audio/mpeg"',
    '  ".wav" = "audio/wav"',
    '  ".mp4" = "video/mp4"',
    '  ".webm" = "video/webm"',
    '  ".txt" = "text/plain; charset=utf-8"',
    "}",
    "",
    '$baseUrl = "http://127.0.0.1:$port/"',
    "Open-AppWindow $baseUrl",
    "",
    "try {",
    "  while ($listener.IsListening) {",
    "    $ctx = $listener.GetContext()",
    "    $req = $ctx.Request",
    "    $res = $ctx.Response",
    "    $path = [System.Uri]::UnescapeDataString($req.Url.AbsolutePath)",
    "",
    '    if ($path -eq "/api/desktop-ping") {',
    '      $body = [System.Text.Encoding]::UTF8.GetBytes("{`"ok`":true,`"desktop`":true}")',
    "      $res.StatusCode = 200",
    '      $res.ContentType = "application/json"',
    "      $res.ContentLength64 = $body.Length",
    "      $res.OutputStream.Write($body, 0, $body.Length)",
    "      $res.OutputStream.Close()",
    "      continue",
    "    }",
    "",
    '    if ($path -eq "/api/desktop-stop") {',
    '      $body = [System.Text.Encoding]::UTF8.GetBytes("{`"ok`":true}")',
    "      $res.StatusCode = 200",
    '      $res.ContentType = "application/json"',
    "      $res.ContentLength64 = $body.Length",
    "      $res.OutputStream.Write($body, 0, $body.Length)",
    "      $res.OutputStream.Close()",
    "      break",
    "    }",
    "",
    '    $rel = $path.TrimStart("/").Replace("/", "\\")',
    '    if ([string]::IsNullOrWhiteSpace($rel)) { $rel = "index.html" }',
    "    $candidate = [System.IO.Path]::GetFullPath((Join-Path $appRootFull $rel))",
    "",
    '    $appRootPrefix = $appRootFull.TrimEnd("\\") + "\\"',
    "    if (-not $candidate.Equals($appRootFull, [System.StringComparison]::OrdinalIgnoreCase) -and -not $candidate.StartsWith($appRootPrefix, [System.StringComparison]::OrdinalIgnoreCase)) {",
    "      $res.StatusCode = 403",
    "      $res.OutputStream.Close()",
    "      continue",
    "    }",
    "",
    "    if (-not (Test-Path $candidate -PathType Leaf)) {",
    '      if ($path.StartsWith("/api/") -or $path.StartsWith("/assets/")) {',
    "        $res.StatusCode = 404",
    "        $res.OutputStream.Close()",
    "        continue",
    "      }",
    '      $candidate = Join-Path $appRootFull "index.html"',
    "    }",
    "",
    "    $ext = [System.IO.Path]::GetExtension($candidate).ToLowerInvariant()",
    '    $ct = if ($mime.ContainsKey($ext)) { $mime[$ext] } else { "application/octet-stream" }',
    "    $bytes = [System.IO.File]::ReadAllBytes($candidate)",
    "    $res.StatusCode = 200",
    "    $res.ContentType = $ct",
    '    $res.AddHeader("Cache-Control", "no-store")',
    "    $res.ContentLength64 = $bytes.Length",
    '    if ($req.HttpMethod -ne "HEAD") {',
    "      $res.OutputStream.Write($bytes, 0, $bytes.Length)",
    "    }",
    "    $res.OutputStream.Close()",
    "  }",
    "} finally {",
    "  $listener.Stop()",
    "  $listener.Close()",
    "}",
    ""
  ].join("\r\n");
}
function buildHtmlLauncherNotice(onlineOrigin) {
  const safeHref = onlineOrigin || "#";
  const onlineBtn = onlineOrigin ? `<a class="btn green" href="${safeHref}" target="_blank" rel="noopener">Open Online Studio</a>` : "";
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1.0" />
<title>Zayro Studio \u2014 Run Launch_Zayro_Studio.bat</title>
<style>
  * { box-sizing: border-box; font-family: system-ui, -apple-system, Segoe UI, sans-serif; }
  body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; background: #050a10; color: #f1f5f9; padding: 24px; }
  .card { max-width: 560px; width: 100%; background: #0b131c; border: 1px solid rgba(16,185,129,0.4); border-radius: 18px; padding: 28px; box-shadow: 0 24px 64px rgba(0,0,0,0.7); }
  h1 { margin: 0 0 10px; font-size: 22px; color: #fff; }
  p { margin: 0 0 14px; font-size: 14px; color: #cbd5e1; line-height: 1.6; }
  .step { background: #070d14; border: 1px solid rgba(0,229,255,0.35); border-radius: 12px; padding: 14px 16px; margin: 16px 0; font-size: 14px; color: #e2e8f0; }
  code { background: #12202e; color: #00e5ff; padding: 2px 7px; border-radius: 6px; font-weight: 700; }
  .actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 18px; }
  .btn { display: inline-block; text-decoration: none; font-size: 13px; font-weight: 700; padding: 10px 16px; border-radius: 10px; background: #00e5ff; color: #06131a; }
  .btn.green { background: #10b981; color: #052e16; }
</style>
</head>
<body>
  <div class="card">
    <h1>Full Zayro Studio App Is Inside This Folder!</h1>
    <p>Do <strong>not</strong> open <code>Zayro_Studio.html</code> directly \u2014 Chrome blocks 3D engines &amp; ES modules on <code>file://</code> URLs.</p>
    <div class="step">
      To launch the <strong>exact same full Zayro Studio app</strong> offline (all 4 hubs, BloxdCut 3D, 2D-to-3D GLB, Skin Converter, Auto Texture Gen, all 17 HD Games Hub games &amp; Tutorials):<br /><br />
      Double-click <code>Launch_Zayro_Studio.bat</code>
    </div>
    <p style="font-size:12px;color:#94a3b8;">Tip: Make sure you <strong>Extract All</strong> from the ZIP first \u2014 do not run directly from inside the ZIP viewer.</p>
    <div class="actions">
      ${onlineBtn}
    </div>
  </div>
</body>
</html>`;
}
function buildElectronMainJs(onlineOrigin) {
  return [
    "const { app, BrowserWindow, shell } = require('electron');",
    "const http = require('http');",
    "const path = require('path');",
    "const fs = require('fs');",
    "",
    `const ONLINE_URL = ${JSON.stringify(onlineOrigin)};`,
    "let localServer = null;",
    "",
    "const MIME = {",
    '  ".html": "text/html; charset=utf-8",',
    '  ".js": "application/javascript; charset=utf-8",',
    '  ".mjs": "application/javascript; charset=utf-8",',
    '  ".css": "text/css; charset=utf-8",',
    '  ".json": "application/json; charset=utf-8",',
    '  ".webmanifest": "application/manifest+json; charset=utf-8",',
    '  ".svg": "image/svg+xml",',
    '  ".png": "image/png",',
    '  ".jpg": "image/jpeg",',
    '  ".jpeg": "image/jpeg",',
    '  ".webp": "image/webp",',
    '  ".gif": "image/gif",',
    '  ".ico": "image/x-icon",',
    '  ".woff": "font/woff",',
    '  ".woff2": "font/woff2",',
    '  ".ttf": "font/ttf",',
    '  ".glb": "model/gltf-binary",',
    '  ".gltf": "model/gltf+json",',
    '  ".wasm": "application/wasm",',
    '  ".mp3": "audio/mpeg",',
    '  ".wav": "audio/wav",',
    '  ".mp4": "video/mp4",',
    '  ".webm": "video/webm",',
    '  ".txt": "text/plain; charset=utf-8",',
    "};",
    "",
    "function startLocalAppServer(appDir) {",
    "  const rootFull = path.resolve(appDir);",
    "  return new Promise((resolve) => {",
    "    const srv = http.createServer((req, res) => {",
    '      const rawPath = decodeURIComponent((req.url || "/").split("?")[0]);',
    '      if (rawPath === "/api/desktop-ping") {',
    '        res.writeHead(200, { "Content-Type": "application/json" });',
    "        return res.end(JSON.stringify({ ok: true, desktop: true }));",
    "      }",
    '      const rel = rawPath.replace(/^\\/+/, "") || "index.html";',
    "      let target = path.resolve(rootFull, rel);",
    "      const rootPrefix = rootFull.endsWith(path.sep) ? rootFull : rootFull + path.sep;",
    "      if (target !== rootFull && !target.startsWith(rootPrefix)) {",
    "        res.writeHead(403);",
    "        return res.end();",
    "      }",
    "      if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {",
    '        if (rawPath.startsWith("/api/") || rawPath.startsWith("/assets/")) {',
    "          res.writeHead(404);",
    "          return res.end();",
    "        }",
    '        target = path.join(rootFull, "index.html");',
    "      }",
    "      const ext = path.extname(target).toLowerCase();",
    "      res.writeHead(200, {",
    '        "Content-Type": MIME[ext] || "application/octet-stream",',
    '        "Cache-Control": "no-store",',
    "      });",
    "      fs.createReadStream(target).pipe(res);",
    "    });",
    '    srv.listen(0, "127.0.0.1", () => {',
    "      localServer = srv;",
    "      const addr = srv.address();",
    "      resolve(`http://127.0.0.1:${addr.port}/`);",
    "    });",
    "  });",
    "}",
    "",
    "async function createWindow() {",
    '  const packagedApp = path.join(__dirname, "app");',
    '  const siblingApp = path.resolve(__dirname, "..", "app");',
    '  const appDir = fs.existsSync(path.join(packagedApp, "index.html")) ? packagedApp : siblingApp;',
    "  const localUrl = await startLocalAppServer(appDir);",
    "",
    "  const win = new BrowserWindow({",
    "    width: 1280,",
    "    height: 760,",
    '    backgroundColor: "#050a10",',
    "    autoHideMenuBar: true,",
    "    webPreferences: {",
    "      contextIsolation: true,",
    "      nodeIntegration: false,",
    "    },",
    "  });",
    "",
    "  win.loadURL(localUrl);",
    "",
    "  win.webContents.setWindowOpenHandler(({ url }) => {",
    '    if (url.startsWith("http") && !url.startsWith("http://127.0.0.1")) {',
    "      shell.openExternal(url);",
    '      return { action: "deny" };',
    "    }",
    '    return { action: "allow" };',
    "  });",
    "}",
    "",
    "app.whenReady().then(createWindow);",
    'app.on("window-all-closed", () => {',
    "  if (localServer) { try { localServer.close(); } catch {} }",
    '  if (process.platform !== "darwin") app.quit();',
    "});",
    "",
    "module.exports = { ONLINE_URL };",
    ""
  ].join("\r\n");
}
async function buildFullWindowsAppZip(distDir, rawOrigin) {
  if (!fs.existsSync(path.join(distDir, "index.html"))) {
    throw new Error("Production build (dist/index.html) not found. Please build the app first.");
  }
  const onlineOrigin = isSafeOrigin(rawOrigin);
  const zip = new JSZip();
  const appFolder = zip.folder("app");
  if (!appFolder) {
    throw new Error("Failed to create app folder in ZIP archive.");
  }
  const distFiles = collectFiles(distDir, distDir);
  for (const absPath of distFiles) {
    const relPath = path.relative(distDir, absPath).replace(/\\/g, "/");
    const ext = path.extname(absPath).toLowerCase();
    let content = fs.readFileSync(absPath);
    if (relPath === "index.html") {
      const html = content.toString("utf8");
      const configScript = `<script>window.__ZAYRO_DESKTOP_LOCAL__=true;window.__ZAYRO_ONLINE_ORIGIN__=${JSON.stringify(onlineOrigin)};</script>`;
      const patched = html.includes("</head>") ? html.replace("</head>", `  ${configScript}
  </head>`) : `${configScript}
${html}`;
      content = Buffer.from(patched, "utf8");
    }
    appFolder.file(relPath, content, {
      compression: ALREADY_COMPRESSED_EXT.has(ext) ? "STORE" : "DEFLATE",
      compressionOptions: ALREADY_COMPRESSED_EXT.has(ext) ? void 0 : { level: 6 }
    });
  }
  zip.file("server.ps1", buildPowerShellServerScript(), { compression: "DEFLATE" });
  zip.file(
    "Launch_Zayro_Studio.bat",
    [
      "@echo off",
      "title Zayro Studio",
      'powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0server.ps1"',
      ""
    ].join("\r\n"),
    { compression: "DEFLATE" }
  );
  zip.file(
    "Stop_Local_Server.bat",
    [
      "@echo off",
      'powershell.exe -NoProfile -Command "try { Invoke-WebRequest -Uri http://127.0.0.1:4173/api/desktop-stop -TimeoutSec 2 -UseBasicParsing | Out-Null; Write-Host Zayro Studio local server stopped. } catch { Write-Host No server running on port 4173. }"',
      "timeout /t 2 >nul",
      ""
    ].join("\r\n"),
    { compression: "DEFLATE" }
  );
  if (onlineOrigin) {
    zip.file(
      "Launch_Online_Mode.bat",
      [
        "@echo off",
        `set "URL=${onlineOrigin}"`,
        'if exist "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" (start "" "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" --app="%URL%" --window-size=1280,760 & exit /b 0)',
        'if exist "%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe" (start "" "%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe" --app="%URL%" --window-size=1280,760 & exit /b 0)',
        'if exist "%LocalAppData%\\Google\\Chrome\\Application\\chrome.exe" (start "" "%LocalAppData%\\Google\\Chrome\\Application\\chrome.exe" --app="%URL%" --window-size=1280,760 & exit /b 0)',
        'if exist "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" (start "" "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" --app="%URL%" --window-size=1280,760 & exit /b 0)',
        'if exist "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" (start "" "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" --app="%URL%" --window-size=1280,760 & exit /b 0)',
        'start "" "%URL%"',
        ""
      ].join("\r\n"),
      { compression: "DEFLATE" }
    );
  }
  zip.file("Zayro_Studio.html", buildHtmlLauncherNotice(onlineOrigin), { compression: "DEFLATE" });
  zip.file(
    "README_HOW_TO_RUN.txt",
    [
      "================================================================",
      "  ZAYRO STUDIO \u2014 FULL IDENTICAL WINDOWS DESKTOP APP PACKAGE",
      "================================================================",
      "",
      "This package contains the EXACT FULL compiled Zayro Studio app",
      'inside the "app" folder \u2014 identical UI, 3D studios, Blockbench',
      "2D-to-3D GLB, Skin Converter, Auto Texture Gen, all 17 HD games,",
      "Tutorials, and 16:9 PC / 9:16 mobile responsive layout.",
      "",
      "HOW TO RUN (100% OFFLINE \u2014 NO INSTALL / NO NODE.JS NEEDED):",
      '  1) Right-click this ZIP file -> "Extract All..."',
      "  2) Open the extracted folder.",
      '  3) Double-click "Launch_Zayro_Studio.bat".',
      "     It launches the exact full Zayro Studio app in a borderless",
      "     desktop app window immediately, with zero internet required!",
      "",
      "SWITCHING TO ONLINE MODE:",
      '  - Click "Online Mode" inside the app, OR double-click',
      '    "Launch_Online_Mode.bat" when connected to the internet.',
      "",
      "OPTIONAL: COMPILE A SINGLE WINDOWS .EXE (REQUIRES NODE.JS):",
      '  - Open "electron-desktop-exe" folder and double-click',
      '    "BUILD_WINDOWS_EXE.bat". It bundles the full identical "app"',
      "    folder right inside Zayro Studio.exe!",
      ""
    ].join("\r\n"),
    { compression: "DEFLATE" }
  );
  const electronFolder = zip.folder("electron-desktop-exe");
  if (electronFolder) {
    electronFolder.file(
      "package.json",
      JSON.stringify(
        {
          name: "zayro-studio-desktop",
          version: "2.0.0",
          description: "Zayro Studio Full Desktop App (100% Identical Offline + Online)",
          main: "main.js",
          scripts: {
            start: "electron .",
            "build-exe": "electron-builder --win nsis portable"
          },
          build: {
            appId: "com.zayrostudio.desktop",
            productName: "Zayro Studio",
            files: ["main.js", "package.json", "app/**/*"],
            win: {
              target: ["portable", "nsis"]
            }
          },
          devDependencies: {
            electron: "^34.0.0",
            "electron-builder": "^25.1.8"
          }
        },
        null,
        2
      ),
      { compression: "DEFLATE" }
    );
    electronFolder.file("main.js", buildElectronMainJs(onlineOrigin), { compression: "DEFLATE" });
    electronFolder.file(
      "BUILD_WINDOWS_EXE.bat",
      [
        "@echo off",
        "title Zayro Studio Full .EXE Builder",
        "where node >nul 2>nul",
        "if errorlevel 1 (",
        "  echo [ERROR] Node.js is not installed. Download LTS from https://nodejs.org/",
        "  echo TIP: You can run the full app right now with Launch_Zayro_Studio.bat (no Node.js needed)!",
        "  pause",
        "  exit /b 1",
        ")",
        "echo Copying full app bundle into Electron build...",
        "if exist app rmdir /s /q app",
        'xcopy /E /I /Y "..\\app" "app" >nul',
        "echo Installing Electron and compiling Zayro Studio.exe ...",
        "call npm install",
        "call npm run build-exe",
        "echo.",
        'echo Done! Check the "dist" folder for your Zayro Studio .exe!',
        "pause",
        ""
      ].join("\r\n"),
      { compression: "DEFLATE" }
    );
  }
  return zip.generateAsync({ type: "nodebuffer" });
}

// server/vercelPackage.ts
import fs2 from "fs";
import path2 from "path";
import JSZip2 from "jszip";
var ALREADY_COMPRESSED_EXT2 = /* @__PURE__ */ new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".gif",
  ".mp4",
  ".webm",
  ".mp3",
  ".zip",
  ".woff",
  ".woff2"
]);
var DEFAULT_MANIFEST_JSON = JSON.stringify(
  {
    id: "/",
    name: "Zayro Studio \u2014 3D Animator & Bloxd Hub",
    short_name: "Zayro Studio",
    description: "Offline-ready BloxdCut 3D Animator, 2D-to-3D GLB Converter, Skin Converter, Texture Maker, Games, and Online Community Hub.",
    theme_color: "#080e12",
    background_color: "#050a10",
    display: "standalone",
    start_url: "/",
    scope: "/",
    lang: "en",
    icons: [
      {
        src: "/pwa-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any"
      },
      {
        src: "/pwa-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any"
      },
      {
        src: "/pwa-maskable-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable"
      }
    ]
  },
  null,
  2
);
var VERCEL_SOURCE_CONFIG_JSON = JSON.stringify(
  {
    $schema: "https://openapi.vercel.sh/vercel.json",
    framework: "vite",
    installCommand: "npm install --legacy-peer-deps",
    buildCommand: "npx vite build",
    outputDirectory: "dist",
    headers: [
      {
        source: "/manifest.json",
        headers: [
          { key: "Content-Type", value: "application/manifest+json; charset=utf-8" },
          { key: "Cache-Control", value: "public, max-age=3600" }
        ]
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }
        ]
      },
      {
        source: "/assets/(.*)",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" }
        ]
      }
    ],
    rewrites: [
      {
        source: "/((?!api/|assets/|src/assets/|manifest\\.json|sw\\.js|workbox-|icon\\.svg|apple-touch-icon\\.png|pwa-|favicon\\.ico).*)",
        destination: "/index.html"
      }
    ]
  },
  null,
  2
);
var VERCEL_STATIC_CONFIG_JSON = JSON.stringify(
  {
    $schema: "https://openapi.vercel.sh/vercel.json",
    headers: [
      {
        source: "/manifest.json",
        headers: [
          { key: "Content-Type", value: "application/manifest+json; charset=utf-8" },
          { key: "Cache-Control", value: "public, max-age=3600" }
        ]
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }
        ]
      },
      {
        source: "/assets/(.*)",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" }
        ]
      }
    ],
    rewrites: [
      {
        source: "/((?!api/|assets/|src/assets/|manifest\\.json|sw\\.js|workbox-|icon\\.svg|apple-touch-icon\\.png|pwa-|favicon\\.ico).*)",
        destination: "/index.html"
      }
    ]
  },
  null,
  2
);
var VERCEL_IGNORE_CONTENT = [
  "node_modules",
  "dist-server",
  "dev-dist",
  ".data",
  "data",
  ".git",
  ".aistudio",
  "public/assets/aistudio",
  "Dockerfile",
  ".dockerignore",
  ".env",
  ".env.local",
  ".env.*.local",
  "*.log",
  ""
].join("\n");
var VERCEL_GUIDE_BANGLA = [
  "================================================================",
  "  Zayro Studio \u2014 Vercel \u09B9\u09CB\u09B8\u09CD\u099F\u09BF\u0982 \u0997\u09BE\u0987\u09A1",
  "================================================================",
  "",
  "\u098F\u0987 \u09AA\u09CD\u09AF\u09BE\u0995\u09C7\u099C\u09C7 \u0986\u09AA\u09A8\u09BE\u09B0 \u09AC\u09B0\u09CD\u09A4\u09AE\u09BE\u09A8 UI \u09A1\u09BF\u099C\u09BE\u0987\u09A8, \u09B0\u0999, \u09B2\u09C7\u0986\u0989\u099F, \u09AB\u09A8\u09CD\u099F \u098F\u09AC\u0982 \u09B8\u09AC \u09AB\u09BF\u099A\u09BE\u09B0",
  "\u09E7\u09E6\u09E6% \u0985\u09AA\u09B0\u09BF\u09AC\u09B0\u09CD\u09A4\u09BF\u09A4 \u09B0\u09C7\u0996\u09C7 Vercel-\u098F \u09A1\u09BF\u09AA\u09CD\u09B2\u09AF\u09BC \u0995\u09B0\u09BE\u09B0 \u099C\u09A8\u09CD\u09AF \u09AA\u09CD\u09B0\u09B8\u09CD\u09A4\u09C1\u09A4 \u0995\u09B0\u09BE \u09B9\u09AF\u09BC\u09C7\u099B\u09C7:",
  "  - index.html",
  "  - vercel.json",
  "  - manifest.json",
  "",
  "\u0995\u09BF\u09AD\u09BE\u09AC\u09C7 Vercel-\u098F \u09A1\u09BF\u09AA\u09CD\u09B2\u09AF\u09BC \u0995\u09B0\u09AC\u09C7\u09A8:",
  "  \u09E7) \u098F\u0987 ZIP \u09AB\u09BE\u0987\u09B2\u099F\u09BF Extract \u0995\u09B0\u09C1\u09A8\u0964",
  "  \u09E8) \u09AB\u09CB\u09B2\u09CD\u09A1\u09BE\u09B0\u099F\u09BF GitHub \u09B0\u09BF\u09AA\u09CB\u099C\u09BF\u099F\u09B0\u09BF\u09A4\u09C7 \u0986\u09AA\u09B2\u09CB\u09A1 \u0995\u09B0\u09C1\u09A8, \u0985\u09A5\u09AC\u09BE Vercel CLI \u09A6\u09BF\u09AF\u09BC\u09C7",
  "     \u099F\u09BE\u09B0\u09CD\u09AE\u09BF\u09A8\u09BE\u09B2\u09C7 \u099A\u09BE\u09B2\u09BE\u09A8: npx vercel --prod",
  "  \u09E9) vercel.json \u09B8\u09CD\u09AC\u09AF\u09BC\u0982\u0995\u09CD\u09B0\u09BF\u09AF\u09BC\u09AD\u09BE\u09AC\u09C7 \u09B8\u09A0\u09BF\u0995 \u09AC\u09BF\u09B2\u09CD\u09A1 \u09B8\u09C7\u099F\u09BF\u0982\u09B8 \u0993 SPA \u09B0\u09BE\u0989\u099F\u09BF\u0982 \u09B8\u09C7\u099F \u0995\u09B0\u09C7 \u09A8\u09C7\u09AC\u09C7\u0964",
  "",
  "\u09A8\u09CB\u099F:",
  "  - Vercel-\u098F \u09B8\u09CD\u099F\u09CD\u09AF\u09BE\u099F\u09BF\u0995 \u09AB\u09CD\u09B0\u09A8\u09CD\u099F\u098F\u09A8\u09CD\u09A1\u09C7\u09B0 \u09B8\u09AC \u0985\u09AB\u09B2\u09BE\u0987\u09A8 \u099F\u09C1\u09B2, \u09E9\u09A1\u09BF \u09B8\u09CD\u099F\u09C1\u09A1\u09BF\u0993, \u0995\u09A8\u09AD\u09BE\u09B0\u09CD\u099F\u09BE\u09B0,",
  "    \u09E7\u09ED\u099F\u09BF \u0997\u09C7\u09AE \u0993 \u09AE\u09CB\u09AC\u09BE\u0987\u09B2/\u09AA\u09BF\u09B8\u09BF \u09B2\u09C7\u0986\u0989\u099F \u09B8\u09B0\u09BE\u09B8\u09B0\u09BF \u099A\u09B2\u09AC\u09C7\u0964",
  "  - \u09B2\u09BE\u0987\u09AD \u099A\u09CD\u09AF\u09BE\u099F, \u09AD\u09AF\u09BC\u09C7\u09B8/\u09AD\u09BF\u09A1\u09BF\u0993 \u0995\u09B2 \u0993 \u09B8\u09BE\u09B0\u09CD\u09AD\u09BE\u09B0-\u09B8\u09BE\u0987\u09A1 \u09B2\u0997\u0987\u09A8 \u09AB\u09BF\u099A\u09BE\u09B0\u09C7\u09B0 \u099C\u09A8\u09CD\u09AF server.ts",
  "    \u0986\u09B2\u09BE\u09A6\u09BE\u09AD\u09BE\u09AC\u09C7 Hugging Face Spaces / Railway / Fly.io-\u09A4\u09C7 \u09B9\u09CB\u09B8\u09CD\u099F \u0995\u09B0\u09A4\u09C7 \u09B9\u09AC\u09C7\u0964",
  ""
].join("\n");
function collectDistFiles(rootDir, currentDir, out = []) {
  const entries = fs2.readdirSync(currentDir, { withFileTypes: true });
  for (const entry of entries) {
    const abs = path2.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      collectDistFiles(rootDir, abs, out);
    } else if (entry.isFile()) {
      const rel = path2.relative(rootDir, abs).replace(/\\/g, "/");
      if (rel.startsWith("assets/aistudio/")) continue;
      out.push(abs);
    }
  }
  return out;
}
function readOptionalFile(filePath) {
  try {
    if (fs2.existsSync(filePath) && fs2.statSync(filePath).isFile()) {
      return fs2.readFileSync(filePath);
    }
  } catch {
  }
  return null;
}
async function buildVercelSourceZip(rootDir, files, resolveSafe) {
  const zip = new JSZip2();
  const includedPaths = /* @__PURE__ */ new Set();
  for (const f of files) {
    const safe = resolveSafe(f.path);
    if (!safe) continue;
    const normPath = f.path.replace(/\\/g, "/");
    const ext = path2.extname(normPath).toLowerCase();
    zip.file(normPath, fs2.readFileSync(safe), {
      compression: ALREADY_COMPRESSED_EXT2.has(ext) ? "STORE" : "DEFLATE",
      compressionOptions: ALREADY_COMPRESSED_EXT2.has(ext) ? void 0 : { level: 6 }
    });
    includedPaths.add(normPath);
  }
  const manifestData = readOptionalFile(path2.join(rootDir, "public", "manifest.json")) ?? Buffer.from(DEFAULT_MANIFEST_JSON, "utf8");
  const vercelConfigData = readOptionalFile(path2.join(rootDir, "vercel.json")) ?? Buffer.from(VERCEL_SOURCE_CONFIG_JSON, "utf8");
  if (!includedPaths.has("vercel.json")) {
    zip.file("vercel.json", vercelConfigData, { compression: "DEFLATE" });
  }
  if (!includedPaths.has("public/manifest.json")) {
    zip.file("public/manifest.json", manifestData, { compression: "DEFLATE" });
  }
  if (!includedPaths.has("manifest.json")) {
    zip.file("manifest.json", manifestData, { compression: "DEFLATE" });
  }
  if (!includedPaths.has(".vercelignore")) {
    zip.file(".vercelignore", VERCEL_IGNORE_CONTENT, { compression: "DEFLATE" });
  }
  zip.file("VERCEL_DEPLOY_GUIDE_BANGLA.txt", VERCEL_GUIDE_BANGLA, { compression: "DEFLATE" });
  return zip.generateAsync({ type: "nodebuffer" });
}
async function buildVercelStaticZip(distDir, rootDir) {
  if (!fs2.existsSync(path2.join(distDir, "index.html"))) {
    throw new Error("Production build (dist/index.html) not found. Build the app first.");
  }
  const zip = new JSZip2();
  const distFiles = collectDistFiles(distDir, distDir);
  let hasManifest = false;
  for (const absPath of distFiles) {
    const relPath = path2.relative(distDir, absPath).replace(/\\/g, "/");
    const ext = path2.extname(absPath).toLowerCase();
    let content = fs2.readFileSync(absPath);
    if (relPath === "manifest.json") {
      hasManifest = true;
    }
    if (relPath === "index.html") {
      let html = content.toString("utf8");
      if (html.includes("/manifest.webmanifest")) {
        html = html.replace(/\/manifest\.webmanifest/g, "/manifest.json");
      } else if (!html.includes('rel="manifest"')) {
        html = html.replace("</head>", '    <link rel="manifest" href="/manifest.json" />\n  </head>');
      }
      content = Buffer.from(html, "utf8");
    }
    zip.file(relPath, content, {
      compression: ALREADY_COMPRESSED_EXT2.has(ext) ? "STORE" : "DEFLATE",
      compressionOptions: ALREADY_COMPRESSED_EXT2.has(ext) ? void 0 : { level: 6 }
    });
  }
  if (!hasManifest) {
    const manifestData = readOptionalFile(path2.join(rootDir, "public", "manifest.json")) ?? Buffer.from(DEFAULT_MANIFEST_JSON, "utf8");
    zip.file("manifest.json", manifestData, { compression: "DEFLATE" });
  }
  zip.file("vercel.json", VERCEL_STATIC_CONFIG_JSON, { compression: "DEFLATE" });
  zip.file("VERCEL_DEPLOY_GUIDE_BANGLA.txt", VERCEL_GUIDE_BANGLA, { compression: "DEFLATE" });
  return zip.generateAsync({ type: "nodebuffer" });
}

// src/lib/animatorScriptParser.ts
var MAX_ANIMATION_DURATION_SEC = 3600;
function parseTimecodeToSec(raw) {
  const clean = raw.trim().replace(",", ".");
  const parts = clean.split(":").map(Number);
  if (parts.some((n) => Number.isNaN(n))) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 0;
}
function parseDurationToken(clause, fallback) {
  const m = clause.match(/(\d+(?:\.\d+)?)\s*(?:s|sec|secs|second|seconds)\b/i);
  if (m) return Math.max(0.2, Math.min(3600, parseFloat(m[1])));
  return fallback;
}
function parseNumberToken(clause, fallback) {
  const m = clause.match(/(\d+(?:\.\d+)?)/);
  return m ? parseFloat(m[1]) : fallback;
}
function parseEasingToken(clause) {
  const lower = clause.toLowerCase();
  if (lower.includes("linear")) return "linear";
  if (lower.includes("ease-in-out") || lower.includes("smooth")) return "ease-in-out";
  if (lower.includes("ease-in")) return "ease-in";
  if (lower.includes("ease-out")) return "ease-out";
  return "ease-in-out";
}
function parseVfxLine(line, cursorSec, idx) {
  const clauses = line.split(/(?:\s*,\s*|\s*;\s*)/).map((s) => s.trim()).filter(Boolean);
  const out = [];
  let t = cursorSec;
  for (let i = 0; i < clauses.length; i++) {
    const c = clauses[i];
    const lower = c.toLowerCase();
    let kind = "hit-sparks";
    let color = "#fbbf24";
    if (lower.includes("portal")) {
      kind = "portal-vortex";
      color = "#a855f7";
    } else if (lower.includes("blue") || lower.includes("energy") || lower.includes("glow")) {
      kind = "blue-energy";
      color = "#00e5ff";
    } else if (lower.includes("muzzle") || lower.includes("flash")) {
      kind = "muzzle-flash";
      color = "#fde047";
    } else if (lower.includes("smoke") || lower.includes("explo")) {
      kind = "smoke-explosion";
      color = "#f97316";
    } else if (lower.includes("trail") || lower.includes("slash")) {
      kind = "sword-trail";
      color = "#38bdf8";
    } else if (lower.includes("spark") || lower.includes("hit")) {
      kind = "hit-sparks";
      color = "#fb923c";
    }
    const timeNums = Array.from(c.matchAll(/(\d+(?:\.\d+)?)\s*s\b/gi)).map((m) => parseFloat(m[1]));
    const startSec = timeNums.length >= 2 ? timeNums[0] : t;
    const durationSec = timeNums.length >= 2 ? Math.max(0.2, timeNums[1]) : timeNums.length === 1 ? Math.max(0.2, timeNums[0]) : 1.2;
    out.push({
      id: `vfx-${idx}-${i}`,
      kind,
      label: kind.replace("-", " "),
      startSec,
      endSec: startSec + durationSec,
      durationSec,
      position: [0, kind === "portal-vortex" ? 1.5 : 1.1, kind === "portal-vortex" ? -5.5 : 0],
      color,
      intensity: lower.includes("massive") ? 1.45 : 1
    });
    t = startSec + durationSec;
  }
  return out;
}
function parseSingleActionClause(clauseRaw, actorName, startSec, idx) {
  const clause = clauseRaw.trim();
  const lower = clause.toLowerCase();
  if (!lower) return {};
  if (lower.startsWith("camera ") || lower.startsWith("cam ") || actorName.toLowerCase() === "camera" || actorName.toLowerCase() === "cam") {
    let preset = "pan";
    let shake = 0;
    let dof = 0;
    if (lower.includes("zoom") || lower.includes("dolly") || lower.includes("close")) preset = "cinematic-zoom";
    else if (lower.includes("follow") || lower.includes("track")) preset = "follow-character";
    else if (lower.includes("shoulder") || lower.includes("over")) preset = "over-shoulder";
    else if (lower.includes("low") || lower.includes("hero")) preset = "low-hero";
    else if (lower.includes("orbit") || lower.includes("dramatic")) preset = "orbit-turntable";
    else if (lower.includes("top") || lower.includes("aerial") || lower.includes("wide")) preset = "top-down";
    else if (lower.includes("dof") || lower.includes("depth")) {
      preset = "depth-of-field";
      dof = 0.75;
    } else if (lower.includes("pan")) preset = "pan";
    if (lower.includes("shake")) {
      shake = Math.min(1, Math.max(0.25, parseNumberToken(lower, 0.55)));
    }
    const dur = parseDurationToken(lower, 2.5);
    return {
      cameraCue: {
        id: `cam-${idx}`,
        startSec,
        endSec: startSec + dur,
        durationSec: dur,
        preset,
        shakeIntensity: shake,
        dofAmount: dof,
        panX: lower.includes("left") ? -2 : 2,
        panY: 0,
        zoomDistance: 5
      }
    };
  }
  let kind = "idle";
  let durationSec = 1.2;
  let moveDirZ = 0;
  let moveDirX = 0;
  let distance = 0;
  let turnDeg = 0;
  let timeScale = 1;
  let target;
  const easing = parseEasingToken(clause);
  if (/\bslow\s*motion\b|\bslo\s*-?\s*mo\b/.test(lower)) {
    kind = "slow-motion";
    const multMatch = lower.match(/(\d+(?:\.\d+)?)\s*x\b/);
    timeScale = multMatch ? Math.max(0.1, Math.min(1, parseFloat(multMatch[1]))) : 0.3;
    durationSec = parseDurationToken(lower, 2.5);
  } else if (/\bhold\s*pose\b|\bfreeze\b|\bstand\s*tall\b|\battention\b/.test(lower)) {
    kind = "hold-pose";
    durationSec = parseDurationToken(lower, parseNumberToken(lower, 2));
  } else if (/\bdash\b/.test(lower)) {
    kind = "dash";
    distance = parseNumberToken(lower, 4) * 0.95;
    durationSec = parseDurationToken(lower, 0.55);
    if (/\bleft\b/.test(lower)) moveDirX = -1;
    else if (/\bright\b/.test(lower)) moveDirX = 1;
    else if (/\bback\b/.test(lower)) moveDirZ = -1;
    else moveDirZ = 1;
  } else if (/\bdodge\s*left\b|\bevad\w*\s*left\b/.test(lower)) {
    kind = "dodge-left";
    moveDirX = -1;
    distance = parseNumberToken(lower, 2.2);
    durationSec = parseDurationToken(lower, 0.55);
  } else if (/\bdodge\s*right\b|\bevad\w*\s*right\b/.test(lower)) {
    kind = "dodge-right";
    moveDirX = 1;
    distance = parseNumberToken(lower, 2.2);
    durationSec = parseDurationToken(lower, 0.55);
  } else if (/\bcombo\s*(slash|attack)?\s*3\b|\btriple\s*slash\b/.test(lower)) {
    kind = "combo-slash-3";
    durationSec = parseDurationToken(lower, 1.65);
    moveDirZ = 1;
    distance = 0.85;
  } else if (/\bshoot\b|\bfire\b|\bblaster\b|\bprojectile\b|\bplasma\b/.test(lower)) {
    kind = "shoot";
    durationSec = parseDurationToken(lower, 0.85);
  } else if (/\baim\b|\bpoint\b/.test(lower)) {
    kind = "aim-weapon";
    durationSec = parseDurationToken(lower, 1.4);
  } else if (/\bknockback\b|\blaunch\w*\s*back\b/.test(lower)) {
    kind = "knockback";
    moveDirZ = -1;
    distance = parseNumberToken(lower, 2.6);
    durationSec = parseDurationToken(lower, 0.95);
  } else if (/\btake\s*hit\b|\bhit\b|\bflinch\b|\bdamage\b/.test(lower)) {
    kind = "take-hit";
    moveDirZ = -1;
    distance = 0.45;
    durationSec = parseDurationToken(lower, 0.65);
  } else if (/\bfall\s*down\b|\bcollapse\b|\bknocked\s*out\b|\bko\b/.test(lower)) {
    kind = "fall-down";
    durationSec = parseDurationToken(lower, 1.6);
  } else if (/\bkneel\b|\bslam\b|\bpress\s*button\b/.test(lower)) {
    kind = "kneel";
    durationSec = parseDurationToken(lower, 1.4);
  } else if (/\bcast\s*portal\b|\bopen\s*portal\b|\bsummon\b/.test(lower)) {
    kind = "cast-portal";
    durationSec = parseDurationToken(lower, 2.4);
  } else if (/\bturn\s*around\b|\b180\b/.test(lower)) {
    kind = "turn-around";
    turnDeg = 180;
    durationSec = parseDurationToken(lower, 0.75);
  } else if (/\b(sprint|run|charge)\b/.test(lower)) {
    kind = "run";
    const steps = parseNumberToken(lower, 4);
    distance = steps * 0.72;
    durationSec = parseDurationToken(lower, Math.max(0.65, steps * 0.28));
    if (/\b(back|backward|retreat)\b/.test(lower)) moveDirZ = -1;
    else if (/\bleft\b/.test(lower)) moveDirX = -1;
    else if (/\bright\b/.test(lower)) moveDirX = 1;
    else moveDirZ = 1;
  } else if (/\b(walk|step|move|advance|march)\b/.test(lower)) {
    kind = "walk";
    const steps = parseNumberToken(lower, 3);
    distance = steps * 0.65;
    durationSec = parseDurationToken(lower, Math.max(0.75, steps * 0.45));
    if (/\b(back|backward|retreat)\b/.test(lower)) moveDirZ = -1;
    else if (/\bleft\b/.test(lower)) moveDirX = -1;
    else if (/\bright\b/.test(lower)) moveDirX = 1;
    else moveDirZ = 1;
  } else if (/\bdouble\s*jump\b|\bflip\b/.test(lower)) {
    kind = "double-jump";
    durationSec = parseDurationToken(lower, 1.3);
    if (/\bforward\b/.test(lower)) {
      moveDirZ = 1;
      distance = 1.4;
    }
  } else if (/\b(jump|leap|hop|drop)\b/.test(lower)) {
    kind = "jump";
    durationSec = parseDurationToken(lower, 0.9);
    if (/\bforward\b/.test(lower)) {
      moveDirZ = 1;
      distance = 1;
    }
  } else if (/\bspin\s*(attack|slash|sword)?\b/.test(lower)) {
    kind = "spin-attack";
    durationSec = parseDurationToken(lower, 1.05);
    turnDeg = 360;
  } else if (/\b(swing|slash|sword|attack|strike)\b/.test(lower)) {
    kind = "swing";
    durationSec = parseDurationToken(lower, 0.85);
  } else if (/\b(block|guard|parry|shield)\b/.test(lower)) {
    kind = "block";
    durationSec = parseDurationToken(lower, 1.25);
  } else if (/\b(look\s+at\s+camera|face\s+camera|look\s+around)\b/.test(lower)) {
    kind = "look-camera";
    durationSec = parseDurationToken(lower, 1.6);
    target = "camera";
  } else if (/\bturn\b|\brotate\b/.test(lower)) {
    kind = "turn";
    const deg = parseNumberToken(lower, 90);
    turnDeg = /\bright\b/.test(lower) ? -deg : deg;
    durationSec = parseDurationToken(lower, Math.max(0.4, Math.abs(deg) / 180));
  } else if (/\b(crouch|sneak|duck)\b/.test(lower)) {
    kind = "crouch";
    durationSec = parseDurationToken(lower, 1.4);
  } else if (/\b(sit|rest)\b/.test(lower)) {
    kind = "sit";
    durationSec = parseDurationToken(lower, 1.8);
  } else if (/\b(wave|greet|salute)\b/.test(lower)) {
    kind = "wave";
    durationSec = parseDurationToken(lower, 1.4);
  } else if (/\b(cheer|victory|roar|celebrate|emote)\b/.test(lower)) {
    kind = "cheer";
    durationSec = parseDurationToken(lower, 1.8);
  } else {
    kind = "idle";
    durationSec = parseDurationToken(lower, 1.2);
  }
  return {
    clip: {
      id: `act-${idx}-${kind}`,
      actorName,
      kind,
      label: clause,
      startSec,
      endSec: startSec + durationSec,
      durationSec,
      easing,
      blendSec: 0.22,
      moveDirZ,
      moveDirX,
      distance,
      turnDeg,
      timeScale,
      target
    }
  };
}
function parseDialogueScript(raw) {
  const text = raw.trim();
  if (!text) return [];
  if (text.startsWith("[") || text.startsWith("{")) {
    try {
      const parsed = JSON.parse(text);
      const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.dialogues) ? parsed.dialogues : [];
      if (arr.length > 0) {
        return arr.map((item, idx) => {
          const rec = item;
          const start = Number(rec.startSec ?? rec.start ?? 0) || 0;
          const dur = Number(rec.durationSec ?? rec.duration ?? 2.5) || 2.5;
          const end = Number(rec.endSec ?? rec.end ?? start + dur) || start + dur;
          return {
            id: `dlg-${idx}`,
            speaker: String(rec.speaker ?? rec.actor ?? "Narrator"),
            text: String(rec.text ?? rec.line ?? ""),
            startSec: Math.max(0, start),
            endSec: Math.min(MAX_ANIMATION_DURATION_SEC, Math.max(start + 0.4, end))
          };
        });
      }
    } catch {
    }
  }
  const cues = [];
  const srtRegex = /(?:\d+\s*\r?\n)?(\d{1,2}:\d{2}:\d{2}[.,]\d{1,3})\s*-->\s*(\d{1,2}:\d{2}:\d{2}[.,]\d{1,3})\s*\r?\n([\s\S]*?)(?=\r?\n\s*\r?\n|$)/g;
  let srtMatch;
  let srtIdx = 0;
  while ((srtMatch = srtRegex.exec(text)) !== null) {
    const startSec = parseTimecodeToSec(srtMatch[1]);
    const endSec = Math.max(startSec + 0.5, parseTimecodeToSec(srtMatch[2]));
    const body = srtMatch[3].replace(/\r?\n/g, " ").trim();
    if (!body) continue;
    const colonIdx = body.indexOf(":");
    const hasSpeaker = colonIdx > 0 && colonIdx < 24;
    cues.push({
      id: `srt-${srtIdx++}`,
      speaker: hasSpeaker ? body.slice(0, colonIdx).trim() : "Dialogue",
      text: hasSpeaker ? body.slice(colonIdx + 1).trim() : body,
      startSec,
      endSec: Math.min(MAX_ANIMATION_DURATION_SEC, endSec)
    });
  }
  if (cues.length > 0) return cues;
  let autoCursor = 0;
  let currentBlockSpeaker = null;
  const lines = text.split(/\r?\n/);
  lines.forEach((rawLine, idx) => {
    let line = rawLine.trim();
    if (!line || line.startsWith("#") || line.startsWith("//") || /^[-=]{4,}$/.test(line)) return;
    const headerMatch = line.match(/^\[(?:DIALOGUE|VOICEOVER)\s*[-:]\s*([^\]]+)\]\s*:?\s*$/i);
    if (headerMatch) {
      currentBlockSpeaker = headerMatch[1].replace(/\([^)]*\)/g, "").trim();
      if (/narrator/i.test(currentBlockSpeaker)) currentBlockSpeaker = "NARRATOR";
      return;
    }
    if (/^\[/.test(line) && !/^\[\d/.test(line)) {
      currentBlockSpeaker = null;
      return;
    }
    let startSec = autoCursor;
    const rangeMatch = line.match(/^(\d{1,2}:\d{2}(?::\d{2})?)\s*-\s*(\d{1,2}:\d{2}(?::\d{2})?)\s*\|\s*(.+)$/);
    let forcedDuration = null;
    if (rangeMatch) {
      startSec = parseTimecodeToSec(rangeMatch[1]);
      forcedDuration = Math.max(0.8, parseTimecodeToSec(rangeMatch[2]) - startSec);
      line = rangeMatch[3].trim();
    } else {
      const tsMatch = line.match(/^\[([^\]]+)\]\s*(.+)$/);
      if (tsMatch) {
        startSec = parseTimecodeToSec(tsMatch[1]);
        line = tsMatch[2].trim();
      }
    }
    let durationSec = forcedDuration ?? 3.4;
    const durMatch = line.match(/\((\d+(?:\.\d+)?)\s*s?\)\s*$/i);
    if (durMatch) {
      durationSec = Math.max(0.4, Math.min(600, parseFloat(durMatch[1])));
      line = line.slice(0, durMatch.index).trim();
    }
    let speaker = currentBlockSpeaker || "Narrator";
    const colonIdx = line.indexOf(":");
    if (colonIdx > 0 && colonIdx < 32 && !line.startsWith('"')) {
      speaker = line.slice(0, colonIdx).replace(/^@/, "").trim();
      line = line.slice(colonIdx + 1).trim();
    }
    line = line.replace(/^[-•]\s*/, "").replace(/^["']|["']$/g, "").trim();
    if (!line) return;
    cues.push({
      id: `dlg-line-${idx}`,
      speaker,
      text: line,
      startSec,
      endSec: Math.min(MAX_ANIMATION_DURATION_SEC, startSec + durationSec)
    });
    autoCursor = startSec + durationSec + 0.35;
  });
  return cues;
}
function parseAnimationScript(actionScriptRaw, dialogueScriptRaw = "", defaultActorName = "BlackTracer") {
  const actions = [];
  const cameraCues = [];
  const vfxCues = [];
  const screenOverlays = [];
  const lightingCues = [];
  const warnings = [];
  const actorCursors = /* @__PURE__ */ new Map();
  let cameraCursor = 0;
  const trimmed = actionScriptRaw.trim();
  if (trimmed.length > 0 && !trimmed.startsWith("{") && !trimmed.startsWith("[")) {
    const lines = trimmed.split(/\r?\n/);
    let globalIdx = 0;
    let inLocationTagSection = false;
    let inEndTextSection = false;
    for (const rawLine of lines) {
      let line = rawLine.trim();
      if (!line || line.startsWith("#") || line.startsWith("//") || /^[-=]{4,}$/.test(line)) continue;
      if (/^\[ON-SCREEN LOCATION TAG\]/i.test(line)) {
        inLocationTagSection = true;
        inEndTextSection = false;
        continue;
      }
      if (/^\[ON-SCREEN END TEXT\]/i.test(line)) {
        inEndTextSection = true;
        inLocationTagSection = false;
        continue;
      }
      if (/^\[/.test(line) && !/^\[\d/.test(line)) {
        inLocationTagSection = false;
        inEndTextSection = false;
      }
      if (/^\[[^\]]+\]:?$/.test(line)) continue;
      if (/^(MOVIE|DIRECTOR|HELPERS|HERO SKIN|LOCATION):/i.test(line)) continue;
      const tagMatch = line.match(/^(?:[-•]\s*)?(\d{1,2}:\d{2}(?::\d{2})?)\s*\|\s*"?([^"]+)"?$/);
      if (tagMatch && (inLocationTagSection || inEndTextSection || !tagMatch[2].includes(":"))) {
        const startSec = parseTimecodeToSec(tagMatch[1]);
        const isEnd = inEndTextSection || /PART 3/i.test(tagMatch[2]);
        screenOverlays.push({
          id: `ov-${globalIdx++}`,
          kind: isEnd ? "end-card" : "location-tag",
          text: tagMatch[2].trim(),
          startSec,
          endSec: startSec + (isEnd ? 5.5 : 7.5)
        });
        continue;
      }
      const pipeRangeMatch = line.match(
        /^(\d{1,2}:\d{2}(?::\d{2})?)\s*-\s*(\d{1,2}:\d{2}(?::\d{2})?)\s*\|\s*(.+)$/
      );
      if (pipeRangeMatch) {
        const segStart = parseTimecodeToSec(pipeRangeMatch[1]);
        const segEnd = Math.max(segStart + 1, parseTimecodeToSec(pipeRangeMatch[2]));
        const segDur = segEnd - segStart;
        const segments = pipeRangeMatch[3].split("|").map((s) => s.trim()).filter(Boolean);
        for (const seg of segments) {
          const kv = seg.match(/^([A-Za-z0-9 _.-]{1,30}):\s*(.+)$/);
          if (!kv) continue;
          const key = kv[1].trim();
          const keyLower = key.toLowerCase();
          const val = kv[2].trim();
          if (keyLower === "camera" || keyLower === "cam") {
            const { cameraCue } = parseSingleActionClause(`Camera ${val} ${segDur}s`, "Camera", segStart, globalIdx++);
            if (cameraCue) cameraCues.push(cameraCue);
          } else if (keyLower === "lighting") {
            const lVal = val.toLowerCase();
            let preset = "bunker-blue";
            if (lVal.includes("cyan") || lVal.includes("alert")) preset = "cyan-alert";
            else if (lVal.includes("fire") || lVal.includes("red")) preset = "fire-clash";
            else if (lVal.includes("storm") || lVal.includes("night")) preset = "city-storm";
            lightingCues.push({
              id: `light-${globalIdx++}`,
              startSec: segStart,
              endSec: segEnd,
              preset,
              label: val
            });
          } else if (keyLower === "vfx") {
            vfxCues.push(...parseVfxLine(`${val} ${segStart}s ${Math.min(segDur, 4)}s`, segStart, globalIdx++));
          } else if (keyLower === "screen" && val.toLowerCase().includes("fade")) {
            screenOverlays.push({
              id: `fade-${globalIdx++}`,
              kind: "fade-black",
              text: "Fade to Black",
              startSec: Math.max(segStart, segEnd - 3.5),
              endSec: segEnd
            });
          } else {
            const clauses2 = val.split(/(?:\s*,\s*|\s*;\s*|\s+\bthen\b\s+)/i).map((s) => s.trim()).filter(Boolean);
            let subCursor = segStart;
            const perClauseDur = Math.max(1.2, segDur / Math.max(1, clauses2.length));
            for (const c of clauses2) {
              const { clip } = parseSingleActionClause(
                /\d+\s*s\b/i.test(c) ? c : `${c} ${perClauseDur.toFixed(1)}s`,
                key,
                subCursor,
                globalIdx++
              );
              if (clip) {
                actions.push(clip);
                subCursor = clip.endSec;
              }
            }
          }
        }
        continue;
      }
      let actorName = defaultActorName;
      let explicitStart = null;
      const tsMatch = line.match(/^\[([^\]]+)\]\s*(.+)$/);
      if (tsMatch) {
        explicitStart = parseTimecodeToSec(tsMatch[1]);
        line = tsMatch[2].trim();
      }
      const actorMatch = line.match(/^@?([A-Za-z0-9 _.-]{1,28}):\s*(.+)$/);
      if (actorMatch) {
        actorName = actorMatch[1].trim() || defaultActorName;
        line = actorMatch[2].trim();
      }
      if (actorName.toLowerCase() === "vfx") {
        vfxCues.push(...parseVfxLine(line, explicitStart ?? 0, globalIdx++));
        continue;
      }
      let cursor = actorName.toLowerCase() === "camera" || actorName.toLowerCase() === "cam" ? explicitStart ?? cameraCursor : explicitStart ?? (actorCursors.get(actorName) ?? 0);
      const clauses = line.split(/(?:\s*,\s*|\s*;\s*|\s+\bthen\b\s+)/i).map((s) => s.trim()).filter(Boolean);
      for (const clause of clauses) {
        const { clip, cameraCue } = parseSingleActionClause(clause, actorName, cursor, globalIdx++);
        if (cameraCue) {
          cameraCues.push(cameraCue);
          if (actorName.toLowerCase() === "camera" || actorName.toLowerCase() === "cam") {
            cursor = cameraCue.endSec;
            cameraCursor = cursor;
          }
          continue;
        }
        if (clip) {
          if (clip.startSec >= MAX_ANIMATION_DURATION_SEC) {
            warnings.push("Chapter reached 60-minute cap (create Part 2 for longer movies).");
            break;
          }
          if (clip.endSec > MAX_ANIMATION_DURATION_SEC) {
            clip.endSec = MAX_ANIMATION_DURATION_SEC;
            clip.durationSec = Math.max(0.2, clip.endSec - clip.startSec);
          }
          actions.push(clip);
          cursor = clip.endSec;
          actorCursors.set(actorName, cursor);
        }
      }
    }
  }
  const dialogues = parseDialogueScript(dialogueScriptRaw);
  let maxEnd = 0;
  for (const a of actions) if (a.endSec > maxEnd) maxEnd = a.endSec;
  for (const d of dialogues) if (d.endSec > maxEnd) maxEnd = d.endSec;
  for (const c of cameraCues) if (c.endSec > maxEnd) maxEnd = c.endSec;
  for (const v of vfxCues) if (v.endSec > maxEnd) maxEnd = v.endSec;
  for (const o of screenOverlays) if (o.endSec > maxEnd) maxEnd = o.endSec;
  return {
    actions,
    dialogues,
    cameraCues,
    vfxCues,
    screenOverlays,
    lightingCues,
    totalDurationSec: Math.min(MAX_ANIMATION_DURATION_SEC, Math.max(2, Math.ceil(maxEnd * 10) / 10)),
    warnings
  };
}

// src/lib/bloxdSchemParser.ts
var MAX_RENDERED_VOXELS = 32e3;
function normalizeCoordsAndCap(blocks, name, sourceFormat) {
  if (blocks.length === 0) {
    return {
      name,
      width: 0,
      height: 0,
      length: 0,
      blocks: [],
      blockTypes: [],
      sourceFormat
    };
  }
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  for (const b of blocks) {
    if (b.x < minX) minX = b.x;
    if (b.y < minY) minY = b.y;
    if (b.z < minZ) minZ = b.z;
    if (b.x > maxX) maxX = b.x;
    if (b.y > maxY) maxY = b.y;
    if (b.z > maxZ) maxZ = b.z;
  }
  const width = maxX - minX + 1;
  const height = maxY - minY + 1;
  const length = maxZ - minZ + 1;
  const cx = minX + (width - 1) / 2;
  const cz = minZ + (length - 1) / 2;
  let warning;
  let selected = blocks;
  if (blocks.length > MAX_RENDERED_VOXELS) {
    const step = Math.ceil(blocks.length / MAX_RENDERED_VOXELS);
    selected = blocks.filter((_, idx) => idx % step === 0);
    warning = `Large schematic (${blocks.length.toLocaleString()} blocks) optimized to ${selected.length.toLocaleString()} blocks for smooth 60fps playback.`;
  }
  const centered = [];
  const typeSet = /* @__PURE__ */ new Set();
  for (const b of selected) {
    const nb = {
      x: Math.round(b.x - cx),
      y: Math.round(b.y - minY),
      z: Math.round(b.z - cz),
      type: b.type || "Stone"
    };
    typeSet.add(nb.type);
    centered.push(nb);
  }
  return {
    name,
    width,
    height,
    length,
    blocks: centered,
    blockTypes: Array.from(typeSet).sort(),
    sourceFormat,
    warning
  };
}
function buildLalmonirhatBunkerMap() {
  const blocks = [];
  for (let x = -11; x <= 11; x++) {
    for (let z = -11; z <= 11; z++) {
      const distSq = x * x + z * z;
      let floorType = "Smooth Stone";
      if (Math.abs(x) <= 2 && Math.abs(z) <= 2) {
        floorType = (x + z) % 2 === 0 ? "Diamond Block" : "Iron Block";
      } else if (distSq >= 95 || Math.abs(x) === 11 || Math.abs(z) === 11) {
        floorType = "Coal Block";
      } else if (Math.abs(x) === 5 && Math.abs(z) <= 5 || Math.abs(z) === 5 && Math.abs(x) <= 5) {
        floorType = "Iron Block";
      }
      blocks.push({ x, y: 0, z, type: floorType });
      const isBackOrSideWall = z === -11 || Math.abs(x) === 11;
      if (isBackOrSideWall) {
        for (let y = 1; y <= 6; y++) {
          const isStripe = y === 3;
          blocks.push({
            x,
            y,
            z,
            type: isStripe ? "Iron Block" : y >= 5 ? "Obsidian" : "Stone Bricks"
          });
        }
      }
    }
  }
  const pillars = [
    [-8, -7],
    [8, -7],
    [-8, 6],
    [8, 6]
  ];
  for (const [px, pz] of pillars) {
    for (let y = 1; y <= 5; y++) {
      blocks.push({ x: px, y, z: pz, type: y === 3 ? "Diamond Block" : "Iron Block" });
    }
    blocks.push({ x: px, y: 6, z: pz, type: "Cyan Torch" });
  }
  for (let x = -6; x <= 6; x++) {
    if (Math.abs(x) <= 5) {
      blocks.push({ x, y: 1, z: -9, type: "Obsidian" });
      blocks.push({ x, y: 2, z: -9, type: Math.abs(x) === 0 ? "Diamond Block" : "Glass" });
      blocks.push({ x, y: 3, z: -9, type: "Glass" });
      blocks.push({ x, y: 4, z: -9, type: "Iron Block" });
    }
  }
  return normalizeCoordsAndCap(blocks, "Lalmonirhat_Bunker (Rangpur, BD)", "preset");
}

// src/lib/blackoutPart2Preset.ts
var BLACKOUT_PART2_ACTION_SCRIPT = `====================================================================
MOVIE: BLACKOUT: A BLOXD MOVIE \u2014 PART 2 (06:00 - 10:00 MINUTES)
DIRECTOR: ZayroBangladeshYT (@bloxd-ZayroYT)
====================================================================

[ON-SCREEN LOCATION TAG]:
- 06:02 | "CLASSIFIED BUNKER \u2014 LALMONIRHAT, RANGPUR, BANGLADESH"
- 08:12 | "RUINED CITY STREETS \u2014 GLOBAL FRONT"

[SCENE 6: THE WAR ROOM IN LALMONIRHAT, RANGPUR]
06:00 - 06:20 | BD_Commander: stand tall, look around | Camera: pan | Lighting: blue hologram glow
06:00 - 06:20 | RUS_General: hold pose 10s, walk forward 1 step | Camera: pan
06:20 - 06:40 | China_General: step forward 1 step, wave 2.5s | Camera: zoom
06:20 - 06:40 | Turkey_General: look camera, walk backward 1 step | Camera: zoom
06:40 - 07:05 | PK_General: point forward 3s, hold pose 8s | Camera: over-shoulder
06:40 - 07:05 | KSA_General: step forward 1 step, nod look camera | Camera: over-shoulder
07:05 - 07:15 | BD_Commander: turn around, walk forward 2 steps | Camera: low-hero

[SCENE 7: ACTIVATING THE BLACK TRACER PROTOCOL]
07:15 - 07:35 | BD_Commander: aim weapon 2s, kneel 1.5s, wave 2.5s | Lighting: cyan alert pulse | Camera: cinematic-zoom
07:15 - 07:35 | RUS_General: step back 2 steps | PK_General: step back 2 steps
07:35 - 08:10 | BD_Commander: hold pose 12s, point forward 3s | VFX: blue_energy 455s 6s | Camera: orbit 15s

[SCENE 8: NIGHTFALL \u2014 THE CITY BATTLEFIELD]
08:10 - 08:30 | Demon_Lord: roar pose 4s, step forward 2 steps, swing 2s | Shadow_Demon: walk forward 3 steps, look around | Camera: low-hero shake 0.4 | Lighting: city storm night
08:30 - 09:00 | Black_Tracer_Lead: jump 1.5s, point forward 2s, dash forward 4 steps | Camera: close_up heroic_angle | VFX: weapon_glow_blue 510s 10s

[SCENE 9: FIRST CLASH & CLIFFHANGER]
09:00 - 09:15 | Drop_Pod: hold pose 2s | VFX: massive_explosion 540s 3.5s, blue_energy 541s 5s | Camera: shake 0.85 3.5s
09:15 - 09:40 | Black_Tracer_Lead: dash forward 3 steps, combo slash 3, spin attack 1.5s | Shadow_Demon: take hit, knockback, fall down | VFX: hit-sparks 556s 2.5s | Camera: orbit 18s
09:15 - 09:40 | Tracer_Sniper: aim weapon 3s, shoot projectile 2s, shoot projectile 2s | Tracer_Heavy: run forward 3 steps, shoot projectile 2s | Lighting: fire clash
09:40 - 10:00 | Demon_Lord: roar 4s, cast portal 3s, walk forward 2 steps | Black_Tracer_Lead: swing 1.5s, hold pose 10s | Camera: wide zoom | Screen: fade to black

[ON-SCREEN END TEXT]:
- 09:55 | "TO BE CONTINUED IN PART 3 (10:00 - 15:00)..."`;
var BLACKOUT_PART2_DIALOGUE_SCRIPT = `[DIALOGUE - RUS_General (grim voice)]:
06:16 - 06:24 | RUS_General: "Our armored divisions are wiped out. Conventional missiles bounce right off those monsters."

[DIALOGUE - China_General & Turkey_General]:
06:25 - 06:33 | China_General: "Eastern defenses have collapsed. Nothing we have can pierce their armor."
06:34 - 06:42 | Turkey_General: "Even our air superiority is useless against the Demon Lord."

[DIALOGUE - PK_General & KSA_General]:
06:44 - 06:52 | PK_General: "Then why summon us all the way to Lalmonirhat, Commander? What is left?"
06:53 - 07:01 | KSA_General: "Speak, brother. We are out of time."

[DIALOGUE - BD_Commander]:
07:03 - 07:14 | BD_Commander: "Generals... our conventional armies failed. So now we activate Protocol Zero."
07:18 - 07:32 | BD_Commander: "Behold \u2014 The Black Tracer Special Force! Deploying globally right now."

[VOICEOVER - NARRATOR]:
07:40 - 08:06 | NARRATOR: "From the secret depths of Lalmonirhat, the elite Bloxd cyber-troopers launch into Earth's darkest hour."
08:14 - 08:28 | NARRATOR: "Across burning cities overrun by Shadow Demons, Earth's last line of defense falls from the sky."

[DIALOGUE - Black_Tracer_Lead & Demon_Lord]:
08:42 - 08:56 | Black_Tracer_Lead: "Squad, lock energy blades! Zero mercy for the Abyss!"
09:18 - 09:34 | Tracer_Sniper: "Targets locked! Clearing the perimeter for Black Tracer Lead!"
09:42 - 09:54 | Demon_Lord: "Mortal insects... You dare challenge the Abyssal Throne?!"`;
function buildBlackoutPart2ProjectPayload() {
  const parsed = parseAnimationScript(
    BLACKOUT_PART2_ACTION_SCRIPT,
    BLACKOUT_PART2_DIALOGUE_SCRIPT,
    "Black_Tracer_Lead"
  );
  const bunkerRange = [0, 489.9];
  const cityRange = [490, 605];
  const assets = [
    // Scene 6-7 War Room Cast (semi-circle around Hologram_War_Table at [0,1,0])
    {
      id: "p2-bd-commander",
      name: "BD_Commander",
      kind: "bloxd-character",
      visible: true,
      position: [0, 1, -2.2],
      rotationDeg: [0, 0, 0],
      scale: 1,
      castSlotId: "cast-bd-commander",
      activeTimeRange: bunkerRange
    },
    {
      id: "p2-rus-general",
      name: "RUS_General",
      kind: "bloxd-character",
      visible: true,
      position: [-2.4, 1, -1.2],
      rotationDeg: [0, 52, 0],
      scale: 1,
      castSlotId: "cast-rus-general",
      activeTimeRange: bunkerRange
    },
    {
      id: "p2-china-general",
      name: "China_General",
      kind: "bloxd-character",
      visible: true,
      position: [2.4, 1, -1.2],
      rotationDeg: [0, -52, 0],
      scale: 1,
      castSlotId: "cast-china-general",
      activeTimeRange: bunkerRange
    },
    {
      id: "p2-turkey-general",
      name: "Turkey_General",
      kind: "bloxd-character",
      visible: true,
      position: [2.5, 1, 1.3],
      rotationDeg: [0, -125, 0],
      scale: 1,
      castSlotId: "cast-turkey-general",
      activeTimeRange: bunkerRange
    },
    {
      id: "p2-pk-general",
      name: "PK_General",
      kind: "bloxd-character",
      visible: true,
      position: [-2.5, 1, 1.3],
      rotationDeg: [0, 125, 0],
      scale: 1,
      castSlotId: "cast-pk-general",
      activeTimeRange: bunkerRange
    },
    {
      id: "p2-ksa-general",
      name: "KSA_General",
      kind: "bloxd-character",
      visible: true,
      position: [-0.9, 1, 2.5],
      rotationDeg: [0, 165, 0],
      scale: 1,
      castSlotId: "cast-ksa-general",
      activeTimeRange: bunkerRange
    },
    {
      id: "p2-holo-table",
      name: "Hologram_War_Table",
      kind: "builtin-prop",
      propKind: "hologram-table",
      visible: true,
      position: [0, 1, 0],
      rotationDeg: [0, 0, 0],
      scale: 1,
      activeTimeRange: bunkerRange
    },
    {
      id: "p2-red-button",
      name: "Red_Protocol_Button",
      kind: "builtin-prop",
      propKind: "red-protocol-button",
      visible: true,
      position: [0, 1, -3.7],
      rotationDeg: [0, 0, 0],
      scale: 1,
      activeTimeRange: bunkerRange
    },
    // Scene 8-9 City Battlefield Cast
    {
      id: "p2-black-tracer-lead",
      name: "Black_Tracer_Lead",
      kind: "bloxd-character",
      visible: true,
      position: [0, 1, 4.4],
      rotationDeg: [0, 180, 0],
      scale: 1.04,
      castSlotId: "cast-black-tracer-lead",
      activeTimeRange: cityRange
    },
    {
      id: "p2-tracer-sniper",
      name: "Tracer_Sniper",
      kind: "bloxd-character",
      visible: true,
      position: [-3.4, 1, 5.2],
      rotationDeg: [0, 162, 0],
      scale: 1,
      castSlotId: "cast-tracer-sniper",
      activeTimeRange: cityRange
    },
    {
      id: "p2-tracer-heavy",
      name: "Tracer_Heavy",
      kind: "bloxd-character",
      visible: true,
      position: [3.2, 1, 5],
      rotationDeg: [0, -160, 0],
      scale: 1.06,
      castSlotId: "cast-tracer-heavy",
      activeTimeRange: cityRange
    },
    {
      id: "p2-demon-lord",
      name: "Demon_Lord",
      kind: "bloxd-character",
      visible: true,
      position: [0, 1, -5.8],
      rotationDeg: [0, 0, 0],
      scale: 1.48,
      castSlotId: "cast-demon-lord",
      activeTimeRange: cityRange
    },
    {
      id: "p2-shadow-demon",
      name: "Shadow_Demon",
      kind: "bloxd-character",
      visible: true,
      position: [-1.4, 1, -1.8],
      rotationDeg: [0, 10, 0],
      scale: 1.02,
      castSlotId: "cast-shadow-demon",
      activeTimeRange: cityRange
    },
    {
      id: "p2-drop-pod",
      name: "Drop_Pod",
      kind: "builtin-prop",
      propKind: "drop-pod",
      visible: true,
      position: [1.8, 1, 3.8],
      rotationDeg: [0, 25, 0],
      scale: 1,
      activeTimeRange: cityRange
    }
  ];
  return {
    version: 2,
    episodePart: "BLACKOUT Part 2 (06:00 - 10:00)",
    savedAt: (/* @__PURE__ */ new Date()).toISOString(),
    startOffsetSec: 360,
    sceneSwitchSec: 490,
    secondarySchematicMapName: "City_Battlefield",
    assets,
    actionScript: BLACKOUT_PART2_ACTION_SCRIPT,
    dialogueScript: BLACKOUT_PART2_DIALOGUE_SCRIPT,
    timelineActions: parsed.actions,
    timelineCameras: parsed.cameraCues,
    timelineVfx: parsed.vfxCues,
    screenOverlays: parsed.screenOverlays,
    lightingCues: parsed.lightingCues,
    schematicMap: buildLalmonirhatBunkerMap(),
    skyTheme: "night",
    timeOfDay: 22,
    sunIntensity: 1.25,
    ambientIntensity: 0.45,
    fogDensity: 0.015,
    cinemaBars: true,
    dofBlurStrength: 0.35
  };
}
function createBuiltinBlackoutPart2SavedAnimation() {
  const payload = buildBlackoutPart2ProjectPayload();
  const now = "2026-12-24T19:30:00.000Z";
  return {
    id: "anim-blackout-part-2",
    title: "BLACKOUT: A BLOXD MOVIE \u2014 PART 2 (06:00 - 10:00)",
    episodePart: payload.episodePart,
    description: "Scenes 6\u20139: Lalmonirhat Classified Bunker global commanders briefing, Protocol Zero activation, Drop Pod deployment & first clash with Demon Lord.",
    durationSec: 600,
    startOffsetSec: 360,
    actorCount: 11,
    projectJson: JSON.stringify(payload),
    createdBy: "ZayroBangladeshYT",
    createdAt: now,
    updatedAt: now,
    isBuiltin: true
  };
}

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path3.dirname(__filename);
var ROOT_DIR = path3.basename(__dirname) === "dist-server" ? path3.resolve(__dirname, "..") : __dirname;
var DATA_DIR = process.env.ZAYRO_DATA_DIR?.trim() ? path3.resolve(process.env.ZAYRO_DATA_DIR.trim()) : path3.resolve(ROOT_DIR, ".data");
var UPLOADS_DIR = path3.resolve(DATA_DIR, "uploads");
var STORE_FILE = path3.resolve(DATA_DIR, "studio-store.json");
var SECRET_FILE = path3.resolve(DATA_DIR, "session-secret.key");
fs3.mkdirSync(DATA_DIR, { recursive: true });
fs3.mkdirSync(UPLOADS_DIR, { recursive: true });
function loadOrCreateSessionSecret() {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret) return envSecret;
  try {
    if (fs3.existsSync(SECRET_FILE)) {
      const saved = fs3.readFileSync(SECRET_FILE, "utf8").trim();
      if (saved.length >= 32) return saved;
    }
    const generated = crypto2.randomBytes(32).toString("hex");
    fs3.writeFileSync(SECRET_FILE, generated, "utf8");
    return generated;
  } catch {
    return crypto2.randomBytes(32).toString("hex");
  }
}
var PORT = Number(process.env.PORT) || 3e3;
var SESSION_COOKIE = "zayro_session";
var SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1e3;
var TEN_MINUTES_MS = 10 * 60 * 1e3;
var MAX_PACK_BYTES = 200 * 1024 * 1024;
var MAX_CLIP_BYTES = 60 * 1024 * 1024;
var SESSION_SECRET = loadOrCreateSessionSecret();
var RAW_REDIS_URL = (process.env.UPSTASH_REDIS_REST_URL?.trim() || "").replace(/\/+$/, "");
var RAW_REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN?.trim() || "";
var IS_VALID_REDIS_URL = (() => {
  if (!RAW_REDIS_URL) return false;
  try {
    const parsed = new URL(RAW_REDIS_URL);
    return (parsed.protocol === "https:" || parsed.protocol === "http:") && Boolean(parsed.hostname);
  } catch {
    return false;
  }
})();
var IS_VALID_REDIS_TOKEN = Boolean(RAW_REDIS_TOKEN) && !/^(n|no|none|null|undefined|false)$/i.test(RAW_REDIS_TOKEN) && !RAW_REDIS_TOKEN.startsWith("MY_");
var REDIS_URL = IS_VALID_REDIS_URL && IS_VALID_REDIS_TOKEN ? RAW_REDIS_URL : "";
var REDIS_TOKEN = IS_VALID_REDIS_URL && IS_VALID_REDIS_TOKEN ? RAW_REDIS_TOKEN : "";
var REDIS_KEY = "zayro_studio_state_v1";
function hashPassword(password) {
  const salt = crypto2.randomBytes(16).toString("hex");
  const derived = crypto2.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }).toString("hex");
  return `${salt}:${derived}`;
}
function hashPasswordAsync(password) {
  return new Promise((resolve, reject) => {
    const salt = crypto2.randomBytes(16).toString("hex");
    crypto2.scrypt(
      password,
      salt,
      64,
      { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 },
      (err, derived) => {
        if (err) return reject(err);
        resolve(`${salt}:${derived.toString("hex")}`);
      }
    );
  });
}
function verifyPasswordAsync(password, storedHash) {
  return new Promise((resolve) => {
    if (!storedHash || !storedHash.includes(":")) return resolve(false);
    const [salt, keyHex] = storedHash.split(":");
    if (!salt || !keyHex) return resolve(false);
    crypto2.scrypt(
      password,
      salt,
      64,
      { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 },
      (err, derived) => {
        if (err) return resolve(false);
        try {
          const expected = Buffer.from(keyHex, "hex");
          if (derived.length !== expected.length) return resolve(false);
          resolve(crypto2.timingSafeEqual(derived, expected));
        } catch {
          resolve(false);
        }
      }
    );
  });
}
function signToken(uid) {
  const payload = Buffer.from(
    JSON.stringify({ uid, exp: Date.now() + SESSION_TTL_MS }),
    "utf8"
  ).toString("base64url");
  const sig = crypto2.createHmac("sha256", SESSION_SECRET).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}
function verifyToken(token) {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;
  const expectedSig = crypto2.createHmac("sha256", SESSION_SECRET).update(payloadB64).digest("base64url");
  const a = Buffer.from(sigB64);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto2.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
    if (!parsed.uid || !parsed.exp || parsed.exp < Date.now()) return null;
    return parsed.uid;
  } catch {
    return null;
  }
}
function parseCookies(cookieHeader) {
  const result = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}
function setSessionCookie(req, res, token) {
  const isHttps = req.secure || req.get("x-forwarded-proto") === "https";
  const maxAge = Math.floor(SESSION_TTL_MS / 1e3);
  const attrs = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    "Path=/",
    `Max-Age=${maxAge}`,
    "HttpOnly",
    isHttps ? "SameSite=None" : "SameSite=Lax",
    ...isHttps ? ["Secure", "Partitioned"] : []
  ];
  res.setHeader("Set-Cookie", attrs.join("; "));
}
function clearSessionCookie(req, res) {
  const isHttps = req.secure || req.get("x-forwarded-proto") === "https";
  const attrs = [
    `${SESSION_COOKIE}=`,
    "Path=/",
    "Max-Age=0",
    "HttpOnly",
    isHttps ? "SameSite=None" : "SameSite=Lax",
    ...isHttps ? ["Secure", "Partitioned"] : []
  ];
  res.setHeader("Set-Cookie", attrs.join("; "));
}
function createInitialStore() {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const envAdminPass = process.env.ZAYRO_ADMIN_PASSWORD?.trim();
  const ownerUser = {
    id: "user-zayro-owner",
    name: "ZayroYT",
    username: "ZayroBangladeshYT",
    bio: "Creator of Zayro Studio \xB7 @bloxd-ZayroYT",
    avatarUrl: "/assets/aistudio/zayro_main_avatar_e15aed66.png",
    isOwner: true,
    rankIds: ["rank-admin"],
    xp: 1200,
    trophies: ["First Login", "Creator Contributor"],
    downloadsCount: 0,
    messagesSentCount: 0,
    bestMiniGameScore: 0,
    bestMelonScore: 0,
    savedVideoIds: [],
    downloadedPackIds: [],
    followerIds: [],
    followingIds: [],
    socialLinks: {},
    joinDate: now,
    passwordHash: envAdminPass ? hashPassword(envAdminPass) : ""
  };
  const defaultRanks = [
    {
      id: "rank-admin",
      name: "Admin",
      color: "rose",
      description: "Full Zayro Studio Admin Panel & Moderation Access",
      isSystem: true,
      permissions: {
        isAdmin: true,
        canApprove: true,
        canManageRanks: true,
        canModerate: true
      }
    },
    {
      id: "rank-youtuber",
      name: "YouTuber",
      color: "amber",
      description: "Official YouTuber Rank (500+ Subs & 2,000+ Views on Zayro Studio Video)",
      isSystem: true,
      permissions: {
        isAdmin: false,
        canApprove: false,
        canManageRanks: false,
        canModerate: false
      }
    },
    {
      id: "rank-texture-gen",
      name: "Texture Generator",
      color: "emerald",
      description: "Bloxd 1x1 Pack Builder Access (Gift 1,000+ Gems to ZayroBangladeshYT inside Bloxd.io)",
      isSystem: true,
      permissions: {
        isAdmin: false,
        canApprove: false,
        canManageRanks: false,
        canModerate: false
      }
    }
  ];
  const officialLounge = {
    id: "official-zayro-lounge",
    name: "Official Zayro Lounge",
    description: "Main community chat room for @bloxd-ZayroYT fans & players",
    type: "official",
    isOfficial: true,
    memberIds: [],
    createdBy: ownerUser.id,
    createdAt: now
  };
  const defaultPacks = [
    {
      id: "pack-zayro-cyber-16x",
      type: "Texture Pack",
      title: "Zayro Cyber Pack 16x",
      description: "Crisp neon cyan swords, clean wool blocks, and low-fire BedWars PvP textures.",
      authorId: ownerUser.id,
      author: ownerUser.username,
      thumbnailUrl: "/assets/aistudio/pack_tpack_cyber_1795684115825_8b458f3a.jpg",
      downloadUrl: "https://bloxd.io",
      hasFile: false,
      downloads: 42,
      status: "approved",
      createdAt: now
    },
    {
      id: "pack-obsidian-fortress-schem",
      type: "Schematic",
      title: "Sky Fortress BedWars Arena",
      description: "Balanced 4-team BedWars islands with obsidian mid bridge and diamond gens.",
      authorId: ownerUser.id,
      author: ownerUser.username,
      thumbnailUrl: "/assets/aistudio/pack_schem_fortress_1795684117300_5a50e565.jpg",
      downloadUrl: "https://bloxd.io",
      hasFile: false,
      downloads: 29,
      status: "approved",
      createdAt: now
    },
    {
      id: "pack-zayro-pvp-runes-mod",
      type: "Mod",
      title: "Zayro PvP HUD & Crosshair",
      description: "Lightweight custom crosshair and FPS display presets for competitive Bloxd.io.",
      authorId: ownerUser.id,
      author: ownerUser.username,
      thumbnailUrl: "/assets/aistudio/pack_mod_pvp_1795684117733_57718509.jpg",
      downloadUrl: "https://bloxd.io",
      hasFile: false,
      downloads: 35,
      status: "approved",
      createdAt: now
    }
  ];
  const defaultMeetings = [
    {
      id: "meet-official-hangout",
      title: "Official Zayro Voice & Video Hangout",
      description: "Drop in for squad calls, BedWars strategy, and live studio hangouts.",
      mode: "video",
      isOfficial: true,
      createdBy: ownerUser.id,
      createdByUsername: ownerUser.username,
      chatRoomId: officialLounge.id,
      createdAt: now
    }
  ];
  const defaultWiki = [
    {
      id: "wiki-getting-started",
      title: "Welcome to Zayro Studio Guide",
      category: "Bloxd.io",
      summary: "How to share packs, climb the Voxel Dash & Melon Slices leaderboards, and join giveaways.",
      content: "## Getting Started\n- Customize your avatar and bio from your profile card.\n- Play Voxel Dash and Melon Slices in Games Hub to earn XP and trophies.\n- Submit Texture Packs, Schematics, Mods, or YouTube videos for community showcase.",
      authorId: ownerUser.id,
      authorName: ownerUser.name,
      authorUsername: ownerUser.username,
      status: "approved",
      createdAt: now
    }
  ];
  return {
    users: [ownerUser],
    ranks: defaultRanks,
    posts: [],
    chatGroups: [officialLounge],
    messages: [],
    packs: defaultPacks,
    videos: [],
    leaderboard: [],
    melonLeaderboard: [],
    notifications: [],
    giveaway: {
      status: "closed",
      title: "Zayro Pack Giveaway",
      packs: [],
      entries: [],
      spinSeq: 0,
      winnerIndex: null,
      lastWinner: null,
      updatedAt: now
    },
    spinWheels: [],
    wikiArticles: defaultWiki,
    youtuberApplications: [],
    textureGenApplications: [],
    meetingRooms: defaultMeetings,
    customGames: [],
    removedGameIds: [],
    savedAnimations: [createBuiltinBlackoutPart2SavedAnimation()],
    socialItems: [
      {
        id: "social-zayro-yt",
        platform: "youtube",
        title: "ZayroBangladeshYT Official Channel",
        handle: "@bloxd-ZayroYT",
        url: "https://www.youtube.com/@bloxd-ZayroYT",
        description: "Official Zayro Studio YouTube channel for Bloxd.io gameplay, packs & streams.",
        addedByUserId: ownerUser.id,
        addedByUsername: ownerUser.username,
        isOfficial: true,
        createdAt: now
      }
    ]
  };
}
var store = createInitialStore();
var persistTimer = null;
function loadStoreFromDisk() {
  try {
    if (!fs3.existsSync(STORE_FILE)) return;
    const raw = fs3.readFileSync(STORE_FILE, "utf8");
    const parsed = JSON.parse(raw);
    const base = createInitialStore();
    store = {
      ...base,
      ...parsed,
      users: Array.isArray(parsed.users) && parsed.users.length > 0 ? parsed.users : base.users,
      ranks: Array.isArray(parsed.ranks) && parsed.ranks.length > 0 ? parsed.ranks : base.ranks,
      posts: Array.isArray(parsed.posts) ? parsed.posts : base.posts,
      chatGroups: Array.isArray(parsed.chatGroups) && parsed.chatGroups.length > 0 ? parsed.chatGroups : base.chatGroups,
      messages: Array.isArray(parsed.messages) ? parsed.messages : base.messages,
      packs: Array.isArray(parsed.packs) ? parsed.packs : base.packs,
      videos: Array.isArray(parsed.videos) ? parsed.videos : base.videos,
      leaderboard: Array.isArray(parsed.leaderboard) ? parsed.leaderboard : base.leaderboard,
      melonLeaderboard: Array.isArray(parsed.melonLeaderboard) ? parsed.melonLeaderboard : base.melonLeaderboard,
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : base.notifications,
      giveaway: parsed.giveaway ? { ...base.giveaway, ...parsed.giveaway } : base.giveaway,
      spinWheels: Array.isArray(parsed.spinWheels) ? parsed.spinWheels : parsed.giveaway && parsed.giveaway.status !== "closed" ? [
        {
          ...base.giveaway,
          ...parsed.giveaway,
          id: "wheel-legacy",
          createdAt: parsed.giveaway.updatedAt || (/* @__PURE__ */ new Date()).toISOString()
        }
      ] : base.spinWheels,
      wikiArticles: Array.isArray(parsed.wikiArticles) ? parsed.wikiArticles : base.wikiArticles,
      youtuberApplications: Array.isArray(parsed.youtuberApplications) ? parsed.youtuberApplications : base.youtuberApplications,
      textureGenApplications: Array.isArray(parsed.textureGenApplications) ? parsed.textureGenApplications : base.textureGenApplications,
      meetingRooms: Array.isArray(parsed.meetingRooms) && parsed.meetingRooms.length > 0 ? parsed.meetingRooms : base.meetingRooms,
      customGames: Array.isArray(parsed.customGames) ? parsed.customGames : base.customGames,
      removedGameIds: Array.isArray(parsed.removedGameIds) ? parsed.removedGameIds.filter((x) => typeof x === "string") : base.removedGameIds,
      socialItems: Array.isArray(parsed.socialItems) ? parsed.socialItems : base.socialItems,
      savedAnimations: Array.isArray(parsed.savedAnimations) ? parsed.savedAnimations : base.savedAnimations
    };
    if (!store.savedAnimations.some((a) => a.id === "anim-blackout-part-2")) {
      store.savedAnimations.unshift(createBuiltinBlackoutPart2SavedAnimation());
    }
    for (const sysRank of base.ranks) {
      if (!store.ranks.some((r) => r.id === sysRank.id)) {
        store.ranks.push(sysRank);
      }
    }
    const owner = store.users.find((u) => u.username.toLowerCase() === "zayrobangladeshyt");
    const envAdminPass = process.env.ZAYRO_ADMIN_PASSWORD?.trim();
    if (owner && !owner.passwordHash && envAdminPass) {
      owner.passwordHash = hashPassword(envAdminPass);
    }
    migrateLegacyAssetsInStore(store);
  } catch (err) {
    console.error("Failed to load local store:", err);
  }
}
var LEGACY_ASSET_MAP = {
  "/src/assets/images/zayro_main_avatar.png": "/assets/aistudio/zayro_main_avatar_e15aed66.png",
  "/src/assets/images/zayro_creator_avatar_1795684117884.jpg": "/assets/aistudio/zayro_creator_avatar_1795684117884_dcae0a0b.jpg",
  "/src/assets/images/zayro_studio_banner_1795684114923.jpg": "/assets/aistudio/zayro_studio_banner_1795684114923_bdf02662.jpg",
  "/src/assets/images/pack_tpack_cyber_1795684115825.jpg": "/assets/aistudio/pack_tpack_cyber_1795684115825_8b458f3a.jpg",
  "/src/assets/images/pack_schem_fortress_1795684117300.jpg": "/assets/aistudio/pack_schem_fortress_1795684117300_5a50e565.jpg",
  "/src/assets/images/pack_mod_pvp_1795684117733.jpg": "/assets/aistudio/pack_mod_pvp_1795684117733_57718509.jpg",
  "/src/assets/images/minecraft_world_bg_1796812389576.jpg": "/assets/aistudio/minecraft_world_bg_1796812389576_1a4ae159.jpg",
  "/src/assets/images/minecraft_cherry_bg_1796812977055.jpg": "/assets/aistudio/minecraft_cherry_bg_1796812977055_95a0cf43.jpg",
  "/src/assets/images/minecraft_lush_bg_1796812977137.jpg": "/assets/aistudio/minecraft_lush_bg_1796812977137_7ae1333d.jpg",
  "/src/assets/images/minecraft_nether_bg_1796812976101.jpg": "/assets/aistudio/minecraft_nether_bg_1796812976101_0db1e171.jpg",
  "/src/assets/images/minecraft_end_bg_1796812976681.jpg": "/assets/aistudio/minecraft_end_bg_1796812976681_e5f0bcca.jpg",
  "/src/assets/images/minecraft_stronghold_banner_1796812389126.jpg": "/assets/aistudio/minecraft_stronghold_banner_1796812389126_b2d1c5bf.jpg"
};
function mapAssetUrl(url) {
  if (!url) return url;
  return LEGACY_ASSET_MAP[url] ?? url;
}
function migrateLegacyAssetsInStore(target) {
  for (const u of target.users) {
    u.avatarUrl = mapAssetUrl(u.avatarUrl) || "/assets/aistudio/zayro_main_avatar_e15aed66.png";
  }
  for (const p of target.posts) {
    p.authorAvatarUrl = mapAssetUrl(p.authorAvatarUrl) || "/assets/aistudio/zayro_main_avatar_e15aed66.png";
    if (p.imageUrl) p.imageUrl = mapAssetUrl(p.imageUrl);
  }
  for (const m of target.messages) {
    m.avatarUrl = mapAssetUrl(m.avatarUrl) || "/assets/aistudio/zayro_main_avatar_e15aed66.png";
    if (m.imageUrl) m.imageUrl = mapAssetUrl(m.imageUrl);
  }
  for (const pk of target.packs) {
    pk.thumbnailUrl = mapAssetUrl(pk.thumbnailUrl) || "/assets/aistudio/pack_tpack_cyber_1795684115825_8b458f3a.jpg";
  }
  if (target.giveaway?.wheelBackgroundUrl) {
    target.giveaway.wheelBackgroundUrl = mapAssetUrl(target.giveaway.wheelBackgroundUrl);
  }
  for (const w of target.spinWheels) {
    if (w.wheelBackgroundUrl) {
      w.wheelBackgroundUrl = mapAssetUrl(w.wheelBackgroundUrl);
    }
  }
}
async function loadStoreFromRedisIfConfigured() {
  if (!REDIS_URL || !REDIS_TOKEN) return;
  try {
    const res = await fetch(`${REDIS_URL}/get/${encodeURIComponent(REDIS_KEY)}`, {
      headers: { Authorization: `Bearer ${REDIS_TOKEN}` }
    });
    if (!res.ok) return;
    const data = await res.json();
    if (!data.result) return;
    const parsed = JSON.parse(data.result);
    const base = createInitialStore();
    store = {
      ...base,
      ...parsed,
      users: Array.isArray(parsed.users) && parsed.users.length > 0 ? parsed.users : base.users,
      ranks: Array.isArray(parsed.ranks) && parsed.ranks.length > 0 ? parsed.ranks : base.ranks,
      chatGroups: Array.isArray(parsed.chatGroups) && parsed.chatGroups.length > 0 ? parsed.chatGroups : base.chatGroups,
      meetingRooms: Array.isArray(parsed.meetingRooms) && parsed.meetingRooms.length > 0 ? parsed.meetingRooms : base.meetingRooms,
      customGames: Array.isArray(parsed.customGames) ? parsed.customGames : base.customGames,
      removedGameIds: Array.isArray(parsed.removedGameIds) ? parsed.removedGameIds.filter((x) => typeof x === "string") : base.removedGameIds,
      socialItems: Array.isArray(parsed.socialItems) ? parsed.socialItems : base.socialItems,
      textureGenApplications: Array.isArray(parsed.textureGenApplications) ? parsed.textureGenApplications : base.textureGenApplications,
      savedAnimations: Array.isArray(parsed.savedAnimations) ? parsed.savedAnimations : base.savedAnimations
    };
    if (!store.savedAnimations.some((a) => a.id === "anim-blackout-part-2")) {
      store.savedAnimations.unshift(createBuiltinBlackoutPart2SavedAnimation());
    }
    for (const sysRank of base.ranks) {
      if (!store.ranks.some((r) => r.id === sysRank.id)) {
        store.ranks.push(sysRank);
      }
    }
    const ownerAfterRedis = store.users.find(
      (u) => u.username.toLowerCase() === "zayrobangladeshyt"
    );
    const envAdminPass = process.env.ZAYRO_ADMIN_PASSWORD?.trim();
    if (ownerAfterRedis && !ownerAfterRedis.passwordHash && envAdminPass) {
      ownerAfterRedis.passwordHash = hashPassword(envAdminPass);
    }
    migrateLegacyAssetsInStore(store);
  } catch (err) {
    console.error("Failed to load store from Upstash Redis:", err);
  }
}
var persistInFlight = false;
var persistQueued = false;
async function flushPersistAsync() {
  if (persistInFlight) {
    persistQueued = true;
    return;
  }
  persistInFlight = true;
  try {
    const payload = JSON.stringify(store);
    const tmpFile = `${STORE_FILE}.tmp`;
    await fs3.promises.writeFile(tmpFile, payload, "utf8");
    await fs3.promises.rename(tmpFile, STORE_FILE);
    if (REDIS_URL && REDIS_TOKEN) {
      try {
        const res = await fetch(`${REDIS_URL}/set/${encodeURIComponent(REDIS_KEY)}`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${REDIS_TOKEN}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify(payload)
        });
        if (!res.ok) {
          console.error(`Upstash Redis save failed (${res.status}): ${res.statusText}`);
        }
      } catch (redisErr) {
        console.error("Upstash Redis save network error:", redisErr);
      }
    }
  } catch (err) {
    console.error("Failed to persist store:", err);
  } finally {
    persistInFlight = false;
    if (persistQueued) {
      persistQueued = false;
      schedulePersist();
    }
  }
}
function schedulePersist() {
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    void flushPersistAsync();
  }, 400);
}
loadStoreFromDisk();
var uploadTokens = /* @__PURE__ */ new Map();
var pruneUploadTokens = () => {
  const now = Date.now();
  for (const [k, rec] of uploadTokens.entries()) {
    if (now - rec.createdAt >= 30 * 6e4) uploadTokens.delete(k);
  }
  while (uploadTokens.size > 200) {
    const oldest = uploadTokens.keys().next().value;
    if (oldest === void 0) break;
    uploadTokens.delete(oldest);
  }
};
setInterval(pruneUploadTokens, 5 * 6e4).unref();
function normalizeStoredUser(user) {
  user.followerIds = Array.isArray(user.followerIds) ? user.followerIds.filter((x) => typeof x === "string") : [];
  user.followingIds = Array.isArray(user.followingIds) ? user.followingIds.filter((x) => typeof x === "string") : [];
  user.socialLinks = user.socialLinks && typeof user.socialLinks === "object" ? user.socialLinks : {};
  return user;
}
function sanitizeSocialLinks(raw) {
  if (!raw || typeof raw !== "object") {
    return { value: {} };
  }
  const input = raw;
  const urlFields = [
    "youtube",
    "twitch",
    "instagram",
    "tiktok",
    "x"
  ];
  const labels = {
    youtube: "YouTube",
    discord: "Discord",
    twitch: "Twitch",
    instagram: "Instagram",
    tiktok: "TikTok",
    x: "X / Twitter"
  };
  const next = {};
  for (const key of urlFields) {
    const val = typeof input[key] === "string" ? input[key].trim().slice(0, 240) : "";
    if (!val) continue;
    if (!isValidHttpUrl(val)) {
      return { error: `${labels[key]} link must start with https:// or http://` };
    }
    next[key] = val;
  }
  const discord = typeof input.discord === "string" ? input.discord.trim().slice(0, 120) : "";
  if (discord) {
    if (/[<>]/.test(discord)) {
      return { error: "Discord handle contains invalid characters." };
    }
    if (discord.includes("://") && !isValidHttpUrl(discord)) {
      return { error: "Discord invite URL must start with https:// or http://" };
    }
    next.discord = discord;
  }
  return { value: next };
}
function toPublicUser(user) {
  normalizeStoredUser(user);
  const { passwordHash: _ignored, ...pub } = user;
  return pub;
}
function getPermissionsForUser(user) {
  if (user.isOwner || user.username.toLowerCase() === "zayrobangladeshyt") {
    return { isAdmin: true, canApprove: true, canManageRanks: true, canModerate: true };
  }
  const perms = {
    isAdmin: false,
    canApprove: false,
    canManageRanks: false,
    canModerate: false
  };
  for (const rid of user.rankIds) {
    const rk = store.ranks.find((r) => r.id === rid);
    if (!rk) continue;
    if (rk.permissions.isAdmin) perms.isAdmin = true;
    if (rk.permissions.canApprove) perms.canApprove = true;
    if (rk.permissions.canManageRanks) perms.canManageRanks = true;
    if (rk.permissions.canModerate) perms.canModerate = true;
  }
  return perms;
}
function isValidHttpUrl(value) {
  try {
    const u = new URL(value);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}
function isSafeImageRef(value) {
  if (!value) return false;
  if (value.startsWith("/src/assets/") || value.startsWith("/assets/")) return true;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value)) {
    return value.length <= 8e5;
  }
  return isValidHttpUrl(value);
}
function extractYoutubeId(input) {
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const u = new URL(trimmed);
    const v = u.searchParams.get("v");
    if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
    const parts = u.pathname.split("/").filter(Boolean);
    for (const part of parts.reverse()) {
      if (/^[a-zA-Z0-9_-]{11}$/.test(part)) return part;
    }
  } catch {
    return null;
  }
  return null;
}
function canUserAccessChatGroup(group, user) {
  if (group.type === "official" || group.isOfficial) return true;
  if (group.type === "dm") return group.memberIds.includes(user.id);
  if (group.memberIds.length <= 1) return true;
  return group.memberIds.includes(user.id) || group.createdBy === user.id || user.isOwner;
}
function sanitizeFileName(rawName) {
  const base = path3.basename(rawName || "pack.zip").replace(/[^a-zA-Z0-9._-]/g, "_");
  return base.slice(0, 100) || "pack.zip";
}
function defaultPackThumbnail(type) {
  if (type === "Schematic") return "/assets/aistudio/pack_schem_fortress_1795684117300_5a50e565.jpg";
  if (type === "Mod") return "/assets/aistudio/pack_mod_pvp_1795684117733_57718509.jpg";
  return "/assets/aistudio/pack_tpack_cyber_1795684115825_8b458f3a.jpg";
}
var CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 3988292384 ^ c >>> 1 : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();
var EXCLUDED_SOURCE_DIRS = /* @__PURE__ */ new Set([
  "node_modules",
  "dist",
  "dist-server",
  "dev-dist",
  ".data",
  ".git",
  "coverage",
  ".aistudio"
]);
function collectProjectSourceFiles(dir, relBase = "") {
  const results = [];
  const items = fs3.readdirSync(dir, { withFileTypes: true });
  for (const item of items) {
    if (EXCLUDED_SOURCE_DIRS.has(item.name)) continue;
    const rel = relBase ? `${relBase}/${item.name}` : item.name;
    if (rel.startsWith("public/assets/aistudio")) continue;
    if (item.name.startsWith(".env") && item.name !== ".env.example") continue;
    const full = path3.join(dir, item.name);
    if (item.isDirectory()) {
      results.push(...collectProjectSourceFiles(full, rel));
    } else if (item.isFile()) {
      const stat = fs3.statSync(full);
      results.push({ path: rel, size: stat.size });
    }
  }
  return results.sort((a, b) => a.path.localeCompare(b.path));
}
function resolveSafeSourcePath(relPath) {
  if (!relPath || typeof relPath !== "string") return null;
  if (relPath.includes("\0")) return null;
  const resolved = path3.resolve(ROOT_DIR, relPath);
  if (!resolved.startsWith(ROOT_DIR + path3.sep)) return null;
  const rel = path3.relative(ROOT_DIR, resolved).replace(/\\/g, "/");
  if (!rel || rel.startsWith("..") || rel.startsWith("public/assets/aistudio")) return null;
  const segments = rel.split("/");
  if (segments.some((seg) => EXCLUDED_SOURCE_DIRS.has(seg))) return null;
  const baseName = path3.basename(resolved);
  if (baseName.startsWith(".env") && baseName !== ".env.example") return null;
  if (!fs3.existsSync(resolved) || !fs3.statSync(resolved).isFile()) return null;
  return resolved;
}
function extractAuth(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    const uid = verifyToken(token);
    if (uid) {
      const user = store.users.find((u) => u.id === uid);
      if (user) return { token, user, usedCookie: false };
    }
  }
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE];
  if (cookieToken) {
    const uid = verifyToken(cookieToken);
    if (uid) {
      const user = store.users.find((u) => u.id === uid);
      if (user) return { token: cookieToken, user, usedCookie: true };
    }
  }
  return null;
}
function requireAuth(req, res, next) {
  const auth = extractAuth(req);
  if (!auth) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }
  const isMutating = ["POST", "PUT", "PATCH", "DELETE"].includes(req.method.toUpperCase());
  if (auth.usedCookie && isMutating) {
    const xrw = req.get("X-Requested-With");
    const origin = req.get("Origin");
    const host = req.get("Host");
    let sameOrigin = false;
    if (origin && host) {
      try {
        sameOrigin = new URL(origin).host === host;
      } catch {
        sameOrigin = false;
      }
    }
    if (xrw !== "ZayroStudio" && !sameOrigin) {
      res.status(403).json({ error: "CSRF verification failed." });
      return;
    }
  }
  req.authUser = auth.user;
  req.authToken = auth.token;
  next();
}
var wsClients = /* @__PURE__ */ new Map();
var meetingRoomsState = /* @__PURE__ */ new Map();
var liveStreamsMap = /* @__PURE__ */ new Map();
var codmManager = new CodmRoomManager(
  (ws, event, payload) => sendWs(ws, event, payload),
  (sid) => wsClients.get(sid)?.ws
);
function toPublicLiveStream(stream) {
  return {
    id: stream.id,
    streamerId: stream.streamerId,
    streamerName: stream.streamerName,
    streamerUsername: stream.streamerUsername,
    streamerAvatarUrl: stream.streamerAvatarUrl,
    streamerSocketId: stream.streamerSocketId,
    title: stream.title,
    description: stream.description,
    thumbnailUrl: stream.thumbnailUrl,
    sourceMode: stream.sourceMode,
    status: stream.status,
    viewerCount: stream.viewers.size,
    startedAt: stream.startedAt,
    endedAt: stream.endedAt,
    comments: stream.comments
  };
}
function getPublicLiveStreams() {
  return Array.from(liveStreamsMap.values()).map(toPublicLiveStream).sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());
}
function endLiveStreamWithRemoval(stream) {
  if (stream.status === "ended") return;
  stream.status = "ended";
  stream.endedAt = (/* @__PURE__ */ new Date()).toISOString();
  const pub = toPublicLiveStream(stream);
  broadcastAll("live:ended", pub);
  if (stream.removeTimer) clearTimeout(stream.removeTimer);
  stream.removeTimer = setTimeout(() => {
    liveStreamsMap.delete(stream.id);
    broadcastAll("live:removed", stream.id);
  }, 5e3);
}
function sendWs(ws, event, payload) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ event, payload }));
  }
}
function broadcastAll(event, payload, filter) {
  for (const meta of wsClients.values()) {
    if (!meta.userId) continue;
    if (filter && !filter(meta)) continue;
    sendWs(meta.ws, event, payload);
  }
}
function getMeetingSnapshot() {
  const out = {};
  for (const [roomId, peers] of meetingRoomsState.entries()) {
    if (peers.size > 0) {
      out[roomId] = Array.from(peers.values());
    }
  }
  return out;
}
function broadcastPresenceCount() {
  const onlineUsers = /* @__PURE__ */ new Set();
  for (const meta of wsClients.values()) {
    if (meta.userId) onlineUsers.add(meta.userId);
  }
  broadcastAll("presence:count", Math.max(1, onlineUsers.size));
}
function filterNotificationsForUser(user) {
  const perms = getPermissionsForUser(user);
  const canApprove = user.isOwner || perms.isAdmin || perms.canApprove;
  return store.notifications.filter((n) => {
    if (n.type === "approval_request") return canApprove;
    if (Array.isArray(n.recipientUserIds) && n.recipientUserIds.length > 0) {
      return n.recipientUserIds.includes(user.id);
    }
    if (n.type === "chat_message" && n.roomId) {
      const grp = store.chatGroups.find((g) => g.id === n.roomId);
      return grp ? canUserAccessChatGroup(grp, user) : false;
    }
    return true;
  });
}
async function startServer() {
  await loadStoreFromRedisIfConfigured();
  const app = express();
  app.set("trust proxy", 1);
  app.use((_req, res, next) => {
    res.setHeader("Permissions-Policy", "camera=*, microphone=*, display-capture=*");
    next();
  });
  app.post("/api/packs/upload-file", requireAuth, (req, res) => {
    const user = req.authUser;
    if (!user.isOwner && user.username.toLowerCase() !== "zayrobangladeshyt") {
      res.status(403).json({ error: "Only the Zayro Studio owner can upload resources." });
      return;
    }
    const rawHeaderName = String(req.headers["x-file-name"] || "pack.zip");
    let decodedName = rawHeaderName;
    try {
      decodedName = decodeURIComponent(rawHeaderName);
    } catch {
      decodedName = rawHeaderName;
    }
    const safeName = sanitizeFileName(decodedName);
    const uploadToken = crypto2.randomUUID();
    const targetPath = path3.resolve(UPLOADS_DIR, `${uploadToken}-${safeName}`);
    if (!targetPath.startsWith(UPLOADS_DIR + path3.sep)) {
      res.status(400).json({ error: "Invalid upload file path." });
      return;
    }
    const writeStream = fs3.createWriteStream(targetPath);
    let totalBytes = 0;
    let aborted = false;
    const cleanupFailure = (status, message) => {
      if (aborted) return;
      aborted = true;
      writeStream.destroy();
      fs3.rm(targetPath, { force: true }, () => {
      });
      if (!res.headersSent) {
        res.status(status).json({ error: message });
      }
    };
    req.on("data", (chunk) => {
      if (aborted) return;
      totalBytes += chunk.length;
      if (totalBytes > MAX_PACK_BYTES) {
        cleanupFailure(413, "Pack file must be 200 MB or smaller.");
        req.destroy();
        return;
      }
      if (!writeStream.write(chunk)) {
        req.pause();
        writeStream.once("drain", () => req.resume());
      }
    });
    req.on("end", () => {
      if (aborted) return;
      writeStream.end(() => {
        if (totalBytes === 0) {
          fs3.rm(targetPath, { force: true }, () => {
          });
          res.status(400).json({ error: "Uploaded file is empty." });
          return;
        }
        uploadTokens.set(uploadToken, {
          token: uploadToken,
          fileName: safeName,
          fileSize: totalBytes,
          storedPath: targetPath,
          uploaderId: user.id,
          createdAt: Date.now()
        });
        res.json({ uploadToken, fileName: safeName, fileSize: totalBytes });
      });
    });
    req.on("error", () => cleanupFailure(500, "Upload interrupted."));
    writeStream.on("error", () => cleanupFailure(500, "Could not write uploaded file."));
  });
  app.post("/api/posts/upload-video", requireAuth, (req, res) => {
    const user = req.authUser;
    if (!user.isOwner && user.username.toLowerCase() !== "zayrobangladeshyt") {
      res.status(403).json({ error: "Only the Zayro Studio owner can upload announcement clips." });
      return;
    }
    const rawHeaderName = String(req.headers["x-file-name"] || "gameplay-clip.webm");
    let decodedName = rawHeaderName;
    try {
      decodedName = decodeURIComponent(rawHeaderName);
    } catch {
      decodedName = rawHeaderName;
    }
    const safeName = sanitizeFileName(decodedName);
    const lower = safeName.toLowerCase();
    const ext = lower.endsWith(".mp4") ? ".mp4" : lower.endsWith(".mov") ? ".mov" : lower.endsWith(".mkv") ? ".mkv" : ".webm";
    const uploadToken = crypto2.randomUUID();
    const diskFileName = `clip-${uploadToken}${ext}`;
    const targetPath = path3.resolve(UPLOADS_DIR, diskFileName);
    if (!targetPath.startsWith(UPLOADS_DIR + path3.sep)) {
      res.status(400).json({ error: "Invalid clip file path." });
      return;
    }
    const writeStream = fs3.createWriteStream(targetPath);
    let totalBytes = 0;
    let aborted = false;
    const cleanupFailure = (status, message) => {
      if (aborted) return;
      aborted = true;
      writeStream.destroy();
      fs3.rm(targetPath, { force: true }, () => {
      });
      if (!res.headersSent) {
        res.status(status).json({ error: message });
      }
    };
    req.on("data", (chunk) => {
      if (aborted) return;
      totalBytes += chunk.length;
      if (totalBytes > MAX_CLIP_BYTES) {
        cleanupFailure(413, "Video clip must be 60 MB or smaller.");
        req.destroy();
        return;
      }
      if (!writeStream.write(chunk)) {
        req.pause();
        writeStream.once("drain", () => req.resume());
      }
    });
    req.on("end", () => {
      if (aborted) return;
      writeStream.end(() => {
        if (totalBytes === 0) {
          fs3.rm(targetPath, { force: true }, () => {
          });
          res.status(400).json({ error: "Recorded clip is empty." });
          return;
        }
        uploadTokens.set(uploadToken, {
          token: uploadToken,
          fileName: safeName,
          fileSize: totalBytes,
          storedPath: targetPath,
          uploaderId: user.id,
          createdAt: Date.now()
        });
        res.json({ uploadToken, fileName: safeName, fileSize: totalBytes });
      });
    });
    req.on("error", () => cleanupFailure(500, "Clip upload interrupted."));
    writeStream.on("error", () => cleanupFailure(500, "Could not save gameplay clip."));
  });
  app.use(express.json({ limit: "4mb" }));
  const devSrcAssetsDir = path3.resolve(ROOT_DIR, "src/assets");
  const distSrcAssetsDir = path3.resolve(ROOT_DIR, "dist/src/assets");
  if (fs3.existsSync(devSrcAssetsDir)) {
    app.use("/src/assets", express.static(devSrcAssetsDir));
  } else if (fs3.existsSync(distSrcAssetsDir)) {
    app.use("/src/assets", express.static(distSrcAssetsDir));
  }
  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      service: "Zayro Studio",
      persistence: REDIS_URL && REDIS_TOKEN ? "upstash-redis+disk" : "disk",
      uptimeSec: Math.round(process.uptime())
    });
  });
  app.get("/api/download-windows-app", async (req, res) => {
    try {
      const distDir2 = path3.resolve(ROOT_DIR, "dist");
      const queryOrigin = typeof req.query.origin === "string" ? req.query.origin : "";
      const proto = req.get("x-forwarded-proto") || req.protocol || "https";
      const host = req.get("host") || "";
      const fallbackOrigin = host ? `${proto}://${host}` : "";
      const targetOrigin = queryOrigin || fallbackOrigin;
      const zipBuf = await buildFullWindowsAppZip(distDir2, targetOrigin);
      res.setHeader("Content-Type", "application/zip");
      res.setHeader(
        "Content-Disposition",
        'attachment; filename="ZayroStudio_Windows_App_Package.zip"'
      );
      res.setHeader("Content-Length", String(zipBuf.length));
      res.setHeader("Cache-Control", "no-store");
      res.end(zipBuf);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to build Windows package.";
      res.status(503).json({ error: msg });
    }
  });
  let cachedBloxdCosmetics = null;
  function getBloxdCosmeticsTable() {
    if (cachedBloxdCosmetics) return cachedBloxdCosmetics;
    try {
      const filePath = path3.resolve(ROOT_DIR, "data", "bloxd-cosmetics.json");
      if (fs3.existsSync(filePath)) {
        cachedBloxdCosmetics = JSON.parse(fs3.readFileSync(filePath, "utf8"));
      }
    } catch (err) {
      console.error("Failed to read bloxd-cosmetics.json:", err);
    }
    return cachedBloxdCosmetics;
  }
  function extractBloxdPlayerName(rawInput) {
    const trimmed = String(rawInput || "").trim();
    if (!trimmed) return null;
    let candidate = trimmed;
    const urlMatch = trimmed.match(/^(?:https?:\/\/)?(?:www\.)?bloxd\.io\/player\/(?:[0-9]+\/)?([^/?#\s]+)/i);
    if (urlMatch && urlMatch[1]) {
      try {
        candidate = decodeURIComponent(urlMatch[1]);
      } catch {
        candidate = urlMatch[1];
      }
    } else if (/^https?:\/\//i.test(trimmed) || trimmed.includes("/")) {
      const lastSeg = trimmed.split("?")[0].split("#")[0].split("/").filter(Boolean).pop() || "";
      try {
        candidate = decodeURIComponent(lastSeg);
      } catch {
        candidate = lastSeg;
      }
    }
    candidate = candidate.replace(/^@+/, "").trim();
    if (!candidate || candidate.length > 36) return null;
    if (!/^[a-zA-Z0-9 _.-]+$/.test(candidate)) return null;
    return candidate;
  }
  const MAX_BLOXD_LOOK_CACHE = 60;
  const MAX_BLOXD_ATTACH_MODEL_CACHE = 24;
  const MAX_BLOXD_ATTACH_TEX_CACHE = 36;
  const MAX_BLOXD_ATTACH_TEX_BYTES = 5 * 1024 * 1024;
  const bloxdLookCache = /* @__PURE__ */ new Map();
  function setBoundedMap(map, key, val, maxSize) {
    if (map.has(key)) map.delete(key);
    while (map.size >= maxSize) {
      const oldest = map.keys().next().value;
      if (oldest === void 0) break;
      map.delete(oldest);
    }
    map.set(key, val);
  }
  const bloxdAttachModelCache = /* @__PURE__ */ new Map();
  const bloxdAttachTexCache = /* @__PURE__ */ new Map();
  let bloxdAttachTexTotalBytes = 0;
  function setBoundedTexCache(key, buf) {
    const existing = bloxdAttachTexCache.get(key);
    if (existing) {
      bloxdAttachTexTotalBytes -= existing.length;
      bloxdAttachTexCache.delete(key);
    }
    if (buf.length > 1024 * 1024) return;
    while (bloxdAttachTexCache.size >= MAX_BLOXD_ATTACH_TEX_CACHE || bloxdAttachTexTotalBytes + buf.length > MAX_BLOXD_ATTACH_TEX_BYTES) {
      const oldest = bloxdAttachTexCache.keys().next().value;
      if (oldest === void 0) break;
      const oldBuf = bloxdAttachTexCache.get(oldest);
      if (oldBuf) bloxdAttachTexTotalBytes -= oldBuf.length;
      bloxdAttachTexCache.delete(oldest);
    }
    bloxdAttachTexCache.set(key, buf);
    bloxdAttachTexTotalBytes += buf.length;
  }
  let attachChunkMap = {
    astro_set_1_attachable: "astro_set_1_attachable-BCVEgjYy.js",
    astro_set_2_attachable: "astro_set_2_attachable-ClsjwAq4.js",
    astro_set_3_attachable: "astro_set_3_attachable-CMX2d63g.js",
    astro_set_4_attachable: "astro_set_4_attachable-DxxCW031.js",
    beaver_lumberjack: "beaver_lumberjack-B-MnEf0h.js",
    bee_set_1_attachable: "bee_set_1_attachable-C2mwMmt7.js",
    bee_set_2_attachable: "bee_set_2_attachable-BEgDzAzD.js",
    bee_set_3_attachable: "bee_set_3_attachable-DWSJYOvv.js",
    bee_set_4_attachable: "bee_set_4_attachable-kDQ_WdpE.js",
    chef_attachables: "chef_attachables-CRUaFyOi.js",
    christmas_elf_attachable: "christmas_elf_attachable-RUdxIsxj.js",
    christmas_snowman_attachable: "christmas_snowman_attachable-DuinXpyt.js",
    dwarf_red_hair: "dwarf_red_hair-sk_NZ90v.js",
    farmer_gill_attachable: "farmer_gill_attachable-BOmDVfN_.js",
    farmer_head: "farmer_head-DUQ8gD4O.js",
    furry_bear_attachables: "furry_bear_attachables-DUUl0IuF.js",
    furry_kitsune_attachables: "furry_kitsune_attachables-ZFhkWeue.js",
    furry_kitsune_tail_single: "furry_kitsune_tail_single-CD5HOJLQ.js",
    furry_kitsune_tails: "furry_kitsune_tails-CbAH2kZx.js",
    furry_shark_attachables: "furry_shark_attachables-3zNIW-yR.js",
    furry_shark_tail: "furry_shark_tail-GOFCMSWI.js",
    furry_wolfKnight_attachables: "furry_wolfKnight_attachables-DlexzEPj.js",
    furry_wolfKnight_tail: "furry_wolfKnight_tail-CLDJgRyA.js",
    general_attachable: "general_attachable-B38Zkbxt.js",
    highSociety_set_1_attachable: "highSociety_set_1_attachable-BhHGW_-X.js",
    highSociety_set_2_attachable: "highSociety_set_2_attachable-XdLXmv9U.js",
    highSociety_set_3_attachable: "highSociety_set_3_attachable-BUXJVKdz.js",
    highSociety_set_4_attachable: "highSociety_set_4_attachable-wG9T_v62.js",
    ice_wings_attachable: "ice_wings_attachable-NslsKcNu.js",
    medieval_set_1_attachable: "medieval_set_1_attachable-CnkBPMNP.js",
    medieval_set_2_attachable: "medieval_set_2_attachable-BmLmYDGz.js",
    medieval_set_3_attachable: "medieval_set_3_attachable-CLnfMgtF.js",
    medieval_set_4_attachable: "medieval_set_4_attachable-D2HyrLwU.js",
    minotaur: "minotaur-Dy1EuG2T.js",
    monster_hunter_lorenzo_attachable: "monster_hunter_lorenzo_attachable-BMKPy9OI.js",
    npc_pig_head: "npc_pig_head-CngznHh_.js",
    painter_spencer_attachable: "painter_spencer_attachable-cqRFLjkP.js",
    pig_napoleon: "pig_napoleon-D7Sylz0Y.js",
    pig_worker_attachable: "pig_worker_attachable-CkjxsPfa.js",
    piggy_banker_head: "piggy_banker_head-CW7Pcqni.js",
    portal_mage_hat: "portal_mage_hat-z7yI3O0H.js",
    rabbit_aristocrat_attachable: "rabbit_aristocrat_attachable-DedAxswK.js",
    skis_attachable: "skis_attachable-DGylar0f.js",
    spring_set_1_attachable: "spring_set_1_attachable-B1iBtjsQ.js",
    spring_set_2_attachable: "spring_set_2_attachable-BZ0cJYrk.js",
    spring_set_3_attachable: "spring_set_3_attachable-Ba6D5SXC.js",
    spring_set_4_attachable: "spring_set_4_attachable-C02eyqIn.js",
    tentacle_guy_attachable: "tentacle_guy_attachable-B0EuVIki.js",
    tentacle_guy_fisherman_attachable: "tentacle_guy_fisherman_attachable-rLwNDFYB.js",
    trader_cowl_black: "trader_cowl_black-UE13n9B9.js",
    trader_cowl_blue: "trader_cowl_blue-UE13n9B9.js",
    ugly_sweater_attachable: "ugly_sweater_attachable-D7vE9Wzb.js",
    wolf_in_suit_attachable: "wolf_in_suit_attachable-DQf2tw2Z.js",
    wolf_security: "wolf_security-Ccg1mdp4.js",
    y2k_set_1_attachable: "y2k_set_1_attachable-D3JQLrsh.js",
    y2k_set_2_attachable: "y2k_set_2_attachable-B0xOWeX1.js",
    y2k_set_3_attachable: "y2k_set_3_attachable-stDOO8yo.js",
    y2k_set_4_attachable: "y2k_set_4_attachable-B_OJYZ0H.js"
  };
  async function refreshAttachableChunkMap() {
    try {
      const page = await fetch("https://bloxdhub.com/bloxd-skin", {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
        }
      }).then((r) => r.ok ? r.text() : "");
      const skinScript = page.match(/bloxd-skin-[A-Za-z0-9_-]+\.js/)?.[0];
      if (!skinScript) return;
      const skinJs = await fetch(`https://bloxdhub.com/build/assets/${skinScript}`).then(
        (r) => r.ok ? r.text() : ""
      );
      const wardrobeScript = skinJs.match(/wardrobe-[A-Za-z0-9_-]+\.js/)?.[0];
      if (!wardrobeScript) return;
      const wardrobeJs = await fetch(`https://bloxdhub.com/build/assets/${wardrobeScript}`).then(
        (r) => r.ok ? r.text() : ""
      );
      const matches = [
        ...wardrobeJs.matchAll(
          /"\.\.\/\.\.\/data\/bloxd-pfp-models\/([^"]+)\.json":\(\)=>a\(\(\)=>import\("\.\/([^"]+)"\)/g
        )
      ];
      if (matches.length > 0) {
        const nextMap = {};
        for (const m of matches) nextMap[m[1]] = m[2];
        attachChunkMap = nextMap;
      }
    } catch {
    }
  }
  function parseAttachableModule(jsSource) {
    if (/\b(?:import|require|process|globalThis|fetch|Function|eval)\b/.test(jsSource)) {
      return null;
    }
    const exportMatch = jsSource.match(/export\s*\{\s*([a-zA-Z0-9_$]+)\s+as\s+default\s*\}\s*;?\s*$/);
    if (!exportMatch) return null;
    const body = jsSource.slice(0, exportMatch.index);
    const wrapped = `(function(){ ${body}; return ${exportMatch[1]}; })()`;
    const parsed = vm.runInNewContext(wrapped, /* @__PURE__ */ Object.create(null), { timeout: 250 });
    if (!parsed || typeof parsed !== "object") return null;
    return parsed;
  }
  async function loadBloxdAttachableModel(modelName) {
    if (bloxdAttachModelCache.has(modelName)) {
      return bloxdAttachModelCache.get(modelName);
    }
    let chunkFile = attachChunkMap[modelName];
    if (!chunkFile) {
      await refreshAttachableChunkMap();
      chunkFile = attachChunkMap[modelName];
    }
    if (!chunkFile) return null;
    let resp = await fetch(`https://bloxdhub.com/build/assets/${chunkFile}`, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
      }
    }).catch(() => null);
    if (!resp || !resp.ok) {
      await refreshAttachableChunkMap();
      chunkFile = attachChunkMap[modelName];
      if (!chunkFile) return null;
      resp = await fetch(`https://bloxdhub.com/build/assets/${chunkFile}`, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
        }
      }).catch(() => null);
    }
    if (!resp || !resp.ok) return null;
    const jsText = await resp.text();
    const parsed = parseAttachableModule(jsText);
    if (!parsed) return null;
    setBoundedMap(bloxdAttachModelCache, modelName, parsed, MAX_BLOXD_ATTACH_MODEL_CACHE);
    return parsed;
  }
  app.get("/api/bloxd/attachable-tex/:filename", async (req, res) => {
    const rawName = String(req.params.filename || "").replace(/\.png$/i, "");
    if (!/^[a-zA-Z0-9_-]+$/.test(rawName)) {
      res.status(400).send("Invalid texture name");
      return;
    }
    const cachedBuf = bloxdAttachTexCache.get(rawName);
    if (cachedBuf) {
      res.setHeader("Content-Type", "image/png");
      res.setHeader("Cache-Control", "public, max-age=86400");
      res.send(cachedBuf);
      return;
    }
    try {
      const resp = await fetch(
        `https://bloxdhub.com/images/bloxd-pfp/attachables/${encodeURIComponent(rawName)}.png`,
        {
          headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
          }
        }
      );
      if (!resp.ok) {
        res.status(404).send("Attachable texture not found");
        return;
      }
      const buf = Buffer.from(await resp.arrayBuffer());
      setBoundedTexCache(rawName, buf);
      res.setHeader("Content-Type", "image/png");
      res.setHeader("Cache-Control", "public, max-age=86400");
      res.send(buf);
    } catch {
      res.status(502).send("Failed to load attachable texture");
    }
  });
  app.get("/api/bloxd/player", async (req, res) => {
    const raw = String(req.query.input || req.query.player || "").trim();
    const playerName = extractBloxdPlayerName(raw);
    if (!playerName) {
      res.status(400).json({
        error: "Enter a valid Bloxd player name or link like bloxd.io/player/PlayerName."
      });
      return;
    }
    const cacheKey = playerName.toLowerCase();
    const cached = bloxdLookCache.get(cacheKey);
    if (cached) {
      if (Date.now() - cached.ts < 10 * 6e4) {
        res.json(cached.payload);
        return;
      }
      bloxdLookCache.delete(cacheKey);
    }
    try {
      const fetchLookWithRetry = async () => {
        let lastErr;
        let lastResp = null;
        for (let attempt = 0; attempt < 2; attempt++) {
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), 9e3);
          try {
            const resp = await fetch(
              `https://bloxdhub.com/api/bloxd-pfp/look?player=${encodeURIComponent(playerName)}`,
              {
                headers: {
                  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
                  Accept: "application/json"
                },
                signal: ctrl.signal
              }
            );
            clearTimeout(timer);
            lastResp = resp;
            if (resp.ok || resp.status >= 400 && resp.status < 500 && resp.status !== 429) {
              return resp;
            }
          } catch (err) {
            clearTimeout(timer);
            lastErr = err;
          }
          if (attempt === 0) {
            await new Promise((r) => setTimeout(r, 350));
          }
        }
        if (lastResp) return lastResp;
        throw lastErr;
      };
      const profileCtrl = new AbortController();
      const profileTimer = setTimeout(() => profileCtrl.abort(), 3200);
      const [lookResp, profileResp] = await Promise.all([
        fetchLookWithRetry(),
        fetch(`https://bloxd.io/player/${encodeURIComponent(playerName)}`, {
          headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
          },
          signal: profileCtrl.signal
        }).then(async (r) => r.ok ? r.text().catch(() => "") : "").catch(() => "").finally(() => clearTimeout(profileTimer))
      ]);
      const lookJson = await lookResp.json().catch(() => ({}));
      if (!lookResp.ok || !lookJson?.data?.name || !lookJson?.data?.cosmetics) {
        if (lookResp.status >= 500 || lookResp.status === 429) {
          res.status(502).json({
            error: `Bloxd skin lookup service is temporarily busy. Please click Retry in a moment.`
          });
          return;
        }
        res.status(404).json({
          error: lookJson?.message || `No Bloxd.io player found for "${playerName}". Check the link or spelling.`
        });
        return;
      }
      const canonicalName = lookJson.data.name;
      let bloxdProfileUrl = `https://bloxd.io/player/${encodeURIComponent(canonicalName)}`;
      if (profileResp) {
        const ogMatch = profileResp.match(
          /property="og:url"\s+content="(https:\/\/bloxd\.io\/player\/[^"]+)"/i
        );
        if (ogMatch && ogMatch[1]) {
          bloxdProfileUrl = ogMatch[1];
        }
      }
      const cosTable = getBloxdCosmeticsTable();
      const rawCosmetics = lookJson.data.cosmetics;
      const tiles = [];
      let attachHint = {};
      const attachSpecs = [];
      if (cosTable) {
        const headEntry = cosTable.cosmetics.head?.[rawCosmetics.head];
        const merged = {
          ...headEntry?.p ?? {},
          ...rawCosmetics
        };
        const resolved = {};
        for (const cat of Object.keys(cosTable.cosmetics)) {
          const val = merged[cat];
          const entry = val !== void 0 ? cosTable.cosmetics[cat]?.[val] : void 0;
          resolved[cat] = entry ?? cosTable.cosmetics[cat]?.[cosTable.defaults[cat]] ?? {};
        }
        for (const layer of [...cosTable.layers].reverse()) {
          const entry = resolved[layer];
          const noneEntry = cosTable.cosmetics[layer]?.[`${layer}_none`];
          const tileIdx = entry?.a ?? noneEntry?.a;
          if (typeof tileIdx === "number" && Number.isInteger(tileIdx)) {
            tiles.push(tileIdx);
          }
        }
        for (const cat of Object.keys(cosTable.cosmetics)) {
          const mList = resolved[cat]?.m;
          if (Array.isArray(mList)) {
            for (const mItem of mList) {
              if (Array.isArray(mItem) && typeof mItem[0] === "string" && typeof mItem[1] === "string") {
                attachSpecs.push(mItem);
              }
            }
          }
        }
        const hatM = resolved.hat?.m;
        if (Array.isArray(hatM) && Array.isArray(hatM[0]) && Array.isArray(hatM[0][3])) {
          const [r, g, b] = hatM[0][3];
          attachHint.hatColor = `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("")}`;
        }
        if (rawCosmetics.back && rawCosmetics.back !== "back_none") {
          attachHint.backType = rawCosmetics.back;
        }
      }
      const uniqueModels = [...new Set(attachSpecs.map((s) => s[0]))];
      await Promise.all(uniqueModels.map((mn) => loadBloxdAttachableModel(mn).catch(() => null)));
      const attachParts = attachSpecs.map(([modelName, meshKey, textureName, tint]) => {
        const modelDict = bloxdAttachModelCache.get(modelName);
        const meshDef = modelDict?.[meshKey];
        if (!meshDef || !Array.isArray(meshDef.parts)) return null;
        return {
          bone: meshDef.bone,
          textureName,
          textureUrl: `/api/bloxd/attachable-tex/${encodeURIComponent(textureName)}.png`,
          tint: Array.isArray(tint) && tint.length >= 3 ? tint.slice(0, 3) : void 0,
          parts: meshDef.parts
        };
      }).filter((x) => x !== null);
      const cosmeticLabels = {};
      if (cosTable) {
        const headEntry = cosTable.cosmetics.head?.[rawCosmetics.head];
        const mergedForLabels = {
          ...cosTable.defaults,
          ...headEntry?.p ?? {},
          ...rawCosmetics
        };
        for (const cat of Object.keys(cosTable.cosmetics)) {
          const val = mergedForLabels[cat] ?? cosTable.defaults[cat];
          const entry = cosTable.cosmetics[cat]?.[val];
          cosmeticLabels[cat] = formatBloxdCosmeticLabel(cat, val, entry);
        }
      }
      const payload = {
        name: canonicalName,
        profileUrl: bloxdProfileUrl,
        cosmetics: rawCosmetics,
        cosmeticLabels,
        ranks: Array.isArray(lookJson.data.ranks) ? lookJson.data.ranks : [],
        tiles,
        tileSize: cosTable?.tile ?? 64,
        columns: cosTable?.columns ?? 32,
        atlasUrl: "/assets/bloxd-player-atlas.png",
        attachHint,
        attachParts
      };
      const nowTs = Date.now();
      for (const [k, v] of bloxdLookCache.entries()) {
        if (nowTs - v.ts >= 10 * 6e4) bloxdLookCache.delete(k);
      }
      setBoundedMap(bloxdLookCache, cacheKey, { ts: nowTs, payload }, MAX_BLOXD_LOOK_CACHE);
      res.json(payload);
    } catch (err) {
      console.error("Bloxd player lookup failed:", err);
      res.status(502).json({
        error: "Could not reach Bloxd.io player service right now. Please try again."
      });
    }
  });
  function formatBloxdCosmeticLabel(category, id, entry) {
    if (!id || id === `${category}_none`) return "None";
    const meshModel = entry?.m?.[0]?.[0];
    const texModel = entry?.m?.[0]?.[2];
    const rawModel = texModel || meshModel;
    if (rawModel && typeof rawModel === "string") {
      const cleaned = rawModel.replace(/_attachable$/i, "").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
      const suffixMatch = id.match(/(\d+(?:_\d+)*)$/);
      if (suffixMatch) {
        return `${cleaned} (${suffixMatch[1].replace(/_/g, "-")})`;
      }
      return cleaned;
    }
    const stripped = id.startsWith(`${category}_`) ? id.slice(category.length + 1) : id;
    const catName = category.charAt(0).toUpperCase() + category.slice(1);
    if (/^\d+(_\d+)*$/.test(stripped)) {
      return `${catName} ${stripped.replace(/_/g, "-")}`;
    }
    return stripped.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  }
  async function resolveBloxdCosmeticsPayload(rawCosmetics) {
    const cosTable = getBloxdCosmeticsTable();
    const tiles = [];
    const attachHint = {};
    const attachSpecs = [];
    const normalizedCosmetics = {};
    const labels = {};
    if (cosTable) {
      const requestedHead = rawCosmetics.head;
      const headEntry = requestedHead ? cosTable.cosmetics.head?.[requestedHead] : void 0;
      const merged = {
        ...cosTable.defaults,
        ...headEntry?.p ?? {},
        ...rawCosmetics
      };
      const resolved = {};
      for (const cat of Object.keys(cosTable.cosmetics)) {
        const requestedId = merged[cat];
        const validId = requestedId !== void 0 && cosTable.cosmetics[cat]?.[requestedId] !== void 0 ? requestedId : cosTable.defaults[cat];
        normalizedCosmetics[cat] = validId;
        const entry = cosTable.cosmetics[cat]?.[validId];
        resolved[cat] = entry ?? {};
        labels[cat] = formatBloxdCosmeticLabel(cat, validId, entry);
      }
      for (const layer of [...cosTable.layers].reverse()) {
        const entry = resolved[layer];
        const noneEntry = cosTable.cosmetics[layer]?.[`${layer}_none`];
        const tileIdx = entry?.a ?? noneEntry?.a;
        if (typeof tileIdx === "number" && Number.isInteger(tileIdx)) {
          tiles.push(tileIdx);
        }
      }
      for (const cat of Object.keys(cosTable.cosmetics)) {
        const mList = resolved[cat]?.m;
        if (Array.isArray(mList)) {
          for (const mItem of mList) {
            if (Array.isArray(mItem) && typeof mItem[0] === "string" && typeof mItem[1] === "string") {
              attachSpecs.push(mItem);
            }
          }
        }
      }
      const hatM = resolved.hat?.m;
      if (Array.isArray(hatM) && Array.isArray(hatM[0]) && Array.isArray(hatM[0][3])) {
        const [r, g, b] = hatM[0][3];
        attachHint.hatColor = `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("")}`;
      }
      if (normalizedCosmetics.back && normalizedCosmetics.back !== "back_none") {
        attachHint.backType = normalizedCosmetics.back;
      }
    }
    const uniqueModels = [...new Set(attachSpecs.map((s) => s[0]))];
    await Promise.all(uniqueModels.map((mn) => loadBloxdAttachableModel(mn).catch(() => null)));
    const attachParts = attachSpecs.map(([modelName, meshKey, textureName, tint]) => {
      const modelDict = bloxdAttachModelCache.get(modelName);
      const meshDef = modelDict?.[meshKey];
      if (!meshDef || !Array.isArray(meshDef.parts)) return null;
      return {
        bone: meshDef.bone,
        textureName,
        textureUrl: `/api/bloxd/attachable-tex/${encodeURIComponent(textureName)}.png`,
        tint: Array.isArray(tint) && tint.length >= 3 ? tint.slice(0, 3) : void 0,
        parts: meshDef.parts
      };
    }).filter((x) => x !== null);
    return {
      cosmetics: normalizedCosmetics,
      labels,
      tiles,
      tileSize: cosTable?.tile ?? 64,
      columns: cosTable?.columns ?? 32,
      atlasUrl: "/assets/bloxd-player-atlas.png",
      attachHint,
      attachParts
    };
  }
  let cachedCosmeticsCatalogPayload = null;
  app.get("/api/bloxd/cosmetics", (_req, res) => {
    const cosTable = getBloxdCosmeticsTable();
    if (!cosTable) {
      res.status(503).json({ error: "Bloxd cosmetics catalog is unavailable." });
      return;
    }
    if (!cachedCosmeticsCatalogPayload) {
      const categories = Object.keys(cosTable.cosmetics);
      const items = {};
      let total = 0;
      for (const cat of categories) {
        const catMap = cosTable.cosmetics[cat] || {};
        items[cat] = Object.entries(catMap).map(([id, rawEntry]) => {
          const entry = rawEntry;
          total += 1;
          let tintHex;
          const tint = entry?.m?.[0]?.[3];
          if (Array.isArray(tint) && tint.length >= 3) {
            tintHex = `#${tint.slice(0, 3).map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("")}`;
          }
          return {
            id,
            label: formatBloxdCosmeticLabel(cat, id, entry),
            ...typeof entry?.a === "number" ? { a: entry.a } : {},
            ...Array.isArray(entry?.m) && entry.m.length > 0 ? { hasMesh: true } : {},
            ...tintHex ? { tintHex } : {},
            ...entry?.p ? { preset: entry.p } : {}
          };
        });
      }
      cachedCosmeticsCatalogPayload = {
        tileSize: cosTable.tile ?? 64,
        columns: cosTable.columns ?? 32,
        atlasUrl: "/assets/bloxd-player-atlas.png",
        layers: cosTable.layers,
        defaults: cosTable.defaults,
        categories,
        total,
        items
      };
    }
    res.json(cachedCosmeticsCatalogPayload);
  });
  app.post("/api/bloxd/cosmetics/resolve", async (req, res) => {
    const incoming = req.body?.cosmetics;
    if (!incoming || typeof incoming !== "object" || Array.isArray(incoming)) {
      res.status(400).json({ error: "Provide a cosmetics object." });
      return;
    }
    const sanitized = {};
    for (const [k, v] of Object.entries(incoming)) {
      if (typeof k === "string" && typeof v === "string" && k.length <= 32 && v.length <= 64) {
        sanitized[k] = v;
      }
    }
    try {
      const payload = await resolveBloxdCosmeticsPayload(sanitized);
      res.json(payload);
    } catch (err) {
      console.error("Cosmetics resolve failed:", err);
      res.status(502).json({ error: "Could not resolve Bloxd cosmetics right now." });
    }
  });
  app.get("/api/auth/status", (_req, res) => {
    const owner = store.users.find((u) => u.username.toLowerCase() === "zayrobangladeshyt");
    res.json({
      zayroNeedsSetup: !owner?.passwordHash,
      persistenceMode: REDIS_URL && REDIS_TOKEN ? "redis+disk" : "disk-only"
    });
  });
  app.get("/api/auth/me", (req, res) => {
    const auth = extractAuth(req);
    if (!auth) {
      res.status(401).json({ error: "Not authenticated." });
      return;
    }
    res.json({ token: auth.token, user: toPublicUser(auth.user) });
  });
  app.post("/api/auth/claim-zayro", async (req, res) => {
    try {
      const owner = store.users.find((u) => u.username.toLowerCase() === "zayrobangladeshyt");
      if (!owner) {
        res.status(404).json({ error: "Owner account not initialized." });
        return;
      }
      if (owner.passwordHash) {
        res.status(409).json({ error: "Owner password is already configured. Please sign in." });
        return;
      }
      const name = String(req.body?.name || "ZayroYT").trim().slice(0, 40);
      const password = String(req.body?.password || "");
      if (name.length < 2) {
        res.status(400).json({ error: "Display name must be at least 2 characters." });
        return;
      }
      if (password.length < 6 || password.length > 72) {
        res.status(400).json({ error: "Password must be between 6 and 72 characters." });
        return;
      }
      owner.name = name;
      owner.passwordHash = await hashPasswordAsync(password);
      await flushPersistAsync();
      const token = signToken(owner.id);
      setSessionCookie(req, res, token);
      res.json({ token, user: toPublicUser(owner) });
    } catch (err) {
      console.error("claim-zayro error:", err);
      res.status(500).json({ error: "Could not configure owner account right now. Please retry." });
    }
  });
  app.post("/api/auth/register", async (req, res) => {
    try {
      const name = String(req.body?.name || "").trim();
      const username = String(req.body?.username || "").trim();
      const password = String(req.body?.password || "");
      const avatarBase64 = typeof req.body?.avatarBase64 === "string" ? req.body.avatarBase64.trim() : "";
      if (name.length < 2 || name.length > 40) {
        res.status(400).json({ error: "Display Name must be 2 to 40 characters." });
        return;
      }
      if (!/^[a-zA-Z0-9_.-]{3,24}$/.test(username)) {
        res.status(400).json({ error: "Username must be 3-24 characters (letters, numbers, _, ., -)." });
        return;
      }
      if (username.toLowerCase() === "zayrobangladeshyt") {
        res.status(403).json({ error: "Username ZayroBangladeshYT is reserved for the studio owner." });
        return;
      }
      if (password.length < 6 || password.length > 72) {
        res.status(400).json({ error: "Password must be 6 to 72 characters." });
        return;
      }
      if (store.users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
        res.status(409).json({ error: "That username is already taken." });
        return;
      }
      if (store.users.some((u) => u.name.toLowerCase() === name.toLowerCase())) {
        res.status(409).json({ error: "That Display Name is already taken." });
        return;
      }
      if (avatarBase64 && !isSafeImageRef(avatarBase64)) {
        res.status(400).json({ error: "Invalid profile picture format." });
        return;
      }
      const passwordHash = await hashPasswordAsync(password);
      if (store.users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
        res.status(409).json({ error: "That username is already taken." });
        return;
      }
      if (store.users.some((u) => u.name.toLowerCase() === name.toLowerCase())) {
        res.status(409).json({ error: "That Display Name is already taken." });
        return;
      }
      const newUser = {
        id: `user-${crypto2.randomUUID()}`,
        name,
        username,
        bio: "Bloxd.io player at Zayro Studio",
        avatarUrl: avatarBase64 || "/assets/aistudio/zayro_creator_avatar_1795684117884_dcae0a0b.jpg",
        isOwner: false,
        rankIds: [],
        xp: 50,
        trophies: ["First Login"],
        downloadsCount: 0,
        messagesSentCount: 0,
        bestMiniGameScore: 0,
        bestMelonScore: 0,
        savedVideoIds: [],
        downloadedPackIds: [],
        followerIds: [],
        followingIds: [],
        socialLinks: {},
        joinDate: (/* @__PURE__ */ new Date()).toISOString(),
        passwordHash
      };
      store.users.push(newUser);
      await flushPersistAsync();
      const pub = toPublicUser(newUser);
      broadcastAll("member:joined", pub);
      const token = signToken(newUser.id);
      setSessionCookie(req, res, token);
      res.status(201).json({ token, user: pub });
    } catch (err) {
      console.error("register error:", err);
      res.status(500).json({ error: "Could not create account right now. Please try again." });
    }
  });
  app.post("/api/auth/login", async (req, res) => {
    try {
      const username = String(req.body?.username || "").trim();
      const password = String(req.body?.password || "");
      const optionalName = typeof req.body?.name === "string" ? req.body.name.trim() : "";
      const user = store.users.find((u) => u.username.toLowerCase() === username.toLowerCase());
      if (!user) {
        res.status(401).json({ error: "Invalid username or password." });
        return;
      }
      if (!user.passwordHash) {
        res.status(400).json({
          error: "Owner password is not set yet. Open the Zayro Setup tab to set your password."
        });
        return;
      }
      const valid = await verifyPasswordAsync(password, user.passwordHash);
      if (!valid) {
        res.status(401).json({ error: "Invalid username or password." });
        return;
      }
      if (optionalName.length >= 2 && optionalName.length <= 40 && !store.users.some(
        (u) => u.id !== user.id && u.name.toLowerCase() === optionalName.toLowerCase()
      )) {
        user.name = optionalName;
        schedulePersist();
      }
      const token = signToken(user.id);
      setSessionCookie(req, res, token);
      res.json({ token, user: toPublicUser(user) });
    } catch (err) {
      console.error("login error:", err);
      res.status(500).json({ error: "Could not sign in right now. Please try again." });
    }
  });
  app.post("/api/auth/logout", (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });
  app.get("/api/bootstrap", requireAuth, (req, res) => {
    const user = toPublicUser(req.authUser);
    const perms = getPermissionsForUser(user);
    const isPrivileged = user.isOwner || perms.isAdmin || perms.canApprove;
    const accessibleGroups = store.chatGroups.filter((g) => canUserAccessChatGroup(g, user));
    const accessibleRoomIds = new Set(accessibleGroups.map((g) => g.id));
    res.json({
      user,
      members: store.users.map(toPublicUser),
      ranks: store.ranks,
      posts: store.posts,
      chatGroups: accessibleGroups,
      messages: store.messages.filter((m) => accessibleRoomIds.has(m.roomId)),
      packs: store.packs.filter((p) => p.status === "approved" || p.authorId === user.id || isPrivileged).map(({ storedFileToken: _tok, ...pub }) => pub),
      videos: store.videos.filter(
        (v) => v.status === "approved" || v.authorId === user.id || isPrivileged
      ),
      leaderboard: store.leaderboard,
      melonLeaderboard: store.melonLeaderboard,
      notifications: filterNotificationsForUser(user),
      giveaway: store.giveaway,
      spinWheels: store.spinWheels,
      wikiArticles: store.wikiArticles.filter(
        (w) => w.status === "approved" || w.authorId === user.id || isPrivileged || perms.canModerate
      ),
      youtuberApplications: store.youtuberApplications.filter(
        (a) => a.userId === user.id || isPrivileged
      ),
      textureGenApplications: store.textureGenApplications.filter(
        (a) => a.userId === user.id || isPrivileged
      ),
      meetingRooms: store.meetingRooms,
      meetingParticipants: getMeetingSnapshot(),
      liveStreams: getPublicLiveStreams(),
      customGames: store.customGames,
      removedGameIds: store.removedGameIds,
      socialItems: store.socialItems,
      savedAnimations: user.isOwner || perms.isAdmin ? store.savedAnimations : []
    });
  });
  app.post("/api/live/start", requireAuth, (req, res) => {
    const user = req.authUser;
    const title = String(req.body?.title || "").trim();
    const description = String(req.body?.description || "").trim().slice(0, 300);
    const thumbnailBase64 = typeof req.body?.thumbnailBase64 === "string" ? req.body.thumbnailBase64.trim() : "";
    const thumbnailUrl = typeof req.body?.thumbnailUrl === "string" ? req.body.thumbnailUrl.trim() : "";
    const sourceMode = req.body?.sourceMode === "camera" ? "camera" : "screen";
    const requestedSocketId = typeof req.body?.socketId === "string" ? req.body.socketId.trim() : "";
    if (title.length < 2 || title.length > 90) {
      res.status(400).json({ error: "Stream title must be 2 to 90 characters." });
      return;
    }
    let resolvedThumb = "/assets/aistudio/zayro_studio_banner_1795684114923_bdf02662.jpg";
    if (thumbnailBase64) {
      if (!isSafeImageRef(thumbnailBase64)) {
        res.status(400).json({ error: "Invalid thumbnail image format." });
        return;
      }
      resolvedThumb = thumbnailBase64;
    } else if (thumbnailUrl) {
      if (!isSafeImageRef(thumbnailUrl)) {
        res.status(400).json({ error: "Invalid thumbnail URL." });
        return;
      }
      resolvedThumb = thumbnailUrl;
    }
    for (const existing of liveStreamsMap.values()) {
      if (existing.streamerId === user.id && existing.status === "live") {
        endLiveStreamWithRemoval(existing);
      }
    }
    let streamerSocketId = null;
    if (requestedSocketId) {
      const candidate = wsClients.get(requestedSocketId);
      if (candidate && candidate.userId === user.id) {
        streamerSocketId = candidate.socketId;
        candidate.broadcastStreamId = null;
      }
    }
    if (!streamerSocketId) {
      for (const meta of wsClients.values()) {
        if (meta.userId === user.id) {
          streamerSocketId = meta.socketId;
          break;
        }
      }
    }
    const stream = {
      id: `live-${crypto2.randomUUID()}`,
      streamerId: user.id,
      streamerName: user.name,
      streamerUsername: user.username,
      streamerAvatarUrl: user.avatarUrl,
      streamerSocketId,
      title,
      description,
      thumbnailUrl: resolvedThumb,
      sourceMode,
      status: "live",
      startedAt: (/* @__PURE__ */ new Date()).toISOString(),
      comments: [],
      viewers: /* @__PURE__ */ new Set()
    };
    liveStreamsMap.set(stream.id, stream);
    if (streamerSocketId) {
      const meta = wsClients.get(streamerSocketId);
      if (meta) meta.broadcastStreamId = stream.id;
    }
    const pub = toPublicLiveStream(stream);
    broadcastAll("live:started", pub);
    res.status(201).json({ stream: pub });
  });
  app.post("/api/live/:id/end", requireAuth, (req, res) => {
    const user = req.authUser;
    const stream = liveStreamsMap.get(String(req.params.id));
    if (!stream) {
      res.status(404).json({ error: "Live stream not found." });
      return;
    }
    const perms = getPermissionsForUser(user);
    const canEnd = stream.streamerId === user.id || user.isOwner || perms.isAdmin || perms.canModerate;
    if (!canEnd) {
      res.status(403).json({ error: "Only the streamer or a moderator can end this live stream." });
      return;
    }
    if (stream.streamerSocketId) {
      const hostMeta = wsClients.get(stream.streamerSocketId);
      if (hostMeta && hostMeta.broadcastStreamId === stream.id) {
        hostMeta.broadcastStreamId = null;
      }
    }
    endLiveStreamWithRemoval(stream);
    res.json({ stream: toPublicLiveStream(stream) });
  });
  app.post("/api/live/:id/comments", requireAuth, (req, res) => {
    const user = req.authUser;
    const stream = liveStreamsMap.get(String(req.params.id));
    if (!stream) {
      res.status(404).json({ error: "Live stream not found." });
      return;
    }
    if (stream.status === "ended") {
      res.status(400).json({ error: "This live stream has already ended." });
      return;
    }
    const text = String(req.body?.text || "").trim().slice(0, 300);
    if (!text) {
      res.status(400).json({ error: "Comment cannot be empty." });
      return;
    }
    const comment = {
      id: `lcomment-${crypto2.randomUUID()}`,
      streamId: stream.id,
      userId: user.id,
      name: user.name,
      username: user.username,
      avatarUrl: user.avatarUrl,
      text,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    stream.comments.push(comment);
    if (stream.comments.length > 200) {
      stream.comments = stream.comments.slice(-200);
    }
    broadcastAll("live:comment", { streamId: stream.id, comment });
    res.status(201).json({ comment });
  });
  app.patch("/api/profile/me", requireAuth, (req, res) => {
    const user = req.authUser;
    const name = String(req.body?.name ?? user.name).trim();
    const bio = String(req.body?.bio ?? user.bio).trim().slice(0, 280);
    const avatarBase64 = typeof req.body?.avatarBase64 === "string" ? req.body.avatarBase64.trim() : "";
    const avatarUrl = typeof req.body?.avatarUrl === "string" ? req.body.avatarUrl.trim() : "";
    if (name.length < 2 || name.length > 40) {
      res.status(400).json({ error: "Display Name must be 2 to 40 characters." });
      return;
    }
    if (store.users.some((u) => u.id !== user.id && u.name.toLowerCase() === name.toLowerCase())) {
      res.status(409).json({ error: "That Display Name is already taken." });
      return;
    }
    if (avatarBase64) {
      if (!isSafeImageRef(avatarBase64)) {
        res.status(400).json({ error: "Invalid avatar image." });
        return;
      }
      user.avatarUrl = avatarBase64;
    } else if (avatarUrl && isSafeImageRef(avatarUrl)) {
      user.avatarUrl = avatarUrl;
    }
    if (req.body?.socialLinks !== void 0) {
      const sanitized = sanitizeSocialLinks(req.body.socialLinks);
      if (sanitized.error) {
        res.status(400).json({ error: sanitized.error });
        return;
      }
      user.socialLinks = sanitized.value ?? {};
    }
    user.name = name;
    user.bio = bio;
    normalizeStoredUser(user);
    schedulePersist();
    const pub = toPublicUser(user);
    broadcastAll("member:updated", pub);
    res.json({ user: pub });
  });
  app.post("/api/users/:id/follow", requireAuth, (req, res) => {
    const user = normalizeStoredUser(req.authUser);
    const targetId = String(req.params.id || "").trim();
    if (!targetId) {
      res.status(400).json({ error: "Target player ID is required." });
      return;
    }
    if (targetId === user.id) {
      res.status(400).json({ error: "You cannot follow yourself." });
      return;
    }
    const target = store.users.find((u) => u.id === targetId);
    if (!target) {
      res.status(404).json({ error: "Player not found." });
      return;
    }
    normalizeStoredUser(target);
    const alreadyFollowing = user.followingIds.includes(target.id);
    if (alreadyFollowing) {
      user.followingIds = user.followingIds.filter((id) => id !== target.id);
      target.followerIds = target.followerIds.filter((id) => id !== user.id);
    } else {
      user.followingIds = [...user.followingIds, target.id];
      if (!target.followerIds.includes(user.id)) {
        target.followerIds = [...target.followerIds, user.id];
      }
    }
    schedulePersist();
    const pubUser = toPublicUser(user);
    const pubTarget = toPublicUser(target);
    broadcastAll("member:updated", pubUser);
    broadcastAll("member:updated", pubTarget);
    res.json({
      following: !alreadyFollowing,
      user: pubUser,
      targetUser: pubTarget
    });
  });
  app.post("/api/profile/activity", requireAuth, (req, res) => {
    const user = req.authUser;
    const body = req.body ?? {};
    if (Array.isArray(body.trophies)) {
      for (const t of body.trophies) {
        if (typeof t === "string" && t.length <= 60 && !user.trophies.includes(t)) {
          if (user.trophies.length < 20) user.trophies.push(t);
        }
      }
    }
    if (typeof body.xpDelta === "number" && Number.isFinite(body.xpDelta)) {
      const safeDelta = Math.max(0, Math.min(500, Math.floor(body.xpDelta)));
      user.xp = Math.min(1e6, user.xp + safeDelta);
    }
    if (Array.isArray(body.savedVideoIds)) {
      user.savedVideoIds = body.savedVideoIds.filter((x) => typeof x === "string").slice(0, 50);
    }
    if (Array.isArray(body.downloadedPackIds)) {
      user.downloadedPackIds = body.downloadedPackIds.filter((x) => typeof x === "string").slice(0, 100);
    }
    if (typeof body.bestMiniGameScore === "number" && Number.isFinite(body.bestMiniGameScore)) {
      user.bestMiniGameScore = Math.max(
        user.bestMiniGameScore,
        Math.min(1e6, Math.floor(body.bestMiniGameScore))
      );
    }
    if (typeof body.bestMelonScore === "number" && Number.isFinite(body.bestMelonScore)) {
      user.bestMelonScore = Math.max(
        user.bestMelonScore ?? 0,
        Math.min(1e6, Math.floor(body.bestMelonScore))
      );
    }
    if (body.incrementMessages) {
      user.messagesSentCount = Math.min(1e5, user.messagesSentCount + 1);
    }
    if (body.incrementDownloads) {
      user.downloadsCount = Math.min(1e5, user.downloadsCount + 1);
    }
    schedulePersist();
    const pub = toPublicUser(user);
    broadcastAll("member:updated", pub);
    res.json({ user: pub });
  });
  app.post("/api/posts", requireAuth, (req, res) => {
    const user = req.authUser;
    if (!user.isOwner && user.username.toLowerCase() !== "zayrobangladeshyt") {
      res.status(403).json({ error: "Only the Zayro Studio owner can publish announcements." });
      return;
    }
    const perms = getPermissionsForUser(user);
    const bypassCooldown = user.isOwner || perms.isAdmin;
    if (!bypassCooldown && user.lastPostAt) {
      const elapsed = Date.now() - new Date(user.lastPostAt).getTime();
      if (elapsed < TEN_MINUTES_MS) {
        const waitSec = Math.ceil((TEN_MINUTES_MS - elapsed) / 1e3);
        res.status(429).json({ error: `Please wait ${waitSec}s before posting again.` });
        return;
      }
    }
    const text = String(req.body?.text || "").trim().slice(0, 600);
    const imageBase64 = typeof req.body?.imageBase64 === "string" ? req.body.imageBase64.trim() : "";
    const videoUploadToken = typeof req.body?.videoUploadToken === "string" ? req.body.videoUploadToken.trim() : "";
    if (!text && !imageBase64 && !videoUploadToken) {
      res.status(400).json({ error: "Post text, image, or video clip is required." });
      return;
    }
    if (imageBase64 && !isSafeImageRef(imageBase64)) {
      res.status(400).json({ error: "Invalid post image." });
      return;
    }
    let videoUrl;
    let videoFileName;
    if (videoUploadToken) {
      const tokenRecord = uploadTokens.get(videoUploadToken);
      if (!tokenRecord || tokenRecord.uploaderId !== user.id || !fs3.existsSync(tokenRecord.storedPath)) {
        res.status(400).json({ error: "Uploaded video clip expired or was not found." });
        return;
      }
      uploadTokens.delete(videoUploadToken);
      videoUrl = `/api/posts/video/${path3.basename(tokenRecord.storedPath)}`;
      videoFileName = tokenRecord.fileName;
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const post = {
      id: `post-${crypto2.randomUUID()}`,
      authorId: user.id,
      authorName: user.name,
      authorUsername: user.username,
      authorAvatarUrl: user.avatarUrl,
      text,
      imageUrl: imageBase64 || void 0,
      videoUrl,
      videoFileName,
      likes: [],
      createdAt: now
    };
    user.lastPostAt = now;
    store.posts.unshift(post);
    store.posts = store.posts.slice(0, 200);
    schedulePersist();
    broadcastAll("post:created", post);
    res.status(201).json({ post, lastPostAt: now });
  });
  app.get("/api/posts/video/:clipName", (req, res) => {
    const clipName = path3.basename(String(req.params.clipName || ""));
    if (!/^clip-[a-zA-Z0-9-]+\.(webm|mp4|mov|mkv)$/.test(clipName)) {
      res.status(404).end();
      return;
    }
    const expectedUrl = `/api/posts/video/${clipName}`;
    if (!store.posts.some((p) => p.videoUrl === expectedUrl)) {
      res.status(404).end();
      return;
    }
    const filePath = path3.resolve(UPLOADS_DIR, clipName);
    if (!filePath.startsWith(UPLOADS_DIR + path3.sep) || !fs3.existsSync(filePath)) {
      res.status(404).end();
      return;
    }
    const stat = fs3.statSync(filePath);
    const total = stat.size;
    const ext = path3.extname(clipName).toLowerCase();
    const mimeType = ext === ".mp4" ? "video/mp4" : ext === ".mov" ? "video/quicktime" : ext === ".mkv" ? "video/x-matroska" : "video/webm";
    const range = req.headers.range;
    if (range) {
      const parts = range.replace(/bytes=/, "").split("-");
      const start = Number(parts[0]);
      const end = parts[1] ? Number(parts[1]) : total - 1;
      if (Number.isNaN(start) || Number.isNaN(end) || start > end || end >= total) {
        res.status(416).setHeader("Content-Range", `bytes */${total}`).end();
        return;
      }
      res.writeHead(206, {
        "Content-Range": `bytes ${start}-${end}/${total}`,
        "Accept-Ranges": "bytes",
        "Content-Length": end - start + 1,
        "Content-Type": mimeType
      });
      fs3.createReadStream(filePath, { start, end }).pipe(res);
      return;
    }
    res.writeHead(200, {
      "Content-Length": total,
      "Accept-Ranges": "bytes",
      "Content-Type": mimeType
    });
    fs3.createReadStream(filePath).pipe(res);
  });
  app.post("/api/posts/:id/like", requireAuth, (req, res) => {
    const user = req.authUser;
    const post = store.posts.find((p) => p.id === req.params.id);
    if (!post) {
      res.status(404).json({ error: "Post not found." });
      return;
    }
    if (post.likes.includes(user.id)) {
      post.likes = post.likes.filter((id) => id !== user.id);
    } else {
      post.likes.push(user.id);
    }
    schedulePersist();
    broadcastAll("post:updated", post);
    res.json(post);
  });
  app.delete("/api/posts/:id", requireAuth, (req, res) => {
    const user = req.authUser;
    const perms = getPermissionsForUser(user);
    const idx = store.posts.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: "Post not found." });
      return;
    }
    const post = store.posts[idx];
    if (post.authorId !== user.id && !user.isOwner && !perms.isAdmin && !perms.canModerate) {
      res.status(403).json({ error: "Permission denied." });
      return;
    }
    store.posts.splice(idx, 1);
    if (post.videoUrl && post.videoUrl.startsWith("/api/posts/video/")) {
      const clipName = path3.basename(post.videoUrl);
      const filePath = path3.resolve(UPLOADS_DIR, clipName);
      if (filePath.startsWith(UPLOADS_DIR + path3.sep) && fs3.existsSync(filePath)) {
        try {
          fs3.unlinkSync(filePath);
        } catch {
        }
      }
    }
    schedulePersist();
    broadcastAll("post:deleted", post.id);
    res.json({ ok: true });
  });
  app.post("/api/videos", requireAuth, (req, res) => {
    const user = req.authUser;
    const perms = getPermissionsForUser(user);
    const title = String(req.body?.title || "").trim();
    const category = String(req.body?.category || "BedWars");
    const youtubeUrl = String(req.body?.youtubeUrl || "").trim();
    const duration = String(req.body?.duration || "10:00").trim().slice(0, 12);
    if (title.length < 3 || title.length > 90) {
      res.status(400).json({ error: "Video title must be 3 to 90 characters." });
      return;
    }
    if (!["BedWars", "Survival", "Texture Packs", "Tutorials"].includes(category)) {
      res.status(400).json({ error: "Invalid video category." });
      return;
    }
    const youtubeId = extractYoutubeId(youtubeUrl);
    if (!youtubeId) {
      res.status(400).json({ error: "Please provide a valid YouTube video URL or 11-character ID." });
      return;
    }
    const autoApprove = user.isOwner || perms.isAdmin || perms.canApprove;
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const video = {
      id: `vid-${crypto2.randomUUID()}`,
      title,
      category,
      youtubeUrl: `https://www.youtube.com/watch?v=${youtubeId}`,
      youtubeId,
      thumbnailUrl: `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`,
      duration: duration || "10:00",
      authorId: user.id,
      addedBy: user.username,
      status: autoApprove ? "approved" : "pending",
      createdAt: now
    };
    store.videos.unshift(video);
    if (autoApprove) {
      schedulePersist();
      broadcastAll("video:created", video);
    } else {
      const notif = {
        id: `notif-${crypto2.randomUUID()}`,
        type: "approval_request",
        title: `Video Approval Request \xB7 @${user.username}`,
        message: `@${user.username} submitted "${video.title}" (${video.category}).`,
        targetKind: "video",
        targetId: video.id,
        senderUserId: user.id,
        status: "pending",
        readBy: [],
        createdAt: now
      };
      store.notifications.unshift(notif);
      schedulePersist();
      broadcastAll("admin:pendingUpdated", { kind: "video", item: video }, (m) => {
        const u = store.users.find((x) => x.id === m.userId);
        if (!u) return false;
        const p = getPermissionsForUser(u);
        return u.isOwner || p.isAdmin || p.canApprove;
      });
      broadcastAll("notification:created", notif, (m) => {
        const u = store.users.find((x) => x.id === m.userId);
        if (!u) return false;
        const p = getPermissionsForUser(u);
        return u.isOwner || p.isAdmin || p.canApprove;
      });
    }
    res.status(201).json(video);
  });
  app.post("/api/ranks/youtuber-apply", requireAuth, (req, res) => {
    const user = req.authUser;
    const channelUrl = String(req.body?.channelUrl || "").trim();
    const zayroVideoUrl = String(req.body?.zayroVideoUrl || "").trim();
    const subscriberCount = Number(req.body?.subscriberCount);
    const videoViewsCount = Number(req.body?.videoViewsCount);
    if (!isValidHttpUrl(channelUrl) || !isValidHttpUrl(zayroVideoUrl)) {
      res.status(400).json({ error: "Please provide valid channel and video URLs." });
      return;
    }
    if (!Number.isFinite(subscriberCount) || subscriberCount < 500) {
      res.status(400).json({ error: "Minimum 500 subscribers required for YouTuber rank." });
      return;
    }
    if (!Number.isFinite(videoViewsCount) || videoViewsCount < 2e3) {
      res.status(400).json({ error: "Minimum 2,000 views on your Zayro Studio video required." });
      return;
    }
    if (store.youtuberApplications.some(
      (a) => a.userId === user.id && a.status === "pending"
    )) {
      res.status(409).json({ error: "You already have a pending YouTuber application." });
      return;
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const ytApp = {
      id: `ytapp-${crypto2.randomUUID()}`,
      userId: user.id,
      username: user.username,
      displayName: user.name,
      channelUrl,
      subscriberCount: Math.floor(subscriberCount),
      zayroVideoUrl,
      videoViewsCount: Math.floor(videoViewsCount),
      status: "pending",
      createdAt: now
    };
    store.youtuberApplications.unshift(ytApp);
    const notif = {
      id: `notif-${crypto2.randomUUID()}`,
      type: "approval_request",
      title: `YouTuber Rank Application \xB7 @${user.username}`,
      message: `${ytApp.subscriberCount.toLocaleString()} subs \xB7 ${ytApp.videoViewsCount.toLocaleString()} views on Zayro video.`,
      targetKind: "youtuber",
      targetId: ytApp.id,
      senderUserId: user.id,
      status: "pending",
      readBy: [],
      createdAt: now
    };
    store.notifications.unshift(notif);
    schedulePersist();
    const privilegedFilter = (m) => {
      const u = store.users.find((x) => x.id === m.userId);
      if (!u) return false;
      const p = getPermissionsForUser(u);
      return u.isOwner || p.isAdmin || p.canApprove;
    };
    broadcastAll("admin:pendingUpdated", { kind: "youtuber", item: ytApp }, privilegedFilter);
    broadcastAll("notification:created", notif, privilegedFilter);
    res.status(201).json(ytApp);
  });
  app.post("/api/ranks/texture-gen-apply", requireAuth, (req, res) => {
    const user = req.authUser;
    const perms = getPermissionsForUser(user);
    const hasAccess = user.isOwner || user.username.toLowerCase() === "zayrobangladeshyt" || perms.isAdmin || user.rankIds.includes("rank-youtuber") || user.rankIds.includes("rank-texture-gen") || user.rankIds.some((rid) => {
      const name = store.ranks.find((r) => r.id === rid)?.name.trim().toLowerCase() || "";
      return name === "youtuber" || name === "texture generator" || name === "texture gen";
    });
    if (hasAccess) {
      res.status(409).json({
        error: "You already have Bloxd 1x1 Pack Builder access through your current rank."
      });
      return;
    }
    const bloxdUsername = String(req.body?.bloxdUsername || "").trim();
    const gemsAmount = Number(req.body?.gemsAmount);
    const proofImageUrl = typeof req.body?.proofImageUrl === "string" ? req.body.proofImageUrl.trim() : "";
    const note = typeof req.body?.note === "string" ? req.body.note.trim().slice(0, 240) : "";
    if (bloxdUsername.length < 2 || bloxdUsername.length > 32) {
      res.status(400).json({ error: "Please enter your valid Bloxd.io username (2\u201332 chars)." });
      return;
    }
    if (!Number.isFinite(gemsAmount) || gemsAmount < 1e3) {
      res.status(400).json({
        error: "Minimum 1,000 Gems gift to ZayroBangladeshYT inside Bloxd.io is required."
      });
      return;
    }
    if (proofImageUrl && !isSafeImageRef(proofImageUrl)) {
      res.status(400).json({
        error: "Proof screenshot must be a valid PNG/JPG/WebP image or https:// URL."
      });
      return;
    }
    if (store.textureGenApplications.some(
      (a) => a.userId === user.id && a.status === "pending"
    )) {
      res.status(409).json({
        error: "You already have a pending Texture Generator rank application."
      });
      return;
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const texApp = {
      id: `texgenapp-${crypto2.randomUUID()}`,
      userId: user.id,
      username: user.username,
      displayName: user.name,
      bloxdUsername,
      gemsAmount: Math.floor(gemsAmount),
      ...proofImageUrl ? { proofImageUrl } : {},
      ...note ? { note } : {},
      status: "pending",
      createdAt: now
    };
    store.textureGenApplications.unshift(texApp);
    const notif = {
      id: `notif-${crypto2.randomUUID()}`,
      type: "approval_request",
      title: `Texture Generator Rank \xB7 @${user.username}`,
      message: `Bloxd IGN: ${texApp.bloxdUsername} \xB7 Gifted ${texApp.gemsAmount.toLocaleString()} Gems to ZayroBangladeshYT.`,
      targetKind: "texture-gen",
      targetId: texApp.id,
      senderUserId: user.id,
      status: "pending",
      readBy: [],
      createdAt: now
    };
    store.notifications.unshift(notif);
    schedulePersist();
    const privilegedFilter = (m) => {
      const u = store.users.find((x) => x.id === m.userId);
      if (!u) return false;
      const p = getPermissionsForUser(u);
      return u.isOwner || p.isAdmin || p.canApprove;
    };
    broadcastAll("admin:pendingUpdated", { kind: "texture-gen", item: texApp }, privilegedFilter);
    broadcastAll("notification:created", notif, privilegedFilter);
    res.status(201).json(texApp);
  });
  app.post("/api/chat/groups", requireAuth, (req, res) => {
    const user = req.authUser;
    const name = String(req.body?.name || "").trim();
    const description = String(req.body?.description || "").trim().slice(0, 140);
    const rawMembers = Array.isArray(req.body?.memberIds) ? req.body.memberIds : [];
    if (name.length < 2 || name.length > 40) {
      res.status(400).json({ error: "Group name must be 2 to 40 characters." });
      return;
    }
    const validIds = /* @__PURE__ */ new Set([user.id]);
    for (const id of rawMembers) {
      if (typeof id === "string" && store.users.some((u) => u.id === id)) {
        validIds.add(id);
      }
    }
    const group = {
      id: `grp-${crypto2.randomUUID()}`,
      name,
      description: description || "Community group chat",
      type: "group",
      memberIds: Array.from(validIds),
      createdBy: user.id,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    store.chatGroups.push(group);
    schedulePersist();
    broadcastAll("chat:groupCreated", group, (m) => {
      const u = store.users.find((x) => x.id === m.userId);
      return u ? canUserAccessChatGroup(group, u) : false;
    });
    res.status(201).json(group);
  });
  app.post("/api/chat/dm", requireAuth, (req, res) => {
    const user = req.authUser;
    const targetUserId = String(req.body?.targetUserId || "").trim();
    if (!targetUserId || targetUserId === user.id) {
      res.status(400).json({ error: "Invalid DM target user." });
      return;
    }
    const target = store.users.find((u) => u.id === targetUserId);
    if (!target) {
      res.status(404).json({ error: "Target user not found." });
      return;
    }
    const existing = store.chatGroups.find(
      (g) => g.type === "dm" && g.memberIds.length === 2 && g.memberIds.includes(user.id) && g.memberIds.includes(targetUserId)
    );
    if (existing) {
      res.json(existing);
      return;
    }
    const dmRoom = {
      id: `dm-${crypto2.randomUUID()}`,
      name: `${user.name} & ${target.name}`,
      description: "Private 1-to-1 direct conversation",
      type: "dm",
      memberIds: [user.id, targetUserId],
      createdBy: user.id,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    store.chatGroups.push(dmRoom);
    schedulePersist();
    broadcastAll(
      "chat:groupCreated",
      dmRoom,
      (m) => m.userId === user.id || m.userId === targetUserId
    );
    res.status(201).json(dmRoom);
  });
  app.post("/api/chat/messages", requireAuth, (req, res) => {
    const user = req.authUser;
    const roomId = String(req.body?.roomId || "").trim();
    const text = String(req.body?.text || "").trim().slice(0, 400);
    const imageUrl = typeof req.body?.imageUrl === "string" ? req.body.imageUrl.trim() : "";
    const imageBase64 = typeof req.body?.imageBase64 === "string" ? req.body.imageBase64.trim() : "";
    const room = store.chatGroups.find((g) => g.id === roomId);
    if (!room || !canUserAccessChatGroup(room, user)) {
      res.status(403).json({ error: "You do not have access to this chat room." });
      return;
    }
    if (!text && !imageUrl && !imageBase64) {
      res.status(400).json({ error: "Message text or media is required." });
      return;
    }
    let finalImage;
    if (imageBase64) {
      if (!isSafeImageRef(imageBase64)) {
        res.status(400).json({ error: "Invalid attached photo." });
        return;
      }
      finalImage = imageBase64;
    } else if (imageUrl) {
      if (!isSafeImageRef(imageUrl)) {
        res.status(400).json({ error: "Invalid image URL." });
        return;
      }
      finalImage = imageUrl;
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const msg = {
      id: `msg-${crypto2.randomUUID()}`,
      roomId: room.id,
      uid: user.id,
      name: user.name,
      username: user.username,
      avatarUrl: user.avatarUrl,
      text,
      imageUrl: finalImage,
      reactions: {},
      createdAt: now
    };
    store.messages.push(msg);
    if (store.messages.length > 500) {
      store.messages = store.messages.slice(-500);
    }
    const recipientIds = room.type === "dm" || room.memberIds.length > 1 ? room.memberIds.filter((id) => id !== user.id) : void 0;
    const notif = {
      id: `notif-${crypto2.randomUUID()}`,
      type: "chat_message",
      title: room.type === "dm" ? `DM from @${user.username}` : `${room.name} \xB7 @${user.username}`,
      message: text || "Sent a photo",
      targetKind: "chat",
      targetId: msg.id,
      roomId: room.id,
      senderUserId: user.id,
      recipientUserIds: recipientIds,
      readBy: [user.id],
      createdAt: now
    };
    store.notifications.unshift(notif);
    if (store.notifications.length > 200) {
      store.notifications = store.notifications.slice(0, 200);
    }
    schedulePersist();
    const roomFilter = (m) => {
      const u = store.users.find((x) => x.id === m.userId);
      return u ? canUserAccessChatGroup(room, u) : false;
    };
    broadcastAll("chat:message", msg, roomFilter);
    broadcastAll("notification:created", notif, (m) => m.userId !== user.id && roomFilter(m));
    res.status(201).json(msg);
  });
  app.post("/api/chat/messages/:id/react", requireAuth, (req, res) => {
    const user = req.authUser;
    const emoji = String(req.body?.emoji || "").trim().slice(0, 8);
    if (!emoji) {
      res.status(400).json({ error: "Emoji is required." });
      return;
    }
    const msg = store.messages.find((m) => m.id === req.params.id);
    if (!msg) {
      res.status(404).json({ error: "Message not found." });
      return;
    }
    const room = store.chatGroups.find((g) => g.id === msg.roomId);
    if (!room || !canUserAccessChatGroup(room, user)) {
      res.status(403).json({ error: "Access denied." });
      return;
    }
    const list = msg.reactions[emoji] ?? [];
    if (list.includes(user.id)) {
      msg.reactions[emoji] = list.filter((id) => id !== user.id);
    } else {
      msg.reactions[emoji] = [...list, user.id];
    }
    schedulePersist();
    broadcastAll("chat:reaction", { messageId: msg.id, reactions: msg.reactions }, (m) => {
      const u = store.users.find((x) => x.id === m.userId);
      return u ? canUserAccessChatGroup(room, u) : false;
    });
    res.json(msg);
  });
  app.post("/api/packs", requireAuth, (req, res) => {
    const user = req.authUser;
    if (!user.isOwner && user.username.toLowerCase() !== "zayrobangladeshyt") {
      res.status(403).json({ error: "Only the Zayro Studio owner can upload resources." });
      return;
    }
    const perms = getPermissionsForUser(user);
    const type = String(req.body?.type || "Texture Pack");
    const title = String(req.body?.title || "").trim();
    const description = String(req.body?.description || "").trim();
    const downloadUrl = String(req.body?.downloadUrl || "https://bloxd.io").trim();
    const thumbnailBase64 = typeof req.body?.thumbnailBase64 === "string" ? req.body.thumbnailBase64.trim() : "";
    const uploadToken = typeof req.body?.uploadToken === "string" ? req.body.uploadToken.trim() : "";
    const codeSnippet = typeof req.body?.codeSnippet === "string" ? req.body.codeSnippet.trim().slice(0, 240) : "";
    if (!["Texture Pack", "Schematic", "Mod"].includes(type)) {
      res.status(400).json({ error: "Invalid resource pack category." });
      return;
    }
    if (title.length < 2 || title.length > 64) {
      res.status(400).json({ error: "Title must be 2 to 64 characters." });
      return;
    }
    if (description.length < 4 || description.length > 220) {
      res.status(400).json({ error: "Description must be 4 to 220 characters." });
      return;
    }
    if (!isValidHttpUrl(downloadUrl)) {
      res.status(400).json({ error: "Download URL must be http or https." });
      return;
    }
    if (thumbnailBase64 && !isSafeImageRef(thumbnailBase64)) {
      res.status(400).json({ error: "Invalid thumbnail image." });
      return;
    }
    let attachedFile;
    if (uploadToken) {
      const rec = uploadTokens.get(uploadToken);
      if (!rec || rec.uploaderId !== user.id) {
        res.status(400).json({ error: "Invalid or expired upload token." });
        return;
      }
      attachedFile = rec;
      uploadTokens.delete(uploadToken);
    }
    const autoApprove = user.isOwner || perms.isAdmin || perms.canApprove;
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const storedPack = {
      id: `pack-${crypto2.randomUUID()}`,
      type,
      title,
      description,
      authorId: user.id,
      author: user.username,
      thumbnailUrl: thumbnailBase64 || defaultPackThumbnail(type),
      downloadUrl,
      hasFile: Boolean(attachedFile),
      fileName: attachedFile?.fileName,
      fileSize: attachedFile?.fileSize,
      storedFileToken: attachedFile ? path3.basename(attachedFile.storedPath) : void 0,
      codeSnippet: codeSnippet || void 0,
      downloads: 0,
      status: autoApprove ? "approved" : "pending",
      createdAt: now
    };
    store.packs.unshift(storedPack);
    const { storedFileToken: _tok, ...publicPack } = storedPack;
    if (autoApprove) {
      schedulePersist();
      broadcastAll("pack:created", publicPack);
    } else {
      const notif = {
        id: `notif-${crypto2.randomUUID()}`,
        type: "approval_request",
        title: `${type} Approval Request \xB7 @${user.username}`,
        message: `@${user.username} uploaded "${title}".`,
        targetKind: "pack",
        targetId: storedPack.id,
        senderUserId: user.id,
        status: "pending",
        readBy: [],
        createdAt: now
      };
      store.notifications.unshift(notif);
      schedulePersist();
      const privilegedFilter = (m) => {
        const u = store.users.find((x) => x.id === m.userId);
        if (!u) return false;
        const p = getPermissionsForUser(u);
        return u.isOwner || p.isAdmin || p.canApprove;
      };
      broadcastAll("admin:pendingUpdated", { kind: "pack", item: publicPack }, privilegedFilter);
      broadcastAll("notification:created", notif, privilegedFilter);
    }
    res.status(201).json(publicPack);
  });
  app.get("/api/packs/:id/file", requireAuth, (req, res) => {
    const user = req.authUser;
    const perms = getPermissionsForUser(user);
    const pack = store.packs.find((p) => p.id === req.params.id);
    if (!pack) {
      res.status(404).json({ error: "Pack not found." });
      return;
    }
    const allowed = pack.status === "approved" || pack.authorId === user.id || user.isOwner || perms.isAdmin || perms.canApprove;
    if (!allowed) {
      res.status(403).json({ error: "Pack is awaiting approval." });
      return;
    }
    if (pack.hasFile && pack.storedFileToken) {
      const filePath = path3.resolve(UPLOADS_DIR, path3.basename(pack.storedFileToken));
      if (filePath.startsWith(UPLOADS_DIR + path3.sep) && fs3.existsSync(filePath)) {
        res.download(filePath, pack.fileName || "pack.zip");
        return;
      }
    }
    const fallbackText = [
      `Zayro Studio Resource Pack`,
      `Title: ${pack.title}`,
      `Type: ${pack.type}`,
      `Author: @${pack.author}`,
      `Description: ${pack.description}`,
      `Download URL: ${pack.downloadUrl}`,
      pack.codeSnippet ? `Snippet: ${pack.codeSnippet}` : ""
    ].filter(Boolean).join("\n");
    const safeFile = `${pack.title.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "pack"}-zayro.txt`;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${safeFile}"`);
    res.send(fallbackText);
  });
  app.post("/api/packs/:id/download", requireAuth, (req, res) => {
    const pack = store.packs.find((p) => p.id === req.params.id);
    if (!pack || pack.status !== "approved") {
      res.status(404).json({ error: "Approved pack not found." });
      return;
    }
    pack.downloads += 1;
    schedulePersist();
    broadcastAll("pack:downloaded", { id: pack.id, downloads: pack.downloads });
    res.json({ id: pack.id, downloads: pack.downloads });
  });
  app.delete("/api/packs/:id", requireAuth, (req, res) => {
    const user = req.authUser;
    const perms = getPermissionsForUser(user);
    if (!user.isOwner && !perms.isAdmin) {
      res.status(403).json({ error: "Only Admin or Owner can delete resource packs." });
      return;
    }
    const packId = String(req.params.id || "").trim();
    const idx = store.packs.findIndex((p) => p.id === packId);
    if (idx === -1) {
      res.status(404).json({ error: "Resource pack not found." });
      return;
    }
    const [removed] = store.packs.splice(idx, 1);
    if (removed.hasFile && removed.storedFileToken) {
      try {
        const filePath = path3.resolve(UPLOADS_DIR, path3.basename(removed.storedFileToken));
        if (filePath.startsWith(UPLOADS_DIR + path3.sep) && fs3.existsSync(filePath)) {
          fs3.unlinkSync(filePath);
        }
      } catch {
      }
    }
    store.notifications = store.notifications.filter(
      (n) => !(n.targetKind === "pack" && n.targetId === removed.id)
    );
    schedulePersist();
    broadcastAll("pack:deleted", removed.id);
    res.json({ ok: true, id: removed.id });
  });
  app.post("/api/leaderboard", requireAuth, (req, res) => {
    const user = req.authUser;
    const score = Math.max(0, Math.min(1e6, Math.floor(Number(req.body?.score) || 0)));
    const diamonds = Math.max(0, Math.min(1e5, Math.floor(Number(req.body?.diamonds) || 0)));
    const existing = store.leaderboard.find((e) => e.uid === user.id);
    const now = (/* @__PURE__ */ new Date()).toISOString();
    if (!existing) {
      store.leaderboard.push({
        id: `lb-${user.id}`,
        uid: user.id,
        username: user.username,
        score,
        diamonds,
        updatedAt: now
      });
    } else if (score >= existing.score) {
      existing.score = score;
      existing.diamonds = diamonds;
      existing.username = user.username;
      existing.updatedAt = now;
    }
    store.leaderboard.sort((a, b) => b.score - a.score);
    store.leaderboard = store.leaderboard.slice(0, 20);
    schedulePersist();
    broadcastAll("leaderboard:updated", store.leaderboard);
    res.json(store.leaderboard);
  });
  app.post("/api/games/melon-score", requireAuth, (req, res) => {
    const user = req.authUser;
    const score = Math.max(0, Math.min(1e6, Math.floor(Number(req.body?.score) || 0)));
    const slices = Math.max(0, Math.min(1e5, Math.floor(Number(req.body?.slices) || 0)));
    const existing = store.melonLeaderboard.find((e) => e.uid === user.id);
    const now = (/* @__PURE__ */ new Date()).toISOString();
    if (!existing) {
      store.melonLeaderboard.push({
        id: `mlb-${user.id}`,
        uid: user.id,
        username: user.username,
        score,
        diamonds: slices,
        updatedAt: now
      });
    } else if (score >= existing.score) {
      existing.score = score;
      existing.diamonds = slices;
      existing.username = user.username;
      existing.updatedAt = now;
    }
    store.melonLeaderboard.sort((a, b) => b.score - a.score);
    store.melonLeaderboard = store.melonLeaderboard.slice(0, 20);
    schedulePersist();
    broadcastAll("melonLeaderboard:updated", store.melonLeaderboard);
    res.json(store.melonLeaderboard);
  });
  const canControlGiveaway = (user, gw) => {
    const perms = getPermissionsForUser(user);
    if (user.isOwner || perms.isAdmin) return true;
    return gw.status !== "closed" && gw.hostUserId === user.id;
  };
  const sanitizeWheelBgUrl = (raw) => {
    if (typeof raw !== "string") return void 0;
    const trimmed = raw.trim();
    if (!trimmed) return void 0;
    if (trimmed.startsWith("data:image/") && trimmed.length <= 75e4) {
      return trimmed;
    }
    if ((trimmed.startsWith("/src/assets/images/") || trimmed.startsWith("/assets/")) && trimmed.length <= 300) {
      return trimmed;
    }
    try {
      const parsed = new URL(trimmed);
      if ((parsed.protocol === "http:" || parsed.protocol === "https:") && trimmed.length <= 1e3) {
        return trimmed;
      }
    } catch {
      return void 0;
    }
    return void 0;
  };
  const sanitizeWheelBgColor = (raw) => {
    if (typeof raw !== "string") return void 0;
    const trimmed = raw.trim();
    if (/^#[0-9a-fA-F]{3,8}$/.test(trimmed)) return trimmed;
    return void 0;
  };
  app.post("/api/admin/giveaway/open", requireAuth, (req, res) => {
    const user = req.authUser;
    const perms = getPermissionsForUser(user);
    if (store.giveaway.status !== "closed" && !user.isOwner && !perms.isAdmin && store.giveaway.hostUserId !== user.id) {
      res.status(409).json({
        error: `A spin wheel is already active (hosted by @${store.giveaway.hostUsername || "ZayroBangladeshYT"}). Join it or wait until it finishes.`
      });
      return;
    }
    const title = String(req.body?.title || "Zayro Pack Giveaway").trim().slice(0, 64);
    const rawPacks = Array.isArray(req.body?.packs) ? req.body.packs.filter((p) => typeof p === "string" && p.trim().length > 0).map((p) => p.trim().slice(0, 64)).slice(0, 25) : [];
    const packs = rawPacks.length > 0 ? rawPacks : ["Winner Prize"];
    const wheelBackgroundUrl = sanitizeWheelBgUrl(req.body?.wheelBackgroundUrl);
    const wheelBackgroundColor = sanitizeWheelBgColor(req.body?.wheelBackgroundColor);
    store.giveaway = {
      status: "open",
      title: title || "Zayro Pack Giveaway",
      hostUserId: user.id,
      hostUsername: user.username,
      wheelBackgroundUrl,
      wheelBackgroundColor,
      packs,
      entries: [],
      spinSeq: store.giveaway.spinSeq,
      winnerIndex: null,
      lastWinner: null,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    schedulePersist();
    broadcastAll("giveaway:updated", store.giveaway);
    res.json(store.giveaway);
  });
  app.post("/api/giveaway/background", requireAuth, (req, res) => {
    const user = req.authUser;
    if (!canControlGiveaway(user, store.giveaway)) {
      res.status(403).json({
        error: "Only the spin wheel host, Admin, or Owner can update the wheel background."
      });
      return;
    }
    const wheelBackgroundUrl = sanitizeWheelBgUrl(req.body?.wheelBackgroundUrl);
    const wheelBackgroundColor = sanitizeWheelBgColor(req.body?.wheelBackgroundColor);
    store.giveaway.wheelBackgroundUrl = wheelBackgroundUrl;
    store.giveaway.wheelBackgroundColor = wheelBackgroundColor;
    store.giveaway.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    schedulePersist();
    broadcastAll("giveaway:updated", store.giveaway);
    res.json(store.giveaway);
  });
  app.post("/api/admin/giveaway/pause", requireAuth, (req, res) => {
    const user = req.authUser;
    if (!canControlGiveaway(user, store.giveaway)) {
      res.status(403).json({ error: "Only the spin wheel host, Admin, or Owner can pause or resume." });
      return;
    }
    if (store.giveaway.status === "closed") {
      res.status(400).json({ error: "Spin wheel is currently closed." });
      return;
    }
    store.giveaway.status = store.giveaway.status === "paused" ? "open" : "paused";
    store.giveaway.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    schedulePersist();
    broadcastAll("giveaway:updated", store.giveaway);
    res.json(store.giveaway);
  });
  app.post("/api/admin/giveaway/spin", requireAuth, (req, res) => {
    const user = req.authUser;
    if (!canControlGiveaway(user, store.giveaway)) {
      res.status(403).json({ error: "Only the spin wheel host, Admin, or Owner can spin the wheel." });
      return;
    }
    if (store.giveaway.entries.length === 0) {
      res.status(400).json({ error: "Add players or items to the wheel before spinning." });
      return;
    }
    if (store.giveaway.status === "closed") {
      store.giveaway.status = "open";
    }
    const winnerIdx = crypto2.randomInt(0, store.giveaway.entries.length);
    const chosen = store.giveaway.entries[winnerIdx];
    const now = (/* @__PURE__ */ new Date()).toISOString();
    store.giveaway.spinSeq += 1;
    store.giveaway.winnerIndex = winnerIdx;
    store.giveaway.lastWinner = {
      username: chosen.username,
      packName: chosen.packName,
      wonAt: now
    };
    store.giveaway.updatedAt = now;
    schedulePersist();
    broadcastAll("giveaway:spun", store.giveaway);
    res.json(store.giveaway);
  });
  app.post("/api/admin/giveaway/end", requireAuth, (req, res) => {
    const user = req.authUser;
    if (!canControlGiveaway(user, store.giveaway)) {
      res.status(403).json({ error: "Only the spin wheel host, Admin, or Owner can end the wheel." });
      return;
    }
    store.giveaway = {
      status: "closed",
      title: "Zayro Pack Giveaway",
      hostUserId: void 0,
      hostUsername: void 0,
      wheelBackgroundUrl: void 0,
      wheelBackgroundColor: void 0,
      packs: [],
      entries: [],
      spinSeq: store.giveaway.spinSeq,
      winnerIndex: null,
      lastWinner: null,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    schedulePersist();
    broadcastAll("giveaway:updated", store.giveaway);
    res.json(store.giveaway);
  });
  app.delete(
    "/api/admin/giveaway/entries/:id",
    requireAuth,
    (req, res) => {
      const user = req.authUser;
      if (!canControlGiveaway(user, store.giveaway)) {
        res.status(403).json({ error: "Only the spin wheel host, Admin, or Owner can remove entries." });
        return;
      }
      store.giveaway.entries = store.giveaway.entries.filter((e) => e.id !== req.params.id);
      store.giveaway.winnerIndex = null;
      store.giveaway.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      schedulePersist();
      broadcastAll("giveaway:updated", store.giveaway);
      res.json(store.giveaway);
    }
  );
  app.post("/api/admin/giveaway/add-entry", requireAuth, (req, res) => {
    const user = req.authUser;
    const perms = getPermissionsForUser(user);
    if (store.giveaway.status !== "closed" && !user.isOwner && !perms.isAdmin && store.giveaway.hostUserId !== user.id) {
      res.status(403).json({
        error: "Only the spin wheel host, Admin, or Owner can add custom names."
      });
      return;
    }
    if (store.giveaway.status === "closed") {
      store.giveaway.status = "open";
      store.giveaway.hostUserId = user.id;
      store.giveaway.hostUsername = user.username;
      if (store.giveaway.packs.length === 0) {
        store.giveaway.packs = ["Winner Prize"];
      }
    }
    const targetUserId = typeof req.body?.targetUserId === "string" ? req.body.targetUserId.trim() : "";
    const customUsername = typeof req.body?.username === "string" ? req.body.username.trim() : "";
    const batchUsernames = Array.isArray(req.body?.usernames) ? req.body.usernames.filter((x) => typeof x === "string").map((x) => x.trim().slice(0, 32)).filter((x) => x.length >= 1).slice(0, 50) : [];
    const requestedPack = typeof req.body?.packName === "string" ? req.body.packName.trim().slice(0, 64) : "";
    const packName = requestedPack || store.giveaway.packs[0] || "Winner Prize";
    if (packName && !store.giveaway.packs.includes(packName) && store.giveaway.packs.length < 25) {
      store.giveaway.packs.push(packName);
    }
    if (targetUserId) {
      const member = store.users.find((u) => u.id === targetUserId);
      if (!member) {
        res.status(404).json({ error: "Member not found." });
        return;
      }
      if (store.giveaway.entries.some(
        (e) => e.username.toLowerCase() === member.username.toLowerCase()
      )) {
        res.status(409).json({ error: `@${member.username} is already on the wheel.` });
        return;
      }
      store.giveaway.entries.push({
        id: `gw-${crypto2.randomUUID()}`,
        userId: member.id,
        username: member.username,
        packName,
        addedByAdmin: true,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      });
    } else if (batchUsernames.length > 0) {
      let addedCount = 0;
      for (const rawName of batchUsernames) {
        const clean = rawName.slice(0, 32);
        if (!clean) continue;
        if (store.giveaway.entries.some((e) => e.username.toLowerCase() === clean.toLowerCase())) {
          continue;
        }
        store.giveaway.entries.push({
          id: `gw-${crypto2.randomUUID()}`,
          username: clean,
          packName,
          addedByAdmin: true,
          createdAt: (/* @__PURE__ */ new Date()).toISOString()
        });
        addedCount += 1;
      }
      if (addedCount === 0) {
        res.status(409).json({ error: "All provided names are already on the wheel." });
        return;
      }
    } else {
      const finalUsername = customUsername.slice(0, 32);
      if (finalUsername.length < 1) {
        res.status(400).json({ error: "Enter at least 1 character for the participant name." });
        return;
      }
      if (store.giveaway.entries.some(
        (e) => e.username.toLowerCase() === finalUsername.toLowerCase()
      )) {
        res.status(409).json({ error: `${finalUsername} is already on the wheel.` });
        return;
      }
      store.giveaway.entries.push({
        id: `gw-${crypto2.randomUUID()}`,
        username: finalUsername,
        packName,
        addedByAdmin: true,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      });
    }
    store.giveaway.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    schedulePersist();
    broadcastAll("giveaway:updated", store.giveaway);
    res.json(store.giveaway);
  });
  app.post("/api/giveaway/join", requireAuth, (req, res) => {
    const user = req.authUser;
    if (store.giveaway.status !== "open") {
      res.status(400).json({ error: "Giveaway is not currently open for entries." });
      return;
    }
    const username = String(req.body?.username || user.username).trim();
    const packName = String(req.body?.packName || "").trim();
    if (username.length < 3 || username.length > 24) {
      res.status(400).json({ error: "Username must be 3 to 24 characters." });
      return;
    }
    if (!packName || !store.giveaway.packs.includes(packName)) {
      res.status(400).json({ error: "Select one of the giveaway packs." });
      return;
    }
    if (store.giveaway.entries.some((e) => e.userId === user.id)) {
      res.status(409).json({ error: "You are already on the Spin Wheel." });
      return;
    }
    store.giveaway.entries.push({
      id: `gw-${crypto2.randomUUID()}`,
      userId: user.id,
      username,
      packName,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    });
    store.giveaway.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    schedulePersist();
    broadcastAll("giveaway:updated", store.giveaway);
    res.json(store.giveaway);
  });
  app.post("/api/spin-wheels", requireAuth, (req, res) => {
    const user = req.authUser;
    const title = String(req.body?.title || "Zayro Pack Giveaway").trim().slice(0, 64);
    const rawPacks = Array.isArray(req.body?.packs) ? req.body.packs.filter((p) => typeof p === "string" && p.trim().length > 0).map((p) => p.trim().slice(0, 64)).slice(0, 25) : [];
    const packs = rawPacks.length > 0 ? rawPacks : ["Winner Prize"];
    const wheelBackgroundUrl = sanitizeWheelBgUrl(req.body?.wheelBackgroundUrl);
    const wheelBackgroundColor = sanitizeWheelBgColor(req.body?.wheelBackgroundColor);
    const rawInitialNames = Array.isArray(req.body?.initialNames) ? req.body.initialNames.filter((x) => typeof x === "string").map((x) => x.trim().slice(0, 32)).filter((x) => x.length >= 1).slice(0, 50) : [];
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const seenNames = /* @__PURE__ */ new Set();
    const entries = rawInitialNames.filter((name) => {
      const key = name.toLowerCase();
      if (seenNames.has(key)) return false;
      seenNames.add(key);
      return true;
    }).map((name) => ({
      id: `gw-${crypto2.randomUUID()}`,
      username: name,
      packName: packs[0],
      addedByAdmin: true,
      createdAt: now
    }));
    const wheel = {
      id: `wheel-${crypto2.randomUUID()}`,
      status: "open",
      title: title || "Zayro Pack Giveaway",
      hostUserId: user.id,
      hostUsername: user.username,
      wheelBackgroundUrl,
      wheelBackgroundColor,
      packs,
      entries,
      spinSeq: 0,
      winnerIndex: null,
      lastWinner: null,
      createdAt: now,
      updatedAt: now
    };
    store.spinWheels.unshift(wheel);
    if (store.spinWheels.length > 40) {
      store.spinWheels = store.spinWheels.slice(0, 40);
    }
    schedulePersist();
    broadcastAll("spinWheels:updated", store.spinWheels);
    res.status(201).json({ wheel, spinWheels: store.spinWheels });
  });
  app.post("/api/spin-wheels/:id/join", requireAuth, (req, res) => {
    const user = req.authUser;
    const wheel = store.spinWheels.find((w) => w.id === req.params.id);
    if (!wheel) {
      res.status(404).json({ error: "Spin wheel not found or already closed." });
      return;
    }
    if (wheel.status !== "open") {
      res.status(400).json({ error: "This spin wheel is currently paused." });
      return;
    }
    const username = String(req.body?.username || user.username).trim();
    const packName = String(req.body?.packName || wheel.packs[0] || "").trim();
    if (username.length < 2 || username.length > 32) {
      res.status(400).json({ error: "Username must be 2 to 32 characters." });
      return;
    }
    if (!packName || !wheel.packs.includes(packName)) {
      res.status(400).json({ error: "Select one of the prize options." });
      return;
    }
    if (wheel.entries.some(
      (e) => e.userId === user.id || e.username.toLowerCase() === username.toLowerCase()
    )) {
      res.status(409).json({ error: "You are already on this spin wheel." });
      return;
    }
    wheel.entries.push({
      id: `gw-${crypto2.randomUUID()}`,
      userId: user.id,
      username,
      packName,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    });
    wheel.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    schedulePersist();
    broadcastAll("spinWheels:updated", store.spinWheels);
    res.json({ wheel, spinWheels: store.spinWheels });
  });
  app.post("/api/spin-wheels/:id/add-entry", requireAuth, (req, res) => {
    const user = req.authUser;
    const wheel = store.spinWheels.find((w) => w.id === req.params.id);
    if (!wheel) {
      res.status(404).json({ error: "Spin wheel not found." });
      return;
    }
    if (!canControlGiveaway(user, wheel)) {
      res.status(403).json({ error: "Only the wheel host, Admin, or Owner can add names." });
      return;
    }
    const targetUserId = typeof req.body?.targetUserId === "string" ? req.body.targetUserId.trim() : "";
    const customUsername = typeof req.body?.username === "string" ? req.body.username.trim() : "";
    const batchUsernames = Array.isArray(req.body?.usernames) ? req.body.usernames.filter((x) => typeof x === "string").map((x) => x.trim().slice(0, 32)).filter((x) => x.length >= 1).slice(0, 50) : [];
    const requestedPack = typeof req.body?.packName === "string" ? req.body.packName.trim().slice(0, 64) : "";
    const packName = requestedPack || wheel.packs[0] || "Winner Prize";
    if (packName && !wheel.packs.includes(packName) && wheel.packs.length < 25) {
      wheel.packs.push(packName);
    }
    if (targetUserId) {
      const member = store.users.find((u) => u.id === targetUserId);
      if (!member) {
        res.status(404).json({ error: "Member not found." });
        return;
      }
      if (wheel.entries.some((e) => e.username.toLowerCase() === member.username.toLowerCase())) {
        res.status(409).json({ error: `@${member.username} is already on this wheel.` });
        return;
      }
      wheel.entries.push({
        id: `gw-${crypto2.randomUUID()}`,
        userId: member.id,
        username: member.username,
        packName,
        addedByAdmin: true,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      });
    } else if (batchUsernames.length > 0) {
      let addedCount = 0;
      for (const rawName of batchUsernames) {
        const clean = rawName.slice(0, 32);
        if (!clean) continue;
        if (wheel.entries.some((e) => e.username.toLowerCase() === clean.toLowerCase())) {
          continue;
        }
        wheel.entries.push({
          id: `gw-${crypto2.randomUUID()}`,
          username: clean,
          packName,
          addedByAdmin: true,
          createdAt: (/* @__PURE__ */ new Date()).toISOString()
        });
        addedCount += 1;
      }
      if (addedCount === 0) {
        res.status(409).json({ error: "All provided names are already on this wheel." });
        return;
      }
    } else {
      const finalUsername = customUsername.slice(0, 32);
      if (finalUsername.length < 1) {
        res.status(400).json({ error: "Enter at least 1 character for the participant name." });
        return;
      }
      if (wheel.entries.some((e) => e.username.toLowerCase() === finalUsername.toLowerCase())) {
        res.status(409).json({ error: `${finalUsername} is already on this wheel.` });
        return;
      }
      wheel.entries.push({
        id: `gw-${crypto2.randomUUID()}`,
        username: finalUsername,
        packName,
        addedByAdmin: true,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      });
    }
    wheel.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    schedulePersist();
    broadcastAll("spinWheels:updated", store.spinWheels);
    res.json({ wheel, spinWheels: store.spinWheels });
  });
  app.post("/api/spin-wheels/:id/background", requireAuth, (req, res) => {
    const user = req.authUser;
    const wheel = store.spinWheels.find((w) => w.id === req.params.id);
    if (!wheel) {
      res.status(404).json({ error: "Spin wheel not found." });
      return;
    }
    if (!canControlGiveaway(user, wheel)) {
      res.status(403).json({
        error: "Only the spin wheel host, Admin, or Owner can update the wheel background."
      });
      return;
    }
    wheel.wheelBackgroundUrl = sanitizeWheelBgUrl(req.body?.wheelBackgroundUrl);
    wheel.wheelBackgroundColor = sanitizeWheelBgColor(req.body?.wheelBackgroundColor);
    wheel.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    schedulePersist();
    broadcastAll("spinWheels:updated", store.spinWheels);
    res.json({ wheel, spinWheels: store.spinWheels });
  });
  app.post("/api/spin-wheels/:id/pause", requireAuth, (req, res) => {
    const user = req.authUser;
    const wheel = store.spinWheels.find((w) => w.id === req.params.id);
    if (!wheel) {
      res.status(404).json({ error: "Spin wheel not found." });
      return;
    }
    if (!canControlGiveaway(user, wheel)) {
      res.status(403).json({ error: "Only the wheel host, Admin, or Owner can pause or resume." });
      return;
    }
    wheel.status = wheel.status === "paused" ? "open" : "open" === wheel.status ? "paused" : "open";
    wheel.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    schedulePersist();
    broadcastAll("spinWheels:updated", store.spinWheels);
    res.json({ wheel, spinWheels: store.spinWheels });
  });
  app.post("/api/spin-wheels/:id/spin", requireAuth, (req, res) => {
    const user = req.authUser;
    const wheel = store.spinWheels.find((w) => w.id === req.params.id);
    if (!wheel) {
      res.status(404).json({ error: "Spin wheel not found." });
      return;
    }
    if (!canControlGiveaway(user, wheel)) {
      res.status(403).json({ error: "Only the wheel host, Admin, or Owner can spin the wheel." });
      return;
    }
    if (wheel.entries.length === 0) {
      res.status(400).json({ error: "Add players or items to the wheel before spinning." });
      return;
    }
    const winnerIdx = crypto2.randomInt(0, wheel.entries.length);
    const chosen = wheel.entries[winnerIdx];
    const now = (/* @__PURE__ */ new Date()).toISOString();
    wheel.spinSeq += 1;
    wheel.winnerIndex = winnerIdx;
    wheel.lastWinner = {
      username: chosen.username,
      packName: chosen.packName,
      wonAt: now
    };
    wheel.updatedAt = now;
    schedulePersist();
    broadcastAll("spinWheels:spun", { wheelId: wheel.id, spinWheels: store.spinWheels });
    res.json({ wheel, spinWheels: store.spinWheels });
  });
  app.delete(
    "/api/spin-wheels/:id/entries/:entryId",
    requireAuth,
    (req, res) => {
      const user = req.authUser;
      const wheel = store.spinWheels.find((w) => w.id === req.params.id);
      if (!wheel) {
        res.status(404).json({ error: "Spin wheel not found." });
        return;
      }
      if (!canControlGiveaway(user, wheel)) {
        res.status(403).json({ error: "Only the wheel host, Admin, or Owner can remove entries." });
        return;
      }
      wheel.entries = wheel.entries.filter((e) => e.id !== req.params.entryId);
      wheel.winnerIndex = null;
      wheel.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      schedulePersist();
      broadcastAll("spinWheels:updated", store.spinWheels);
      res.json({ wheel, spinWheels: store.spinWheels });
    }
  );
  app.post("/api/spin-wheels/:id/end", requireAuth, (req, res) => {
    const user = req.authUser;
    const wheel = store.spinWheels.find((w) => w.id === req.params.id);
    if (!wheel) {
      res.status(404).json({ error: "Spin wheel not found." });
      return;
    }
    if (!canControlGiveaway(user, wheel)) {
      res.status(403).json({ error: "Only the wheel host, Admin, or Owner can end this wheel." });
      return;
    }
    store.spinWheels = store.spinWheels.filter((w) => w.id !== wheel.id);
    schedulePersist();
    broadcastAll("spinWheels:updated", store.spinWheels);
    res.json({ spinWheels: store.spinWheels });
  });
  app.post("/api/wiki", requireAuth, (req, res) => {
    const user = req.authUser;
    const perms = getPermissionsForUser(user);
    const title = String(req.body?.title || "").trim();
    const category = String(req.body?.category || "Bloxd.io");
    const summary = String(req.body?.summary || "").trim().slice(0, 220);
    const content = String(req.body?.content || "").trim();
    if (title.length < 3 || title.length > 90) {
      res.status(400).json({ error: "Title must be 3 to 90 characters." });
      return;
    }
    if (content.length < 10 || content.length > 8e3) {
      res.status(400).json({ error: "Content must be 10 to 8000 characters." });
      return;
    }
    const validCategories = [
      "Bloxd.io",
      "Mods & Packs",
      "BedWars",
      "Survival",
      "Tutorials",
      "Other"
    ];
    if (!validCategories.includes(category)) {
      res.status(400).json({ error: "Invalid wiki category." });
      return;
    }
    const autoApprove = user.isOwner || perms.isAdmin || perms.canApprove;
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const article = {
      id: `wiki-${crypto2.randomUUID()}`,
      title,
      category,
      summary: summary || content.slice(0, 140),
      content,
      authorId: user.id,
      authorName: user.name,
      authorUsername: user.username,
      status: autoApprove ? "approved" : "pending",
      createdAt: now
    };
    store.wikiArticles.unshift(article);
    if (autoApprove) {
      schedulePersist();
      broadcastAll("wiki:created", article);
    } else {
      const notif = {
        id: `notif-${crypto2.randomUUID()}`,
        type: "approval_request",
        title: `Wiki Approval Request \xB7 @${user.username}`,
        message: `@${user.username} wrote "${title}" (${category}).`,
        targetKind: "wiki",
        targetId: article.id,
        senderUserId: user.id,
        status: "pending",
        readBy: [],
        createdAt: now
      };
      store.notifications.unshift(notif);
      schedulePersist();
      const privilegedFilter = (m) => {
        const u = store.users.find((x) => x.id === m.userId);
        if (!u) return false;
        const p = getPermissionsForUser(u);
        return u.isOwner || p.isAdmin || p.canApprove;
      };
      broadcastAll("admin:pendingUpdated", { kind: "wiki", item: article }, privilegedFilter);
      broadcastAll("notification:created", notif, privilegedFilter);
    }
    res.status(201).json(article);
  });
  app.delete("/api/wiki/:id", requireAuth, (req, res) => {
    const user = req.authUser;
    const perms = getPermissionsForUser(user);
    const idx = store.wikiArticles.findIndex((w) => w.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: "Wiki article not found." });
      return;
    }
    const article = store.wikiArticles[idx];
    if (article.authorId !== user.id && !user.isOwner && !perms.isAdmin && !perms.canModerate) {
      res.status(403).json({ error: "Permission denied." });
      return;
    }
    store.wikiArticles.splice(idx, 1);
    schedulePersist();
    broadcastAll("wiki:deleted", article.id);
    res.json({ ok: true });
  });
  app.post("/api/meetings", requireAuth, (req, res) => {
    const user = req.authUser;
    const title = String(req.body?.title || "").trim();
    const description = String(req.body?.description || "").trim().slice(0, 160);
    const mode = req.body?.mode === "audio" ? "audio" : "video";
    if (title.length < 2 || title.length > 60) {
      res.status(400).json({ error: "Room title must be 2 to 60 characters." });
      return;
    }
    const room = {
      id: `meet-${crypto2.randomUUID()}`,
      title,
      description: description || "Live WebRTC call room",
      mode,
      createdBy: user.id,
      createdByUsername: user.username,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    store.meetingRooms.unshift(room);
    schedulePersist();
    broadcastAll("meeting:created", room);
    res.status(201).json(room);
  });
  app.delete("/api/meetings/:id", requireAuth, (req, res) => {
    const user = req.authUser;
    const perms = getPermissionsForUser(user);
    const idx = store.meetingRooms.findIndex((r) => r.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: "Meeting room not found." });
      return;
    }
    const room = store.meetingRooms[idx];
    if (room.isOfficial) {
      res.status(403).json({ error: "Official room cannot be deleted." });
      return;
    }
    if (room.createdBy !== user.id && !user.isOwner && !perms.isAdmin && !perms.canModerate) {
      res.status(403).json({ error: "Permission denied." });
      return;
    }
    store.meetingRooms.splice(idx, 1);
    meetingRoomsState.delete(room.id);
    schedulePersist();
    broadcastAll("meeting:deleted", room.id);
    broadcastAll("meet:state", getMeetingSnapshot());
    res.json({ ok: true });
  });
  app.post("/api/meetings/ring", requireAuth, (req, res) => {
    const user = req.authUser;
    const roomId = typeof req.body?.roomId === "string" ? req.body.roomId.trim() : "";
    const chatRoomId = typeof req.body?.chatRoomId === "string" ? req.body.chatRoomId.trim() : "";
    const targetUserId = typeof req.body?.targetUserId === "string" ? req.body.targetUserId.trim() : "";
    const mode = req.body?.mode === "audio" ? "audio" : "video";
    let room;
    if (roomId) {
      room = store.meetingRooms.find((r) => r.id === roomId);
    } else if (chatRoomId) {
      const chatGroup = store.chatGroups.find((g) => g.id === chatRoomId);
      if (!chatGroup || !canUserAccessChatGroup(chatGroup, user)) {
        res.status(403).json({ error: "Cannot start call for this chat room." });
        return;
      }
      room = store.meetingRooms.find((r) => r.chatRoomId === chatRoomId);
      if (!room) {
        room = {
          id: `meet-chat-${chatRoomId}`,
          title: chatGroup.type === "dm" ? `Call: ${chatGroup.name}` : `${chatGroup.name} Call`,
          description: `Live call started from ${chatGroup.name}`,
          mode,
          createdBy: user.id,
          createdByUsername: user.username,
          chatRoomId,
          createdAt: (/* @__PURE__ */ new Date()).toISOString()
        };
        store.meetingRooms.unshift(room);
        schedulePersist();
        broadcastAll("meeting:created", room);
      }
    }
    if (!room) {
      res.status(404).json({ error: "Meeting room not found." });
      return;
    }
    const invite = {
      roomId: room.id,
      roomTitle: room.title,
      mode,
      callerId: user.id,
      callerName: user.name,
      callerUsername: user.username,
      callerAvatarUrl: user.avatarUrl
    };
    const linkedChat = room.chatRoomId ? store.chatGroups.find((g) => g.id === room.chatRoomId) : void 0;
    broadcastAll("call:incoming", invite, (m) => {
      if (m.userId === user.id) return false;
      if (targetUserId) return m.userId === targetUserId;
      if (linkedChat) {
        const u = store.users.find((x) => x.id === m.userId);
        return u ? canUserAccessChatGroup(linkedChat, u) : false;
      }
      return true;
    });
    res.json({ ok: true, room });
  });
  app.post("/api/notifications/read-all", requireAuth, (req, res) => {
    const user = req.authUser;
    for (const notif of store.notifications) {
      if (!notif.readBy.includes(user.id)) {
        notif.readBy.push(user.id);
      }
    }
    schedulePersist();
    res.json({ ok: true });
  });
  app.post("/api/notifications/:id/read", requireAuth, (req, res) => {
    const user = req.authUser;
    const notif = store.notifications.find((n) => n.id === req.params.id);
    if (notif && !notif.readBy.includes(user.id)) {
      notif.readBy.push(user.id);
      schedulePersist();
    }
    res.json({ ok: true });
  });
  app.post("/api/admin/approvals", requireAuth, (req, res) => {
    const user = req.authUser;
    const perms = getPermissionsForUser(user);
    if (!user.isOwner && !perms.isAdmin && !perms.canApprove) {
      res.status(403).json({ error: "Approval permission required." });
      return;
    }
    const kind = String(req.body?.kind || "");
    const id = String(req.body?.id || "");
    const decision = req.body?.decision === "approved" ? "approved" : "rejected";
    const now = (/* @__PURE__ */ new Date()).toISOString();
    let updatedItem = null;
    let submitterId = "";
    let itemLabel = "";
    if (kind === "pack") {
      const pk = store.packs.find((p) => p.id === id);
      if (!pk) {
        res.status(404).json({ error: "Pack not found." });
        return;
      }
      pk.status = decision;
      const { storedFileToken: _t, ...pub } = pk;
      updatedItem = pub;
      submitterId = pk.authorId;
      itemLabel = pk.title;
      broadcastAll("pack:moderated", pub);
    } else if (kind === "video") {
      const vid = store.videos.find((v) => v.id === id);
      if (!vid) {
        res.status(404).json({ error: "Video not found." });
        return;
      }
      vid.status = decision;
      updatedItem = vid;
      submitterId = vid.authorId;
      itemLabel = vid.title;
      broadcastAll("video:moderated", vid);
    } else if (kind === "wiki") {
      const wiki = store.wikiArticles.find((w) => w.id === id);
      if (!wiki) {
        res.status(404).json({ error: "Wiki article not found." });
        return;
      }
      wiki.status = decision;
      updatedItem = wiki;
      submitterId = wiki.authorId;
      itemLabel = wiki.title;
      broadcastAll("wiki:moderated", wiki);
    } else if (kind === "youtuber") {
      const ytApp = store.youtuberApplications.find((a) => a.id === id);
      if (!ytApp) {
        res.status(404).json({ error: "Application not found." });
        return;
      }
      ytApp.status = decision;
      updatedItem = ytApp;
      submitterId = ytApp.userId;
      itemLabel = "YouTuber Rank Application";
      if (decision === "approved") {
        const applicant = store.users.find((u) => u.id === ytApp.userId);
        if (applicant && !applicant.rankIds.includes("rank-youtuber")) {
          applicant.rankIds.push("rank-youtuber");
          broadcastAll("member:updated", toPublicUser(applicant));
        }
      }
      broadcastAll("youtuber:moderated", ytApp);
    } else if (kind === "texture-gen") {
      const texApp = store.textureGenApplications.find((a) => a.id === id);
      if (!texApp) {
        res.status(404).json({ error: "Texture Generator application not found." });
        return;
      }
      texApp.status = decision;
      updatedItem = texApp;
      submitterId = texApp.userId;
      itemLabel = "Texture Generator Rank Application";
      if (decision === "approved") {
        const applicant = store.users.find((u) => u.id === texApp.userId);
        if (applicant && !applicant.rankIds.includes("rank-texture-gen")) {
          applicant.rankIds.push("rank-texture-gen");
          broadcastAll("member:updated", toPublicUser(applicant));
        }
      }
      broadcastAll("textureGen:moderated", texApp);
    } else {
      res.status(400).json({ error: "Invalid approval kind." });
      return;
    }
    const reqNotif = store.notifications.find(
      (n) => n.type === "approval_request" && n.targetId === id
    );
    if (reqNotif) {
      reqNotif.status = decision;
      if (!reqNotif.readBy.includes(user.id)) reqNotif.readBy.push(user.id);
      broadcastAll("notification:updated", reqNotif);
    }
    if (submitterId && submitterId !== user.id) {
      const resultNotif = {
        id: `notif-${crypto2.randomUUID()}`,
        type: "approval_result",
        title: decision === "approved" ? "Submission Approved" : "Submission Declined",
        message: `"${itemLabel}" was ${decision} by @${user.username}.`,
        targetKind: kind,
        targetId: id,
        senderUserId: user.id,
        recipientUserIds: [submitterId],
        status: decision,
        readBy: [],
        createdAt: now
      };
      store.notifications.unshift(resultNotif);
      broadcastAll("notification:created", resultNotif, (m) => m.userId === submitterId);
    }
    schedulePersist();
    res.json(updatedItem);
  });
  app.post("/api/admin/ranks", requireAuth, (req, res) => {
    const user = req.authUser;
    const perms = getPermissionsForUser(user);
    if (!user.isOwner && !perms.isAdmin && !perms.canManageRanks) {
      res.status(403).json({ error: "Rank management permission required." });
      return;
    }
    const name = String(req.body?.name || "").trim();
    const color = String(req.body?.color || "cyan");
    const rawIconUrl = typeof req.body?.iconUrl === "string" ? req.body.iconUrl.trim() : "";
    const p = req.body?.permissions ?? {};
    if (name.length < 2 || name.length > 24) {
      res.status(400).json({ error: "Rank name must be 2 to 24 characters." });
      return;
    }
    if (!["cyan", "violet", "amber", "emerald", "rose"].includes(color)) {
      res.status(400).json({ error: "Invalid rank color." });
      return;
    }
    if (rawIconUrl && !isSafeImageRef(rawIconUrl)) {
      res.status(400).json({
        error: "Rank icon must be a valid PNG/JPG/WebP image upload or https:// URL."
      });
      return;
    }
    if (store.ranks.some((r) => r.name.toLowerCase() === name.toLowerCase())) {
      res.status(409).json({ error: "A rank with that name already exists." });
      return;
    }
    const newRank = {
      id: `rank-${crypto2.randomUUID()}`,
      name,
      color,
      ...rawIconUrl ? { iconUrl: rawIconUrl } : {},
      permissions: {
        isAdmin: Boolean(p.isAdmin),
        canApprove: Boolean(p.canApprove),
        canManageRanks: Boolean(p.canManageRanks),
        canModerate: Boolean(p.canModerate)
      }
    };
    store.ranks.push(newRank);
    schedulePersist();
    broadcastAll("ranks:updated", store.ranks);
    res.status(201).json(newRank);
  });
  app.patch("/api/admin/ranks/:id", requireAuth, (req, res) => {
    const user = req.authUser;
    const perms = getPermissionsForUser(user);
    if (!user.isOwner && !perms.isAdmin && !perms.canManageRanks) {
      res.status(403).json({ error: "Rank management permission required." });
      return;
    }
    const rank = store.ranks.find((r) => r.id === req.params.id);
    if (!rank) {
      res.status(404).json({ error: "Rank not found." });
      return;
    }
    const rawIconUrl = typeof req.body?.iconUrl === "string" ? req.body.iconUrl.trim() : "";
    if (rawIconUrl && !isSafeImageRef(rawIconUrl)) {
      res.status(400).json({
        error: "Rank icon must be a valid PNG/JPG/WebP image upload or https:// URL."
      });
      return;
    }
    if (rawIconUrl) {
      rank.iconUrl = rawIconUrl;
    } else {
      delete rank.iconUrl;
    }
    schedulePersist();
    broadcastAll("ranks:updated", store.ranks);
    res.json(rank);
  });
  app.post("/api/games", requireAuth, (req, res) => {
    const user = req.authUser;
    if (!user.isOwner) {
      res.status(403).json({ error: "Only the studio owner can add games." });
      return;
    }
    const name = String(req.body?.name || "").trim();
    const url = String(req.body?.url || "").trim();
    const description = String(req.body?.description || "").trim();
    const genreInput = String(req.body?.genre || "").trim();
    const rawCat = String(req.body?.category || "custom").trim();
    const category = rawCat === "fps" || rawCat === "arena" || rawCat === "racing-party" || rawCat === "custom" ? rawCat : "custom";
    if (name.length < 2 || name.length > 50) {
      res.status(400).json({ error: "Game name must be 2 to 50 characters." });
      return;
    }
    if (!isValidHttpUrl(url) || url.length > 400) {
      res.status(400).json({ error: "Game URL must start with https:// or http://." });
      return;
    }
    if (description.length < 3 || description.length > 240) {
      res.status(400).json({ error: "Description must be 3 to 240 characters." });
      return;
    }
    const newGame = {
      id: `custom-game-${crypto2.randomUUID().slice(0, 8)}`,
      name,
      url,
      description,
      genre: (genreInput || "Custom Web").slice(0, 32),
      category,
      createdBy: user.id,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    store.customGames.unshift(newGame);
    schedulePersist();
    const payload = {
      customGames: store.customGames,
      removedGameIds: store.removedGameIds
    };
    broadcastAll("games:updated", payload);
    res.status(201).json({ game: newGame, ...payload });
  });
  app.delete("/api/games/:id", requireAuth, (req, res) => {
    const user = req.authUser;
    if (!user.isOwner) {
      res.status(403).json({ error: "Only the studio owner can delete games." });
      return;
    }
    const gameId = String(req.params.id || "").trim().slice(0, 80);
    if (!gameId) {
      res.status(400).json({ error: "Invalid game ID." });
      return;
    }
    const customIdx = store.customGames.findIndex((g) => g.id === gameId);
    if (customIdx !== -1) {
      store.customGames.splice(customIdx, 1);
    } else if (!store.removedGameIds.includes(gameId)) {
      store.removedGameIds.push(gameId);
    }
    schedulePersist();
    const payload = {
      customGames: store.customGames,
      removedGameIds: store.removedGameIds
    };
    broadcastAll("games:updated", payload);
    res.json({ ok: true, ...payload });
  });
  const SOCIAL_PLATFORMS = /* @__PURE__ */ new Set([
    "youtube",
    "instagram",
    "discord",
    "tiktok",
    "twitch",
    "x",
    "facebook",
    "other"
  ]);
  function isBlockedPrivateHost(hostname) {
    const h = hostname.toLowerCase().replace(/^\[|\]$/g, "");
    if (h === "localhost" || h === "127.0.0.1" || h === "::1" || h === "0.0.0.0" || h.endsWith(".local") || h.endsWith(".internal")) {
      return true;
    }
    if (/^10\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h) || /^127\./.test(h)) {
      return true;
    }
    const match172 = /^172\.(\d+)\./.exec(h);
    if (match172) {
      const second = Number(match172[1]);
      if (second >= 16 && second <= 31) return true;
    }
    if (/^(fc|fd|fe80)/i.test(h)) return true;
    return false;
  }
  function decodeHtmlEntities(input) {
    return input.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&#x27;|&apos;/gi, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ");
  }
  function responseAllowsIframe(headers) {
    const xfo = (headers.get("x-frame-options") || "").toLowerCase();
    if (xfo.includes("deny") || xfo.includes("sameorigin")) {
      return false;
    }
    const csp = (headers.get("content-security-policy") || "").toLowerCase();
    const faMatch = /frame-ancestors\s+([^;]+)/i.exec(csp);
    if (faMatch) {
      const directive = faMatch[1].trim();
      if (directive !== "*") {
        return false;
      }
    }
    return true;
  }
  function extractYtInitialDataDetails(html) {
    const videos = [];
    const seen = /* @__PURE__ */ new Set();
    let bannerUrl = "";
    let subscriberText = "";
    const match = /var ytInitialData\s*=\s*(\{[\s\S]*?\});\s*<\/script>/i.exec(html);
    if (match?.[1]) {
      try {
        const parsed = JSON.parse(match[1]);
        const walk = (node) => {
          if (!node || typeof node !== "object") return;
          if (Array.isArray(node)) {
            for (const item of node) walk(item);
            return;
          }
          const rec = node;
          if (!bannerUrl && rec.pageHeaderViewModel && typeof rec.pageHeaderViewModel === "object") {
            const ph = rec.pageHeaderViewModel;
            const bannerObj = ph.banner;
            const imgBanner = bannerObj?.imageBannerViewModel;
            const imgs = imgBanner?.image?.sources;
            if (Array.isArray(imgs) && imgs.length > 0 && imgs[imgs.length - 1]?.url) {
              bannerUrl = String(imgs[imgs.length - 1].url);
            }
          }
          if (!subscriberText && rec.metadataParts && Array.isArray(rec.metadataParts)) {
            for (const part of rec.metadataParts) {
              const txt = part.text?.content;
              if (typeof txt === "string" && /subscriber/i.test(txt)) {
                subscriberText = txt;
                break;
              }
            }
          }
          if (videos.length < 18) {
            const vr = rec.videoRenderer || rec.gridVideoRenderer;
            if (vr && typeof vr.videoId === "string" && /^[A-Za-z0-9_-]{6,20}$/.test(vr.videoId)) {
              const vidId = vr.videoId;
              if (!seen.has(vidId)) {
                seen.add(vidId);
                const titleObj = vr.title;
                const runs = Array.isArray(titleObj?.runs) ? titleObj.runs.map((r) => r.text || "").join("") : String(titleObj?.simpleText || "");
                const ownerRuns = vr.ownerText?.runs;
                const author = ownerRuns?.[0]?.text || "";
                const duration = String(
                  vr.lengthText?.simpleText || ""
                );
                const views = String(
                  vr.shortViewCountText?.simpleText || vr.viewCountText?.simpleText || ""
                );
                const publishedAt = String(
                  vr.publishedTimeText?.simpleText || ""
                );
                if (runs.trim()) {
                  videos.push({
                    videoId: vidId,
                    title: runs.trim().slice(0, 140),
                    thumbnailUrl: `https://i.ytimg.com/vi/${encodeURIComponent(vidId)}/hqdefault.jpg`,
                    publishedAt,
                    author: author.slice(0, 80),
                    views: views.slice(0, 40),
                    duration: duration.slice(0, 20),
                    url: `https://www.youtube.com/watch?v=${encodeURIComponent(vidId)}`
                  });
                }
              }
            }
          }
          for (const key of Object.keys(rec)) {
            walk(rec[key]);
          }
        };
        walk(parsed);
      } catch {
      }
    }
    return { videos, bannerUrl, subscriberText };
  }
  function extractReadableSnapshot(html, baseUrl) {
    const cleaned = html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<noscript[\s\S]*?<\/noscript>/gi, " ");
    const paragraphs = [];
    const pRegex = /<(?:p|h1|h2|li)[^>]*>([\s\S]*?)<\/(?:p|h1|h2|li)>/gi;
    let pMatch;
    while ((pMatch = pRegex.exec(cleaned)) !== null && paragraphs.length < 8) {
      const stripped = decodeHtmlEntities(pMatch[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
      if (stripped.length >= 28 && !paragraphs.includes(stripped)) {
        paragraphs.push(stripped.slice(0, 260));
      }
    }
    const links = [];
    const seenUrls = /* @__PURE__ */ new Set();
    const aRegex = /<a[^>]+href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let aMatch;
    while ((aMatch = aRegex.exec(cleaned)) !== null && links.length < 10) {
      const hrefRaw = aMatch[1].trim();
      const label = decodeHtmlEntities(aMatch[2].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
      if (!label || label.length < 2 || label.length > 60) continue;
      try {
        const resolved = new URL(hrefRaw, baseUrl);
        if (!["http:", "https:"].includes(resolved.protocol)) continue;
        if (isBlockedPrivateHost(resolved.hostname)) continue;
        const absUrl = resolved.toString();
        if (absUrl === baseUrl || seenUrls.has(absUrl)) continue;
        seenUrls.add(absUrl);
        links.push({ label, url: absUrl });
      } catch {
      }
    }
    return { paragraphs, links };
  }
  async function fetchYouTubeChannelRss(channelId, signal) {
    const list = [];
    try {
      const feedRes = await fetch(
        `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`,
        { signal }
      );
      if (feedRes.ok) {
        const xml = (await feedRes.text()).slice(0, 3e5);
        const entryRegex = /<entry>([\s\S]*?)<\/entry>/gi;
        let match;
        while ((match = entryRegex.exec(xml)) !== null && list.length < 15) {
          const block = match[1];
          const vidId = /<yt:videoId>([^<]+)<\/yt:videoId>/i.exec(block)?.[1]?.trim();
          const vidTitle = /<title>([^<]+)<\/title>/i.exec(block)?.[1]?.trim();
          const authorName = /<name>([^<]+)<\/name>/i.exec(block)?.[1]?.trim() || "";
          const publishedAt = /<published>([^<]+)<\/published>/i.exec(block)?.[1]?.trim() || "";
          if (vidId) {
            list.push({
              videoId: vidId,
              title: decodeHtmlEntities(vidTitle || "YouTube Video"),
              thumbnailUrl: `https://i.ytimg.com/vi/${encodeURIComponent(vidId)}/hqdefault.jpg`,
              publishedAt,
              author: decodeHtmlEntities(authorName),
              url: `https://www.youtube.com/watch?v=${encodeURIComponent(vidId)}`
            });
          }
        }
      }
    } catch {
    }
    return list;
  }
  app.post("/api/social-items", requireAuth, (req, res) => {
    const user = req.authUser;
    const perms = getPermissionsForUser(user);
    const rawPlatform = String(req.body?.platform || "other").trim().toLowerCase();
    const platform = SOCIAL_PLATFORMS.has(rawPlatform) ? rawPlatform : "other";
    const title = String(req.body?.title || "").trim().slice(0, 80);
    const handle = String(req.body?.handle || "").trim().slice(0, 64);
    const url = String(req.body?.url || "").trim();
    const description = String(req.body?.description || "").trim().slice(0, 240);
    const wantsOfficial = Boolean(req.body?.isOfficial) && (user.isOwner || perms.isAdmin);
    if (title.length < 2) {
      res.status(400).json({ error: "Title must be at least 2 characters." });
      return;
    }
    if (!isValidHttpUrl(url) || url.length > 500) {
      res.status(400).json({ error: "URL must start with https:// or http://." });
      return;
    }
    const item = {
      id: `social-${crypto2.randomUUID().slice(0, 8)}`,
      platform,
      title,
      handle,
      url,
      description,
      addedByUserId: user.id,
      addedByUsername: user.username,
      isOfficial: wantsOfficial,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    store.socialItems.unshift(item);
    if (store.socialItems.length > 100) {
      store.socialItems = store.socialItems.slice(0, 100);
    }
    schedulePersist();
    broadcastAll("social:updated", store.socialItems);
    res.status(201).json({ item, socialItems: store.socialItems });
  });
  app.delete("/api/social-items/:id", requireAuth, (req, res) => {
    const user = req.authUser;
    const perms = getPermissionsForUser(user);
    const item = store.socialItems.find((s) => s.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: "Social item not found." });
      return;
    }
    if (item.addedByUserId !== user.id && !user.isOwner && !perms.isAdmin) {
      res.status(403).json({ error: "Only the creator, Admin, or Owner can delete this link." });
      return;
    }
    store.socialItems = store.socialItems.filter((s) => s.id !== item.id);
    schedulePersist();
    broadcastAll("social:updated", store.socialItems);
    res.json({ ok: true, socialItems: store.socialItems });
  });
  app.post("/api/social/resolve", requireAuth, async (req, res) => {
    const rawUrl = String(req.body?.url || "").trim();
    if (!isValidHttpUrl(rawUrl) || rawUrl.length > 500) {
      res.status(400).json({ error: "Valid https:// or http:// URL required." });
      return;
    }
    let parsedUrl;
    try {
      parsedUrl = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: "Invalid URL." });
      return;
    }
    if (isBlockedPrivateHost(parsedUrl.hostname)) {
      res.status(400).json({ error: "Private or local network URLs are not allowed." });
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9e3);
    try {
      const discordMatch = /(?:discord\.gg|discord\.com\/invite|discordapp\.com\/invite)\/([A-Za-z0-9-]+)/i.exec(
        rawUrl
      );
      if (discordMatch) {
        const code = discordMatch[1];
        const invRes = await fetch(
          `https://discord.com/api/v9/invites/${encodeURIComponent(code)}?with_counts=true&with_expiration=true`,
          { signal: controller.signal }
        );
        if (invRes.ok) {
          const inv = await invRes.json();
          const iconUrl = inv.guild?.id && inv.guild?.icon ? `https://cdn.discordapp.com/icons/${inv.guild.id}/${inv.guild.icon}.png?size=256` : "";
          res.json({
            title: inv.guild?.name || `Discord Server (${code})`,
            description: inv.guild?.description || "Click Load Discord Widget or Join Server to view live Discord.",
            imageUrl: iconUrl,
            guildId: inv.guild?.id || "",
            memberCount: inv.approximate_member_count ?? null,
            onlineCount: inv.approximate_presence_count ?? null,
            canIframe: false,
            finalUrl: rawUrl
          });
          return;
        }
      }
      const pageRes = await fetch(rawUrl, {
        signal: controller.signal,
        redirect: "follow",
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "en-US,en;q=0.9"
        }
      });
      const finalUrl = pageRes.url || rawUrl;
      let finalHost = parsedUrl.hostname;
      try {
        finalHost = new URL(finalUrl).hostname;
        if (isBlockedPrivateHost(finalHost)) {
          res.status(400).json({ error: "Redirect to private host blocked." });
          return;
        }
      } catch {
      }
      const canIframe = responseAllowsIframe(pageRes.headers);
      const contentType = pageRes.headers.get("content-type") || "";
      if (!pageRes.ok) {
        res.json({
          title: parsedUrl.hostname,
          description: `Remote site responded with HTTP ${pageRes.status}. Open directly in a new tab if login is required.`,
          imageUrl: "",
          canIframe: false,
          finalUrl
        });
        return;
      }
      if (!contentType.includes("text/html") && !contentType.includes("application/xhtml+xml")) {
        res.json({
          title: parsedUrl.hostname,
          description: contentType,
          imageUrl: "",
          canIframe,
          finalUrl
        });
        return;
      }
      const text = (await pageRes.text()).slice(0, 3e6);
      const headSlice = text.slice(0, 2e5);
      const getMeta = (prop) => {
        const r1 = new RegExp(
          `<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']+)["']`,
          "i"
        );
        const r2 = new RegExp(
          `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${prop}["']`,
          "i"
        );
        return decodeHtmlEntities((r1.exec(headSlice)?.[1] || r2.exec(headSlice)?.[1] || "").trim());
      };
      const titleMatch = /<title[^>]*>([^<]+)<\/title>/i.exec(headSlice);
      const title = getMeta("og:title") || getMeta("twitter:title") || decodeHtmlEntities((titleMatch?.[1] || parsedUrl.hostname).trim());
      const description = getMeta("og:description") || getMeta("description") || getMeta("twitter:description");
      const imageUrl = getMeta("og:image") || getMeta("twitter:image");
      let channelId = "";
      let bannerUrl = "";
      let subscriberText = "";
      let channelVideos = [];
      const lowerHost = finalHost.toLowerCase();
      if (lowerHost.includes("youtube.com")) {
        const ytParsed = extractYtInitialDataDetails(text);
        bannerUrl = ytParsed.bannerUrl;
        subscriberText = ytParsed.subscriberText;
        channelVideos = [...ytParsed.videos];
        const cidMatch = /(?:channel_id=|"externalId":|"channelId":|\/channel\/)(UC[A-Za-z0-9_-]{16,32})/i.exec(
          text
        );
        if (cidMatch?.[1]) {
          channelId = cidMatch[1];
          const rssVideos = await fetchYouTubeChannelRss(channelId, controller.signal);
          const existingIds = new Set(channelVideos.map((v) => v.videoId));
          for (const rv of rssVideos) {
            if (!existingIds.has(rv.videoId)) {
              existingIds.add(rv.videoId);
              channelVideos.push(rv);
            }
          }
          if (rssVideos.length > 0 && channelVideos.length === rssVideos.length) {
            channelVideos = rssVideos;
          }
        }
        if (channelVideos.length === 0) {
          const [zayroRss, searchRes] = await Promise.all([
            fetchYouTubeChannelRss("UCWAJxDMeeqQMC5Iw9ZAynzA", controller.signal),
            fetch("https://www.youtube.com/results?search_query=minecraft+bloxd+io", {
              signal: controller.signal,
              headers: {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
                "Accept-Language": "en-US,en;q=0.9"
              }
            }).then((r) => r.ok ? r.text() : "").catch(() => "")
          ]);
          const seenHome = /* @__PURE__ */ new Set();
          for (const v of zayroRss.slice(0, 6)) {
            seenHome.add(v.videoId);
            channelVideos.push(v);
          }
          if (searchRes) {
            const parsedHomeSearch = extractYtInitialDataDetails(searchRes.slice(0, 2e6));
            for (const v of parsedHomeSearch.videos) {
              if (!seenHome.has(v.videoId) && channelVideos.length < 15) {
                seenHome.add(v.videoId);
                channelVideos.push(v);
              }
            }
          }
        }
      }
      const snapshot = !lowerHost.includes("youtube.com") ? extractReadableSnapshot(text.slice(0, 6e5), finalUrl) : { paragraphs: [], links: [] };
      res.json({
        title: title.slice(0, 140),
        description: description.slice(0, 280),
        imageUrl: isValidHttpUrl(imageUrl) ? imageUrl : "",
        bannerUrl: isValidHttpUrl(bannerUrl) ? bannerUrl : "",
        subscriberText: subscriberText.slice(0, 60),
        channelId,
        channelVideos: channelVideos.slice(0, 15),
        canIframe,
        finalUrl,
        readableParagraphs: snapshot.paragraphs,
        pageLinks: snapshot.links
      });
    } catch {
      res.json({
        title: parsedUrl.hostname,
        description: "",
        imageUrl: "",
        canIframe: false,
        finalUrl: rawUrl
      });
    } finally {
      clearTimeout(timer);
    }
  });
  app.post("/api/social/proxy", requireAuth, async (req, res) => {
    const rawUrl = String(req.body?.url || "").trim();
    if (!isValidHttpUrl(rawUrl) || rawUrl.length > 500) {
      res.status(400).json({ error: "Valid https:// or http:// URL required." });
      return;
    }
    let parsedUrl;
    try {
      parsedUrl = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: "Invalid URL." });
      return;
    }
    if (isBlockedPrivateHost(parsedUrl.hostname)) {
      res.status(400).json({ error: "Private or local network URLs are not allowed." });
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9e3);
    try {
      const pageRes = await fetch(rawUrl, {
        signal: controller.signal,
        redirect: "follow",
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "en-US,en;q=0.9"
        }
      });
      const finalUrl = pageRes.url || rawUrl;
      try {
        if (isBlockedPrivateHost(new URL(finalUrl).hostname)) {
          res.status(400).json({ error: "Redirect to private host blocked." });
          return;
        }
      } catch {
        res.status(400).json({ error: "Invalid redirect URL." });
        return;
      }
      const contentType = pageRes.headers.get("content-type") || "";
      if (!contentType.includes("text/html") && !contentType.includes("application/xhtml+xml")) {
        res.json({
          ok: false,
          reason: "non-html",
          contentType,
          finalUrl,
          status: pageRes.status
        });
        return;
      }
      const rawHtml = (await pageRes.text()).slice(0, 25e5);
      const safeBaseHref = finalUrl.replace(/["<>]/g, "");
      const titleMatch = /<title[^>]*>([^<]+)<\/title>/i.exec(rawHtml);
      const pageTitle = decodeHtmlEntities((titleMatch?.[1] || parsedUrl.hostname).trim()).slice(
        0,
        140
      );
      let cleanedHtml = rawHtml.replace(/<meta[^>]+http-equiv=["']?(?:Content-Security-Policy|X-Frame-Options)[^>]*>/gi, "").replace(/<base[^>]*>/gi, "");
      const sandboxShim = `<script>(function(){try{var noop=function(){};if(window.history){window.history.pushState=noop;window.history.replaceState=noop;}}catch(e){}})();</script>`;
      const baseTag = `<base href="${safeBaseHref}" target="_blank" />${sandboxShim}`;
      if (/<head[^>]*>/i.test(cleanedHtml)) {
        cleanedHtml = cleanedHtml.replace(/<head([^>]*)>/i, `<head$1>${baseTag}`);
      } else {
        cleanedHtml = `<head>${baseTag}</head>${cleanedHtml}`;
      }
      res.json({
        ok: true,
        html: cleanedHtml,
        finalUrl,
        title: pageTitle,
        status: pageRes.status
      });
    } catch {
      res.status(502).json({ error: "Could not load remote page for browser screen." });
    } finally {
      clearTimeout(timer);
    }
  });
  app.delete("/api/admin/ranks/:id", requireAuth, (req, res) => {
    const user = req.authUser;
    const perms = getPermissionsForUser(user);
    if (!user.isOwner && !perms.isAdmin && !perms.canManageRanks) {
      res.status(403).json({ error: "Rank management permission required." });
      return;
    }
    const idx = store.ranks.findIndex((r) => r.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: "Rank not found." });
      return;
    }
    if (store.ranks[idx].isSystem) {
      res.status(403).json({ error: "System ranks cannot be deleted." });
      return;
    }
    const [removed] = store.ranks.splice(idx, 1);
    for (const u of store.users) {
      u.rankIds = u.rankIds.filter((id) => id !== removed.id);
    }
    schedulePersist();
    broadcastAll("ranks:updated", store.ranks);
    broadcastAll("members:synced", store.users.map(toPublicUser));
    res.json({ ok: true });
  });
  app.post("/api/admin/users/:id/ranks", requireAuth, (req, res) => {
    const user = req.authUser;
    const perms = getPermissionsForUser(user);
    if (!user.isOwner && !perms.isAdmin && !perms.canManageRanks) {
      res.status(403).json({ error: "Rank management permission required." });
      return;
    }
    const target = store.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: "Member not found." });
      return;
    }
    const rawIds = Array.isArray(req.body?.rankIds) ? req.body.rankIds : [];
    const validSet = /* @__PURE__ */ new Set();
    for (const rid of rawIds) {
      if (typeof rid === "string" && store.ranks.some((r) => r.id === rid)) {
        validSet.add(rid);
      }
    }
    if (target.isOwner) {
      validSet.add("rank-admin");
    }
    target.rankIds = Array.from(validSet);
    schedulePersist();
    const pub = toPublicUser(target);
    broadcastAll("member:updated", pub);
    res.json({ user: pub });
  });
  app.get("/api/admin/source-code/files", requireAuth, (req, res) => {
    if (!req.authUser?.isOwner) {
      res.status(403).json({ error: "Owner access required." });
      return;
    }
    const files = collectProjectSourceFiles(ROOT_DIR);
    res.json({ files });
  });
  app.get("/api/admin/source-code/file", requireAuth, (req, res) => {
    if (!req.authUser?.isOwner) {
      res.status(403).json({ error: "Owner access required." });
      return;
    }
    const relPath = String(req.query.path || "");
    const safeResolved = resolveSafeSourcePath(relPath);
    if (!safeResolved) {
      res.status(404).json({ error: "File not found or restricted." });
      return;
    }
    const stat = fs3.statSync(safeResolved);
    if (stat.size > 512 * 1024) {
      res.json({ content: "[Binary or large asset file \u2014 download full ZIP to view]" });
      return;
    }
    const content = fs3.readFileSync(safeResolved, "utf8");
    res.json({ content });
  });
  app.get("/api/admin/source-code", requireAuth, async (req, res) => {
    if (!req.authUser?.isOwner) {
      res.status(403).json({ error: "Owner access required." });
      return;
    }
    try {
      const mode = String(req.query.mode || "source").toLowerCase();
      if (mode === "static") {
        const distDir2 = path3.join(ROOT_DIR, "dist");
        const zipBuffer2 = await buildVercelStaticZip(distDir2, ROOT_DIR);
        res.setHeader("Content-Type", "application/zip");
        res.setHeader("Content-Disposition", 'attachment; filename="zayro-studio-vercel-static.zip"');
        res.setHeader("Cache-Control", "no-store");
        res.send(zipBuffer2);
        return;
      }
      const files = collectProjectSourceFiles(ROOT_DIR);
      const zipBuffer = await buildVercelSourceZip(ROOT_DIR, files, resolveSafeSourcePath);
      res.setHeader("Content-Type", "application/zip");
      res.setHeader("Content-Disposition", 'attachment; filename="zayro-studio-full-code.zip"');
      res.setHeader("Cache-Control", "no-store");
      res.send(zipBuffer);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : "Could not build Vercel deployment package."
      });
    }
  });
  app.get("/api/admin/source-code/vercel", requireAuth, async (req, res) => {
    if (!req.authUser?.isOwner) {
      res.status(403).json({ error: "Owner access required." });
      return;
    }
    try {
      const distDir2 = path3.join(ROOT_DIR, "dist");
      const zipBuffer = await buildVercelStaticZip(distDir2, ROOT_DIR);
      res.setHeader("Content-Type", "application/zip");
      res.setHeader("Content-Disposition", 'attachment; filename="zayro-studio-vercel-static.zip"');
      res.setHeader("Cache-Control", "no-store");
      res.send(zipBuffer);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : "Could not build static Vercel package."
      });
    }
  });
  app.get("/api/admin/animations", requireAuth, (req, res) => {
    const user = req.authUser;
    const perms = getPermissionsForUser(user);
    if (!user.isOwner && !perms.isAdmin) {
      res.status(403).json({ error: "Admin access required." });
      return;
    }
    res.json({ animations: store.savedAnimations });
  });
  app.post("/api/admin/animations", requireAuth, (req, res) => {
    const user = req.authUser;
    const perms = getPermissionsForUser(user);
    if (!user.isOwner && !perms.isAdmin) {
      res.status(403).json({ error: "Admin access required." });
      return;
    }
    const rawId = typeof req.body?.id === "string" ? req.body.id.trim().slice(0, 80) : "";
    const title = String(req.body?.title || "").trim();
    const episodePart = String(req.body?.episodePart || "").trim().slice(0, 100);
    const description = String(req.body?.description || "").trim().slice(0, 320);
    const projectJson = typeof req.body?.projectJson === "string" ? req.body.projectJson : "";
    const durationSec = Math.max(1, Math.min(7200, Number(req.body?.durationSec) || 60));
    const startOffsetSec = Math.max(0, Math.min(7200, Number(req.body?.startOffsetSec) || 0));
    const actorCount = Math.max(0, Math.min(200, Math.floor(Number(req.body?.actorCount) || 0)));
    if (title.length < 2 || title.length > 120) {
      res.status(400).json({ error: "Animation title must be 2 to 120 characters." });
      return;
    }
    if (!projectJson || projectJson.length > 3.5 * 1024 * 1024) {
      res.status(400).json({ error: "Animation project JSON is empty or exceeds 3.5 MB." });
      return;
    }
    try {
      const parsed = JSON.parse(projectJson);
      if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.assets)) {
        res.status(400).json({ error: "Invalid animation project JSON structure." });
        return;
      }
    } catch {
      res.status(400).json({ error: "Invalid JSON in projectJson." });
      return;
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const existingIdx = rawId ? store.savedAnimations.findIndex((a) => a.id === rawId) : -1;
    let savedItem;
    if (existingIdx >= 0) {
      const prev = store.savedAnimations[existingIdx];
      savedItem = {
        ...prev,
        title,
        episodePart: episodePart || prev.episodePart,
        description: description || prev.description,
        durationSec,
        startOffsetSec,
        actorCount,
        projectJson,
        updatedAt: now
      };
      store.savedAnimations[existingIdx] = savedItem;
    } else {
      savedItem = {
        id: rawId && /^[a-zA-Z0-9_-]{3,80}$/.test(rawId) ? rawId : `anim-${crypto2.randomUUID().slice(0, 8)}`,
        title,
        episodePart: episodePart || title,
        description,
        durationSec,
        startOffsetSec,
        actorCount,
        projectJson,
        createdBy: user.username,
        createdAt: now,
        updatedAt: now,
        isBuiltin: false
      };
      store.savedAnimations.unshift(savedItem);
    }
    schedulePersist();
    res.json({ animation: savedItem });
  });
  app.delete("/api/admin/animations/:id", requireAuth, (req, res) => {
    const user = req.authUser;
    const perms = getPermissionsForUser(user);
    if (!user.isOwner && !perms.isAdmin) {
      res.status(403).json({ error: "Admin access required." });
      return;
    }
    const idx = store.savedAnimations.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: "Saved animation not found." });
      return;
    }
    if (store.savedAnimations[idx].isBuiltin) {
      res.status(403).json({ error: "Official built-in movie project cannot be deleted." });
      return;
    }
    store.savedAnimations.splice(idx, 1);
    schedulePersist();
    res.json({ ok: true });
  });
  app.get("/api/admin/backup", requireAuth, (req, res) => {
    if (!req.authUser?.isOwner) {
      res.status(403).json({ error: "Owner access required." });
      return;
    }
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="zayro-studio-backup.json"');
    res.send(JSON.stringify(store, null, 2));
  });
  app.post("/api/admin/restore", requireAuth, (req, res) => {
    if (!req.authUser?.isOwner) {
      res.status(403).json({ error: "Owner access required." });
      return;
    }
    const data = req.body;
    if (!data || !Array.isArray(data.users) || data.users.length === 0) {
      res.status(400).json({ error: "Invalid backup file: users list is missing." });
      return;
    }
    const base = createInitialStore();
    store = {
      ...base,
      ...data,
      users: data.users,
      ranks: Array.isArray(data.ranks) && data.ranks.length > 0 ? data.ranks : base.ranks,
      chatGroups: Array.isArray(data.chatGroups) && data.chatGroups.length > 0 ? data.chatGroups : base.chatGroups,
      meetingRooms: Array.isArray(data.meetingRooms) && data.meetingRooms.length > 0 ? data.meetingRooms : base.meetingRooms,
      customGames: Array.isArray(data.customGames) ? data.customGames : base.customGames,
      removedGameIds: Array.isArray(data.removedGameIds) ? data.removedGameIds.filter((x) => typeof x === "string") : base.removedGameIds,
      socialItems: Array.isArray(data.socialItems) ? data.socialItems : base.socialItems,
      savedAnimations: Array.isArray(data.savedAnimations) ? data.savedAnimations : base.savedAnimations
    };
    if (!store.savedAnimations.some((a) => a.id === "anim-blackout-part-2")) {
      store.savedAnimations.unshift(createBuiltinBlackoutPart2SavedAnimation());
    }
    schedulePersist();
    res.json({ ok: true, usersCount: store.users.length });
  });
  const geminiAi = process.env.GEMINI_API_KEY?.trim() ? new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY.trim(),
    httpOptions: { headers: { "User-Agent": "aistudio-build" } }
  }) : null;
  const geminiAudioAi = process.env.GEMINI_API_KEY?.trim() ? new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY.trim(),
    apiVersion: "v1beta",
    httpOptions: { headers: { "User-Agent": "aistudio-build" } }
  }) : null;
  app.post("/api/ai-animator/generate", async (req, res) => {
    try {
      if (!geminiAi) {
        res.status(503).json({
          error: "GEMINI_API_KEY is not configured on this server. Add it or use Offline Preview mode."
        });
        return;
      }
      const body = req.body;
      const promptText = String(body?.prompt || "").trim().slice(0, 1200);
      if (!promptText) {
        res.status(400).json({ error: "Please describe the video animation you want to generate." });
        return;
      }
      const durationSec = Math.max(6, Math.min(30, Number(body?.durationSec) || 12));
      const style = String(body?.style || "Action Movie").slice(0, 60);
      const skins = Array.isArray(body?.skins) ? body.skins.slice(0, 4) : [];
      const textures = Array.isArray(body?.resourceTextures) ? body.resourceTextures.slice(0, 6) : [];
      const skinDesc = skins.length > 0 ? skins.map((s, idx) => `slotIndex=${idx}: ${String(s.name || `Hero_${idx + 1}`)}`).join(", ") : "slotIndex=0: Hero_1, slotIndex=1: Rival_2";
      const texDesc = textures.length > 0 ? textures.map((t) => String(t.name || "block.png")).join(", ") : "procedural stone and grass voxel blocks";
      const sysInstruction = `You are a 3D Minecraft/Bloxd voxel movie director. Create a cohesive ${durationSec}-second multi-scene animated movie plan in JSON matching the user's prompt.
Style: ${style}
Available character slots: ${skinDesc}
Uploaded resource pack block textures: ${texDesc}
Rules:
- Create 3 to 5 continuous scenes covering 0 to ${durationSec} seconds without gaps.
- Keep actor positions within [-7, 7] on X and Z.
- Each scene must include dynamic actions ('idle','walk','sprint','attack','jump','wave') and vivid subtitles.
- narrationScript should be 1-3 punchy spoken narrator sentences matching the movie mood.`;
      const multimodalInputs = [{ type: "text", text: `${sysInstruction}

User Story Prompt: ${promptText}` }];
      const attachImagePart = (dataUrl) => {
        if (!dataUrl || typeof dataUrl !== "string") return;
        const m = dataUrl.match(/^data:(image\/(?:png|jpeg));base64,([A-Za-z0-9+/=]+)$/);
        if (!m) return;
        if (m[2].length > 35e4) return;
        multimodalInputs.push({
          type: "image",
          data: m[2],
          mime_type: m[1]
        });
      };
      for (const s of skins) attachImagePart(s.dataUrl);
      for (const t of textures.slice(0, 3)) attachImagePart(t.dataUrl);
      const interaction = await geminiAi.interactions.create({
        model: "gemini-helium",
        input: multimodalInputs,
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              title: { type: "string" },
              lightingTheme: { type: "string", enum: ["daylight", "sunset", "night", "cyber"] },
              skyHex: { type: "string" },
              groundHex: { type: "string" },
              narrationScript: { type: "string" },
              scenes: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    startSec: { type: "number" },
                    endSec: { type: "number" },
                    subtitle: { type: "string" },
                    cameraMode: {
                      type: "string",
                      enum: ["orbit", "push-in", "pan-left", "wide-battle", "hero-low"]
                    },
                    vfx: {
                      type: "string",
                      enum: ["none", "sparks", "shockwave", "portal", "rain"]
                    },
                    actors: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          slotIndex: { type: "number" },
                          label: { type: "string" },
                          action: {
                            type: "string",
                            enum: ["idle", "walk", "sprint", "attack", "jump", "wave"]
                          },
                          startX: { type: "number" },
                          startZ: { type: "number" },
                          endX: { type: "number" },
                          endZ: { type: "number" },
                          facingYawDeg: { type: "number" }
                        },
                        required: [
                          "slotIndex",
                          "label",
                          "action",
                          "startX",
                          "startZ",
                          "endX",
                          "endZ"
                        ]
                      }
                    }
                  },
                  required: ["startSec", "endSec", "subtitle", "cameraMode", "vfx", "actors"]
                }
              }
            },
            required: ["title", "lightingTheme", "skyHex", "groundHex", "narrationScript", "scenes"]
          }
        }
      });
      const rawJson = interaction.output_text || "{}";
      const parsed = JSON.parse(rawJson);
      res.json({ ok: true, plan: parsed });
    } catch (err) {
      console.error("Gemini AI Animator generation failed:", err);
      res.status(502).json({
        error: "Gemini Flash could not generate the video plan right now. Please try again."
      });
    }
  });
  app.post("/api/ai-animator/tts", async (req, res) => {
    try {
      if (!geminiAudioAi) {
        res.status(503).json({ error: "GEMINI_API_KEY is not configured for voiceover." });
        return;
      }
      const body = req.body;
      const text = String(body?.text || "").trim().slice(0, 600);
      if (!text) {
        res.status(400).json({ error: "Narration text is required." });
        return;
      }
      const voice = ["Kore", "Puck", "Charon", "Aoede"].includes(String(body?.voiceName)) ? String(body.voiceName) : "Charon";
      const interaction = await geminiAudioAi.interactions.create({
        model: "gemini-3.8-flash-lite-tts",
        input: text,
        response_format: { type: "audio" },
        generation_config: {
          speech_config: [
            {
              language: "en-US",
              voice
            }
          ]
        },
        store: false
      });
      const audioBase64 = interaction.output_audio?.data;
      if (!audioBase64) {
        res.status(502).json({ error: "Audio output unavailable." });
        return;
      }
      res.json({ ok: true, audioBase64, mimeType: "audio/wav" });
    } catch (err) {
      console.error("Gemini TTS failed:", err);
      res.status(502).json({ error: "Voiceover generation failed." });
    }
  });
  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });
  server.on("upgrade", (req, socket, head) => {
    try {
      const url = new URL(req.url || "/", "http://localhost");
      if (url.pathname === "/ws") {
        wss.handleUpgrade(req, socket, head, (ws) => {
          wss.emit("connection", ws, req);
        });
      } else if (process.env.DISABLE_HMR === "true") {
        socket.destroy();
      }
    } catch {
      socket.destroy();
    }
  });
  const distDir = path3.resolve(ROOT_DIR, "dist");
  const distIndexPath = path3.resolve(distDir, "index.html");
  const isProd = process.env.NODE_ENV === "production" || Boolean(process.env.RENDER) || process.env.npm_lifecycle_event === "start";
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === "true" ? false : { server }
      },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir, { maxAge: "1d" }));
    app.get("*", (_req, res) => {
      if (fs3.existsSync(distIndexPath)) {
        res.sendFile(distIndexPath);
      } else {
        res.status(503).send("Production build not found. Run `npm run build` first.");
      }
    });
  }
  app.use((err, _req, res, _next) => {
    if (res.headersSent) return;
    if (err?.type === "entity.too.large") {
      res.status(413).json({ error: "Upload payload is too large (max 4 MB JSON)." });
      return;
    }
    if (err?.type === "entity.parse.failed") {
      res.status(400).json({ error: "Invalid JSON request body." });
      return;
    }
    console.error("Unhandled API error:", err);
    res.status(err?.status || 500).json({ error: "Server error occurred. Please retry." });
  });
  wss.on("connection", (ws) => {
    const socketId = crypto2.randomUUID();
    const meta = {
      socketId,
      ws,
      userId: null,
      roomId: null,
      broadcastStreamId: null,
      watchingStreamId: null
    };
    wsClients.set(socketId, meta);
    const removeFromMeetingRoom = () => {
      if (!meta.roomId) return;
      const roomPeers = meetingRoomsState.get(meta.roomId);
      if (roomPeers && roomPeers.delete(socketId)) {
        const leftRoomId = meta.roomId;
        if (roomPeers.size === 0) meetingRoomsState.delete(leftRoomId);
        broadcastAll("meet:peerLeft", { roomId: leftRoomId, socketId });
        broadcastAll("meet:state", getMeetingSnapshot());
      }
      meta.roomId = null;
    };
    const leaveWatchingLiveStream = () => {
      if (!meta.watchingStreamId) return;
      const stream = liveStreamsMap.get(meta.watchingStreamId);
      const leftStreamId = meta.watchingStreamId;
      meta.watchingStreamId = null;
      if (stream && stream.viewers.delete(socketId)) {
        if (stream.streamerSocketId) {
          const hostMeta = wsClients.get(stream.streamerSocketId);
          if (hostMeta) {
            sendWs(hostMeta.ws, "live:viewerLeft", {
              streamId: leftStreamId,
              viewerSocketId: socketId
            });
          }
        }
        broadcastAll("live:viewerCount", {
          streamId: leftStreamId,
          viewerCount: stream.viewers.size
        });
      }
    };
    ws.on("message", (raw) => {
      try {
        const parsed = JSON.parse(raw.toString());
        const event = parsed.event;
        const payload = parsed.payload ?? {};
        if (event === "auth") {
          const uid = typeof parsed.token === "string" ? verifyToken(parsed.token) : null;
          if (!uid) {
            ws.close(4001, "Unauthorized");
            return;
          }
          meta.userId = uid;
          sendWs(ws, "ws:identity", { socketId });
          broadcastPresenceCount();
          return;
        }
        if (!meta.userId) return;
        const user = store.users.find((u) => u.id === meta.userId);
        if (!user) return;
        if (event === "meet:join") {
          const roomId = String(payload.roomId || "");
          if (!store.meetingRooms.some((r) => r.id === roomId)) return;
          if (meta.roomId && meta.roomId !== roomId) {
            removeFromMeetingRoom();
          }
          meta.roomId = roomId;
          let roomPeers = meetingRoomsState.get(roomId);
          if (!roomPeers) {
            roomPeers = /* @__PURE__ */ new Map();
            meetingRoomsState.set(roomId, roomPeers);
          }
          const participant = {
            socketId,
            userId: user.id,
            username: user.username,
            name: user.name,
            avatarUrl: user.avatarUrl,
            audioEnabled: Boolean(payload.audioEnabled),
            videoEnabled: Boolean(payload.videoEnabled),
            screenSharing: Boolean(payload.screenSharing),
            handRaised: Boolean(payload.handRaised),
            joinedAt: (/* @__PURE__ */ new Date()).toISOString()
          };
          roomPeers.set(socketId, participant);
          const list = Array.from(roomPeers.values());
          sendWs(ws, "meet:joined", { roomId, selfSocketId: socketId, participants: list });
          broadcastAll("meet:state", getMeetingSnapshot());
        } else if (event === "meet:leave") {
          removeFromMeetingRoom();
        } else if (event === "meet:updateState") {
          const roomId = String(payload.roomId || meta.roomId || "");
          const roomPeers = meetingRoomsState.get(roomId);
          const current = roomPeers?.get(socketId);
          if (current) {
            if (typeof payload.audioEnabled === "boolean") current.audioEnabled = payload.audioEnabled;
            if (typeof payload.videoEnabled === "boolean") current.videoEnabled = payload.videoEnabled;
            if (typeof payload.screenSharing === "boolean") current.screenSharing = payload.screenSharing;
            if (typeof payload.handRaised === "boolean") current.handRaised = payload.handRaised;
            broadcastAll("meet:state", getMeetingSnapshot());
          }
        } else if (event === "meet:react") {
          const roomId = String(payload.roomId || meta.roomId || "");
          const emoji = String(payload.emoji || "").slice(0, 8);
          if (roomId && emoji) {
            broadcastAll("meet:reaction", { roomId, username: user.username, emoji });
          }
        } else if (event === "meet:hostAction") {
          const roomId = String(payload.roomId || "");
          const action = payload.action === "kick" ? "kick" : "mute";
          const targetSocketId = String(payload.targetSocketId || "");
          const room = store.meetingRooms.find((r) => r.id === roomId);
          const perms = getPermissionsForUser(user);
          const canHost = user.isOwner || perms.isAdmin || perms.canModerate || room?.createdBy === user.id;
          if (!canHost) return;
          const targetMeta = wsClients.get(targetSocketId);
          if (targetMeta && targetMeta.roomId === roomId) {
            sendWs(targetMeta.ws, "meet:hostCommand", {
              roomId,
              action,
              byUsername: user.username
            });
            if (action === "kick") {
              const peers = meetingRoomsState.get(roomId);
              peers?.delete(targetSocketId);
              targetMeta.roomId = null;
              broadcastAll("meet:peerLeft", { roomId, socketId: targetSocketId });
              broadcastAll("meet:state", getMeetingSnapshot());
            }
          }
        } else if (event === "live:registerBroadcaster") {
          const streamId = String(payload.streamId || "");
          const stream = liveStreamsMap.get(streamId);
          if (!stream || stream.streamerId !== user.id || stream.status !== "live") return;
          stream.streamerSocketId = socketId;
          meta.broadcastStreamId = streamId;
          broadcastAll("live:updated", toPublicLiveStream(stream));
          for (const viewerSocketId of stream.viewers) {
            if (viewerSocketId !== socketId) {
              sendWs(ws, "live:viewerJoined", { streamId, viewerSocketId });
            }
          }
        } else if (event === "live:join") {
          const streamId = String(payload.streamId || "");
          const stream = liveStreamsMap.get(streamId);
          if (!stream) return;
          if (meta.watchingStreamId && meta.watchingStreamId !== streamId) {
            leaveWatchingLiveStream();
          }
          meta.watchingStreamId = streamId;
          stream.viewers.add(socketId);
          if (stream.streamerSocketId && stream.streamerSocketId !== socketId && stream.status === "live") {
            const hostMeta = wsClients.get(stream.streamerSocketId);
            if (hostMeta) {
              sendWs(hostMeta.ws, "live:viewerJoined", {
                streamId,
                viewerSocketId: socketId
              });
            }
          }
          broadcastAll("live:viewerCount", {
            streamId,
            viewerCount: stream.viewers.size
          });
        } else if (event === "live:leave") {
          leaveWatchingLiveStream();
        } else if (event === "live:rtc:offer" || event === "live:rtc:answer" || event === "live:rtc:ice") {
          const targetSocketId = String(payload.targetSocketId || "");
          const targetMeta = wsClients.get(targetSocketId);
          if (!targetMeta || !targetMeta.userId) return;
          sendWs(targetMeta.ws, event, {
            ...payload,
            fromSocketId: socketId
          });
        } else if (event === "rtc:offer" || event === "rtc:answer" || event === "rtc:ice") {
          const targetSocketId = String(payload.targetSocketId || "");
          const targetMeta = wsClients.get(targetSocketId);
          if (!targetMeta || !targetMeta.userId) return;
          sendWs(targetMeta.ws, event, {
            ...payload,
            fromSocketId: socketId
          });
        } else if (event === "codm:list_rooms") {
          codmManager.listRooms(ws);
        } else if (event === "codm:create_room") {
          codmManager.createRoom(
            {
              socketId,
              userId: user.id,
              username: user.username,
              name: user.name,
              avatarUrl: user.avatarUrl,
              ws
            },
            payload.name,
            payload.scoreLimit
          );
        } else if (event === "codm:join_room") {
          codmManager.joinRoom(
            {
              socketId,
              userId: user.id,
              username: user.username,
              name: user.name,
              avatarUrl: user.avatarUrl,
              ws
            },
            payload.roomId
          );
        } else if (event === "codm:leave_room") {
          codmManager.leaveRoom(socketId);
        } else if (event === "codm:start_vote") {
          codmManager.startVote(socketId);
        } else if (event === "codm:cast_vote") {
          codmManager.castVote(socketId, payload.vote);
        } else if (event === "codm:state") {
          codmManager.updatePlayerState(socketId, payload);
        } else if (event === "codm:fire") {
          codmManager.handleFire(socketId, payload);
        } else if (event === "codm:stim") {
          codmManager.useStim(socketId);
        }
      } catch {
      }
    });
    ws.on("close", () => {
      codmManager.leaveRoom(socketId);
      removeFromMeetingRoom();
      leaveWatchingLiveStream();
      if (meta.broadcastStreamId) {
        const stream = liveStreamsMap.get(meta.broadcastStreamId);
        if (stream && stream.streamerSocketId === socketId && stream.status === "live") {
          endLiveStreamWithRemoval(stream);
        }
      }
      wsClients.delete(socketId);
      broadcastPresenceCount();
    });
  });
  const wsHeartbeat = setInterval(() => {
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.ping();
      }
    }
  }, 25e3);
  wss.on("close", () => clearInterval(wsHeartbeat));
  server.keepAliveTimeout = 12e4;
  server.headersTimeout = 125e3;
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Zayro Studio running on http://0.0.0.0:${PORT}`);
  });
}
process.on("unhandledRejection", (reason) => {
  console.error("Unhandled promise rejection:", reason);
});
process.on("uncaughtException", (err) => {
  console.error("Uncaught exception:", err);
});
void startServer();
