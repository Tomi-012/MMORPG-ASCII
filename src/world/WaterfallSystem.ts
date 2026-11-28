import * as THREE from 'three';
import { WorldLightAnchor } from '../data/types';
import { WATER_LEVEL } from '../engine/WaterReflection';
import { getRockVariant } from './OrganicNature';
import { getWorldTextures } from './ProceduralTextures';
import { WATERFALL_POS, WATERFALL_SIDE_POS } from './WorldBuilder';

interface DropParticle {
  x: number;
  y: number;
  z: number;
  vy: number;
  vx: number;
  vz: number;
  scale: number;
  phase: number;
  isSide: boolean;
}

interface RiverStreakParticle {
  progress: number;
  speed: number;
  laneOffset: number;
  lengthScale: number;
  branch: number;
}

/**
 * Grand Twin-Tier Volumetric Waterfall Gorge & Actively Flowing Surface River Rapids:
 * - Craggy faceted stratified wet cliffs & split cascade boulders (zero smooth egg blobs)
 * - Cascading dual waterfalls + swirling plunge mist + Vermilion Water Torii Gate
 * - 340 falling droplets + 180 flowing 3D river surface foam-flecks streaming downstream
 */
export class WaterfallSystem {
  public group: THREE.Group;
  public lightAnchors: WorldLightAnchor[] = [];
  private curtainMat: THREE.ShaderMaterial;
  private mistMat: THREE.ShaderMaterial;
  private dropMesh: THREE.InstancedMesh;
  private drops: DropParticle[] = [];
  private flowMesh: THREE.InstancedMesh;
  private flowParticles: RiverStreakParticle[] = [];
  private dummy = new THREE.Object3D();
  private rippleTimer = 0;

  constructor() {
    this.group = new THREE.Group();
    const textures = getWorldTextures();
    const wx = WATERFALL_POS.x;
    const wz = WATERFALL_POS.z;
    const sx = WATERFALL_SIDE_POS.x;
    const sz = WATERFALL_SIDE_POS.z;

    // 1. Craggy faceted stratified wet cliff rocks
    const wetRockMat = new THREE.MeshStandardMaterial({
      color: 0xa8b8c8,
      vertexColors: true,
      map: textures.wetCliff,
      roughness: 0.44,
      metalness: 0.16,
    });
    const darkRockMat = new THREE.MeshStandardMaterial({
      color: 0x6f7f94,
      vertexColors: true,
      map: textures.wetCliff,
      roughness: 0.62,
      metalness: 0.12,
    });

    const cliffBlocks: [number, number, number, number, number, number][] = [
      // Left grand cliff amphitheater
      [wx - 9.8, 6.8, wz - 0.8, 6.8, 7.6, 5.2],
      [wx - 6.8, 3.0, wz + 1.2, 4.6, 4.2, 3.8],
      [wx - 13.5, 3.6, wz + 4.5, 5.2, 5.2, 4.8],
      // Central rocky buttress splitting Main Falls & Side Falls
      [wx + 8.6, 6.4, wz - 0.6, 5.4, 7.2, 4.8],
      [wx + 6.4, 2.8, wz + 1.4, 3.8, 3.8, 3.6],
      // Right flank past Side Falls
      [sx + 6.8, 5.6, sz + 0.2, 5.2, 6.4, 4.5],
      [sx + 8.8, 2.5, sz + 3.2, 4.0, 3.4, 3.8],
      // Protruding split crags inside the main cascade
      [wx - 3.0, 5.8, wz + 1.2, 2.3, 2.4, 2.1],
      [wx + 2.8, 6.2, wz + 1.0, 2.4, 2.7, 2.0],
      [wx - 0.3, 2.2, wz + 1.8, 2.2, 1.7, 1.8],
      [wx - 4.4, 1.6, wz + 2.3, 1.8, 1.4, 1.6],
      // High back ridge crest
      [wx + 4.0, 11.8, wz - 3.2, 22.0, 5.4, 4.8],
    ];

    cliffBlocks.forEach(([x, y, z, scx, scy, scz], i) => {
      const m = new THREE.Mesh(getRockVariant(i, false), i % 2 === 0 ? wetRockMat : darkRockMat);
      m.position.set(x, y, z);
      m.scale.set(scx, scy, scz);
      m.rotation.set(i * 0.42, i * 0.85, i * 0.18);
      this.group.add(m);
    });

    // 2. Jagged craggy mossy cliff ledges (restrained emerald tone so zero glare)
    const mossMat = new THREE.MeshStandardMaterial({ color: 0x2d5e2b, roughness: 0.84 });
    const brightMossMat = new THREE.MeshStandardMaterial({ color: 0x447d39, roughness: 0.78 });

    for (let i = 0; i < 38; i++) {
      const t = i / 37;
      const mx = wx - 11.0 + t * 34.0;
      const my = 5.4 + Math.sin(t * Math.PI * 4) * 0.75 + (i % 3) * 0.22;
      const mz = wz + 2.15 + Math.cos(t * Math.PI * 3) * 0.55;
      const tuft = new THREE.Mesh(getRockVariant(i + 3, false), i % 3 === 0 ? brightMossMat : mossMat);
      tuft.position.set(mx, my, mz);
      const s = 0.76 + (i % 4) * 0.22;
      tuft.scale.set(s * 1.4, s * 0.54, s * 0.92);
      tuft.rotation.set(0, i * 0.9, 0);
      this.group.add(tuft);
    }

    // 3. Animated Multi-Layer GLSL Falling Water Curtains
    this.curtainMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        uniform float uTime;
        varying vec2 vUv;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }

