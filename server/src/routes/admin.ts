/** Admin API. Every route here sits behind requireAdmin (see app.ts). */
import { Router } from 'express';
import multer from 'multer';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../db';
import { ah, HttpError, parse } from '../lib/http';
import { mapAdminProduct, mapCategory, mapOrder, mapReview, mapUser, productInclude, toDbStatus } from '../lib/mappers';
import { bannerSchema, categorySchema, couponSchema, orderStatusSchema, productSchema, shippingSchema, trackingScanSchema } from '../lib/schemas';
import { issueRefund, loadOrder, setStatus } from '../services/orders';
import { dashboardStats } from '../services/stats';
import { recomputeRating } from '../services/reviews';
import { storeImage } from '../services/storage';
import { ORDER_STATUSES } from '../../../shared/types';

export const adminRouter = Router();

adminRouter.get('/stats', ah(async (req, res) => {
  const days = z.coerce.number().int().min(1).max(365).default(30).parse(req.query.days);
  res.json(await dashboardStats(days));
}));

// ---------- Products ----------
adminRouter.get('/products', ah(async (req, res) => {
  const q = String(req.query.q ?? '').trim();
  const rows = await prisma.product.findMany({
    where: q ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { sku: { contains: q, mode: 'insensitive' } }, { shortDescription: { contains: q, mode: 'insensitive' } }] } : {},
    orderBy: { sku: 'asc' },
    include: productInclude,
  });
  res.json(rows.map(mapAdminProduct));
}));

adminRouter.get('/products/:id', ah(async (req, res) => {
  const p = await prisma.product.findUnique({ where: { id: req.params.id }, include: productInclude });
  res.json(p ? mapAdminProduct(p) : null);
}));

async function writeProduct(body: unknown, id?: string) {
  const p = parse(productSchema, body);
  const stock = p.variant ? p.variant.options.reduce((n, o) => n + o.stock, 0) : p.stock;
  const data = {
    slug: p.slug, name: p.name, sku: p.sku, categoryId: p.categoryId, brand: p.brand, shortDescription: p.shortDescription, description: p.description,
    price: p.price, mrp: p.mrp, taxRate: p.taxRate, stock, lowStockThreshold: p.lowStockThreshold, specs: p.specs as Prisma.InputJsonValue,
    features: p.features, benefits: p.benefits, materials: p.materials, usage: p.usage, care: p.care ?? null, variantName: p.variant?.name ?? null,
    featured: p.featured, bestSeller: p.bestSeller, isNew: p.isNew, active: p.active,
    demandTag: p.demandTag, demandNote: p.demandNote, photoSource: p.photoSource,
    sourcing: p.sourcing ? (p.sourcing as Prisma.InputJsonValue) : Prisma.DbNull,
  };
  const saved = await prisma.$transaction(async (tx) => {
    const prod = id ? await tx.product.update({ where: { id }, data }) : await tx.product.create({ data });
    await tx.productImage.deleteMany({ where: { productId: prod.id } });
    await tx.productImage.createMany({ data: p.images.map((im, position) => ({ productId: prod.id, url: im.url, alt: im.alt ?? p.name, position })) });
    await tx.marketplaceLink.deleteMany({ where: { productId: prod.id } });
    await tx.marketplaceLink.createMany({ data: p.marketplaceLinks.map((m) => ({ productId: prod.id, marketplace: m.marketplace, label: m.label, url: m.url })) });
    // Variants: update in place by id so cart lines and order history keep pointing at them.
    const existing = await tx.productVariant.findMany({ where: { productId: prod.id } });
    const keep = new Set((p.variant?.options ?? []).map((o) => o.id));
    await tx.productVariant.deleteMany({ where: { productId: prod.id, id: { notIn: [...keep] } } });
    for (const [position, o] of (p.variant?.options ?? []).entries()) {
      if (existing.some((e) => e.id === o.id)) await tx.productVariant.update({ where: { id: o.id }, data: { label: o.label, priceDelta: o.priceDelta, stock: o.stock, position } });
      else await tx.productVariant.create({ data: { productId: prod.id, label: o.label, priceDelta: o.priceDelta, stock: o.stock, position } });
    }
    return tx.product.findUniqueOrThrow({ where: { id: prod.id }, include: productInclude });
  });
  return mapAdminProduct(saved);
}

