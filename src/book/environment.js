/**
 * src/book/environment.js
 * Comic-Con 3D Environment: sky dome, cutting-mat desk, SFX words,
 * volumetric beams, ink-spark particles, CSS grain overlay.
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
  const theme = config.theme;
  const disposables = [];      // { dispose() }
  let _disposed = false;

  /* ───────────────────────── 1. Comic Sky Dome ───────────────────────── */
  let dome = null;
  if (theme.dome) {
    const domeGeo = new THREE.SphereGeometry(65, 32, 24);
    disposables.push(domeGeo);

    const voidColor   = new THREE.Color(theme.void);
    const violetColor = new THREE.Color(theme.violet);
    const magentaColor = new THREE.Color(theme.magenta);
    const orangeColor  = new THREE.Color(theme.orange);
    const cyanColor    = new THREE.Color(theme.cyan);
    const yellowColor  = new THREE.Color(theme.yellow);

    const domeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
      toneMapped: false,
      transparent: false,
      uniforms: {
        uVoid:     { value: voidColor },
        uViolet:   { value: violetColor },
        uMagenta:  { value: magentaColor },
        uOrange:   { value: orangeColor },
        uCyan:     { value: cyanColor },
        uYellow:   { value: yellowColor },
        uTime:     { value: 0 },
        uCta:      { value: 0 },
      },
      vertexShader: /* glsl */`
        varying vec3 vWorldPos;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */`
        uniform vec3 uVoid, uViolet, uMagenta, uOrange, uCyan, uYellow;
        uniform float uTime, uCta;
        varying vec3 vWorldPos;
        varying vec2 vUv;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }

        void main() {
          // normalized elevation: 0 = bottom, 1 = top
          float elev = vUv.y;

          // vertical gradient: void (top) -> violet (middle) -> void (bottom)
          vec3 col = mix(uVoid, uViolet, smoothstep(0.05, 0.35, elev));
          col = mix(col, uVoid, smoothstep(0.65, 0.95, elev));

          // warm horizon glow band (magenta/orange)
          float horizonBand = smoothstep(0.15, 0.30, elev) * smoothstep(0.45, 0.30, elev);
          vec3 horizonCol = mix(uMagenta, uOrange, smoothstep(0.22, 0.38, elev));
          col = mix(col, horizonCol, horizonBand * 0.45);

          // Ben-Day halftone dots
          vec2 dotUV = vUv * vec2(120.0, 60.0);
          vec2 dotCenter = floor(dotUV) + 0.5;
          float dotDist = length(dotUV - dotCenter);
          float dotRadius = 0.18 + 0.22 * (1.0 - elev);
          float dot = smoothstep(dotRadius + 0.05, dotRadius - 0.05, dotDist);
          col = mix(col, col * 0.75, dot * 0.15);

          // sunburst rays from behind (-Z direction)
          float angle = atan(vWorldPos.x, -vWorldPos.z);
          float rayCount = 18.0;
          float speed = 0.04 + 0.08 * uCta;
          float rays = abs(sin((angle * rayCount * 0.5) + uTime * speed));
          rays = pow(rays, 3.0);
          float rayMask = smoothstep(0.15, 0.35, elev) * smoothstep(0.55, 0.35, elev);
          float rayBright = (0.08 + 0.22 * uCta);
          vec3 rayCol = mix(uYellow, uCyan, 0.3 + 0.3 * sin(angle * 2.0));
          col += rayCol * rays * rayMask * rayBright;

          // subtle vignette darkening at top/bottom
          float vignette = smoothstep(0.0, 0.12, elev) * smoothstep(1.0, 0.88, elev);
          col *= 0.6 + 0.4 * vignette;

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

  /* ───────────────────── 2. Comic Cutting-Mat Desk ──────────────────── */
  let desk = null;
  {
    const size = 1024;
    const gridSmall = 32;
    const gridMajor = 128;
    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    // Helper to draw matching cutting-mat grid lines, major intersections, and ruler markings
    function drawCuttingMatGrid(context) {
      // 1. Fine grid lines (cyan, ~1.5px, alpha ~0.26)
      context.strokeStyle = 'rgba(0, 229, 255, 0.26)';
      context.lineWidth = 1.5;
      for (let i = 0; i <= size; i += gridSmall) {
        if (i % gridMajor !== 0) {
          context.beginPath(); context.moveTo(i, 0); context.lineTo(i, size); context.stroke();
          context.beginPath(); context.moveTo(0, i); context.lineTo(size, i); context.stroke();
        }
      }

      // 2. Major grid lines (~2.5px, alpha ~0.65) - alternating cyan and magenta
      for (let i = 0; i <= size; i += gridMajor) {
        const isMagenta = (i % (gridMajor * 2) === 0);
        context.strokeStyle = isMagenta ? 'rgba(255, 0, 127, 0.65)' : 'rgba(0, 229, 255, 0.65)';
        context.lineWidth = 2.5;
        context.beginPath(); context.moveTo(i, 0); context.lineTo(i, size); context.stroke();
        context.beginPath(); context.moveTo(0, i); context.lineTo(size, i); context.stroke();
      }

      // 3. Major intersections (accent crosshairs at grid intersections)
      context.lineWidth = 2;
      const crossSize = 7;
      for (let x = gridMajor; x < size; x += gridMajor) {
        for (let y = gridMajor; y < size; y += gridMajor) {
          context.strokeStyle = ((x + y) % (gridMajor * 2) === 0)
            ? 'rgba(255, 0, 127, 0.70)'
            : 'rgba(0, 229, 255, 0.70)';
          context.beginPath();
          context.moveTo(x - crossSize, y); context.lineTo(x + crossSize, y);
          context.moveTo(x, y - crossSize); context.lineTo(x, y + crossSize);
          context.stroke();
        }
      }

      // 4. Ruler ticks along edges
      context.strokeStyle = 'rgba(255, 212, 0, 0.55)';
      context.lineWidth = 1.5;
      for (let i = 0; i < size; i += 16) {
        const len = (i % 64 === 0) ? 12 : 5;
        // top
        context.beginPath(); context.moveTo(i, 0); context.lineTo(i, len); context.stroke();
        // left
        context.beginPath(); context.moveTo(0, i); context.lineTo(len, i); context.stroke();
      }

      // 5. Corner registration marks
      const drawCornerMark = (cx, cy) => {
        context.strokeStyle = 'rgba(255, 0, 127, 0.70)';
        context.lineWidth = 2.0;
        const r = 14, cross = 20;
        context.beginPath(); context.arc(cx, cy, r, 0, Math.PI * 2); context.stroke();
        context.beginPath(); context.moveTo(cx - cross, cy); context.lineTo(cx + cross, cy); context.stroke();
        context.beginPath(); context.moveTo(cx, cy - cross); context.lineTo(cx, cy + cross); context.stroke();
      };
      const margin = 50;
      drawCornerMark(margin, margin);
      drawCornerMark(size - margin, margin);
      drawCornerMark(margin, size - margin);
      drawCornerMark(size - margin, size - margin);
    }

    // --- A. Base Diffuse Texture ---
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const ctx = c.getContext('2d');

    // Base fill — dark indigo-violet
    ctx.fillStyle = '#1b1535';
    ctx.fillRect(0, 0, size, size);

    // Subtle halftone vignette pattern
    ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
    for (let y = 0; y < size; y += 12) {
      for (let x = 0; x < size; x += 12) {
        const dist = Math.hypot(x - size / 2, y - size / 2) / (size * 0.5);
        const r = Math.max(0, 2.5 * dist - 0.5);
        if (r > 0.3) {
          ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        }
      }
    }

    // Stylized comic ink splatters
    const drawSplatter = (sx, sy, sr) => {
      ctx.fillStyle = 'rgba(27, 21, 53, 0.6)';
      for (let s = 0; s < 5; s++) {
        const ox = sx + (Math.random() - 0.5) * sr * 1.5;
        const oy = sy + (Math.random() - 0.5) * sr * 1.5;
        const r2 = sr * (0.3 + Math.random() * 0.7);
        ctx.beginPath(); ctx.arc(ox, oy, r2, 0, Math.PI * 2); ctx.fill();
      }
    };
    drawSplatter(280, 700, 18);
    drawSplatter(750, 320, 14);
    drawSplatter(600, 800, 10);

    // Draw clear cyan & magenta grid lines
    drawCuttingMatGrid(ctx);

    // Pushed-outward radial edge-fade vignette to void #0d0b1a
    const vignette = ctx.createRadialGradient(size / 2, size / 2, size * 0.38, size / 2, size / 2, size * 0.70);
    vignette.addColorStop(0, 'rgba(13, 11, 26, 0)');
    vignette.addColorStop(0.72, 'rgba(13, 11, 26, 0.35)');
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

    // ONLY the cyan/magenta grid lines, major intersections, and ruler markings
    drawCuttingMatGrid(eCtx);

    // Matching radial outer fade to pure #000000
    const emissiveVignette = eCtx.createRadialGradient(size / 2, size / 2, size * 0.38, size / 2, size / 2, size * 0.70);
    emissiveVignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    emissiveVignette.addColorStop(0.72, 'rgba(0, 0, 0, 0.35)');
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
      emissiveIntensity: 0.45,
      roughness: 0.52,
      metalness: 0.08,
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
      cx.fillText(word, w/2 + 4, h/2 + 4);

      // thick stroke
      cx.strokeStyle = '#000000';
      cx.lineWidth = fontSize * 0.14;
      cx.lineJoin = 'miter';
      cx.miterLimit = 2;
      cx.strokeText(word, w/2, h/2);

      // fill
      cx.fillStyle = fill;
      cx.fillText(word, w/2, h/2);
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

      // NDC perimeter slots (landscape vs portrait assigned at runtime)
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

    // Async font redraw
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

  /* ──────────────── 4. Volumetric Light Beams ───────────────────────── */
  const beams = [];
  if (theme.beams) {
    const createBeam = (color, posArr, rotArr) => {
      const geo = new THREE.CylinderGeometry(0.15, 2.5, 25, 8, 1, true);
      disposables.push(geo);
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(color),
        transparent: true,
        opacity: 0.07,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
        toneMapped: false,
      });
      disposables.push(mat);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(...posArr);
      mesh.rotation.set(...rotArr);
      mesh.renderOrder = -40;
      mesh.frustumCulled = false;
      scene.add(mesh);
      return { mesh, mat, baseOpacity: 0.07 };
    };
    beams.push(createBeam(theme.cyan, [-10, 14, -4], [0, 0, 0.6]));
    beams.push(createBeam(theme.magenta, [10, 14, -4], [0, 0, -0.6]));
  }

  /* ────────────── 5. Ink Sparks & Comic Confetti Particles ──────────── */
  let sparks = null;
  let sparkVelocities = null;
  let sparkCount = 0;
  if (theme.particles) {
    sparkCount = isMobile ? 80 : 180;
    const spriteSize = 16;
    const sc = document.createElement('canvas');
    sc.width = spriteSize; sc.height = spriteSize;
    const sx = sc.getContext('2d');
    const g = sx.createRadialGradient(spriteSize/2, spriteSize/2, 0, spriteSize/2, spriteSize/2, spriteSize/2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.6)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    sx.fillStyle = g;
    sx.fillRect(0, 0, spriteSize, spriteSize);

    const sparkTex = new THREE.CanvasTexture(sc);
    disposables.push(sparkTex);

    const palette = [
      new THREE.Color(1, 1, 1),
      new THREE.Color(0, 0.9, 1),
      new THREE.Color(1, 0, 0.5),
      new THREE.Color(1, 0.83, 0.2),
    ];
    const positions = new Float32Array(sparkCount * 3);
    const colors = new Float32Array(sparkCount * 3);
    sparkVelocities = new Float32Array(sparkCount * 3);
    const halfBox = 7;
    for (let i = 0; i < sparkCount; i++) {
      positions[i*3]   = (Math.random()-0.5) * halfBox * 2;
      positions[i*3+1] = Math.random() * 7;
      positions[i*3+2] = (Math.random()-0.5) * halfBox * 2;
      sparkVelocities[i*3]   = (Math.random()-0.5) * 0.12;
      sparkVelocities[i*3+1] = 0.02 + Math.random() * 0.06;
      sparkVelocities[i*3+2] = (Math.random()-0.5) * 0.12;
      const pc = palette[Math.floor(Math.random() * palette.length)];
      colors[i*3]   = pc.r;
      colors[i*3+1] = pc.g;
      colors[i*3+2] = pc.b;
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

  /* ────────────────── 6. CSS Print-Grain Overlay ────────────────────── */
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

  function update({ dt, time, progress, rigLift, ctaAmount }) {
    if (_disposed) return;

    // Sky dome follows camera
    if (dome) {
      dome.position.copy(camera.position);
      dome.material.uniforms.uTime.value = time;
      dome.material.uniforms.uCta.value = ctaAmount;
    }

    // SFX planes — camera-basis perimeter placement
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
          : ((i % 2 === 0 ? -1 : 1) * (0.7 + (Math.floor(i/2)) * 0.4));

        const dist = s.depth;
        const ndcX = isPortrait
          ? Math.cos(slotAngle) * 0.6
          : (i % 2 === 0 ? -1.1 : 1.1) * (0.5 + i * 0.08);
        const ndcY = isPortrait
          ? Math.sin(slotAngle) * 0.5
          : (i < 3 ? 0.3 - i * 0.3 : -0.3 + (i-3) * 0.3);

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
        const sc = s.baseScale * popScale;
        mesh.scale.setScalar(sc);

        // opacity
        mesh.material.opacity = fadeIn * (0.6 + ctaAmount * 0.3);
      }
    }

    // beams intensity
    for (const b of beams) {
      b.mat.opacity = b.baseOpacity + ctaAmount * 0.09;
    }

    // sparks
    if (sparks) {
      const posArr = sparks.geometry.attributes.position.array;
      const halfBox = 7;
      for (let i = 0; i < sparkCount; i++) {
        const i3 = i * 3;
        posArr[i3]   += sparkVelocities[i3]   * dt;
        posArr[i3+1] += sparkVelocities[i3+1] * dt;
        posArr[i3+2] += sparkVelocities[i3+2] * dt;
        if (posArr[i3]   >  halfBox) posArr[i3]   -= halfBox * 2;
        if (posArr[i3]   < -halfBox) posArr[i3]   += halfBox * 2;
        if (posArr[i3+1] > 8)        posArr[i3+1]  = 0;
        if (posArr[i3+1] < 0)        posArr[i3+1]  = 8;
        if (posArr[i3+2] >  halfBox) posArr[i3+2] -= halfBox * 2;
        if (posArr[i3+2] < -halfBox) posArr[i3+2] += halfBox * 2;
      }
      sparks.geometry.attributes.position.needsUpdate = true;
    }
  }

  /* ═══════════════════════════════════════════════════════════════════════
     resize — optional hook
     ═══════════════════════════════════════════════════════════════════════ */
  function resize(w, h, aspect) {
    // nothing geometry-dependent; layout is per-frame camera-basis
  }

  /* ═══════════════════════════════════════════════════════════════════════
     dispose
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

    // dispose all tracked resources
    for (const d of disposables) {
      if (d && typeof d.dispose === 'function') d.dispose();
    }

    // CSS grain cleanup
    document.body.classList.remove('comic-grain-active');
  }

  return { update, resize, dispose };
}
