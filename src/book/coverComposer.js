import * as THREE from 'three';

const COVER_W = 1024;
const COVER_H = 1448;
const COVER_ART_URL = `${import.meta.env.BASE_URL}pages/coverFront-art.jpg`;

// Original Persona 5-inspired editorial palette (strict crimson, ink black, warm newsprint ivory)
const PAL = {
  ink: '#09070D',
  crimson: '#E0112B',
  crimsonDeep: '#A80A1F',
  ivory: '#F6EFE0',
};

function loadHtmlImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = url;
  });
}

function drawPolygon(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

function drawFallbackBreachArt(ctx, w, h) {
  ctx.fillStyle = PAL.ink;
  ctx.fillRect(0, 0, w, h);

  // Diagonal crimson mid-band
  ctx.fillStyle = PAL.crimson;
  drawPolygon(ctx, [[0, h * 0.24], [w, h * 0.08], [w, h * 0.72], [0, h * 0.86]]);
  ctx.fill();

  // Sharp starburst rays radiating from portal center
  const cx = w * 0.51, cy = h * 0.52;
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 18; i++) {
    const a0 = (i / 18) * Math.PI * 2;
    const a1 = a0 + (i % 2 === 0 ? 0.14 : 0.07);
    ctx.fillStyle = i % 3 === 0 ? PAL.ivory : PAL.ink;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a0) * 900, Math.sin(a0) * 900);
    ctx.lineTo(Math.cos(a1) * 900, Math.sin(a1) * 900);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = PAL.crimson;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const r = i % 2 === 0 ? 220 : 185;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PAL.ivory;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const r = 112;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawEditorialGrain(ctx, w, h) {
  let seed = 2027;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 5200; i++) {
    const x = rand() * w;
    const y = rand() * h;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(246, 239, 224, 0.032)' : 'rgba(9, 7, 13, 0.055)';
    ctx.fillRect(x, y, 2, 2);
  }
}

