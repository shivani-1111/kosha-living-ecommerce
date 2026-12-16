import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import type { Role, User } from '@prisma/client';
import { env } from '../env';
import { prisma } from '../db';
import { HttpError } from './http';

const COOKIE = 'kosha_session';

interface TokenPayload {
  sub: string;
  role: Role;
  v: number; // tokenVersion
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: User;
  }
}

export const hashPassword = (pw: string) => bcrypt.hash(pw, 12);
export const verifyPassword = (pw: string, hash: string) => bcrypt.compare(pw, hash);
export const sha256 = (s: string) => crypto.createHash('sha256').update(s).digest('hex');

/** Issues an httpOnly, SameSite=Lax session cookie. No token is exposed to JS. */
export function startSession(res: Response, user: User, remember: boolean) {
  const maxAgeDays = remember ? 30 : 1;
  const token = jwt.sign({ sub: user.id, role: user.role, v: user.tokenVersion } satisfies TokenPayload, env.JWT_SECRET, {
    expiresIn: `${maxAgeDays}d`,
    issuer: 'kosha-api',
  });
  res.cookie(COOKIE, token, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    domain: env.COOKIE_DOMAIN,
    path: '/',
    maxAge: remember ? maxAgeDays * 864e5 : undefined, // session cookie when not remembered
  });
}

export function endSession(res: Response) {
  res.clearCookie(COOKIE, { path: '/', domain: env.COOKIE_DOMAIN });
}

/** Attaches req.user when a valid session cookie is present. Never throws. */
export async function loadUser(req: Request, _res: Response, next: NextFunction) {
  const token = req.cookies?.[COOKIE];
  if (!token) return next();
  try {
    const p = jwt.verify(token, env.JWT_SECRET, { issuer: 'kosha-api' }) as TokenPayload;
    const user = await prisma.user.findUnique({ where: { id: p.sub } });
    if (user && user.active && user.tokenVersion === p.v) req.user = user;
  } catch {
    /* invalid or expired token: treat as signed out */
  }
  next();
}

export function requireUser(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) return next(new HttpError(401, 'Please sign in to continue.'));
  next();
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) return next(new HttpError(401, 'Please sign in to continue.'));
  if (req.user.role !== 'admin') return next(new HttpError(403, 'You do not have access to the admin area.'));
  next();
}

/**
 * CSRF defence for cookie auth: state-changing requests must carry the custom
 * X-Requested-With header (which cross-site forms cannot set) and, when an
 * Origin header is present, it must be an allowed origin.
 */
export function csrfGuard(allowed: string[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    if (req.path.startsWith('/webhooks/')) return next();
    const origin = req.get('origin');
    if (origin && !allowed.includes(origin)) return next(new HttpError(403, 'Request origin not allowed.'));
    if (req.get('x-requested-with') !== 'fetch') return next(new HttpError(403, 'Missing request header.'));
    next();
  };
}
