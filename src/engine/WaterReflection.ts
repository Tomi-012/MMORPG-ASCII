import * as THREE from 'three';

export const WATER_LEVEL = 0.0;
const MAX_RIPPLES = 32;

export class WaterReflectionSystem {
  public mesh: THREE.Mesh;
  private reflectionRT: THREE.WebGLRenderTarget;
  private reflectCamera: THREE.PerspectiveCamera;
  private material: THREE.ShaderMaterial;
  private clipPlane: THREE.Plane;
  private ripples: THREE.Vector4[];
  private rippleCursor = 0;

  constructor(size = 195) {
    this.reflectionRT = new THREE.WebGLRenderTarget(896, 512, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      depthBuffer: true,
    });

    this.reflectCamera = new THREE.PerspectiveCamera(32, 1, 0.5, 280);
    this.clipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.14);

    this.ripples = Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4(0, 0, -999, 0));

    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        tReflection: { value: this.reflectionRT.texture },
        uReflectVP: { value: new THREE.Matrix4() },
        uTime: { value: 0 },
        uReflectionEnabled: { value: 1.0 },
        uRipples: { value: this.ripples },
        uWaterfallPosA: { value: new THREE.Vector2(-32.0, -36.0) },
        uWaterfallPosB: { value: new THREE.Vector2(-16.5, -38.5) },
      },
      vertexShader: /* glsl */ `
        uniform mat4 uReflectVP;
        varying vec3 vWorldPos;
        varying vec4 vReflectClip;

        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldPos = worldPos.xyz;
          vReflectClip = uReflectVP * worldPos;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;

        uniform sampler2D tReflection;
        uniform float uTime;
        uniform float uReflectionEnabled;
        uniform vec4 uRipples[${MAX_RIPPLES}];
        uniform vec2 uWaterfallPosA;
        uniform vec2 uWaterfallPosB;

        varying vec3 vWorldPos;
        varying vec4 vReflectClip;

        void main() {
          vec2 projUv = (vReflectClip.xy / max(vReflectClip.w, 0.0001)) * 0.5 + 0.5;

          // Flowing water wave distortion for realistic inverted reflection shimmer (Reference 2!)
          float waveA = sin(vWorldPos.z * 5.8 + uTime * 2.8 + sin(vWorldPos.x * 1.3) * 1.9);
          float waveB = cos(vWorldPos.x * 4.1 - uTime * 2.0 + vWorldPos.z * 2.4);
          vec2 distort = vec2(waveA * 0.006 + waveB * 0.003, waveB * 0.0024);

          // Concentric expanding circular ripples (turns into crisp '(' ')' '-' arcs in ASCII!)
          float rippleRingGlow = 0.0;
          vec2 rippleDistort = vec2(0.0);

          for (int i = 0; i < ${MAX_RIPPLES}; i++) {
            vec4 rp = uRipples[i];
            float age = uTime - rp.z;
            if (age > 0.0 && age < 2.8 && rp.w > 0.01) {
              vec2 dVec = vWorldPos.xz - rp.xy;
              float dist = length(dVec);
              float radius = age * 3.0 + 0.35;
              float lifeFade = (1.0 - age / 2.8) * rp.w;

              float band1 = exp(-pow((dist - radius) * 5.8, 2.0));
              float band2 = exp(-pow((dist - max(0.0, radius - 0.92)) * 6.4, 2.0)) * 0.62;
              float band3 = exp(-pow((dist - max(0.0, radius - 1.80)) * 7.0, 2.0)) * 0.34;

              float ringVal = (band1 + band2 + band3) * lifeFade;
              rippleRingGlow += ringVal;

              vec2 dir = dist > 0.001 ? dVec / dist : vec2(0.0);
              rippleDistort += dir * ringVal * 0.015;
            }
          }

          vec2 sampleUv = clamp(projUv + distort + rippleDistort, vec2(0.002), vec2(0.998));
          vec3 reflCol = texture2D(tReflection, sampleUv).rgb * uReflectionEnabled;

          // Obsidian-indigo mirror lake surface with visible horizontal scan ripples
          vec3 deepWater = vec3(0.045, 0.072, 0.118);

          float horizStreak = smoothstep(0.62, 0.94, sin(vWorldPos.z * 6.2 + sin(vWorldPos.x * 0.85 + uTime * 0.9) * 3.2));
          float subCurrent = smoothstep(0.74, 0.98, cos(vWorldPos.x * 1.9 - vWorldPos.z * 3.4 + uTime * 1.1));
          float microGlint = smoothstep(0.88, 0.99, sin(vWorldPos.x * 2.7 + uTime * 1.5) * cos(vWorldPos.z * 3.9 - uTime * 1.2));

          // Twin waterfall plunge pools foam & shimmering spirit ring (Reference 1!)
          float wfDistA = length(vWorldPos.xz - uWaterfallPosA);
          float wfDistB = length(vWorldPos.xz - uWaterfallPosB);
          float plungeFoamA = exp(-wfDistA * 0.18) * (0.65 + 0.35 * sin(wfDistA * 3.4 - uTime * 6.0));
          float plungeFoamB = exp(-wfDistB * 0.25) * (0.62 + 0.38 * sin(wfDistB * 4.2 - uTime * 5.2));

          // Shimmering spirit reflection orb pool right beside the waterfall (Ref 1 bottom right!)
          float orbDist = length(vWorldPos.xz - vec2(-23.5, -24.5));
          float magicRing = exp(-pow(orbDist - 3.2, 2.0) * 1.8) * 0.72 + exp(-orbDist * 0.55) * 0.45;

          vec3 waterCol = deepWater;
          waterCol += reflCol * 0.86;
          waterCol += vec3(0.20, 0.29, 0.42) * horizStreak * 0.58;
          waterCol += vec3(0.16, 0.26, 0.36) * subCurrent * 0.32;
          waterCol += vec3(0.65, 0.78, 0.92) * microGlint * 0.48;

          // Bright silver-ice concentric ripple arcs
          waterCol += vec3(0.75, 0.86, 0.96) * clamp(rippleRingGlow, 0.0, 1.45) * 0.92;

          // Waterfall plunge foam & spirit pool
          waterCol += vec3(0.86, 0.92, 0.98) * clamp(plungeFoamA + plungeFoamB * 0.85, 0.0, 1.2) * 0.92;
          waterCol += vec3(0.74, 0.86, 0.98) * magicRing;

          gl_FragColor = vec4(waterCol, 0.94);
        }
      `,
    });

    const geo = new THREE.PlaneGeometry(size, size, 1, 1);
    geo.rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.position.y = WATER_LEVEL;
    this.mesh.renderOrder = 2;
  }

  public addRipple(x: number, z: number, time: number, strength = 0.9): void {
    this.ripples[this.rippleCursor].set(x, z, time, strength);
    this.rippleCursor = (this.rippleCursor + 1) % MAX_RIPPLES;
  }

  public updateReflection(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    mainCamera: THREE.PerspectiveCamera,
    cameraTarget: THREE.Vector3,
    time: number,
    reflectionEnabled: boolean
  ): void {
    this.material.uniforms.uTime.value = time;
    this.material.uniforms.uReflectionEnabled.value = reflectionEnabled ? 1.0 : 0.0;

    if (!reflectionEnabled) return;

    this.reflectCamera.fov = mainCamera.fov;
    this.reflectCamera.aspect = mainCamera.aspect;
    this.reflectCamera.near = mainCamera.near;
    this.reflectCamera.far = mainCamera.far;
    this.reflectCamera.position.set(
      mainCamera.position.x,
      2 * WATER_LEVEL - mainCamera.position.y,
      mainCamera.position.z
    );
    this.reflectCamera.up.set(0, 1, 0);
    this.reflectCamera.lookAt(
      cameraTarget.x,
      2 * WATER_LEVEL - cameraTarget.y,
      cameraTarget.z
    );
    this.reflectCamera.updateProjectionMatrix();
    this.reflectCamera.updateMatrixWorld(true);

    const vp = new THREE.Matrix4().multiplyMatrices(
      this.reflectCamera.projectionMatrix,
      this.reflectCamera.matrixWorldInverse
    );
    this.material.uniforms.uReflectVP.value.copy(vp);

    const prevVisible = this.mesh.visible;
    const prevClip = renderer.clippingPlanes;
    this.mesh.visible = false;
    renderer.clippingPlanes = [this.clipPlane];

    renderer.setRenderTarget(this.reflectionRT);
    renderer.clear();
    renderer.render(scene, this.reflectCamera);

    renderer.clippingPlanes = prevClip;
    this.mesh.visible = prevVisible;
  }

  public dispose(): void {
    this.reflectionRT.dispose();
    this.material.dispose();
    this.mesh.geometry.dispose();
  }
}
