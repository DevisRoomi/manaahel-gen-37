import { isAuthenticatedAdmin, isSameOrigin, jsonResponse, parseJsonBody } from '../_auth';

const ALLOWED_STATUS = new Set(['pending', 'approved', 'hidden']);

export const onRequestGet: PagesFunction = async ({ request, env }) => {
  if (!(await isAuthenticatedAdmin(request, env))) {
    return jsonResponse({ ok: false, error: 'Unauthorized' }, 401);
  }
  if (!env.DB) {
    return jsonResponse({ items: [], uniqueCount: 0, hasDb: false });
  }
  const { results } = await env.DB.prepare(
    `SELECT id, member_name, member_key, asal_daerah, domisili_sekarang, kesibukan_kategori,
            kesibukan_detail, kontak_wa, sosmed, catatan, motto, pesan_kesan, foto_url,
            show_public, show_photo, show_wa, show_sosmed, profile_status, created_at
     FROM member_directory_updates
     ORDER BY created_at DESC
     LIMIT 600`
  ).all<{ member_key: string }>();

  const uniqueCount = new Set(results.map((r) => r.member_key)).size;
  return jsonResponse({ items: results, uniqueCount, hasDb: true });
};

export const onRequestPatch: PagesFunction = async ({ request, env }) => {
  if (!isSameOrigin(request)) {
    return jsonResponse({ ok: false, error: 'Origin tidak diizinkan.' }, 403);
  }
  if (!(await isAuthenticatedAdmin(request, env))) {
    return jsonResponse({ ok: false, error: 'Unauthorized' }, 401);
  }
  if (!env.DB) {
    return jsonResponse({ ok: false, error: 'D1 tidak terhubung.' }, 503);
  }

  const body = await parseJsonBody<Record<string, unknown>>(request);
  if (!body) return jsonResponse({ ok: false, error: 'Payload JSON tidak valid.' }, 400);

  const id = String(body.id || '').trim();
  if (!id) return jsonResponse({ ok: false, error: 'ID wajib diisi.' }, 400);

  const existing = await env.DB.prepare(
    `SELECT id, show_public, show_photo, show_wa, show_sosmed, profile_status
     FROM member_directory_updates WHERE id = ?`
  )
    .bind(id)
    .first<{
      id: string;
      show_public: number;
      show_photo: number;
      show_wa: number;
      show_sosmed: number;
      profile_status: string;
    }>();

  if (!existing) return jsonResponse({ ok: false, error: 'Entri tidak ditemukan.' }, 404);

  const nextStatus =
    body.profile_status !== undefined ? String(body.profile_status).trim() : existing.profile_status;
  if (!ALLOWED_STATUS.has(nextStatus)) {
    return jsonResponse({ ok: false, error: 'Status profil tidak valid.' }, 400);
  }

  const nextShowPublic =
    body.show_public !== undefined ? (body.show_public ? 1 : 0) : existing.show_public;
  const nextShowPhoto =
    body.show_photo !== undefined ? (body.show_photo ? 1 : 0) : existing.show_photo;
  const nextShowWa = body.show_wa !== undefined ? (body.show_wa ? 1 : 0) : existing.show_wa;
  const nextShowSosmed =
    body.show_sosmed !== undefined ? (body.show_sosmed ? 1 : 0) : existing.show_sosmed;

  await env.DB.prepare(
    `UPDATE member_directory_updates
     SET profile_status = ?, show_public = ?, show_photo = ?, show_wa = ?, show_sosmed = ?
     WHERE id = ?`
  )
    .bind(nextStatus, nextShowPublic, nextShowPhoto, nextShowWa, nextShowSosmed, id)
    .run();

  return jsonResponse({
    ok: true,
    id,
    profile_status: nextStatus,
    show_public: nextShowPublic,
    show_photo: nextShowPhoto,
    show_wa: nextShowWa,
    show_sosmed: nextShowSosmed,
  });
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

  const row = await env.DB.prepare(`SELECT foto_key FROM member_directory_updates WHERE id = ?`)
    .bind(id)
    .first<{ foto_key?: string | null }>();
  if (row?.foto_key && env.MEDIA_BUCKET) {
    await env.MEDIA_BUCKET.delete(row.foto_key).catch(() => {});
  }

  await env.DB.prepare(`DELETE FROM member_directory_updates WHERE id = ?`).bind(id).run();
  return jsonResponse({ ok: true, id });
};
