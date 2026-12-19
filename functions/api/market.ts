import { jsonResponse } from './_auth';

export const onRequestGet: PagesFunction = async ({ env }) => {
  if (!env.DB) {
    return jsonResponse({ items: [], source: 'static-fallback' });
  }
  const { results } = await env.DB.prepare(
    `SELECT id, code, name, category, category_label, badge, price_label, status, description, image_url, sort_order, updated_at
     FROM market_items
     ORDER BY sort_order ASC, updated_at DESC
     LIMIT 60`
  ).all();

  return jsonResponse({ items: results, source: 'd1' });
};
