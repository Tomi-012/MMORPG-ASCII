import * as THREE from 'three';
import { WorldLightAnchor } from '../data/types';
import { getWorldTextures } from './ProceduralTextures';
import {
  CITY_POS,
  createStoneLantern,
  getTerrainHeight,
  ObstacleCircle,
  RUINS_POS,
  SAKURA_GROVE_POS,
  SHOGUN_ALTAR_POS,
  SPIDER_LAIR_POS,
  VILLAGE_POS,
} from './WorldBuilder';

export interface AnimatedFlame {
  mesh: THREE.Mesh;
  phase: number;
}

/**
 * Builds rich outer MMORPG zones & architectural landmarks with pooled WorldLightAnchors:
 * - Region 4 (SW): Cozy Crimson Torii Village (7 rustic buildings, spinning Waterwheel Mill, Timber Footbridge, Bamboo Grove)
 * - Region 5 (E/SE): Detailed Gothic Ruined Castle (Shattered Keep Facade, Fractured Watchtower, Viaduct Arches, Stone River Bridge)
 * - Region 6 (Far SE): Shogun's Basalt Boss Sanctum (Guardian Statues, Braziers, Ancestral Blades)
 * - Region 7 (South-Center Woods): Webbed Spider Woods
 * - Region 8 (West): Sakura Blossom Grove Viewing Pavilion & Zen Shrine
 * - Region 9 (South): Ironvale Walled City (Twin-Tower Grand Gate, Curtain Walls, Square Fountain, Guild Tavern, Market Stalls)
 */
