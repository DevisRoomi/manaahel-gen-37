export const onRequestGet: PagesFunction<{ key?: string | string[] }> = async ({ env, params }) => {
  if (!env.MEDIA_BUCKET) {
    return new Response('Media bucket not configured', { status: 404 });
  }

  const rawKey = Array.isArray(params.key) ? params.key.join('/') : params.key || '';
  const safeKey = rawKey.replace(/^\/+/, '');
  if (!safeKey || safeKey.includes('..') || !/^(karya|galeri)\/[a-zA-Z0-9._-]+$/.test(safeKey)) {
    return new Response('Invalid media key', { status: 400 });
  }

  const obj = await env.MEDIA_BUCKET.get(safeKey);
  if (!obj) {
    return new Response('Not found', { status: 404 });
  }

  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set('etag', obj.httpEtag);
  if (!headers.has('cache-control')) {
    headers.set('cache-control', 'public, max-age=31536000, immutable');
  }
  return new Response(obj.body, { headers });
};