adminRouter.post('/products', ah(async (req, res) => res.status(201).json(await writeProduct(req.body))));
adminRouter.put('/products/:id', ah(async (req, res) => res.json(await writeProduct(req.body, req.params.id))));

adminRouter.patch('/products/:id/stock', ah(async (req, res) => {
  const { stock } = parse(z.object({ stock: z.number().int().min(0) }), req.body);
  const p = await prisma.product.findUniqueOrThrow({ where: { id: req.params.id }, include: { variants: true } });
  await prisma.$transaction(async (tx) => {
    if (p.variants.length) {
      const total = p.variants.reduce((n, v) => n + v.stock, 0) || 1;
      let left = stock;
      for (const [i, v] of p.variants.entries()) {
        const s = i === p.variants.length - 1 ? left : Math.round((v.stock / total) * stock);
        left -= s;
        await tx.productVariant.update({ where: { id: v.id }, data: { stock: s } });
      }
    }
    await tx.product.update({ where: { id: p.id }, data: { stock } });
  });
  res.json(mapAdminProduct(await prisma.product.findUniqueOrThrow({ where: { id: p.id }, include: productInclude })));
}));

adminRouter.delete('/products/:id', ah(async (req, res) => {
  await prisma.product.delete({ where: { id: req.params.id } });
  res.status(204).end();
}));

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024, files: 1 } });
adminRouter.post('/uploads', upload.single('file'), ah(async (req, res) => {
  if (!req.file) throw new HttpError(400, 'Choose an image to upload.');
  res.status(201).json({ url: await storeImage(req.file, 'products') });
}));

// ---------- Categories ----------
adminRouter.post('/categories', ah(async (req, res) => {
  const { id: _id, ...c } = parse(categorySchema, req.body);
  res.status(201).json(mapCategory(await prisma.category.create({ data: c })));
}));
adminRouter.put('/categories/:id', ah(async (req, res) => {
  const { id: _id, ...c } = parse(categorySchema, req.body);
  res.json(mapCategory(await prisma.category.update({ where: { id: req.params.id }, data: c })));
}));
adminRouter.delete('/categories/:id', ah(async (req, res) => {
  if (await prisma.product.count({ where: { categoryId: req.params.id } })) throw new HttpError(400, 'Move or delete the products in this category first.');
  await prisma.category.delete({ where: { id: req.params.id } });
  res.status(204).end();
}));

// ---------- Orders ----------
adminRouter.get('/orders', ah(async (req, res) => {
  const q = parse(
    z.object({
      q: z.string().trim().max(80).optional(),
      status: z.enum(ORDER_STATUSES).or(z.literal('')).optional(),
      payment: z.enum(['pending', 'paid', 'failed', 'refunded', 'cod_pending']).or(z.literal('')).optional(),
      page: z.coerce.number().int().min(1).default(1),
      pageSize: z.coerce.number().int().min(1).max(100).default(15),
    }),
    req.query,
  );
  const where: Prisma.OrderWhereInput = {
    ...(q.q ? { OR: [{ number: { contains: q.q, mode: 'insensitive' } }, { customerName: { contains: q.q, mode: 'insensitive' } }, { email: { contains: q.q, mode: 'insensitive' } }, { phone: { contains: q.q } }] } : {}),
    ...(q.status ? { status: toDbStatus(q.status) } : {}),
    ...(q.payment ? { paymentStatus: q.payment } : {}),
  };
  const total = await prisma.order.count({ where });
  const pages = Math.max(1, Math.ceil(total / q.pageSize));
  const page = Math.min(q.page, pages);
  const rows = await prisma.order.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * q.pageSize, take: q.pageSize, include: { items: true, events: true, scans: true } });
  res.json({ items: rows.map(mapOrder), total, page, pages });
}));

