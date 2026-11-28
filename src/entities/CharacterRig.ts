import * as THREE from 'three';
import { ITEMS_CATALOG } from '../data/items';
import { ClassId, EquipmentLoadout, ItemVisualSpec } from '../data/types';
import { getWorldTextures } from '../world/ProceduralTextures';

export interface CharacterAnimState {
  moveSpeed: number;
  isMounted: boolean;
  attackTimer: number;
  attackDuration: number;
  attackStyle: 'slash' | 'spin' | 'cast' | 'charge';
  shieldActive: boolean;
  oathActive: boolean;
}

function createSculptedTorsoGeo(wScale: number, dScale: number, height: number): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.01, -0.5),
    new THREE.Vector2(0.195, -0.49),
    new THREE.Vector2(0.208, -0.28),
    new THREE.Vector2(0.242, -0.04),
    new THREE.Vector2(0.305, 0.22),
    new THREE.Vector2(0.292, 0.39),
    new THREE.Vector2(0.185, 0.48),
    new THREE.Vector2(0.01, 0.5),
  ];
  const geo = new THREE.LatheGeometry(pts, 18);
  geo.scale(wScale, height, dScale);
  geo.computeVertexNormals();
  return geo;
}

function createValkyrieTorsoGeo(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.01, 0.02),
    new THREE.Vector2(0.162, 0.03),
    new THREE.Vector2(0.132, 0.16), // narrow tapered midriff waist
    new THREE.Vector2(0.188, 0.33), // sculpted ribcage flare
    new THREE.Vector2(0.224, 0.48), // upper chest
    new THREE.Vector2(0.238, 0.62), // collarbone & bare shoulder base
    new THREE.Vector2(0.120, 0.70), // base of neck
    new THREE.Vector2(0.01, 0.72),
  ];
  const geo = new THREE.LatheGeometry(pts, 18);
  geo.scale(1.06, 1.0, 0.80);
  geo.computeVertexNormals();
  return geo;
}

function createLimbLathe(rTop: number, rMid: number, rBot: number, len: number): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.01, -len),
    new THREE.Vector2(rBot, -len * 0.96),
    new THREE.Vector2(rMid, -len * 0.48),
    new THREE.Vector2(rTop, -len * 0.10),
    new THREE.Vector2(rTop * 0.72, 0),
  ];
  const geo = new THREE.LatheGeometry(pts, 12);
  geo.computeVertexNormals();
  return geo;
}

function createSculptedFootGeo(len: number, width: number, height: number): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.01, -0.5),
    new THREE.Vector2(0.42, -0.45),
    new THREE.Vector2(0.46, -0.10),
    new THREE.Vector2(0.38, 0.28),
    new THREE.Vector2(0.18, 0.48),
    new THREE.Vector2(0.01, 0.5),
  ];
  const geo = new THREE.LatheGeometry(pts, 12);
  geo.rotateX(Math.PI / 2);
  geo.scale(width, height, len);
  geo.computeVertexNormals();
  return geo;
}

function createWovenKasaGeo(radius: number, height: number): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.005, height),
    new THREE.Vector2(radius * 0.16, height * 0.86),
    new THREE.Vector2(radius * 0.45, height * 0.54),
    new THREE.Vector2(radius * 0.78, height * 0.22),
    new THREE.Vector2(radius, 0.0),
    new THREE.Vector2(radius * 0.96, -0.02),
    new THREE.Vector2(0.20, height * 0.35),
  ];
  const geo = new THREE.LatheGeometry(pts, 20);
  geo.computeVertexNormals();
  return geo;
}

function createCurvedBladeGeo(len: number, width: number, curveOffset: number): THREE.BufferGeometry {
  const segs = 7;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    pts.push(new THREE.Vector3(0, t * t * curveOffset, t * len));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const geo = new THREE.TubeGeometry(curve, 8, width, 4, false);
  geo.scale(0.36, 1.0, 1.0);
  return geo;
}

function createCurvedShieldGeo(height: number, width: number): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(width * 1.15, width * 0.88, height, 10, 1, false, -0.58, 1.16);
  geo.rotateY(Math.PI / 2);
  return geo;
}

/**
 * Smooth Organic Anatomically Articulated 3D Character Rig (Samurai, Kesatria, Valkyrie):
 * - Smooth LatheGeometry anatomy (curved torso, deltoids, forearms, sculpted thighs,
 *   gastrocnemius calves, ankles, arched boots/feet, hands, faces & dynamic hairstyles).
 * - Zero rigid Lego boxes; fluid biomechanical gait with counter-rotating torso,
 *   3-phase knee flexion, ankle push-off, natural asymmetrical breathing idle, and spring riding.
 * - Cached GPU materials & clean geometry disposal so class switches are instantaneous.
 */
export class CharacterRig {
  public root: THREE.Group;
  private activeClassId: ClassId = 'samurai';

  private pelvis: THREE.Group;
  private torso: THREE.Group;
  private headPivot: THREE.Group;
  private leftShoulder: THREE.Group;
  private rightShoulder: THREE.Group;
  private leftElbow: THREE.Group;
  private rightElbow: THREE.Group;
  private leftHip: THREE.Group;
  private rightHip: THREE.Group;
  private leftKnee: THREE.Group;
  private rightKnee: THREE.Group;
  private leftAnkle: THREE.Group;
  private rightAnkle: THREE.Group;

  private baseGroups: {
    pelvis: THREE.Group;
    torso: THREE.Group;
    head: THREE.Group;
    leftUpperArm: THREE.Group;
    leftForeArm: THREE.Group;
    rightUpperArm: THREE.Group;
    rightForeArm: THREE.Group;
    leftThigh: THREE.Group;
    leftShin: THREE.Group;
    leftFoot: THREE.Group;
    rightThigh: THREE.Group;
    rightShin: THREE.Group;
    rightFoot: THREE.Group;
  };

  private slotAnchors: {
    head: THREE.Group;
    chest: THREE.Group;
    leftShoulder: THREE.Group;
    rightShoulder: THREE.Group;
    leftForeArm: THREE.Group;
    rightForeArm: THREE.Group;
    leftThigh: THREE.Group;
    leftShin: THREE.Group;
    leftFoot: THREE.Group;
    rightThigh: THREE.Group;
    rightShin: THREE.Group;
    rightFoot: THREE.Group;
    back: THREE.Group;
    pelvisGear: THREE.Group;
    mainHand: THREE.Group;
    offHand: THREE.Group;
    hipScabbard: THREE.Group;
  };

  private auraRing: THREE.Mesh;
  private capeSegments: THREE.Group[] = [];
  private ribbonPairs: THREE.Group[][] = [];
  private hairSegments: THREE.Group[] = [];
  private bannerPivot: THREE.Group | null = null;

  private matCache = new Map<string, THREE.MeshStandardMaterial>();
  private smoothSpeed = 0;
  private gaitPhase = 0;

