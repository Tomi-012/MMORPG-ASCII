import * as THREE from 'three';
import { getWorldTextures } from '../world/ProceduralTextures';

export const WATER_LEVEL = 0.0;
const MAX_RIPPLES = 32;
const MAX_BOULDERS = 14;

/**
 * High-resolution planar water reflection & advected flowing river simulation:
 * - Deep obsidian mirror water eliminating milky glare
 * - Dual-phase flow-map advection streaming continuously from Twin Waterfalls through Mirror Lake
 * - Upstream impact foam collars & twin trailing V-wakes curling realistically around river boulders
 * - Crisp planar reflections (characters, horses, autumn trees, waterfall, sanctuaries, Full Moon & clouds)
 * - 32 active concentric circular footstep/hoof/skill ripple rings
 */
export class WaterReflectionSystem {
  public mesh: THREE.Mesh;
  private reflectionRT: THREE.WebGLRenderTarget;
  private reflectCamera: THREE.PerspectiveCamera;
  private material: THREE.ShaderMaterial;
  private clipPlane: THREE.Plane;
  private ripples: THREE.Vector4[];
  private boulders: THREE.Vector4[];
  private rippleCursor = 0;

  constructor(size = 195) {
    this.reflectionRT = new THREE.WebGLRenderTarget(640, 400, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      depthBuffer: true,
    });

