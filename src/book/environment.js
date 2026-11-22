/**
 * src/book/environment.js
 * Pop-Art Comic-Con 3D Environment:
 * - Subdued comic drafting mat desk with crisp cyan grid, warm spotlight pool, radial burst lines,
 *   halftone corner vignettes, ink splatters, and subtle grid-only emissive map.
 * - Pop-art Ben-Day halftone sky dome with dual-angle screens (cyan @15°, magenta @75°),
 *   rotating comic sunburst (~26 wedges + thin dark ink radial lines), and horizon matching scene.fog.
 * - Soft overhead volumetric stage beams (gentle sway, flare with turnEnergy & ctaAmount).
 * - Ink-spark confetti particles and triggerBurst helper.
 */
import * as THREE from 'three';

/* ── helpers ── */
function smoothstep(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
function lerp(a, b, t) { return a + (b - a) * t; }

/* ═══════════════════════════════════════════════════════════════════════════
   createEnvironment
   ═══════════════════════════════════════════════════════════════════════════ */
export function createEnvironment({ scene, camera, renderer, config, isMobile }) {
  const theme = config.theme || {};
  const disposables = [];      // { dispose() }
  let _disposed = false;

  /* ───────────────────────── 1. Comic Sky Dome ───────────────────────── */
  let dome = null;
  let burstAngle = 0;

  if (theme.dome !== false) {
    const domeGeo = new THREE.SphereGeometry(65, 32, 24);
    disposables.push(domeGeo);

    const voidColor    = new THREE.Color(theme.void || '#0d0b1a');
    const violetColor  = new THREE.Color(theme.violet || '#3b1a7a');
    const magentaColor = new THREE.Color(theme.magenta || '#ff007f');
    const orangeColor  = new THREE.Color(theme.orange || '#ff4d1a');
    const cyanColor    = new THREE.Color(theme.cyan || '#00e5ff');
    const yellowColor  = new THREE.Color(theme.yellow || '#ffd400');
    const fogColor     = (scene.fog && scene.fog.color) ? scene.fog.color.clone() : new THREE.Color('#0d0b1a');

    const domeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
      toneMapped: false,
      transparent: false,
      uniforms: {
        uVoid:        { value: voidColor },
        uViolet:      { value: violetColor },
        uMagenta:     { value: magentaColor },
        uOrange:      { value: orangeColor },
        uCyan:        { value: cyanColor },
        uYellow:      { value: yellowColor },
        uFogColor:    { value: fogColor },
        uTime:        { value: 0 },
        uCta:         { value: 0 },
        uTurnEnergy:  { value: 0 },
        uBurstAngle:  { value: 0 },
      },
      vertexShader: /* glsl */`
        varying vec3 vWorldPos;
        varying vec3 vLocalPos;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vLocalPos = position;
          vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */`
        uniform vec3 uVoid, uViolet, uMagenta, uOrange, uCyan, uYellow, uFogColor;
        uniform float uTime, uCta, uTurnEnergy, uBurstAngle;
        varying vec3 vWorldPos;
        varying vec3 vLocalPos;
        varying vec2 vUv;

        void main() {
          vec3 dir = normalize(vLocalPos);
          float h = clamp(dir.y, 0.0, 1.0);

          // 1. Sleek dark midnight-indigo studio gradient (zero stripes, zero dots)
          vec3 col = mix(uFogColor, uVoid * 0.55, smoothstep(0.0, 0.55, h));

          // 2. Soft cinematic backlight aura centered directly behind the book (-Z)
          vec3 glowCenter = normalize(vec3(0.0, 0.14, -1.0));
          float dGlow = max(0.0, dot(dir, glowCenter));
          float wideAura = pow(dGlow, 2.4);
          float coreAura = pow(dGlow, 6.0);

          // Subtle split-tone rim tint (cool cyan left, warm magenta right)
          float sideSplit = smoothstep(-0.55, 0.55, dir.x);
          vec3 splitTint = mix(uCyan, uMagenta, sideSplit);

          float energyBoost = 1.0 + 0.35 * uCta + 0.45 * uTurnEnergy;
          col += uViolet * wideAura * 0.42 * energyBoost;
          col += splitTint * coreAura * 0.13 * energyBoost;

          // 3. Seamless blend into floor fog right at/below horizon
          float aboveHorizon = smoothstep(-0.04, 0.12, dir.y);
          col = mix(uFogColor, col, aboveHorizon);

          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }
      `,
    });
    disposables.push(domeMat);

    dome = new THREE.Mesh(domeGeo, domeMat);
    dome.renderOrder = -100;
    dome.frustumCulled = false;
    scene.add(dome);
  }

  /* ──────────────── 2. Desk (Subdued Comic Drafting Mat) ─────────────── */
  let desk = null;
  {
    const size = 1024;
    const gridSmall = 32;
    const gridMajor = 128;
    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const gridMagenta = false; // Strictly disabled: subdued cyan drafting mat, no magenta/hot-pink grid or neon horizon

    // Helper to draw matching cutting-mat grid lines, major intersections, and ruler markings
    function drawCuttingMatGrid(context, isEmissive = false) {
      // 1. Fine grid lines (crisp thin cyan-ink, opacity <= 0.32, no bloom)
      context.strokeStyle = isEmissive ? 'rgba(0, 229, 255, 0.20)' : 'rgba(0, 229, 255, 0.16)';
      context.lineWidth = 1.0;
      for (let i = 0; i <= size; i += gridSmall) {
        if (i % gridMajor !== 0) {
          context.beginPath(); context.moveTo(i, 0); context.lineTo(i, size); context.stroke();
          context.beginPath(); context.moveTo(0, i); context.lineTo(size, i); context.stroke();
        }
      }

      // 2. Major grid lines (crisp thin cyan-ink, opacity <= 0.32, no magenta)
      context.strokeStyle = isEmissive ? 'rgba(0, 229, 255, 0.30)' : 'rgba(0, 229, 255, 0.26)';
      context.lineWidth = 1.5;
      for (let i = 0; i <= size; i += gridMajor) {
        context.beginPath(); context.moveTo(i, 0); context.lineTo(i, size); context.stroke();
        context.beginPath(); context.moveTo(0, i); context.lineTo(size, i); context.stroke();
      }

      // 3. Major intersections (cyan crosshairs, opacity <= 0.32)
      context.strokeStyle = isEmissive ? 'rgba(0, 229, 255, 0.32)' : 'rgba(0, 229, 255, 0.30)';
      context.lineWidth = 1.5;
      const crossSize = 6;
      for (let x = gridMajor; x < size; x += gridMajor) {
        for (let y = gridMajor; y < size; y += gridMajor) {
          context.beginPath();
          context.moveTo(x - crossSize, y); context.lineTo(x + crossSize, y);
          context.moveTo(x, y - crossSize); context.lineTo(x, y + crossSize);
          context.stroke();
        }
      }

      // 4. Ruler ticks along edges (subdued cyan)
      context.strokeStyle = isEmissive ? 'rgba(0, 229, 255, 0.25)' : 'rgba(0, 229, 255, 0.22)';
      context.lineWidth = 1.0;
      for (let i = 0; i < size; i += 16) {
        const len = (i % 64 === 0) ? 10 : 4;
        // top
        context.beginPath(); context.moveTo(i, 0); context.lineTo(i, len); context.stroke();
        // bottom
        context.beginPath(); context.moveTo(i, size); context.lineTo(i, size - len); context.stroke();
        // left
        context.beginPath(); context.moveTo(0, i); context.lineTo(len, i); context.stroke();
        // right
        context.beginPath(); context.moveTo(size, i); context.lineTo(size - len, i); context.stroke();
      }

      // 5. Clean corner registration marks (cyan-ink printing targets)
      const drawCornerMark = (cx, cy) => {
        context.strokeStyle = isEmissive ? 'rgba(0, 229, 255, 0.32)' : 'rgba(0, 229, 255, 0.28)';
        context.lineWidth = 1.5;
        const r = 12, cross = 18;
        context.beginPath(); context.arc(cx, cy, r, 0, Math.PI * 2); context.stroke();
        context.beginPath(); context.moveTo(cx - cross, cy); context.lineTo(cx + cross, cy); context.stroke();
        context.beginPath(); context.moveTo(cx, cy - cross); context.lineTo(cx, cy + cross); context.stroke();
        // Center pin dot
        context.fillStyle = isEmissive ? 'rgba(0, 229, 255, 0.32)' : 'rgba(0, 229, 255, 0.28)';
        context.beginPath(); context.arc(cx, cy, 2, 0, Math.PI * 2); context.fill();
      };
      const margin = 54;
      drawCornerMark(margin, margin);
      drawCornerMark(size - margin, margin);
      drawCornerMark(margin, size - margin);
      drawCornerMark(size - margin, size - margin);
    }

    // --- A. Base Diffuse Texture ---
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const ctx = c.getContext('2d');

    // 1. Base fill — deep comic drafting mat indigo-violet (#131024)
    ctx.fillStyle = '#131024';
    ctx.fillRect(0, 0, size, size);

    // 2. Warm subtle spotlight pool centered under the book (size/2, size/2)
    const spot = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size * 0.40);
    spot.addColorStop(0, 'rgba(255, 232, 195, 0.09)');
    spot.addColorStop(0.35, 'rgba(255, 218, 160, 0.05)');
    spot.addColorStop(0.70, 'rgba(255, 210, 150, 0.015)');
    spot.addColorStop(1, 'rgba(255, 210, 150, 0)');
    ctx.fillStyle = spot;
    ctx.fillRect(0, 0, size, size);

    // 3. Faint radial comic burst lines emanating from beneath the book
    const numBurstLines = 36;
    ctx.save();
    ctx.translate(size / 2, size / 2);
    for (let i = 0; i < numBurstLines; i++) {
      const lineAngle = (i / numBurstLines) * Math.PI * 2;
      const innerR = 70 + (i % 3) * 15;
      const outerR = 280 + (i % 4) * 35;
      ctx.strokeStyle = (i % 2 === 0) ? 'rgba(0, 229, 255, 0.045)' : 'rgba(255, 225, 170, 0.035)';
      ctx.lineWidth = (i % 3 === 0) ? 1.5 : 1.0;
      ctx.beginPath();
      ctx.moveTo(Math.cos(lineAngle) * innerR, Math.sin(lineAngle) * innerR);
      ctx.lineTo(Math.cos(lineAngle) * outerR, Math.sin(lineAngle) * outerR);
      ctx.stroke();
    }
    ctx.restore();

    // 4. Halftone-dot corner vignettes
    ctx.fillStyle = 'rgba(7, 5, 15, 0.40)';
    const dotSpacing = 16;
    for (let y = 0; y <= size; y += dotSpacing) {
      for (let x = 0; x <= size; x += dotSpacing) {
        const dx = Math.min(x, size - x);
        const dy = Math.min(y, size - y);
        const distToCorner = Math.hypot(dx, dy);
        const cornerThreshold = size * 0.36;
        if (distToCorner < cornerThreshold) {
          const t = 1.0 - (distToCorner / cornerThreshold);
          const dotR = t * 3.4;
          if (dotR > 0.4) {
            ctx.beginPath();
            ctx.arc(x, y, dotR, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }

    // 5. Stylized dark comic ink splatters near the corners for a rich 62° cover shot
    const drawDarkSplatter = (sx, sy, sr) => {
      ctx.fillStyle = 'rgba(8, 6, 16, 0.70)';
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
      for (let s = 0; s < 5; s++) {
        const sAngle = (s / 5) * Math.PI * 2 + (s * 1.3);
        const dist = sr * (1.3 + (s % 3) * 0.6);
        const r2 = sr * (0.2 + (s % 3) * 0.15);
        ctx.beginPath();
        ctx.arc(sx + Math.cos(sAngle) * dist, sy + Math.sin(sAngle) * dist, r2, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    drawDarkSplatter(140, 160, 9);
    drawDarkSplatter(880, 150, 8);
    drawDarkSplatter(150, 870, 7);
    drawDarkSplatter(870, 860, 9);
    drawDarkSplatter(240, 220, 5);
    drawDarkSplatter(780, 800, 6);

    // 6. Crisp thin cyan grid lines and registration marks (no hot-pink/magenta)
    drawCuttingMatGrid(ctx, false);

    // 7. Smooth outer radial fade to #0d0b1a
    const vignette = ctx.createRadialGradient(size / 2, size / 2, size * 0.32, size / 2, size / 2, size * 0.68);
    vignette.addColorStop(0, 'rgba(13, 11, 26, 0)');
    vignette.addColorStop(0.60, 'rgba(13, 11, 26, 0.42)');
    vignette.addColorStop(1, 'rgba(13, 11, 26, 1)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, size, size);

    const deskTex = new THREE.CanvasTexture(c);
    deskTex.colorSpace = THREE.SRGBColorSpace;
    deskTex.anisotropy = maxAniso;
    deskTex.wrapS = THREE.ClampToEdgeWrapping;
    deskTex.wrapT = THREE.ClampToEdgeWrapping;
    disposables.push(deskTex);

    // --- B. Subtle Grid-Only Emissive Texture ---
    const ec = document.createElement('canvas');
    ec.width = size; ec.height = size;
    const eCtx = ec.getContext('2d');

    // Pure black background for emissive map
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, size, size);

    // ONLY the crisp thin cyan grid lines, intersections, ruler markings, and registration marks
    drawCuttingMatGrid(eCtx, true);

    // Smooth outer radial fade to pure #000000
    const emissiveVignette = eCtx.createRadialGradient(size / 2, size / 2, size * 0.32, size / 2, size / 2, size * 0.68);
    emissiveVignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    emissiveVignette.addColorStop(0.60, 'rgba(0, 0, 0, 0.42)');
    emissiveVignette.addColorStop(1, 'rgba(0, 0, 0, 1)');
    eCtx.fillStyle = emissiveVignette;
    eCtx.fillRect(0, 0, size, size);

    const deskEmissiveTex = new THREE.CanvasTexture(ec);
    deskEmissiveTex.colorSpace = THREE.SRGBColorSpace;
    deskEmissiveTex.anisotropy = maxAniso;
    deskEmissiveTex.wrapS = THREE.ClampToEdgeWrapping;
    deskEmissiveTex.wrapT = THREE.ClampToEdgeWrapping;
    disposables.push(deskEmissiveTex);

    // --- C. Desk Geometry & Material ---
    const deskGeo = new THREE.PlaneGeometry(70, 70);
    deskGeo.rotateX(-Math.PI / 2);
    disposables.push(deskGeo);

    const deskMat = new THREE.MeshStandardMaterial({
      map: deskTex,
      emissiveMap: deskEmissiveTex,
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: 0.25,
      roughness: 0.55,
      metalness: 0.06,
    });
    disposables.push(deskMat);

    desk = new THREE.Mesh(deskGeo, deskMat);
    desk.receiveShadow = true;
    desk.position.y = 0;
    scene.add(desk);
  }

  /* ──────────────── 3. Floating Comic SFX Words ─────────────────────── */
  const sfxWords = ['POW!', 'ZAP!', 'BOOM!', 'WHAM!', 'KRAK!', 'WHOOSH!'];
  const sfxColors = ['#ffd400', '#00e5ff', '#ff007f', '#ffd400', '#00e5ff', '#ff007f'];
  const sfxCount = isMobile ? 4 : 6;
  const sfxPlanes = [];
  let sfxReady = false;

  if (theme.sfx) {
    const sfxTextures = [];

    const drawSfxCanvas = (word, fill, w, h) => {
      const cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      const cx = cv.getContext('2d');
      cx.clearRect(0, 0, w, h);

      const fontSize = Math.floor(h * 0.52);
      const tryFont = `400 ${fontSize}px "Bangers", Impact, sans-serif`;
      cx.font = tryFont;
      cx.textAlign = 'center';
      cx.textBaseline = 'middle';

      // hard shadow
      cx.fillStyle = '#000000';
      cx.fillText(word, w / 2 + 4, h / 2 + 4);

      // thick stroke
      cx.strokeStyle = '#000000';
      cx.lineWidth = fontSize * 0.14;
      cx.lineJoin = 'miter';
      cx.miterLimit = 2;
      cx.strokeText(word, w / 2, h / 2);

      // fill
      cx.fillStyle = fill;
      cx.fillText(word, w / 2, h / 2);
      return cv;
    };

    for (let i = 0; i < sfxCount; i++) {
      const w = 256, h = 128;
      const cv = drawSfxCanvas(sfxWords[i], sfxColors[i], w, h);
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      disposables.push(tex);
      sfxTextures.push({ tex, canvas: cv, word: sfxWords[i], fill: sfxColors[i], w, h });

      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      disposables.push(mat);

      const aspect = w / h;
      const planeH = 1.2 + Math.random() * 0.4;
      const geo = new THREE.PlaneGeometry(planeH * aspect, planeH);
      disposables.push(geo);

      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = -50;
      scene.add(mesh);

      sfxPlanes.push({
        mesh,
        baseScale: planeH,
        floatPhase: Math.random() * Math.PI * 2,
        floatSpeed: 0.3 + Math.random() * 0.4,
        floatAmp: 0.08 + Math.random() * 0.06,
        angle: ((i / sfxCount) * Math.PI * 2) + Math.random() * 0.5,
        depth: 4.5 + Math.random() * 3.0,
      });
    }

    if (document.fonts) {
      document.fonts.load('400 64px "Bangers"').then(() => {
        if (_disposed) return;
        for (let i = 0; i < sfxTextures.length; i++) {
          const s = sfxTextures[i];
          const cv = drawSfxCanvas(s.word, s.fill, s.w, s.h);
          s.tex.image = cv;
          s.tex.needsUpdate = true;
        }
        sfxReady = true;
      }).catch(() => {});
    }
  }

  /* ────────────── 4. Volumetric Soft Overhead Stage Beams ───────────── */
  const beams = [];
  if (theme.beams !== false) {
    // Generate soft radial/linear falloff texture so beams have no harsh geometric edges
    const bw = 64, bh = 256;
    const bc = document.createElement('canvas');
    bc.width = bw; bc.height = bh;
    const bx = bc.getContext('2d');

    // Vertical falloff
    const vGrad = bx.createLinearGradient(0, 0, 0, bh);
    vGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    vGrad.addColorStop(0.15, 'rgba(255, 255, 255, 0.85)');
    vGrad.addColorStop(0.55, 'rgba(255, 255, 255, 1)');
    vGrad.addColorStop(0.85, 'rgba(255, 255, 255, 0.45)');
    vGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    bx.fillStyle = vGrad;
    bx.fillRect(0, 0, bw, bh);

    // Horizontal edge-softening
    const imgData = bx.getImageData(0, 0, bw, bh);
    const d = imgData.data;
    for (let y = 0; y < bh; y++) {
      for (let x = 0; x < bw; x++) {
        const u = (x / (bw - 1)) * 2 - 1;
        const hFalloff = Math.max(0, 1 - u * u);
        const idx = (y * bw + x) * 4;
        d[idx + 3] = Math.round(d[idx + 3] * hFalloff * hFalloff);
      }
    }
    bx.putImageData(imgData, 0, 0);

    const beamTex = new THREE.CanvasTexture(bc);
    beamTex.wrapS = THREE.ClampToEdgeWrapping;
    beamTex.wrapT = THREE.ClampToEdgeWrapping;
    disposables.push(beamTex);

    // 3-4 soft overhead beams (2-3 on mobile): cyan, warm yellow, magenta
    const beamConfigs = [
      {
        color: theme.cyan || '#00e5ff',
        pos: [-8.5, 15, -4],
        rot: [-0.15, 0, 0.52],
        baseOpacity: 0.030,
        swaySpeed: 0.35,
        swayAmp: 0.045,
        swayPhase: 0.0,
      },
      {
        color: theme.yellow || '#ffd400',
        pos: [-2.5, 16, -5],
        rot: [-0.12, 0, 0.16],
        baseOpacity: 0.025,
        swaySpeed: 0.42,
        swayAmp: 0.040,
        swayPhase: 1.8,
      },
      {
        color: theme.magenta || '#ff007f',
        pos: [3.5, 16, -5],
        rot: [-0.12, 0, -0.20],
        baseOpacity: 0.030,
        swaySpeed: 0.38,
        swayAmp: 0.045,
        swayPhase: 3.5,
      },
      {
        color: theme.cyan || '#00e5ff',
        pos: [9.0, 15, -4],
        rot: [-0.15, 0, -0.52],
        baseOpacity: 0.035,
        swaySpeed: 0.32,
        swayAmp: 0.050,
        swayPhase: 5.1,
      },
    ];

    const beamCount = isMobile ? 3 : 4;
    for (let i = 0; i < beamCount; i++) {
      const cfg = beamConfigs[i];
      // Tapered cylinder: narrow top (overhead light source), wide bottom
      const geo = new THREE.CylinderGeometry(0.2, 2.8, 24, 16, 1, true);
      disposables.push(geo);

      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(cfg.color),
        map: beamTex,
        transparent: true,
        opacity: cfg.baseOpacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
        toneMapped: false,
      });
      disposables.push(mat);

      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(...cfg.pos);
      mesh.rotation.set(...cfg.rot);
      mesh.renderOrder = -40;
      mesh.frustumCulled = false;
      scene.add(mesh);

      beams.push({
        mesh,
        mat,
        baseOpacity: cfg.baseOpacity,
        baseRotX: cfg.rot[0],
        baseRotZ: cfg.rot[2],
        swaySpeed: cfg.swaySpeed,
        swayAmp: cfg.swayAmp,
        swayPhase: cfg.swayPhase,
      });
    }
  }

  /* ────────────── 5. Ink Sparks & Comic Confetti Particles ──────────── */
  let sparks = null;
  let sparkVelocities = null;
  let sparkCount = 0;

  // Shared spark texture
  const spriteSize = 16;
  const sc = document.createElement('canvas');
  sc.width = spriteSize; sc.height = spriteSize;
  const sx = sc.getContext('2d');
  const g = sx.createRadialGradient(spriteSize / 2, spriteSize / 2, 0, spriteSize / 2, spriteSize / 2, spriteSize / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.6)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  sx.fillStyle = g;
  sx.fillRect(0, 0, spriteSize, spriteSize);

  const sparkTex = new THREE.CanvasTexture(sc);
  disposables.push(sparkTex);

  if (theme.particles !== false) {
    sparkCount = isMobile ? 80 : 180;
    const palette = [
      new THREE.Color(1, 1, 1),
      new THREE.Color(theme.cyan || '#00e5ff'),
      new THREE.Color(theme.magenta || '#ff007f'),
      new THREE.Color(theme.yellow || '#ffd400'),
    ];
    const positions = new Float32Array(sparkCount * 3);
    const colors = new Float32Array(sparkCount * 3);
    sparkVelocities = new Float32Array(sparkCount * 3);
    const halfBox = 7;
    for (let i = 0; i < sparkCount; i++) {
      positions[i * 3]     = (Math.random() - 0.5) * halfBox * 2;
      positions[i * 3 + 1] = Math.random() * 7;
      positions[i * 3 + 2] = (Math.random() - 0.5) * halfBox * 2;
      sparkVelocities[i * 3]     = (Math.random() - 0.5) * 0.12;
      sparkVelocities[i * 3 + 1] = 0.02 + Math.random() * 0.06;
      sparkVelocities[i * 3 + 2] = (Math.random() - 0.5) * 0.12;
      const pc = palette[Math.floor(Math.random() * palette.length)];
      colors[i * 3]     = pc.r;
      colors[i * 3 + 1] = pc.g;
      colors[i * 3 + 2] = pc.b;
    }

    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    sparkGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    disposables.push(sparkGeo);

    const sparkMat = new THREE.PointsMaterial({
      map: sparkTex,
      size: 0.07,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      vertexColors: true,
    });
    disposables.push(sparkMat);

    sparks = new THREE.Points(sparkGeo, sparkMat);
    sparks.frustumCulled = false;
    scene.add(sparks);
  }

  /* ────────────── 6. Spark Burst Helper (triggerBurst) ──────────────── */
  const burstCount = isMobile ? 6 : 12;
  const burstGeo = new THREE.BufferGeometry();
  const burstPositions = new Float32Array(burstCount * 3);
  const burstColors = new Float32Array(burstCount * 3);
  const burstVelocities = new Float32Array(burstCount * 3);
  const burstLifetimes = new Float32Array(burstCount);
  const burstAges = new Float32Array(burstCount);

  for (let i = 0; i < burstCount; i++) {
    burstPositions[i * 3 + 1] = -100; // start off-screen
    burstLifetimes[i] = 1.0;
    burstAges[i] = 1.0;
  }

  const burstPalette = [
    new THREE.Color(theme.cyan || '#00e5ff'),
    new THREE.Color(theme.yellow || '#ffd400'),
    new THREE.Color(theme.magenta || '#ff007f'),
    new THREE.Color(1, 1, 1),
  ];
  for (let i = 0; i < burstCount; i++) {
    const pc = burstPalette[i % burstPalette.length];
    burstColors[i * 3]     = pc.r;
    burstColors[i * 3 + 1] = pc.g;
    burstColors[i * 3 + 2] = pc.b;
  }
  burstGeo.setAttribute('position', new THREE.BufferAttribute(burstPositions, 3));
  burstGeo.setAttribute('color', new THREE.BufferAttribute(burstColors, 3));
  disposables.push(burstGeo);

  const burstMat = new THREE.PointsMaterial({
    map: sparkTex,
    size: 0.12,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    vertexColors: true,
  });
  disposables.push(burstMat);

  const burstPoints = new THREE.Points(burstGeo, burstMat);
  burstPoints.frustumCulled = false;
  burstPoints.renderOrder = -35;
  scene.add(burstPoints);

  function triggerBurst(originY = 2.6) {
    if (_disposed) return;
    burstMat.opacity = 0.95;
    for (let i = 0; i < burstCount; i++) {
      const i3 = i * 3;
      // Start near book center at lifted originY
      burstPositions[i3]     = (Math.random() - 0.5) * 0.8;
      burstPositions[i3 + 1] = originY + (Math.random() - 0.5) * 0.6;
      burstPositions[i3 + 2] = (Math.random() - 0.5) * 0.8;

      // Radial scatter velocity with upward pop
      const angle = (i / burstCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
      const speed = 2.0 + Math.random() * 2.5;
      burstVelocities[i3]     = Math.cos(angle) * speed;
      burstVelocities[i3 + 1] = 1.5 + Math.random() * 2.5;
      burstVelocities[i3 + 2] = Math.sin(angle) * speed;

      burstLifetimes[i] = 0.6 + Math.random() * 0.5;
      burstAges[i] = 0;
    }
    burstGeo.attributes.position.needsUpdate = true;
  }

  /* ────────────────── 7. CSS Print-Grain Overlay ────────────────────── */
  if (theme.grain) {
    document.body.classList.add('comic-grain-active');
  }

  /* ═══════════════════════════════════════════════════════════════════════
     update — called every tick from the main gsap.ticker
     ═══════════════════════════════════════════════════════════════════════ */
  const _v3 = new THREE.Vector3();
  const _right = new THREE.Vector3();
  const _up = new THREE.Vector3();
  const _forward = new THREE.Vector3();

  function update({ dt, time, progress, rigLift, ctaAmount, turnEnergy = 0 }) {
    if (_disposed) return;

    // Sky dome follows camera, rotates and brightens with ctaAmount and turnEnergy
    if (dome) {
      dome.position.copy(camera.position);

      const burstSpeed = 0.05 + 0.16 * ctaAmount + 0.28 * turnEnergy;
      burstAngle += dt * burstSpeed;

      dome.material.uniforms.uTime.value = time;
      dome.material.uniforms.uCta.value = ctaAmount;
      dome.material.uniforms.uTurnEnergy.value = turnEnergy;
      dome.material.uniforms.uBurstAngle.value = burstAngle;
    }

    // SFX planes — camera-basis perimeter placement (if enabled)
    if (theme.sfx && sfxPlanes.length > 0) {
      camera.getWorldDirection(_forward);
      _right.crossVectors(_forward, camera.up).normalize();
      _up.crossVectors(_right, _forward).normalize();

      const camPos = camera.position;
      const fadeIn = smoothstep(0.08, 0.45, rigLift);
      const aspect = camera.aspect;
      const isPortrait = aspect < 0.8;

      for (let i = 0; i < sfxPlanes.length; i++) {
        const s = sfxPlanes[i];
        const mesh = s.mesh;

        // perimeter slots
        const slotAngle = isPortrait
          ? (i / sfxPlanes.length) * Math.PI * 2 + Math.PI * 0.25
          : ((i % 2 === 0 ? -1 : 1) * (0.7 + (Math.floor(i / 2)) * 0.4));

        const dist = s.depth;
        const ndcX = isPortrait
          ? Math.cos(slotAngle) * 0.6
          : (i % 2 === 0 ? -1.1 : 1.1) * (0.5 + i * 0.08);
        const ndcY = isPortrait
          ? Math.sin(slotAngle) * 0.5
          : (i < 3 ? 0.3 - i * 0.3 : -0.3 + (i - 3) * 0.3);

        // float animation
        const floatOff = Math.sin(time * s.floatSpeed + s.floatPhase) * s.floatAmp;

        _v3.copy(camPos)
          .addScaledVector(_forward, dist)
          .addScaledVector(_right, ndcX * dist * 0.6)
          .addScaledVector(_up, (ndcY + floatOff) * dist * 0.4);

        // ensure above desk
        if (_v3.y < 0.5) _v3.y = 0.5;

        mesh.position.copy(_v3);
        mesh.quaternion.copy(camera.quaternion);

        // scale with CTA overshoot
        const popScale = 1.0 + ctaAmount * 0.3;
        const scVal = s.baseScale * popScale;
        mesh.scale.setScalar(scVal);

        // opacity
        mesh.material.opacity = fadeIn * (0.6 + ctaAmount * 0.3);
      }
    }

    // Soft stage beams sway and flare with turnEnergy and ctaAmount
    for (const b of beams) {
      b.mesh.rotation.z = b.baseRotZ + Math.sin(time * b.swaySpeed + b.swayPhase) * b.swayAmp;
      b.mesh.rotation.x = b.baseRotX + Math.cos(time * (b.swaySpeed * 0.75) + b.swayPhase) * (b.swayAmp * 0.5);

      const flare = ctaAmount * 0.03 + turnEnergy * 0.04;
      b.mat.opacity = Math.min(0.09, b.baseOpacity + flare);
    }

    // Ambient sparks
    if (sparks) {
      const posArr = sparks.geometry.attributes.position.array;
      const halfBox = 7;
      for (let i = 0; i < sparkCount; i++) {
        const i3 = i * 3;
        posArr[i3]     += sparkVelocities[i3]     * dt;
        posArr[i3 + 1] += sparkVelocities[i3 + 1] * dt;
        posArr[i3 + 2] += sparkVelocities[i3 + 2] * dt;
        if (posArr[i3]     >  halfBox) posArr[i3]     -= halfBox * 2;
        if (posArr[i3]     < -halfBox) posArr[i3]     += halfBox * 2;
        if (posArr[i3 + 1] > 8)        posArr[i3 + 1]  = 0;
        if (posArr[i3 + 1] < 0)        posArr[i3 + 1]  = 8;
        if (posArr[i3 + 2] >  halfBox) posArr[i3 + 2] -= halfBox * 2;
        if (posArr[i3 + 2] < -halfBox) posArr[i3 + 2] += halfBox * 2;
      }
      sparks.geometry.attributes.position.needsUpdate = true;
    }

    // Temporary burst particles
    let anyBurstAlive = false;
    for (let i = 0; i < burstCount; i++) {
      if (burstAges[i] < burstLifetimes[i]) {
        burstAges[i] += dt;
        anyBurstAlive = true;
        const i3 = i * 3;
        burstVelocities[i3]     *= Math.max(0, 1 - dt * 2.5);
        burstVelocities[i3 + 1] -= dt * 4.2; // gravity
        burstVelocities[i3 + 2] *= Math.max(0, 1 - dt * 2.5);

        burstPositions[i3]     += burstVelocities[i3] * dt;
        burstPositions[i3 + 1] += burstVelocities[i3 + 1] * dt;
        burstPositions[i3 + 2] += burstVelocities[i3 + 2] * dt;
      }
    }
    if (anyBurstAlive) {
      burstGeo.attributes.position.needsUpdate = true;
      burstMat.opacity = Math.max(0, burstMat.opacity - dt * 1.1);
    } else {
      burstMat.opacity = 0;
    }
  }

  /* ═══════════════════════════════════════════════════════════════════════
     resize — optional hook
     ═══════════════════════════════════════════════════════════════════════ */
  function resize(w, h, aspect) {
    // layout is per-frame camera-basis
  }

  /* ═══════════════════════════════════════════════════════════════════════
     dispose — idempotent cleanup
     ═══════════════════════════════════════════════════════════════════════ */
  function dispose() {
    if (_disposed) return;
    _disposed = true;

    // remove meshes from scene
    if (dome) scene.remove(dome);
    if (desk) scene.remove(desk);
    for (const s of sfxPlanes) scene.remove(s.mesh);
    for (const b of beams) scene.remove(b.mesh);
    if (sparks) scene.remove(sparks);
    if (burstPoints) scene.remove(burstPoints);

    // dispose all tracked resources
    for (const d of disposables) {
      if (d && typeof d.dispose === 'function') d.dispose();
    }
    disposables.length = 0;

    // CSS grain cleanup
    document.body.classList.remove('comic-grain-active');
  }

  return { update, resize, dispose, triggerBurst };
}