function paintCoverCanvas(ctx, img, entry) {
  const w = COVER_W;
  const h = COVER_H;

  // 1) Base artwork — cover-crop cleanly onto 1024x1448 preserving 0.7071 aspect (zero stretching!)
  ctx.fillStyle = PAL.ink;
  ctx.fillRect(0, 0, w, h);
  if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
    const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const drawW = img.naturalWidth * scale;
    const drawH = img.naturalHeight * scale;
    const drawX = (w - drawW) / 2;
    // Slight upward bias keeps both upper diagonal quiet slab & lower wedge spacious around the portal
    const drawY = -Math.min(Math.max(0, drawH - h), Math.round((drawH - h) * 0.40));
    ctx.drawImage(img, drawX, drawY, drawW, drawH);
  } else {
    drawFallbackBreachArt(ctx, w, h);
  }

  // Slight dark vignette strictly along outer edges so bright typography & black ink frame lock together
  const edgeVig = ctx.createRadialGradient(w * 0.5, h * 0.51, w * 0.30, w * 0.5, h * 0.51, w * 0.88);
  edgeVig.addColorStop(0.0, 'rgba(9, 7, 13, 0)');
  edgeVig.addColorStop(1.0, 'rgba(9, 7, 13, 0.34)');
  ctx.fillStyle = edgeVig;
  ctx.fillRect(0, 0, w, h);

  // 2) Subtle institutional eyebrow tab (top-left quiet black negative space)
  ctx.save();
  ctx.translate(216, 86);
  ctx.rotate(-0.175); // -10 deg aligned with cover diagonal
  // Offset crimson block
  ctx.fillStyle = PAL.crimson;
  drawPolygon(ctx, [[-144, -22], [150, -28], [140, 26], [-152, 24]]);
  ctx.fill();
  // Ivory tag plate
  ctx.fillStyle = PAL.ivory;
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 5;
  drawPolygon(ctx, [[-150, -28], [144, -34], [134, 20], [-158, 18]]);
  ctx.fill();
  ctx.stroke();

  ctx.font = '700 26px "Space Grotesk", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PAL.ink;
  ctx.fillText('IIIT GUWAHATI', -7, -6);
  ctx.restore();

  // 3) Upper-zone heroic editorial masthead: "YUVAAN '27"
  // Locked along -10 deg diagonal above the central ivory portal breach
  ctx.save();
  ctx.translate(506, 250);
  ctx.rotate(-0.175);

  // Dynamic jagged black slash backing behind wordmark for instant read even at tiny thumbnail size
  ctx.fillStyle = PAL.crimson;
  drawPolygon(ctx, [[-416, -98], [418, -108], [434, 88], [-404, 102]]);
  ctx.fill();
  ctx.fillStyle = PAL.ink;
  ctx.strokeStyle = PAL.ivory;
  ctx.lineWidth = 5;
  drawPolygon(ctx, [[-426, -106], [404, -118], [420, 76], [-414, 92]]);
  ctx.fill();
  ctx.stroke();

  // Crisp crimson editorial accent speed-bar slicing under the wordmark baseline
  ctx.fillStyle = PAL.crimson;
  drawPolygon(ctx, [[-396, 56], [235, 48], [218, 72], [-402, 78]]);
  ctx.fill();

  // Wordmark: "YUVAAN" in monumental warm ivory Bangers with bold ink stroke & hard drop shadow
  const mainTitle = 'YUVAAN';
  ctx.font = '400 218px "Bangers", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  ctx.save();
  ctx.translate(-112, -10);
  // Hard graphic shadow
  ctx.fillStyle = PAL.crimsonDeep;
  ctx.fillText(mainTitle, 11, 11);
  // Thick pitch-black ink contour
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 22;
  ctx.strokeText(mainTitle, 0, 0);
  // Crisp warm newsprint ivory face
  ctx.fillStyle = PAL.ivory;
  ctx.fillText(mainTitle, 0, 0);
  ctx.restore();

  // Counter-angled crimson cutout stamp: "'27"
  ctx.save();
  ctx.translate(290, -14);
  ctx.rotate(0.24); // +13.7 deg counter-tilt for dynamic editorial tension
  ctx.fillStyle = PAL.ink;
  drawPolygon(ctx, [[-116, -98], [134, -106], [122, 108], [-126, 98]]);
  ctx.fill();
  ctx.fillStyle = PAL.crimson;
  ctx.strokeStyle = PAL.ivory;
  ctx.lineWidth = 7;
  drawPolygon(ctx, [[-126, -108], [124, -116], [112, 98], [-136, 88]]);
  ctx.fill();
  ctx.stroke();

  ctx.font = '400 174px "Bangers", Impact, sans-serif';
  ctx.fillStyle = PAL.ink;
  ctx.fillText("'27", 5, 4);
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 14;
  ctx.strokeText("'27", -4, -4);
  ctx.fillStyle = PAL.ivory;
  ctx.fillText("'27", -4, -4);
  ctx.restore();

  ctx.restore();

  // 4) Lower diagonal quiet wedge: "THE MULTIVERSE AWAKENS" cutout ribbon
  const subtitle = (entry && entry.subtitle) ? entry.subtitle : 'THE MULTIVERSE AWAKENS';
  ctx.save();
  ctx.translate(546, 1286);
  ctx.rotate(-0.183); // -10.5 deg parallel to the cover's lower crimson pinstripe

  // Crimson hard offset backing bar
  ctx.fillStyle = PAL.crimson;
  drawPolygon(ctx, [[-380, -40], [392, -48], [374, 48], [-396, 54]]);
  ctx.fill();

  // Warm ivory ribbon plate with thick ink border
  ctx.fillStyle = PAL.ivory;
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 7;
  drawPolygon(ctx, [[-390, -50], [382, -58], [364, 38], [-406, 44]]);
  ctx.fill();
  ctx.stroke();

  // Flanking crimson graphic diamond marks
  for (const dx of [-342, 326]) {
    ctx.fillStyle = PAL.crimson;
    drawPolygon(ctx, [[dx, -17], [dx + 12, -5], [dx, 7], [dx - 12, -5]]);
    ctx.fill();
  }

  ctx.font = '900 44px "Space Grotesk", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PAL.ink;
  ctx.fillText(subtitle, -8, -5);
  ctx.restore();

  // 5) Tactile screenprint grain + crisp pitch-black outer print frame & corner ticks
  drawEditorialGrain(ctx, w, h);

  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, w - 14, h - 14);

  // Subtle inner ivory corner crop marks (editorial comic jacket detail)
  ctx.strokeStyle = 'rgba(246, 239, 224, 0.50)';
  ctx.lineWidth = 2.5;
  const cm = 24, cl = 26;
  ctx.beginPath();
  ctx.moveTo(cm, cm + cl); ctx.lineTo(cm, cm); ctx.lineTo(cm + cl, cm);
  ctx.moveTo(w - cm - cl, cm); ctx.lineTo(w - cm, cm); ctx.lineTo(w - cm, cm + cl);
  ctx.moveTo(cm, h - cm - cl); ctx.lineTo(cm, h - cm); ctx.lineTo(cm + cl, h - cm);
  ctx.moveTo(w - cm - cl, h - cm); ctx.lineTo(w - cm, h - cm); ctx.lineTo(w - cm, h - cm - cl);
  ctx.stroke();
}

