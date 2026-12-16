/** Request validation. Every body that reaches a handler has passed one of these. */
import { z } from 'zod';
import { ORDER_STATUSES } from '../../../shared/types';

const trimmed = (min = 1, max = 200) => z.string().trim().min(min).max(max);
const phone = z.string().trim().transform((s) => s.replace(/\D/g, '').slice(-10)).refine((s) => /^[6-9]\d{9}$/.test(s), 'Enter a 10-digit Indian mobile number.');
const password = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .max(128)
  .refine((p) => [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(p)).length >= 2, 'Mix letters, numbers or symbols.');
const httpUrl = z.string().trim().url().refine((u) => /^https?:\/\//.test(u), 'Must start with http:// or https://');
/** Image fields also accept photos hosted by the store itself, e.g. /images/p/123.webp. */
const imageUrl = z.string().trim().refine((u) => /^https?:\/\/\S+$/.test(u) || /^\/(images|uploads)\/[\w./-]+$/.test(u), 'Use a full https:// URL or an uploaded image.');
const internalPath = z.string().trim().refine((s) => s.startsWith('/') && !s.startsWith('//'), 'Use a store path such as /shop');

export const signupSchema = z.object({
  name: trimmed(2, 80),
  email: z.string().trim().toLowerCase().email().max(160),
  phone: phone.optional().or(z.literal('').transform(() => undefined)),
  password,
});
export const loginSchema = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1).max(128), remember: z.boolean().default(false) });
export const forgotSchema = z.object({ email: z.string().trim().toLowerCase().email() });
export const resetSchema = z.object({ token: trimmed(4, 64), password });
export const profileSchema = z.object({ name: trimmed(2, 80), phone: phone.optional().or(z.literal('').transform(() => undefined)) });
export const changePasswordSchema = z.object({ current: z.string().min(1), next: password });

export const addressSchema = z.object({
  id: z.string().optional(),
  label: trimmed(1, 20).default('Home'),
  name: trimmed(2, 80),
  phone,
  line1: trimmed(5, 160),
  line2: z.string().trim().max(160).optional(),
  city: trimmed(2, 60),
  state: trimmed(2, 60),
  pincode: z.string().regex(/^[1-9]\d{5}$/, 'Enter a valid 6-digit pincode.'),
  isDefault: z.boolean().default(false),
});

export const cartLineSchema = z.object({ productId: z.string().min(1), variantId: z.string().nullish(), qty: z.number().int().min(1).max(10) });
export const cartSchema = z.object({ lines: z.array(cartLineSchema).max(50) });
export const quoteSchema = cartSchema.extend({ couponCode: z.string().trim().max(30).optional(), delivery: z.enum(['standard', 'express']).optional() });

export const checkoutSchema = z.object({
  lines: z.array(cartLineSchema).min(1).max(50),
  couponCode: z.string().trim().max(30).optional(),
  address: addressSchema.omit({ id: true, isDefault: true }),
  saveAddress: z.boolean().optional(),
  email: z.string().trim().toLowerCase().email(),
  phone,
  delivery: z.enum(['standard', 'express']),
  paymentMethod: z.enum(['upi', 'card', 'netbanking', 'wallet', 'cod']),
});

export const confirmPaymentSchema = z.object({
  razorpay_payment_id: z.string().optional(),
  razorpay_order_id: z.string().optional(),
  razorpay_signature: z.string().optional(),
  testOutcome: z.enum(['success', 'failure']).optional(),
});

export const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  title: trimmed(3, 80),
  body: trimmed(20, 1200),
  images: z.array(httpUrl).max(3).default([]),
});

export const contactSchema = z.object({ name: trimmed(2, 80), email: z.string().trim().email(), subject: trimmed(3, 120), body: trimmed(10, 4000) });
export const newsletterSchema = z.object({ email: z.string().trim().toLowerCase().email() });

