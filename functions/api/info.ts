import { jsonResponse } from './_auth';

export const onRequestGet: PagesFunction = async ({ env }) => {
  if (!env.DB) {
    return jsonResponse({ items: [], source: 'static-fallback' });
  }
  const { results } = await env.DB.prepare(
    `SELECT id, code, category, category_label, title, published_label, pinned, summary, body_json, cta_label, cta_url, contact_label, contact_url, created_at
     FROM info_announcements
     ORDER BY pinned DESC, created_at DESC
     LIMIT 60`
  ).all();

  return jsonResponse({ items: results, source: 'd1' });
};
