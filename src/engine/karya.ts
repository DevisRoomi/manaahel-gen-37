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
import { getDynamicKaryaById, isDynamicKaryaId, syncKaryaFeaturedLayout, syncPublicCms } from './cms-sync';
import { LOCAL_KEYS, readLocalJson, writeLocalJson } from './cms-store';

const PENDING_STORAGE_KEY = LOCAL_KEYS.karyaPending;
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

interface EditState {
  id: string;
  token: string;
  adminMode: boolean;
  existingImageUrl: string;
  removeImage: boolean;
}

function readPending(): PendingSubmission[] {
  const parsed = readLocalJson<unknown>(PENDING_STORAGE_KEY, []);
  return Array.isArray(parsed) ? (parsed as PendingSubmission[]) : [];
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

function readEditTokens(): Record<string, string> {
  const data = readLocalJson<Record<string, string>>(LOCAL_KEYS.karyaEditTokens, {});
  return data && typeof data === 'object' ? data : {};
}

function saveEditToken(id: string, token: string): void {
  if (!id || !token) return;
  const map = readEditTokens();
  map[id] = token;
  writeLocalJson(LOCAL_KEYS.karyaEditTokens, map);
}

/**
 * Client-side canvas image compressor: converts uploaded JPG/PNG/WebP to crisp lightweight WebP.
 * Targets <= 160 KB so covers work seamlessly both on Cloudflare R2 and direct D1 fallback.
 */
async function compressImageToWebp(
  file: File
): Promise<{ dataUrl: string; kb: number; width: number; height: number }> {
  const bitmap = await createImageBitmap(file);
  const attempts: { maxW: number; quality: number }[] = [
    { maxW: 900, quality: 0.78 },
    { maxW: 720, quality: 0.68 },
    { maxW: 560, quality: 0.58 },
  ];

  let bestUrl = '';
  let bestBytes = 0;
  let bestW = bitmap.width;
  let bestH = bitmap.height;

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
    bestW = width;
    bestH = height;
    if (approxBytes <= 155_000) break;
  }

  bitmap.close();
  return {
    dataUrl: bestUrl,
    kb: Math.max(1, Math.round(bestBytes / 1024)),
    width: bestW,
    height: bestH,
  };
}

