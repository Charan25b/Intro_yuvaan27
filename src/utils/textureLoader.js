import * as THREE from 'three';

/**
 * Comic page palette presets for procedural fallback textures
 */
const PAGE_THEMES = {
  coverFront: {
    bgTop: '#E61E2B',
    bgBottom: '#FFC700',
    accent: '#FFE600',
    panelBg: '#FFFFFF',
    tag: 'SPECIAL EDITION #27',
  },
  coverInside: {
    bgTop: '#101728',
    bgBottom: '#1E293B',
    accent: '#38BDF8',
    panelBg: '#F8FAFC',
    tag: 'EDITORIAL // IIIT GUWAHATI',
  },
  page1: {
    bgTop: '#6B21A8',
    bgBottom: '#C026D3',
    accent: '#FDE047',
    panelBg: '#FAF5FF',
    tag: 'CHAPTER 01 // GENESIS',
  },
  page2: {
    bgTop: '#EA580C',
    bgBottom: '#FACC15',
    accent: '#FFFFFF',
    panelBg: '#FFFBEB',
    tag: 'CHAPTER 02 // SPECTACLE',
  },
  page3: {
    bgTop: '#0284C7',
    bgBottom: '#06B6D4',
    accent: '#FACC15',
    panelBg: '#F0FDF4',
    tag: 'CHAPTER 03 // INNOVATION',
  },
  page4: {
    bgTop: '#15803D',
    bgBottom: '#84CC16',
    accent: '#FEF08A',
    panelBg: '#ECFDF5',
    tag: 'CHAPTER 04 // THE CALL',
  },
  page5: {
    bgTop: '#4C1D95',
    bgBottom: '#9333EA',
    accent: '#38BDF8',
    panelBg: '#F5F3FF',
    tag: 'CHAPTER 05 // THE NEXUS',
  },
  page6: {
    bgTop: '#DC2626',
    bgBottom: '#F97316',
    accent: '#FEF08A',
    panelBg: '#FEF2F2',
    tag: 'CHAPTER 06 // CLIMAX',
  },
  backCover: {
    bgTop: '#0F172A',
    bgBottom: '#334155',
    accent: '#F59E0B',
    panelBg: '#F8FAFC',
    tag: 'IIITG GUWAHATI // FINALE',
  },
};

/**
 * Procedurally generates a high-contrast Comic-Con page canvas texture
 * @param {Object} entry Manifest entry { key, title, subtitle }
 * @returns {THREE.CanvasTexture}
 */
