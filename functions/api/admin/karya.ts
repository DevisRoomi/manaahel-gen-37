import { isAuthenticatedAdmin, isSameOrigin, jsonResponse, parseJsonBody } from '../_auth';

export const onRequestGet: PagesFunction = async ({ request, env }) => {
  if (!(await isAuthenticatedAdmin(request, env))) {
    return jsonResponse({ ok: false, error: 'Unauthorized' }, 401);
  }
  if (!env.DB) {
    return jsonResponse({ items: [], hasDb: false });
  }
  const { results } = await env.DB.prepare(
    `SELECT id, code, title, author_name, category, category_label, summary, body, external_url, media_key, media_url, status, created_at, updated_at, reviewed_at,
            CASE WHEN edit_token_hash IS NOT NULL AND edit_token_hash != '' THEN 1 ELSE 0 END AS has_edit_token
     FROM karya_submissions
     ORDER BY CASE status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END, created_at DESC
     LIMIT 200`
  ).all();
  return jsonResponse({ items: results, hasDb: true });
};

export const onRequestPatch: PagesFunction = async ({ request, env }) => {
  if (!isSameOrigin(request)) {
    return jsonResponse({ ok: false, error: 'Origin tidak diizinkan.' }, 403);
  }
  if (!(await isAuthenticatedAdmin(request, env))) {
    return jsonResponse({ ok: false, error: 'Unauthorized' }, 401);
  }
  if (!env.DB) return jsonResponse({ ok: false, error: 'D1 tidak terhubung.' }, 503);

  const body = await parseJsonBody<{ id?: string; status?: string }>(request);
  if (!body) return jsonResponse({ ok: false, error: 'Payload JSON tidak valid.' }, 400);

  const id = String(body.id || '').trim();
  const status = String(body.status || '').trim();
  if (!id || !['pending', 'approved', 'rejected'].includes(status)) {
    return jsonResponse({ ok: false, error: 'ID atau status tidak valid.' }, 400);
  }

  await env.DB.prepare(
    `UPDATE karya_submissions SET status = ?, reviewed_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now') WHERE id = ?`
  )
    .bind(status, id)
    .run();

  return jsonResponse({ ok: true, id, status });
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

  const row = await env.DB.prepare(`SELECT media_key FROM karya_submissions WHERE id = ?`)
    .bind(id)
    .first<{ media_key?: string }>();
  if (row?.media_key && env.MEDIA_BUCKET) {
    await env.MEDIA_BUCKET.delete(row.media_key);
  }

  await env.DB.prepare(`DELETE FROM karya_submissions WHERE id = ?`).bind(id).run();
  return jsonResponse({ ok: true, id });
};