async function copyText(text: string): Promise<boolean> {
  if (!navigator.clipboard?.writeText) return false;
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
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

  const form = submitDrawer?.querySelector<HTMLFormElement>('[data-karya-form]');
  const submitKicker = submitDrawer?.querySelector<HTMLElement>('[data-submit-kicker]');
  const submitTitle = submitDrawer?.querySelector<HTMLElement>('[data-submit-title]');
  const submitDesc = submitDrawer?.querySelector<HTMLElement>('[data-submit-desc]');
  const submitNote = submitDrawer?.querySelector<HTMLElement>('[data-submit-note]');
  const submitBtn = submitDrawer?.querySelector<HTMLButtonElement>('[data-submit-btn]');
  const fileInput = submitDrawer?.querySelector<HTMLInputElement>('#karya-file-input');
  const fileMeta = submitDrawer?.querySelector<HTMLElement>('[data-file-meta]');
  const previewWrap = submitDrawer?.querySelector<HTMLElement>('[data-upload-preview]');
  const previewImg = submitDrawer?.querySelector<HTMLImageElement>('[data-upload-preview-img]');
  const removeCoverBtn = submitDrawer?.querySelector<HTMLButtonElement>('[data-remove-cover-btn]');
  const statusEl = submitDrawer?.querySelector<HTMLElement>('[data-form-status]');

  const receiptCard = submitDrawer?.querySelector<HTMLElement>('[data-edit-receipt]');
  const receiptCodeInput = submitDrawer?.querySelector<HTMLInputElement>('[data-receipt-code]');
  const receiptLinkInput = submitDrawer?.querySelector<HTMLInputElement>('[data-receipt-link]');
  const receiptFeedback = submitDrawer?.querySelector<HTMLElement>('[data-receipt-feedback]');
  const copyCodeBtn = submitDrawer?.querySelector<HTMLButtonElement>('[data-copy-code]');
  const copyLinkBtn = submitDrawer?.querySelector<HTMLButtonElement>('[data-copy-link]');
  const receiptDoneBtn = submitDrawer?.querySelector<HTMLButtonElement>('[data-receipt-done]');

  const defaultFileHint =
    'Format JPG/PNG/WebP. Pratinjau menampilkan rasio penuh tanpa terpotong dan otomatis diperkecil ringan (~30–90 KB).';

  let lastTrigger: HTMLElement | null = null;
  let compressedPreviewUrl = '';
  let activeDetailWork: KaryaItem | null = null;
  let editState: EditState | null = null;

  // Read optional deep-link ?edit=<id>&token=<token> or ?edit=<id>&admin=1
  const urlParams = new URLSearchParams(window.location.search);
  const pendingDeepLink = urlParams.get('edit')
    ? {
        id: (urlParams.get('edit') || '').trim(),
        token: (urlParams.get('token') || '').trim(),
        adminMode: urlParams.get('admin') === '1',
      }
    : null;
  if (pendingDeepLink) {
    // Strip sensitive token query string from browser address bar immediately
    window.history.replaceState({}, '', window.location.pathname);
  }
  let deepLinkHandled = false;

  const setStatus = (msg: string, isError = false) => {
    if (!statusEl) return;
    statusEl.textContent = msg;
    statusEl.classList.toggle('is-error', isError);
  };

  const resetFormModeToCreate = () => {
    editState = null;
    compressedPreviewUrl = '';
    form?.reset();
    if (form) form.hidden = false;
    if (receiptCard) receiptCard.hidden = true;
    if (submitNote) submitNote.hidden = false;
    if (submitKicker) submitKicker.textContent = 'KIRIM KARYA · GRATIS';
    if (submitTitle) submitTitle.textContent = 'Bagikan Karyamu';
    if (submitDesc) {
      submitDesc.innerHTML =
        'Bisa untuk <strong>buku / e-book PDF</strong>, <strong>video tutorial &amp; YouTube</strong>, desain, foto, kaligrafi, tulisan, audio kajian, template, atau proyek koding. Langsung tayang dan bebas biaya.';
    }
    if (submitBtn) {
      submitBtn.textContent = 'Terbitkan Karya Gratis →';
      submitBtn.disabled = false;
    }
    if (previewWrap) previewWrap.hidden = true;
    if (removeCoverBtn) removeCoverBtn.hidden = true;
    if (fileMeta) fileMeta.textContent = defaultFileHint;
    setStatus('');
  };

  const applyFilter = (cat: string) => {
    const grid = root.querySelector<HTMLElement>('[data-karya-grid]');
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
    syncKaryaFeaturedLayout(grid);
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
    activeDetailWork = work;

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

    const editBox = detailDrawer.querySelector<HTMLElement>('[data-work-edit-box]');
    const editBtn = detailDrawer.querySelector<HTMLButtonElement>('[data-detail-edit-btn]');
    const tokenToggle = detailDrawer.querySelector<HTMLButtonElement>('[data-detail-token-toggle]');
    const tokenForm = detailDrawer.querySelector<HTMLFormElement>('[data-detail-token-form]');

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

    // Self-edit controls (dynamic D1 works only)
    const isDyn = isDynamicKaryaId(work.id);
    const savedToken = readEditTokens()[work.id] || '';
    if (editBox && editBtn && tokenToggle && tokenForm) {
      tokenForm.hidden = true;
      tokenForm.reset();
      if (!isDyn) {
        editBox.hidden = true;
      } else {
        editBox.hidden = false;
        editBtn.hidden = !savedToken;
        tokenToggle.hidden = Boolean(savedToken);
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
    resetFormModeToCreate();
    lastTrigger = trigger ?? (document.activeElement as HTMLElement | null);
    submitDrawer.inert = false;
    submitDrawer.classList.add('is-open');
    submitDrawer.setAttribute('aria-hidden', 'false');
    backdrop?.classList.add('is-open');
    stopScroll();
    const sScroll = submitDrawer.querySelector<HTMLElement>('[data-submit-scroll]');
    if (sScroll) sScroll.scrollTop = 0;
    submitDrawer
      .querySelector<HTMLButtonElement>('[data-close-submit]')
      ?.focus({ preventScroll: true });
  };

  const openEditDrawer = (
    work: KaryaItem,
    opts: { token?: string; adminMode?: boolean; trigger?: HTMLElement | null } = {}
  ) => {
    if (!submitDrawer || !form) return;
    // Close detail drawer if currently open
    if (detailDrawer?.classList.contains('is-open')) {
      stopVideoEmbed();
      detailDrawer.classList.remove('is-open');
      detailDrawer.setAttribute('aria-hidden', 'true');
      detailDrawer.inert = true;
    }

    lastTrigger = opts.trigger ?? (document.activeElement as HTMLElement | null);
    const token = opts.token || readEditTokens()[work.id] || '';
    const adminMode = Boolean(opts.adminMode);
    editState = {
      id: work.id,
      token,
      adminMode,
      existingImageUrl: work.image || '',
      removeImage: false,
    };
    compressedPreviewUrl = '';
    form.reset();
    form.hidden = false;
    if (receiptCard) receiptCard.hidden = true;
    if (submitNote) submitNote.hidden = true;
    if (submitKicker) {
      submitKicker.textContent = adminMode ? 'EDIT KARYA · ADMIN STUDIO' : 'EDIT KARYA · PEMILIK';
    }
    if (submitTitle) submitTitle.textContent = 'Perbarui Karyamu';
    if (submitDesc) {
      submitDesc.textContent = adminMode
        ? 'Kamu sedang mengubah karya ini dengan sesi Admin Studio. Biarkan gambar sampul kosong jika tidak ingin mengganti.'
        : 'Ubah judul, deskripsi, tautan, atau ganti gambar sampul. Biarkan pilihan file kosong jika sampul sekarang sudah pas.';
    }
    if (submitBtn) {
      submitBtn.textContent = 'Simpan Perubahan →';
      submitBtn.disabled = false;
    }

    const setField = (name: string, val: string) => {
      const el = form.elements.namedItem(name) as
        | HTMLInputElement
        | HTMLTextAreaElement
        | HTMLSelectElement
        | null;
      if (el) el.value = val;
    };
    setField('creator', work.creator);
    setField('title', work.title);
    setField('category', work.category);
    setField('summary', work.summary);
    setField('externalUrl', work.externalUrl || '');
    setField('body', work.story || '');

    if (previewImg && previewWrap && removeCoverBtn && fileMeta) {
      if (work.image) {
        previewImg.src = work.image;
        previewWrap.hidden = false;
        removeCoverBtn.hidden = false;
        removeCoverBtn.textContent = 'Hapus sampul saat ini';
        fileMeta.textContent = 'Sampul saat ini tetap dipakai kecuali kamu memilih gambar baru atau klik hapus.';
      } else {
        previewWrap.hidden = true;
        removeCoverBtn.hidden = true;
        fileMeta.textContent = defaultFileHint;
      }
    }
    setStatus('');

    submitDrawer.inert = false;
    submitDrawer.classList.add('is-open');
    submitDrawer.setAttribute('aria-hidden', 'false');
    backdrop?.classList.add('is-open');
    stopScroll();
    const sScroll = submitDrawer.querySelector<HTMLElement>('[data-submit-scroll]');
    if (sScroll) sScroll.scrollTop = 0;
    submitDrawer
      .querySelector<HTMLButtonElement>('[data-close-submit]')
      ?.focus({ preventScroll: true });
  };

  // Detail drawer Edit actions
  detailDrawer
    ?.querySelector<HTMLButtonElement>('[data-detail-edit-btn]')
    ?.addEventListener(
      'click',
      (e) => {
        if (!activeDetailWork) return;
        const token = readEditTokens()[activeDetailWork.id] || '';
        openEditDrawer(activeDetailWork, { token, trigger: e.currentTarget as HTMLElement });
      },
      { signal }
    );

  detailDrawer
    ?.querySelector<HTMLButtonElement>('[data-detail-token-toggle]')
    ?.addEventListener(
      'click',
      () => {
        const tokenForm = detailDrawer.querySelector<HTMLFormElement>('[data-detail-token-form]');
        if (!tokenForm) return;
        tokenForm.hidden = !tokenForm.hidden;
        if (!tokenForm.hidden) {
          tokenForm.querySelector<HTMLInputElement>('input[name="editToken"]')?.focus();
        }
      },
      { signal }
    );

  detailDrawer
    ?.querySelector<HTMLFormElement>('[data-detail-token-form]')
    ?.addEventListener(
      'submit',
      (e) => {
        e.preventDefault();
        if (!activeDetailWork) return;
        const fd = new FormData(e.currentTarget as HTMLFormElement);
        const token = String(fd.get('editToken') || '').trim();
        if (token.length < 16) {
          window.alert('Masukkan kode edit lengkap yang kamu simpan saat mengunggah karya.');
          return;
        }
        openEditDrawer(activeDetailWork, { token, trigger: e.currentTarget as HTMLElement });
      },
      { signal }
    );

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
      const submitBtnEl = target?.closest<HTMLElement>('[data-open-submit]');
      if (submitBtnEl) openSubmit(submitBtnEl);
    },
    { signal }
  );

  // Dynamic D1 karya event bridges from cms-sync.ts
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

  document.addEventListener(
    'mnhl:edit-karya',
    (e) => {
      const custom = e as CustomEvent<{
        work: KaryaItem;
        token?: string;
        trigger?: HTMLElement | null;
      }>;
      if (custom.detail?.work) {
        openEditDrawer(custom.detail.work, {
          token: custom.detail.token,
          trigger: custom.detail.trigger || null,
        });
      }
    },
    { signal }
  );

  // Handle deep-link ?edit=<id>&token=<token> or ?edit=<id>&admin=1 once dynamic works hydrate
  const tryOpenDeepLink = () => {
    if (!pendingDeepLink || deepLinkHandled) return;
    const work = getDynamicKaryaById(pendingDeepLink.id);
    if (!work) return;
    deepLinkHandled = true;
    openEditDrawer(work, {
      token: pendingDeepLink.token,
      adminMode: pendingDeepLink.adminMode,
    });
  };
  document.addEventListener('mnhl:karya-hydrated', tryOpenDeepLink, { signal });
  tryOpenDeepLink();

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

  // Receipt copy buttons
  copyCodeBtn?.addEventListener(
    'click',
    async () => {
      const ok = await copyText(receiptCodeInput?.value || '');
      if (receiptFeedback) {
        receiptFeedback.textContent = ok ? 'Kode edit tersalin ke clipboard.' : 'Salin kode secara manual di kolom atas.';
      }
    },
    { signal }
  );
  copyLinkBtn?.addEventListener(
    'click',
    async () => {
      const ok = await copyText(receiptLinkInput?.value || '');
      if (receiptFeedback) {
        receiptFeedback.textContent = ok ? 'Link edit tersalin — simpan di catatan pribadimu!' : 'Salin link secara manual di kolom atas.';
      }
    },
    { signal }
  );
  receiptDoneBtn?.addEventListener(
    'click',
    () => {
      closeAllDrawers();
      resetFormModeToCreate();
      document
        .querySelector('[data-karya-grid]')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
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

  // 4. Submission & Edit Form + Uncropped WebP Preview + D1 API Bridge
  fileInput?.addEventListener(
    'change',
    async () => {
      const file = fileInput.files?.[0];
      if (!file) {
        compressedPreviewUrl = '';
        if (editState?.existingImageUrl && !editState.removeImage && previewImg && previewWrap) {
          previewImg.src = editState.existingImageUrl;
          previewWrap.hidden = false;
          if (removeCoverBtn) removeCoverBtn.hidden = false;
        } else {
          if (previewWrap) previewWrap.hidden = true;
          if (removeCoverBtn) removeCoverBtn.hidden = true;
        }
        if (fileMeta) fileMeta.textContent = defaultFileHint;
        return;
      }
      if (fileMeta) fileMeta.textContent = 'Mengompresi gambar ke WebP ringan...';
      try {
        const { dataUrl, kb, width, height } = await compressImageToWebp(file);
        compressedPreviewUrl = dataUrl;
        if (editState) editState.removeImage = false;
        if (previewImg) previewImg.src = dataUrl;
        if (previewWrap) previewWrap.hidden = false;
        if (removeCoverBtn) removeCoverBtn.hidden = !editState;
        const orient =
          height > width * 1.05 ? 'Potret' : width > height * 1.05 ? 'Lanskap' : 'Persegi';
        if (fileMeta) {
          fileMeta.textContent = `Siap dikirim · ${width}×${height} px (${orient}) · WebP (~${kb} KB).`;
        }
      } catch {
        compressedPreviewUrl = '';
        if (previewWrap) previewWrap.hidden = true;
        if (fileMeta) fileMeta.textContent = 'Gagal memproses gambar. Coba file JPG/PNG lain.';
      }
    },
    { signal }
  );

  removeCoverBtn?.addEventListener(
    'click',
    () => {
      if (!editState) return;
      editState.removeImage = true;
      compressedPreviewUrl = '';
      if (fileInput) fileInput.value = '';
      if (previewWrap) previewWrap.hidden = true;
      if (removeCoverBtn) removeCoverBtn.hidden = true;
      if (fileMeta) {
        fileMeta.textContent =
          'Sampul lama akan dihapus saat perubahan disimpan. Pilih file baru jika ingin mengganti.';
      }
    },
    { signal }
  );

  form?.addEventListener(
    'submit',
    async (e) => {
      e.preventDefault();
      if (!form || submitBtn?.disabled) return;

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

      // EDIT MODE -> PATCH /api/karya
      if (editState) {
        setStatus('Menyimpan perubahan karya...');
        const patchPayload = {
          id: editState.id,
          editToken: editState.adminMode ? undefined : editState.token,
          creator,
          author: creator,
          title,
          category,
          summary,
          body: bodyNote,
          externalUrl,
          image: compressedPreviewUrl || undefined,
          removeImage: editState.removeImage && !compressedPreviewUrl,
        };
        try {
          const res = await fetch('/api/karya', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(patchPayload),
          });
          if (!res.ok) {
            const errJson = (await res.json().catch(() => ({}))) as { error?: string };
            setStatus(errJson.error || `Gagal menyimpan perubahan (status ${res.status}).`, true);
            if (submitBtn) submitBtn.disabled = false;
            return;
          }
          if (!editState.adminMode && editState.token) {
            saveEditToken(editState.id, editState.token);
          }
          await syncPublicCms();
          const activeFilter =
            root.querySelector<HTMLButtonElement>('[data-karya-filter].is-active')?.dataset
              .karyaFilter || 'all';
          applyFilter(activeFilter);
          setStatus('Perubahan berhasil disimpan dan langsung tayang!');
          window.setTimeout(() => {
            closeAllDrawers();
            resetFormModeToCreate();
          }, 850);
        } catch {
          setStatus('Gagal menghubungi server untuk menyimpan perubahan.', true);
          if (submitBtn) submitBtn.disabled = false;
        }
        return;
      }

      // CREATE MODE -> POST /api/karya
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
      let createdId = '';
      let createdToken = '';
      try {
        const res = await fetch('/api/karya', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          mode = 'api';
          const resJson = (await res.json().catch(() => ({}))) as {
            id?: string;
            editToken?: string;
          };
          createdId = String(resJson.id || '');
          createdToken = String(resJson.editToken || '');
          if (createdId && createdToken) {
            saveEditToken(createdId, createdToken);
          }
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
        writePending([nextItem, ...readPending()]);
        renderPending();
      }

      form.reset();
      compressedPreviewUrl = '';
      if (previewWrap) previewWrap.hidden = true;
      if (fileMeta) fileMeta.textContent = defaultFileHint;

      if (mode === 'api' && createdId && createdToken && receiptCard) {
        const editLink = `${window.location.origin}/karya/?edit=${encodeURIComponent(createdId)}&token=${encodeURIComponent(createdToken)}`;
        if (receiptCodeInput) receiptCodeInput.value = createdToken;
        if (receiptLinkInput) receiptLinkInput.value = editLink;
        if (receiptFeedback) receiptFeedback.textContent = '';
        if (submitNote) submitNote.hidden = true;
        form.hidden = true;
        receiptCard.hidden = false;
        const sScroll = submitDrawer?.querySelector<HTMLElement>('[data-submit-scroll]');
        if (sScroll) sScroll.scrollTop = 0;
        return;
      }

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
