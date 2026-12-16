import { useEffect, useMemo, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { LuBanknote, LuCheck, LuCreditCard, LuLandmark, LuLock, LuShieldCheck, LuSmartphone, LuTruck, LuWallet, LuZap } from 'react-icons/lu';
import type { Address, CartLine, DeliveryOption, Order, PaymentIntent, PaymentMethod, Quote } from '@shared/types';
import { addBusinessDays, DELIVERY_WINDOWS } from '@shared/delivery';
import { api, ApiError } from '../api';
import { useDocumentTitle } from '../lib/hooks';
import { Link, useRouter } from '../lib/router';
import { cn, inr, INDIAN_STATES, PAYMENT_LABELS } from '../lib/format';
import { useAuth } from '../store/auth';
import { useCart } from '../store/cart';
import { useToast } from '../store/toast';
import { Badge, Button, ButtonLink, Checkbox, EmptyState, SelectField, Spinner, TextField } from '../components/ui';
import { CartLineRow, CouponBox, TotalsTable } from '../components/cart/CartParts';
import { collectRazorpay, TestGateway } from '../payments/collectPayment';
import type { PaymentResult } from '../payments/collectPayment';
import { clearBuyNow, getBuyNow } from './checkout/buyNow';
import { EXPRESS_SURCHARGE } from '@shared/pricing';

type AddressDraft = Omit<Address, 'id' | 'isDefault'>;
const emptyAddress = (name = '', phone = ''): AddressDraft => ({ label: 'Home', name, phone, line1: '', line2: '', city: '', state: '', pincode: '' });

function validateAddress(a: AddressDraft) {
  const e: Record<string, string> = {};
  if (a.name.trim().length < 2) e.name = 'Enter the recipient’s full name.';
  if (!/^[6-9]\d{9}$/.test(a.phone.replace(/\D/g, '').slice(-10))) e.phone = 'Enter a 10-digit Indian mobile number.';
  if (a.line1.trim().length < 5) e.line1 = 'Enter a house number and street.';
  if (a.city.trim().length < 2) e.city = 'Enter a city.';
  if (!a.state) e.state = 'Choose a state.';
  if (!/^[1-9]\d{5}$/.test(a.pincode)) e.pincode = 'Enter a valid 6-digit pincode.';
  return e;
}

export function AddressForm({ value, onChange, errors }: { value: AddressDraft; onChange: (a: AddressDraft) => void; errors: Record<string, string> }) {
  const set = (k: keyof AddressDraft) => (e: { target: { value: string } }) => onChange({ ...value, [k]: e.target.value });
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <TextField label="Full name" value={value.name} onChange={set('name')} error={errors.name} autoComplete="name" />
      <TextField label="Mobile number" value={value.phone} onChange={set('phone')} error={errors.phone} autoComplete="tel" inputMode="tel" placeholder="10-digit mobile" />
      <div className="sm:col-span-2">
        <TextField label="Flat, house no., building, street" value={value.line1} onChange={set('line1')} error={errors.line1} autoComplete="address-line1" />
      </div>
      <div className="sm:col-span-2">
        <TextField label="Area, landmark" optional value={value.line2 ?? ''} onChange={set('line2')} autoComplete="address-line2" />
      </div>
      <TextField label="Pincode" value={value.pincode} onChange={(e) => onChange({ ...value, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) })} error={errors.pincode} inputMode="numeric" autoComplete="postal-code" />
      <TextField label="City" value={value.city} onChange={set('city')} error={errors.city} autoComplete="address-level2" />
      <SelectField label="State" value={value.state} onChange={set('state')} error={errors.state}>
        <option value="">Choose a state</option>
        {INDIAN_STATES.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </SelectField>
      <SelectField label="Address type" value={value.label} onChange={set('label')}>
        <option>Home</option>
        <option>Work</option>
        <option>Other</option>
      </SelectField>
    </div>
  );
}

