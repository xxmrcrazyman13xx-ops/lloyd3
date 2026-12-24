export interface KVNamespaceLike {
  get(key: string, options?: { type?: 'text' | 'json' }): Promise<unknown>;
  put(key: string, value: string): Promise<void>;
}

export interface CloudflareEnv {
  CHRISTMAS_KV?: KVNamespaceLike;
  ADMIN_PASSWORD?: string;
  SESSION_SECRET?: string;
}

export const KV_CONFIG_KEY = 'hearth_holly_gift_config';
export const KV_ADMIN_HASH_KEY = 'hearth_holly_admin_hash';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(input: string): Uint8Array<ArrayBuffer> {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(input.length / 4) * 4, '=');
  const binary = atob(padded);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export async function sha256Bytes(value: string): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return new Uint8Array(digest);
}

export async function hashPasswordPbkdf2(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    key,
    256,
  );
  return `pbkdf2:${toBase64Url(salt)}:${toBase64Url(new Uint8Array(bits))}`;
}

export async function verifyPasswordPbkdf2(password: string, stored: string): Promise<boolean> {
  const parts = stored.split(':');
  if (parts.length !== 3 || parts[0] !== 'pbkdf2') return false;
  const salt = fromBase64Url(parts[1]);
  const expected = fromBase64Url(parts[2]);
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    key,
    256,
  );
  return timingSafeEqualBytes(expected, new Uint8Array(bits));
}

export async function verifyEnvPasswordConstantTime(
  provided: string,
  expected: string,
): Promise<boolean> {
  const [a, b] = await Promise.all([sha256Bytes(provided), sha256Bytes(expected)]);
  return timingSafeEqualBytes(a, b);
}

function getSigningSecret(env: CloudflareEnv): string {
  const secret = (env.SESSION_SECRET || '').trim();
  if (secret.length >= 16) return secret;
  // Derive signing key from configured admin password on edge runtime if SESSION_SECRET is unset
  const fallback = (env.ADMIN_PASSWORD || '').trim();
  return fallback ? `hearth-holly-edge:${fallback}` : '';
}

async function hmacSign(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(data));
  return toBase64Url(new Uint8Array(sig));
}

export async function signEdgeToken(env: CloudflareEnv): Promise<string> {
  const secret = getSigningSecret(env);
  if (!secret) throw new Error('SESSION_SECRET or ADMIN_PASSWORD must be configured.');
  const exp = Date.now() + 12 * 60 * 60 * 1000;
  const nonce = toBase64Url(crypto.getRandomValues(new Uint8Array(12)));
  const payload = toBase64Url(encoder.encode(JSON.stringify({ role: 'admin', exp, nonce })));
  const sig = await hmacSign(secret, payload);
  return `${payload}.${sig}`;
}

export async function verifyEdgeToken(
  authHeader: string | null,
  env: CloudflareEnv,
): Promise<boolean> {
  const secret = getSigningSecret(env);
  if (!secret || !authHeader || !authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.slice(7).trim();
  const dot = token.indexOf('.');
  if (dot <= 0) return false;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expectedSig = await hmacSign(secret, payload);
  if (!timingSafeEqualBytes(encoder.encode(sig), encoder.encode(expectedSig))) return false;
  try {
    const parsed = JSON.parse(decoder.decode(fromBase64Url(payload))) as {
      role?: string;
      exp?: number;
    };
    return parsed.role === 'admin' && typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

export function jsonResponse(
  data: unknown,
  status = 200,
  extraHeaders?: Record<string, string>,
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
      Pragma: 'no-cache',
      Expires: '0',
      ...extraHeaders,
    },
  });
}
