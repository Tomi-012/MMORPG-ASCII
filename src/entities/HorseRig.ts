import * as THREE from 'three';
import { CLASS_PRESETS } from '../data/classes';
import { ITEMS_CATALOG } from '../data/items';
import { ClassId } from '../data/types';
import { getWorldTextures } from '../world/ProceduralTextures';

interface ArticulatedLeg {
  upper: THREE.Group;
  lower: THREE.Group;
}

/**
 * Sculpted High-Detail Companion Warhorse / Samurai Steed (Reference 1!).
 * Features luminous sculpted silver-white coat highlights, two-segment articulated knees,
 * segmented flowing mane & tail, and detailed swappable Samurai & Knight barding.
 */
export class HorseRig {
  public root: THREE.Group;
  public saddleAnchor: THREE.Group;
  private bodyGroup: THREE.Group;
  private neckGroup: THREE.Group;
  private tailSegments: THREE.Group[] = [];
  private legs: ArticulatedLeg[];
  private bardingAnchor: THREE.Group;
  private headBardingAnchor: THREE.Group;

  private coatMat: THREE.MeshStandardMaterial;
  private underbellyMat: THREE.MeshStandardMaterial;
  private maneMat: THREE.MeshStandardMaterial;
  private hoofMat: THREE.MeshStandardMaterial;

