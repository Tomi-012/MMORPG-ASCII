import * as THREE from 'three';

export const WATER_LEVEL = 0.0;
const MAX_RIPPLES = 32;

/**
 * High-resolution planar water reflection & fluid simulation shader modeled after References 1, 2, 6, 7 & 8:
 * - Crisp upside-down planar reflections of characters, horses, autumn trees, waterfall, sanctuary lanterns & skills
 * - Luminous cratered Full Moon & drifting misty clouds reflected directly inside the dark obsidian mirror lake (Ref 1!)
 * - Swirling white river-current foam & curling eddies flowing around submerged boulders (Ref 6 & 7!)
 * - 32 active concentric circular footstep/hoof/skill ripple rings (Ref 2!)
 */
export class WaterReflectionSystem {
  public mesh: THREE.Mesh;
  private reflectionRT: THREE.WebGLRenderTarget;
  private reflectCamera: THREE.PerspectiveCamera;
  private material: THREE.ShaderMaterial;
  private clipPlane: THREE.Plane;
  private ripples: THREE.Vector4[];
  private rippleCursor = 0;

  constructor(size = 195) {
    this.reflectionRT = new THREE.WebGLRenderTarget(1024, 640, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      depthBuffer: true,
    });

    this.reflectCamera = new THREE.PerspectiveCamera(32, 1, 0.5, 290);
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
        uMoonReflectPos: { value: new THREE.Vector2(-9.5, 4.5) },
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
        uniform vec2 uMoonReflectPos;

        varying vec3 vWorldPos;
        varying vec4 vReflectClip;

