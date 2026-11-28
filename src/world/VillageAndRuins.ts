import * as THREE from 'three';
import { getWorldTextures } from './ProceduralTextures';
import {
  createStoneLantern,
  getTerrainHeight,
  ObstacleCircle,
  RUINS_POS,
  SHOGUN_ALTAR_POS,
  SPIDER_LAIR_POS,
  VILLAGE_POS,
} from './WorldBuilder';

export interface AnimatedFlame {
  light: THREE.PointLight;
  mesh: THREE.Mesh;
  baseIntensity: number;
  phase: number;
}

/**
 * Builds the 3 expanded outer MMORPG regions so the entire 168x168m map is packed
 * with atmospheric feudal & dark-fantasy landmarks:
 * - Region 4 (SW): Crimson Torii Village, 3-Tiered Pagoda, 5 Torii Gates, Dojo & Bamboo Grove
 * - Region 5 (E/SE): Broken Gothic Castle Ruins, Watchtower, Monolith Circle & Campfires
 * - Region 6 (Far SE): Shogun's Basalt Boss Sanctum with Guardian Statues & Blazing Braziers
 */
export function buildVillageAndRuins(obstacles: ObstacleCircle[]): {
  group: THREE.Group;
  flames: AnimatedFlame[];
  updateFlora: (time: number) => void;
} {
  const group = new THREE.Group();
  const flames: AnimatedFlame[] = [];
  const textures = getWorldTextures();

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x58657a,
    map: textures.stoneBrick,
    roughness: 0.82,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x516280,
    map: textures.shingleRoof,
    roughness: 0.65,
    metalness: 0.25,
  });
  const redWoodMat = new THREE.MeshStandardMaterial({ color: 0xb5342f, roughness: 0.55 });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x524136,
    map: textures.timberWood,
    roughness: 0.82,
  });
  const shojiMat = new THREE.MeshStandardMaterial({
    color: 0xffe09a,
    map: textures.amberWindow,
    emissive: 0xd98f2e,
    emissiveMap: textures.amberWindow,
    emissiveIntensity: 1.4,
  });
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xffd27d,
    emissive: 0xff6b24,
    emissiveIntensity: 1.85,
  });

  // =========================================================================
  // REGION 4 (SW): CRIMSON TORII VILLAGE & 3-TIERED PAGODA HAMLET
  // =========================================================================
  const vx = VILLAGE_POS.x;
  const vz = VILLAGE_POS.z;
  const vy = getTerrainHeight(vx, vz);

  // 1. 3-Tiered Feudal Pagoda Tower at (vx - 6, vz + 6)
  const pagoda = new THREE.Group();
  const pgX = vx - 6;
  const pgZ = vz + 6;
  pagoda.position.set(pgX, getTerrainHeight(pgX, pgZ), pgZ);

  const pBase = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.8, 8.2), stoneMat);
  pBase.position.y = 0.4;
  pagoda.add(pBase);

  for (let tier = 0; tier < 3; tier++) {
    const w = 6.2 - tier * 1.15;
    const ty = 0.8 + tier * 3.8;
    const core = new THREE.Mesh(new THREE.BoxGeometry(w, 2.7, w), redWoodMat);
    core.position.y = ty + 1.35;
    pagoda.add(core);

    const win = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, 1.4, w * 0.55), shojiMat);
    win.position.y = ty + 1.45;
    pagoda.add(win);
    const win2 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.55, 1.4, w + 0.14), shojiMat);
    win2.position.y = ty + 1.45;
    pagoda.add(win2);

    const eave = new THREE.Mesh(new THREE.ConeGeometry(w * 0.98, 1.65, 4), roofMat);
    eave.rotation.y = Math.PI / 4;
    eave.position.y = ty + 3.25;
    pagoda.add(eave);
  }
  const finial = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.22, 2.8, 6),
    new THREE.MeshStandardMaterial({ color: 0xf0be5c, emissive: 0x805510, emissiveIntensity: 0.7 })
  );
  finial.position.y = 13.6;
  pagoda.add(finial);

  const pagodaLight = new THREE.PointLight(0xffb552, 14, 24, 1.45);
  pagodaLight.position.y = 6.0;
  pagoda.add(pagodaLight);
  group.add(pagoda);
  obstacles.push({ x: pgX, z: pgZ, radius: 4.3 });

  // 2. Samurai Dojo / Tea House at (vx + 6, vz + 10)
  const dojo = new THREE.Group();
  const djX = vx + 6;
  const djZ = vz + 10;
  dojo.position.set(djX, getTerrainHeight(djX, djZ), djZ);
  dojo.rotation.y = -0.35;
  const dojoDeck = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.55, 7.6), darkWoodMat);
  dojoDeck.position.y = 0.28;
  dojo.add(dojoDeck);
  const dojoWall = new THREE.Mesh(new THREE.BoxGeometry(8.8, 3.6, 5.8), darkWoodMat);
  dojoWall.position.y = 2.35;
  dojo.add(dojoWall);
  const dojoShoji = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.3, 6.0), shojiMat);
  dojoShoji.position.y = 2.15;
  dojo.add(dojoShoji);
  const dojoRoof = new THREE.Mesh(new THREE.ConeGeometry(7.8, 2.8, 4), roofMat);
  dojoRoof.rotation.y = Math.PI / 4;
  dojoRoof.scale.set(1.2, 1.0, 0.88);
  dojoRoof.position.y = 5.45;
  dojo.add(dojoRoof);
  const dojoLight = new THREE.PointLight(0xffb354, 11, 20, 1.5);
  dojoLight.position.set(0, 3.0, 4.2);
  dojo.add(dojoLight);
  group.add(dojo);
  obstacles.push({ x: djX, z: djZ, radius: 4.5 });

  // 3. 5 Sequential Vermilion Torii Gates ascending from the Lake into Torii Village!
  for (let i = 0; i < 5; i++) {
    const gx = -26 - i * 3.6;
    const gz = 21 + i * 2.5;
    const gy = getTerrainHeight(gx, gz);
    const gate = new THREE.Group();
    gate.position.set(gx, gy, gz);
    gate.rotation.y = 0.92;

    for (const side of [-1.8, 1.8]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 4.8, 7), redWoodMat);
      col.position.set(side, 2.4, 0);
      gate.add(col);
      obstacles.push({
        x: gx + Math.cos(0.92) * side,
        z: gz - Math.sin(0.92) * side,
        radius: 0.45,
      });
    }
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.36, 0.46), roofMat);
    topBar.position.y = 4.85;
    gate.add(topBar);
    const subBar = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.26, 0.28), redWoodMat);
    subBar.position.y = 4.05;
    gate.add(subBar);
    group.add(gate);

    if (i % 2 === 0) {
      const l = createStoneLantern(stoneMat, shojiMat);
      l.position.set(gx + 2.6, gy, gz - 1.5);
      group.add(l);
    }
  }

  // 4. Bamboo Grove (65 wind-swaying jade-green stalks bordering Pagoda Village!)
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
    const bx = vx - 18 + (i % 13) * 1.9 + Math.sin(i * 3.1) * 0.7;
    const bz = vz - 12 + Math.floor(i / 13) * 2.2 + Math.cos(i * 2.3) * 0.7;
    const by = getTerrainHeight(bx, bz);
    const hScale = 0.8 + (i % 5) * 0.16;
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
  well.position.set(vx + 2, vy, vz + 2);
  const wellRim = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 1.0, 8), stoneMat);
  wellRim.position.y = 0.5;
  well.add(wellRim);
  const wellRoof = new THREE.Mesh(new THREE.ConeGeometry(1.65, 1.1, 4), roofMat);
  wellRoof.rotation.y = Math.PI / 4;
  wellRoof.position.y = 2.9;
  well.add(wellRoof);
  group.add(well);
  obstacles.push({ x: vx + 2, z: vz + 2, radius: 1.3 });

  // =========================================================================
  // REGION 5 (E/SE): RUINED GOTHIC CASTLE ARENA & CAMPFIRES
  // =========================================================================
  const rx = RUINS_POS.x;
  const rz = RUINS_POS.z;

  // 1. Monolith Circle Arena with 8 Pillars & 4 Flickering Braziers
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const px = rx + Math.cos(a) * 12.5;
    const pz = rz + Math.sin(a) * 12.5;
    const py = getTerrainHeight(px, pz);
    const h = i % 2 === 0 ? 4.4 : 2.6;

    const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.35, h, 1.35), stoneMat);
    pillar.position.set(px, py + h / 2, pz);
    pillar.rotation.y = a;
    group.add(pillar);
    obstacles.push({ x: px, z: pz, radius: 1.0 });

    if (i % 2 === 0) {
      const fMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), flameMat);
      fMesh.position.set(px, py + h + 0.55, pz);
      group.add(fMesh);

      const fLight = new THREE.PointLight(0xff8c38, 11, 20, 1.5);
      fLight.position.set(px, py + h + 1.2, pz);
      group.add(fLight);
      flames.push({ light: fLight, mesh: fMesh, baseIntensity: 11, phase: i * 1.4 });
    }
  }

  // 2. Half-Collapsed Gothic Watchtower overlooking the Ruins at (rx + 18, rz - 8)
  const wtX = rx + 18;
  const wtZ = rz - 8;
  const wtY = getTerrainHeight(wtX, wtZ);
  const tower = new THREE.Group();
  tower.position.set(wtX, wtY, wtZ);
  const wtBase = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.9, 8.5, 8), stoneMat);
  wtBase.position.y = 4.25;
  tower.add(wtBase);
  // Broken crenellations
  for (let b = 0; b < 6; b++) {
    const ba = (b / 6) * Math.PI * 2;
    const merlon = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.4 + (b % 2) * 0.6, 0.9), stoneMat);
    merlon.position.set(Math.cos(ba) * 3.1, 9.0, Math.sin(ba) * 3.1);
    merlon.rotation.y = -ba;
    tower.add(merlon);
  }
  const wtBeacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), flameMat);
  wtBeacon.position.y = 9.4;
  tower.add(wtBeacon);
  const wtLight = new THREE.PointLight(0xff8a32, 14, 26, 1.4);
  wtLight.position.y = 10.2;
  tower.add(wtLight);
  flames.push({ light: wtLight, mesh: wtBeacon, baseIntensity: 14, phase: 2.2 });
  group.add(tower);
  obstacles.push({ x: wtX, z: wtZ, radius: 4.1 });

  // 3. Crumbling Stone Archways & War Campfires
  const campCoords: [number, number][] = [
    [rx - 14, rz + 6],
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
    const fLight = new THREE.PointLight(0xff7e2b, 11, 16, 1.5);
    fLight.position.y = 1.4;
    camp.add(fLight);
    flames.push({ light: fLight, mesh: fMesh, baseIntensity: 11, phase: c * 2.1 + 0.5 });

    // Abandoned war banner pole beside campfire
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

  // 6 Blazing Crimson-Gold Ritual Braziers + Ancestral Swords planted in stone!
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

    if (i % 2 === 0) {
      const bLight = new THREE.PointLight(0xff6b38, 12, 22, 1.45);
      bLight.position.set(bx, 3.6, bz);
      altar.add(bLight);
      flames.push({ light: bLight, mesh: fire, baseIntensity: 12, phase: i * 1.1 });
    }

    // Planted ancestral katana beside altar edge
    const sw = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.3, 0.08), bladeMat);
    sw.position.set(Math.cos(a + 0.5) * 8.6, 1.35, Math.sin(a + 0.5) * 8.6);
    sw.rotation.z = 0.14;
    altar.add(sw);

    obstacles.push({ x: sx + bx, z: sz + bz, radius: 1.0 });
  }

  // Twin Carved Stone Oni Guardian Statues framing the Shogun's Sanctum entrance
  for (const side of [-5.2, 5.2]) {
    const statue = new THREE.Group();
    statue.position.set(side - 6.5, 0.4, -7.2);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.8, 2.4), stoneMat);
    plinth.position.y = 0.9;
    statue.add(plinth);
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.7, 3.0, 1.4), stoneMat);
    body.position.y = 3.2;
    statue.add(body);
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 1.1), stoneMat);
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
  // REGION 7 (SOUTH-EAST WOODS): GLOWING SILVERY SPIDERWEBS & ARACHNE LAIR (Ref 4!)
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

    // 8 radial silk spokes
    for (let sp = 0; sp < 8; sp++) {
      const ang = (sp / 8) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.05, radius * 2.0, 0.04), webMat);
      spoke.rotation.z = ang;
      web.add(spoke);
    }
    // 3 concentric polygonal silk rings
    for (let rg = 1; rg <= 3; rg++) {
      const r = (rg / 3) * radius * 0.92;
      const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.045, r + 0.045, 8), webMat);
      web.add(ring);
    }
    group.add(web);
  }

  const lairLight = new THREE.PointLight(0xa6ccf2, 10, 20, 1.5);
  lairLight.position.set(spX, spY + 4.8, spZ);
  group.add(lairLight);

  const updateFlora = (time: number) => {
    bambooMat.uniforms.uTime.value = time;
    bambooLeafMat.uniforms.uTime.value = time;
  };

  return { group, flames, updateFlora };
}
