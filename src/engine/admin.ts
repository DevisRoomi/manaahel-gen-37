import { ANNOUNCEMENTS } from '../data/info';
import { MARKET_PRODUCTS } from '../data/market';
import { KARYA_WORKS } from '../data/karya';
import { GALLERY_PHOTOS } from '../data/gallery';
import { MEMBERS } from '../data/members';
import { site } from '../data/site';
import { academy } from '../data/academy';
import {
  LOCAL_KEYS,
  readLocalJson,
  writeLocalJson,
  type AcademyCmsOverride,
  type CmsSettingsBundle,
  type GalleryItemOverride,
  type HiddenIdsOverride,
  type MembersCmsOverride,
  type SiteCmsOverride,
} from './cms-store';

let adminAbort: AbortController | null = null;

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

interface AdminPendataanRow {
  id: string;
  member_name: string;
  member_key: string;
  asal_daerah: string;
  domisili_sekarang?: string | null;
  kesibukan_kategori: string;
  kesibukan_detail: string;
  kontak_wa?: string | null;
  sosmed?: string | null;
  catatan?: string | null;
  motto?: string | null;
  pesan_kesan?: string | null;
  foto_url?: string | null;
  show_public?: number;
  show_photo?: number;
  show_wa?: number;
  show_sosmed?: number;
  profile_status?: string;
  created_at?: string;
}

const KESIBUKAN_ADMIN_LABELS: Record<string, string> = {
  kuliah: 'Kuliah / Studi Lanjut',
  pondok: 'Khidmah / Mengajar / Pondok',
  kerja: 'Bekerja',
  usaha: 'Wirausaha / Freelance',
  gap_year: 'Persiapan / Gap Year',
  lainnya: 'Lainnya',
};

