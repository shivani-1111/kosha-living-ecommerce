import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import path from 'node:path';
import fs from 'node:fs';
import { env } from './env';
import { csrfGuard, loadUser, requireAdmin } from './lib/auth';
import { errorHandler } from './lib/http';
import { authRouter } from './routes/auth';
import { accountRouter } from './routes/account';
import { catalogRouter } from './routes/catalog';
import { ordersRouter, webhookRouter } from './routes/orders';
import { adminRouter } from './routes/admin';
import { LOCAL_UPLOAD_DIR } from './services/storage';

export function createApp() {
  const app = express();
  const origins = env.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean);

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(compression());
  app.use(cors({ origin: origins, credentials: true }));

  // Webhooks need the raw body, so they are mounted before the JSON parser.
  app.use('/api', webhookRouter);

  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use('/api', csrfGuard(origins));
  app.use('/api', loadUser);

  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  app.use('/api/auth', authRouter);
  app.use('/api', catalogRouter);
  app.use('/api', ordersRouter);
  app.use('/api/admin', requireAdmin, adminRouter);
  app.use('/api', accountRouter);
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

  if (fs.existsSync(LOCAL_UPLOAD_DIR)) app.use('/uploads', express.static(LOCAL_UPLOAD_DIR, { maxAge: '30d', immutable: true }));

  // Optionally serve the built web app from the same origin (simplest deploy).
  const webDist = path.resolve(process.cwd(), '../web/dist');
  if (env.NODE_ENV === 'production' && fs.existsSync(webDist)) {
    app.use(express.static(webDist, { index: false, maxAge: '1y', immutable: true }));
    app.get('*', (_req, res) => res.sendFile(path.join(webDist, 'index.html'), { maxAge: 0 }));
  }

  app.use(errorHandler);
  return app;
}
