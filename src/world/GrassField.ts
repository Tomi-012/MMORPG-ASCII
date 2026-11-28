import * as THREE from 'three';
import { WATER_LEVEL } from '../engine/WaterReflection';
import { getTerrainHeight, MOONLIT_CAVE_POS, SAKURA_GROVE_POS, WORLD_LIMIT } from './WorldBuilder';

/**
 * 18,000 lush interactive instanced grass blades + 2,000 wildflowers (including Sakura grove blossoms)
 * + 5 volumetric slanted moonlight shafts + 220 fireflies spanning all meadows, hillsides & riverbanks.
 */
export class GrassField {
  public mesh: THREE.InstancedMesh;
  public wildflowerMesh: THREE.InstancedMesh;
  public moonbeams: THREE.Group;
  public fireflies: THREE.Points;
  private material: THREE.ShaderMaterial;
  private flowerMat: THREE.ShaderMaterial;
  private beamMats: THREE.ShaderMaterial[] = [];
  private fireflyMat: THREE.ShaderMaterial;

  constructor(bladeCount = 18000) {
    // Full lush needle blade reading vividly in ASCII while keeping fast FPS
    const bladeGeo = new THREE.PlaneGeometry(0.13, 1.05, 1, 3);
    bladeGeo.translate(0, 0.525, 0);

    const pos = bladeGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = y / 1.05;
      pos.setX(i, pos.getX(i) * (1.0 - t * 0.78));
    }
    bladeGeo.computeVertexNormals();

    this.material = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uPlayerPos: { value: new THREE.Vector3() },
        uHorsePos: { value: new THREE.Vector3() },
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uPlayerPos;
        uniform vec3 uHorsePos;

        attribute vec3 aColor;
        attribute float aPhase;

        varying vec3 vColor;
        varying float vTip;