function csvCell(value: unknown): string {
  let s = String(value ?? '').replace(/\r?\n/g, ' ');
  // Neutralize spreadsheet formula injection (Excel / Google Sheets)
  if (/^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  return `"${s.replace(/"/g, '""')}"`;
}

function downloadPendataanCsv(rows: AdminPendataanRow[], filename: string): void {
  const headers = [
    'Nama Lengkap',
    'Asal Daerah',
    'Tinggal Sekarang',
    'Kategori Kesibukan',
    'Detail Kesibukan',
    'Motto',
    'Pesan & Kesan',
    'No. WhatsApp',
    'Instagram / LinkedIn',
    'Izin Publik',
    'Tampil Foto',
    'Tampil WA',
    'Tampil Sosmed',
    'Status Profil',
    'Catatan Internal',
    'Waktu Kirim (UTC)',
  ];
  const lines = [
    headers.map(csvCell).join(','),
    ...rows.map((r) =>
      [
        r.member_name,
        r.asal_daerah,
        r.domisili_sekarang || '',
        KESIBUKAN_ADMIN_LABELS[r.kesibukan_kategori] || r.kesibukan_kategori,
        r.kesibukan_detail,
        r.motto || '',
        r.pesan_kesan || '',
        r.kontak_wa || '',
        r.sosmed || '',
        r.show_public ? 'Ya' : 'Tidak',
        r.show_photo ? 'Ya' : 'Tidak',
        r.show_wa ? 'Ya' : 'Tidak',
        r.show_sosmed ? 'Ya' : 'Tidak',
        r.profile_status || 'pending',
        r.catatan || '',
        r.created_at || '',
      ]
        .map(csvCell)
        .join(',')
    ),
  ];
  // UTF-8 BOM ensures Excel opens Indonesian/Arabic text cleanly
  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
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
  const statGaleri = root.querySelector<HTMLElement>('[data-stat-galeri]');
  const statMembers = root.querySelector<HTMLElement>('[data-stat-members]');
  const statPendataan = root.querySelector<HTMLElement>('[data-stat-pendataan]');

  const karyaListEl = root.querySelector<HTMLElement>('[data-karya-list]');
  const infoListEl = root.querySelector<HTMLElement>('[data-info-list]');
  const marketListEl = root.querySelector<HTMLElement>('[data-market-list]');
  const galeriListEl = root.querySelector<HTMLElement>('[data-galeri-list]');
  const galeriStaticListEl = root.querySelector<HTMLElement>('[data-galeri-static-list]');
  const galeriSearchInput = root.querySelector<HTMLInputElement>('[data-galeri-admin-search]');
  const memberListEl = root.querySelector<HTMLElement>('[data-member-list]');
  const memberCountEl = root.querySelector<HTMLElement>('[data-member-count]');
  const memberSearchInput = root.querySelector<HTMLInputElement>('[data-member-search]');
  const pendataanListEl = root.querySelector<HTMLElement>('[data-pendataan-list]');
  const pendataanMetaEl = root.querySelector<HTMLElement>('[data-pendataan-meta]');
  const pendataanSearchInput = root.querySelector<HTMLInputElement>('[data-pendataan-admin-search]');

  let pendataanRows: AdminPendataanRow[] = [];

  const infoForm = root.querySelector<HTMLFormElement>('[data-info-form]');
  const marketForm = root.querySelector<HTMLFormElement>('[data-market-form]');
  const galeriForm = root.querySelector<HTMLFormElement>('[data-galeri-form]');
  const siteForm = root.querySelector<HTMLFormElement>('[data-site-form]');
  const siteResetBtn = root.querySelector<HTMLButtonElement>('[data-site-reset]');
  const academyForm = root.querySelector<HTMLFormElement>('[data-academy-form]');
  const memberForm = root.querySelector<HTMLFormElement>('[data-member-form]');
  const refreshBtn = root.querySelector<HTMLButtonElement>('[data-refresh-all]');

  const tabs = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-studio-tab]'));
  const panels = Array.from(root.querySelectorAll<HTMLElement>('[data-studio-panel]'));

  const isLocalhost =
    window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
  let mode: 'api' | 'local' = 'api';

  // In-memory CMS settings cache
  let cmsSettings: CmsSettingsBundle = {};

  const getHidden = (): HiddenIdsOverride => ({
    gallery: [...(cmsSettings.hidden_ids?.gallery || [])],
    info: [...(cmsSettings.hidden_ids?.info || [])],
    market: [...(cmsSettings.hidden_ids?.market || [])],
    karya: [...(cmsSettings.hidden_ids?.karya || [])],
  });

  const getMembersOverride = (): MembersCmsOverride => ({
    add: [...(cmsSettings.members?.add || [])],
    remove: [...(cmsSettings.members?.remove || [])],
  });

  const getGalleryOverrides = (): Record<string, GalleryItemOverride> => ({
    ...(cmsSettings.gallery_overrides || {}),
  });

  const showToast = (msg: string, isErr = false) => {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.hidden = false;
    toastEl.classList.toggle('is-error', isErr);
    window.setTimeout(() => {
      toastEl.hidden = true;
    }, 4500);
  };

  const saveCmsKey = async <K extends keyof CmsSettingsBundle>(
    key: K,
    value: CmsSettingsBundle[K]
  ): Promise<boolean> => {
    cmsSettings = { ...cmsSettings, [key]: value };
    if (mode === 'local') {
      writeLocalJson(LOCAL_KEYS.cms, cmsSettings);
      return true;
    }
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ key, value }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || 'Gagal menyimpan pengaturan.', true);
        return false;
      }
      return true;
    } catch {
      showToast('Gagal menghubungi server D1.', true);
      return false;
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
    const hiddenSet = new Set(getHidden().karya);
    const pendingCount = rows.filter((r) => r.status === 'pending').length;
    const approvedDynamic = rows.filter((r) => r.status === 'approved').length;
    const visibleStatic = KARYA_WORKS.filter((w) => !hiddenSet.has(w.id)).length;
    if (statPending) statPending.textContent = String(pendingCount);
    if (statKarya) statKarya.textContent = String(visibleStatic + approvedDynamic);

    const dynHtml = rows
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
              <a href="/karya/?edit=${encodeURIComponent(item.id)}&admin=1" class="studio-btn studio-btn--sm studio-btn--ghost">Edit</a>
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
          </article>`;
      })
      .join('');

    const staticHtml = KARYA_WORKS.map((w) => {
      const isHidden = hiddenSet.has(w.id);
      return `
        <article class="studio-item is-static ${isHidden ? 'is-hidden-item' : ''}">
          <div class="studio-item__main">
            <div class="studio-item__meta tabular">
              <span>${escapeHtml(w.categoryLabel)}</span>
              <span>·</span>
              <span>${escapeHtml(w.year)}</span>
              <span class="studio-status ${isHidden ? 'is-rejected' : 'is-approved'}">${isHidden ? 'disembunyikan' : 'tampil'}</span>
            </div>
            <h3 class="studio-item__title">${escapeHtml(w.title)}</h3>
            <p class="studio-item__author">Oleh ${escapeHtml(w.creator)}</p>
          </div>
          <div class="studio-item__actions">
            <button type="button" class="studio-btn studio-btn--sm studio-btn--ghost" data-toggle-hide="karya" data-id="${escapeHtml(w.id)}">
              ${isHidden ? 'Tampilkan' : 'Sembunyikan'}
            </button>
          </div>
        </article>`;
    }).join('');

    karyaListEl.innerHTML =
      (dynHtml || `<p class="studio-empty">Belum ada kiriman karya baru di antrean.</p>`) +
      `<h3 class="studio-subhead studio-list--mt">Karya Kurasi Bawaan (${visibleStatic}/${KARYA_WORKS.length})</h3>` +
      staticHtml;
  };

  const renderInfo = (dynamicItems: Array<Record<string, unknown>>) => {
    if (!infoListEl) return;
    const hiddenSet = new Set(getHidden().info);
    const visibleStatic = ANNOUNCEMENTS.filter((a) => !hiddenSet.has(a.id)).length;
    if (statInfo) statInfo.textContent = String(visibleStatic + dynamicItems.length);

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

    const staticHtml = ANNOUNCEMENTS.map((it) => {
      const isHidden = hiddenSet.has(it.id);
      return `
      <article class="studio-item is-static ${isHidden ? 'is-hidden-item' : ''}">
        <div class="studio-item__main">
          <div class="studio-item__meta tabular">
            <span>${escapeHtml(it.tag)}</span>
            <span>·</span>
            <span class="studio-status ${isHidden ? 'is-rejected' : 'is-approved'}">${isHidden ? 'disembunyikan' : 'bawaan'}</span>
          </div>
          <h4 class="studio-item__title">${escapeHtml(it.title)}</h4>
        </div>
        <div class="studio-item__actions">
          <button type="button" class="studio-btn studio-btn--sm studio-btn--ghost" data-toggle-hide="info" data-id="${escapeHtml(it.id)}">
            ${isHidden ? 'Tampilkan' : 'Sembunyikan'}
          </button>
        </div>
      </article>`;
    }).join('');

    infoListEl.innerHTML = dynHtml + staticHtml;
  };

  const renderMarket = (dynamicItems: Array<Record<string, unknown>>) => {
    if (!marketListEl) return;
    const hiddenSet = new Set(getHidden().market);
    const visibleStatic = MARKET_PRODUCTS.filter((p) => !hiddenSet.has(p.slug)).length;
    if (statMarket) statMarket.textContent = String(visibleStatic + dynamicItems.length);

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

    const staticHtml = MARKET_PRODUCTS.map((it) => {
      const isHidden = hiddenSet.has(it.slug);
      return `
      <article class="studio-item is-static ${isHidden ? 'is-hidden-item' : ''}">
        <div class="studio-item__main">
          <div class="studio-item__meta tabular">
            <span>${escapeHtml(it.code)}</span>
            <span>·</span>
            <span>${escapeHtml(it.statusLabel)}</span>
            <span class="studio-status ${isHidden ? 'is-rejected' : 'is-approved'}">${isHidden ? 'disembunyikan' : 'bawaan'}</span>
          </div>
          <h4 class="studio-item__title">${escapeHtml(it.title)}</h4>
        </div>
        <div class="studio-item__actions">
          <button type="button" class="studio-btn studio-btn--sm studio-btn--ghost" data-toggle-hide="market" data-id="${escapeHtml(it.slug)}">
            ${isHidden ? 'Tampilkan' : 'Sembunyikan'}
          </button>
        </div>
      </article>`;
    }).join('');

    marketListEl.innerHTML = dynHtml + staticHtml;
  };

  let cachedDynGaleri: Array<Record<string, unknown>> = [];

  const renderGaleriStatic = () => {
    if (!galeriStaticListEl) return;
    const q = (galeriSearchInput?.value || '').trim().toLowerCase();
    const hiddenSet = new Set(getHidden().gallery);
    const overrides = getGalleryOverrides();
    const visibleStatic = GALLERY_PHOTOS.filter((p) => !hiddenSet.has(p.id)).length;
    if (statGaleri) statGaleri.textContent = String(visibleStatic + cachedDynGaleri.length);

    const matched = GALLERY_PHOTOS.filter((p) => {
      if (!q) return true;
      const ov = overrides[p.id];
      const text = `${p.code} ${ov?.title || p.title} ${ov?.location || p.location} ${p.categoryLabel}`.toLowerCase();
      return text.includes(q);
    }).slice(0, q ? 40 : 12);

    galeriStaticListEl.innerHTML =
      `<p class="studio-panel__desc">Menampilkan ${matched.length} dari ${GALLERY_PHOTOS.length} foto bawaan (gunakan pencarian untuk menemukan kode tertentu).</p>` +
      matched
        .map((p) => {
          const ov = overrides[p.id];
          const isHidden = hiddenSet.has(p.id);
          const title = ov?.title || p.title;
          const loc = ov?.location || p.location;
          return `
        <article class="studio-item is-static ${isHidden ? 'is-hidden-item' : ''}">
          <div class="studio-item__main">
            <div class="studio-item__meta tabular">
              <span>${escapeHtml(p.code)}</span>
              <span>·</span>
              <span>${escapeHtml(p.categoryLabel)}</span>
              <span class="studio-status ${isHidden ? 'is-rejected' : 'is-approved'}">${isHidden ? 'disembunyikan' : 'tampil'}</span>
            </div>
            <h4 class="studio-item__title">${escapeHtml(title)}</h4>
            <p class="studio-item__author">${escapeHtml(loc)}</p>
          </div>
          <div class="studio-item__actions">
            <button type="button" class="studio-btn studio-btn--sm studio-btn--ghost" data-edit-galeri="${escapeHtml(p.id)}">Edit</button>
            <button type="button" class="studio-btn studio-btn--sm studio-btn--ghost" data-toggle-hide="gallery" data-id="${escapeHtml(p.id)}">
              ${isHidden ? 'Tampilkan' : 'Sembunyikan'}
            </button>
          </div>
        </article>`;
        })
        .join('');
  };

  const renderGaleri = (dynamicItems: Array<Record<string, unknown>>) => {
    cachedDynGaleri = dynamicItems;
    if (galeriListEl) {
      if (!dynamicItems.length) {
        galeriListEl.innerHTML = `<p class="studio-empty">Belum ada foto tambahan di unggahan dinamis.</p>`;
      } else {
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
      }
    }
    renderGaleriStatic();
  };

  const hydrateFormsFromSettings = () => {
    const s = cmsSettings.site || {};
    if (siteForm) {
      const setVal = (name: string, val: string) => {
        const el = siteForm.elements.namedItem(name) as HTMLInputElement | HTMLTextAreaElement | null;
        if (el) el.value = val;
      };
      setVal('institution', s.institution ?? site.institution);
      setVal('location', s.location ?? site.location);
      setVal('mottoArHero', s.mottoArHero ?? site.mottoArHero);
      setVal('mottoIdHero', s.mottoIdHero ?? site.mottoIdHero);
      setVal('mottoSourceHero', s.mottoSourceHero ?? site.mottoSourceHero);
      setVal('mottoArIdentity', s.mottoArIdentity ?? site.mottoArIdentity);
      setVal('mottoIdIdentity', s.mottoIdIdentity ?? site.mottoIdIdentity);
      setVal('mottoArLegacy', s.mottoArLegacy ?? site.mottoArLegacy);
      setVal('mottoIdLegacy', s.mottoIdLegacy ?? site.mottoIdLegacy);
      setVal('instagram', s.instagram ?? site.socials.instagram);
      setVal('academy', s.academy ?? site.socials.academy);
      setVal('drive', s.drive ?? site.socials.drive);
      setVal('nextcloud', s.nextcloud ?? site.socials.nextcloud);
    }

    const a = cmsSettings.academy || {};
    if (academyForm) {
      const setVal = (name: string, val: string) => {
        const el = academyForm.elements.namedItem(name) as HTMLInputElement | HTMLTextAreaElement | null;
        if (el) el.value = val;
      };
      setVal('lead', a.lead ?? academy.lead);
      setVal('mottoAr', a.mottoAr ?? academy.mottoAr);
      setVal('mottoRef', a.mottoRef ?? academy.mottoRef);
      academy.curriculum.forEach((item, idx) => {
        const ov = a.curriculum?.[idx];
        setVal(`cur_title_${idx}`, ov?.title ?? item.title);
        setVal(`cur_meta_${idx}`, ov?.meta ?? item.meta);
        setVal(`cur_body_${idx}`, ov?.body ?? item.body);
      });
    }
  };

  const renderMembers = () => {
    if (!memberListEl) return;
    const ov = getMembersOverride();
    const removedSet = new Set(ov.remove.map((n) => n.toLowerCase()));
    const combined = Array.from(new Set([...MEMBERS, ...ov.add])).sort((a, b) =>
      a.localeCompare(b, 'id')
    );
    const activeCount = combined.filter((n) => !removedSet.has(n.toLowerCase())).length;
    if (statMembers) statMembers.textContent = String(activeCount);
    if (memberCountEl) memberCountEl.textContent = String(activeCount);

    const q = (memberSearchInput?.value || '').trim().toLowerCase();
    const filtered = combined.filter((n) => !q || n.toLowerCase().includes(q)).slice(0, q ? 80 : 40);
    memberListEl.innerHTML = filtered
      .map((name) => {
        const isRemoved = removedSet.has(name.toLowerCase());
        return `
        <article class="studio-item is-static ${isRemoved ? 'is-hidden-item' : ''}">
          <div class="studio-item__main">
            <h4 class="studio-item__title">${escapeHtml(name)}</h4>
          </div>
          <div class="studio-item__actions">
            <button type="button" class="studio-btn studio-btn--sm studio-btn--ghost" data-member-toggle="${escapeHtml(name)}">
              ${isRemoved ? 'Pulihkan' : 'Hapus'}
            </button>
          </div>
        </article>`;
      })
      .join('');
  };

  const getLatestPendataan = (rows: AdminPendataanRow[]): AdminPendataanRow[] => {
    const seen = new Set<string>();
    const out: AdminPendataanRow[] = [];
    // Rows are ordered created_at DESC so first encounter per member_key is the newest entry
    for (const r of rows) {
      const k = r.member_key || r.member_name.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(r);
    }
    return out;
  };

  const renderPendataan = () => {
    const uniqueCount = getLatestPendataan(pendataanRows).length;
    if (statPendataan) statPendataan.textContent = String(uniqueCount);
    if (pendataanMetaEl) {
      pendataanMetaEl.textContent = `${uniqueCount} / ${MEMBERS.length} anggota unik terdata (${pendataanRows.length} total kiriman). Hanya terlihat oleh admin.`;
    }
    if (!pendataanListEl) return;

    const q = (pendataanSearchInput?.value || '').trim().toLowerCase();
    const filtered = pendataanRows.filter((r) => {
      if (!q) return true;
      return [
        r.member_name,
        r.asal_daerah,
        r.domisili_sekarang || '',
        r.kesibukan_detail,
        KESIBUKAN_ADMIN_LABELS[r.kesibukan_kategori] || r.kesibukan_kategori,
        r.sosmed || '',
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });

    if (!filtered.length) {
      pendataanListEl.innerHTML = `<p class="studio-empty">${
        pendataanRows.length
          ? 'Tidak ada hasil yang cocok dengan pencarian.'
          : 'Belum ada kiriman pendataan. Bagikan tautan https://manaahel.my.id/pendataan ke grup angkatan.'
      }</p>`;
      return;
    }

    pendataanListEl.innerHTML = filtered
      .map((r) => {
        const kat = KESIBUKAN_ADMIN_LABELS[r.kesibukan_kategori] || r.kesibukan_kategori;
        const when = r.created_at ? r.created_at.slice(0, 16).replace('T', ' ') : '';
        const place = r.asal_daerah
          ? r.domisili_sekarang && r.domisili_sekarang !== r.asal_daerah
            ? `Asal ${r.asal_daerah} · Tinggal ${r.domisili_sekarang}`
            : `Asal ${r.asal_daerah}`
          : 'Pembaruan profil / foto (lanjutan)';
        const contactParts = [r.kontak_wa, r.sosmed].filter(Boolean).join(' · ');
        const status = r.profile_status || 'pending';
        const statusCls =
          status === 'approved' ? 'is-approved' : status === 'hidden' ? 'is-rejected' : 'is-pending';
        const statusLbl =
          status === 'approved' ? 'TAYANG' : status === 'hidden' ? 'DISEMBUNYIKAN' : 'PENDING';
        const pubChips = r.show_public
          ? `<span class="studio-status is-approved">PUB: YA</span>
             <span class="studio-status ${r.show_wa ? 'is-pending' : 'is-rejected'}">WA: ${r.show_wa ? 'TAMPIL' : 'PRIVAT'}</span>
             <span class="studio-status ${r.show_photo ? 'is-pending' : 'is-rejected'}">FOTO: ${r.show_photo ? 'TAMPIL' : 'TIDAK'}</span>
             <span class="studio-status ${r.show_sosmed ? 'is-pending' : 'is-rejected'}">IG: ${r.show_sosmed ? 'TAMPIL' : 'PRIVAT'}</span>`
          : `<span class="studio-status is-rejected">PRIVAT</span>`;
        const safeFoto =
          r.foto_url && (/^data:image\/(?:webp|jpeg|png);base64,/.test(r.foto_url) || /^(https?:\/\/|\/)/.test(r.foto_url))
            ? r.foto_url
            : '';
        return `
          <article class="studio-item">
            ${
              safeFoto
                ? `<img src="${escapeHtml(safeFoto)}" alt="Foto ${escapeHtml(r.member_name)}" class="studio-avatar" loading="lazy" />`
                : ''
            }
            <div class="studio-item__main">
              <div class="studio-item__meta tabular">
                <span class="studio-status ${statusCls}">${statusLbl}</span>
                <span>${escapeHtml(kat)}</span>
                ${when ? `<span>${escapeHtml(when)} UTC</span>` : ''}
                ${pubChips}
              </div>
              <h3 class="studio-item__title">${escapeHtml(r.member_name)}</h3>
              <p class="studio-item__author">${escapeHtml(place)}</p>
              ${r.kesibukan_detail ? `<p class="studio-item__summary">${escapeHtml(r.kesibukan_detail)}</p>` : ''}
              ${r.motto ? `<p class="studio-item__summary"><strong>Motto:</strong> “${escapeHtml(r.motto)}”</p>` : ''}
              ${r.pesan_kesan ? `<p class="studio-item__summary"><strong>Pesan &amp; Kesan:</strong> ${escapeHtml(r.pesan_kesan)}</p>` : ''}
              ${contactParts ? `<p class="studio-item__summary tabular">${escapeHtml(contactParts)}</p>` : ''}
              ${r.catatan ? `<p class="studio-item__summary"><em>Catatan admin: “${escapeHtml(r.catatan)}”</em></p>` : ''}
            </div>
            <div class="studio-item__actions">
              ${
                status !== 'approved' && r.show_public
                  ? `<button type="button" class="studio-btn studio-btn--sm studio-btn--gold" data-pendataan-act="approved" data-id="${escapeHtml(r.id)}">ACC Publik</button>`
                  : ''
              }
              ${
                status === 'approved'
                  ? `<button type="button" class="studio-btn studio-btn--sm studio-btn--ghost" data-pendataan-act="hidden" data-id="${escapeHtml(r.id)}">Sembunyikan</button>`
                  : ''
              }
              <button type="button" class="studio-btn studio-btn--sm studio-btn--danger" data-pendataan-del="${escapeHtml(r.id)}">Hapus</button>
            </div>
          </article>`;
      })
      .join('');
  };

  const loadAll = async () => {
    if (mode === 'local') {
      cmsSettings = readLocalJson<CmsSettingsBundle>(LOCAL_KEYS.cms, {});
      const localKarya = readLocalJson<AdminKaryaRow[]>(LOCAL_KEYS.karyaPending, []).map((k) => ({
        ...k,
        status: k.status || 'approved',
        localOnly: true,
      }));
      renderKarya(localKarya);
      renderInfo(readLocalJson<Array<Record<string, unknown>>>(LOCAL_KEYS.info, []));
      renderMarket(readLocalJson<Array<Record<string, unknown>>>(LOCAL_KEYS.market, []));
      renderGaleri(readLocalJson<Array<Record<string, unknown>>>(LOCAL_KEYS.gallery, []));
      pendataanRows = readLocalJson<AdminPendataanRow[]>(LOCAL_KEYS.pendataanLocal, []);
      hydrateFormsFromSettings();
      renderMembers();
      renderPendataan();
      return;
    }

    try {
      const [kRes, iRes, mRes, gRes, sRes, pRes] = await Promise.all([
        fetch('/api/admin/karya'),
        fetch('/api/admin/info'),
        fetch('/api/admin/market'),
        fetch('/api/admin/gallery'),
        fetch('/api/admin/settings'),
        fetch('/api/admin/pendataan'),
      ]);
      if (kRes.status === 401) {
        enterGate();
        return;
      }
      const [kData, iData, mData, gData, sData, pData] = await Promise.all([
        kRes.json(),
        iRes.json(),
        mRes.json(),
        gRes.json(),
        sRes.ok ? sRes.json() : Promise.resolve({ settings: {} }),
        pRes.ok ? pRes.json() : Promise.resolve({ items: [] }),
      ]);
      cmsSettings = (sData.settings || {}) as CmsSettingsBundle;
      renderKarya((kData.items || []) as AdminKaryaRow[]);
      renderInfo((iData.items || []) as Array<Record<string, unknown>>);
      renderMarket((mData.items || []) as Array<Record<string, unknown>>);
      renderGaleri((gData.items || []) as Array<Record<string, unknown>>);
      pendataanRows = (pData.items || []) as AdminPendataanRow[];
      hydrateFormsFromSettings();
      renderMembers();
      renderPendataan();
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

  // Search filters inside Admin tabs
  galeriSearchInput?.addEventListener('input', renderGaleriStatic, { signal });
  memberSearchInput?.addEventListener('input', renderMembers, { signal });
  pendataanSearchInput?.addEventListener('input', renderPendataan, { signal });

  // Delegated clicks for Karya / Info / Market / Galeri / Hide / Members
  root.addEventListener(
    'click',
    async (e) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;

      // Toggle hide/show on any built-in static item (karya / info / market / gallery)
      const hideBtn = target.closest<HTMLButtonElement>('[data-toggle-hide]');
      if (hideBtn) {
        const bucket = hideBtn.dataset.toggleHide as keyof HiddenIdsOverride;
        const id = hideBtn.dataset.id || '';
        const hidden = getHidden();
        const set = new Set(hidden[bucket]);
        const hiding = !set.has(id);
        if (hiding) set.add(id);
        else set.delete(id);
        hidden[bucket] = Array.from(set);
        const ok = await saveCmsKey('hidden_ids', hidden);
        if (ok) {
          showToast(hiding ? 'Item disembunyikan dari publik.' : 'Item ditampilkan kembali.');
          loadAll();
        }
        return;
      }

      // Edit metadata of any built-in gallery photo
      const editGalBtn = target.closest<HTMLButtonElement>('[data-edit-galeri]');
      if (editGalBtn) {
        const id = editGalBtn.dataset.editGaleri || '';
        const basePhoto = GALLERY_PHOTOS.find((p) => p.id === id);
        if (!basePhoto) return;
        const overrides = getGalleryOverrides();
        const cur = overrides[id] || {};
        const nextTitle = window.prompt('Judul foto:', cur.title || basePhoto.title);
        if (nextTitle === null) return;
        const nextLoc = window.prompt('Lokasi foto:', cur.location || basePhoto.location);
        if (nextLoc === null) return;
        overrides[id] = {
          ...cur,
          title: nextTitle.trim() || basePhoto.title,
          location: nextLoc.trim() || basePhoto.location,
        };
        const ok = await saveCmsKey('gallery_overrides', overrides);
        if (ok) {
          showToast(`Metadata ${basePhoto.code} diperbarui.`);
          renderGaleriStatic();
        }
        return;
      }

      // Toggle remove/restore member name
      const memberBtn = target.closest<HTMLButtonElement>('[data-member-toggle]');
      if (memberBtn) {
        const name = memberBtn.dataset.memberToggle || '';
        const ov = getMembersOverride();
        const lower = name.toLowerCase();
        const exists = ov.remove.some((r) => r.toLowerCase() === lower);
        if (exists) {
          ov.remove = ov.remove.filter((r) => r.toLowerCase() !== lower);
        } else {
          ov.remove.push(name);
        }
        const ok = await saveCmsKey('members', ov);
        if (ok) {
          showToast(exists ? `Nama "${name}" dipulihkan.` : `Nama "${name}" disembunyikan dari Beranda.`);
          renderMembers();
        }
        return;
      }

      const karyaActBtn = target.closest<HTMLButtonElement>('[data-karya-act]');
      if (karyaActBtn) {
        const id = karyaActBtn.dataset.id || '';
        const status = karyaActBtn.dataset.karyaAct || 'approved';
        if (mode === 'local') {
          const list = readLocalJson<AdminKaryaRow[]>(LOCAL_KEYS.karyaPending, []).map((it) =>
            it.id === id ? { ...it, status } : it
          );
          writeLocalJson(LOCAL_KEYS.karyaPending, list);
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
          const list = readLocalJson<AdminKaryaRow[]>(LOCAL_KEYS.karyaPending, []).filter((it) => it.id !== id);
          writeLocalJson(LOCAL_KEYS.karyaPending, list);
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
          const list = readLocalJson<Array<Record<string, unknown>>>(LOCAL_KEYS.info, []).filter(
            (it) => it.id !== id
          );
          writeLocalJson(LOCAL_KEYS.info, list);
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
          const list = readLocalJson<Array<Record<string, unknown>>>(LOCAL_KEYS.market, []).filter(
            (it) => it.id !== id
          );
          writeLocalJson(LOCAL_KEYS.market, list);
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

      const exportBtn = target.closest<HTMLButtonElement>('[data-export-csv]');
      if (exportBtn) {
        const variant = exportBtn.dataset.exportCsv;
        const rows = variant === 'all' ? pendataanRows : getLatestPendataan(pendataanRows);
        if (!rows.length) {
          showToast('Belum ada data pendataan untuk diunduh.', true);
          return;
        }
        const stamp = new Date().toISOString().slice(0, 10);
        const name =
          variant === 'all'
            ? `pendataan-manaahel-3726-semua-${stamp}.csv`
            : `pendataan-manaahel-3726-terbaru-${stamp}.csv`;
        downloadPendataanCsv(rows, name);
        showToast(`CSV berhasil diunduh (${rows.length} baris).`);
        return;
      }

      const pendataanActBtn = target.closest<HTMLButtonElement>('[data-pendataan-act]');
      if (pendataanActBtn) {
        const id = pendataanActBtn.dataset.id || '';
        const profile_status = pendataanActBtn.dataset.pendataanAct || 'pending';
        if (mode === 'local') {
          pendataanRows = pendataanRows.map((r) => (r.id === id ? { ...r, profile_status } : r));
          writeLocalJson(LOCAL_KEYS.pendataanLocal, pendataanRows);
          renderPendataan();
          showToast(
            profile_status === 'approved'
              ? 'Profil disetujui tampil publik (pratinjau lokal).'
              : 'Profil disembunyikan dari publik (pratinjau lokal).'
          );
          return;
        }
        const res = await fetch('/api/admin/pendataan', {
          method: 'PATCH',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ id, profile_status }),
        });
        if (res.ok) {
          pendataanRows = pendataanRows.map((r) => (r.id === id ? { ...r, profile_status } : r));
          renderPendataan();
          showToast(
            profile_status === 'approved'
              ? 'Profil anggota disetujui & langsung tayang di dinding 203 Nama.'
              : 'Profil disembunyikan dari dinding 203 Nama.'
          );
        } else {
          showToast('Gagal memperbarui status profil.', true);
        }
        return;
      }

      const pendataanDelBtn = target.closest<HTMLButtonElement>('[data-pendataan-del]');
      if (pendataanDelBtn) {
        const id = pendataanDelBtn.dataset.pendataanDel || '';
        if (mode === 'local') {
          pendataanRows = pendataanRows.filter((r) => r.id !== id);
          writeLocalJson(LOCAL_KEYS.pendataanLocal, pendataanRows);
          showToast('Entri pendataan lokal dihapus.');
          renderPendataan();
          return;
        }
        const res = await fetch(`/api/admin/pendataan?id=${encodeURIComponent(id)}`, {
          method: 'DELETE',
        });
        if (res.ok) {
          pendataanRows = pendataanRows.filter((r) => r.id !== id);
          renderPendataan();
          showToast('Entri pendataan dihapus.');
        } else {
          showToast('Gagal menghapus entri pendataan.', true);
        }
        return;
      }

      const galeriDelBtn = target.closest<HTMLButtonElement>('[data-galeri-del]');
      if (galeriDelBtn) {
        const id = galeriDelBtn.dataset.galeriDel || '';
        if (mode === 'local') {
          const list = readLocalJson<Array<Record<string, unknown>>>(LOCAL_KEYS.gallery, []).filter(
            (it) => it.id !== id
          );
          writeLocalJson(LOCAL_KEYS.gallery, list);
          showToast('Foto lokal dihapus.');
          loadAll();
          return;
        }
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
        const list = [payload, ...readLocalJson<Array<Record<string, unknown>>>(LOCAL_KEYS.info, [])];
        writeLocalJson(LOCAL_KEYS.info, list);
        infoForm.reset();
        showToast('Pengumuman disimpan di mode pratinjau lokal & tampil di /info.');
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
        const list = [payload, ...readLocalJson<Array<Record<string, unknown>>>(LOCAL_KEYS.market, [])];
        writeLocalJson(LOCAL_KEYS.market, list);
        marketForm.reset();
        showToast('Produk ditambahkan & langsung tampil di /market.');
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
      const fd = new FormData(galeriForm);
      const file = fd.get('file') as File | null;
      if (!file) return;
      try {
        const webpDataUrl = await compressImageToWebp(file, mode === 'local' ? 960 : 1280, 0.78);
        const meta = {
          id: `gal-dyn-${Date.now()}`,
          code: `MNHL-R${Math.floor(100 + Math.random() * 899)}`,
          title: String(fd.get('title') || '').trim(),
          category: String(fd.get('category') || 'kebersamaan'),
          category_label: String(fd.get('category') || 'kebersamaan'),
          period: String(fd.get('period') || 'Semester 2 · 2026').trim(),
          location: String(fd.get('location') || "Ma'had Al-Furqon, Sidayu").trim(),
          caption: String(fd.get('caption') || '').trim(),
          src: webpDataUrl,
          src_thumb: webpDataUrl,
        };
        if (mode === 'local') {
          const list = [meta, ...readLocalJson<Array<Record<string, unknown>>>(LOCAL_KEYS.gallery, [])];
          writeLocalJson(LOCAL_KEYS.gallery, list);
          galeriForm.reset();
          showToast('Foto WebP tersimpan di pratinjau lokal & tampil di /galeri.');
          loadAll();
          return;
        }
        const res = await fetch('/api/admin/gallery', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ ...meta, image: webpDataUrl }),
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

  siteForm?.addEventListener(
    'submit',
    async (e) => {
      e.preventDefault();
      const fd = new FormData(siteForm);
      const nextSite: SiteCmsOverride = {
        institution: String(fd.get('institution') || '').trim(),
        location: String(fd.get('location') || '').trim(),
        mottoArHero: String(fd.get('mottoArHero') || '').trim(),
        mottoIdHero: String(fd.get('mottoIdHero') || '').trim(),
        mottoSourceHero: String(fd.get('mottoSourceHero') || '').trim(),
        mottoArIdentity: String(fd.get('mottoArIdentity') || '').trim(),
        mottoIdIdentity: String(fd.get('mottoIdIdentity') || '').trim(),
        mottoArLegacy: String(fd.get('mottoArLegacy') || '').trim(),
        mottoIdLegacy: String(fd.get('mottoIdLegacy') || '').trim(),
        instagram: String(fd.get('instagram') || '').trim(),
        academy: String(fd.get('academy') || '').trim(),
        drive: String(fd.get('drive') || '').trim(),
        nextcloud: String(fd.get('nextcloud') || '').trim(),
      };
      const ok = await saveCmsKey('site', nextSite);
      if (ok) showToast('Pengaturan Homepage & tautan tersimpan.');
    },
    { signal }
  );

  siteResetBtn?.addEventListener(
    'click',
    async () => {
      const ok = await saveCmsKey('site', {});
      if (ok) {
        hydrateFormsFromSettings();
        showToast('Pengaturan Homepage dikembalikan ke bawaan.');
      }
    },
    { signal }
  );

  academyForm?.addEventListener(
    'submit',
    async (e) => {
      e.preventDefault();
      const fd = new FormData(academyForm);
      const nextAcad: AcademyCmsOverride = {
        lead: String(fd.get('lead') || '').trim(),
        mottoAr: String(fd.get('mottoAr') || '').trim(),
        mottoRef: String(fd.get('mottoRef') || '').trim(),
        curriculum: academy.curriculum.map((_, idx) => ({
          title: String(fd.get(`cur_title_${idx}`) || '').trim(),
          meta: String(fd.get(`cur_meta_${idx}`) || '').trim(),
          body: String(fd.get(`cur_body_${idx}`) || '').trim(),
        })),
      };
      const ok = await saveCmsKey('academy', nextAcad);
      if (ok) showToast('Konten halaman /academy berhasil diperbarui.');
    },
    { signal }
  );

  memberForm?.addEventListener(
    'submit',
    async (e) => {
      e.preventDefault();
      const fd = new FormData(memberForm);
      const name = String(fd.get('memberName') || '').trim();
      if (!name) return;
      const ov = getMembersOverride();
      const lower = name.toLowerCase();
      ov.remove = ov.remove.filter((r) => r.toLowerCase() !== lower);
      if (![...MEMBERS, ...ov.add].some((n) => n.toLowerCase() === lower)) {
        ov.add.push(name);
      }
      const ok = await saveCmsKey('members', ov);
      if (ok) {
        memberForm.reset();
        showToast(`Nama "${name}" ditambahkan ke daftar anggota.`);
        renderMembers();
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
        await fetch('/api/admin/logout', { method: 'POST' }).catch((err) => {
          console.warn('Gagal menghubungi endpoint logout:', err);
        });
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
        envPill.textContent = data.hasDb
          ? data.hasMedia
            ? 'Cloudflare D1 + R2 Aktif'
            : 'Cloudflare D1 Aktif (R2 Opsional)'
          : 'Pages API Aktif (D1 Belum Terikat)';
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
