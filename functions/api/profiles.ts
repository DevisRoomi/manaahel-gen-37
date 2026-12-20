import { jsonResponse } from './_auth';

interface RawMemberRow {
  id: string;
  member_name: string;
  member_key: string;
  asal_daerah: string;
  domisili_sekarang: string | null;
  kesibukan_kategori: string;
  kesibukan_detail: string;
  kontak_wa: string | null;
  sosmed: string | null;
  motto: string | null;
  pesan_kesan: string | null;
  foto_url: string | null;
  show_public: number;
  show_photo: number;
  show_wa: number;
  show_sosmed: number;
  profile_status: string;
  created_at: string;
}

const KESIBUKAN_LABELS: Record<string, string> = {
  kuliah: 'Kuliah / Studi Lanjut',
  pondok: 'Khidmah / Mengajar / Pondok',
  kerja: 'Bekerja',
  usaha: 'Wirausaha / Freelance',
  gap_year: 'Persiapan / Gap Year',
  lainnya: 'Lainnya',
};

/**
 * Privacy-strict public directory endpoint for the Homepage 203 Nama wall.
 * ONLY returns profiles where:
 *  - profile_status = 'approved' (admin verified)
 *  - show_public = 1 (explicit member opt-in)
 * Field-level opt-in:
 *  - kontak_wa is ONLY returned if show_wa = 1
 *  - sosmed is ONLY returned if show_sosmed = 1
 *  - foto_url is ONLY returned if show_photo = 1
 *  - internal `catatan` is NEVER selected or returned
 */
export const onRequestGet: PagesFunction = async ({ env }) => {
  if (!env.DB) {
    return jsonResponse({ profiles: [], source: 'static-fallback' });
  }

  try {
    const { results } = await env.DB.prepare(
      `SELECT id, member_name, member_key, asal_daerah, domisili_sekarang, kesibukan_kategori,
              kesibukan_detail, kontak_wa, sosmed, motto, pesan_kesan, foto_url,
              show_public, show_photo, show_wa, show_sosmed, profile_status, created_at
       FROM member_directory_updates
       ORDER BY created_at DESC
       LIMIT 600`
    ).all<RawMemberRow>();

    // Group rows per member_key (rows are ordered newest-first)
    const grouped = new Map<string, RawMemberRow[]>();
    for (const r of results) {
      const k = r.member_key || r.member_name.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (!k) continue;
      if (!grouped.has(k)) grouped.set(k, []);
      grouped.get(k)!.push(r);
    }

    const profiles = [];
    for (const [key, rows] of grouped.entries()) {
      // Latest approved row dictates public visibility & consent flags
      const latestApproved = rows.find((r) => r.profile_status === 'approved');
      if (!latestApproved || Number(latestApproved.show_public) !== 1) continue;

      // Inherit core non-sensitive fields from earlier rows ONLY if supplement left them blank
      const firstNonEmpty = (pick: (r: RawMemberRow) => string | null | undefined): string => {
        for (const r of rows) {
          const val = (pick(r) || '').trim();
          if (val) return val;
        }
        return '';
      };

      const katRow =
        rows.find((r) => r.kesibukan_detail && r.kesibukan_detail.trim().length > 0) ||
        latestApproved;
      const asal = firstNonEmpty((r) => r.asal_daerah);
      const domisili = firstNonEmpty((r) => r.domisili_sekarang);
      const detail = firstNonEmpty((r) => r.kesibukan_detail);
      const motto = (latestApproved.motto || firstNonEmpty((r) => r.motto) || '').trim();
      const pesanKesan = (
        latestApproved.pesan_kesan ||
        firstNonEmpty((r) => r.pesan_kesan) ||
        ''
      ).trim();

      const waVal =
        Number(latestApproved.show_wa) === 1 ? firstNonEmpty((r) => r.kontak_wa) || null : null;
      const sosmedVal =
        Number(latestApproved.show_sosmed) === 1 ? firstNonEmpty((r) => r.sosmed) || null : null;
      const fotoVal =
        Number(latestApproved.show_photo) === 1
          ? latestApproved.foto_url ||
            rows.find((r) => r.foto_url && r.profile_status === 'approved')?.foto_url ||
            null
          : null;

      profiles.push({
        member_key: key,
        member_name: latestApproved.member_name,
        asal_daerah: asal || null,
        domisili_sekarang: domisili || null,
        kesibukan_kategori: katRow.kesibukan_kategori,
        kesibukan_label: KESIBUKAN_LABELS[katRow.kesibukan_kategori] || katRow.kesibukan_kategori,
        kesibukan_detail: detail || null,
        motto: motto || null,
        pesan_kesan: pesanKesan || null,
        kontak_wa: waVal,
        sosmed: sosmedVal,
        foto_url: fotoVal,
      });
    }

    return jsonResponse({ profiles, source: 'd1' });
  } catch {
    return jsonResponse({ profiles: [], source: 'unavailable' });
  }
};