        void main() {
          vColor = aColor;
          vTip = clamp(position.y / 1.05, 0.0, 1.0);

          vec4 worldBase = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          vec3 localPos = position;

          float sway = sin(uTime * 2.1 + worldBase.x * 0.44 + worldBase.z * 0.36 + aPhase) * 0.28;
          localPos.x += sway * vTip * vTip;
          localPos.z += cos(uTime * 1.6 + aPhase) * 0.14 * vTip * vTip;

          vec2 toPlayer = worldBase.xz - uPlayerPos.xz;
          float distP = length(toPlayer);
          if (distP < 2.6 && distP > 0.001) {
            float push = (1.0 - distP / 2.6) * 0.76 * vTip;
            vec2 dir = toPlayer / distP;
            localPos.x += dir.x * push;
            localPos.z += dir.y * push;
            localPos.y *= (1.0 - push * 0.35);
          }

          vec2 toHorse = worldBase.xz - uHorsePos.xz;
          float distH = length(toHorse);
          if (distH < 3.1 && distH > 0.001) {
            float pushH = (1.0 - distH / 3.1) * 0.88 * vTip;
            vec2 dirH = toHorse / distH;
            localPos.x += dirH.x * pushH;
            localPos.z += dirH.y * pushH;
            localPos.y *= (1.0 - pushH * 0.38);
          }

          vec4 worldPos = instanceMatrix * vec4(localPos, 1.0);
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying vec3 vColor;
        varying float vTip;

        void main() {
          vec3 base = vColor * 0.24;
          vec3 tip = vColor * 1.02 + vec3(0.02, 0.05, 0.02);
          vec3 col = mix(base, tip, pow(vTip, 0.72));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.mesh = new THREE.InstancedMesh(bladeGeo, this.material, bladeCount);
    this.mesh.frustumCulled = false;

    const colors = new Float32Array(bladeCount * 3);
    const phases = new Float32Array(bladeCount);
    const dummy = new THREE.Object3D();
    const c = new THREE.Color();

    let placed = 0;
    let attempts = 0;
    const maxAttempts = bladeCount * 7;

    while (placed < bladeCount && attempts < maxAttempts) {
      attempts++;
      let x: number;
      let z: number;

      if (placed < bladeCount * 0.24) {
        // Dense emerald meadow bank north of spawn & Moonlit Cave clearing
        x = -24 + Math.random() * 42;
        z = -31 + Math.random() * 23;
      } else if (placed < bladeCount * 0.40) {
        // Sakura Blossom Grove & Waterfall meadow rim
        x = -62 + Math.random() * 32;
        z = -20 + Math.random() * 34;
      } else if (placed < bladeCount * 0.58) {
        // Crimson Torii Village, Western Stream banks & Southern outer hills
        x = -68 + Math.random() * 46;
        z = 16 + Math.random() * 58;
      } else if (placed < bladeCount * 0.76) {
        // Eastern Riverbanks, Spider Woods, Ruined Castle & Shogun outskirts
        x = 8 + Math.random() * 64;
        z = 6 + Math.random() * 68;
      } else {
        // Uniform full-map fill across every remaining meadow & ridge
        x = (Math.random() * 2 - 1) * (WORLD_LIMIT - 4);
        z = (Math.random() * 2 - 1) * (WORLD_LIMIT - 4);
      }

      const h = getTerrainHeight(x, z);
      const onSanctuary = x > 16.0 && x < 55.0 && z > -50.0 && z < -11.0 && h > 1.45;
      const onCity = x >= -19.5 && x <= 7.5 && z >= 45.0 && z <= 71.0 && h > 0.65;
      const onShogun = Math.hypot(x - 58, z - 56) < 13.5;
      const inCavePool = Math.hypot(x - MOONLIT_CAVE_POS.x, z - (MOONLIT_CAVE_POS.z + 2.8)) < 3.6;
      if (h < WATER_LEVEL + 0.05 || h > 2.95 || onSanctuary || onCity || onShogun || inCavePool) continue;

      dummy.position.set(x, h - 0.04, z);
      dummy.rotation.set(
        (Math.random() - 0.5) * 0.36,
        Math.random() * Math.PI * 2,
        (Math.random() - 0.5) * 0.44
      );
      const isShoreReed = h < 0.25;
      const scaleH = isShoreReed ? 1.15 + Math.random() * 0.9 : 0.75 + Math.random() * 0.9;
      dummy.scale.set(0.85 + Math.random() * 0.5, scaleH, 1.0);
      dummy.updateMatrix();
      this.mesh.setMatrixAt(placed, dummy.matrix);

      const tint = Math.random();
      if (tint > 0.90) {
        c.setRGB(0.42, 0.66, 0.50);
      } else if (tint > 0.50) {
        c.setRGB(0.17, 0.48, 0.25);
      } else {
        c.setRGB(0.10, 0.32, 0.17);
      }
      colors[placed * 3] = c.r;
      colors[placed * 3 + 1] = c.g;
      colors[placed * 3 + 2] = c.b;
      phases[placed] = Math.random() * Math.PI * 2;
      placed++;
    }

    this.mesh.count = placed;
    bladeGeo.setAttribute('aColor', new THREE.InstancedBufferAttribute(colors, 3));
    bladeGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));
    this.mesh.instanceMatrix.needsUpdate = true;

