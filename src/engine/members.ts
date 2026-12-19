import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ease, prefersReducedMotion } from './env';

gsap.registerPlugin(ScrollTrigger);

let membersCtx: gsap.Context | null = null;

/**
 * Interactive engine for the 203 Names Living Monolith on the Homepage:
 * - Scroll-driven staggered band entrance + subtle alternating horizontal parallax drift
 * - 3 real zoom scales (Zoom Out Overview, Editorial, Zoom In Focus)
 * - Optical depth-of-field hover/tap spotlight with neighbor falloff & floating Loupe bar
 * - Instant zero-jump spotlight search across all 203 deduplicated names
 */
export function initMembersWall(): void {
  const wall = document.querySelector<HTMLElement>('[data-members-wall]');
  if (!wall) return;

  membersCtx?.revert();

  const bands = Array.from(wall.querySelectorAll<HTMLElement>('[data-member-band]'));
  const chips = Array.from(wall.querySelectorAll<HTMLButtonElement>('[data-member-chip]'));
  const zoomBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-zoom-btn]'));
  const searchInput = document.querySelector<HTMLInputElement>('[data-member-search]');
  const countEl = document.querySelector<HTMLElement>('[data-member-count]');
  const emptyEl = document.querySelector<HTMLElement>('[data-member-empty]');
  const loupe = document.querySelector<HTMLElement>('[data-member-loupe]');
  const loupeName = document.querySelector<HTMLElement>('[data-loupe-name]');
  const loupeClear = document.querySelector<HTMLButtonElement>('[data-loupe-clear]');

  const defaultLoupeText = 'Arahkan atau sentuh nama';

  let pinnedChip: HTMLButtonElement | null = null;
  let activeHoverChip: HTMLButtonElement | null = null;

  const clearNeighbors = () => {
    chips.forEach((c) => c.classList.remove('is-focused', 'is-neighbor'));
  };

  const renderLoupe = (chip: HTMLButtonElement | null, isPinned: boolean) => {
    if (!loupe || !loupeName || !loupeClear) return;
    if (!chip) {
      loupe.classList.remove('is-active');
      loupeName.textContent = defaultLoupeText;
      loupeClear.hidden = true;
      return;
    }

    const name = chip.dataset.name || '';
    loupe.classList.add('is-active');
    loupeName.textContent = name;
    loupeClear.hidden = !isPinned;
  };

  const highlightChip = (chip: HTMLButtonElement | null, isPinned = false) => {
    clearNeighbors();
    if (!chip) {
      wall.classList.remove('has-focus');
      renderLoupe(null, false);
      return;
    }

    wall.classList.add('has-focus');
    chip.classList.add('is-focused');

    const idx = chips.indexOf(chip);
    if (idx > 0) chips[idx - 1].classList.add('is-neighbor');
    if (idx >= 0 && idx < chips.length - 1) chips[idx + 1].classList.add('is-neighbor');

    renderLoupe(chip, isPinned);
  };

  // Hover, Focus, and Pin interactions
  chips.forEach((chip) => {
    chip.addEventListener('pointerenter', () => {
      activeHoverChip = chip;
      if (!pinnedChip) {
        highlightChip(chip, false);
      } else {
        renderLoupe(chip, true);
      }
    });

    chip.addEventListener('focus', () => {
      if (!pinnedChip) highlightChip(chip, false);
    });

    chip.addEventListener('click', () => {
      if (pinnedChip === chip) {
        pinnedChip.classList.remove('is-pinned');
        pinnedChip = null;
        highlightChip(activeHoverChip, false);
      } else {
        pinnedChip?.classList.remove('is-pinned');
        pinnedChip = chip;
        chip.classList.add('is-pinned');
        highlightChip(chip, true);
      }
    });
  });

  wall.addEventListener('pointerleave', () => {
    activeHoverChip = null;
    if (pinnedChip) {
      highlightChip(pinnedChip, true);
    } else {
      highlightChip(null, false);
    }
  });

  loupeClear?.addEventListener('click', () => {
    if (pinnedChip) {
      pinnedChip.classList.remove('is-pinned');
      pinnedChip = null;
    }
    highlightChip(null, false);
  });

  // 3-Stage Smooth Zoom Switcher (Zoom Out / Editorial / Zoom In)
  zoomBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.zoomBtn || 'editorial';
      if (wall.dataset.zoom === mode) return;

      zoomBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      });

      wall.dataset.zoom = mode;

      if (!prefersReducedMotion()) {
        gsap.fromTo(
          wall,
          { opacity: 0.72, scale: mode === 'overview' ? 1.03 : 0.97 },
          {
            opacity: 1,
            scale: 1,
            duration: 0.55,
            ease: ease.out,
            clearProps: 'transform,opacity',
            onComplete: () => ScrollTrigger.refresh(),
          }
        );
      } else {
        ScrollTrigger.refresh();
      }
    });
  });

  // Instant Spotlight Search (zero layout thrash, dims non-matches, glows matches, glides to match)
  let searchScrollTimer: number | undefined;
  searchInput?.addEventListener('input', () => {
    const q = searchInput.value.trim().toLowerCase();
    window.clearTimeout(searchScrollTimer);

    if (!q) {
      wall.classList.remove('is-searching');
      chips.forEach((c) => c.classList.remove('is-match', 'is-dimmed'));
      if (countEl) {
        countEl.textContent = '';
        countEl.hidden = true;
      }
      if (emptyEl) emptyEl.hidden = true;
      if (!pinnedChip) highlightChip(null, false);
      return;
    }

    wall.classList.add('is-searching');
    let matchCount = 0;
    let firstMatch: HTMLButtonElement | null = null;

    for (const chip of chips) {
      const hit = (chip.dataset.search || '').includes(q);
      chip.classList.toggle('is-match', hit);
      chip.classList.toggle('is-dimmed', !hit);
      if (hit) {
        matchCount += 1;
        if (!firstMatch) firstMatch = chip;
      }
    }

    if (countEl) {
      countEl.textContent = `${matchCount} cocok`;
      countEl.hidden = false;
    }
    if (emptyEl) emptyEl.hidden = matchCount > 0;

    if (firstMatch) {
      renderLoupe(firstMatch, false);
      const targetMatch = firstMatch;
      if (q.length >= 2) {
        searchScrollTimer = window.setTimeout(() => {
          const rect = targetMatch.getBoundingClientRect();
          const inView = rect.top > 96 && rect.bottom < window.innerHeight - 96;
          if (!inView) {
            targetMatch.scrollIntoView({
              behavior: prefersReducedMotion() ? 'auto' : 'smooth',
              block: 'center',
            });
          }
        }, 240);
      }
    } else {
      renderLoupe(null, false);
    }
  });

  // Scroll Choreography: Staggered Wave Entrance + Opposing Band Parallax Drift
  if (prefersReducedMotion()) return;

  membersCtx = gsap.context(() => {
    // 1. Staggered typographic wave entrance when scrolling into the monument
    gsap.fromTo(
      bands,
      { y: 30, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.95,
        stagger: 0.065,
        ease: ease.out,
        scrollTrigger: {
          trigger: wall,
          start: 'top 84%',
          once: true,
        },
      }
    );

    // 2. Subtle opposing horizontal scroll parallax across the 7 typographic bands
    bands.forEach((band) => {
      const dir = Number(band.dataset.bandDir || 1);
      gsap.fromTo(
        band,
        { xPercent: -1.6 * dir },
        {
          xPercent: 1.6 * dir,
          ease: 'none',
          scrollTrigger: {
            trigger: wall,
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.85,
            invalidateOnRefresh: true,
          },
        }
      );
    });
  }, wall);
}
