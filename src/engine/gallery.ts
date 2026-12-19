import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { GALLERY_PHOTOS } from '../data/gallery';
import { prefersReducedMotion } from './env';
import { startScroll, stopScroll } from './scroll';

gsap.registerPlugin(ScrollTrigger);

let galleryAbort: AbortController | null = null;
let galleryCtx: gsap.Context | null = null;

/**
 * 3-Act Mega-Galeri Motion & Archive Engine:
 * - Act 01: Lando Norris Floating Depth Scatter (scroll scrub depth + pointer parallax)
 * - Act 02: MotionSites Dual-Track Kinetic Contact-Sheet Ribbon (CSS GPU belt + scroll velocity nudge)
 * - Act 03: Progressive Batched Exhibition Wall <-> Archive Index + Quick Search + Darkroom + Lightbox
 */
export function initGallery(): void {
  const root = document.querySelector<HTMLElement>('[data-gallery-root]');
  if (!root) return;

  destroyGallery();
  galleryAbort = new AbortController();
  const { signal } = galleryAbort;

  const header = document.querySelector<HTMLElement>('[data-site-header]');
  const viewBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-gallery-view]'));
  const filterBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-gallery-filter]'));
  const searchInput = root.querySelector<HTMLInputElement>('[data-gallery-search]');
  const darkroomBtn = root.querySelector<HTMLButtonElement>('[data-darkroom-toggle]');
  const darkroomLabel = root.querySelector<HTMLElement>('[data-darkroom-label]');
  const countEl = root.querySelector<HTMLElement>('[data-gallery-count]');

  const wallEl = root.querySelector<HTMLElement>('[data-gallery-wall]');
  const indexWrap = root.querySelector<HTMLElement>('[data-gallery-index]');
  const loadMoreWrap = root.querySelector<HTMLElement>('[data-gallery-loadmore-wrap]');
  const loadMoreBtn = root.querySelector<HTMLButtonElement>('[data-gallery-loadmore]');
  const showAllBtn = root.querySelector<HTMLButtonElement>('[data-gallery-showall]');
  const emptyEl = root.querySelector<HTMLElement>('[data-gallery-empty]');

  const wallItems = Array.from(root.querySelectorAll<HTMLElement>('[data-gallery-item]'));
  const indexRows = Array.from(root.querySelectorAll<HTMLElement>('[data-gallery-row]'));
  const previewImg = root.querySelector<HTMLImageElement>('[data-index-preview-img]');
  const previewCap = root.querySelector<HTMLElement>('[data-index-preview-cap]');

  // Lightbox elements
  const lb = document.getElementById('galeri-lightbox');
  const lbImg = lb?.querySelector<HTMLImageElement>('[data-lb-img]');
  const lbTitle = lb?.querySelector<HTMLElement>('[data-lb-title]');
  const lbCaption = lb?.querySelector<HTMLElement>('[data-lb-caption]');
  const lbMeta = lb?.querySelector<HTMLElement>('[data-lb-meta]');
  const lbCode = lb?.querySelector<HTMLElement>('[data-lb-code]');
  const lbCounter = lb?.querySelector<HTMLElement>('[data-lb-counter]');
  const lbClose = lb?.querySelector<HTMLButtonElement>('[data-lb-close]');
  const lbPrev = lb?.querySelector<HTMLButtonElement>('[data-lb-prev]');
  const lbNext = lb?.querySelector<HTMLButtonElement>('[data-lb-next]');
  const lbStage = lb?.querySelector<HTMLElement>('[data-lb-stage]');

  const BATCH_SIZE = Number(root.dataset.initialBatch || 24);
  let activeCategory = 'all';
  let searchQuery = '';
  let visibleLimit = BATCH_SIZE;
  let matchingIndices: number[] = GALLERY_PHOTOS.map((_, i) => i);
  let activePos = 0;
  let lastTrigger: HTMLElement | null = null;
  let touchStartX = 0;

  // =========================================================================
  // ACT 01 MOTION: LANDO NORRIS FLOATING DEPTH SCATTER
  // =========================================================================
  const scatterStage = root.querySelector<HTMLElement>('[data-galeri-scatter]');
  const scatterCards = Array.from(root.querySelectorAll<HTMLElement>('[data-scatter-card]'));

  if (scatterStage && scatterCards.length && !prefersReducedMotion()) {
    galleryCtx = gsap.context(() => {
      const mm = gsap.matchMedia();

      // Desktop: full 3-plane floating vertical scroll counter-drift + gentle pointer depth
      mm.add('(min-width: 900px)', () => {
        scatterCards.forEach((card, i) => {
          const depth = Number(card.dataset.depth || 0.3);
          const travel = Math.round(depth * 220);
          const dir = i % 2 === 0 ? -1 : 1;

          gsap.fromTo(
            card,
            { y: dir * (travel * 0.45) },
            {
              y: -dir * (travel * 0.55),
              ease: 'none',
              scrollTrigger: {
                trigger: scatterStage,
                start: 'top bottom',
                end: 'bottom top',
                scrub: 0.9,
              },
            }
          );
        });

        // Subtle pointer parallax on the inner frame (never fights scroll y on card!)
        const frameSetters = scatterCards.map((card) => {
          const frame = card.querySelector<HTMLElement>('.scatter-card__frame');
          const depth = Number(card.dataset.depth || 0.3);
          return {
            depth,
            xTo: frame ? gsap.quickTo(frame, 'x', { duration: 0.7, ease: 'power3.out' }) : null,
            yTo: frame ? gsap.quickTo(frame, 'y', { duration: 0.7, ease: 'power3.out' }) : null,
          };
        });

        const onPointerMove = (e: PointerEvent) => {
          if (e.pointerType !== 'mouse') return;
          const rect = scatterStage.getBoundingClientRect();
          const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
          const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
          for (const item of frameSetters) {
            item.xTo?.(nx * item.depth * 34);
            item.yTo?.(ny * item.depth * 24);
          }
        };

        const onPointerLeave = () => {
          for (const item of frameSetters) {
            item.xTo?.(0);
            item.yTo?.(0);
          }
        };

        scatterStage.addEventListener('pointermove', onPointerMove, { signal, passive: true });
        scatterStage.addEventListener('pointerleave', onPointerLeave, { signal });
      });

      // Gentle entrance stagger for Act 1 cards
      gsap.from(scatterCards, {
        opacity: 0,
        scale: 0.92,
        duration: 0.85,
        stagger: { amount: 0.55, from: 'center' },
        ease: 'power3.out',
        clearProps: 'opacity,scale',
      });
    }, root);
  }

  // =========================================================================
  // ACT 03 ARCHIVE: FILTERING, SEARCH, PROGRESSIVE BATCHING, VIEW SWITCH
  // =========================================================================
  const syncArchiveView = () => {
    const q = searchQuery.trim().toLowerCase();
    matchingIndices = [];

    wallItems.forEach((el) => {
      const idx = Number(el.dataset.photoIdx || 0);
      const catOk = activeCategory === 'all' || el.dataset.category === activeCategory;
      const textOk = !q || (el.dataset.searchText || '').includes(q);
      const match = catOk && textOk;
      if (match) {
        matchingIndices.push(idx);
        const pos = matchingIndices.length - 1;
        el.hidden = pos >= visibleLimit;
      } else {
        el.hidden = true;
      }
    });

    indexRows.forEach((row) => {
      const catOk = activeCategory === 'all' || row.dataset.category === activeCategory;
      const textOk = !q || (row.dataset.searchText || '').includes(q);
      row.hidden = !(catOk && textOk);
    });

    const totalMatches = matchingIndices.length;
    const shownCount = Math.min(visibleLimit, totalMatches);
    const remaining = Math.max(0, totalMatches - shownCount);
    const isWall = (root.dataset.view || 'wall') === 'wall';

    if (countEl) {
      if (totalMatches === 0) {
        countEl.textContent = '0 bingkai ditemukan';
      } else if (isWall && remaining > 0) {
        countEl.textContent = `Menampilkan ${shownCount} dari ${totalMatches} bingkai`;
      } else {
        countEl.textContent = `${totalMatches} bingkai`;
      }
    }

    if (loadMoreWrap) {
      loadMoreWrap.hidden = !isWall || remaining <= 0;
    }
    if (loadMoreBtn && remaining > 0) {
      const nextStep = Math.min(BATCH_SIZE, remaining);
      loadMoreBtn.textContent = `Muat ${nextStep} foto lagi (tersisa ${remaining})`;
    }
    if (emptyEl) {
      emptyEl.hidden = totalMatches > 0;
    }

    // Update Archive Index preview to first matching frame
    const firstMatch = GALLERY_PHOTOS[matchingIndices[0] ?? 0];
    if (firstMatch && previewImg && previewCap) {
      previewImg.src = firstMatch.srcThumb;
      previewCap.textContent = `${firstMatch.period} · ${firstMatch.location}`;
    }

    ScrollTrigger.refresh();
  };

  // Switch View: Exhibition Wall <-> Archive Index
  viewBtns.forEach((btn) => {
    btn.addEventListener(
      'click',
      () => {
        const view = btn.dataset.galleryView || 'wall';
        root.dataset.view = view;
        viewBtns.forEach((b) => {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', String(active));
        });
        if (wallEl) wallEl.hidden = view !== 'wall';
        if (indexWrap) indexWrap.hidden = view !== 'index';
        syncArchiveView();
      },
      { signal }
    );
  });

  // Darkroom Surface Toggle (syncs Header polarity cleanly across all 3 acts!)
  darkroomBtn?.addEventListener(
    'click',
    () => {
      const nextDark = root.dataset.surface !== 'dark';
      root.dataset.surface = nextDark ? 'dark' : 'light';
      darkroomBtn.setAttribute('aria-pressed', String(nextDark));
      darkroomBtn.classList.toggle('is-active', nextDark);
      if (darkroomLabel) darkroomLabel.textContent = nextDark ? 'Light Wall' : 'Darkroom';
      if (header) {
        header.classList.toggle('is-over-dark', nextDark);
      }
    },
    { signal }
  );

  // Category Filters
  filterBtns.forEach((btn) => {
    btn.addEventListener(
      'click',
      () => {
        activeCategory = btn.dataset.galleryFilter || 'all';
        visibleLimit = BATCH_SIZE;
        filterBtns.forEach((b) => {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', String(active));
        });
        syncArchiveView();
      },
      { signal }
    );
  });

  // Quick Search
  searchInput?.addEventListener(
    'input',
    () => {
      searchQuery = searchInput.value;
      visibleLimit = BATCH_SIZE;
      syncArchiveView();
    },
    { signal }
  );

  // Progressive Load More / Show All
  loadMoreBtn?.addEventListener(
    'click',
    () => {
      visibleLimit += BATCH_SIZE;
      syncArchiveView();
    },
    { signal }
  );

  showAllBtn?.addEventListener(
    'click',
    () => {
      visibleLimit = GALLERY_PHOTOS.length;
      syncArchiveView();
    },
    { signal }
  );

  // Archive Index Hover Preview
  root.querySelectorAll<HTMLButtonElement>('.galeri-index-row').forEach((rowBtn) => {
    const updatePreview = () => {
      if (previewImg && rowBtn.dataset.previewSrc) {
        previewImg.src = rowBtn.dataset.previewSrc;
      }
      if (previewCap && rowBtn.dataset.previewCap) {
        previewCap.textContent = rowBtn.dataset.previewCap;
      }
    };
    rowBtn.addEventListener('pointerenter', updatePreview, { signal });
    rowBtn.addEventListener('focus', updatePreview, { signal });
  });

  // =========================================================================
  // FULL-SCREEN LIGHTBOX (WORKS ACROSS ALL 3 ACTS!)
  // =========================================================================
  let lbPool: number[] = GALLERY_PHOTOS.map((_, i) => i);

  const renderLightbox = () => {
    const photoIdx = lbPool[activePos] ?? 0;
    const photo = GALLERY_PHOTOS[photoIdx];
    if (!photo) return;

    if (lbImg) {
      lbImg.src = photo.src; // Crisp 1280w WebP loaded ONLY when opened!
      lbImg.alt = `${photo.title} · ${photo.location}`;
    }
    if (lbTitle) lbTitle.textContent = photo.title;
    if (lbCaption) lbCaption.textContent = photo.caption;
    if (lbMeta) lbMeta.textContent = `${photo.categoryLabel} · ${photo.period} · ${photo.location}`;
    if (lbCode) lbCode.textContent = photo.code;
    if (lbCounter) {
      lbCounter.textContent = `${String(activePos + 1).padStart(3, '0')} / ${String(
        lbPool.length
      ).padStart(3, '0')}`;
    }
  };

  const openLightbox = (photoIdx: number, trigger?: HTMLElement | null) => {
    if (!lb) return;
    lastTrigger = trigger ?? (document.activeElement as HTMLElement | null);

    // If clicked inside filtered archive and photo is in matchingIndices, cycle filtered subset;
    // otherwise cycle entire 151-photo collection seamlessly!
    const inFiltered = matchingIndices.includes(photoIdx);
    lbPool = inFiltered && matchingIndices.length > 0 ? matchingIndices : GALLERY_PHOTOS.map((_, i) => i);
    const pos = lbPool.indexOf(photoIdx);
    activePos = pos >= 0 ? pos : 0;

    renderLightbox();
    lb.inert = false;
    lb.classList.add('is-open');
    lb.setAttribute('aria-hidden', 'false');
    stopScroll();
    lbClose?.focus({ preventScroll: true });
  };

  const closeLightbox = () => {
    if (!lb) return;
    lb.classList.remove('is-open');
    lb.setAttribute('aria-hidden', 'true');
    lb.inert = true;
    startScroll();
    lastTrigger?.focus({ preventScroll: true });
  };

  const stepLightbox = (delta: number) => {
    if (!lbPool.length) return;
    activePos = (activePos + delta + lbPool.length) % lbPool.length;
    renderLightbox();
  };

  // Single delegated click handler for all [data-open-lightbox] triggers across Acts 1, 2 & 3!
  root.addEventListener(
    'click',
    (e) => {
      const trigger = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-open-lightbox]');
      if (!trigger) return;
      const idx = Number(trigger.dataset.openLightbox || 0);
      openLightbox(idx, trigger);
    },
    { signal }
  );

  lbClose?.addEventListener('click', closeLightbox, { signal });
  lbPrev?.addEventListener('click', () => stepLightbox(-1), { signal });
  lbNext?.addEventListener('click', () => stepLightbox(1), { signal });

  lbStage?.addEventListener(
    'click',
    (e) => {
      if (e.target === lbStage) closeLightbox();
    },
    { signal }
  );

  lbStage?.addEventListener(
    'touchstart',
    (e) => {
      touchStartX = e.changedTouches[0]?.clientX ?? 0;
    },
    { signal, passive: true }
  );

  lbStage?.addEventListener(
    'touchend',
    (e) => {
      const dx = (e.changedTouches[0]?.clientX ?? 0) - touchStartX;
      if (Math.abs(dx) > 48) {
        stepLightbox(dx < 0 ? 1 : -1);
      }
    },
    { signal, passive: true }
  );

  window.addEventListener(
    'keydown',
    (e) => {
      if (!lb?.classList.contains('is-open')) return;
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowRight') stepLightbox(1);
      if (e.key === 'ArrowLeft') stepLightbox(-1);
    },
    { signal }
  );
}

export function destroyGallery(): void {
  const header = document.querySelector<HTMLElement>('[data-site-header]');
  header?.classList.remove('is-over-dark');
  galleryCtx?.revert();
  galleryCtx = null;
  galleryAbort?.abort();
  galleryAbort = null;
}
