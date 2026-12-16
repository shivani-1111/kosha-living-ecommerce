import { useState } from 'react';
import type { FormEvent } from 'react';
import { LuLock, LuShoppingBag, LuTag, LuTrash2, LuTruck, LuX } from 'react-icons/lu';
import type { Quote, QuoteLine } from '@shared/types';
import { FREE_SHIPPING_THRESHOLD } from '@shared/pricing';
import { inr } from '../../lib/format';
import { Link, useRouter } from '../../lib/router';
import { useCart } from '../../store/cart';
import { useToast } from '../../store/toast';
import { clearBuyNow } from '../../pages/checkout/buyNow';
import { Button, Drawer, QtyStepper } from '../ui';
import { ProductImageView } from '../product/Photo';

export function CartLineRow({ line, compact, onQty, onRemove }: { line: QuoteLine; compact?: boolean; onQty?: (q: number) => void; onRemove?: () => void }) {
  return (
    <div className="flex gap-4 py-4">
      <Link to={`/product/${line.slug}`} className={`block shrink-0 overflow-hidden rounded-lg ${compact ? 'h-20 w-16' : 'h-28 w-[88px] sm:h-32 sm:w-[104px]'}`}>
        <ProductImageView image={line.image} alt={line.name} />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link to={`/product/${line.slug}`} className="font-semibold leading-snug hover:underline">
              {line.name}
            </Link>
            {line.variantLabel && <p className="text-sm text-muted">{line.variantLabel}</p>}
          </div>
          <p className="tnum shrink-0 font-semibold">{inr(line.lineTotal)}</p>
        </div>
        <p className="tnum mt-0.5 text-sm text-muted">
          {inr(line.unitPrice)} each{line.unitMrp > line.unitPrice && <s className="ml-1.5">{inr(line.unitMrp)}</s>}
        </p>
        {line.error && <p className="mt-1 text-sm font-semibold text-bad">{line.error}</p>}
        {(onQty || onRemove) && (
          <div className="mt-auto flex items-center justify-between pt-2">
            {onQty ? <QtyStepper size="sm" value={line.qty} onChange={onQty} max={Math.max(1, Math.min(10, line.available))} label={`Quantity of ${line.name}`} /> : <span className="text-sm text-muted">Qty {line.qty}</span>}
            {onRemove && (
              <button onClick={onRemove} className="flex items-center gap-1 text-sm text-muted hover:text-bad" aria-label={`Remove ${line.name}`}>
                <LuTrash2 size={15} /> <span className="hidden sm:inline">Remove</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function FreeShippingMeter({ quote }: { quote: Quote }) {
  if (!quote.subtotal) return null;
  const done = quote.freeShippingRemaining === 0;
  const pct = Math.min(100, ((quote.subtotal - quote.discount) / FREE_SHIPPING_THRESHOLD) * 100);
  return (
    <div className="rounded-lg bg-sunken px-4 py-3">
      <p className="flex items-center gap-2 text-sm">
        <LuTruck size={16} className="text-accent" />
        {done ? <span className="font-semibold">You have unlocked free shipping.</span> : <span>Add <strong className="tnum">{inr(quote.freeShippingRemaining)}</strong> more for free shipping.</span>}
      </p>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line" aria-hidden="true">
        <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function CouponBox({ code, quote, onApply, onRemove }: { code: string; quote: Quote | null; onApply: (c: string) => Promise<Quote>; onRemove: () => void }) {
  const [value, setValue] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!value.trim()) return;
    setBusy(true);
    setMsg(null);
    try {
      const q = await onApply(value.trim());
      if (q.coupon && !q.coupon.applied) setMsg(q.coupon.message);
      else setValue('');
    } finally {
      setBusy(false);
    }
  };
  if (code && quote?.coupon?.applied) {
    return (
      <div className="flex items-center justify-between rounded-lg border border-dashed border-accent/60 bg-accent-soft px-3.5 py-2.5 text-sm">
        <span className="flex items-center gap-2 font-semibold text-accent">
          <LuTag size={15} /> {code}
          <span className="font-normal text-ink-2">· saving {inr(quote.discount)}</span>
        </span>
        <button onClick={onRemove} className="rounded-full p-1 text-muted hover:text-ink" aria-label={`Remove coupon ${code}`}>
          <LuX size={15} />
        </button>
      </div>
    );
  }
  return (
    <form onSubmit={submit}>
      <label htmlFor="coupon" className="mb-1.5 block text-sm font-semibold text-ink-2">
        Coupon code
      </label>
      <div className="flex gap-2">
        <input id="coupon" value={value} onChange={(e) => setValue(e.target.value.toUpperCase())} placeholder="e.g. WELCOME10" className="input h-11 uppercase" aria-invalid={!!msg} />
        <Button type="submit" variant="outline" loading={busy} className="shrink-0">
          Apply
        </Button>
      </div>
      {msg && <p className="mt-1.5 text-[0.82rem] text-bad">{msg}</p>}
      {code && quote?.coupon && !quote.coupon.applied && <p className="mt-1.5 text-[0.82rem] text-warn">{quote.coupon.message}</p>}
    </form>
  );
}

export function TotalsTable({ quote }: { quote: Quote }) {
  const row = (label: string, value: string, cls = '') => (
    <div className={`flex justify-between ${cls}`}>
      <dt>{label}</dt>
      <dd className="tnum">{value}</dd>
    </div>
  );
  const mrpSavings = quote.mrpTotal - quote.subtotal;
  return (
    <dl className="space-y-2 text-[0.92rem] text-ink-2">
      {row(`Subtotal (${quote.itemCount} ${quote.itemCount === 1 ? 'item' : 'items'})`, inr(quote.subtotal))}
      {quote.discount > 0 && row(`Coupon ${quote.coupon?.code ?? ''}`, `−${inr(quote.discount)}`, 'text-good')}
      {row(quote.delivery === 'express' ? 'Shipping (express)' : 'Shipping', quote.shipping === 0 ? 'Free' : inr(quote.shipping))}
      <div className="flex justify-between border-t border-line pt-3 text-base font-bold text-ink">
        <dt>Total</dt>
        <dd className="tnum">{inr(quote.total)}</dd>
      </div>
      <p className="text-[0.78rem] text-muted">Includes {inr(quote.taxIncluded)} GST.</p>
      {mrpSavings + quote.discount > 0 && <p className="text-[0.82rem] font-semibold text-good">You save {inr(mrpSavings + quote.discount)} on this order.</p>}
    </dl>
  );
}

export function CartDrawer() {
  const cart = useCart();
  const toast = useToast();
  const { navigate } = useRouter();
  const q = cart.quote;
  const close = () => cart.setDrawerOpen(false);
  const checkout = () => {
    clearBuyNow();
    close();
    navigate('/checkout');
  };
  return (
    <Drawer
      open={cart.drawerOpen}
      onClose={close}
      title={`Your bag${cart.count ? ` (${cart.count})` : ''}`}
      footer={
        q && q.lines.length > 0 ? (
          <div className="space-y-3">
            <div className="flex justify-between text-base font-bold">
              <span>Subtotal</span>
              <span className="tnum">{inr(q.subtotal - q.discount)}</span>
            </div>
            <p className="text-[0.8rem] text-muted">Shipping and coupons are applied at checkout.</p>
            <Button block size="lg" onClick={checkout} disabled={q.lines.some((l) => l.error)}>
              <LuLock size={16} /> Checkout securely
            </Button>
            <button
              className="w-full text-center text-sm font-semibold underline underline-offset-4"
              onClick={() => {
                close();
                navigate('/cart');
              }}
            >
              View full bag
            </button>
          </div>
        ) : undefined
      }
    >
      {!q || q.lines.length === 0 ? (
        <div className="flex flex-col items-center px-8 py-16 text-center">
          <div className="mb-4 flex size-16 items-center justify-center rounded-full bg-sunken">
            <LuShoppingBag size={26} />
          </div>
          <p className="font-display text-3xl">Your bag is empty</p>
          <p className="mt-2 text-sm text-ink-2">Our bestselling candles and throws are a good place to start.</p>
          <Button
            className="mt-6"
            onClick={() => {
              close();
              navigate('/shop');
            }}
          >
            Start shopping
          </Button>
        </div>
      ) : (
        <div className="px-5">
          <div className="pt-4">
            <FreeShippingMeter quote={q} />
          </div>
          <div className="divide-y divide-line">
            {q.lines.map((l) => (
              <CartLineRow
                key={l.key}
                line={l}
                compact
                onQty={(n) => cart.setQty(l.key, n)}
                onRemove={() => {
                  cart.remove(l.key);
                  toast({ kind: 'info', text: `Removed ${l.name}`, action: { label: 'Undo', onClick: () => cart.add(l.productId, l.variantId, l.qty) } });
                }}
              />
            ))}
          </div>
        </div>
      )}
    </Drawer>
  );
}
