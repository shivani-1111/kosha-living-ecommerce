/**
 * Payment gateway layer.
 *
 * Razorpay is used whenever RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are set.
 * Every successful payment is confirmed server-side by verifying the HMAC
 * signature Razorpay returns, and again by the webhook, so an order can never
 * be marked paid from the browser alone.
 *
 * Without keys, PAYMENT_TEST_MODE=true enables a simulated gateway for local
 * development: the shopper explicitly picks success or failure, orders are
 * flagged paymentTestMode, and the UI says no money moved. It refuses to run
 * in production (see env.ts).
 */
import crypto from 'node:crypto';
import Razorpay from 'razorpay';
import { env, razorpayEnabled } from '../env';
import { HttpError } from '../lib/http';

const rzp = razorpayEnabled ? new Razorpay({ key_id: env.RAZORPAY_KEY_ID!, key_secret: env.RAZORPAY_KEY_SECRET! }) : null;

export type GatewayKind = 'razorpay' | 'test';

export function activeGateway(): GatewayKind {
  if (rzp) return 'razorpay';
  if (env.PAYMENT_TEST_MODE) return 'test';
  throw new HttpError(503, 'Online payments are not set up yet. Please choose Cash on Delivery.');
}

export async function createGatewayOrder(amountInr: number, receipt: string, notes: Record<string, string>) {
  if (!rzp) throw new Error('Razorpay is not configured');
  const o = await rzp.orders.create({ amount: amountInr * 100, currency: 'INR', receipt, notes });
  return { id: o.id as string };
}

function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}

/** Verifies the checkout handler signature: HMAC_SHA256(order_id|payment_id, key_secret). */
export function verifyCheckoutSignature(gatewayOrderId: string, paymentId: string, signature: string) {
  const expected = crypto.createHmac('sha256', env.RAZORPAY_KEY_SECRET!).update(`${gatewayOrderId}|${paymentId}`).digest('hex');
  return safeEqual(expected, signature);
}

/** Verifies a webhook body against X-Razorpay-Signature. */
export function verifyWebhookSignature(rawBody: Buffer, signature: string) {
  if (!env.RAZORPAY_WEBHOOK_SECRET) return false;
  const expected = crypto.createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET).update(rawBody).digest('hex');
  return safeEqual(expected, signature);
}

/** Fetches the payment from Razorpay to confirm amount and capture state. */
export async function fetchPayment(paymentId: string) {
  if (!rzp) throw new Error('Razorpay is not configured');
  const p = await rzp.payments.fetch(paymentId);
  return { id: p.id as string, orderId: p.order_id as string, amount: Number(p.amount) / 100, status: p.status as string };
}

export async function refundPayment(paymentId: string, amountInr: number) {
  if (!rzp) throw new Error('Razorpay is not configured');
  const r = await rzp.payments.refund(paymentId, { amount: amountInr * 100, speed: 'normal' });
  return { id: r.id as string };
}

export const razorpayKeyId = () => env.RAZORPAY_KEY_ID!;
