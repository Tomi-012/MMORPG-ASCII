import * as THREE from 'three';
import { CLASS_PRESETS } from '../data/classes';
import { ITEMS_CATALOG } from '../data/items';
import { ClassId } from '../data/types';
import { getWorldTextures } from '../world/ProceduralTextures';

interface ArticulatedLeg {
  upper: THREE.Group;
  lower: THREE.Group;
  pastern: THREE.Group;
  isHind: boolean;
}

interface BarrelProfile {
  centerY: number;
  rx: number;
  ry: number;
}

/**
 * Evaluates smooth organic cross-section of a horse's barrel along Z (-1.08 croup to +1.08 chest).
 * Shared by both the sculpted coat body and form-fitting curved saddles, aori flaps & barding.
 */
function sampleBarrelProfile(z: number): BarrelProfile {
  const t = THREE.MathUtils.clamp((z + 1.08) / 2.16, 0, 1);

  // Tapered nose & tail end caps
  const endTaper = Math.sin(t * Math.PI);
  const endCap = Math.pow(endTaper, 0.34);

  // Smooth anatomical center-line Y: raised croup -> dipped saddle spine -> high withers
  const croupLift = Math.exp(-Math.pow((t - 0.18) / 0.18, 2)) * 0.11;
  const saddleDip = -Math.exp(-Math.pow((t - 0.52) / 0.18, 2)) * 0.055;
  const withersRise = Math.exp(-Math.pow((t - 0.78) / 0.15, 2)) * 0.14;
  const centerY = 0.04 + croupLift + saddleDip + withersRise;

  // Width (rx) & Depth (ry): muscular chest & haunches, tucked waist/flank
  const ribBulge = Math.sin(t * Math.PI) * 0.08;
  const chestBroad = Math.exp(-Math.pow((t - 0.80) / 0.18, 2)) * 0.09;
  const haunchBroad = Math.exp(-Math.pow((t - 0.20) / 0.18, 2)) * 0.09;
  const flankTuck = -Math.exp(-Math.pow((t - 0.36) / 0.14, 2)) * 0.045;

  const rx = (0.31 + ribBulge + chestBroad * 0.7 + haunchBroad * 0.75 + flankTuck * 0.4) * endCap;
  const ry = (0.38 + ribBulge + chestBroad * 0.9 + haunchBroad * 0.85 + flankTuck) * endCap;

  return { centerY, rx, ry };
}

