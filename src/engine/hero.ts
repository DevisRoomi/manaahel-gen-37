import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ease, prefersReducedMotion } from './env';

gsap.registerPlugin(ScrollTrigger);

let heroCtx: gsap.Context | null = null;
let idleTicker: ((t: number) => void) | null = null;
let polarityAbort: AbortController | null = null;
let polarityRefreshFn: (() => void) | null = null;

export function destroyHeroMotion(): void {
  heroCtx?.revert();
  heroCtx = null;
  if (idleTicker) {
    gsap.ticker.remove(idleTicker);
    idleTicker = null;
  }
  polarityAbort?.abort();
  polarityAbort = null;
  if (polarityRefreshFn) {
    ScrollTrigger.removeEventListener('refresh', polarityRefreshFn);
    polarityRefreshFn = null;
  }
}

/**
 * Plays the Hero intro sequence synchronized to the Preloader curtain lift.
 */
export function playHeroIntro(): void {
  const hero = document.getElementById('hero');
  if (!hero) return;

  if (prefersReducedMotion()) {
    gsap.set('[data-intro-line], [data-intro-fade]', { clearProps: 'all' });
    return;
  }

  const lines = hero.querySelectorAll<HTMLElement>('[data-intro-line]');
  const fades = hero.querySelectorAll<HTMLElement>('[data-intro-fade]');
  const bg = hero.querySelector<HTMLElement>('[data-hero-bg]');
  const header = document.querySelector<HTMLElement>('[data-site-header]');

  const tl = gsap.timeline({ defaults: { overwrite: 'auto' } });

  if (header) {
    tl.fromTo(
      header,
      { y: -14, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.72, ease: ease.out },
      0.06
    );
  }

  if (bg) {
    tl.fromTo(
      bg,
      { scale: 1.12 },
      { scale: 1.0, duration: 1.5, ease: ease.out },
      0
    );
  }

  if (lines.length) {
    tl.fromTo(
      lines,
      { yPercent: 108, opacity: 1 },
      {
        yPercent: 0,
        opacity: 1,
        duration: 1.05,
        stagger: 0.09,
        ease: ease.out,
      },
      0.1
    );
  }

  if (fades.length) {
    tl.fromTo(
      fades,
      { y: 20, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.85,
        stagger: 0.07,
        ease: ease.out,
      },
      0.3
    );
  }
}

/**
 * Wires multi-layer scroll parallax, arch portal expansion, kinetic ribbon,
 * adaptive dark/light header polarity across all sections, and single-clock idle breathing.
 */
