import { Router } from 'express';
import express from 'express';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import { prisma } from '../db';
import { ah, HttpError, parse } from '../lib/http';
import { requireUser } from '../lib/auth';
import { mapOrder } from '../lib/mappers';
import { checkoutSchema, confirmPaymentSchema, contactSchema, newsletterSchema, quoteSchema } from '../lib/schemas';
import { cancelByCustomer, confirmPayment, createOrder, markPaidFromGateway, quote, retryPayment } from '../services/orders';
import { verifyWebhookSignature } from '../services/payments';
import { storeImage } from '../services/storage';

export const ordersRouter = Router();

ordersRouter.post('/cart/quote', ah(async (req, res) => {
  const b = parse(quoteSchema, req.body);
  res.json(await quote(b.lines, b.couponCode, b.delivery));
}));

const checkoutLimiter = rateLimit({ windowMs: 60e3, limit: 10, message: { error: 'Too many checkout attempts. Please wait a minute.' } });

ordersRouter.post('/orders', requireUser, checkoutLimiter, ah(async (req, res) => {
  const b = parse(checkoutSchema, req.body);
  res.status(201).json(await createOrder(req.user!.id, b));
}));

ordersRouter.post('/orders/:id/confirm-payment', requireUser, ah(async (req, res) => {
  res.json(await confirmPayment(req.user!.id, req.params.id, parse(confirmPaymentSchema, req.body)));
}));

ordersRouter.post('/orders/:id/retry-payment', requireUser, ah(async (req, res) => {
  res.json(await retryPayment(req.user!.id, req.params.id));
}));

ordersRouter.get('/orders', requireUser, ah(async (req, res) => {
  const rows = await prisma.order.findMany({ where: { userId: req.user!.id }, orderBy: { createdAt: 'desc' }, include: { items: true, events: true, scans: true }, take: 100 });
  res.json(rows.map(mapOrder));
}));

ordersRouter.get('/orders/:number', requireUser, ah(async (req, res) => {
  const o = await prisma.order.findFirst({ where: { number: req.params.number, userId: req.user!.id }, include: { items: true, events: true, scans: true } });
  res.json(o ? mapOrder(o) : null);
}));

ordersRouter.post('/orders/:number/cancel', requireUser, ah(async (req, res) => {
  res.json(await cancelByCustomer(req.user!.id, req.params.number));
}));

// ---- Customer uploads (review photos) ----
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024, files: 1 } });
const uploadLimiter = rateLimit({ windowMs: 60 * 60e3, limit: 30 });
ordersRouter.post('/uploads/review-image', requireUser, uploadLimiter, upload.single('file'), ah(async (req, res) => {
  if (!req.file) throw new HttpError(400, 'Choose an image to upload.');
  res.status(201).json({ url: await storeImage(req.file, 'reviews', 1200) });
}));

// ---- Marketing ----
const formLimiter = rateLimit({ windowMs: 60 * 60e3, limit: 10, message: { error: 'Too many submissions. Please try again later.' } });

ordersRouter.post('/newsletter', formLimiter, ah(async (req, res) => {
  const { email } = parse(newsletterSchema, req.body);
  const exists = await prisma.subscriber.findUnique({ where: { email } });
  if (exists) throw new HttpError(409, 'This email is already subscribed.');
  await prisma.subscriber.create({ data: { email } });
  res.status(204).end();
}));

ordersRouter.post('/contact', formLimiter, ah(async (req, res) => {
  await prisma.contactMessage.create({ data: parse(contactSchema, req.body) });
  res.status(204).end();
}));

// ---- Razorpay webhook (raw body for signature verification) ----
export const webhookRouter = Router();
webhookRouter.post('/webhooks/razorpay', express.raw({ type: 'application/json', limit: '1mb' }), ah(async (req, res) => {
  const sig = req.get('x-razorpay-signature') ?? '';
  if (!verifyWebhookSignature(req.body as Buffer, sig)) throw new HttpError(400, 'Invalid signature');
  const eventId = req.get('x-razorpay-event-id');
  if (eventId) {
    const seen = await prisma.webhookEvent.findUnique({ where: { id: eventId } });
    if (seen) return res.json({ ok: true, duplicate: true });
    await prisma.webhookEvent.create({ data: { id: eventId } });
  }
  const evt = JSON.parse((req.body as Buffer).toString('utf8'));
  if (evt.event === 'payment.captured' || evt.event === 'order.paid') {
    const pay = evt.payload?.payment?.entity;
    if (pay?.order_id && pay?.id) await markPaidFromGateway(pay.order_id, pay.id).catch((e) => console.error('webhook markPaid', e));
  } else if (evt.event === 'payment.failed') {
    const pay = evt.payload?.payment?.entity;
    if (pay?.order_id) await prisma.order.updateMany({ where: { gatewayOrderId: pay.order_id, status: 'PendingPayment' }, data: { paymentStatus: 'failed' } });
  }
  res.json({ ok: true });
}));
