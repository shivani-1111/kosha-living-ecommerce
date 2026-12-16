import { Router } from 'express';
import crypto from 'node:crypto';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import { prisma } from '../db';
import { ah, HttpError, parse } from '../lib/http';
import { endSession, hashPassword, sha256, startSession, verifyPassword } from '../lib/auth';
import { forgotSchema, loginSchema, resetSchema, signupSchema } from '../lib/schemas';
import { mapUser } from '../lib/mappers';
import { mails } from '../services/mailer';
import { env } from '../env';

export const authRouter = Router();

// Throttle credential endpoints per IP to slow down brute force and enumeration.
const authLimiter = rateLimit({ windowMs: 15 * 60e3, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Too many attempts. Please wait a few minutes and try again.' } });

// A real hash to compare against when the email is unknown, so timing does not reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync('timing-equaliser-not-a-password', 12);

authRouter.get('/me', ah(async (req, res) => {
  if (!req.user) return res.json(null);
  const u = await prisma.user.findUniqueOrThrow({ where: { id: req.user.id }, include: { addresses: true } });
  res.json(mapUser(u));
}));

authRouter.post('/signup', authLimiter, ah(async (req, res) => {
  const body = parse(signupSchema, req.body);
  if (await prisma.user.findUnique({ where: { email: body.email } })) throw new HttpError(409, 'An account with this email already exists.', { email: 'Already registered. Try signing in.' });
  const user = await prisma.user.create({ data: { name: body.name, email: body.email, phone: body.phone, passwordHash: await hashPassword(body.password) }, include: { addresses: true } });
  const token = crypto.randomBytes(24).toString('base64url');
  await prisma.emailVerificationToken.create({ data: { userId: user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 48 * 36e5) } });
  void mails.verifyEmail(user.email, user.name, `${env.PUBLIC_WEB_URL.replace(/\/$/, '')}/api/auth/verify-email?token=${token}`).catch(console.error);
  startSession(res, user, true);
  res.status(201).json(mapUser(user));
}));

authRouter.get('/verify-email', ah(async (req, res) => {
  const token = String(req.query.token ?? '');
  const rec = token ? await prisma.emailVerificationToken.findUnique({ where: { tokenHash: sha256(token) } }) : null;
  if (rec && rec.expiresAt > new Date()) {
    await prisma.$transaction([prisma.user.update({ where: { id: rec.userId }, data: { emailVerified: true } }), prisma.emailVerificationToken.delete({ where: { id: rec.id } })]);
    return res.redirect(`${env.PUBLIC_WEB_URL}/account?verified=1`);
  }
  res.redirect(`${env.PUBLIC_WEB_URL}/account?verified=0`);
}));

authRouter.post('/login', authLimiter, ah(async (req, res) => {
  const { email, password, remember } = parse(loginSchema, req.body);
  const user = await prisma.user.findUnique({ where: { email }, include: { addresses: true } });
  const ok = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) throw new HttpError(401, 'That email and password do not match an account.');
  if (!user.active) throw new HttpError(403, 'This account has been deactivated. Contact support for help.');
  startSession(res, user, remember);
  res.json(mapUser(user));
}));

authRouter.post('/logout', (_req, res) => {
  endSession(res);
  res.status(204).end();
});

authRouter.post('/forgot-password', authLimiter, ah(async (req, res) => {
  const { email } = parse(forgotSchema, req.body);
  const user = await prisma.user.findUnique({ where: { email } });
  if (user && user.active) {
    const code = crypto.randomBytes(4).toString('hex').slice(0, 6).toUpperCase();
    await prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash: sha256(code), expiresAt: new Date(Date.now() + 30 * 60e3) } });
    void mails.passwordReset(user.email, code).catch(console.error);
  }
  // Same response either way so the endpoint cannot be used to discover accounts.
  res.json({});
}));

authRouter.post('/reset-password', authLimiter, ah(async (req, res) => {
  const { token, password } = parse(resetSchema, req.body);
  const rec = await prisma.passwordResetToken.findUnique({ where: { tokenHash: sha256(token.toUpperCase()) } });
  if (!rec || rec.usedAt || rec.expiresAt < new Date()) throw new HttpError(400, 'This reset code is invalid or has expired.', { token: 'Invalid or expired code' });
  await prisma.$transaction([
    prisma.user.update({ where: { id: rec.userId }, data: { passwordHash: await hashPassword(password), tokenVersion: { increment: 1 } } }),
    prisma.passwordResetToken.update({ where: { id: rec.id }, data: { usedAt: new Date() } }),
  ]);
  res.status(204).end();
}));