  constructor() {
    this.root = new THREE.Group();

    this.pelvis = new THREE.Group();
    this.pelvis.position.y = 1.07;
    this.root.add(this.pelvis);

    this.torso = new THREE.Group();
    this.torso.position.y = 0.14;
    this.pelvis.add(this.torso);

    this.headPivot = new THREE.Group();
    this.headPivot.position.y = 0.84;
    this.torso.add(this.headPivot);

    // 2-Segment Arms
    this.leftShoulder = new THREE.Group();
    this.leftShoulder.position.set(-0.37, 0.65, 0);
    this.torso.add(this.leftShoulder);
    this.leftElbow = new THREE.Group();
    this.leftElbow.position.set(0, -0.34, 0);
    this.leftShoulder.add(this.leftElbow);

    this.rightShoulder = new THREE.Group();
    this.rightShoulder.position.set(0.37, 0.65, 0);
    this.torso.add(this.rightShoulder);
    this.rightElbow = new THREE.Group();
    this.rightElbow.position.set(0, -0.34, 0);
    this.rightShoulder.add(this.rightElbow);

    // 3-Segment Legs (Hip -> Knee -> Ankle -> Foot)
    this.leftHip = new THREE.Group();
    this.leftHip.position.set(-0.165, -0.06, 0);
    this.pelvis.add(this.leftHip);
    this.leftKnee = new THREE.Group();
    this.leftKnee.position.set(0, -0.48, 0);
    this.leftHip.add(this.leftKnee);
    this.leftAnkle = new THREE.Group();
    this.leftAnkle.position.set(0, -0.46, 0);
    this.leftKnee.add(this.leftAnkle);

    this.rightHip = new THREE.Group();
    this.rightHip.position.set(0.165, -0.06, 0);
    this.pelvis.add(this.rightHip);
    this.rightKnee = new THREE.Group();
    this.rightKnee.position.set(0, -0.48, 0);
    this.rightHip.add(this.rightKnee);
    this.rightAnkle = new THREE.Group();
    this.rightAnkle.position.set(0, -0.46, 0);
    this.rightKnee.add(this.rightAnkle);

    this.baseGroups = {
      pelvis: new THREE.Group(),
      torso: new THREE.Group(),
      head: new THREE.Group(),
      leftUpperArm: new THREE.Group(),
      leftForeArm: new THREE.Group(),
      rightUpperArm: new THREE.Group(),
      rightForeArm: new THREE.Group(),
      leftThigh: new THREE.Group(),
      leftShin: new THREE.Group(),
      leftFoot: new THREE.Group(),
      rightThigh: new THREE.Group(),
      rightShin: new THREE.Group(),
      rightFoot: new THREE.Group(),
    };
    this.pelvis.add(this.baseGroups.pelvis);
    this.torso.add(this.baseGroups.torso);
    this.headPivot.add(this.baseGroups.head);
    this.leftShoulder.add(this.baseGroups.leftUpperArm);
    this.leftElbow.add(this.baseGroups.leftForeArm);
    this.rightShoulder.add(this.baseGroups.rightUpperArm);
    this.rightElbow.add(this.baseGroups.rightForeArm);
    this.leftHip.add(this.baseGroups.leftThigh);
    this.leftKnee.add(this.baseGroups.leftShin);
    this.leftAnkle.add(this.baseGroups.leftFoot);
    this.rightHip.add(this.baseGroups.rightThigh);
    this.rightKnee.add(this.baseGroups.rightShin);
    this.rightAnkle.add(this.baseGroups.rightFoot);

    this.slotAnchors = {
      head: new THREE.Group(),
      chest: new THREE.Group(),
      leftShoulder: new THREE.Group(),
      rightShoulder: new THREE.Group(),
      leftForeArm: new THREE.Group(),
      rightForeArm: new THREE.Group(),
      leftThigh: new THREE.Group(),
      leftShin: new THREE.Group(),
      leftFoot: new THREE.Group(),
      rightThigh: new THREE.Group(),
      rightShin: new THREE.Group(),
      rightFoot: new THREE.Group(),
      back: new THREE.Group(),
      pelvisGear: new THREE.Group(),
      mainHand: new THREE.Group(),
      offHand: new THREE.Group(),
      hipScabbard: new THREE.Group(),
    };

    this.headPivot.add(this.slotAnchors.head);
    this.torso.add(this.slotAnchors.chest);
    this.torso.add(this.slotAnchors.back);
    this.pelvis.add(this.slotAnchors.pelvisGear);
    this.pelvis.add(this.slotAnchors.hipScabbard);
    this.leftShoulder.add(this.slotAnchors.leftShoulder);
    this.rightShoulder.add(this.slotAnchors.rightShoulder);
    this.leftElbow.add(this.slotAnchors.leftForeArm);
    this.rightElbow.add(this.slotAnchors.rightForeArm);
    this.leftHip.add(this.slotAnchors.leftThigh);
    this.leftKnee.add(this.slotAnchors.leftShin);
    this.leftAnkle.add(this.slotAnchors.leftFoot);
    this.rightHip.add(this.slotAnchors.rightThigh);
    this.rightKnee.add(this.slotAnchors.rightShin);
    this.rightAnkle.add(this.slotAnchors.rightFoot);

    this.slotAnchors.mainHand.position.set(0, -0.33, 0.08);
    this.rightElbow.add(this.slotAnchors.mainHand);

    this.slotAnchors.offHand.position.set(-0.07, -0.22, 0.08);
    this.leftElbow.add(this.slotAnchors.offHand);

    this.auraRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.3, 0.09, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0x7cb8e8, transparent: true, opacity: 0.85 })
    );
    this.auraRing.rotation.x = Math.PI / 2;
    this.auraRing.position.y = 0.24;
    this.auraRing.visible = false;
    this.root.add(this.auraRing);

    this.buildBaseBody('samurai');
    this.root.scale.setScalar(1.42);
  }

  private clearGroup(g: THREE.Group): void {
    for (let i = g.children.length - 1; i >= 0; i--) {
      const child = g.children[i];
      child.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.geometry) {
          obj.geometry.dispose();
        }
      });
      g.remove(child);
    }
  }

  public setCharacterClass(classId: ClassId): void {
    if (this.activeClassId === classId) return;
    this.buildBaseBody(classId);
  }

  private getCachedMaterial(key: string, builder: () => THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
    let m = this.matCache.get(key);
    if (!m) {
      m = builder();
      this.matCache.set(key, m);
    }
    return m;
  }

  private buildDetailedHead(
    skinMat: THREE.Material,
    hairMat: THREE.Material,
    eyeColorHex: number,
    style: ClassId
  ): void {
    const isFem = style === 'valkyrie';
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(isFem ? 0.185 : 0.2, 14, 12), skinMat);
    cranium.scale.set(isFem ? 0.9 : 0.96, 1.04, 0.96);
    cranium.position.y = 0.23;
    this.baseGroups.head.add(cranium);

    const jaw = new THREE.Mesh(
      new THREE.CylinderGeometry(isFem ? 0.14 : 0.165, isFem ? 0.085 : 0.12, 0.16, 12),
      skinMat
    );
    jaw.position.set(0, 0.11, 0.025);
    this.baseGroups.head.add(jaw);

    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.030, 0.085, 5), skinMat);
    nose.rotation.x = Math.PI * 0.42;
    nose.position.set(0, 0.18, 0.19);
    this.baseGroups.head.add(nose);

    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), skinMat);
      ear.scale.set(0.45, 1.2, 0.8);
      ear.position.set(side * (isFem ? 0.165 : 0.185), 0.19, 0.0);
      this.baseGroups.head.add(ear);
    }

    const eyeMat = this.getCachedMaterial(`eye_${eyeColorHex}`, () =>
      new THREE.MeshStandardMaterial({
        color: eyeColorHex,
        emissive: eyeColorHex,
        emissiveIntensity: 0.75,
        roughness: 0.2,
      })
    );
    const browMat = this.getCachedMaterial(`brow_${isFem}`, () =>
      new THREE.MeshStandardMaterial({ color: isFem ? 0xc8d2e2 : 0x1e222b, roughness: 0.8 })
    );
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 6), eyeMat);
      eye.scale.set(1.25, 0.7, 0.7);
      eye.position.set(side * 0.068, 0.21, 0.172);
      this.baseGroups.head.add(eye);

      const brow = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.065, 5), browMat);
      brow.rotation.z = Math.PI / 2 + (isFem ? side * 0.08 : -side * 0.12);
      brow.position.set(side * 0.068, 0.245, 0.175);
      this.baseGroups.head.add(brow);
    }

    if (style === 'valkyrie') {
      const hairCrown = new THREE.Mesh(new THREE.SphereGeometry(0.205, 14, 12), hairMat);
      hairCrown.scale.set(1.03, 0.88, 1.05);
      hairCrown.position.set(0, 0.28, -0.02);
      this.baseGroups.head.add(hairCrown);

      for (const side of [-1, 1]) {
        const bang = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.022, 0.42, 8), hairMat);
        bang.position.set(side * 0.165, 0.09, 0.09);
        bang.rotation.z = side * 0.18;
        this.baseGroups.head.add(bang);

        const braid = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.024, 0.56, 7), hairMat);
        braid.position.set(side * 0.18, -0.08, 0.08);
        braid.rotation.z = side * 0.1;
        this.baseGroups.head.add(braid);
      }

      let hairParent: THREE.Group = this.baseGroups.head;
      for (let h = 0; h < 4; h++) {
        const hp = new THREE.Group();
        hp.position.set(0, h === 0 ? 0.22 : -0.3, h === 0 ? -0.19 : -0.02);
        const w = 0.36 - h * 0.045;
        const strand = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.5, w * 0.42, 0.34, 10), hairMat);
        strand.scale.set(1.12, 1.0, 0.36);
        strand.position.y = -0.16;
        hp.add(strand);
        hairParent.add(hp);
        this.hairSegments.push(hp);
        hairParent = hp;
      }
    } else if (style === 'samurai') {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.215, 12, 10), hairMat);
      cap.scale.set(1.0, 0.72, 1.04);
      cap.position.set(0, 0.31, -0.02);
      this.baseGroups.head.add(cap);

      const knotBase = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.16, 8), hairMat);
      knotBase.position.set(0, 0.48, -0.06);
      knotBase.rotation.x = -0.35;
      this.baseGroups.head.add(knotBase);

      const knotTail = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.032, 0.26, 8), hairMat);
      knotTail.position.set(0, 0.44, -0.16);
      knotTail.rotation.x = 0.55;
      this.baseGroups.head.add(knotTail);

      for (const side of [-0.18, 0.18]) {
        const lock = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.016, 0.28, 6), hairMat);
        lock.position.set(side, 0.14, 0.04);
        this.baseGroups.head.add(lock);
      }
    } else {
      const hair = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), hairMat);
      hair.scale.set(1.02, 0.78, 1.06);
      hair.position.set(0, 0.31, -0.03);
      this.baseGroups.head.add(hair);

      const backHair = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.26, 10), hairMat);
      backHair.scale.set(1.05, 1.0, 0.62);
      backHair.position.set(0, 0.16, -0.16);
      this.baseGroups.head.add(backHair);

      const beard = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.075, 0.11, 8), hairMat);
      beard.scale.set(1.1, 1.0, 0.65);
      beard.position.set(0, 0.07, 0.11);
      this.baseGroups.head.add(beard);
    }
  }

  private buildDetailedHand(skinMat: THREE.Material, scale: number, side: number): THREE.Group {
    const hand = new THREE.Group();
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.062 * scale, 8, 8), skinMat);
    palm.scale.set(0.85, 1.15, 0.55);
    palm.position.y = -0.05 * scale;
    hand.add(palm);
    const fingers = new THREE.Mesh(new THREE.CylinderGeometry(0.046 * scale, 0.036 * scale, 0.095 * scale, 7), skinMat);
    fingers.scale.set(1.0, 1.0, 0.55);
    fingers.position.set(0, -0.105 * scale, 0.02 * scale);
    fingers.rotation.x = 0.42;
    hand.add(fingers);
    const thumb = new THREE.Mesh(new THREE.CylinderGeometry(0.02 * scale, 0.016 * scale, 0.07 * scale, 6), skinMat);
    thumb.position.set(-side * 0.052 * scale, -0.055 * scale, 0.028 * scale);
    thumb.rotation.z = side * 0.48;
    hand.add(thumb);
    return hand;
  }

  private buildBaseBody(classId: ClassId): void {
    this.activeClassId = classId;
    Object.values(this.baseGroups).forEach((g) => this.clearGroup(g));
    this.hairSegments = [];

    if (classId === 'valkyrie') {
      const skinMat = this.getCachedMaterial('base_valk_skin', () =>
        new THREE.MeshStandardMaterial({ color: 0xf7d8c1, emissive: 0x3b251b, emissiveIntensity: 0.24, roughness: 0.48 })
      );
      const silkUnderMat = this.getCachedMaterial('base_valk_silk', () =>
        new THREE.MeshStandardMaterial({ color: 0x384359, emissive: 0x101622, emissiveIntensity: 0.18, roughness: 0.62 })
      );
      const hairMat = this.getCachedMaterial('base_valk_hair', () =>
        new THREE.MeshStandardMaterial({ color: 0xe6edf8, emissive: 0x2c3648, emissiveIntensity: 0.24, roughness: 0.44 })
      );

      this.leftShoulder.position.set(-0.31, 0.64, 0);
      this.rightShoulder.position.set(0.31, 0.64, 0);
      this.leftHip.position.set(-0.16, -0.06, 0);
      this.rightHip.position.set(0.16, -0.06, 0);

      const pelvisCore = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.27, 0.27, 14), silkUnderMat);
      pelvisCore.scale.set(1.08, 1.0, 0.88);
      pelvisCore.position.y = 0.02;
      this.baseGroups.pelvis.add(pelvisCore);
      for (const hs of [-0.15, 0.15]) {
        const hipCurve = new THREE.Mesh(new THREE.SphereGeometry(0.185, 12, 10), silkUnderMat);
        hipCurve.scale.set(1.02, 1.08, 1.06);
        hipCurve.position.set(hs, -0.05, -0.03);
        this.baseGroups.pelvis.add(hipCurve);
      }

      // Smooth continuous hourglass Valkyrie torso
      const torsoValk = new THREE.Mesh(createValkyrieTorsoGeo(), skinMat);
      this.baseGroups.torso.add(torsoValk);

      const underBand = new THREE.Mesh(new THREE.CylinderGeometry(0.228, 0.20, 0.16, 14), silkUnderMat);
      underBand.scale.set(1.08, 1.0, 0.86);
      underBand.position.y = 0.47;
      this.baseGroups.torso.add(underBand);

      for (const bs of [-0.116, 0.116]) {
        const bust = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 12), silkUnderMat);
        bust.scale.set(0.96, 0.94, 1.10);
        bust.position.set(bs, 0.48, 0.135);
        this.baseGroups.torso.add(bust);
      }

      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.098, 0.17, 10), skinMat);
      neck.position.y = 0.77;
      this.baseGroups.torso.add(neck);

      this.buildDetailedHead(skinMat, hairMat, 0x8be8ff, 'valkyrie');

      const buildFemArm = (upperG: THREE.Group, foreG: THREE.Group, side: number) => {
        upperG.add(new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), skinMat));
        upperG.add(new THREE.Mesh(createLimbLathe(0.086, 0.078, 0.066, 0.34), skinMat));

        foreG.add(new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 8), skinMat));
        foreG.add(new THREE.Mesh(createLimbLathe(0.068, 0.066, 0.048, 0.32), skinMat));

        const hand = this.buildDetailedHand(skinMat, 0.85, side);
        hand.position.y = -0.32;
        foreG.add(hand);
      };
      buildFemArm(this.baseGroups.leftUpperArm, this.baseGroups.leftForeArm, -1);
      buildFemArm(this.baseGroups.rightUpperArm, this.baseGroups.rightForeArm, 1);

      const buildFemLeg = (thighG: THREE.Group, shinG: THREE.Group, footG: THREE.Group) => {
        const thighTop = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), skinMat);
        thighTop.scale.set(1.0, 1.15, 1.05);
        thighTop.position.y = -0.06;
        thighG.add(thighTop);
        thighG.add(new THREE.Mesh(createLimbLathe(0.145, 0.128, 0.092, 0.48), skinMat));

        shinG.add(new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), skinMat));
        shinG.add(new THREE.Mesh(createLimbLathe(0.094, 0.105, 0.062, 0.46), skinMat));

        const bootFoot = new THREE.Mesh(createSculptedFootGeo(0.28, 0.14, 0.10), silkUnderMat);
        bootFoot.position.set(0, -0.02, 0.06);
        footG.add(bootFoot);
      };
      buildFemLeg(this.baseGroups.leftThigh, this.baseGroups.leftShin, this.baseGroups.leftFoot);
      buildFemLeg(this.baseGroups.rightThigh, this.baseGroups.rightShin, this.baseGroups.rightFoot);
      return;
    }

    const isKnight = classId === 'knight';
    const skinMat = this.getCachedMaterial(`base_${classId}_skin`, () =>
      new THREE.MeshStandardMaterial({
        color: isKnight ? 0xe4cbb5 : 0xe0c4ab,
        emissive: 0x241911,
        emissiveIntensity: 0.22,
        roughness: 0.58,
      })
    );
    const underTunicMat = this.getCachedMaterial(`base_${classId}_tunic`, () =>
      new THREE.MeshStandardMaterial({
        color: isKnight ? 0x56647a : 0x3b485e,
        emissive: 0x101622,
        emissiveIntensity: 0.20,
        roughness: 0.74,
      })
    );
    const accentWrapMat = this.getCachedMaterial(`base_${classId}_wrap`, () =>
      new THREE.MeshStandardMaterial({
        color: isKnight ? 0x7d4c32 : 0xa63838,
        emissive: 0x1f0e0e,
        emissiveIntensity: 0.18,
        roughness: 0.70,
      })
    );
    const trouserMat = this.getCachedMaterial(`base_${classId}_trouser`, () =>
      new THREE.MeshStandardMaterial({ color: isKnight ? 0x3c4759 : 0x2a3547, roughness: 0.82 })
    );
    const hairMat = this.getCachedMaterial(`base_${classId}_hair`, () =>
      new THREE.MeshStandardMaterial({
        color: isKnight ? 0x544438 : 0x222834,
        emissive: 0x0c0e14,
        emissiveIntensity: 0.16,
        roughness: 0.80,
      })
    );

    const broadness = isKnight ? 1.12 : 0.98;
    this.leftShoulder.position.set(-0.40 * broadness, 0.65, 0);
    this.rightShoulder.position.set(0.40 * broadness, 0.65, 0);
    this.leftHip.position.set(-0.175 * broadness, -0.06, 0);
    this.rightHip.position.set(0.175 * broadness, -0.06, 0);

    const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * broadness, 0.26 * broadness, 0.26, 12), trouserMat);
    this.baseGroups.pelvis.add(hips);
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.265 * broadness, 0.265 * broadness, 0.11, 12), accentWrapMat);
    belt.position.y = 0.09;
    this.baseGroups.pelvis.add(belt);

    const torsoCore = new THREE.Mesh(createSculptedTorsoGeo(broadness, 0.84, 0.72), underTunicMat);
    torsoCore.position.y = 0.36;
    this.baseGroups.torso.add(torsoCore);

    for (const ps of [-0.135 * broadness, 0.135 * broadness]) {
      const pec = new THREE.Mesh(new THREE.SphereGeometry(0.135 * broadness, 10, 8), underTunicMat);
      pec.scale.set(1.12, 0.82, 0.56);
      pec.position.set(ps, 0.53, 0.17);
      this.baseGroups.torso.add(pec);
    }

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.135, 0.17, 10), skinMat);
    neck.position.y = 0.78;
    this.baseGroups.torso.add(neck);

    this.buildDetailedHead(skinMat, hairMat, isKnight ? 0xf2c978 : 0xe8f4ff, classId);

    const buildMaleArm = (upperG: THREE.Group, foreG: THREE.Group, side: number) => {
      upperG.add(new THREE.Mesh(new THREE.SphereGeometry(0.128 * broadness, 10, 8), underTunicMat));
      upperG.add(new THREE.Mesh(createLimbLathe(0.115 * broadness, 0.102 * broadness, 0.088 * broadness, 0.34), underTunicMat));

      foreG.add(new THREE.Mesh(new THREE.SphereGeometry(0.086 * broadness, 8, 8), underTunicMat));
      foreG.add(new THREE.Mesh(createLimbLathe(0.088 * broadness, 0.085 * broadness, 0.068 * broadness, 0.32), skinMat));

      const hand = this.buildDetailedHand(skinMat, 1.02 * broadness, side);
      hand.position.y = -0.32;
      foreG.add(hand);
    };
    buildMaleArm(this.baseGroups.leftUpperArm, this.baseGroups.leftForeArm, -1);
    buildMaleArm(this.baseGroups.rightUpperArm, this.baseGroups.rightForeArm, 1);

    const buildMaleLeg = (thighG: THREE.Group, shinG: THREE.Group, footG: THREE.Group) => {
      thighG.add(new THREE.Mesh(new THREE.SphereGeometry(0.148 * broadness, 10, 8), trouserMat));
      thighG.add(new THREE.Mesh(createLimbLathe(0.148 * broadness, 0.135 * broadness, 0.11 * broadness, 0.48), trouserMat));

      shinG.add(new THREE.Mesh(new THREE.SphereGeometry(0.108 * broadness, 8, 8), trouserMat));
      shinG.add(new THREE.Mesh(createLimbLathe(0.11 * broadness, 0.12 * broadness, 0.082 * broadness, 0.46), trouserMat));

      const boot = new THREE.Mesh(createSculptedFootGeo(0.32, 0.18 * broadness, 0.13), hairMat);
      boot.position.set(0, -0.02, 0.07);
      footG.add(boot);
    };
    buildMaleLeg(this.baseGroups.leftThigh, this.baseGroups.leftShin, this.baseGroups.leftFoot);
    buildMaleLeg(this.baseGroups.rightThigh, this.baseGroups.rightShin, this.baseGroups.rightFoot);
  }

  private makeMat(spec: ItemVisualSpec, useAccent = false, metalness = 0.55): THREE.MeshStandardMaterial {
    const baseHex = useAccent ? spec.accentColor : spec.primaryColor;
    const key = `eq_${baseHex}_${spec.emissiveColor ?? 'n'}_${metalness.toFixed(2)}`;
    return this.getCachedMaterial(key, () => {
      const tex = getWorldTextures().armorPlate;
      const c = new THREE.Color(baseHex);
      const emissiveHex = spec.emissiveColor ?? c.clone().multiplyScalar(0.22).getHex();
      return new THREE.MeshStandardMaterial({
        color: baseHex,
        map: metalness > 0.35 ? tex : null,
        roughness: 0.32,
        metalness,
        emissive: emissiveHex,
        emissiveIntensity: spec.emissiveColor ? 0.52 : 0.24,
        side: THREE.DoubleSide,
      });
    });
  }

  public applyEquipment(loadout: EquipmentLoadout): void {
    Object.values(this.slotAnchors).forEach((g) => this.clearGroup(g));
    this.capeSegments = [];
    this.ribbonPairs = [];
    this.bannerPivot = null;

    // 1. HEAD
    const headItem = loadout.head ? ITEMS_CATALOG[loadout.head] : null;
    if (headItem?.visual) {
      const v = headItem.visual;
      const pMat = this.makeMat(v, false, 0.68);
      const aMat = this.makeMat(v, true, 0.8);

      if (v.style === 'valkyrieTiara' || v.style === 'wingedHelm') {
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.032, 8, 18), pMat);
        band.rotation.x = Math.PI / 2;
        band.position.y = 0.31;
        this.slotAnchors.head.add(band);
        const browGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), aMat);
        browGem.position.set(0, 0.34, 0.23);
        this.slotAnchors.head.add(browGem);
        const wingLayers = v.style === 'wingedHelm' ? 3 : 2;
        for (const side of [-1, 1]) {
          for (let w = 0; w < wingLayers; w++) {
            const feather = new THREE.Mesh(
              new THREE.ConeGeometry(0.06 - w * 0.008, 0.36 - w * 0.05, 5),
              w === 0 ? pMat : aMat
            );
            feather.scale.set(0.45, 1.0, 1.35);
            feather.position.set(side * (0.26 + w * 0.06), 0.44 + w * 0.09, -0.02 - w * 0.06);
            feather.rotation.z = -side * (0.55 + w * 0.2);
            feather.rotation.x = -0.35;
            this.slotAnchors.head.add(feather);
          }
        }
        if (v.style === 'wingedHelm') {
          for (const side of [-0.19, 0.19]) {
            const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.24, 6), pMat);
            guard.position.set(side, 0.2, 0.08);
            this.slotAnchors.head.add(guard);
          }
        }
      } else if (v.style === 'kasa') {
        const kasaGroup = new THREE.Group();
        kasaGroup.position.set(0, 0.31, -0.02);
        kasaGroup.rotation.x = -0.08;
        kasaGroup.add(new THREE.Mesh(createWovenKasaGeo(0.56, 0.24), pMat));
        const topCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.08, 12), aMat);
        topCrown.position.y = 0.24;
        kasaGroup.add(topCrown);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.028, 6, 22), aMat);
        rim.rotation.x = Math.PI / 2;
        rim.position.y = -0.01;
        kasaGroup.add(rim);
        this.slotAnchors.head.add(kasaGroup);
      } else if (v.style === 'kabuto') {
        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 12), pMat);
        dome.position.y = 0.35;
        this.slotAnchors.head.add(dome);
        for (let t = 0; t < 3; t++) {
          const shikoro = new THREE.Mesh(
            new THREE.CylinderGeometry(0.28 + t * 0.05, 0.34 + t * 0.05, 0.1, 14, 1, true),
            t % 2 === 0 ? pMat : aMat
          );
          shikoro.position.set(0, 0.23 - t * 0.08, -0.05);
          this.slotAnchors.head.add(shikoro);
        }
        const menpo = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.16, 10, 1, false, -1.1, 2.2), pMat);
        menpo.position.set(0, 0.13, 0.10);
        this.slotAnchors.head.add(menpo);
        for (const side of [-1, 1]) {
          const hornCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(0, 0.44, 0.26),
            new THREE.Vector3(side * 0.22, 0.56, 0.25),
            new THREE.Vector3(side * 0.34, 0.80, 0.22),
          ]);
          this.slotAnchors.head.add(new THREE.Mesh(new THREE.TubeGeometry(hornCurve, 6, 0.036, 6, false), aMat));
        }
        const sunDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 12), aMat);
        sunDisc.rotation.x = Math.PI / 2;
        sunDisc.position.set(0, 0.49, 0.29);
        this.slotAnchors.head.add(sunDisc);
      } else if (v.style === 'hachimaki') {
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.11, 14), pMat);
        band.position.y = 0.31;
        this.slotAnchors.head.add(band);
        const knot = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), aMat);
        knot.position.set(0, 0.3, -0.24);
        this.slotAnchors.head.add(knot);
        for (const side of [-0.07, 0.07]) {
          const tailCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(side, 0.28, -0.24),
            new THREE.Vector3(side * 1.4, 0.14, -0.34),
            new THREE.Vector3(side * 1.8, -0.06, -0.40),
          ]);
          this.slotAnchors.head.add(new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 5, 0.03, 5, false), aMat));
        }
      } else if (v.style === 'greatHelm') {
        const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.29, 0.54, 14), pMat);
        helm.position.y = 0.28;
        this.slotAnchors.head.add(helm);
        const crown = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), pMat);
        crown.position.y = 0.54;
        this.slotAnchors.head.add(crown);
        const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.40, 0.06), aMat);
        crossV.position.set(0, 0.27, 0.26);
        this.slotAnchors.head.add(crossV);
        const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.06, 0.06), aMat);
        crossH.position.set(0, 0.33, 0.26);
        this.slotAnchors.head.add(crossH);
        const plumeCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0.72, 0.02),
          new THREE.Vector3(0, 0.78, -0.26),
          new THREE.Vector3(0, 0.45, -0.46),
        ]);
        this.slotAnchors.head.add(new THREE.Mesh(new THREE.TubeGeometry(plumeCurve, 8, 0.07, 6, false), aMat));
      } else if (v.style === 'circlet') {
        const crown = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.045, 8, 18), aMat);
        crown.rotation.x = Math.PI / 2;
        crown.position.y = 0.37;
        this.slotAnchors.head.add(crown);
        for (let s = 0; s < 5; s++) {
          const ang = ((s - 2) / 5) * Math.PI * 0.9;
          const spike = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.24, 5), aMat);
          spike.position.set(Math.sin(ang) * 0.25, 0.49, Math.cos(ang) * 0.25);
          this.slotAnchors.head.add(spike);
        }
      } else {
        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.29, 12, 10), pMat);
        dome.position.y = 0.35;
        this.slotAnchors.head.add(dome);
        const visor = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.34, 8), pMat);
        visor.rotation.x = Math.PI / 2;
        visor.position.set(0, 0.25, 0.22);
        this.slotAnchors.head.add(visor);
        const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.14, 10, 1, true, -1.8, 3.6), aMat);
        tail.position.set(0, 0.20, -0.05);
        this.slotAnchors.head.add(tail);
      }
    }

    // 2. CHEST
    const chestItem = loadout.chest ? ITEMS_CATALOG[loadout.chest] : null;
    if (chestItem?.visual) {
      const v = chestItem.visual;
      const pMat = this.makeMat(v, false, v.style === 'kosode' || v.style === 'silkenCuirass' ? 0.25 : 0.78);
      const aMat = this.makeMat(v, true, 0.72);

      if (v.style === 'valkyrieCorset' || v.style === 'silkenCuirass') {
        const ribBand = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.188, 0.2, 14), pMat);
        ribBand.scale.set(1.12, 1.0, 0.9);
        ribBand.position.y = 0.46;
        this.slotAnchors.chest.add(ribBand);

        for (const bs of [-0.122, 0.122]) {
          const cup = new THREE.Mesh(new THREE.SphereGeometry(0.162, 14, 12), pMat);
          cup.scale.set(0.96, 0.94, 1.15);
          cup.position.set(bs, 0.48, 0.145);
          this.slotAnchors.chest.add(cup);

          const cupRim = new THREE.Mesh(new THREE.TorusGeometry(0.138, 0.022, 6, 16), aMat);
          cupRim.position.set(bs, 0.5, 0.195);
          cupRim.rotation.x = 0.25;
          this.slotAnchors.chest.add(cupRim);
        }

        const clasp = new THREE.Mesh(new THREE.OctahedronGeometry(0.088, 0), aMat);
        clasp.position.set(0, 0.48, 0.245);
        this.slotAnchors.chest.add(clasp);

        const lowerV = new THREE.Mesh(new THREE.ConeGeometry(0.175, 0.19, 6), aMat);
        lowerV.rotation.x = Math.PI;
        lowerV.scale.set(1.0, 1.0, 0.45);
        lowerV.position.set(0, 0.31, 0.145);
        this.slotAnchors.chest.add(lowerV);

        const choker = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.024, 6, 16), aMat);
        choker.rotation.x = Math.PI / 2;
        choker.position.y = 0.73;
        this.slotAnchors.chest.add(choker);
      } else if (v.style === 'oyoroi') {
        const cuirass = new THREE.Mesh(createSculptedTorsoGeo(1.06, 0.94, 0.72), pMat);
        cuirass.position.y = 0.38;
        this.slotAnchors.chest.add(cuirass);
        for (let i = 0; i < 4; i++) {
          const band = new THREE.Mesh(
            new THREE.CylinderGeometry(0.28 + i * 0.018, 0.29 + i * 0.018, 0.055, 16),
            aMat
          );
          band.scale.set(1.12, 1.0, 0.86);
          band.position.y = 0.16 + i * 0.15;
          this.slotAnchors.chest.add(band);
        }
        // Curved Kusazuri hip tassets wrapping cleanly around pelvis
        const skirtArc = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.42, 0.32, 14, 1, true),
          pMat
        );
        skirtArc.scale.set(1.08, 1.0, 0.88);
        skirtArc.position.y = -0.06;
        this.slotAnchors.chest.add(skirtArc);
      } else if (v.style === 'plateCuirass') {
        const chest = new THREE.Mesh(createSculptedTorsoGeo(1.16, 0.98, 0.75), pMat);
        chest.position.y = 0.40;
        this.slotAnchors.chest.add(chest);
        const gorget = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.16, 12), aMat);
        gorget.position.y = 0.78;
        this.slotAnchors.chest.add(gorget);
        const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.44, 0.06), aMat);
        crossV.position.set(0, 0.43, 0.29);
        this.slotAnchors.chest.add(crossV);
        const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 0.06), aMat);
        crossH.position.set(0, 0.5, 0.29);
        this.slotAnchors.chest.add(crossH);
        const fauld = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 0.32, 14), pMat);
        fauld.scale.set(1.06, 1.0, 0.86);
        fauld.position.y = -0.05;
        this.slotAnchors.chest.add(fauld);
      } else {
        const robe = new THREE.Mesh(createSculptedTorsoGeo(1.04, 0.92, 0.74), pMat);
        robe.position.y = 0.37;
        this.slotAnchors.chest.add(robe);
        for (const side of [-1, 1]) {
          const lapel = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.50, 6), aMat);
          lapel.position.set(side * 0.09, 0.47, 0.25);
          lapel.rotation.z = side * 0.35;
          this.slotAnchors.chest.add(lapel);
        }
        const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.28, 0.14, 14), aMat);
        belt.scale.set(1.06, 1.0, 0.88);
        belt.position.y = 0.07;
        this.slotAnchors.chest.add(belt);
      }
    }

    // 3. SHOULDERS (Curved Sculpted Shells!)
    const shItem = loadout.shoulders ? ITEMS_CATALOG[loadout.shoulders] : null;
    if (shItem?.visual) {
      const v = shItem.visual;
      const pMat = this.makeMat(v, false, 0.74);
      const aMat = this.makeMat(v, true, 0.74);

      if (v.style === 'valkyrieWings') {
        const buildWingEp = (side: number) => {
          const g = new THREE.Group();
          for (let f = 0; f < 3; f++) {
            const wing = new THREE.Mesh(
              new THREE.ConeGeometry(0.065, 0.34 - f * 0.04, 5),
              f === 0 ? aMat : pMat
            );
            wing.scale.set(1.1, 1.0, 0.4);
            wing.position.set(side * (0.14 + f * 0.03), 0.09 - f * 0.05, -0.04 - f * 0.04);
            wing.rotation.z = side * (Math.PI * 0.36 + f * 0.16);
            wing.rotation.y = -side * 0.25;
            g.add(wing);
          }
          return g;
        };
        this.slotAnchors.leftShoulder.add(buildWingEp(-1));
        this.slotAnchors.rightShoulder.add(buildWingEp(1));
      } else if (v.style === 'sode') {
        const buildSode = (side: number) => {
          const g = new THREE.Group();
          for (let i = 0; i < 4; i++) {
            const arcPlate = new THREE.Mesh(
              new THREE.CylinderGeometry(0.21, 0.22, 0.10, 10, 1, false, -0.7, 1.4),
              i === 0 ? aMat : pMat
            );
            arcPlate.rotation.y = side * (Math.PI / 2);
            arcPlate.position.set(side * (0.04 + i * 0.015), 0.02 - i * 0.095, 0);
            arcPlate.rotation.z = side * 0.18;
            g.add(arcPlate);
          }
          return g;
        };
        this.slotAnchors.leftShoulder.add(buildSode(-1));
        this.slotAnchors.rightShoulder.add(buildSode(1));
      } else {
        const buildPauldron = (side: number) => {
          const g = new THREE.Group();
          const dome = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), pMat);
          dome.scale.set(1.18, 0.9, 1.12);
          dome.position.set(side * 0.10, 0.05, 0);
          g.add(dome);
          const crest = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.04, 6, 14, Math.PI), aMat);
          crest.rotation.y = Math.PI / 2;
          crest.position.set(side * 0.12, 0.06, 0);
          g.add(crest);
          const trim = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.036, 6, 14), aMat);
          trim.rotation.y = Math.PI / 2;
          trim.position.set(side * 0.18, -0.05, 0);
          g.add(trim);
          return g;
        };
        this.slotAnchors.leftShoulder.add(buildPauldron(-1));
        this.slotAnchors.rightShoulder.add(buildPauldron(1));
      }
    }

    // 4. HANDS / FOREARM GAUNTLETS
    const handsItem = loadout.hands ? ITEMS_CATALOG[loadout.hands] : null;
    if (handsItem?.visual) {
      const v = handsItem.visual;
      const pMat = this.makeMat(v, false, 0.76);
      const aMat = this.makeMat(v, true, 0.7);
      const isSlim = v.style === 'valkyrieBracers';
      const makeForeArmArmor = () => {
        const g = new THREE.Group();
        const sleeve = new THREE.Mesh(
          createLimbLathe(isSlim ? 0.084 : 0.112, isSlim ? 0.078 : 0.104, isSlim ? 0.064 : 0.086, 0.31),
          pMat
        );
        g.add(sleeve);
        const cuff = new THREE.Mesh(
          new THREE.TorusGeometry(isSlim ? 0.085 : 0.115, 0.022, 6, 12),
          aMat
        );
        cuff.rotation.x = Math.PI / 2;
        cuff.position.y = -0.02;
        g.add(cuff);
        if (!isSlim) {
          const couter = new THREE.Mesh(new THREE.SphereGeometry(0.10, 8, 8), aMat);
          couter.position.set(0, 0.02, -0.04);
          g.add(couter);
          const gHand = new THREE.Mesh(new THREE.SphereGeometry(0.082, 8, 6), pMat);
          gHand.scale.set(0.95, 1.15, 0.75);
          gHand.position.y = -0.34;
          g.add(gHand);
        }
        return g;
      };
      this.slotAnchors.leftForeArm.add(makeForeArmArmor());
      this.slotAnchors.rightForeArm.add(makeForeArmArmor());
    }

    // 5. LEGS
    const legsItem = loadout.legs ? ITEMS_CATALOG[loadout.legs] : null;
    if (legsItem?.visual) {
      const v = legsItem.visual;
      const pMat = this.makeMat(v, false, v.style === 'hakamaSuneate' ? 0.22 : 0.78);
      const aMat = this.makeMat(v, true, 0.7);

      if (v.style === 'valkyrieThighBoots') {
        const girdle = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.04, 8, 18), aMat);
        girdle.rotation.x = Math.PI / 2;
        girdle.position.y = 0.09;
        this.slotAnchors.pelvisGear.add(girdle);

        const buckle = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), pMat);
        buckle.position.set(0, 0.08, 0.26);
        this.slotAnchors.pelvisGear.add(buckle);

        const tassetRing = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.34, 0.38, 12, 1, true, Math.PI * 0.45, Math.PI * 1.1),
          aMat
        );
        tassetRing.position.set(0, -0.16, 0);
        this.slotAnchors.pelvisGear.add(tassetRing);

        const addBoot = (thighA: THREE.Group, shinA: THREE.Group, footA: THREE.Group) => {
          const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.108, 0.025, 6, 14), aMat);
          cuff.rotation.x = Math.PI / 2;
          cuff.position.y = -0.36;
          thighA.add(cuff);
          const upperBoot = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.098, 0.14, 10), pMat);
          upperBoot.position.y = -0.43;
          thighA.add(upperBoot);

          const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.102, 10, 8), aMat);
          kneeCap.position.set(0, 0, 0.04);
          shinA.add(kneeCap);
          shinA.add(new THREE.Mesh(createLimbLathe(0.102, 0.112, 0.074, 0.46), pMat));

          const bootFoot = new THREE.Mesh(createSculptedFootGeo(0.29, 0.145, 0.105), pMat);
          bootFoot.position.set(0, -0.02, 0.06);
          footA.add(bootFoot);
        };
        addBoot(this.slotAnchors.leftThigh, this.slotAnchors.leftShin, this.slotAnchors.leftFoot);
        addBoot(this.slotAnchors.rightThigh, this.slotAnchors.rightShin, this.slotAnchors.rightFoot);
      } else if (v.style === 'hakamaSuneate') {
        const addHakama = (thighA: THREE.Group, shinA: THREE.Group) => {
          const hakama = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.24, 0.50, 12), pMat);
          hakama.position.y = -0.25;
          thighA.add(hakama);
          const kneePad = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), aMat);
          kneePad.scale.set(1.0, 0.85, 0.8);
          kneePad.position.set(0, 0.02, 0.07);
          shinA.add(kneePad);
          shinA.add(new THREE.Mesh(createLimbLathe(0.12, 0.128, 0.095, 0.45), aMat));
        };
        addHakama(this.slotAnchors.leftThigh, this.slotAnchors.leftShin);
        addHakama(this.slotAnchors.rightThigh, this.slotAnchors.rightShin);
      } else {
        const addGreave = (thighA: THREE.Group, shinA: THREE.Group, footA: THREE.Group) => {
          thighA.add(new THREE.Mesh(createLimbLathe(0.162, 0.15, 0.125, 0.47), pMat));
          const poleyn = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 8), aMat);
          poleyn.position.set(0, 0, 0.055);
          shinA.add(poleyn);
          shinA.add(new THREE.Mesh(createLimbLathe(0.125, 0.132, 0.094, 0.45), pMat));

          const sabaton = new THREE.Mesh(createSculptedFootGeo(0.34, 0.19, 0.135), pMat);
          sabaton.position.set(0, -0.02, 0.07);
          footA.add(sabaton);
        };
        addGreave(this.slotAnchors.leftThigh, this.slotAnchors.leftShin, this.slotAnchors.leftFoot);
        addGreave(this.slotAnchors.rightThigh, this.slotAnchors.rightShin, this.slotAnchors.rightFoot);
      }
    }

    // 6. BACK
    const backItem = loadout.back ? ITEMS_CATALOG[loadout.back] : null;
    if (backItem?.visual) {
      const v = backItem.visual;
      const pMat = this.makeMat(v, false, 0.2);
      const aMat = this.makeMat(v, true, 0.55);

      if (v.style === 'valkyrieRibbon') {
        const clasp = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), aMat);
        clasp.position.set(0, 0.56, -0.2);
        this.slotAnchors.back.add(clasp);

        for (const side of [-1, 1]) {
          const chain: THREE.Group[] = [];
          let parent: THREE.Group = this.slotAnchors.back;
          for (let s = 0; s < 4; s++) {
            const piv = new THREE.Group();
            piv.position.set(s === 0 ? side * 0.22 : side * 0.06, s === 0 ? 0.56 : -0.38, s === 0 ? -0.22 : -0.05);
            const rib = new THREE.Mesh(
              new THREE.CylinderGeometry(0.06 - s * 0.008, 0.05 - s * 0.008, 0.42, 6),
              s === 3 ? aMat : pMat
            );
            rib.scale.set(1.2, 1.0, 0.25);
            rib.position.y = -0.21;
            piv.add(rib);
            parent.add(piv);
            chain.push(piv);
            parent = piv;
          }
          this.ribbonPairs.push(chain);
        }
      } else if (v.style === 'sashimono') {
        const pivot = new THREE.Group();
        pivot.position.set(-0.22, 0.52, -0.24);
        pivot.rotation.x = -0.20;
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.65, 6), aMat);
        pole.position.y = 0.62;
        pivot.add(pole);
        const crossPole = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.46, 6), aMat);
        crossPole.rotation.z = Math.PI / 2;
        crossPole.position.set(0, 1.42, -0.22);
        pivot.add(crossPole);
        const flag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.02, 0.42), pMat);
        flag.position.set(0, 0.90, -0.24);
        pivot.add(flag);
        const crest = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 12), aMat);
        crest.rotation.z = Math.PI / 2;
        crest.position.set(0, 0.96, -0.24);
        pivot.add(crest);
        this.slotAnchors.back.add(pivot);
        this.bannerPivot = pivot;
      } else {
        let parent: THREE.Group = this.slotAnchors.back;
        const segCount = v.style === 'heraldicCape' ? 3 : 2;
        const segLen = v.style === 'heraldicCape' ? 0.50 : 0.44;
        for (let s = 0; s < segCount; s++) {
          const segPivot = new THREE.Group();
          segPivot.position.set(0, s === 0 ? 0.70 : -segLen, s === 0 ? -0.24 : 0);
          const panelGeo = new THREE.CylinderGeometry(
            0.36 + s * 0.04,
            0.40 + s * 0.04,
            segLen + 0.04,
            10,
            1,
            true,
            Math.PI * 0.65,
            Math.PI * 0.70
          );
          const panel = new THREE.Mesh(panelGeo, pMat);
          panel.position.set(0, -segLen / 2, 0.24);
          segPivot.add(panel);
          if (s === segCount - 1) {
            const trim = new THREE.Mesh(
              new THREE.CylinderGeometry(0.40 + s * 0.04, 0.41 + s * 0.04, 0.10, 10, 1, true, Math.PI * 0.65, Math.PI * 0.70),
              aMat
            );
            trim.position.set(0, -segLen + 0.06, 0.24);
            segPivot.add(trim);
          }
          parent.add(segPivot);
          this.capeSegments.push(segPivot);
          parent = segPivot;
        }
      }
    }

    // 7. MAIN HAND WEAPON (Curved Sculpted Blades & Spears!)
    const mhItem = loadout.mainHand ? ITEMS_CATALOG[loadout.mainHand] : null;
    if (mhItem?.visual) {
      const v = mhItem.visual;
      const bladeMat = this.makeMat(v, false, 0.92);
      const hiltMat = this.makeMat(v, true, 0.6);
      const weapon = new THREE.Group();

      if (v.style === 'runebladeRapier') {
        const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.36, 7), hiltMat);
        handle.rotation.x = Math.PI / 2;
        handle.position.z = -0.04;
        weapon.add(handle);
        const basket = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.026, 6, 14), hiltMat);
        basket.position.z = 0.14;
        weapon.add(basket);
        const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.058, 1.78, 6), bladeMat);
        blade.rotation.x = Math.PI / 2;
        blade.position.z = 1.05;
        weapon.add(blade);
      } else if (v.style === 'valkyrieSpear') {
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 2.6, 7), hiltMat);
        shaft.rotation.x = Math.PI / 2;
        shaft.position.z = 0.85;
        weapon.add(shaft);
        const spearHead = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.76, 6), bladeMat);
        spearHead.rotation.x = Math.PI / 2;
        spearHead.position.z = 2.42;
        weapon.add(spearHead);
        for (const ws of [-1, 1]) {
          const wingGuard = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.38, 4), hiltMat);
          wingGuard.position.set(ws * 0.16, 0, 2.02);
          wingGuard.rotation.z = -ws * Math.PI * 0.38;
          weapon.add(wingGuard);
        }
      } else if (v.style === 'katana' || v.style === 'odachi') {
        const isOdachi = v.style === 'odachi';
        const handleLen = isOdachi ? 0.54 : 0.40;
        const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, handleLen, 7), hiltMat);
        handle.rotation.x = Math.PI / 2;
        handle.position.z = -0.05;
        weapon.add(handle);
        const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.045, 12), hiltMat);
        tsuba.rotation.x = Math.PI / 2;
        tsuba.position.z = handleLen * 0.5;
        weapon.add(tsuba);

        const bladeMesh = new THREE.Mesh(
          createCurvedBladeGeo(isOdachi ? 2.25 : 1.65, 0.068, isOdachi ? 0.24 : 0.16),
          bladeMat
        );
        bladeMesh.position.z = handleLen * 0.5;
        weapon.add(bladeMesh);

        const saya = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.042, isOdachi ? 1.88 : 1.42, 7), hiltMat);
        saya.rotation.x = Math.PI * 0.62;
        saya.position.set(-0.36, -0.04, -0.25);
        this.slotAnchors.hipScabbard.add(saya);
      } else if (v.style === 'warhammer') {
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.4, 7), hiltMat);
        shaft.rotation.x = Math.PI / 2;
        shaft.position.z = 0.85;
        weapon.add(shaft);
        const head = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.56, 8), bladeMat);
        head.rotation.z = Math.PI / 2;
        head.position.z = 1.94;
        weapon.add(head);
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.44, 6), hiltMat);
        spike.rotation.x = Math.PI / 2;
        spike.position.z = 2.24;
        weapon.add(spike);
      } else {
        const isClaymore = v.style === 'claymore';
        const len = isClaymore ? 2.15 : 1.58;
        const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, isClaymore ? 0.54 : 0.40, 7), hiltMat);
        handle.rotation.x = Math.PI / 2;
        handle.position.z = -0.06;
        weapon.add(handle);
        const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), hiltMat);
        pommel.position.z = -0.34;
        weapon.add(pommel);
        const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, isClaymore ? 0.64 : 0.48, 6), hiltMat);
        guard.rotation.z = Math.PI / 2;
        guard.position.z = 0.18;
        weapon.add(guard);
        const blade = new THREE.Mesh(createCurvedBladeGeo(len, isClaymore ? 0.12 : 0.09, 0.02), bladeMat);
        blade.position.z = 0.18;
        weapon.add(blade);
      }
      this.slotAnchors.mainHand.add(weapon);
    }

    // 8. OFF HAND
    const ohItem = loadout.offHand ? ITEMS_CATALOG[loadout.offHand] : null;
    if (ohItem?.visual) {
      const v = ohItem.visual;
      const pMat = this.makeMat(v, false, 0.78);
      const aMat = this.makeMat(v, true, 0.72);

      if (v.style === 'wingedBuckler') {
        const buckler = new THREE.Group();
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.08, 16), pMat);
        disc.rotation.z = Math.PI / 2;
        buckler.add(disc);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.04, 6, 18), aMat);
        rim.rotation.y = Math.PI / 2;
        buckler.add(rim);
        const boss = new THREE.Mesh(new THREE.OctahedronGeometry(0.115, 0), aMat);
        boss.position.x = -0.07;
        buckler.add(boss);
        for (const ws of [-1, 1]) {
          const wing = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.36, 5), aMat);
          wing.position.set(-0.04, 0.25, ws * 0.38);
          wing.rotation.x = ws * 0.45;
          buckler.add(wing);
        }
        buckler.position.set(-0.1, 0, 0.06);
        this.slotAnchors.offHand.add(buckler);
      } else if (v.style === 'kiteShield' || v.style === 'towerShield') {
        const isTower = v.style === 'towerShield';
        const shield = new THREE.Group();
        const shGeo = createCurvedShieldGeo(isTower ? 1.24 : 0.98, isTower ? 0.56 : 0.46);
        shield.add(new THREE.Mesh(shGeo, pMat));
        const boss = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), aMat);
        boss.position.set(-0.46, 0.04, 0);
        shield.add(boss);
        shield.position.set(0.24, 0, 0.06);
        this.slotAnchors.offHand.add(shield);
      } else if (v.style === 'warFan') {
        const fan = new THREE.Mesh(
          new THREE.CylinderGeometry(0.44, 0.06, 0.06, 9, 1, false, -0.85, 1.7),
          pMat
        );
        fan.rotation.z = Math.PI / 2;
        fan.position.set(-0.04, -0.06, 0.24);
        this.slotAnchors.offHand.add(fan);
      } else {
        const blade = new THREE.Mesh(createCurvedBladeGeo(0.95, 0.052, 0.08), pMat);
        blade.position.set(0, -0.06, 0.04);
        this.slotAnchors.offHand.add(blade);
        const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.045, 8), aMat);
        guard.rotation.x = Math.PI / 2;
        guard.position.set(0, -0.06, 0.03);
        this.slotAnchors.offHand.add(guard);
      }
    }
  }

  public update(dt: number, time: number, anim: CharacterAnimState): void {
    this.smoothSpeed = THREE.MathUtils.lerp(this.smoothSpeed, anim.moveSpeed, Math.min(1, dt * 11));
    const moveMix = THREE.MathUtils.clamp(this.smoothSpeed / 4.2, 0, 1);
    const sprintMix = THREE.MathUtils.clamp((this.smoothSpeed - 5.5) / 5.5, 0, 1);
    const strideRate = anim.isMounted ? 8.5 : 5.2 + Math.min(6.8, this.smoothSpeed * 0.65);
    this.gaitPhase = (this.gaitPhase + dt * strideRate) % (Math.PI * 200);

    const p = this.gaitPhase;
    const isFem = this.activeClassId === 'valkyrie';

    if (anim.shieldActive || anim.oathActive) {
      this.auraRing.visible = true;
      (this.auraRing.material as THREE.MeshBasicMaterial).color.setHex(
        anim.oathActive ? 0xf7d078 : 0x7cb8e8
      );
      this.auraRing.rotation.z = time * 2.4;
      const pulse = 1.0 + Math.sin(time * 5.2) * 0.08;
      this.auraRing.scale.set(pulse, pulse, 1);
    } else {
      this.auraRing.visible = false;
    }

    if (anim.isMounted) {
      // Sprung riding posture reacting naturally to horse bounce
      this.pelvis.position.y = 0.78 + Math.sin(p) * 0.03 * moveMix;
      this.pelvis.rotation.set(0, 0, 0);
      this.torso.rotation.x = 0.08 + moveMix * 0.14;
      this.torso.rotation.y = Math.sin(time * 1.4) * 0.04 * (1 - moveMix);
      this.headPivot.rotation.set(-0.08, Math.sin(time * 0.8) * 0.06 * (1 - moveMix), 0);

      this.leftHip.rotation.set(-0.62, 0, -0.38);
      this.rightHip.rotation.set(-0.62, 0, 0.38);
      this.leftKnee.rotation.x = 0.62;
      this.rightKnee.rotation.x = 0.62;
      this.leftAnkle.rotation.x = -0.18;
      this.rightAnkle.rotation.x = -0.18;

      this.leftShoulder.rotation.set(-0.48, 0.22, 0.06);
      this.leftElbow.rotation.x = -0.52;
      this.rightShoulder.rotation.set(-0.2 + Math.sin(time * 2.6) * 0.04, 0, -0.14);
      this.rightElbow.rotation.x = -0.36;
    } else {
      const sL = Math.sin(p);
      const cL = Math.cos(p);
      const sR = -sL;
      const cR = -cL;
      const breath = Math.sin(time * 2.1);
      const weightShift = Math.sin(time * 1.15);

      // Pelvis bounce + hip twist + lateral sway
      const idleY = 1.07 + breath * 0.015;
      const walkBounce = Math.abs(sL) * (0.045 + sprintMix * 0.04) - sprintMix * 0.04;
      this.pelvis.position.y = THREE.MathUtils.lerp(idleY, 1.07 + walkBounce, moveMix);
      this.pelvis.rotation.y = THREE.MathUtils.lerp(-0.10 + weightShift * 0.04, sL * 0.13, moveMix);
      this.pelvis.rotation.z = THREE.MathUtils.lerp(
        (isFem ? 0.035 : 0.015) * weightShift,
        cL * (isFem ? 0.065 : 0.038),
        moveMix
      );

      // Torso counter-rotation, athletic lean & subtle breathing expansion
      this.torso.rotation.x = THREE.MathUtils.lerp(0.03 + breath * 0.018, 0.10 + sprintMix * 0.14, moveMix);
      this.torso.rotation.y = THREE.MathUtils.lerp(0.10, -sL * (0.16 + sprintMix * 0.06), moveMix);

      // Head stabilization + alert breathing idle gaze
      this.headPivot.rotation.x = THREE.MathUtils.lerp(-0.02 + breath * 0.015, -(0.06 + sprintMix * 0.09), moveMix);
      this.headPivot.rotation.y = THREE.MathUtils.lerp(Math.sin(time * 0.72) * 0.08, sL * 0.06, moveMix);

      // 3-phase asymmetric human stride (swing knee bend -> heel strike -> toe push-off)
      const swingL = Math.max(0, cL);
      const swingR = Math.max(0, cR);
      const walkHipL = sL > 0 ? sL * (0.58 + sprintMix * 0.24) : sL * (0.44 + sprintMix * 0.16);
      const walkHipR = sR > 0 ? sR * (0.58 + sprintMix * 0.24) : sR * (0.44 + sprintMix * 0.16);
      const walkKneeL = swingL * (0.72 + sprintMix * 0.28) + Math.max(0, -sL) * 0.28 + 0.06;
      const walkKneeR = swingR * (0.72 + sprintMix * 0.28) + Math.max(0, -sR) * 0.28 + 0.06;

      this.leftHip.rotation.set(THREE.MathUtils.lerp(-0.08, walkHipL, moveMix), 0, THREE.MathUtils.lerp(-0.04, 0, moveMix));
      this.rightHip.rotation.set(THREE.MathUtils.lerp(0.10, walkHipR, moveMix), 0, THREE.MathUtils.lerp(0.04, 0, moveMix));
      this.leftKnee.rotation.x = THREE.MathUtils.lerp(0.11, walkKneeL, moveMix);
      this.rightKnee.rotation.x = THREE.MathUtils.lerp(0.09, walkKneeR, moveMix);
      this.leftAnkle.rotation.x = THREE.MathUtils.lerp(-0.02, -sL * 0.24 - swingL * 0.15, moveMix);
      this.rightAnkle.rotation.x = THREE.MathUtils.lerp(0.02, -sR * 0.24 - swingR * 0.15, moveMix);

      // Relaxed counter-swinging martial arms with natural elbow lag
      const armAmp = 0.44 + sprintMix * 0.26;
      this.leftShoulder.rotation.set(
        THREE.MathUtils.lerp(-0.12 + breath * 0.03, -sL * armAmp - 0.10, moveMix),
        0,
        THREE.MathUtils.lerp(0.11, 0.09, moveMix)
      );
      this.leftElbow.rotation.x = THREE.MathUtils.lerp(
        -0.38 - breath * 0.04,
        -0.36 - Math.max(0, sL) * (0.38 + sprintMix * 0.18),
        moveMix
      );
      this.rightShoulder.rotation.set(
        THREE.MathUtils.lerp(-0.20 + breath * 0.03, sL * armAmp - 0.16, moveMix),
        0,
        THREE.MathUtils.lerp(-0.12, -0.10, moveMix)
      );
      this.rightElbow.rotation.x = THREE.MathUtils.lerp(
        -0.46 - breath * 0.04,
        -0.40 - Math.max(0, -sL) * (0.36 + sprintMix * 0.18),
        moveMix
      );
    }

    // Fluid Combat Animations overriding upper body smoothly
    if (anim.attackTimer > 0 && anim.attackDuration > 0) {
      const prog = 1.0 - anim.attackTimer / anim.attackDuration;
      if (anim.attackStyle === 'spin') {
        this.torso.rotation.y = prog * Math.PI * 2;
        this.rightShoulder.rotation.set(-1.35, 0, -1.2);
        this.rightElbow.rotation.x = -0.15;
        this.leftShoulder.rotation.set(-1.1, 0, 1.1);
        this.leftElbow.rotation.x = -0.25;
      } else if (anim.attackStyle === 'cast') {
        const lift = Math.sin(prog * Math.PI);
        this.rightShoulder.rotation.set(-2.25 * lift, 0, -0.2);
        this.rightElbow.rotation.x = -0.3;
        this.leftShoulder.rotation.set(-1.85 * lift, 0, 0.2);
        this.leftElbow.rotation.x = -0.35;
        this.torso.rotation.y = 0;
      } else if (anim.attackStyle === 'charge') {
        this.torso.rotation.x = 0.34;
        this.leftShoulder.rotation.set(-1.3, 0.55, 0.15);
        this.leftElbow.rotation.x = -0.65;
        this.rightShoulder.rotation.set(-0.92, -0.2, -0.4);
        this.rightElbow.rotation.x = -0.1;
        this.torso.rotation.y = 0;
      } else {
        // Windup -> snappy strike follow-through
        const swing = Math.sin(prog * Math.PI);
        this.torso.rotation.y = (0.45 - prog) * 1.55;
        this.rightShoulder.rotation.set(-1.6 * swing - 0.35, -0.95 * swing + 0.45, -0.58);
        this.rightElbow.rotation.x = -0.18;
      }
    }

    const windSpeed = this.smoothSpeed * 0.065 + 0.14;
    this.hairSegments.forEach((seg, idx) => {
      seg.rotation.x =
        Math.min(0.55, windSpeed * (idx === 0 ? 0.9 : 0.4)) +
        Math.sin(time * 4.8 - idx * 0.95) * 0.09;
      seg.rotation.z = Math.sin(time * 3.1 - idx * 0.75) * 0.06;
    });

    this.ribbonPairs.forEach((chain, pairIdx) => {
      const sideSign = pairIdx === 0 ? -1 : 1;
      chain.forEach((seg, idx) => {
        seg.rotation.x =
          Math.min(0.75, windSpeed * (idx === 0 ? 1.2 : 0.48)) +
          Math.sin(time * 6.0 - idx * 1.15 + pairIdx) * 0.14;
        seg.rotation.z = sideSign * (0.12 + idx * 0.06) + Math.cos(time * 4.2 - idx) * 0.1;
      });
    });

    this.capeSegments.forEach((seg, idx) => {
      seg.rotation.x =
        Math.min(0.65, windSpeed * (idx === 0 ? 1.1 : 0.45)) +
        Math.sin(time * 5.5 - idx * 1.1) * 0.11;
    });

    if (this.bannerPivot) {
      this.bannerPivot.rotation.z = Math.sin(time * 4.6) * 0.08;
      this.bannerPivot.rotation.x = -0.20 + Math.min(0.28, this.smoothSpeed * 0.026);
    }
  }
}
