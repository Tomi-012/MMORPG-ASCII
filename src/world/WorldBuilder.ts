import * as THREE from 'three';
import { WATER_LEVEL } from '../engine/WaterReflection';
import { getRockVariant, TreeSystem } from './OrganicNature';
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
export const PLAYER_SPAWN = new THREE.Vector3(-8.2, 0, -5.2);
export const HORSE_SPAWN = new THREE.Vector3(-12.4, 0, -6.4);
export const VILLAGE_POS = new THREE.Vector3(-44, 1.4, 34);
export const RUINS_POS = new THREE.Vector3(36, 0.8, 22);
export const SHOGUN_ALTAR_POS = new THREE.Vector3(58, 2.2, 56);
export const MOONLIT_CAVE_POS = new THREE.Vector3(-4, 0.5, -24.5);
export const SPIDER_LAIR_POS = new THREE.Vector3(14, 0.75, 31);

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Expanded 168x168m analytical heightfield uniting 6 rich zones seamlessly:
 * 1. NW (-44..-10, -48..-22): Twin-Tier Waterfall Gorge & Misty Plunge Pool
 * 2. Center (-36..12, -26..24): Moonlit Mirror Lake & Cypress Lantern Isle
 * 3. NE (16..56, -52..-12): Grand Obsidian Sanctuary Complex (terrace y=2.0)
 * 4. SW (-64..-26, 18..58): Crimson Torii Village & Pagoda Hamlet (hillside y=1.35)
 * 5. E/SE (18..68, 4..48): Cursed Pine Grounds & Ruined Castle Arena
 * 6. Far SE (44..74, 44..72): Shogun's Basalt Sanctum (boss dais y=2.2)
 */
export function getTerrainHeight(x: number, z: number): number {
  let h =
    0.72 +
    Math.sin(x * 0.065) * 0.28 +
    Math.cos(z * 0.072) * 0.25 +
    Math.sin((x + z) * 0.11) * 0.14;

  // Main Mirror Lake basin (broad reflective lake)
  const lakeDx = (x + 12.0) / 23.0;
  const lakeDz = (z - 2.0) / 21.0;
  const lakeDist = Math.sqrt(lakeDx * lakeDx + lakeDz * lakeDz);
  const lakeCarve = 1 - smoothstep(0.55, 1.12, lakeDist);
  h -= lakeCarve * 1.35;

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

  // Iconic Lush Grass Bank directly north of player spawn
  const bankDist = Math.hypot((x + 6.5) / 13.0, (z + 18.5) / 7.5);
  const bankMask = 1 - smoothstep(0.45, 1.1, bankDist);
  h = THREE.MathUtils.lerp(h, 0.62, bankMask * 0.88);

  // Towering NW Waterfall Cliff Amphitheater behind z < -34
  const cliffDx = (x + 25.0) / 25.0;
  const cliffBack = smoothstep(-32.0, -42.0, z) * (1 - smoothstep(0.62, 1.18, Math.abs(cliffDx)));
  h += cliffBack * 14.5;

  // Flanking western mountain ridge
  const westRidge = smoothstep(-44.0, -64.0, x) * smoothstep(8.0, -32.0, z);
  h += westRidge * 9.5;

  // Elevated Grand Obsidian Sanctuary Terrace (NE: x 18..54, z -48..-14)
  const sanctX = smoothstep(13.0, 20.0, x) * (1 - smoothstep(52.0, 60.0, x));
  const sanctZ = smoothstep(-52.0, -45.0, z) * (1 - smoothstep(-15.0, -8.5, z));
  const sanctPlateau = sanctX * sanctZ;
  h = THREE.MathUtils.lerp(h, 2.0, sanctPlateau);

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

  // Crimson Torii Village & Pagoda Hamlet Hillside Plateau (SW: -58..-28, 22..54)
  const vilX = smoothstep(-64.0, -54.0, x) * (1 - smoothstep(-28.0, -20.0, x));
  const vilZ = smoothstep(18.0, 26.0, z) * (1 - smoothstep(52.0, 60.0, z));
  const vilPlateau = vilX * vilZ;
  h = THREE.MathUtils.lerp(h, 1.35, vilPlateau * 0.9);

  // Cursed Pine Grounds & Ruined Castle Arena clearing (E/SE)
  const arenaDist = Math.hypot((x - 36.0) / 22.0, (z - 22.0) / 20.0);
  const arenaMask = 1 - smoothstep(0.55, 1.12, arenaDist);
  h = THREE.MathUtils.lerp(h, 0.78 + Math.sin(x * 0.12) * 0.1, arenaMask * 0.85);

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
  if (x >= -14.5 && x <= -3.5 && z >= 2.2 && z <= 7.8) {
    const t = (x + 14.5) / 11.0;
    const arch = Math.sin(t * Math.PI) * 1.15;
    return Math.max(getTerrainHeight(x, z), 0.35 + arch);
  }
  const h = getTerrainHeight(x, z);
  return Math.max(WATER_LEVEL - 0.05, h);
}

