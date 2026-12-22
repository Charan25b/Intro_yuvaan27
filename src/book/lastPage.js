/**
 * src/book/lastPage.js
 * M3 Stage 5 — Editorial Crimson/Black/Ivory Final Portal Page
 * Visually echoes the fractured octagonal portal breach on coverFront-art.jpg,
 * preparing the book's geometry for the M4 portal-to-website transition.
 */
import * as THREE from 'three';

/**
 * Normalized rectangle defining the button slot on the CTA page.
 * Shared between the canvas art and the 3D-to-DOM projection.
 * Coordinates are top-down canvas space [0..1].
 */
export const CTA_SLOT_RECT = { x0: 0.10, y0: 0.71, x1: 0.90, y1: 0.86 };

const PAL = {
  ink: '#09070D',
  crimson: '#E0112B',
  crimsonDeep: '#9E081C',
  ivory: '#F6EFE0',
  cyanEcho: '#00E5FF',
};

function drawPolygon(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

function drawOctagon(ctx, cx, cy, r, rot = 0) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = rot + (i / 8) * Math.PI * 2;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

/**
 * Creates the procedural last-page portal preparation texture.
 * @param {{ isMobile: boolean, renderer: THREE.WebGLRenderer }} opts
 * @returns {{ texture: THREE.CanvasTexture, dispose: () => void }}
 */
export function createLastPageTexture({ renderer }) {
  // Exact 1024x1448 (0.7072 ISO ratio) matching physical page geometry — eliminates prior 6.08% stretch
  const W = 1024;
  const H = 1448;
  let disposed = false;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;

  function draw() {
    const ctx = canvas.getContext('2d');

    // ── Ink-black collector page base ──
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(0, 0, W, H);

    // Subtle deep crimson diagonal background slash tying visually to coverFront
    ctx.fillStyle = '#1d070e';
    drawPolygon(ctx, [[0, H * 0.14], [W, H * 0.04], [W, H * 0.62], [0, H * 0.72]]);
    ctx.fill();

    // Fine Ben-Day halftone backdrop around the rift perimeter
    const portalCX = W * 0.5;
    const portalCY = H * 0.27;
    const dotStep = Math.round(W * 0.019);
    for (let y = dotStep; y < H - dotStep; y += dotStep) {
      for (let x = dotStep; x < W - dotStep; x += dotStep) {
        const d = Math.hypot(x - portalCX, y - portalCY) / (W * 0.78);
        if (d > 0.24 && d < 1.15) {
          const r = Math.max(1.0, (W * 0.0046) * (1.15 - d));
          ctx.fillStyle = (d < 0.62) ? 'rgba(224, 17, 43, 0.26)' : 'rgba(246, 239, 224, 0.06)';
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // ── Upper Fractured Octagonal Portal Breach (echoes coverFront-art.jpg!) ──
    ctx.save();
    ctx.beginPath();
    ctx.rect(W * 0.06, H * 0.095, W * 0.88, H * 0.34);
    ctx.clip();

    // Dynamic starburst speed lines radiating from portal core
    ctx.save();
    ctx.translate(portalCX, portalCY);
    for (let i = 0; i < 20; i++) {
      const a0 = (i / 20) * Math.PI * 2;
      const a1 = a0 + (i % 2 === 0 ? 0.14 : 0.06);
      ctx.fillStyle = (i % 4 === 0) ? 'rgba(246, 239, 224, 0.16)' : (i % 2 === 0) ? 'rgba(224, 17, 43, 0.42)' : 'rgba(0, 229, 255, 0.10)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a0) * W * 0.75, Math.sin(a0) * W * 0.75);
      ctx.lineTo(Math.cos(a1) * W * 0.75, Math.sin(a1) * W * 0.75);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Concentric fractured octagonal rings
    drawOctagon(ctx, portalCX, portalCY, W * 0.32, 0.20);
    ctx.fillStyle = PAL.crimson;
    ctx.fill();
    ctx.lineWidth = Math.round(W * 0.009);
    ctx.strokeStyle = PAL.ink;
    ctx.stroke();

    drawOctagon(ctx, portalCX, portalCY, W * 0.235, 0.38);
    ctx.fillStyle = PAL.ink;
    ctx.fill();
    ctx.lineWidth = Math.round(W * 0.006);
    ctx.strokeStyle = PAL.ivory;
    ctx.stroke();

    drawOctagon(ctx, portalCX, portalCY, W * 0.165, 0.18);
    ctx.fillStyle = PAL.crimsonDeep;
    ctx.fill();
    ctx.lineWidth = Math.round(W * 0.005);
    ctx.strokeStyle = PAL.cyanEcho;
    ctx.stroke();

    drawOctagon(ctx, portalCX, portalCY, W * 0.105, 0.44);
    ctx.fillStyle = PAL.ivory;
    ctx.fill();

    // Subtle graphic panel border framing the portal aperture
    ctx.restore();
    ctx.strokeStyle = PAL.crimson;
    ctx.lineWidth = Math.round(W * 0.006);
    ctx.strokeRect(W * 0.06, H * 0.095, W * 0.88, H * 0.34);

    // ── Top angled institutional eyebrow tab: "IIIT GUWAHATI" ──
    const capX = W * 0.08;
    const capY = H * 0.042;
    const capW = W * 0.50;
    const capH = H * 0.042;
    ctx.save();
    ctx.translate(capX + capW / 2, capY + capH / 2);
    ctx.rotate(-0.025);
    ctx.fillStyle = PAL.crimson;
    ctx.fillRect(-capW / 2 + 5, -capH / 2 + 5, capW, capH);
    ctx.fillStyle = PAL.ivory;
    ctx.fillRect(-capW / 2, -capH / 2, capW, capH);
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = Math.round(W * 0.004);
    ctx.strokeRect(-capW / 2, -capH / 2, capW, capH);

    ctx.font = `700 ${Math.round(capH * 0.52)}px "Space Grotesk", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PAL.ink;
    ctx.fillText('IIIT GUWAHATI', 0, 1);
    ctx.restore();

    // ── Bold Editorial Headline: "BREACH THE RIFT" ──
    const headFontSize = Math.max(Math.round(W * 0.115), 88);
    ctx.save();
    ctx.translate(W / 2, H * 0.27);
    ctx.rotate(-0.04);

    // Angled pitch-black backing plate behind headline for guaranteed contrast over the rift
    ctx.fillStyle = PAL.crimson;
    drawPolygon(ctx, [[-W * 0.40, -headFontSize * 1.06], [W * 0.41, -headFontSize * 1.12], [W * 0.39, headFontSize * 1.06], [-W * 0.42, headFontSize * 1.12]]);
    ctx.fill();
    ctx.fillStyle = PAL.ink;
    drawPolygon(ctx, [[-W * 0.41, -headFontSize * 1.12], [W * 0.40, -headFontSize * 1.18], [W * 0.38, headFontSize * 1.00], [-W * 0.43, headFontSize * 1.06]]);
    ctx.fill();
    ctx.strokeStyle = PAL.ivory;
    ctx.lineWidth = Math.round(W * 0.004);
    ctx.stroke();

    ctx.font = `400 ${headFontSize}px "Bangers", Impact, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const off = Math.round(headFontSize * 0.06);
    ctx.fillStyle = PAL.crimsonDeep;
    ctx.fillText('BREACH', off, -headFontSize * 0.50 + off);
    ctx.fillText('THE RIFT', off, headFontSize * 0.50 + off);

    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = headFontSize * 0.14;
    ctx.lineJoin = 'round';
    ctx.strokeText('BREACH', 0, -headFontSize * 0.50);
    ctx.strokeText('THE RIFT', 0, headFontSize * 0.50);

    ctx.fillStyle = PAL.ivory;
    ctx.fillText('BREACH', 0, -headFontSize * 0.50);
    ctx.fillStyle = PAL.crimson;
    ctx.fillText('THE RIFT', 0, headFontSize * 0.50);
    ctx.restore();

    // ── Narrative body panel ──
    const panelX = W * 0.08;
    const panelY = H * 0.47;
    const panelW = W * 0.84;
    const panelH = H * 0.18;

    ctx.fillStyle = PAL.crimson;
    ctx.fillRect(panelX + 7, panelY + 7, panelW, panelH);
    ctx.fillStyle = PAL.ivory;
    ctx.fillRect(panelX, panelY, panelW, panelH);
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = Math.round(W * 0.006);
    ctx.strokeRect(panelX, panelY, panelW, panelH);

    // Subtle crimson corner accent stripe inside narrative card
    ctx.fillStyle = PAL.crimson;
    drawPolygon(ctx, [[panelX, panelY], [panelX + panelW * 0.12, panelY], [panelX, panelY + panelH * 0.24]]);
    ctx.fill();

    const paddingX = Math.round(panelW * 0.10);
    const maxLineW = panelW - paddingX * 2;
    const bodyFontSize = Math.max(Math.round(W * 0.032), 26);
    ctx.font = `700 ${bodyFontSize}px "Space Grotesk", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = PAL.ink;

    const bodyText = 'The multiverse has aligned. Step past the panels into three days of pure cultural and technical chaos.';
    const words = bodyText.split(' ');
    const lines = [];
    let curLine = '';
    for (const word of words) {
      const test = curLine ? curLine + ' ' + word : word;
      if (ctx.measureText(test).width > maxLineW) {
        lines.push(curLine);
        curLine = word;
      } else {
        curLine = test;
      }
    }
    if (curLine) lines.push(curLine);

    const lineHeight = bodyFontSize * 1.48;
    const textStartY = panelY + (panelH - lines.length * lineHeight) / 2;
    for (let l = 0; l < lines.length; l++) {
      ctx.fillText(lines[l], W / 2, textStartY + l * lineHeight);
    }

    // ── CTA button slot panel (exact CTA_SLOT_RECT!) ──
    const slotX = CTA_SLOT_RECT.x0 * W;
    const slotY = CTA_SLOT_RECT.y0 * H;
    const slotW = (CTA_SLOT_RECT.x1 - CTA_SLOT_RECT.x0) * W;
    const slotH = (CTA_SLOT_RECT.y1 - CTA_SLOT_RECT.y0) * H;

    const glowGrad = ctx.createRadialGradient(
      slotX + slotW / 2, slotY + slotH / 2, slotH * 0.2,
      slotX + slotW / 2, slotY + slotH / 2, slotW * 0.65,
    );
    glowGrad.addColorStop(0, 'rgba(224, 17, 43, 0.34)');
    glowGrad.addColorStop(1, 'rgba(224, 17, 43, 0)');
    ctx.fillStyle = glowGrad;
    ctx.fillRect(slotX - 24, slotY - 24, slotW + 48, slotH + 48);

    ctx.setLineDash([12, 7]);
    ctx.strokeStyle = PAL.crimson;
    ctx.lineWidth = Math.round(W * 0.004);
    ctx.strokeRect(slotX, slotY, slotW, slotH);
    ctx.setLineDash([]);

    ctx.strokeStyle = 'rgba(246, 239, 224, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(slotX + 6, slotY + 6, slotW - 12, slotH - 12);

    // ── Bottom-right caption: "TO BE CONTINUED..." ──
    const contFontSize = Math.round(W * 0.030);
    const contX = W * 0.92;
    const contY = H * 0.93;
    ctx.font = `400 ${contFontSize}px "Bangers", Impact, sans-serif`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PAL.crimson;
    ctx.fillText('TO BE CONTINUED...', contX + 3, contY + 3);
    ctx.fillStyle = PAL.ivory;
    ctx.fillText('TO BE CONTINUED...', contX, contY);

    // ── Outer collector ink border + ivory crop marks ──
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = Math.round(W * 0.012);
    ctx.strokeRect(6, 6, W - 12, H - 12);

    ctx.strokeStyle = 'rgba(246, 239, 224, 0.45)';
    ctx.lineWidth = 2.5;
    const cm = 24, cl = 28;
    ctx.beginPath();
    ctx.moveTo(cm, cm + cl); ctx.lineTo(cm, cm); ctx.lineTo(cm + cl, cm);
    ctx.moveTo(W - cm - cl, cm); ctx.lineTo(W - cm, cm); ctx.lineTo(W - cm, cm + cl);
    ctx.moveTo(cm, H - cm - cl); ctx.lineTo(cm, H - cm); ctx.lineTo(cm + cl, H - cm);
    ctx.moveTo(W - cm - cl, H - cm); ctx.lineTo(W - cm, H - cm); ctx.lineTo(W - cm, H - cm - cl);
    ctx.stroke();
  }

  draw();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  texture.anisotropy = maxAniso;

  if (document.fonts) {
    Promise.all([
      document.fonts.load('400 72px "Bangers"').catch(() => {}),
      document.fonts.load('700 32px "Space Grotesk"').catch(() => {}),
    ]).then(() => {
      if (disposed) return;
      draw();
      texture.needsUpdate = true;
    });
  }

  return {
    texture,
    dispose() {
      disposed = true;
      texture.dispose();
    },
  };
}