export const productSchema = z
  .object({
    id: z.string().optional(),
    slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Lowercase letters, numbers and single hyphens.'),
    name: trimmed(3, 120),
    sku: trimmed(1, 40).transform((s) => s.toUpperCase()),
    categoryId: z.string().min(1),
    brand: trimmed(1, 60),
    shortDescription: trimmed(10, 140),
    description: z.string().max(6000).default(''),
    price: z.number().int().positive(),
    mrp: z.number().int().positive(),
    taxRate: z.union([z.literal(0), z.literal(5), z.literal(12), z.literal(18), z.literal(28)]),
    stock: z.number().int().min(0),
    lowStockThreshold: z.number().int().min(0).max(10000),
    images: z.array(z.object({ id: z.string(), url: imageUrl, alt: z.string().max(200).optional() })).min(1, 'Add at least one product photo.').max(12),
    specs: z.array(z.object({ label: trimmed(1, 60), value: trimmed(1, 200) })).max(30),
    features: z.array(z.string().trim().max(200)).max(20).transform((a) => a.filter(Boolean)),
    benefits: z.array(z.string().trim().max(200)).max(20).transform((a) => a.filter(Boolean)),
    materials: z.string().max(1000).default(''),
    usage: z.string().max(2000).default(''),
    care: z.string().max(1000).optional(),
    variant: z
      .object({
        name: trimmed(1, 30),
        options: z.array(z.object({ id: z.string(), label: trimmed(1, 40), priceDelta: z.number().int(), stock: z.number().int().min(0) })).min(1).max(20),
      })
      .nullable(),
    marketplaceLinks: z.array(z.object({ id: z.string(), marketplace: z.enum(['amazon', 'flipkart', 'meesho', 'other']), label: trimmed(1, 40), url: httpUrl })).max(10),
    featured: z.boolean(),
    bestSeller: z.boolean(),
    isNew: z.boolean(),
    active: z.boolean(),
    demandTag: z.enum(['popular', 'trending']).nullable().default(null),
    demandNote: z.string().trim().max(400).default(''),
    photoSource: z.enum(['own', 'supplier', 'stock']).default('own'),
    sourcing: z
      .object({
        supplierPriceMin: z.number().int().min(0),
        supplierPriceMax: z.number().int().min(0),
        priceUnit: z.string().trim().max(60),
        moq: z.string().trim().max(120),
        regions: z.string().trim().max(200),
        sources: z.array(z.object({ label: z.string().trim().max(120), url: httpUrl })).max(10),
        notes: z.string().trim().max(1000),
        researchedAt: z.string().max(40),
      })
      .refine((s) => s.supplierPriceMax >= s.supplierPriceMin, { path: ['supplierPriceMax'], message: 'Maximum must be at least the minimum.' })
      .nullable()
      .default(null),
  })
  .refine((p) => p.mrp >= p.price, { path: ['mrp'], message: 'MRP cannot be lower than the selling price.' })
  .refine((p) => !p.demandTag || p.demandNote.length >= 20, { path: ['demandNote'], message: 'Say what evidence supports this label.' });

export const categorySchema = z.object({
  id: z.string().optional(),
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  name: trimmed(2, 60),
  description: z.string().max(400).default(''),
  sort: z.number().int(),
  imageUrl: imageUrl,
});

export const couponSchema = z
  .object({
    id: z.string().optional(),
    code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{3,20}$/, '3 to 20 letters or numbers.'),
    description: z.string().max(200).default(''),
    type: z.enum(['percent', 'fixed']),
    value: z.number().int().positive(),
    minPurchase: z.number().int().min(0),
    maxDiscount: z.number().int().positive().nullable(),
    expiresAt: z.string().datetime().nullable(),
    usageLimit: z.number().int().positive().nullable(),
    active: z.boolean(),
  })
  .refine((c) => c.type !== 'percent' || c.value <= 90, { path: ['value'], message: 'Percentage discounts are capped at 90%.' });

export const bannerSchema = z.object({
  id: z.string().optional(),
  eyebrow: z.string().max(60).default(''),
  title: trimmed(3, 120),
  subtitle: z.string().max(400).default(''),
  ctaLabel: trimmed(1, 30),
  ctaHref: internalPath,
  secondaryLabel: z.string().max(30).default(''),
  secondaryHref: internalPath.or(z.literal('')),
  imageUrl: imageUrl.optional(),
  active: z.boolean(),
  sort: z.number().int(),
});

export const orderStatusSchema = z.object({ status: z.enum(ORDER_STATUSES), note: z.string().trim().max(200).optional(), location: z.string().trim().max(120).optional() });
export const shippingSchema = z.object({
  carrier: z.string().trim().max(40),
  trackingNumber: z.string().trim().max(60),
  /** ISO date-time; null clears it; omitted leaves it unchanged. */
  expectedDeliveryAt: z.string().datetime({ offset: true }).nullable().optional(),
});
export const trackingScanSchema = z.object({
  location: z.string().trim().min(2, 'Enter where the package is.').max(120),
  note: z.string().trim().max(200).optional(),
  at: z.string().datetime({ offset: true }).optional().refine((v) => !v || Date.parse(v) <= Date.now() + 5 * 60e3, 'The scan time cannot be in the future.'),
});
