import { jsonResponse } from './_auth';

export const onRequestGet: PagesFunction = async ({ env }) => {
  if (!env.DB) {
    return jsonResponse({ items: [], source: 'static-fallback' });
  }
  const { results } = await env.DB.prepare(
    `SELECT id, code, title, category, category_label, period, location, caption, src, src_thumb, width, height, created_at
     FROM gallery_uploads
     ORDER BY created_at DESC
     LIMIT 200`
  ).all();

  return jsonResponse({ items: results, source: 'd1' });
};