function Step({ n, title, current, done, summary, onEdit, children }: { n: number; title: string; current: number; done: boolean; summary?: ReactNode; onEdit: () => void; children: ReactNode }) {
  const active = current === n;
  return (
    <section className={cn('rounded-xl border bg-surface', active ? 'border-ink/30 shadow-sm' : 'border-line')} aria-current={active ? 'step' : undefined}>
      <header className="flex items-center gap-3 px-5 py-4 sm:px-6">
        <span className={cn('flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-bold', done && !active ? 'bg-accent text-accent-ink' : active ? 'bg-ink text-bg' : 'bg-sunken text-muted')}>{done && !active ? <LuCheck size={15} /> : n}</span>
        <h2 className={cn('flex-1 font-bold', !active && !done && 'text-muted')}>{title}</h2>
        {done && !active && (
          <button onClick={onEdit} className="text-sm font-semibold text-accent underline underline-offset-2">
            Edit
          </button>
        )}
      </header>
      {done && !active && summary && <div className="-mt-1 px-5 pb-4 pl-[60px] text-sm text-ink-2 sm:px-6 sm:pl-[64px]">{summary}</div>}
      {active && <div className="border-t border-line px-5 py-5 sm:px-6">{children}</div>}
    </section>
  );
}

const PAY_OPTIONS: { id: PaymentMethod; icon: typeof LuSmartphone; hint: string }[] = [
  { id: 'upi', icon: LuSmartphone, hint: 'Google Pay, PhonePe, Paytm, BHIM or any UPI app' },
  { id: 'card', icon: LuCreditCard, hint: 'Visa, Mastercard, RuPay, Amex' },
  { id: 'netbanking', icon: LuLandmark, hint: 'All major Indian banks' },
  { id: 'wallet', icon: LuWallet, hint: 'Paytm, Amazon Pay, Mobikwik' },
  { id: 'cod', icon: LuBanknote, hint: 'Pay in cash or UPI when it arrives. Orders up to ₹10,000.' },
];

