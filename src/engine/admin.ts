import { ANNOUNCEMENTS } from '../data/info';
import { MARKET_PRODUCTS } from '../data/market';
import { KARYA_WORKS } from '../data/karya';

let adminAbort: AbortController | null = null;

const LOCAL_KARYA_KEY = 'mnhl_karya_pending_v1';
const LOCAL_INFO_KEY = 'mnhl_admin_info_v1';
const LOCAL_MARKET_KEY = 'mnhl_admin_market_v1';

interface AdminKaryaRow {
  id: string;
  code: string;
  title: string;
  author_name?: string;
  author?: string;
  category_label?: string;
  categoryLabel?: string;
  summary: string;
  status: string;
  created_at?: string;
  dateLabel?: string;
  localOnly?: boolean;
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function compressImageToWebp(file: File, maxDim = 1280, quality = 0.8): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas tidak tersedia.');
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  return canvas.toDataURL('image/webp', quality);
}

export function initAdmin(): void {
  const root = document.querySelector<HTMLElement>('[data-admin-root]');
  if (!root) return;

  adminAbort?.abort();
  adminAbort = new AbortController();
  const { signal } = adminAbort;

  const envPill = root.querySelector<HTMLElement>('[data-admin-env]');
  const gateEl = root.querySelector<HTMLElement>('[data-admin-gate]');
  const appEl = root.querySelector<HTMLElement>('[data-admin-app]');
  const logoutBtn = root.querySelector<HTMLButtonElement>('[data-admin-logout]');
  const loginForm = root.querySelector<HTMLFormElement>('[data-admin-login-form]');
  const loginMsg = root.querySelector<HTMLElement>('[data-admin-login-msg]');
  const localBtn = root.querySelector<HTMLButtonElement>('[data-admin-local-btn]');
  const toastEl = root.querySelector<HTMLElement>('[data-admin-toast]');

  const statPending = root.querySelector<HTMLElement>('[data-stat-pending]');
  const statKarya = root.querySelector<HTMLElement>('[data-stat-karya]');
  const statInfo = root.querySelector<HTMLElement>('[data-stat-info]');
  const statMarket = root.querySelector<HTMLElement>('[data-stat-market]');

  const karyaListEl = root.querySelector<HTMLElement>('[data-karya-list]');
  const infoListEl = root.querySelector<HTMLElement>('[data-info-list]');
  const marketListEl = root.querySelector<HTMLElement>('[data-market-list]');
  const galeriListEl = root.querySelector<HTMLElement>('[data-galeri-list]');

  const infoForm = root.querySelector<HTMLFormElement>('[data-info-form]');
  const marketForm = root.querySelector<HTMLFormElement>('[data-market-form]');
  const galeriForm = root.querySelector<HTMLFormElement>('[data-galeri-form]');
  const refreshBtn = root.querySelector<HTMLButtonElement>('[data-refresh-all]');

  const tabs = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-studio-tab]'));
  const panels = Array.from(root.querySelectorAll<HTMLElement>('[data-studio-panel]'));

  const isLocalhost =
    window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
  let mode: 'api' | 'local' = 'api';

  const showToast = (msg: string, isErr = false) => {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.hidden = false;
    toastEl.classList.toggle('is-error', isErr);
    window.setTimeout(() => {
      toastEl.hidden = true;
    }, 4500);
  };

  const readLocal = <T,>(key: string): T[] => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T[]) : [];
    } catch {
      return [];
    }
  };

  const writeLocal = (key: string, items: unknown[]) => {
    try {
      localStorage.setItem(key, JSON.stringify(items));
    } catch {
      // ignore quota error
    }
  };

  // Switch tabs
  tabs.forEach((tab) => {
    tab.addEventListener(
      'click',
      () => {
        const target = tab.dataset.studioTab;
        tabs.forEach((t) => {
          const active = t === tab;
          t.classList.toggle('is-active', active);
          t.setAttribute('aria-selected', String(active));
        });
        panels.forEach((p) => {
          p.hidden = p.dataset.studioPanel !== target;
        });
      },
      { signal }
    );
  });

  const renderKarya = (rows: AdminKaryaRow[]) => {
    if (!karyaListEl) return;
    const pendingCount = rows.filter((r) => r.status === 'pending').length;
    const approvedDynamic = rows.filter((r) => r.status === 'approved').length;
    if (statPending) statPending.textContent = String(pendingCount);
    if (statKarya) statKarya.textContent = String(KARYA_WORKS.length + approvedDynamic);

    if (!rows.length) {
      karyaListEl.innerHTML = `<p class="studio-empty">Belum ada kiriman karya baru di antrean. Kiriman dari halaman /karya akan otomatis masuk di sini.</p>`;
      return;
    }

    karyaListEl.innerHTML = rows
      .map((item) => {
        const author = item.author_name || item.author || 'Anggota 3726';
        const cat = item.category_label || item.categoryLabel || 'Karya';
        const badgeClass =
          item.status === 'approved'
            ? 'is-approved'
            : item.status === 'rejected'
              ? 'is-rejected'
              : 'is-pending';
        return `
          <article class="studio-item" data-karya-row="${escapeHtml(item.id)}">
            <div class="studio-item__main">
              <div class="studio-item__meta tabular">
                <span>${escapeHtml(item.code || 'MNHL-K')}</span>
                <span>·</span>
                <span>${escapeHtml(cat)}</span>
                <span class="studio-status ${badgeClass}">${escapeHtml(item.status)}</span>
              </div>
              <h3 class="studio-item__title">${escapeHtml(item.title)}</h3>
              <p class="studio-item__author">Oleh ${escapeHtml(author)}</p>
              <p class="studio-item__summary">${escapeHtml(item.summary)}</p>
            </div>
            <div class="studio-item__actions">
              ${
                item.status !== 'approved'
                  ? `<button type="button" class="studio-btn studio-btn--sm studio-btn--gold" data-karya-act="approved" data-id="${escapeHtml(item.id)}">Setujui</button>`
                  : ''
              }
              ${
                item.status !== 'rejected'
                  ? `<button type="button" class="studio-btn studio-btn--sm studio-btn--ghost" data-karya-act="rejected" data-id="${escapeHtml(item.id)}">Tolak</button>`
                  : ''
              }
              <button type="button" class="studio-btn studio-btn--sm studio-btn--danger" data-karya-del="${escapeHtml(item.id)}">Hapus</button>
            </div>
          </article>
        `;
      })
      .join('');
  };

  const renderInfo = (dynamicItems: Array<Record<string, unknown>>) => {
    if (!infoListEl) return;
    if (statInfo) statInfo.textContent = String(ANNOUNCEMENTS.length + dynamicItems.length);

    const dynHtml = dynamicItems
      .map(
        (it) => `
      <article class="studio-item">
        <div class="studio-item__main">
          <div class="studio-item__meta tabular">
            <span>${escapeHtml(String(it.code || 'INFO'))}</span>
            <span>·</span>
            <span>${escapeHtml(String(it.category_label || it.category || 'Info'))}</span>
            ${it.pinned ? '<span class="studio-status is-approved">Pinned</span>' : ''}
          </div>
          <h4 class="studio-item__title">${escapeHtml(String(it.title || ''))}</h4>
          <p class="studio-item__summary">${escapeHtml(String(it.summary || ''))}</p>
        </div>
        <div class="studio-item__actions">
          <button type="button" class="studio-btn studio-btn--sm studio-btn--danger" data-info-del="${escapeHtml(String(it.id || ''))}">Hapus</button>
        </div>
      </article>`
      )
      .join('');

    const staticHtml = ANNOUNCEMENTS.map(
      (it) => `
      <article class="studio-item is-static">
        <div class="studio-item__main">
          <div class="studio-item__meta tabular">
            <span>${escapeHtml(it.tag)}</span>
            <span>·</span>
            <span>Statis Bawaan</span>
          </div>
          <h4 class="studio-item__title">${escapeHtml(it.title)}</h4>
        </div>
      </article>`
    ).join('');

    infoListEl.innerHTML = dynHtml + staticHtml;
  };

  const renderMarket = (dynamicItems: Array<Record<string, unknown>>) => {
    if (!marketListEl) return;
    if (statMarket) statMarket.textContent = String(MARKET_PRODUCTS.length + dynamicItems.length);

    const dynHtml = dynamicItems
      .map(
        (it) => `
      <article class="studio-item">
        <div class="studio-item__main">
          <div class="studio-item__meta tabular">
            <span>${escapeHtml(String(it.code || 'MNHL'))}</span>
            <span>·</span>
            <span>${escapeHtml(String(it.price_label || it.priceLabel || ''))}</span>
            <span class="studio-status is-approved">${escapeHtml(String(it.status || 'available'))}</span>
          </div>
          <h4 class="studio-item__title">${escapeHtml(String(it.name || ''))}</h4>
        </div>
        <div class="studio-item__actions">
          <button type="button" class="studio-btn studio-btn--sm studio-btn--danger" data-market-del="${escapeHtml(String(it.id || ''))}">Hapus</button>
        </div>
      </article>`
      )
      .join('');

    const staticHtml = MARKET_PRODUCTS.map(
      (it) => `
      <article class="studio-item is-static">
        <div class="studio-item__main">
          <div class="studio-item__meta tabular">
            <span>${escapeHtml(it.code)}</span>
            <span>·</span>
            <span>${escapeHtml(it.priceLabel)}</span>
            <span>· Statis Bawaan</span>
          </div>
          <h4 class="studio-item__title">${escapeHtml(it.title)}</h4>
        </div>
      </article>`
    ).join('');

    marketListEl.innerHTML = dynHtml + staticHtml;
  };

  const renderGaleri = (dynamicItems: Array<Record<string, unknown>>) => {
    if (!galeriListEl) return;
    if (!dynamicItems.length) {
      galeriListEl.innerHTML = `<p class="studio-empty">Belum ada foto tambahan di Cloudflare R2. Foto kurasi utama tersimpan statis di repositori.</p>`;
      return;
    }
    galeriListEl.innerHTML = dynamicItems
      .map(
        (it) => `
      <article class="studio-item">
        <div class="studio-item__main">
          <div class="studio-item__meta tabular">
            <span>${escapeHtml(String(it.code || 'MNHL-R'))}</span>
            <span>·</span>
            <span>${escapeHtml(String(it.category_label || ''))}</span>
          </div>
          <h4 class="studio-item__title">${escapeHtml(String(it.title || ''))}</h4>
        </div>
        <div class="studio-item__actions">
          <button type="button" class="studio-btn studio-btn--sm studio-btn--danger" data-galeri-del="${escapeHtml(String(it.id || ''))}">Hapus</button>
        </div>
      </article>`
      )
      .join('');
  };

  const loadAll = async () => {
    if (mode === 'local') {
      const localKarya = readLocal<AdminKaryaRow>(LOCAL_KARYA_KEY).map((k) => ({
        ...k,
        status: k.status || 'pending',
        localOnly: true,
      }));
      renderKarya(localKarya);
      renderInfo(readLocal<Record<string, unknown>>(LOCAL_INFO_KEY));
      renderMarket(readLocal<Record<string, unknown>>(LOCAL_MARKET_KEY));
      renderGaleri([]);
      return;
    }

    try {
      const [kRes, iRes, mRes, gRes] = await Promise.all([
        fetch('/api/admin/karya'),
        fetch('/api/admin/info'),
        fetch('/api/admin/market'),
        fetch('/api/admin/gallery'),
      ]);
      if (kRes.status === 401) {
        enterGate();
        return;
      }
      const [kData, iData, mData, gData] = await Promise.all([
        kRes.json(),
        iRes.json(),
        mRes.json(),
        gRes.json(),
      ]);
      renderKarya((kData.items || []) as AdminKaryaRow[]);
      renderInfo((iData.items || []) as Array<Record<string, unknown>>);
      renderMarket((mData.items || []) as Array<Record<string, unknown>>);
      renderGaleri((gData.items || []) as Array<Record<string, unknown>>);
    } catch {
      showToast('Gagal memuat data dari Cloudflare API.', true);
    }
  };

  const enterApp = () => {
    if (gateEl) gateEl.hidden = true;
    if (appEl) appEl.hidden = false;
    if (logoutBtn) logoutBtn.hidden = false;
    loadAll();
  };

  const enterGate = () => {
    if (gateEl) gateEl.hidden = false;
    if (appEl) appEl.hidden = true;
    if (logoutBtn) logoutBtn.hidden = true;
  };

  // Delegated clicks for Karya / Info / Market / Galeri actions
  root.addEventListener(
    'click',
    async (e) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;

      const karyaActBtn = target.closest<HTMLButtonElement>('[data-karya-act]');
      if (karyaActBtn) {
        const id = karyaActBtn.dataset.id || '';
        const status = karyaActBtn.dataset.karyaAct || 'approved';
        if (mode === 'local') {
          const list = readLocal<AdminKaryaRow>(LOCAL_KARYA_KEY).map((it) =>
            it.id === id ? { ...it, status } : it
          );
          writeLocal(LOCAL_KARYA_KEY, list);
          showToast(`Status karya diubah menjadi "${status}" (pratinjau lokal).`);
          loadAll();
          return;
        }
        const res = await fetch('/api/admin/karya', {
          method: 'PATCH',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ id, status }),
        });
        if (res.ok) {
          showToast(`Karya berhasil diubah ke status ${status}.`);
          loadAll();
        } else {
          showToast('Gagal memperbarui status karya.', true);
        }
        return;
      }

      const karyaDelBtn = target.closest<HTMLButtonElement>('[data-karya-del]');
      if (karyaDelBtn) {
        const id = karyaDelBtn.dataset.karyaDel || '';
        if (mode === 'local') {
          const list = readLocal<AdminKaryaRow>(LOCAL_KARYA_KEY).filter((it) => it.id !== id);
          writeLocal(LOCAL_KARYA_KEY, list);
          showToast('Kiriman dihapus dari antrean lokal.');
          loadAll();
          return;
        }
        const res = await fetch(`/api/admin/karya?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
        if (res.ok) {
          showToast('Karya dihapus permanen.');
          loadAll();
        }
        return;
      }

      const infoDelBtn = target.closest<HTMLButtonElement>('[data-info-del]');
      if (infoDelBtn) {
        const id = infoDelBtn.dataset.infoDel || '';
        if (mode === 'local') {
          const list = readLocal<Record<string, unknown>>(LOCAL_INFO_KEY).filter((it) => it.id !== id);
          writeLocal(LOCAL_INFO_KEY, list);
          showToast('Pengumuman lokal dihapus.');
          loadAll();
          return;
        }
        const res = await fetch(`/api/admin/info?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
        if (res.ok) {
          showToast('Pengumuman dihapus.');
          loadAll();
        }
        return;
      }

      const marketDelBtn = target.closest<HTMLButtonElement>('[data-market-del]');
      if (marketDelBtn) {
        const id = marketDelBtn.dataset.marketDel || '';
        if (mode === 'local') {
          const list = readLocal<Record<string, unknown>>(LOCAL_MARKET_KEY).filter((it) => it.id !== id);
          writeLocal(LOCAL_MARKET_KEY, list);
          showToast('Produk lokal dihapus.');
          loadAll();
          return;
        }
        const res = await fetch(`/api/admin/market?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
        if (res.ok) {
          showToast('Produk dihapus.');
          loadAll();
        }
        return;
      }

      const galeriDelBtn = target.closest<HTMLButtonElement>('[data-galeri-del]');
      if (galeriDelBtn) {
        const id = galeriDelBtn.dataset.galeriDel || '';
        const res = await fetch(`/api/admin/gallery?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
        if (res.ok) {
          showToast('Foto R2 dihapus.');
          loadAll();
        }
      }
    },
    { signal }
  );

  // Forms
  infoForm?.addEventListener(
    'submit',
    async (e) => {
      e.preventDefault();
      const fd = new FormData(infoForm);
      const payload = {
        id: `info-${Date.now()}`,
        code: `INFO-${Math.floor(10 + Math.random() * 89)}`,
        title: String(fd.get('title') || '').trim(),
        category: String(fd.get('category') || 'penting'),
        category_label: String(fd.get('category') || 'Penting'),
        pinned: fd.get('pinned') === 'on',
        summary: String(fd.get('summary') || '').trim(),
        body: String(fd.get('body') || '').trim(),
        ctaLabel: String(fd.get('ctaLabel') || '').trim(),
        ctaUrl: String(fd.get('ctaUrl') || '').trim(),
      };

      if (mode === 'local') {
        const list = [payload, ...readLocal<Record<string, unknown>>(LOCAL_INFO_KEY)];
        writeLocal(LOCAL_INFO_KEY, list);
        infoForm.reset();
        showToast('Pengumuman disimpan di mode pratinjau lokal.');
        loadAll();
        return;
      }

      const res = await fetch('/api/admin/info', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        infoForm.reset();
        showToast('Pengumuman berhasil diterbitkan ke Cloudflare D1.');
        loadAll();
      } else {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || 'Gagal menyimpan pengumuman.', true);
      }
    },
    { signal }
  );

  marketForm?.addEventListener(
    'submit',
    async (e) => {
      e.preventDefault();
      const fd = new FormData(marketForm);
      const payload = {
        id: `prod-${Date.now()}`,
        code: `MNHL-${Math.floor(10 + Math.random() * 89)}`,
        name: String(fd.get('name') || '').trim(),
        category: String(fd.get('category') || 'apparel'),
        status: String(fd.get('status') || 'available'),
        priceLabel: String(fd.get('priceLabel') || '').trim(),
        imageUrl: String(fd.get('imageUrl') || '/media/market/tee-white-1200.webp').trim(),
        description: String(fd.get('description') || '').trim(),
      };

      if (mode === 'local') {
        const list = [payload, ...readLocal<Record<string, unknown>>(LOCAL_MARKET_KEY)];
        writeLocal(LOCAL_MARKET_KEY, list);
        marketForm.reset();
        showToast('Produk ditambahkan di mode pratinjau lokal.');
        loadAll();
        return;
      }

      const res = await fetch('/api/admin/market', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        marketForm.reset();
        showToast('Produk baru disimpan ke Cloudflare D1.');
        loadAll();
      } else {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || 'Gagal menyimpan produk.', true);
      }
    },
    { signal }
  );

  galeriForm?.addEventListener(
    'submit',
    async (e) => {
      e.preventDefault();
      if (mode === 'local') {
        showToast('Unggah foto R2 aktif setelah deploy ke Cloudflare Pages + binding R2.', true);
        return;
      }
      const fd = new FormData(galeriForm);
      const file = fd.get('file') as File | null;
      if (!file) return;
      try {
        const webpDataUrl = await compressImageToWebp(file, 1280, 0.8);
        const res = await fetch('/api/admin/gallery', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            title: String(fd.get('title') || '').trim(),
            category: String(fd.get('category') || 'kebersamaan'),
            period: String(fd.get('period') || 'Semester 2 · 2026').trim(),
            location: String(fd.get('location') || "Ma'had Al-Furqon, Sidayu").trim(),
            caption: String(fd.get('caption') || '').trim(),
            image: webpDataUrl,
          }),
        });
        if (res.ok) {
          galeriForm.reset();
          showToast('Foto WebP berhasil diunggah ke Cloudflare R2.');
          loadAll();
        } else {
          const err = await res.json().catch(() => ({}));
          showToast(err.error || 'Gagal mengunggah foto.', true);
        }
      } catch {
        showToast('Gagal memproses berkas gambar.', true);
      }
    },
    { signal }
  );

  // Login submit
  loginForm?.addEventListener(
    'submit',
    async (e) => {
      e.preventDefault();
      const fd = new FormData(loginForm);
      const password = String(fd.get('password') || '');
      if (loginMsg) loginMsg.textContent = 'Memverifikasi kunci akses...';

      try {
        const res = await fetch('/api/admin/login', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ password }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.ok) {
          mode = 'api';
          if (loginMsg) loginMsg.textContent = '';
          enterApp();
        } else {
          if (loginMsg) loginMsg.textContent = data.error || 'Kunci akses tidak sesuai.';
        }
      } catch {
        if (loginMsg) {
          loginMsg.textContent = isLocalhost
            ? 'Server Cloudflare Functions belum aktif di Astro dev lokal. Gunakan tombol Mode Pratinjau Lokal.'
            : 'Gagal menghubungi server otentikasi.';
        }
      }
    },
    { signal }
  );

  localBtn?.addEventListener(
    'click',
    () => {
      if (!isLocalhost) return;
      mode = 'local';
      if (envPill) envPill.textContent = 'Pratinjau Lokal · LocalStorage';
      enterApp();
    },
    { signal }
  );

  logoutBtn?.addEventListener(
    'click',
    async () => {
      if (mode === 'api') {
        await fetch('/api/admin/logout', { method: 'POST' }).catch(() => {});
      }
      enterGate();
    },
    { signal }
  );

  refreshBtn?.addEventListener('click', () => loadAll(), { signal });

  // Initial session probe
  fetch('/api/admin/login')
    .then(async (res) => {
      if (!res.ok) throw new Error('no-api');
      const data = await res.json();
      if (envPill) {
        envPill.textContent = data.hasDb ? 'Cloudflare D1 + R2 Aktif' : 'Pages API Aktif (D1 Belum Terikat)';
      }
      if (data.authenticated) {
        mode = 'api';
        enterApp();
      } else {
        enterGate();
      }
    })
    .catch(() => {
      if (envPill) {
        envPill.textContent = isLocalhost ? 'Dev Lokal (Functions Siap Deploy)' : 'Menunggu Konfigurasi API';
      }
      if (isLocalhost && localBtn) {
        localBtn.hidden = false;
      }
      enterGate();
    });
}

export function destroyAdmin(): void {
  adminAbort?.abort();
  adminAbort = null;
}
