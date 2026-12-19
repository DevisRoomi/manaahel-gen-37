import { isAuthenticatedAdmin, isSameOrigin, jsonResponse, parseJsonBody } from '../_auth';

const ALLOWED_KEYS = new Set(['site', 'academy', 'members', 'hidden_ids', 'gallery_overrides']);

export const onRequestGet: PagesFunction = async ({ request, env }) => {
  const authed = await isAuthenticatedAdmin(request, env);
  if (!authed) return jsonResponse({ ok: false, error: 'Unauthorized' }, 401);
  if (!env.DB) return jsonResponse({ settings: {}, source: 'static-fallback' });

  const { results } = await env.DB.prepare(
    `SELECT key, value_json, updated_at FROM site_settings`
  ).all();

  const settings: Record<string, unknown> = {};
  for (const row of (results ?? []) as { key: string; value_json: string }[]) {
    try {
      settings[row.key] = JSON.parse(row.value_json);
    } catch {
      // skip invalid json
    }
  }

  return jsonResponse({ ok: true, settings });
};

export const onRequestPut: PagesFunction = async ({ request, env }) => {
  if (!isSameOrigin(request)) {
    return jsonResponse({ ok: false, error: 'Origin tidak diizinkan.' }, 403);
  }
  const authed = await isAuthenticatedAdmin(request, env);
  if (!authed) return jsonResponse({ ok: false, error: 'Unauthorized' }, 401);
  if (!env.DB) return jsonResponse({ ok: false, error: 'Database D1 belum terhubung.' }, 503);

  const body = await parseJsonBody<{ key?: string; value?: unknown }>(request);
  if (!body) {
    return jsonResponse({ ok: false, error: 'Payload JSON tidak valid.' }, 400);
  }

  const key = String(body.key || '').trim();
  if (!ALLOWED_KEYS.has(key)) {
    return jsonResponse({ ok: false, error: 'Kunci pengaturan tidak diizinkan.' }, 400);
  }

  const serialized = JSON.stringify(body.value ?? {});
  if (serialized.length > 180_000) {
    return jsonResponse({ ok: false, error: 'Ukuran data pengaturan terlalu besar.' }, 413);
  }

  await env.DB.prepare(
    `INSERT INTO site_settings (key, value_json, updated_at)
     VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
     ON CONFLICT(key) DO UPDATE SET
       value_json = excluded.value_json,
       updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')`
  )
    .bind(key, serialized)
    .run();

  return jsonResponse({ ok: true, key });
};
