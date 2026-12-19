import {
  isAuthenticatedAdmin,
  isSafeHttpUrl,
  isSameOrigin,
  jsonResponse,
  parseJsonBody,
} from '../_auth';

const CAT_LABELS: Record<string, string> = {
  penting: 'Penting',
  pendidikan: 'Pendidikan',
  administrasi: 'Administrasi',
  agenda: 'Agenda',
};

export const onRequestGet: PagesFunction = async ({ request, env }) => {
  if (!(await isAuthenticatedAdmin(request, env))) {
    return jsonResponse({ ok: false, error: 'Unauthorized' }, 401);
  }
  if (!env.DB) return jsonResponse({ items: [], hasDb: false });
  const { results } = await env.DB.prepare(
    `SELECT * FROM info_announcements ORDER BY pinned DESC, created_at DESC LIMIT 80`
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
  if (!env.DB) return jsonResponse({ ok: false, error: 'D1 tidak terhubung.' }, 503);

  const body = await parseJsonBody<Record<string, unknown>>(request);
  if (!body) {
    return jsonResponse({ ok: false, error: 'Payload JSON tidak valid.' }, 400);
  }

  const title = String(body.title || '').trim().slice(0, 140);
  const category = String(body.category || 'penting').trim();
  const summary = String(body.summary || '').trim().slice(0, 360);
  const paragraphs = String(body.body || '')
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const pinned = body.pinned ? 1 : 0;
  const ctaLabel = String(body.ctaLabel || '').trim().slice(0, 80);
  const ctaUrl = String(body.ctaUrl || '').trim().slice(0, 300);

  if (!title || !summary || !CAT_LABELS[category]) {
    return jsonResponse({ ok: false, error: 'Judul, ringkasan, dan kategori wajib diisi.' }, 400);
  }
  if (ctaUrl && !isSafeHttpUrl(ctaUrl, true)) {
    return jsonResponse({ ok: false, error: 'URL tautan harus diawali https:// atau /.' }, 400);
  }

  const id = `info-${Date.now()}-${crypto.randomUUID().slice(0, 5)}`;
  const code = `INFO-${String(Math.floor(10 + Math.random() * 89))}`;
  const publishedLabel = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  await env.DB.prepare(
    `INSERT INTO info_announcements (id, code, category, category_label, title, published_label, pinned, summary, body_json, cta_label, cta_url)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      code,
      category,
      CAT_LABELS[category],
      title,
      publishedLabel,
      pinned,
      summary,
      JSON.stringify(paragraphs),
      ctaLabel || null,
      ctaUrl || null
    )
    .run();

  return jsonResponse({ ok: true, id, code }, 201);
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

  await env.DB.prepare(`DELETE FROM info_announcements WHERE id = ?`).bind(id).run();
  return jsonResponse({ ok: true, id });
};
