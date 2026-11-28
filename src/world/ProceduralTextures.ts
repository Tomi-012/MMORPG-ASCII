import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(canvas: HTMLCanvasElement, repeatX: number, repeatY: number): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface WorldTextureSet {
  terrainDetail: THREE.CanvasTexture;
  cobblestone: THREE.CanvasTexture;
  stoneBrick: THREE.CanvasTexture;
  shingleRoof: THREE.CanvasTexture;
  wetCliff: THREE.CanvasTexture;
  timberWood: THREE.CanvasTexture;
  amberWindow: THREE.CanvasTexture;
  armorPlate: THREE.CanvasTexture;
  treeBark: THREE.CanvasTexture;
}

let cachedTextures: WorldTextureSet | null = null;

/**
 * Generates crisp procedural high-contrast surface textures so every wall, roof,
 * cobblestone courtyard, mossy hillside, cliff rock, and window breaks into rich,
 * readable ASCII glyph patterns instead of flat blank areas.
 */
export function getWorldTextures(): WorldTextureSet {
  if (cachedTextures) return cachedTextures;

  // 1. Organic Earth & Moss Detail Texture (multiplied with terrain vertex colors)
  const [tC, tCtx] = makeCanvas(256, 256);
  tCtx.fillStyle = '#b8c0c8';
  tCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1900; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137 + Math.floor(i / 256) * 29) % 256;
    const v = 135 + ((i * 53) % 105);
    tCtx.fillStyle = `rgb(${v},${v + 6},${v + 2})`;
    tCtx.fillRect(x, y, 2 + (i % 5), 2 + ((i * 3) % 4));
  }
  // Diagonal organic ground grain strokes
  tCtx.strokeStyle = 'rgba(235, 245, 235, 0.28)';
  tCtx.lineWidth = 1.5;
  for (let i = 0; i < 320; i++) {
    const x = (i * 97) % 256;
    const y = (i * 61) % 256;
    tCtx.beginPath();
    tCtx.moveTo(x, y);
    tCtx.lineTo(x + ((i % 2 === 0 ? 1 : -1) * 5), y - 6);
    tCtx.stroke();
  }
  const terrainDetail = finalizeTexture(tC, 28, 28);

  // 2. Cobblestone Terrace Texture (Reference 3 courtyard paving!)
  const [cC, cCtx] = makeCanvas(256, 256);
  cCtx.fillStyle = '#4e5a70';
  cCtx.fillRect(0, 0, 256, 256);
  const rows = 16;
  const rowH = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * 16;
    for (let c = -1; c < 10; c++) {
      const bx = c * 32 + offset;
      const by = r * rowH;
      const shade = 136 + ((r * 31 + c * 47) % 58);
      cCtx.fillStyle = `rgb(${shade},${shade + 12},${shade + 28})`;
      cCtx.fillRect(bx + 2, by + 2, 28, rowH - 3);
      cCtx.fillStyle = `rgba(235,244,255,0.45)`;
      cCtx.fillRect(bx + 2, by + 2, 28, 2);
    }
  }
  const cobblestone = finalizeTexture(cC, 6, 6);

  // 3. Stone Brick Wall Texture (Gothic Sanctuary & Castle Ruins)
  const [sC, sCtx] = makeCanvas(256, 256);
  sCtx.fillStyle = '#3a465c';
  sCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 12; r++) {
    const y = r * (256 / 12);
    const off = (r % 2) * 24;
    for (let c = -1; c < 7; c++) {
      const x = c * 48 + off;
      const v = 122 + ((r * 19 + c * 37) % 56);
      sCtx.fillStyle = `rgb(${v},${v + 14},${v + 30})`;
      sCtx.fillRect(x + 2, y + 2, 44, 256 / 12 - 3);
      sCtx.strokeStyle = 'rgba(220,234,255,0.36)';
      sCtx.strokeRect(x + 3, y + 3, 42, 256 / 12 - 5);
    }
  }
  const stoneBrick = finalizeTexture(sC, 3, 2);

  // 4. Diagonal Shingle Roof Texture (creates crisp '/' '\' roof hatching like Ref 3!)
  const [rC, rCtx] = makeCanvas(256, 256);
  rCtx.fillStyle = '#42506b';
  rCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 12) {
    rCtx.fillStyle = y % 24 === 0 ? '#8ba2c7' : '#65799c';
    rCtx.fillRect(0, y, 256, 4);
    rCtx.strokeStyle = '#bdd0f0';
    rCtx.lineWidth = 2;
    for (let x = -16; x < 272; x += 16) {
      rCtx.beginPath();
      rCtx.moveTo(x + (y % 24 === 0 ? 0 : 8), y);
      rCtx.lineTo(x + (y % 24 === 0 ? 0 : 8) + 8, y + 12);
      rCtx.stroke();
    }
  }
  const shingleRoof = finalizeTexture(rC, 4, 3);

  // 5. Wet Layered Cliff Rock Texture (Reference 1 wet dark rocky ledges!)
  const [wC, wCtx] = makeCanvas(256, 256);
  wCtx.fillStyle = '#384352';
  wCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 8) {
    const lum = 75 + ((y * 23) % 75);
    wCtx.fillStyle = `rgb(${lum},${lum + 10},${lum + 22})`;
    wCtx.fillRect(0, y, 256, 5);
    for (let x = 0; x < 256; x += 18) {
      const hi = 130 + ((x + y * 3) % 90);
      wCtx.fillStyle = `rgba(${hi},${hi + 12},${hi + 24},0.45)`;
      wCtx.fillRect(x + (y % 12), y + 1, 10, 3);
    }
  }
  const wetCliff = finalizeTexture(wC, 2, 2);

  // 6. Timber Wood Plank Texture (Bridges, Stables, Pagoda, Torii)
  const [tmC, tmCtx] = makeCanvas(256, 256);
  tmCtx.fillStyle = '#755943';
  tmCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    tmCtx.fillStyle = '#402e20';
    tmCtx.fillRect(0, y, 256, 2);
    tmCtx.fillStyle = '#ad8b6e';
    tmCtx.fillRect(0, y + 3, 256, 4);
  }
  const timberWood = finalizeTexture(tmC, 2, 2);

  // 7. Glowing Warm Amber Lattice Window Texture (Reference 3 arched windows!)
  const [winC, winCtx] = makeCanvas(128, 128);
  const grad = winCtx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#ffe89e');
  grad.addColorStop(0.55, '#f5b449');
  grad.addColorStop(1, '#c97124');
  winCtx.fillStyle = grad;
  winCtx.fillRect(0, 0, 128, 128);
  winCtx.strokeStyle = '#332842';
  winCtx.lineWidth = 6;
  for (let x = 16; x < 128; x += 24) {
    winCtx.beginPath();
    winCtx.moveTo(x, 0);
    winCtx.lineTo(x, 128);
    winCtx.stroke();
  }
  for (let y = 16; y < 128; y += 24) {
    winCtx.beginPath();
    winCtx.moveTo(0, y);
    winCtx.lineTo(128, y);
    winCtx.stroke();
  }
  const amberWindow = finalizeTexture(winC, 1, 1);

  // 8. Lamellar / Fluted Armor Highlight Texture
  const [aC, aCtx] = makeCanvas(128, 128);
  aCtx.fillStyle = '#c8d2de';
  aCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 14) {
    aCtx.fillStyle = '#6b7788';
    aCtx.fillRect(0, y, 128, 3);
    aCtx.fillStyle = '#f2f7ff';
    aCtx.fillRect(0, y + 3, 128, 3);
  }
  const armorPlate = finalizeTexture(aC, 1, 1);

  // 9. Furrowed Tree Bark Texture (vertical bark ridges + dark crevices + organic knots)
  const [bC, bCtx] = makeCanvas(256, 256);
  bCtx.fillStyle = '#2d241f';
  bCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 6) {
    const shade = 44 + ((x * 29) % 34);
    bCtx.fillStyle = `rgb(${shade + 8},${shade},${shade - 6})`;
    bCtx.fillRect(x, 0, 4, 256);
    bCtx.fillStyle = 'rgba(12, 10, 9, 0.72)';
    bCtx.fillRect(x + 4, 0, 2, 256);
  }
  for (let i = 0; i < 180; i++) {
    const kx = (i * 47) % 248;
    const ky = (i * 89) % 248;
    const h = 14 + (i % 24);
    bCtx.fillStyle = i % 3 === 0 ? 'rgba(92, 76, 66, 0.45)' : 'rgba(14, 11, 10, 0.65)';
    bCtx.fillRect(kx, ky, 3 + (i % 3), h);
  }
  // Subtle organic burl rings
  for (let k = 0; k < 6; k++) {
    const cx = 24 + ((k * 43) % 208);
    const cy = 28 + ((k * 71) % 200);
    bCtx.strokeStyle = 'rgba(18, 13, 12, 0.75)';
    bCtx.lineWidth = 2;
    bCtx.beginPath();
    bCtx.ellipse(cx, cy, 7, 13, 0, 0, Math.PI * 2);
    bCtx.stroke();
  }
  const treeBark = finalizeTexture(bC, 2, 4);

  cachedTextures = {
    terrainDetail,
    cobblestone,
    stoneBrick,
    shingleRoof,
    wetCliff,
    timberWood,
    amberWindow,
    armorPlate,
    treeBark,
  };
  return cachedTextures;
}