adminRouter.get('/orders/:number', ah(async (req, res) => {
  const o = await prisma.order.findUnique({ where: { number: req.params.number }, include: { items: true, events: true, scans: true } });
  res.json(o ? mapOrder(o) : null);
}));
adminRouter.patch('/orders/:number/status', ah(async (req, res) => {
  const b = parse(orderStatusSchema, req.body);
  res.json(await setStatus(req.params.number, b.status, b.note, b.location));
}));
adminRouter.patch('/orders/:number/shipping', ah(async (req, res) => {
  const b = parse(shippingSchema, req.body);
  const o = await prisma.order.update({
    where: { number: req.params.number },
    data: {
      carrier: b.carrier || null,
      trackingNumber: b.trackingNumber || null,
      ...(b.expectedDeliveryAt !== undefined ? { expectedDeliveryAt: b.expectedDeliveryAt ? new Date(b.expectedDeliveryAt) : null } : {}),
    },
  });
  res.json(await loadOrder(o.id));
}));
adminRouter.post('/orders/:number/scans', ah(async (req, res) => {
  const b = parse(trackingScanSchema, req.body);
  const o = await prisma.order.findUnique({ where: { number: req.params.number } });
  if (!o) throw new HttpError(404, 'Order not found');
  await prisma.trackingScan.create({ data: { orderId: o.id, location: b.location, note: b.note || null, ...(b.at ? { at: new Date(b.at) } : {}) } });
  res.status(201).json(await loadOrder(o.id));
}));
adminRouter.post('/orders/:number/refund', ah(async (req, res) => {
  const o = await prisma.order.findUniqueOrThrow({ where: { number: req.params.number } });
  res.json(await issueRefund(o.id));
}));

// ---------- Customers ----------
async function customerSummaries(where: Prisma.UserWhereInput) {
  const users = await prisma.user.findMany({ where: { role: 'customer', ...where }, include: { addresses: true }, orderBy: { createdAt: 'desc' }, take: 500 });
  const agg = await prisma.order.groupBy({ by: ['userId'], where: { userId: { in: users.map((u) => u.id) }, status: { notIn: ['Cancelled', 'PendingPayment', 'Refunded'] } }, _sum: { total: true }, _count: true, _max: { createdAt: true } });
  const byUser = new Map(agg.map((a) => [a.userId, a]));
  return users.map((u) => {
    const a = byUser.get(u.id);
    return { ...mapUser(u), orderCount: a?._count ?? 0, totalSpent: a?._sum.total ?? 0, lastOrderAt: a?._max.createdAt?.toISOString() ?? null };
  });
}

adminRouter.get('/customers', ah(async (req, res) => {
  const q = String(req.query.q ?? '').trim();
  res.json(await customerSummaries(q ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { email: { contains: q, mode: 'insensitive' } }, { phone: { contains: q } }] } : {}));
}));
adminRouter.get('/customers/:id', ah(async (req, res) => {
  const [customer] = await customerSummaries({ id: req.params.id });
  if (!customer) return res.json(null);
  const orders = await prisma.order.findMany({ where: { userId: customer.id }, orderBy: { createdAt: 'desc' }, include: { items: true, events: true, scans: true } });
  res.json({ customer, orders: orders.map(mapOrder) });
}));
adminRouter.patch('/customers/:id', ah(async (req, res) => {
  const { active } = parse(z.object({ active: z.boolean() }), req.body);
  // tokenVersion bump signs a deactivated customer out everywhere.
  await prisma.user.update({ where: { id: req.params.id, role: 'customer' }, data: { active, tokenVersion: { increment: 1 } } });
  res.status(204).end();
}));

