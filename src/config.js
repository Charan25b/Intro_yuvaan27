/**
 * Yuvaan '27 — Comic Book Intro Configuration & Page Manifest
 */

export const SITE_CONFIG = {
  redirectUrl: 'https://yuvaan2k27.netlify.app',
  scrollHeightVh: 660,
  scrollHeightMobileVh: 880,
  ctaOn: 0.855,
  ctaOff: 0.83,
  ctaTriggerProgress: 0.855,
};

/**
 * Six-surface manifest (5 image/fallback surfaces + 6th closing cover via lastPage.js):
 *   leaf0 FRONT     -> coverFront  (Front Cover)
 *   leaf0 BACK      -> page1       (THE ORIGIN)
 *   leaf1 FRONT     -> page2       (THE ARENA)
 *   leaf1 BACK      -> page3       (TECH & ART)
 *   backCover +Z    -> page4       (THE CALLOUT)
 *   backCover -Z    -> lastPage.js (BREACH THE RIFT / ENTER THE CHAOS)
 */
export const PAGE_MANIFEST = {
  coverFront: {
    key: 'coverFront',
    url: '/pages/coverFront.jpg',
    title: "YUVAAN '27",
    subtitle: 'THE MULTIVERSE AWAKENS',
  },
  page1: {
    key: 'page1',
    url: '/pages/page1.jpg',
    title: 'THE ORIGIN',
    subtitle: 'WHERE CODE MEETS CHAOS',
  },
  page2: {
    key: 'page2',
    url: '/pages/page2.jpg',
    title: 'THE ARENA',
    subtitle: 'PRO SHOWS & BATTLES',
  },
  page3: {
    key: 'page3',
    url: '/pages/page3.jpg',
    title: 'TECH & ART',
    subtitle: 'HACKATHONS & COSPLAY',
  },
  page4: {
    key: 'page4',
    url: '/pages/page4.jpg',
    title: 'THE CALLOUT',
    subtitle: 'STEP TO THE RIFT',
  },
};
