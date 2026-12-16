/**
 * Payment collection. The server decides which provider to use and returns a
 * PaymentIntent; this module only drives the matching client-side flow.
 *
 *  - razorpay: loads Razorpay Checkout, then posts the signed result back to
 *    the server, which verifies the HMAC signature before marking the order paid.
 *  - test:     shown only when the server has no gateway keys and test mode is
 *    enabled. The shopper explicitly chooses an outcome; the UI says plainly
 *    that no money moves.
 *  - cod:      nothing to collect.
 */
import { useState } from 'react';
import { LuFlaskConical, LuShieldCheck } from 'react-icons/lu';
import type { Order, PaymentIntent } from '@shared/types';
import { api } from '../api';
import { inr, PAYMENT_LABELS } from '../lib/format';
import { Button, Modal } from '../components/ui';

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open: () => void; on: (e: string, cb: (r: unknown) => void) => void };
  }
}

function loadRazorpay(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Could not load the payment window. Check your connection and try again.'));
    document.body.appendChild(s);
  });
}

export type PaymentResult = { status: 'paid' | 'cod'; order: Order } | { status: 'failed' | 'dismissed'; order: Order; message: string };

export async function collectRazorpay(order: Order, intent: Extract<PaymentIntent, { provider: 'razorpay' }>): Promise<PaymentResult> {
  await loadRazorpay();
  return new Promise((resolve) => {
    const rzp = new window.Razorpay!({
      key: intent.keyId,
      amount: intent.amount * 100,
      currency: intent.currency,
      order_id: intent.razorpayOrderId,
      name: 'Kosha Living',
      description: `Order ${order.number}`,
      prefill: { name: order.customerName, email: order.email, contact: order.phone },
      notes: { order_number: order.number },
      theme: { color: '#1f4a40' },
      handler: async (resp: { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }) => {
        try {
          const paid = await api.confirmPayment(order.id, resp);
          resolve({ status: 'paid', order: paid });
        } catch (e) {
          resolve({ status: 'failed', order, message: (e as Error).message });
        }
      },
      modal: { ondismiss: () => resolve({ status: 'dismissed', order, message: 'Payment window closed. Your order is saved; you can pay from your orders page.' }) },
    });
    rzp.on('payment.failed', (r) => {
      const err = (r as { error?: { description?: string } }).error;
      resolve({ status: 'failed', order, message: err?.description ?? 'The payment was declined.' });
    });
    rzp.open();
  });
}

export function TestGateway({ order, amount, onResult }: { order: Order; amount: number; onResult: (r: PaymentResult) => void }) {
  const [busy, setBusy] = useState<'success' | 'failure' | null>(null);
  const run = async (outcome: 'success' | 'failure') => {
    setBusy(outcome);
    try {
      const o = await api.confirmPayment(order.id, { testOutcome: outcome });
      onResult(o.paymentStatus === 'paid' ? { status: 'paid', order: o } : { status: 'failed', order: o, message: 'The test payment was declined.' });
    } catch (e) {
      onResult({ status: 'failed', order, message: (e as Error).message });
    } finally {
      setBusy(null);
    }
  };
  return (
    <Modal open onClose={() => onResult({ status: 'dismissed', order, message: 'Payment not completed. Your order is saved as awaiting payment.' })} title="Complete payment">
      <div className="rounded-lg border border-warn/40 bg-warn-soft p-3.5 text-sm text-warn">
        <p className="flex items-center gap-2 font-bold">
          <LuFlaskConical /> Test mode: no real money moves
        </p>
        <p className="mt-1 text-ink-2">A live payment gateway is not configured for this store yet. Choose how this test payment should end to see each path.</p>
      </div>
      <dl className="mt-5 space-y-2 text-sm">
        <div className="flex justify-between"><dt className="text-muted">Order</dt><dd className="font-semibold">{order.number}</dd></div>
        <div className="flex justify-between"><dt className="text-muted">Method</dt><dd>{PAYMENT_LABELS[order.paymentMethod]}</dd></div>
        <div className="flex justify-between border-t border-line pt-2 text-base"><dt className="font-semibold">Amount</dt><dd className="tnum font-bold">{inr(amount)}</dd></div>
      </dl>
      <div className="mt-6 grid gap-2 sm:grid-cols-2">
        <Button onClick={() => run('success')} loading={busy === 'success'} disabled={!!busy}>
          <LuShieldCheck size={16} /> Simulate success
        </Button>
        <Button variant="outline" onClick={() => run('failure')} loading={busy === 'failure'} disabled={!!busy}>
          Simulate failure
        </Button>
      </div>
    </Modal>
  );
}
