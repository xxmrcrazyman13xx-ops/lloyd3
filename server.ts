import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import {
  DEFAULT_GIFT_CONFIG,
  sanitizeGiftConfigInput,
  type GiftConfig,
} from './src/shared/giftConfig.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(__dirname, 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'gift-store.json');

interface PersistedStore {
  config: GiftConfig;
  adminPasswordHash: string | null;
}

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

function ensureStore(): PersistedStore {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8')) as Partial<PersistedStore>;
      if (raw && raw.config && typeof raw.config === 'object') {
        return {
          config: { ...DEFAULT_GIFT_CONFIG, ...raw.config },
          adminPasswordHash:
            typeof raw.adminPasswordHash === 'string' ? raw.adminPasswordHash : null,
        };
      }
    }
  } catch {
    // Fallback cleanly to defaults if store file cannot be parsed
  }
  return {
    config: { ...DEFAULT_GIFT_CONFIG },
    adminPasswordHash: null,
  };
}

let store: PersistedStore = ensureStore();

function saveStore(next: PersistedStore): void {
  store = next;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(STORE_PATH, JSON.stringify(next, null, 2), 'utf8');
  } catch {
    // In read-only containers keep state in memory
  }
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

function verifyPasswordHash(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hex] = parts;
  const expectedBuf = Buffer.from(hex, 'hex');
  const actualBuf = crypto.scryptSync(password, salt, expectedBuf.length);
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

function verifyEnvPassword(password: string, envPass: string): boolean {
  const a = crypto.createHash('sha256').update(password).digest();
  const b = crypto.createHash('sha256').update(envPass).digest();
  return crypto.timingSafeEqual(a, b);
}

function getEnvPassword(): string {
  return (process.env.ADMIN_PASSWORD || '').trim();
}

function signToken(): string {
  const exp = Date.now() + TOKEN_TTL_MS;
  const nonce = crypto.randomBytes(12).toString('hex');
  const payload = Buffer.from(JSON.stringify({ role: 'admin', exp, nonce })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(authHeader: string | undefined): boolean {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.slice(7).trim();
  const dot = token.indexOf('.');
  if (dot <= 0) return false;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    return parsed.role === 'admin' && typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

// Simple in-memory rate limit for auth attempts per IP
const authAttempts = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = authAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    authAttempts.set(ip, { count: 1, resetAt: now + 10 * 60 * 1000 });
    return true;
  }
  if (entry.count >= 20) return false;
  entry.count += 1;
  return true;
}

function setNoCacheHeaders(res: express.Response, version: number): void {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.setHeader('ETag', `"gift-v${version}"`);
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/auth', (_req, res) => {
    const hasEnv = getEnvPassword().length > 0;
    const hasClaim = Boolean(store.adminPasswordHash);
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      configured: hasEnv || hasClaim,
      needsSetup: !hasEnv && !hasClaim,
      mode: hasEnv ? 'env' : hasClaim ? 'claimed' : 'setup',
    });
  });

  app.post('/api/auth', (req, res) => {
    const ip = req.ip || 'local';
    if (!checkRateLimit(ip)) {
      res.status(429).json({ error: 'Too many attempts. Please try again in a few minutes.' });
      return;
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const password = typeof body.password === 'string' ? body.password : '';
    const action = body.action === 'setup' ? 'setup' : 'login';

    if (!password || password.length < 4 || password.length > 128) {
      res.status(400).json({ error: 'Please enter a valid password (4–128 characters).' });
      return;
    }

    const envPass = getEnvPassword();

    if (action === 'setup') {
      if (envPass.length > 0 || store.adminPasswordHash) {
        res.status(409).json({ error: 'Admin password is already configured.' });
        return;
      }
      if (password.length < 8) {
        res.status(400).json({ error: 'Choose an admin password with at least 8 characters.' });
        return;
      }
      saveStore({
        config: store.config,
        adminPasswordHash: hashPassword(password),
      });
      res.json({ ok: true, token: signToken(), mode: 'claimed' });
      return;
    }

    let valid = false;
    if (envPass.length > 0) {
      valid = verifyEnvPassword(password, envPass);
    } else if (store.adminPasswordHash) {
      valid = verifyPasswordHash(password, store.adminPasswordHash);
    } else {
      res.status(403).json({
        error: 'Admin password has not been configured yet.',
        needsSetup: true,
      });
      return;
    }

    if (!valid) {
      res.status(401).json({ error: 'Incorrect password.' });
      return;
    }

    res.json({ ok: true, token: signToken(), mode: envPass.length > 0 ? 'env' : 'claimed' });
  });

  app.get('/api/config', (_req, res) => {
    setNoCacheHeaders(res, store.config.version);
    res.json(store.config);
  });

  const handleSaveConfig: express.RequestHandler = (req, res) => {
    if (!verifyToken(req.headers.authorization)) {
      res.status(401).json({ error: 'Unauthorized. Please sign in to save changes.' });
      return;
    }
    const nextConfig = sanitizeGiftConfigInput(req.body, store.config);
    saveStore({
      config: nextConfig,
      adminPasswordHash: store.adminPasswordHash,
    });
    setNoCacheHeaders(res, nextConfig.version);
    res.json(nextConfig);
  };

  app.put('/api/config', handleSaveConfig);
  app.post('/api/config', handleSaveConfig);

  const isProd = process.env.NODE_ENV === 'production';
  if (isProd) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Not found' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Hearth & Holly server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
