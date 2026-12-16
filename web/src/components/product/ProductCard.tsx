import { DEMAND_LABELS, type Product } from '@shared/types';
import { LuHeart, LuShoppingBag } from 'react-icons/lu';
import { Link, useRouter } from '../../lib/router';
import { cn, inr } from '../../lib/format';
import { useCart } from '../../store/cart';
import { useWishlist } from '../../store/wishlist';
import { useToast } from '../../store/toast';
import { startBuyNow } from '../../pages/checkout/buyNow';
import { Badge, Price, Stars } from '../ui';
import { ProductImageView } from './Photo';

export function StockNote({ product, compact }: { product: Product; compact?: boolean }) {
  if (product.stock <= 0) return <span className="text-[0.78rem] font-medium text-bad">Out of stock</span>;
  if (product.stock <= product.lowStockThreshold) return <span className="text-[0.78rem] font-medium text-warn">Only {product.stock} left</span>;
  return compact ? null : <span className="text-[0.78rem] text-good">In stock</span>;
}

export function WishButton({ product, className }: { product: Product; className?: string }) {
  const wish = useWishlist();
  const toast = useToast();
  const on = wish.has(product.id);
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        const added = wish.toggle(product.id);
        toast({ kind: 'success', text: added ? `Saved ${product.name} to your wishlist` : 'Removed from your wishlist' });
      }}
      aria-pressed={on}
      aria-label={on ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
      className={cn('flex size-9 items-center justify-center rounded-full bg-surface/95 shadow-sm backdrop-blur transition hover:text-ink', on ? 'text-sale' : 'text-ink-2', className)}
    >
      <LuHeart fill={on ? 'currentColor' : 'none'} size={17} />
    </button>
  );
}

export function useAddToCart() {
  const cart = useCart();
  const toast = useToast();
  return (product: Product, variantId: string | null = null, qty = 1) => {
    const needsVariant = product.variant && !variantId;
    const vid = needsVariant ? product.variant!.options.find((o) => o.stock > 0)?.id ?? null : variantId;
    cart.add(product.id, vid, qty);
    const label = vid ? product.variant!.options.find((o) => o.id === vid)?.label : null;
    toast({ kind: 'success', text: `Added ${product.name}${label ? ` (${label})` : ''} to your bag`, action: { label: 'View bag', onClick: () => cart.setDrawerOpen(true) } });
  };
}

function CardImages({ product }: { product: Product }) {
  const [a, b] = product.images;
  return (
    <>
      <ProductImageView image={a} alt={product.name} className="card-img" sizes="(min-width: 1024px) 25vw, 50vw" />
      {b && (
        <span className="absolute inset-0 opacity-0 transition-opacity duration-700 group-hover:opacity-100" aria-hidden="true">
          <ProductImageView image={b} alt="" className="card-img" sizes="(min-width: 1024px) 25vw, 50vw" />
        </span>
      )}
    </>
  );
}

