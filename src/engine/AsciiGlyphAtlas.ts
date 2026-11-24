import * as THREE from 'three';

/**
 * Generates a razor-sharp high-DPI monospace ASCII glyph atlas tuned for Ansenjeo-style
 * dense dark-fantasy rendering (References 1, 2, 3):
 * Slots 0..31: carefully weighted density ramp from ultra-fine shadows (.,'-:;~) through
 *              organic lowercase stone/water letters (icovxzrseupqdb) to bold highlights (0OQ8#%@).
 * Slots 32..39: directional edge & water/foam strokes | / \ - ( ) * O
 */
export const GLYPH_RAMP = " .',:-~;_=+*^icovxzrseupqdb0OQ8#";
export const EDGE_GLYPHS = '|/\\-()*O';
export const ALL_GLYPHS = GLYPH_RAMP + EDGE_GLYPHS; // 40 glyphs total
export const GLYPH_COUNT = ALL_GLYPHS.length;

export function createAsciiGlyphAtlas(): THREE.CanvasTexture {
  const cellW = 36;
  const cellH = 54;
  const canvas = document.createElement('canvas');
  canvas.width = cellW * GLYPH_COUNT;
  canvas.height = cellH;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to create 2D canvas context for ASCII glyph atlas');
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 42px "IBM Plex Mono", "Consolas", "Courier New", monospace';

  for (let i = 0; i < GLYPH_COUNT; i++) {
    const ch = ALL_GLYPHS[i];
    if (ch === ' ') continue;
    const cx = i * cellW + cellW * 0.5;
    const cy = cellH * 0.53;
    ctx.fillText(ch, cx, cy);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}
