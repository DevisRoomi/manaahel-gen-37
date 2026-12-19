import { jsonResponse } from './_auth';

const ALLOWED_KEYS = ['site', 'academy', 'members', 'hidden_ids', 'gallery_overrides'] as const;

export const onRequestGet: PagesFunction = async ({ env }) => {
  if (!env.DB) {
    return jsonResponse({ settings: {}, source: 'static-fallback' });
  }

  try {
    const placeholders = ALLOWED_KEYS.map(() => '?').join(', ');
    const { results } = await env.DB.prepare(
      `SELECT key, value_json, updated_at FROM site_settings WHERE key IN (${placeholders})`
    )
      .bind(...ALLOWED_KEYS)
      .all();

    const settings: Record<string, unknown> = {};
    for (const row of (results ?? []) as { key: string; value_json: string }[]) {
      try {
        settings[row.key] = JSON.parse(row.value_json);
      } catch {
        // skip corrupted json
      }
    }

    return jsonResponse({ settings, source: 'd1' }, 200, {
      'Cache-Control': 'public, max-age=30, stale-while-revalidate=120',
    });
  } catch {
    return jsonResponse({ settings: {}, source: 'static-fallback' });
  }
};
