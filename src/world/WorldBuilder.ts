import * as THREE from 'three';
import { WorldLightAnchor } from '../data/types';
import { WATER_LEVEL } from '../engine/WaterReflection';
import { createScatteredRocksMesh, getRockVariant, ScatteredRockSpec, TreeSystem } from './OrganicNature';
import { getWorldTextures } from './ProceduralTextures';

export interface ObstacleCircle {
  x: number;
  z: number;
  radius: number;
}

export interface RiverBoulderSpec {
  x: number;
  z: number;
  radius: number;
}

export const WORLD_LIMIT = 84;
export const WATERFALL_POS = new THREE.Vector3(-32, 0, -36);
export const WATERFALL_SIDE_POS = new THREE.Vector3(-16.5, 0, -38.5);
export const SHRINE_POS = new THREE.Vector3(28, 2.0, -24);
export const PLAYER_SPAWN = new THREE.Vector3(-8.5, 0, -4.5);
export const HORSE_SPAWN = new THREE.Vector3(-14.5, 0, -10.5);
export const VILLAGE_POS = new THREE.Vector3(-46, 1.35, 36);
export const RUINS_POS = new THREE.Vector3(38, 0.85, 20);
export const SHOGUN_ALTAR_POS = new THREE.Vector3(58, 2.2, 56);
export const MOONLIT_CAVE_POS = new THREE.Vector3(-4, 0.5, -24.5);
export const SPIDER_LAIR_POS = new THREE.Vector3(11, 0.75, 32);
export const SAKURA_GROVE_POS = new THREE.Vector3(-48, 1.0, -4);
export const CITY_POS = new THREE.Vector3(-6, 1.05, 58);

export const VILLAGE_SAFE_BOUNDS = {
  minX: -65.5,
  maxX: -28.0,
  minZ: 22.2,
  maxZ: 58.0,
};

export function isInVillageSafeZone(x: number, z: number, margin = 0): boolean {
  const eastLimit = z > 36.2 ? -31.8 : VILLAGE_SAFE_BOUNDS.maxX;
  return (
    x >= VILLAGE_SAFE_BOUNDS.minX - margin &&
    x <= eastLimit + margin &&
    z >= VILLAGE_SAFE_BOUNDS.minZ - margin &&
    z <= VILLAGE_SAFE_BOUNDS.maxZ + margin
  );
}

