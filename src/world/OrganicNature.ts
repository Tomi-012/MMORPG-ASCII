import * as THREE from 'three';
import { getWorldTextures } from './ProceduralTextures';

export type TreeKind = 'pine' | 'sage' | 'willow' | 'autumn' | 'sakura';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates an angular, stratified craggy rock geometry using planar fracture
 * cleavages + multi-octave ridged noise + flat eroded base + vertex shading.
 */
export function createCraggyRockGeometry(
  seed: number,
  detail = 3,
  flatBottom = true
): THREE.BufferGeometry {
  const rng = mulberry32(seed);
  const baseGeo = new THREE.IcosahedronGeometry(1, detail);
  const posAttr = baseGeo.attributes.position as THREE.BufferAttribute;

  // Generate 6 angular cleavage planes for genuine fractured granite/basalt faces
  const planes: { n: THREE.Vector3; dist: number; weight: number }[] = [];
  for (let p = 0; p < 6; p++) {
    const n = new THREE.Vector3(rng() * 2 - 1, (rng() * 1.6 - 0.5), rng() * 2 - 1).normalize();
    planes.push({
      n,
      dist: 0.56 + rng() * 0.28,
      weight: 0.62 + rng() * 0.24,
    });
  }

  const sx = 0.88 + rng() * 0.28;
  const sy = 0.82 + rng() * 0.24;
  const sz = 0.88 + rng() * 0.28;
  const phaseA = rng() * 10;
  const phaseB = rng() * 10;

  const v = new THREE.Vector3();
  for (let i = 0; i < posAttr.count; i++) {
    v.fromBufferAttribute(posAttr, i);

    // Multi-octave rock strata & ridged crags
    const strata =
      Math.sin(v.y * 5.2 + v.x * 2.1 + phaseA) * 0.085 +
      Math.cos(v.x * 4.4 - v.z * 3.8 + phaseB) * 0.075;
    const ridge = Math.abs(Math.sin(v.x * 6.5 + v.z * 5.5 + phaseA)) * 0.095;
    v.multiplyScalar(0.92 + strata - ridge * 0.45);

    // Flatten vertices crossing angular cleavage planes
    for (const pl of planes) {
      const d = v.dot(pl.n);
      if (d > pl.dist) {
        const excess = d - pl.dist;
        v.addScaledVector(pl.n, -excess * pl.weight);
      }
    }

    v.set(v.x * sx, v.y * sy, v.z * sz);

    // Grounded flat base so river & cliff rocks embed naturally
    if (flatBottom && v.y < -0.28) {
      v.y = -0.28 + (v.y + 0.28) * 0.18;
    }

    posAttr.setXYZ(i, v.x, v.y, v.z);
  }

  const faceted = baseGeo.toNonIndexed();
  baseGeo.dispose();
  faceted.computeVertexNormals();

  const fPos = faceted.attributes.position as THREE.BufferAttribute;
  const fNorm = faceted.attributes.normal as THREE.BufferAttribute;
  const colors = new Float32Array(fPos.count * 3);

  for (let i = 0; i < fPos.count; i++) {
    const vy = fPos.getY(i);
    const ny = fNorm.getY(i);
    const vx = fPos.getX(i);
    const vz = fPos.getZ(i);

    const grain = (Math.sin(vx * 8.4 + vy * 11.2 + vz * 7.6) * 0.5 + 0.5) * 0.08;
    const heightShade = THREE.MathUtils.clamp((vy + 0.45) / 1.4, 0, 1);

    // Base granite/slate tone kept restrained to eliminate bright glare
    let r = 0.14 + heightShade * 0.22 + grain;
    let g = 0.17 + heightShade * 0.24 + grain;
    let b = 0.21 + heightShade * 0.27 + grain;

    // Dark wet rock base near waterline
    if (vy < 0.06) {
      const wet = THREE.MathUtils.clamp((0.06 - vy) * 2.0, 0, 0.55);
      r *= 1 - wet * 0.45;
      g *= 1 - wet * 0.40;
      b *= 1 - wet * 0.32;
    }

    // Subtle moss tint on relatively flat upward ledges
    if (ny > 0.64 && vy > -0.05) {
      const mossMix = THREE.MathUtils.clamp((ny - 0.64) * 1.9, 0, 0.52);
      r = THREE.MathUtils.lerp(r, 0.15, mossMix);
      g = THREE.MathUtils.lerp(g, 0.34, mossMix);
      b = THREE.MathUtils.lerp(b, 0.20, mossMix);
    }

    colors[i * 3] = Math.min(0.56, r);
    colors[i * 3 + 1] = Math.min(0.58, g);
    colors[i * 3 + 2] = Math.min(0.62, b);
  }

  faceted.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return faceted;
}

const flatRockCache: THREE.BufferGeometry[] = [];
const cliffRockCache: THREE.BufferGeometry[] = [];

export function getRockVariant(index: number, flatBottom = true): THREE.BufferGeometry {
  const cache = flatBottom ? flatRockCache : cliffRockCache;
  if (cache.length === 0) {
    for (let i = 0; i < 8; i++) {
      cache.push(createCraggyRockGeometry((flatBottom ? 104729 : 224737) + i * 7919, 3, flatBottom));
    }
  }
  return cache[Math.abs(index) % cache.length];
}

/**
 * Generates delicate procedural alpha-cutout botanical leaf-sprig textures with
 * serrated edges, woody twigs, and natural open sky gaps between leaves.
 */