    // === 2,200 INSTANCED MEADOW WILDFLOWERS (Moonlit Cave lavender/white + Lake amber/rose specks!) ===
    const flowerCount = 2200;
    const flowerGeo = new THREE.OctahedronGeometry(0.14, 0);
    flowerGeo.scale(1.2, 0.42, 1.2);
    this.flowerMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: /* glsl */ `
        uniform float uTime;
        attribute vec3 aColor;
        attribute float aPhase;
        varying vec3 vColor;
        void main() {
          vColor = aColor;
          vec4 wb = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          vec3 lp = position;
          lp.x += sin(uTime * 1.9 + aPhase + wb.x) * 0.08;
          vec4 wp = instanceMatrix * vec4(lp, 1.0);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying vec3 vColor;
        void main() {
          gl_FragColor = vec4(vColor, 1.0);
        }
      `,
    });
    this.wildflowerMesh = new THREE.InstancedMesh(flowerGeo, this.flowerMat, flowerCount);
    this.wildflowerMesh.frustumCulled = false;

    const fColors = new Float32Array(flowerCount * 3);
    const fPhases = new Float32Array(flowerCount);
    let fPlaced = 0;
    let fAtt = 0;

    while (fPlaced < flowerCount && fAtt < flowerCount * 8) {
      fAtt++;
      let fx: number;
      let fz: number;
      const nearCave = fPlaced < 600;
      const nearSakura = !nearCave && fPlaced < 1150;
      if (nearCave) {
        const ang = Math.random() * Math.PI * 2;
        const rad = 3.2 + Math.random() * 14.0;
        fx = MOONLIT_CAVE_POS.x + Math.cos(ang) * rad;
        fz = MOONLIT_CAVE_POS.z + 4.0 + Math.sin(ang) * rad;
      } else if (nearSakura) {
        // Fallen pink/white Sakura blossom carpet in Sakura Grove!
        const ang = Math.random() * Math.PI * 2;
        const rad = 3.2 + Math.random() * 14.5;
        fx = SAKURA_GROVE_POS.x + Math.cos(ang) * rad;
        fz = SAKURA_GROVE_POS.z + Math.sin(ang) * rad;
      } else {
        fx = (Math.random() * 2 - 1) * (WORLD_LIMIT - 5);
        fz = (Math.random() * 2 - 1) * (WORLD_LIMIT - 5);
      }

      const fy = getTerrainHeight(fx, fz);
      const onSanctuary = fx > 16.0 && fx < 55.0 && fz > -50.0 && fz < -11.0 && fy > 1.45;
      const onCity = fx >= -19.5 && fx <= 7.5 && fz >= 45.0 && fz <= 71.0 && fy > 0.65;
      const onShogun = Math.hypot(fx - 58, fz - 56) < 13.5;
      if (fy < WATER_LEVEL + 0.08 || fy > 2.65 || onSanctuary || onCity || onShogun) continue;

      dummy.position.set(fx, fy + (nearSakura ? 0.12 : 0.42 + Math.random() * 0.3), fz);
      dummy.rotation.set(0, Math.random() * Math.PI, 0);
      const sc = nearCave ? 0.9 + Math.random() * 0.7 : 0.75 + Math.random() * 0.6;
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      this.wildflowerMesh.setMatrixAt(fPlaced, dummy.matrix);

      const pick = Math.random();
      if (nearSakura) {
        if (pick > 0.4) c.setRGB(0.96, 0.64, 0.78);
        else c.setRGB(0.99, 0.86, 0.92);
      } else if (nearCave) {
        if (pick > 0.45) c.setRGB(0.88, 0.94, 1.0);
        else c.setRGB(0.76, 0.56, 0.92);
      } else if (pick > 0.65) {
        c.setRGB(0.95, 0.88, 0.64);
      } else if (pick > 0.32) {
        c.setRGB(0.94, 0.48, 0.58);
      } else {
        c.setRGB(0.84, 0.92, 0.98);
      }
      fColors[fPlaced * 3] = c.r;
      fColors[fPlaced * 3 + 1] = c.g;
      fColors[fPlaced * 3 + 2] = c.b;
      fPhases[fPlaced] = Math.random() * Math.PI * 2;
      fPlaced++;
    }
    this.wildflowerMesh.count = fPlaced;
    flowerGeo.setAttribute('aColor', new THREE.InstancedBufferAttribute(fColors, 3));
    flowerGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(fPhases, 1));
    this.wildflowerMesh.instanceMatrix.needsUpdate = true;

    // === 5 VOLUMETRIC SLANTED MOONBEAM SHAFTS (Reference 5 light shafts!) ===
    this.moonbeams = new THREE.Group();
    const beamConfigs: [number, number, number, number, number][] = [
      [MOONLIT_CAVE_POS.x - 4.5, 11.5, MOONLIT_CAVE_POS.z + 7.0, 9.5, 24.0],
      [-9.5, 11.5, -13.5, 8.2, 23.0],
      [-28.0, 12.5, -24.5, 10.5, 25.0],
      [28.0, 13.0, -24.0, 9.5, 24.0],
      [14.0, 11.5, 31.0, 9.0, 23.0],
    ];
    for (let i = 0; i < beamConfigs.length; i++) {
      const [bx, by, bz, bw, bh] = beamConfigs[i];
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: i * 1.7 },
        },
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
          uniform float uPhase;
          varying vec2 vUv;
          void main() {
            float horiz = pow(sin(vUv.x * 3.14159265), 1.8);
            float vert = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.2, vUv.y);
            float shimmer = 0.85 + 0.15 * sin(uTime * 0.9 + uPhase + vUv.x * 4.0);
            float alpha = horiz * vert * shimmer * 0.11;
            vec3 col = vec3(0.68, 0.82, 0.98);
            gl_FragColor = vec4(col, alpha);
          }
        `,
      });
      this.beamMats.push(mat);

      const planeA = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), mat);
      planeA.position.set(bx, by, bz);
      planeA.rotation.set(0.18, 0.35, -0.34);
      this.moonbeams.add(planeA);

      const planeB = new THREE.Mesh(new THREE.PlaneGeometry(bw * 0.78, bh), mat);
      planeB.position.set(bx, by, bz);
      planeB.rotation.set(0.18, 0.35 + Math.PI * 0.45, -0.34);
      this.moonbeams.add(planeB);
    }

    // === 240 FLOATING MOONLIT FIREFLIES & DEW SPARKS ===
    const fireflyCount = 240;
    const fPos = new Float32Array(fireflyCount * 3);
    const fSeed = new Float32Array(fireflyCount);
    for (let i = 0; i < fireflyCount; i++) {
      const fx = (Math.random() * 2 - 1) * 72;
      const fz = (Math.random() * 2 - 1) * 68;
      const fy = Math.max(0.45, getTerrainHeight(fx, fz)) + 0.5 + Math.random() * 3.6;
      fPos[i * 3] = fx;
      fPos[i * 3 + 1] = fy;
      fPos[i * 3 + 2] = fz;
      fSeed[i] = Math.random() * Math.PI * 2;
    }
    const fGeo = new THREE.BufferGeometry();
    fGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
    fGeo.setAttribute('aSeed', new THREE.BufferAttribute(fSeed, 1));

    this.fireflyMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uTime: { value: 0 } },
      vertexShader: /* glsl */ `
        uniform float uTime;
        attribute float aSeed;
        varying float vPulse;
        void main() {
          vec3 p = position;
          p.y += sin(uTime * 1.4 + aSeed) * 0.4;
          p.x += cos(uTime * 0.95 + aSeed * 1.7) * 0.5;
          vPulse = 0.55 + 0.45 * sin(uTime * 2.8 + aSeed * 3.0);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(28.0 / -mv.z, 2.5, 6.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying float vPulse;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          vec3 col = mix(vec3(0.72, 0.92, 0.99), vec3(1.0, 0.88, 0.55), vPulse);
          gl_FragColor = vec4(col, (1.0 - d * 2.0) * vPulse);
        }
      `,
    });
    this.fireflies = new THREE.Points(fGeo, this.fireflyMat);
  }

  public update(time: number, playerPos: THREE.Vector3, horsePos: THREE.Vector3): void {
    this.material.uniforms.uTime.value = time;
    this.material.uniforms.uPlayerPos.value.copy(playerPos);
    this.material.uniforms.uHorsePos.value.copy(horsePos);
    this.flowerMat.uniforms.uTime.value = time;
    this.fireflyMat.uniforms.uTime.value = time;
    for (const bm of this.beamMats) {
      bm.uniforms.uTime.value = time;
    }
  }
}
