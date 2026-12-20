import {
  constantTimeEqual,
  decodeBase64DataUrl,
  generateEditToken,
  isAuthenticatedAdmin,
  isSafeHttpUrl,
  isSameOrigin,
  jsonResponse,
  parseJsonBody,
  sha256Hex,
} from './_auth';

const CATEGORY_LABELS: Record<string, string> = {
  desain: 'Desain',
  foto: 'Fotografi',
  kaligrafi: 'Kaligrafi',
  buku: 'Buku & PDF',
  tulisan: 'Tulisan',
  video: 'Video & YT',
  audio: 'Audio & Kajian',
  teknologi: 'Teknologi',
  template: 'Template & Resource',
  lainnya: 'Lainnya',
};

// Max inline cover thumbnail stored in D1 when R2 bucket is not bound (~180 KB decoded)
// Cloudflare D1 free tier = 5 GB -> fits ~25,000-50,000+ compressed thumbnails or millions of link-only entries.
const MAX_D1_INLINE_COVER_BYTES = 180_000;

export const onRequestGet: PagesFunction = async ({ env }) => {
  if (!env.DB) {
    return jsonResponse({ items: [], source: 'static-fallback' });
  }
  const { results } = await env.DB.prepare(
    `SELECT id, code, title, author_name, category, category_label, summary, body, external_url, media_url, created_at, updated_at
     FROM karya_submissions
     WHERE status = 'approved'
     ORDER BY created_at DESC
     LIMIT 250`
  ).all();

  return jsonResponse({ items: results, source: 'd1' });
};

export const onRequestPost: PagesFunction = async ({ request, env }) => {
  if (!env.DB) {
    return jsonResponse(
      { ok: false, error: 'Database D1 belum terhubung. Draft tersimpan lokal di browser.' },
      503
    );
  }

  const body = await parseJsonBody<Record<string, unknown>>(request);
  if (!body) {
    return jsonResponse({ ok: false, error: 'Payload JSON tidak valid.' }, 400);
  }

  // Silent honeypot trap for automated spam bots (must stay empty for real humans)
  if (String(body.website || body.company || '').trim().length > 0) {
    return jsonResponse({ ok: true, id: 'ok', code: 'MNHL-OK', status: 'approved' }, 201);
  }

  const title = String(body.title || '').trim().slice(0, 120);
  const author = String(body.author || body.author_name || body.creator || '').trim().slice(0, 80);
  const category = String(body.category || 'lainnya').trim();
  const summary = String(body.summary || '').trim().slice(0, 600);
  const content = String(body.body || '').trim().slice(0, 4000);
  const externalUrl = String(body.externalUrl || body.external_url || '').trim().slice(0, 500);
  const imageDataUrl = String(body.image || body.imageDataUrl || '').trim();

  if (!title || !author || !summary) {
    return jsonResponse({ ok: false, error: 'Judul, nama pengirim, dan deskripsi wajib diisi.' }, 400);
  }
  if (!CATEGORY_LABELS[category]) {
    return jsonResponse({ ok: false, error: 'Kategori karya tidak dikenali.' }, 400);
  }
  if (externalUrl && !isSafeHttpUrl(externalUrl, false)) {
    return jsonResponse({ ok: false, error: 'Tautan karya harus diawali https:// atau http://.' }, 400);
  }

  const id = `karya-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;
  const code = `MNHL-K${String(Math.floor(100 + Math.random() * 899))}`;
  let mediaKey: string | null = null;
  let mediaUrl: string | null = null;

  if (imageDataUrl) {
    const decoded = decodeBase64DataUrl(imageDataUrl);
    if (!decoded) {
      return jsonResponse({ ok: false, error: 'Format gambar tidak valid atau melebihi 1.2 MB.' }, 400);
    }

    if (env.MEDIA_BUCKET) {
      mediaKey = `karya/${id}.${decoded.ext}`;
      await env.MEDIA_BUCKET.put(mediaKey, decoded.bytes, {
        httpMetadata: {
          contentType: decoded.contentType,
          cacheControl: 'public, max-age=31536000, immutable',
        },
      });
      mediaUrl = `/api/media/${mediaKey}`;
    } else if (decoded.bytes.byteLength <= MAX_D1_INLINE_COVER_BYTES) {
      // Safe fallback while R2 is optional: store tiny magic-byte-verified thumbnail inline in D1
      mediaUrl = `data:${decoded.contentType};base64,${imageDataUrl.split(',')[1] || ''}`;
    } else {
      return jsonResponse(
        {
          ok: false,
          error:
            'Ukuran sampul terlalu besar untuk mode D1 langsung (maks 180 KB setelah kompresi). Gunakan gambar lebih ringan atau tempel tautan.',
        },
        413
      );
    }
  }

  const editToken = generateEditToken();
  const editTokenHash = await sha256Hex(editToken);

  // Open community publishing: publish immediately ('approved'); admins remove violating entries in /studio-mnhl
  try {
    await env.DB.prepare(
      `INSERT INTO karya_submissions
        (id, code, title, author_name, category, category_label, summary, body, external_url, media_key, media_url, status, edit_token_hash)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved', ?)`
    )
      .bind(
        id,
        code,
        title,
        author,
        category,
        CATEGORY_LABELS[category],
        summary,
        content || null,
        externalUrl || null,
        mediaKey,
        mediaUrl,
        editTokenHash
      )
      .run();
  } catch {
    // Rollback R2 object to prevent orphan quota leaks
    if (mediaKey && env.MEDIA_BUCKET) {
      await env.MEDIA_BUCKET.delete(mediaKey).catch(() => {});
    }
    return jsonResponse({ ok: false, error: 'Gagal menyimpan karya ke database.' }, 500);
  }

  return jsonResponse({ ok: true, id, code, status: 'approved', mediaUrl, editToken }, 201);
};

