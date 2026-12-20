import { decodeBase64DataUrl, jsonResponse, parseJsonBody } from './_auth';

const ALLOWED_KESIBUKAN = new Set(['kuliah', 'kerja', 'usaha', 'pondok', 'gap_year', 'lainnya']);
const MAX_D1_INLINE_FOTO_BYTES = 160_000;

function normalizeMemberKey(name: string): string {
  return name.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Public aggregate count ONLY — zero personal data is ever returned from this endpoint.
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

  const mode = String(body.mode || 'full').trim() === 'supplement' ? 'supplement' : 'full';
  const memberName = String(body.memberName || body.nama || '').trim().replace(/\s+/g, ' ').slice(0, 100);
  const memberKey = normalizeMemberKey(memberName);
  const asalDaerah = String(body.asalDaerah || body.asal || '').trim().slice(0, 120);
  const domisiliSekarang = String(body.domisiliSekarang || body.domisili || '').trim().slice(0, 120);
  const rawKat = String(body.kesibukanKategori || body.kategori || '').trim();
  const kesibukanDetail = String(body.kesibukanDetail || body.kesibukan || '').trim().slice(0, 240);
  const kontakWa = String(body.kontakWa || body.wa || '').trim().slice(0, 32);
  const sosmed = String(body.sosmed || '').trim().slice(0, 100);
  const catatan = String(body.catatan || '').trim().slice(0, 500);
  const motto = String(body.motto || '').trim().slice(0, 180);
  const pesanKesan = String(body.pesanKesan || body.pesan_kesan || '').trim().slice(0, 400);
  const fotoDataUrl = String(body.fotoDataUrl || body.image || '').trim();

  // Privacy defaults strictly OFF unless explicitly opted in
  const showPublic = body.showPublic === true ? 1 : 0;
  const showWa = showPublic && body.showWa === true ? 1 : 0;
  const showSosmed = showPublic && body.showSosmed === true ? 1 : 0;
  const showPhoto = showPublic && body.showPhoto === true ? 1 : 0;

  if (!memberName || !memberKey) {
    return jsonResponse({ ok: false, error: 'Nama lengkap wajib diisi.' }, 400);
  }

  let kesibukanKategori = rawKat || 'lainnya';
  if (mode === 'full') {
    if (!asalDaerah) {
      return jsonResponse({ ok: false, error: 'Asal daerah wajib diisi.' }, 400);
    }
    if (!ALLOWED_KESIBUKAN.has(rawKat)) {
      return jsonResponse({ ok: false, error: 'Kategori kesibukan tidak dikenali.' }, 400);
    }
    if (!kesibukanDetail) {
      return jsonResponse({ ok: false, error: 'Detail kesibukan saat ini wajib diisi.' }, 400);
    }
  } else {
    // Supplement mode: preserve earlier records cleanly; validate only if something was supplied
    if (rawKat && !ALLOWED_KESIBUKAN.has(rawKat)) {
      return jsonResponse({ ok: false, error: 'Kategori kesibukan tidak dikenali.' }, 400);
    }
    if (!rawKat) {
      kesibukanKategori = 'lainnya';
    }
    const hasSomething = Boolean(
      asalDaerah ||
        domisiliSekarang ||
        kesibukanDetail ||
        kontakWa ||
        sosmed ||
        catatan ||
        motto ||
        pesanKesan ||
        fotoDataUrl ||
        showPublic
    );
    if (!hasSomething) {
      return jsonResponse(
        { ok: false, error: 'Isi minimal satu pembaruan (foto, motto, pesan & kesan, atau izin profil).' },
        400
      );
    }
  }

  const id = `data-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;
  const createdAt = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
  let fotoKey: string | null = null;
  let fotoUrl: string | null = null;

  if (fotoDataUrl) {
    const decoded = decodeBase64DataUrl(fotoDataUrl);
    if (!decoded) {
      return jsonResponse({ ok: false, error: 'Format foto tidak valid atau melebihi 1.2 MB.' }, 400);
    }
    if (env.MEDIA_BUCKET) {
      fotoKey = `profiles/${id}.${decoded.ext}`;
      await env.MEDIA_BUCKET.put(fotoKey, decoded.bytes, {
        httpMetadata: {
          contentType: decoded.contentType,
          cacheControl: 'public, max-age=31536000, immutable',
        },
      });
      fotoUrl = `/api/media/${fotoKey}`;
    } else if (decoded.bytes.byteLength <= MAX_D1_INLINE_FOTO_BYTES) {
      fotoUrl = `data:${decoded.contentType};base64,${fotoDataUrl.split(',')[1] || ''}`;
    } else {
      return jsonResponse(
        {
          ok: false,
          error:
            'Ukuran foto terlalu besar setelah kompresi (maks 160 KB untuk mode D1 langsung). Coba foto lain.',
        },
        413
      );
    }
  }

  // Keep asal_daerah & kesibukan_detail non-null to respect table constraints on supplement entries
  const storedAsal = asalDaerah || (mode === 'supplement' ? '' : '');
  const storedDetail = kesibukanDetail || '';

  try {
    await env.DB.prepare(
      `INSERT INTO member_directory_updates
        (id, member_name, member_key, asal_daerah, domisili_sekarang, kesibukan_kategori,
         kesibukan_detail, kontak_wa, sosmed, catatan, motto, pesan_kesan, foto_key, foto_url,
         show_public, show_photo, show_wa, show_sosmed, profile_status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`
    )
      .bind(
        id,
        memberName,
        memberKey,
        storedAsal,
        domisiliSekarang || null,
        kesibukanKategori,
        storedDetail,
        kontakWa || null,
        sosmed || null,
        catatan || null,
        motto || null,
        pesanKesan || null,
        fotoKey,
        fotoUrl,
        showPublic,
        fotoUrl && showPhoto ? 1 : showPhoto,
        showWa,
        showSosmed,
        createdAt
      )
      .run();
  } catch {
    if (fotoKey && env.MEDIA_BUCKET) {
      await env.MEDIA_BUCKET.delete(fotoKey).catch(() => {});
    }
    return jsonResponse({ ok: false, error: 'Gagal menyimpan pendataan ke database.' }, 500);
  }

  return jsonResponse(
    { ok: true, id, memberName, mode, showPublic: Boolean(showPublic), profileStatus: 'pending', createdAt },
    201
  );
};
