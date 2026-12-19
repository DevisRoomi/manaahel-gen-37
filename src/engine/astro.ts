import { bootPage, cleanupPage } from './index';
import { curtainEnter, curtainLeave } from './transition';
import { prefersReducedMotion } from './env';

let started = false;
let navigating = false;

function syncFlags(): void {
  document.documentElement.classList.add('js');
  if (!prefersReducedMotion()) {
    document.documentElement.classList.add('motion');
  } else {
    document.documentElement.classList.remove('motion');
  }
}

/**
 * Astro ClientRouter adapter:
 * - Overlaps GSAP curtain leave() with Astro's async page fetch (zero added latency)
 * - Cleans up all GSAP contexts & listeners on astro:before-swap
 * - Restores flags & boots new route on astro:page-load, then opens the curtain
 */
export function startAstroEngine(): void {
  if (started) return;
  started = true;

  document.addEventListener('astro:before-preparation', (ev) => {
    const e = ev as Event & { loader: () => Promise<void> };
    navigating = true;
    const origLoader = e.loader;
    e.loader = async () => {
      await Promise.all([curtainLeave(), origLoader()]);
    };
  });

  document.addEventListener('astro:before-swap', () => {
    cleanupPage();
  });

  document.addEventListener('astro:after-swap', () => {
    syncFlags();
    document.documentElement.classList.add('is-loaded');
    window.scrollTo(0, 0);
  });

  document.addEventListener('astro:page-load', () => {
    if (!navigating) return;
    navigating = false;
    bootPage({ isFirstLoad: false });
    curtainEnter();
  });

  // Initial client boot
  syncFlags();
  bootPage({ isFirstLoad: true });
}
