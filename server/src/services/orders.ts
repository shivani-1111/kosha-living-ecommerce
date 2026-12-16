/**
 * Order lifecycle. All stock and coupon changes happen inside a transaction
 * with conditional updates (stock >= qty) so concurrent checkouts can never
 * oversell or exceed a coupon's usage limit.
 */
import type { Prisma } from '@prisma/client';
import { prisma } from '../db';
import { HttpError } from '../lib/http';
import { mapOrder, mapProduct, productInclude, toDbStatus } from '../lib/mappers';
import { computeQuote } from '../../../shared/pricing';
import type { CartLine, CheckoutInput, Coupon, DeliveryOption, Order, OrderStatus, PaymentIntent, Product } from '../../../shared/types';
import { env } from '../env';
import { activeGateway, createGatewayOrder, fetchPayment, razorpayKeyId, refundPayment, verifyCheckoutSignature } from './payments';
import { mails } from './mailer';

type Tx = Prisma.TransactionClient;
const orderInclude = { items: true, events: true, scans: true } as const;

export async function productMap(ids: string[]) {
  const rows = await prisma.product.findMany({ where: { id: { in: ids } }, include: productInclude });
  return new Map<string, Product>(rows.map((r) => [r.id, mapProduct(r)]));
}

export async function findCoupon(code?: string | null): Promise<Coupon | null> {
  if (!code) return null;
  const c = await prisma.coupon.findUnique({ where: { code: code.trim().toUpperCase() } });
  return c ? { ...c, expiresAt: c.expiresAt?.toISOString() ?? null } : null;
}

export async function quote(lines: CartLine[], couponCode?: string, delivery?: DeliveryOption) {
  const [products, coupon] = await Promise.all([productMap(lines.map((l) => l.productId)), findCoupon(couponCode)]);
  return computeQuote(lines, products, { coupon, couponCode: couponCode?.trim() || undefined, delivery });
}

async function nextOrderNumber(tx: Tx) {
  const c = await tx.counter.upsert({ where: { key: 'order' }, create: { key: 'order', value: 10240 }, update: { value: { increment: 1 } } });
  return `KL-${c.value}`;
}

async function loadOrder(id: string) {
  const o = await prisma.order.findUniqueOrThrow({ where: { id }, include: orderInclude });
  return mapOrder(o);
}

export async function createOrder(userId: string, input: CheckoutInput): Promise<{ order: Order; payment: PaymentIntent }> {
  const q = await quote(input.lines, input.couponCode, input.delivery);
  if (!q.lines.length) throw new HttpError(400, 'Your bag is empty.');
  const bad = q.lines.find((l) => l.error);
  if (bad) throw new HttpError(409, `${bad.name}: ${bad.error}. Update your bag and try again.`);
  if (input.couponCode && !q.coupon?.applied) throw new HttpError(400, q.coupon?.message ?? 'Coupon could not be applied.');
  if (input.paymentMethod === 'cod' && q.total > env.COD_MAX_TOTAL) throw new HttpError(400, `Cash on Delivery is available for orders up to ₹${env.COD_MAX_TOTAL.toLocaleString('en-IN')}.`);
  const gateway = input.paymentMethod === 'cod' ? null : activeGateway();

  const skus = new Map((await prisma.product.findMany({ where: { id: { in: q.lines.map((l) => l.productId) } }, select: { id: true, sku: true } })).map((p) => [p.id, p.sku]));

  const orderId = await prisma.$transaction(async (tx) => {
    const number = await nextOrderNumber(tx);
    const order = await tx.order.create({
      data: {
        number, userId, customerName: input.address.name, email: input.email, phone: input.phone,
        subtotal: q.subtotal, discount: q.discount, couponCode: q.coupon?.applied ? q.coupon.code : null, shipping: q.shipping,
        taxIncluded: q.taxIncluded, total: q.total, address: input.address as unknown as Prisma.InputJsonValue, delivery: input.delivery,
        paymentMethod: input.paymentMethod, paymentTestMode: gateway === 'test',
        items: {
          create: q.lines.map((l) => ({
            productId: l.productId, variantId: l.variantId, name: l.name, sku: skus.get(l.productId) ?? '', variantLabel: l.variantLabel,
            image: (l.image ?? undefined) as Prisma.InputJsonValue | undefined, unitPrice: l.unitPrice, qty: l.qty, lineTotal: l.lineTotal,
          })),
        },
        events: { create: { status: 'PendingPayment' } },
      },
    });
    if (input.saveAddress) {
      const exists = await tx.address.findFirst({ where: { userId, line1: input.address.line1, pincode: input.address.pincode } });
      if (!exists) {
        await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
        await tx.address.create({ data: { ...input.address, userId, isDefault: true } });
      }
    }
    if (input.paymentMethod === 'cod') await placeOrder(tx, order.id, 'cod_pending', null);
    return order.id;
  });

  const order = await loadOrder(orderId);
  if (input.paymentMethod === 'cod') {
    void mails.orderConfirmed(order).catch(console.error);
    return { order, payment: { provider: 'cod' } };
  }
  return { order, payment: await paymentIntentFor(order, gateway!) };
}

