import { clearSessionCookie, jsonResponse } from '../_auth';

export const onRequestPost: PagesFunction = async ({ request }) => {
  const isSecure = new URL(request.url).protocol === 'https:';
  return jsonResponse({ ok: true }, 200, {
    'set-cookie': clearSessionCookie(isSecure),
  });
};
