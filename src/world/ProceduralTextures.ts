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
  fullMoon: THREE.CanvasTexture;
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

  // 10. Photographic 512x512 Near-Side Full Moon (Lunar Maria, Highlands, Craters & Tycho Rays)
  const fullMoon = createFullMoonTexture();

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
    fullMoon,
  };
  return cachedTextures;
}

function createLunarRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createFullMoonTexture(): THREE.CanvasTexture {
  const size = 512;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const R = 228;
  const rng = createLunarRng(19690720);
  const [canvas, ctx] = makeCanvas(size, size);

  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.clip();

  // Base bright silvery highlands + soft spherical limb darkening toward disc rim
  const sphereGrad = ctx.createRadialGradient(cx - R * 0.08, cy - R * 0.06, R * 0.08, cx, cy, R);
  sphereGrad.addColorStop(0.0, '#eef3fb');
  sphereGrad.addColorStop(0.55, '#dce4f0');
  sphereGrad.addColorStop(0.84, '#b8c4d8');
  sphereGrad.addColorStop(0.95, '#7f8da6');
  sphereGrad.addColorStop(1.0, '#3e4b5e');
  ctx.fillStyle = sphereGrad;
  ctx.fillRect(cx - R, cy - R, R * 2, R * 2);

  // Soft painterly organic blotch helper for eroded lunar maria shorelines
  const paintMottledMare = (
    nx: number,
    ny: number,
    rxFrac: number,
    ryFrac: number,
    rot: number,
    tone: string,
    subBlobs: number,
    alpha: number
  ) => {
    const px = nx * size;
    const py = ny * size;
    const rx = rxFrac * size;
    const ry = ryFrac * size;

    for (let i = 0; i < subBlobs; i++) {
      const ang = rot + (rng() - 0.5) * 1.4;
      const dist = Math.sqrt(rng()) * 0.45;
      const ox = px + Math.cos(ang) * rx * dist;
      const oy = py + Math.sin(ang) * ry * dist;
      const br = Math.max(rx, ry) * (0.45 + rng() * 0.55);
      const g = ctx.createRadialGradient(ox, oy, br * 0.12, ox, oy, br);
      g.addColorStop(0, tone);
      g.addColorStop(0.65, tone);
      g.addColorStop(1, 'rgba(64, 75, 94, 0)');
      ctx.save();
      ctx.globalAlpha = alpha * (0.35 + rng() * 0.45);
      ctx.translate(ox, oy);
      ctx.rotate(ang);
      ctx.scale(1, (ry / Math.max(1, rx)) * (0.8 + rng() * 0.4));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  };

  // Near-Side Lunar Maria positioned faithfully across the lunar disc (high-contrast basalt plains)
  paintMottledMare(0.29, 0.45, 0.15, 0.21, -0.25, '#242d3d', 18, 0.84); // Oceanus Procellarum
  paintMottledMare(0.37, 0.31, 0.135, 0.125, 0.18, '#1d2534', 16, 0.88); // Mare Imbrium
  paintMottledMare(0.46, 0.16, 0.14, 0.036, 0.06, '#293345', 10, 0.72); // Mare Frigoris
  paintMottledMare(0.58, 0.33, 0.095, 0.09, 0.12, '#1e2736', 12, 0.86); // Mare Serenitatis
  paintMottledMare(0.65, 0.48, 0.115, 0.10, -0.32, '#1e2736', 14, 0.88); // Mare Tranquillitatis
  paintMottledMare(0.75, 0.57, 0.075, 0.095, 0.35, '#242e40', 10, 0.82); // Mare Fecunditatis
  paintMottledMare(0.66, 0.63, 0.062, 0.055, -0.2, '#283244', 8, 0.78); // Mare Nectaris
  paintMottledMare(0.81, 0.39, 0.046, 0.060, 0.1, '#1a212e', 7, 0.92); // Mare Crisium
  paintMottledMare(0.39, 0.67, 0.09, 0.082, -0.3, '#263042', 11, 0.80); // Mare Nubium
  paintMottledMare(0.26, 0.65, 0.062, 0.058, 0.2, '#222b3b', 8, 0.84); // Mare Humorum

  // Bright Montes Apenninus & highland ridge framing Mare Imbrium & Serenitatis
  ctx.save();
  ctx.strokeStyle = 'rgba(242, 247, 255, 0.68)';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0.44 * size, 0.43 * size);
  ctx.quadraticCurveTo(0.49 * size, 0.37 * size, 0.50 * size, 0.28 * size);
  ctx.stroke();
  ctx.restore();

  // ~180 multi-scale seeded lunar craters across highlands & basalt plains
  for (let i = 0; i < 180; i++) {
    const a = rng() * Math.PI * 2;
    const rad = Math.sqrt(rng()) * (R * 0.94);
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    const cr = 1.8 + Math.pow(rng(), 2.2) * 11.5;

    ctx.fillStyle = 'rgba(26, 33, 46, 0.42)';
    ctx.beginPath();
    ctx.arc(x, y, cr, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(248, 251, 255, 0.42)';
    ctx.lineWidth = Math.max(1, cr * 0.22);
    ctx.beginPath();
    ctx.arc(x, y, cr, -Math.PI * 0.85, Math.PI * 0.15);
    ctx.stroke();
  }

  // Radiating bright impact ejecta ray systems (Tycho south & Copernicus west)
  const paintRayCrater = (nx: number, ny: number, radiusPx: number, rayCount: number, rayLen: number) => {
    const x = nx * size;
    const y = ny * size;
    for (let r = 0; r < rayCount; r++) {
      const ang = (r / rayCount) * Math.PI * 2 + (rng() - 0.5) * 0.28;
      const len = rayLen * (0.62 + rng() * 0.58);
      const ex = x + Math.cos(ang) * len;
      const ey = y + Math.sin(ang) * len;
      const g = ctx.createLinearGradient(x, y, ex, ey);
      g.addColorStop(0, 'rgba(245, 249, 255, 0.56)');
      g.addColorStop(0.45, 'rgba(225, 235, 248, 0.22)');
      g.addColorStop(1, 'rgba(220, 232, 248, 0)');
      ctx.strokeStyle = g;
      ctx.lineWidth = 1.6 + rng() * 3.0;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }
    const core = ctx.createRadialGradient(x, y, radiusPx * 0.2, x, y, radiusPx * 2.2);
    core.addColorStop(0, 'rgba(248, 251, 255, 0.92)');
    core.addColorStop(0.55, 'rgba(228, 236, 248, 0.45)');
    core.addColorStop(1, 'rgba(220, 232, 248, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(x, y, radiusPx * 2.2, 0, Math.PI * 2);
    ctx.fill();
  };

  paintRayCrater(0.48, 0.80, 6.5, 11, 148); // Tycho
  paintRayCrater(0.37, 0.47, 5.2, 9, 76);   // Copernicus
  paintRayCrater(0.26, 0.48, 3.6, 7, 46);   // Kepler
  paintRayCrater(0.21, 0.37, 3.2, 5, 34);   // Aristarchus

  // Subtle mineral regolith stipple for fine ASCII tone variation
  for (let i = 0; i < 1400; i++) {
    const a = rng() * Math.PI * 2;
    const rad = Math.sqrt(rng()) * (R * 0.98);
    const sx = cx + Math.cos(a) * rad;
    const sy = cy + Math.sin(a) * rad;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.14)' : 'rgba(42, 52, 68, 0.16)';
    ctx.fillRect(sx, sy, 2, 2);
  }

  // Soft spherical limb darkening + anti-aliased edge feathering so water blends cleanly
  const edgeFade = ctx.createRadialGradient(cx, cy, R * 0.72, cx, cy, R);
  edgeFade.addColorStop(0, 'rgba(0, 0, 0, 0)');
  edgeFade.addColorStop(0.72, 'rgba(18, 24, 34, 0.22)');
  edgeFade.addColorStop(1, 'rgba(8, 13, 22, 0.72)');
  ctx.fillStyle = edgeFade;
  ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  ctx.restore();

  // Outer alpha feather ring (92%..100% radius) eliminating hard Sobel outline steps
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  const alphaMask = ctx.createRadialGradient(cx, cy, R * 0.90, cx, cy, R * 1.01);
  alphaMask.addColorStop(0, 'rgba(0, 0, 0, 0)');
  alphaMask.addColorStop(0.65, 'rgba(0, 0, 0, 0.45)');
  alphaMask.addColorStop(1, 'rgba(0, 0, 0, 1)');
  ctx.fillStyle = alphaMask;
  ctx.fillRect(0, 0, size, size);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}
