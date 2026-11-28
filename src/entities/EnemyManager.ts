import * as THREE from 'three';
import { getWorldTextures } from '../world/ProceduralTextures';
import { getEntityGroundY, RUINS_POS, SHOGUN_ALTAR_POS, SPIDER_LAIR_POS, VILLAGE_POS } from '../world/WorldBuilder';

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
  limbPivots: THREE.Object3D[];
  telegraphRing: THREE.Mesh;
  alive: boolean;
  respawnTimer: number;
  stunTimer: number;
  hitFlashTimer: number;
  attackCooldown: number;
  windupTimer: number;
  patrolPhase: number;
}

export interface EnemyAttackHit {
  enemy: EnemyEntity;
  damage: number;
}

/**
 * Populates the expanded 6-region world with 14 richly sculpted dark-fantasy enemies & 2 Bosses:
 * Training Dummies, Cursed Ashigaru (spears & banners), Shadow Ronin (dual katanas),
 * Dire Forest Wolves (quadrupeds), Hollow Knights (shield & broadsword), Shrine Onmyoji,
 * Kurogane Oni Boss (spiked kanabo), and Fallen Shogun Boss (twin blazing odachi).
 */
export class EnemyManager {
  public root: THREE.Group;
  public enemies: EnemyEntity[] = [];

  constructor() {
    this.root = new THREE.Group();
    this.spawnAll();
  }

