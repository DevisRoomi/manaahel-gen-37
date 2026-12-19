const SESSION_COOKIE = 'mnhl_admin_session';
const SESSION_TTL_SEC = 60 * 60 * 24; // 24 hours

const encoder = new TextEncoder();

export function jsonResponse(data: unknown, status = 200, extraHeaders?: HeadersInit): Response {
  const headers = new Headers({
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  });
  if (extraHeaders) {
    new Headers(extraHeaders).forEach((v, k) => headers.set(k, v));
  }
  return new Response(JSON.stringify(data), { status, headers });
}

function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function sha256Hex(text: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', encoder.encode(text));
  return toHex(hash);
}

async function hmacSign(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(payload));
  return toHex(sig);
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function verifyAdminPassword(password: string, env: CloudflareEnv): Promise<boolean> {
  if (!password) return false;
  if (env.ADMIN_PASSWORD_HASH) {
    const incoming = await sha256Hex(password);
    return constantTimeEqual(incoming, env.ADMIN_PASSWORD_HASH.trim().toLowerCase());
  }
  if (env.ADMIN_PASSWORD) {
    const [h1, h2] = await Promise.all([sha256Hex(password), sha256Hex(env.ADMIN_PASSWORD)]);
    return constantTimeEqual(h1, h2);
  }
  return false;
}

export async function createSessionCookie(env: CloudflareEnv, isSecure: boolean): Promise<string> {
  const secret = env.SESSION_SECRET || env.ADMIN_PASSWORD_HASH || env.ADMIN_PASSWORD;
  if (!secret) throw new Error('SESSION_SECRET is not configured');

  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SEC;
  const nonce = crypto.randomUUID().slice(0, 12);
  const payload = `mnhl.${exp}.${nonce}`;
  const sig = await hmacSign(secret, payload);
  const value = `${payload}.${sig}`;

  const attrs = [
    `${SESSION_COOKIE}=${value}`,
    'HttpOnly',
    'SameSite=Strict',
    'Path=/',
    `Max-Age=${SESSION_TTL_SEC}`,
  ];
  if (isSecure) attrs.push('Secure');
  return attrs.join('; ');
}

export function clearSessionCookie(isSecure: boolean): string {
  const attrs = [
    `${SESSION_COOKIE}=`,
    'HttpOnly',
    'SameSite=Strict',
    'Path=/',
    'Max-Age=0',
  ];
  if (isSecure) attrs.push('Secure');
  return attrs.join('; ');
}

function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get('cookie') || '';
  for (const part of header.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) return rest.join('=');
  }
  return null;
}

export async function isAuthenticatedAdmin(request: Request, env: CloudflareEnv): Promise<boolean> {
  // Optional Cloudflare Zero Trust Access edge authentication
  if (env.ALLOW_CF_ACCESS === '1' && request.headers.get('Cf-Access-Authenticated-User-Email')) {
    return true;
  }

  const secret = env.SESSION_SECRET || env.ADMIN_PASSWORD_HASH || env.ADMIN_PASSWORD;
  if (!secret) return false;

  const token = readCookie(request, SESSION_COOKIE);
  if (!token) return false;

  const parts = token.split('.');
  if (parts.length !== 4 || parts[0] !== 'mnhl') return false;

  const exp = Number(parts[1]);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return false;

  const payload = `${parts[0]}.${parts[1]}.${parts[2]}`;
  const expectedSig = await hmacSign(secret, payload);
  return constantTimeEqual(parts[3], expectedSig);
}

export function decodeBase64DataUrl(dataUrl: string): { bytes: Uint8Array; contentType: string } | null {
  const match = dataUrl.match(/^data:(image\/(?:webp|jpeg|png));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  const contentType = match[1];
  const bin = atob(match[2]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  // Cap at 1.2 MB to stay fast & protect R2 free quota
  if (bytes.byteLength > 1_200_000) return null;
  return { bytes, contentType };
}
