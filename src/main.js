import './style.css';
import { SITE_CONFIG, PAGE_MANIFEST } from './config.js';
import { loadComicTexturesProgressive } from './utils/textureLoader.js';
import { ComicBookExperience } from './book/ComicBookExperience.js';

/**
 * Dynamically injects a dns-prefetch hint for the main fest website without triggering CORS preloads
 * @param {string} url Target redirect URL
 */
function setupPrefetch(url) {
  if (!url) return;
  try {
    const origin = new URL(url).origin;
    const existing = document.querySelector(`link[rel="dns-prefetch"][href="${origin}"]`);
    if (!existing) {
      const link = document.createElement('link');
      link.rel = 'dns-prefetch';
      link.href = origin;
      document.head.appendChild(link);
    }
  } catch (err) {
    console.warn('[Yuvaan] Could not inject dns-prefetch link', err);
  }
}

/**
 * Executes festival gateway redirect with session tracking
 */
function navigateToMainFest() {
  try {
    sessionStorage.setItem('yuvaan_intro_seen', 'true');
  } catch (err) {
    console.warn('[Yuvaan] sessionStorage write failed', err);
  }
  window.location.href = SITE_CONFIG.redirectUrl;
}

/**
 * Initializes the Comic Gateway UI & WebGL Experience
 */
async function init() {
  // 1. Setup dns-prefetch & scroll track heights from single-source config
  setupPrefetch(SITE_CONFIG.redirectUrl);
  document.documentElement.style.setProperty('--scroll-height-vh', `${SITE_CONFIG.scrollHeightVh}vh`);
  document.documentElement.style.setProperty('--scroll-height-mobile-vh', `${SITE_CONFIG.scrollHeightMobileVh}vh`);

  // 2. DOM Elements
  const canvas = document.getElementById('webgl-canvas');
  const scrollTrack = document.getElementById('scroll-track');
  const skipBtn = document.getElementById('skip-btn');
  const enterChaosBtn = document.getElementById('enter-chaos-btn');
  const chapterNameEl = document.getElementById('chapter-name');
  const scrollHintEl = document.getElementById('scroll-hint');
  const ctaOverlayEl = document.getElementById('cta-overlay');

  // 3. Bind Navigation Buttons
  if (skipBtn) {
    skipBtn.addEventListener('click', navigateToMainFest);
  }
  if (enterChaosBtn) {
    enterChaosBtn.addEventListener('click', navigateToMainFest);
  }

  // 4. Progressive loading: mount room + coverFront immediately, then stream remaining pages
  const tStart = performance.now();
  let disposed = false;
  let experience = null;
  const ownedTextures = [];

  let firstCover = null;
  let allDonePromise = Promise.resolve({});
  try {
    const loaderHandle = await loadComicTexturesProgressive(PAGE_MANIFEST, {
      isCancelled: () => disposed,
      onTexture: (key, tex) => {
        ownedTextures.push(tex);
        if (experience && typeof experience.setPageTexture === 'function') {
          experience.setPageTexture(key, tex);
        }
      },
    });
    firstCover = loaderHandle.coverFront;
    allDonePromise = loaderHandle.done;
  } catch (err) {
    console.error('[Yuvaan] Cover texture initialization failed:', err);
  }

  // 5. Initialize Comic Book 3D Experience with coverFront right away (room renders immediately)
  const initialTextures = firstCover ? { coverFront: firstCover } : {};
  try {
    experience = new ComicBookExperience({
      canvas,
      scrollTrack,
      textures: initialTextures,
      startTimeMs: tStart,
      onProgress: (progress, stageLabel) => {
        if (chapterNameEl && chapterNameEl.textContent !== stageLabel) {
          chapterNameEl.textContent = stageLabel;
        }
        if (scrollHintEl) {
          if (progress > 0.05) {
            scrollHintEl.classList.add('scroll-hint-hidden');
          } else {
            scrollHintEl.classList.remove('scroll-hint-hidden');
          }
        }
      },
      onReachEnd: (isAtEnd) => {
        if (ctaOverlayEl) {
          if (isAtEnd) {
            ctaOverlayEl.classList.add('active');
            ctaOverlayEl.setAttribute('aria-hidden', 'false');
          } else {
            ctaOverlayEl.classList.remove('active');
            ctaOverlayEl.setAttribute('aria-hidden', 'true');
          }
        }
      },
    });
  } catch (err) {
    console.error('[Yuvaan] Error initializing ComicBookExperience:', err);
  }

  // Track completion time once all subsequent surfaces finish streaming in
  allDonePromise.then(() => {
    if (disposed || !experience) return;
    const allTexturesMs = Math.round(performance.now() - tStart);
    if (typeof experience.markAllTexturesReady === 'function') {
      experience.markAllTexturesReady(allTexturesMs);
    }
  }).catch(() => {});

  // 6. Clean lifecycle disposal on unload (including caller-owned textures)
  window.addEventListener('beforeunload', () => {
    disposed = true;
    if (experience) {
      experience.dispose();
      experience = null;
    }
    for (const tex of ownedTextures) {
      tex?.dispose?.();
    }
    ownedTextures.length = 0;
  });
}

// Bootstrap application on DOM ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