function createLeafSprigTexture(kind: 'broadleaf' | 'pine' | 'willow'): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const rng = mulberry32(kind === 'broadleaf' ? 401 : kind === 'pine' ? 709 : 997);

  if (kind === 'pine') {
    // Central woody pine shoot + 3 forked twigs
    ctx.strokeStyle = 'rgba(72, 56, 46, 0.96)';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(128, 246);
    ctx.quadraticCurveTo(124, 150, 128, 36);
    ctx.stroke();

    const shootBases: [number, number, number][] = [
      [128, 195, -0.65],
      [128, 190, 0.62],
      [127, 145, -0.58],
      [127, 140, 0.56],
      [128, 96, -0.45],
      [128, 92, 0.45],
      [128, 52, 0.0],
    ];
    for (const [bx, by, ang] of shootBases) {
      const tipX = bx + Math.sin(ang) * 62;
      const tipY = by - Math.cos(ang) * 58;
      ctx.strokeStyle = 'rgba(76, 60, 50, 0.94)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();

      // Fan crisp pine needles along each shoot
      const steps = 11;
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        const sx = THREE.MathUtils.lerp(bx, tipX, t);
        const sy = THREE.MathUtils.lerp(by, tipY, t);
        for (let k = -2; k <= 2; k++) {
          const nAng = ang + k * 0.34 + (rng() - 0.5) * 0.16;
          const nLen = 18 + rng() * 18;
          const v = 185 + Math.floor(rng() * 65);
          ctx.strokeStyle = `rgb(${v},${Math.min(255, v + 12)},${v})`;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + Math.sin(nAng) * nLen, sy - Math.cos(nAng) * nLen);
          ctx.stroke();
        }
      }
    }
  } else if (kind === 'willow') {
    // Graceful arching top twig + 7 hanging sprays of slim pointed willow leaves
    ctx.strokeStyle = 'rgba(72, 58, 48, 0.92)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(34, 42);
    ctx.quadraticCurveTo(128, 12, 222, 46);
    ctx.stroke();

    for (let strand = 0; strand < 7; strand++) {
      const sx = 46 + strand * 27 + (rng() - 0.5) * 8;
      const sy = 28 + Math.pow((strand - 3) / 3, 2) * 18;
      const len = 175 + rng() * 44;

      ctx.strokeStyle = 'rgba(84, 72, 56, 0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + (rng() - 0.5) * 16, sy + len * 0.55, sx + (rng() - 0.5) * 12, sy + len);
      ctx.stroke();

      for (let l = 1; l <= 10; l++) {
        const t = l / 10.5;
        const lx = sx + Math.sin(t * 2.5 + strand) * 5;
        const ly = sy + len * t;
        const side = l % 2 === 0 ? 1 : -1;
        const tilt = side * (0.28 + rng() * 0.25);
        const shade = 190 + Math.floor(rng() * 62);
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(tilt);
        ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(side * 6, 12, 0, 26);
        ctx.quadraticCurveTo(-side * 4, 12, 0, 0);
        ctx.fill();
        ctx.restore();
      }
    }
  } else {
    // Broadleaf (Maple / Sage Oak) sprig: forked woody branchlet + 18 individual leaves
    ctx.strokeStyle = 'rgba(68, 52, 44, 0.96)';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(128, 246);
    ctx.quadraticCurveTo(124, 148, 128, 42);
    ctx.stroke();

    const twigs: [number, number, number, number][] = [
      [126, 198, 60, 152],
      [128, 186, 198, 144],
      [127, 144, 48, 86],
      [128, 134, 210, 80],
      [128, 92, 82, 42],
      [128, 88, 178, 42],
    ];
    ctx.lineWidth = 2.6;
    for (const [x0, y0, x1, y1] of twigs) {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }

    const leaves: [number, number, number, number][] = [
      [128, 44, 0.0, 1.05],
      [104, 52, -0.58, 0.92],
      [152, 52, 0.56, 0.92],
      [78, 56, -0.78, 0.95],
      [182, 56, 0.78, 0.95],
      [54, 88, -1.08, 1.02],
      [204, 84, 1.05, 1.02],
      [88, 98, -0.55, 0.9],
      [168, 98, 0.55, 0.9],
      [128, 108, 0.12, 0.88],
      [62, 142, -1.02, 0.96],
      [194, 138, 1.0, 0.96],
      [96, 148, -0.6, 0.88],
      [162, 144, 0.62, 0.88],
      [68, 178, -1.12, 0.82],
      [190, 176, 1.12, 0.82],
      [112, 188, -0.45, 0.8],
      [148, 188, 0.45, 0.8],
    ];

    for (const [lx, ly, rot, sc] of leaves) {
      const shade = 185 + Math.floor(rng() * 68);
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rot);
      ctx.scale(sc, sc);

      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.beginPath();
      ctx.moveTo(0, 14);
      ctx.lineTo(-14, 4);
      ctx.lineTo(-22, -6);
      ctx.lineTo(-10, -8);
      ctx.lineTo(-12, -24);
      ctx.lineTo(0, -34);
      ctx.lineTo(12, -24);
      ctx.lineTo(10, -8);
      ctx.lineTo(22, -6);
      ctx.lineTo(14, 4);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(40, 34, 30, 0.25)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, 14);
      ctx.lineTo(0, -26);
      ctx.stroke();

      ctx.restore();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createCrossedLeafCardGeo(): THREE.BufferGeometry {
  const pos: number[] = [];
  const norm: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  const planes = [
    { ry: 0, tilt: 0.22 },
    { ry: Math.PI * 0.52, tilt: -0.20 },
  ];

  let vOffset = 0;
  for (const pl of planes) {
    const m = new THREE.Matrix4()
      .makeRotationY(pl.ry)
      .multiply(new THREE.Matrix4().makeRotationX(pl.tilt));

    const corners = [
      new THREE.Vector3(-0.55, -0.45, 0),
      new THREE.Vector3(0.55, -0.45, 0),
      new THREE.Vector3(0.55, 0.58, 0),
      new THREE.Vector3(-0.55, 0.58, 0),
    ];
    const cardUvs: [number, number][] = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ];

    for (let c = 0; c < 4; c++) {
      const p = corners[c].clone().applyMatrix4(m);
      pos.push(p.x, p.y, p.z);
      const n = new THREE.Vector3(p.x * 0.45, 0.82, p.z * 0.45).normalize();
      norm.push(n.x, n.y, n.z);
      uvs.push(cardUvs[c][0], cardUvs[c][1]);
    }
    idx.push(vOffset, vOffset + 1, vOffset + 2, vOffset, vOffset + 2, vOffset + 3);
    vOffset += 4;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  return geo;
}

interface LeafInstanceData {
  matrix: THREE.Matrix4;
  color: THREE.Color;
  phase: number;
  treeBase: THREE.Vector3;
  localHeight: number;
}