  constructor() {
    this.root = new THREE.Group();

    this.coatMat = new THREE.MeshStandardMaterial({
      color: 0xe6eff8,
      emissive: 0x28323e,
      emissiveIntensity: 0.42,
      roughness: 0.45,
      metalness: 0.1,
    });
    this.underbellyMat = new THREE.MeshStandardMaterial({
      color: 0xaab8c7,
      emissive: 0x181f28,
      emissiveIntensity: 0.3,
      roughness: 0.65,
    });
    this.maneMat = new THREE.MeshStandardMaterial({
      color: 0x2c3340,
      roughness: 0.85,
    });
    this.hoofMat = new THREE.MeshStandardMaterial({
      color: 0x1d222b,
      roughness: 0.65,
    });

    // Main muscular barrel body (~1.42m above ground)
    this.bodyGroup = new THREE.Group();
    this.bodyGroup.position.y = 1.42;
    this.root.add(this.bodyGroup);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.48, 1.88, 12), this.coatMat);
    torso.rotation.x = Math.PI / 2;
    torso.scale.set(0.95, 1.0, 1.08);
    this.bodyGroup.add(torso);

    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.52, 12, 10), this.coatMat);
    chest.scale.set(0.94, 0.96, 0.92);
    chest.position.set(0, 0.08, 0.88);
    this.bodyGroup.add(chest);

    const withers = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), this.coatMat);
    withers.position.set(0, 0.28, 0.56);
    this.bodyGroup.add(withers);

    const croup = new THREE.Mesh(new THREE.SphereGeometry(0.52, 12, 10), this.coatMat);
    croup.scale.set(0.96, 0.98, 0.94);
    croup.position.set(0, 0.1, -0.88);
    this.bodyGroup.add(croup);

    const belly = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 1.55, 10), this.underbellyMat);
    belly.rotation.x = Math.PI / 2;
    belly.position.set(0, -0.18, 0);
    this.bodyGroup.add(belly);

    // Sculpted Arched Neck, Flowing Mane & Tapered Equine Head
    this.neckGroup = new THREE.Group();
    this.neckGroup.position.set(0, 0.28, 0.92);
    this.bodyGroup.add(this.neckGroup);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, 1.12, 10), this.coatMat);
    neck.position.set(0, 0.48, 0.25);
    neck.rotation.x = 0.44;
    this.neckGroup.add(neck);

    for (let m = 0; m < 5; m++) {
      const tuft = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.28), this.maneMat);
      tuft.position.set(0, 0.2 + m * 0.21, -0.06 + m * 0.1);
      tuft.rotation.x = 0.42;
      this.neckGroup.add(tuft);
    }

    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.52), this.coatMat);
    skull.position.set(0, 0.98, 0.58);
    skull.rotation.x = 0.38;
    this.neckGroup.add(skull);

    const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.46), this.underbellyMat);
    muzzle.position.set(0, 0.84, 0.92);
    muzzle.rotation.x = 0.42;
    this.neckGroup.add(muzzle);

    for (const side of [-0.13, 0.13]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.26, 5), this.coatMat);
      ear.position.set(side, 1.28, 0.48);
      ear.rotation.z = -side * 0.45;
      this.neckGroup.add(ear);
    }

    this.headBardingAnchor = new THREE.Group();
    this.neckGroup.add(this.headBardingAnchor);

    // 3-Segment Flowing Tail
    let tailParent: THREE.Group = this.bodyGroup;
    for (let s = 0; s < 3; s++) {
      const tp = new THREE.Group();
      tp.position.set(0, s === 0 ? 0.2 : -0.34, s === 0 ? -1.25 : -0.05);
      const tMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11 - s * 0.02, 0.12 - s * 0.025, 0.38, 7),
        this.maneMat
      );
      tMesh.position.y = -0.18;
      tp.add(tMesh);
      tailParent.add(tp);
      this.tailSegments.push(tp);
      tailParent = tp;
    }

    // 4 Articulated Two-Segment Equine Legs (Upper + Knee Joint + Lower Cannon + Hoof!)
    const legCoords: [number, number][] = [
      [-0.29, 0.78],
      [0.29, 0.78],
      [-0.29, -0.82],
      [0.29, -0.82],
    ];
    this.legs = legCoords.map(([lx, lz]) => {
      const upper = new THREE.Group();
      upper.position.set(lx, -0.16, lz);
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.11, 0.62, 8), this.coatMat);
      thigh.position.y = -0.31;
      upper.add(thigh);

      const lower = new THREE.Group();
      lower.position.y = -0.62;
      const knee = new THREE.Mesh(new THREE.SphereGeometry(0.11, 7, 6), this.underbellyMat);
      lower.add(knee);
      const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.08, 0.56, 8), this.coatMat);
      cannon.position.y = -0.28;
      lower.add(cannon);
      const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.18, 8), this.hoofMat);
      hoof.position.y = -0.6;
      lower.add(hoof);

      upper.add(lower);
      this.bodyGroup.add(upper);
      return { upper, lower };
    });

    this.bardingAnchor = new THREE.Group();
    this.bodyGroup.add(this.bardingAnchor);

    this.saddleAnchor = new THREE.Group();
    this.saddleAnchor.position.set(0, 0.36, 0.04);
    this.bodyGroup.add(this.saddleAnchor);

    // Majestic proportions so horse fills ~24x30 ASCII cells (Reference 1!)
    this.root.scale.setScalar(1.28);
  }

  private clearGroup(g: THREE.Group): void {
    while (g.children.length > 0) g.remove(g.children[0]);
  }

  public applyAppearance(classId: ClassId, mountGearItemId: string | null): void {
    const preset = CLASS_PRESETS[classId];
    this.coatMat.color.setHex(preset.horseCoatColor);
    this.maneMat.color.setHex(preset.horseManeColor);

    this.clearGroup(this.bardingAnchor);
    this.clearGroup(this.headBardingAnchor);

    const item = mountGearItemId ? ITEMS_CATALOG[mountGearItemId] : null;
    if (!item?.visual) return;

    const v = item.visual;
    const tex = getWorldTextures().armorPlate;
    const isMetal =
      v.style === 'knightSteelBarding' ||
      v.style === 'samuraiGoldenBamen' ||
      v.style === 'valkyrieSilverBarding';
    const cP = new THREE.Color(v.primaryColor);
    const pMat = new THREE.MeshStandardMaterial({
      color: v.primaryColor,
      map: isMetal ? tex : null,
      roughness: 0.36,
      metalness: isMetal ? 0.72 : 0.25,
      emissive: v.emissiveColor ?? cP.clone().multiplyScalar(0.32).getHex(),
      emissiveIntensity: v.emissiveColor ? 0.75 : 0.42,
    });
    const aMat = new THREE.MeshStandardMaterial({
      color: v.accentColor,
      roughness: 0.32,
      metalness: 0.68,
      emissive: new THREE.Color(v.accentColor).multiplyScalar(0.28).getHex(),
      emissiveIntensity: 0.45,
    });

    // Sculpted War Saddle + Pommel + Cantle
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.18, 0.94), pMat);
    saddle.position.set(0, 0.44, 0);
    this.bardingAnchor.add(saddle);
    const pommel = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.28, 0.16), aMat);
    pommel.position.set(0, 0.58, 0.38);
    this.bardingAnchor.add(pommel);
    const cantle = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.32, 0.16), aMat);
    cantle.position.set(0, 0.6, -0.4);
    this.bardingAnchor.add(cantle);

    if (v.style === 'valkyrieSilkTack' || v.style === 'valkyrieSilverBarding') {
      // Elegant Valkyrie Aurelia Tack / Silverwing Pegasus Barding!
      const isBarding = v.style === 'valkyrieSilverBarding';
      const chestBand = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.28, 0.34), pMat);
      chestBand.position.set(0, 0.08, 1.14);
      this.bardingAnchor.add(chestBand);

      const frontJewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), aMat);
      frontJewel.position.set(0, 0.06, 1.32);
      this.bardingAnchor.add(frontJewel);

      for (const side of [-0.49, 0.49]) {
        const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.09, isBarding ? 0.62 : 0.52, 1.65), pMat);
        cloth.position.set(side, 0.02, -0.08);
        this.bardingAnchor.add(cloth);
        const goldBorder = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 1.68), aMat);
        goldBorder.position.set(side, isBarding ? -0.26 : -0.22, -0.08);
        this.bardingAnchor.add(goldBorder);

        if (isBarding) {
          // Sculpted Silverwing flank crests!
          const wingCrest = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.34, 0.85), aMat);
          wingCrest.position.set(side * 1.08, 0.24, -0.22);
          wingCrest.rotation.x = 0.28;
          this.bardingAnchor.add(wingCrest);
        }
      }

      // Winged Chamfron / Rose-Gold Bridle
      const headPlate = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, isBarding ? 0.38 : 0.16, 0.82),
        isBarding ? pMat : aMat
      );
      headPlate.position.set(0, 0.94, 0.66);
      headPlate.rotation.x = 0.38;
      this.headBardingAnchor.add(headPlate);

      for (const side of [-1, 1]) {
        const earWing = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.38, 0.16), aMat);
        earWing.position.set(side * 0.24, 1.24, 0.52);
        earWing.rotation.z = -side * 0.42;
        this.headBardingAnchor.add(earWing);
      }
    } else if (v.style === 'samuraiKura' || v.style === 'samuraiGoldenBamen') {
      // Iconic Crimson Harness, Aori Flaps & Silk Tassels (Reference 1!)
      const chestHarness = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.3, 0.38), pMat);
      chestHarness.position.set(0, 0.06, 1.12);
      this.bardingAnchor.add(chestHarness);

      for (const side of [-0.5, 0.5]) {
        const aori = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.64, 1.32), pMat);
        aori.position.set(side, 0.02, -0.04);
        this.bardingAnchor.add(aori);
        const trim = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.1, 1.35), aMat);
        trim.position.set(side, -0.26, -0.04);
        this.bardingAnchor.add(trim);
      }

      const crupper = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.16, 0.28), pMat);
      crupper.position.set(0, 0.14, -1.16);
      this.bardingAnchor.add(crupper);

      const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.45, 6), aMat);
      tassel.position.set(0, -0.22, 1.24);
      this.bardingAnchor.add(tassel);

      if (v.style === 'samuraiGoldenBamen') {
        // Armored Golden Dragon Bamen Mask + Neck Kubi-yoroi plates!
        const mask = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.9), aMat);
        mask.position.set(0, 0.96, 0.68);
        mask.rotation.x = 0.38;
        this.headBardingAnchor.add(mask);
        for (const hs of [-0.16, 0.16]) {
          const horn = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.46, 5), aMat);
          horn.position.set(hs, 1.36, 0.66);
          horn.rotation.z = -hs * 1.4;
          this.headBardingAnchor.add(horn);
        }
        const neckArmor = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.92, 0.56), pMat);
        neckArmor.position.set(0, 0.46, 0.26);
        neckArmor.rotation.x = 0.44;
        this.headBardingAnchor.add(neckArmor);
      } else {
        const bridle = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.14, 0.78), pMat);
        bridle.position.set(0, 0.92, 0.66);
        bridle.rotation.x = 0.38;
        this.headBardingAnchor.add(bridle);
      }
    } else {
      // Gothic Knight Caparison / Full Steel Barding + Spiked Chamfron!
      const isSteel = v.style === 'knightSteelBarding';
      for (const side of [-0.5, 0.5]) {
        const drape = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.82, 2.2), pMat);
        drape.position.set(side, -0.08, 0);
        this.bardingAnchor.add(drape);
      }
      const peytral = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.78, 0.22), pMat);
      peytral.position.set(0, -0.04, 1.22);
      this.bardingAnchor.add(peytral);

      const trimBand = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.12, 2.24), aMat);
      trimBand.position.set(0, -0.44, 0);
      this.bardingAnchor.add(trimBand);

      const chamfron = new THREE.Mesh(
        new THREE.BoxGeometry(0.44, isSteel ? 0.44 : 0.24, 0.88),
        isSteel ? pMat : aMat
      );
      chamfron.position.set(0, 0.96, 0.68);
      chamfron.rotation.x = 0.38;
      this.headBardingAnchor.add(chamfron);

      if (isSteel) {
        const crinet = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.88, 0.56), pMat);
        crinet.position.set(0, 0.48, 0.26);
        crinet.rotation.x = 0.44;
        this.headBardingAnchor.add(crinet);
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.38, 6), aMat);
        spike.rotation.x = Math.PI / 2;
        spike.position.set(0, 1.06, 1.15);
        this.headBardingAnchor.add(spike);
      }
    }
  }

  public update(dt: number, time: number, speed: number): void {
    const moving = speed > 0.35;
    if (moving) {
      const gallopRate = 7.8 + Math.min(6.5, speed * 0.52);
      const amp = Math.min(0.82, 0.34 + speed * 0.045);
      const phases = [0, 0.72, Math.PI, Math.PI + 0.72];

      for (let i = 0; i < 4; i++) {
        const s = Math.sin(time * gallopRate + phases[i]);
        this.legs[i].upper.rotation.x = s * amp;
        // Naturalistic knee flexion as leg lifts
        const kneeBend = i < 2 ? Math.max(0, -s) * 0.85 : Math.max(0, s) * 0.65;
        this.legs[i].lower.rotation.x = i < 2 ? kneeBend : -kneeBend;
      }

      this.bodyGroup.position.y = 1.42 + Math.sin(time * gallopRate * 2.0) * 0.08;
      this.bodyGroup.rotation.x = Math.sin(time * gallopRate) * 0.065;
      this.neckGroup.rotation.x = 0.14 + Math.sin(time * gallopRate - 0.6) * 0.11;
      this.tailSegments.forEach((t, idx) => {
        t.rotation.x = 0.34 + Math.sin(time * gallopRate - idx) * 0.15;
        t.rotation.z = Math.sin(time * 4.5 + idx) * 0.08;
      });
    } else {
      for (let i = 0; i < 4; i++) {
        this.legs[i].upper.rotation.x = THREE.MathUtils.lerp(
          this.legs[i].upper.rotation.x,
          0,
          Math.min(1, dt * 8)
        );
        this.legs[i].lower.rotation.x = THREE.MathUtils.lerp(
          this.legs[i].lower.rotation.x,
          0,
          Math.min(1, dt * 8)
        );
      }
      this.bodyGroup.position.y = 1.42 + Math.sin(time * 2.0) * 0.025;
      this.bodyGroup.rotation.x = THREE.MathUtils.lerp(this.bodyGroup.rotation.x, 0, Math.min(1, dt * 6));
      this.neckGroup.rotation.x = Math.sin(time * 0.9) * 0.16;
      this.tailSegments.forEach((t, idx) => {
        t.rotation.x = 0.06;
        t.rotation.z = Math.sin(time * 2.4 - idx * 0.8) * 0.22;
      });
    }
  }
}
