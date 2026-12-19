import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  KARYA_CATEGORY_LABELS,
  KARYA_WORKS,
  detectExternalLinkMeta,
  getYouTubeId,
  type KaryaCategory,
  type KaryaItem,
} from '../data/karya';
import { startScroll, stopScroll } from './scroll';
import { syncPublicCms } from './cms-sync';

const PENDING_STORAGE_KEY = 'mnhl_karya_pending_v1';
let karyaAbort: AbortController | null = null;

interface PendingSubmission {
  id: string;
  creator: string;
  title: string;
  category: KaryaCategory;
  categoryLabel: string;
  summary: string;
  body?: string;
  externalUrl?: string;
  previewDataUrl?: string;
  createdAt: string;
  mode: 'api' | 'local';
}

function readPending(): PendingSubmission[] {
  try {
    const raw = localStorage.getItem(PENDING_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writePending(items: PendingSubmission[]): void {
  try {
    localStorage.setItem(PENDING_STORAGE_KEY, JSON.stringify(items.slice(0, 8)));
  } catch {
    try {
      const lite = items.slice(0, 4).map((i) => ({ ...i, previewDataUrl: undefined }));
      localStorage.setItem(PENDING_STORAGE_KEY, JSON.stringify(lite));
    } catch {
      // Ignore if private browsing blocks storage
    }
  }
}

/**
 * Client-side canvas image compressor: converts uploaded JPG/PNG/WebP to crisp lightweight WebP.
 * Targets <= 160 KB so covers work seamlessly both on Cloudflare R2 and direct D1 fallback.
 */
async function compressImageToWebp(file: File): Promise<{ dataUrl: string; kb: number }> {
  const bitmap = await createImageBitmap(file);
  const attempts: { maxW: number; quality: number }[] = [
    { maxW: 900, quality: 0.78 },
    { maxW: 720, quality: 0.68 },
    { maxW: 560, quality: 0.58 },
  ];

  let bestUrl = '';
  let bestBytes = 0;

  for (const step of attempts) {
    const scale = bitmap.width > step.maxW ? step.maxW / bitmap.width : 1;
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap.close();
      throw new Error('Canvas tidak tersedia');
    }
    ctx.drawImage(bitmap, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/webp', step.quality);
    const approxBytes = Math.round((dataUrl.length * 3) / 4);
    bestUrl = dataUrl;
    bestBytes = approxBytes;
    if (approxBytes <= 155_000) break;
  }

  bitmap.close();
  return { dataUrl: bestUrl, kb: Math.max(1, Math.round(bestBytes / 1024)) };
}

export function initKarya(): void {
  const root = document.querySelector<HTMLElement>('[data-karya-root]');
  if (!root) return;

  karyaAbort?.abort();
  karyaAbort = new AbortController();
  const { signal } = karyaAbort;

  const filterBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-karya-filter]'));
  const emptyMsg = root.querySelector<HTMLElement>('[data-karya-empty]');
  const countEl = root.querySelector<HTMLElement>('[data-karya-count]');

  const backdrop = document.querySelector<HTMLElement>('[data-karya-backdrop]');
  const detailDrawer = document.getElementById('karya-detail-drawer');
  const submitDrawer = document.getElementById('karya-submit-drawer');

  const pendingSection = root.querySelector<HTMLElement>('[data-pending-section]');
  const pendingList = root.querySelector<HTMLElement>('[data-pending-list]');

  let lastTrigger: HTMLElement | null = null;
  let compressedPreviewUrl = '';

  const applyFilter = (cat: string) => {
    const cards = Array.from(root.querySelectorAll<HTMLElement>('[data-karya-card]'));
    let visibleCount = 0;
    cards.forEach((card) => {
      const match = cat === 'all' || card.dataset.category === cat;
      card.hidden = !match;
      if (match) {
        visibleCount += 1;
        gsap.set(card, { opacity: 1, y: 0, clearProps: 'transform' });
      }
    });
    if (emptyMsg) emptyMsg.hidden = visibleCount > 0;
    if (countEl) {
      countEl.textContent = `${visibleCount} karya ${cat === 'all' ? 'tayang' : 'ditemukan'}`;
    }
    ScrollTrigger.refresh();
  };

  // 1. Category Filter
  filterBtns.forEach((btn) => {
    btn.addEventListener(
      'click',
      () => {
        const cat = btn.dataset.karyaFilter || 'all';
        filterBtns.forEach((b) => {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', String(active));
        });
        applyFilter(cat);
      },
      { signal }
    );
  });

  // 2. Drawer Helpers
  const stopVideoEmbed = () => {
    const videoWrap = detailDrawer?.querySelector<HTMLElement>('[data-work-video-wrap]');
    if (videoWrap) {
      videoWrap.innerHTML = '';
      videoWrap.hidden = true;
    }
  };

  const closeAllDrawers = () => {
    stopVideoEmbed();
    [detailDrawer, submitDrawer].forEach((d) => {
      if (!d) return;
      d.classList.remove('is-open');
      d.setAttribute('aria-hidden', 'true');
      d.inert = true;
    });
    backdrop?.classList.remove('is-open');
    startScroll();
    lastTrigger?.focus({ preventScroll: true });
  };

  const openDetail = (work: KaryaItem, trigger?: HTMLElement | null) => {
    if (!detailDrawer) return;
    lastTrigger = trigger ?? (document.activeElement as HTMLElement | null);

    const wCat = detailDrawer.querySelector<HTMLElement>('[data-work-cat]');
    const wMedia = detailDrawer.querySelector<HTMLElement>('[data-work-media]');
    const wImg = detailDrawer.querySelector<HTMLImageElement>('[data-work-img]');
    const wVideoWrap = detailDrawer.querySelector<HTMLElement>('[data-work-video-wrap]');
    const wYear = detailDrawer.querySelector<HTMLElement>('[data-work-year]');
    const wTitle = detailDrawer.querySelector<HTMLElement>('[data-work-title]');
    const wCreator = detailDrawer.querySelector<HTMLElement>('[data-work-creator]');
    const wSummary = detailDrawer.querySelector<HTMLElement>('[data-work-summary]');
    const wStory = detailDrawer.querySelector<HTMLElement>('[data-work-story]');
    const wExtWrap = detailDrawer.querySelector<HTMLElement>('[data-work-ext-wrap]');
    const wExt = detailDrawer.querySelector<HTMLAnchorElement>('[data-work-ext]');
    const wScroll = detailDrawer.querySelector<HTMLElement>('[data-work-scroll]');

    if (wCat) wCat.textContent = `KARYA · ${work.categoryLabel.toUpperCase()}`;

    const ytId = getYouTubeId(work.externalUrl);
    if (wVideoWrap) {
      if (ytId) {
        wVideoWrap.hidden = false;
        wVideoWrap.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${ytId}" title="${work.title.replace(/"/g, '&quot;')}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
        if (wMedia) wMedia.hidden = true;
      } else {
        wVideoWrap.innerHTML = '';
        wVideoWrap.hidden = true;
        if (wMedia && wImg) {
          if (work.image) {
            wMedia.hidden = false;
            wMedia.classList.toggle('is-portrait', work.aspect === 'portrait');
            wImg.src = work.image;
            wImg.alt = `${work.title} oleh ${work.creator}`;
          } else {
            wMedia.hidden = true;
          }
        }
      }
    }

    if (wYear) wYear.textContent = `Angkatan 37 · ${work.year}`;
    if (wTitle) wTitle.textContent = work.title;
    if (wCreator) wCreator.textContent = `Oleh ${work.creator}`;
    if (wSummary) wSummary.textContent = work.summary;
    if (wStory) {
      if (work.story && work.story.trim()) {
        wStory.hidden = false;
        wStory.textContent = work.story;
      } else {
        wStory.hidden = true;
        wStory.textContent = '';
      }
    }

    if (wExtWrap && wExt) {
      if (work.externalUrl) {
        const meta = detectExternalLinkMeta(work.externalUrl, work.category);
        wExtWrap.hidden = false;
        wExt.href = work.externalUrl;
        wExt.textContent = `${work.externalLabel || meta.label} ↗`;
      } else {
        wExtWrap.hidden = true;
      }
    }

    detailDrawer.inert = false;
    detailDrawer.classList.add('is-open');
    detailDrawer.setAttribute('aria-hidden', 'false');
    backdrop?.classList.add('is-open');
    stopScroll();
    if (wScroll) wScroll.scrollTop = 0;
    detailDrawer
      .querySelector<HTMLButtonElement>('[data-close-karya]')
      ?.focus({ preventScroll: true });
  };

  const openSubmit = (trigger?: HTMLElement | null) => {
    if (!submitDrawer) return;
    lastTrigger = trigger ?? (document.activeElement as HTMLElement | null);
    submitDrawer.inert = false;
    submitDrawer.classList.add('is-open');
    submitDrawer.setAttribute('aria-hidden', 'false');
    backdrop?.classList.add('is-open');
    stopScroll();
    const sScroll = submitDrawer.querySelector<HTMLElement>('[data-submit-scroll]');
    if (sScroll) sScroll.scrollTop = 0;
    // Focus close button so the drawer always opens cleanly from the top without auto-jumping past labels
    submitDrawer
      .querySelector<HTMLButtonElement>('[data-close-submit]')
      ?.focus({ preventScroll: true });
  };

  // Event delegation for both static and dynamically injected D1 karya cards
  root.addEventListener(
    'click',
    (e) => {
      const target = e.target as HTMLElement | null;
      const openBtn = target?.closest<HTMLElement>('[data-open-work]');
      if (openBtn) {
        const id = openBtn.dataset.openWork || '';
        const work = KARYA_WORKS.find((w) => w.id === id);
        if (work) openDetail(work, openBtn);
        return;
      }
      const submitBtn = target?.closest<HTMLElement>('[data-open-submit]');
      if (submitBtn) openSubmit(submitBtn);
    },
    { signal }
  );

  // Dynamic D1 karya detail event bridge from cms-sync.ts
  document.addEventListener(
    'mnhl:open-karya',
    (e) => {
      const custom = e as CustomEvent<{ work: KaryaItem; trigger?: HTMLElement | null }>;
      if (custom.detail?.work) {
        openDetail(custom.detail.work, custom.detail.trigger || null);
      }
    },
    { signal }
  );

  document
    .querySelectorAll<HTMLButtonElement>('[data-close-karya], [data-close-submit]')
    .forEach((btn) => {
      btn.addEventListener('click', closeAllDrawers, { signal });
    });
  backdrop?.addEventListener('click', closeAllDrawers, { signal });
  window.addEventListener(
    'keydown',
    (e) => {
      if (
        e.key === 'Escape' &&
        (detailDrawer?.classList.contains('is-open') || submitDrawer?.classList.contains('is-open'))
      ) {
        closeAllDrawers();
      }
    },
    { signal }
  );

  // 3. Pending Local Queue Renderer (offline/localhost fallback)
  const renderPending = () => {
    if (!pendingSection || !pendingList) return;
    const items = readPending();
    pendingSection.hidden = items.length === 0;
    pendingList.innerHTML = '';

    items.forEach((item) => {
      const card = document.createElement('article');
      card.className = 'karya-pending__card';

      if (item.previewDataUrl) {
        const thumb = document.createElement('img');
        thumb.className = 'karya-pending__thumb';
        thumb.src = item.previewDataUrl;
        thumb.alt = item.title;
        card.appendChild(thumb);
      }

      const body = document.createElement('div');
      body.className = 'karya-pending__body';

      const badge = document.createElement('span');
      badge.className = 'karya-pending__badge tabular';
      badge.textContent = item.mode === 'api' ? 'Langsung Tayang · D1' : 'Tersimpan Lokal';
      body.appendChild(badge);

      const h3 = document.createElement('h3');
      h3.className = 'karya-pending__item-title';
      h3.textContent = item.title;
      body.appendChild(h3);

      const meta = document.createElement('p');
      meta.className = 'karya-pending__item-meta';
      meta.textContent = `${item.creator} · ${item.categoryLabel}`;
      body.appendChild(meta);

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'karya-pending__del';
      delBtn.textContent = 'Hapus draf';
      delBtn.addEventListener('click', () => {
        const next = readPending().filter((p) => p.id !== item.id);
        writePending(next);
        renderPending();
      });
      body.appendChild(delBtn);

      card.appendChild(body);
      pendingList.appendChild(card);
    });
  };

  renderPending();

  // 4. Submission Form + Lightweight WebP Compression + D1 API Bridge
  const form = submitDrawer?.querySelector<HTMLFormElement>('[data-karya-form]');
  const fileInput = submitDrawer?.querySelector<HTMLInputElement>('#karya-file-input');
  const fileMeta = submitDrawer?.querySelector<HTMLElement>('[data-file-meta]');
  const previewWrap = submitDrawer?.querySelector<HTMLElement>('[data-upload-preview]');
  const previewImg = submitDrawer?.querySelector<HTMLImageElement>('[data-upload-preview-img]');
  const statusEl = submitDrawer?.querySelector<HTMLElement>('[data-form-status]');
  const defaultFileHint =
    'Format JPG/PNG/WebP. Otomatis diperkecil ringan (~30–90 KB) agar hemat kuota & cepat dimuat. Untuk link YouTube, thumbnail otomatis diambil jika kosong.';

  fileInput?.addEventListener(
    'change',
    async () => {
      const file = fileInput.files?.[0];
      if (!file) {
        compressedPreviewUrl = '';
        if (previewWrap) previewWrap.hidden = true;
        if (fileMeta) fileMeta.textContent = defaultFileHint;
        return;
      }
      if (fileMeta) fileMeta.textContent = 'Mengompresi gambar ke WebP ringan...';
      try {
        const { dataUrl, kb } = await compressImageToWebp(file);
        compressedPreviewUrl = dataUrl;
        if (previewImg) previewImg.src = dataUrl;
        if (previewWrap) previewWrap.hidden = false;
        if (fileMeta) {
          fileMeta.textContent = `Siap dikirim · WebP terkompresi (~${kb} KB).`;
        }
      } catch {
        compressedPreviewUrl = '';
        if (previewWrap) previewWrap.hidden = true;
        if (fileMeta) fileMeta.textContent = 'Gagal memproses gambar. Coba file JPG/PNG lain.';
      }
    },
    { signal }
  );

  const setStatus = (msg: string, isError = false) => {
    if (!statusEl) return;
    statusEl.textContent = msg;
    statusEl.classList.toggle('is-error', isError);
  };

  form?.addEventListener(
    'submit',
    async (e) => {
      e.preventDefault();
      if (!form) return;
      const submitBtn = form.querySelector<HTMLButtonElement>('button[type="submit"]');
      if (submitBtn?.disabled) return;

      const fd = new FormData(form);
      const creator = String(fd.get('creator') || '').trim();
      const title = String(fd.get('title') || '').trim();
      const category = (String(fd.get('category') || 'lainnya') as KaryaCategory) || 'lainnya';
      const summary = String(fd.get('summary') || '').trim();
      const bodyNote = String(fd.get('body') || '').trim();
      const externalUrl = String(fd.get('externalUrl') || '').trim();
      const website = String(fd.get('website') || '').trim();

      if (!creator || !title || !summary) {
        setStatus('Mohon lengkapi nama, judul karya, dan ringkasan singkat.', true);
        return;
      }
      if (externalUrl && !/^https?:\/\//i.test(externalUrl)) {
        setStatus('Tautan karya harus diawali https:// atau http://.', true);
        return;
      }

      if (submitBtn) submitBtn.disabled = true;
      setStatus('Menerbitkan karya langsung ke Ruang Karya...');

      const payload = {
        creator,
        author: creator,
        title,
        category,
        summary,
        body: bodyNote || undefined,
        externalUrl: externalUrl || undefined,
        image: compressedPreviewUrl || undefined,
        imageDataUrl: compressedPreviewUrl || undefined,
        website,
      };

      let mode: 'api' | 'local' = 'local';
      let apiError = '';
      try {
        const res = await fetch('/api/karya', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          mode = 'api';
        } else if (res.status !== 404 && res.status !== 503) {
          const errJson = (await res.json().catch(() => ({}))) as { error?: string };
          apiError = errJson.error || `Gagal menerbitkan (status ${res.status}).`;
        }
      } catch {
        mode = 'local';
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }

      if (apiError) {
        setStatus(apiError, true);
        return;
      }

      if (mode === 'api') {
        await syncPublicCms();
        // Keep active filter in sync after new card is prepended
        const activeFilter =
          root.querySelector<HTMLButtonElement>('[data-karya-filter].is-active')?.dataset
            .karyaFilter || 'all';
        applyFilter(activeFilter);
      } else {
        const nextItem: PendingSubmission = {
          id: `karya-${Date.now()}`,
          creator,
          title,
          category,
          categoryLabel: KARYA_CATEGORY_LABELS[category] || 'Karya',
          summary,
          body: bodyNote || undefined,
          externalUrl: externalUrl || undefined,
          previewDataUrl: compressedPreviewUrl || undefined,
          createdAt: new Date().toISOString(),
          mode,
        };
        const existing = readPending();
        writePending([nextItem, ...existing]);
        renderPending();
      }

      form.reset();
      compressedPreviewUrl = '';
      if (previewWrap) previewWrap.hidden = true;
      if (fileMeta) fileMeta.textContent = defaultFileHint;
      setStatus(
        mode === 'api'
          ? 'Alhamdulillah, karyamu langsung tayang di Ruang Karya!'
          : 'Karyamu tersimpan lokal di perangkat ini (siap sinkron ke Cloudflare D1 saat online).'
      );

      window.setTimeout(() => {
        closeAllDrawers();
        if (mode === 'local') {
          pendingSection?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } else {
          document
            .querySelector('[data-karya-grid]')
            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 850);
    },
    { signal }
  );
}

export function destroyKarya(): void {
  karyaAbort?.abort();
  karyaAbort = null;
}