        float hash21(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 34.5);
          return fract(p.x * p.y);
        }

        float noise2D(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise2D(p);
            p *= 2.05;
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec2 projUv = (vReflectClip.xy / max(vReflectClip.w, 0.0001)) * 0.5 + 0.5;

          // Flowing water ripple distortion
          float waveA = sin(vWorldPos.z * 5.6 + uTime * 2.6 + sin(vWorldPos.x * 1.4) * 1.8);
          float waveB = cos(vWorldPos.x * 4.2 - uTime * 1.9 + vWorldPos.z * 2.3);
          vec2 distort = vec2(waveA * 0.0055 + waveB * 0.0028, waveB * 0.0022);

          // 32 Concentric circular ripples from footsteps, horse hooves, waterfall & spells
          float rippleRingGlow = 0.0;
          vec2 rippleDistort = vec2(0.0);

          for (int i = 0; i < ${MAX_RIPPLES}; i++) {
            vec4 rp = uRipples[i];
            float age = uTime - rp.z;
            if (age > 0.0 && age < 2.9 && rp.w > 0.01) {
              vec2 dVec = vWorldPos.xz - rp.xy;
              float dist = length(dVec);
              float radius = age * 2.9 + 0.35;
              float lifeFade = (1.0 - age / 2.9) * rp.w;

              float band1 = exp(-pow((dist - radius) * 6.0, 2.0));
              float band2 = exp(-pow((dist - max(0.0, radius - 0.90)) * 6.5, 2.0)) * 0.65;
              float band3 = exp(-pow((dist - max(0.0, radius - 1.75)) * 7.2, 2.0)) * 0.36;

              float ringVal = (band1 + band2 + band3) * lifeFade;
              rippleRingGlow += ringVal;

              vec2 dir = dist > 0.001 ? dVec / dist : vec2(0.0);
              rippleDistort += dir * ringVal * 0.016;
            }
          }

          vec2 sampleUv = clamp(projUv + distort + rippleDistort, vec2(0.002), vec2(0.998));
          vec3 reflCol = texture2D(tReflection, sampleUv).rgb * uReflectionEnabled;

          // Deep pitch-obsidian mirror water base
          vec3 deepWater = vec3(0.022, 0.036, 0.062);

          // Reflected Full Moon + Drifting Night Clouds in Mirror Lake
          vec2 moonVec = (vWorldPos.xz - uMoonReflectPos) + vec2(waveA * 0.14, waveB * 0.08);
          float moonDist = length(moonVec);
          float moonDisc = smoothstep(4.2, 3.85, moonDist);
          float moonCraters = fbm(moonVec * 0.85 + vec2(1.4, -0.8));
          float moonShading = mix(0.62, 1.08, moonCraters);
          float moonHalo = exp(-moonDist * 0.28) * 0.24;

          float cloudVal = fbm(vWorldPos.xz * 0.11 + vec2(uTime * 0.075, -uTime * 0.022));
          float cloudBand = smoothstep(0.52, 0.78, cloudVal) * exp(-length(vWorldPos.xz - vec2(-12.0, 2.0)) * 0.042);

          // Flowing White River Rapids & Swirling Foam from Twin Waterfalls channel
          vec2 flowUv = vWorldPos.xz * 0.36 + vec2(-uTime * 0.25, -uTime * 0.95);
          float flowNoise = fbm(flowUv + vec2(sin(vWorldPos.z * 0.25) * 1.4, 0.0));
          float foamSpark = smoothstep(0.66, 0.84, flowNoise) * smoothstep(0.42, 0.85, sin(vWorldPos.x * 1.8 - vWorldPos.z * 1.3 + uTime * 2.4) * 0.5 + 0.5);
          float channelDist = abs((vWorldPos.x + 26.0) * 0.72 - (vWorldPos.z + 30.0) * 0.42);
          float inChannel = smoothstep(14.0, 2.0, channelDist) * smoothstep(16.0, -28.0, vWorldPos.z);
          float rapidsFoam = foamSpark * (0.28 + inChannel * 0.95);

          float horizStreak = smoothstep(0.68, 0.96, sin(vWorldPos.z * 6.5 + sin(vWorldPos.x * 0.9 + uTime * 0.85) * 3.0));
          float microGlint = smoothstep(0.90, 0.99, sin(vWorldPos.x * 2.9 + uTime * 1.5) * cos(vWorldPos.z * 4.1 - uTime * 1.2));

          // Twin waterfall plunge pools foam + glowing spirit ring
          float wfDistA = length(vWorldPos.xz - uWaterfallPosA);
          float wfDistB = length(vWorldPos.xz - uWaterfallPosB);
          float plungeFoamA = exp(-wfDistA * 0.17) * (0.68 + 0.32 * sin(wfDistA * 3.6 - uTime * 6.4));
          float plungeFoamB = exp(-wfDistB * 0.24) * (0.64 + 0.36 * sin(wfDistB * 4.4 - uTime * 5.4));
          float orbDist = length(vWorldPos.xz - vec2(-23.5, -24.5));
          float magicRing = exp(-pow(orbDist - 3.2, 2.0) * 1.8) * 0.75 + exp(-orbDist * 0.55) * 0.45;

          vec3 waterCol = deepWater;
          vec3 moonCol = vec3(0.86, 0.91, 0.97) * (moonDisc * moonShading * 0.92 + moonHalo);
          waterCol += moonCol * (1.0 - cloudBand * 0.55) * uReflectionEnabled;
          waterCol += vec3(0.32, 0.38, 0.48) * cloudBand * 0.58 * uReflectionEnabled;

          waterCol += reflCol * 0.92;

          waterCol += vec3(0.18, 0.28, 0.40) * horizStreak * 0.45;
          waterCol += vec3(0.84, 0.91, 0.98) * rapidsFoam * 0.88;
          waterCol += vec3(0.68, 0.82, 0.96) * microGlint * 0.5;

          waterCol += vec3(0.82, 0.90, 0.99) * clamp(rippleRingGlow, 0.0, 1.5) * 0.98;

          waterCol += vec3(0.90, 0.95, 1.0) * clamp(plungeFoamA + plungeFoamB * 0.85, 0.0, 1.25) * 0.95;
          waterCol += vec3(0.78, 0.88, 0.99) * magicRing;

          gl_FragColor = vec4(waterCol, 0.95);
        }
      `,
    });

    const geo = new THREE.PlaneGeometry(size, size, 1, 1);
    geo.rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.position.y = WATER_LEVEL;
    this.mesh.renderOrder = 2;
  }

  public addRipple(x: number, z: number, time: number, strength = 0.92): void {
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
