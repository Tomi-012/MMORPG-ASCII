import * as THREE from 'three';
import { WATER_LEVEL } from '../engine/WaterReflection';
import { getTerrainHeight, WORLD_LIMIT } from './WorldBuilder';

/**
 * 13,500 swaying instanced grass blades & tall shoreline reeds carpeting the meadow banks,
 * waterfall rim, cypress islet, pagoda hill, and castle grounds (Reference 2's wall-to-wall
 * angled green '/' '\' '|' grass carpet with sunlit dew tips & interactive player/horse bending!).
 */
export class GrassField {
  public mesh: THREE.InstancedMesh;
  public fireflies: THREE.Points;
  private material: THREE.ShaderMaterial;
  private fireflyMat: THREE.ShaderMaterial;

  constructor(bladeCount = 13500) {
    const bladeGeo = new THREE.PlaneGeometry(0.17, 1.08, 1, 3);
    bladeGeo.translate(0, 0.54, 0);

    const pos = bladeGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = y / 1.08;
      pos.setX(i, pos.getX(i) * (1.0 - t * 0.72));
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
          vTip = clamp(position.y / 1.08, 0.0, 1.0);

          vec4 worldBase = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          vec3 localPos = position;

          float sway = sin(uTime * 2.0 + worldBase.x * 0.42 + worldBase.z * 0.34 + aPhase) * 0.28;
          localPos.x += sway * vTip * vTip;
          localPos.z += cos(uTime * 1.5 + aPhase) * 0.14 * vTip * vTip;

          vec2 toPlayer = worldBase.xz - uPlayerPos.xz;
          float distP = length(toPlayer);
          if (distP < 2.5 && distP > 0.001) {
            float push = (1.0 - distP / 2.5) * 0.72 * vTip;
            vec2 dir = toPlayer / distP;
            localPos.x += dir.x * push;
            localPos.z += dir.y * push;
            localPos.y *= (1.0 - push * 0.35);
          }

          vec2 toHorse = worldBase.xz - uHorsePos.xz;
          float distH = length(toHorse);
          if (distH < 3.0 && distH > 0.001) {
            float pushH = (1.0 - distH / 3.0) * 0.85 * vTip;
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
          vec3 base = vColor * 0.48;
          vec3 tip = vColor * 1.55 + vec3(0.10, 0.16, 0.09);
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

      if (placed < bladeCount * 0.34) {
        // Ultra-dense emerald meadow bank behind spawn & lake north shore (Reference 2!)
        x = -24 + Math.random() * 38;
        z = -28 + Math.random() * 20;
      } else if (placed < bladeCount * 0.52) {
        // Dense foreground grass around waterfall shore & cypress islet (Reference 1 bottom grass!)
        x = -42 + Math.random() * 32;
        z = -20 + Math.random() * 34;
      } else if (placed < bladeCount * 0.72) {
        // Torii Village & southern meadow
        x = -60 + Math.random() * 58;
        z = 16 + Math.random() * 44;
      } else {
        // Cursed Pine Grounds & Sanctuary outskirts
        x = (Math.random() * 2 - 1) * (WORLD_LIMIT - 5);
        z = (Math.random() * 2 - 1) * (WORLD_LIMIT - 5);
      }

      const h = getTerrainHeight(x, z);
      const onSanctuary = x > 16.0 && x < 55.0 && z > -50.0 && z < -11.0 && h > 1.45;
      const onShogun = Math.hypot(x - 58, z - 56) < 13.5;
      if (h < WATER_LEVEL + 0.06 || h > 2.6 || onSanctuary || onShogun) continue;

      dummy.position.set(x, h - 0.04, z);
      dummy.rotation.set(
        (Math.random() - 0.5) * 0.34,
        Math.random() * Math.PI * 2,
        (Math.random() - 0.5) * 0.42
      );
      const isShoreReed = h < 0.25;
      const scaleH = isShoreReed ? 1.15 + Math.random() * 0.9 : 0.78 + Math.random() * 0.88;
      dummy.scale.set(0.85 + Math.random() * 0.55, scaleH, 1.0);
      dummy.updateMatrix();
      this.mesh.setMatrixAt(placed, dummy.matrix);

      const tint = Math.random();
      if (tint > 0.90) {
        c.setRGB(0.68, 0.90, 0.72); // Bright sunlit dew tips (Ref 1 & 2!)
      } else if (tint > 0.52) {
        c.setRGB(0.28, 0.68, 0.34);
      } else {
        c.setRGB(0.18, 0.48, 0.24);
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

    // 220 floating moonlit fireflies & dew sparks across the expanded 6 zones
    const fireflyCount = 220;
    const fPos = new Float32Array(fireflyCount * 3);
    const fSeed = new Float32Array(fireflyCount);
    for (let i = 0; i < fireflyCount; i++) {
      const fx = (Math.random() * 2 - 1) * 70;
      const fz = (Math.random() * 2 - 1) * 66;
      const fy = Math.max(0.45, getTerrainHeight(fx, fz)) + 0.5 + Math.random() * 3.4;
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
          vec3 col = mix(vec3(0.70, 0.92, 0.98), vec3(1.0, 0.88, 0.55), vPulse);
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
    this.fireflyMat.uniforms.uTime.value = time;
  }
}