export function getZoneName(x: number, z: number): string {
  if (Math.hypot(x - MOONLIT_CAVE_POS.x, z - MOONLIT_CAVE_POS.z) < 10.5) {
    return 'Moonlit Cave Grotto';
  }
  if (Math.hypot(x - SPIDER_LAIR_POS.x, z - SPIDER_LAIR_POS.z) < 12.5) {
    return 'Webbed Spider Woods';
  }
  if (x < -8 && z < -20) return 'Twin Waterfall Gorge';
  if (x > 14 && z < -8) return 'Obsidian Sanctuary';
  if (x < -20 && z > 18) return 'Crimson Torii Village';
  if (x > 42 && z > 42) return "Shogun's Basalt Sanctum";
  if (x > 14 && z >= 2) return 'Ruined Castle Grounds';
  if (isInWater(x, z)) return 'Moonlit Mirror Lake';
  return 'Reed Shore Meadow';
}

export interface WorldBuildResult {
  group: THREE.Group;
  obstacles: ObstacleCircle[];
  treeSystem: TreeSystem;
  riverBoulders: RiverBoulderSpec[];
}

export function buildTerrainAndProps(): WorldBuildResult {
  const group = new THREE.Group();
  const obstacles: ObstacleCircle[] = [];
  const treeSystem = new TreeSystem();
  const riverBoulders: RiverBoulderSpec[] = [];
  const textures = getWorldTextures();

  // Deepened high-resolution terrain keeping shadows dark obsidian & highlights crisp
  const size = WORLD_LIMIT * 2 + 24;
  const segs = 176;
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
    const isVillage = x < -22.0 && z > 20.0 && y > 0.9;
    const isShogun = Math.hypot(x - 58, z - 56) < 15.5 && y > 1.5;
    const isCliff = y > 3.2;
    const isShore = y >= -0.04 && y < 0.28;
    const isLakeBed = y < -0.04;

    const distToEastRoad = Math.abs(z + 8 - (x - 4) * 0.25);
    const onRoad = x > 2 && x < 42 && distToEastRoad < 2.8 && !isLakeBed && !isCliff;

    const micro = Math.sin(x * 0.95) * Math.cos(z * 0.85) * 0.04;

    if (isCliff) {
      col.setRGB(0.20 + micro, 0.25 + micro, 0.31 + micro);
    } else if (isSanctuary) {
      const tile = ((Math.floor(x * 0.9) + Math.floor(z * 0.9)) & 1) * 0.045;
      col.setRGB(0.24 + tile, 0.27 + tile, 0.34 + tile);
    } else if (isShogun) {
      const crack = Math.sin(x * 1.6) * Math.sin(z * 1.6) > 0.82 ? 0.16 : 0;
      col.setRGB(0.20 + crack, 0.18 + micro, 0.24 + micro);
    } else if (onRoad) {
      col.setRGB(0.26 + micro, 0.25 + micro, 0.24 + micro);
    } else if (isVillage) {
      col.setRGB(0.17 + micro, 0.28 + micro, 0.18 + micro);
    } else if (isLakeBed) {
      col.setRGB(0.06, 0.10, 0.14);
    } else if (isShore) {
      col.setRGB(0.18 + micro, 0.26 + micro, 0.23 + micro);
    } else if (x > 14 && z > 2) {
      col.setRGB(0.16 + micro, 0.25 + micro, 0.19 + micro);
    } else {
      col.setRGB(0.13 + micro, 0.30 + micro, 0.16 + micro);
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
    color: 0x805f45,
    map: textures.timberWood,
    roughness: 0.78,
  });
  const railMat = new THREE.MeshStandardMaterial({
    color: 0x9c3630,
    roughness: 0.62,
  });
  const lanternGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe096,
    emissive: 0xd98e2b,
    emissiveIntensity: 1.5,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x566475,
    map: textures.stoneBrick,
    roughness: 0.82,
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
  const bridgeLight = new THREE.PointLight(0xffbe5c, 9.0, 16, 1.5);
  bridgeLight.position.set(-9.0, 3.2, 5.0);
  bridgeGroup.add(bridgeLight);
  group.add(bridgeGroup);

  // Cypress Lantern Islet Shrine Lantern & Weeping Tree at (-18, 8)
  treeSystem.addTree(-19.5, getTerrainHeight(-19.5, 9.2), 9.2, 1.35, 'willow', 3101);
  obstacles.push({ x: -19.5, z: 9.2, radius: 1.05 });

  const isleLantern = createStoneLantern(stoneMat, lanternGlowMat);
  isleLantern.position.set(-16.2, getTerrainHeight(-16.2, 6.8), 6.8);
  group.add(isleLantern);
  obstacles.push({ x: -16.2, z: 6.8, radius: 0.7 });

  // === 2. WOODEN FISHING DOCK & MOORED ROWBOAT (South Lake Bank) ===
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

  // === 3. CRAGGY STRATIFIED RIVER BOULDERS (zero smooth black eggs!) + LILY PADS ===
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

  // Naturally scaled craggy granite rocks (x, z, scaleXZ, scaleYRatio)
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
    [-26.0, 12.0, 1.32, 0.66],
    [-15.5, 16.5, 1.10, 0.60],
    [0.5, -11.0, 0.98, 0.68],
    [-18.5, -19.5, 0.94, 0.65],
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

  // === 3B. MOONLIT CAVE GROTTO (Stratified Jagged Cliff Cavern & Deep Recessed Hollow) ===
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

  // Recessed deep dark cavern hollow (no flat bright cyan plane!)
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

  const caveLight = new THREE.PointLight(0x8cb8ef, 10.0, 18, 1.45);
  caveLight.position.set(0, 2.6, 1.6);
  caveGroup.add(caveLight);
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

  // === 4. GNARLED WIND-ANIMATED FOREST GROVES ===
  const treePlacements: [number, number, number, 'pine' | 'sage' | 'willow' | 'autumn'][] = [
    // Shoreline Autumn Reflection Trees framing Mirror Lake outside immediate spawn camera view
    [4.5, -2.5, 1.35, 'autumn'],
    [6.8, 6.2, 1.4, 'autumn'],
    [-1.5, 15.5, 1.35, 'autumn'],
    [-25.0, 14.5, 1.4, 'autumn'],
    [-25.5, -5.5, 1.3, 'autumn'],
    [7.5, -12.0, 1.35, 'autumn'],
    // Northern meadow & waterfall rim
    [-46, -12, 1.4, 'pine'],
    [-48, 2, 1.35, 'sage'],
    [-44, 16, 1.3, 'willow'],
    [-10, -34, 1.4, 'sage'],
    [2, -32, 1.35, 'pine'],
    [10, -36, 1.45, 'sage'],
    [12, -26, 1.3, 'sage'],
    [4.5, -21, 1.25, 'willow'],
    // Southern lake shore & bridge framing
    [-28, 24, 1.4, 'willow'],
    [-14, 26, 1.35, 'sage'],
    [2, 26, 1.4, 'willow'],
    [12, 24, 1.35, 'pine'],
    [6, 36, 1.5, 'pine'],
    [-12, 42, 1.45, 'sage'],
    [-22, 46, 1.4, 'pine'],
    // Cursed Pine Forest & Ruins perimeter
    [18, 8, 1.3, 'pine'],
    [22, 28, 1.4, 'pine'],
    [16, 40, 1.45, 'sage'],
    [28, 44, 1.4, 'pine'],
    [42, 42, 1.35, 'pine'],
    [54, 28, 1.45, 'pine'],
    [58, 12, 1.4, 'sage'],
    [64, -4, 1.5, 'pine'],
    [56, -8, 1.3, 'pine'],
    [68, 24, 1.5, 'pine'],
    [68, 40, 1.45, 'pine'],
    [44, 68, 1.5, 'pine'],
    [72, 62, 1.5, 'sage'],
    // Outer western hillside around Torii Village
    [-68, 24, 1.5, 'pine'],
    [-68, 42, 1.45, 'sage'],
    [-58, 60, 1.5, 'pine'],
    [-38, 62, 1.4, 'sage'],
  ];

  for (const [tx, tz, sc, kind] of treePlacements) {
    const ty = getTerrainHeight(tx, tz);
    if (ty < 0.08) continue;
    treeSystem.addTree(tx, ty, tz, sc, kind);
    obstacles.push({ x: tx, z: tz, radius: 0.95 * sc });
  }

  // Roadside glowing stone lanterns
  const roadLanterns: [number, number][] = [
    [6, -7],
    [12, -12],
    [18, -14],
    [12, 2],
    [20, 8],
    [28, 14],
    [44, 38],
    [50, 46],
    [-22, 22],
  ];
  for (const [lx, lz] of roadLanterns) {
    const ly = getTerrainHeight(lx, lz);
    if (ly < 0.08) continue;
    const l = createStoneLantern(stoneMat, lanternGlowMat);
    l.position.set(lx, ly, lz);
    group.add(l);
    obstacles.push({ x: lx, z: lz, radius: 0.6 });
  }

  // Waterfall backstop cliff collision
  for (let x = -52; x <= -6; x += 4) {
    obstacles.push({ x, z: -38.5, radius: 3.0 });
  }

  return { group, obstacles, treeSystem, riverBoulders };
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