async function paymentIntentFor(order: Order, gateway: 'razorpay' | 'test'): Promise<PaymentIntent> {
  if (gateway === 'test') return { provider: 'test', amount: order.total };
  const g = await createGatewayOrder(order.total, order.number, { order_id: order.id });
  await prisma.order.update({ where: { id: order.id }, data: { gatewayOrderId: g.id } });
  return { provider: 'razorpay', keyId: razorpayKeyId(), razorpayOrderId: g.id, amount: order.total, currency: 'INR' };
}

/** Reserve stock, consume the coupon, clear purchased lines from the cart, mark placed. */
async function placeOrder(tx: Tx, orderId: string, paymentStatus: 'paid' | 'cod_pending', paymentRef: string | null) {
  const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } });
  if (order.stockReserved) return;
  for (const it of order.items) {
    const ok = await tx.product.updateMany({ where: { id: it.productId, stock: { gte: it.qty } }, data: { stock: { decrement: it.qty }, sold: { increment: it.qty } } });
    if (ok.count === 0) throw new HttpError(409, `${it.name} just sold out. You have not been charged.`);
    if (it.variantId) {
      const v = await tx.productVariant.updateMany({ where: { id: it.variantId, stock: { gte: it.qty } }, data: { stock: { decrement: it.qty } } });
      if (v.count === 0) throw new HttpError(409, `${it.name} (${it.variantLabel}) just sold out. You have not been charged.`);
    }
  }
  if (order.couponCode) {
    const c = await tx.coupon.findUnique({ where: { code: order.couponCode } });
    if (c) {
      const where: Prisma.CouponWhereInput = { id: c.id, active: true, ...(c.usageLimit != null ? { used: { lt: c.usageLimit } } : {}) };
      const ok = await tx.coupon.updateMany({ where, data: { used: { increment: 1 } } });
      if (ok.count === 0) throw new HttpError(409, `Coupon ${order.couponCode} is no longer available.`);
    }
  }
  await tx.order.update({
    where: { id: orderId },
    data: { stockReserved: true, paymentStatus, paymentRef, status: 'OrderPlaced', events: { create: { status: 'OrderPlaced' } } },
  });
  await tx.cartItem.deleteMany({ where: { userId: order.userId, productId: { in: order.items.map((i) => i.productId) } } });
}

async function restock(tx: Tx, orderId: string) {
  const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } });
  if (!order.stockReserved) return;
  for (const it of order.items) {
    await tx.product.updateMany({ where: { id: it.productId }, data: { stock: { increment: it.qty }, sold: { decrement: it.qty } } });
    if (it.variantId) await tx.productVariant.updateMany({ where: { id: it.variantId }, data: { stock: { increment: it.qty } } });
  }
  await tx.order.update({ where: { id: orderId }, data: { stockReserved: false } });
}

/** Called from the browser after checkout, and idempotent with the webhook. */
export async function confirmPayment(userId: string, orderId: string, p: { razorpay_payment_id?: string; razorpay_order_id?: string; razorpay_signature?: string; testOutcome?: 'success' | 'failure' }) {
  const row = await prisma.order.findFirst({ where: { id: orderId, userId } });
  if (!row) throw new HttpError(404, 'Order not found');
  if (row.status !== 'PendingPayment') return loadOrder(orderId);

  if (row.paymentTestMode) {
    if (!env.PAYMENT_TEST_MODE) throw new HttpError(400, 'Test payments are disabled.');
    if (p.testOutcome === 'success') {
      await prisma.$transaction((tx) => placeOrder(tx, orderId, 'paid', `pay_test_${Date.now().toString(36)}`));
    } else {
      await prisma.order.update({ where: { id: orderId }, data: { paymentStatus: 'failed', events: { create: { status: 'PendingPayment', note: 'Payment failed (test mode)' } } } });
    }
  } else {
    if (!p.razorpay_payment_id || !p.razorpay_order_id || !p.razorpay_signature) throw new HttpError(400, 'Missing payment confirmation.');
    if (p.razorpay_order_id !== row.gatewayOrderId || !verifyCheckoutSignature(row.gatewayOrderId, p.razorpay_payment_id, p.razorpay_signature)) {
      throw new HttpError(400, 'We could not verify this payment. If money was debited it will be refunded automatically.');
    }
    await markPaidFromGateway(row.gatewayOrderId, p.razorpay_payment_id);
  }
  const order = await loadOrder(orderId);
  if (order.paymentStatus === 'paid') void mails.orderConfirmed(order).catch(console.error);
  return order;
}

