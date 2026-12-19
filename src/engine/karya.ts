import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { KARYA_WORKS, type KaryaCategory, type KaryaItem } from '../data/karya';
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
  externalUrl?: string;
  previewDataUrl?: string;
  createdAt: string;
  mode: 'api' | 'local';
}

const CAT_LABELS: Record<KaryaCategory, string> = {
  desain: 'Desain',
  foto: 'Fotografi',
  kaligrafi: 'Kaligrafi',
  tulisan: 'Tulisan',
  video: 'Video',
  teknologi: 'Teknologi',
};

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
    // Storage quota exceeded — drop oldest image previews gracefully
    try {
      const lite = items.slice(0, 4).map((i) => ({ ...i, previewDataUrl: undefined }));
      localStorage.setItem(PENDING_STORAGE_KEY, JSON.stringify(lite));
    } catch {
      // Ignore if private browsing blocks storage
    }
  }
}

/**
 * Client-side canvas image compressor: converts uploaded JPG/PNG to crisp WebP <= 1200px wide.
 */
async function compressImageToWebp(file: File): Promise<{ dataUrl: string; kb: number }> {
  const bitmap = await createImageBitmap(file);
  const maxW = 1200;
  const scale = bitmap.width > maxW ? maxW / bitmap.width : 1;
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas tidak tersedia');
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const dataUrl = canvas.toDataURL('image/webp', 0.8);
  const approxBytes = Math.round((dataUrl.length * 3) / 4);
  return { dataUrl, kb: Math.max(1, Math.round(approxBytes / 1024)) };
}

