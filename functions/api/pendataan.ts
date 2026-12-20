import { jsonResponse, parseJsonBody } from './_auth';

const ALLOWED_KESIBUKAN = new Set(['kuliah', 'kerja', 'usaha', 'pondok', 'gap_year', 'lainnya']);

function normalizeMemberKey(name: string): string {
  return name.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Public aggregate count ONLY — zero personal data is ever returned publicly.
 */
export const onRequestGet: PagesFunction = async ({ env }) => {
  if (!env.DB) {
    return jsonResponse({ ok: true, totalSubmissions: 0, uniqueMembers: 0, source: 'static-fallback' });
  }
  try {
    const row = await env.DB.prepare(
      `SELECT COUNT(*) AS total, COUNT(DISTINCT member_key) AS uniq FROM member_directory_updates`
    ).first<{ total?: number; uniq?: number }>();
    return jsonResponse({
      ok: true,
      totalSubmissions: Number(row?.total || 0),
      uniqueMembers: Number(row?.uniq || 0),
      source: 'd1',
    });
  } catch {
    return jsonResponse({ ok: true, totalSubmissions: 0, uniqueMembers: 0, source: 'unavailable' });
  }
};

export const onRequestPost: PagesFunction = async ({ request, env }) => {
  if (!env.DB) {
    return jsonResponse(
      { ok: false, error: 'Database D1 belum terhubung. Data tersimpan lokal di browser.' },
      503
    );
  }

  const body = await parseJsonBody<Record<string, unknown>>(request);
  if (!body) {
    return jsonResponse({ ok: false, error: 'Payload JSON tidak valid.' }, 400);
  }

  // Silent anti-spam honeypot
  if (String(body.website || body.company || '').trim().length > 0) {
    return jsonResponse({ ok: true, id: 'ok', createdAt: new Date().toISOString() }, 201);
  }

  const memberName = String(body.memberName || body.nama || '').trim().replace(/\s+/g, ' ').slice(0, 100);
  const memberKey = normalizeMemberKey(memberName);
  const asalDaerah = String(body.asalDaerah || body.asal || '').trim().slice(0, 120);
  const domisiliSekarang = String(body.domisiliSekarang || body.domisili || '').trim().slice(0, 120);
  const kesibukanKategori = String(body.kesibukanKategori || body.kategori || '').trim();
  const kesibukanDetail = String(body.kesibukanDetail || body.kesibukan || '').trim().slice(0, 240);
  const kontakWa = String(body.kontakWa || body.wa || '').trim().slice(0, 32);
  const sosmed = String(body.sosmed || '').trim().slice(0, 100);
  const catatan = String(body.catatan || '').trim().slice(0, 500);

  if (!memberName || !memberKey) {
    return jsonResponse({ ok: false, error: 'Nama lengkap wajib diisi.' }, 400);
  }
  if (!asalDaerah) {
    return jsonResponse({ ok: false, error: 'Asal daerah wajib diisi.' }, 400);
  }
  if (!ALLOWED_KESIBUKAN.has(kesibukanKategori)) {
    return jsonResponse({ ok: false, error: 'Kategori kesibukan tidak dikenali.' }, 400);
  }
  if (!kesibukanDetail) {
    return jsonResponse({ ok: false, error: 'Detail kesibukan saat ini wajib diisi.' }, 400);
  }

  const id = `data-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;
  const createdAt = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');

  try {
    await env.DB.prepare(
      `INSERT INTO member_directory_updates
        (id, member_name, member_key, asal_daerah, domisili_sekarang, kesibukan_kategori, kesibukan_detail, kontak_wa, sosmed, catatan, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        id,
        memberName,
        memberKey,
        asalDaerah,
        domisiliSekarang || null,
        kesibukanKategori,
        kesibukanDetail,
        kontakWa || null,
        sosmed || null,
        catatan || null,
        createdAt
      )
      .run();
  } catch {
    return jsonResponse({ ok: false, error: 'Gagal menyimpan pendataan ke database.' }, 500);
  }

  return jsonResponse({ ok: true, id, memberName, createdAt }, 201);
};