export function buildVillageAndRuins(obstacles: ObstacleCircle[]): {
  group: THREE.Group;
  flames: AnimatedFlame[];
  lightAnchors: WorldLightAnchor[];
  updateFlora: (time: number) => void;
} {
  const group = new THREE.Group();
  const flames: AnimatedFlame[] = [];
  const lightAnchors: WorldLightAnchor[] = [];
  const textures = getWorldTextures();

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x627187,
    map: textures.stoneBrick,
    roughness: 0.80,
  });
  const darkStoneMat = new THREE.MeshStandardMaterial({
    color: 0x455163,
    map: textures.stoneBrick,
    roughness: 0.86,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x546787,
    map: textures.shingleRoof,
    roughness: 0.64,
    metalness: 0.24,
  });
  const thatchMat = new THREE.MeshStandardMaterial({
    color: 0x7a6548,
    map: textures.shingleRoof,
    roughness: 0.88,
  });
  const redWoodMat = new THREE.MeshStandardMaterial({ color: 0xb03630, roughness: 0.55 });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x5c483b,
    map: textures.timberWood,
    roughness: 0.80,
  });
  const wallPlasterMat = new THREE.MeshStandardMaterial({
    color: 0xc2b9a7,
    roughness: 0.82,
  });
  const shojiMat = new THREE.MeshStandardMaterial({
    color: 0xffe29c,
    map: textures.amberWindow,
    emissive: 0xd98e2c,
    emissiveMap: textures.amberWindow,
    emissiveIntensity: 1.45,
  });
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xffd27d,
    emissive: 0xff6b24,
    emissiveIntensity: 1.9,
  });

  // Helper to build a charming rustic country Minka cottage (proportioned to village life!)
  const createVillageCottage = (cx: number, cz: number, yaw: number, sc: number, addLight = false) => {
    const cy = getTerrainHeight(cx, cz);
    const c = new THREE.Group();
    c.position.set(cx, cy, cz);
    c.rotation.y = yaw;
    c.scale.setScalar(sc);

    const base = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.36, 3.6), darkStoneMat);
    base.position.y = 0.18;
    c.add(base);

    const walls = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.1, 3.0), wallPlasterMat);
    walls.position.y = 1.4;
    c.add(walls);

    // Timber corner posts & porch beam
    for (const px of [-1.85, 1.85]) {
      for (const pz of [-1.45, 1.45]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.2, 0.18), darkWoodMat);
        post.position.set(px, 1.4, pz);
        c.add(post);
      }
    }

    const porch = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.18, 0.9), darkWoodMat);
    porch.position.set(0, 0.36, 1.85);
    c.add(porch);

    const door = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.5, 3.12), shojiMat);
    door.position.y = 1.15;
    c.add(door);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.55, 1.85, 4), thatchMat);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.18, 1.0, 0.92);
    roof.position.y = 3.25;
    c.add(roof);

    const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 3.2, 6), darkWoodMat);
    ridge.rotation.z = Math.PI / 2;
    ridge.position.y = 4.18;
    c.add(ridge);

    group.add(c);
    obstacles.push({ x: cx, z: cz, radius: 2.35 * sc });

    if (addLight) {
      lightAnchors.push({ x: cx, y: cy + 2.0, z: cz, color: 0xffb354, intensity: 11, distance: 16, phase: cx * 0.3 });
    }
  };

  // =========================================================================
  // REGION 4 (SW): COZY EXPANDED CRIMSON TORII VILLAGE & WATERWHEEL MILL
  // =========================================================================
  const vx = VILLAGE_POS.x;
  const vz = VILLAGE_POS.z;
  const vy = getTerrainHeight(vx, vz);

  // 1. Cozy 2-Tier Village Shrine Pagoda (compact village proportions)
  const pagoda = new THREE.Group();
  const pgX = vx - 8;
  const pgZ = vz - 3;
  const pgY = getTerrainHeight(pgX, pgZ);
  pagoda.position.set(pgX, pgY, pgZ);

  const pBase = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.55, 5.2), darkStoneMat);
  pBase.position.y = 0.28;
  pagoda.add(pBase);

  for (let tier = 0; tier < 2; tier++) {
    const w = 3.8 - tier * 0.95;
    const ty = 0.55 + tier * 2.85;
    const core = new THREE.Mesh(new THREE.BoxGeometry(w, 2.0, w), redWoodMat);
    core.position.y = ty + 1.0;
    pagoda.add(core);

    const win = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 1.1, w * 0.55), shojiMat);
    win.position.y = ty + 1.05;
    pagoda.add(win);

    const eave = new THREE.Mesh(new THREE.ConeGeometry(w * 1.04, 1.25, 4), roofMat);
    eave.rotation.y = Math.PI / 4;
    eave.position.y = ty + 2.45;
    pagoda.add(eave);
  }
  const finial = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.18, 1.9, 6),
    new THREE.MeshStandardMaterial({ color: 0xf0be5c, emissive: 0x805510, emissiveIntensity: 0.6 })
  );
  finial.position.y = 7.6;
  pagoda.add(finial);
  group.add(pagoda);
  obstacles.push({ x: pgX, z: pgZ, radius: 2.8 });
  lightAnchors.push({ x: pgX, y: pgY + 4.0, z: pgZ, color: 0xffb552, intensity: 13, distance: 20 });

  // 2. Village Tea House
  const dojo = new THREE.Group();
  const djX = vx + 5;
  const djZ = vz + 8;
  const djY = getTerrainHeight(djX, djZ);
  dojo.position.set(djX, djY, djZ);
  dojo.rotation.y = -0.35;
  const dojoDeck = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.42, 5.2), darkWoodMat);
  dojoDeck.position.y = 0.21;
  dojo.add(dojoDeck);
  const dojoWall = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.6, 4.0), darkWoodMat);
  dojoWall.position.y = 1.72;
  dojo.add(dojoWall);
  const dojoShoji = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.75, 4.14), shojiMat);
  dojoShoji.position.y = 1.62;
  dojo.add(dojoShoji);
  const dojoRoof = new THREE.Mesh(new THREE.ConeGeometry(5.2, 2.0, 4), roofMat);
  dojoRoof.rotation.y = Math.PI / 4;
  dojoRoof.scale.set(1.2, 1.0, 0.88);
  dojoRoof.position.y = 3.95;
  dojo.add(dojoRoof);
  group.add(dojo);
  obstacles.push({ x: djX, z: djZ, radius: 3.2 });
  lightAnchors.push({ x: djX, y: djY + 2.2, z: djZ + 2.5, color: 0xffb354, intensity: 12, distance: 18 });

  // 3. 4 Cozy Rustic Minka Village Cottages
  createVillageCottage(vx - 7, vz + 11, 0.42, 0.96, true);
  createVillageCottage(vx + 6, vz - 4, -0.55, 0.92, true);
  createVillageCottage(vx - 15, vz + 4, 0.85, 0.94, false);
  createVillageCottage(vx + 1, vz + 17, 0.15, 0.98, false);

  // 4. Village Spinning Waterwheel Mill beside Western Village Stream + Wooden Footbridge
  const millGroup = new THREE.Group();
  const millX = -31.8;
  const millZ = 30.2;
  millGroup.position.set(millX, getTerrainHeight(millX, millZ), millZ);
  const millHouse = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.8, 3.8), darkWoodMat);
  millHouse.position.y = 1.4;
  millGroup.add(millHouse);
  const millRoof = new THREE.Mesh(new THREE.ConeGeometry(3.6, 1.7, 4), thatchMat);
  millRoof.rotation.y = Math.PI / 4;
  millRoof.position.y = 3.55;
  millGroup.add(millRoof);

  const waterwheel = new THREE.Group();
  waterwheel.position.set(2.45, 1.05, 0);
  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.12, 6, 16), darkWoodMat);
  wheelRim.rotation.y = Math.PI / 2;
  waterwheel.add(wheelRim);
  for (let p = 0; p < 8; p++) {
    const a = (p / 8) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3.1, 0.14), darkWoodMat);
    spoke.rotation.x = a;
    waterwheel.add(spoke);
    const paddle = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.36), woodMatOr(darkWoodMat));
    paddle.position.set(0, Math.cos(a) * 1.55, Math.sin(a) * 1.55);
    paddle.rotation.x = -a;
    waterwheel.add(paddle);
  }
  millGroup.add(waterwheel);
  group.add(millGroup);
  obstacles.push({ x: millX, z: millZ, radius: 2.5 });

  // Western Village Timber Footbridge spanning (-31..-20, z=34) across Western Stream
  const vBridge = new THREE.Group();
  for (let i = 0; i < 10; i++) {
    const t = (i + 0.5) / 10;
    const bx = -31.0 + t * 11.0;
    const by = 0.40 + Math.sin(t * Math.PI) * 0.85;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.22, 3.2), darkWoodMat);
    plank.position.set(bx, by, 34.0);
    plank.rotation.z = Math.cos(t * Math.PI) * 0.22;
    vBridge.add(plank);
    if (i % 3 === 0 || i === 9) {
      for (const s of [-1.5, 1.5]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.15, 0.2), redWoodMat);
        post.position.set(bx, by + 0.55, 34.0 + s);
        vBridge.add(post);
      }
    }
  }
  group.add(vBridge);

  // 5. 5 Sequential Vermilion Torii Gates
  for (let i = 0; i < 5; i++) {
    const gx = -33 - i * 2.8;
    const gz = 23 + i * 2.4;
    const gy = getTerrainHeight(gx, gz);
    const gate = new THREE.Group();
    gate.position.set(gx, gy, gz);
    gate.rotation.y = 0.86;

    for (const side of [-1.8, 1.8]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 4.6, 7), redWoodMat);
      col.position.set(side, 2.3, 0);
      gate.add(col);
      obstacles.push({
        x: gx + Math.cos(0.86) * side,
        z: gz - Math.sin(0.86) * side,
        radius: 0.45,
      });
    }
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.34, 0.44), roofMat);
    topBar.position.y = 4.65;
    gate.add(topBar);
    const subBar = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.24, 0.28), redWoodMat);
    subBar.position.y = 3.90;
    gate.add(subBar);
    group.add(gate);

    if (i % 2 === 0) {
      const l = createStoneLantern(stoneMat, shojiMat);
      l.position.set(gx + 2.5, gy, gz - 1.5);
      group.add(l);
    }
  }

  // 6. Bamboo Grove (65 wind-swaying jade stalks)
  const bambooMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying float vY;
      void main() {
        vec4 wb = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vY = clamp(position.y / 7.2, 0.0, 1.0);
        vec3 lp = position;
        float sway = sin(uTime * 1.45 + wb.x * 0.25 + wb.z * 0.2) * 0.42;
        lp.x += sway * vY * vY;
        lp.z += cos(uTime * 1.1 + wb.z * 0.22) * 0.22 * vY * vY;
        gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(lp, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying float vY;
      void main() {
        vec3 col = mix(vec3(0.16, 0.34, 0.22), vec3(0.32, 0.62, 0.38), vY);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const bambooLeafMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      uniform float uTime;
      void main() {
        vec4 wb = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vec3 lp = position;
        float sway = sin(uTime * 1.45 + wb.x * 0.25 + wb.z * 0.2) * 0.42;
        float flutter = sin(uTime * 3.4 + wb.x + lp.x * 2.0) * 0.08;
        lp.x += sway + flutter;
        lp.z += cos(uTime * 1.1 + wb.z * 0.22) * 0.22;
        gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(lp, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      void main() {
        gl_FragColor = vec4(0.36, 0.68, 0.42, 1.0);
      }
    `,
  });
  const stalkGeo = new THREE.CylinderGeometry(0.11, 0.14, 7.2, 6);
  stalkGeo.translate(0, 3.6, 0);
  const leafGeo = new THREE.ConeGeometry(0.75, 1.8, 5);
  const bambooMesh = new THREE.InstancedMesh(stalkGeo, bambooMat, 65);
  const bambooLeaves = new THREE.InstancedMesh(leafGeo, bambooLeafMat, 65);
  const dummy = new THREE.Object3D();

  for (let i = 0; i < 65; i++) {
    const bx = vx - 20 + (i % 13) * 1.8 + Math.sin(i * 3.1) * 0.6;
    const bz = vz - 12 + Math.floor(i / 13) * 2.1 + Math.cos(i * 2.3) * 0.6;
    const by = getTerrainHeight(bx, bz);
    const hScale = 0.78 + (i % 5) * 0.15;
    dummy.position.set(bx, by, bz);
    dummy.rotation.set(Math.sin(i) * 0.04, i * 0.7, Math.cos(i) * 0.04);
    dummy.scale.set(1, hScale, 1);
    dummy.updateMatrix();
    bambooMesh.setMatrixAt(i, dummy.matrix);

    dummy.position.set(bx, by + 6.9 * hScale, bz);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    bambooLeaves.setMatrixAt(i, dummy.matrix);
  }
  bambooMesh.instanceMatrix.needsUpdate = true;
  bambooLeaves.instanceMatrix.needsUpdate = true;
  group.add(bambooMesh);
  group.add(bambooLeaves);

  // Stone village well
  const well = new THREE.Group();
  well.position.set(vx + 1, vy, vz + 2);
  const wellRim = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.9, 8), stoneMat);
  wellRim.position.y = 0.45;
  well.add(wellRim);
  const wellRoof = new THREE.Mesh(new THREE.ConeGeometry(1.45, 0.95, 4), roofMat);
  wellRoof.rotation.y = Math.PI / 4;
  wellRoof.position.y = 2.6;
  well.add(wellRoof);
  group.add(well);
  obstacles.push({ x: vx + 1, z: vz + 2, radius: 1.15 });

  // =========================================================================
  // REGION 5 (E/SE): DETAILED GOTHIC RUINED CASTLE, KEEP FACADE & STONE BRIDGE
  // =========================================================================
  const rx = RUINS_POS.x;
  const rz = RUINS_POS.z;

  // 0. Eastern Castle River Stone Arch Bridge at (x = 14..25, z = 22)
  const stoneBridge = new THREE.Group();
  for (let i = 0; i < 10; i++) {
    const t = (i + 0.5) / 10;
    const bx = 14.0 + t * 11.0;
    const by = 0.36 + Math.sin(t * Math.PI) * 1.05;
    const block = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.34, 4.0), stoneMat);
    block.position.set(bx, by, 22.0);
    block.rotation.z = Math.cos(t * Math.PI) * 0.25;
    stoneBridge.add(block);
    for (const s of [-1.85, 1.85]) {
      const parapet = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.62, 0.28), darkStoneMat);
      parapet.position.set(bx, by + 0.45, 22.0 + s);
      stoneBridge.add(parapet);
    }
  }
  group.add(stoneBridge);

  // 1. Shattered Grand Keep Facade with Pointed Gothic Window Frames & Broken Roof Beams
  const keepY = getTerrainHeight(rx, rz - 15);
  const keep = new THREE.Group();
  keep.position.set(rx + 2, keepY, rz - 15);

  // Stepped jagged stone wall facade (varying heights showing collapse!)
  const colHeights = [5.2, 6.8, 7.6, 5.8, 3.4, 6.2, 4.5];
  for (let w = 0; w < colHeights.length; w++) {
    const px = (w - 3) * 2.5;
    const h = colHeights[w];
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.2, h, 1.4), stoneMat);
    pier.position.set(px, h / 2, 0);
    keep.add(pier);
    const butt = new THREE.Mesh(new THREE.BoxGeometry(0.85, h * 0.72, 2.2), darkStoneMat);
    butt.position.set(px, h * 0.36, 0.35);
    keep.add(butt);
    if (w < colHeights.length - 1) {
      // Gothic lower wall & broken window lintel bar
      const sill = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.4, 1.1), darkStoneMat);
      sill.position.set(px + 1.25, 0.7, 0);
      keep.add(sill);
      if (w < 4) {
        const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.4, 0.25), darkStoneMat);
        mullion.position.set(px + 1.25, 3.1, 0);
        keep.add(mullion);
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.65, 1.15), stoneMat);
        lintel.position.set(px + 1.25, 4.9, 0);
        lintel.rotation.z = w === 2 ? -0.09 : 0.04;
        keep.add(lintel);
      }
    }
  }
  // Exposed crooked timber ceiling rafters & fallen stone rubble blocks
  for (let b = 0; b < 4; b++) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 4.8), darkWoodMat);
    beam.position.set(-4.5 + b * 2.6, 6.2 - b * 0.25, -1.6);
    beam.rotation.set(0.18, 0.08 * b, (b - 1.5) * 0.08);
    keep.add(beam);
  }
  for (let r = 0; r < 8; r++) {
    const rubble = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.75, 0.9), r % 2 === 0 ? stoneMat : darkStoneMat);
    rubble.position.set(-6 + r * 2.1, 0.32, 2.2 + Math.sin(r * 2.1) * 1.4);
    rubble.rotation.set(r * 0.2, r * 0.8, 0.25);
    keep.add(rubble);
  }
  group.add(keep);
  obstacles.push({ x: rx + 2, z: rz - 15, radius: 5.5 });

  // 2. Broken Aqueduct / Viaduct Stone Arches (west flank of ruins)
  const viaY = getTerrainHeight(rx - 14, rz - 10);
  const viaduct = new THREE.Group();
  viaduct.position.set(rx - 14, viaY, rz - 10);
  viaduct.rotation.y = 0.35;
  for (let a = 0; a < 4; a++) {
    const pz = -5.4 + a * 3.6;
    const h = a === 3 ? 2.4 : 4.8;
    const col = new THREE.Mesh(new THREE.BoxGeometry(1.15, h, 1.15), stoneMat);
    col.position.set(0, h / 2, pz);
    viaduct.add(col);
    if (a < 2) {
      const span = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.95, 3.6), darkStoneMat);
      span.position.set(0, 4.9, pz + 1.8);
      viaduct.add(span);
    }
  }
  group.add(viaduct);
  obstacles.push({ x: rx - 14, z: rz - 10, radius: 2.2 });

  // 3. Monolith Circle Arena with 8 Carved Obelisk Pillars & 4 Flickering Braziers
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const px = rx + Math.cos(a) * 11.5;
    const pz = rz + Math.sin(a) * 11.5;
    const py = getTerrainHeight(px, pz);
    const h = i % 2 === 0 ? 4.4 : 2.6;

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.65, 1.75), darkStoneMat);
    plinth.position.set(px, py + 0.32, pz);
    plinth.rotation.y = a;
    group.add(plinth);

    const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.22, h, 1.22), stoneMat);
    pillar.position.set(px, py + 0.65 + h / 2, pz);
    pillar.rotation.y = a;
    if (i % 2 === 1) pillar.rotation.z = 0.09; // slightly tilted ruined columns
    group.add(pillar);
    obstacles.push({ x: px, z: pz, radius: 1.0 });

    if (i % 2 === 0) {
      const fMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), flameMat);
      fMesh.position.set(px, py + h + 1.1, pz);
      group.add(fMesh);
      flames.push({ mesh: fMesh, phase: i * 1.4 });
      lightAnchors.push({ x: px, y: py + h + 1.6, z: pz, color: 0xff8c38, intensity: 12, distance: 20, phase: i * 1.4 });
    }
  }

  // 4. Half-Collapsed Gothic Watchtower with Irregular Crown, Embrasures & Scaffolding
  const wtX = rx + 17;
  const wtZ = rz - 5;
  const wtY = getTerrainHeight(wtX, wtZ);
  const tower = new THREE.Group();
  tower.position.set(wtX, wtY, wtZ);
  const wtBase = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.8, 8.2, 10), stoneMat);
  wtBase.position.y = 4.1;
  tower.add(wtBase);

  // Diagonal stone buttresses around tower base
  for (let b = 0; b < 4; b++) {
    const ba = (b / 4) * Math.PI * 2 + 0.4;
    const butt = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.8, 1.4), darkStoneMat);
    butt.position.set(Math.sin(ba) * 3.5, 1.9, Math.cos(ba) * 3.5);
    butt.rotation.y = ba;
    tower.add(butt);
  }
  // Irregular shattered crenellations (east wall intact, west wall collapsed lower)
  for (let b = 0; b < 7; b++) {
    const ba = (b / 8) * Math.PI * 2;
    const mh = b < 4 ? 1.5 + (b % 2) * 0.6 : 0.7;
    const merlon = new THREE.Mesh(new THREE.BoxGeometry(1.15, mh, 0.85), darkStoneMat);
    merlon.position.set(Math.cos(ba) * 2.95, 8.2 + mh / 2, Math.sin(ba) * 2.95);
    merlon.rotation.y = -ba;
    tower.add(merlon);
  }
  // Crooked wooden repair scaffolding jutting out
  const scaff = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.2, 1.4), darkWoodMat);
  scaff.position.set(-2.9, 6.2, 0.5);
  scaff.rotation.z = -0.08;
  tower.add(scaff);

  const wtBeacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), flameMat);
  wtBeacon.position.y = 9.0;
  tower.add(wtBeacon);
  flames.push({ mesh: wtBeacon, phase: 2.2 });
  lightAnchors.push({ x: wtX, y: wtY + 9.6, z: wtZ, color: 0xff8a32, intensity: 16, distance: 26, phase: 2.2 });
  group.add(tower);
  obstacles.push({ x: wtX, z: wtZ, radius: 4.1 });

  // 5. War Campfires & Tattered Battle Banners
  const campCoords: [number, number][] = [
    [rx - 14, rz + 7],
    [rx + 12, rz + 14],
    [vx + 14, vz + 2],
  ];
  for (let c = 0; c < campCoords.length; c++) {
    const [cx, cz] = campCoords[c];
    const cy = getTerrainHeight(cx, cz);
    const camp = new THREE.Group();
    camp.position.set(cx, cy, cz);

    for (let l = 0; l < 4; l++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 1.8, 6), darkWoodMat);
      log.rotation.z = Math.PI / 2;
      log.rotation.y = (l / 4) * Math.PI;
      log.position.y = 0.16;
      camp.add(log);
    }
    const fMesh = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.35, 6), flameMat);
    fMesh.position.y = 0.72;
    camp.add(fMesh);
    flames.push({ mesh: fMesh, phase: c * 2.1 + 0.5 });
    lightAnchors.push({ x: cx, y: cy + 1.5, z: cz, color: 0xff7e2b, intensity: 12, distance: 18, phase: c * 2.1 + 0.5 });

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.2, 6), darkWoodMat);
    pole.position.set(1.8, 2.1, -1.2);
    camp.add(pole);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.9, 0.95), redWoodMat);
    flag.position.set(1.8, 3.1, -0.7);
    camp.add(flag);

    group.add(camp);
    obstacles.push({ x: cx, z: cz, radius: 1.0 });
  }

  // =========================================================================
  // REGION 6 (FAR SE): SHOGUN'S BASALT BOSS SANCTUM
  // =========================================================================
  const sx = SHOGUN_ALTAR_POS.x;
  const sz = SHOGUN_ALTAR_POS.z;
  const sy = getTerrainHeight(sx, sz);

  const altar = new THREE.Group();
  altar.position.set(sx, sy, sz);

  const daisRing = new THREE.Mesh(
    new THREE.CylinderGeometry(11.5, 12.6, 0.45, 12),
    new THREE.MeshStandardMaterial({ color: 0x3b3545, map: textures.cobblestone, roughness: 0.75 })
  );
  daisRing.position.y = 0.22;
  altar.add(daisRing);

  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xdce8f5,
    metalness: 0.85,
    roughness: 0.25,
  });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const bx = Math.cos(a) * 10.2;
    const bz = Math.sin(a) * 10.2;

    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.9, 2.4, 6), stoneMat);
    stand.position.set(bx, 1.4, bz);
    altar.add(stand);

    const fire = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), flameMat);
    fire.position.set(bx, 3.0, bz);
    altar.add(fire);
    flames.push({ mesh: fire, phase: i * 1.1 });

    if (i % 2 === 0) {
      lightAnchors.push({ x: sx + bx, y: sy + 3.6, z: sz + bz, color: 0xff6b38, intensity: 14, distance: 22, phase: i * 1.1 });
    }

    const sw = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.3, 0.08), bladeMat);
    sw.position.set(Math.cos(a + 0.5) * 8.6, 1.35, Math.sin(a + 0.5) * 8.6);
    sw.rotation.z = 0.14;
    altar.add(sw);

    obstacles.push({ x: sx + bx, z: sz + bz, radius: 1.0 });
  }

  for (const side of [-5.2, 5.2]) {
    const statue = new THREE.Group();
    statue.position.set(side - 6.5, 0.4, -7.2);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.8, 2.4), stoneMat);
    plinth.position.y = 0.9;
    statue.add(plinth);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.88, 3.0, 10), stoneMat);
    body.position.y = 3.2;
    statue.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 8), stoneMat);
    head.position.y = 5.2;
    statue.add(head);
    for (const hSide of [-0.45, 0.45]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.9, 5), stoneMat);
      horn.position.set(hSide, 6.0, 0.15);
      horn.rotation.z = hSide > 0 ? -0.35 : 0.35;
      statue.add(horn);
    }
    altar.add(statue);
    obstacles.push({ x: sx + side - 6.5, z: sz - 7.2, radius: 1.5 });
  }
  group.add(altar);

  // =========================================================================
  // REGION 7 (SOUTH-EAST WOODS): GLOWING SILVERY SPIDERWEBS
  // =========================================================================
  const spX = SPIDER_LAIR_POS.x;
  const spZ = SPIDER_LAIR_POS.z;
  const spY = getTerrainHeight(spX, spZ);
  const webMat = new THREE.MeshBasicMaterial({
    color: 0xb8d4f0,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
  });

  const webSpecs: [number, number, number, number, number][] = [
    [spX - 4.2, spY + 1.4, spZ - 3.6, 3.4, 0.35],
    [spX + 4.8, spY + 1.5, spZ - 2.4, 3.1, -0.5],
    [spX - 2.6, spY + 1.3, spZ + 4.4, 2.8, 0.85],
    [spX + 3.0, spY + 0.35, spZ + 3.2, 3.8, 0.15],
  ];
  for (let w = 0; w < webSpecs.length; w++) {
    const [wx, wy, wz, radius, ry] = webSpecs[w];
    const web = new THREE.Group();
    web.position.set(wx, wy, wz);
    web.rotation.y = ry;
    if (w === 3) web.rotation.x = -Math.PI * 0.42;

    for (let sp = 0; sp < 8; sp++) {
      const ang = (sp / 8) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.05, radius * 2.0, 0.04), webMat);
      spoke.rotation.z = ang;
      web.add(spoke);
    }
    for (let rg = 1; rg <= 3; rg++) {
      const r = (rg / 3) * radius * 0.92;
      const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.045, r + 0.045, 8), webMat);
      web.add(ring);
    }
    group.add(web);
  }
  lightAnchors.push({ x: spX, y: spY + 4.6, z: spZ, color: 0xa6ccf2, intensity: 11, distance: 20 });

  // =========================================================================
  // REGION 8 (WEST): SAKURA BLOSSOM GROVE VIEWING PAVILION
  // =========================================================================
  const skX = SAKURA_GROVE_POS.x;
  const skZ = SAKURA_GROVE_POS.z;
  const skY = getTerrainHeight(skX, skZ);
  const sakuraPavilion = new THREE.Group();
  sakuraPavilion.position.set(skX, skY, skZ);

  const pavDeck = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.0, 0.38, 8), darkStoneMat);
  pavDeck.position.y = 0.19;
  sakuraPavilion.add(pavDeck);

  for (let p = 0; p < 6; p++) {
    const a = (p / 6) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.2, 8), redWoodMat);
    post.position.set(Math.cos(a) * 2.8, 1.8, Math.sin(a) * 2.8);
    sakuraPavilion.add(post);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.72, 2.8), redWoodMat);
    if (p !== 1 && p !== 4) {
      rail.position.set(Math.cos(a + 0.5) * 2.75, 0.72, Math.sin(a + 0.5) * 2.75);
      rail.rotation.y = -(a + 0.5);
      sakuraPavilion.add(rail);
    }
  }
  const pavRoofLower = new THREE.Mesh(new THREE.ConeGeometry(4.6, 1.5, 8), roofMat);
  pavRoofLower.position.y = 4.05;
  sakuraPavilion.add(pavRoofLower);
  const pavRoofUpper = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1.1, 8), roofMat);
  pavRoofUpper.position.y = 5.05;
  sakuraPavilion.add(pavRoofUpper);

  const sakuraLamp = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 8), shojiMat);
  sakuraLamp.position.y = 3.0;
  sakuraPavilion.add(sakuraLamp);

  const zenLantern = createStoneLantern(stoneMat, shojiMat);
  zenLantern.position.set(5.2, 0, -2.5);
  sakuraPavilion.add(zenLantern);

  group.add(sakuraPavilion);
  obstacles.push({ x: skX, z: skZ, radius: 3.1 });
  lightAnchors.push({ x: skX, y: skY + 3.2, z: skZ, color: 0xffc4e0, intensity: 13, distance: 22 });

  // =========================================================================
  // REGION 9 (SOUTH): IRONVALE WALLED CITY, GRAND GATEHOUSE, FOUNTAIN & TAVERN
  // =========================================================================
  const cx = CITY_POS.x;
  const cz = CITY_POS.z;
  const cy = getTerrainHeight(cx, cz);

  const cityGroup = new THREE.Group();
  cityGroup.position.set(cx, cy, cz);

  // 1. Cobblestone Town Plaza Surface
  const plaza = new THREE.Mesh(
    new THREE.BoxGeometry(27.0, 0.24, 26.0),
    new THREE.MeshStandardMaterial({ color: 0x5c6778, map: textures.cobblestone, roughness: 0.82 })
  );
  plaza.position.y = 0.08;
  cityGroup.add(plaza);

  // 2. Twin-Towered North City Gatehouse (facing Lake at local z = -12.5, wide open gateway!)
  for (const side of [-4.4, 4.4]) {
    const gt = new THREE.Mesh(new THREE.BoxGeometry(3.4, 7.6, 3.6), stoneMat);
    gt.position.set(side, 3.8, -12.5);
    cityGroup.add(gt);
    const gtRoof = new THREE.Mesh(new THREE.ConeGeometry(2.7, 2.2, 4), roofMat);
    gtRoof.rotation.y = Math.PI / 4;
    gtRoof.position.set(side, 8.7, -12.5);
    cityGroup.add(gtRoof);
    const brazier = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), flameMat);
    brazier.position.set(side * 0.82, 2.6, -10.5);
    cityGroup.add(brazier);
    flames.push({ mesh: brazier, phase: side });
    obstacles.push({ x: cx + side, z: cz - 12.5, radius: 2.1 });
  }
  const gateLintel = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.85, 2.6), darkStoneMat);
  gateLintel.position.set(0, 5.4, -12.5);
  cityGroup.add(gateLintel);
  const gatePortcullis = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 0.85, 0.25),
    new THREE.MeshStandardMaterial({ color: 0x262d38, metalness: 0.8, roughness: 0.3 })
  );
  gatePortcullis.position.set(0, 4.1, -12.5);
  cityGroup.add(gatePortcullis);
  lightAnchors.push({ x: cx, y: cy + 3.8, z: cz - 11.2, color: 0xffaa4c, intensity: 14, distance: 22 });

  // 3. Stone Perimeter Curtain Walls & Corner Turrets (leaving South & North arches clear)
  const wallSpecs: [number, number, number, number][] = [
    [-9.5, -12.5, 7.2, 3.8],
    [9.5, -12.5, 7.2, 3.8],
    [-9.2, 12.5, 7.8, 3.8],
    [9.2, 12.5, 7.8, 3.8],
  ];
  for (const [wx, wz, len, h] of wallSpecs) {
    const wMesh = new THREE.Mesh(new THREE.BoxGeometry(len, h, 1.4), darkStoneMat);
    wMesh.position.set(wx, h / 2, wz);
    cityGroup.add(wMesh);
    obstacles.push({ x: cx + wx, z: cz + wz, radius: 1.6 });
  }
  for (const side of [-13.2, 13.2]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3.8, 25.4), darkStoneMat);
    sideWall.position.set(side, 1.9, 0);
    cityGroup.add(sideWall);
    obstacles.push({ x: cx + side, z: cz, radius: 2.2 });
    for (const czOff of [-12.5, 12.5]) {
      const turret = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 2.05, 5.8, 8), stoneMat);
      turret.position.set(side, 2.9, czOff);
      cityGroup.add(turret);
      const tRoof = new THREE.Mesh(new THREE.ConeGeometry(2.3, 1.9, 8), roofMat);
      tRoof.position.set(side, 6.75, czOff);
      cityGroup.add(tRoof);
    }
  }

  // 4. Central Town Square Carved Stone Water Fountain
  const fBase = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.7, 0.72, 10), stoneMat);
  fBase.position.set(0, 0.42, 0);
  cityGroup.add(fBase);
  const fWater = new THREE.Mesh(
    new THREE.CylinderGeometry(2.05, 2.05, 0.25, 10),
    new THREE.MeshStandardMaterial({ color: 0x62a8e8, emissive: 0x265c8f, emissiveIntensity: 0.7, roughness: 0.15 })
  );
  fWater.position.set(0, 0.65, 0);
  cityGroup.add(fWater);
  const fSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.55, 2.3, 8), stoneMat);
  fSpire.position.set(0, 1.6, 0);
  cityGroup.add(fSpire);
  obstacles.push({ x: cx, z: cz, radius: 2.6 });

  // 5. Timber Guild Tavern (East Plaza) & Stone Guard Barracks (West Plaza)
  const tavern = new THREE.Group();
  tavern.position.set(8.2, 0.16, 0.5);
  tavern.rotation.y = -Math.PI / 2;
  const tavStone = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.5, 5.2), darkStoneMat);
  tavStone.position.y = 1.25;
  tavern.add(tavStone);
  const tavUpper = new THREE.Mesh(new THREE.BoxGeometry(7.8, 2.4, 5.8), wallPlasterMat);
  tavUpper.position.y = 3.6;
  tavern.add(tavUpper);
  const tavWin = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.5, 5.92), shojiMat);
  tavWin.position.y = 3.4;
  tavern.add(tavWin);
  const tavRoof = new THREE.Mesh(new THREE.ConeGeometry(6.0, 2.6, 4), roofMat);
  tavRoof.rotation.y = Math.PI / 4;
  tavRoof.scale.set(1.25, 1.0, 0.92);
  tavRoof.position.y = 6.0;
  tavern.add(tavRoof);
  cityGroup.add(tavern);
  obstacles.push({ x: cx + 8.2, z: cz + 0.5, radius: 3.4 });
  lightAnchors.push({ x: cx + 5.5, y: cy + 3.4, z: cz + 0.5, color: 0xffbb5e, intensity: 13, distance: 18 });

  const barracks = new THREE.Group();
  barracks.position.set(-8.2, 0.16, -0.5);
  barracks.rotation.y = Math.PI / 2;
  const bBody = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.6, 4.8), stoneMat);
  bBody.position.y = 1.8;
  barracks.add(bBody);
  const bRoof = new THREE.Mesh(new THREE.ConeGeometry(5.4, 2.2, 4), roofMat);
  bRoof.rotation.y = Math.PI / 4;
  bRoof.position.y = 4.6;
  barracks.add(bRoof);
  cityGroup.add(barracks);
  obstacles.push({ x: cx - 8.2, z: cz - 0.5, radius: 3.2 });

  // 6. 4 Striped Market Stalls bordering the Town Square
  const stallOffsets: [number, number, number, number][] = [
    [-4.2, -5.6, 0, 0xc94942],
    [4.2, -5.6, 0, 0x3b6cb5],
    [-4.2, 6.2, Math.PI, 0xd69638],
    [4.2, 6.2, Math.PI, 0x458c5a],
  ];
  for (const [sxOff, szOff, sRot, awningHex] of stallOffsets) {
    const stall = new THREE.Group();
    stall.position.set(sxOff, 0.16, szOff);
    stall.rotation.y = sRot;
    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.95, 1.2), darkWoodMat);
    counter.position.y = 0.48;
    stall.add(counter);
    for (const px of [-1.2, 1.2]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.4, 6), darkWoodMat);
      post.position.set(px, 1.2, 0);
      stall.add(post);
    }
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(2.9, 0.14, 1.8),
      new THREE.MeshStandardMaterial({ color: awningHex, roughness: 0.72 })
    );
    awning.position.set(0, 2.38, 0.1);
    awning.rotation.x = 0.22;
    stall.add(awning);
    cityGroup.add(stall);
    obstacles.push({ x: cx + sxOff, z: cz + szOff, radius: 1.4 });
  }

  group.add(cityGroup);

  const updateFlora = (time: number) => {
    bambooMat.uniforms.uTime.value = time;
    bambooLeafMat.uniforms.uTime.value = time;
    waterwheel.rotation.x = -time * 1.15;
  };

  return { group, flames, lightAnchors, updateFlora };
}

function woodMatOr(fallback: THREE.Material): THREE.Material {
  return fallback;
}
