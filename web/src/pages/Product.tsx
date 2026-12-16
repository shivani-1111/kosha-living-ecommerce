import { useEffect, useMemo, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { LuArrowUpRight, LuBadgeCheck, LuChevronDown, LuHeart, LuImagePlus, LuLock, LuRotateCcw, LuShieldCheck, LuShoppingBag, LuTruck, LuX } from 'react-icons/lu';
import { DEMAND_LABELS, type Marketplace, type Product, type Review } from '@shared/types';
import { discountPercent, unitPriceFor } from '@shared/pricing';
import { api, ApiError } from '../api';
import { useAsync, useDocumentTitle } from '../lib/hooks';
import { Link, useRouter } from '../lib/router';
import { cn, inr, shortDate } from '../lib/format';
import { Badge, Button, EmptyState, ErrorState, Modal, Price, QtyStepper, Spinner, StarInput, Stars, TextArea, TextField } from '../components/ui';
import { ProductImageView } from '../components/product/Photo';
import { ProductCard, StockNote, useAddToCart } from '../components/product/ProductCard';
import { useWishlist, recentlyViewed } from '../store/wishlist';
import { useToast } from '../store/toast';
import { useAuth } from '../store/auth';
import { startBuyNow } from './checkout/buyNow';

const MARKET_STYLE: Record<Marketplace, string> = {
  amazon: 'Amazon',
  flipkart: 'Flipkart',
  meesho: 'Meesho',
  other: 'Marketplace',
};

function Accordion({ title, children, defaultOpen }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(!!defaultOpen);
  return (
    <div className="border-b border-line">
      <button className="flex w-full items-center justify-between py-4 text-left font-semibold" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {title}
        <LuChevronDown className={cn('transition-transform', open && 'rotate-180')} />
      </button>
      {open && <div className="pb-5 text-[0.95rem] leading-relaxed text-ink-2">{children}</div>}
    </div>
  );
}

function Gallery({ product }: { product: Product }) {
  const [idx, setIdx] = useState(0);
  const [zoom, setZoom] = useState(false);
  useEffect(() => setIdx(0), [product.id]);
  const imgs = product.images.length ? product.images : [null];
  return (
    <div className="flex flex-col gap-3">
    <div className="flex flex-col-reverse gap-3 lg:flex-row">
      <div className="scrollbar-none flex gap-3 overflow-x-auto lg:flex-col" role="tablist" aria-label="Product images">
        {imgs.map((im, i) => (
          <button key={im?.id ?? i} role="tab" aria-selected={i === idx} aria-label={`Image ${i + 1}`} onClick={() => setIdx(i)} className={cn('h-24 w-[76px] shrink-0 overflow-hidden rounded-lg border-2 transition', i === idx ? 'border-ink' : 'border-transparent opacity-75 hover:opacity-100')}>
            <ProductImageView image={im} alt="" />
          </button>
        ))}
      </div>
      <button className="relative aspect-[4/5] flex-1 overflow-hidden rounded-xl bg-sunken" onClick={() => setZoom(true)} aria-label="Enlarge image">
        <ProductImageView image={imgs[idx]} alt={product.name} />
        {discountPercent(product.price, product.mrp) > 0 && (
          <span className="absolute top-4 left-4">
            <Badge tone="sale">{discountPercent(product.price, product.mrp)}% off</Badge>
          </span>
        )}
      </button>
      <Modal open={zoom} onClose={() => setZoom(false)} title={product.name} wide>
        <div className="mx-auto aspect-[4/5] max-h-[70vh] overflow-hidden rounded-lg">
          <ProductImageView image={imgs[idx]} alt={product.name} />
        </div>
      </Modal>
      </div>
      {product.photoSource === 'stock' && (
        <p className="text-[0.75rem] text-muted lg:pl-[88px]">Representative photograph (licensed stock image). The item you receive may differ slightly in colour and detail.</p>
      )}
    </div>
  );
}

function ReviewsSection({ product, onChanged }: { product: Product; onChanged: () => void }) {
  const { user } = useAuth();
  const reviews = useAsync(() => api.productReviews(product.id), [product.id]);
  const elig = useAsync(() => api.reviewEligibility(product.id), [product.id, user?.id]);
  const [open, setOpen] = useState(false);
  const { navigate } = useRouter();
  const dist = useMemo(() => {
    const d = [0, 0, 0, 0, 0];
    reviews.data?.forEach((r) => d[r.rating - 1]++);
    return d.reverse();
  }, [reviews.data]);
  const total = reviews.data?.length ?? 0;

  return (
    <section className="mt-20" id="reviews" aria-labelledby="reviews-h">
      <div className="grid gap-10 lg:grid-cols-[320px_1fr]">
        <div>
          <h2 id="reviews-h" className="font-display text-4xl">Customer reviews</h2>
          {total > 0 ? (
            <>
              <div className="mt-4 flex items-center gap-3">
                <span className="tnum text-5xl font-bold">{product.rating.toFixed(1)}</span>
                <div>
                  <Stars value={product.rating} size={18} />
                  <p className="text-sm text-muted">Based on {total} reviews</p>
                </div>
              </div>
              <ul className="mt-5 space-y-1.5">
                {dist.map((n, i) => (
                  <li key={i} className="flex items-center gap-3 text-sm">
                    <span className="tnum w-10 text-muted">{5 - i} star</span>
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-sunken">
                      <span className="block h-full rounded-full bg-brass" style={{ width: `${total ? (n / total) * 100 : 0}%` }} />
                    </span>
                    <span className="tnum w-6 text-right text-muted">{n}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="mt-3 text-ink-2">No reviews yet. Bought this piece? Tell others what you think.</p>
          )}
          <div className="mt-6">
            {elig.data?.signedIn ? (
              <Button variant="outline" onClick={() => setOpen(true)}>
                {elig.data.existing ? 'Edit your review' : 'Write a review'}
              </Button>
            ) : (
              <Button variant="outline" onClick={() => navigate(`/login?next=/product/${product.slug}`)}>
                Sign in to write a review
              </Button>
            )}
            {elig.data?.existing?.status === 'pending' && <p className="mt-2 text-[0.82rem] text-warn">Your review is awaiting moderation.</p>}
            {elig.data?.signedIn && !elig.data.verified && <p className="mt-2 text-[0.82rem] text-muted">Reviews from customers who bought this piece get a Verified buyer badge.</p>}
          </div>
        </div>
        <div className="divide-y divide-line">
          {reviews.loading && <Spinner label="Loading reviews" />}
          {reviews.data?.map((r) => <ReviewItem key={r.id} r={r} />)}
        </div>
      </div>
      {open && (
        <ReviewForm
          product={product}
          existing={elig.data?.existing ?? null}
          verified={!!elig.data?.verified}
          onClose={() => setOpen(false)}
          onDone={() => {
            setOpen(false);
            elig.reload();
            reviews.reload();
            onChanged();
          }}
        />
      )}
    </section>
  );
}

function ReviewItem({ r }: { r: Review }) {
  return (
    <article className="py-6 first:pt-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Stars value={r.rating} />
        <h3 className="font-bold">{r.title}</h3>
      </div>
      <p className="mt-2 max-w-2xl leading-relaxed text-ink-2">{r.body}</p>
      {r.images.length > 0 && (
        <div className="mt-3 flex gap-2">
          {r.images.map((src, i) => (
            <img key={i} src={src} alt={`Photo ${i + 1} from ${r.author}`} className="size-20 rounded-lg object-cover" />
          ))}
        </div>
      )}
      <p className="mt-3 text-sm text-muted">
        <span className="font-semibold text-ink">{r.author}</span>
        {r.verified && (
          <span className="ml-2 inline-flex items-center gap-1 text-good">
            <LuBadgeCheck size={14} /> Verified buyer
          </span>
        )}
        <span className="ml-2">· {shortDate(r.createdAt)}</span>
      </p>
    </article>
  );
}

function ReviewForm({ product, existing, verified, onClose, onDone }: { product: Product; existing: Review | null; verified: boolean; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [title, setTitle] = useState(existing?.title ?? '');
  const [body, setBody] = useState(existing?.body ?? '');
  const [images, setImages] = useState<string[]>(existing?.images ?? []);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const addImages = async (files: FileList | null) => {
    if (!files) return;
    try {
      const urls: string[] = [];
      for (const f of [...files].slice(0, 3 - images.length)) urls.push(await api.uploadReviewImage(f));
      setImages((im) => [...im, ...urls].slice(0, 3));
    } catch (err) {
      toast({ kind: 'error', text: err instanceof ApiError ? err.message : 'Only JPG, PNG or WebP images can be attached.' });
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!rating) errs.rating = 'Choose a star rating.';
    if (title.trim().length < 3) errs.title = 'Add a short headline (at least 3 characters).';
    if (body.trim().length < 20) errs.body = 'Tell us a little more (at least 20 characters).';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      await api.submitReview(product.id, { rating, title: title.trim(), body: body.trim(), images });
      toast({ kind: 'success', text: 'Thanks! Your review will appear once our team has checked it.' });
      onDone();
    } catch (err) {
      toast({ kind: 'error', text: err instanceof ApiError ? err.message : 'Could not save your review.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={existing ? 'Edit your review' : `Review ${product.name}`}>
      <form onSubmit={submit} className="space-y-5" noValidate>
        {verified && (
          <p className="flex items-center gap-2 rounded-lg bg-good-soft px-3 py-2 text-sm text-good">
            <LuBadgeCheck /> Your review will show a Verified buyer badge.
          </p>
        )}
        <div>
          <p className="mb-1.5 text-sm font-semibold text-ink-2">Your rating</p>
          <StarInput value={rating} onChange={setRating} />
          {errors.rating && <p className="mt-1 text-[0.8rem] text-bad">{errors.rating}</p>}
        </div>
        <TextField label="Headline" value={title} onChange={(e) => setTitle(e.target.value)} error={errors.title} maxLength={80} placeholder="What stood out?" />
        <TextArea label="Your review" value={body} onChange={(e) => setBody(e.target.value)} error={errors.body} maxLength={1200} placeholder="How does it look, feel and hold up?" />
        <div>
          <p className="mb-1.5 text-sm font-semibold text-ink-2">
            Photos <span className="font-normal text-muted">(optional, up to 3)</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {images.map((src, i) => (
              <div key={i} className="relative">
                <img src={src} alt="" className="size-20 rounded-lg object-cover" />
                <button type="button" onClick={() => setImages((im) => im.filter((_, j) => j !== i))} className="absolute -top-2 -right-2 rounded-full bg-ink p-1 text-bg" aria-label="Remove photo">
                  <LuX size={12} />
                </button>
              </div>
            ))}
            {images.length < 3 && (
              <label className="flex size-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-line text-xs text-muted hover:border-ink">
                <LuImagePlus size={18} /> Add
                <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => addImages(e.target.files)} />
              </label>
            )}
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={busy}>
            Submit review
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default function ProductPage({ slug }: { slug: string }) {
  const { data, loading, error, reload } = useAsync(() => api.product(slug), [slug]);
  const product = data?.product;
  useDocumentTitle(product?.name ?? '');
  const [variantId, setVariantId] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const addToCart = useAddToCart();
  const wish = useWishlist();
  const toast = useToast();
  const { navigate } = useRouter();
  const recent = useAsync(() => api.productsByIds(recentlyViewed.get().filter((x) => x !== product?.id).slice(0, 4)), [product?.id]);

  useEffect(() => {
    if (!product) return;
    setVariantId(product.variant?.options.find((o) => o.stock > 0)?.id ?? product.variant?.options[0]?.id ?? null);
    setQty(1);
    recentlyViewed.push(product.id);
  }, [product?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading && !data) return <Spinner label="Loading product" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!product)
    return (
      <EmptyState icon={<LuShoppingBag />} title="This product is not available" body="It may have been renamed or retired. Browse the shop to find something similar." action={<Button onClick={() => navigate('/shop')}>Browse the shop</Button>} />
    );

  const u = unitPriceFor(product, variantId);
  const out = u.stock <= 0;
  const maxQty = Math.max(1, Math.min(10, u.stock));
  const onWish = wish.has(product.id);

  const buyNow = () => {
    startBuyNow({ productId: product.id, variantId, qty });
    navigate('/checkout');
  };

  return (
    <div className="container-page pt-6">
      <nav className="text-sm text-muted" aria-label="Breadcrumb">
        <Link to="/" className="hover:text-ink">Home</Link> / <Link to="/shop" className="hover:text-ink">Shop</Link>
        {data?.category && (
          <>
            {' '}/ <Link to={`/category/${data.category.slug}`} className="hover:text-ink">{data.category.name}</Link>
          </>
        )}
      </nav>

      <div className="mt-6 grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-14">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <Gallery product={product} />
        </div>

        <div>
          <div className="flex flex-wrap gap-2">
            {product.isNew && <Badge tone="accent">New arrival</Badge>}
            {product.bestSeller && <Badge>Bestseller</Badge>}
            {product.demandTag && <Badge tone="outline">{DEMAND_LABELS[product.demandTag]}</Badge>}
          </div>
          <h1 className="mt-3 font-display text-[2.6rem] leading-[1.02] sm:text-5xl">{product.name}</h1>
          <p className="mt-3 text-[1.05rem] text-ink-2">{product.shortDescription}</p>
          {product.reviewCount > 0 && (
            <a href="#reviews" onClick={(e) => { e.preventDefault(); document.getElementById('reviews')?.scrollIntoView({ behavior: 'smooth' }); }} className="mt-3 inline-flex items-center gap-2 text-sm">
              <Stars value={product.rating} />
              <span className="tnum font-semibold">{product.rating.toFixed(1)}</span>
              <span className="text-muted underline underline-offset-2">{product.reviewCount} reviews</span>
            </a>
          )}

          {product.demandTag && product.demandNote && (
            <p className="mt-4 border-l-2 border-champagne pl-3 text-[0.85rem] leading-relaxed text-ink-2">
              <span className="font-medium text-ink">Why it's {product.demandTag === 'popular' ? 'popular' : 'trending'}: </span>
              {product.demandNote}{' '}
              <Link to="/about#how-we-choose" className="text-muted underline underline-offset-2 hover:text-ink">How we label products</Link>
            </p>
          )}

          <div className="mt-6 border-t border-line pt-6">
            <Price price={u.price} mrp={u.mrp} size="lg" />
            <p className="mt-1 text-[0.82rem] text-muted">MRP inclusive of all taxes ({product.taxRate}% GST)</p>
          </div>

          {product.variant && (
            <fieldset className="mt-6">
              <legend className="mb-2.5 text-sm font-semibold">
                {product.variant.name}: <span className="font-normal text-ink-2">{product.variant.options.find((o) => o.id === variantId)?.label}</span>
              </legend>
              <div className="flex flex-wrap gap-2">
                {product.variant.options.map((o) => (
                  <button
                    key={o.id}
                    onClick={() => {
                      setVariantId(o.id);
                      setQty(1);
                    }}
                    aria-pressed={variantId === o.id}
                    disabled={o.stock <= 0}
                    className={cn('rounded-sm border px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:line-through disabled:opacity-40', variantId === o.id ? 'border-ink bg-ink text-bg' : 'border-line hover:border-ink')}
                  >
                    {o.label}
                    {o.priceDelta > 0 && <span className="ml-1 font-normal opacity-75">+{inr(o.priceDelta)}</span>}
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          <div className="mt-6 flex items-center gap-4">
            <QtyStepper value={qty} onChange={setQty} max={maxQty} />
            {out ? <span className="text-sm font-semibold text-bad">Out of stock</span> : u.stock <= product.lowStockThreshold ? <span className="text-sm font-semibold text-warn">Only {u.stock} left, order soon</span> : <StockNote product={product} />}
          </div>

          <div className="mt-5 grid grid-cols-[1fr_1fr_auto] gap-2.5">
            <Button size="lg" variant="outline" disabled={out} onClick={() => addToCart(product, variantId, qty)}>
              <LuShoppingBag size={17} /> Add to bag
            </Button>
            <Button size="lg" disabled={out} onClick={buyNow}>
              Buy now
            </Button>
            <button
              onClick={() => {
                const added = wish.toggle(product.id);
                toast({ kind: 'success', text: added ? 'Saved to your wishlist' : 'Removed from your wishlist' });
              }}
              aria-pressed={onWish}
              aria-label={onWish ? 'Remove from wishlist' : 'Save to wishlist'}
              className={cn('flex size-13 items-center justify-center rounded-full border border-line hover:border-ink', onWish && 'text-sale')}
            >
              <LuHeart size={20} fill={onWish ? 'currentColor' : 'none'} />
            </button>
          </div>

          <ul className="mt-6 grid gap-3 rounded-xl bg-sunken p-4 text-sm sm:grid-cols-3">
            <li className="flex items-center gap-2"><LuTruck size={17} className="shrink-0 text-accent" /> Free shipping over ₹999</li>
            <li className="flex items-center gap-2"><LuRotateCcw size={17} className="shrink-0 text-accent" /> 7-day easy returns</li>
            <li className="flex items-center gap-2"><LuLock size={17} className="shrink-0 text-accent" /> Secure checkout</li>
          </ul>

          {product.marketplaceLinks.length > 0 && (
            <div className="mt-6">
              <p className="mb-2.5 text-sm font-semibold">Also available on</p>
              <div className="flex flex-wrap gap-2">
                {product.marketplaceLinks.map((m) => (
                  <a key={m.id} href={m.url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1.5 rounded-sm border border-line bg-surface px-4 py-2 text-sm font-semibold hover:border-ink">
                    Buy on {m.label || MARKET_STYLE[m.marketplace]} <LuArrowUpRight size={14} />
                  </a>
                ))}
              </div>
              <p className="mt-2 text-[0.78rem] text-muted">Opens the marketplace in a new tab. Prices and offers there may differ.</p>
            </div>
          )}

          <div className="mt-8 border-t border-line">
            <Accordion title="Description" defaultOpen>
              <p>{product.description}</p>
              {product.benefits.length > 0 && (
                <ul className="mt-4 space-y-1.5">
                  {product.benefits.map((b) => (
                    <li key={b} className="flex gap-2"><LuShieldCheck size={17} className="mt-0.5 shrink-0 text-accent" /> {b}</li>
                  ))}
                </ul>
              )}
            </Accordion>
            <Accordion title="Features & specifications">
              <ul className="mb-4 list-disc space-y-1 pl-5">{product.features.map((f) => <li key={f}>{f}</li>)}</ul>
              <dl className="divide-y divide-line rounded-lg border border-line">
                <div className="grid grid-cols-[40%_1fr] gap-3 px-3 py-2"><dt className="text-muted">SKU</dt><dd className="font-mono text-[0.85rem]">{product.sku}</dd></div>
                {product.specs.map((s) => (
                  <div key={s.label} className="grid grid-cols-[40%_1fr] gap-3 px-3 py-2"><dt className="text-muted">{s.label}</dt><dd>{s.value}</dd></div>
                ))}
              </dl>
            </Accordion>
            <Accordion title="Materials & care">
              <p><strong className="text-ink">Materials:</strong> {product.materials}</p>
              {product.care && <p className="mt-2"><strong className="text-ink">Care:</strong> {product.care}</p>}
            </Accordion>
            <Accordion title="How to use">
              <p>{product.usage}</p>
            </Accordion>
            <Accordion title="Shipping information">
              <p>Orders are packed within 1 working day. Standard delivery takes 2 to 5 working days in metros and up to 8 elsewhere. Express delivery (₹149) arrives in 1 to 3 working days in serviceable pincodes. Shipping is free on orders over ₹999, otherwise ₹99.</p>
              <Link to="/policy/shipping" className="mt-2 inline-block font-semibold text-accent underline underline-offset-2">Full shipping policy</Link>
            </Accordion>
            <Accordion title="Returns">
              <p>Return unused items in original packaging within 7 days of delivery for a full refund. Candles that have been lit and personalised items cannot be returned. Damaged in transit? Send us a photo within 48 hours and we will replace it free.</p>
              <Link to="/policy/returns" className="mt-2 inline-block font-semibold text-accent underline underline-offset-2">Full return policy</Link>
            </Accordion>
            <Accordion title="FAQs">
              <dl className="space-y-4">
                <div><dt className="font-semibold text-ink">Is every piece identical to the photos?</dt><dd className="mt-1">Handmade pieces vary slightly in colour and texture. That variation is part of the craft and not a defect.</dd></div>
                <div><dt className="font-semibold text-ink">Can I gift-wrap this?</dt><dd className="mt-1">Yes. Every order ships in a reusable cotton bag; add a gift note at checkout in the address line 2 field.</dd></div>
                <div><dt className="font-semibold text-ink">Do you ship outside India?</dt><dd className="mt-1">Not yet. We currently deliver to over 19,000 Indian pincodes.</dd></div>
              </dl>
            </Accordion>
          </div>
        </div>
      </div>

      <ReviewsSection product={product} onChanged={reload} />

      {data!.related.length > 0 && (
        <section className="mt-20">
          <h2 className="mb-8 font-display text-4xl">You may also like</h2>
          <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 lg:gap-x-6">
            {data!.related.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        </section>
      )}

      {recent.data && recent.data.length > 0 && (
        <section className="mt-20">
          <h2 className="mb-8 font-display text-4xl">Recently viewed</h2>
          <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 lg:gap-x-6">
            {recent.data.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        </section>
      )}

      {/* Mobile sticky purchase bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 p-3 backdrop-blur lg:hidden">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="tnum font-bold">{inr(u.price * qty)}</p>
            <p className="truncate text-xs text-muted">{product.name}</p>
          </div>
          <Button size="md" variant="outline" disabled={out} onClick={() => addToCart(product, variantId, qty)} aria-label="Add to bag">
            <LuShoppingBag size={17} />
          </Button>
          <Button size="md" disabled={out} onClick={buyNow}>
            Buy now
          </Button>
        </div>
      </div>
    </div>
  );
}
