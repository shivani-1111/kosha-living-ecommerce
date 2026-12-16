import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { LuArrowLeft, LuCircleCheck, LuHeart, LuKeyRound, LuMapPin, LuPackage, LuPencil, LuShoppingBag, LuTrash2, LuUser } from 'react-icons/lu';
import type { Address, Order } from '@shared/types';
import { api, ApiError } from '../api';
import { useAsync, useDocumentTitle } from '../lib/hooks';
import { Link, useRouter } from '../lib/router';
import { cn, inr, passwordStrength, PAYMENT_LABELS, PAYMENT_STATUS_LABELS, shortDate } from '../lib/format';
import { useAuth } from '../store/auth';
import { useCart } from '../store/cart';
import { useWishlist } from '../store/wishlist';
import { useToast } from '../store/toast';
import { Badge, Button, ButtonLink, ConfirmDialog, EmptyState, ErrorState, Modal, PasswordField, Spinner, TextField } from '../components/ui';
import { ProductImageView } from '../components/product/Photo';
import { OrderTimeline, StatusBadge } from '../components/OrderTimeline';
import { AddressForm } from './Checkout';
import { useAddToCart } from '../components/product/ProductCard';

const TABS = [
  { to: '/account', label: 'Profile', icon: LuUser },
  { to: '/account/orders', label: 'Orders', icon: LuPackage },
  { to: '/account/addresses', label: 'Addresses', icon: LuMapPin },
  { to: '/wishlist', label: 'Wishlist', icon: LuHeart },
  { to: '/account/password', label: 'Password', icon: LuKeyRound },
];

function AccountShell({ title, children }: { title: string; children: ReactNode }) {
  const { path } = useRouter();
  const { user } = useAuth();
  useDocumentTitle(title);
  return (
    <div className="container-page pt-8">
      <p className="text-sm text-muted">Hello, {user?.name.split(' ')[0]}</p>
      <h1 className="font-display text-5xl">{title}</h1>
      <div className="mt-8 grid gap-8 lg:grid-cols-[220px_1fr]">
        <nav aria-label="Account" className="scrollbar-none -mx-4 flex gap-1 overflow-x-auto px-4 lg:mx-0 lg:flex-col lg:px-0">
          {TABS.map(({ to, label, icon: Icon }) => {
            const on = to === '/account' ? path === '/account' : path.startsWith(to);
            return (
              <Link key={to} to={to} className={cn('flex shrink-0 items-center gap-2.5 rounded-lg px-3.5 py-2.5 text-[0.92rem] font-semibold', on ? 'bg-ink text-bg' : 'text-ink-2 hover:bg-sunken')}>
                <Icon size={17} /> {label}
              </Link>
            );
          })}
        </nav>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}

export function Profile() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [name, setName] = useState(user!.name);
  const [phone, setPhone] = useState(user!.phone ?? '');
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const orders = useAsync(() => api.myOrders(), []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (name.trim().length < 2) er.name = 'Enter your full name.';
    if (phone && !/^[6-9]\d{9}$/.test(phone.replace(/\D/g, '').slice(-10))) er.phone = 'Enter a 10-digit mobile number or leave it blank.';
    setErr(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      setUser(await api.updateProfile({ name, phone }));
      toast({ kind: 'success', text: 'Profile saved.' });
    } finally {
      setBusy(false);
    }
  };

  const active = orders.data?.filter((o) => !['Delivered', 'Cancelled', 'Returned', 'Refunded'].includes(o.status)).length ?? 0;
  return (
    <AccountShell title="My account">
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ['Orders placed', orders.data?.length ?? '–'],
          ['In progress', active],
          ['Member since', shortDate(user!.createdAt)],
        ].map(([l, v]) => (
          <div key={l as string} className="rounded-xl border border-line bg-surface p-5">
            <p className="text-sm text-muted">{l}</p>
            <p className="tnum mt-1 text-2xl font-bold">{v}</p>
          </div>
        ))}
      </div>
      <form onSubmit={submit} className="mt-6 rounded-xl border border-line bg-surface p-6" noValidate>
        <h2 className="text-lg font-bold">Personal details</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <TextField label="Full name" value={name} onChange={(e) => setName(e.target.value)} error={err.name} autoComplete="name" />
          <TextField label="Mobile number" optional value={phone} onChange={(e) => setPhone(e.target.value)} error={err.phone} inputMode="tel" />
          <div className="sm:col-span-2">
            <TextField label="Email" value={user!.email} disabled hint={user!.emailVerified ? 'Verified. Contact support to change your email.' : 'Not verified yet. Check your inbox for the verification link.'} />
          </div>
        </div>
        <Button type="submit" className="mt-5" loading={busy}>Save changes</Button>
      </form>
    </AccountShell>
  );
}