export function ProductCard({ product, layout = 'grid' }: { product: Product; layout?: 'grid' | 'list'; priority?: boolean }) {
  const addToCart = useAddToCart();
  const { navigate } = useRouter();
  const out = product.stock <= 0;
  const buyNow = () => {
    const vid = product.variant?.options.find((o) => o.stock > 0)?.id ?? null;
    startBuyNow({ productId: product.id, variantId: vid, qty: 1 });
    navigate('/checkout');
  };

  const actions = (
    <div className="mt-auto grid grid-cols-2 gap-2 pt-4">
      <button
        type="button"
        disabled={out}
        onClick={() => addToCart(product)}
        className="inline-flex h-10 items-center justify-center gap-1.5 rounded-sm border border-ink/80 text-[0.66rem] font-medium tracking-[0.16em] uppercase transition-colors hover:bg-ink hover:text-bg disabled:cursor-not-allowed disabled:opacity-35"
      >
        <LuShoppingBag size={14} /> Add to bag
      </button>
      <button
        type="button"
        disabled={out}
        onClick={buyNow}
        className="inline-flex h-10 items-center justify-center rounded-sm bg-accent text-[0.66rem] font-medium tracking-[0.16em] text-accent-ink uppercase transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-35"
      >
        Buy now
      </button>
    </div>
  );

  const badges = (
    <div className="pointer-events-none absolute top-3 right-14 left-3 flex flex-col items-start gap-1.5">
      {out ? <Badge tone="ink">Sold out</Badge> : product.isNew ? <Badge tone="image">New</Badge> : null}
      {!out && product.bestSeller && <Badge tone="image">Bestseller</Badge>}
      {!out && !product.bestSeller && product.demandTag && <Badge tone="image" className="max-w-full truncate">{product.demandTag === 'trending' ? 'Trending' : DEMAND_LABELS[product.demandTag]}</Badge>}
      {!out && product.mrp > product.price && <Badge tone="image">{Math.round(((product.mrp - product.price) / product.mrp) * 100)}% off</Badge>}
    </div>
  );

  if (layout === 'list') {
    return (
      <article className="group grid grid-cols-[120px_1fr] gap-5 border-b border-line pb-6 sm:grid-cols-[200px_1fr] sm:gap-8">
        <Link to={`/product/${product.slug}`} className="relative block aspect-[4/5] overflow-hidden rounded-sm bg-sunken">
          <CardImages product={product} />
          {badges}
        </Link>
        <div className="flex min-w-0 flex-col py-1">
          <div className="flex items-start justify-between gap-3">
            <Link to={`/product/${product.slug}`} className="font-display text-[1.7rem] leading-tight hover:text-accent">
              {product.name}
            </Link>
            <WishButton product={product} className="shrink-0 border border-line shadow-none" />
          </div>
          <p className="mt-1.5 line-clamp-2 max-w-xl text-[0.92rem] text-ink-2">{product.shortDescription}</p>
          {product.reviewCount > 0 && (
            <div className="mt-2 flex items-center gap-2 text-[0.8rem] text-muted">
              <Stars value={product.rating} size={12} /> {product.rating.toFixed(1)} · {product.reviewCount} reviews
            </div>
          )}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <Price price={product.price} mrp={product.mrp} />
            <StockNote product={product} />
          </div>
          <div className="max-w-sm">{actions}</div>
        </div>
      </article>
    );
  }

  return (
    <article className="group flex flex-col">
      <div className="relative overflow-hidden rounded-sm bg-sunken">
        <Link to={`/product/${product.slug}`} className="relative block aspect-[4/5]" aria-label={product.name}>
          <CardImages product={product} />
        </Link>
        {badges}
        <WishButton product={product} className="absolute top-3 right-3 opacity-90 transition-opacity lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100" />
      </div>
      <div className="flex flex-1 flex-col pt-4">
        <div className="flex items-start justify-between gap-3">
          <Link to={`/product/${product.slug}`} className="text-[0.98rem] leading-snug font-medium hover:text-accent">
            {product.name}
          </Link>
          <span className="shrink-0 pt-0.5">
            <Price price={product.price} size="sm" />
          </span>
        </div>
        <p className="mt-1 line-clamp-1 text-[0.85rem] text-muted">{product.shortDescription}</p>
        <div className="mt-2 flex items-center justify-between gap-2 text-[0.78rem]">
          {product.reviewCount > 0 ? (
            <span className="flex items-center gap-1.5 text-muted">
              <Stars value={product.rating} size={11} />
              <span className="tnum">({product.reviewCount})</span>
            </span>
          ) : (
            <span className="text-muted">No reviews yet</span>
          )}
          <span className="flex items-center gap-2">
            {product.mrp > product.price && <s className="tnum text-muted">{inr(product.mrp)}</s>}
            <StockNote product={product} compact />
          </span>
        </div>
        {actions}
      </div>
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <div className="skeleton aspect-[4/5] rounded-sm" />
      <div className="skeleton h-4 w-2/3 rounded" />
      <div className="skeleton h-3 w-full rounded" />
      <div className="skeleton h-10 w-full rounded-sm" />
    </div>
  );
}