        void main() {
          float colA = sin(vUv.x * 68.0 + sin(vUv.y * 9.0 - uTime * 4.8) * 1.3);
          float colB = sin(vUv.x * 130.0 - sin(vUv.y * 15.0 - uTime * 7.8) * 1.0);
          float fallA = fract(vUv.y * 5.0 + uTime * 1.65 + hash(vec2(floor(vUv.x * 56.0), 1.0)));
          float fallB = fract(vUv.y * 8.0 + uTime * 2.55 + hash(vec2(floor(vUv.x * 96.0), 2.0)));

          float streak = smoothstep(0.08, 0.90, colA * 0.5 + 0.5) * smoothstep(0.12, 0.95, fallA);
          streak += smoothstep(0.22, 0.95, colB * 0.5 + 0.5) * smoothstep(0.18, 0.98, fallB) * 0.82;

          float edgeFade = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
          float bottomFoam = smoothstep(0.35, 0.0, vUv.y);
          float midSplash = exp(-pow((vUv.y - 0.44) * 7.5, 2.0)) * 0.65;

          float alpha = clamp((streak * 0.72 + bottomFoam * 0.82 + midSplash) * edgeFade, 0.0, 0.92);
          vec3 waterTint = mix(
            vec3(0.45, 0.60, 0.78),
            vec3(0.90, 0.94, 0.98),
            clamp(streak * 0.60 + bottomFoam + midSplash, 0.0, 1.0)
          );
          gl_FragColor = vec4(waterTint, alpha);
        }
      `,
    });

    const curtains: [number, number, number, number, number][] = [
      [wx, 6.8, wz + 1.55, 11.4, 13.8],
      [wx - 4.8, 5.6, wz + 2.2, 4.6, 11.4],
      [wx + 4.8, 5.8, wz + 2.15, 4.5, 11.8],
      [sx, 5.2, sz + 1.5, 6.2, 10.6],
    ];
    for (const [cx, cy, cz, w, h] of curtains) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 8, 8), this.curtainMat);
      mesh.position.set(cx, cy, cz);
      mesh.rotation.x = -0.14;
      this.group.add(mesh);
    }

    // 4. Gentle swirling plunge-pool mist clouds
    this.mistMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        uniform float uTime;
        varying vec2 vUv;

        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          float swirl = sin(p.x * 5.2 + uTime * 2.2) * cos(p.y * 4.8 - uTime * 1.8) * 0.25 + 0.75;
          float mask = smoothstep(1.0, 0.1, r) * swirl;
          vec3 col = mix(vec3(0.50, 0.64, 0.78), vec3(0.86, 0.92, 0.98), smoothstep(0.8, 0.1, r));
          gl_FragColor = vec4(col, mask * 0.42);
        }
      `,
    });

    const mistPositions: [number, number, number, number][] = [
      [wx, 1.35, wz + 3.2, 13.0],
      [wx - 4.8, 1.05, wz + 3.8, 8.6],
      [wx + 4.8, 1.1, wz + 3.6, 8.2],
      [wx, 5.4, wz + 2.6, 9.6],
      [sx, 1.0, sz + 2.8, 8.0],
    ];
    for (const [mx, my, mz, s] of mistPositions) {
      const mist = new THREE.Mesh(new THREE.PlaneGeometry(s, s * 0.56), this.mistMat);
      mist.position.set(mx, my, mz);
      mist.rotation.x = -0.24;
      this.group.add(mist);
    }

    // 5. Vermilion Water Torii Gate standing ankle-deep near Waterfall Plunge Pool
    const torii = new THREE.Group();
    torii.position.set(-28.0, 0, -23.5);
    torii.rotation.y = 0.28;
    const redMat = new THREE.MeshStandardMaterial({ color: 0xa8322c, roughness: 0.52 });
    const blackCapMat = new THREE.MeshStandardMaterial({ color: 0x202630, roughness: 0.65 });
    for (const side of [-2.4, 2.4]) {
      const colMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 6.2, 8), redMat);
      colMesh.position.set(side, 3.0, 0);
      torii.add(colMesh);
    }
    const kasagi = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.42, 0.62), blackCapMat);
    kasagi.position.y = 6.1;
    torii.add(kasagi);
    const nuki = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.34, 0.36), redMat);
    nuki.position.y = 5.05;
    torii.add(nuki);
    const plaque = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 1.0, 0.16),
      new THREE.MeshStandardMaterial({ color: 0xe6b252, emissive: 0x6b450c, emissiveIntensity: 0.45 })
    );
    plaque.position.y = 5.55;
    torii.add(plaque);
    this.group.add(torii);

    // 6. 340 Instanced Cascading Water Droplets
    const dropCount = 340;
    const dropGeo = new THREE.BoxGeometry(0.11, 0.62, 0.11);
    const dropMat = new THREE.MeshBasicMaterial({ color: 0xe2effc });
    this.dropMesh = new THREE.InstancedMesh(dropGeo, dropMat, dropCount);
    this.dropMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    for (let i = 0; i < dropCount; i++) {
      const isSide = i >= 245;
      const baseX = isSide ? sx : wx;
      const baseZ = isSide ? sz : wz;
      const spread = isSide ? 6.0 : 13.5;
      const maxH = isSide ? 10.2 : 13.5;
      this.drops.push({
        x: baseX + (Math.random() - 0.5) * spread,
        y: Math.random() * maxH,
        z: baseZ + 1.5 + Math.random() * 2.5,
        vy: -(6.0 + Math.random() * 6.5),
        vx: (Math.random() - 0.5) * 0.5,
        vz: 0.4 + Math.random() * 0.85,
        scale: 0.7 + Math.random() * 0.9,
        phase: Math.random() * Math.PI * 2,
        isSide,
      });
    }
    this.group.add(this.dropMesh);

    // 7. 180 Animated 3D River-Surface Foam Streaks actively gliding downstream!
    const flowCount = 180;
    const flowGeo = new THREE.PlaneGeometry(0.14, 1.45);
    flowGeo.rotateX(-Math.PI / 2);
    const flowMat = new THREE.MeshBasicMaterial({
      color: 0xd4e8fa,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    this.flowMesh = new THREE.InstancedMesh(flowGeo, flowMat, flowCount);
    this.flowMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.flowMesh.renderOrder = 3;

    for (let i = 0; i < flowCount; i++) {
      this.flowParticles.push({
        progress: Math.random(),
        speed: 0.065 + Math.random() * 0.055,
        laneOffset: (Math.random() * 2 - 1) * 7.8,
        lengthScale: 0.65 + Math.random() * 0.95,
        branch: i % 3 === 0 ? 1 : 0,
      });
    }
    this.group.add(this.flowMesh);

    // Light pool anchors over waterfall plunges (replaces static PointLights for shader speed)
    this.lightAnchors.push(
      { x: wx, y: 6.8, z: wz + 6.5, color: 0xc4ddf5, intensity: 15, distance: 34 },
      { x: sx, y: 5.5, z: sz + 5.0, color: 0xa8cce8, intensity: 10, distance: 24 }
    );
  }

  public update(
    dt: number,
    time: number,
    onSpawnRipple?: (x: number, z: number, strength: number) => void
  ): void {
    this.curtainMat.uniforms.uTime.value = time;
    this.mistMat.uniforms.uTime.value = time;

    for (let i = 0; i < this.drops.length; i++) {
      const d = this.drops[i];
      d.y += d.vy * dt;
      d.x += d.vx * dt;
      d.z += d.vz * dt;

      if (d.y < WATER_LEVEL) {
        const baseX = d.isSide ? WATERFALL_SIDE_POS.x : WATERFALL_POS.x;
        const baseZ = d.isSide ? WATERFALL_SIDE_POS.z : WATERFALL_POS.z;
        d.x = baseX + (Math.random() - 0.5) * (d.isSide ? 6.0 : 13.5);
        d.y = (d.isSide ? 9.6 : 12.6) + Math.random() * 1.6;
        d.z = baseZ + 1.4 + Math.random() * 1.4;
      }

      this.dummy.position.set(d.x, d.y, d.z);
      this.dummy.scale.set(d.scale, d.scale * (d.y < 1.8 ? 0.42 : 1.2), d.scale);
      this.dummy.rotation.set(0, 0, Math.sin(time * 2.2 + d.phase) * 0.08);
      this.dummy.updateMatrix();
      this.dropMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.dropMesh.instanceMatrix.needsUpdate = true;

    // Update 180 gliding river surface foam filaments along Mirror Lake + West/East Streams
    for (let i = 0; i < this.flowParticles.length; i++) {
      const fp = this.flowParticles[i];
      fp.progress = (fp.progress + fp.speed * dt) % 1.0;
      const t = fp.progress;

      let px = 0;
      let pz = 0;
      let yaw = 0;
      if (i >= 120) {
        // West or East connected river channels draining Mirror Lake south along exact spline tangents
        const isWest = i % 2 === 0;
        pz = THREE.MathUtils.lerp(12.0, 78.0, t);
        if (isWest) {
          const wZ = Math.max(0, pz - 14.0);
          px = -26.0 + Math.sin(wZ * 0.14) * 3.6 + fp.laneOffset * 0.24;
          const dxDz = pz > 14.0 ? Math.cos(wZ * 0.14) * 3.6 * 0.14 : 0;
          yaw = Math.atan2(dxDz, 1.0);
        } else {
          const eZ = Math.max(0, pz - 10.0);
          const smT = Math.min(1, Math.max(0, (pz - 14.0) / 12.0));
          const smoothBend = smT * smT * (3 - 2 * smT) * 6.0;
          px = 6.0 + eZ * 0.46 + Math.sin(eZ * 0.14) * 3.0 + smoothBend + fp.laneOffset * 0.24;
          const dSmoothDz = pz > 14.0 && pz < 26.0 ? 6.0 * smT * (1 - smT) * (6.0 / 12.0) : 0;
          const dxDz = pz > 10.0 ? 0.46 + Math.cos(eZ * 0.14) * 3.0 * 0.14 + dSmoothDz : 0.42;
          yaw = Math.atan2(dxDz, 1.0);
        }
      } else {
        const startX = fp.branch === 1 ? -16.8 : -31.5;
        const startZ = fp.branch === 1 ? -34.5 : -32.0;
        pz = THREE.MathUtils.lerp(startZ, 18.0, t);
        const streamCenterX =
          THREE.MathUtils.lerp(startX, -9.5, Math.pow(t, 0.85)) + Math.sin(t * Math.PI * 2.4) * 2.1;
        px = streamCenterX + fp.laneOffset * (0.45 + t * 0.75);

        const tangentX = (-9.5 - startX) * 0.85 + Math.cos(t * Math.PI * 2.4) * 5.0;
        const tangentZ = 18.0 - startZ;
        yaw = Math.atan2(tangentX, tangentZ);
      }

      const fade = Math.sin(t * Math.PI);
      this.dummy.position.set(px, WATER_LEVEL + 0.032, pz);
      this.dummy.rotation.set(0, yaw, 0);
      this.dummy.scale.set(0.85, 1.0, fp.lengthScale * (0.4 + fade * 0.9));
      this.dummy.updateMatrix();
      this.flowMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.flowMesh.instanceMatrix.needsUpdate = true;

    this.rippleTimer += dt;
    if (this.rippleTimer > 0.36 && onSpawnRipple) {
      this.rippleTimer = 0;
      const useSide = Math.random() < 0.35;
      const bx = useSide ? WATERFALL_SIDE_POS.x : WATERFALL_POS.x;
      const bz = useSide ? WATERFALL_SIDE_POS.z : WATERFALL_POS.z;
      onSpawnRipple(bx + (Math.random() - 0.5) * 10.0, bz + 3.0 + Math.random() * 2.6, 0.72);
    }
  }
}
