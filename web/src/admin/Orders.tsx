import { useEffect, useState } from 'react';
import { LuArrowLeft, LuSearch } from 'react-icons/lu';
import type { OrderStatus, PaymentStatus } from '@shared/types';
import { ORDER_STATUSES } from '@shared/types';
import { api, ApiError } from '../api';
import { useAsync, useDebounced, useDocumentTitle } from '../lib/hooks';
import { Link, useRouter } from '../lib/router';
import { cn, dateTime, inr, PAYMENT_LABELS, PAYMENT_STATUS_LABELS, shortDate } from '../lib/format';
import { useToast } from '../store/toast';
import { Badge, Button, ConfirmDialog, EmptyState, ErrorState, Pagination, SelectField, Spinner, TextField } from '../components/ui';
import { OrderTimeline, StatusBadge } from '../components/OrderTimeline';
import { ProductImageView } from '../components/product/Photo';
import { AdminHeader, Panel, Table } from './AdminLayout';

const payTone = (p: PaymentStatus) => (p === 'paid' ? 'good' : p === 'failed' ? 'bad' : p === 'pending' ? 'warn' : 'neutral');

/** ISO string to the value a datetime-local input expects, in the viewer's time zone. */
function toLocalInput(iso: string | null | undefined) {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function OrdersAdmin() {
  useDocumentTitle('Orders');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<OrderStatus | ''>('');
  const [payment, setPayment] = useState<PaymentStatus | ''>('');
  const [page, setPage] = useState(1);
  const dq = useDebounced(q, 250);
  useEffect(() => setPage(1), [dq, status, payment]);
  const { data, loading, error, reload } = useAsync(() => api.admin.orders({ q: dq, status, payment, page, pageSize: 15 }), [dq, status, payment, page]);

  return (
    <>
      <AdminHeader title="Orders" subtitle={data ? `${data.total} orders match` : undefined} />
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative min-w-60 flex-1">
          <LuSearch className="absolute top-1/2 left-3 -translate-y-1/2 text-muted" size={16} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search order no., name, email, phone" className="input h-10 pl-9 text-sm" aria-label="Search orders" />
        </div>
        <select value={status} onChange={(e) => setStatus(e.target.value as OrderStatus | '')} className="input h-10 w-auto text-sm" aria-label="Filter by status">
          <option value="">All statuses</option>
          {ORDER_STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
        <select value={payment} onChange={(e) => setPayment(e.target.value as PaymentStatus | '')} className="input h-10 w-auto text-sm" aria-label="Filter by payment">
          <option value="">All payments</option>
          {Object.entries(PAYMENT_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : (
        <Panel pad={false} className={cn(loading && 'opacity-60')}>
          <Table head={['Order', 'Date', 'Customer', 'Items', 'Payment', 'Status', 'Total']} empty={data && data.items.length === 0 ? <p className="p-8 text-center text-sm text-muted">No orders match these filters.</p> : null}>
            {data?.items.map((o) => (
              <tr key={o.id} className="hover:bg-sunken/60">
                <td className="px-4 py-3 font-semibold"><Link to={`/admin/orders/${o.number}`} className="hover:underline">{o.number}</Link></td>
                <td className="px-4 py-3 whitespace-nowrap text-muted">{shortDate(o.createdAt)}</td>
                <td className="px-4 py-3"><p className="font-medium">{o.customerName}</p><p className="text-xs text-muted">{o.email}</p></td>
                <td className="tnum px-4 py-3">{o.items.reduce((n, i) => n + i.qty, 0)}</td>
                <td className="px-4 py-3"><Badge tone={payTone(o.paymentStatus)}>{PAYMENT_STATUS_LABELS[o.paymentStatus]}</Badge><p className="mt-1 text-xs text-muted">{PAYMENT_LABELS[o.paymentMethod]}</p></td>
                <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
                <td className="tnum px-4 py-3 text-right font-semibold">{inr(o.total)}</td>
              </tr>
            ))}
          </Table>
        </Panel>
      )}
      <div className="mt-6">
        <Pagination page={data?.page ?? 1} pages={data?.pages ?? 1} onPage={setPage} />
      </div>
    </>
  );
}

export function OrderAdminDetail({ number }: { number: string }) {
  useDocumentTitle(`Order ${number}`);
  const { data: o, loading, error, reload, setData } = useAsync(() => api.admin.order(number), [number]);
  const toast = useToast();
  const { navigate } = useRouter();
  const [status, setStatus] = useState<OrderStatus>('Confirmed');
  const [note, setNote] = useState('');
  const [carrier, setCarrier] = useState('');
  const [tracking, setTracking] = useState('');
  const [location, setLocation] = useState('');
  const [expected, setExpected] = useState('');
  const [scan, setScan] = useState({ location: '', note: '', at: '' });
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<'cancel' | 'refund' | null>(null);

  useEffect(() => {
    if (!o) return;
    setStatus(o.status);
    setCarrier(o.carrier ?? '');
    setTracking(o.trackingNumber ?? '');
    setExpected(toLocalInput(o.expectedDeliveryAt));
  }, [o?.id, o?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <Spinner />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!o) return <EmptyState icon={<LuSearch />} title="Order not found" body="Check the order number and try again." action={<Button onClick={() => navigate('/admin/orders')}>All orders</Button>} />;

  const run = async (key: string, fn: () => Promise<NonNullable<typeof o>>, msg: string) => {
    setBusy(key);
    try {
      setData(await fn());
      toast({ kind: 'success', text: msg });
    } catch (e) {
      toast({ kind: 'error', text: e instanceof ApiError ? e.message : 'Action failed.' });
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <Link to="/admin/orders" className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><LuArrowLeft size={15} /> Orders</Link>
      <AdminHeader
        title={`Order ${o.number}`}
        subtitle={`Placed ${dateTime(o.createdAt)}`}
        actions={
          <>
            <StatusBadge status={o.status} />
            <Badge tone={payTone(o.paymentStatus)}>{PAYMENT_STATUS_LABELS[o.paymentStatus]}</Badge>
          </>
        }
      />
      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Panel title="Items" pad={false}>
            <ul className="divide-y divide-line">
              {o.items.map((it) => (
                <li key={it.productId + (it.variantLabel ?? '')} className="flex items-center gap-4 px-5 py-3.5">
                  <span className="block h-14 w-11 shrink-0 overflow-hidden rounded"><ProductImageView image={it.image} alt="" /></span>
                  <div className="min-w-0 flex-1">
                    <Link to={`/admin/products/${it.productId}`} className="font-medium hover:underline">{it.name}</Link>
                    <p className="text-xs text-muted">{it.sku}{it.variantLabel ? ` · ${it.variantLabel}` : ''}</p>
                  </div>
                  <p className="tnum text-sm text-muted">{it.qty} × {inr(it.unitPrice)}</p>
                  <p className="tnum w-20 text-right font-semibold">{inr(it.lineTotal)}</p>
                </li>
              ))}
            </ul>
            <dl className="space-y-1.5 border-t border-line px-5 py-4 text-sm">
              <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd className="tnum">{inr(o.subtotal)}</dd></div>
              {o.discount > 0 && <div className="flex justify-between"><dt className="text-muted">Discount ({o.couponCode})</dt><dd className="tnum">−{inr(o.discount)}</dd></div>}
              <div className="flex justify-between"><dt className="text-muted">Shipping ({o.delivery})</dt><dd className="tnum">{o.shipping ? inr(o.shipping) : 'Free'}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">GST included</dt><dd className="tnum">{inr(o.taxIncluded)}</dd></div>
              <div className="flex justify-between border-t border-line pt-2 text-base font-bold"><dt>Total</dt><dd className="tnum">{inr(o.total)}</dd></div>
            </dl>
          </Panel>
          <Panel title="Timeline">
            <OrderTimeline order={o} />
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Update status">
            <div className="space-y-3">
              <SelectField label="Status" value={status} onChange={(e) => setStatus(e.target.value as OrderStatus)}>
                {ORDER_STATUSES.map((s) => <option key={s}>{s}</option>)}
              </SelectField>
              <TextField label="Note for timeline" optional value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Packed and handed to courier" />
              <TextField label="Package location" optional value={location} onChange={(e) => setLocation(e.target.value)} placeholder="e.g. Delhivery hub, Bengaluru" />
              <Button block loading={busy === 'status'} disabled={status === o.status} onClick={() => run('status', () => api.admin.updateOrderStatus(o.number, status, note, location), `Status set to ${status}`).then(() => { setNote(''); setLocation(''); })}>
                Save status
              </Button>
              <p className="text-xs text-muted">Cancelling or marking returned puts stock back automatically. Delivered COD orders are marked paid.</p>
            </div>
          </Panel>
          <Panel title="Shipping">
            <div className="space-y-3">
              <SelectField label="Shipping provider" value={carrier} onChange={(e) => setCarrier(e.target.value)}>
                <option value="">Not assigned</option>
                {['Delhivery', 'Blue Dart', 'DTDC', 'Ecom Express', 'India Post', 'Shiprocket', 'Xpressbees'].map((c) => <option key={c}>{c}</option>)}
              </SelectField>
              <TextField label="Tracking number" value={tracking} onChange={(e) => setTracking(e.target.value)} />
              <TextField label="Expected delivery" optional type="datetime-local" value={expected} onChange={(e) => setExpected(e.target.value)} hint="Shown to the customer. Leave empty to show the estimate from checkout." />
              <Button block variant="outline" loading={busy === 'ship'} onClick={() => run('ship', () => api.admin.updateShipping(o.number, carrier, tracking, expected ? new Date(expected).toISOString() : null), 'Shipping details saved')}>
                Save shipping details
              </Button>
            </div>
          </Panel>
          <Panel title="Tracking update">
            <div className="space-y-3">
              <TextField label="Current location" value={scan.location} onChange={(e) => setScan({ ...scan, location: e.target.value })} placeholder="e.g. Bengaluru distribution centre" />
              <TextField label="Note" optional value={scan.note} onChange={(e) => setScan({ ...scan, note: e.target.value })} placeholder="e.g. Arrived at hub" />
              <TextField label="Scanned at" optional type="datetime-local" value={scan.at} onChange={(e) => setScan({ ...scan, at: e.target.value })} hint="Leave empty for now." />
              <Button
                block
                variant="outline"
                disabled={scan.location.trim().length < 2}
                loading={busy === 'scan'}
                onClick={() =>
                  run('scan', () => api.admin.addTrackingScan(o.number, { location: scan.location, note: scan.note, at: scan.at ? new Date(scan.at).toISOString() : undefined }), 'Tracking update added').then(() =>
                    setScan({ location: '', note: '', at: '' }),
                  )
                }
              >
                Add tracking update
              </Button>
              <p className="text-xs text-muted">Adds a location scan to the customer's tracking without changing the order status.</p>
            </div>
          </Panel>
          <Panel title="Customer">
            <p className="font-semibold">{o.customerName}</p>
            <p className="text-sm text-ink-2">{o.email}</p>
            <p className="text-sm text-ink-2">{o.phone}</p>
            <p className="mt-3 text-sm text-ink-2">{o.address.line1}{o.address.line2 ? `, ${o.address.line2}` : ''}, {o.address.city}, {o.address.state} {o.address.pincode}</p>
            <Link to={`/admin/customers/${o.userId}`} className="mt-3 inline-block text-sm font-semibold text-accent">View customer profile</Link>
          </Panel>
          <Panel title="Payment">
            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between"><dt className="text-muted">Method</dt><dd>{PAYMENT_LABELS[o.paymentMethod]}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Status</dt><dd>{PAYMENT_STATUS_LABELS[o.paymentStatus]}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">Reference</dt><dd className="truncate font-mono text-xs">{o.paymentRef ?? '—'}</dd></div>
              {o.paymentTestMode && <p className="pt-1 text-xs text-warn">Captured in test mode. No real money moved.</p>}
            </dl>
            <div className="mt-4 grid gap-2">
              {['Pending Payment', 'Order Placed', 'Confirmed', 'Processing'].includes(o.status) && (
                <Button variant="ghost" className="text-bad" onClick={() => setConfirm('cancel')}>Cancel order</Button>
              )}
              {o.paymentStatus === 'paid' && (
                <Button variant="outline" onClick={() => setConfirm('refund')}>Issue refund</Button>
              )}
            </div>
          </Panel>
        </div>
      </div>
      <ConfirmDialog
        open={confirm === 'cancel'}
        title={`Cancel ${o.number}?`}
        body="Stock will be returned to inventory and the customer will see the order as cancelled. Paid orders are marked for refund."
        confirmLabel="Cancel order"
        danger
        onCancel={() => setConfirm(null)}
        onConfirm={async () => {
          await run('cancel', () => api.admin.updateOrderStatus(o.number, 'Cancelled', 'Cancelled by store'), 'Order cancelled');
          setConfirm(null);
        }}
      />
      <ConfirmDialog
        open={confirm === 'refund'}
        title={`Refund ${inr(o.total)}?`}
        body={o.paymentTestMode ? 'This order was paid in test mode, so the refund is recorded without moving money.' : 'The refund is sent to the gateway and returned to the customer’s original payment method in 5 to 7 working days.'}
        confirmLabel="Issue refund"
        onCancel={() => setConfirm(null)}
        onConfirm={async () => {
          await run('refund', () => api.admin.refundOrder(o.number), 'Refund recorded');
          setConfirm(null);
        }}
      />
    </>
  );
}
