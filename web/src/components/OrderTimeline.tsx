import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { IconType } from 'react-icons';
import { LuBadgeCheck, LuCalendarClock, LuCheck, LuChevronDown, LuCircleX, LuClock, LuCopy, LuHouse, LuMapPin, LuPackage, LuPackageCheck, LuReceiptText, LuRotateCcw, LuTruck } from 'react-icons/lu';
import { currentLocation, estimatedWindow, trackingUpdates } from '@shared/delivery';
import type { Order, OrderStatus } from '@shared/types';
import { FULFILMENT_FLOW } from '@shared/types';
import { cn } from '../lib/format';
import type { Tone } from './ui';
import { Badge } from './ui';

export const STATUS_TONE: Record<OrderStatus, Tone> = {
  'Pending Payment': 'warn',
  'Order Placed': 'info',
  Confirmed: 'info',
  Processing: 'info',
  Shipped: 'accent',
  'Out for Delivery': 'accent',
  Delivered: 'good',
  Cancelled: 'bad',
  Returned: 'neutral',
  Refunded: 'neutral',
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  return <Badge tone={STATUS_TONE[status]}>{status}</Badge>;
}

const STEP_ICON: Record<string, IconType> = {
  'Order Placed': LuReceiptText,
  Confirmed: LuBadgeCheck,
  Processing: LuPackage,
  Shipped: LuTruck,
  'Out for Delivery': LuMapPin,
  Delivered: LuHouse,
};

const EXIT_STATES: OrderStatus[] = ['Cancelled', 'Returned', 'Refunded'];

/** "1 Dec, 9:52 am" */
const stamp = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
/** "1 Dec 2026, 9:52 am" */
const longStamp = (iso: string) =>
  `${new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}, ${new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`;
const day = (d: Date) => d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

function statusLine(order: Order): string {
  switch (order.status) {
    case 'Order Placed':
      return 'We have received your order.';
    case 'Confirmed':
      return 'Your order is confirmed and queued for packing.';
    case 'Processing':
      return 'Your items are being packed.';
    case 'Shipped':
      return order.carrier ? `On its way with ${order.carrier}.` : 'Your order is on its way.';
    case 'Out for Delivery':
      return 'Out for delivery. Keep your phone handy.';
    case 'Delivered':
      return 'Your order has been delivered.';
    case 'Cancelled':
      return 'This order was cancelled.';
    case 'Returned':
      return 'This order was returned.';
    case 'Refunded':
      return 'This order was refunded.';
    default:
      return '';
  }
}

function CopyId({ value }: { value: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard?.writeText(value).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        });
      }}
      className="ml-1 inline-flex size-6 items-center justify-center rounded-sm text-muted hover:bg-sunken hover:text-ink"
      aria-label={done ? 'Tracking ID copied' : 'Copy tracking ID'}
    >
      {done ? <LuCheck size={13} /> : <LuCopy size={13} />}
    </button>
  );
}

function Fact({ icon: Icon, label, children, sub }: { icon: IconType; label: string; children: ReactNode; sub?: ReactNode }) {
  return (
    <div className="flex min-w-0 gap-2.5 @md:gap-3">
      <Icon size={16} className="mt-0.5 shrink-0 text-brass" aria-hidden="true" />
      <div className="min-w-0">
        <dt className="text-[0.66rem] font-medium tracking-[0.14em] text-muted uppercase">{label}</dt>
        <dd className="mt-0.5 text-[0.92rem] leading-snug font-medium break-words">{children}</dd>
        {sub && <dd className="mt-0.5 text-[0.8rem] leading-snug text-muted">{sub}</dd>}
      </div>
    </div>
  );
}

/**
 * Compact order tracking card: status and delivery promise up top, a horizontal
 * progress tracker (vertical on small screens), then where the package is, when
 * it was last updated and the courier details. Everything comes from the order
 * record: status events, carrier scans, carrier/tracking ID and the expected
 * delivery time the store or courier has set.
 */