export function initHeroMotion(): void {
  destroyHeroMotion();

  const header = document.querySelector<HTMLElement>('[data-site-header]');
  const heroEl = document.getElementById('hero');
  const darkSurfaces = Array.from(document.querySelectorAll<HTMLElement>('[data-dark-surface]'));
  const heroVideo = document.querySelector<HTMLVideoElement>('[data-hero-video]');

  // Shared abort controller for header polarity + resilient mobile video autoplay retries
  polarityAbort = new AbortController();
  const { signal } = polarityAbort;

  // Resilient autoplay for mobile browsers & in-app WebViews (WhatsApp/IG)
  if (heroVideo) {
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    const isSaveData = Boolean(conn?.saveData);
    heroVideo.muted = true;
    heroVideo.defaultMuted = true;
    heroVideo.playsInline = true;
    heroVideo.setAttribute('playsinline', '');
    heroVideo.setAttribute('webkit-playsinline', '');

    const attemptPlay = () => {
      if (isSaveData || prefersReducedMotion() || !heroVideo.paused) return;
      const p = heroVideo.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          // OS Low Power Mode or strict WebView may block autoplay; poster stays visible cleanly
        });
      }
    };

    if (!isSaveData && !prefersReducedMotion()) {
      attemptPlay();
      heroVideo.addEventListener('canplay', attemptPlay, { once: true, signal });
      window.addEventListener('pointerdown', attemptPlay, { once: true, passive: true, signal });
      window.addEventListener('touchstart', attemptPlay, { once: true, passive: true, signal });
      document.addEventListener(
        'visibilitychange',
        () => {
          if (!document.hidden) attemptPlay();
        },
        { signal }
      );
    }
  }

  // Adaptive Header Polarity: transparent glass over Hero video, frosted obsidian over dark sections, light over paper
  if (header) {
    const syncHeaderPolarity = () => {
      const probeY = 36;
      const heroRect = heroEl?.getBoundingClientRect();
      const overHero = !!(heroRect && heroRect.top <= probeY && heroRect.bottom >= probeY);
      const galleryDark = !!document.querySelector('[data-gallery-root][data-surface="dark"]');
      const overOtherDark =
        !overHero &&
        (galleryDark ||
          darkSurfaces.some((el) => {
            if (el === heroEl) return false;
            const r = el.getBoundingClientRect();
            return r.top <= probeY && r.bottom >= probeY;
          }));
      header.classList.toggle('is-over-hero', overHero);
      header.classList.toggle('is-over-dark', overOtherDark);
    };

    polarityRefreshFn = syncHeaderPolarity;
    syncHeaderPolarity();
    window.addEventListener('scroll', syncHeaderPolarity, { passive: true, signal });
    window.addEventListener('resize', syncHeaderPolarity, { passive: true, signal });
    ScrollTrigger.addEventListener('refresh', syncHeaderPolarity);
    ScrollTrigger.create({
      start: 0,
      end: 'max',
      onUpdate: syncHeaderPolarity,
    });
  }

  if (prefersReducedMotion()) return;

  heroCtx = gsap.context(() => {
    // 1. Multi-layer Hero Parallax (Video recedes, Watermark drifts, Foreground rises)
    const heroBg = document.querySelector<HTMLElement>('[data-hero-bg]');
    const heroWatermark = document.querySelector<HTMLElement>('[data-hero-watermark]');
    const heroFg = document.querySelector<HTMLElement>('[data-hero-foreground]');

    if (heroEl && heroBg) {
      gsap.to(heroBg, {
        yPercent: 22,
        scale: 1.09,
        ease: 'none',
        scrollTrigger: {
          trigger: heroEl,
          start: 'top top',
          end: 'bottom top',
          scrub: true,
          invalidateOnRefresh: true,
        },
      });
    }

    if (heroEl && heroWatermark) {
      gsap.to(heroWatermark, {
        yPercent: -24,
        rotation: 4,
        ease: 'none',
        scrollTrigger: {
          trigger: heroEl,
          start: 'top top',
          end: 'bottom top',
          scrub: true,
          invalidateOnRefresh: true,
        },
      });
    }

    if (heroEl && heroFg) {
      gsap.to(heroFg, {
        yPercent: -18,
        opacity: 0.2,
        ease: 'none',
        scrollTrigger: {
          trigger: heroEl,
          start: 'top top',
          end: 'bottom top',
          scrub: true,
          invalidateOnRefresh: true,
        },
      });
    }

    // 2. Kinetic background typographic ribbon gliding horizontally on scroll
    const ribbonTrack = document.querySelector<HTMLElement>('[data-ribbon-track]');
    const stageEl = document.getElementById('opening-plates');
    if (ribbonTrack && stageEl) {
      gsap.fromTo(
        ribbonTrack,
        { xPercent: 8 },
        {
          xPercent: -24,
          ease: 'none',
          scrollTrigger: {
            trigger: stageEl,
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.8,
            invalidateOnRefresh: true,
          },
        }
      );
    }

    // 3. Moorish Arch Portal smoothly widens into full editorial plate on scroll
    const archPortal = document.querySelector<HTMLElement>('[data-arch-portal]');
    const archFrame = document.querySelector<HTMLElement>('[data-arch-frame]');
    const archImg = document.querySelector<HTMLElement>('[data-arch-img]');
    if (archPortal && archFrame && archImg) {
      gsap.fromTo(
        archFrame,
        {
          borderTopLeftRadius: '460px',
          borderTopRightRadius: '460px',
          scale: 0.88,
        },
        {
          borderTopLeftRadius: '20px',
          borderTopRightRadius: '20px',
          scale: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: archPortal,
            start: 'top 92%',
            end: 'top 18%',
            scrub: 0.65,
            invalidateOnRefresh: true,
          },
        }
      );

      gsap.fromTo(
        archImg,
        { yPercent: -8, scale: 1.12 },
        {
          yPercent: 8,
          scale: 1.0,
          ease: 'none',
          scrollTrigger: {
            trigger: archPortal,
            start: 'top bottom',
            end: 'bottom top',
            scrub: true,
            invalidateOnRefresh: true,
          },
        }
      );
    }

    // 4. Counter-Parallax Organic Plates across Hero, Identity, and Academy
    document.querySelectorAll<HTMLElement>('[data-parallax-card]').forEach((card) => {
      const speed = Number(card.dataset.parallaxCard || 0);
      const img = card.querySelector<HTMLElement>('[data-parallax-img]');

      gsap.fromTo(
        card,
        { yPercent: -speed * 0.45, opacity: 0.92 },
        {
          yPercent: speed * 0.75,
          opacity: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: card,
            start: 'top bottom',
            end: 'bottom top',
            scrub: true,
            invalidateOnRefresh: true,
          },
        }
      );

      if (img) {
        gsap.fromTo(
          img,
          { yPercent: -7, scale: 1.1 },
          {
            yPercent: 7,
            scale: 1.02,
            ease: 'none',
            scrollTrigger: {
              trigger: card,
              start: 'top bottom',
              end: 'bottom top',
              scrub: true,
              invalidateOnRefresh: true,
            },
          }
        );
      }
    });

    // 5. Calm editorial section reveals
    document.querySelectorAll<HTMLElement>('[data-reveal="up"]').forEach((el) => {
      gsap.fromTo(
        el,
        { y: 26, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.9,
          ease: ease.out,
          scrollTrigger: {
            trigger: el,
            start: 'top 88%',
            once: true,
          },
        }
      );
    });

    // 6. Single-clock idle breathing on Hero scroll cue
    const cueBar = document.querySelector<HTMLElement>('[data-scroll-cue-bar]');
    if (cueBar && heroEl) {
      let heroActive = true;
      ScrollTrigger.create({
        trigger: heroEl,
        start: 'top bottom',
        end: 'bottom top',
        onToggle: (self) => {
          heroActive = self.isActive;
        },
      });

      idleTicker = (time: number) => {
        if (!heroActive) return;
        const cycle = (time * 0.42) % 1;
        const eased = 1 - Math.pow(1 - cycle, 3);
        const y = -100 + eased * 200;
        cueBar.style.transform = `translate3d(0, ${y.toFixed(2)}%, 0)`;
      };
      gsap.ticker.add(idleTicker);
    }
  });
}
