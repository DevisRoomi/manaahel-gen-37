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
  created_at: string;
}

function normKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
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

  const form = root.querySelector<HTMLFormElement>('[data-pendataan-form]');
  const nameInput = root.querySelector<HTMLInputElement>('[data-pendataan-name-input]');
  const nameHint = root.querySelector<HTMLElement>('[data-pendataan-name-hint]');
  const statusEl = root.querySelector<HTMLElement>('[data-pendataan-status]');
  const submitBtn = root.querySelector<HTMLButtonElement>('[data-pendataan-submit]');

  const doneCard = root.querySelector<HTMLElement>('[data-pendataan-done]');
  const doneSummary = root.querySelector<HTMLElement>('[data-pendataan-done-summary]');
  const doneNote = root.querySelector<HTMLElement>('[data-pendataan-done-note]');
  const againBtn = root.querySelector<HTMLButtonElement>('[data-pendataan-again]');

  const updateProgress = (uniqueCount: number, totalSubs: number, isLocal = false) => {
    const clamped = Math.min(totalMembers, Math.max(0, uniqueCount));
    const pct = totalMembers > 0 ? Math.round((clamped / totalMembers) * 100) : 0;
    if (countEl) countEl.textContent = `${clamped} / ${totalMembers} anggota`;
    if (barWrap) barWrap.setAttribute('aria-valuenow', String(clamped));
    if (barFill) barFill.style.width = `${pct}%`;
    const pctLabel = clamped > 0 && pct === 0 ? '<1%' : `${pct}%`;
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
      if (data.source === 'static-fallback') {
        throw new Error('fallback');
      }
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
      const kontakWa = String(fd.get('kontakWa') || '').trim();
      const sosmed = String(fd.get('sosmed') || '').trim();
      const catatan = String(fd.get('catatan') || '').trim();
      const website = String(fd.get('website') || '').trim();

      if (!memberName || !asalDaerah || !kesibukanDetail) {
        setStatus('Mohon lengkapi nama lengkap, asal daerah, dan detail kesibukan saat ini.', true);
        return;
      }

      if (submitBtn) submitBtn.disabled = true;
      setStatus('Menyimpan pendataan...');

      const payload = {
        memberName,
        asalDaerah,
        domisiliSekarang,
        kesibukanKategori,
        kesibukanDetail,
        kontakWa,
        sosmed,
        catatan,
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
          kesibukan_kategori: kesibukanKategori,
          kesibukan_detail: kesibukanDetail,
          kontak_wa: kontakWa || undefined,
          sosmed: sosmed || undefined,
          catatan: catatan || undefined,
          created_at: new Date().toISOString(),
        });
        writeLocalJson(LOCAL_KEYS.pendataanLocal, rows);
      }

      setStatus('');
      if (doneSummary) {
        const katLabel = KESIBUKAN_LABELS[kesibukanKategori] || kesibukanKategori;
        doneSummary.textContent = `${memberName} · Asal ${asalDaerah} · ${katLabel} (${kesibukanDetail}).`;
      }
      if (doneNote) {
        doneNote.textContent =
          mode === 'api'
            ? 'Terima kasih sudah ikut merapikan data Angkatan 37. Kalau ada pembaruan di kemudian hari, cukup kirim ulang dari halaman ini — pengurus akan memakai kiriman terbaru.'
            : 'Tersimpan sementara di browser lokal (server Cloudflare D1 belum aktif di mode pratinjau ini).';
      }
      form.hidden = true;
      if (doneCard) doneCard.hidden = false;
      form.reset();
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
