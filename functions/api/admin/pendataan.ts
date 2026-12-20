import { isAuthenticatedAdmin, isSameOrigin, jsonResponse } from '../_auth';

export const onRequestGet: PagesFunction = async ({ request, env }) => {
  if (!(await isAuthenticatedAdmin(request, env))) {
    return jsonResponse({ ok: false, error: 'Unauthorized' }, 401);
  }
  if (!env.DB) {
    return jsonResponse({ items: [], uniqueCount: 0, hasDb: false });
  }
  const { results } = await env.DB.prepare(
    `SELECT id, member_name, member_key, asal_daerah, domisili_sekarang, kesibukan_kategori,
            kesibukan_detail, kontak_wa, sosmed, catatan, created_at
     FROM member_directory_updates
     ORDER BY created_at DESC
     LIMIT 500`
  ).all<{ member_key: string }>();

  const uniqueCount = new Set(results.map((r) => r.member_key)).size;
  return jsonResponse({ items: results, uniqueCount, hasDb: true });
};

export const onRequestDelete: PagesFunction = async ({ request, env }) => {
  if (!isSameOrigin(request)) {
    return jsonResponse({ ok: false, error: 'Origin tidak diizinkan.' }, 403);
  }
  if (!(await isAuthenticatedAdmin(request, env))) {
    return jsonResponse({ ok: false, error: 'Unauthorized' }, 401);
  }
  if (!env.DB) {
    return jsonResponse({ ok: false, error: 'D1 tidak terhubung.' }, 503);
  }

  const id = new URL(request.url).searchParams.get('id')?.trim();
  if (!id) {
    return jsonResponse({ ok: false, error: 'Parameter id wajib diisi.' }, 400);
  }

  await env.DB.prepare(`DELETE FROM member_directory_updates WHERE id = ?`).bind(id).run();
  return jsonResponse({ ok: true, id });
};
