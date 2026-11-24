import * as THREE from 'three';
import { AsciiDensity, ColorMode } from '../data/types';
import { GLYPH_COUNT } from './AsciiGlyphAtlas';

/**
 * Finer default cell dimensions so characters, armor pieces, horses, waterfalls,
 * buildings, and reflections pack ~2.5x higher ASCII detail (matching References 1-3).
 */
export function getCellSizeForDensity(density: AsciiDensity): [number, number] {
  switch (density) {
    case 'fine':
      return [4.5, 7.5];
    case 'coarse':
      return [7.5, 12.5];
    case 'balanced':
    default:
      return [5.5, 9.0];
  }
}

export function getColorModeIndex(mode: ColorMode): number {
  switch (mode) {
    case 'phosphor':
      return 1;
    case 'highContrast':
      return 2;
    case 'reference':
    default:
      return 0;
  }
}

export class AsciiPostProcessor {
  private quadScene: THREE.Scene;
  private quadCamera: THREE.OrthographicCamera;
  private material: THREE.ShaderMaterial;
  public renderTarget: THREE.WebGLRenderTarget;

  constructor(width: number, height: number, atlasTexture: THREE.CanvasTexture) {
    this.renderTarget = new THREE.WebGLRenderTarget(width, height, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: true,
      stencilBuffer: false,
    });