    this.reflectCamera = new THREE.PerspectiveCamera(32, 1, 0.5, 290);
    this.clipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.14);

    this.ripples = Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4(0, 0, -999, 0));
    this.boulders = Array.from({ length: MAX_BOULDERS }, () => new THREE.Vector4(0, 0, 0, 0));

    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        tReflection: { value: this.reflectionRT.texture },
        uReflectVP: { value: new THREE.Matrix4() },
        uTime: { value: 0 },
        uReflectionEnabled: { value: 1.0 },
        uRipples: { value: this.ripples },
        uBoulders: { value: this.boulders },
        uWaterfallPosA: { value: new THREE.Vector2(-32.0, -36.0) },
        uWaterfallPosB: { value: new THREE.Vector2(-16.5, -38.5) },
        tMoonMap: { value: getWorldTextures().fullMoon },
        uMoonWorldPos: { value: new THREE.Vector2(-4.8, -5.2) },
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
        uniform vec4 uBoulders[${MAX_BOULDERS}];
        uniform vec2 uWaterfallPosA;
        uniform vec2 uWaterfallPosB;
        uniform sampler2D tMoonMap;
        uniform vec2 uMoonWorldPos;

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
            p *= 2.04;
            a *= 0.5;
          }
          return v;
        }

        vec2 getRiverFlow(vec2 p) {
          vec2 dA = p - uWaterfallPosA;
          vec2 dB = p - uWaterfallPosB;
          float distA = length(dA);
          float distB = length(dB);
          vec2 jetA = (distA > 0.01 ? dA / distA : vec2(0.0, 1.0)) * exp(-distA * 0.085);
          vec2 jetB = (distB > 0.01 ? dB / distB : vec2(0.0, 1.0)) * exp(-distB * 0.095) * 0.72;

          // Exact mathematical tangents (dx/dz, 1.0) matching Terrain riverbeds
          float wZ = max(0.0, p.y - 14.0);
          float wCx = -26.0 + sin(wZ * 0.14) * 3.6;
          float wSlope = p.y > 14.0 ? cos(wZ * 0.14) * 3.6 * 0.14 : 0.0;
          vec2 westTan = normalize(vec2(wSlope, 1.0));
          float westWeight = smoothstep(7.5, 2.2, abs(p.x - wCx)) * smoothstep(8.0, 16.0, p.y);

          float eZ = max(0.0, p.y - 10.0);
          float eSm = smoothstep(14.0, 26.0, p.y);
          float eCx = 6.0 + eZ * 0.46 + sin(eZ * 0.14) * 3.0 + eSm * 6.0;
          float smT = clamp((p.y - 14.0) / 12.0, 0.0, 1.0);
          float dSmDz = (p.y > 14.0 && p.y < 26.0) ? (6.0 * smT * (1.0 - smT) * (6.0 / 12.0)) : 0.0;
          float eSlope = p.y > 10.0 ? (0.46 + cos(eZ * 0.14) * 3.0 * 0.14 + dSmDz) : 0.42;
          vec2 eastTan = normalize(vec2(eSlope, 1.0));
          float eastWeight = smoothstep(7.8, 2.2, abs(p.x - eCx)) * smoothstep(6.0, 14.0, p.y);

          // Main gorge decelerating gently as it enters calm Mirror Lake basin
          vec2 gorgeTan = normalize(vec2(0.44 + sin(p.y * 0.06) * 0.14, 0.90));
          float lakeCalm = smoothstep(-28.0, -4.0, p.y) * smoothstep(12.0, -6.0, p.y);
          vec2 baseFlow = mix(gorgeTan, normalize(vec2(0.08, 0.99)), lakeCalm * 0.55);
          baseFlow = mix(baseFlow, westTan, westWeight);
          baseFlow = mix(baseFlow, eastTan, eastWeight);

          return normalize(baseFlow + jetA * (1.35 * (1.0 - lakeCalm * 0.5)) + jetB * 0.95);
        }

        void main() {
          vec2 projUv = (vReflectClip.xy / max(vReflectClip.w, 0.0001)) * 0.5 + 0.5;
          vec2 p = vWorldPos.xz;

          // Continuous downstream river velocity field + flow-aligned coordinates
          vec2 flowDir = getRiverFlow(p);
          vec2 flowPerp = vec2(-flowDir.y, flowDir.x);
          float along = dot(p, flowDir);
          float across = dot(p, flowPerp);
          float meander = sin(along * 0.16 + sin(across * 0.12)) * 0.65;
          vec2 flowCoord = vec2((across + meander) * 1.45, along * 0.25);

          // Dual-phase flow-map advection: features visibly stream downstream from waterfalls
          float p0 = fract(uTime * 0.52);
          float p1 = fract(uTime * 0.52 + 0.5);
          float blend = abs(2.0 * p0 - 1.0);

          float fA = fbm(flowCoord - vec2(0.0, p0 * 4.2));
          float fB = fbm(flowCoord + vec2(3.7, 1.9) - vec2(0.0, p1 * 4.2));
          float flowVal = mix(fA, fB, blend);

          float fineA = fbm(flowCoord * 2.25 - vec2(0.0, p0 * 5.8));
          float fineB = fbm(flowCoord * 2.25 + vec2(2.3, 4.1) - vec2(0.0, p1 * 5.8));
          float fineFlow = mix(fineA, fineB, blend);

          // Advected surface ripple distortion for reflections
          float advWaveA = sin(along * 3.8 - uTime * 3.4 + flowVal * 3.2);
          float advWaveB = cos(across * 4.4 + flowVal * 2.5 - uTime * 2.1);
          vec2 distort = flowPerp * advWaveA * 0.0046 + flowDir * advWaveB * 0.0024;

          // 32 Concentric circular ripples from footsteps, horse hooves, waterfall & spells
          float rippleRingGlow = 0.0;
          vec2 rippleDistort = vec2(0.0);

          for (int i = 0; i < ${MAX_RIPPLES}; i++) {
            vec4 rp = uRipples[i];
            float age = uTime - rp.z;
            if (age > 0.0 && age < 2.8 && rp.w > 0.01) {
              vec2 dVec = p - rp.xy;
              float dist = length(dVec);
              float radius = age * 2.9 + 0.35;
              float lifeFade = (1.0 - age / 2.8) * rp.w;

              float band1 = exp(-pow((dist - radius) * 6.0, 2.0));
              float band2 = exp(-pow((dist - max(0.0, radius - 0.90)) * 6.5, 2.0)) * 0.62;
              float band3 = exp(-pow((dist - max(0.0, radius - 1.75)) * 7.2, 2.0)) * 0.34;

              float ringVal = (band1 + band2 + band3) * lifeFade;
              rippleRingGlow += ringVal;

              vec2 dir = dist > 0.001 ? dVec / dist : vec2(0.0);
              rippleDistort += dir * ringVal * 0.014;
            }
          }

          vec2 sampleUv = clamp(projUv + distort + rippleDistort, vec2(0.002), vec2(0.998));
          vec3 reflCol = texture2D(tReflection, sampleUv).rgb * uReflectionEnabled;

          // Deep obsidian mirror water base (keeps reflections and white rapids sharp!)
          vec3 deepWater = vec3(0.008, 0.015, 0.028);

          // True 3D optical sky-ray reflection: R = reflect(viewDir, waterNormal)
          vec3 viewDir = normalize(vWorldPos - cameraPosition);
          float hRipple = sin(p.y * 9.0 - uTime * 2.5 + flowVal * 2.6) * 0.013
                        + sin(p.y * 18.5 + p.x * 1.2 - uTime * 3.8) * 0.006;
          float sideWave = cos(p.x * 3.8 + flowVal * 2.2 - uTime * 1.9) * 0.005;
          vec3 reflNormal = normalize(vec3(
            sideWave + hRipple * 0.85 + rippleDistort.x * 2.6,
            1.0,
            hRipple * 0.42 + rippleDistort.y * 2.6
          ));
          vec3 R = reflect(viewDir, reflNormal);

          // World-anchored moon mirror image: fixed on the lake, never follows camera or player
          float cosMoon = 1.0;
          float moonAngRadius = 4.7;
          vec2 moonLocal = p - uMoonWorldPos;
          float shear = sin(moonLocal.y * 5.5 - uTime * 1.6 + flowVal * 1.4) * 0.04
                      + sin(moonLocal.y * 11.0 + uTime * 2.1) * 0.015;
          vec2 moonUv = vec2((moonLocal.x + shear + rippleDistort.x * 5.0) / moonAngRadius,
                             (-moonLocal.y + rippleDistort.y * 5.0) / (moonAngRadius * 0.80));
          float moonRad = length(moonUv);

          vec4 moonTexel = vec4(0.0);
          if (moonRad < 1.04) {
            moonTexel = texture2D(tMoonMap, moonUv * 0.5 + 0.5);
          }
          // High-contrast lunar disc: bright white highlands, deep dark maria, crisp limb (like the reference)
          float lunarLum = dot(moonTexel.rgb, vec3(0.299, 0.587, 0.114));
          float lunarTone = smoothstep(0.26, 0.74, lunarLum);
          float lunarGrain = noise2D(moonUv * 46.0 + vec2(uTime * 0.05, 0.0));
          vec3 lunarRgb = vec3(0.93, 0.96, 1.0) * (0.06 + lunarTone * 1.12) * (0.88 + 0.24 * lunarGrain);
          float moonAlpha = smoothstep(0.25, 0.70, moonTexel.a);
          float rippleTransmission = 0.93 + 0.07 * sin(moonLocal.y * 9.0 - uTime * 2.4 + fineFlow * 2.0);
          vec3 moonDiscCol = lunarRgb * (moonAlpha * rippleTransmission);
          float moonHalo = exp(-moonRad * 1.75) * 0.10;

          // Reflected cloud bands in world space: grainy horizontal streaks above, beside and across the moon
          vec2 cq = moonLocal;
          float cDrift = uTime * 0.10;
          float cn = fbm(vec2(cq.x * 0.17 - cDrift, cq.y * 0.85));
          float cGrain = noise2D(vec2(cq.x * 3.4 - cDrift * 4.0, cq.y * 5.6));
          float band1 = exp(-pow((cq.y + 5.9 + sin(cq.x * 0.28) * 0.5) / 1.05, 2.0)) * exp(-pow((cq.x + 3.8) / 9.5, 2.0));
          float band2 = exp(-pow((cq.y + 0.9) / 0.85, 2.0)) * exp(-pow((cq.x + 7.0) / 7.5, 2.0));
          float band3 = exp(-pow((cq.y - 4.6 - cq.x * 0.10) / 1.35, 2.0)) * exp(-pow((cq.x - 0.8) / 10.0, 2.0));
          float cloudBands = clamp(band1 + band2 * 0.9 + band3, 0.0, 1.2);
          float cloudWisp = clamp(smoothstep(0.28, 0.64, cn * 0.85 + cGrain * 0.32) * cloudBands, 0.0, 1.0);
          float silverLining = 0.0;

          // Channel-fitted curvilinear river filaments parallel to banks + calm Mirror Lake core
          float gCenter = -45.0 + (p.y + 38.0) * 0.48 + sin(p.y * 0.08) * 2.2;
          float gAcross = p.x - gCenter;
          float inMainChannel = smoothstep(16.0, 2.5, abs(gAcross)) * smoothstep(4.0, -34.0, p.y);

          float wZCoord = max(0.0, p.y - 14.0);
          float wStreamX = -26.0 + sin(wZCoord * 0.14) * 3.6;
          float wAcross = p.x - wStreamX;
          float inWestStream = smoothstep(4.6, 0.9, abs(wAcross)) * smoothstep(9.0, 19.0, p.y);

          float eZCoord = max(0.0, p.y - 10.0);
          float eStreamX = 6.0 + eZCoord * 0.46 + sin(eZCoord * 0.14) * 3.0 + smoothstep(14.0, 26.0, p.y) * 6.0;
          float eAcross = p.x - eStreamX;
          float inEastStream = smoothstep(5.0, 0.9, abs(eAcross)) * smoothstep(7.0, 17.0, p.y);

          // Parabolic river velocity profile: faster near center thalweg, gentler near shoreline
          float wCore = clamp(1.0 - (wAcross * wAcross) / 14.0, 0.0, 1.0);
          float eCore = clamp(1.0 - (eAcross * eAcross) / 16.0, 0.0, 1.0);
          float gCore = clamp(1.0 - (gAcross * gAcross) / 90.0, 0.0, 1.0);

          // Curvilinear channel-aligned white current lanes bending cleanly with bank curvature
          float wWave = 0.5 + 0.5 * sin(wAcross * 2.4 + sin(p.y * 0.18 - uTime * 1.4) * 0.7) * sin(p.y * 0.52 - uTime * (2.6 + wCore * 1.4) + sin(wAcross * 1.7));
          float eWave = 0.5 + 0.5 * sin(eAcross * 2.2 + sin(p.y * 0.16 - uTime * 1.3) * 0.7) * sin(p.y * 0.48 - uTime * (2.5 + eCore * 1.35) + sin(eAcross * 1.6));
          float gWave = 0.5 + 0.5 * sin(gAcross * 1.2 + p.y * 0.32 - uTime * (1.8 + gCore * 1.1));

          float wFilament = smoothstep(0.66, 0.92, wWave * 0.68 + fineFlow * 0.32) * inWestStream * (0.45 + 0.55 * wCore);
          float eFilament = smoothstep(0.66, 0.92, eWave * 0.68 + fineFlow * 0.32) * inEastStream * (0.45 + 0.55 * eCore);
          float gFilament = smoothstep(0.68, 0.92, gWave * 0.55 + flowVal * 0.45) * inMainChannel * (0.35 + 0.65 * gCore);

          // Delicate shoreline eddy foam along river edges
          float wBankFoam = smoothstep(4.2, 2.9, abs(wAcross)) * smoothstep(1.9, 3.1, abs(wAcross)) * smoothstep(12.0, 22.0, p.y) * smoothstep(0.58, 0.85, flowVal);
          float eBankFoam = smoothstep(4.5, 3.1, abs(eAcross)) * smoothstep(2.1, 3.4, abs(eAcross)) * smoothstep(10.0, 20.0, p.y) * smoothstep(0.58, 0.85, flowVal);

          // Calm serene Mirror Lake shimmer (subtle ripples without harsh diagonal streaks)
          float lakeShimmer = smoothstep(0.76, 0.95, flowVal * 0.5 + fineFlow * 0.5) * smoothstep(0.45, 0.92, abs(advWaveA)) * 0.16;
          float currentStreaks = clamp((wFilament + eFilament) * 0.72 + gFilament * 0.58 + (wBankFoam + eBankFoam) * 0.45 + lakeShimmer, 0.0, 1.0);

          // Swirling upstream collars & trailing downstream V-wakes around submerged/emergent boulders
          float rockFoam = 0.0;
          for (int i = 0; i < ${MAX_BOULDERS}; i++) {
            vec4 b = uBoulders[i];
            if (b.w < 0.5) continue;
            vec2 rel = p - b.xy;
            float r = b.z;
            float distR = length(rel);
            float alongR = dot(rel, flowDir);
            float acrossR = abs(dot(rel, flowPerp));

            float collarNoise = 0.65 + 0.35 * sin(alongR * 6.5 - uTime * 5.8 + acrossR * 5.2);
            float upstreamBias = smoothstep(0.65 * r, -0.35 * r, alongR);
            float collar = exp(-pow((distR - (r + 0.14)) * 4.6, 2.0)) * (0.42 + 0.58 * upstreamBias) * collarNoise;

            if (alongR > -0.1 * r && alongR < 5.6) {
              float wakeSpread = r * 0.78 + max(0.0, alongR) * 0.28;
              float wakeLine = exp(-pow((acrossR - wakeSpread) * 4.2, 2.0));
              float wakeFade = smoothstep(-0.1 * r, 0.35, alongR) * smoothstep(5.6, 0.4, alongR);
              float wakeTex = smoothstep(0.30, 0.72, fineFlow);
              rockFoam += wakeLine * wakeFade * wakeTex * 0.95;
            }
            rockFoam += collar * 0.92;
          }
          rockFoam = clamp(rockFoam, 0.0, 1.25);

          // Twin waterfall plunge pool foam
          float wfDistA = length(p - uWaterfallPosA);
          float wfDistB = length(p - uWaterfallPosB);
          float plungeFoamA = exp(-wfDistA * 0.18) * (0.64 + 0.36 * sin(wfDistA * 3.8 - uTime * 6.8));
          float plungeFoamB = exp(-wfDistB * 0.25) * (0.60 + 0.40 * sin(wfDistB * 4.6 - uTime * 5.8));

          // Liquid moonlight glitter path + foreground object reflection occlusion
          float glitterPath =
            exp(-pow(moonLocal.x / (moonAngRadius * 1.1), 2.0)) *
            smoothstep(-moonAngRadius * 0.8, moonAngRadius * 0.6, moonLocal.y) *
            exp(-max(moonLocal.y, 0.0) * 0.12) *
            smoothstep(0.45, 0.96, abs(advWaveA)) * 0.20 * step(0.0, cosMoon);
          float riverMoonGlint = clamp(inWestStream + inEastStream, 0.0, 1.0) * smoothstep(0.62, 0.90, fineFlow) * 0.14;

          float reflObjLuma = max(reflCol.r, max(reflCol.g, reflCol.b));
          float skyMask = 1.0 - smoothstep(0.025, 0.12, reflObjLuma);

          vec3 waterCol = deepWater;
          vec3 moonCol = moonDiscCol + vec3(0.84, 0.90, 0.98) * moonHalo;
          vec3 cloudGrey = vec3(0.80, 0.84, 0.90) * (0.60 + 0.40 * cGrain);
          vec3 skyReflection = (moonCol * (1.0 - cloudWisp * 0.55) + cloudGrey * cloudWisp * 0.78 + vec3(0.78, 0.86, 0.96) * glitterPath) * skyMask;

          waterCol += skyReflection * uReflectionEnabled;
          waterCol += vec3(0.78, 0.86, 0.96) * riverMoonGlint * uReflectionEnabled;
          waterCol += reflCol * 0.84;

          waterCol += vec3(0.74, 0.85, 0.96) * currentStreaks * 0.55;
          waterCol += vec3(0.86, 0.93, 0.99) * rockFoam * 0.88;
          waterCol += vec3(0.78, 0.88, 0.98) * clamp(rippleRingGlow, 0.0, 1.4) * 0.72;
          waterCol += vec3(0.86, 0.92, 0.98) * clamp(plungeFoamA + plungeFoamB * 0.85, 0.0, 1.15) * 0.68;

          gl_FragColor = vec4(waterCol, 0.96);
        }
      `,
    });

    const geo = new THREE.PlaneGeometry(size, size, 1, 1);
    geo.rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.position.y = WATER_LEVEL;
    this.mesh.renderOrder = 2;
  }

  public setBoulders(boulders: { x: number; z: number; radius: number }[]): void {
    for (let i = 0; i < MAX_BOULDERS; i++) {
      if (i < boulders.length) {
        const b = boulders[i];
        this.boulders[i].set(b.x, b.z, b.radius, 1.0);
      } else {
        this.boulders[i].set(0, 0, 0, 0);
      }
    }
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
    reflectionEnabled: boolean,
    hiddenDuringReflection: THREE.Object3D[] = []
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
    const prevHiddenStates = hiddenDuringReflection.map((obj) => obj.visible);
    hiddenDuringReflection.forEach((obj) => {
      obj.visible = false;
    });

    const prevClip = renderer.clippingPlanes;
    this.mesh.visible = false;
    renderer.clippingPlanes = [this.clipPlane];

    renderer.setRenderTarget(this.reflectionRT);
    renderer.clear();
    renderer.render(scene, this.reflectCamera);

    renderer.clippingPlanes = prevClip;
    this.mesh.visible = prevVisible;
    hiddenDuringReflection.forEach((obj, i) => {
      obj.visible = prevHiddenStates[i];
    });
  }

  public dispose(): void {
    this.reflectionRT.dispose();
    this.material.dispose();
    this.mesh.geometry.dispose();
  }
}
