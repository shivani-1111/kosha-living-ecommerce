/** Converts Prisma rows into the shared API types the web app consumes. */
import type { Prisma, OrderStatus as DbStatus } from '@prisma/client';
import type { Category, Order, OrderStatus, Product, ProductImage, ProductSourcing, Review, Spec, User } from '../../../shared/types';

export const productInclude = {
  images: { orderBy: { position: 'asc' } },
  variants: { orderBy: { position: 'asc' } },
  marketplaceLinks: true,
} satisfies Prisma.ProductInclude;

export type ProductRow = Prisma.ProductGetPayload<{ include: typeof productInclude }>;
export type OrderRow = Prisma.OrderGetPayload<{ include: { items: true; events: true; scans: true } }>;

const STATUS_TO_API: Record<DbStatus, OrderStatus> = {
  PendingPayment: 'Pending Payment',
  OrderPlaced: 'Order Placed',
  Confirmed: 'Confirmed',
  Processing: 'Processing',
  Shipped: 'Shipped',
  OutForDelivery: 'Out for Delivery',
  Delivered: 'Delivered',
  Cancelled: 'Cancelled',
  Returned: 'Returned',
  Refunded: 'Refunded',
};
const STATUS_TO_DB = Object.fromEntries(Object.entries(STATUS_TO_API).map(([k, v]) => [v, k])) as Record<OrderStatus, DbStatus>;
export const toApiStatus = (s: DbStatus) => STATUS_TO_API[s];
export const toDbStatus = (s: OrderStatus) => STATUS_TO_DB[s];

export function mapImage(i: { id: string; url: string; alt: string }): ProductImage {
  return { id: i.id, url: i.url, alt: i.alt };
}

/** Public shape: never includes admin-only sourcing research. */
export function mapProduct(p: ProductRow): Product {
  return toProduct(p, false);
}

/** Admin shape: includes sourcing research. Only use behind requireAdmin. */
export function mapAdminProduct(p: ProductRow): Product {
  return toProduct(p, true);
}

function toProduct(p: ProductRow, admin: boolean): Product {
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    sku: p.sku,
    categoryId: p.categoryId,
    brand: p.brand,
    shortDescription: p.shortDescription,
    description: p.description,
    price: p.price,
    mrp: p.mrp,
    taxRate: p.taxRate,
    stock: p.stock,
    lowStockThreshold: p.lowStockThreshold,
    images: p.images.map(mapImage),
    specs: p.specs as unknown as Spec[],
    features: p.features,
    benefits: p.benefits,
    materials: p.materials,
    usage: p.usage,
    care: p.care ?? undefined,
    variant: p.variantName && p.variants.length ? { name: p.variantName, options: p.variants.map((v) => ({ id: v.id, label: v.label, priceDelta: v.priceDelta, stock: v.stock })) } : null,
    marketplaceLinks: p.marketplaceLinks.map((m) => ({ id: m.id, marketplace: m.marketplace, label: m.label, url: m.url })),
    featured: p.featured,
    bestSeller: p.bestSeller,
    isNew: p.isNew,
    active: p.active,
    demandTag: p.demandTag === 'popular' || p.demandTag === 'trending' ? p.demandTag : null,
    demandNote: p.demandNote,
    photoSource: p.photoSource === 'stock' || p.photoSource === 'supplier' ? p.photoSource : 'own',
    ...(admin ? { sourcing: (p.sourcing as unknown as ProductSourcing | null) ?? null } : {}),
    rating: p.rating,
    reviewCount: p.reviewCount,
    sold: p.sold,
    createdAt: p.createdAt.toISOString(),
  };
}

export function mapCategory(c: { id: string; slug: string; name: string; description: string; imageUrl: string; sort: number }, productCount?: number): Category {
  return { id: c.id, slug: c.slug, name: c.name, description: c.description, imageUrl: c.imageUrl, sort: c.sort, productCount };
}

export function mapUser(u: Prisma.UserGetPayload<{ include: { addresses: true } }>): User {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone ?? undefined,
    role: u.role,
    active: u.active,
    emailVerified: u.emailVerified,
    createdAt: u.createdAt.toISOString(),
    addresses: u.addresses
      .sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || a.createdAt.getTime() - b.createdAt.getTime())
      .map((a) => ({ id: a.id, label: a.label, name: a.name, phone: a.phone, line1: a.line1, line2: a.line2 ?? undefined, city: a.city, state: a.state, pincode: a.pincode, isDefault: a.isDefault })),
  };
}

export function mapOrder(o: OrderRow): Order {
  return {
    id: o.id,
    number: o.number,
    userId: o.userId,
    customerName: o.customerName,
    email: o.email,
    phone: o.phone,
    items: o.items.map((i) => ({
      productId: i.productId, variantId: i.variantId, name: i.name, sku: i.sku, variantLabel: i.variantLabel,
      image: (i.image as unknown as ProductImage) ?? null, unitPrice: i.unitPrice, qty: i.qty, lineTotal: i.lineTotal,
    })),
    subtotal: o.subtotal,
    discount: o.discount,
    couponCode: o.couponCode,
    shipping: o.shipping,
    taxIncluded: o.taxIncluded,
    total: o.total,
    address: o.address as unknown as Order['address'],
    delivery: o.delivery,
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
    paymentRef: o.paymentRef,
    paymentTestMode: o.paymentTestMode,
    status: toApiStatus(o.status),
    timeline: [...o.events].sort((a, b) => a.at.getTime() - b.at.getTime()).map((e) => ({ status: toApiStatus(e.status), at: e.at.toISOString(), note: e.note ?? undefined, location: e.location ?? undefined })),
    trackingScans: [...o.scans].sort((a, b) => a.at.getTime() - b.at.getTime()).map((s) => ({ at: s.at.toISOString(), location: s.location, note: s.note ?? undefined })),
    expectedDeliveryAt: o.expectedDeliveryAt?.toISOString() ?? null,
    trackingNumber: o.trackingNumber,
    carrier: o.carrier,
    createdAt: o.createdAt.toISOString(),
  };
}

export function mapReview(r: Prisma.ReviewGetPayload<{ include: { product: { select: { name: true } } } }> | Prisma.ReviewGetPayload<object>): Review {
  return {
    id: r.id,
    productId: r.productId,
    productName: 'product' in r ? (r as { product: { name: string } }).product.name : undefined,
    userId: r.userId,
    author: r.author,
    rating: r.rating,
    title: r.title,
    body: r.body,
    images: r.images,
    verified: r.verified,
    status: r.status,
    featured: r.featured,
    createdAt: r.createdAt.toISOString(),
  };
}
