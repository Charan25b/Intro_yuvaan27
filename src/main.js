import './style.css';
import { SITE_CONFIG, PAGE_MANIFEST } from './config.js';
import { loadComicTextures } from './utils/textureLoader.js';
import { ComicBookExperience } from './book/ComicBookExperience.js';

/**
 * Dynamically injects a background prefetch link for the main fest website
 * @param {string} url Target redirect URL
 */
function setupPrefetch(url) {
  if (!url) return;
  try {
    const existing = document.querySelector(`link[rel="prefetch"][href="${url}"]`);
    if (!existing) {
      const link = document.createElement('link');
      link.rel = 'prefetch';
      link.href = url;
      document.head.appendChild(link);
    }
  } catch (err) {
    console.warn('[Yuvaan] Could not inject prefetch link', err);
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
  // 1. Setup prefetch for main fest destination
  setupPrefetch(SITE_CONFIG.redirectUrl);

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

  // 4. Load Textures with Comic-Con Fallback Generator
  let textures = {};
  try {
    textures = await loadComicTextures(PAGE_MANIFEST);
  } catch (err) {
    console.error('[Yuvaan] Texture initialization failed:', err);
  }

  // 5. Initialize Comic Book 3D Experience Stub
  let experience = null;
  try {
    experience = new ComicBookExperience({
      canvas,
      scrollTrack,
      textures,
      onProgress: (progress, stageLabel) => {
        // Update Chapter / Spread Badge
        if (chapterNameEl && chapterNameEl.textContent !== stageLabel) {
          chapterNameEl.textContent = stageLabel;
        }

        // Smoothly fade out scroll hint once user scrolls past 5%
        if (scrollHintEl) {
          if (progress > 0.05) {
            scrollHintEl.classList.add('scroll-hint-hidden');
          } else {
            scrollHintEl.classList.remove('scroll-hint-hidden');
          }
        }
      },
      onReachEnd: (isAtEnd) => {
        // Toggle Center Final CTA Modal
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

  // 6. Clean lifecycle disposal on unload
  window.addEventListener('beforeunload', () => {
    if (experience) {
      experience.dispose();
      experience = null;
    }
  });
}

// Bootstrap application on DOM ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