/**
 * Gnarled organically branched Tree System with GPU vertex-shader wind sway on BOTH
 * curved trunks/boughs AND instanced serrated leaf-cluster sprigs.
 */
export class TreeSystem {
  public group: THREE.Group;

  private barkPos: number[] = [];
  private barkNorm: number[] = [];
  private barkUv: number[] = [];
  private barkTreeBase: number[] = [];
  private barkLocalHeight: number[] = [];
  private barkIndices: number[] = [];

  private leavesByKind: Record<TreeKind, LeafInstanceData[]> = {
    autumn: [],
    sage: [],
    willow: [],
    pine: [],
    sakura: [],
  };

  private barkMat: THREE.ShaderMaterial | null = null;
  private leafMats: THREE.ShaderMaterial[] = [];
  private leafTextures: THREE.CanvasTexture[] = [];
  private geometries: THREE.BufferGeometry[] = [];
  private finalized = false;

  constructor() {
    this.group = new THREE.Group();
  }

  private appendTaperedBranch(
    curve: THREE.CatmullRomCurve3,
    rStart: number,
    rEnd: number,
    tubularSegs: number,
    radialSegs: number,
    treeBase: THREE.Vector3,
    baseY: number,
    vScale = 1.0
  ): void {
    const startIdx = this.barkPos.length / 3;
    const pts = curve.getPoints(tubularSegs);
    const tangents = pts.map((_, i) => curve.getTangent(i / tubularSegs).normalize());

    // Parallel-transport frame avoids Frenet flips on curving boughs
    const refUp = Math.abs(tangents[0].y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    let normalVec = new THREE.Vector3().crossVectors(tangents[0], refUp).normalize();
    let binormalVec = new THREE.Vector3().crossVectors(tangents[0], normalVec).normalize();

    const pVec = new THREE.Vector3();
    const nVec = new THREE.Vector3();
    const qRot = new THREE.Quaternion();

    for (let i = 0; i <= tubularSegs; i++) {
      const t = i / tubularSegs;
      const tang = tangents[i];
      if (i > 0) {
        qRot.setFromUnitVectors(tangents[i - 1], tang);
        normalVec.applyQuaternion(qRot).normalize();
        binormalVec.crossVectors(tang, normalVec).normalize();
      }

      const radius = THREE.MathUtils.lerp(rStart, rEnd, t);
      const center = pts[i];
      const localH = Math.max(0, center.y - baseY);

      for (let j = 0; j <= radialSegs; j++) {
        const theta = (j / radialSegs) * Math.PI * 2;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);

        nVec
          .set(0, 0, 0)
          .addScaledVector(normalVec, cosT)
          .addScaledVector(binormalVec, sinT)
          .normalize();
        pVec.copy(center).addScaledVector(nVec, radius);

        this.barkPos.push(pVec.x, pVec.y, pVec.z);
        this.barkNorm.push(nVec.x, nVec.y, nVec.z);
        this.barkUv.push(j / radialSegs, t * vScale);
        this.barkTreeBase.push(treeBase.x, treeBase.y, treeBase.z);
        this.barkLocalHeight.push(localH);
      }
    }

    const rowStride = radialSegs + 1;
    for (let i = 0; i < tubularSegs; i++) {
      for (let j = 0; j < radialSegs; j++) {
        const a = startIdx + i * rowStride + j;
        const b = startIdx + (i + 1) * rowStride + j;
        const c = startIdx + (i + 1) * rowStride + (j + 1);
        const d = startIdx + i * rowStride + (j + 1);
        this.barkIndices.push(a, d, b, b, d, c);
      }
    }
  }

  private pushLeafCluster(
    kind: TreeKind,
    pos: THREE.Vector3,
    treeBase: THREE.Vector3,
    cardScale: number,
    rng: () => number
  ): void {
    const dummy = new THREE.Object3D();
    dummy.position.copy(pos);
    dummy.rotation.set(
      (rng() - 0.5) * 0.55,
      rng() * Math.PI * 2,
      (rng() - 0.5) * 0.55
    );
    const s = cardScale * (0.82 + rng() * 0.42);
    dummy.scale.set(s, s * (kind === 'willow' ? 1.28 : 0.96), s);
    dummy.updateMatrix();

    const col = new THREE.Color();
    const pick = rng();
    if (kind === 'autumn') {
      if (pick > 0.72) col.setRGB(0.86, 0.50, 0.16);
      else if (pick > 0.36) col.setRGB(0.76, 0.25, 0.11);
      else if (pick > 0.14) col.setRGB(0.82, 0.36, 0.12);
      else col.setRGB(0.48, 0.13, 0.08);
    } else if (kind === 'sakura') {
      if (pick > 0.72) col.setRGB(0.98, 0.84, 0.90);
      else if (pick > 0.34) col.setRGB(0.95, 0.62, 0.76);
      else if (pick > 0.12) col.setRGB(0.88, 0.48, 0.66);
      else col.setRGB(0.74, 0.36, 0.54);
    } else if (kind === 'sage') {
      if (pick > 0.62) col.setRGB(0.36, 0.74, 0.64);
      else if (pick > 0.25) col.setRGB(0.26, 0.58, 0.50);
      else col.setRGB(0.17, 0.42, 0.38);
    } else if (kind === 'willow') {
      if (pick > 0.68) col.setRGB(0.40, 0.72, 0.46);
      else if (pick > 0.28) col.setRGB(0.28, 0.62, 0.35);
      else col.setRGB(0.19, 0.46, 0.28);
    } else {
      if (pick > 0.68) col.setRGB(0.24, 0.54, 0.36);
      else if (pick > 0.26) col.setRGB(0.18, 0.44, 0.28);
      else col.setRGB(0.11, 0.30, 0.20);
    }

    this.leavesByKind[kind].push({
      matrix: dummy.matrix.clone(),
      color: col,
      phase: rng() * Math.PI * 2,
      treeBase: treeBase.clone(),
      localHeight: Math.max(0.4, pos.y - treeBase.y),
    });
  }