export function pushOutOfVillageSafeZone(pos: THREE.Vector3, margin = 1.4): void {
  if (!isInVillageSafeZone(pos.x, pos.z, margin)) return;
  const minX = VILLAGE_SAFE_BOUNDS.minX - margin;
  const maxX = (pos.z > 36.2 ? -31.8 : VILLAGE_SAFE_BOUNDS.maxX) + margin;
  const minZ = VILLAGE_SAFE_BOUNDS.minZ - margin;
  const maxZ = VILLAGE_SAFE_BOUNDS.maxZ + margin;
  const dLeft = Math.abs(pos.x - minX);
  const dRight = Math.abs(maxX - pos.x);
  const dNorth = Math.abs(pos.z - minZ);
  const dSouth = Math.abs(maxZ - pos.z);
  const best = Math.min(dLeft, dRight, dNorth, dSouth);
  if (best === dNorth) pos.z = minZ;
  else if (best === dRight) pos.x = maxX;
  else if (best === dSouth) pos.z = maxZ;
  else pos.x = minX;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Expanded 168x168m analytical heightfield uniting all MMORPG zones seamlessly
 * plus Two Connected Winding Rivers draining Moonlit Mirror Lake southward:
 * 1. NW (-44..-10, -48..-22): Twin-Tier Waterfall Gorge & Plunge Pool
 * 2. Center (-36..12, -26..24): Moonlit Mirror Lake + Moon-Bridge + Cypress Islet
 * 3. W (-60..-34, -18..10): Sakura Blossom Grove Terrace (y=1.0)
 * 4. NE (16..56, -52..-12): Grand Obsidian Sanctuary Complex (y=2.0)
 * 5. SW (-64..-32, 22..56): Cozy Crimson Torii Village & Waterwheel Mill (y=1.35)
 * 6. South (-22..10, 44..72): Ironvale Walled City & Grand Gatehouse (y=1.05)
 * 7. E/SE (22..68, 4..44): Cursed Pine Grounds & Ruined Castle Arena
 * 8. Far SE (44..74, 44..72): Shogun's Basalt Sanctum (y=2.2)
 */
export function getTerrainHeight(x: number, z: number): number {
  let h =
    0.72 +
    Math.sin(x * 0.065) * 0.28 +
    Math.cos(z * 0.072) * 0.25 +
    Math.sin((x + z) * 0.11) * 0.14;

  // Main Mirror Lake basin
  const lakeDx = (x + 12.0) / 23.0;
  const lakeDz = (z - 2.0) / 21.0;
  const lakeDist = Math.sqrt(lakeDx * lakeDx + lakeDz * lakeDz);
  const lakeCarve = 1 - smoothstep(0.55, 1.12, lakeDist);
  h -= lakeCarve * 1.35;

  // Connected River 1: Western Village Stream draining Mirror Lake southward beside Village & Waterwheel
  if (z >= 10.0 && z <= 84.0) {
    const wCenter = -26.0 + Math.sin(Math.max(0, z - 14.0) * 0.14) * 3.6;
    const wDist = Math.abs(x - wCenter) / 3.9;
    const wMask = smoothstep(10.0, 16.0, z) * (1 - smoothstep(0.45, 1.08, wDist));
    h -= wMask * 1.28;
  }

  // Connected River 2: Eastern Castle River meandering southeast under Stone Bridge & past Ruins/City
  if (z >= 8.0 && z <= 84.0) {
    const eCenter =
      6.0 +
      Math.max(0, z - 10.0) * 0.46 +
      Math.sin(Math.max(0, z - 10.0) * 0.14) * 3.0 +
      smoothstep(14.0, 26.0, z) * 6.0;
    const eDist = Math.abs(x - eCenter) / 4.1;
    const eMask = smoothstep(8.0, 14.0, z) * (1 - smoothstep(0.45, 1.08, eDist));
    h -= eMask * 1.28;
  }

  // Central Cypress Lantern Islet inside Mirror Lake at (-18, 8)
  const isleDist = Math.hypot((x + 18.0) / 6.2, (z - 8.0) / 5.5);
  const isleLift = 1 - smoothstep(0.55, 1.08, isleDist);
  h = THREE.MathUtils.lerp(h, 0.52, isleLift * 0.92);

  // Waterfall plunge pool channel connecting Mirror Lake up to NW Twin Falls
  const poolDx = (x + 25.5) / 16.5;
  const poolDz = (z + 24.5) / 14.0;
  const poolDist = Math.sqrt(poolDx * poolDx + poolDz * poolDz);
  const poolCarve = 1 - smoothstep(0.42, 1.12, poolDist);
  h -= poolCarve * 1.25;

  // Lush Grass Bank directly north of player spawn
  const bankDist = Math.hypot((x + 6.5) / 13.0, (z + 18.5) / 7.5);
  const bankMask = 1 - smoothstep(0.45, 1.1, bankDist);
  h = THREE.MathUtils.lerp(h, 0.62, bankMask * 0.88);

  // Towering NW Waterfall Cliff Amphitheater behind z < -34
  const cliffDx = (x + 25.0) / 25.0;
  const cliffBack = smoothstep(-32.0, -42.0, z) * (1 - smoothstep(0.62, 1.18, Math.abs(cliffDx)));
  h += cliffBack * 14.5;

  // Flanking far western mountain ridge (pushed out west so Sakura Grove sits cleanly!)
  const westRidge = smoothstep(-60.0, -76.0, x) * smoothstep(8.0, -36.0, z);
  h += westRidge * 9.5;

  // Sakura Blossom Grove scenic terrace at (-48, -4)
  const sakuraDist = Math.hypot((x + 48.0) / 14.5, (z + 4.0) / 14.5);
  const sakuraMask = 1 - smoothstep(0.58, 1.06, sakuraDist);
  h = THREE.MathUtils.lerp(h, 1.0, sakuraMask * 0.92);

  // Elevated Grand Obsidian Sanctuary Terrace (NE: x 18..54, z -48..-14)
  const sanctX = smoothstep(13.0, 20.0, x) * (1 - smoothstep(52.0, 60.0, x));
  const sanctZ = smoothstep(-52.0, -45.0, z) * (1 - smoothstep(-15.0, -8.5, z));
  h = THREE.MathUtils.lerp(h, 2.0, sanctX * sanctZ);

  // Broad access ramp connecting Mirror Lake east road up to Sanctuary Courtyard
  const rampMask =
    smoothstep(8.0, 20.0, x) *
    (1 - smoothstep(20.0, 25.0, x)) *
    smoothstep(-22.0, -17.0, z) *
    (1 - smoothstep(-11.0, -6.0, z));
  if (rampMask > 0.01) {
    const tRamp = smoothstep(8.5, 20.0, x);
    h = THREE.MathUtils.lerp(h, THREE.MathUtils.lerp(0.65, 2.0, tRamp), rampMask);
  }

  // Crimson Torii Village Hillside Plateau (SW: -62..-32, 22..54)
  const vilX = smoothstep(-66.0, -56.0, x) * (1 - smoothstep(-35.0, -29.0, x));
  const vilZ = smoothstep(18.0, 26.0, z) * (1 - smoothstep(52.0, 60.0, z));
  h = THREE.MathUtils.lerp(h, 1.35, vilX * vilZ * 0.9);

  // Ironvale Walled City Flat Cobble Plaza (South: -6, 58)
  const cityX = smoothstep(-24.0, -18.0, x) * (1 - smoothstep(6.0, 12.0, x));
  const cityZ = smoothstep(40.0, 46.0, z) * (1 - smoothstep(69.0, 75.0, z));
  h = THREE.MathUtils.lerp(h, 1.05, cityX * cityZ * 0.96);

  // Cursed Pine Grounds & Ruined Castle Arena clearing (E/SE: 38, 20)
  const arenaDist = Math.hypot((x - 38.0) / 21.0, (z - 20.0) / 19.0);
  const arenaMask = 1 - smoothstep(0.55, 1.12, arenaDist);
  h = THREE.MathUtils.lerp(h, 0.85 + Math.sin(x * 0.12) * 0.08, arenaMask * 0.88);

  // Shogun's Basalt Sanctum Boss Plateau (Far SE: 58, 56)
  const bossDist = Math.hypot((x - 58.0) / 14.5, (z - 56.0) / 14.5);
  const bossMask = 1 - smoothstep(0.58, 1.05, bossDist);
  h = THREE.MathUtils.lerp(h, 2.2, bossMask);

  return h;
}

export function isInWater(x: number, z: number): boolean {
  return getTerrainHeight(x, z) < WATER_LEVEL + 0.04;
}

export function getEntityGroundY(x: number, z: number): number {
  // 1. Wooden Moon-Bridge over Mirror Lake
  if (x >= -14.5 && x <= -3.5 && z >= 2.2 && z <= 7.8) {
    const t = (x + 14.5) / 11.0;
    const arch = Math.sin(t * Math.PI) * 1.15;
    return Math.max(getTerrainHeight(x, z), 0.35 + arch);
  }
  // 2. Western Village Timber Footbridge at (-26, 34)
  if (x >= -31.0 && x <= -20.0 && z >= 31.8 && z <= 36.2) {
    const t = (x + 31.0) / 11.0;
    const arch = Math.sin(t * Math.PI) * 0.85;
    return Math.max(getTerrainHeight(x, z), 0.45 + arch);
  }
  // 3. Eastern Castle Stone Arch Bridge over East River at (19.5, 22)
  if (x >= 14.0 && x <= 25.0 && z >= 19.6 && z <= 24.4) {
    const t = (x - 14.0) / 11.0;
    const arch = Math.sin(t * Math.PI) * 1.05;
    return Math.max(getTerrainHeight(x, z), 0.42 + arch);
  }
  const h = getTerrainHeight(x, z);
  return Math.max(WATER_LEVEL - 0.05, h);
}

export function getZoneName(x: number, z: number): string {
  if (Math.hypot(x - MOONLIT_CAVE_POS.x, z - MOONLIT_CAVE_POS.z) < 10.5) {
    return 'Moonlit Cave Grotto';
  }
  if (Math.hypot(x - SAKURA_GROVE_POS.x, z - SAKURA_GROVE_POS.z) < 16.0) {
    return 'Sakura Blossom Grove';
  }
  if (x >= -22 && x <= 10 && z >= 42 && z <= 74) {
    return 'Ironvale Walled City';
  }
  if (Math.hypot(x - SPIDER_LAIR_POS.x, z - SPIDER_LAIR_POS.z) < 12.5) {
    return 'Webbed Spider Woods';
  }
  if (x < -8 && z < -20) return 'Twin Waterfall Gorge';
  if (x > 14 && z < -8) return 'Obsidian Sanctuary';
  if (x < -28 && z > 20) return 'Crimson Torii Village';
  if (x > 42 && z > 42) return "Shogun's Basalt Sanctum";
  if (x > 22 && z >= 2) return 'Ruined Castle Grounds';
  if (isInWater(x, z)) return 'Moonlit Mirror Lake';
  return 'Reed Shore Meadow';
}

export interface WorldBuildResult {
  group: THREE.Group;
  obstacles: ObstacleCircle[];
  treeSystem: TreeSystem;
  riverBoulders: RiverBoulderSpec[];
  lightAnchors: WorldLightAnchor[];
}

export function buildTerrainAndProps(): WorldBuildResult {
  const group = new THREE.Group();
  const obstacles: ObstacleCircle[] = [];
  const treeSystem = new TreeSystem();
  const riverBoulders: RiverBoulderSpec[] = [];
  const lightAnchors: WorldLightAnchor[] = [];
  const textures = getWorldTextures();

  // High-resolution terrain with balanced dark-fantasy shading + road paths to City & Sakura
  const size = WORLD_LIMIT * 2 + 24;
  const segs = 184;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const col = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = getTerrainHeight(x, z);
    pos.setY(i, y);

    const isSanctuary = x > 16.5 && x < 55.0 && z > -50.0 && z < -11.0 && y > 1.5;
    const isCity = x >= -21.0 && x <= 9.0 && z >= 44.0 && z <= 72.0 && y > 0.6;
    const isVillage = x < -31.0 && z > 20.0 && y > 0.9;
    const isSakura = Math.hypot(x - SAKURA_GROVE_POS.x, z - SAKURA_GROVE_POS.z) < 15.0;
    const isShogun = Math.hypot(x - 58, z - 56) < 15.5 && y > 1.5;
    const isCliff = y > 3.2;
    const isShore = y >= -0.04 && y < 0.28;
    const isLakeBed = y < -0.04;

    const distToEastRoad = Math.abs(z + 8 - (x - 4) * 0.25);
    const onEastRoad = x > 2 && x < 42 && distToEastRoad < 2.6 && !isLakeBed && !isCliff;
    const onSouthRoad = z > 22 && z < 46 && Math.abs(x + 6) < 2.6 && !isLakeBed;
    const onSakuraRoad = x > -46 && x < -18 && Math.abs(z + 4) < 2.3 && !isLakeBed;

    const micro = Math.sin(x * 0.95) * Math.cos(z * 0.85) * 0.04;

    if (isCliff) {
      col.setRGB(0.22 + micro, 0.26 + micro, 0.33 + micro);
    } else if (isSanctuary) {
      const tile = ((Math.floor(x * 0.9) + Math.floor(z * 0.9)) & 1) * 0.045;
      col.setRGB(0.24 + tile, 0.28 + tile, 0.35 + tile);
    } else if (isCity) {
      const cobble = ((Math.floor(x * 0.8) + Math.floor(z * 0.8)) & 1) * 0.05;
      col.setRGB(0.25 + cobble, 0.26 + cobble, 0.31 + cobble);
    } else if (isShogun) {
      const crack = Math.sin(x * 1.6) * Math.sin(z * 1.6) > 0.82 ? 0.16 : 0;
      col.setRGB(0.22 + crack, 0.19 + micro, 0.25 + micro);
    } else if (onEastRoad || onSouthRoad || onSakuraRoad) {
      col.setRGB(0.28 + micro, 0.27 + micro, 0.25 + micro);
    } else if (isSakura) {
      col.setRGB(0.22 + micro, 0.32 + micro, 0.21 + micro);
    } else if (isVillage) {
      col.setRGB(0.18 + micro, 0.30 + micro, 0.19 + micro);
    } else if (isLakeBed) {
      col.setRGB(0.06, 0.10, 0.14);
    } else if (isShore) {
      col.setRGB(0.19 + micro, 0.28 + micro, 0.24 + micro);
    } else if (x > 14 && z > 2) {
      col.setRGB(0.17 + micro, 0.27 + micro, 0.20 + micro);
    } else {
      col.setRGB(0.14 + micro, 0.32 + micro, 0.17 + micro);
    }

    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: textures.terrainDetail,
    roughness: 0.88,
    metalness: 0.05,
  });
  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  group.add(terrainMesh);

  // === 1. CURVED WOODEN MOON-BRIDGE & CYPRESS LANTERN ISLET ===
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xd9b89c,
    map: textures.timberWood,
    roughness: 0.76,
    emissive: 0x523b28,
    emissiveIntensity: 0.38,
  });
  const railMat = new THREE.MeshStandardMaterial({
    color: 0xe6554c,
    roughness: 0.58,
    emissive: 0x6e201b,
    emissiveIntensity: 0.42,
  });
  const lanternGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe096,
    emissive: 0xd98e2b,
    emissiveIntensity: 1.5,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xd0dcf0,
    map: textures.stoneBrick,
    roughness: 0.78,
    emissive: 0x4b5c78,
    emissiveIntensity: 0.38,
  });

  const bridgeGroup = new THREE.Group();
  const segments = 12;
  for (let i = 0; i < segments; i++) {
    const t = (i + 0.5) / segments;
    const bx = -14.5 + t * 11.0;
    const by = 0.28 + Math.sin(t * Math.PI) * 1.15;
    const slope = Math.cos(t * Math.PI) * 0.3;

    const plank = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.24, 3.6), woodMat);
    plank.position.set(bx, by, 5.0);
    plank.rotation.z = slope;
    bridgeGroup.add(plank);

    if (i % 3 === 0 || i === segments - 1) {
      for (const side of [-1.7, 1.7]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.4, 0.24), railMat);
        post.position.set(bx, by + 0.65, 5.0 + side);
        bridgeGroup.add(post);

        if (i === 0 || i === 6 || i === segments - 1) {
          const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), lanternGlowMat);
          cap.position.set(bx, by + 1.48, 5.0 + side);
          bridgeGroup.add(cap);
        }
      }
    }
  }
  lightAnchors.push({ x: -9.0, y: 3.2, z: 5.0, color: 0xffbe5c, intensity: 11, distance: 18, phase: 0.4 });
  group.add(bridgeGroup);

  // Cypress Lantern Islet Shrine Lantern & Weeping Tree at (-18, 8)
  treeSystem.addTree(-19.5, getTerrainHeight(-19.5, 9.2), 9.2, 1.35, 'willow', 3101);
  obstacles.push({ x: -19.5, z: 9.2, radius: 1.05 });

  const isleLantern = createStoneLantern(stoneMat, lanternGlowMat);
  isleLantern.position.set(-16.2, getTerrainHeight(-16.2, 6.8), 6.8);
  group.add(isleLantern);
  obstacles.push({ x: -16.2, z: 6.8, radius: 0.7 });

  // === 2. WOODEN FISHING DOCK & MOORED ROWBOAT ===
  const dockGroup = new THREE.Group();
  dockGroup.position.set(-6.0, 0.32, 19.5);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.25, 8.5), woodMat);
  dockGroup.add(deck);
  for (const px of [-1.9, 1.9]) {
    for (const pz of [-3.6, 0, 3.6]) {
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 1.8, 7), woodMat);
      piling.position.set(px, -0.35, pz);
      dockGroup.add(piling);
    }
  }
  const dockLantern = createStoneLantern(stoneMat, lanternGlowMat);
  dockLantern.position.set(1.5, 0.1, -3.5);
  dockGroup.add(dockLantern);

  const boat = new THREE.Group();
  boat.position.set(3.8, -0.1, -1.8);
  boat.rotation.y = 0.35;
  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.55, 4.2), woodMat);
  boat.add(hull);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.3, 4), woodMat);
  bow.rotation.x = Math.PI / 2;
  bow.position.z = 2.6;
  boat.add(bow);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.45), railMat);
  seat.position.y = 0.28;
  boat.add(seat);
  dockGroup.add(boat);
  group.add(dockGroup);

  // === 3. CRAGGY STRATIFIED RIVER BOULDERS (Lake + Western & Eastern Streams) ===
  const submergedMat = new THREE.MeshStandardMaterial({
    color: 0x7b96a6,
    vertexColors: true,
    map: textures.wetCliff,
    roughness: 0.48,
    metalness: 0.14,
  });
  const mossRockMat = new THREE.MeshStandardMaterial({
    color: 0x8ea2b2,
    vertexColors: true,
    map: textures.wetCliff,
    roughness: 0.58,
    metalness: 0.12,
  });

  const riverStones: [number, number, number, number][] = [
    [-3.5, 4.2, 1.05, 0.62],
    [-8.2, 10.6, 1.28, 0.70],
    [-12.8, -1.6, 0.96, 0.58],
    [-2.0, 12.2, 1.34, 0.66],
    [4.2, 7.5, 0.92, 0.56],
    [-21.5, -14.2, 1.35, 0.85],
    [-26.5, -22.5, 1.48, 0.92],
    [-11.8, -24.2, 1.22, 0.78],
    [7.5, -4.5, 1.05, 0.72],
    [-26.0, 14.0, 1.28, 0.68],
    [-25.5, 26.5, 1.15, 0.64],
    [16.5, 19.5, 1.12, 0.66],
    [22.5, 31.5, 1.22, 0.70],
    [-21.2, -5.2, 1.15, 0.64],
  ];

  riverStones.forEach(([rx, rz, sc, sy], idx) => {
    const st = new THREE.Mesh(
      getRockVariant(idx, true),
      sy < 0.68 ? submergedMat : mossRockMat
    );
    const ty = getTerrainHeight(rx, rz);
    st.position.set(rx, Math.max(-0.14, ty + 0.06), rz);
    st.scale.set(sc, sc * sy, sc * (0.86 + (idx % 3) * 0.08));
    st.rotation.set(0.08, idx * 1.15, 0.05);
    group.add(st);

    if (riverBoulders.length < 14) {
      riverBoulders.push({ x: rx, z: rz, radius: sc * 0.85 });
    }
    if (sy >= 0.72) {
      obstacles.push({ x: rx, z: rz, radius: sc * 0.88 });
    }
  });

  // 46 Additional Scattered Craggy Landscape & Riverbank Boulders (just 2 InstancedMesh draw calls!)
  const landRockSpecs: ScatteredRockSpec[] = [];
  for (let i = 0; i < 65; i++) {
    const ang = i * 2.39996;
    const rad = 18 + (i / 65) * 58;
    const rx = Math.cos(ang) * rad;
    const rz = Math.sin(ang) * rad;
    const ry = getTerrainHeight(rx, rz);
    if (ry < 0.05 || ry > 2.8) continue;
    // Skip paved city/sanctuary plazas & village paths
    if (rx > 16 && rx < 56 && rz > -52 && rz < -10) continue;
    if (rx >= -21 && rx <= 9 && rz >= 44 && rz <= 72) continue;
    const sc = 0.75 + (i % 5) * 0.24;
    landRockSpecs.push({
      x: rx,
      y: ry - 0.08,
      z: rz,
      sx: sc,
      sy: sc * (0.58 + (i % 3) * 0.14),
      sz: sc * (0.85 + (i % 4) * 0.1),
      ry: i * 1.07,
    });
    if (landRockSpecs.length >= 46) break;
  }
  group.add(createScatteredRocksMesh(landRockSpecs));

  // === 3B. MOONLIT CAVE GROTTO ===
  const caveGroup = new THREE.Group();
  const cvX = MOONLIT_CAVE_POS.x;
  const cvZ = MOONLIT_CAVE_POS.z;
  const cvY = getTerrainHeight(cvX, cvZ);
  caveGroup.position.set(cvX, cvY, cvZ);

  const cliffArchMat = new THREE.MeshStandardMaterial({
    color: 0x627386,
    vertexColors: true,
    map: textures.wetCliff,
    roughness: 0.66,
  });

  const caveFormations: [number, number, number, number, number, number, boolean][] = [
    [-2.7, 1.5, 0.2, 1.75, 2.35, 1.85, true],
    [2.7, 1.5, 0.2, 1.75, 2.35, 1.85, true],
    [-2.2, 3.6, -0.2, 1.45, 1.75, 1.65, false],
    [2.2, 3.6, -0.2, 1.45, 1.75, 1.65, false],
    [0.0, 4.7, -0.5, 2.95, 1.45, 2.05, false],
    [-3.9, 0.9, 1.1, 1.25, 1.20, 1.30, true],
    [3.9, 0.9, 1.1, 1.25, 1.20, 1.30, true],
  ];
  caveFormations.forEach(([fx, fy, fz, sx, sy, sz, addObs], i) => {
    const m = new THREE.Mesh(getRockVariant(i + 5, false), cliffArchMat);
    m.position.set(fx, fy, fz);
    m.scale.set(sx, sy, sz);
    m.rotation.set(i * 0.25, i * 0.95, i * 0.14);
    caveGroup.add(m);
    if (addObs && i < 2) {
      obstacles.push({ x: cvX + fx, z: cvZ + fz, radius: 1.55 });
    }
  });

  const cavernInterior = new THREE.Mesh(
    new THREE.SphereGeometry(2.45, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0x05080f, side: THREE.BackSide })
  );
  cavernInterior.scale.set(1.05, 1.15, 1.35);
  cavernInterior.position.set(0, 2.1, -1.6);
  caveGroup.add(cavernInterior);

  const caveMistFloor = new THREE.Mesh(
    new THREE.RingGeometry(1.1, 2.6, 22),
    new THREE.MeshBasicMaterial({
      color: 0x7cb4eb,
      transparent: true,
      opacity: 0.26,
      side: THREE.DoubleSide,
    })
  );
  caveMistFloor.rotation.x = -Math.PI / 2;
  caveMistFloor.position.set(0, 0.14, 2.5);
  caveGroup.add(caveMistFloor);

  lightAnchors.push({ x: cvX, y: cvY + 2.6, z: cvZ + 1.6, color: 0x8cb8ef, intensity: 11, distance: 18, phase: 1.2 });
  group.add(caveGroup);

  // Floating emerald lily pad clusters on Mirror Lake
  const lilyMat = new THREE.MeshStandardMaterial({ color: 0x2f6e3c, roughness: 0.72 });
  const lotusMat = new THREE.MeshStandardMaterial({
    color: 0xe6a8b8,
    emissive: 0x5c2234,
    emissiveIntensity: 0.35,
  });
  const lilyClusters: [number, number][] = [
    [-5, 2],
    [-11, 13],
    [-24, 2],
    [1, 10],
    [-22, -8],
    [-10, -14],
  ];
  for (const [lx, lz] of lilyClusters) {
    for (let j = 0; j < 6; j++) {
      const px = lx + Math.cos(j * 1.1) * (1.2 + (j % 3) * 0.7);
      const pz = lz + Math.sin(j * 1.3) * (1.2 + (j % 2) * 0.8);
      if (!isInWater(px, pz)) continue;
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.04, 8), lilyMat);
      pad.position.set(px, WATER_LEVEL + 0.03, pz);
      group.add(pad);
      if (j === 0) {
        const flower = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), lotusMat);
        flower.position.set(px, WATER_LEVEL + 0.14, pz);
        group.add(flower);
      }
    }
  }

  // === 4. LUSH FULL-MAP WIND-ANIMATED FORESTS + SAKURA BLOSSOM GROVE ===
  const treePlacements: [number, number, number, 'pine' | 'sage' | 'willow' | 'autumn' | 'sakura'][] = [
    // Shoreline Autumn Reflection Trees around Mirror Lake
    [4.5, -2.5, 1.35, 'autumn'],
    [6.8, 6.2, 1.4, 'autumn'],
    [-1.5, 15.5, 1.35, 'autumn'],
    [-25.0, 14.5, 1.4, 'autumn'],
    [-25.5, -5.5, 1.3, 'autumn'],
    [7.5, -12.0, 1.35, 'autumn'],

    // SAKURA BLOSSOM GROVE (-48, -4) - Organic North & Flank Japanese Cherry Clusters keeping South corridor wide open to Pavilion!
    [-53.5, -11.2, 1.40, 'sakura'],
    [-48.2, -12.6, 1.18, 'sakura'],
    [-58.0, -7.8, 1.34, 'sakura'],
    [-54.5, -17.2, 1.28, 'sakura'],
    [-44.0, -16.4, 1.22, 'sakura'],
    [-41.2, -10.8, 1.32, 'sakura'],
    [-37.2, -7.0, 1.14, 'sakura'],
    [-35.0, -12.8, 1.16, 'willow'],
    [-56.8, -0.5, 1.24, 'sakura'],
    [-59.2, 5.2, 1.30, 'sakura'],
    [-56.0, 10.5, 1.15, 'sakura'],
    [-37.8, 1.2, 1.20, 'sakura'],
    [-34.2, -1.0, 1.24, 'sakura'],
    [-37.5, 8.8, 1.22, 'sakura'],
    // Sakura framing Crimson Torii Village & North City Gate
    [-25, 20, 1.30, 'sakura'],
    [-12, 42, 1.28, 'sakura'],

    // Northern meadow & waterfall rim
    [-46, -20, 1.4, 'pine'],
    [-56, -24, 1.45, 'sage'],
    [-44, 16, 1.3, 'willow'],
    [-10, -34, 1.4, 'sage'],
    [2, -32, 1.35, 'pine'],
    [10, -36, 1.45, 'sage'],
    [12, -26, 1.3, 'sage'],
    [4.5, -21, 1.25, 'willow'],

    // Western & Eastern Riverbanks + Mirror Lake Shoreline Blossom, Willow & Autumn Trees
    [-20.4, 16.5, 1.24, 'sakura'],
    [-31.8, 18.0, 1.32, 'willow'],
    [-31, 24, 1.35, 'willow'],
    [-20, 22, 1.3, 'willow'],
    [-19.2, 26.5, 1.28, 'autumn'],
    [-19.8, 31.5, 1.22, 'sakura'],
    [-18, 36, 1.32, 'willow'],
    [-21.8, 41.0, 1.34, 'willow'],
    [-32.5, 43.0, 1.28, 'sakura'],
    [-32, 48, 1.38, 'sage'],
    [-22.5, 50.5, 1.26, 'autumn'],
    [-33.0, 54.0, 1.32, 'willow'],
    [-29, 60, 1.42, 'pine'],
    [-20.8, 59.5, 1.25, 'sage'],
    [-34.2, 64.5, 1.30, 'willow'],
    [-16, 26, 1.3, 'sage'],
    [4.8, 14.5, 1.26, 'willow'],
    [16.8, 13.8, 1.24, 'sakura'],
    [12, 22, 1.35, 'willow'],
    [12.5, 25.5, 1.30, 'autumn'],
    [27.5, 24.5, 1.32, 'willow'],
    [16.2, 32.5, 1.24, 'sakura'],
    [29.2, 36.5, 1.34, 'willow'],
    [18.5, 43.5, 1.26, 'autumn'],
    [31.8, 46.5, 1.30, 'sage'],
    [24.5, 53.5, 1.28, 'willow'],
    [38.5, 55.5, 1.32, 'autumn'],
    [25, 14, 1.3, 'pine'],
    [26, 32, 1.35, 'willow'],
    [12, 44, 1.32, 'sage'],
    [-27.5, -13.0, 1.26, 'sakura'],
    [-27.0, 5.5, 1.30, 'willow'],
    [-14.5, 16.5, 1.25, 'sakura'],
    [8.5, 1.5, 1.28, 'willow'],

    // Filling formerly bare Southern, Eastern & Northern Hillsides
    [-68, -28, 1.5, 'pine'],
    [-68, -10, 1.45, 'pine'],
    [-68, 10, 1.48, 'sage'],
    [-68, 24, 1.5, 'pine'],
    [-68, 42, 1.45, 'pine'],
    [-66, 58, 1.5, 'pine'],
    [-56, 66, 1.52, 'pine'],
    [-42, 64, 1.42, 'sage'],
    [-30, 70, 1.48, 'pine'],
    [-14, 76, 1.38, 'pine'],
    [6, 76, 1.42, 'sage'],
    [22, 68, 1.45, 'pine'],
    [32, 54, 1.42, 'sage'],
    [34, 70, 1.5, 'pine'],

    // Cursed Pine Forest, Ruins & Shogun Ridge
    [18, 8, 1.3, 'pine'],
    [20, 40, 1.45, 'sage'],
    [42, 42, 1.35, 'pine'],
    [54, 28, 1.45, 'pine'],
    [58, 12, 1.4, 'sage'],
    [64, -4, 1.5, 'pine'],
    [56, -8, 1.3, 'pine'],
    [66, -24, 1.52, 'pine'],
    [66, -42, 1.48, 'sage'],
    [52, -56, 1.45, 'pine'],
    [28, -58, 1.48, 'sage'],
    [8, -56, 1.5, 'pine'],
    [68, 24, 1.5, 'pine'],
    [68, 40, 1.45, 'pine'],
    [44, 72, 1.5, 'pine'],
    [72, 62, 1.5, 'sage'],
  ];

  for (const [tx, tz, sc, kind] of treePlacements) {
    const ty = getTerrainHeight(tx, tz);
    if (ty < 0.08) continue;
    treeSystem.addTree(tx, ty, tz, sc, kind);
    obstacles.push({ x: tx, z: tz, radius: 0.92 * sc });
  }

  // Roadside glowing stone lanterns connecting all zones
  const roadLanterns: [number, number][] = [
    [6, -7],
    [12, -12],
    [18, -14],
    [12, 2],
    [14, 16],
    [26, 20],
    [-6, 28],
    [-6, 36],
    [-6, 42],
    [-22, -4],
    [-32, -4],
    [-22, 22],
  ];
  for (let i = 0; i < roadLanterns.length; i++) {
    const [lx, lz] = roadLanterns[i];
    const ly = getTerrainHeight(lx, lz);
    if (ly < 0.08) continue;
    const l = createStoneLantern(stoneMat, lanternGlowMat);
    l.position.set(lx, ly, lz);
    group.add(l);
    obstacles.push({ x: lx, z: lz, radius: 0.55 });
    if (i % 3 === 1) {
      lightAnchors.push({ x: lx, y: ly + 2.2, z: lz, color: 0xffb35a, intensity: 11, distance: 18, phase: i * 0.9 });
    }
  }

  // Waterfall backstop cliff collision
  for (let x = -52; x <= -6; x += 4) {
    obstacles.push({ x, z: -38.5, radius: 3.0 });
  }

  return { group, obstacles, treeSystem, riverBoulders, lightAnchors };
}

export function createStoneLantern(
  stoneMat: THREE.Material,
  glowMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.35, 0.85), stoneMat);
  base.position.y = 0.17;
  g.add(base);

  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 1.35, 6), stoneMat);
  pillar.position.y = 0.95;
  g.add(pillar);

  const chamber = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.56, 0.54), glowMat);
  chamber.position.y = 1.85;
  g.add(chamber);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.52, 4), stoneMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 2.38;
  g.add(roof);
  return g;
}