function createEquineBarrelGeo(): THREE.BufferGeometry {
  const zSegs = 28;
  const radSegs = 24;
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= zSegs; i++) {
    const t = i / zSegs;
    const z = -1.08 + t * 2.16;
    const prof = sampleBarrelProfile(z);

    for (let j = 0; j <= radSegs; j++) {
      const theta = (j / radSegs) * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      // Slight dorsal crest roundness + deeper brisket bulge underneath chest
      const keel = cosT < -0.2 && t > 0.55 ? (-cosT - 0.2) * 0.08 * (t - 0.4) : 0;
      const px = sinT * prof.rx;
      const py = prof.centerY + cosT * prof.ry - keel;
      pos.push(px, py, z);
      uvs.push(j / radSegs, t);
    }
  }

  const stride = radSegs + 1;
  for (let i = 0; i < zSegs; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      idx.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function createEquineNeckGeo(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.10, -0.14),
    new THREE.Vector3(0, 0.18, 0.10),
    new THREE.Vector3(0, 0.50, 0.30),
    new THREE.Vector3(0, 0.80, 0.44),
  ]);
  const rings = 14;
  const radSegs = 16;
  const pts = curve.getPoints(rings);
  const tangs = pts.map((_, i) => curve.getTangent(i / rings).normalize());

  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const right = new THREE.Vector3(1, 0, 0);
  const up = new THREE.Vector3();

  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    up.crossVectors(tangs[i], right).normalize();
    const rx = THREE.MathUtils.lerp(0.28, 0.13, Math.pow(t, 0.85));
    const ry = THREE.MathUtils.lerp(0.39, 0.185, Math.pow(t, 0.85));

    for (let j = 0; j <= radSegs; j++) {
      const th = (j / radSegs) * Math.PI * 2;
      // Arched crest taper along the top edge of the neck
      const topPinch = Math.cos(th) > 0.35 ? 0.82 : 1.0;
      const x = Math.sin(th) * rx * topPinch;
      const dUp = Math.cos(th) * ry;
      const p = pts[i].clone().addScaledVector(up, dUp);
      p.x += x;
      pos.push(p.x, p.y, p.z);
      uvs.push(j / radSegs, t);
    }
  }

  const stride = radSegs + 1;
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      idx.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function createEquineHeadGeo(): THREE.BufferGeometry {
  // Smooth organic loft along slanted equine facial profile (poll -> brow -> jowl -> nasal bridge -> muzzle)
  const rings: { center: THREE.Vector3; forward: THREE.Vector3; rx: number; ry: number }[] = [
    { center: new THREE.Vector3(0, 0.84, 0.36), forward: new THREE.Vector3(0, -0.45, 0.89).normalize(), rx: 0.05, ry: 0.05 },
    { center: new THREE.Vector3(0, 0.82, 0.44), forward: new THREE.Vector3(0, -0.48, 0.88).normalize(), rx: 0.155, ry: 0.175 },
    { center: new THREE.Vector3(0, 0.74, 0.56), forward: new THREE.Vector3(0, -0.56, 0.83).normalize(), rx: 0.175, ry: 0.215 },
    { center: new THREE.Vector3(0, 0.62, 0.72), forward: new THREE.Vector3(0, -0.58, 0.81).normalize(), rx: 0.135, ry: 0.165 },
    { center: new THREE.Vector3(0, 0.50, 0.88), forward: new THREE.Vector3(0, -0.58, 0.81).normalize(), rx: 0.105, ry: 0.125 },
    { center: new THREE.Vector3(0, 0.41, 1.00), forward: new THREE.Vector3(0, -0.56, 0.83).normalize(), rx: 0.095, ry: 0.105 },
    { center: new THREE.Vector3(0, 0.37, 1.04), forward: new THREE.Vector3(0, -0.55, 0.84).normalize(), rx: 0.035, ry: 0.035 },
  ];

  const radSegs = 16;
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const right = new THREE.Vector3(1, 0, 0);
  const up = new THREE.Vector3();

  for (let i = 0; i < rings.length; i++) {
    const r = rings[i];
    up.crossVectors(r.forward, right).normalize();

    for (let j = 0; j <= radSegs; j++) {
      const th = (j / radSegs) * Math.PI * 2;
      const cosT = Math.cos(th);
      const sinT = Math.sin(th);
      // Narrower dorsal bridge, wider cheek jowl at ring 2
      const ridgePinch = cosT > 0.3 && i >= 2 && i <= 4 ? 0.78 : 1.0;
      const p = r.center
        .clone()
        .addScaledVector(up, cosT * r.ry)
        .addScaledVector(right, sinT * r.rx * ridgePinch);
      pos.push(p.x, p.y, p.z);
      uvs.push(j / radSegs, i / (rings.length - 1));
    }
  }

  const stride = radSegs + 1;
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      idx.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a form-fitting curved cloth/armor shell wrapping cleanly around the horse's barrel
 * so saddles, aori flaps, and knights' caparisons drape organically instead of forming square bricks.
 */
function createBarrelDrapeGeo(
  zStart: number,
  zEnd: number,
  maxAngleRad: number,
  offset: number,
  zSegs = 12,
  aSegs = 14
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= zSegs; i++) {
    const t = i / zSegs;
    const z = THREE.MathUtils.lerp(zStart, zEnd, t);
    const prof = sampleBarrelProfile(z);

    for (let j = 0; j <= aSegs; j++) {
      const aFrac = j / aSegs;
      const theta = (aFrac - 0.5) * 2 * maxAngleRad; // 0 = spine ridge
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const px = sinT * (prof.rx + offset);
      const py = prof.centerY + cosT * (prof.ry + offset);
      pos.push(px, py, z);
      uvs.push(aFrac, t);
    }
  }

  const stride = aSegs + 1;
  for (let i = 0; i < zSegs; i++) {
    for (let j = 0; j < aSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      idx.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a curved collar / chest breastplate wrapping horizontally across the chest front.
 */
function createChestCollarGeo(yCenter: number, halfHeight: number, radiusOffset: number): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(0.45 + radiusOffset, 0.42 + radiusOffset, halfHeight * 2, 16, 1, true, -Math.PI * 0.46, Math.PI * 0.92);
  geo.translate(0, yCenter, 0.72);
  geo.scale(0.96, 1.0, 1.08);
  return geo;
}

/**
 * Sculpted Organic Companion Warhorse / Samurai Steed (Reference 1):
 * - Smooth muscular barrel torso via parametric lofting (Chest, Withers, Saddle dip, Croup)
 * - Arched swan neck, sculpted organic tapered head, nostrils, ears & glossy eyes
 * - Curved multi-strand mane hairlocks & 4-segment flowing horsehair tail
 * - 3-segment articulated equine front & hind legs (Shoulder/Haunch -> Knee/Hock -> Cannon -> Pastern -> Hoof)
 * - Contoured form-fitting saddles, harnesses & barding wrapping naturally around the equine coat
 */
export class HorseRig {
  public static readonly BASE_SCALE = 1.24;
  public root: THREE.Group;
  public saddleAnchor: THREE.Group;
  private bodyGroup: THREE.Group;
  private neckGroup: THREE.Group;
  private leftEar: THREE.Mesh;
  private rightEar: THREE.Mesh;
  private maneStrands: THREE.Mesh[] = [];
  private tailSegments: THREE.Group[] = [];
  private legs: ArticulatedLeg[];
  private bardingAnchor: THREE.Group;
  private headBardingAnchor: THREE.Group;

  private coatMat: THREE.MeshStandardMaterial;
  private underbellyMat: THREE.MeshStandardMaterial;
  private maneMat: THREE.MeshStandardMaterial;
  private hoofMat: THREE.MeshStandardMaterial;
  private bardingMatCache = new Map<string, THREE.MeshStandardMaterial>();
  private smoothSpeed = 0;
  private gaitPhase = 0;

  constructor() {
    this.root = new THREE.Group();

    this.coatMat = new THREE.MeshStandardMaterial({
      color: 0xe2ebf5,
      emissive: 0x18212b,
      emissiveIntensity: 0.16,
      roughness: 0.44,
      metalness: 0.08,
    });
    this.underbellyMat = new THREE.MeshStandardMaterial({
      color: 0x9aa8b8,
      emissive: 0x10151d,
      emissiveIntensity: 0.14,
      roughness: 0.62,
    });
    this.maneMat = new THREE.MeshStandardMaterial({
      color: 0x262c38,
      roughness: 0.82,
    });
    this.hoofMat = new THREE.MeshStandardMaterial({
      color: 0x1a1e26,
      roughness: 0.58,
    });

    // Main muscular equine body (~1.42m above ground)
    this.bodyGroup = new THREE.Group();
    this.bodyGroup.position.y = 1.42;
    this.root.add(this.bodyGroup);

    const barrelMesh = new THREE.Mesh(createEquineBarrelGeo(), this.coatMat);
    this.bodyGroup.add(barrelMesh);

    // Sculpted Arched Neck & Organic Tapered Equine Head
    this.neckGroup = new THREE.Group();
    this.neckGroup.position.set(0, 0.24, 0.80);
    this.bodyGroup.add(this.neckGroup);

    const neckMesh = new THREE.Mesh(createEquineNeckGeo(), this.coatMat);
    this.neckGroup.add(neckMesh);

    const headMesh = new THREE.Mesh(createEquineHeadGeo(), this.coatMat);
    this.neckGroup.add(headMesh);

    // Glossy dark almond eyes & soft velvety muzzle tip
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x10141c, roughness: 0.15, metalness: 0.25 });
    const ears: THREE.Mesh[] = [];
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), eyeMat);
      eye.scale.set(0.65, 0.9, 1.1);
      eye.position.set(side * 0.142, 0.72, 0.60);
      this.neckGroup.add(eye);

      // Tapered pointed equine ears curving forward
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.22, 8), this.coatMat);
      ear.scale.set(0.75, 1.0, 0.62);
      ear.position.set(side * 0.105, 0.96, 0.41);
      ear.rotation.z = -side * 0.22;
      ear.rotation.x = 0.24;
      this.neckGroup.add(ear);
      ears.push(ear);
    }
    this.leftEar = ears[0];
    this.rightEar = ears[1];

    // Smooth curved multi-strand flowing mane locks along neck crest
    for (let m = 0; m < 8; m++) {
      const frac = m / 7;
      const startY = 0.08 + frac * 0.76;
      const startZ = -0.06 + frac * 0.50;
      const sideBias = m % 2 === 0 ? 0.06 : -0.04;
      const maneCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, startY, startZ),
        new THREE.Vector3(sideBias + 0.06, startY - 0.10, startZ - 0.08),
        new THREE.Vector3(sideBias + 0.10, startY - 0.24, startZ - 0.16),
      ]);
      const lock = new THREE.Mesh(new THREE.TubeGeometry(maneCurve, 6, 0.048 - frac * 0.012, 6, false), this.maneMat);
      this.neckGroup.add(lock);
      this.maneStrands.push(lock);
    }

    this.headBardingAnchor = new THREE.Group();
    this.neckGroup.add(this.headBardingAnchor);

    // 4-Segment Bundled Curved Flowing Tail
    let tailParent: THREE.Group = this.bodyGroup;
    for (let s = 0; s < 4; s++) {
      const tp = new THREE.Group();
      tp.position.set(0, s === 0 ? 0.14 : -0.27, s === 0 ? -1.04 : -0.06);

      for (const strandOffset of [-0.032, 0, 0.032]) {
        const radius = (0.065 - s * 0.012) * (strandOffset === 0 ? 1.05 : 0.8);
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(strandOffset * 0.4, 0, 0),
          new THREE.Vector3(strandOffset * 1.1, -0.14, -0.05),
          new THREE.Vector3(strandOffset * 1.5, -0.30, -0.08),
        ]);
        const strand = new THREE.Mesh(new THREE.TubeGeometry(curve, 5, radius, 6, false), this.maneMat);
        tp.add(strand);
      }

      tailParent.add(tp);
      this.tailSegments.push(tp);
      tailParent = tp;
    }

    // 4 Articulated 3-Segment Equine Legs (Front Shoulders + Hind Haunches/Hocks)
    const legSpecs: { x: number; z: number; isHind: boolean }[] = [
      { x: -0.25, z: 0.72, isHind: false },
      { x: 0.25, z: 0.72, isHind: false },
      { x: -0.26, z: -0.76, isHind: true },
      { x: 0.26, z: -0.76, isHind: true },
    ];

    this.legs = legSpecs.map(({ x, z, isHind }) => {
      const upper = new THREE.Group();
      upper.position.set(x, -0.10, z);

      // Smooth blended shoulder or haunch muscle cap
      const topMuscle = new THREE.Mesh(new THREE.SphereGeometry(isHind ? 0.21 : 0.18, 12, 10), this.coatMat);
      topMuscle.scale.set(0.84, 1.25, isHind ? 1.25 : 1.08);
      topMuscle.position.y = -0.04;
      upper.add(topMuscle);

      const upperLimb = new THREE.Mesh(
        new THREE.CylinderGeometry(isHind ? 0.165 : 0.14, isHind ? 0.095 : 0.088, 0.58, 10),
        this.coatMat
      );
      upperLimb.position.set(0, -0.30, isHind ? -0.07 : 0);
      upperLimb.rotation.x = isHind ? 0.24 : 0;
      upper.add(upperLimb);

      // Knee (front) / Hock (hind) joint
      const lower = new THREE.Group();
      lower.position.set(0, -0.58, isHind ? -0.14 : 0);

      const jointCap = new THREE.Mesh(
        new THREE.SphereGeometry(isHind ? 0.092 : 0.082, 8, 8),
        this.underbellyMat
      );
      jointCap.scale.set(0.9, 1.15, 1.1);
      lower.add(jointCap);

      const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.058, 0.50, 10), this.coatMat);
      cannon.position.set(0, -0.25, isHind ? 0.04 : 0);
      cannon.rotation.x = isHind ? -0.15 : 0;
      lower.add(cannon);

      // Fetlock -> Angled Pastern -> Sloped Hoof
      const pastern = new THREE.Group();
      pastern.position.set(0, -0.50, isHind ? 0.08 : 0);

      const fetlock = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 6), this.underbellyMat);
      pastern.add(fetlock);

      const pasternShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.068, 0.15, 8), this.coatMat);
      pasternShaft.position.set(0, -0.07, 0.035);
      pasternShaft.rotation.x = -0.40;
      pastern.add(pasternShaft);

      const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.104, 0.15, 10), this.hoofMat);
      hoof.position.set(0, -0.17, 0.07);
      pastern.add(hoof);

      lower.add(pastern);
      upper.add(lower);
      this.bodyGroup.add(upper);
      return { upper, lower, pastern, isHind };
    });

    this.bardingAnchor = new THREE.Group();
    this.bodyGroup.add(this.bardingAnchor);

    this.saddleAnchor = new THREE.Group();
    this.saddleAnchor.position.set(0, 0.40, 0.02);
    this.bodyGroup.add(this.saddleAnchor);

    this.root.scale.setScalar(HorseRig.BASE_SCALE);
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

  private getCachedBardingMat(
    key: string,
    builder: () => THREE.MeshStandardMaterial
  ): THREE.MeshStandardMaterial {
    let m = this.bardingMatCache.get(key);
    if (!m) {
      m = builder();
      this.bardingMatCache.set(key, m);
    }
    return m;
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
    const isMetal =
      v.style === 'knightSteelBarding' ||
      v.style === 'samuraiGoldenBamen' ||
      v.style === 'valkyrieSilverBarding';
    const pMat = this.getCachedBardingMat(
      `hp_${v.primaryColor}_${v.emissiveColor ?? 'n'}_${isMetal}`,
      () => {
        const tex = getWorldTextures().armorPlate;
        const cP = new THREE.Color(v.primaryColor);
        return new THREE.MeshStandardMaterial({
          color: v.primaryColor,
          map: isMetal ? tex : null,
          roughness: 0.42,
          metalness: isMetal ? 0.68 : 0.22,
          emissive: v.emissiveColor ?? cP.clone().multiplyScalar(0.18).getHex(),
          emissiveIntensity: v.emissiveColor ? 0.35 : 0.20,
          side: THREE.DoubleSide,
        });
      }
    );
    const aMat = this.getCachedBardingMat(`ha_${v.accentColor}`, () =>
      new THREE.MeshStandardMaterial({
        color: v.accentColor,
        roughness: 0.36,
        metalness: 0.62,
        emissive: new THREE.Color(v.accentColor).multiplyScalar(0.15).getHex(),
        emissiveIntensity: 0.20,
        side: THREE.DoubleSide,
      })
    );

    // 1. Contoured Form-Fitting War Saddle Seat + Curved Pommel & Cantle Bows
    const saddleSeat = new THREE.Mesh(createBarrelDrapeGeo(-0.42, 0.44, 0.85, 0.032, 10, 12), pMat);
    this.bardingAnchor.add(saddleSeat);

    const pommelArc = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.048, 8, 16, Math.PI * 0.72),
      aMat
    );
    pommelArc.rotation.z = Math.PI * 0.14;
    pommelArc.position.set(0, 0.16, 0.42);
    this.bardingAnchor.add(pommelArc);

    const cantleArc = new THREE.Mesh(
      new THREE.TorusGeometry(0.43, 0.052, 8, 16, Math.PI * 0.74),
      aMat
    );
    cantleArc.rotation.z = Math.PI * 0.13;
    cantleArc.position.set(0, 0.18, -0.40);
    this.bardingAnchor.add(cantleArc);

    // Slim Contoured Equine Head Bridle & Reigns
    const bridleStrip = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.018, 6, 16), aMat);
    bridleStrip.position.set(0, 0.50, 0.88);
    bridleStrip.rotation.x = 0.98;
    this.headBardingAnchor.add(bridleStrip);

    const headstall = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.018, 6, 16), aMat);
    headstall.position.set(0, 0.80, 0.46);
    headstall.rotation.x = 0.98;
    this.headBardingAnchor.add(headstall);

    if (v.style === 'valkyrieSilkTack' || v.style === 'valkyrieSilverBarding') {
      const isBarding = v.style === 'valkyrieSilverBarding';
      // Contoured silk / silverwing blanket hugging barrel sides smoothly
      const flankBlanket = new THREE.Mesh(
        createBarrelDrapeGeo(-0.82, 0.62, isBarding ? 1.85 : 1.62, 0.024, 14, 16),
        pMat
      );
      this.bardingAnchor.add(flankBlanket);

      const trimRibbon = new THREE.Mesh(
        createBarrelDrapeGeo(-0.84, 0.64, isBarding ? 1.88 : 1.66, 0.028, 14, 16),
        aMat
      );
      trimRibbon.scale.set(1.01, 0.98, 1.0);
      trimRibbon.position.y = -0.02;
      this.bardingAnchor.add(trimRibbon);

      const chestCollar = new THREE.Mesh(createChestCollarGeo(0.08, 0.12, 0.02), pMat);
      this.bardingAnchor.add(chestCollar);

      const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), aMat);
      jewel.position.set(0, 0.05, 1.12);
      this.bardingAnchor.add(jewel);

      if (isBarding) {
        const chamfronCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0.86, 0.44),
          new THREE.Vector3(0, 0.68, 0.68),
          new THREE.Vector3(0, 0.46, 0.96),
        ]);
        const chamfron = new THREE.Mesh(new THREE.TubeGeometry(chamfronCurve, 8, 0.085, 8, false), pMat);
        chamfron.scale.set(1.35, 0.72, 1.0);
        this.headBardingAnchor.add(chamfron);
      }

      for (const side of [-1, 1]) {
        const earWing = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.28, 5), aMat);
        earWing.position.set(side * 0.16, 0.96, 0.46);
        earWing.rotation.z = -side * 0.45;
        earWing.rotation.x = -0.25;
        this.headBardingAnchor.add(earWing);
      }
    } else if (v.style === 'samuraiKura' || v.style === 'samuraiGoldenBamen') {
      // Reference 1 Sleek Curved Crimson Samurai Harness & Form-Fitting Aori Flaps!
      const aoriDrape = new THREE.Mesh(
        createBarrelDrapeGeo(-0.68, 0.56, 1.65, 0.026, 12, 16),
        pMat
      );
      this.bardingAnchor.add(aoriDrape);

      // Curved Crimson Silk Breaststrap around chest + hanging golden silk tassels
      const chestCollar = new THREE.Mesh(createChestCollarGeo(0.08, 0.13, 0.025), pMat);
      this.bardingAnchor.add(chestCollar);

      for (const tx of [-0.14, 0, 0.14]) {
        const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.28, 8), aMat);
        tassel.position.set(tx, -0.14, 1.06 - Math.abs(tx) * 0.45);
        this.bardingAnchor.add(tassel);
      }

      // Cruppers wrapping smoothly behind croup
      const crupperArc = new THREE.Mesh(
        new THREE.TorusGeometry(0.41, 0.038, 6, 16, Math.PI * 0.85),
        aMat
      );
      crupperArc.rotation.z = Math.PI * 0.075;
      crupperArc.rotation.x = 0.35;
      crupperArc.position.set(0, 0.04, -0.82);
      this.bardingAnchor.add(crupperArc);

      if (v.style === 'samuraiGoldenBamen') {
        const maskCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0.86, 0.44),
          new THREE.Vector3(0, 0.68, 0.68),
          new THREE.Vector3(0, 0.45, 0.97),
        ]);
        const bamen = new THREE.Mesh(new THREE.TubeGeometry(maskCurve, 8, 0.095, 8, false), aMat);
        bamen.scale.set(1.4, 0.72, 1.0);
        this.headBardingAnchor.add(bamen);

        for (const hs of [-0.12, 0.12]) {
          const horn = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.32, 6), aMat);
          horn.position.set(hs, 1.02, 0.50);
          horn.rotation.z = -hs * 1.6;
          horn.rotation.x = 0.25;
          this.headBardingAnchor.add(horn);
        }
      }
    } else {
      // Gothic Knight Contoured Caparison Skirt & Sleek Steel Barding
      const isSteel = v.style === 'knightSteelBarding';
      const caparison = new THREE.Mesh(
        createBarrelDrapeGeo(-0.98, 0.92, isSteel ? 2.05 : 1.92, 0.028, 16, 18),
        pMat
      );
      this.bardingAnchor.add(caparison);

      const chestBand = new THREE.Mesh(createChestCollarGeo(0.06, 0.22, 0.03), pMat);
      this.bardingAnchor.add(chestBand);

      const trimCord = new THREE.Mesh(createChestCollarGeo(-0.14, 0.045, 0.035), aMat);
      this.bardingAnchor.add(trimCord);

      const chamfronCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.86, 0.44),
        new THREE.Vector3(0, 0.68, 0.68),
        new THREE.Vector3(0, 0.46, 0.96),
      ]);
      const chamfron = new THREE.Mesh(
        new THREE.TubeGeometry(chamfronCurve, 8, isSteel ? 0.092 : 0.065, 8, false),
        isSteel ? pMat : aMat
      );
      chamfron.scale.set(1.38, 0.72, 1.0);
      this.headBardingAnchor.add(chamfron);

      if (isSteel) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.28, 6), aMat);
        spike.rotation.x = 0.72;
        spike.position.set(0, 0.86, 0.74);
        this.headBardingAnchor.add(spike);
      }
    }
  }

  public update(dt: number, time: number, speed: number): void {
    // Smooth speed interpolation + continuous integrated gait phase (Walk -> Diagonal Trot -> 3-Beat Gallop)
    this.smoothSpeed = THREE.MathUtils.lerp(this.smoothSpeed, speed, Math.min(1, dt * 8.5));
    const moveMix = THREE.MathUtils.clamp(this.smoothSpeed / 2.2, 0, 1);
    const trotMix = THREE.MathUtils.clamp((this.smoothSpeed - 3.6) / 4.2, 0, 1);
    const gallopMix = THREE.MathUtils.clamp((this.smoothSpeed - 8.5) / 5.5, 0, 1);

    const freq = 3.2 + this.smoothSpeed * 0.68;
    this.gaitPhase = (this.gaitPhase + dt * freq) % (Math.PI * 200);

    // Authentic equine limb offsets [LF, RF, LH, RH] in cycles
    const walkOffsets = [0.25, 0.75, 0.0, 0.50];
    const trotOffsets = [0.0, 0.50, 0.50, 0.0];
    const gallopOffsets = [0.42, 0.64, 0.0, 0.22];

    for (let i = 0; i < 4; i++) {
      const leg = this.legs[i];
      const wToT = THREE.MathUtils.lerp(walkOffsets[i], trotOffsets[i], trotMix);
      const cycleOff = THREE.MathUtils.lerp(wToT, gallopOffsets[i], gallopMix);
      const legAngle = this.gaitPhase - cycleOff * Math.PI * 2;

      const s = Math.sin(legAngle);
      const swingLift = Math.max(0, Math.cos(legAngle));
      const amp = 0.22 + trotMix * 0.28 + gallopMix * 0.34;

      const targetUpper = s * amp * moveMix;
      const targetKnee =
        (!leg.isHind
          ? swingLift * (0.48 + gallopMix * 0.52)
          : -swingLift * (0.36 + gallopMix * 0.32)) * moveMix;
      const targetPastern = (-s * 0.16 + swingLift * (0.28 + gallopMix * 0.22)) * moveMix;

      leg.upper.rotation.x = THREE.MathUtils.lerp(leg.upper.rotation.x, targetUpper, Math.min(1, dt * 14));
      leg.lower.rotation.x = THREE.MathUtils.lerp(leg.lower.rotation.x, targetKnee, Math.min(1, dt * 14));
      leg.pastern.rotation.x = THREE.MathUtils.lerp(leg.pastern.rotation.x, targetPastern, Math.min(1, dt * 14));
    }

    // Natural suspension bounce, longitudinal rock & lateral roll
    const breath = Math.sin(time * 2.0) * 0.022;
    const bounce =
      (Math.sin(this.gaitPhase * (gallopMix > 0.5 ? 1.0 : 2.0)) * (0.045 + gallopMix * 0.055)) * moveMix;
    this.bodyGroup.position.y = 1.42 + THREE.MathUtils.lerp(breath, bounce, moveMix);

    const gallopPitch = Math.sin(this.gaitPhase + 0.35) * (0.045 + gallopMix * 0.065) * moveMix;
    this.bodyGroup.rotation.x = THREE.MathUtils.lerp(this.bodyGroup.rotation.x, gallopPitch, Math.min(1, dt * 10));
    this.bodyGroup.rotation.z =
      Math.cos(this.gaitPhase) * (0.032 * (1 - gallopMix * 0.6)) * moveMix;

    // Expressive equine head-neck carriage & counterbalance vs relaxed idle grazing look
    const walkHeadNod = -Math.sin(this.gaitPhase * 2) * 0.055 * (1 - gallopMix);
    const gallopHeadReach = -Math.sin(this.gaitPhase - 0.5) * 0.13 * gallopMix;
    const idleNeckPitch = 0.04 + Math.sin(time * 0.85) * 0.075;
    this.neckGroup.rotation.x = THREE.MathUtils.lerp(
      idleNeckPitch,
      0.06 + gallopMix * 0.14 + walkHeadNod + gallopHeadReach,
      moveMix
    );
    this.neckGroup.rotation.y = THREE.MathUtils.lerp(Math.sin(time * 0.52) * 0.075, 0, moveMix);

    // Subtle living ear swivels
    const earTwitch = Math.sin(time * 1.7) * 0.06 + Math.max(0, Math.sin(time * 4.3) - 0.85) * 0.5;
    this.leftEar.rotation.x = 0.24 + earTwitch;
    this.rightEar.rotation.x = 0.24 - earTwitch * 0.5;

    // Flowing curved tail & mane shimmer
    this.tailSegments.forEach((t, idx) => {
      const liftTail = 0.06 + gallopMix * 0.32 + moveMix * 0.18;
      const tailWave = Math.sin(this.gaitPhase - idx * 0.7) * (0.08 + moveMix * 0.11);
      t.rotation.x = liftTail + tailWave;
      t.rotation.z = Math.sin(time * (2.2 + moveMix * 2.5) - idx * 0.7) * (0.14 - gallopMix * 0.06);
    });
    this.maneStrands.forEach((strand, idx) => {
      strand.rotation.z = Math.sin(time * (1.8 + moveMix * 6.0) + idx * 0.7) * (0.03 + moveMix * 0.05);
    });
  }
}
