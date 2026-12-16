import type { CartLine, Coupon, DeliveryOption, Product, Quote, QuoteLine } from './types';

export const FREE_SHIPPING_THRESHOLD = 999;
export const STANDARD_SHIPPING = 99;
export const EXPRESS_SURCHARGE = 149;
export const MAX_QTY_PER_LINE = 10;

export function lineKey(productId: string, variantId?: string | null) {
  return variantId ? `${productId}:${variantId}` : productId;
}

export function unitPriceFor(product: Product, variantId?: string | null) {
  const opt = product.variant?.options.find((o) => o.id === variantId);
  return {
    price: product.price + (opt?.priceDelta ?? 0),
    mrp: product.mrp + (opt?.priceDelta ?? 0),
    label: opt ? opt.label : null,
    stock: opt ? Math.min(opt.stock, product.stock) : product.stock,
  };
}

export function discountPercent(price: number, mrp: number) {
  if (!mrp || mrp <= price) return 0;
  return Math.round(((mrp - price) / mrp) * 100);
}

export type CouponCheck = { ok: true; discount: number; message: string } | { ok: false; message: string };

export function evaluateCoupon(coupon: Coupon | undefined | null, subtotal: number, now = new Date()): CouponCheck {
  if (!coupon || !coupon.active) return { ok: false, message: 'This code is not valid.' };
  if (coupon.expiresAt && new Date(coupon.expiresAt) < now) return { ok: false, message: 'This code has expired.' };
  if (coupon.usageLimit != null && coupon.used >= coupon.usageLimit)
    return { ok: false, message: 'This code has reached its usage limit.' };
  if (subtotal < coupon.minPurchase)
    return { ok: false, message: `Add ₹${(coupon.minPurchase - subtotal).toLocaleString('en-IN')} more to use ${coupon.code}.` };
  let discount = coupon.type === 'percent' ? Math.round((subtotal * coupon.value) / 100) : coupon.value;
  if (coupon.maxDiscount != null) discount = Math.min(discount, coupon.maxDiscount);
  discount = Math.min(discount, subtotal);
  return { ok: true, discount, message: `${coupon.code} applied: you save ₹${discount.toLocaleString('en-IN')}.` };
}

/**
 * Single source of truth for cart maths. The server recomputes every quote
 * with this function; the client only ever displays its result.
 */
export function computeQuote(
  lines: CartLine[],
  products: Map<string, Product>,
  opts: { coupon?: Coupon | null; couponCode?: string; delivery?: DeliveryOption; now?: Date } = {},
): Quote {
  const delivery = opts.delivery ?? 'standard';
  const qLines: QuoteLine[] = [];
  let subtotal = 0;
  let mrpTotal = 0;
  let taxGross = 0;

  for (const l of lines) {
    const p = products.get(l.productId);
    if (!p || !p.active) continue;
    const u = unitPriceFor(p, l.variantId);
    const qty = Math.max(1, Math.min(l.qty, MAX_QTY_PER_LINE));
    const line: QuoteLine = {
      key: lineKey(p.id, l.variantId),
      productId: p.id,
      variantId: l.variantId ?? null,
      name: p.name,
      slug: p.slug,
      variantLabel: u.label,
      image: p.images[0] ?? null,
      unitPrice: u.price,
      unitMrp: u.mrp,
      qty,
      lineTotal: u.price * qty,
      available: u.stock,
    };
    if (u.stock <= 0) line.error = 'Out of stock';
    else if (qty > u.stock) line.error = `Only ${u.stock} left`;
    subtotal += line.lineTotal;
    mrpTotal += u.mrp * qty;
    taxGross += line.lineTotal * (p.taxRate / (100 + p.taxRate));
    qLines.push(line);
  }

  let discount = 0;
  let coupon: Quote['coupon'] = null;
  if (opts.couponCode) {
    const check = evaluateCoupon(opts.coupon, subtotal, opts.now);
    coupon = { code: opts.couponCode.toUpperCase(), applied: check.ok, message: check.message };
    if (check.ok) discount = check.discount;
  }

  const afterDiscount = subtotal - discount;
  const baseShipping = subtotal === 0 || afterDiscount >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING;
  const shipping = subtotal === 0 ? 0 : baseShipping + (delivery === 'express' ? EXPRESS_SURCHARGE : 0);
  const taxIncluded = subtotal ? Math.round(taxGross * (afterDiscount / subtotal)) : 0;

  return {
    lines: qLines,
    itemCount: qLines.reduce((n, l) => n + l.qty, 0),
    subtotal,
    mrpTotal,
    discount,
    coupon,
    shipping,
    taxIncluded,
    total: afterDiscount + shipping,
    freeShippingRemaining: Math.max(0, FREE_SHIPPING_THRESHOLD - afterDiscount),
    delivery,
  };
}