interface ExistingKaryaRow {
  id: string;
  author_name: string;
  title: string;
  category: string;
  summary: string;
  body: string | null;
  external_url: string | null;
  media_key: string | null;
  media_url: string | null;
  edit_token_hash: string | null;
  status: string;
}

export const onRequestPatch: PagesFunction = async ({ request, env }) => {
  if (!env.DB) {
    return jsonResponse({ ok: false, error: 'Database D1 belum terhubung.' }, 503);
  }

  const body = await parseJsonBody<Record<string, unknown>>(request);
  if (!body) {
    return jsonResponse({ ok: false, error: 'Payload JSON tidak valid.' }, 400);
  }

  const id = String(body.id || '').trim();
  const editToken = String(body.editToken || body.edit_token || '').trim().toLowerCase();
  if (!id) {
    return jsonResponse({ ok: false, error: 'ID karya wajib diisi.' }, 400);
  }

  const existing = await env.DB.prepare(
    `SELECT id, author_name, title, category, summary, body, external_url, media_key, media_url, edit_token_hash, status
     FROM karya_submissions
     WHERE id = ?`
  )
    .bind(id)
    .first<ExistingKaryaRow>();

  if (!existing) {
    return jsonResponse({ ok: false, error: 'Karya tidak ditemukan.' }, 404);
  }

  const isAdmin = isSameOrigin(request) && (await isAuthenticatedAdmin(request, env));
  let tokenValid = false;
  if (editToken.length >= 16 && existing.edit_token_hash) {
    const incomingHash = await sha256Hex(editToken);
    tokenValid = constantTimeEqual(incomingHash, existing.edit_token_hash.trim().toLowerCase());
  }

  if (!isAdmin && !tokenValid) {
    return jsonResponse(
      {
        ok: false,
        error: existing.edit_token_hash
          ? 'Kode edit tidak cocok. Hanya pengunggah atau admin yang bisa mengubah karya ini.'
          : 'Karya lama ini hanya dapat diubah oleh admin lewat Studio.',
      },
      403
    );
  }

  if (!isAdmin && existing.status === 'rejected') {
    return jsonResponse(
      { ok: false, error: 'Karya ini sudah diturunkan oleh admin dan tidak dapat diubah.' },
      403
    );
  }

  const title =
    body.title !== undefined ? String(body.title).trim().slice(0, 120) : existing.title;
  const author =
    body.author !== undefined || body.author_name !== undefined || body.creator !== undefined
      ? String(body.author ?? body.author_name ?? body.creator ?? '').trim().slice(0, 80)
      : existing.author_name;
  const category =
    body.category !== undefined ? String(body.category).trim() : existing.category;
  const summary =
    body.summary !== undefined ? String(body.summary).trim().slice(0, 600) : existing.summary;
  const content =
    body.body !== undefined ? String(body.body || '').trim().slice(0, 4000) : existing.body || '';
  const externalUrl =
    body.externalUrl !== undefined || body.external_url !== undefined
      ? String(body.externalUrl ?? body.external_url ?? '').trim().slice(0, 500)
      : existing.external_url || '';
  const removeImage = body.removeImage === true;
  const imageDataUrl = String(body.image || body.imageDataUrl || '').trim();

  if (!title || !author || !summary) {
    return jsonResponse({ ok: false, error: 'Judul, nama pengirim, dan deskripsi wajib diisi.' }, 400);
  }
  if (!CATEGORY_LABELS[category]) {
    return jsonResponse({ ok: false, error: 'Kategori karya tidak dikenali.' }, 400);
  }
  if (externalUrl && !isSafeHttpUrl(externalUrl, false)) {
    return jsonResponse({ ok: false, error: 'Tautan karya harus diawali https:// atau http://.' }, 400);
  }

  let nextMediaKey = existing.media_key;
  let nextMediaUrl = existing.media_url;
  let uploadedNewKey: string | null = null;
  let oldKeyToDelete: string | null = null;

  if (removeImage) {
    if (existing.media_key) oldKeyToDelete = existing.media_key;
    nextMediaKey = null;
    nextMediaUrl = null;
  } else if (imageDataUrl) {
    const decoded = decodeBase64DataUrl(imageDataUrl);
    if (!decoded) {
      return jsonResponse({ ok: false, error: 'Format gambar tidak valid atau melebihi 1.2 MB.' }, 400);
    }

    if (env.MEDIA_BUCKET) {
      const newKey = `karya/${id}-${Date.now()}.${decoded.ext}`;
      await env.MEDIA_BUCKET.put(newKey, decoded.bytes, {
        httpMetadata: {
          contentType: decoded.contentType,
          cacheControl: 'public, max-age=31536000, immutable',
        },
      });
      uploadedNewKey = newKey;
      if (existing.media_key && existing.media_key !== newKey) {
        oldKeyToDelete = existing.media_key;
      }
      nextMediaKey = newKey;
      nextMediaUrl = `/api/media/${newKey}`;
    } else if (decoded.bytes.byteLength <= MAX_D1_INLINE_COVER_BYTES) {
      nextMediaKey = null;
      nextMediaUrl = `data:${decoded.contentType};base64,${imageDataUrl.split(',')[1] || ''}`;
    } else {
      return jsonResponse(
        {
          ok: false,
          error:
            'Ukuran sampul terlalu besar untuk mode D1 langsung (maks 180 KB setelah kompresi). Gunakan gambar lebih ringan atau tempel tautan.',
        },
        413
      );
    }
  }

  const updatedAt = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
  try {
    await env.DB.prepare(
      `UPDATE karya_submissions
       SET title = ?, author_name = ?, category = ?, category_label = ?, summary = ?, body = ?,
           external_url = ?, media_key = ?, media_url = ?, updated_at = ?
       WHERE id = ?`
    )
      .bind(
        title,
        author,
        category,
        CATEGORY_LABELS[category],
        summary,
        content || null,
        externalUrl || null,
        nextMediaKey,
        nextMediaUrl,
        updatedAt,
        id
      )
      .run();
  } catch {
    if (uploadedNewKey && env.MEDIA_BUCKET) {
      await env.MEDIA_BUCKET.delete(uploadedNewKey).catch(() => {});
    }
    return jsonResponse({ ok: false, error: 'Gagal memperbarui karya di database.' }, 500);
  }

  if (oldKeyToDelete && env.MEDIA_BUCKET) {
    await env.MEDIA_BUCKET.delete(oldKeyToDelete).catch(() => {});
  }

  return jsonResponse({
    ok: true,
    id,
    title,
    author_name: author,
    category,
    category_label: CATEGORY_LABELS[category],
    summary,
    body: content || null,
    external_url: externalUrl || null,
    mediaUrl: nextMediaUrl,
    updatedAt,
  });
};