    this.quadScene = new THREE.Scene();
    this.quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        tScene: { value: this.renderTarget.texture },
        tAtlas: { value: atlasTexture },
        uResolution: { value: new THREE.Vector2(width, height) },
        uCellSize: { value: new THREE.Vector2(5.5, 9.0) },
        uGlyphCount: { value: GLYPH_COUNT },
        uTime: { value: 0 },
        uColorMode: { value: 0 },
        uBloomStrength: { value: 0.52 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;

        uniform sampler2D tScene;
        uniform sampler2D tAtlas;
        uniform vec2 uResolution;
        uniform vec2 uCellSize;
        uniform float uGlyphCount;
        uniform float uTime;
        uniform int uColorMode;
        uniform float uBloomStrength;

        varying vec2 vUv;

        float luma(vec3 c) {
          return dot(c, vec3(0.299, 0.587, 0.114));
        }

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        vec3 sampleSceneClamped(vec2 uv) {
          return texture2D(tScene, clamp(uv, vec2(0.001), vec2(0.999))).rgb;
        }

        void main() {
          vec2 fragPx = gl_FragCoord.xy;
          vec2 cellIdx = floor(fragPx / uCellSize);
          vec2 localUv = fract(fragPx / uCellSize);
          vec2 cellCenterUv = (cellIdx + 0.5) * uCellSize / uResolution;
          vec2 stepUv = uCellSize / uResolution;

          // 5-tap sub-cell sampling preserves thin blades, ripples, armor edges & foam
          vec3 cCenter = sampleSceneClamped(cellCenterUv);
          vec3 cL = sampleSceneClamped(cellCenterUv + vec2(-stepUv.x * 0.42, 0.0));
          vec3 cR = sampleSceneClamped(cellCenterUv + vec2(stepUv.x * 0.42, 0.0));
          vec3 cT = sampleSceneClamped(cellCenterUv + vec2(0.0, stepUv.y * 0.42));
          vec3 cB = sampleSceneClamped(cellCenterUv + vec2(0.0, -stepUv.y * 0.42));

          vec3 avgCol = (cCenter * 2.0 + cL + cR + cT + cB) / 6.0;
          vec3 peakCol = max(cCenter, max(max(cL, cR), max(cT, cB)));
          vec3 cellCol = mix(avgCol, peakCol, 0.46);

          float rawLum = luma(cellCol);

          // Shadow-lifting tone curve so ground, foliage, stone walls & water stay densely populated
          // with crisp readable glyphs instead of falling into empty black void!
          float lum = pow(clamp(rawLum * 1.48, 0.0, 1.0), 0.72);

          // Sobel directional edge gradient across neighboring cells
          float lL = luma(sampleSceneClamped(cellCenterUv + vec2(-stepUv.x, 0.0)));
          float lR = luma(sampleSceneClamped(cellCenterUv + vec2(stepUv.x, 0.0)));
          float lT = luma(sampleSceneClamped(cellCenterUv + vec2(0.0, stepUv.y)));
          float lB = luma(sampleSceneClamped(cellCenterUv + vec2(0.0, -stepUv.y)));
          float gx = lR - lL;
          float gy = lT - lB;
          float edgeMag = length(vec2(gx, gy));

          // Atmospheric misty bloom for waterfall spray, lantern windows, skills & specular rim
          vec3 bloomAcc = vec3(0.0);
          vec2 bStep = stepUv * 2.4;
          vec3 b1 = sampleSceneClamped(cellCenterUv + vec2(bStep.x, 0.0));
          vec3 b2 = sampleSceneClamped(cellCenterUv + vec2(-bStep.x, 0.0));
          vec3 b3 = sampleSceneClamped(cellCenterUv + vec2(0.0, bStep.y));
          vec3 b4 = sampleSceneClamped(cellCenterUv + vec2(0.0, -bStep.y));
          vec3 b5 = sampleSceneClamped(cellCenterUv + vec2(bStep.x, bStep.y) * 1.4);
          vec3 b6 = sampleSceneClamped(cellCenterUv + vec2(-bStep.x, bStep.y) * 1.4);
          vec3 b7 = sampleSceneClamped(cellCenterUv + vec2(bStep.x, -bStep.y) * 1.4);
          vec3 b8 = sampleSceneClamped(cellCenterUv + vec2(-bStep.x, -bStep.y) * 1.4);

          bloomAcc += max(b1 - 0.42, 0.0);
          bloomAcc += max(b2 - 0.42, 0.0);
          bloomAcc += max(b3 - 0.42, 0.0);
          bloomAcc += max(b4 - 0.42, 0.0);
          bloomAcc += max(b5 - 0.46, 0.0) * 0.72;
          bloomAcc += max(b6 - 0.46, 0.0) * 0.72;
          bloomAcc += max(b7 - 0.46, 0.0) * 0.72;
          bloomAcc += max(b8 - 0.46, 0.0) * 0.72;
          bloomAcc = (bloomAcc / 5.2) * uBloomStrength;

          // Intelligent ASCII glyph selection
          float glyphIdx = 0.0;
          float n = hash21(cellIdx);

          if (rawLum < 0.012) {
            glyphIdx = 0.0;
          } else if (rawLum > 0.80 && abs(cellCol.r - cellCol.b) < 0.22 && n > 0.36) {
            // Sparkling mist / waterfall plunge foam / bright embers
            glyphIdx = (n > 0.68) ? 38.0 : 39.0; // '*' or 'O'
          } else if (edgeMag > 0.12 && rawLum > 0.05) {
            // Directional contour strokes: crisp silhouettes for armor, horses, roofs, grass & water streaks
            float angle = atan(gy, gx);
            float absA = abs(angle);
            if (absA < 0.38 || absA > 2.76) {
              glyphIdx = 32.0; // '|'
            } else if (absA > 1.18 && absA < 1.96) {
              glyphIdx = 35.0; // '-'
            } else if ((angle > 0.38 && angle <= 1.18) || (angle < -1.96 && angle >= -2.76)) {
              glyphIdx = 34.0; // '\'
            } else {
              glyphIdx = 33.0; // '/'
            }
          } else {
            // Dense shaded ASCII ramp with organic letter jitter on stone, moss, water & armor midtones
            float baseIdx = clamp(lum * 31.0, 1.0, 31.0);
            float jitter = (lum > 0.14 && lum < 0.82) ? (n - 0.5) * 5.0 : 0.0;
            glyphIdx = clamp(floor(baseIdx + jitter + 0.5), 1.0, 31.0);
          }

          // Sample crisp glyph from atlas
          float insetX = mix(0.06, 0.94, localUv.x);
          float insetY = mix(0.04, 0.96, localUv.y);
          float atlasU = (glyphIdx + insetX) / uGlyphCount;
          float atlasV = insetY;
          float glyphMask = smoothstep(0.18, 0.72, texture2D(tAtlas, vec2(atlasU, atlasV)).r);

          // Rich dark-fantasy color grading + strong luminance lift so every glyph reads crisply
          vec3 inkCol = cellCol;
          float maxC = max(inkCol.r, max(inkCol.g, inkCol.b));
          if (maxC > 0.001) {
            // Slight saturation boost + strong shadow readability lift
            float avg = (inkCol.r + inkCol.g + inkCol.b) / 3.0;
            inkCol = mix(vec3(avg), inkCol, 1.18);
            float lift = mix(2.25, 1.18, clamp(rawLum, 0.0, 1.0));
            inkCol = clamp(inkCol * lift + vec3(0.035, 0.042, 0.055), 0.0, 1.0);
          }

          if (uColorMode == 1) {
            float mono = clamp(lum * 1.15, 0.0, 1.0);
            inkCol = mix(vec3(0.10, 0.32, 0.20), vec3(0.62, 0.98, 0.76), mono);
            bloomAcc = vec3(luma(bloomAcc)) * vec3(0.35, 0.92, 0.58);
          } else if (uColorMode == 2) {
            float mono = clamp(lum * 1.15, 0.0, 1.0);
            float warmBias = clamp((cellCol.r - cellCol.b) * 1.9, 0.0, 1.0);
            vec3 cold = mix(vec3(0.20, 0.28, 0.38), vec3(0.95, 0.98, 1.0), mono);
            vec3 warm = vec3(1.0, 0.76, 0.36) * (0.48 + mono * 0.75);
            inkCol = mix(cold, warm, warmBias);
          }

          // Subtle tinted cell floor (gives subtle volumetric surface solidity behind crisp ASCII glyphs)
          vec3 obsidianBg = vec3(0.015, 0.020, 0.032) + cellCol * 0.14;
          vec3 finalCol = obsidianBg + bloomAcc * 0.58 + (inkCol + bloomAcc * 0.9) * glyphMask;

          // Gentle outer edge vignette
          vec2 vigUv = vUv * 2.0 - 1.0;
          float vig = 1.0 - dot(vigUv, vigUv) * 0.12;
          finalCol *= clamp(vig, 0.74, 1.0);

          gl_FragColor = vec4(finalCol, 1.0);
        }
      `,
      depthTest: false,
      depthWrite: false,
    });

    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    this.quadScene.add(quad);
  }

  public setSize(width: number, height: number): void {
    const safeW = Math.max(2, Math.floor(width));
    const safeH = Math.max(2, Math.floor(height));
    this.renderTarget.setSize(safeW, safeH);
    this.material.uniforms.uResolution.value.set(safeW, safeH);
  }

  public setSettings(
    density: AsciiDensity,
    colorMode: ColorMode,
    bloomStrength: number,
    pixelRatio = 1
  ): void {
    const [cw, ch] = getCellSizeForDensity(density);
    this.material.uniforms.uCellSize.value.set(cw * pixelRatio, ch * pixelRatio);
    this.material.uniforms.uColorMode.value = getColorModeIndex(colorMode);
    this.material.uniforms.uBloomStrength.value = bloomStrength;
  }

  public render(renderer: THREE.WebGLRenderer, time: number): void {
    this.material.uniforms.uTime.value = time;
    renderer.setRenderTarget(null);
    renderer.render(this.quadScene, this.quadCamera);
  }

  public dispose(): void {
    this.renderTarget.dispose();
    this.material.dispose();
  }
}
