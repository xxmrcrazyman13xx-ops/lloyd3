import { onRequestGet as authGet, onRequestPost as authPost } from '../functions/api/auth';
import {
  onRequestGet as configGet,
  onRequestPost as configPost,
  onRequestPut as configPut,
} from '../functions/api/config';
import type { CloudflareEnv } from '../functions/_shared/utils';

export default {
  async fetch(request: Request, env: CloudflareEnv): Promise<Response> {
    const url = new URL(request.url);
    const method = request.method.toUpperCase();

    if (url.pathname === '/api/auth') {
      if (method === 'GET') return authGet({ request, env });
      if (method === 'POST') return authPost({ request, env });
      return new Response('Method Not Allowed', { status: 405 });
    }

    if (url.pathname === '/api/config') {
      if (method === 'GET') return configGet({ request, env });
      if (method === 'PUT') return configPut({ request, env });
      if (method === 'POST') return configPost({ request, env });
      return new Response('Method Not Allowed', { status: 405 });
    }

    return new Response('Not Found', { status: 404 });
  },
};
