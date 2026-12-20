import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

const SESSION_SIGNING_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 horas

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  if (!salt || !originalHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

export interface SignedTokenPayload {
  sub: string;
  email: string;
  exp: number;
}

export function signSessionToken(userId: string, email: string): string {
  const payload: SignedTokenPayload = {
    sub: userId,
    email,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

export function verifySessionToken(token: string): SignedTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(encoded)
    .digest('base64url');

  const bufA = Buffer.from(providedSig, 'utf-8');
  const bufB = Buffer.from(expectedSig, 'utf-8');
  if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf-8')
    ) as SignedTokenPayload;
    if (!parsed.sub || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token || null;
}

/**
 * Calcula un identificador anónimo diario usando HMAC-SHA256 de IP + user-agent + día (America/Guatemala).
 * Nunca almacena ni devuelve la IP real ni el user-agent.
 */
export function computeAnonymousVoterHash(req: Request, now: Date = new Date()): string {
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  const userAgent = String(req.headers['user-agent'] || '').slice(0, 256);
  const gtDay = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Guatemala',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);

  return crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(`${ip}|${userAgent}|${gtDay}`)
    .digest('hex');
}

interface RateBucket {
  count: number;
  resetAt: number;
}

/**
 * Limitador de tasa en memoria por IP y ruta (protección básica para MVP/serverless).
 * En producción multi-instancia se recomienda respaldar con Upstash Redis / Supabase Edge.
 */
export function createRateLimiter(
  maxRequests: number,
  windowMs: number,
  keyPrefix?: string
) {
  const buckets = new Map<string, RateBucket>();

  return (req: Request, res: Response, next: NextFunction) => {
    const scope = keyPrefix || `${req.baseUrl}${req.path}`;
    const key = `${req.ip || 'unknown'}:${scope}`;
    const now = Date.now();
    const existing = buckets.get(key);

    if (!existing || now > existing.resetAt) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      // Limpieza oportunista
      if (buckets.size > 2000) {
        for (const [k, v] of buckets) {
          if (now > v.resetAt) buckets.delete(k);
        }
      }
      return next();
    }

    if (existing.count >= maxRequests) {
      const retryAfter = Math.ceil((existing.resetAt - now) / 1000);
      res.setHeader('Retry-After', String(retryAfter));
      return res.status(429).json({
        error: 'Demasiadas solicitudes. Intenta nuevamente en unos momentos.',
        code: 'RATE_LIMITED',
      });
    }

    existing.count++;
    return next();
  };
}

export function sanitizeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

export function isDateOutdated(isoDate: string, maxDays: number): boolean {
  const observed = new Date(`${isoDate.slice(0, 10)}T00:00:00Z`).getTime();
  if (Number.isNaN(observed)) return true;
  const ageDays = (Date.now() - observed) / (24 * 60 * 60 * 1000);
  return ageDays > maxDays;
}

export function safeExternalUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
