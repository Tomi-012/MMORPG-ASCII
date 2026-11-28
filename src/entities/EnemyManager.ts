import * as THREE from 'three';
import { WorldLightAnchor } from '../data/types';
import { getWorldTextures } from '../world/ProceduralTextures';
import {
  CITY_POS,
  getEntityGroundY,
  RUINS_POS,
  SAKURA_GROVE_POS,
  SHOGUN_ALTAR_POS,
  SPIDER_LAIR_POS,
  VILLAGE_POS,
} from '../world/WorldBuilder';

export type EnemyArchetype =
  | 'dummy'
  | 'ashigaru'
  | 'ronin'
  | 'knight'
  | 'wolf'
  | 'onmyoji'
  | 'bossOni'
  | 'bossShogun'
  | 'bossSpider';

export interface EnemyEntity {
  id: string;
  archetype: EnemyArchetype;
  name: string;
  title: string;
  level: number;
  isBoss: boolean;
  isDummy: boolean;
  maxHp: number;
  hp: number;
  atk: number;
  xpReward: number;
  homePos: THREE.Vector3;
  pos: THREE.Vector3;
  yaw: number;
  mesh: THREE.Group;
  bodyMeshes: THREE.Mesh[];
  leftArmPivot?: THREE.Group;
  rightArmPivot?: THREE.Group;
  leftElbowPivot?: THREE.Group;
  rightElbowPivot?: THREE.Group;
  leftLegPivot?: THREE.Group;
  rightLegPivot?: THREE.Group;
  leftKneePivot?: THREE.Group;
  rightKneePivot?: THREE.Group;
  torsoPivot?: THREE.Group;
  headPivot?: THREE.Group;
  quadLegs?: { upper: THREE.Group; lower: THREE.Group; isHind: boolean }[];
  spiderLegs?: { coxa: THREE.Group; knee: THREE.Group; side: number; idx: number }[];
  tailPivot?: THREE.Group;
  orbitGroup?: THREE.Group;
  telegraphRing: THREE.Mesh;
  alive: boolean;
  respawnTimer: number;
  stunTimer: number;
  hitFlashTimer: number;
  attackCooldown: number;
  windupTimer: number;
  swingTimer: number;
  patrolPhase: number;
  gaitPhase: number;
  smoothSpeed: number;
}

export interface EnemyAttackHit {
  enemy: EnemyEntity;
  damage: number;
}

function createSculptedTorso(wScale: number, dScale: number, height: number): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.01, -0.5),
    new THREE.Vector2(0.21, -0.49),
    new THREE.Vector2(0.22, -0.28),
    new THREE.Vector2(0.255, -0.04),
    new THREE.Vector2(0.32, 0.24),
    new THREE.Vector2(0.305, 0.40),
    new THREE.Vector2(0.19, 0.49),
    new THREE.Vector2(0.01, 0.5),
  ];
  const geo = new THREE.LatheGeometry(pts, 14);
  geo.scale(wScale, height, dScale);
  geo.computeVertexNormals();
  return geo;
}

function createLimbSeg(rTop: number, rMid: number, rBot: number, len: number): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.01, -len),
    new THREE.Vector2(rBot, -len * 0.96),
    new THREE.Vector2(rMid, -len * 0.52),
    new THREE.Vector2(rTop, -len * 0.08),
    new THREE.Vector2(rTop * 0.72, 0),
  ];
  const geo = new THREE.LatheGeometry(pts, 10);
  geo.computeVertexNormals();
  return geo;
}

function createWolfTorso(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.01, -0.72),
    new THREE.Vector2(0.24, -0.60),
    new THREE.Vector2(0.27, -0.30),
    new THREE.Vector2(0.23, 0.02),
    new THREE.Vector2(0.33, 0.38),
    new THREE.Vector2(0.30, 0.58),
    new THREE.Vector2(0.16, 0.72),
    new THREE.Vector2(0.01, 0.75),
  ];
  const geo = new THREE.LatheGeometry(pts, 14);
  geo.rotateX(Math.PI / 2);
  geo.scale(0.86, 1.04, 1.0);
  geo.computeVertexNormals();
  return geo;
}

function createSpiderAbdomen(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.01, -1.25),
    new THREE.Vector2(0.45, -1.05),
    new THREE.Vector2(0.92, -0.55),
    new THREE.Vector2(1.06, 0.05),
    new THREE.Vector2(0.86, 0.65),
    new THREE.Vector2(0.44, 1.05),
    new THREE.Vector2(0.01, 1.15),
  ];
  const geo = new THREE.LatheGeometry(pts, 16);
  geo.rotateX(Math.PI / 2);
  geo.scale(1.04, 0.88, 1.0);
  geo.computeVertexNormals();
  return geo;
}

function createCurvedBlade(len: number, width: number, curveAmount: number): THREE.BufferGeometry {
  const segs = 7;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    pts.push(new THREE.Vector3(0, t * t * curveAmount, t * len));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const geo = new THREE.TubeGeometry(curve, 8, width, 4, false);
  geo.scale(0.38, 1.0, 1.0);
  return geo;
}

function createCurvedShield(height: number, width: number): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(width * 1.15, width * 0.9, height, 10, 1, false, -0.58, 1.16);
  geo.rotateY(Math.PI / 2);
  return geo;
}

/**
 * Richly Sculpted & Anatomically Articulated Dark-Fantasy Monster & Boss Roster:
 * - Organic Lathe/Tube sculpted anatomy across Dummies, Ashigaru, Ronin, Wolves,
 *   Onmyoji, Hollow Knights, Kurogane Oni Boss, Fallen Shogun Boss, and Broodmother Arachne.
 * - Exposes static WorldLightAnchors so no dynamic per-entity PointLights stall WebGL shaders.
 */
export class EnemyManager {
  public root: THREE.Group;
  public enemies: EnemyEntity[] = [];
  public lightAnchors: WorldLightAnchor[] = [];

  constructor() {
    this.root = new THREE.Group();
    this.spawnAll();
  }