export function initKarya(): void {
  const root = document.querySelector<HTMLElement>('[data-karya-root]');
  if (!root) return;

  karyaAbort?.abort();
  karyaAbort = new AbortController();
  const { signal } = karyaAbort;

  const filterBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-karya-filter]'));
  const cards = Array.from(root.querySelectorAll<HTMLElement>('[data-karya-card]'));
  const emptyMsg = root.querySelector<HTMLElement>('[data-karya-empty]');
  const countEl = root.querySelector<HTMLElement>('[data-karya-count]');

  const backdrop = document.querySelector<HTMLElement>('[data-karya-backdrop]');
  const detailDrawer = document.getElementById('karya-detail-drawer');
  const submitDrawer = document.getElementById('karya-submit-drawer');

  const pendingSection = root.querySelector<HTMLElement>('[data-pending-section]');
  const pendingList = root.querySelector<HTMLElement>('[data-pending-list]');

  let lastTrigger: HTMLElement | null = null;
  let compressedPreviewUrl = '';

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
          countEl.textContent = `${visibleCount} karya ${cat === 'all' ? 'terkurasi' : 'ditemukan'}`;
        }
        ScrollTrigger.refresh();
      },
      { signal }
    );
  });

  // 2. Drawer Helpers
  const closeAllDrawers = () => {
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
    const wYear = detailDrawer.querySelector<HTMLElement>('[data-work-year]');
    const wTitle = detailDrawer.querySelector<HTMLElement>('[data-work-title]');
    const wCreator = detailDrawer.querySelector<HTMLElement>('[data-work-creator]');
    const wSummary = detailDrawer.querySelector<HTMLElement>('[data-work-summary]');
    const wStory = detailDrawer.querySelector<HTMLElement>('[data-work-story]');
    const wExtWrap = detailDrawer.querySelector<HTMLElement>('[data-work-ext-wrap]');
    const wExt = detailDrawer.querySelector<HTMLAnchorElement>('[data-work-ext]');
    const wScroll = detailDrawer.querySelector<HTMLElement>('[data-work-scroll]');

    if (wCat) wCat.textContent = `KARYA · ${work.categoryLabel.toUpperCase()}`;
    if (wMedia) wMedia.classList.toggle('is-portrait', work.aspect === 'portrait');
    if (wImg) {
      wImg.src = work.image;
      wImg.alt = `${work.title} oleh ${work.creator}`;
    }
    if (wYear) wYear.textContent = `Angkatan 37 · ${work.year}`;
    if (wTitle) wTitle.textContent = work.title;
    if (wCreator) wCreator.textContent = `Oleh ${work.creator}`;
    if (wSummary) wSummary.textContent = work.summary;
    if (wStory) wStory.textContent = work.story;

    if (wExtWrap && wExt) {
      if (work.externalUrl) {
        wExtWrap.hidden = false;
        wExt.href = work.externalUrl;
        wExt.textContent = `${work.externalLabel || 'Buka Tautan Karya'} ↗`;
      } else {
        wExtWrap.hidden = true;
      }
    }

    if (wScroll) wScroll.scrollTop = 0;
    detailDrawer.inert = false;
    detailDrawer.classList.add('is-open');
    detailDrawer.setAttribute('aria-hidden', 'false');
    backdrop?.classList.add('is-open');
    stopScroll();
    detailDrawer.querySelector<HTMLButtonElement>('[data-close-karya]')?.focus({ preventScroll: true });
  };

  const openSubmit = (trigger?: HTMLElement | null) => {
    if (!submitDrawer) return;
    lastTrigger = trigger ?? (document.activeElement as HTMLElement | null);
    const sScroll = submitDrawer.querySelector<HTMLElement>('[data-submit-scroll]');
    if (sScroll) sScroll.scrollTop = 0;
    submitDrawer.inert = false;
    submitDrawer.classList.add('is-open');
    submitDrawer.setAttribute('aria-hidden', 'false');
    backdrop?.classList.add('is-open');
    stopScroll();
    submitDrawer.querySelector<HTMLInputElement>('#karya-creator')?.focus({ preventScroll: true });
  };

  root.querySelectorAll<HTMLElement>('[data-open-work]').forEach((el) => {
    el.addEventListener(
      'click',
      () => {
        const id = el.dataset.openWork || '';
        const work = KARYA_WORKS.find((w) => w.id === id);
        if (work) openDetail(work, el);
      },
      { signal }
    );
  });

  root.querySelectorAll<HTMLElement>('[data-open-submit]').forEach((el) => {
    el.addEventListener('click', () => openSubmit(el), { signal });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-close-karya], [data-close-submit]').forEach((btn) => {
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

  // 3. Pending Local Queue Renderer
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
      badge.textContent =
        item.mode === 'api' ? 'Terkirim · Menunggu Moderasi' : 'Antrean Moderasi (Lokal)';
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
      delBtn.textContent = 'Batalkan draf';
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

  // 4. Submission Form + Client-Side WebP Compression + Future D1 API Bridge
  const form = submitDrawer?.querySelector<HTMLFormElement>('[data-karya-form]');
  const fileInput = submitDrawer?.querySelector<HTMLInputElement>('#karya-file-input');
  const fileMeta = submitDrawer?.querySelector<HTMLElement>('[data-file-meta]');
  const previewWrap = submitDrawer?.querySelector<HTMLElement>('[data-upload-preview]');
  const previewImg = submitDrawer?.querySelector<HTMLImageElement>('[data-upload-preview-img]');
  const statusEl = submitDrawer?.querySelector<HTMLElement>('[data-form-status]');

  fileInput?.addEventListener(
    'change',
    async () => {
      const file = fileInput.files?.[0];
      if (!file) {
        compressedPreviewUrl = '';
        if (previewWrap) previewWrap.hidden = true;
        return;
      }
      if (fileMeta) fileMeta.textContent = 'Mengompresi gambar ke WebP...';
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
        if (fileMeta) fileMeta.textContent = 'Gagal memproses gambar. Coba file JPG/PNG lain.';
      }
    },
    { signal }
  );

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
      const category = (String(fd.get('category') || 'desain') as KaryaCategory) || 'desain';
      const summary = String(fd.get('summary') || '').trim();
      const externalUrl = String(fd.get('externalUrl') || '').trim();
      const website = String(fd.get('website') || '').trim();

      if (!creator || !title || !summary) {
        if (statusEl) {
          statusEl.textContent = 'Mohon lengkapi nama anggota, judul karya, dan deskripsi singkat.';
        }
        return;
      }

      if (submitBtn) submitBtn.disabled = true;
      if (statusEl) statusEl.textContent = 'Menerbitkan karya langsung ke pameran...';

      const payload = {
        creator,
        author: creator,
        title,
        category,
        summary,
        externalUrl: externalUrl || undefined,
        image: compressedPreviewUrl || undefined,
        imageDataUrl: compressedPreviewUrl || undefined,
        website,
      };

      let mode: 'api' | 'local' = 'local';
      try {
        const res = await fetch('/api/karya', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (res.ok) mode = 'api';
      } catch {
        mode = 'local';
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }

      if (mode === 'api') {
        void syncPublicCms();
      } else {
        const nextItem: PendingSubmission = {
          id: `karya-${Date.now()}`,
          creator,
          title,
          category,
          categoryLabel: CAT_LABELS[category] || 'Karya',
          summary,
          externalUrl: externalUrl || undefined,
          previewDataUrl: compressedPreviewUrl || undefined,
          createdAt: new Date().toISOString(),
          mode,
        };
        const existing = readPending();
        writePending([{ ...nextItem, status: 'approved' } as PendingSubmission, ...existing]);
        renderPending();
      }

      form.reset();
      compressedPreviewUrl = '';
      if (previewWrap) previewWrap.hidden = true;
      if (fileMeta) {
        fileMeta.textContent =
          'Format JPG/PNG/WebP. Otomatis diperkecil ke lebar maks 1200px sebelum dikirim.';
      }
      if (statusEl) {
        statusEl.textContent =
          mode === 'api'
            ? 'Alhamdulillah, karyamu langsung tayang di Ruang Karya!'
            : 'Karyamu langsung tayang secara lokal (siap sinkron ke Cloudflare D1 saat live).';
      }

      window.setTimeout(() => {
        closeAllDrawers();
        if (mode === 'local') {
          pendingSection?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } else {
          document.querySelector('[data-karya-grid]')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 900);
    },
    { signal }
  );
}

export function destroyKarya(): void {
  karyaAbort?.abort();
  karyaAbort = null;
}
