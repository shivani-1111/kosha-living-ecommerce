/**
 * Seeds a development database with the Kosha Living catalogue, an admin,
 * ten sample customers and ~75 days of SAMPLE orders (development only).
 * No reviews or ratings are seeded: those only come from real customers.
 *
 *   npm run db:seed        (wipes and reseeds; refuses to run in production)
 */
import { PrismaClient } from '@prisma/client';
import type { OrderStatus as DbStatus, PaymentMethod, PaymentStatus, Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { DEMO_ADMIN, DEMO_CUSTOMER_PASSWORD, seedBanners, seedCategories, seedCoupons, seedCustomers, seedProducts } from '../../shared/seed';
import { computeQuote } from '../../shared/pricing';
import { FULFILMENT_FLOW } from '../../shared/types';
import type { OrderStatus, Product } from '../../shared/types';
import { toDbStatus } from '../src/lib/mappers';

const prisma = new PrismaClient();
const toDb = (s: OrderStatus): DbStatus => toDbStatus(s);

function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('Refusing to seed a production database.');
  const r = rng(42);
  console.log('Clearing tables…');
  await prisma.$transaction([
    prisma.orderEvent.deleteMany(), prisma.orderItem.deleteMany(), prisma.order.deleteMany(), prisma.review.deleteMany(),
    prisma.cartItem.deleteMany(), prisma.wishlistItem.deleteMany(), prisma.productImage.deleteMany(), prisma.productVariant.deleteMany(),
    prisma.marketplaceLink.deleteMany(), prisma.product.deleteMany(), prisma.category.deleteMany(), prisma.address.deleteMany(),
    prisma.passwordResetToken.deleteMany(), prisma.emailVerificationToken.deleteMany(), prisma.user.deleteMany(), prisma.coupon.deleteMany(),
    prisma.banner.deleteMany(), prisma.contactMessage.deleteMany(), prisma.subscriber.deleteMany(), prisma.counter.deleteMany(),
  ]);

  console.log('Users…');
  const admin = await prisma.user.create({ data: { name: DEMO_ADMIN.name, email: DEMO_ADMIN.email, passwordHash: await bcrypt.hash(DEMO_ADMIN.password, 12), role: 'admin', emailVerified: true } });
  const customerHash = await bcrypt.hash(DEMO_CUSTOMER_PASSWORD, 12);
  const customers = [];
  for (const [i, c] of seedCustomers.entries()) {
    customers.push(
      await prisma.user.create({
        data: {
          name: c.name, email: c.email, phone: c.phone, passwordHash: customerHash, emailVerified: true, active: i !== 7,
          createdAt: new Date(Date.now() - (20 + Math.floor(r() * 200)) * 864e5),
          addresses: { create: { label: 'Home', name: c.name, phone: c.phone, line1: `${12 + i * 7}, ${['Lotus Residency', 'Green Park', 'Lake View Apartments', 'Palm Grove'][i % 4]}`, line2: ['Near City Mall', '2nd Cross', 'Sector 4', null][i % 4], city: c.city, state: c.state, pincode: c.pincode, isDefault: true } },
        },
        include: { addresses: true },
      }),
    );
  }

  console.log('Catalogue…');
  const catIds = new Map<string, string>();
  for (const c of seedCategories) {
    const row = await prisma.category.create({ data: { slug: c.slug, name: c.name, description: c.description, imageUrl: c.imageUrl, sort: c.sort } });
    catIds.set(c.id, row.id);
  }
  const products: Product[] = [];
  for (const p of seedProducts()) {
    const row = await prisma.product.create({
      data: {
        slug: p.slug, name: p.name, sku: p.sku, categoryId: catIds.get(p.categoryId)!, brand: p.brand, shortDescription: p.shortDescription, description: p.description,
        price: p.price, mrp: p.mrp, taxRate: p.taxRate, stock: p.stock, lowStockThreshold: p.lowStockThreshold, specs: p.specs as unknown as Prisma.InputJsonValue,
        features: p.features, benefits: p.benefits, materials: p.materials, usage: p.usage, care: p.care, variantName: p.variant?.name ?? null,
        featured: p.featured, bestSeller: p.bestSeller, isNew: p.isNew, active: true, sold: 0, createdAt: new Date(p.createdAt),
        demandTag: p.demandTag, demandNote: p.demandNote, photoSource: p.photoSource, sourcing: (p.sourcing ?? undefined) as Prisma.InputJsonValue | undefined,
        images: { create: p.images.map((im, position) => ({ url: im.url, alt: im.alt ?? p.name, position })) },
        variants: { create: (p.variant?.options ?? []).map((o, position) => ({ label: o.label, priceDelta: o.priceDelta, stock: o.stock, position })) },
        marketplaceLinks: { create: p.marketplaceLinks.map((m) => ({ marketplace: m.marketplace, label: m.label, url: m.url })) },
      },
      include: { variants: true, images: true },
    });
    products.push({ ...p, id: row.id, categoryId: row.categoryId, variant: p.variant && { name: p.variant.name, options: row.variants.map((v) => ({ id: v.id, label: v.label, priceDelta: v.priceDelta, stock: 999 })) }, stock: 999, images: p.images });
  }

  await prisma.coupon.createMany({ data: seedCoupons.map(({ id: _id, ...c }) => ({ ...c, expiresAt: c.expiresAt ? new Date(c.expiresAt) : null })) });
  await prisma.banner.createMany({ data: seedBanners.map(({ id: _id, ...b }) => b) });

  console.log('Orders…');
  const map = new Map(products.map((p) => [p.id, p]));
  const welcome = { ...seedCoupons[0] };
  const methods: PaymentMethod[] = ['upi', 'upi', 'card', 'card', 'netbanking', 'wallet', 'cod'];
  let seq = 10240;
  for (let d = 74; d >= 0; d--) {
    const count = Math.floor(r() * 2.2 + (d < 30 ? 0.45 : 0));
    for (let k = 0; k < count; k++) {
      const u = customers[Math.floor(r() * customers.length)];
      const created = new Date(Date.now() - d * 864e5 - Math.floor(r() * 10) * 36e5);
      const lines: { productId: string; variantId: string | null; qty: number }[] = [];
      for (let j = 0; j < 1 + Math.floor(r() * 3); j++) {
        const p = products[Math.floor(r() * products.length)];
        if (!lines.some((l) => l.productId === p.id)) lines.push({ productId: p.id, variantId: p.variant?.options[0].id ?? null, qty: 1 + Math.floor(r() * 2) });
      }
      const useCoupon = r() < 0.25;
      const q = computeQuote(lines, map, { coupon: welcome, couponCode: useCoupon ? 'WELCOME10' : undefined });
      const method = methods[Math.floor(r() * methods.length)];
      let status: OrderStatus;
      if (d > 9) status = r() < 0.08 ? 'Cancelled' : r() < 0.05 ? 'Returned' : 'Delivered';
      else if (d > 5) status = (['Shipped', 'Out for Delivery', 'Delivered'] as const)[Math.floor(r() * 3)];
      else if (d > 2) status = (['Confirmed', 'Processing', 'Shipped'] as const)[Math.floor(r() * 3)];
      else status = (['Order Placed', 'Confirmed'] as const)[Math.floor(r() * 2)];
      const idx = FULFILMENT_FLOW.indexOf(status);
      const flow = idx >= 0 ? FULFILMENT_FLOW.slice(0, idx + 1) : (['Order Placed', status] as OrderStatus[]);
      let paymentStatus: PaymentStatus = method === 'cod' ? (status === 'Delivered' ? 'paid' : 'cod_pending') : 'paid';
      if (status === 'Returned' && method !== 'cod') paymentStatus = 'refunded';
      if (status === 'Cancelled') paymentStatus = method === 'cod' ? 'cod_pending' : 'refunded';
      const shipped = ['Shipped', 'Out for Delivery', 'Delivered', 'Returned'].includes(status);
      const a = u.addresses[0];
      await prisma.order.create({
        data: {
          number: `KL-${seq++}`, userId: u.id, customerName: u.name, email: u.email, phone: u.phone ?? '', subtotal: q.subtotal, discount: q.discount,
          couponCode: useCoupon ? 'WELCOME10' : null, shipping: q.shipping, taxIncluded: q.taxIncluded, total: q.total,
          address: { label: a.label, name: a.name, phone: a.phone, line1: a.line1, line2: a.line2, city: a.city, state: a.state, pincode: a.pincode },
          delivery: r() < 0.2 ? 'express' : 'standard', paymentMethod: method, paymentStatus, paymentRef: method === 'cod' ? null : `pay_seed${seq}`,
          paymentTestMode: true, status: toDb(status), stockReserved: !['Cancelled', 'Returned'].includes(status),
          trackingNumber: shipped ? `DL${48210000 + seq}` : null, carrier: shipped ? (r() < 0.5 ? 'Delhivery' : 'Blue Dart') : null, createdAt: created,
          items: { create: q.lines.map((l) => ({ productId: l.productId, variantId: l.variantId, name: l.name, sku: map.get(l.productId)!.sku, variantLabel: l.variantLabel, image: l.image as unknown as Prisma.InputJsonValue, unitPrice: l.unitPrice, qty: l.qty, lineTotal: l.lineTotal })) },
          events: { create: flow.map((s, i) => ({ status: toDb(s), at: new Date(created.getTime() + i * 26 * 36e5) })) },
        },
      });
    }
  }
  await prisma.counter.create({ data: { key: 'order', value: seq } });

  await prisma.subscriber.createMany({ data: customers.slice(0, 6).map((c) => ({ email: c.email })) });
  await prisma.contactMessage.create({ data: { name: 'Neha Kapoor', email: 'neha@example.com', subject: 'Bulk order for a café', body: 'Hi, we are opening a café in Bandra and would like 40 Khurja stoneware mugs. Do you offer trade pricing?' } });

  console.log(`Done. Admin: ${admin.email} / ${DEMO_ADMIN.password} · Customers: <name>@example.com / ${DEMO_CUSTOMER_PASSWORD}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
