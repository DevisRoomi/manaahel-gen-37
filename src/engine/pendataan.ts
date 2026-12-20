import { MEMBERS } from '../data/members';
import { LOCAL_KEYS, readLocalJson, writeLocalJson } from './cms-store';

let pendataanAbort: AbortController | null = null;

const KESIBUKAN_LABELS: Record<string, string> = {
  kuliah: 'Kuliah / Studi Lanjut',
  pondok: 'Khidmah / Mengajar / Pondok',
  kerja: 'Bekerja',
  usaha: 'Wirausaha / Freelance',
  gap_year: 'Persiapan / Gap Year',
  lainnya: 'Lainnya',
};

const MEMBER_LOOKUP = new Set(
  MEMBERS.map((n) => n.trim().toLowerCase().replace(/[^a-z0-9]/g, ''))
);

interface LocalPendataanRow {
  id: string;
  member_name: string;
  member_key: string;
  asal_daerah: string;
  domisili_sekarang?: string;
  kesibukan_kategori: string;
  kesibukan_detail: string;
  kontak_wa?: string;
  sosmed?: string;
  catatan?: string;
  motto?: string;
  pesan_kesan?: string;
  foto_url?: string;
  show_public?: number;
  show_photo?: number;
  show_wa?: number;
  show_sosmed?: number;
  profile_status?: string;
  created_at: string;
}

function normKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

async function compressProfilePhoto(
  file: File
): Promise<{ dataUrl: string; kb: number; width: number; height: number }> {
  const bitmap = await createImageBitmap(file);
  const attempts: { maxW: number; quality: number }[] = [
    { maxW: 720, quality: 0.78 },
    { maxW: 560, quality: 0.68 },
    { maxW: 440, quality: 0.58 },
  ];
  let bestUrl = '';
  let bestBytes = 0;
  let bestW = bitmap.width;
  let bestH = bitmap.height;

  for (const step of attempts) {
    const scale = Math.min(1, step.maxW / Math.max(bitmap.width, bitmap.height));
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
    if (approxBytes <= 145_000) break;
  }

  bitmap.close();
  return {
    dataUrl: bestUrl,
    kb: Math.max(1, Math.round(bestBytes / 1024)),
    width: bestW,
    height: bestH,
  };
}

