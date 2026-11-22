import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { createEnvironment } from './environment.js';
import { createLastPageTexture, CTA_SLOT_RECT } from './lastPage.js';

gsap.registerPlugin(ScrollTrigger);

/* ═══════════════════════════════════════════════════════════════════════════
   CONFIG — single tuneable object
   ═══════════════════════════════════════════════════════════════════════════ */
const CONFIG = {
  book: {
    W: 3,
    aspectFallback: 2 / 3,
    T_back: 0.06,
    stackGap: 0.012,
    segments: { x: 32, y: 12 },
  },
  curl: {
    A: 0.9,
    p: 1.3,
    stiff: [0.55, 1, 1, 1],
    lift: 0.04,
  },
  stages: [
    { key: 'cover',   label: 'COVER',      from: 0.00, to: 0.16, labelAt: 0.00 },
    { key: 'spread1', label: 'SPREAD 01',   from: 0.16, to: 0.35, labelAt: 0.20 },
    { key: 'spread2', label: 'SPREAD 02',   from: 0.35, to: 0.54, labelAt: 0.39 },
    { key: 'spread3', label: 'SPREAD 03',   from: 0.54, to: 0.73, labelAt: 0.58 },
    { key: 'climax',  label: 'FINAL PAGE',  from: 0.73, to: 0.92, labelAt: 0.77 },
  ],
  scroll: {
    scrub: 0.8,
    lerp: 0.1,
    hold: 0.08,
    ctaOn: 0.90,
    ctaOff: 0.87,
  },
  camera: {
    fov: 35,
    marginY: 1.28,
    marginXLand: 1.18,
    marginXPort: 1.12,
    near: 0.3,
    far: 90,
  },
  rig: {
    readingTiltX: -0.28,
  },
  lights: {
    keyColor: 0xffd9a8,
    keyIntensity: 2.5,
    hemiSkyColor: 0xbcd4e6,
    hemiGroundColor: 0x222222,
    hemiIntensity: 0.6,
    rimCyanColor: 0x00e5ff,
    rimCyanIntensity: 80,
    rimCyanPos: [-7, 3, 1],
    rimMagentaColor: 0xff007f,
    rimMagentaIntensity: 70,
    rimMagentaPos: [7, 3, 1],
  },
  render: {
    toneMapping: 'ACES',
    exposure: 1.0,
    pagesToneMapped: false,
    maxDPR: 2,
    maxDPRMobile: 1.5,
  },
  shadows: {
    mapSize: 2048,
    mapSizeMobile: 1024,
    pagesReceive: true,
    bias: -0.0004,
    normalBias: 0.03,
  },
  colors: {
    bg: 0x0d0b1a,
    endpaper: 0x1a1520,
    spine: 0x0e0c14,
    boardSides: 0x0a090d,
  },
  material: {
    roughness: 0.55,
    emissiveIntensity: 0.18,
  },
  theme: {
    void: '#0d0b1a',
    violet: '#3b1a7a',
    magenta: '#ff007f',
    cyan: '#00e5ff',
    yellow: '#ffd400',
    orange: '#ff4d1a',
    dome: true,
    sfx: false,
    beams: true,
    particles: true,
    grain: true,
  },
};

/* ═══════════════════════════════════════════════════════════════════════════
   Helpers
   ═══════════════════════════════════════════════════════════════════════════ */
const DEG = Math.PI / 180;

function smoothstep(x) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

function smoothstepRange(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) { return a + (b - a) * t; }

function isMobile() {
  return window.matchMedia('(pointer: coarse)').matches;
}

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/* ═══════════════════════════════════════════════════════════════════════════
   ComicBookExperience
   ═══════════════════════════════════════════════════════════════════════════ */
