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

function createContouredTorsoGeo(wScale: number, dScale: number, height: number): THREE.BufferGeometry {
  // Sculpted anatomical V-taper profile rotated smoothly around Y
  const pts = [
    new THREE.Vector2(0.01, -0.5),
    new THREE.Vector2(0.20, -0.49),
    new THREE.Vector2(0.215, -0.30),
    new THREE.Vector2(0.245, -0.05),
    new THREE.Vector2(0.305, 0.22),
    new THREE.Vector2(0.295, 0.39),
    new THREE.Vector2(0.20, 0.48),
    new THREE.Vector2(0.01, 0.5),
  ];
  const geo = new THREE.LatheGeometry(pts, 18);
  geo.scale(wScale, height, dScale);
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
  const geo = new THREE.LatheGeometry(pts, 22);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Ultra-detailed articulated modular 3D Character Rig with distinct physical anatomy
 * for all 3 classes (Samurai, Kesatria, and Valkyrie):
 * - 2-segment articulated arms (Shoulder -> Upper Arm -> Elbow -> Forearm -> Sculpted Hand)
 * - 2-segment articulated legs (Hip -> Thigh -> Knee -> Calf -> Foot/Boot)
 * - Detailed faces (jaw, nose, brow, luminous eyes, ears, unique hairstyles/topknot/flowing locks)
 * - Class-specific physique (lean martial Samurai, broad heroic Knight, sculpted hourglass Valkyrie)
 * - Full 9-slot modular armor & weapons attaching/detaching cleanly in real time.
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
    rightThigh: THREE.Group;
    rightShin: THREE.Group;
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
    rightThigh: THREE.Group;
    rightShin: THREE.Group;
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

  constructor() {
    this.root = new THREE.Group();

    // Skeletal hierarchy
    this.pelvis = new THREE.Group();
    this.pelvis.position.y = 1.1;
    this.root.add(this.pelvis);

    this.torso = new THREE.Group();
    this.torso.position.y = 0.14;
    this.pelvis.add(this.torso);

    this.headPivot = new THREE.Group();
    this.headPivot.position.y = 0.84;
    this.torso.add(this.headPivot);

    // 2-Segment Arms (Shoulder -> Elbow -> Hand)
    this.leftShoulder = new THREE.Group();
    this.leftShoulder.position.set(-0.38, 0.66, 0);
    this.torso.add(this.leftShoulder);
    this.leftElbow = new THREE.Group();
    this.leftElbow.position.set(0, -0.35, 0);
    this.leftShoulder.add(this.leftElbow);

    this.rightShoulder = new THREE.Group();
    this.rightShoulder.position.set(0.38, 0.66, 0);
    this.torso.add(this.rightShoulder);
    this.rightElbow = new THREE.Group();
    this.rightElbow.position.set(0, -0.35, 0);
    this.rightShoulder.add(this.rightElbow);

    // 2-Segment Legs (Hip -> Knee -> Foot)
    this.leftHip = new THREE.Group();
    this.leftHip.position.set(-0.17, -0.07, 0);
    this.pelvis.add(this.leftHip);
    this.leftKnee = new THREE.Group();
    this.leftKnee.position.set(0, -0.5, 0);
    this.leftHip.add(this.leftKnee);

    this.rightHip = new THREE.Group();
    this.rightHip.position.set(0.17, -0.07, 0);
    this.pelvis.add(this.rightHip);
    this.rightKnee = new THREE.Group();
    this.rightKnee.position.set(0, -0.5, 0);
    this.rightHip.add(this.rightKnee);

    // Anatomical Base Body Groups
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
      rightThigh: new THREE.Group(),
      rightShin: new THREE.Group(),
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
    this.rightHip.add(this.baseGroups.rightThigh);
    this.rightKnee.add(this.baseGroups.rightShin);

    // Modular Equipment Slot Anchors
    this.slotAnchors = {
      head: new THREE.Group(),
      chest: new THREE.Group(),
      leftShoulder: new THREE.Group(),
      rightShoulder: new THREE.Group(),
      leftForeArm: new THREE.Group(),
      rightForeArm: new THREE.Group(),
      leftThigh: new THREE.Group(),
      leftShin: new THREE.Group(),
      rightThigh: new THREE.Group(),
      rightShin: new THREE.Group(),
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
    this.rightHip.add(this.slotAnchors.rightThigh);
    this.rightKnee.add(this.slotAnchors.rightShin);

    this.slotAnchors.mainHand.position.set(0, -0.34, 0.08);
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
    // Balanced heroic scale so sculpted silhouette, limbs & gear read crisply in ASCII
    this.root.scale.setScalar(1.42);
  }

  private clearGroup(g: THREE.Group): void {
    while (g.children.length > 0) g.remove(g.children[0]);
  }

  public setCharacterClass(classId: ClassId): void {
    if (this.activeClassId === classId) return;
    this.buildBaseBody(classId);
  }

  private buildDetailedHead(
    skinMat: THREE.Material,
    hairMat: THREE.Material,
    eyeColorHex: number,
    style: ClassId
  ): void {
    const isFem = style === 'valkyrie';
    // Sculpted cranium + tapered jaw + chin
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(isFem ? 0.185 : 0.2, 14, 12), skinMat);
    cranium.scale.set(isFem ? 0.9 : 0.96, 1.04, 0.96);
    cranium.position.y = 0.23;
    this.baseGroups.head.add(cranium);

    const jaw = new THREE.Mesh(
      new THREE.CylinderGeometry(isFem ? 0.14 : 0.165, isFem ? 0.085 : 0.12, 0.16, 10),
      skinMat
    );
    jaw.position.set(0, 0.11, 0.025);
    this.baseGroups.head.add(jaw);

    // Nose bridge & Ears
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.09, 4), skinMat);
    nose.rotation.x = Math.PI * 0.42;
    nose.position.set(0, 0.18, 0.19);
    this.baseGroups.head.add(nose);

    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.042, 6, 6), skinMat);
      ear.scale.set(0.45, 1.2, 0.8);
      ear.position.set(side * (isFem ? 0.165 : 0.185), 0.19, 0.0);
      this.baseGroups.head.add(ear);
    }

    // Luminous expressive eyes & sculpted brow ridge (makes face unmistakable up close!)
    const eyeMat = new THREE.MeshBasicMaterial({ color: eyeColorHex });
    const browMat = new THREE.MeshStandardMaterial({
      color: isFem ? 0xc8d2e2 : 0x1e222b,
      roughness: 0.8,
    });
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.028, 0.03), eyeMat);
      eye.position.set(side * 0.068, 0.21, 0.17);
      this.baseGroups.head.add(eye);

      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.02, 0.035), browMat);
      brow.position.set(side * 0.068, 0.245, 0.175);
      brow.rotation.z = isFem ? side * 0.08 : -side * 0.12;
      this.baseGroups.head.add(brow);
    }

    // Class-distinct hairstyles
    if (style === 'valkyrie') {
      const hairCrown = new THREE.Mesh(new THREE.SphereGeometry(0.205, 14, 12), hairMat);
      hairCrown.scale.set(1.03, 0.88, 1.05);
      hairCrown.position.set(0, 0.28, -0.02);
      this.baseGroups.head.add(hairCrown);

      // Wispy side bangs + twin shoulder braids framing collarbones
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

      // 4-segment cascading silver-pearl long back hair reaching past hips!
      let hairParent: THREE.Group = this.baseGroups.head;
      for (let h = 0; h < 4; h++) {
        const hp = new THREE.Group();
        hp.position.set(0, h === 0 ? 0.22 : -0.3, h === 0 ? -0.19 : -0.02);
        const w = 0.36 - h * 0.045;
        const strand = new THREE.Mesh(
          new THREE.CylinderGeometry(w * 0.5, w * 0.42, 0.34, 10),
          hairMat
        );
        strand.scale.set(1.12, 1.0, 0.36);
        strand.position.y = -0.16;
        hp.add(strand);
        hairParent.add(hp);
        this.hairSegments.push(hp);
        hairParent = hp;
      }
    } else if (style === 'samurai') {
      // Traditional Samurai Chonmage topknot + windswept samurai side locks + brow band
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
      // Heroic Knight swept noble hair + sculpted trimmed beard jawline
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
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.11 * scale, 0.13 * scale, 0.07 * scale), skinMat);
    palm.position.y = -0.04 * scale;
    hand.add(palm);
    const fingers = new THREE.Mesh(new THREE.BoxGeometry(0.10 * scale, 0.1 * scale, 0.05 * scale), skinMat);
    fingers.position.set(0, -0.11 * scale, 0.02 * scale);
    fingers.rotation.x = 0.45;
    hand.add(fingers);
    const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.04 * scale, 0.08 * scale, 0.04 * scale), skinMat);
    thumb.position.set(-side * 0.065 * scale, -0.05 * scale, 0.03 * scale);
    thumb.rotation.z = side * 0.5;
    hand.add(thumb);
    return hand;
  }

  private buildBaseBody(classId: ClassId): void {
    this.activeClassId = classId;
    Object.values(this.baseGroups).forEach((g) => this.clearGroup(g));
    this.hairSegments = [];

    if (classId === 'valkyrie') {
      // === ULTRA-SCULPTED FEMININE ANATOMY (Valkyrie) ===
      const skinMat = new THREE.MeshStandardMaterial({
        color: 0xf7d8c1,
        emissive: 0x3b251b,
        emissiveIntensity: 0.22,
        roughness: 0.48,
      });
      const silkUnderMat = new THREE.MeshStandardMaterial({
        color: 0x353e52,
        emissive: 0x101622,
        emissiveIntensity: 0.16,
        roughness: 0.65,
      });
      const hairMat = new THREE.MeshStandardMaterial({
        color: 0xe6edf8,
        emissive: 0x2c3648,
        emissiveIntensity: 0.22,
        roughness: 0.44,
      });

      this.leftShoulder.position.set(-0.32, 0.65, 0);
      this.rightShoulder.position.set(0.32, 0.65, 0);
      this.leftHip.position.set(-0.165, -0.06, 0);
      this.rightHip.position.set(0.165, -0.06, 0);

      // Sculpted hourglass pelvis & flared feminine hips
      const pelvisCore = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.28, 0.27, 14), silkUnderMat);
      pelvisCore.scale.set(1.08, 1.0, 0.88);
      pelvisCore.position.y = 0.02;
      this.baseGroups.pelvis.add(pelvisCore);
      for (const hs of [-0.155, 0.155]) {
        const hipCurve = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), silkUnderMat);
        hipCurve.scale.set(1.04, 1.08, 1.08);
        hipCurve.position.set(hs, -0.05, -0.03);
        this.baseGroups.pelvis.add(hipCurve);
      }

      // Dramatic narrow bare midriff waist with sculpted lower-ab/oblique taper
      const lowerWaist = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.165, 0.16, 14), skinMat);
      lowerWaist.scale.set(1.02, 1.0, 0.82);
      lowerWaist.position.y = 0.08;
      this.baseGroups.torso.add(lowerWaist);

      const upperWaist = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.142, 0.2, 14), skinMat);
      upperWaist.scale.set(1.04, 1.0, 0.82);
      upperWaist.position.y = 0.25;
      this.baseGroups.torso.add(upperWaist);

      // Sculpted ribcage, bare collarbones & contoured bust silhouette
      const ribcage = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.19, 0.26, 14), skinMat);
      ribcage.scale.set(1.1, 1.0, 0.84);
      ribcage.position.y = 0.46;
      this.baseGroups.torso.add(ribcage);

      const underBand = new THREE.Mesh(new THREE.CylinderGeometry(0.232, 0.205, 0.16, 14), silkUnderMat);
      underBand.scale.set(1.1, 1.0, 0.88);
      underBand.position.y = 0.47;
      this.baseGroups.torso.add(underBand);

      for (const bs of [-0.118, 0.118]) {
        const bust = new THREE.Mesh(new THREE.SphereGeometry(0.152, 14, 12), silkUnderMat);
        bust.scale.set(0.96, 0.94, 1.12);
        bust.position.set(bs, 0.48, 0.135);
        this.baseGroups.torso.add(bust);
      }

      // Exposed bare shoulders, clavicle ridge & slender neck
      const clavicle = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.22, 0.13, 14), skinMat);
      clavicle.scale.set(1.15, 1.0, 0.76);
      clavicle.position.y = 0.63;
      this.baseGroups.torso.add(clavicle);

      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.10, 0.17, 10), skinMat);
      neck.position.y = 0.77;
      this.baseGroups.torso.add(neck);

      this.buildDetailedHead(skinMat, hairMat, 0x8be8ff, 'valkyrie');

      // 2-Segment Slender Bare Arms + Hands
      const buildFemArm = (upperG: THREE.Group, foreG: THREE.Group, side: number) => {
        const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.098, 10, 8), skinMat);
        upperG.add(deltoid);
        const bicep = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.068, 0.34, 10), skinMat);
        bicep.position.y = -0.17;
        upperG.add(bicep);

        const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 8), skinMat);
        foreG.add(elbow);
        const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.052, 0.33, 10), skinMat);
        fore.position.y = -0.165;
        foreG.add(fore);

        const hand = this.buildDetailedHand(skinMat, 0.85, side);
        hand.position.y = -0.33;
        foreG.add(hand);
      };
      buildFemArm(this.baseGroups.leftUpperArm, this.baseGroups.leftForeArm, -1);
      buildFemArm(this.baseGroups.rightUpperArm, this.baseGroups.rightForeArm, 1);

      // 2-Segment Sculpted Bare Thighs, Knees & Slender Calves
      const buildFemLeg = (thighG: THREE.Group, shinG: THREE.Group) => {
        const thighTop = new THREE.Mesh(new THREE.SphereGeometry(0.148, 12, 10), skinMat);
        thighTop.scale.set(1.0, 1.15, 1.05);
        thighTop.position.y = -0.06;
        thighG.add(thighTop);
        const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.146, 0.096, 0.48, 12), skinMat);
        thigh.position.y = -0.25;
        thighG.add(thigh);

        const knee = new THREE.Mesh(new THREE.SphereGeometry(0.092, 10, 8), skinMat);
        shinG.add(knee);
        const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.062, 0.46, 12), skinMat);
        calf.position.y = -0.23;
        shinG.add(calf);
        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.25), silkUnderMat);
        foot.position.set(0, -0.49, 0.05);
        shinG.add(foot);
      };
      buildFemLeg(this.baseGroups.leftThigh, this.baseGroups.leftShin);
      buildFemLeg(this.baseGroups.rightThigh, this.baseGroups.rightShin);
      return;
    }

    // === SCULPTED MASCULINE ANATOMY (Distinct Athletic Samurai vs Broad Heroic Knight) ===
    const isKnight = classId === 'knight';
    const skinMat = new THREE.MeshStandardMaterial({
      color: isKnight ? 0xe4cbb5 : 0xe0c4ab,
      emissive: 0x241911,
      emissiveIntensity: 0.18,
      roughness: 0.6,
    });
    const underTunicMat = new THREE.MeshStandardMaterial({
      color: isKnight ? 0x56647a : 0x3b485e,
      emissive: 0x101622,
      emissiveIntensity: 0.16,
      roughness: 0.76,
    });
    const accentWrapMat = new THREE.MeshStandardMaterial({
      color: isKnight ? 0x7d4c32 : 0xa63838,
      emissive: 0x1f0e0e,
      emissiveIntensity: 0.15,
      roughness: 0.72,
    });
    const trouserMat = new THREE.MeshStandardMaterial({
      color: isKnight ? 0x3c4759 : 0x2a3547,
      roughness: 0.84,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: isKnight ? 0x544438 : 0x222834,
      emissive: 0x0c0e14,
      emissiveIntensity: 0.12,
      roughness: 0.82,
    });

    const broadness = isKnight ? 1.12 : 0.98;
    this.leftShoulder.position.set(-0.41 * broadness, 0.67, 0);
    this.rightShoulder.position.set(0.41 * broadness, 0.67, 0);
    this.leftHip.position.set(-0.175 * broadness, -0.07, 0);
    this.rightHip.position.set(0.175 * broadness, -0.07, 0);

    // Sculpted Pelvis + Martial Sash / Leather Sword Belt
    const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * broadness, 0.26 * broadness, 0.26, 12), trouserMat);
    this.baseGroups.pelvis.add(hips);
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.265 * broadness, 0.265 * broadness, 0.11, 12), accentWrapMat);
    belt.position.y = 0.09;
    this.baseGroups.pelvis.add(belt);

    // Sculpted Contoured V-Torso (Abs + Pectorals + Broad Shoulders + Neck)
    const torsoCore = new THREE.Mesh(createContouredTorsoGeo(broadness, 0.84, 0.72), underTunicMat);
    torsoCore.position.y = 0.36;
    this.baseGroups.torso.add(torsoCore);

    // Rounded Pectoral reliefs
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

    // 2-Segment Muscular Arms + Hands
    const buildMaleArm = (upperG: THREE.Group, foreG: THREE.Group, side: number) => {
      const delt = new THREE.Mesh(new THREE.SphereGeometry(0.13 * broadness, 10, 8), underTunicMat);
      upperG.add(delt);
      const bicep = new THREE.Mesh(
        new THREE.CylinderGeometry(0.105 * broadness, 0.09 * broadness, 0.35, 9),
        underTunicMat
      );
      bicep.position.y = -0.175;
      upperG.add(bicep);

      const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.088 * broadness, 8, 8), underTunicMat);
      foreG.add(elbow);
      const fore = new THREE.Mesh(
        new THREE.CylinderGeometry(0.088 * broadness, 0.072 * broadness, 0.33, 9),
        skinMat
      );
      fore.position.y = -0.165;
      foreG.add(fore);

      const hand = this.buildDetailedHand(skinMat, 1.05 * broadness, side);
      hand.position.y = -0.33;
      foreG.add(hand);
    };
    buildMaleArm(this.baseGroups.leftUpperArm, this.baseGroups.leftForeArm, -1);
    buildMaleArm(this.baseGroups.rightUpperArm, this.baseGroups.rightForeArm, 1);

    // 2-Segment Athletic Legs + Boots/Sandals
    const buildMaleLeg = (thighG: THREE.Group, shinG: THREE.Group) => {
      const thigh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.145 * broadness, 0.115 * broadness, 0.5, 10),
        trouserMat
      );
      thigh.position.y = -0.25;
      thighG.add(thigh);

      const knee = new THREE.Mesh(new THREE.SphereGeometry(0.11 * broadness, 8, 8), trouserMat);
      shinG.add(knee);
      const shin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11 * broadness, 0.085 * broadness, 0.46, 10),
        trouserMat
      );
      shin.position.y = -0.23;
      shinG.add(shin);
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.14, 0.3), hairMat);
      boot.position.set(0, -0.49, 0.05);
      shinG.add(boot);
    };
    buildMaleLeg(this.baseGroups.leftThigh, this.baseGroups.leftShin);
    buildMaleLeg(this.baseGroups.rightThigh, this.baseGroups.rightShin);
  }

  private makeMat(spec: ItemVisualSpec, useAccent = false, metalness = 0.55): THREE.MeshStandardMaterial {
    const tex = getWorldTextures().armorPlate;
    const baseHex = useAccent ? spec.accentColor : spec.primaryColor;
    const c = new THREE.Color(baseHex);
    const emissiveHex = spec.emissiveColor ?? c.clone().multiplyScalar(0.18).getHex();
    return new THREE.MeshStandardMaterial({
      color: baseHex,
      map: metalness > 0.35 ? tex : null,
      roughness: 0.32,
      metalness,
      emissive: emissiveHex,
      emissiveIntensity: spec.emissiveColor ? 0.45 : 0.18,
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
              new THREE.BoxGeometry(0.05, 0.38 - w * 0.06, 0.14),
              w === 0 ? pMat : aMat
            );
            feather.position.set(side * (0.26 + w * 0.06), 0.44 + w * 0.09, -0.02 - w * 0.06);
            feather.rotation.z = -side * (0.55 + w * 0.2);
            feather.rotation.x = -0.35;
            this.slotAnchors.head.add(feather);
          }
        }
        if (v.style === 'wingedHelm') {
          for (const side of [-0.19, 0.19]) {
            const guard = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.14), pMat);
            guard.position.set(side, 0.2, 0.08);
            this.slotAnchors.head.add(guard);
          }
        }
      } else if (v.style === 'kasa') {
        const kasaGroup = new THREE.Group();
        kasaGroup.position.set(0, 0.31, -0.02);
        kasaGroup.rotation.x = -0.08;
        const cone = new THREE.Mesh(createWovenKasaGeo(0.56, 0.24), pMat);
        kasaGroup.add(cone);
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
        const menpo = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.16, 0.24), pMat);
        menpo.position.set(0, 0.13, 0.16);
        this.slotAnchors.head.add(menpo);
        for (const side of [-1, 1]) {
          const hornBase = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.34, 0.06), aMat);
          hornBase.position.set(side * 0.16, 0.58, 0.25);
          hornBase.rotation.z = -side * 0.45;
          this.slotAnchors.head.add(hornBase);
          const hornTip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34, 5), aMat);
          hornTip.position.set(side * 0.33, 0.78, 0.25);
          hornTip.rotation.z = -side * 0.22;
          this.slotAnchors.head.add(hornTip);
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
          const tail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.04), aMat);
          tail.position.set(side, 0.11, -0.29);
          tail.rotation.x = 0.42;
          this.slotAnchors.head.add(tail);
        }
      } else if (v.style === 'greatHelm') {
        const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.29, 0.54, 12), pMat);
        helm.position.y = 0.28;
        this.slotAnchors.head.add(helm);
        const crown = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.2, 12), pMat);
        crown.position.y = 0.63;
        this.slotAnchors.head.add(crown);
        const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.42, 0.08), aMat);
        crossV.position.set(0, 0.27, 0.26);
        this.slotAnchors.head.add(crossV);
        const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.08), aMat);
        crossH.position.set(0, 0.33, 0.26);
        this.slotAnchors.head.add(crossH);
        const plumeBase = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.3, 0.65), aMat);
        plumeBase.position.set(0, 0.69, -0.14);
        plumeBase.rotation.x = -0.32;
        this.slotAnchors.head.add(plumeBase);
        const plumeTail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.38, 0.22), aMat);
        plumeTail.position.set(0, 0.48, -0.46);
        plumeTail.rotation.x = 0.25;
        this.slotAnchors.head.add(plumeTail);
      } else if (v.style === 'circlet') {
        const crown = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.045, 8, 18), aMat);
        crown.rotation.x = Math.PI / 2;
        crown.position.y = 0.37;
        this.slotAnchors.head.add(crown);
        for (let s = 0; s < 5; s++) {
          const ang = ((s - 2) / 5) * Math.PI * 0.9;
          const spike = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.24, 4), aMat);
          spike.position.set(Math.sin(ang) * 0.25, 0.49, Math.cos(ang) * 0.25);
          this.slotAnchors.head.add(spike);
        }
      } else {
        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.29, 12, 10), pMat);
        dome.position.y = 0.35;
        this.slotAnchors.head.add(dome);
        const visor = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.34, 4), pMat);
        visor.rotation.x = Math.PI / 2;
        visor.rotation.y = Math.PI / 4;
        visor.position.set(0, 0.25, 0.22);
        this.slotAnchors.head.add(visor);
        const tail = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.38), aMat);
        tail.position.set(0, 0.18, -0.24);
        tail.rotation.x = 0.45;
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

        const lowerV = new THREE.Mesh(new THREE.ConeGeometry(0.175, 0.19, 4), aMat);
        lowerV.rotation.x = Math.PI;
        lowerV.rotation.y = Math.PI / 4;
        lowerV.position.set(0, 0.31, 0.145);
        this.slotAnchors.chest.add(lowerV);

        const choker = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.024, 6, 16), aMat);
        choker.rotation.x = Math.PI / 2;
        choker.position.y = 0.73;
        this.slotAnchors.chest.add(choker);
      } else if (v.style === 'oyoroi') {
        const cuirass = new THREE.Mesh(createContouredTorsoGeo(1.06, 0.94, 0.72), pMat);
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
        const tassets: [number, number, number][] = [
          [0, 0.26, 0],
          [0, -0.26, 0],
          [-0.34, 0, Math.PI / 2],
          [0.34, 0, Math.PI / 2],
        ];
        for (const [tx, tz, ry] of tassets) {
          const panel = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.07), pMat);
          panel.position.set(tx, -0.06, tz);
          panel.rotation.y = ry;
          this.slotAnchors.chest.add(panel);
        }
      } else if (v.style === 'plateCuirass') {
        const chest = new THREE.Mesh(createContouredTorsoGeo(1.16, 0.98, 0.75), pMat);
        chest.position.y = 0.40;
        this.slotAnchors.chest.add(chest);
        const gorget = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.16, 12), aMat);
        gorget.position.y = 0.78;
        this.slotAnchors.chest.add(gorget);
        const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.46, 0.07), aMat);
        crossV.position.set(0, 0.43, 0.29);
        this.slotAnchors.chest.add(crossV);
        const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.10, 0.07), aMat);
        crossH.position.set(0, 0.5, 0.29);
        this.slotAnchors.chest.add(crossH);
        const fauld = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 0.32, 14), pMat);
        fauld.scale.set(1.06, 1.0, 0.86);
        fauld.position.y = -0.05;
        this.slotAnchors.chest.add(fauld);
      } else {
        const robe = new THREE.Mesh(createContouredTorsoGeo(1.04, 0.92, 0.74), pMat);
        robe.position.y = 0.37;
        this.slotAnchors.chest.add(robe);
        const lapelL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.52, 0.05), aMat);
        lapelL.position.set(-0.09, 0.47, 0.25);
        lapelL.rotation.z = -0.35;
        this.slotAnchors.chest.add(lapelL);
        const lapelR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.52, 0.05), aMat);
        lapelR.position.set(0.09, 0.47, 0.25);
        lapelR.rotation.z = 0.35;
        this.slotAnchors.chest.add(lapelR);
        const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.28, 0.14, 14), aMat);
        belt.scale.set(1.06, 1.0, 0.88);
        belt.position.y = 0.07;
        this.slotAnchors.chest.add(belt);
      }
    }

    // 3. SHOULDERS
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
              new THREE.BoxGeometry(0.34 - f * 0.04, 0.07, 0.14),
              f === 0 ? aMat : pMat
            );
            wing.position.set(side * (0.15 + f * 0.03), 0.11 - f * 0.05, -0.04 - f * 0.05);
            wing.rotation.z = side * (0.38 - f * 0.14);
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
            const plate = new THREE.Mesh(
              new THREE.BoxGeometry(0.13, 0.13, 0.44),
              i === 0 ? aMat : pMat
            );
            plate.position.set(side * (0.14 + i * 0.025), 0.04 - i * 0.11, 0);
            plate.rotation.z = side * 0.2;
            g.add(plate);
          }
          return g;
        };
        this.slotAnchors.leftShoulder.add(buildSode(-1));
        this.slotAnchors.rightShoulder.add(buildSode(1));
      } else {
        const buildPauldron = (side: number) => {
          const g = new THREE.Group();
          const dome = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), pMat);
          dome.scale.set(1.22, 0.92, 1.18);
          dome.position.set(side * 0.11, 0.06, 0);
          g.add(dome);
          const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.26, 0.46), aMat);
          ridge.position.set(side * 0.14, 0.2, 0);
          ridge.rotation.z = -side * 0.35;
          g.add(ridge);
          const trim = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.04, 6, 14), aMat);
          trim.rotation.y = Math.PI / 2;
          trim.position.set(side * 0.19, -0.05, 0);
          g.add(trim);
          return g;
        };
        this.slotAnchors.leftShoulder.add(buildPauldron(-1));
        this.slotAnchors.rightShoulder.add(buildPauldron(1));
      }
    }

    // 4. HANDS / FOREARM GAUNTLETS (mounted directly on articulated ForeArm!)
    const handsItem = loadout.hands ? ITEMS_CATALOG[loadout.hands] : null;
    if (handsItem?.visual) {
      const v = handsItem.visual;
      const pMat = this.makeMat(v, false, 0.76);
      const aMat = this.makeMat(v, true, 0.7);
      const isSlim = v.style === 'valkyrieBracers';
      const makeForeArmArmor = () => {
        const g = new THREE.Group();
        const sleeve = new THREE.Mesh(
          new THREE.CylinderGeometry(isSlim ? 0.086 : 0.115, isSlim ? 0.07 : 0.095, 0.32, 10),
          pMat
        );
        sleeve.position.y = -0.16;
        g.add(sleeve);
        const cuff = new THREE.Mesh(
          new THREE.TorusGeometry(isSlim ? 0.09 : 0.122, 0.025, 6, 12),
          aMat
        );
        cuff.rotation.x = Math.PI / 2;
        cuff.position.y = -0.02;
        g.add(cuff);
        if (!isSlim) {
          const couter = new THREE.Mesh(new THREE.SphereGeometry(0.105, 8, 8), aMat);
          couter.position.set(0, 0.02, -0.04);
          g.add(couter);
          const gauntletHand = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.12), pMat);
          gauntletHand.position.y = -0.35;
          g.add(gauntletHand);
        }
        return g;
      };
      this.slotAnchors.leftForeArm.add(makeForeArmArmor());
      this.slotAnchors.rightForeArm.add(makeForeArmArmor());
    }

    // 5. LEGS (mounted directly on articulated Thigh & Shin!)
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

        for (const side of [-1, 1]) {
          const sideTasset = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.34, 0.28), aMat);
          sideTasset.position.set(side * 0.29, -0.1, -0.02);
          sideTasset.rotation.z = side * 0.24;
          this.slotAnchors.pelvisGear.add(sideTasset);
        }
        const rearTail = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.56, 0.06), aMat);
        rearTail.position.set(0, -0.24, -0.23);
        rearTail.rotation.x = 0.16;
        this.slotAnchors.pelvisGear.add(rearTail);

        // Thigh-high boot cuff sits right above the knee leaving upper bare thigh exposed!
        const addBoot = (thighA: THREE.Group, shinA: THREE.Group) => {
          const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.025, 6, 14), aMat);
          cuff.rotation.x = Math.PI / 2;
          cuff.position.y = -0.38;
          thighA.add(cuff);
          const upperBoot = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.1, 0.14, 10), pMat);
          upperBoot.position.y = -0.44;
          thighA.add(upperBoot);

          const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.108, 10, 8), aMat);
          kneeCap.position.set(0, 0, 0.04);
          shinA.add(kneeCap);
          const shinBoot = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.078, 0.46, 12), pMat);
          shinBoot.position.y = -0.23;
          shinA.add(shinBoot);
          const sabaton = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.13, 0.28), pMat);
          sabaton.position.set(0, -0.49, 0.05);
          shinA.add(sabaton);
        };
        addBoot(this.slotAnchors.leftThigh, this.slotAnchors.leftShin);
        addBoot(this.slotAnchors.rightThigh, this.slotAnchors.rightShin);
      } else if (v.style === 'hakamaSuneate') {
        const addHakama = (thighA: THREE.Group, shinA: THREE.Group) => {
          const hakama = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 0.52, 10), pMat);
          hakama.position.y = -0.26;
          thighA.add(hakama);
          const kneePad = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.14, 0.14), aMat);
          kneePad.position.set(0, 0.02, 0.08);
          shinA.add(kneePad);
          const suneate = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.105, 0.44, 10), aMat);
          suneate.position.y = -0.24;
          shinA.add(suneate);
        };
        addHakama(this.slotAnchors.leftThigh, this.slotAnchors.leftShin);
        addHakama(this.slotAnchors.rightThigh, this.slotAnchors.rightShin);
      } else {
        const addGreave = (thighA: THREE.Group, shinA: THREE.Group) => {
          const cuisse = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.138, 0.48, 10), pMat);
          cuisse.position.y = -0.25;
          thighA.add(cuisse);
          const poleyn = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8), aMat);
          poleyn.position.set(0, 0, 0.06);
          shinA.add(poleyn);
          const greave = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.108, 0.45, 10), pMat);
          greave.position.y = -0.24;
          shinA.add(greave);
          const sabaton = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.15, 0.34), pMat);
          sabaton.position.set(0, -0.49, 0.06);
          shinA.add(sabaton);
        };
        addGreave(this.slotAnchors.leftThigh, this.slotAnchors.leftShin);
        addGreave(this.slotAnchors.rightThigh, this.slotAnchors.rightShin);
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
            const rib = new THREE.Mesh(new THREE.BoxGeometry(0.14 - s * 0.02, 0.42, 0.04), s === 3 ? aMat : pMat);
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
        const segLen = v.style === 'heraldicCape' ? 0.52 : 0.46;
        for (let s = 0; s < segCount; s++) {
          const segPivot = new THREE.Group();
          segPivot.position.set(0, s === 0 ? 0.72 : -segLen, s === 0 ? -0.26 : 0);
          const w = 0.76 + s * 0.09;
          const panel = new THREE.Mesh(new THREE.BoxGeometry(w, segLen + 0.04, 0.07), pMat);
          panel.position.y = -segLen / 2;
          segPivot.add(panel);
          if (s === segCount - 1) {
            const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, 0.12, 0.08), aMat);
            trim.position.y = -segLen + 0.06;
            segPivot.add(trim);
          }
          parent.add(segPivot);
          this.capeSegments.push(segPivot);
          parent = segPivot;
        }
      }
    }

    // 7. MAIN HAND WEAPON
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
        const spearHead = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.76, 4), bladeMat);
        spearHead.rotation.x = Math.PI / 2;
        spearHead.position.z = 2.42;
        weapon.add(spearHead);
        for (const ws of [-1, 1]) {
          const wingGuard = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.07, 0.18), hiltMat);
          wingGuard.position.set(ws * 0.19, 0, 2.02);
          wingGuard.rotation.y = ws * 0.45;
          weapon.add(wingGuard);
        }
      } else if (v.style === 'katana' || v.style === 'odachi') {
        const isOdachi = v.style === 'odachi';
        const handleLen = isOdachi ? 0.56 : 0.42;
        const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, handleLen, 7), hiltMat);
        handle.rotation.x = Math.PI / 2;
        handle.position.z = -0.05;
        weapon.add(handle);
        const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.045, 12), hiltMat);
        tsuba.rotation.x = Math.PI / 2;
        tsuba.position.z = handleLen * 0.5;
        weapon.add(tsuba);
        const segL = isOdachi ? 0.8 : 0.58;
        for (let b = 0; b < 3; b++) {
          const seg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.125 - b * 0.015, segL), bladeMat);
          seg.position.set(0, 0.02 + b * b * 0.035, handleLen * 0.5 + 0.04 + (b + 0.5) * segL);
          seg.rotation.x = -b * 0.07;
          weapon.add(seg);
        }
        const saya = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, isOdachi ? 1.88 : 1.42, 7), hiltMat);
        saya.rotation.x = Math.PI * 0.62;
        saya.position.set(-0.36, -0.04, -0.25);
        this.slotAnchors.hipScabbard.add(saya);
      } else if (v.style === 'warhammer') {
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.4, 7), hiltMat);
        shaft.rotation.x = Math.PI / 2;
        shaft.position.z = 0.85;
        weapon.add(shaft);
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.36, 0.36), bladeMat);
        head.position.z = 1.94;
        weapon.add(head);
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.46, 5), hiltMat);
        spike.rotation.x = Math.PI / 2;
        spike.position.z = 2.24;
        weapon.add(spike);
      } else {
        const isClaymore = v.style === 'claymore';
        const len = isClaymore ? 2.2 : 1.6;
        const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, isClaymore ? 0.56 : 0.42, 7), hiltMat);
        handle.rotation.x = Math.PI / 2;
        handle.position.z = -0.06;
        weapon.add(handle);
        const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), hiltMat);
        pommel.position.z = -0.34;
        weapon.add(pommel);
        const guard = new THREE.Mesh(new THREE.BoxGeometry(isClaymore ? 0.66 : 0.5, 0.09, 0.1), hiltMat);
        guard.position.z = 0.18;
        weapon.add(guard);
        const blade = new THREE.Mesh(new THREE.BoxGeometry(isClaymore ? 0.18 : 0.14, 0.065, len), bladeMat);
        blade.position.z = 0.2 + len / 2;
        weapon.add(blade);
        const tip = new THREE.Mesh(new THREE.ConeGeometry(isClaymore ? 0.12 : 0.09, 0.3, 4), bladeMat);
        tip.rotation.x = Math.PI / 2;
        tip.position.z = 0.2 + len + 0.13;
        weapon.add(tip);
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
          const wing = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 0.18), aMat);
          wing.position.set(-0.04, 0.25, ws * 0.38);
          wing.rotation.x = ws * 0.45;
          buckler.add(wing);
        }
        buckler.position.set(-0.1, 0, 0.06);
        this.slotAnchors.offHand.add(buckler);
      } else if (v.style === 'kiteShield' || v.style === 'towerShield') {
        const isTower = v.style === 'towerShield';
        const shield = new THREE.Group();
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(0.11, isTower ? 1.26 : 1.0, isTower ? 0.78 : 0.64),
          pMat
        );
        shield.add(body);
        const rim = new THREE.Mesh(
          new THREE.BoxGeometry(0.13, isTower ? 1.32 : 1.06, isTower ? 0.84 : 0.7),
          aMat
        );
        rim.scale.set(0.65, 1, 1);
        rim.position.x = 0.02;
        shield.add(rim);
        const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.15, isTower ? 1.0 : 0.74, 0.12), aMat);
        shield.add(crossV);
        const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.12, isTower ? 0.58 : 0.46), aMat);
        crossH.position.y = 0.14;
        shield.add(crossH);
        shield.position.set(-0.14, 0, 0.06);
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
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, 0.98), pMat);
        blade.position.set(0, -0.06, 0.48);
        this.slotAnchors.offHand.add(blade);
        const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.045, 8), aMat);
        guard.rotation.x = Math.PI / 2;
        guard.position.set(0, -0.06, 0.03);
        this.slotAnchors.offHand.add(guard);
      }
    }
  }

  public update(dt: number, time: number, anim: CharacterAnimState): void {
    const moving = anim.moveSpeed > 0.25;
    const strideFreq = anim.isMounted ? 9.5 : 9.0;
    const stride = moving ? Math.sin(time * strideFreq) : 0;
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
      this.pelvis.position.y = 0.8;
      this.pelvis.rotation.z = 0;
      this.torso.rotation.x = moving ? 0.16 : 0.04;
      this.leftHip.rotation.set(-0.62, 0, -0.4);
      this.rightHip.rotation.set(-0.62, 0, 0.4);
      this.leftKnee.rotation.x = 0.58;
      this.rightKnee.rotation.x = 0.58;
      this.leftShoulder.rotation.set(-0.48, 0.22, 0.06);
      this.leftElbow.rotation.x = -0.52;
      this.rightShoulder.rotation.set(-0.2 + Math.sin(time * 3.0) * 0.05, 0, -0.14);
      this.rightElbow.rotation.x = -0.35;
    } else {
      this.pelvis.position.y = 1.1 + (moving ? Math.abs(stride) * 0.08 : Math.sin(time * 2.4) * 0.024);
      this.pelvis.rotation.z = isFem
        ? moving
          ? stride * 0.09
          : Math.sin(time * 1.8) * 0.04
        : 0;
      this.torso.rotation.x = moving ? 0.12 : 0;

      // Naturalistic 2-segment stride with real knee flexion!
      this.leftHip.rotation.set(stride * 0.72, 0, 0);
      this.rightHip.rotation.set(-stride * 0.72, 0, 0);
      this.leftKnee.rotation.x = moving ? Math.max(0, -stride) * 0.85 : 0.06;
      this.rightKnee.rotation.x = moving ? Math.max(0, stride) * 0.85 : 0.06;

      // Naturalistic 2-segment arm swing & combat guard elbow bend
      this.leftShoulder.rotation.set(-stride * 0.52 - 0.1, 0, 0.08);
      this.leftElbow.rotation.x = moving ? -0.38 - Math.max(0, stride) * 0.3 : -0.32;
      this.rightShoulder.rotation.set(stride * 0.42 - 0.18, 0, -0.1);
      this.rightElbow.rotation.x = moving ? -0.36 - Math.max(0, -stride) * 0.28 : -0.42;
    }

    if (anim.attackTimer > 0 && anim.attackDuration > 0) {
      const p = 1.0 - anim.attackTimer / anim.attackDuration;
      if (anim.attackStyle === 'spin') {
        this.torso.rotation.y = p * Math.PI * 2;
        this.rightShoulder.rotation.set(-1.35, 0, -1.2);
        this.rightElbow.rotation.x = -0.15;
        this.leftShoulder.rotation.set(-1.1, 0, 1.1);
        this.leftElbow.rotation.x = -0.25;
      } else if (anim.attackStyle === 'cast') {
        const lift = Math.sin(p * Math.PI);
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
        const swing = Math.sin(p * Math.PI);
        this.torso.rotation.y = (0.5 - p) * 1.45;
        this.rightShoulder.rotation.set(-1.6 * swing - 0.35, -0.95 * swing + 0.45, -0.58);
        this.rightElbow.rotation.x = -0.2;
      }
    } else {
      this.torso.rotation.y = THREE.MathUtils.lerp(this.torso.rotation.y, 0, Math.min(1, dt * 12));
    }

    const windSpeed = anim.moveSpeed * 0.065 + 0.14;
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
      this.bannerPivot.rotation.x = Math.min(0.28, anim.moveSpeed * 0.026);
    }
  }
}
