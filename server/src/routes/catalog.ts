import { Router } from 'express';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../db';
import { ah, HttpError, parse } from '../lib/http';
import { requireUser } from '../lib/auth';
import { mapCategory, mapProduct, mapReview, productInclude } from '../lib/mappers';
import { reviewSchema } from '../lib/schemas';
import { recomputeRating } from '../services/reviews';

export const catalogRouter = Router();

const querySchema = z.object({
  q: z.string().trim().max(80).optional(),
  category: z.string().max(80).optional(),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  inStock: z.enum(['true', 'false']).optional(),
  demand: z.enum(['popular', 'trending']).optional(),
  sort: z.enum(['popular', 'newest', 'price-asc', 'price-desc', 'rating']).default('popular'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(48).default(12),
});

function searchWhere(q?: string): Prisma.ProductWhereInput {
  if (!q) return {};
  // Every term must match name, descriptions, category or SKU. For larger catalogues, add a Postgres full-text index.
  return {
    AND: q.split(/\s+/).filter(Boolean).slice(0, 6).map((t) => ({
      OR: [
        { name: { contains: t, mode: 'insensitive' as const } },
        { shortDescription: { contains: t, mode: 'insensitive' as const } },
        { description: { contains: t, mode: 'insensitive' as const } },
        { sku: { contains: t, mode: 'insensitive' as const } },
        { category: { name: { contains: t, mode: 'insensitive' as const } } },
      ],
    })),
  };
}

const ORDER: Record<string, Prisma.ProductOrderByWithRelationInput[]> = {
  // Real units sold first, then evidence-based merchandising signals.
  popular: [{ sold: 'desc' }, { bestSeller: 'desc' }, { demandTag: { sort: 'asc', nulls: 'last' } }, { featured: 'desc' }, { createdAt: 'desc' }],
  newest: [{ createdAt: 'desc' }],
  'price-asc': [{ price: 'asc' }],
  'price-desc': [{ price: 'desc' }],
  rating: [{ rating: 'desc' }, { reviewCount: 'desc' }],
};

catalogRouter.get('/catalog/home', ah(async (_req, res) => {
  const [banners, cats, popular, trending, featured, fresh, reviews] = await Promise.all([
    prisma.banner.findMany({ where: { active: true }, orderBy: { sort: 'asc' } }),
    prisma.category.findMany({ orderBy: { sort: 'asc' }, include: { _count: { select: { products: { where: { active: true } } } } } }),
    prisma.product.findMany({ where: { active: true, OR: [{ bestSeller: true }, { demandTag: 'popular' }] }, orderBy: [{ sold: 'desc' }, { bestSeller: 'desc' }, { featured: 'desc' }], take: 8, include: productInclude }),
    prisma.product.findMany({ where: { active: true, demandTag: 'trending' }, orderBy: [{ featured: 'desc' }, { createdAt: 'desc' }], take: 8, include: productInclude }),
    prisma.product.findMany({ where: { active: true, featured: true }, orderBy: { updatedAt: 'desc' }, take: 8, include: productInclude }),
    prisma.product.findMany({ where: { active: true }, orderBy: { createdAt: 'desc' }, take: 4, include: productInclude }),
    prisma.review.findMany({ where: { status: 'approved', featured: true }, orderBy: { createdAt: 'desc' }, take: 6, include: { product: { select: { name: true } } } }),
  ]);
  res.json({
    banners: banners.map((b) => ({ ...b, imageUrl: b.imageUrl ?? undefined })),
    categories: cats.map((c) => mapCategory(c, c._count.products)),
    popular: popular.map(mapProduct),
    trending: trending.map(mapProduct),
    featured: featured.map(mapProduct),
    newArrivals: fresh.map(mapProduct),
    reviews: reviews.map(mapReview),
  });
}));

catalogRouter.get('/catalog/categories', ah(async (_req, res) => {
  const cats = await prisma.category.findMany({ orderBy: { sort: 'asc' }, include: { _count: { select: { products: { where: { active: true } } } } } });
  res.json(cats.map((c) => mapCategory(c, c._count.products)));
}));

catalogRouter.get('/catalog/products', ah(async (req, res) => {
  const q = parse(querySchema, req.query);
  const where: Prisma.ProductWhereInput = {
    active: true,
    ...searchWhere(q.q),
    ...(q.category ? { category: { slug: q.category } } : {}),
    ...(q.minPrice != null || q.maxPrice != null ? { price: { gte: q.minPrice, lte: q.maxPrice } } : {}),
    ...(q.minRating ? { rating: { gte: q.minRating } } : {}),
    ...(q.inStock === 'true' ? { stock: { gt: 0 } } : {}),
    ...(q.demand === 'trending' ? { demandTag: 'trending' } : q.demand === 'popular' ? { OR: [{ demandTag: 'popular' }, { bestSeller: true }] } : {}),
  };
  const [total, bounds] = await Promise.all([prisma.product.count({ where }), prisma.product.aggregate({ where: { active: true }, _min: { price: true }, _max: { price: true } })]);
  const pages = Math.max(1, Math.ceil(total / q.pageSize));
  const page = Math.min(q.page, pages);
  const rows = await prisma.product.findMany({ where, orderBy: ORDER[q.sort], skip: (page - 1) * q.pageSize, take: q.pageSize, include: productInclude });
  res.json({ items: rows.map(mapProduct), total, page, pages, priceBounds: [bounds._min.price ?? 0, bounds._max.price ?? 0] });
}));

catalogRouter.get('/catalog/products/by-ids', ah(async (req, res) => {
  const ids = String(req.query.ids ?? '').split(',').filter(Boolean).slice(0, 50);
  const rows = await prisma.product.findMany({ where: { id: { in: ids }, active: true }, include: productInclude });
  const byId = new Map(rows.map((r) => [r.id, mapProduct(r)]));
  res.json(ids.map((i) => byId.get(i)).filter(Boolean));
}));

catalogRouter.get('/catalog/suggest', ah(async (req, res) => {
  const q = String(req.query.q ?? '').trim().slice(0, 80);
  if (!q) return res.json({ products: [], categories: [] });
  const [products, categories] = await Promise.all([
    prisma.product.findMany({ where: { active: true, ...searchWhere(q) }, orderBy: { sold: 'desc' }, take: 6, include: productInclude }),
    prisma.category.findMany({ where: { name: { contains: q, mode: 'insensitive' } }, take: 4 }),
  ]);
  res.json({ products: products.map(mapProduct), categories: categories.map((c) => mapCategory(c)) });
}));

catalogRouter.get('/catalog/products/:slug', ah(async (req, res) => {
  const p = await prisma.product.findFirst({ where: { slug: req.params.slug, active: true }, include: { ...productInclude, category: true } });
  if (!p) return res.json(null);
  let related = await prisma.product.findMany({ where: { active: true, categoryId: p.categoryId, id: { not: p.id } }, take: 4, include: productInclude });
  if (related.length < 4) related = related.concat(await prisma.product.findMany({ where: { active: true, id: { notIn: [p.id, ...related.map((r) => r.id)] } }, orderBy: [{ bestSeller: 'desc' }, { demandTag: { sort: 'asc', nulls: 'last' } }, { featured: 'desc' }], take: 4 - related.length, include: productInclude }));
  res.json({ product: mapProduct(p), category: mapCategory(p.category), related: related.map(mapProduct) });
}));

catalogRouter.get('/catalog/products/:id/reviews', ah(async (req, res) => {
  const rows = await prisma.review.findMany({ where: { productId: req.params.id, status: 'approved' }, orderBy: { createdAt: 'desc' }, take: 100 });
  res.json(rows.map(mapReview));
}));

async function hasPurchased(userId: string, productId: string) {
  return !!(await prisma.orderItem.findFirst({ where: { productId, order: { userId, status: { notIn: ['PendingPayment', 'Cancelled'] } } } }));
}

catalogRouter.get('/catalog/products/:id/review-eligibility', ah(async (req, res) => {
  if (!req.user) return res.json({ signedIn: false, eligible: false, verified: false, existing: null });
  const [verified, existing] = await Promise.all([hasPurchased(req.user.id, req.params.id), prisma.review.findUnique({ where: { productId_userId: { productId: req.params.id, userId: req.user.id } } })]);
  res.json({ signedIn: true, eligible: true, verified, existing: existing ? mapReview(existing) : null });
}));

catalogRouter.post('/catalog/products/:id/reviews', requireUser, ah(async (req, res) => {
  const b = parse(reviewSchema, req.body);
  const user = req.user!;
  const product = await prisma.product.findUnique({ where: { id: req.params.id } });
  if (!product) throw new HttpError(404, 'Product not found');
  const verified = await hasPurchased(user.id, product.id);
  const [first, last] = user.name.split(' ');
  const author = `${first}${last ? ` ${last[0]}.` : ''}`;
  // New and edited reviews always go back to moderation.
  const r = await prisma.review.upsert({
    where: { productId_userId: { productId: product.id, userId: user.id } },
    create: { productId: product.id, userId: user.id, author, ...b, verified, status: 'pending' },
    update: { ...b, author, verified, status: 'pending', featured: false },
  });
  await recomputeRating(product.id);
  res.status(201).json(mapReview(r));
}));