export class ComicBookExperience {
  constructor({ canvas, scrollTrack, textures, onProgress, onReachEnd }) {
    this._disposed = false;
    this.canvas = canvas;
    this.scrollTrack = scrollTrack;
    this.textures = textures || {};
    this._onProgress = onProgress || (() => {});
    this._onReachEnd = onReachEnd || (() => {});
    this._mobile = isMobile();
    this._reducedMotion = prefersReducedMotion();

    // Page aspect from first texture
    const firstTex = this.textures.coverFront || Object.values(this.textures)[0];
    this._pageAspect = CONFIG.book.aspectFallback;
    if (firstTex && firstTex.image && firstTex.image.width && firstTex.image.height) {
      this._pageAspect = firstTex.image.width / firstTex.image.height;
    }
    const { W } = CONFIG.book;
    this._H = W / this._pageAspect;

    this._prepTextures();

    // State — timeline writes, ticker reads
    this.state = {
      leaf0: 0, leaf1: 0, leaf2: 0, leaf3: 0,
      openAmt: 0,
      rigLift: 0, rigTiltX: -Math.PI / 2, rigYaw: 0,
      // per-stage camera channels (blended landscape & portrait)
      camElevation: 62 * DEG,
      camAzimuth: 0,
      camTargetY: 0,
      // landscape framing
      landSpanPages: 1.2, landFocusX: 0, landDistMul: 1.28,
      // portrait framing
      portSpanPages: 1.08, portFocusX: 0, portDistMul: 1.22,
    };

    // CTA state
    this._ctaAmount = 0;
    this._ctaShowing = false;
    this._ctaTween = null;

    // Callback tracking
    this._lastEmittedP = -1;
    this._lastEmittedEnd = null;
    this._firstRefreshDone = false;

    // Dirty flags
    this._leafPrev = [0, 0, 0, 0];

    // CTA overlay element ref
    this._ctaOverlayEl = document.getElementById('cta-overlay');

    // Build
    this._initRenderer();
    this._initScene();
    this._buildBook();
    this._initLastPage();
    this._initLights();
    this._initEnvironment();
    this._initScroll();
    this._initResize();
    this._initContextHandlers();

    if (import.meta.env.DEV) {
      window.__comic = this;
    }

    ScrollTrigger.refresh();
  }

  /* ─── Dev helper ─── */
  debugSetLeaf(i, t) {
    const key = `leaf${i}`;
    if (key in this.state) this.state[key] = Math.max(0, Math.min(1, t));
  }

  /* ─── Texture prep ─── */
  _prepTextures() {
    for (const tex of Object.values(this.textures)) {
      if (!tex) continue;
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    this._needsAnisoUpdate = true;
  }

  _applyAnisotropy() {
    if (!this._needsAnisoUpdate) return;
    this._needsAnisoUpdate = false;
    const max = this.renderer.capabilities.getMaxAnisotropy();
    const target = Math.min(8, max);
    for (const tex of Object.values(this.textures)) {
      if (!tex) continue;
      tex.anisotropy = target;
      tex.needsUpdate = true;
    }
  }

  /* ─── Renderer ─── */
  _initRenderer() {
    const renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    const maxDPR = this._mobile ? CONFIG.render.maxDPRMobile : CONFIG.render.maxDPR;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, maxDPR));
    renderer.setSize(this.canvas.clientWidth, this.canvas.clientHeight, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    if (CONFIG.render.toneMapping === 'Neutral' && THREE.NeutralToneMapping !== undefined) {
      renderer.toneMapping = THREE.NeutralToneMapping;
    } else {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
    }
    renderer.toneMappingExposure = CONFIG.render.exposure;

    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.renderer = renderer;
    this._applyAnisotropy();
  }

  /* ─── Scene, Camera ─── */
  _initScene() {
    this.scene = new THREE.Scene();
    const bg = new THREE.Color(CONFIG.colors.bg);
    this.scene.background = bg;
    this.scene.fog = new THREE.Fog(bg, 35, 85);

    this.camera = new THREE.PerspectiveCamera(
      CONFIG.camera.fov,
      this.canvas.clientWidth / (this.canvas.clientHeight || 1),
      CONFIG.camera.near,
      CONFIG.camera.far,
    );
  }