  private spawnAll(): void {
    // 1. Sanctuary Courtyard Training Dummies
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
      scale: 1.25,
      color: 0xa8865e,
      accent: 0xe8b454,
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
      scale: 1.28,
      color: 0x8697ad,
      accent: 0xc94a4a,
    });

    // 2. Cursed Ashigaru patrolling lakeside road & eastern border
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
        scale: 1.24,
        color: 0x61728a,
        accent: 0xd94c4c,
      });
    });

    // 3. Dire Forest Wolves prowling Torii Village approach & pine woods
    const wolfCoords: [number, number][] = [
      [-18.0, 25.0],
      [-32.0, 29.0],
      [19.0, 26.0],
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
        scale: 1.25,
        color: 0x5c6878,
        accent: 0xffd27d,
      });
    });

    // 4. Shadow Ronin near Torii Village & Castle Ruins
    const roninCoords: [number, number][] = [
      [VILLAGE_POS.x + 12, VILLAGE_POS.z - 6],
      [RUINS_POS.x - 7, RUINS_POS.z - 6],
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
        scale: 1.3,
        color: 0x455266,
        accent: 0xf07842,
      });
    });

    // 5. Shrine Onmyoji Mystic near Pagoda Hamlet
    this.createEnemy({
      id: 'onmyoji-1',
      archetype: 'onmyoji',
      name: 'Cursed Onmyoji',
      title: 'Spirit Weaver',
      level: 5,
      maxHp: 240,
      atk: 30,
      xpReward: 95,
      x: VILLAGE_POS.x + 3,
      z: VILLAGE_POS.z + 4,
      scale: 1.32,
      color: 0x5d588f,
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

    // 7. BOSS 1: Kurogane Oni at Ruined Castle Monolith Arena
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
      scale: 1.85,
      color: 0x8c2832,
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
      scale: 1.95,
      color: 0x3b2a47,
      accent: 0xff7043,
    });

    // 9. BOSS 3: Broodmother Arachne (Giant Furry Spider Boss, References 2, 3, 4!)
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
      scale: 1.8,
      color: 0x2f3540,
      accent: 0xbfd8f5,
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
    const limbPivots: THREE.Object3D[] = [];

    const mainMat = new THREE.MeshStandardMaterial({
      color: cfg.color,
      map: isDummy || isBeast ? null : tex,
      roughness: isBeast ? 0.85 : 0.45,
      metalness: isDummy || isBeast ? 0.12 : 0.62,
      emissive: new THREE.Color(cfg.color).multiplyScalar(isBoss ? 0.48 : 0.3).getHex(),
      emissiveIntensity: isBoss ? 0.72 : 0.4,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: cfg.accent,
      roughness: 0.35,
      metalness: 0.55,
      emissive: new THREE.Color(cfg.accent).multiplyScalar(isBoss ? 0.65 : 0.35).getHex(),
      emissiveIntensity: isBoss ? 0.95 : 0.48,
    });

    const addBody = (mesh: THREE.Mesh, parent: THREE.Object3D = g) => {
      parent.add(mesh);
      bodyMeshes.push(mesh);
      return mesh;
    };

    if (cfg.archetype === 'bossSpider') {
      // Giant Furry Spider Boss (References 2, 3, 4): dense bristled abdomen + 8 arching legs!
      const furMat = new THREE.MeshStandardMaterial({
        color: 0x5c687a,
        roughness: 0.9,
        emissive: 0x202833,
        emissiveIntensity: 0.45,
      });

      const abdomen = addBody(new THREE.Mesh(new THREE.SphereGeometry(1.05, 14, 12), mainMat));
      abdomen.scale.set(1.05, 0.88, 1.32);
      abdomen.position.set(0, 1.38, -0.95);

      const thorax = addBody(new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 10), mainMat));
      thorax.scale.set(0.95, 0.82, 1.05);
      thorax.position.set(0, 1.05, 0.48);

      // ~85 angled furry bristle cones across abdomen & thorax so ASCII creates dense shaggy texture!
      const furGeo = new THREE.ConeGeometry(0.09, 0.34, 4);
      for (let i = 0; i < 65; i++) {
        const theta = (i * 2.39996) % (Math.PI * 2);
        const yNorm = 0.08 + ((i / 65) * 0.88);
        const rRing = Math.sqrt(Math.max(0.05, 1 - (yNorm - 0.4) * (yNorm - 0.4)));
        const br = addBody(new THREE.Mesh(furGeo, i % 3 === 0 ? accentMat : furMat));
        const bx = Math.cos(theta) * rRing * 1.02;
        const by = 1.38 + (yNorm - 0.35) * 1.15;
        const bz = -0.95 + Math.sin(theta) * rRing * 1.28;
        br.position.set(bx, by, bz);
        br.lookAt(bx * 2.2, by + 1.2, bz - 0.95);
        br.rotateX(Math.PI / 2);
      }
      for (let i = 0; i < 20; i++) {
        const ang = (i / 20) * Math.PI * 2;
        const br = addBody(new THREE.Mesh(furGeo, furMat));
        br.position.set(Math.cos(ang) * 0.56, 1.15 + (i % 3) * 0.14, 0.48 + Math.sin(ang) * 0.56);
        br.rotation.z = -Math.cos(ang) * 0.8;
        br.rotation.x = Math.sin(ang) * 0.8;
      }

      // 6 Glowing Spider Eyes + Twin Curved Fangs
      for (let row = 0; row < 2; row++) {
        for (const ex of [-0.22, 0, 0.22]) {
          const eye = addBody(new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 6), accentMat));
          eye.position.set(ex, 1.16 - row * 0.1, 1.06 - Math.abs(ex) * 0.2);
        }
      }
      for (const side of [-0.18, 0.18]) {
        const fang = addBody(new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.38, 5), accentMat));
        fang.position.set(side, 0.82, 1.12);
        fang.rotation.x = Math.PI * 0.72;
      }

      // 8 Multi-Jointed Arching Furry Spider Legs (4 Left, 4 Right)
      const zOffsets = [0.75, 0.35, -0.08, -0.52];
      for (const side of [-1, 1]) {
        for (let l = 0; l < 4; l++) {
          const lp = new THREE.Group();
          lp.position.set(side * 0.52, 0.96, zOffsets[l]);
          lp.rotation.y = side * (0.45 - l * 0.28);

          // Upper femur arching UP and outward
          const femur = addBody(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.085, 1.35, 7), mainMat), lp);
          femur.position.set(side * 0.55, 0.38, 0);
          femur.rotation.z = -side * 0.92;

          // Lower tibia angling steeply DOWN to the earth + fur spikes along leg!
          const tibia = addBody(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.045, 1.65, 7), furMat), lp);
          tibia.position.set(side * 1.48, -0.18, 0);
          tibia.rotation.z = side * 0.42;

          const legTuft = addBody(new THREE.Mesh(furGeo, furMat), lp);
          legTuft.position.set(side * 1.05, 0.72, 0);
          legTuft.rotation.z = -side * 0.4;

          g.add(lp);
          limbPivots.push(lp);
        }
      }

      const spLight = new THREE.PointLight(0x9bc4ed, 16, 18, 1.5);
      spLight.position.set(0, 2.2, 0.5);
      g.add(spLight);
    } else if (cfg.archetype === 'dummy') {
      addBody(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 2.0, 8), mainMat)).position.y = 1.0;
      addBody(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.32, 0.85, 8), accentMat)).position.y = 1.32;
      addBody(new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.2, 0.2), mainMat)).position.y = 1.56;
      addBody(new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), mainMat)).position.y = 2.05;
      addBody(new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.28, 10), accentMat)).position.y = 2.28;
    } else if (cfg.archetype === 'wolf') {
      // Sculpted Quadruped Dire Wolf
      const body = addBody(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 1.38, 9), mainMat));
      body.rotation.x = Math.PI / 2;
      body.position.y = 0.82;

      const head = addBody(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.32, 0.56), mainMat));
      head.position.set(0, 1.04, 0.82);

      for (const ex of [-0.1, 0.1]) {
        const eye = addBody(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.06), accentMat));
        eye.position.set(ex, 1.1, 1.08);
        const ear = addBody(new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.22, 4), mainMat));
        ear.position.set(ex * 1.2, 1.28, 0.68);
      }

      const tail = addBody(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.72, 6), mainMat));
      tail.position.set(0, 0.88, -0.92);
      tail.rotation.x = 0.65;

      const legPos: [number, number][] = [
        [-0.22, 0.48],
        [0.22, 0.48],
        [-0.22, -0.52],
        [0.22, -0.52],
      ];
      for (const [lx, lz] of legPos) {
        const lp = new THREE.Group();
        lp.position.set(lx, 0.72, lz);
        const lMesh = addBody(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.72, 6), mainMat), lp);
        lMesh.position.y = -0.36;
        g.add(lp);
        limbPivots.push(lp);
      }
    } else {
      // Humanoid armored archetypes (Ashigaru, Ronin, Knight, Onmyoji, Oni Boss, Shogun Boss)
      for (const lx of [-0.18, 0.18]) {
        const lp = new THREE.Group();
        lp.position.set(lx, 0.96, 0);
        const leg = addBody(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.94, 7), mainMat), lp);
        leg.position.y = -0.47;
        g.add(lp);
        limbPivots.push(lp);
      }

      const chest = addBody(new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.86, 0.46), mainMat));
      chest.position.y = 1.42;

      const shoulders = addBody(new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.28, 0.48), accentMat));
      shoulders.position.y = 1.76;

      const head = addBody(new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), mainMat));
      head.position.y = 2.12;

      if (cfg.archetype === 'ashigaru') {
        const hat = addBody(new THREE.Mesh(new THREE.ConeGeometry(0.58, 0.26, 10), accentMat));
        hat.position.y = 2.34;
        // Long Yari Spear + Pennant
        const spear = addBody(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.8, 6), accentMat));
        spear.rotation.x = Math.PI * 0.44;
        spear.position.set(0.55, 1.45, 0.65);
      } else if (cfg.archetype === 'ronin') {
        const kasa = addBody(new THREE.Mesh(new THREE.ConeGeometry(0.76, 0.34, 14), mainMat));
        kasa.position.y = 2.36;
        const scarf = addBody(new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.95, 0.1), accentMat));
        scarf.position.set(0, 1.42, -0.34);
        scarf.rotation.x = 0.22;
        // Dual katanas
        for (const side of [-0.56, 0.56]) {
          const blade = addBody(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.11, 1.55), accentMat));
          blade.position.set(side, 1.24, 0.66);
        }
      } else if (cfg.archetype === 'onmyoji') {
        const robe = addBody(new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.5, 8), mainMat));
        robe.position.y = 0.78;
        const hat = addBody(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.56, 8), mainMat));
        hat.position.y = 2.48;
        // Orbiting spirit talisman orbs
        for (let o = 0; o < 3; o++) {
          const a = (o / 3) * Math.PI * 2;
          const orb = addBody(new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), accentMat));
          orb.position.set(Math.cos(a) * 0.95, 1.65, Math.sin(a) * 0.95);
        }
      } else if (cfg.archetype === 'knight') {
        const helm = addBody(new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.52, 8), mainMat));
        helm.position.y = 2.15;
        const shield = addBody(new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.15, 0.72), accentMat));
        shield.position.set(-0.66, 1.34, 0.25);
        const sword = addBody(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 1.72), mainMat));
        sword.position.set(0.62, 1.32, 0.78);
        const cloak = addBody(new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.35, 0.08), accentMat));
        cloak.position.set(0, 1.18, -0.32);
      } else if (cfg.archetype === 'bossOni') {
        // Towering Horned Oni Warlord wielding spiked iron Kanabo!
        for (const hs of [-0.25, 0.25]) {
          const horn = addBody(new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.78, 6), accentMat));
          horn.position.set(hs, 2.58, 0.12);
          horn.rotation.z = -hs * 1.4;
        }
        const kanabo = addBody(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.11, 2.4, 8), accentMat));
        kanabo.rotation.x = Math.PI * 0.42;
        kanabo.position.set(0.76, 1.38, 0.85);
        const light = new THREE.PointLight(0xff7438, 18, 16, 1.6);
        light.position.y = 2.4;
        g.add(light);
      } else if (cfg.archetype === 'bossShogun') {
        // Massive Fallen Shogun with Twin Blazing Odachi & Dual Back War Banners!
        for (const hs of [-0.3, 0.3]) {
          const horn = addBody(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.65, 0.08), accentMat));
          horn.position.set(hs, 2.55, 0.2);
          horn.rotation.z = -hs * 1.5;
        }
        for (const bs of [-0.4, 0.4]) {
          const banner = addBody(new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.6, 0.56), accentMat));
          banner.position.set(bs, 2.65, -0.42);
        }
        for (const sw of [-0.72, 0.72]) {
          const odachi = addBody(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 2.35), accentMat));
          odachi.position.set(sw, 1.35, 0.96);
        }
        const sLight = new THREE.PointLight(0xff5e36, 22, 18, 1.5);
        sLight.position.y = 2.6;
        g.add(sLight);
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
      yaw: 0,
      mesh: g,
      bodyMeshes,
      limbPivots,
      telegraphRing,
      alive: true,
      respawnTimer: 0,
      stunTimer: 0,
      hitFlashTimer: 0,
      attackCooldown: 0,
      windupTimer: 0,
      patrolPhase: Math.random() * Math.PI * 2,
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
        }
        continue;
      }

      if (e.hitFlashTimer > 0) {
        e.hitFlashTimer -= dt;
        const flashOn = e.hitFlashTimer > 0;
        for (const bm of e.bodyMeshes) {
          const mat = bm.material as THREE.MeshStandardMaterial;
          if (flashOn) {
            mat.emissiveIntensity = 1.4;
          } else {
            mat.emissiveIntensity = e.isBoss ? 0.72 : 0.4;
          }
        }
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

      const distToPlayer = e.pos.distanceTo(playerPos);
      const distToHome = e.pos.distanceTo(e.homePos);
      const aggroRange = e.isBoss ? 15.0 : e.archetype === 'wolf' ? 13.0 : 11.0;
      const attackRange = e.isBoss ? 4.8 : e.archetype === 'onmyoji' ? 7.0 : 3.2;

      if (e.windupTimer > 0) {
        e.windupTimer -= dt;
        e.telegraphRing.visible = true;
        const maxW = e.isBoss ? 0.95 : 0.65;
        const pulse = 1.0 - e.windupTimer / maxW;
        e.telegraphRing.scale.setScalar(0.5 + pulse * 0.6);

        if (e.windupTimer <= 0) {
          e.telegraphRing.visible = false;
          e.attackCooldown = e.isBoss ? 2.5 : 2.0;
          if (distToPlayer <= attackRange + 1.4) {
            hits.push({ enemy: e, damage: e.atk });
          }
        }
        continue;
      }

      let isMoving = false;
      if (distToPlayer < aggroRange && distToHome < 24.0) {
        const dir = playerPos.clone().sub(e.pos);
        dir.y = 0;
        e.yaw = Math.atan2(dir.x, dir.z);
        e.mesh.rotation.y = e.yaw;

        if (distToPlayer > attackRange * 0.85) {
          const speed = e.archetype === 'wolf' ? 5.8 : e.isBoss ? 3.8 : 4.3;
          dir.normalize().multiplyScalar(speed * dt);
          e.pos.add(dir);
          e.pos.y = getEntityGroundY(e.pos.x, e.pos.z);
          isMoving = true;
        } else if (e.attackCooldown <= 0) {
          e.windupTimer = e.isBoss ? 0.95 : 0.65;
        }
      } else {
        const targetX = e.homePos.x + Math.cos(time * 0.4 + e.patrolPhase) * 3.8;
        const targetZ = e.homePos.z + Math.sin(time * 0.4 + e.patrolPhase) * 3.8;
        const toPatrol = new THREE.Vector3(targetX - e.pos.x, 0, targetZ - e.pos.z);
        if (toPatrol.length() > 0.35) {
          e.yaw = Math.atan2(toPatrol.x, toPatrol.z);
          e.mesh.rotation.y = e.yaw;
          toPatrol.normalize().multiplyScalar(2.0 * dt);
          e.pos.add(toPatrol);
          e.pos.y = getEntityGroundY(e.pos.x, e.pos.z);
          isMoving = true;
        }
      }

      // Limb stride animation
      e.limbPivots.forEach((lp, idx) => {
        const phase = idx % 2 === 0 ? 0 : Math.PI;
        lp.rotation.x = isMoving ? Math.sin(time * 8.5 + phase) * 0.65 : 0;
      });
      e.mesh.position.set(
        e.pos.x,
        e.pos.y + (isMoving ? Math.abs(Math.sin(time * 8.5 + e.patrolPhase)) * 0.1 : 0),
        e.pos.z
      );
    }

    return hits;
  }
}
