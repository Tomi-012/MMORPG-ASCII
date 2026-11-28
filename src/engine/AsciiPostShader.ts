import * as THREE from 'three';
import { AsciiDensity, ColorMode } from '../data/types';
import { GLYPH_COUNT } from './AsciiGlyphAtlas';

/**
 * Ultra-tight micro-ASCII cell packing ("mepet"):
 * Fine (3.2 x 5.0 px) & Balanced (4.0 x 6.2 px) produce ~2.5x denser micro-character detail
 * matching the razor-sharp forms of characters, horses, grass, boulders & water in References 1-8.
 */
export function getCellSizeForDensity(density: AsciiDensity): [number, number] {
  switch (density) {
    case 'fine':
      return [3.2, 5.0];
    case 'coarse':
      return [5.6, 8.6];
    case 'balanced':
    default:
      return [4.0, 6.2];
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
        uCellSize: { value: new THREE.Vector2(4.0, 6.2) },
        uGlyphCount: { value: GLYPH_COUNT },
        uTime: { value: 0 },
        uColorMode: { value: 0 },
        uBloomStrength: { value: 0.24 },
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
          return texture2D(tScene, clamp(uv, vec2(0.0005), vec2(0.9995))).rgb;
        }

        void main() {
          vec2 fragPx = gl_FragCoord.xy;
          vec2 cellIdx = floor(fragPx / uCellSize);
          vec2 localUv = fract(fragPx / uCellSize);
          vec2 cellCenterUv = (cellIdx + 0.5) * uCellSize / uResolution;
          vec2 stepUv = uCellSize / uResolution;

          // 5-tap sub-cell sampling preserves razor-thin blades, specular armor edges, wildflowers & river foam
          vec3 cCenter = sampleSceneClamped(cellCenterUv);
          vec3 cL = sampleSceneClamped(cellCenterUv + vec2(-stepUv.x * 0.36, 0.0));
          vec3 cR = sampleSceneClamped(cellCenterUv + vec2(stepUv.x * 0.36, 0.0));
          vec3 cT = sampleSceneClamped(cellCenterUv + vec2(0.0, stepUv.y * 0.36));
          vec3 cB = sampleSceneClamped(cellCenterUv + vec2(0.0, -stepUv.y * 0.36));

          vec3 avgCol = (cCenter * 2.5 + cL + cR + cT + cB) / 6.5;
          vec3 peakCol = max(cCenter, max(max(cL, cR), max(cT, cB)));
          vec3 cellCol = mix(avgCol, peakCol, 0.22);

          float rawLum = luma(cellCol);

          // Chiaroscuro curve: velvety obsidian shadows, densely packed midtones, crisp highlights without glare
          float lum = pow(clamp(rawLum * 1.12, 0.0, 1.0), 0.96);

          // Fine Sobel contour gradient across immediate neighboring cells
          float lL = luma(sampleSceneClamped(cellCenterUv + vec2(-stepUv.x, 0.0)));
          float lR = luma(sampleSceneClamped(cellCenterUv + vec2(stepUv.x, 0.0)));
          float lT = luma(sampleSceneClamped(cellCenterUv + vec2(0.0, stepUv.y)));
          float lB = luma(sampleSceneClamped(cellCenterUv + vec2(0.0, -stepUv.y)));
          float gx = lR - lL;
          float gy = lT - lB;
          float edgeMag = length(vec2(gx, gy));

          // Selective bloom only for genuinely bright sources (waterfall foam, lanterns, windows, spells)
          vec3 bloomAcc = vec3(0.0);
          vec2 bStep = stepUv * 3.0;
          vec3 b1 = sampleSceneClamped(cellCenterUv + vec2(bStep.x, 0.0));
          vec3 b2 = sampleSceneClamped(cellCenterUv + vec2(-bStep.x, 0.0));
          vec3 b3 = sampleSceneClamped(cellCenterUv + vec2(0.0, bStep.y));
          vec3 b4 = sampleSceneClamped(cellCenterUv + vec2(0.0, -bStep.y));
          vec3 b5 = sampleSceneClamped(cellCenterUv + vec2(bStep.x, bStep.y) * 1.45);
          vec3 b6 = sampleSceneClamped(cellCenterUv + vec2(-bStep.x, bStep.y) * 1.45);
          vec3 b7 = sampleSceneClamped(cellCenterUv + vec2(bStep.x, -bStep.y) * 1.45);
          vec3 b8 = sampleSceneClamped(cellCenterUv + vec2(-bStep.x, -bStep.y) * 1.45);
          vec3 b9 = sampleSceneClamped(cellCenterUv + vec2(bStep.x * 2.2, 0.0));
          vec3 b10 = sampleSceneClamped(cellCenterUv + vec2(-bStep.x * 2.2, 0.0));
          vec3 b11 = sampleSceneClamped(cellCenterUv + vec2(0.0, bStep.y * 2.2));
          vec3 b12 = sampleSceneClamped(cellCenterUv + vec2(0.0, -bStep.y * 2.2));

          bloomAcc += max(b1 - 0.68, 0.0);
          bloomAcc += max(b2 - 0.68, 0.0);
          bloomAcc += max(b3 - 0.68, 0.0);
          bloomAcc += max(b4 - 0.68, 0.0);
          bloomAcc += max(b5 - 0.72, 0.0) * 0.72;
          bloomAcc += max(b6 - 0.72, 0.0) * 0.72;
          bloomAcc += max(b7 - 0.72, 0.0) * 0.72;
          bloomAcc += max(b8 - 0.72, 0.0) * 0.72;
          bloomAcc += max(b9 - 0.78, 0.0) * 0.45;
          bloomAcc += max(b10 - 0.78, 0.0) * 0.45;
          bloomAcc += max(b11 - 0.78, 0.0) * 0.45;
          bloomAcc += max(b12 - 0.78, 0.0) * 0.45;
          bloomAcc = (bloomAcc / 8.5) * uBloomStrength;

          // Tightly packed glyph selection across 40-step ramp + 8 directional/foam glyphs
          float glyphIdx = 0.0;
          float n = hash21(cellIdx);

          if (rawLum < 0.022) {
            glyphIdx = 0.0;
          } else if (rawLum > 0.84 && abs(cellCol.r - cellCol.b) < 0.22 && n > 0.42) {
            glyphIdx = (n > 0.70) ? 46.0 : 47.0; // '*' or 'O'
          } else if (edgeMag > 0.14 && rawLum > 0.06) {
            float angle = atan(gy, gx);
            float absA = abs(angle);
            if (absA < 0.38 || absA > 2.76) {
              glyphIdx = 40.0; // '|'
            } else if (absA > 1.18 && absA < 1.96) {
              glyphIdx = 43.0; // '-'
            } else if ((angle > 0.38 && angle <= 1.18) || (angle < -1.96 && angle >= -2.76)) {
              glyphIdx = 42.0; // '\'
            } else {
              glyphIdx = 41.0; // '/'
            }
          } else {
            float baseIdx = clamp(lum * 39.0, 1.0, 39.0);
            float jitter = (lum > 0.14 && lum < 0.85) ? (n - 0.5) * 5.2 : 0.0;
            glyphIdx = clamp(floor(baseIdx + jitter + 0.5), 1.0, 39.0);
          }

          // Zero-gap tight sampling inside glyph box (minimizes inter-cell whitespace)
          float insetX = mix(0.03, 0.97, localUv.x);
          float insetY = mix(0.02, 0.98, localUv.y);
          float atlasU = (glyphIdx + insetX) / uGlyphCount;
          float atlasV = insetY;
          float glyphMask = smoothstep(0.18, 0.68, texture2D(tAtlas, vec2(atlasU, atlasV)).r);

          // High-clarity color grading + crisp rim highlights without whitewash
          vec3 inkCol = cellCol;
          float maxC = max(inkCol.r, max(inkCol.g, inkCol.b));
          if (maxC > 0.001) {
            float avg = (inkCol.r + inkCol.g + inkCol.b) / 3.0;
            inkCol = mix(vec3(avg), inkCol, 1.24);
            float edgeBoost = 1.0 + clamp(edgeMag * 0.65, 0.0, 0.30);
            float lift = mix(1.32, 1.04, clamp(rawLum, 0.0, 1.0)) * edgeBoost;
            inkCol = clamp(inkCol * lift, 0.0, 0.96);
          }

          if (uColorMode == 1) {
            float mono = clamp(lum * 1.15, 0.0, 1.0);
            inkCol = mix(vec3(0.10, 0.34, 0.21), vec3(0.66, 0.99, 0.78), mono);
            bloomAcc = vec3(luma(bloomAcc)) * vec3(0.36, 0.94, 0.60);
          } else if (uColorMode == 2) {
            float mono = clamp(lum * 1.15, 0.0, 1.0);
            float warmBias = clamp((cellCol.r - cellCol.b) * 1.9, 0.0, 1.0);
            vec3 cold = mix(vec3(0.22, 0.30, 0.40), vec3(0.96, 0.98, 1.0), mono);
            vec3 warm = vec3(1.0, 0.78, 0.38) * (0.5 + mono * 0.75);
            inkCol = mix(cold, warm, warmBias);
          }

          vec3 obsidianBg = vec3(0.008, 0.011, 0.018) + cellCol * 0.025;
          vec3 finalCol = obsidianBg + bloomAcc * 0.24 + (inkCol + bloomAcc * 0.55) * glyphMask;

          vec2 vigUv = vUv * 2.0 - 1.0;
          float vig = 1.0 - dot(vigUv, vigUv) * 0.14;
          finalCol *= clamp(vig, 0.72, 1.0);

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