  /* ─── Build Book ─── */
  _buildBook() {
    const { W, T_back, stackGap, segments } = CONFIG.book;
    const H = this._H;
    const N = 4;

    this.rig = new THREE.Group();
    this.rig.rotation.order = 'YXZ';
    this.rig.rotation.x = -Math.PI / 2;
    this.scene.add(this.rig);

    this.book = new THREE.Group();
    this.rig.add(this.book);

    const faceKeys = [
      ['coverFront', 'coverInside'],
      ['page1', 'page2'],
      ['page3', 'page4'],
      ['page5', 'page6'],
    ];

    this.leaves = [];
    this._leafGeometries = [];
    this._leafMaterials = [];

    for (let i = 0; i < N; i++) {
      const group = new THREE.Group();
      group.position.set(0, 0, (N - i) * stackGap);

      const geom = new THREE.PlaneGeometry(W, H, segments.x, segments.y);
      geom.translate(W / 2, 0, 0);
      this._leafGeometries.push(geom);

      const posArr = geom.attributes.position.array;
      const origPos = new Float32Array(posArr.length);
      origPos.set(posArr);

      // Front face
      const frontTex = this.textures[faceKeys[i][0]];
      const frontMat = new THREE.MeshStandardMaterial({
        map: frontTex || null,
        emissiveMap: frontTex || null,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: CONFIG.material.emissiveIntensity,
        roughness: CONFIG.material.roughness,
        side: THREE.FrontSide,
        shadowSide: THREE.DoubleSide,
        toneMapped: CONFIG.render.pagesToneMapped,
      });
      this._leafMaterials.push(frontMat);

      const frontMesh = new THREE.Mesh(geom, frontMat);
      frontMesh.castShadow = true;
      frontMesh.receiveShadow = CONFIG.shadows.pagesReceive;
      frontMesh.frustumCulled = false;
      group.add(frontMesh);

      // Back face — mirrored UVs
      const backGeom = new THREE.BufferGeometry();
      backGeom.setIndex(geom.getIndex());
      backGeom.setAttribute('position', geom.attributes.position);
      backGeom.setAttribute('normal', geom.attributes.normal);

      const srcUV = geom.attributes.uv;
      const mirroredUV = new Float32Array(srcUV.array.length);
      for (let u = 0; u < srcUV.count; u++) {
        mirroredUV[u * 2] = 1 - srcUV.getX(u);
        mirroredUV[u * 2 + 1] = srcUV.getY(u);
      }
      backGeom.setAttribute('uv', new THREE.BufferAttribute(mirroredUV, 2));

      const backTex = this.textures[faceKeys[i][1]];
      const backMat = new THREE.MeshStandardMaterial({
        map: backTex || null,
        emissiveMap: backTex || null,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: CONFIG.material.emissiveIntensity,
        roughness: CONFIG.material.roughness,
        side: THREE.BackSide,
        shadowSide: THREE.DoubleSide,
        toneMapped: CONFIG.render.pagesToneMapped,
      });
      this._leafMaterials.push(backMat);

      const backMesh = new THREE.Mesh(backGeom, backMat);
      backMesh.castShadow = true;
      backMesh.receiveShadow = CONFIG.shadows.pagesReceive;
      backMesh.frustumCulled = false;
      group.add(backMesh);

      this.leaves.push({ group, geom, backGeom, origPos, frontMesh, backMesh });
      this.book.add(group);
    }

    // ── Back Cover Board ──
    const boardGeom = new THREE.BoxGeometry(W, H, T_back);
    boardGeom.translate(W / 2, 0, -T_back / 2);
    this._boardGeom = boardGeom;

    const boardOutsideTex = this.textures.backCover || null;
    const boardOutsideMat = new THREE.MeshStandardMaterial({
      map: boardOutsideTex,
      emissiveMap: boardOutsideTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: CONFIG.material.emissiveIntensity,
      roughness: CONFIG.material.roughness,
      toneMapped: CONFIG.render.pagesToneMapped,
      shadowSide: THREE.DoubleSide,
    });
    // Inside face (+Z) — will be replaced by lastPage in _initLastPage
    this._boardInsideMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(CONFIG.colors.endpaper),
      roughness: 0.7,
      shadowSide: THREE.DoubleSide,
      toneMapped: CONFIG.render.pagesToneMapped,
    });
    const boardSideMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(CONFIG.colors.boardSides),
      roughness: 0.6,
    });

    const boardMats = [
      boardSideMat,            // +x
      boardSideMat,            // -x
      boardSideMat,            // +y
      boardSideMat,            // -y
      this._boardInsideMat,    // +z  (CTA page face)
      boardOutsideMat,         // -z  (backCover)
    ];
    this._boardMaterials = boardMats;

    this.backCoverMesh = new THREE.Mesh(boardGeom, boardMats);
    this.backCoverMesh.castShadow = true;
    this.backCoverMesh.receiveShadow = true;
    this.backCoverMesh.frustumCulled = false;
    this.book.add(this.backCoverMesh);

    // ── Spine ──
    const spineW = 0.1;
    const spineGeom = new THREE.BoxGeometry(spineW, H, T_back);
    spineGeom.translate(-spineW / 2, 0, -T_back / 2);
    this._spineGeom = spineGeom;

    const spineMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(CONFIG.colors.spine),
      roughness: 0.45,
      metalness: 0.05,
    });
    this._spineMat = spineMat;

    this.spineMesh = new THREE.Mesh(spineGeom, spineMat);
    this.spineMesh.castShadow = true;
    this.spineMesh.receiveShadow = true;
    this.spineMesh.frustumCulled = false;
    this.book.add(this.spineMesh);
  }

  /* ─── Last Page (in-world CTA) ─── */
  _initLastPage() {
    const lp = createLastPageTexture({ isMobile: this._mobile, renderer: this.renderer });
    this._lastPageHandle = lp;

    // Replace the inside face (+Z, index 4) of the back cover
    const insideMat = new THREE.MeshStandardMaterial({
      map: lp.texture,
      emissiveMap: lp.texture,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: CONFIG.material.emissiveIntensity,
      roughness: CONFIG.material.roughness,
      toneMapped: CONFIG.render.pagesToneMapped,
      shadowSide: THREE.DoubleSide,
    });
    this._lastPageMat = insideMat;

    // Dispose the placeholder inside material and swap
    if (this._boardInsideMat) this._boardInsideMat.dispose();
    this._boardMaterials[4] = insideMat;
    this.backCoverMesh.material = this._boardMaterials;
  }

  /* ─── Lights ─── */
  _initLights() {
    const { lights } = CONFIG;

    this.keyLight = new THREE.DirectionalLight(lights.keyColor, lights.keyIntensity);
    this.keyLight.position.set(2, 8, 5);
    this.keyLight.castShadow = true;

    const mapSize = this._mobile ? CONFIG.shadows.mapSizeMobile : CONFIG.shadows.mapSize;
    this.keyLight.shadow.mapSize.set(mapSize, mapSize);
    this.keyLight.shadow.camera.near = 0.5;
    this.keyLight.shadow.camera.far = 25;
    const hSpan = 5;
    this.keyLight.shadow.camera.left = -hSpan;
    this.keyLight.shadow.camera.right = hSpan;
    this.keyLight.shadow.camera.top = hSpan;
    this.keyLight.shadow.camera.bottom = -hSpan;
    this.keyLight.shadow.bias = CONFIG.shadows.bias;
    this.keyLight.shadow.normalBias = CONFIG.shadows.normalBias;
    this.keyLight.shadow.camera.updateProjectionMatrix();
    this.scene.add(this.keyLight);

    this.hemiLight = new THREE.HemisphereLight(
      lights.hemiSkyColor, lights.hemiGroundColor, lights.hemiIntensity,
    );
    this.scene.add(this.hemiLight);

    // Rim lights — r174 candela, decay=2
    this.rimCyan = new THREE.PointLight(lights.rimCyanColor, lights.rimCyanIntensity, 0, 2);
    this.rimCyan.position.set(...lights.rimCyanPos);
    this.rimCyan.castShadow = false;
    this.scene.add(this.rimCyan);

    this.rimMagenta = new THREE.PointLight(lights.rimMagentaColor, lights.rimMagentaIntensity, 0, 2);
    this.rimMagenta.position.set(...lights.rimMagentaPos);
    this.rimMagenta.castShadow = false;
    this.scene.add(this.rimMagenta);
  }

  /* ─── Environment ─── */
  _initEnvironment() {
    this._env = createEnvironment({
      scene: this.scene,
      camera: this.camera,
      renderer: this.renderer,
      config: CONFIG,
      isMobile: this._mobile,
    });
  }

  /* ─── Scroll / Timeline ─── */
  _initScroll() {
    const reduced = this._reducedMotion;

    this.lenis = new Lenis({
      lerp: CONFIG.scroll.lerp,
      smoothWheel: reduced ? false : true,
      autoRaf: false,
    });

    this.lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.lagSmoothing(0);

    // Master timeline
    const tl = gsap.timeline({
      paused: true,
      defaults: { ease: 'power2.inOut' },
    });
    this._tl = tl;

    const st = this.state;
    const stages = CONFIG.stages;
    const rig = CONFIG.rig;

    // ── COVER: 0.00 -> 0.16 ──
    const cover = stages[0];
    const coverDur = cover.to - cover.from;
    tl.to(st, { rigLift: 0.5, duration: coverDur * 0.5 }, cover.from);
    tl.to(st, { rigTiltX: rig.readingTiltX, duration: coverDur * 0.6 }, cover.from + coverDur * 0.3);
    tl.to(st, { camElevation: 12 * DEG, duration: coverDur }, cover.from);
    tl.to(st, { landSpanPages: 1.35, landDistMul: 1.0, duration: coverDur }, cover.from);
    tl.to(st, { portSpanPages: 1.08, portFocusX: 0, portDistMul: 1.0, duration: coverDur }, cover.from);

    // ── SPREAD 01: 0.16 -> 0.35 ──
    const s1 = stages[1];
    // Sub-beat 1: Turn (+0.00 to +0.07)
    tl.to(st, { leaf0: 1, duration: 0.07 }, s1.from);
    tl.to(st, { openAmt: 1, duration: 0.07 }, s1.from);
    tl.to(st, { portFocusX: -0.50, portSpanPages: 1.02, portDistMul: 1.0, duration: 0.07 }, s1.from);
    tl.to(st, { landFocusX: 0, landSpanPages: 2.15, landDistMul: 1.0, duration: 0.07 }, s1.from);
    tl.to(st, { camElevation: 8 * DEG, duration: 0.07 }, s1.from);
    // Sub-beat 2: Left-Page Read Hold (+0.07 to +0.11) -> hold still
    // Sub-beat 3: Spine Pan (+0.11 to +0.16)
    tl.to(st, { portFocusX: 0.50, duration: 0.05 }, s1.from + 0.11);
    // Sub-beat 4: Right-Page Read Hold (+0.16 to +0.19) -> hold still

    // ── SPREAD 02: 0.35 -> 0.54 ──
    const s2 = stages[2];
    // Sub-beat 1: Turn (+0.00 to +0.07)
    tl.to(st, { leaf1: 1, duration: 0.07 }, s2.from);
    tl.to(st, { portFocusX: -0.50, portSpanPages: 1.02, portDistMul: 1.0, duration: 0.07 }, s2.from);
    tl.to(st, { camAzimuth: 1.5 * DEG, duration: 0.07 }, s2.from);
    // Sub-beat 2: Left-Page Read Hold (+0.07 to +0.11) -> hold still
    // Sub-beat 3: Spine Pan (+0.11 to +0.16)
    tl.to(st, { portFocusX: 0.50, duration: 0.05 }, s2.from + 0.11);
    tl.to(st, { camAzimuth: 0, duration: 0.05 }, s2.from + 0.11);
    // Sub-beat 4: Right-Page Read Hold (+0.16 to +0.19) -> hold still

    // ── SPREAD 03: 0.54 -> 0.73 ──
    const s3 = stages[3];
    // Sub-beat 1: Turn (+0.00 to +0.07)
    tl.to(st, { leaf2: 1, duration: 0.07 }, s3.from);
    tl.to(st, { portFocusX: -0.50, portSpanPages: 1.02, portDistMul: 1.0, duration: 0.07 }, s3.from);
    tl.to(st, { camAzimuth: -2.0 * DEG, duration: 0.07 }, s3.from);
    // Sub-beat 2: Left-Page Read Hold (+0.07 to +0.11) -> hold still
    // Sub-beat 3: Spine Pan (+0.11 to +0.16)
    tl.to(st, { portFocusX: 0.50, duration: 0.05 }, s3.from + 0.11);
    tl.to(st, { camAzimuth: 0, duration: 0.05 }, s3.from + 0.11);
    // Sub-beat 4: Right-Page Read Hold (+0.16 to +0.19) -> hold still

    // ── CLIMAX: 0.73 -> 0.92 ──
    const s4 = stages[4];
    // Sub-beat 1: Turn (+0.00 to +0.07)
    tl.to(st, { leaf3: 1, duration: 0.07 }, s4.from);
    tl.to(st, { portFocusX: -0.50, portSpanPages: 1.02, portDistMul: 1.0, duration: 0.07 }, s4.from);
    tl.to(st, { landFocusX: 0.35, landSpanPages: 1.6, landDistMul: 1.0, duration: 0.16 }, s4.from);
    tl.to(st, { camElevation: 4 * DEG, camAzimuth: 0, duration: 0.16 }, s4.from);
    // Sub-beat 2: Left-Page Read Hold (+0.07 to +0.11) -> hold still
    // Sub-beat 3: Spine Pan (+0.11 to +0.16) — glides to right page, portSpanPages -> 1.0
    tl.to(st, { portFocusX: 0.50, portSpanPages: 1.0, duration: 0.05 }, s4.from + 0.11);
    // Sub-beat 4: Right-Page Read Hold (+0.16 to +0.19) -> hold still

    // ── HOLD: 0.92 -> 1.00 — empty tween pads duration to exactly 1.0 ──
    const holdStart = s4.to;
    tl.to({}, { duration: CONFIG.scroll.hold }, holdStart);

    // ScrollTrigger
    this._scrollTrigger = ScrollTrigger.create({
      trigger: this.scrollTrack,
      start: 'top top',
      end: 'bottom bottom',
      scrub: CONFIG.scroll.scrub,
      animation: tl,
    });

    // Single ticker
    this._tickerFn = (time, deltaTime) => {
      if (this._disposed) return;
      this.lenis.raf(time * 1000);
      const rawDt = deltaTime / 1000;
      this._tick(Math.min(rawDt, 0.05));
    };
    gsap.ticker.add(this._tickerFn);
  }

  /* ─── Resize ─── */
  _initResize() {
    this._lastW = 0;
    this._lastH = 0;
    this._resizeObserver = new ResizeObserver((entries) => {
      if (this._disposed) return;
      for (const entry of entries) {
        const rect = entry.contentRect;
        const w = Math.round(rect.width);
        const h = Math.round(rect.height);
        if (w === this._lastW && h === this._lastH) return;
        this._lastW = w;
        this._lastH = h;
        const maxDPR = this._mobile ? CONFIG.render.maxDPRMobile : CONFIG.render.maxDPR;
        this.renderer.setSize(w, h, false);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, maxDPR));
        this.camera.aspect = w / (h || 1);
        this.camera.updateProjectionMatrix();
        if (this._env) this._env.resize(w, h, this.camera.aspect);
      }
    });
    this._resizeObserver.observe(this.canvas);
  }

  /* ─── Context lost/restored ─── */
  _initContextHandlers() {
    this._onContextLost = (e) => { e.preventDefault(); };
    this._onContextRestored = () => {
      if (this._disposed) return;
      const maxDPR = this._mobile ? CONFIG.render.maxDPRMobile : CONFIG.render.maxDPR;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, maxDPR));
    };
    this.canvas.addEventListener('webglcontextlost', this._onContextLost);
    this.canvas.addEventListener('webglcontextrestored', this._onContextRestored);
  }

  /* ═══════════════════════════════════════════════════════════════════════════
     Per-Frame Tick
     ═══════════════════════════════════════════════════════════════════════════ */
  _tick(dt) {
    const st = this.state;
    const { W, T_back } = CONFIG.book;
    const H = this._H;
    const N = 4;
    const now = performance.now() * 0.001;

    // ── Smoothed progress ──
    const p = this._tl.progress();

    // ── Idle breathing (muted at rest) ──
    const liftFactor = smoothstepRange(0, 0.5, st.rigLift);
    const idleBob = Math.sin(now * 1.2) * 0.012 * liftFactor;
    const idleSway = Math.sin(now * 0.7) * 0.004 * liftFactor;

    // ── Rig transform ──
    const rx = st.rigTiltX;
    this.rig.rotation.x = rx;
    this.rig.rotation.y = st.rigYaw + idleSway;

    // Desk clearance
    const minY = (H / 2) * Math.abs(Math.cos(rx)) + T_back * Math.abs(Math.sin(rx));
    this.rig.position.y = Math.max(minY, st.rigLift + minY) + idleBob;

    // ── Re-center ──
    this.book.position.x = -(W / 2) * (1 - smoothstep(st.openAmt));

    // ── Update leaves ──
    const leafTs = [st.leaf0, st.leaf1, st.leaf2, st.leaf3];
    for (let i = 0; i < N; i++) {
      const t = leafTs[i];
      if (Math.abs(t - this._leafPrev[i]) < 1e-6) continue;
      this._leafPrev[i] = t;
      this._updateLeaf(i, t);
    }

    // ── Camera (Part C) ──
    this._updateCamera(st, now);

    // ── Matrices for CTA projection ──
    this.book.updateWorldMatrix(true, false);
    this.camera.updateMatrixWorld();

    // ── CTA projection (updates CSS vars before onReachEnd) ──
    this._updateCtaProjection(p);

    // ── Callbacks (emitted after CTA CSS vars are updated so frame 1 never flashes) ──
    if (!this._firstRefreshDone) {
      this._firstRefreshDone = true;
      this._emitCallbacks(p, true);
    } else {
      this._emitCallbacks(p, false);
    }

    // ── Environment ──
    if (this._env) {
      this._env.update({
        dt,
        time: now,
        progress: p,
        rigLift: st.rigLift,
        ctaAmount: this._ctaAmount,
      });
    }

    // ── Render ──
    this.renderer.render(this.scene, this.camera);
  }

  /* ─── Callbacks with labelAt-based switching ─── */
  _emitCallbacks(p, force) {
    let label = CONFIG.stages[0].label;
    for (const s of CONFIG.stages) {
      if (p >= s.labelAt) label = s.label;
    }

    if (force || Math.abs(p - this._lastEmittedP) > 1e-4) {
      this._lastEmittedP = p;
      this._onProgress(p, label);
    }

    const atEnd = p >= CONFIG.scroll.ctaOn;
    const notEnd = p < CONFIG.scroll.ctaOff;
    if (atEnd && this._lastEmittedEnd !== true) {
      this._lastEmittedEnd = true;
      this._onReachEnd(true);
    } else if (notEnd && this._lastEmittedEnd !== false) {
      this._lastEmittedEnd = false;
      this._onReachEnd(false);
    }
  }

  /* ─── Leaf update ─── */
  _updateLeaf(i, t) {
    const leaf = this.leaves[i];
    const { W, stackGap, segments } = CONFIG.book;
    const N = 4;
    const cols = segments.x + 1;
    const rows = segments.y + 1;

    leaf.group.rotation.y = -Math.PI * t;

    const zR = (N - i) * stackGap;
    const zL = (i + 1) * stackGap;
    const zBase = lerp(zR, zL, smoothstep(t)) + CONFIG.curl.lift * Math.sin(Math.PI * t);
    leaf.group.position.z = zBase;

    const A = Math.min(CONFIG.curl.A, 1.0) * (this._reducedMotion ? 0.5 : 1);
    const stiff = CONFIG.curl.stiff[i];
    const p_pow = CONFIG.curl.p;
    const envelope = Math.sin(Math.PI * t);
    const curlAmp = A * stiff * envelope;

    const posAttr = leaf.geom.attributes.position;
    const pos = posAttr.array;
    const orig = leaf.origPos;
    const dx = W / segments.x;

    const colX = new Float32Array(cols);
    const colZ = new Float32Array(cols);
    colX[0] = 0;
    colZ[0] = 0;

    for (let j = 1; j < cols; j++) {
      const xFrac = j / segments.x;
      const phi = curlAmp * Math.pow(xFrac, p_pow);
      colX[j] = colX[j - 1] + dx * Math.cos(phi);
      colZ[j] = colZ[j - 1] - dx * Math.sin(phi);
    }

    for (let r = 0; r < rows; r++) {
      const yNorm = (r / (rows - 1) - 0.5);
      const rowFlex = 0.02 * envelope * Math.sin(Math.PI * yNorm * 2);
      for (let c = 0; c < cols; c++) {
        const idx = (r * cols + c) * 3;
        pos[idx]     = colX[c];
        pos[idx + 1] = orig[idx + 1];
        pos[idx + 2] = colZ[c] + rowFlex;
      }
    }

    posAttr.needsUpdate = true;
    leaf.geom.computeVertexNormals();
  }

  /* ─── Camera (Part C — responsive per-stage framing) ─── */
  _updateCamera(st, now) {
    const { W } = CONFIG.book;
    const H = this._H;
    const fov = CONFIG.camera.fov;
    const aspect = this.camera.aspect;

    // Aspect blend: 0=landscape, 1=portrait
    const b = smoothstepRange(1.15, 0.75, aspect);

    const marginY = CONFIG.camera.marginY;
    const marginX = lerp(CONFIG.camera.marginXLand, CONFIG.camera.marginXPort, b);

    // Blend landscape/portrait channels
    const spanPages = lerp(st.landSpanPages, st.portSpanPages, b);
    const focusX = lerp(st.landFocusX, st.portFocusX, b);
    const distMul = lerp(st.landDistMul, st.portDistMul, b);

    const halfFovTan = Math.tan(fov * 0.5 * DEG);
    const distV = (H * marginY * 0.5) / halfFovTan;
    const distH = (spanPages * W * marginX * 0.5) / (halfFovTan * aspect);
    const dist = distMul * Math.max(distV, distH);

    const elev = st.camElevation;
    const azim = st.camAzimuth;
    const targetX = focusX * W;
    const targetY = this.rig.position.y + st.camTargetY;

    this.camera.position.set(
      targetX + dist * Math.sin(azim) * Math.cos(elev),
      targetY + dist * Math.sin(elev),
      dist * Math.cos(azim) * Math.cos(elev),
    );
    this.camera.lookAt(targetX, targetY, 0);
  }

  /* ─── CTA 3D-to-DOM Projection ─── */
  _updateCtaProjection(p) {
    const shouldShow = p >= CONFIG.scroll.ctaOn;
    const shouldHide = p < CONFIG.scroll.ctaOff;
    const overlay = this._ctaOverlayEl;
    if (!overlay) return;

    // Hysteresis
    if (shouldShow && !this._ctaShowing) {
      this._ctaShowing = true;
      if (this._ctaTween) this._ctaTween.kill();
      this._ctaTween = gsap.to(this, { _ctaAmount: 1, duration: 0.6, ease: 'power2.out' });
    } else if (shouldHide && this._ctaShowing) {
      this._ctaShowing = false;
      if (this._ctaTween) this._ctaTween.kill();
      this._ctaTween = gsap.to(this, { _ctaAmount: 0, duration: 0.4, ease: 'power2.in' });
    }

    if (!this._ctaShowing && this._ctaAmount < 0.01) return;

    // Project CTA_SLOT_RECT corners from book-local space to screen CSS px
    const { W } = CONFIG.book;
    const H = this._H;
    const T = CONFIG.book.T_back;
    const rect = CTA_SLOT_RECT;
    const canvasRect = this.canvas.getBoundingClientRect();
    const cw = canvasRect.width;
    const ch = canvasRect.height;

    // Book-local coordinates of the CTA slot on +Z face of back cover
    // The board is at x∈[0,W], y∈[-H/2,H/2], z=0 (the +Z face is at z=0.002 offset)
    const localZ = 0.002;
    const corners = [
      [rect.x0 * W, (0.5 - rect.y0) * H, localZ],
      [rect.x1 * W, (0.5 - rect.y0) * H, localZ],
      [rect.x0 * W, (0.5 - rect.y1) * H, localZ],
      [rect.x1 * W, (0.5 - rect.y1) * H, localZ],
    ];

    const v = new THREE.Vector3();
    let minSx = Infinity, maxSx = -Infinity, minSy = Infinity, maxSy = -Infinity;

    for (const [lx, ly, lz] of corners) {
      v.set(lx, ly, lz);
      this.book.localToWorld(v);
      v.project(this.camera);

      const sx = (v.x * 0.5 + 0.5) * cw + canvasRect.left;
      const sy = (-v.y * 0.5 + 0.5) * ch + canvasRect.top;
      minSx = Math.min(minSx, sx);
      maxSx = Math.max(maxSx, sx);
      minSy = Math.min(minSy, sy);
      maxSy = Math.max(maxSy, sy);
    }

    const cx = (minSx + maxSx) / 2;
    const cy = (minSy + maxSy) / 2;
    const w = maxSx - minSx;
    const h = maxSy - minSy;

    overlay.style.setProperty('--cta-cx', `${cx}px`);
    overlay.style.setProperty('--cta-cy', `${cy}px`);
    overlay.style.setProperty('--cta-w', `${w}px`);
    overlay.style.setProperty('--cta-h', `${h}px`);
  }

  /* ═══════════════════════════════════════════════════════════════════════════
     Dispose (idempotent)
     ═══════════════════════════════════════════════════════════════════════════ */
  dispose() {
    if (this._disposed) return;
    this._disposed = true;

    // Kill CTA tween
    if (this._ctaTween) {
      this._ctaTween.kill();
      this._ctaTween = null;
    }

    // Kill ScrollTrigger and timeline
    if (this._scrollTrigger) {
      this._scrollTrigger.kill();
      this._scrollTrigger = null;
    }
    if (this._tl) {
      this._tl.kill();
      this._tl = null;
    }

    // Remove ticker
    if (this._tickerFn) {
      gsap.ticker.remove(this._tickerFn);
      this._tickerFn = null;
    }
    gsap.ticker.lagSmoothing(500, 33);

    // Destroy Lenis
    if (this.lenis) {
      this.lenis.destroy();
      this.lenis = null;
    }

    // Disconnect resize observer
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
      this._resizeObserver = null;
    }

    // Context handlers
    if (this._onContextLost) {
      this.canvas.removeEventListener('webglcontextlost', this._onContextLost);
      this._onContextLost = null;
    }
    if (this._onContextRestored) {
      this.canvas.removeEventListener('webglcontextrestored', this._onContextRestored);
      this._onContextRestored = null;
    }

    // Clear CTA CSS vars
    if (this._ctaOverlayEl) {
      this._ctaOverlayEl.style.removeProperty('--cta-cx');
      this._ctaOverlayEl.style.removeProperty('--cta-cy');
      this._ctaOverlayEl.style.removeProperty('--cta-w');
      this._ctaOverlayEl.style.removeProperty('--cta-h');
    }

    // Dev cleanup
    if (import.meta.env.DEV && window.__comic === this) {
      delete window.__comic;
    }

    // Environment
    if (this._env) {
      this._env.dispose();
      this._env = null;
    }

    // Last page
    if (this._lastPageHandle) {
      this._lastPageHandle.dispose();
      this._lastPageHandle = null;
    }
    if (this._lastPageMat) {
      this._lastPageMat.dispose();
      this._lastPageMat = null;
    }

    // Shadow map
    if (this.keyLight && this.keyLight.shadow) {
      this.keyLight.shadow.dispose();
    }

    // Dispose geometries & materials (not the 9 passed textures!)
    for (const geom of this._leafGeometries) geom.dispose();
    for (const leaf of this.leaves) {
      if (leaf.backGeom !== leaf.geom) leaf.backGeom.dispose();
    }
    for (const mat of this._leafMaterials) mat.dispose();

    if (this._boardGeom) this._boardGeom.dispose();
    if (this._boardMaterials) {
      for (const m of this._boardMaterials) {
        if (m && typeof m.dispose === 'function') m.dispose();
      }
    }
    if (this._spineGeom) this._spineGeom.dispose();
    if (this._spineMat) this._spineMat.dispose();

    // Renderer — no forceContextLoss (Vite HMR)
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer = null;
    }
  }
}