  public addTree(
    x: number,
    y: number,
    z: number,
    scale: number,
    kind: TreeKind,
    seed?: number
  ): void {
    const s = scale * 0.92;
    const rng = mulberry32(seed ?? (Math.floor((x + 120) * 73 + (z + 120) * 151) ^ (kind.length * 911)));
    const treeBase = new THREE.Vector3(x, y, z);

    // 1. Gnarled sinuous main trunk with subtle natural curve
    const leanX = (rng() - 0.5) * 0.55 * s;
    const leanZ = (rng() - 0.5) * 0.55 * s;
    const midX = (rng() - 0.5) * 0.36 * s;
    const midZ = (rng() - 0.5) * 0.36 * s;
    const trunkH = (kind === 'pine' ? 4.9 : kind === 'willow' ? 3.5 : 3.9) * s;

    const trunkPts = [
      new THREE.Vector3(x, y - 0.18, z),
      new THREE.Vector3(x + midX * 0.5, y + trunkH * 0.32, z + midZ * 0.5),
      new THREE.Vector3(x + midX + leanX * 0.45, y + trunkH * 0.68, z + midZ + leanZ * 0.45),
      new THREE.Vector3(x + leanX, y + trunkH, z + leanZ),
    ];
    const trunkCurve = new THREE.CatmullRomCurve3(trunkPts);
    this.appendTaperedBranch(trunkCurve, 0.30 * s, 0.11 * s, 8, 7, treeBase, y, 2.5);

    // 2. 4 Buttress Roots curving into soil
    const rootCount = 4;
    for (let r = 0; r < rootCount; r++) {
      const ang = (r / rootCount) * Math.PI * 2 + (rng() - 0.5) * 0.4;
      const rootLen = (0.72 + rng() * 0.35) * s;
      const rootCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x + Math.cos(ang) * 0.14 * s, y + 0.36 * s, z + Math.sin(ang) * 0.14 * s),
        new THREE.Vector3(x + Math.cos(ang) * rootLen * 0.55, y + 0.08 * s, z + Math.sin(ang) * rootLen * 0.55),
        new THREE.Vector3(x + Math.cos(ang) * rootLen, y - 0.18, z + Math.sin(ang) * rootLen),
      ]);
      this.appendTaperedBranch(rootCurve, 0.15 * s, 0.05 * s, 4, 5, treeBase, y, 1.0);
    }

    if (kind === 'pine') {
      // Feudal Tiered Pine: sweeping asymmetric whorls of downward-then-upward boughs
      const tiers = 4;
      for (let t = 0; t < tiers; t++) {
        const tierFrac = 0.42 + (t / (tiers - 1)) * 0.54;
        const origin = trunkCurve.getPoint(tierFrac);
        const boughCount = t === tiers - 1 ? 3 : 4;
        const reach = (1.75 - t * 0.28) * s;

        for (let b = 0; b < boughCount; b++) {
          const ang = (b / boughCount) * Math.PI * 2 + t * 0.72 + (rng() - 0.5) * 0.35;
          const dx = Math.cos(ang);
          const dz = Math.sin(ang);
          const midPt = new THREE.Vector3(
            origin.x + dx * reach * 0.52,
            origin.y - 0.12 * s,
            origin.z + dz * reach * 0.52
          );
          const tipPt = new THREE.Vector3(
            origin.x + dx * reach,
            origin.y + 0.18 * s,
            origin.z + dz * reach
          );
          const boughCurve = new THREE.CatmullRomCurve3([origin.clone(), midPt, tipPt]);
          this.appendTaperedBranch(boughCurve, 0.085 * s, 0.028 * s, 4, 5, treeBase, y, 1.2);

          // Scatter 2-3 needle clusters along outer half of bough
          for (const k of [0.58, 0.85, 1.05]) {
            const cPos = new THREE.Vector3().lerpVectors(midPt, tipPt, k * 0.85);
            cPos.x += (rng() - 0.5) * 0.45 * s;
            cPos.y += (rng() - 0.2) * 0.32 * s;
            cPos.z += (rng() - 0.5) * 0.45 * s;
            this.pushLeafCluster(kind, cPos, treeBase, (1.12 - t * 0.12) * s, rng);
          }
        }
      }
      // Crown tip sprigs
      const topPt = trunkCurve.getPoint(1.0);
      for (let c = 0; c < 4; c++) {
        this.pushLeafCluster(
          kind,
          topPt.clone().add(new THREE.Vector3((rng() - 0.5) * 0.45 * s, 0.25 * s, (rng() - 0.5) * 0.45 * s)),
          treeBase,
          0.95 * s,
          rng
        );
      }
    } else {
      // Gnarled Broadleaf / Autumn Maple / Sage Oak / Weeping Willow branching crown
      const primaryCount = 5;
      for (let b = 0; b < primaryCount; b++) {
        const trunkT = 0.58 + (b / primaryCount) * 0.38;
        const origin = trunkCurve.getPoint(trunkT);
        const ang = (b / primaryCount) * Math.PI * 2 + (rng() - 0.5) * 0.45;
        const dx = Math.cos(ang);
        const dz = Math.sin(ang);
        const reach = (1.35 + rng() * 0.55) * s;
        const rise = (kind === 'willow' ? 0.55 : 0.92 + rng() * 0.48) * s;

        const mid = new THREE.Vector3(
          origin.x + dx * reach * 0.52,
          origin.y + rise * 0.62,
          origin.z + dz * reach * 0.52
        );
        const tip = new THREE.Vector3(
          origin.x + dx * reach,
          origin.y + (kind === 'willow' ? rise * 0.35 : rise),
          origin.z + dz * reach
        );
        const branchCurve = new THREE.CatmullRomCurve3([origin.clone(), mid, tip]);
        this.appendTaperedBranch(branchCurve, 0.105 * s, 0.036 * s, 5, 5, treeBase, y, 1.5);

        // 2 secondary forked twigs per primary bough
        for (const side of [-1, 1]) {
          const subStart = branchCurve.getPoint(0.55);
          const subAng = ang + side * (0.48 + rng() * 0.28);
          const subLen = (0.72 + rng() * 0.38) * s;
          const subTip = new THREE.Vector3(
            subStart.x + Math.cos(subAng) * subLen,
            subStart.y + (kind === 'willow' ? -0.45 : 0.48) * s,
            subStart.z + Math.sin(subAng) * subLen
          );
          const subCurve = new THREE.CatmullRomCurve3([
            subStart,
            new THREE.Vector3().lerpVectors(subStart, subTip, 0.5).add(new THREE.Vector3(0, 0.18 * s, 0)),
            subTip,
          ]);
          this.appendTaperedBranch(subCurve, 0.055 * s, 0.02 * s, 3, 4, treeBase, y, 1.0);

          // Leaf sprigs around secondary twig
          for (let l = 0; l < 4; l++) {
            const cPos = subTip
              .clone()
              .add(
                new THREE.Vector3(
                  (rng() - 0.5) * 0.85 * s,
                  (kind === 'willow' ? -0.25 - rng() * 0.8 : (rng() - 0.3) * 0.72) * s,
                  (rng() - 0.5) * 0.85 * s
                )
              );
            this.pushLeafCluster(kind, cPos, treeBase, (1.12 + rng() * 0.25) * s, rng);
          }
        }

        // Outer crown sprigs at main tip
        for (let l = 0; l < 3; l++) {
          const cPos = tip
            .clone()
            .add(
              new THREE.Vector3(
                (rng() - 0.5) * 0.75 * s,
                (kind === 'willow' ? -0.25 - rng() * 0.8 : (rng() - 0.2) * 0.65) * s,
                (rng() - 0.5) * 0.75 * s
              )
            );
          this.pushLeafCluster(kind, cPos, treeBase, (1.18 + rng() * 0.22) * s, rng);
        }
      }

      // Upper apex sprigs leaving visible branching gaps underneath
      const apex = trunkCurve.getPoint(1.0);
      for (let a = 0; a < 6; a++) {
        const ang = (a / 6) * Math.PI * 2 + rng() * 0.4;
        const rad = (0.35 + rng() * 0.6) * s;
        const cPos = new THREE.Vector3(
          apex.x + Math.cos(ang) * rad,
          apex.y + (0.45 + rng() * 0.48) * s,
          apex.z + Math.sin(ang) * rad
        );
        this.pushLeafCluster(kind, cPos, treeBase, (1.08 + rng() * 0.25) * s, rng);
      }
    }
  }

  public finalize(): void {
    if (this.finalized) return;
    this.finalized = true;

    const textures = getWorldTextures();

    // 1. Merged Animated Gnarled Bark Mesh
    const barkGeo = new THREE.BufferGeometry();
    barkGeo.setAttribute('position', new THREE.Float32BufferAttribute(this.barkPos, 3));
    barkGeo.setAttribute('normal', new THREE.Float32BufferAttribute(this.barkNorm, 3));
    barkGeo.setAttribute('uv', new THREE.Float32BufferAttribute(this.barkUv, 2));
    barkGeo.setAttribute('aTreeBase', new THREE.Float32BufferAttribute(this.barkTreeBase, 3));
    barkGeo.setAttribute('aLocalHeight', new THREE.Float32BufferAttribute(this.barkLocalHeight, 1));
    barkGeo.setIndex(this.barkIndices);
    this.geometries.push(barkGeo);

    this.barkMat = new THREE.ShaderMaterial({
      clipping: true,
      uniforms: {
        uTime: { value: 0 },
        tBark: { value: textures.treeBark },
        uFogColor: { value: new THREE.Color(0x04070d) },
        uFogDensity: { value: 0.0068 },
      },
      vertexShader: /* glsl */ `
        #include <clipping_planes_pars_vertex>
        uniform float uTime;
        attribute vec3 aTreeBase;
        attribute float aLocalHeight;

        varying vec2 vUv;
        varying vec3 vNormalW;
        varying float vViewDist;

        void main() {
          vUv = uv;
          vNormalW = normalize(mat3(modelMatrix) * normal);

          vec3 p = position;
          float gust = sin(uTime * 1.25 + aTreeBase.x * 0.13 + aTreeBase.z * 0.11)
                     + 0.45 * sin(uTime * 2.35 + aTreeBase.x * 0.27);
          float bend = pow(max(0.0, aLocalHeight * 0.22), 1.85) * 0.34;
          p.x += gust * bend;
          p.z += cos(uTime * 0.95 + aTreeBase.z * 0.15) * bend * 0.55;

          vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
          vViewDist = -mvPosition.z;
          #include <clipping_planes_vertex>
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: /* glsl */ `
        #include <clipping_planes_pars_fragment>
        precision highp float;
        uniform sampler2D tBark;
        uniform vec3 uFogColor;
        uniform float uFogDensity;

        varying vec2 vUv;
        varying vec3 vNormalW;
        varying float vViewDist;

        void main() {
          #include <clipping_planes_fragment>
          vec3 texCol = texture2D(tBark, vUv).rgb;
          vec3 n = normalize(vNormalW);
          vec3 moonDir = normalize(vec3(-0.56, 0.72, 0.42));
          vec3 rimDir = normalize(vec3(0.58, 0.42, -0.68));
          float diff = max(dot(n, moonDir), 0.0);
          float rim = max(dot(n, rimDir), 0.0);
          float hemi = n.y * 0.5 + 0.5;

          vec3 lit = texCol * (0.28 + hemi * 0.24 + diff * 0.85) + vec3(0.08, 0.11, 0.16) * rim;
          float fogF = 1.0 - exp(-uFogDensity * uFogDensity * vViewDist * vViewDist);
          vec3 col = mix(lit, uFogColor, clamp(fogF, 0.0, 1.0));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    const barkMesh = new THREE.Mesh(barkGeo, this.barkMat);
    barkMesh.frustumCulled = false;
    this.group.add(barkMesh);

    // 2. Per-Species Wind-Animated Leaf Sprig InstancedMeshes
    const texBroad = createLeafSprigTexture('broadleaf');
    const texPine = createLeafSprigTexture('pine');
    const texWillow = createLeafSprigTexture('willow');
    this.leafTextures.push(texBroad, texPine, texWillow);

    const cardBaseGeo = createCrossedLeafCardGeo();
    this.geometries.push(cardBaseGeo);

    const kindConfigs: { kind: TreeKind; tex: THREE.CanvasTexture; willowMode: number }[] = [
      { kind: 'autumn', tex: texBroad, willowMode: 0.0 },
      { kind: 'sakura', tex: texBroad, willowMode: 0.0 },
      { kind: 'sage', tex: texBroad, willowMode: 0.0 },
      { kind: 'willow', tex: texWillow, willowMode: 1.0 },
      { kind: 'pine', tex: texPine, willowMode: 0.0 },
    ];

    for (const cfg of kindConfigs) {
      const items = this.leavesByKind[cfg.kind];
      if (items.length === 0) continue;

      const geo = cardBaseGeo.clone();
      this.geometries.push(geo);

      const colors = new Float32Array(items.length * 3);
      const phases = new Float32Array(items.length);
      const bases = new Float32Array(items.length * 3);
      const heights = new Float32Array(items.length);

      for (let i = 0; i < items.length; i++) {
        colors[i * 3] = items[i].color.r;
        colors[i * 3 + 1] = items[i].color.g;
        colors[i * 3 + 2] = items[i].color.b;
        phases[i] = items[i].phase;
        bases[i * 3] = items[i].treeBase.x;
        bases[i * 3 + 1] = items[i].treeBase.y;
        bases[i * 3 + 2] = items[i].treeBase.z;
        heights[i] = items[i].localHeight;
      }

      geo.setAttribute('aColor', new THREE.InstancedBufferAttribute(colors, 3));
      geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));
      geo.setAttribute('aTreeBase', new THREE.InstancedBufferAttribute(bases, 3));
      geo.setAttribute('aLocalHeight', new THREE.InstancedBufferAttribute(heights, 1));

      const mat = new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        clipping: true,
        uniforms: {
          uTime: { value: 0 },
          tLeaf: { value: cfg.tex },
          uWillowMode: { value: cfg.willowMode },
          uFogColor: { value: new THREE.Color(0x04070d) },
          uFogDensity: { value: 0.0068 },
        },
        vertexShader: /* glsl */ `
          #include <clipping_planes_pars_vertex>
          uniform float uTime;
          uniform float uWillowMode;
          attribute vec3 aColor;
          attribute float aPhase;
          attribute vec3 aTreeBase;
          attribute float aLocalHeight;

          varying vec2 vUv;
          varying vec3 vColor;
          varying vec3 vNormalW;
          varying float vViewDist;

          void main() {
            vUv = uv;
            vColor = aColor;
            vNormalW = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);

            vec4 baseW = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
            vec3 lp = position;

            // Local leaf-sprig wind flutter
            float droopFactor = uWillowMode > 0.5 ? clamp(0.6 - lp.y, 0.15, 1.2) : 0.72;
            float flutter = sin(uTime * 3.6 + aPhase + baseW.x * 0.6 + lp.x * 2.1) * 0.14 * droopFactor;
            lp.x += flutter;
            lp.z += cos(uTime * 2.9 + aPhase * 1.3 + lp.y * 2.0) * 0.10 * droopFactor;

            vec4 worldPos = modelMatrix * instanceMatrix * vec4(lp, 1.0);

            // Synchronized tree-trunk wind sway so sprigs stay anchored to branches
            float gust = sin(uTime * 1.25 + aTreeBase.x * 0.13 + aTreeBase.z * 0.11)
                       + 0.45 * sin(uTime * 2.35 + aTreeBase.x * 0.27);
            float bend = pow(max(0.0, aLocalHeight * 0.22), 1.85) * 0.34;
            worldPos.x += gust * bend;
            worldPos.z += cos(uTime * 0.95 + aTreeBase.z * 0.15) * bend * 0.55;

            vec4 mvPosition = viewMatrix * worldPos;
            vViewDist = -mvPosition.z;
            #include <clipping_planes_vertex>
            gl_Position = projectionMatrix * mvPosition;
          }
        `,
        fragmentShader: /* glsl */ `
          #include <clipping_planes_pars_fragment>
          precision highp float;
          uniform sampler2D tLeaf;
          uniform vec3 uFogColor;
          uniform float uFogDensity;

          varying vec2 vUv;
          varying vec3 vColor;
          varying vec3 vNormalW;
          varying float vViewDist;

          void main() {
            #include <clipping_planes_fragment>
            vec4 tex = texture2D(tLeaf, vUv);
            if (tex.a < 0.42) discard;

            vec3 n = normalize(vNormalW);
            vec3 moonDir = normalize(vec3(-0.56, 0.72, 0.42));
            float diff = max(abs(dot(n, moonDir)), 0.18);
            float topGlow = clamp(vUv.y * 0.55 + 0.45, 0.35, 1.0);

            vec3 base = tex.rgb * vColor;
            vec3 lit = base * (0.36 + diff * 0.72) * topGlow;

            float fogF = 1.0 - exp(-uFogDensity * uFogDensity * vViewDist * vViewDist);
            vec3 col = mix(lit, uFogColor, clamp(fogF, 0.0, 1.0));
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      });
      this.leafMats.push(mat);

      const inst = new THREE.InstancedMesh(geo, mat, items.length);
      inst.frustumCulled = false;
      for (let i = 0; i < items.length; i++) {
        inst.setMatrixAt(i, items[i].matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      this.group.add(inst);
    }

    // Clear staging arrays once uploaded to GPU
    this.barkPos = [];
    this.barkNorm = [];
    this.barkUv = [];
    this.barkTreeBase = [];
    this.barkLocalHeight = [];
    this.barkIndices = [];
  }

  public update(time: number): void {
    if (this.barkMat) {
      this.barkMat.uniforms.uTime.value = time;
    }
    for (const mat of this.leafMats) {
      mat.uniforms.uTime.value = time;
    }
  }

  public dispose(): void {
    for (const g of this.geometries) g.dispose();
    this.barkMat?.dispose();
    for (const m of this.leafMats) m.dispose();
    for (const t of this.leafTextures) t.dispose();
  }
}

export interface ScatteredRockSpec {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  ry: number;
}

/**
 * Batches dozens of stratified craggy boulders across riverbanks & hillsides into just 2 GPU draw calls.
 */
export function createScatteredRocksMesh(specs: ScatteredRockSpec[]): THREE.Group {
  const group = new THREE.Group();
  const textures = getWorldTextures();
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x8a9cad,
    vertexColors: true,
    map: textures.wetCliff,
    roughness: 0.58,
    metalness: 0.14,
  });

  const dummy = new THREE.Object3D();
  for (let variant = 0; variant < 2; variant++) {
    const subset = specs.filter((_, idx) => idx % 2 === variant);
    if (subset.length === 0) continue;

    const inst = new THREE.InstancedMesh(getRockVariant(variant * 3 + 1, true), rockMat, subset.length);
    for (let i = 0; i < subset.length; i++) {
      const sp = subset[i];
      dummy.position.set(sp.x, sp.y, sp.z);
      dummy.rotation.set(0.06, sp.ry, -0.05);
      dummy.scale.set(sp.sx, sp.sy, sp.sz);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  }
  return group;
}

/**
 * GPU-animated Falling Sakura Blossom Petal Snow around Sakura Blossom Grove & Village Gate.
 */
export class SakuraPetalSystem {
  public mesh: THREE.InstancedMesh;
  private material: THREE.ShaderMaterial;

  constructor(centerX: number, centerZ: number, count = 340) {
    const petalGeo = new THREE.PlaneGeometry(0.16, 0.22);
    this.material = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        attribute vec3 aOffset;
        attribute vec3 aColor;
        attribute float aPhase;

        varying vec3 vColor;

        void main() {
          vColor = aColor;
          float fallCycle = fract(aPhase + uTime * 0.085);
          float y = aOffset.y + (1.0 - fallCycle) * 8.5;
          float windX = sin(uTime * 0.9 + aPhase * 6.28) * 1.85 + uTime * 0.55;
          float windZ = cos(uTime * 0.75 + aPhase * 4.5) * 1.45;
          vec3 center = vec3(
            aOffset.x + mod(windX, 34.0) - 17.0,
            y,
            aOffset.z + windZ
          );

          // Flutter tumble rotation per petal
          float ang = uTime * 3.2 + aPhase * 12.0;
          float s = sin(ang);
          float c = cos(ang);
          vec3 p = position;
          vec3 rotP = vec3(p.x * c - p.y * s * 0.5, p.x * s * 0.5 + p.y * c, p.z + sin(ang * 1.4) * 0.08);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(center + rotP, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying vec3 vColor;
        void main() {
          gl_FragColor = vec4(vColor, 0.92);
        }
      `,
    });

    this.mesh = new THREE.InstancedMesh(petalGeo, this.material, count);
    this.mesh.frustumCulled = false;

    const offsets = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    const dummy = new THREE.Object3D();
    const rng = mulberry32(55123);

    for (let i = 0; i < count; i++) {
      const ang = rng() * Math.PI * 2;
      const rad = rng() * 19.0;
      offsets[i * 3] = centerX + Math.cos(ang) * rad;
      offsets[i * 3 + 1] = 0.6 + rng() * 1.4;
      offsets[i * 3 + 2] = centerZ + Math.sin(ang) * rad;

      if (rng() > 0.65) {
        colors[i * 3] = 0.99;
        colors[i * 3 + 1] = 0.88;
        colors[i * 3 + 2] = 0.94;
      } else {
        colors[i * 3] = 0.96;
        colors[i * 3 + 1] = 0.62;
        colors[i * 3 + 2] = 0.78;
      }
      phases[i] = rng();
      dummy.position.set(0, 0, 0);
      dummy.updateMatrix();
      this.mesh.setMatrixAt(i, dummy.matrix);
    }

    petalGeo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 3));
    petalGeo.setAttribute('aColor', new THREE.InstancedBufferAttribute(colors, 3));
    petalGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  public update(time: number): void {
    this.material.uniforms.uTime.value = time;
  }

  public dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}

function createBambooCulmTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#588c4b';
    ctx.fillRect(0, 0, 64, 256);
    for (let x = 0; x < 64; x += 4) {
      ctx.fillStyle = x % 8 === 0 ? 'rgba(130, 184, 102, 0.25)' : 'rgba(34, 64, 30, 0.22)';
      ctx.fillRect(x, 0, 2, 256);
    }
    for (let y = 18; y < 256; y += 36) {
      ctx.fillStyle = '#2d4d25';
      ctx.fillRect(0, y, 64, 4);
      ctx.fillStyle = '#97c97a';
      ctx.fillRect(0, y + 4, 64, 3);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBambooLeafSprigTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);
    ctx.strokeStyle = '#588246';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(128, 250);
    ctx.quadraticCurveTo(132, 160, 126, 62);
    ctx.stroke();

    const drawBlade = (
      sx: number,
      sy: number,
      ex: number,
      ey: number,
      width: number,
      tone: string
    ) => {
      const mx = (sx + ex) * 0.5;
      const my = (sy + ey) * 0.5;
      const dx = ex - sx;
      const dy = ey - sy;
      const len = Math.max(1, Math.hypot(dx, dy));
      const nx = (-dy / len) * width;
      const ny = (dx / len) * width;
      ctx.fillStyle = tone;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(mx + nx, my + ny, ex, ey);
      ctx.quadraticCurveTo(mx - nx * 0.72, my - ny * 0.72, sx, sy);
      ctx.closePath();
      ctx.fill();
    };

    const blades: [number, number, number, number, number, string][] = [
      [128, 224, 34, 198, 12, '#629c52'],
      [128, 214, 224, 190, 12, '#5a914b'],
      [128, 186, 24, 146, 13, '#6fae5b'],
      [129, 178, 232, 142, 13, '#5d994e'],
      [127, 144, 36, 94, 12, '#79ba64'],
      [129, 138, 220, 88, 12, '#66a456'],
      [126, 102, 58, 36, 11, '#84c76e'],
      [128, 96, 198, 32, 11, '#70b05c'],
      [126, 72, 124, 12, 11, '#8dd175'],
    ];
    for (const [sx, sy, ex, ey, w, tone] of blades) {
      drawBlade(sx, sy, ex, ey, w, tone);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBambooGrove(
  centerX: number,
  centerZ: number,
  getHeight: (x: number, z: number) => number,
  count = 44
): {
  group: THREE.Group;
  update: (time: number) => void;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const rng = mulberry32(88317);
  const bambooUniforms = { uTime: { value: 0 } };

  // Arching segmented bamboo culm geometry (base radius 0.068 tapering cleanly to 0.020)
  const culmGeo = new THREE.CylinderGeometry(0.02, 0.068, 7.2, 7, 14, false);
  culmGeo.translate(0, 3.6, 0);
  const posAttr = culmGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const py = posAttr.getY(i);
    const hNorm = py / 7.2;
    const nodeBulge = 1 + Math.pow(Math.max(0, Math.cos(py * Math.PI * 1.45)), 12) * 0.16;
    const archX = Math.pow(hNorm, 2.0) * 0.68;
    posAttr.setX(i, posAttr.getX(i) * nodeBulge + archX);
    posAttr.setZ(i, posAttr.getZ(i) * nodeBulge);
  }
  culmGeo.computeVertexNormals();

  const culmTex = createBambooCulmTexture();
  const culmMat = new THREE.MeshStandardMaterial({
    color: 0x7ab567,
    map: culmTex,
    roughness: 0.56,
    metalness: 0.06,
    emissive: 0x1d3b19,
    emissiveIntensity: 0.36,
  });
  culmMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = bambooUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec3 bBase = vec3(0.0);
        #ifdef USE_INSTANCING
          bBase = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        #endif
        float bH = clamp(position.y / 7.2, 0.0, 1.0);
        float bSway = sin(uTime * 1.45 + bBase.x * 0.38 + bBase.z * 0.31) * 0.24 * (bH * bH);
        float bZ = cos(uTime * 1.12 + bBase.z * 0.44 - bBase.x * 0.25) * 0.16 * (bH * bH);
        transformed.x += bSway;
        transformed.z += bZ;`
      );
  };

  const culmMesh = new THREE.InstancedMesh(culmGeo, culmMat, count);

  // Feathery arching crossed leaf-sprig cards branching from upper internodes
  const sprigA = new THREE.PlaneGeometry(1.18, 1.32, 2, 4);
  sprigA.translate(0, 0.56, 0);
  const sPosA = sprigA.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sPosA.count; i++) {
    const sy = sPosA.getY(i);
    sPosA.setZ(i, sPosA.getZ(i) - Math.pow(sy / 1.32, 1.8) * 0.28);
  }
  sprigA.computeVertexNormals();

  const sprigTex = createBambooLeafSprigTexture();
  const sprigMat = new THREE.MeshStandardMaterial({
    color: 0x82c46c,
    map: sprigTex,
    alphaTest: 0.3,
    side: THREE.DoubleSide,
    roughness: 0.64,
    emissive: 0x20401c,
    emissiveIntensity: 0.38,
  });
  sprigMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = bambooUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec3 sBase = vec3(0.0);
        #ifdef USE_INSTANCING
          sBase = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        #endif
        float tipW = clamp(position.y / 1.3, 0.0, 1.0);
        transformed.x += sin(uTime * 2.1 + sBase.x * 0.7 + sBase.y * 0.4) * 0.18 * tipW;
        transformed.z += cos(uTime * 1.7 + sBase.z * 0.65) * 0.14 * tipW;`
      );
  };

  const sprigsPerCulm = 6;
  const sprigMesh = new THREE.InstancedMesh(sprigA, sprigMat, count * sprigsPerCulm);
  const dummy = new THREE.Object3D();
  const sprigDummy = new THREE.Object3D();
  let sprigIdx = 0;

  for (let i = 0; i < count; i++) {
    const clusterAngle = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.55;
    const radius = 1.4 + Math.sqrt(rng()) * 8.2;
    const bx = centerX + Math.cos(clusterAngle) * radius;
    const bz = centerZ + Math.sin(clusterAngle) * radius;
    const by = getHeight(bx, bz) - 0.08;
    const scaleH = 0.78 + rng() * 0.52;
    const rotY = rng() * Math.PI * 2;
    const lean = (rng() - 0.5) * 0.08;

    dummy.position.set(bx, by, bz);
    dummy.rotation.set(lean, rotY, (rng() - 0.5) * 0.07);
    dummy.scale.set(0.85 + rng() * 0.35, scaleH, 0.85 + rng() * 0.35);
    dummy.updateMatrix();
    culmMesh.setMatrixAt(i, dummy.matrix);

    // Attach upper feathery leaf-sprig twigs along the arching bamboo stem
    for (let s = 0; s < sprigsPerCulm; s++) {
      const hFrac = 0.48 + (s / (sprigsPerCulm - 1)) * 0.48;
      const localY = hFrac * 7.2;
      const localArchX = Math.pow(hFrac, 2.0) * 0.68;
      const twigYaw = rotY + (s % 2 === 0 ? 1 : -1) * (0.45 + rng() * 0.7);
      const worldArchX = bx + Math.cos(-rotY) * localArchX;
      const worldArchZ = bz + Math.sin(-rotY) * localArchX;

      sprigDummy.position.set(worldArchX, by + localY * scaleH, worldArchZ);
      sprigDummy.rotation.set(0.55 + rng() * 0.45, twigYaw, (rng() - 0.5) * 0.35);
      const spScale = 0.82 + (1 - hFrac * 0.35) * 0.55;
      sprigDummy.scale.set(spScale, spScale, spScale);
      sprigDummy.updateMatrix();
      sprigMesh.setMatrixAt(sprigIdx++, sprigDummy.matrix);
    }
  }

  culmMesh.instanceMatrix.needsUpdate = true;
  sprigMesh.instanceMatrix.needsUpdate = true;
  group.add(culmMesh, sprigMesh);

  return {
    group,
    update: (time: number) => {
      bambooUniforms.uTime.value = time;
    },
    dispose: () => {
      culmGeo.dispose();
      culmTex.dispose();
      culmMat.dispose();
      sprigA.dispose();
      sprigTex.dispose();
      sprigMat.dispose();
    },
  };
}
