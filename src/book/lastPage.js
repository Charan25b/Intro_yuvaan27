/**
 * src/book/lastPage.js
 * Procedural in-world CTA page texture for the inside of the back cover.
 */
import * as THREE from 'three';

/**
 * Normalized rectangle defining the button slot on the CTA page.
 * Shared between the canvas art and the 3D-to-DOM projection.
 * Coordinates are top-down canvas space [0..1].
 */
export const CTA_SLOT_RECT = { x0: 0.10, y0: 0.71, x1: 0.90, y1: 0.86 };

/**
 * Creates the procedural last-page CTA texture.
 * @param {{ isMobile: boolean, renderer: THREE.WebGLRenderer }} opts
 * @returns {{ texture: THREE.CanvasTexture, dispose: () => void }}
 */
export function createLastPageTexture({ isMobile, renderer }) {
  const W = isMobile ? 1024 : 1280;
  const H = isMobile ? 1536 : 1920;
  let disposed = false;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;

  function draw() {
    const ctx = canvas.getContext('2d');

    // ── Background ──
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, '#1E0A3C');
    bgGrad.addColorStop(0.5, '#2D1B69');
    bgGrad.addColorStop(1, '#1E0A3C');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // ── Ben-Day halftone backdrop ──
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    const dotSpacing = 18;
    for (let y = 10; y < H - 10; y += dotSpacing) {
      for (let x = 10; x < W - 10; x += dotSpacing) {
        const dist = Math.hypot(x - W / 2, y - H * 0.38) / (W * 0.8);
        const r = Math.max(1, 4 * (1 - dist));
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // ── Sunburst rays behind headline ──
    ctx.save();
    ctx.translate(W / 2, H * 0.32);
    const rayCount = 24;
    ctx.fillStyle = 'rgba(255,212,0,0.07)';
    for (let i = 0; i < rayCount; i++) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      const a1 = (i * 2 * Math.PI) / rayCount;
      const a2 = ((i + 0.5) * 2 * Math.PI) / rayCount;
      ctx.arc(0, 0, W * 1.2, a1, a2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // ── Thick outer comic border ──
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, W - 14, H - 14);

    // inner accent border
    ctx.strokeStyle = 'rgba(255,212,0,0.3)';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 20, W - 40, H - 40);

    // ── Top caption box: "IIIT GUWAHATI PRESENTS" ──
    const capX = W * 0.08;
    const capY = H * 0.05;
    const capW = W * 0.84;
    const capH = H * 0.045;

    // shadow
    ctx.fillStyle = '#000000';
    ctx.fillRect(capX + 4, capY + 4, capW, capH);
    // box
    ctx.fillStyle = '#FFD400';
    ctx.fillRect(capX, capY, capW, capH);
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 4;
    ctx.strokeRect(capX, capY, capW, capH);

    const capFontSize = Math.round(capH * 0.52);
    ctx.font = `900 ${capFontSize}px "Space Grotesk", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#000000';
    ctx.fillText('IIIT GUWAHATI PRESENTS', W / 2, capY + capH / 2);

    // ── Bold red headline: "THE PORTAL IS OPEN!" ──
    const headFontSize = Math.max(Math.round(W * 0.11), 84);
    ctx.save();
    ctx.translate(W / 2, H * 0.255);
    ctx.rotate(-0.03);

    ctx.font = `400 ${headFontSize}px "Bangers", Impact, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const shadowOffset = Math.round(headFontSize * 0.065);

    // Deep hard drop shadow
    ctx.fillStyle = '#000000';
    ctx.fillText('THE PORTAL', shadowOffset, -headFontSize * 0.53 + shadowOffset);
    ctx.fillText('IS OPEN!', shadowOffset, headFontSize * 0.53 + shadowOffset);

    // High-contrast bright yellow outer comic stroke
    ctx.strokeStyle = '#FFE600';
    ctx.lineWidth = headFontSize * 0.18;
    ctx.lineJoin = 'miter';
    ctx.miterLimit = 2;
    ctx.strokeText('THE PORTAL', 0, -headFontSize * 0.53);
    ctx.strokeText('IS OPEN!', 0, headFontSize * 0.53);

    // Crisp black comic outline
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = headFontSize * 0.10;
    ctx.lineJoin = 'miter';
    ctx.miterLimit = 2;
    ctx.strokeText('THE PORTAL', 0, -headFontSize * 0.53);
    ctx.strokeText('IS OPEN!', 0, headFontSize * 0.53);

    // Punchy vibrant comic red fill
    ctx.fillStyle = '#FF1E38';
    ctx.fillText('THE PORTAL', 0, -headFontSize * 0.53);
    ctx.fillText('IS OPEN!', 0, headFontSize * 0.53);

    ctx.restore();

    // ── Narrative body panel ──
    const panelX = W * 0.08;
    const panelY = H * 0.44;
    const panelW = W * 0.84;
    const panelH = H * 0.20;

    // panel shadow
    ctx.fillStyle = '#000000';
    ctx.fillRect(panelX + 5, panelY + 5, panelW, panelH);
    // panel bg
    ctx.fillStyle = '#F8F5FF';
    ctx.fillRect(panelX, panelY, panelW, panelH);
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 5;
    ctx.strokeRect(panelX, panelY, panelW, panelH);

    // body text with generous horizontal padding
    const paddingX = Math.round(panelW * 0.11);
    const maxLineW = panelW - paddingX * 2;
    const bodyFontSize = Math.max(Math.round(W * 0.031), 26);
    ctx.font = `500 ${bodyFontSize}px "Space Grotesk", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#1a1a1a';

    const bodyText = 'The multiverse has aligned. Step past the panels into three days of pure cultural and technical chaos.';
    // word-wrap inside comfortable bounds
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

    const lineHeight = bodyFontSize * 1.55;
    const textStartY = panelY + (panelH - lines.length * lineHeight) / 2;
    for (let l = 0; l < lines.length; l++) {
      ctx.fillText(lines[l], W / 2, textStartY + l * lineHeight);
    }

    // ── CTA button slot panel ──
    const slotX = CTA_SLOT_RECT.x0 * W;
    const slotY = CTA_SLOT_RECT.y0 * H;
    const slotW = (CTA_SLOT_RECT.x1 - CTA_SLOT_RECT.x0) * W;
    const slotH = (CTA_SLOT_RECT.y1 - CTA_SLOT_RECT.y0) * H;

    // subtle glow backing
    const glowGrad = ctx.createRadialGradient(
      slotX + slotW / 2, slotY + slotH / 2, slotH * 0.3,
      slotX + slotW / 2, slotY + slotH / 2, slotW * 0.7,
    );
    glowGrad.addColorStop(0, 'rgba(255,212,0,0.18)');
    glowGrad.addColorStop(1, 'rgba(255,212,0,0)');
    ctx.fillStyle = glowGrad;
    ctx.fillRect(slotX - 20, slotY - 20, slotW + 40, slotH + 40);

    // dashed comic action border
    ctx.setLineDash([12, 6]);
    ctx.strokeStyle = '#FFD400';
    ctx.lineWidth = 3;
    ctx.strokeRect(slotX, slotY, slotW, slotH);
    ctx.setLineDash([]);

    // inner accent
    ctx.strokeStyle = 'rgba(255,0,127,0.25)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(slotX + 4, slotY + 4, slotW - 8, slotH - 8);

    // ── Bottom-right caption: "TO BE CONTINUED..." ──
    const contFontSize = Math.round(W * 0.028);
    const contX = W * 0.92;
    const contY = H * 0.94;
    ctx.font = `400 ${contFontSize}px "Bangers", Impact, sans-serif`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#000000';
    ctx.fillText('TO BE CONTINUED...', contX + 2, contY + 2);
    ctx.fillStyle = '#FFD400';
    ctx.fillText('TO BE CONTINUED...', contX, contY);
  }

  // Draw immediately (fallback fonts)
  draw();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  texture.anisotropy = maxAniso;

  // Async font guard — redraw with loaded fonts
  if (document.fonts) {
    Promise.all([
      document.fonts.load('400 72px "Bangers"').catch(() => {}),
      document.fonts.load('500 32px "Space Grotesk"').catch(() => {}),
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
