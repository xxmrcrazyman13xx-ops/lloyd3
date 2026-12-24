import {
  DEFAULT_GIFT_CONFIG,
  sanitizeGiftConfigInput,
  type GiftConfig,
} from '../../src/shared/giftConfig';
import {
  KV_CONFIG_KEY,
  jsonResponse,
  verifyEdgeToken,
  type CloudflareEnv,
} from '../_shared/utils';

interface PagesContext {
  request: Request;
  env: CloudflareEnv;
}

async function readCurrentConfig(env: CloudflareEnv): Promise<GiftConfig> {
  if (!env.CHRISTMAS_KV) return { ...DEFAULT_GIFT_CONFIG };
  try {
    const stored = await env.CHRISTMAS_KV.get(KV_CONFIG_KEY, { type: 'json' });
    if (stored && typeof stored === 'object') {
      return { ...DEFAULT_GIFT_CONFIG, ...(stored as Partial<GiftConfig>) };
    }
  } catch {
    // Fallback cleanly to defaults
  }
  return { ...DEFAULT_GIFT_CONFIG };
}

export async function onRequestGet({ env }: PagesContext): Promise<Response> {
  const config = await readCurrentConfig(env);
  return jsonResponse(config, 200, { ETag: `"gift-v${config.version}"` });
}

async function saveConfig({ request, env }: PagesContext): Promise<Response> {
  const authorized = await verifyEdgeToken(request.headers.get('Authorization'), env);
  if (!authorized) {
    return jsonResponse({ error: 'Unauthorized. Please sign in to save changes.' }, 401);
  }
  if (!env.CHRISTMAS_KV) {
    return jsonResponse(
      { error: 'KV namespace CHRISTMAS_KV is not bound yet. Bind it in Cloudflare Pages Settings.' },
      503,
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON payload.' }, 400);
  }

  const current = await readCurrentConfig(env);
  const nextConfig = sanitizeGiftConfigInput(body, current);
  await env.CHRISTMAS_KV.put(KV_CONFIG_KEY, JSON.stringify(nextConfig));

  return jsonResponse(nextConfig, 200, { ETag: `"gift-v${nextConfig.version}"` });
}

export const onRequestPut = saveConfig;
export const onRequestPost = saveConfig;
