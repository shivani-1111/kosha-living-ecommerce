import { LuArrowLeft, LuLock, LuShieldCheck, LuShoppingBag } from 'react-icons/lu';
import { api, isDemo } from '../api';
import { useAsync, useDocumentTitle } from '../lib/hooks';
import { Link, useRouter } from '../lib/router';
import { useCart } from '../store/cart';
import { useToast } from '../store/toast';
import { Button, EmptyState, Spinner } from '../components/ui';
import { CartLineRow, CouponBox, FreeShippingMeter, TotalsTable } from '../components/cart/CartParts';
import { ProductCard } from '../components/product/ProductCard';
import { clearBuyNow } from './checkout/buyNow';

export default function CartPage() {
  useDocumentTitle('Your bag');
  const cart = useCart();
  const toast = useToast();
  const { navigate } = useRouter();
  const q = cart.quote;
  const recs = useAsync(() => api.home().then((h) => [...h.popular, ...h.featured].filter((p, i, a) => a.findIndex((x) => x.id === p.id) === i)), []);

  if (!q) return <Spinner label="Loading your bag" />;
  if (q.lines.length === 0)
    return (
      <div className="container-page">
        <EmptyState icon={<LuShoppingBag />} title="Your bag is empty" body="Looks like you have not added anything yet. Our bestsellers are a good place to start." action={<Button size="lg" onClick={() => navigate('/shop')}>Start shopping</Button>} />
        {recs.data && (
          <section className="mt-6">
            <h2 className="mb-6 font-display text-3xl">Customer favourites</h2>
            <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4">{recs.data.slice(0, 4).map((p) => <ProductCard key={p.id} product={p} />)}</div>
          </section>
        )}
      </div>
    );

  const blocked = q.lines.some((l) => l.error);
  return (
    <div className="container-page pt-8">
      <h1 className="font-display text-5xl">Your bag</h1>
      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_380px]">
        <div>
          <FreeShippingMeter quote={q} />
          <div className="mt-2 divide-y divide-line border-b border-line">
            {q.lines.map((l) => (
              <CartLineRow
                key={l.key}
                line={l}
                onQty={(n) => cart.setQty(l.key, n)}
                onRemove={() => {
                  cart.remove(l.key);
                  toast({ kind: 'info', text: `Removed ${l.name}`, action: { label: 'Undo', onClick: () => cart.add(l.productId, l.variantId, l.qty) } });
                }}
              />
            ))}
          </div>
          <Link to="/shop" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold">
            <LuArrowLeft size={16} /> Continue shopping
          </Link>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-xl border border-line bg-surface p-6">
            <h2 className="text-lg font-bold">Order summary</h2>
            <div className="mt-5">
              <CouponBox code={cart.couponCode} quote={q} onApply={cart.applyCoupon} onRemove={cart.removeCoupon} />
            </div>
            <div className="mt-6">
              <TotalsTable quote={q} />
            </div>
            {blocked && <p className="mt-4 rounded-lg bg-bad-soft p-3 text-sm text-bad">Some items are unavailable in the quantity you chose. Adjust them to continue.</p>}
            <Button
              block
              size="lg"
              className="mt-6"
              disabled={blocked}
              onClick={() => {
                clearBuyNow();
                navigate('/checkout');
              }}
            >
              <LuLock size={16} /> Proceed to checkout
            </Button>
            <p className="mt-4 flex items-center justify-center gap-2 text-[0.8rem] text-muted">
              <LuShieldCheck size={15} /> Encrypted, PCI-DSS compliant payments
            </p>
          </div>
          {isDemo && <p className="mt-4 px-1 text-[0.8rem] text-muted">Demo codes: <strong>WELCOME10</strong> for 10% off orders over ₹999, or <strong>FESTIVE300</strong> on orders over ₹2,999.</p>}
        </aside>
      </div>
    </div>
  );
}
