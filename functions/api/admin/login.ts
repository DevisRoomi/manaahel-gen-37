import {
  createSessionCookie,
  isAuthenticatedAdmin,
  jsonResponse,
  verifyAdminPassword,
} from '../_auth';

export const onRequestGet: PagesFunction = async ({ request, env }) => {
  const authed = await isAuthenticatedAdmin(request, env);
  return jsonResponse({
    authenticated: authed,
    hasDb: Boolean(env.DB),
    hasMedia: Boolean(env.MEDIA_BUCKET),
    configured: Boolean(env.ADMIN_PASSWORD || env.ADMIN_PASSWORD_HASH || env.ALLOW_CF_ACCESS === '1'),
  });
};

export const onRequestPost: PagesFunction = async ({ request, env }) => {
  if (!env.ADMIN_PASSWORD && !env.ADMIN_PASSWORD_HASH) {
    return jsonResponse(
      { ok: false, error: 'ADMIN_PASSWORD belum diatur di environment Cloudflare Pages.' },
      503
    );
  }

  let body: { password?: string };
  try {
    body = (await request.json()) as { password?: string };
  } catch {
    return jsonResponse({ ok: false, error: 'Payload tidak valid.' }, 400);
  }

  const valid = await verifyAdminPassword(String(body.password || ''), env);
  if (!valid) {
    return jsonResponse({ ok: false, error: 'Kunci akses studio salah.' }, 401);
  }

  const isSecure = new URL(request.url).protocol === 'https:';
  const cookie = await createSessionCookie(env, isSecure);
  return jsonResponse({ ok: true, authenticated: true }, 200, {
    'set-cookie': cookie,
  });
};
