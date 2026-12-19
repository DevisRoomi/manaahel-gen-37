import {
  decodeBase64DataUrl,
  isAuthenticatedAdmin,
  isSameOrigin,
  jsonResponse,
  parseJsonBody,
} from '../_auth';

const CAT_LABELS: Record<string, string> = {
  koreografi: 'Koreografi & Formasi',
  kebersamaan: 'Forum & Kebersamaan',
  daerah: 'Potret Daerah',
  panggung: 'Panggung & Acara',
  potret: 'Photobooth & Mading',
  academy: 'Manaahel Academy',
};

export const onRequestGet: PagesFunction = async ({ request, env }) => {
  if (!(await isAuthenticatedAdmin(request, env))) {
    return jsonResponse({ ok: false, error: 'Unauthorized' }, 401);
  }
  if (!env.DB) return jsonResponse({ items: [], hasDb: false });
  const { results } = await env.DB.prepare(
    `SELECT * FROM gallery_uploads ORDER BY created_at DESC LIMIT 120`
  ).all();
  return jsonResponse({ items: results, hasDb: true });
};

export const onRequestPost: PagesFunction = async ({ request, env }) => {
  if (!isSameOrigin(request)) {
    return jsonResponse({ ok: false, error: 'Origin tidak diizinkan.' }, 403);
  }
  if (!(await isAuthenticatedAdmin(request, env))) {
    return jsonResponse({ ok: false, error: 'Unauthorized' }, 401);
  }
  if (!env.DB || !env.MEDIA_BUCKET) {
    return jsonResponse({ ok: false, error: 'Binding D1 & R2 diperlukan untuk unggah foto galeri.' }, 503);
  }

  const body = await parseJsonBody<Record<string, unknown>>(request);
  if (!body) {
    return jsonResponse({ ok: false, error: 'Payload JSON tidak valid.' }, 400);
  }

  const title = String(body.title || '').trim().slice(0, 120);
  const category = String(body.category || 'kebersamaan').trim();
  const period = String(body.period || 'Semester 2 · 2026').trim().slice(0, 60);
  const location = String(body.location || "Ma'had Al-Furqon, Sidayu").trim().slice(0, 80);
  const caption = String(body.caption || title).trim().slice(0, 260);
  const imageDataUrl = String(body.image || '').trim();

  if (!title || !CAT_LABELS[category] || !imageDataUrl) {
    return jsonResponse({ ok: false, error: 'Judul, kategori, dan gambar wajib diisi.' }, 400);
  }

  const decoded = decodeBase64DataUrl(imageDataUrl);
  if (!decoded) {
    return jsonResponse({ ok: false, error: 'Gambar tidak valid atau melebihi 1.2 MB.' }, 400);
  }

  const id = `gal-${Date.now()}-${crypto.randomUUID().slice(0, 5)}`;
  const code = `MNHL-R${String(Math.floor(100 + Math.random() * 899))}`;
  const mediaKey = `galeri/${id}.${decoded.ext}`;

  await env.MEDIA_BUCKET.put(mediaKey, decoded.bytes, {
    httpMetadata: {
      contentType: decoded.contentType,
      cacheControl: 'public, max-age=31536000, immutable',
    },
  });

  const src = `/api/media/${mediaKey}`;
  try {
    await env.DB.prepare(
      `INSERT INTO gallery_uploads (id, code, title, category, category_label, period, location, caption, media_key, src, src_thumb)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(id, code, title, category, CAT_LABELS[category], period, location, caption, mediaKey, src, src)
      .run();
  } catch {
    await env.MEDIA_BUCKET.delete(mediaKey).catch(() => {});
    return jsonResponse({ ok: false, error: 'Gagal menyimpan metadata foto ke database.' }, 500);
  }

  return jsonResponse({ ok: true, id, code, src }, 201);
};

export const onRequestDelete: PagesFunction = async ({ request, env }) => {
  if (!isSameOrigin(request)) {
    return jsonResponse({ ok: false, error: 'Origin tidak diizinkan.' }, 403);
  }
  if (!(await isAuthenticatedAdmin(request, env))) {
    return jsonResponse({ ok: false, error: 'Unauthorized' }, 401);
  }
  if (!env.DB) return jsonResponse({ ok: false, error: 'D1 tidak terhubung.' }, 503);

  const id = new URL(request.url).searchParams.get('id')?.trim();
  if (!id) return jsonResponse({ ok: false, error: 'Parameter id wajib diisi.' }, 400);

  const row = await env.DB.prepare(`SELECT media_key FROM gallery_uploads WHERE id = ?`)
    .bind(id)
    .first<{ media_key?: string }>();
  if (row?.media_key && env.MEDIA_BUCKET) {
    await env.MEDIA_BUCKET.delete(row.media_key);
  }

  await env.DB.prepare(`DELETE FROM gallery_uploads WHERE id = ?`).bind(id).run();
  return jsonResponse({ ok: true, id });
};
