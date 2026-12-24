import {
  KV_ADMIN_HASH_KEY,
  hashPasswordPbkdf2,
  jsonResponse,
  signEdgeToken,
  verifyEnvPasswordConstantTime,
  verifyPasswordPbkdf2,
  type CloudflareEnv,
} from '../_shared/utils';

interface PagesContext {
  request: Request;
  env: CloudflareEnv;
}

export async function onRequestGet({ env }: PagesContext): Promise<Response> {
  const hasEnv = Boolean((env.ADMIN_PASSWORD || '').trim());
  let hasClaim = false;
  if (!hasEnv && env.CHRISTMAS_KV) {
    const stored = await env.CHRISTMAS_KV.get(KV_ADMIN_HASH_KEY, { type: 'text' });
    hasClaim = typeof stored === 'string' && stored.length > 0;
  }
  return jsonResponse({
    configured: hasEnv || hasClaim,
    needsSetup: !hasEnv && !hasClaim,
    mode: hasEnv ? 'env' : hasClaim ? 'claimed' : 'setup',
  });
}

export async function onRequestPost({ request, env }: PagesContext): Promise<Response> {
  let body: { password?: unknown; action?: unknown } = {};
  try {
    body = (await request.json()) as { password?: unknown; action?: unknown };
  } catch {
    return jsonResponse({ error: 'Invalid request body.' }, 400);
  }

  const password = typeof body.password === 'string' ? body.password : '';
  const action = body.action === 'setup' ? 'setup' : 'login';

  if (!password || password.length < 4 || password.length > 128) {
    return jsonResponse({ error: 'Please enter a valid password (4–128 characters).' }, 400);
  }

  const envPass = (env.ADMIN_PASSWORD || '').trim();
  const storedHash =
    envPass || !env.CHRISTMAS_KV
      ? null
      : ((await env.CHRISTMAS_KV.get(KV_ADMIN_HASH_KEY, { type: 'text' })) as string | null);

  if (action === 'setup') {
    if (envPass || storedHash) {
      return jsonResponse({ error: 'Admin password is already configured.' }, 409);
    }
    if (!env.CHRISTMAS_KV) {
      return jsonResponse(
        { error: 'KV namespace CHRISTMAS_KV is not bound yet. Bind it in Cloudflare Pages Settings.' },
        503,
      );
    }
    if (password.length < 8) {
      return jsonResponse({ error: 'Choose an admin password with at least 8 characters.' }, 400);
    }
    const hash = await hashPasswordPbkdf2(password);
    await env.CHRISTMAS_KV.put(KV_ADMIN_HASH_KEY, hash);
    // Use SESSION_SECRET or env password when signing; if neither set, return clear guidance
    if (!env.SESSION_SECRET && !envPass) {
      return jsonResponse({
        ok: true,
        needsSecretConfig: true,
        message: 'Admin password saved. Please configure SESSION_SECRET in Cloudflare Pages Secrets to enable editing sessions.',
      });
    }
    const token = await signEdgeToken(env);
    return jsonResponse({ ok: true, token, mode: 'claimed' });
  }

  let valid = false;
  if (envPass) {
    valid = await verifyEnvPasswordConstantTime(password, envPass);
  } else if (storedHash) {
    valid = await verifyPasswordPbkdf2(password, storedHash);
  } else {
    return jsonResponse(
      { error: 'Admin password is not configured yet.', needsSetup: true },
      403,
    );
  }

  if (!valid) {
    return jsonResponse({ error: 'Incorrect password.' }, 401);
  }

  if (!env.SESSION_SECRET && !envPass) {
    return jsonResponse(
      { error: 'SESSION_SECRET is missing. Add ADMIN_PASSWORD and SESSION_SECRET in Cloudflare Pages Settings.' },
      503,
    );
  }

  const token = await signEdgeToken(env);
  return jsonResponse({ ok: true, token, mode: envPass ? 'env' : 'claimed' });
}
