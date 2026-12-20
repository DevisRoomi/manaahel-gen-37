import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { initScroll, scrollToTarget, startScroll } from './scroll';
import { runPreloader } from './preloader';
import { destroyHeroMotion, initHeroMotion, playHeroIntro } from './hero';
import { initMembersWall } from './members';
import { destroyAcademyMotion, initAcademyMotion } from './academy';
import { destroyMarket, initMarket } from './market';
import { destroyInfo, initInfo } from './info';
import { destroyGallery, initGallery } from './gallery';
import { destroyKarya, initKarya } from './karya';
import { destroyPendataan, initPendataan } from './pendataan';
import { destroyAdmin, initAdmin } from './admin';
import { syncPublicCms } from './cms-sync';
import { prefersReducedMotion } from './env';

const INTRO_KEY = 'mnhl_intro_seen_v1';
let navAbort: AbortController | null = null;

/**
 * Reverts page-level GSAP / ScrollTrigger effects and DOM listeners prior to Astro swap.
 */
export function cleanupPage(): void {
  navAbort?.abort();
  navAbort = null;
  destroyHeroMotion();
  destroyAcademyMotion();
  destroyMarket();
  destroyInfo();
  destroyGallery();
  destroyKarya();
  destroyPendataan();
  destroyAdmin();
  ScrollTrigger.getAll().forEach((st) => st.kill());
  document.body.classList.remove('is-locked');
}

/**
 * Initializes all interactive modules present on the currently mounted route.
 */
export function bootPage(options: { isFirstLoad?: boolean } = {}): void {
  const { isFirstLoad = false } = options;

  initScroll();
  initHeroMotion();
  initMembersWall();
  initAcademyMotion();
  initMarket();
  initInfo();
  initGallery();
  initKarya();
  initPendataan();
  initAdmin();
  void syncPublicCms();

  navAbort?.abort();
  navAbort = new AbortController();
  const { signal } = navAbort;

  // Smooth anchor scrolling within current page
  document.querySelectorAll<HTMLElement>('[data-scroll-to]').forEach((trigger) => {
    trigger.addEventListener(
      'click',
      (e) => {
        const target = trigger.getAttribute('data-scroll-to');
        if (!target || !target.startsWith('#')) return;
        const el = document.querySelector(target);
        if (!el) return;
        e.preventDefault();
        scrollToTarget(target);
      },
      { signal }
    );
  });

  // Portal Index floating hover preview (Homepage -> Galeri / Academy / Karya / Market)
  const portal = document.querySelector<HTMLElement>('[data-portal-index]');
  if (portal) {
    const previewImg = portal.querySelector<HTMLImageElement>('[data-portal-preview-img]');
    const previewCap = portal.querySelector<HTMLElement>('[data-portal-preview-cap]');
    const rows = Array.from(portal.querySelectorAll<HTMLElement>('[data-portal-row]'));

    const setActiveRow = (row: HTMLElement) => {
      rows.forEach((r) => r.classList.toggle('is-active', r === row));
      if (previewImg && row.dataset.preview) {
        previewImg.src = row.dataset.preview;
        previewImg.alt = row.dataset.previewAlt || '';
      }
      if (previewCap && row.dataset.previewCap) {
        previewCap.textContent = row.dataset.previewCap;
      }
    };

    rows.forEach((row) => {
      row.addEventListener('pointerenter', () => setActiveRow(row), { signal });
      row.addEventListener('focus', () => setActiveRow(row), { signal });
    });
  }

  // Mobile navigation drawer
  const toggle = document.querySelector<HTMLButtonElement>('[data-nav-toggle]');
  const drawer = document.getElementById('mobile-drawer');
  if (toggle && drawer) {
    const closeDrawer = () => {
      toggle.setAttribute('aria-expanded', 'false');
      drawer.setAttribute('aria-hidden', 'true');
      drawer.classList.remove('is-open');
      document.body.classList.remove('is-locked');
    };

    toggle.addEventListener(
      'click',
      () => {
        const open = toggle.getAttribute('aria-expanded') === 'true';
        if (open) {
          closeDrawer();
        } else {
          toggle.setAttribute('aria-expanded', 'true');
          drawer.setAttribute('aria-hidden', 'false');
          drawer.classList.add('is-open');
          document.body.classList.add('is-locked');
        }
      },
      { signal }
    );

    drawer.querySelectorAll('a, button').forEach((item) => {
      item.addEventListener('click', closeDrawer, { signal });
    });

    window.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Escape' && drawer.classList.contains('is-open')) {
          closeDrawer();
          toggle.focus();
        }
      },
      { signal }
    );
  }

  // Wire Replay Intro trigger (available in footer on any route that includes #preloader)
  document.querySelectorAll<HTMLElement>('[data-replay-intro]').forEach((btn) => {
    btn.addEventListener(
      'click',
      () => {
        scrollToTarget(0);
        runPreloader({
          onCurtainLift: () => playHeroIntro(),
        });
      },
      { signal }
    );
  });

  // Preloader policy: play automatically ONLY on first load of the Home route in a session
  const preloaderEl = document.getElementById('preloader');
  const isHome = window.location.pathname === '/' || window.location.pathname === '/index.html';
  const alreadySeen = sessionStorage.getItem(INTRO_KEY) === '1';

  if (isFirstLoad && isHome && preloaderEl && !alreadySeen && !prefersReducedMotion()) {
    const ready =
      typeof document.fonts?.ready !== 'undefined'
        ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 420))])
        : Promise.resolve();

    ready.then(() => {
      sessionStorage.setItem(INTRO_KEY, '1');
      runPreloader({
        onCurtainLift: () => playHeroIntro(),
      });
    });
  } else {
    document.documentElement.classList.add('is-loaded');
    if (preloaderEl) {
      preloaderEl.style.display = 'none';
      preloaderEl.setAttribute('aria-hidden', 'true');
    }
    startScroll();
    if (isHome) {
      playHeroIntro();
    }
  }
}
