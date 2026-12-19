import { decodeBase64DataUrl, isSafeHttpUrl, jsonResponse, parseJsonBody } from './_auth';

const CATEGORY_LABELS: Record<string, string> = {
  desain: 'Desain',
  foto: 'Fotografi',
  kaligrafi: 'Kaligrafi',
  tulisan: 'Tulisan',
  video: 'Video',
  teknologi: 'Teknologi',
};

export const onRequestGet: PagesFunction = async ({ env }) => {
  if (!env.DB) {
    return jsonResponse({ items: [], source: 'static-fallback' });
  }
  const { results } = await env.DB.prepare(
    `SELECT id, code, title, author_name, category, category_label, summary, body, external_url, media_url, created_at
     FROM karya_submissions
     WHERE status = 'approved'
     ORDER BY created_at DESC
     LIMIT 120`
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
  const category = String(body.category || 'tulisan').trim();
  const summary = String(body.summary || '').trim().slice(0, 320);
  const content = String(body.body || '').trim().slice(0, 6000);
  const externalUrl = String(body.externalUrl || body.external_url || '').trim().slice(0, 300);
  const imageDataUrl = String(body.image || body.imageDataUrl || '').trim();

  if (!title || !author || !summary) {
    return jsonResponse({ ok: false, error: 'Judul, nama pengirim, dan ringkasan wajib diisi.' }, 400);
  }
  if (!CATEGORY_LABELS[category]) {
    return jsonResponse({ ok: false, error: 'Kategori karya tidak dikenali.' }, 400);
  }
  if (externalUrl && !isSafeHttpUrl(externalUrl, false)) {
    return jsonResponse({ ok: false, error: 'Tautan eksternal harus diawali https://.' }, 400);
  }

  const id = `karya-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;
  const code = `MNHL-K${String(Math.floor(100 + Math.random() * 899))}`;
  let mediaKey: string | null = null;
  let mediaUrl: string | null = null;

  if (imageDataUrl && env.MEDIA_BUCKET) {
    const decoded = decodeBase64DataUrl(imageDataUrl);
    if (!decoded) {
      return jsonResponse({ ok: false, error: 'Format gambar tidak valid atau melebihi 1.2 MB.' }, 400);
    }
    mediaKey = `karya/${id}.${decoded.ext}`;
    await env.MEDIA_BUCKET.put(mediaKey, decoded.bytes, {
      httpMetadata: {
        contentType: decoded.contentType,
        cacheControl: 'public, max-age=31536000, immutable',
      },
    });
    mediaUrl = `/api/media/${mediaKey}`;
  }

  // Open community publishing: publish immediately ('approved'); admins remove violating entries in /studio-mnhl
  try {
    await env.DB.prepare(
      `INSERT INTO karya_submissions
        (id, code, title, author_name, category, category_label, summary, body, external_url, media_key, media_url, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved')`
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
        mediaUrl
      )
      .run();
  } catch {
    // Rollback R2 object to prevent orphan quota leaks
    if (mediaKey && env.MEDIA_BUCKET) {
      await env.MEDIA_BUCKET.delete(mediaKey).catch(() => {});
    }
    return jsonResponse({ ok: false, error: 'Gagal menyimpan karya ke database.' }, 500);
  }

  return jsonResponse({ ok: true, id, code, status: 'approved', mediaUrl }, 201);
};
