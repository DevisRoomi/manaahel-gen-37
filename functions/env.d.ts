// Lightweight ambient types for Cloudflare Pages Functions (zero extra npm deps)

interface D1Result<T = Record<string, unknown>> {
  results: T[];
  success: boolean;
  meta: Record<string, unknown>;
}

interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run(): Promise<D1Result>;
}

interface D1Database {
  prepare(query: string): D1PreparedStatement;
}

interface R2ObjectBody {
  body: ReadableStream;
  httpMetadata?: { contentType?: string; cacheControl?: string };
  writeHttpMetadata(headers: Headers): void;
  httpEtag: string;
}

interface R2Bucket {
  get(key: string): Promise<R2ObjectBody | null>;
  put(
    key: string,
    value: ArrayBuffer | Uint8Array | string | ReadableStream,
    options?: { httpMetadata?: { contentType?: string; cacheControl?: string } }
  ): Promise<unknown>;
  delete(key: string): Promise<void>;
}

interface CloudflareEnv {
  DB?: D1Database;
  MEDIA_BUCKET?: R2Bucket;
  ADMIN_PASSWORD?: string;
  ADMIN_PASSWORD_HASH?: string;
  SESSION_SECRET?: string;
  ALLOW_CF_ACCESS?: string;
}

interface PagesFunctionContext<Params = Record<string, string | string[]>> {
  request: Request;
  env: CloudflareEnv;
  params: Params;
  waitUntil(promise: Promise<unknown>): void;
  next(): Promise<Response>;
}

type PagesFunction<Params = Record<string, string | string[]>> = (
  context: PagesFunctionContext<Params>
) => Response | Promise<Response>;