export function generateComicCanvasFallback(entry) {
  const width = 1024;
  const height = 1448;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const theme = PAGE_THEMES[entry.key] || {
    bgTop: '#1E1B4B',
    bgBottom: '#4338CA',
    accent: '#FACC15',
    panelBg: '#FFFFFF',
    tag: 'YUVAAN COMIC ARCHIVE',
  };

  // 1. Base vibrant comic gradient
  const bgGradient = ctx.createLinearGradient(0, 0, width, height);
  bgGradient.addColorStop(0, theme.bgTop);
  bgGradient.addColorStop(1, theme.bgBottom);
  ctx.fillStyle = bgGradient;
  ctx.fillRect(0, 0, width, height);

  // 2. Comic sunburst / ray pattern
  ctx.save();
  ctx.translate(width / 2, height * 0.38);
  const rayCount = 28;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  for (let i = 0; i < rayCount; i++) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    const angle1 = (i * 2 * Math.PI) / rayCount;
    const angle2 = ((i + 0.5) * 2 * Math.PI) / rayCount;
    ctx.arc(0, 0, width * 1.5, angle1, angle2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 3. Radial halftone dot grid
  const dotSpacing = 28;
  const centerX = width / 2;
  const centerY = height / 2;
  const maxRadius = Math.hypot(centerX, centerY);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  for (let y = 16; y < height - 16; y += dotSpacing) {
    for (let x = 16; x < width - 16; x += dotSpacing) {
      const dist = Math.hypot(x - centerX, y - centerY);
      const factor = 1 - dist / maxRadius;
      const dotRadius = Math.max(1.5, 5 * factor);
      ctx.beginPath();
      ctx.arc(x, y, dotRadius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 4. Vintage comic paper distress / grain lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.lineWidth = 1;
  for (let y = 0; y < height; y += 8) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // 5. Comic panels with thick black borders & offset shadow
  function drawPanel(x, y, w, h, fillStyle = '#FFFFFF') {
    // Offset shadow
    ctx.fillStyle = '#000000';
    ctx.fillRect(x + 8, y + 8, w, h);

    // Panel content box
    ctx.fillStyle = fillStyle;
    ctx.fillRect(x, y, w, h);

    // Hard panel border
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 8;
    ctx.strokeRect(x, y, w, h);
  }

  // Top header panel
  drawPanel(48, 48, 928, 140, '#000000');
  // Header comic badge
  ctx.fillStyle = theme.accent;
  ctx.font = 'bold 36px "Bangers", Impact, sans-serif';
  ctx.fillText('YUVAAN 2027 // COMIC EDITION', 72, 108);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 24px "Space Grotesk", sans-serif';
  ctx.fillText(theme.tag, 72, 150);

  // Issue number box in top right
  ctx.fillStyle = '#E61E2B';
  ctx.fillRect(800, 60, 156, 80);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 4;
  ctx.strokeRect(800, 60, 156, 80);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 30px "Bangers", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('VOL. 27', 878, 110);
  ctx.textAlign = 'left';

  // Main hero story panel
  drawPanel(48, 216, 928, 760, theme.panelBg);

  // Subtle interior action speed lines inside hero panel
  ctx.save();
  ctx.beginPath();
  ctx.rect(52, 220, 920, 752);
  ctx.clip();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.08)';
  ctx.lineWidth = 3;
  for (let i = -width; i < width * 2; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 200);
    ctx.lineTo(i + 400, 1000);
    ctx.stroke();
  }

  // Comic caption box (Yellow dialogue box)
  const capX = 80;
  const capY = 250;
  const capW = 540;
  const capH = 70;
  ctx.fillStyle = '#000000';
  ctx.fillRect(capX + 6, capY + 6, capW, capH);
  ctx.fillStyle = '#FFE600';
  ctx.fillRect(capX, capY, capW, capH);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 5;
  ctx.strokeRect(capX, capY, capW, capH);

  ctx.fillStyle = '#000000';
  ctx.font = 'bold 24px "Space Grotesk", sans-serif';
  ctx.fillText('LOCATION: IIIT GUWAHATI MULTIVERSE', capX + 24, capY + 44);

  // Large Explosive Hero Title
  ctx.save();
  ctx.translate(width / 2, 600);
  ctx.rotate(-0.04);

  // Title shadow
  ctx.font = 'bold 100px "Bangers", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#000000';
  ctx.fillText(entry.title || 'YUVAAN', 8, 8);

  // Title outline
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 16;
  ctx.lineJoin = 'miter';
  ctx.miterLimit = 2;
  ctx.strokeText(entry.title || 'YUVAAN', 0, 0);

  // Title fill
  ctx.fillStyle = theme.accent;
  ctx.fillText(entry.title || 'YUVAAN', 0, 0);

  // Subtitle banner
  ctx.font = 'bold 44px "Bangers", Impact, sans-serif';
  const subtitle = entry.subtitle || 'CHAOS UNLEASHED';
  ctx.fillStyle = '#000000';
  ctx.fillText(subtitle, 4, 94);

  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 10;
  ctx.strokeText(subtitle, 0, 90);

  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(subtitle, 0, 90);

  ctx.restore();
  ctx.restore(); // restore clip

  // Lower secondary panels
  const subPanelW = 444;
  const subPanelH = 340;
  const subPanelY = 1004;

  // Bottom left panel
  drawPanel(48, subPanelY, subPanelW, subPanelH, '#FFFBEB');
  ctx.fillStyle = '#000000';
  ctx.font = 'bold 28px "Bangers", Impact, sans-serif';
  ctx.fillText('STATUS: CONFIRMED', 72, subPanelY + 50);
  ctx.font = '18px "Space Grotesk", sans-serif';
  ctx.fillText('SYSTEM CODE: 0xYUVAAN27', 72, subPanelY + 90);
  ctx.fillText('DIMENSIONAL SHIFT DETECTED', 72, subPanelY + 120);

  // Mini sound effect burst "POW!"
  ctx.save();
  ctx.translate(270, subPanelY + 220);
  ctx.rotate(0.12);
  ctx.font = 'bold 64px "Bangers", Impact, sans-serif';
  ctx.fillStyle = '#000000';
  ctx.fillText('POW!', 4, 4);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 10;
  ctx.strokeText('POW!', 0, 0);
  ctx.fillStyle = '#EF4444';
  ctx.fillText('POW!', 0, 0);
  ctx.restore();

  // Bottom right panel
  drawPanel(532, subPanelY, subPanelW, subPanelH, '#F0F9FF');
  ctx.fillStyle = '#000000';
  ctx.font = 'bold 28px "Bangers", Impact, sans-serif';
  ctx.fillText('DIRECTIVE: SCROLL AHEAD', 556, subPanelY + 50);
  ctx.font = '18px "Space Grotesk", sans-serif';
  ctx.fillText('GATEWAY SYNCHRONIZED', 556, subPanelY + 90);
  ctx.fillText('PRESS ONWARD TO ENTER CHAOS', 556, subPanelY + 120);

  // Mini sound effect burst "BOOM!"
  ctx.save();
  ctx.translate(754, subPanelY + 220);
  ctx.rotate(-0.1);
  ctx.font = 'bold 64px "Bangers", Impact, sans-serif';
  ctx.fillStyle = '#000000';
  ctx.fillText('BOOM!', 4, 4);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 10;
  ctx.strokeText('BOOM!', 0, 0);
  ctx.fillStyle = '#F59E0B';
  ctx.fillText('BOOM!', 0, 0);
  ctx.restore();

  // 6. Page key badge at bottom footer
  const badgeText = `// SURFACE: ${entry.key.toUpperCase()} • ISSUE #27 //`;
  ctx.fillStyle = '#000000';
  ctx.fillRect(width / 2 - 240, height - 64, 480, 40);
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 3;
  ctx.strokeRect(width / 2 - 240, height - 64, 480, 40);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 18px "Space Grotesk", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, width / 2, height - 44);
  ctx.textAlign = 'left';

  // 7. Thick 16px Solid Black Outer Panel Border
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 16;
  ctx.strokeRect(8, 8, width - 16, height - 16);

  // Create Three.js CanvasTexture
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Loads comic page textures from manifest with procedural fallback
 * @param {Object} manifest PAGE_MANIFEST object
 * @returns {Promise<Record<string, THREE.Texture>>}
 */
export async function loadComicTextures(manifest) {
  // Ensure custom comic fonts are ready before canvas generation
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Continue even if font loading times out
    }
  }

  const loader = new THREE.TextureLoader();
  const entries = Object.entries(manifest);
  const textures = {};

  const loadPromises = entries.map(async ([key, item]) => {
    const entry = typeof item === 'string' ? { key, url: item } : { key, ...item };

    try {
      // Attempt loading image file from URL
      const texture = await new Promise((resolve, reject) => {
        loader.load(
          entry.url,
          (tex) => {
            tex.colorSpace = THREE.SRGBColorSpace;
            resolve(tex);
          },
          undefined,
          (err) => reject(err)
        );
      });
      textures[key] = texture;
    } catch {
      // Graceful fallback to procedural comic page canvas
      const fallbackTexture = generateComicCanvasFallback(entry);
      textures[key] = fallbackTexture;
    }
  });

  await Promise.all(loadPromises);
  return textures;
}