export function OrderTimeline({ order }: { order: Order }) {
  const reached = new Map(order.timeline.map((t) => [t.status, t]));
  const exit = EXIT_STATES.find((s) => reached.has(s));
  const currentIdx = FULFILMENT_FLOW.reduce((m, s, i) => (reached.has(s) ? i : m), -1);
  const steps = exit ? FULFILMENT_FLOW.filter((s) => reached.has(s)) : FULFILMENT_FLOW;
  const updates = trackingUpdates(order);
  const latest = updates[0];
  const here = currentLocation(order);
  const delivered = reached.get('Delivered');
  const shipped = currentIdx >= FULFILMENT_FLOW.indexOf('Shipped');
  const [historyOpen, setHistoryOpen] = useState(false);
  // Animate the progress bar from the previous stage when the status changes.
  const target = exit ? 1 : steps.length > 1 ? Math.max(0, currentIdx) / (steps.length - 1) : 0;
  const [fill, setFill] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setFill(target));
    return () => cancelAnimationFrame(id);
  }, [target]);

  if (order.status === 'Pending Payment') {
    return (
      <div className="rounded-lg bg-warn-soft p-4 text-sm text-warn">
        <p className="font-semibold">Awaiting payment</p>
        <p className="mt-1 text-ink-2">This order is not confirmed until payment succeeds. You have not been charged.</p>
      </div>
    );
  }

  // Delivery promise: delivered time, the expected time set by the store or courier, or the checkout estimate.
  let promise: { label: string; value: string; sub?: string } | null = null;
  if (delivered) promise = { label: 'Delivered', value: longStamp(delivered.at) };
  else if (!exit && order.expectedDeliveryAt) {
    const d = new Date(order.expectedDeliveryAt);
    promise = { label: 'Expected delivery', value: `${day(d)}, by ${d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}` };
  } else if (!exit) {
    const w = estimatedWindow(order);
    promise = { label: 'Estimated delivery', value: `${day(w.from)} to ${day(w.to)}`, sub: `${order.delivery === 'express' ? 'Express' : 'Standard'} delivery` };
  }

  const ExitIcon = exit === 'Cancelled' ? LuCircleX : LuRotateCcw;

  return (
    <div className="@container space-y-5">
      {/* Status and delivery promise */}
      <div key={order.status} className="fade-in flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <p className="text-[0.66rem] font-medium tracking-[0.14em] text-muted uppercase">Order status</p>
          <p className={cn('mt-1 font-display text-[1.9rem] leading-none', exit ? 'text-bad' : delivered ? 'text-good' : 'text-ink')} aria-live="polite">
            {order.status}
          </p>
          <p className="mt-1.5 text-[0.88rem] text-ink-2">{statusLine(order)}</p>
        </div>
        {promise && (
          <div className="@md:text-right">
            <p className="text-[0.66rem] font-medium tracking-[0.14em] text-muted uppercase">{promise.label}</p>
            <p className="mt-1 text-[1.05rem] font-semibold">{promise.value}</p>
            {promise.sub && <p className="text-[0.8rem] text-muted">{promise.sub}</p>}
          </div>
        )}
      </div>

      {/* Progress tracker: horizontal from sm up, compact vertical on phones */}
      <ol aria-label="Delivery progress" className="relative grid gap-0 @lg:auto-cols-fr @lg:grid-flow-col">
        <span aria-hidden="true" className="absolute top-[15px] right-[calc(50%/var(--n))] left-[calc(50%/var(--n))] hidden h-0.5 bg-line @lg:block" style={{ ['--n' as string]: steps.length + (exit ? 1 : 0) }}>
          <span className={cn('block h-full origin-left transition-transform duration-700 ease-out motion-reduce:transition-none', exit ? 'bg-bad/40' : 'bg-accent')} style={{ transform: `scaleX(${fill})` }} />
        </span>
        {steps.map((s, i) => {
          const ev = reached.get(s);
          // A stage the order has moved past counts as done even if it was skipped, e.g. straight to Shipped.
          const done = !!ev || (!exit && i < currentIdx);
          const isCurrent = !exit && i === currentIdx;
          const Icon = done && !isCurrent ? LuCheck : STEP_ICON[s];
          const last = i === steps.length - 1 && !exit;
          return (
            <li key={s} aria-current={isCurrent ? 'step' : undefined} className="relative flex items-center gap-3 py-1.5 @lg:flex-col @lg:items-center @lg:gap-2 @lg:py-0 @lg:text-center">
              {!last && <span aria-hidden="true" className={cn('absolute top-[calc(50%+16px)] left-[15px] h-[calc(100%-32px)] w-0.5 @lg:hidden', done && (i < currentIdx || exit) ? 'bg-accent' : 'bg-line')} />}
              <span
                className={cn(
                  'relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full transition-colors duration-500',
                  done ? 'bg-accent text-accent-ink' : 'border border-line bg-surface text-muted',
                  isCurrent && 'ring-4 ring-accent-soft',
                )}
              >
                <Icon size={isCurrent ? 15 : 14} aria-hidden="true" />
              </span>
              <span className="flex min-w-0 flex-1 items-baseline justify-between gap-2 @lg:block">
                <span className={cn('block text-[0.82rem] leading-tight', done ? 'font-semibold text-ink' : 'text-muted')}>
                  {s}
                  <span className="sr-only">{isCurrent ? ' (current)' : done ? ' (completed)' : ' (pending)'}</span>
                </span>
                {ev && <span className="tnum block shrink-0 text-[0.74rem] text-muted @lg:mt-0.5">{stamp(ev.at)}</span>}
              </span>
            </li>
          );
        })}
        {exit && (
          <li aria-current="step" className="relative flex items-center gap-3 py-1.5 @lg:flex-col @lg:gap-2 @lg:py-0 @lg:text-center">
            <span className="relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full bg-bad-soft text-bad ring-4 ring-bad-soft/60">
              <ExitIcon size={15} aria-hidden="true" />
            </span>
            <span className="flex min-w-0 flex-1 items-baseline justify-between gap-2 @lg:block">
              <span className="block text-[0.82rem] leading-tight font-semibold">{exit}</span>
              <span className="tnum block text-[0.74rem] text-muted @lg:mt-0.5">{stamp(reached.get(exit)!.at)}</span>
            </span>
          </li>
        )}
      </ol>

      {/* Where it is, when it was last updated, courier details */}
      <dl className="grid grid-cols-2 gap-x-4 gap-y-4 rounded-sm bg-sunken/60 p-4 @md:gap-x-6 @3xl:grid-cols-4">
        <Fact
          icon={LuMapPin}
          label="Current location"
          sub={here ? `Reached ${longStamp(here.at)}` : shipped ? 'Your courier has not shared a location yet.' : 'Location updates start once the courier collects it.'}
        >
          {here ? here.location : delivered ? 'Delivered to your address' : shipped ? 'In transit' : 'Not dispatched yet'}
        </Fact>
        <Fact icon={LuClock} label="Last updated" sub={latest ? latest.note || latest.status || (latest.location ? 'Location scan' : undefined) : undefined}>
          {latest ? longStamp(latest.at) : '—'}
        </Fact>
        <Fact icon={LuTruck} label="Delivery partner" sub={order.carrier ? undefined : 'Assigned when your order ships.'}>
          {order.carrier ?? 'Not assigned yet'}
        </Fact>
        <Fact icon={LuPackageCheck} label="Tracking ID" sub={order.trackingNumber ? undefined : 'Shared when your order ships.'}>
          {order.trackingNumber ? (
            <span className="inline-flex items-center">
              <span className="font-mono text-[0.86rem]">{order.trackingNumber}</span>
              <CopyId value={order.trackingNumber} />
            </span>
          ) : (
            'Not available yet'
          )}
        </Fact>
      </dl>

      {/* Full history: every status change and carrier scan, with notes */}
      {updates.length > 0 && (
        <div>
          <button type="button" onClick={() => setHistoryOpen((o) => !o)} aria-expanded={historyOpen} className="inline-flex items-center gap-1.5 text-[0.8rem] font-medium text-ink-2 hover:text-ink">
            <LuCalendarClock size={14} aria-hidden="true" /> {historyOpen ? 'Hide' : 'Show'} tracking history ({updates.length})
            <LuChevronDown size={14} className={cn('transition-transform', historyOpen && 'rotate-180')} aria-hidden="true" />
          </button>
          {historyOpen && (
            <ol className="fade-in mt-3 space-y-2.5 border-l border-line pl-4">
              {updates.map((u, i) => (
                <li key={`${u.at}-${i}`} className="text-[0.84rem]">
                  <p className="tnum text-[0.74rem] text-muted">{longStamp(u.at)}</p>
                  <p className="text-ink">
                    <span className="font-medium">{u.status ?? 'Location update'}</span>
                    {u.location ? ` · ${u.location}` : ''}
                    {u.note ? <span className="text-ink-2"> · {u.note}</span> : null}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </div>
  );
}
