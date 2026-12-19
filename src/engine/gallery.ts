import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { GALLERY_PHOTOS } from '../data/gallery';
import { prefersReducedMotion } from './env';
import { startScroll, stopScroll } from './scroll';

gsap.registerPlugin(ScrollTrigger);

let galleryAbort: AbortController | null = null;
let galleryCtx: gsap.Context | null = null;

/**
 * Hybrid Lando Norris Continuous-Flow Gallery Engine:
 * - Babak 01: Pinned Horizontal Camera Rail (alternating col+spacer, 0% overlap,
 *             100% full-cohort photos, inner-frame parallax, Kufic contour drift,
 *             scroll-scrubbed Gold Highlight Wipe, velocity micro-skew, live ruler).
 * - Bridge:   Organic curved SVG transition Obsidian -> Warm Paper + split-counter glide.
 * - Babak 02: Staggered 4-Col Chamfered Archive Wall <-> Archive Index + search + Darkroom + Lightbox.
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
  const darkroomBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-darkroom-toggle]'));
  const darkroomLabels = Array.from(root.querySelectorAll<HTMLElement>('[data-darkroom-label]'));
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

  // Rail elements
  const railStage = root.querySelector<HTMLElement>('[data-galeri-rail-stage]');
  const railViewport = root.querySelector<HTMLElement>('[data-galeri-rail-viewport]');
  const railTrack = root.querySelector<HTMLElement>('[data-galeri-rail-track]');
  const railSlots = Array.from(root.querySelectorAll<HTMLElement>('[data-rail-slot]'));
  const railProgressEl = root.querySelector<HTMLElement>('[data-rail-progress]');
  const chapterBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-rail-chapter-btn]'));
  const contourSvg = root.querySelector<HTMLElement>('[data-galeri-contours]');
  const highlightSweep = root.querySelector<HTMLElement>('[data-highlight-sweep] .rail-quote__wipe');
  const archiveHero = root.querySelector<HTMLElement>('[data-archive-hero]');
  const splitNum = root.querySelector<HTMLElement>('[data-archive-split-num]');
  const splitSub = root.querySelector<HTMLElement>('[data-archive-split-sub]');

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
  let railTrigger: ScrollTrigger | null = null;

  const setActiveChapter = (chapterId: number) => {
    chapterBtns.forEach((btn) => {
      const active = Number(btn.dataset.railChapterBtn) === chapterId;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  };

  // =========================================================================
  // BABAK 01 MOTION: PINNED HORIZONTAL CAMERA RAIL + INNER-FRAME PARALLAX
  // =========================================================================
  const getMaxScroll = () => {
    if (!railTrack || !railViewport) return 0;
    return Math.max(0, railTrack.scrollWidth - railViewport.clientWidth);
  };

  if (railStage && railViewport && railTrack && !prefersReducedMotion()) {
    galleryCtx = gsap.context(() => {
      const mm = gsap.matchMedia();

      // Desktop: full pinned horizontal camera rail with inner-frame parallax & color morph bridge
      mm.add('(min-width: 900px)', () => {
        const railImgs = Array.from(railTrack.querySelectorAll<HTMLElement>('[data-rail-img]'));
        const cardFrames = Array.from(railTrack.querySelectorAll<HTMLElement>('.rail-card__frame'));
        const skewSetters = cardFrames.map((el) =>
          gsap.quickTo(el, 'skewX', { duration: 0.45, ease: 'power3.out' })
        );
        let skewResetTimer: number | null = null;

        const railTween = gsap.to(railTrack, {
          x: () => -getMaxScroll(),
          ease: 'none',
          scrollTrigger: {
            trigger: railStage,
            start: 'top top',
            end: () => `+=${Math.max(800, getMaxScroll())}`,
            pin: true,
            scrub: 0.72,
            anticipatePin: 1,
            invalidateOnRefresh: true,
            onRefresh: (self) => {
              railTrigger = self;
            },
            onUpdate: (self) => {
              railTrigger = self;
              if (railProgressEl) {
                railProgressEl.style.transform = `scaleX(${self.progress.toFixed(4)})`;
              }

              // Track active chapter from track scroll offset
              const currentX = self.progress * getMaxScroll();
              const focusX = currentX + railViewport.clientWidth * 0.35;
              let currentChapter = 1;
              for (const slot of railSlots) {
                if (slot.offsetLeft <= focusX) {
                  currentChapter = Number(slot.dataset.chapter || currentChapter);
                }
              }
              setActiveChapter(currentChapter);

              // Subtle velocity micro-skew (clamped ±1.2deg, GPU-only)
              const vel = self.getVelocity();
              const skew = gsap.utils.clamp(-1.2, 1.2, vel / -2400);
              for (let i = 0; i < skewSetters.length; i++) {
                skewSetters[i](skew);
              }
              if (skewResetTimer) window.clearTimeout(skewResetTimer);
              skewResetTimer = window.setTimeout(() => {
                for (let i = 0; i < skewSetters.length; i++) {
                  skewSetters[i](0);
                }
              }, 110);
            },
          },
        });

        railTrigger = railTween.scrollTrigger ?? null;

        // Inner-frame parallax: frames stay locked, photos glide gently inside (never crops wide banners!)
        railImgs.forEach((img) => {
          const card = img.closest<HTMLElement>('[data-rail-card]');
          const isBg = card?.dataset.plane === 'bg';
          gsap.fromTo(
            img,
            { xPercent: isBg ? -2.2 : -3.4 },
            {
              xPercent: isBg ? 2.2 : 3.4,
              ease: 'none',
              scrollTrigger: {
                trigger: card || img,
                containerAnimation: railTween,
                start: 'left right',
                end: 'right left',
                scrub: true,
              },
            }
          );
        });

        // Subtle Kufic contour backdrop drift
        if (contourSvg) {
          gsap.fromTo(
            contourSvg,
            { xPercent: 0 },
            {
              xPercent: -7,
              ease: 'none',
              scrollTrigger: {
                trigger: railStage,
                start: 'top top',
                end: () => `+=${Math.max(800, getMaxScroll())}`,
                scrub: true,
              },
            }
          );
        }

        // Scroll-scrubbed Gold Highlight Wipe on Arabic motto quote slot
        if (highlightSweep) {
          gsap.fromTo(
            highlightSweep,
            { scaleX: 0 },
            {
              scaleX: 1,
              ease: 'none',
              scrollTrigger: {
                trigger: highlightSweep.closest('[data-rail-slot]') || highlightSweep,
                containerAnimation: railTween,
                start: 'left 82%',
                end: 'center 42%',
                scrub: true,
              },
            }
          );
        }

        // Monumental split-counter opposing horizontal glide over curved bridge
        if (archiveHero && splitNum && splitSub) {
          gsap.fromTo(
            splitNum,
            { x: -24 },
            {
              x: 0,
              ease: 'none',
              scrollTrigger: {
                trigger: archiveHero,
                start: 'top bottom',
                end: 'center 58%',
                scrub: 0.7,
              },
            }
          );
          gsap.fromTo(
            splitSub,
            { x: 24 },
            {
              x: 0,
              ease: 'none',
              scrollTrigger: {
                trigger: archiveHero,
                start: 'top bottom',
                end: 'center 58%',
                scrub: 0.7,
              },
            }
          );
        }

        // Clean up skew timer when matchMedia reverts
        return () => {
          railTrigger = null;
          if (skewResetTimer) window.clearTimeout(skewResetTimer);
        };
      });

      // Mobile / Tablet: native snap-scroll progress indicator without hijacking vertical scroll
      mm.add('(max-width: 899px)', () => {
        const onHorizontalScroll = () => {
          const maxX = Math.max(1, railViewport.scrollWidth - railViewport.clientWidth);
          const progress = gsap.utils.clamp(0, 1, railViewport.scrollLeft / maxX);
          if (railProgressEl) {
            railProgressEl.style.transform = `scaleX(${progress.toFixed(4)})`;
          }
          const focusX = railViewport.scrollLeft + railViewport.clientWidth * 0.35;
          let currentChapter = 1;
          for (const slot of railSlots) {
            if (slot.offsetLeft <= focusX) {
              currentChapter = Number(slot.dataset.chapter || currentChapter);
            }
          }
          setActiveChapter(currentChapter);
        };
        railViewport.addEventListener('scroll', onHorizontalScroll, { passive: true, signal });
        if (highlightSweep) {
          gsap.set(highlightSweep, { scaleX: 1 });
        }
        return () => {
          railViewport.removeEventListener('scroll', onHorizontalScroll);
        };
      });
    }, root);
  } else if (highlightSweep) {
    gsap.set(highlightSweep, { scaleX: 1 });
  }

  // Chapter Jump Buttons (Desktop scrolls pinned ScrollTrigger smoothly; Mobile scrolls viewport)
  chapterBtns.forEach((btn) => {
    btn.addEventListener(
      'click',
      () => {
        const chId = Number(btn.dataset.railChapterBtn || 1);
        const targetSlot = railSlots.find((s) => Number(s.dataset.chapter) === chId);
        if (!targetSlot || !railViewport) return;
        setActiveChapter(chId);

        const maxScroll = getMaxScroll();
        if (window.innerWidth >= 900 && railTrigger && maxScroll > 0) {
          const ratio = gsap.utils.clamp(0, 1, Math.max(0, targetSlot.offsetLeft - 48) / maxScroll);
          const destY = railTrigger.start + ratio * (railTrigger.end - railTrigger.start);
          window.scrollTo({ top: destY, behavior: 'smooth' });
        } else {
          railViewport.scrollTo({ left: Math.max(0, targetSlot.offsetLeft - 20), behavior: 'smooth' });
        }
      },
      { signal }
    );
  });

  // =========================================================================
  // BABAK 02 ARCHIVE: FILTERING, SEARCH, PROGRESSIVE BATCHING, VIEW SWITCH
  // =========================================================================
  const syncArchiveView = () => {
    const q = searchQuery.trim().toLowerCase();
    matchingIndices = [];
    let visiblePos = 0;

    wallItems.forEach((el) => {
      const idx = Number(el.dataset.photoIdx || 0);
      const catOk = activeCategory === 'all' || el.dataset.category === activeCategory;
      const textOk = !q || (el.dataset.searchText || '').includes(q);
      const match = el.dataset.cmsHidden !== '1' && catOk && textOk;
      if (match) {
        matchingIndices.push(idx);
        const pos = matchingIndices.length - 1;
        const isHidden = pos >= visibleLimit;
        el.hidden = isHidden;
        if (!isHidden) {
          // Staggered 4-column Hall-of-Fame offset: cols 2 & 4 drop subtly
          const col = visiblePos % 4;
          el.classList.toggle('is-col-even', col === 1 || col === 3);
          visiblePos += 1;
        } else {
          el.classList.remove('is-col-even');
        }
      } else {
        el.hidden = true;
        el.classList.remove('is-col-even');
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

  // Initialize stagger classes immediately on load
  syncArchiveView();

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

  // Darkroom Surface Toggle (syncs BOTH toggle buttons + Header polarity cleanly)
  darkroomBtns.forEach((btn) => {
    btn.addEventListener(
      'click',
      () => {
        const nextDark = root.dataset.surface !== 'dark';
        root.dataset.surface = nextDark ? 'dark' : 'light';
        darkroomBtns.forEach((b) => {
          b.setAttribute('aria-pressed', String(nextDark));
          b.classList.toggle('is-active', nextDark);
        });
        darkroomLabels.forEach((lbl) => {
          lbl.textContent = nextDark ? 'Light Wall' : 'Darkroom';
        });
        if (header) {
          header.classList.toggle('is-over-dark', nextDark);
        }
        window.dispatchEvent(new Event('scroll'));
      },
      { signal }
    );
  });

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
  // FULL-SCREEN LIGHTBOX (WORKS ACROSS BABAK 01 & BABAK 02!)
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
