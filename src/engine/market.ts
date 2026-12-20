import { MARKET_PRODUCTS, type MarketProduct } from '../data/market';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { startScroll, stopScroll } from './scroll';

let marketAbort: AbortController | null = null;

/**
 * Interactive engine for /market (Arsip Konsep 3726):
 * - Category filter pills
 * - In-card colorway swatch switcher (preview Putih Kertas <-> Hitam Obsidian)
 * - Slide-out Concept Detail Drawer (read-only concept view; zero prices or ordering CTAs)
 */
export function initMarket(): void {
  const root = document.querySelector<HTMLElement>('[data-market-root]');
  if (!root) return;

  marketAbort?.abort();
  marketAbort = new AbortController();
  const { signal } = marketAbort;

  const filterBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-market-filter]'));
  const cards = Array.from(root.querySelectorAll<HTMLElement>('[data-product-card]'));

  // Drawer elements
  const drawer = document.getElementById('market-drawer');
  const backdrop = document.querySelector<HTMLElement>('[data-drawer-backdrop]');
  const closeBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-drawer-close]'));

  const dContent = drawer?.querySelector<HTMLElement>('.market-drawer__content');
  const dMedia = drawer?.querySelector<HTMLElement>('.market-drawer__media');
  const dImg = drawer?.querySelector<HTMLImageElement>('[data-drawer-img]');
  const dCode = drawer?.querySelector<HTMLElement>('[data-drawer-code]');
  const dBadge = drawer?.querySelector<HTMLElement>('[data-drawer-badge]');
  const dTitle = drawer?.querySelector<HTMLElement>('[data-drawer-title]');
  const dStatus = drawer?.querySelector<HTMLElement>('[data-drawer-status]');
  const dDesc = drawer?.querySelector<HTMLElement>('[data-drawer-desc]');
  const dSpecs = drawer?.querySelector<HTMLElement>('[data-drawer-specs]');
  const dColorsWrap = drawer?.querySelector<HTMLElement>('[data-drawer-colors-wrap]');
  const dColors = drawer?.querySelector<HTMLElement>('[data-drawer-colors]');
  const dSizes = drawer?.querySelector<HTMLElement>('[data-drawer-sizes]');

  let currentProduct: MarketProduct = MARKET_PRODUCTS[0];
  let selectedColorIdx = 0;

  // 1. Category Filter
  filterBtns.forEach((btn) => {
    btn.addEventListener(
      'click',
      () => {
        const cat = btn.dataset.marketFilter || 'all';
        filterBtns.forEach((b) => {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', String(active));
        });
        cards.forEach((card) => {
          const match = cat === 'all' || card.dataset.category === cat;
          card.hidden = !match;
          if (match) {
            gsap.set(card, { opacity: 1, y: 0, clearProps: 'transform' });
          }
        });
        ScrollTrigger.refresh();
      },
      { signal }
    );
  });

  // 2. Card-level Colorway Swatch Switcher
  cards.forEach((card) => {
    const slug = card.dataset.slug || '';
    const product = MARKET_PRODUCTS.find((p) => p.slug === slug);
    if (!product) return;

    const cardImg = card.querySelector<HTMLImageElement>('[data-card-img]');
    const swatches = Array.from(card.querySelectorAll<HTMLButtonElement>('[data-card-swatch]'));
    swatches.forEach((sw, idx) => {
      sw.addEventListener(
        'click',
        (e) => {
          e.stopPropagation();
          const cw = product.colorways[idx];
          if (!cw || !cardImg) return;
          cardImg.src = cw.image;
          cardImg.srcset = `${cw.imageMobile} 720w, ${cw.image} 1200w`;
          cardImg.alt = `${product.title} · ${cw.label}`;
          card.dataset.activeColor = String(idx);
          swatches.forEach((s, i) => {
            s.classList.toggle('is-active', i === idx);
            s.setAttribute('aria-pressed', String(i === idx));
          });
        },
        { signal }
      );
    });
  });

  // 3. Render Concept Detail Drawer
  const renderDrawer = () => {
    const cw = currentProduct.colorways[selectedColorIdx] ?? currentProduct.colorways[0];
    if (dImg) {
      dImg.src = cw.image;
      dImg.alt = `${currentProduct.title} · ${cw.label}`;
    }
    dMedia?.classList.toggle('is-portrait', currentProduct.category === 'drinkware');
    if (dCode) dCode.textContent = currentProduct.code;
    if (dBadge) dBadge.textContent = currentProduct.badge;
    if (dTitle) dTitle.textContent = currentProduct.title;
    if (dStatus) dStatus.textContent = currentProduct.statusLabel;
    if (dDesc) dDesc.textContent = currentProduct.description;

    if (dSpecs) {
      dSpecs.innerHTML = currentProduct.specs.map((s) => `<li>${s}</li>`).join('');
    }

    if (dColors && dColorsWrap) {
      dColorsWrap.hidden = currentProduct.colorways.length <= 1;
      dColors.innerHTML = '';
      currentProduct.colorways.forEach((c, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `variant-pill${idx === selectedColorIdx ? ' is-active' : ''}`;
        btn.innerHTML = `<span class="variant-pill__dot" style="background:${c.swatch}"></span><span>${c.label}</span>`;
        btn.addEventListener('click', () => {
          selectedColorIdx = idx;
          renderDrawer();
        });
        dColors.appendChild(btn);
      });
    }

    if (dSizes) {
      dSizes.innerHTML = '';
      currentProduct.sizes.forEach((sz) => {
        const pill = document.createElement('span');
        pill.className = 'variant-pill variant-pill--static';
        pill.textContent = sz;
        dSizes.appendChild(pill);
      });
    }
  };

  let lastTrigger: HTMLElement | null = null;

  const openDrawer = (product: MarketProduct, colorIdx = 0, trigger?: HTMLElement | null) => {
    if (!drawer) return;
    lastTrigger = trigger ?? (document.activeElement as HTMLElement | null);
    currentProduct = product;
    selectedColorIdx = colorIdx;
    renderDrawer();
    if (dContent) dContent.scrollTop = 0;
    drawer.inert = false;
    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    backdrop?.classList.add('is-open');
    stopScroll();
    closeBtns[0]?.focus({ preventScroll: true });
  };

  const closeDrawer = () => {
    if (!drawer) return;
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    drawer.inert = true;
    backdrop?.classList.remove('is-open');
    startScroll();
    lastTrigger?.focus({ preventScroll: true });
  };

  root.querySelectorAll<HTMLElement>('[data-open-product]').forEach((el) => {
    el.addEventListener(
      'click',
      () => {
        const slug = el.dataset.openProduct || '';
        const product = MARKET_PRODUCTS.find((p) => p.slug === slug);
        if (!product) return;
        const card = el.closest<HTMLElement>('[data-product-card]');
        const colorIdx = Number(card?.dataset.activeColor || 0);
        openDrawer(product, colorIdx, el);
      },
      { signal }
    );
  });

  closeBtns.forEach((b) => b.addEventListener('click', closeDrawer, { signal }));
  backdrop?.addEventListener('click', closeDrawer, { signal });
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && drawer?.classList.contains('is-open')) closeDrawer();
    },
    { signal }
  );
}

export function destroyMarket(): void {
  marketAbort?.abort();
  marketAbort = null;
}