export function OrdersList() {
  const { data, loading, error, reload } = useAsync(() => api.myOrders(), []);
  return (
    <AccountShell title="Your orders">
      {loading ? (
        <Spinner />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !data?.length ? (
        <EmptyState icon={<LuPackage />} title="No orders yet" body="When you place an order, you can track it here." action={<ButtonLink to="/shop">Start shopping</ButtonLink>} />
      ) : (
        <ul className="space-y-4">
          {data.map((o) => (
            <li key={o.id}>
              <Link to={`/account/orders/${o.number}`} className="block rounded-xl border border-line bg-surface p-5 transition hover:border-ink/40">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-bold">{o.number}</p>
                    <p className="text-sm text-muted">Placed {shortDate(o.createdAt)} · {o.items.reduce((n, i) => n + i.qty, 0)} items</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusBadge status={o.status} />
                    <span className="tnum font-bold">{inr(o.total)}</span>
                  </div>
                </div>
                <div className="mt-4 flex gap-2">
                  {o.items.slice(0, 5).map((it) => (
                    <span key={it.productId + (it.variantLabel ?? '')} className="block h-16 w-13 overflow-hidden rounded-md">
                      <ProductImageView image={it.image} alt={it.name} />
                    </span>
                  ))}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </AccountShell>
  );
}

export function OrderDetail({ number, confirmed }: { number: string; confirmed?: boolean }) {
  const { data, loading, error, reload, setData } = useAsync(() => api.myOrder(number), [number]);
  const toast = useToast();
  const cart = useCart();
  const [cancelOpen, setCancelOpen] = useState(false);
  const { navigate } = useRouter();
  if (loading) return <Spinner />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return <EmptyState icon={<LuPackage />} title="Order not found" body="We could not find that order on your account." action={<ButtonLink to="/account/orders">Your orders</ButtonLink>} />;
  const o: Order = data;
  const cancellable = ['Pending Payment', 'Order Placed', 'Confirmed', 'Processing'].includes(o.status);

  const body = (
    <>
      {confirmed && (
        <div className="mb-6 rounded-xl bg-accent px-6 py-8 text-accent-ink">
          <LuCircleCheck size={30} />
          <h2 className="mt-3 font-display text-4xl">Thank you, your order is placed.</h2>
          <p className="mt-2 max-w-xl opacity-90">
            Order <strong>{o.number}</strong> is confirmed. We have sent the details to {o.email}. {o.paymentMethod === 'cod' ? `Keep ${inr(o.total)} ready to pay on delivery.` : 'Your payment was received.'}
          </p>
          {o.paymentTestMode && o.paymentMethod !== 'cod' && <p className="mt-3 inline-block rounded bg-white/15 px-2 py-1 text-xs font-semibold">Test-mode payment: no money moved</p>}
        </div>
      )}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          {!confirmed && (
            <Link to="/account/orders" className="mb-2 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">
              <LuArrowLeft size={15} /> All orders
            </Link>
          )}
          <h2 className="text-2xl font-bold">Order {o.number}</h2>
          <p className="text-sm text-muted">Placed {shortDate(o.createdAt)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <StatusBadge status={o.status} />
          <Badge tone={o.paymentStatus === 'paid' ? 'good' : o.paymentStatus === 'failed' ? 'bad' : 'neutral'}>{PAYMENT_STATUS_LABELS[o.paymentStatus]}</Badge>
        </div>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <section className="rounded-xl border border-line bg-surface p-5 sm:p-6" aria-labelledby="tracking-heading">
            <h3 id="tracking-heading" className="sr-only">Tracking</h3>
            <OrderTimeline order={o} />
          </section>
          <section className="rounded-xl border border-line bg-surface p-6">
            <h3 className="font-bold">Items</h3>
            <ul className="divide-y divide-line">
              {o.items.map((it) => (
                <li key={it.productId + (it.variantLabel ?? '')} className="flex gap-4 py-4">
                  <span className="block h-20 w-16 shrink-0 overflow-hidden rounded-md">
                    <ProductImageView image={it.image} alt={it.name} />
                  </span>
                  <div className="flex-1">
                    <p className="font-semibold">{it.name}</p>
                    {it.variantLabel && <p className="text-sm text-muted">{it.variantLabel}</p>}
                    <p className="tnum text-sm text-muted">Qty {it.qty} × {inr(it.unitPrice)}</p>
                  </div>
                  <p className="tnum font-semibold">{inr(it.lineTotal)}</p>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-2 border-t border-line pt-4">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  o.items.forEach((it) => cart.add(it.productId, it.variantId, it.qty));
                  toast({ kind: 'success', text: 'Items added to your bag.', action: { label: 'View bag', onClick: () => cart.setDrawerOpen(true) } });
                }}
              >
                <LuShoppingBag size={15} /> Buy again
              </Button>
              {cancellable && (
                <Button variant="ghost" size="sm" className="text-bad" onClick={() => setCancelOpen(true)}>
                  Cancel order
                </Button>
              )}
              {o.status === 'Pending Payment' && (
                <Button size="sm" onClick={() => navigate('/checkout')}>Return to checkout</Button>
              )}
            </div>
          </section>
        </div>
        <div className="space-y-6">
          <section className="rounded-xl border border-line bg-surface p-6 text-sm">
            <h3 className="mb-3 font-bold">Payment</h3>
            <dl className="space-y-2 text-ink-2">
              <div className="flex justify-between"><dt>Subtotal</dt><dd className="tnum">{inr(o.subtotal)}</dd></div>
              {o.discount > 0 && <div className="flex justify-between text-good"><dt>Coupon {o.couponCode}</dt><dd className="tnum">−{inr(o.discount)}</dd></div>}
              <div className="flex justify-between"><dt>Shipping</dt><dd className="tnum">{o.shipping ? inr(o.shipping) : 'Free'}</dd></div>
              <div className="flex justify-between border-t border-line pt-2 text-base font-bold text-ink"><dt>Total</dt><dd className="tnum">{inr(o.total)}</dd></div>
              <p className="text-xs text-muted">Includes {inr(o.taxIncluded)} GST · {PAYMENT_LABELS[o.paymentMethod]}</p>
            </dl>
          </section>
          <section className="rounded-xl border border-line bg-surface p-6 text-sm">
            <h3 className="mb-3 font-bold">Delivering to</h3>
            <p className="font-semibold">{o.address.name}</p>
            <p className="mt-1 text-ink-2">
              {o.address.line1}
              {o.address.line2 ? `, ${o.address.line2}` : ''}
              <br />
              {o.address.city}, {o.address.state} {o.address.pincode}
            </p>
            <p className="mt-1 text-muted">{o.address.phone}</p>
            <p className="mt-3 text-muted capitalize">{o.delivery} delivery</p>
          </section>
          <p className="px-1 text-sm text-muted">
            Need help with this order? <Link to="/contact" className="font-semibold text-accent underline underline-offset-2">Contact support</Link> and quote {o.number}.
          </p>
        </div>
      </div>
      <ConfirmDialog
        open={cancelOpen}
        title={`Cancel order ${o.number}?`}
        body={o.paymentStatus === 'paid' ? `Your refund of ${inr(o.total)} will be issued to your original payment method within 5 to 7 working days.` : 'This order will be cancelled. Nothing has been charged.'}
        confirmLabel="Cancel order"
        danger
        onCancel={() => setCancelOpen(false)}
        onConfirm={async () => {
          try {
            setData(await api.cancelOrder(o.number));
            toast({ kind: 'success', text: 'Order cancelled.' });
          } catch (e) {
            toast({ kind: 'error', text: e instanceof ApiError ? e.message : 'Could not cancel.' });
          }
          setCancelOpen(false);
        }}
      />
    </>
  );
  if (confirmed) {
    return (
      <div className="container-page pt-8">
        {body}
        <div className="mt-8 flex gap-3">
          <ButtonLink to="/shop">Continue shopping</ButtonLink>
          <ButtonLink to="/account/orders" variant="outline">View all orders</ButtonLink>
        </div>
      </div>
    );
  }
  return <AccountShell title="Order details">{body}</AccountShell>;
}

export function Addresses() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [editing, setEditing] = useState<Address | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const blank = (): Address => ({ id: '', label: 'Home', name: user!.name, phone: user!.phone ?? '', line1: '', line2: '', city: '', state: '', pincode: '', isDefault: user!.addresses.length === 0 });

  const save = async () => {
    if (!editing) return;
    const e: Record<string, string> = {};
    if (editing.name.trim().length < 2) e.name = 'Enter a name.';
    if (!/^[6-9]\d{9}$/.test(editing.phone.replace(/\D/g, '').slice(-10))) e.phone = 'Enter a 10-digit mobile number.';
    if (editing.line1.trim().length < 5) e.line1 = 'Enter a house number and street.';
    if (!editing.city.trim()) e.city = 'Enter a city.';
    if (!editing.state) e.state = 'Choose a state.';
    if (!/^[1-9]\d{5}$/.test(editing.pincode)) e.pincode = 'Enter a 6-digit pincode.';
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      setUser(await api.saveAddress(editing));
      setEditing(null);
      toast({ kind: 'success', text: 'Address saved.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AccountShell title="Addresses">
      <div className="grid gap-4 sm:grid-cols-2">
        {user!.addresses.map((a) => (
          <div key={a.id} className="rounded-xl border border-line bg-surface p-5 text-sm">
            <div className="flex items-center gap-2">
              <span className="font-bold">{a.name}</span>
              <Badge>{a.label}</Badge>
              {a.isDefault && <Badge tone="accent">Default</Badge>}
            </div>
            <p className="mt-2 text-ink-2">
              {a.line1}
              {a.line2 ? `, ${a.line2}` : ''}
              <br />
              {a.city}, {a.state} {a.pincode}
            </p>
            <p className="mt-1 text-muted">{a.phone}</p>
            <div className="mt-4 flex flex-wrap gap-3 text-sm font-semibold">
              <button className="flex items-center gap-1 text-accent" onClick={() => { setErrors({}); setEditing({ ...a }); }}><LuPencil size={14} /> Edit</button>
              {!a.isDefault && (
                <button className="text-ink-2 hover:text-ink" onClick={async () => setUser(await api.saveAddress({ ...a, isDefault: true }))}>
                  Set as default
                </button>
              )}
              <button className="flex items-center gap-1 text-muted hover:text-bad" onClick={async () => { setUser(await api.deleteAddress(a.id)); toast({ kind: 'info', text: 'Address removed.' }); }}>
                <LuTrash2 size={14} /> Remove
              </button>
            </div>
          </div>
        ))}
        <button onClick={() => { setErrors({}); setEditing(blank()); }} className="flex min-h-40 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line text-sm font-semibold text-ink-2 hover:border-ink hover:text-ink">
          <LuMapPin size={20} /> Add a new address
        </button>
      </div>
      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.id ? 'Edit address' : 'New address'}
        wide
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
            <Button onClick={save} loading={busy}>Save address</Button>
          </>
        }
      >
        {editing && (
          <>
            <AddressForm value={editing} onChange={(a) => setEditing({ ...editing, ...a })} errors={errors} />
            <label className="mt-4 flex items-center gap-2 text-sm">
              <input type="checkbox" checked={editing.isDefault} onChange={(e) => setEditing({ ...editing, isDefault: e.target.checked })} className="size-4 accent-[var(--accent)]" /> Make this my default address
            </label>
          </>
        )}
      </Modal>
    </AccountShell>
  );
}

export function ChangePassword() {
  const toast = useToast();
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (!cur) er.current = 'Enter your current password.';
    if (next.length < 8) er.next = 'Use at least 8 characters.';
    else if (passwordStrength(next).score < 2) er.next = 'Add uppercase letters, numbers or symbols.';
    if (confirm !== next) er.confirm = 'Passwords do not match.';
    setErr(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      await api.changePassword(cur, next);
      toast({ kind: 'success', text: 'Password changed.' });
      setCur('');
      setNext('');
      setConfirm('');
    } catch (e2) {
      if (e2 instanceof ApiError && e2.fields) setErr(e2.fields);
      else toast({ kind: 'error', text: (e2 as Error).message });
    } finally {
      setBusy(false);
    }
  };
  return (
    <AccountShell title="Change password">
      <form onSubmit={submit} className="max-w-md space-y-5 rounded-xl border border-line bg-surface p-6" noValidate>
        <PasswordField label="Current password" value={cur} onChange={(e) => setCur(e.target.value)} error={err.current} autoComplete="current-password" />
        <PasswordField label="New password" value={next} onChange={(e) => setNext(e.target.value)} error={err.next} autoComplete="new-password" hint={next ? `Strength: ${passwordStrength(next).label}` : undefined} />
        <PasswordField label="Confirm new password" value={confirm} onChange={(e) => setConfirm(e.target.value)} error={err.confirm} autoComplete="new-password" />
        <Button type="submit" loading={busy}>Update password</Button>
      </form>
    </AccountShell>
  );
}

export function Wishlist() {
  useDocumentTitle('Wishlist');
  const wish = useWishlist();
  const { user } = useAuth();
  const addToCart = useAddToCart();
  const { data, loading } = useAsync(() => api.productsByIds(wish.ids), [wish.ids.join(',')]);
  const content = loading && !data ? (
    <Spinner />
  ) : !data?.length ? (
    <EmptyState icon={<LuHeart />} title="Your wishlist is empty" body="Tap the heart on any product to save it here for later." action={<ButtonLink to="/shop">Discover products</ButtonLink>} />
  ) : (
    <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
      {data.map((p) => (
        <li key={p.id} className="flex flex-wrap items-center gap-4 p-4 sm:flex-nowrap">
          <Link to={`/product/${p.slug}`} className="block h-24 w-20 shrink-0 overflow-hidden rounded-lg">
            <ProductImageView image={p.images[0]} alt={p.name} />
          </Link>
          <div className="min-w-0 flex-1">
            <Link to={`/product/${p.slug}`} className="font-semibold hover:underline">{p.name}</Link>
            <p className="tnum mt-1 text-sm">{inr(p.price)} {p.mrp > p.price && <s className="ml-1 text-muted">{inr(p.mrp)}</s>}</p>
            <p className={cn('text-sm', p.stock > 0 ? 'text-good' : 'text-bad')}>{p.stock > 0 ? 'In stock' : 'Out of stock'}</p>
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              disabled={p.stock <= 0}
              onClick={() => {
                addToCart(p);
                wish.remove(p.id);
              }}
            >
              Move to bag
            </Button>
            <Button size="sm" variant="ghost" onClick={() => wish.remove(p.id)} aria-label={`Remove ${p.name} from wishlist`}>
              <LuTrash2 size={15} />
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
  if (user) return <AccountShell title="Wishlist">{content}</AccountShell>;
  return (
    <div className="container-page pt-8">
      <h1 className="font-display text-5xl">Wishlist</h1>
      <p className="mt-2 text-ink-2">Saved on this device. <Link to="/login?next=/wishlist" className="font-semibold text-accent underline underline-offset-2">Sign in</Link> to keep your wishlist across devices.</p>
      <div className="mt-8">{content}</div>
    </div>
  );
}
