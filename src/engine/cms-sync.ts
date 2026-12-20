import { detectExternalLinkMeta, getYouTubeId, type KaryaCategory, type KaryaItem } from '../data/karya';
import {
  fetchPublicCmsSettings,
  fetchPublicList,
  LOCAL_KEYS,
  readLocalJson,
  type CmsSettingsBundle,
} from './cms-store';

const dynamicKaryaMap = new Map<string, KaryaItem>();

export function getDynamicKaryaById(id: string): KaryaItem | undefined {
  return dynamicKaryaMap.get(id);
}

export function isDynamicKaryaId(id: string): boolean {
  return dynamicKaryaMap.has(id);
}

function esc(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function safeUrl(url: string | undefined): string {
  if (!url) return '';
  return /^(https?:\/\/|\/|mailto:)/i.test(url.trim()) ? url.trim() : '';
}

function safeMediaUrl(url: string | undefined): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (/^data:image\/(?:webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) return trimmed;
  return safeUrl(trimmed);
}

function applySiteOverrides(settings: CmsSettingsBundle): void {
  const s = settings.site;
  if (!s) return;

  // Hero & Identity Mottos
  const heroAr = document.querySelector<HTMLElement>('.hero-cinema__ar');
  if (heroAr && s.mottoArHero) heroAr.textContent = s.mottoArHero;

  const heroMeaning = document.querySelector<HTMLElement>('.hero-cinema__meaning');
  if (heroMeaning && (s.mottoIdHero || s.mottoSourceHero)) {
    const idText = s.mottoIdHero || '';
    const srcText = s.mottoSourceHero || '';
    heroMeaning.innerHTML = `“${esc(idText)}”${srcText ? ` <span class="hero-cinema__rawi">· ${esc(srcText)}</span>` : ''}`;
  }

  const heroPlace = document.querySelector<HTMLElement>('.hero-cinema__place');
  if (heroPlace && (s.institution || s.location)) {
    heroPlace.textContent = `${s.institution || ''} · ${s.location || ''}`.replace(/^\s*·\s*|\s*·\s*$/g, '');
  }

  const idAr = document.querySelector<HTMLElement>('.identity__ar');
  if (idAr && s.mottoArIdentity) idAr.textContent = s.mottoArIdentity;

  const idTrans = document.querySelector<HTMLElement>('.identity__trans');
  if (idTrans && s.mottoIdIdentity) idTrans.textContent = s.mottoIdIdentity;

  const legacyAr = document.querySelector<HTMLElement>('.identity__verse-ar');
  if (legacyAr && s.mottoArLegacy) legacyAr.textContent = s.mottoArLegacy;

  const legacyId = document.querySelector<HTMLElement>('.identity__verse-id');
  if (legacyId && s.mottoIdLegacy) legacyId.textContent = `“${s.mottoIdLegacy}”`;

  const crestTitle = document.querySelector<HTMLElement>('.identity__crest-title');
  if (crestTitle && s.institution) crestTitle.textContent = s.institution;

  const footerInst = document.querySelector<HTMLElement>('.site-footer__institution span');
  if (footerInst && (s.institution || s.location)) {
    footerInst.textContent = `${s.institution || ''} · ${s.location || ''}`.replace(/^\s*·\s*|\s*·\s*$/g, '');
  }

  // External links across footer & gallery archive gateway
  const updateHref = (selector: string, url: string | undefined) => {
    const clean = safeUrl(url);
    if (!clean) return;
    document.querySelectorAll<HTMLAnchorElement>(selector).forEach((a) => {
      a.href = clean;
    });
  };
  updateHref('a[href*="instagram.com/manaahelofficial"]', s.instagram);
  updateHref('a[href*="instagram.com/manaahel.academy"]', s.academy);
  updateHref('a[href*="drive.google.com/drive/folders/1mSIarU9AB"]', s.drive);
  updateHref('a[href*="cloud.epltechsystem.com"]', s.nextcloud);
}

function applyAcademyOverrides(settings: CmsSettingsBundle): void {
  const a = settings.academy;
  if (!a) return;

  const lead = document.querySelector<HTMLElement>('.acad-hero__lead');
  if (lead && a.lead) lead.textContent = a.lead;

  const ayahAr = document.querySelector<HTMLElement>('.acad-ayah__ar');
  if (ayahAr && a.mottoAr) ayahAr.textContent = a.mottoAr;

  const ayahRef = document.querySelector<HTMLElement>('.acad-ayah__ref');
  if (ayahRef && a.mottoRef) ayahRef.textContent = a.mottoRef;

  if (Array.isArray(a.curriculum)) {
    const steps = Array.from(document.querySelectorAll<HTMLElement>('[data-spine-step]'));
    a.curriculum.forEach((cur, idx) => {
      const el = steps[idx];
      if (!el) return;
      const t = el.querySelector<HTMLElement>('.acad-spine__title');
      const m = el.querySelector<HTMLElement>('.acad-spine__meta');
      const b = el.querySelector<HTMLElement>('.acad-spine__body');
      if (t && cur.title) t.textContent = cur.title;
      if (m && cur.meta) m.textContent = cur.meta;
      if (b && cur.body) b.textContent = cur.body;
    });
  }
}

function applyMembersOverrides(settings: CmsSettingsBundle): void {
  const m = settings.members;
  if (!m) return;
  const bandContainer = document.querySelector<HTMLElement>('#nama .monolith__band');
  if (!bandContainer) return;

  const removed = new Set((m.remove || []).map((n) => n.toLowerCase()));
  document.querySelectorAll<HTMLElement>('#nama [data-member-name]').forEach((el) => {
    const name = (el.dataset.memberName || el.textContent || '').trim().toLowerCase();
    if (removed.has(name)) {
      el.hidden = true;
      el.setAttribute('aria-hidden', 'true');
    }
  });

  // Append newly added member names cleanly without duplicating existing items
  const existing = new Set(
    Array.from(document.querySelectorAll<HTMLElement>('#nama [data-member-name]')).map((el) =>
      (el.dataset.memberName || el.textContent || '').trim().toLowerCase()
    )
  );
  const toAdd = (m.add || []).filter((name) => {
    const k = name.trim().toLowerCase();
    return k && !removed.has(k) && !existing.has(k);
  });

  if (toAdd.length) {
    const bands = Array.from(document.querySelectorAll<HTMLElement>('#nama .monolith__band'));
    const targetBand = bands[bands.length - 1];
    if (targetBand) {
      toAdd.forEach((name) => {
        if (targetBand.querySelector(`[data-cms-member="${esc(name)}"]`)) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'member-chip';
        btn.dataset.memberName = name;
        btn.dataset.cmsMember = name;
        btn.textContent = name;
        targetBand.appendChild(btn);
      });
    }
  }
}

async function hydrateInfoPage(settings: CmsSettingsBundle): Promise<void> {
  const grid = document.querySelector<HTMLElement>('.announce-grid');
  if (!grid) return;

  const hiddenSet = new Set(settings.hidden_ids?.info || []);
  grid.querySelectorAll<HTMLElement>('.announce-card[id]').forEach((card) => {
    if (hiddenSet.has(card.id)) card.hidden = true;
  });

  const dyn = await fetchPublicList<Record<string, unknown>>('/api/info', LOCAL_KEYS.info);
  if (!dyn.length) return;

  // Remove previously injected items on soft re-sync
  grid.querySelectorAll('[data-cms-injected]').forEach((n) => n.remove());
  const frag = document.createDocumentFragment();
  dyn.forEach((post) => {
    const article = document.createElement('article');
    article.className = 'announce-card';
    article.dataset.cmsInjected = 'info';
    let bodyLines: string[] = [];
    if (typeof post.body_json === 'string') {
      try {
        const parsed = JSON.parse(post.body_json);
        if (Array.isArray(parsed)) bodyLines = parsed.map((x) => String(x || '').trim()).filter(Boolean);
      } catch {
        bodyLines = [];
      }
    } else if (post.body) {
      bodyLines = String(post.body)
        .split(/\n+/)
        .map((s) => s.trim())
        .filter(Boolean);
    }
    const ctaUrl = safeUrl(String(post.cta_url || post.ctaUrl || ''));
    const ctaLabel = String(post.cta_label || post.ctaLabel || 'Buka Tautan');
    article.innerHTML = `
      <div class="announce-card__top">
        <span class="announce-card__tag tabular">${esc(String(post.category_label || post.category || 'Info'))}</span>
        ${post.pinned ? '<span class="announce-card__pin tabular">◆ Disematkan</span>' : ''}
      </div>
      <h2 class="announce-card__title">${esc(String(post.title || ''))}</h2>
      <p class="announce-card__summary">${esc(String(post.summary || ''))}</p>
      ${bodyLines.length ? `<ul class="announce-card__list">${bodyLines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}
      ${ctaUrl ? `<div class="announce-card__actions"><a href="${esc(ctaUrl)}" target="_blank" rel="noopener noreferrer" class="stub-page__btn">${esc(ctaLabel)} ↗</a></div>` : ''}
    `;
    frag.appendChild(article);
  });
  grid.prepend(frag);
}

async function hydrateMarketPage(settings: CmsSettingsBundle): Promise<void> {
  const grid = document.querySelector<HTMLElement>('.lookbook-grid');
  if (!grid) return;

  const hiddenSet = new Set(settings.hidden_ids?.market || []);
  grid.querySelectorAll<HTMLElement>('[data-product-card]').forEach((card) => {
    const id = card.dataset.productId || card.dataset.slug || '';
    if (hiddenSet.has(id) || hiddenSet.has(card.dataset.slug || '')) card.hidden = true;
  });

  const dyn = await fetchPublicList<Record<string, unknown>>('/api/market', LOCAL_KEYS.market);
  if (!dyn.length) return;

  grid.querySelectorAll('[data-cms-injected]').forEach((n) => n.remove());
  const frag = document.createDocumentFragment();
  dyn.forEach((it) => {
    const imgUrl = safeUrl(String(it.image_url || it.imageUrl || '/media/market/tee-white-1200.webp'));
    const article = document.createElement('article');
    article.className = 'lookbook-card';
    article.dataset.productCard = '';
    article.dataset.category = String(it.category || 'apparel');
    article.dataset.cmsInjected = 'market';
    const title = String(it.name || '');
    const statusLabel = String(it.price_label || it.priceLabel || 'Belum Ready · Contoh');
    article.innerHTML = `
      <div class="lookbook-card__media-wrap">
        <div class="lookbook-card__media" aria-hidden="true">
          <img src="${esc(imgUrl)}" alt="${esc(title)}" class="lookbook-card__img" loading="lazy" />
        </div>
        <span class="lookbook-card__badge tabular">${esc(String(it.badge || 'Arsip Konsep 3726'))}</span>
      </div>
      <div class="lookbook-card__body">
        <div class="lookbook-card__top">
          <span class="lookbook-card__code tabular">${esc(String(it.code || 'MNHL'))}</span>
          <span class="lookbook-card__price lookbook-card__price--concept tabular">${esc(statusLabel)}</span>
        </div>
        <h2 class="lookbook-card__title">${esc(title)}</h2>
        <p class="lookbook-card__sub">${esc(String(it.description || ''))}</p>
      </div>
    `;
    frag.appendChild(article);
  });
  grid.appendChild(frag);
}

/**
 * Ensures ONLY the first visible card in /karya spans full width as the editorial featured showcase
 * so dynamically prepended D1 submissions never leave an empty right-hand column on desktop.
 */
export function syncKaryaFeaturedLayout(grid: HTMLElement | null): void {
  if (!grid) return;
  const cards = Array.from(grid.querySelectorAll<HTMLElement>('[data-karya-card]'));
  let promoted = false;
  cards.forEach((card) => {
    const isVisible = !card.hidden;
    if (isVisible && !promoted) {
      card.classList.add('karya-card--featured');
      promoted = true;
    } else {
      card.classList.remove('karya-card--featured');
    }
  });
}

async function hydrateKaryaPage(settings: CmsSettingsBundle): Promise<void> {
  const grid = document.querySelector<HTMLElement>('[data-karya-grid]');
  if (!grid) return;

  const hiddenSet = new Set(settings.hidden_ids?.karya || []);
  grid.querySelectorAll<HTMLElement>('[data-karya-id]').forEach((card) => {
    if (hiddenSet.has(card.dataset.karyaId || '')) card.hidden = true;
  });

  const dyn = await fetchPublicList<Record<string, unknown>>('/api/karya', LOCAL_KEYS.karyaPending);
  const approved = dyn.filter((k) => !k.status || k.status === 'approved');
  if (!approved.length) {
    syncKaryaFeaturedLayout(grid);
    return;
  }

  grid.querySelectorAll('[data-cms-injected]').forEach((n) => n.remove());
  dynamicKaryaMap.clear();
  const editTokens = readLocalJson<Record<string, string>>(LOCAL_KEYS.karyaEditTokens, {});
  const frag = document.createDocumentFragment();
  approved.forEach((w) => {
    const extUrl = safeUrl(String(w.external_url || w.externalUrl || ''));
    const ytId = getYouTubeId(extUrl);
    const rawImg = safeMediaUrl(String(w.media_url || w.image || ''));
    const imgUrl = rawImg || (ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : '');
    const cat = String(w.category || 'lainnya') as KaryaCategory;
    const catLabel = String(w.category_label || w.categoryLabel || 'Karya');
    const title = String(w.title || '');
    const creator = String(w.author_name || w.author || 'Anggota 3726');
    const summary = String(w.summary || '');
    const story = String(w.body || '');
    const linkMeta = detectExternalLinkMeta(extUrl, cat);
    const createdYear = String(w.created_at || '2026').slice(0, 4) || '2026';
    const isBook = cat === 'buku';
    const workId = String(w.id || `dyn-${Date.now()}`);
    const canEdit = Boolean(editTokens[workId]);

    const workItem: KaryaItem = {
      id: workId,
      title,
      creator,
      category: cat,
      categoryLabel: catLabel,
      year: createdYear,
      summary,
      story,
      image: imgUrl,
      imageMobile: imgUrl,
      aspect: isBook && !imgUrl ? 'portrait' : 'landscape',
      externalUrl: extUrl || undefined,
      externalLabel: extUrl ? linkMeta.label : undefined,
    };
    dynamicKaryaMap.set(workId, workItem);

    const article = document.createElement('article');
    article.className = `karya-card${isBook ? ' karya-card--book' : ''}`;
    article.dataset.karyaCard = '';
    article.dataset.karyaId = workId;
    article.dataset.category = cat;
    article.dataset.cmsInjected = 'karya';

    const plateTag =
      cat === 'buku'
        ? 'PDF · E-BOOK'
        : cat === 'video' || ytId
          ? 'VIDEO · TUTORIAL'
          : cat === 'audio'
            ? 'AUDIO · KAJIAN'
            : cat === 'template'
              ? 'TEMPLATE · FILE'
              : catLabel.toUpperCase();

    const mediaHtml = imgUrl
      ? `<button type="button" class="karya-card__media" data-open-dyn-work aria-label="Lihat detail karya ${esc(title)}">
          <img src="${esc(imgUrl)}" alt="" aria-hidden="true" class="karya-card__ambient" loading="lazy" />
          ${
            isBook
              ? `<span class="karya-book-object"><img src="${esc(imgUrl)}" alt="${esc(title)}" class="karya-card__img" loading="lazy" /></span>`
              : `<img src="${esc(imgUrl)}" alt="${esc(title)}" class="karya-card__img" loading="lazy" />`
          }
          ${ytId ? '<span class="karya-card__play-badge tabular">▶ Video</span>' : ''}
        </button>`
      : `<button type="button" class="karya-card__media karya-card__plate" data-open-dyn-work aria-label="Lihat detail karya ${esc(title)}">
          <span class="karya-card__plate-kicker tabular">${esc(plateTag)}</span>
          <span class="karya-card__plate-title">${esc(title)}</span>
          <span class="karya-card__plate-author">${esc(creator)}</span>
        </button>`;

    article.innerHTML = `
      ${mediaHtml}
      <div class="karya-card__body">
        <div class="karya-card__meta">
          <span class="karya-card__cat tabular">${esc(catLabel)}</span>
          <span class="karya-card__year tabular">${esc(createdYear)}</span>
        </div>
        <h2 class="karya-card__title">${esc(title)}</h2>
        <p class="karya-card__creator">Oleh ${esc(creator)}</p>
        <p class="karya-card__summary">${esc(summary)}</p>
        <div class="karya-card__foot karya-card__foot--split">
          <div class="karya-card__foot-left">
            <button type="button" class="lookbook-card__action u-draw" data-open-dyn-work>
              ${ytId ? 'Putar & detail →' : 'Buka detail →'}
            </button>
            ${
              canEdit
                ? `<button type="button" class="karya-card__edit-inline u-draw" data-edit-dyn-work>Edit ✎</button>`
                : ''
            }
          </div>
          ${
            extUrl
              ? `<a href="${esc(extUrl)}" target="_blank" rel="noopener noreferrer" class="karya-card__ext u-draw">${esc(linkMeta.label)} ↗</a>`
              : ''
          }
        </div>
      </div>
    `;

    // Detect real cover orientation so tall portrait covers sit in a book plinth
    // while wide/landscape book covers fill the frame cleanly without shrinking to 300px.
    const imgEl = article.querySelector<HTMLImageElement>('.karya-card__img');
    if (imgEl) {
      const applyOrientation = () => {
        if (!imgEl.naturalWidth) return;
        const isPortrait = imgEl.naturalHeight > imgEl.naturalWidth * 1.04;
        article.classList.toggle('karya-card--portrait', isPortrait);
        article.classList.toggle('karya-card--landscape', !isPortrait);
        workItem.aspect = isPortrait ? 'portrait' : 'landscape';
      };
      if (imgEl.complete) applyOrientation();
      else imgEl.addEventListener('load', applyOrientation, { once: true });
    }

    article.querySelectorAll<HTMLElement>('[data-open-dyn-work]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.dispatchEvent(
          new CustomEvent('mnhl:open-karya', { detail: { work: workItem, trigger: btn } })
        );
      });
    });

    article.querySelector<HTMLElement>('[data-edit-dyn-work]')?.addEventListener('click', (ev) => {
      document.dispatchEvent(
        new CustomEvent('mnhl:edit-karya', {
          detail: { work: workItem, token: editTokens[workId], trigger: ev.currentTarget as HTMLElement },
        })
      );
    });

    frag.appendChild(article);
  });
  grid.prepend(frag);
  syncKaryaFeaturedLayout(grid);

  const countEl = document.querySelector<HTMLElement>('[data-karya-count]');
  const activeFilter =
    document.querySelector<HTMLButtonElement>('[data-karya-filter].is-active')?.dataset
      .karyaFilter || 'all';
  if (countEl) {
    const visible = Array.from(grid.querySelectorAll<HTMLElement>('[data-karya-card]')).filter(
      (c) => !c.hidden
    ).length;
    countEl.textContent = `${visible} karya ${activeFilter === 'all' ? 'tayang' : 'ditemukan'}`;
  }
  document.dispatchEvent(new CustomEvent('mnhl:karya-hydrated'));
}

async function hydrateGalleryPage(settings: CmsSettingsBundle): Promise<void> {
  const wall = document.querySelector<HTMLElement>('[data-gallery-wall]');
  if (!wall) return;

  const hiddenSet = new Set(settings.hidden_ids?.gallery || []);
  const overrides = settings.gallery_overrides || {};

  // Apply metadata edits & hidden flag onto rendered archive cards by EXACT photo ID
  wall.querySelectorAll<HTMLElement>('[data-gallery-item]').forEach((plate) => {
    const id = plate.dataset.photoId || '';
    if (!id) return;
    const ov = overrides[id];
    if (ov?.title) {
      const titleEl = plate.querySelector<HTMLElement>('.galeri-plate__title');
      if (titleEl) titleEl.textContent = ov.title;
    }
    if (hiddenSet.has(id)) {
      plate.hidden = true;
      plate.dataset.cmsHidden = '1';
    }
  });

  // Prepend newly uploaded R2 / local photos
  const dyn = await fetchPublicList<Record<string, unknown>>('/api/gallery', LOCAL_KEYS.gallery);
  if (!dyn.length) return;

  wall.querySelectorAll('[data-cms-injected]').forEach((n) => n.remove());
  const frag = document.createDocumentFragment();
  dyn.forEach((p) => {
    const src = safeUrl(String(p.src_thumb || p.src || ''));
    if (!src) return;
    const fig = document.createElement('figure');
    fig.className = 'galeri-plate';
    fig.dataset.cmsInjected = 'gallery';
    fig.dataset.category = String(p.category || 'kebersamaan');
    const fullSrc = safeUrl(String(p.src || src));
    fig.innerHTML = `
      <a href="${esc(fullSrc)}" target="_blank" rel="noopener noreferrer" class="galeri-plate__btn" aria-label="Buka foto penuh ${esc(String(p.title || ''))}">
        <img src="${esc(src)}" alt="${esc(String(p.title || ''))}" class="galeri-plate__img" loading="lazy" />
        <span class="galeri-plate__notch tabular">${esc(String(p.code || 'MNHL-R'))}</span>
      </a>
      <figcaption class="galeri-plate__cap">
        <span class="galeri-plate__title">${esc(String(p.title || ''))}</span>
        <span class="galeri-plate__meta tabular">${esc(String(p.category_label || 'Tambahan'))}</span>
      </figcaption>
    `;
    frag.appendChild(fig);
  });
  wall.prepend(frag);
}

/**
 * Hydrates public pages smoothly from Cloudflare D1/R2 (/api/cms + resource endpoints)
 * or from localStorage when previewing locally via /studio-mnhl Mode Pratinjau Lokal.
 */
export async function syncPublicCms(): Promise<void> {
  const settings = await fetchPublicCmsSettings();
  applySiteOverrides(settings);
  applyAcademyOverrides(settings);
  applyMembersOverrides(settings);

  await Promise.all([
    hydrateInfoPage(settings),
    hydrateMarketPage(settings),
    hydrateKaryaPage(settings),
    hydrateGalleryPage(settings),
  ]);
}
