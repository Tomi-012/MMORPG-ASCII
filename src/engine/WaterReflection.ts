import * as THREE from 'three';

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
        uMoonReflectPos: { value: new THREE.Vector2(-4.8, -5.2) },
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

        float lunarSeaMask(vec2 uv, vec2 center, vec2 radii, float angle, float warp) {
          float ca = cos(angle);
          float sa = sin(angle);
          vec2 d = uv - center;
          vec2 r = vec2(ca * d.x + sa * d.y, -sa * d.x + ca * d.y) / radii;
          return 1.0 - smoothstep(0.62, 1.18, length(r) + warp);
        }

        float sampleLunarSurface(vec2 mUv) {
          float r2 = dot(mUv, mUv);
          float sphereZ = sqrt(max(0.0, 1.0 - r2));
          vec2 sphUv = mUv / (0.68 + 0.32 * sphereZ);
          float limb = pow(clamp(sphereZ, 0.0, 1.0), 0.34);

          float wA = (fbm(sphUv * 3.6 + vec2(1.2, -0.7)) - 0.5) * 0.28;
          float wB = (fbm(sphUv * 7.2 + vec2(-2.1, 3.4)) - 0.5) * 0.14;
          float warp = wA + wB;

          // Authentic Near-Side Lunar Maria (dark basaltic plains like real Full Moon)
          float maria = 0.0;
          maria += lunarSeaMask(sphUv, vec2(-0.26, 0.30), vec2(0.28, 0.24), 0.20, warp);
          maria += lunarSeaMask(sphUv, vec2(-0.54, 0.04), vec2(0.24, 0.36), -0.25, warp);
          maria += lunarSeaMask(sphUv, vec2(0.18, 0.30), vec2(0.20, 0.19), 0.15, warp);
          maria += lunarSeaMask(sphUv, vec2(0.36, 0.04), vec2(0.22, 0.18), -0.30, warp);
          maria += lunarSeaMask(sphUv, vec2(0.54, -0.14), vec2(0.16, 0.18), 0.40, warp);
          maria += lunarSeaMask(sphUv, vec2(0.64, 0.26), vec2(0.11, 0.10), 0.10, warp);
          maria += lunarSeaMask(sphUv, vec2(-0.22, -0.34), vec2(0.22, 0.18), -0.40, warp);
          float seaWeight = clamp(maria, 0.0, 1.0);

          float microDetail = fbm(sphUv * 12.5 + vec2(4.2, -1.9));
          float finePits = noise2D(sphUv * 24.0);
          float highlandAlbedo = mix(0.84, 1.06, microDetail * 0.70 + finePits * 0.30);
          float mariaAlbedo = mix(0.24, 0.50, microDetail * 0.75 + finePits * 0.25);
          float baseAlbedo = mix(highlandAlbedo, mariaAlbedo, seaWeight * 0.88);

          vec2 tycho = sphUv - vec2(0.10, -0.58);
          float tychoAng = atan(tycho.y, tycho.x);
          float tychoRays = pow(0.5 + 0.5 * sin(tychoAng * 13.0 + noise2D(sphUv * 8.0) * 1.8), 3.0) * exp(-length(tycho) * 1.45);
          float tychoRim = exp(-pow((length(tycho) - 0.045) * 28.0, 2.0));

          vec2 coper = sphUv - vec2(-0.24, 0.06);
          float coperAng = atan(coper.y, coper.x);
          float coperRays = pow(0.5 + 0.5 * cos(coperAng * 9.0 + noise2D(sphUv * 9.0) * 1.4), 3.0) * exp(-length(coper) * 2.2);

          float lunarBright = clamp(baseAlbedo + tychoRays * 0.24 + tychoRim * 0.28 + coperRays * 0.20, 0.18, 1.15);
          return lunarBright * mix(0.46, 1.08, limb);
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

          // Reflected Realistic Full Moon + Backlit Night Clouds in Open Mirror Lake
          vec2 rippleWarp = vec2(advWaveA * 0.11 + rippleDistort.x * 16.0, advWaveB * 0.08 + rippleDistort.y * 16.0);
          vec2 moonDelta = (p - uMoonReflectPos) + rippleWarp;
          vec2 mUv = vec2(moonDelta.x, -moonDelta.y * 0.76) / 4.05;
          float moonRad = length(mUv);
          float moonDisc = smoothstep(1.02, 0.94, moonRad);
          float moonTexture = moonDisc > 0.005 ? sampleLunarSurface(mUv) : 0.0;
          float moonHalo = exp(-moonRad * 1.45) * 0.20;

          float cloudVal = fbm(p * 0.105 + vec2(uTime * 0.065, -uTime * 0.018));
          float cloudBand = smoothstep(0.52, 0.78, cloudVal) * exp(-length(p - uMoonReflectPos) * 0.045);
          float silverLining = cloudBand * exp(-moonRad * 0.75) * 0.42;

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

          float shimmerPath =
            exp(-pow((p.x - uMoonReflectPos.x) * 0.28, 2.0)) *
            smoothstep(-6.0, 2.0, p.y - uMoonReflectPos.y) *
            smoothstep(18.0, 4.0, p.y - uMoonReflectPos.y) *
            smoothstep(0.45, 0.95, abs(advWaveA)) * 0.22;
          float riverMoonGlint = clamp(inWestStream + inEastStream, 0.0, 1.0) * smoothstep(0.62, 0.90, fineFlow) * 0.14;

          vec3 waterCol = deepWater;
          vec3 moonCol = vec3(0.90, 0.94, 1.00) * (moonDisc * moonTexture * 0.86 + moonHalo);
          waterCol += moonCol * (1.0 - cloudBand * 0.48) * uReflectionEnabled;
          waterCol += (vec3(0.28, 0.35, 0.48) * cloudBand * 0.36 + vec3(0.75, 0.84, 0.96) * silverLining) * uReflectionEnabled;
          waterCol += vec3(0.78, 0.86, 0.96) * (shimmerPath + riverMoonGlint) * uReflectionEnabled;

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