// ---------- Reviews ----------
adminRouter.get('/reviews', ah(async (req, res) => {
  const status = z.enum(['pending', 'approved', 'rejected']).or(z.literal('')).optional().parse(req.query.status);
  const rows = await prisma.review.findMany({ where: status ? { status } : {}, orderBy: { createdAt: 'desc' }, take: 500, include: { product: { select: { name: true } } } });
  res.json(rows.map(mapReview));
}));
adminRouter.patch('/reviews/:id', ah(async (req, res) => {
  const b = parse(z.object({ status: z.enum(['pending', 'approved', 'rejected']).optional(), featured: z.boolean().optional() }), req.body);
  const r = await prisma.review.update({ where: { id: req.params.id }, data: { ...b, ...(b.status && b.status !== 'approved' ? { featured: false } : {}) }, include: { product: { select: { name: true } } } });
  await recomputeRating(r.productId);
  res.json(mapReview(r));
}));
adminRouter.delete('/reviews/:id', ah(async (req, res) => {
  const r = await prisma.review.delete({ where: { id: req.params.id } });
  await recomputeRating(r.productId);
  res.status(204).end();
}));

// ---------- Coupons ----------
const mapCoupon = (c: Prisma.CouponGetPayload<object>) => ({ ...c, expiresAt: c.expiresAt?.toISOString() ?? null, createdAt: undefined });
adminRouter.get('/coupons', ah(async (_req, res) => res.json((await prisma.coupon.findMany({ orderBy: { createdAt: 'desc' } })).map(mapCoupon))));
adminRouter.post('/coupons', ah(async (req, res) => {
  const { id: _id, ...c } = parse(couponSchema, req.body);
  res.status(201).json(mapCoupon(await prisma.coupon.create({ data: { ...c, expiresAt: c.expiresAt ? new Date(c.expiresAt) : null } })));
}));
adminRouter.put('/coupons/:id', ah(async (req, res) => {
  const { id: _id, ...c } = parse(couponSchema, req.body);
  res.json(mapCoupon(await prisma.coupon.update({ where: { id: req.params.id }, data: { ...c, expiresAt: c.expiresAt ? new Date(c.expiresAt) : null } })));
}));
adminRouter.delete('/coupons/:id', ah(async (req, res) => {
  await prisma.coupon.delete({ where: { id: req.params.id } });
  res.status(204).end();
}));

// ---------- Banners ----------
adminRouter.get('/banners', ah(async (_req, res) => res.json((await prisma.banner.findMany({ orderBy: { sort: 'asc' } })).map((b) => ({ ...b, imageUrl: b.imageUrl ?? undefined })))));
adminRouter.post('/banners', ah(async (req, res) => {
  const { id: _id, ...b } = parse(bannerSchema, req.body);
  res.status(201).json(await prisma.banner.create({ data: b }));
}));
adminRouter.put('/banners/:id', ah(async (req, res) => {
  const { id: _id, ...b } = parse(bannerSchema, req.body);
  res.json(await prisma.banner.update({ where: { id: req.params.id }, data: { ...b, imageUrl: b.imageUrl ?? null } }));
}));
adminRouter.delete('/banners/:id', ah(async (req, res) => {
  await prisma.banner.delete({ where: { id: req.params.id } });
  res.status(204).end();
}));

// ---------- Inbox ----------
adminRouter.get('/messages', ah(async (_req, res) => res.json(await prisma.contactMessage.findMany({ orderBy: { createdAt: 'desc' }, take: 500 }))));
adminRouter.patch('/messages/:id', ah(async (req, res) => {
  await prisma.contactMessage.update({ where: { id: req.params.id }, data: { read: true } });
  res.status(204).end();
}));
adminRouter.get('/subscribers', ah(async (_req, res) => res.json(await prisma.subscriber.findMany({ orderBy: { createdAt: 'desc' } }))));