  private spawnAll(): void {
    // 1. Sanctuary Courtyard Martial Practice Dummies
    this.createEnemy({
      id: 'dummy-1',
      archetype: 'dummy',
      name: 'Wooden Dummy',
      title: 'Sanctuary Target',
      level: 1,
      maxHp: 600,
      atk: 0,
      xpReward: 12,
      x: 24.5,
      z: -19.5,
      scale: 1.18,
      color: 0xa68358,
      accent: 0xd99e43,
    });
    this.createEnemy({
      id: 'dummy-2',
      archetype: 'dummy',
      name: 'Armored Dummy',
      title: 'Sanctuary Target',
      level: 2,
      maxHp: 900,
      atk: 0,
      xpReward: 15,
      x: 26.8,
      z: -17.2,
      scale: 1.22,
      color: 0x7b8ea3,
      accent: 0xb84040,
    });

    // 2. Cursed Ashigaru patrolling lakeside road, ruins & city approach
    const ashCoords: [number, number][] = [
      [15.5, 5.5],
      [22.5, 13.5],
      [30.0, 29.0],
    ];
    ashCoords.forEach(([x, z], i) => {
      this.createEnemy({
        id: `ashigaru-${i + 1}`,
        archetype: 'ashigaru',
        name: 'Cursed Ashigaru',
        title: 'Fallen Spearman',
        level: 2,
        maxHp: 195,
        atk: 17,
        xpReward: 52,
        x,
        z,
        scale: 1.26,
        color: 0x5c6e85,
        accent: 0xd94c4c,
      });
    });

    // 3. Dire Forest Wolves prowling Village woods, Sakura rim & southern road
    const wolfCoords: [number, number][] = [
      [-18.0, 25.0],
      [-34.0, 16.0],
      [19.0, 29.0],
    ];
    wolfCoords.forEach(([x, z], i) => {
      this.createEnemy({
        id: `wolf-${i + 1}`,
        archetype: 'wolf',
        name: 'Dire Mist Wolf',
        title: 'Moonlit Stalker',
        level: 3,
        maxHp: 170,
        atk: 22,
        xpReward: 62,
        x,
        z,
        scale: 1.28,
        color: 0x627082,
        accent: 0xffd27d,
      });
    });

    // 4. Shadow Ronin near Sakura edge, Torii Village & Castle Ruins
    const roninCoords: [number, number][] = [
      [VILLAGE_POS.x + 12, VILLAGE_POS.z - 6],
      [SAKURA_GROVE_POS.x + 15, SAKURA_GROVE_POS.z + 12],
      [RUINS_POS.x + 10, RUINS_POS.z + 10],
    ];
    roninCoords.forEach(([x, z], i) => {
      this.createEnemy({
        id: `ronin-${i + 1}`,
        archetype: 'ronin',
        name: 'Shadow Ronin',
        title: 'Twin-Blade Exile',
        level: 4,
        maxHp: 260,
        atk: 26,
        xpReward: 82,
        x,
        z,
        scale: 1.32,
        color: 0x4b5b73,
        accent: 0xf07842,
      });
    });

    // 5. Cursed Onmyoji Mystic near Village & Ironvale Outskirts
    this.createEnemy({
      id: 'onmyoji-1',
      archetype: 'onmyoji',
      name: 'Cursed Onmyoji',
      title: 'Spirit Weaver',
      level: 5,
      maxHp: 240,
      atk: 30,
      xpReward: 95,
      x: CITY_POS.x + 16,
      z: CITY_POS.z - 16,
      scale: 1.32,
      color: 0x635d99,
      accent: 0x7be0ff,
    });

    // 6. Hollow Vanguard Knights guarding Ruined Castle Arena
    this.createEnemy({
      id: 'knight-1',
      archetype: 'knight',
      name: 'Hollow Vanguard',
      title: 'Broken Paladin',
      level: 5,
      maxHp: 340,
      atk: 31,
      xpReward: 110,
      x: RUINS_POS.x + 8,
      z: RUINS_POS.z - 4,
      scale: 1.38,
      color: 0x8799b0,
      accent: 0xc94242,
    });
    this.createEnemy({
      id: 'knight-2',
      archetype: 'knight',
      name: 'Hollow Vanguard',
      title: 'Broken Paladin',
      level: 5,
      maxHp: 340,
      atk: 31,
      xpReward: 110,
      x: RUINS_POS.x - 6,
      z: RUINS_POS.z + 9,
      scale: 1.38,
      color: 0x8799b0,
      accent: 0xc94242,
    });

    // 7. BOSS 1: Kurogane Oni at Ruined Castle Arena
    this.createEnemy({
      id: 'boss-oni',
      archetype: 'bossOni',
      name: 'Kurogane Oni',
      title: 'Ruins Warlord [BOSS]',
      level: 6,
      maxHp: 780,
      atk: 44,
      xpReward: 260,
      x: RUINS_POS.x,
      z: RUINS_POS.z,
      scale: 1.82,
      color: 0x992c38,
      accent: 0xffbf52,
    });

    // 8. BOSS 2: Fallen Shogun at Shogun's Basalt Sanctum
    this.createEnemy({
      id: 'boss-shogun',
      archetype: 'bossShogun',
      name: 'Kagemusha Shogun',
      title: 'Cursed Sovereign [BOSS]',
      level: 8,
      maxHp: 1150,
      atk: 56,
      xpReward: 420,
      x: SHOGUN_ALTAR_POS.x,
      z: SHOGUN_ALTAR_POS.z,
      scale: 1.92,
      color: 0x4d3a63,
      accent: 0xff7043,
    });

    // 9. BOSS 3: Broodmother Arachne (Giant Furry Spider Boss)
    this.createEnemy({
      id: 'boss-spider',
      archetype: 'bossSpider',
      name: 'Broodmother Arachne',
      title: 'Furry Silk Stalker [BOSS]',
      level: 7,
      maxHp: 940,
      atk: 48,
      xpReward: 320,
      x: SPIDER_LAIR_POS.x,
      z: SPIDER_LAIR_POS.z,
      scale: 1.72,
      color: 0x454f61,
      accent: 0xc8e0fa,
    });
  }

