import {
  isAuthenticatedAdmin,
  isSafeHttpUrl,
  isSameOrigin,
  jsonResponse,
  parseJsonBody,
} from '../_auth';

const CAT_LABELS: Record<string, string> = {
  apparel: 'Apparel',
  drinkware: 'Drinkware',
  bundle: 'Paket Koleksi',
};

export const onRequestGet: PagesFunction = async ({ request, env }) => {
  if (!(await isAuthenticatedAdmin(request, env))) {
    return jsonResponse({ ok: false, error: 'Unauthorized' }, 401);
  }
  if (!env.DB) return jsonResponse({ items: [], hasDb: false });
  const { results } = await env.DB.prepare(
    `SELECT * FROM market_items ORDER BY sort_order ASC, updated_at DESC LIMIT 80`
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

  const name = String(body.name || '').trim().slice(0, 120);
  const category = String(body.category || 'apparel').trim();
  const priceLabel = String(body.priceLabel || 'Rp 0').trim().slice(0, 40);
  const status = String(body.status || 'available').trim();
  const description = String(body.description || '').trim().slice(0, 320);
  const imageUrl = String(body.imageUrl || '/media/market/tee-white-1200.webp').trim().slice(0, 300);

  if (!name || !CAT_LABELS[category] || !['available', 'preorder', 'soldout'].includes(status)) {
    return jsonResponse({ ok: false, error: 'Data produk tidak valid.' }, 400);
  }
  if (!isSafeHttpUrl(imageUrl, true)) {
    return jsonResponse({ ok: false, error: 'URL gambar produk harus diawali https:// atau /.' }, 400);
  }

  const id = `prod-${Date.now()}-${crypto.randomUUID().slice(0, 5)}`;
  const code = `MNHL-0${Math.floor(4 + Math.random() * 90)}`;

  await env.DB.prepare(
    `INSERT INTO market_items (id, code, name, category, category_label, price_label, status, description, image_url)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(id, code, name, category, CAT_LABELS[category], priceLabel, status, description, imageUrl)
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

  await env.DB.prepare(`DELETE FROM market_items WHERE id = ?`).bind(id).run();
  return jsonResponse({ ok: true, id });
};