export function initPendataan(): void {
  const root = document.querySelector<HTMLElement>('[data-pendataan-root]');
  if (!root) return;

  pendataanAbort?.abort();
  pendataanAbort = new AbortController();
  const { signal } = pendataanAbort;

  const totalMembers = MEMBERS.length;
  const countEl = root.querySelector<HTMLElement>('[data-pendataan-count]');
  const barWrap = root.querySelector<HTMLElement>('[data-pendataan-bar-wrap]');
  const barFill = root.querySelector<HTMLElement>('[data-pendataan-bar]');
  const subEl = root.querySelector<HTMLElement>('[data-pendataan-sub]');

  const modeTabs = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-pendataan-mode]'));
  const modeHint = root.querySelector<HTMLElement>('[data-pendataan-mode-hint]');
  const modeInput = root.querySelector<HTMLInputElement>('[data-pendataan-mode-input]');
  const fullOnlyRows = Array.from(root.querySelectorAll<HTMLElement>('[data-full-only]'));
  const reqStars = Array.from(root.querySelectorAll<HTMLElement>('[data-req-star]'));

  const form = root.querySelector<HTMLFormElement>('[data-pendataan-form]');
  const nameInput = root.querySelector<HTMLInputElement>('[data-pendataan-name-input]');
  const nameHint = root.querySelector<HTMLElement>('[data-pendataan-name-hint]');
  const asalInput = root.querySelector<HTMLInputElement>('#pendataan-asal');
  const detailInput = root.querySelector<HTMLInputElement>('#pendataan-detail');

  const optPublic = root.querySelector<HTMLInputElement>('[data-opt-public]');
  const optSub = root.querySelector<HTMLElement>('[data-opt-sub]');
  const optPhoto = root.querySelector<HTMLInputElement>('[data-opt-photo]');
  const photoBox = root.querySelector<HTMLElement>('[data-photo-box]');
  const fotoInput = root.querySelector<HTMLInputElement>('[data-foto-input]');
  const fotoMeta = root.querySelector<HTMLElement>('[data-foto-meta]');
  const fotoPreview = root.querySelector<HTMLElement>('[data-foto-preview]');
  const fotoPreviewImg = root.querySelector<HTMLImageElement>('[data-foto-preview-img]');

  const statusEl = root.querySelector<HTMLElement>('[data-pendataan-status]');
  const submitBtn = root.querySelector<HTMLButtonElement>('[data-pendataan-submit]');

  const doneCard = root.querySelector<HTMLElement>('[data-pendataan-done]');
  const doneSummary = root.querySelector<HTMLElement>('[data-pendataan-done-summary]');
  const doneNote = root.querySelector<HTMLElement>('[data-pendataan-done-note]');
  const againBtn = root.querySelector<HTMLButtonElement>('[data-pendataan-again]');

  let currentMode: 'full' | 'supplement' = 'full';
  let compressedFotoUrl = '';

  const applyMode = (mode: 'full' | 'supplement') => {
    currentMode = mode;
    if (modeInput) modeInput.value = mode;
    modeTabs.forEach((btn) => {
      const active = btn.dataset.pendataanMode === mode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    const isSupp = mode === 'supplement';
    fullOnlyRows.forEach((row) => {
      row.hidden = isSupp;
    });
    reqStars.forEach((star) => {
      star.hidden = isSupp;
    });
    if (asalInput) asalInput.required = !isSupp;
    if (detailInput) detailInput.required = !isSupp;
    if (modeHint) {
      modeHint.textContent = isSupp
        ? 'Sudah mengisi sebelumnya? Data lamamu tetap aman — cukup ketik namamu lalu tambahkan Motto, Pesan & Kesan, Foto, atau atur izin tampilan publik.'
        : 'Isi seluruh informasi dasar di bawah. Data lamamu tidak akan tertimpa atau terhapus.';
    }
    if (submitBtn) {
      submitBtn.textContent = isSupp ? 'Kirim Pembaruan Profil →' : 'Kirim Pendataan →';
    }
    if (isSupp && optPublic && !optPublic.checked) {
      optPublic.checked = true;
      if (optSub) optSub.hidden = false;
    }
  };

  modeTabs.forEach((btn) => {
    btn.addEventListener(
      'click',
      () => {
        applyMode(btn.dataset.pendataanMode === 'supplement' ? 'supplement' : 'full');
      },
      { signal }
    );
  });

  // Consent checkbox reveals
  optPublic?.addEventListener(
    'change',
    () => {
      if (optSub) optSub.hidden = !optPublic.checked;
    },
    { signal }
  );

  optPhoto?.addEventListener(
    'change',
    () => {
      if (photoBox) photoBox.hidden = !optPhoto.checked;
      if (!optPhoto.checked) {
        compressedFotoUrl = '';
        if (fotoInput) fotoInput.value = '';
        if (fotoPreview) fotoPreview.hidden = true;
        if (fotoMeta) fotoMeta.textContent = 'Format JPG/PNG/WebP (maks ~150 KB setelah kompresi).';
      }
    },
    { signal }
  );

  fotoInput?.addEventListener(
    'change',
    async () => {
      const file = fotoInput.files?.[0];
      if (!file) {
        compressedFotoUrl = '';
        if (fotoPreview) fotoPreview.hidden = true;
        if (fotoMeta) fotoMeta.textContent = 'Format JPG/PNG/WebP (maks ~150 KB setelah kompresi).';
        return;
      }
      if (fotoMeta) fotoMeta.textContent = 'Mengompresi foto ke WebP ringan...';
      try {
        const { dataUrl, kb, width, height } = await compressProfilePhoto(file);
        compressedFotoUrl = dataUrl;
        if (fotoPreviewImg) fotoPreviewImg.src = dataUrl;
        if (fotoPreview) fotoPreview.hidden = false;
        if (fotoMeta) fotoMeta.textContent = `Siap dikirim · ${width}×${height} px · WebP (~${kb} KB).`;
      } catch {
        compressedFotoUrl = '';
        if (fotoPreview) fotoPreview.hidden = true;
        if (fotoMeta) fotoMeta.textContent = 'Gagal memproses foto. Coba gambar JPG/PNG lain.';
      }
    },
    { signal }
  );

  const updateProgress = (uniqueCount: number, totalSubs: number, isLocal = false) => {
    const clamped = Math.min(totalMembers, Math.max(0, uniqueCount));
    const pct = totalMembers > 0 ? Math.round((clamped / totalMembers) * 100) : 0;
    const pctLabel = clamped > 0 && pct === 0 ? '<1%' : `${pct}%`;
    if (countEl) countEl.textContent = `${clamped} / ${totalMembers} anggota`;
    if (barWrap) barWrap.setAttribute('aria-valuenow', String(clamped));
    if (barFill) barFill.style.width = `${pct}%`;
    if (subEl) {
      if (isLocal) {
        subEl.textContent = `Mode pratinjau lokal · ${totalSubs} kiriman tersimpan di browser ini.`;
      } else {
        subEl.textContent =
          totalSubs > 0
            ? `${pctLabel} sudah terdata (${totalSubs} kiriman masuk). Data aman di Cloudflare D1.`
            : `Jadilah yang pertama memperbarui data Angkatan 37 di sini.`;
      }
    }
  };

  const loadStats = async () => {
    try {
      const res = await fetch('/api/pendataan');
      if (!res.ok) throw new Error('no-api');
      const data = (await res.json()) as {
        uniqueMembers?: number;
        totalSubmissions?: number;
        source?: string;
      };
      if (data.source === 'static-fallback') throw new Error('fallback');
      updateProgress(Number(data.uniqueMembers || 0), Number(data.totalSubmissions || 0), false);
    } catch {
      const localRows = readLocalJson<LocalPendataanRow[]>(LOCAL_KEYS.pendataanLocal, []);
      const uniq = new Set(localRows.map((r) => r.member_key)).size;
      updateProgress(uniq, localRows.length, true);
    }
  };

  void loadStats();

  // Live member-directory match feedback
  nameInput?.addEventListener(
    'input',
    () => {
      if (!nameHint) return;
      const val = nameInput.value.trim();
      if (!val) {
        nameHint.textContent =
          'Pilih dari saran agar cocok dengan daftar resmi angkatan (tetap bisa ketik manual jika ada perbedaan ejaan).';
        nameHint.classList.remove('is-matched');
        return;
      }
      if (MEMBER_LOOKUP.has(normKey(val))) {
        nameHint.textContent = '✓ Cocok dengan daftar resmi 203 anggota Manaahel 3726.';
        nameHint.classList.add('is-matched');
      } else {
        nameHint.textContent =
          'Nama belum persis sama dengan daftar 203 — tetap bisa dikirim (mis. koreksi ejaan).';
        nameHint.classList.remove('is-matched');
      }
    },
    { signal }
  );

  const setStatus = (msg: string, isErr = false) => {
    if (!statusEl) return;
    statusEl.textContent = msg;
    statusEl.classList.toggle('is-error', isErr);
  };

  form?.addEventListener(
    'submit',
    async (e) => {
      e.preventDefault();
      if (submitBtn?.disabled) return;

      const fd = new FormData(form);
      const memberName = String(fd.get('memberName') || '').trim();
      const asalDaerah = String(fd.get('asalDaerah') || '').trim();
      const domisiliSekarang = String(fd.get('domisiliSekarang') || '').trim();
      const kesibukanKategori = String(fd.get('kesibukanKategori') || 'kuliah').trim();
      const kesibukanDetail = String(fd.get('kesibukanDetail') || '').trim();
      const motto = String(fd.get('motto') || '').trim();
      const pesanKesan = String(fd.get('pesanKesan') || '').trim();
      const kontakWa = String(fd.get('kontakWa') || '').trim();
      const sosmed = String(fd.get('sosmed') || '').trim();
      const catatan = String(fd.get('catatan') || '').trim();
      const website = String(fd.get('website') || '').trim();

      const showPublic = fd.get('showPublic') === 'on';
      const showWa = showPublic && fd.get('showWa') === 'on';
      const showSosmed = showPublic && fd.get('showSosmed') === 'on';
      const showPhoto = showPublic && fd.get('showPhoto') === 'on';

      if (!memberName) {
        setStatus('Nama lengkap wajib diisi.', true);
        return;
      }
      if (currentMode === 'full' && (!asalDaerah || !kesibukanDetail)) {
        setStatus('Mohon lengkapi nama lengkap, asal daerah, dan detail kesibukan saat ini.', true);
        return;
      }
      if (
        currentMode === 'supplement' &&
        !motto &&
        !pesanKesan &&
        !compressedFotoUrl &&
        !kontakWa &&
        !sosmed &&
        !showPublic &&
        !catatan
      ) {
        setStatus('Isi minimal satu pembaruan (Motto, Pesan & Kesan, Foto, atau izin profil).', true);
        return;
      }

      if (submitBtn) submitBtn.disabled = true;
      setStatus('Menyimpan data...');

      const payload = {
        mode: currentMode,
        memberName,
        asalDaerah,
        domisiliSekarang,
        kesibukanKategori,
        kesibukanDetail,
        motto,
        pesanKesan,
        kontakWa,
        sosmed,
        catatan,
        fotoDataUrl: showPhoto ? compressedFotoUrl : '',
        showPublic,
        showPhoto,
        showWa,
        showSosmed,
        website,
      };

      let mode: 'api' | 'local' = 'local';
      let apiError = '';

      try {
        const res = await fetch('/api/pendataan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          mode = 'api';
        } else if (res.status !== 404 && res.status !== 503) {
          const err = (await res.json().catch(() => ({}))) as { error?: string };
          apiError = err.error || `Gagal menyimpan data (status ${res.status}).`;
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

      if (mode === 'local') {
        const rows = readLocalJson<LocalPendataanRow[]>(LOCAL_KEYS.pendataanLocal, []);
        rows.unshift({
          id: `data-local-${Date.now()}`,
          member_name: memberName,
          member_key: normKey(memberName),
          asal_daerah: asalDaerah,
          domisili_sekarang: domisiliSekarang || undefined,
          kesibukan_kategori: currentMode === 'supplement' ? 'lainnya' : kesibukanKategori,
          kesibukan_detail: kesibukanDetail,
          motto: motto || undefined,
          pesan_kesan: pesanKesan || undefined,
          kontak_wa: kontakWa || undefined,
          sosmed: sosmed || undefined,
          catatan: catatan || undefined,
          foto_url: showPhoto && compressedFotoUrl ? compressedFotoUrl : undefined,
          show_public: showPublic ? 1 : 0,
          show_photo: showPhoto ? 1 : 0,
          show_wa: showWa ? 1 : 0,
          show_sosmed: showSosmed ? 1 : 0,
          profile_status: 'pending',
          created_at: new Date().toISOString(),
        });
        writeLocalJson(LOCAL_KEYS.pendataanLocal, rows);
      }

      setStatus('');
      if (doneSummary) {
        if (currentMode === 'supplement') {
          doneSummary.textContent = `Pembaruan profil untuk ${memberName} telah dikirim${
            showPublic ? ' (menunggu ACC admin untuk tampil di dinding 203 Nama)' : ''
          }.`;
        } else {
          const katLabel = KESIBUKAN_LABELS[kesibukanKategori] || kesibukanKategori;
          doneSummary.textContent = `${memberName} · Asal ${asalDaerah} · ${katLabel} (${kesibukanDetail}).`;
        }
      }
      if (doneNote) {
        const privNote = showPublic
          ? ` Pilihan privasimu: WA ${showWa ? 'tampil' : 'privat'}, Sosmed ${
              showSosmed ? 'tampil' : 'privat'
            }, Foto ${showPhoto ? 'tampil' : 'tidak'}. Profil publik muncul di Beranda setelah ditinjau admin.`
          : ' Profilmu tetap privat dan hanya bisa dilihat pengurus inti.';
        doneNote.textContent =
          mode === 'api'
            ? `Terima kasih sudah ikut merapikan data Angkatan 37.${privNote}`
            : `Tersimpan sementara di browser lokal (mode pratinjau).${privNote}`;
      }
      form.hidden = true;
      if (doneCard) doneCard.hidden = false;
      form.reset();
      compressedFotoUrl = '';
      if (optSub) optSub.hidden = true;
      if (photoBox) photoBox.hidden = true;
      if (fotoPreview) fotoPreview.hidden = true;
      if (fotoMeta) fotoMeta.textContent = 'Format JPG/PNG/WebP (maks ~150 KB setelah kompresi).';
      if (nameHint) {
        nameHint.textContent =
          'Pilih dari saran agar cocok dengan daftar resmi angkatan (tetap bisa ketik manual jika ada perbedaan ejaan).';
        nameHint.classList.remove('is-matched');
      }
      void loadStats();
    },
    { signal }
  );

  againBtn?.addEventListener(
    'click',
    () => {
      if (doneCard) doneCard.hidden = true;
      if (form) form.hidden = false;
      nameInput?.focus({ preventScroll: true });
    },
    { signal }
  );
}

export function destroyPendataan(): void {
  pendataanAbort?.abort();
  pendataanAbort = null;
}