  private createEnemy(cfg: {
    id: string;
    archetype: EnemyArchetype;
    name: string;
    title: string;
    level: number;
    maxHp: number;
    atk: number;
    xpReward: number;
    x: number;
    z: number;
    scale: number;
    color: number;
    accent: number;
  }): void {
    const isBoss =
      cfg.archetype === 'bossOni' ||
      cfg.archetype === 'bossShogun' ||
      cfg.archetype === 'bossSpider';
    const isDummy = cfg.archetype === 'dummy';
    const isBeast = cfg.archetype === 'wolf' || cfg.archetype === 'bossSpider';
    const tex = getWorldTextures().armorPlate;

    const g = new THREE.Group();
    const bodyMeshes: THREE.Mesh[] = [];

    const mainMat = new THREE.MeshStandardMaterial({
      color: cfg.color,
      map: isDummy || isBeast ? null : tex,
      roughness: isBeast ? 0.78 : 0.42,
      metalness: isDummy || isBeast ? 0.14 : 0.62,
      emissive: new THREE.Color(cfg.color).multiplyScalar(isBoss ? 0.34 : 0.22).getHex(),
      emissiveIntensity: isBoss ? 0.48 : 0.26,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: cfg.accent,
      roughness: 0.34,
      metalness: 0.56,
      emissive: new THREE.Color(cfg.accent).multiplyScalar(isBoss ? 0.42 : 0.24).getHex(),
      emissiveIntensity: isBoss ? 0.58 : 0.30,
    });
    const skinToneMat = new THREE.MeshStandardMaterial({
      color: cfg.archetype === 'bossOni' ? 0x993038 : 0x8ea0b2,
      roughness: 0.62,
      emissive: 0x161c26,
      emissiveIntensity: 0.2,
    });

    const addBody = (mesh: THREE.Mesh, parent: THREE.Object3D = g) => {
      parent.add(mesh);
      bodyMeshes.push(mesh);
      return mesh;
    };

    let leftArmPivot: THREE.Group | undefined;
    let rightArmPivot: THREE.Group | undefined;
    let leftElbowPivot: THREE.Group | undefined;
    let rightElbowPivot: THREE.Group | undefined;
    let leftLegPivot: THREE.Group | undefined;
    let rightLegPivot: THREE.Group | undefined;
    let leftKneePivot: THREE.Group | undefined;
    let rightKneePivot: THREE.Group | undefined;
    let torsoPivot: THREE.Group | undefined;
    let headPivot: THREE.Group | undefined;
    let tailPivot: THREE.Group | undefined;
    let orbitGroup: THREE.Group | undefined;
    let quadLegs: { upper: THREE.Group; lower: THREE.Group; isHind: boolean }[] | undefined;
    let spiderLegs: { coxa: THREE.Group; knee: THREE.Group; side: number; idx: number }[] | undefined;

    if (cfg.archetype === 'bossSpider') {
      // === GIANT SHAGGY ARACHNE SPIDER BOSS ===
      const furMat = new THREE.MeshStandardMaterial({
        color: 0x7689a3,
        roughness: 0.88,
        emissive: 0x263142,
        emissiveIntensity: 0.38,
      });
      const stripeMat = new THREE.MeshStandardMaterial({
        color: 0xaabfe0,
        roughness: 0.55,
        emissive: 0x3f5573,
        emissiveIntensity: 0.52,
      });

      const abdomen = addBody(new THREE.Mesh(createSpiderAbdomen(), mainMat));
      abdomen.position.set(0, 1.38, -0.98);

      // Luminous pale silver-blue dorsal chevrons on abdomen so markings read sharply in ASCII
      for (let c = 0; c < 4; c++) {
        const chev = addBody(
          new THREE.Mesh(new THREE.TorusGeometry(0.68 - c * 0.11, 0.05, 6, 14, Math.PI * 0.72), stripeMat)
        );
        chev.position.set(0, 1.82 - c * 0.08, -0.55 - c * 0.34);
        chev.rotation.x = Math.PI * 0.35;
        chev.rotation.z = Math.PI * 0.14;
      }

      const thorax = addBody(new THREE.Mesh(new THREE.SphereGeometry(0.60, 14, 10), mainMat));
      thorax.scale.set(0.95, 0.78, 1.12);
      thorax.position.set(0, 1.08, 0.52);

      // Batched 140-cone shaggy spider fur coat (single InstancedMesh draw call!)
      const furCount = 140;
      const furGeo = new THREE.ConeGeometry(0.075, 0.30, 4);
      furGeo.translate(0, 0.15, 0);
      const furInst = new THREE.InstancedMesh(furGeo, furMat, furCount);
      const dummy = new THREE.Object3D();
      const nVec = new THREE.Vector3();
      const upVec = new THREE.Vector3(0, 1, 0);

      for (let i = 0; i < furCount; i++) {
        const isAbd = i < 110;
        const idx = isAbd ? i : i - 110;
        const tot = isAbd ? 110 : 30;
        const theta = idx * 2.39996;
        const yFrac = (idx + 0.5) / tot;
        const cosPhi = 1 - yFrac * 1.65;
        const sinPhi = Math.sqrt(Math.max(0.05, 1 - cosPhi * cosPhi));

        const rx = isAbd ? 1.05 : 0.56;
        const ry = isAbd ? 0.88 : 0.48;
        const rz = isAbd ? 1.18 : 0.62;
        const cz = isAbd ? -0.98 : 0.52;
        const cy = isAbd ? 1.38 : 1.08;

        const px = Math.cos(theta) * sinPhi * rx;
        const py = cy + cosPhi * ry;
        const pz = cz + Math.sin(theta) * sinPhi * rz;

        nVec.set(px / rx, (py - cy) / ry, (pz - cz) / rz).normalize();
        dummy.position.set(px, py, pz);
        dummy.quaternion.setFromUnitVectors(upVec, nVec);
        dummy.scale.setScalar(0.75 + (i % 4) * 0.18);
        dummy.updateMatrix();
        furInst.setMatrixAt(i, dummy.matrix);
      }
      furInst.instanceMatrix.needsUpdate = true;
      g.add(furInst);

      // 8 Glowing Eyes + Articulated Pedipalps & Curved Fangs
      for (let row = 0; row < 2; row++) {
        for (let colIdx = -1.5; colIdx <= 1.5; colIdx += 1.0) {
          const eye = addBody(new THREE.Mesh(new THREE.SphereGeometry(0.058, 6, 6), accentMat));
          eye.position.set(colIdx * 0.12, 1.18 - row * 0.10, 1.10 - Math.abs(colIdx) * 0.08);
        }
      }
      for (const side of [-1, 1]) {
        const fangCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.17, 0.92, 1.08),
          new THREE.Vector3(side * 0.24, 0.72, 1.26),
          new THREE.Vector3(side * 0.08, 0.56, 1.24),
        ]);
        addBody(new THREE.Mesh(new THREE.TubeGeometry(fangCurve, 6, 0.048, 6, false), accentMat));