/**
 * Generates an editorial crimson/black/ivory Canvas2D spine-binding texture
 * matching the Yuvaan '27 collector cover.
 * @returns {THREE.CanvasTexture}
 */
export function createSpineBindingTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 1024;
  const ctx = c.getContext('2d');

  ctx.fillStyle = PAL.ink;
  ctx.fillRect(0, 0, 128, 1024);

  // Crisp crimson accent stripe wrapping top & center of spine
  ctx.fillStyle = PAL.crimson;
  drawPolygon(ctx, [[0, 120], [128, 92], [128, 220], [0, 248]]);
  ctx.fill();
  drawPolygon(ctx, [[0, 760], [128, 736], [128, 796], [0, 820]]);
  ctx.fill();

  // Thin warm-ivory editorial bars
  ctx.fillStyle = PAL.ivory;
  ctx.fillRect(14, 290, 100, 12);
  ctx.fillRect(14, 688, 100, 12);

  // Subtle vertical paper fold highlights along spine crease
  const foldGrad = ctx.createLinearGradient(0, 0, 128, 0);
  foldGrad.addColorStop(0.0, 'rgba(255,255,255,0.06)');
  foldGrad.addColorStop(0.18, 'rgba(255,255,255,0.0)');
  foldGrad.addColorStop(0.82, 'rgba(0,0,0,0.0)');
  foldGrad.addColorStop(1.0, 'rgba(0,0,0,0.32)');
  ctx.fillStyle = foldGrad;
  ctx.fillRect(0, 0, 128, 1024);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a striated warm-ivory/newsprint page-block edge texture
 * so fore-edge, head, and tail clearly show layered comic paper sheets.
 * @param {boolean} horizontal Lines run horizontally (for +X fore-edge) vs vertically (for +/-Y head/tail)
 * @returns {THREE.CanvasTexture}
 */
export function createPageBlockEdgeTexture(horizontal = false) {
  const c = document.createElement('canvas');
  c.width = horizontal ? 64 : 256;
  c.height = horizontal ? 256 : 64;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#efe5cf';
  ctx.fillRect(0, 0, c.width, c.height);

  // Layered warm newsprint sheet striations
  const len = horizontal ? c.width : c.height;
  for (let i = 0; i < len; i += 2) {
    const tone = (i % 6 === 0) ? '#c8baa0' : (i % 4 === 0) ? '#dcd0b8' : '#f5eddc';
    ctx.fillStyle = tone;
    if (horizontal) ctx.fillRect(i, 0, 1, c.height);
    else ctx.fillRect(0, i, c.width, 1);
  }

  // Subtle shadow darkening near the inner cover edges
  const grad = horizontal
    ? ctx.createLinearGradient(0, 0, c.width, 0)
    : ctx.createLinearGradient(0, 0, 0, c.height);
  grad.addColorStop(0.0, 'rgba(20, 14, 18, 0.28)');
  grad.addColorStop(0.18, 'rgba(20, 14, 18, 0.0)');
  grad.addColorStop(0.82, 'rgba(20, 14, 18, 0.0)');
  grad.addColorStop(1.0, 'rgba(20, 14, 18, 0.28)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, c.width, c.height);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Composes the original Yuvaan '27 collector front cover by cover-cropping
 * /pages/coverFront-art.jpg and stamping razor-sharp editorial typography.
 * Automatically repaints once Google Fonts finish loading if fonts raced past startup.
 *
 * @param {Object} entry Manifest entry for coverFront
 * @returns {Promise<{ texture: THREE.CanvasTexture, usedFallback: boolean }>}
 */
export async function composeCoverFrontTexture(entry) {
  const canvas = document.createElement('canvas');
  canvas.width = COVER_W;
  canvas.height = COVER_H;
  const ctx = canvas.getContext('2d');

  let img = null;
  let usedFallback = false;
  try {
    img = await loadHtmlImage(COVER_ART_URL);
  } catch {
    usedFallback = true;
  }

  paintCoverCanvas(ctx, img, entry);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  // Background font-upgrade repaint if Bangers / Space Grotesk finished after the initial race ceiling
  let alive = true;
  texture.addEventListener('dispose', () => { alive = false; });

  if (document.fonts && document.fonts.ready) {
    const bangersReady = document.fonts.check('400 120px "Bangers"');
    const groteskReady = document.fonts.check('900 44px "Space Grotesk"');
    if (!bangersReady || !groteskReady) {
      document.fonts.ready.then(() => {
        if (!alive) return;
        paintCoverCanvas(ctx, img, entry);
        texture.needsUpdate = true;
      }).catch(() => {});
    }
  }

  return { texture, usedFallback };
}