/** Shared by checkout confirmation and the payment.captured webhook. */
export async function markPaidFromGateway(gatewayOrderId: string, paymentId: string) {
  const row = await prisma.order.findUnique({ where: { gatewayOrderId } });
  if (!row || row.status !== 'PendingPayment') return;
  const pay = await fetchPayment(paymentId);
  if (pay.orderId !== gatewayOrderId || Math.round(pay.amount) !== row.total || !['captured', 'authorized'].includes(pay.status)) {
    throw new HttpError(400, 'Payment details did not match the order.');
  }
  try {
    await prisma.$transaction((tx) => placeOrder(tx, row.id, 'paid', paymentId));
  } catch (e) {
    // Paid but sold out in the meantime: refund automatically and cancel.
    await refundPayment(paymentId, row.total).catch(console.error);
    await prisma.order.update({ where: { id: row.id }, data: { status: 'Cancelled', paymentStatus: 'refunded', paymentRef: paymentId, events: { create: { status: 'Cancelled', note: 'Sold out during payment; refunded automatically' } } } });
    throw e;
  }
}

export async function retryPayment(userId: string, orderId: string) {
  const row = await prisma.order.findFirst({ where: { id: orderId, userId } });
  if (!row || row.status !== 'PendingPayment' || row.paymentMethod === 'cod') throw new HttpError(400, 'This order cannot be paid again.');
  await prisma.order.update({ where: { id: orderId }, data: { paymentStatus: 'pending' } });
  const order = await loadOrder(orderId);
  return { order, payment: await paymentIntentFor(order, row.paymentTestMode ? 'test' : 'razorpay') };
}

const CANCELLABLE = ['PendingPayment', 'OrderPlaced', 'Confirmed', 'Processing'];

export async function cancelByCustomer(userId: string, number: string) {
  const row = await prisma.order.findFirst({ where: { number, userId } });
  if (!row) throw new HttpError(404, 'Order not found');
  if (!CANCELLABLE.includes(row.status)) throw new HttpError(400, 'This order has already shipped and can no longer be cancelled. You can request a return after delivery.');
  await prisma.$transaction(async (tx) => {
    await restock(tx, row.id);
    await tx.order.update({ where: { id: row.id }, data: { status: 'Cancelled', events: { create: { status: 'Cancelled', note: 'Cancelled by customer' } } } });
  });
  if (row.paymentStatus === 'paid') await issueRefund(row.id, 'Refund for customer cancellation');
  return loadOrder(row.id);
}

export async function setStatus(number: string, status: OrderStatus, note?: string, location?: string) {
  const row = await prisma.order.findUnique({ where: { number } });
  if (!row) throw new HttpError(404, 'Order not found');
  const next = toDbStatus(status);
  if (row.status === next) return loadOrder(row.id);
  if (row.status === 'PendingPayment' && next !== 'Cancelled') throw new HttpError(400, 'This order has not been paid yet. It can only be cancelled.');
  await prisma.$transaction(async (tx) => {
    if (next === 'Cancelled' || next === 'Returned') await restock(tx, row.id);
    await tx.order.update({
      where: { id: row.id },
      data: {
        status: next,
        ...(next === 'Delivered' && row.paymentStatus === 'cod_pending' ? { paymentStatus: 'paid' as const } : {}),
        events: { create: { status: next, note: note || null, location: location || null } },
      },
    });
  });
  if (next === 'Cancelled' && row.paymentStatus === 'paid') await issueRefund(row.id, 'Refund for store cancellation');
  const order = await loadOrder(row.id);
  void mails.orderStatus(order).catch(console.error);
  return order;
}

export async function issueRefund(orderId: string, note = 'Refund issued') {
  const row = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });
  if (row.paymentStatus !== 'paid') throw new HttpError(400, 'Only paid orders can be refunded.');
  if (!row.paymentTestMode && row.paymentRef) await refundPayment(row.paymentRef, row.total);
  await prisma.$transaction(async (tx) => {
    if (!['Cancelled', 'Returned'].includes(row.status)) await restock(tx, row.id);
    await tx.order.update({
      where: { id: row.id },
      data: {
        paymentStatus: 'refunded',
        status: ['Cancelled'].includes(row.status) ? row.status : 'Refunded',
        events: { create: { status: row.status === 'Cancelled' ? 'Cancelled' : 'Refunded', note: row.paymentTestMode ? `${note} (test mode, no money moved)` : note } },
      },
    });
  });
  return loadOrder(row.id);
}

export { loadOrder };
