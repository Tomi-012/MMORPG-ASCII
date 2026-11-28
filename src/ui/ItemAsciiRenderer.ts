import { GameItem, SkillDefinition } from '../data/types';

const MICRO_RAMP = ' .:-=+*#%@0Q8pqdb';
const cache = new Map<string, string>();

function hexToCss(num: number | undefined, fallback: string): string {
  if (typeof num !== 'number') return fallback;
  return `#${num.toString(16).padStart(6, '0')}`;
}

function adjustHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  const r = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `rgb(${r},${g},${b})`;
}

function makeShadedFill(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  baseHex: string,
  accentHex: string
): CanvasGradient {
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, adjustHex(baseHex, 1.38));
  grad.addColorStop(0.55, baseHex);
  grad.addColorStop(1, adjustHex(accentHex, 0.72));
  return grad;
}

/**
 * Converts a high-detail rasterized vector/gradient canvas into a tightly packed
 * micro-ASCII sprite PNG data URL (matching Reference 9's shaded micro-ASCII item sprites!).
 */
function rasterizeToMicroAscii(
  srcCanvas: HTMLCanvasElement,
  widthPx: number,
  heightPx: number,
  cols: number,
  rows: number
): string {
  const srcCtx = srcCanvas.getContext('2d')!;
  const img = srcCtx.getImageData(0, 0, cols, rows).data;

  const out = document.createElement('canvas');
  out.width = widthPx;
  out.height = heightPx;
  const ctx = out.getContext('2d')!;

  ctx.fillStyle = '#04060a';
  ctx.fillRect(0, 0, widthPx, heightPx);

  const cellW = widthPx / cols;
  const cellH = heightPx / rows;
  const fontSize = Math.max(5, Math.ceil(Math.min(cellW * 1.45, cellH * 1.15)));
  ctx.font = `700 ${fontSize}px "IBM Plex Mono", Consolas, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const idx = (y * cols + x) * 4;
      const r = img[idx];
      const g = img[idx + 1];
      const b = img[idx + 2];
      const a = img[idx + 3];
      if (a < 28) continue;

      const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      if (luma < 0.06) continue;

      const rampIdx = Math.min(
        MICRO_RAMP.length - 1,
        Math.max(1, Math.floor(Math.pow(luma, 0.85) * (MICRO_RAMP.length - 1)))
      );
      const ch = MICRO_RAMP[rampIdx];

      const lift = 1.18 + (1 - luma) * 0.45;
      const lr = Math.min(255, Math.round(r * lift));
      const lg = Math.min(255, Math.round(g * lift));
      const lb = Math.min(255, Math.round(b * lift));
      ctx.fillStyle = `rgb(${lr},${lg},${lb})`;
      ctx.fillText(ch, (x + 0.5) * cellW, (y + 0.54) * cellH);
    }
  }

  return out.toDataURL('image/png');
}

function drawItemSilhouette(
  ctx: CanvasRenderingContext2D,
  item: GameItem,
  w: number,
  h: number
): void {
  const primary = hexToCss(item.visual?.primaryColor, '#c2d0de');
  const accent = hexToCss(item.visual?.accentColor, '#e8a84a');
  const emissive = hexToCss(item.visual?.emissiveColor, primary);
  const style = item.visual?.style;
  const fillGrad = makeShadedFill(ctx, w, h, primary, accent);

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // === CONSUMABLES & SKILL TOMES ===
  if (item.category === 'consumable') {
    const isHp = Boolean(item.consumableEffect?.healHp);
    const liquid = isHp ? '#e04f4f' : '#66b8f2';
    ctx.fillStyle = '#9aaec2';
    ctx.fillRect(w * 0.39, h * 0.14, w * 0.22, h * 0.16);
    ctx.fillStyle = '#e8c47a';
    ctx.fillRect(w * 0.35, h * 0.10, w * 0.30, h * 0.08);
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.60, w * 0.30, 0, Math.PI * 2);
    ctx.fillStyle = makeShadedFill(ctx, w, h, liquid, '#ffffff');
    ctx.fill();
    ctx.strokeStyle = '#d4e2f0';
    ctx.lineWidth = Math.max(1.2, w * 0.06);
    ctx.stroke();
    return;
  }

  if (item.category === 'skillTome') {
    ctx.fillStyle = makeShadedFill(ctx, w, h, '#947858', '#f2bd5c');
    ctx.fillRect(w * 0.20, h * 0.16, w * 0.60, h * 0.68);
    ctx.fillStyle = '#f5d27a';
    ctx.fillRect(w * 0.16, h * 0.12, w * 0.68, h * 0.10);
    ctx.fillRect(w * 0.16, h * 0.78, w * 0.68, h * 0.10);
    ctx.strokeStyle = '#ffdf88';
    ctx.lineWidth = Math.max(1.2, w * 0.07);
    ctx.beginPath();
    ctx.arc(w * 0.50, h * 0.50, w * 0.16, 0, Math.PI * 2);
    ctx.stroke();
    return;
  }

  // === WEAPONS ===
  if (style === 'katana' || style === 'odachi' || style === 'wakizashi') {
    const isOdachi = style === 'odachi';
    const isShort = style === 'wakizashi';
    ctx.strokeStyle = makeShadedFill(ctx, w, h, emissive, primary);
    ctx.lineWidth = Math.max(1.5, w * (isOdachi ? 0.11 : 0.085));
    ctx.beginPath();
    ctx.moveTo(w * (isShort ? 0.32 : 0.24), h * (isShort ? 0.72 : 0.78));
    ctx.quadraticCurveTo(w * 0.56, h * 0.44, w * (isShort ? 0.72 : 0.84), h * (isShort ? 0.24 : 0.12));
    ctx.stroke();
    // Hilt & Tsuba guard
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(1.4, w * 0.09);
    ctx.beginPath();
    ctx.moveTo(w * 0.14, h * 0.88);
    ctx.lineTo(w * 0.28, h * 0.74);
    ctx.stroke();
    ctx.lineWidth = Math.max(1.2, w * 0.07);
    ctx.beginPath();
    ctx.moveTo(w * 0.21, h * 0.67);
    ctx.lineTo(w * 0.35, h * 0.81);
    ctx.stroke();
    return;
  }

  if (style === 'longsword' || style === 'claymore' || style === 'runebladeRapier') {
    const broad = style === 'claymore';
    ctx.fillStyle = makeShadedFill(ctx, w, h, emissive, primary);
    ctx.beginPath();
    ctx.moveTo(w * 0.80, h * 0.12);
    ctx.lineTo(w * (broad ? 0.36 : 0.33), h * 0.68);
    ctx.lineTo(w * (broad ? 0.24 : 0.26), h * 0.60);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(1.4, w * 0.09);
    ctx.beginPath();
    ctx.moveTo(w * 0.18, h * 0.56);
    ctx.lineTo(w * 0.44, h * 0.80);
    ctx.moveTo(w * 0.28, h * 0.70);
    ctx.lineTo(w * 0.14, h * 0.86);
    ctx.stroke();
    return;
  }

  if (style === 'valkyrieSpear' || style === 'warhammer') {
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(1.3, w * 0.07);
    ctx.beginPath();
    ctx.moveTo(w * 0.16, h * 0.88);
    ctx.lineTo(w * 0.74, h * 0.26);
    ctx.stroke();
    ctx.fillStyle = fillGrad;
    ctx.beginPath();
    ctx.moveTo(w * 0.88, h * 0.10);
    ctx.lineTo(w * 0.60, h * 0.24);
    ctx.lineTo(w * 0.74, h * 0.40);
    ctx.closePath();
    ctx.fill();
    return;
  }

  if (style === 'warFan') {
    ctx.fillStyle = fillGrad;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.80);
    ctx.arc(w * 0.5, h * 0.76, w * 0.42, -Math.PI * 0.82, -Math.PI * 0.18);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(1.1, w * 0.05);
    ctx.stroke();
    return;
  }

  if (style === 'kiteShield' || style === 'towerShield') {
    ctx.fillStyle = fillGrad;
    ctx.beginPath();
    ctx.moveTo(w * 0.22, h * 0.16);
    ctx.lineTo(w * 0.78, h * 0.16);
    ctx.lineTo(w * 0.78, h * (style === 'towerShield' ? 0.82 : 0.55));
    ctx.lineTo(w * 0.50, h * 0.88);
    ctx.lineTo(w * 0.22, h * (style === 'towerShield' ? 0.82 : 0.55));
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(1.3, w * 0.07);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(w * 0.50, h * 0.24);
    ctx.lineTo(w * 0.50, h * 0.78);
    ctx.moveTo(w * 0.30, h * 0.45);
    ctx.lineTo(w * 0.70, h * 0.45);
    ctx.stroke();
    return;
  }

  if (style === 'wingedBuckler') {
    ctx.fillStyle = fillGrad;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.52, w * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(1.2, w * 0.07);
    ctx.stroke();
    // Wings flanking buckler
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(w * 0.5 + s * w * 0.22, h * 0.46);
      ctx.lineTo(w * 0.5 + s * w * 0.44, h * 0.22);
      ctx.lineTo(w * 0.5 + s * w * 0.36, h * 0.56);
      ctx.closePath();
      ctx.fillStyle = accent;
      ctx.fill();
    }
    return;
  }

  // === HEADGEAR ===
  if (style === 'kasa') {
    ctx.fillStyle = fillGrad;
    ctx.beginPath();
    ctx.moveTo(w * 0.50, h * 0.24);
    ctx.lineTo(w * 0.92, h * 0.66);
    ctx.quadraticCurveTo(w * 0.50, h * 0.76, w * 0.08, h * 0.66);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(1.1, w * 0.05);
    ctx.stroke();
    return;
  }

  if (style === 'kabuto' || style === 'greatHelm' || style === 'sallet' || style === 'hachimaki') {
    ctx.fillStyle = fillGrad;
    ctx.beginPath();
    ctx.arc(w * 0.50, h * 0.50, w * 0.26, Math.PI, 0);
    ctx.lineTo(w * 0.80, h * 0.78);
    ctx.lineTo(w * 0.20, h * 0.78);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(1.3, w * 0.07);
    if (style === 'kabuto') {
      ctx.beginPath();
      ctx.moveTo(w * 0.20, h * 0.22);
      ctx.quadraticCurveTo(w * 0.50, h * 0.50, w * 0.80, h * 0.22);
      ctx.stroke();
    } else if (style === 'greatHelm') {
      ctx.beginPath();
      ctx.moveTo(w * 0.50, h * 0.14);
      ctx.lineTo(w * 0.50, h * 0.72);
      ctx.moveTo(w * 0.30, h * 0.52);
      ctx.lineTo(w * 0.70, h * 0.52);
      ctx.stroke();
    }
    return;
  }

  if (style === 'valkyrieTiara' || style === 'wingedHelm' || style === 'circlet') {
    ctx.strokeStyle = fillGrad;
    ctx.lineWidth = Math.max(1.4, w * 0.08);
    ctx.beginPath();
    ctx.moveTo(w * 0.24, h * 0.64);
    ctx.lineTo(w * 0.76, h * 0.64);
    ctx.stroke();
    ctx.fillStyle = accent;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(w * 0.5 + s * w * 0.22, h * 0.62);
      ctx.lineTo(w * 0.5 + s * w * 0.44, h * 0.18);
      ctx.lineTo(w * 0.5 + s * w * 0.16, h * 0.44);
      ctx.closePath();
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(w * 0.50, h * 0.52, w * 0.10, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  // === CHEST ARMOR ===
  if (style === 'valkyrieCorset' || style === 'silkenCuirass') {
    ctx.fillStyle = fillGrad;
    ctx.beginPath();
    ctx.moveTo(w * 0.22, h * 0.28);
    ctx.quadraticCurveTo(w * 0.36, h * 0.22, w * 0.50, h * 0.36);
    ctx.quadraticCurveTo(w * 0.64, h * 0.22, w * 0.78, h * 0.28);
    ctx.lineTo(w * 0.62, h * 0.80);
    ctx.lineTo(w * 0.50, h * 0.88);
    ctx.lineTo(w * 0.38, h * 0.80);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(1.2, w * 0.06);
    ctx.stroke();
    return;
  }

  if (style === 'oyoroi' || style === 'kosode' || style === 'plateCuirass' || style === 'chainmail') {
    ctx.fillStyle = fillGrad;
    ctx.beginPath();
    ctx.moveTo(w * 0.22, h * 0.16);
    ctx.lineTo(w * 0.78, h * 0.16);
    ctx.lineTo(w * 0.72, h * 0.74);
    ctx.lineTo(w * 0.84, h * 0.88);
    ctx.lineTo(w * 0.16, h * 0.88);
    ctx.lineTo(w * 0.28, h * 0.74);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(1.2, w * 0.06);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(w * 0.28, h * 0.42);
    ctx.lineTo(w * 0.72, h * 0.42);
    ctx.moveTo(w * 0.28, h * 0.60);
    ctx.lineTo(w * 0.72, h * 0.60);
    ctx.stroke();
    return;
  }

  // === SHOULDERS ===
  if (style === 'sode' || style === 'pauldrons' || style === 'valkyrieWings') {
    ctx.fillStyle = fillGrad;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(w * 0.5 + s * w * 0.24, h * 0.48, w * 0.18, h * 0.24, s * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = Math.max(1.1, w * 0.05);
      ctx.stroke();
    }
    return;
  }

  // === HANDS / GAUNTLET (Reference 9 angled gauntlet silhouette!) ===
  if (style === 'kote' || style === 'gauntlets' || style === 'valkyrieBracers') {
    ctx.fillStyle = fillGrad;
    ctx.beginPath();
    ctx.moveTo(w * 0.14, h * 0.74);
    ctx.lineTo(w * 0.58, h * 0.24);
    ctx.lineTo(w * 0.86, h * 0.28);
    ctx.lineTo(w * 0.78, h * 0.54);
    ctx.lineTo(w * 0.34, h * 0.84);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(1.2, w * 0.06);
    ctx.stroke();
    return;
  }

  // === LEGS / THIGH BOOTS (Reference 9 sculpted leg silhouette!) ===
  if (style === 'hakamaSuneate' || style === 'greaves' || style === 'valkyrieThighBoots') {
    ctx.fillStyle = fillGrad;
    for (const s of [-1, 1]) {
      ctx.fillRect(w * 0.5 + s * w * 0.16 - w * 0.10, h * 0.14, w * 0.20, h * 0.68);
      ctx.fillRect(w * 0.5 + s * w * 0.16 - w * 0.10, h * 0.74, w * 0.25, h * 0.12);
    }
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(1.1, w * 0.05);
    ctx.strokeRect(w * 0.24, h * 0.14, w * 0.52, h * 0.12);
    return;
  }

  // === BACK / CLOAK / BANNER / RIBBONS ===
  if (style === 'sashimono' || style === 'jinbaori' || style === 'heraldicCape' || style === 'valkyrieRibbon') {
    ctx.fillStyle = fillGrad;
    if (style === 'valkyrieRibbon') {
      ctx.strokeStyle = fillGrad;
      ctx.lineWidth = Math.max(1.6, w * 0.11);
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(w * 0.50, h * 0.20);
        ctx.bezierCurveTo(
          w * (0.5 + s * 0.35),
          h * 0.40,
          w * (0.5 - s * 0.10),
          h * 0.65,
          w * (0.5 + s * 0.28),
          h * 0.88
        );
        ctx.stroke();
      }
      return;
    }
    ctx.beginPath();
    ctx.moveTo(w * 0.28, h * 0.16);
    ctx.lineTo(w * 0.72, h * 0.16);
    ctx.lineTo(w * 0.84, h * 0.86);
    ctx.lineTo(w * 0.16, h * 0.86);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(1.2, w * 0.06);
    ctx.stroke();
    return;
  }

  // === MOUNT GEAR / BARDING (Horse silhouette with saddle/chamfron!) ===
  ctx.fillStyle = fillGrad;
  ctx.beginPath();
  ctx.ellipse(w * 0.48, h * 0.56, w * 0.28, h * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w * 0.64, h * 0.50);
  ctx.lineTo(w * 0.76, h * 0.22);
  ctx.lineTo(w * 0.90, h * 0.32);
  ctx.lineTo(w * 0.76, h * 0.46);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = Math.max(1.4, w * 0.08);
  ctx.beginPath();
  ctx.moveTo(w * 0.28, h * 0.66);
  ctx.lineTo(w * 0.26, h * 0.86);
  ctx.moveTo(w * 0.66, h * 0.64);
  ctx.lineTo(w * 0.68, h * 0.86);
  ctx.stroke();
}

export function renderItemMicroAsciiDataUrl(
  item: GameItem,
  widthPx = 64,
  heightPx = 64,
  cols = 18,
  rows = 18
): string {
  const key = `item:${item.id}:${widthPx}x${heightPx}:${cols}x${rows}`;
  const existing = cache.get(key);
  if (existing) return existing;

  const src = document.createElement('canvas');
  src.width = cols;
  src.height = rows;
  const sCtx = src.getContext('2d')!;
  sCtx.clearRect(0, 0, cols, rows);
  drawItemSilhouette(sCtx, item, cols, rows);

  const url = rasterizeToMicroAscii(src, widthPx, heightPx, cols, rows);
  cache.set(key, url);
  return url;
}

export function renderSkillMicroAsciiDataUrl(
  skill: SkillDefinition,
  widthPx = 96,
  heightPx = 56
): string {
  const key = `skill:${skill.id}:${widthPx}x${heightPx}`;
  const existing = cache.get(key);
  if (existing) return existing;

  const cols = 24;
  const rows = 14;
  const src = document.createElement('canvas');
  src.width = cols;
  src.height = rows;
  const ctx = src.getContext('2d')!;
  const col = hexToCss(skill.vfxColor, '#e8a84a');
  ctx.clearRect(0, 0, cols, rows);
  ctx.strokeStyle = col;
  ctx.fillStyle = makeShadedFill(ctx, cols, rows, '#ffffff', col);
  ctx.lineCap = 'round';

  const t = skill.vfxType;
  if (t === 'iaidoDash' || t === 'aegisCharge' || t === 'sovereignLance') {
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(2, rows * 0.72);
    ctx.lineTo(cols - 3, rows * 0.28);
    ctx.moveTo(4, rows * 0.36);
    ctx.lineTo(cols - 5, rows * 0.56);
    ctx.stroke();
  } else if (t === 'blossomCyclone' || t === 'whirlwindSteel' || t === 'eclipseSlash') {
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cols / 2, rows / 2, rows * 0.38, 0.2, Math.PI * 1.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cols / 2, rows / 2, rows * 0.20, 1.2, Math.PI * 2.6);
    ctx.stroke();
  } else if (t === 'thunderBolt' || t === 'judgementPillar') {
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(cols * 0.58, 1);
    ctx.lineTo(cols * 0.40, rows * 0.48);
    ctx.lineTo(cols * 0.56, rows * 0.52);
    ctx.lineTo(cols * 0.42, rows - 1);
    ctx.stroke();
  } else if (t === 'dragonWave') {
    ctx.beginPath();
    for (let x = 2; x < cols - 2; x += 4) {
      ctx.moveTo(x, rows - 2);
      ctx.lineTo(x + 2, 2);
      ctx.lineTo(x + 4, rows - 2);
    }
    ctx.fill();
  } else if (t === 'consecrateRing' || t === 'waterParry' || t === 'oathAura') {
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cols / 2, rows / 2, rows * 0.40, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cols / 2, 2);
    ctx.lineTo(cols / 2, rows - 2);
    ctx.moveTo(cols * 0.26, rows / 2);
    ctx.lineTo(cols * 0.74, rows / 2);
    ctx.stroke();
  } else {
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cols * 0.45, rows * 0.5, rows * 0.40, -1.2, 1.2);
    ctx.stroke();
  }

  const url = rasterizeToMicroAscii(src, widthPx, heightPx, cols, rows);
  cache.set(key, url);
  return url;
}
