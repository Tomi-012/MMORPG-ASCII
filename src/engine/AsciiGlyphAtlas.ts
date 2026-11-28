import * as THREE from 'three';

/**
 * Generates an ultra-tightly packed ("mepet"), high-DPI monospace ASCII glyph atlas
 * modeled directly after References 1-9:
 * - Zero excess vertical/horizontal padding around characters so adjacent glyphs
 *   stitch seamlessly into dense sculptural forms (armor, horses, cliffs, spiders, reflections).
 * - Slots 0..39: 40-step density ramp progressing from delicate mist dots through dense
 *   organic lowercase letters (r,s,e,u,n,z,x,p,q,d,b) up to solid high-ink glyphs (0OQ8#%@MW).
 * - Slots 40..47: directional contour & water-foam strokes | / \ - ( ) * O
 */
export const GLYPH_RAMP = " .,:;-~=+*^!icovxzrseunwqpbdm0OQ8#$%@MW&";
export const EDGE_GLYPHS = '|/\\-()*O';
export const ALL_GLYPHS = GLYPH_RAMP + EDGE_GLYPHS; // 40 + 8 = 48 glyphs
export const GLYPH_COUNT = ALL_GLYPHS.length;

export function createAsciiGlyphAtlas(): THREE.CanvasTexture {
  const cellW = 32;
  const cellH = 44;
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
    const cy = cellH * 0.52;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1.16, 1.04);
    ctx.fillText(ch, 0, 0);
    ctx.restore();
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