function deliveryWindow(days: [number, number]) {
  const f = (d: number) => addBusinessDays(new Date(), d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  return `${f(days[0])} to ${f(days[1])}`;
}

export default function Checkout() {
  useDocumentTitle('Checkout');
  const { user, ready, setUser } = useAuth();
  const cart = useCart();
  const toast = useToast();
  const { navigate } = useRouter();
  const [buyNowLine] = useState<CartLine | null>(() => getBuyNow());
  const lines = useMemo(() => (buyNowLine ? [buyNowLine] : cart.lines), [buyNowLine, cart.lines]);
  const [localCoupon, setLocalCoupon] = useState('');
  const couponCode = buyNowLine ? localCoupon : cart.couponCode;

  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [contactErr, setContactErr] = useState<Record<string, string>>({});
  const [addressId, setAddressId] = useState<string>('new');
  const [draft, setDraft] = useState<AddressDraft>(emptyAddress());
  const [addrErr, setAddrErr] = useState<Record<string, string>>({});
  const [saveAddr, setSaveAddr] = useState(true);
  const [delivery, setDelivery] = useState<DeliveryOption>('standard');
  const [method, setMethod] = useState<PaymentMethod>('upi');
  const [quote, setQuote] = useState<Quote | null>(null);
  const [placing, setPlacing] = useState(false);
  const [pending, setPending] = useState<{ order: Order; intent: PaymentIntent } | null>(null);
  const [payError, setPayError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setEmail((e) => e || user.email);
    setPhone((p) => p || user.phone || '');
    const def = user.addresses.find((a) => a.isDefault) ?? user.addresses[0];
    if (def && addressId === 'new') setAddressId(def.id);
    setDraft((d) => (d.name ? d : emptyAddress(user.name, user.phone ?? '')));
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let live = true;
    api.quote(lines, couponCode || undefined, delivery).then((q) => live && setQuote(q));
    return () => {
      live = false;
    };
  }, [lines, couponCode, delivery]);

  const address: AddressDraft | null = useMemo(() => {
    if (addressId === 'new') return draft;
    const a = user?.addresses.find((x) => x.id === addressId);
    return a ? { label: a.label, name: a.name, phone: a.phone, line1: a.line1, line2: a.line2, city: a.city, state: a.state, pincode: a.pincode } : null;
  }, [addressId, draft, user]);

  if (!ready) return <Spinner />;
  if (!user)
    return (
      <div className="container-page">
        <div className="mx-auto mt-12 max-w-md rounded-2xl border border-line bg-surface p-8 text-center">
          <LuLock size={26} className="mx-auto text-accent" />
          <h1 className="mt-4 font-display text-4xl">Sign in to check out</h1>
          <p className="mt-2 text-ink-2">Your bag is saved. Signing in lets you track your order, save addresses and request returns in one place.</p>
          <div className="mt-6 grid gap-2">
            <ButtonLink to="/login?next=/checkout" size="lg">Sign in</ButtonLink>
            <ButtonLink to="/signup?next=/checkout" size="lg" variant="outline">Create an account</ButtonLink>
          </div>
        </div>
      </div>
    );
  if (!quote) return <Spinner label="Preparing checkout" />;
  if (quote.lines.length === 0 && !pending)
    return (
      <div className="container-page">
        <EmptyState icon={<LuTruck />} title="Nothing to check out" body="Your bag is empty. Add something you love and come back." action={<Button onClick={() => navigate('/shop')}>Browse the shop</Button>} />
      </div>
    );

  const codBlocked = quote.total > 10000;

  const submitContact = (e: FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) er.email = 'Enter a valid email for your order updates.';
    if (!/^[6-9]\d{9}$/.test(phone.replace(/\D/g, '').slice(-10))) er.phone = 'Enter a 10-digit Indian mobile number.';
    setContactErr(er);
    if (!Object.keys(er).length) setStep(2);
  };
  const submitAddress = (e: FormEvent) => {
    e.preventDefault();
    if (!address) return;
    const er = validateAddress(address);
    setAddrErr(er);
    if (!Object.keys(er).length) setStep(3);
  };

  const finish = (r: PaymentResult) => {
    setPending(null);
    if (r.status === 'paid' || r.status === 'cod') {
      if (buyNowLine) clearBuyNow();
      else cart.clear();
      void api.me().then((u) => u && setUser(u));
      navigate(`/order-confirmed/${r.order.number}`);
    } else {
      setPayError('message' in r ? r.message : 'Payment failed. Please try again.');
      setPending({ order: r.order, intent: { provider: 'test', amount: r.order.total } });
    }
  };

  const startPayment = async (order: Order, intent: PaymentIntent) => {
    setPayError(null);
    if (intent.provider === 'cod') return finish({ status: 'cod', order });
    if (intent.provider === 'razorpay') {
      setPending({ order, intent });
      return finish(await collectRazorpay(order, intent));
    }
    setPending({ order, intent });
  };

  const placeOrder = async () => {
    if (!address) return;
    setPlacing(true);
    setPayError(null);
    try {
      const { order, payment } = await api.createOrder({
        lines, couponCode: couponCode || undefined, address, saveAddress: addressId === 'new' && saveAddr, email, phone, delivery, paymentMethod: method,
      });
      await startPayment(order, payment);
    } catch (e) {
      toast({ kind: 'error', text: e instanceof ApiError ? e.message : 'We could not place your order. Please try again.' });
    } finally {
      setPlacing(false);
    }
  };

  const retry = async () => {
    if (!pending) return;
    setPlacing(true);
    try {
      const { order, payment } = await api.retryPayment(pending.order.id);
      await startPayment(order, payment);
    } catch (e) {
      toast({ kind: 'error', text: (e as Error).message });
    } finally {
      setPlacing(false);
    }
  };

  return (
    <div className="container-page pt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-5xl">Checkout</h1>
        <p className="flex items-center gap-2 text-sm text-muted">
          <LuShieldCheck className="text-good" /> Secure, encrypted checkout
        </p>
      </div>
      {buyNowLine && (
        <p className="mt-3 text-sm text-ink-2">
          Buying one item directly. Your bag is untouched. <Link to="/cart" className="font-semibold text-accent underline underline-offset-2" onClick={() => clearBuyNow()}>Check out your bag instead</Link>
        </p>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_400px]">
        <div className="space-y-4">
          <Step n={1} title="Contact information" current={step} done={step > 1} onEdit={() => setStep(1)} summary={<>{email} · {phone}</>}>
            <form onSubmit={submitContact} className="grid gap-4 sm:grid-cols-2" noValidate>
              <TextField label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={contactErr.email} autoComplete="email" hint="Order confirmation and tracking go here." />
              <TextField label="Mobile number" value={phone} onChange={(e) => setPhone(e.target.value)} error={contactErr.phone} inputMode="tel" autoComplete="tel" hint="For delivery updates by SMS." />
              <div className="sm:col-span-2">
                <Button type="submit">Continue to shipping</Button>
              </div>
            </form>
          </Step>

          <Step n={2} title="Shipping address" current={step} done={step > 2} onEdit={() => setStep(2)} summary={address && <>{address.name}, {address.line1}{address.line2 ? `, ${address.line2}` : ''}, {address.city}, {address.state} {address.pincode}</>}>
            <form onSubmit={submitAddress} noValidate>
              {user.addresses.length > 0 && (
                <div className="mb-5 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Saved addresses">
                  {user.addresses.map((a) => (
                    <label key={a.id} className={cn('cursor-pointer rounded-lg border p-4 text-sm', addressId === a.id ? 'border-ink ring-1 ring-ink' : 'border-line hover:border-ink/40')}>
                      <input type="radio" name="addr" className="sr-only" checked={addressId === a.id} onChange={() => setAddressId(a.id)} />
                      <span className="flex items-center gap-2 font-semibold">
                        {a.name} <Badge>{a.label}</Badge>
                      </span>
                      <span className="mt-1 block text-ink-2">
                        {a.line1}
                        {a.line2 ? `, ${a.line2}` : ''}, {a.city}, {a.state} {a.pincode}
                      </span>
                      <span className="mt-1 block text-muted">{a.phone}</span>
                    </label>
                  ))}
                  <label className={cn('flex cursor-pointer items-center justify-center rounded-lg border border-dashed p-4 text-sm font-semibold', addressId === 'new' ? 'border-ink ring-1 ring-ink' : 'border-line text-ink-2 hover:border-ink/40')}>
                    <input type="radio" name="addr" className="sr-only" checked={addressId === 'new'} onChange={() => setAddressId('new')} />+ Deliver to a new address
                  </label>
                </div>
              )}
              {addressId === 'new' && (
                <>
                  <AddressForm value={draft} onChange={setDraft} errors={addrErr} />
                  <div className="mt-4">
                    <Checkbox label="Save this address to my account" checked={saveAddr} onChange={setSaveAddr} />
                  </div>
                </>
              )}
              {addressId !== 'new' && Object.keys(addrErr).length > 0 && <p className="text-sm text-bad">This saved address is incomplete. Edit it in your account or add a new one.</p>}
              <Button type="submit" className="mt-5">
                Continue to delivery
              </Button>
            </form>
          </Step>

          <Step n={3} title="Delivery options" current={step} done={step > 3} onEdit={() => setStep(3)} summary={delivery === 'express' ? `Express · ${deliveryWindow(DELIVERY_WINDOWS.express)}` : `Standard · ${deliveryWindow(DELIVERY_WINDOWS.standard)}`}>
            <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Delivery speed">
              {([
                ['standard', LuTruck, 'Standard delivery', deliveryWindow(DELIVERY_WINDOWS.standard), quote.subtotal - quote.discount >= 999 ? 'Free' : inr(99)],
                ['express', LuZap, 'Express delivery', deliveryWindow(DELIVERY_WINDOWS.express), `+${inr(EXPRESS_SURCHARGE)}`],
              ] as const).map(([id, Icon, label, eta, price]) => (
                <label key={id} className={cn('flex cursor-pointer gap-3 rounded-lg border p-4', delivery === id ? 'border-ink ring-1 ring-ink' : 'border-line hover:border-ink/40')}>
                  <input type="radio" name="delivery" className="sr-only" checked={delivery === id} onChange={() => setDelivery(id)} />
                  <Icon size={20} className="mt-0.5 shrink-0 text-accent" />
                  <span className="flex-1">
                    <span className="flex justify-between font-semibold">
                      {label} <span className="tnum">{price}</span>
                    </span>
                    <span className="mt-0.5 block text-sm text-muted">Arrives {eta}</span>
                  </span>
                </label>
              ))}
            </div>
            <Button className="mt-5" onClick={() => setStep(4)}>
              Continue to payment
            </Button>
          </Step>

          <Step n={4} title="Payment method" current={step} done={step > 4} onEdit={() => setStep(4)} summary={PAYMENT_LABELS[method]}>
            <div className="grid gap-2.5" role="radiogroup" aria-label="Payment method">
              {PAY_OPTIONS.map(({ id, icon: Icon, hint }) => {
                const disabled = id === 'cod' && codBlocked;
                return (
                  <label key={id} className={cn('flex items-center gap-3 rounded-lg border p-4', disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer', method === id ? 'border-ink ring-1 ring-ink' : 'border-line hover:border-ink/40')}>
                    <input type="radio" name="pay" className="size-4 accent-[var(--accent)]" checked={method === id} disabled={disabled} onChange={() => setMethod(id)} />
                    <Icon size={20} className="shrink-0 text-ink-2" />
                    <span>
                      <span className="block font-semibold">{PAYMENT_LABELS[id]}</span>
                      <span className="block text-sm text-muted">{disabled ? 'Not available for orders over ₹10,000.' : hint}</span>
                    </span>
                  </label>
                );
              })}
            </div>
            <Button className="mt-5" onClick={() => setStep(5)}>
              Review order
            </Button>
          </Step>

          <Step n={5} title="Review and place order" current={step} done={false} onEdit={() => setStep(5)}>
            <div className="divide-y divide-line">
              {quote.lines.map((l) => (
                <CartLineRow key={l.key} line={l} compact />
              ))}
            </div>
            <dl className="mt-4 grid gap-3 rounded-lg bg-sunken p-4 text-sm sm:grid-cols-3">
              <div><dt className="text-muted">Ship to</dt><dd className="mt-0.5 font-semibold">{address?.name}, {address?.city} {address?.pincode}</dd></div>
              <div><dt className="text-muted">Delivery</dt><dd className="mt-0.5 font-semibold capitalize">{delivery}</dd></div>
              <div><dt className="text-muted">Payment</dt><dd className="mt-0.5 font-semibold">{PAYMENT_LABELS[method]}</dd></div>
            </dl>
            {quote.lines.some((l) => l.error) && <p className="mt-4 rounded-lg bg-bad-soft p-3 text-sm text-bad">Some items are no longer available in that quantity. Return to your bag to adjust them.</p>}
            {payError && (
              <div className="mt-4 rounded-lg border border-bad/30 bg-bad-soft p-4 text-sm">
                <p className="font-semibold text-bad">{payError}</p>
                <p className="mt-1 text-ink-2">Order {pending?.order.number} is saved as awaiting payment. You have not been charged.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" onClick={retry} loading={placing}>Retry payment</Button>
                  <Button size="sm" variant="ghost" onClick={() => pending && navigate(`/account/orders/${pending.order.number}`)}>View order</Button>
                </div>
              </div>
            )}
            {!payError && (
              <Button block size="lg" className="mt-5" loading={placing} disabled={quote.lines.some((l) => l.error)} onClick={placeOrder}>
                <LuLock size={16} /> {method === 'cod' ? `Place order · ${inr(quote.total)}` : `Pay ${inr(quote.total)}`}
              </Button>
            )}
            <p className="mt-3 text-center text-[0.78rem] text-muted">
              By placing this order you agree to our <Link to="/policy/terms" className="underline">terms</Link> and <Link to="/policy/returns" className="underline">return policy</Link>.
            </p>
          </Step>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-xl border border-line bg-surface p-6">
            <h2 className="text-lg font-bold">Order summary</h2>
            <div className="mt-2 max-h-72 divide-y divide-line overflow-y-auto">
              {quote.lines.map((l) => (
                <CartLineRow key={l.key} line={l} compact />
              ))}
            </div>
            <div className="mt-4 border-t border-line pt-5">
              <CouponBox
                code={couponCode}
                quote={quote}
                onApply={async (c) => {
                  if (!buyNowLine) return cart.applyCoupon(c);
                  const q = await api.quote(lines, c, delivery);
                  if (q.coupon?.applied) setLocalCoupon(q.coupon.code);
                  return q;
                }}
                onRemove={() => (buyNowLine ? setLocalCoupon('') : cart.removeCoupon())}
              />
            </div>
            <div className="mt-5">
              <TotalsTable quote={quote} />
            </div>
          </div>
          <ul className="mt-4 space-y-2 px-1 text-[0.82rem] text-muted">
            <li className="flex items-center gap-2"><LuShieldCheck size={15} className="text-good" /> Payments processed by an RBI-authorised gateway</li>
            <li className="flex items-center gap-2"><LuTruck size={15} /> Free returns within 7 days of delivery</li>
          </ul>
        </aside>
      </div>

      {pending?.intent.provider === 'test' && !payError && <TestGateway order={pending.order} amount={pending.order.total} onResult={finish} />}
    </div>
  );
}