        const palpCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.34, 0.98, 0.95),
          new THREE.Vector3(side * 0.54, 0.88, 1.22),
          new THREE.Vector3(side * 0.42, 0.62, 1.38),
        ]);
        addBody(new THREE.Mesh(new THREE.TubeGeometry(palpCurve, 6, 0.045, 6, false), furMat));
      }

      // 8 Multi-Jointed Arching 3-Segment Spider Legs (Coxa -> Knee/Patella -> Tibia/Tarsus)
      spiderLegs = [];
      const zOffsets = [0.76, 0.38, -0.02, -0.44];
      const baseSpreads = [0.68, 0.24, -0.20, -0.62];
      for (const side of [-1, 1]) {
        for (let l = 0; l < 4; l++) {
          const coxa = new THREE.Group();
          coxa.position.set(side * 0.48, 0.98, zOffsets[l]);
          coxa.rotation.y = -side * baseSpreads[l];

          // Femur reaching UP & outward
          const femur = addBody(new THREE.Mesh(createLimbSeg(0.105, 0.09, 0.072, 1.35), mainMat), coxa);
          femur.rotation.z = side * 2.05;

          const knee = new THREE.Group();
          knee.position.set(side * 1.18, 0.64, 0);
          coxa.add(knee);

          const patella = addBody(new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), furMat), knee);
          patella.scale.set(1.1, 1.1, 1.1);

          // Tibia + tapered tarsus claw curving down to the forest floor
          const tibia = addBody(new THREE.Mesh(createLimbSeg(0.078, 0.056, 0.025, 1.72), furMat), knee);
          tibia.rotation.z = side * 0.34;

          g.add(coxa);
          spiderLegs.push({ coxa, knee, side, idx: l });
        }
      }

      this.lightAnchors.push({
        x: cfg.x,
        y: getEntityGroundY(cfg.x, cfg.z) + 2.4,
        z: cfg.z,
        color: 0x9bc4ed,
        intensity: 14,
        distance: 18,
      });
    } else if (cfg.archetype === 'dummy') {
      // === SCULPTED MARTIAL PRACTICE STRAW DUMMY ===
      const post = addBody(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 1.95, 10), mainMat));
      post.position.y = 0.98;

      const strawPts = [
        new THREE.Vector2(0.01, -0.42),
        new THREE.Vector2(0.32, -0.35),
        new THREE.Vector2(0.38, 0.0),
        new THREE.Vector2(0.34, 0.36),
        new THREE.Vector2(0.18, 0.44),
      ];
      const strawTorso = addBody(new THREE.Mesh(new THREE.LatheGeometry(strawPts, 14), accentMat));
      strawTorso.position.y = 1.35;

      for (const ry of [1.08, 1.32, 1.56]) {
        const rope = addBody(new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.032, 6, 16), mainMat));
        rope.rotation.x = Math.PI / 2;
        rope.position.y = ry;
      }

      const armRod = addBody(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 1.45, 8), mainMat));
      armRod.rotation.z = Math.PI / 2;
      armRod.position.y = 1.54;

      const headBundle = addBody(new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), mainMat));
      headBundle.scale.set(0.92, 1.15, 0.92);
      headBundle.position.y = 2.02;

      const strawHat = addBody(new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.22, 14), accentMat));
      strawHat.position.y = 2.26;
    } else if (cfg.archetype === 'wolf') {
      // === SCULPTED ANATOMICAL DIRE WOLF ===
      const chest = addBody(new THREE.Mesh(createWolfTorso(), mainMat));
      chest.position.y = 0.88;

      // Neck fur ruff
      const ruff = addBody(new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), accentMat));
      ruff.scale.set(0.92, 0.95, 0.78);
      ruff.position.set(0, 1.02, 0.56);

      headPivot = new THREE.Group();
      headPivot.position.set(0, 1.12, 0.68);
      g.add(headPivot);

      const cranium = addBody(new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), mainMat), headPivot);
      cranium.scale.set(0.9, 0.88, 1.15);

      const snout = addBody(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.145, 0.38, 10), mainMat), headPivot);
      snout.rotation.x = Math.PI / 2 + 0.1;
      snout.position.set(0, -0.04, 0.28);

      const nose = addBody(new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), skinToneMat), headPivot);
      nose.position.set(0, -0.04, 0.48);

      for (const side of [-1, 1]) {
        const eye = addBody(new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 6), accentMat), headPivot);
        eye.position.set(side * 0.115, 0.06, 0.19);
        const ear = addBody(new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.24, 6), mainMat), headPivot);
        ear.position.set(side * 0.13, 0.24, -0.02);
        ear.rotation.z = -side * 0.18;
        ear.rotation.x = 0.15;
      }

      // Curved bushy tail
      tailPivot = new THREE.Group();
      tailPivot.position.set(0, 0.96, -0.68);
      const tCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, -0.08, -0.32),
        new THREE.Vector3(0, 0.06, -0.62),
      ]);
      addBody(new THREE.Mesh(new THREE.TubeGeometry(tCurve, 6, 0.085, 7, false), mainMat), tailPivot);
      g.add(tailPivot);

      // 4 Articulated 2-segment lupine legs
      quadLegs = [];
      const specs: { x: number; z: number; isHind: boolean }[] = [
        { x: -0.21, z: 0.46, isHind: false },
        { x: 0.21, z: 0.46, isHind: false },
        { x: -0.21, z: -0.48, isHind: true },
        { x: 0.21, z: -0.48, isHind: true },
      ];
      for (const s of specs) {
        const upper = new THREE.Group();
        upper.position.set(s.x, 0.78, s.z);
        addBody(
          new THREE.Mesh(createLimbSeg(s.isHind ? 0.12 : 0.105, 0.082, 0.065, 0.42), mainMat),
          upper
        );
        const lower = new THREE.Group();
        lower.position.set(0, -0.40, s.isHind ? -0.06 : 0);
        addBody(new THREE.Mesh(createLimbSeg(0.065, 0.052, 0.048, 0.40), mainMat), lower);
        const paw = addBody(new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 6), accentMat), lower);
        paw.scale.set(0.85, 0.65, 1.35);
        paw.position.set(0, -0.39, 0.04);
        upper.add(lower);
        g.add(upper);
        quadLegs.push({ upper, lower, isHind: s.isHind });
      }
    } else {
      // === ARTICULATED SCULPTED HUMANOID MONSTERS & BOSSES ===
      const isHeavy = cfg.archetype === 'bossOni' || cfg.archetype === 'bossShogun' || cfg.archetype === 'knight';
      const broad = cfg.archetype === 'bossOni' ? 1.24 : cfg.archetype === 'bossShogun' ? 1.18 : isHeavy ? 1.08 : 0.96;

      // Pelvis + Skirt / Hakama
      const pelvis = addBody(new THREE.Mesh(new THREE.CylinderGeometry(0.22 * broad, 0.25 * broad, 0.24, 12), mainMat));
      pelvis.position.y = 0.98;

      // Legs (2-segment Thigh -> Knee -> Shin -> Boot)
      const makeLeg = (side: number) => {
        const hip = new THREE.Group();
        hip.position.set(side * 0.17 * broad, 0.94, 0);
        addBody(new THREE.Mesh(createLimbSeg(0.135 * broad, 0.12 * broad, 0.095 * broad, 0.46), mainMat), hip);
        const knee = new THREE.Group();
        knee.position.y = -0.46;
        addBody(new THREE.Mesh(new THREE.SphereGeometry(0.095 * broad, 8, 8), accentMat), knee);
        addBody(new THREE.Mesh(createLimbSeg(0.102 * broad, 0.112 * broad, 0.072 * broad, 0.46), mainMat), knee);
        const boot = addBody(new THREE.Mesh(new THREE.SphereGeometry(0.105 * broad, 8, 6), skinToneMat), knee);
        boot.scale.set(0.88, 0.62, 1.55);
        boot.position.set(0, -0.46, 0.06);
        hip.add(knee);
        g.add(hip);
        return { hip, knee };
      };
      const lLeg = makeLeg(-1);
      const rLeg = makeLeg(1);
      leftLegPivot = lLeg.hip;
      leftKneePivot = lLeg.knee;
      rightLegPivot = rLeg.hip;
      rightKneePivot = rLeg.knee;

      // Contoured Torso & Muscular Chest
      torsoPivot = new THREE.Group();
      torsoPivot.position.y = 1.08;
      g.add(torsoPivot);

      const chestMesh = addBody(
        new THREE.Mesh(createSculptedTorso(broad, 0.86, 0.72), mainMat),
        torsoPivot
      );
      chestMesh.position.y = 0.36;

      // Head + Neck
      headPivot = new THREE.Group();
      headPivot.position.y = 0.74;
      torsoPivot.add(headPivot);

      const neck = addBody(new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.125, 0.16, 8), skinToneMat), headPivot);
      neck.position.y = 0.06;
      const head = addBody(new THREE.Mesh(new THREE.SphereGeometry(0.205, 12, 10), skinToneMat), headPivot);
      head.scale.set(0.95, 1.06, 0.98);
      head.position.y = 0.24;

      // Glowing sinister eyes
      for (const side of [-1, 1]) {
        const eye = addBody(new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), accentMat), headPivot);
        eye.position.set(side * 0.072, 0.25, 0.185);
      }

      // 2-Segment Arms resting in realistic martial stance (NOT stiff T-pose!)
      const makeArm = (side: number) => {
        const sh = new THREE.Group();
        sh.position.set(side * 0.36 * broad, 0.64, 0);
        // Sculpted Rounded Shoulder Pauldron
        const pld = addBody(new THREE.Mesh(new THREE.SphereGeometry(0.165 * broad, 10, 8), accentMat), sh);
        pld.scale.set(1.18, 0.85, 1.12);
        pld.position.set(side * 0.04, 0.02, 0);

        addBody(new THREE.Mesh(createLimbSeg(0.108 * broad, 0.096 * broad, 0.08 * broad, 0.35), mainMat), sh);

        const el = new THREE.Group();
        el.position.y = -0.35;
        el.rotation.x = -0.48;
        addBody(new THREE.Mesh(createLimbSeg(0.084 * broad, 0.08 * broad, 0.064 * broad, 0.33), mainMat), el);

        const fist = addBody(new THREE.Mesh(new THREE.SphereGeometry(0.078 * broad, 8, 6), skinToneMat), el);
        fist.position.y = -0.34;
        sh.add(el);
        torsoPivot!.add(sh);
        return { sh, el };
      };
      const lArm = makeArm(-1);
      const rArm = makeArm(1);
      leftArmPivot = lArm.sh;
      leftElbowPivot = lArm.el;
      rightArmPivot = rArm.sh;
      rightElbowPivot = rArm.el;

      if (cfg.archetype === 'ashigaru') {
        const jingasa = addBody(new THREE.Mesh(new THREE.ConeGeometry(0.52, 0.22, 16), accentMat), headPivot);
        jingasa.position.y = 0.42;

        // Long Yari Spear held in right hand
        const pole = addBody(new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 2.75, 6), mainMat), rightElbowPivot);
        pole.rotation.x = Math.PI * 0.46;
        pole.position.set(0, -0.30, 0.52);
        const blade = addBody(new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.48, 4), accentMat), rightElbowPivot);
        blade.rotation.x = Math.PI * 0.46;
        blade.position.set(0, -0.22, 1.92);
      } else if (cfg.archetype === 'ronin') {
        const kasa = addBody(new THREE.Mesh(new THREE.ConeGeometry(0.64, 0.26, 18), mainMat), headPivot);
        kasa.position.y = 0.42;
        const scarfCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0.68, -0.14),
          new THREE.Vector3(-0.18, 0.42, -0.34),
          new THREE.Vector3(-0.32, 0.14, -0.48),
        ]);
        addBody(new THREE.Mesh(new THREE.TubeGeometry(scarfCurve, 6, 0.07, 6, false), accentMat), torsoPivot);

        addBody(new THREE.Mesh(createCurvedBlade(1.42, 0.055, 0.14), accentMat), rightElbowPivot).position.set(0, -0.34, 0.08);
        addBody(new THREE.Mesh(createCurvedBlade(1.15, 0.048, 0.10), accentMat), leftElbowPivot).position.set(0, -0.34, 0.08);
      } else if (cfg.archetype === 'onmyoji') {
        const skirt = addBody(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.56, 0.92, 14), mainMat), g);
        skirt.position.y = 0.52;
        const eboshi = addBody(new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.64, 8), accentMat), headPivot);
        eboshi.position.y = 0.58;

        const staff = addBody(new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 2.0, 6), accentMat), rightElbowPivot);
        staff.rotation.x = Math.PI * 0.44;
        staff.position.set(0, -0.28, 0.35);

        orbitGroup = new THREE.Group();
        orbitGroup.position.y = 0.45;
        torsoPivot.add(orbitGroup);
        for (let o = 0; o < 3; o++) {
          const a = (o / 3) * Math.PI * 2;
          const orb = addBody(new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), accentMat), orbitGroup);
          orb.position.set(Math.cos(a) * 0.92, 0, Math.sin(a) * 0.92);
        }
      } else if (cfg.archetype === 'knight') {
        const helm = addBody(new THREE.Mesh(new THREE.SphereGeometry(0.245, 12, 10), mainMat), headPivot);
        helm.position.y = 0.25;
        const plume = addBody(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 0.45, 8), accentMat), headPivot);
        plume.position.set(0, 0.46, -0.14);
        plume.rotation.x = 0.72;

        // Curved Steel Shield on left forearm + Broadsword on right forearm
        const shield = addBody(new THREE.Mesh(createCurvedShield(0.95, 0.48), accentMat), leftElbowPivot);
        shield.position.set(-0.08, -0.22, 0.18);
        const sword = addBody(new THREE.Mesh(createCurvedBlade(1.58, 0.065, 0.02), mainMat), rightElbowPivot);
        sword.position.set(0, -0.34, 0.08);
      } else if (cfg.archetype === 'bossOni') {
        // Towering Muscular Horned Oni Warlord
        for (const hs of [-1, 1]) {
          const hornCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(hs * 0.14, 0.36, 0.05),
            new THREE.Vector3(hs * 0.28, 0.56, 0.10),
            new THREE.Vector3(hs * 0.24, 0.78, 0.20),
          ]);
          addBody(new THREE.Mesh(new THREE.TubeGeometry(hornCurve, 6, 0.065, 6, false), accentMat), headPivot);

          const tusk = addBody(new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.12, 5), accentMat), headPivot);
          tusk.position.set(hs * 0.09, 0.12, 0.20);
        }

        // Giant Spiked Kanabo Warclub
        const club = addBody(new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.08, 2.25, 10), accentMat), rightElbowPivot);
        club.rotation.x = Math.PI * 0.44;
        club.position.set(0, -0.26, 0.65);

        this.lightAnchors.push({
          x: cfg.x,
          y: getEntityGroundY(cfg.x, cfg.z) + 2.6,
          z: cfg.z,
          color: 0xff6b30,
          intensity: 14,
          distance: 18,
        });
      } else if (cfg.archetype === 'bossShogun') {
        // Towering O-Yoroi Fallen Shogun with Golden Kuwagata Horns & Twin Blazing Odachi
        const kabuto = addBody(new THREE.Mesh(new THREE.SphereGeometry(0.27, 14, 10), mainMat), headPivot);
        kabuto.position.y = 0.27;
        for (const hs of [-1, 1]) {
          const crestCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(hs * 0.08, 0.42, 0.22),
            new THREE.Vector3(hs * 0.26, 0.58, 0.24),
            new THREE.Vector3(hs * 0.36, 0.84, 0.20),
          ]);
          addBody(new THREE.Mesh(new THREE.TubeGeometry(crestCurve, 6, 0.045, 6, false), accentMat), headPivot);
        }

        // Curved tattered war cape behind back
        const capeCurve = createCurvedShield(1.5, 0.82);
        capeCurve.rotateY(Math.PI);
        const cape = addBody(new THREE.Mesh(capeCurve, accentMat), torsoPivot);
        cape.position.set(0, -0.05, 0.05);

        for (const elPiv of [rightElbowPivot, leftElbowPivot]) {
          const odachi = addBody(new THREE.Mesh(createCurvedBlade(2.15, 0.068, 0.24), accentMat), elPiv);
          odachi.position.set(0, -0.34, 0.08);
        }

        this.lightAnchors.push({
          x: cfg.x,
          y: getEntityGroundY(cfg.x, cfg.z) + 2.8,
          z: cfg.z,
          color: 0xff5a30,
          intensity: 16,
          distance: 20,
        });
      }
    }

    const telegraphRing = new THREE.Mesh(
      new THREE.RingGeometry(0.5, isBoss ? 4.4 : 2.5, 24),
      new THREE.MeshBasicMaterial({
        color: 0xf24e4e,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
      })
    );
    telegraphRing.rotation.x = -Math.PI / 2;
    telegraphRing.position.y = 0.14;
    telegraphRing.visible = false;
    g.add(telegraphRing);

    g.scale.setScalar(cfg.scale);
    const y = getEntityGroundY(cfg.x, cfg.z);
    const pos = new THREE.Vector3(cfg.x, y, cfg.z);
    g.position.copy(pos);
    this.root.add(g);

    this.enemies.push({
      id: cfg.id,
      archetype: cfg.archetype,
      name: cfg.name,
      title: cfg.title,
      level: cfg.level,
      isBoss,
      isDummy,
      maxHp: cfg.maxHp,
      hp: cfg.maxHp,
      atk: cfg.atk,
      xpReward: cfg.xpReward,
      homePos: pos.clone(),
      pos,
      yaw: Math.random() * Math.PI * 2,
      mesh: g,
      bodyMeshes,
      leftArmPivot,
      rightArmPivot,
      leftElbowPivot,
      rightElbowPivot,
      leftLegPivot,
      rightLegPivot,
      leftKneePivot,
      rightKneePivot,
      torsoPivot,
      headPivot,
      quadLegs,
      spiderLegs,
      tailPivot,
      orbitGroup,
      telegraphRing,
      alive: true,
      respawnTimer: 0,
      stunTimer: 0,
      hitFlashTimer: 0,
      attackCooldown: 0,
      windupTimer: 0,
      swingTimer: 0,
      patrolPhase: Math.random() * Math.PI * 2,
      gaitPhase: Math.random() * Math.PI * 2,
      smoothSpeed: 0,
    });
  }

  public damageEnemy(
    enemy: EnemyEntity,
    amount: number,
    stunSeconds = 0,
    knockbackFrom?: THREE.Vector3
  ): { killed: boolean; actualDamage: number } {
    if (!enemy.alive) return { killed: false, actualDamage: 0 };

    const actualDamage = Math.max(1, Math.round(amount));
    enemy.hp = Math.max(0, enemy.hp - actualDamage);
    enemy.hitFlashTimer = 0.14;
    if (stunSeconds > 0 && !enemy.isDummy) {
      enemy.stunTimer = Math.max(enemy.stunTimer, stunSeconds);
      enemy.windupTimer = 0;
      enemy.telegraphRing.visible = false;
    }

    if (knockbackFrom && !enemy.isDummy) {
      const push = enemy.pos.clone().sub(knockbackFrom);
      push.y = 0;
      if (push.lengthSq() > 0.001) {
        push.normalize().multiplyScalar(enemy.isBoss ? 0.6 : 1.4);
        enemy.pos.add(push);
        enemy.pos.y = getEntityGroundY(enemy.pos.x, enemy.pos.z);
      }
    }

    if (enemy.isDummy) {
      if (enemy.hp <= 0) enemy.hp = enemy.maxHp;
      return { killed: false, actualDamage };
    }

    if (enemy.hp <= 0) {
      enemy.alive = false;
      enemy.mesh.visible = false;
      enemy.telegraphRing.visible = false;
      enemy.respawnTimer = enemy.isBoss ? 28 : 16;
      return { killed: true, actualDamage };
    }

    return { killed: false, actualDamage };
  }

  public update(dt: number, time: number, playerPos: THREE.Vector3): EnemyAttackHit[] {
    const hits: EnemyAttackHit[] = [];

    for (const e of this.enemies) {
      if (!e.alive) {
        e.respawnTimer -= dt;
        if (e.respawnTimer <= 0) {
          e.alive = true;
          e.hp = e.maxHp;
          e.pos.copy(e.homePos);
          e.mesh.position.copy(e.pos);
          e.mesh.visible = true;
          e.stunTimer = 0;
          e.windupTimer = 0;
          e.swingTimer = 0;
        }
        continue;
      }

      if (e.hitFlashTimer > 0) {
        e.hitFlashTimer -= dt;
        const flashOn = e.hitFlashTimer > 0;
        for (const bm of e.bodyMeshes) {
          const mat = bm.material as THREE.MeshStandardMaterial;
          if (flashOn) {
            mat.emissiveIntensity = 1.15;
          } else {
            mat.emissiveIntensity = e.isBoss ? 0.48 : 0.26;
          }
        }
      }

      if (e.orbitGroup) {
        e.orbitGroup.rotation.y = time * 2.2 + e.patrolPhase;
      }

      if (e.isDummy) {
        e.mesh.rotation.z = e.hitFlashTimer > 0 ? Math.sin(time * 45) * 0.16 : 0;
        continue;
      }

      if (e.stunTimer > 0) {
        e.stunTimer -= dt;
        e.mesh.rotation.z = Math.sin(time * 24) * 0.08;
        continue;
      }
      e.mesh.rotation.z = 0;

      if (e.attackCooldown > 0) e.attackCooldown -= dt;
      if (e.swingTimer > 0) e.swingTimer = Math.max(0, e.swingTimer - dt);

      const distToPlayer = e.pos.distanceTo(playerPos);
      const distToHome = e.pos.distanceTo(e.homePos);
      const aggroRange = e.isBoss ? 15.0 : e.archetype === 'wolf' ? 13.0 : 11.0;
      const attackRange = e.isBoss ? 4.8 : e.archetype === 'onmyoji' ? 7.0 : 3.2;

      let targetSpeed = 0;
      if (e.windupTimer > 0) {
        e.windupTimer -= dt;
        e.telegraphRing.visible = true;
        const maxW = e.isBoss ? 0.95 : 0.65;
        const pulse = 1.0 - e.windupTimer / maxW;
        e.telegraphRing.scale.setScalar(0.5 + pulse * 0.6);

        // Smooth face player during windup & animate weapon raise!
        const dir = playerPos.clone().sub(e.pos);
        const wantYaw = Math.atan2(dir.x, dir.z);
        const diff = Math.atan2(Math.sin(wantYaw - e.yaw), Math.cos(wantYaw - e.yaw));
        e.yaw += diff * Math.min(1, dt * 8);
        e.mesh.rotation.y = e.yaw;

        if (e.windupTimer <= 0) {
          e.telegraphRing.visible = false;
          e.attackCooldown = e.isBoss ? 2.5 : 2.0;
          e.swingTimer = 0.36;
          if (distToPlayer <= attackRange + 1.4) {
            hits.push({ enemy: e, damage: e.atk });
          }
        }
      } else if (distToPlayer < aggroRange && distToHome < 24.0) {
        const dir = playerPos.clone().sub(e.pos);
        dir.y = 0;
        const wantYaw = Math.atan2(dir.x, dir.z);
        const diff = Math.atan2(Math.sin(wantYaw - e.yaw), Math.cos(wantYaw - e.yaw));
        e.yaw += diff * Math.min(1, dt * 10);
        e.mesh.rotation.y = e.yaw;

        if (distToPlayer > attackRange * 0.85) {
          const speed = e.archetype === 'wolf' ? 5.8 : e.isBoss ? 3.8 : 4.3;
          dir.normalize().multiplyScalar(speed * dt);
          e.pos.add(dir);
          e.pos.y = getEntityGroundY(e.pos.x, e.pos.z);
          targetSpeed = speed;
        } else if (e.attackCooldown <= 0) {
          e.windupTimer = e.isBoss ? 0.95 : 0.65;
        }
      } else {
        const targetX = e.homePos.x + Math.cos(time * 0.4 + e.patrolPhase) * 3.8;
        const targetZ = e.homePos.z + Math.sin(time * 0.4 + e.patrolPhase) * 3.8;
        const toPatrol = new THREE.Vector3(targetX - e.pos.x, 0, targetZ - e.pos.z);
        if (toPatrol.length() > 0.35) {
          const wantYaw = Math.atan2(toPatrol.x, toPatrol.z);
          const diff = Math.atan2(Math.sin(wantYaw - e.yaw), Math.cos(wantYaw - e.yaw));
          e.yaw += diff * Math.min(1, dt * 7);
          e.mesh.rotation.y = e.yaw;
          toPatrol.normalize().multiplyScalar(2.0 * dt);
          e.pos.add(toPatrol);
          e.pos.y = getEntityGroundY(e.pos.x, e.pos.z);
          targetSpeed = 2.0;
        }
      }

      e.smoothSpeed = THREE.MathUtils.lerp(e.smoothSpeed, targetSpeed, Math.min(1, dt * 10));
      const moveMix = THREE.MathUtils.clamp(e.smoothSpeed / 3.5, 0, 1);
      e.gaitPhase += dt * (2.6 + e.smoothSpeed * 1.45);

      // Articulated Archetype-Specific Animations
      if (e.spiderLegs) {
        // Tetrapod alternating 8-leg arachnid locomotion
        e.spiderLegs.forEach((leg) => {
          const alt = ((leg.idx + (leg.side > 0 ? 1 : 0)) % 2) * Math.PI;
          const phase = e.gaitPhase + alt;
          const sweep = Math.sin(phase) * (0.06 + moveMix * 0.34);
          const lift = Math.max(0, Math.cos(phase)) * (0.04 + moveMix * 0.22);
          leg.coxa.rotation.y = -leg.side * (0.68 - leg.idx * 0.44) + leg.side * sweep;
          leg.coxa.rotation.z = lift;
          leg.knee.rotation.z = -lift * 0.65;
        });
        e.mesh.position.set(e.pos.x, e.pos.y + Math.sin(time * 2.4 + e.patrolPhase) * 0.05, e.pos.z);
      } else if (e.quadLegs) {
        // Dire Wolf asymmetric bounding stride
        const wolfPhases = [0.3, 0.7, 0.0, 0.38];
        e.quadLegs.forEach((ql, idx) => {
          const p = e.gaitPhase - wolfPhases[idx] * Math.PI * 2;
          const s = Math.sin(p) * moveMix;
          const bend = Math.max(0, Math.cos(p)) * moveMix;
          ql.upper.rotation.x = s * 0.68;
          ql.lower.rotation.x = ql.isHind ? -bend * 0.55 : bend * 0.65;
        });
        if (e.headPivot) e.headPivot.rotation.x = Math.sin(time * 2.2 + e.patrolPhase) * 0.06 + moveMix * 0.12;
        if (e.tailPivot) e.tailPivot.rotation.y = Math.sin(time * 4.5 + e.patrolPhase) * (0.14 + moveMix * 0.22);
        e.mesh.position.set(
          e.pos.x,
          e.pos.y + Math.abs(Math.sin(e.gaitPhase)) * 0.09 * moveMix,
          e.pos.z
        );
      } else {
        // Naturalistic 2-segment Humanoid Patrol, Breathing Idle & Weapon Strike Windup
        const sL = Math.sin(e.gaitPhase);
        const sR = Math.sin(e.gaitPhase + Math.PI);
        if (e.leftLegPivot && e.rightLegPivot && e.leftKneePivot && e.rightKneePivot) {
          e.leftLegPivot.rotation.x = sL * 0.58 * moveMix;
          e.rightLegPivot.rotation.x = sR * 0.58 * moveMix;
          e.leftKneePivot.rotation.x = Math.max(0, -sL) * 0.72 * moveMix + 0.08;
          e.rightKneePivot.rotation.x = Math.max(0, -sR) * 0.72 * moveMix + 0.08;
        }
        if (e.torsoPivot) {
          e.torsoPivot.rotation.y = -sL * 0.16 * moveMix;
          e.torsoPivot.rotation.x = 0.04 + moveMix * 0.14;
        }
        if (e.headPivot) {
          e.headPivot.rotation.y = sL * 0.06 * moveMix + Math.sin(time * 0.9 + e.patrolPhase) * 0.08 * (1 - moveMix);
        }

        if (e.rightArmPivot && e.leftArmPivot && e.rightElbowPivot && e.leftElbowPivot) {
          if (e.windupTimer > 0) {
            const wMax = e.isBoss ? 0.95 : 0.65;
            const prog = 1 - e.windupTimer / wMax;
            e.rightArmPivot.rotation.set(-2.0 * prog, 0, -0.35);
            e.rightElbowPivot.rotation.x = -0.3;
          } else if (e.swingTimer > 0) {
            const p = 1 - e.swingTimer / 0.36;
            const sw = Math.sin(p * Math.PI);
            e.rightArmPivot.rotation.set(-1.7 + sw * 2.1, -0.5 * sw, -0.3);
            e.rightElbowPivot.rotation.x = -0.2;
          } else {
            e.leftArmPivot.rotation.set(-sL * 0.42 * moveMix - 0.14, 0, 0.12);
            e.leftElbowPivot.rotation.x = -0.45 - Math.max(0, sL) * 0.25 * moveMix;
            e.rightArmPivot.rotation.set(sL * 0.42 * moveMix - 0.22, 0, -0.14);
            e.rightElbowPivot.rotation.x = -0.48 - Math.max(0, -sL) * 0.25 * moveMix;
          }
        }

        e.mesh.position.set(
          e.pos.x,
          e.pos.y + Math.abs(Math.sin(e.gaitPhase)) * 0.05 * moveMix + Math.sin(time * 2.1 + e.patrolPhase) * 0.02,
          e.pos.z
        );
      }
    }

    return hits;
  }
}
