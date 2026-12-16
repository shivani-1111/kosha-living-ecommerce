import { LuArrowRight, LuBadgeCheck, LuHeadphones, LuLeaf, LuRotateCcw, LuShieldCheck, LuTruck } from 'react-icons/lu';
import type { Product } from '@shared/types';
import { PHOTOS, pexels } from '@shared/seed';
import { api } from '../api';
import { useAsync, useDocumentTitle } from '../lib/hooks';
import { Link } from '../lib/router';
import { ButtonLink, ErrorState, Stars } from '../components/ui';
import { Photo } from '../components/product/Photo';
import { ProductCard, ProductCardSkeleton } from '../components/product/ProductCard';
import { NewsletterForm } from '../components/layout/Footer';

function SectionHead({ eyebrow, title, link, center, note }: { eyebrow: string; title: string; link?: { to: string; label: string }; center?: boolean; note?: string }) {
  return (
    <div className={center ? 'mb-12 text-center' : 'mb-12 flex flex-wrap items-end justify-between gap-6'}>
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="mt-3 font-display text-[2.6rem] sm:text-[3.4rem]">{title}</h2>
        {note && <p className="mt-3 max-w-xl text-[0.88rem] leading-relaxed text-muted">{note}</p>}
      </div>
      {link && (
        <Link to={link.to} className="group inline-flex items-center gap-2 border-b border-ink pb-1 text-[0.68rem] font-medium tracking-[0.2em] uppercase hover:text-accent">
          {link.label} <LuArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
        </Link>
      )}
    </div>
  );
}

function ProductRow({ items, loading }: { items?: Product[]; loading: boolean }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-12 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-7">
      {loading ? Array.from({ length: 4 }, (_, i) => <ProductCardSkeleton key={i} />) : items?.map((p) => <ProductCard key={p.id} product={p} />)}
    </div>
  );
}

const PROMISES = [
  { icon: LuTruck, title: 'Complimentary shipping', body: 'On orders over ₹999, packed plastic-free.' },
  { icon: LuRotateCcw, title: '7-day returns', body: 'Free pickup from most pincodes.' },
  { icon: LuShieldCheck, title: 'Secure payments', body: 'UPI, cards and net banking via an RBI-licensed gateway.' },
  { icon: LuBadgeCheck, title: 'Checked before dispatch', body: 'Every order is inspected and packed by hand.' },
];

const WHY = [
  { icon: LuLeaf, title: 'Honest materials', body: 'Cotton, jute, mango wood, stoneware, terracotta and brass. Materials, sizes and care are listed on every page, so you know exactly what you are bringing home.' },
  { icon: LuBadgeCheck, title: 'Honest labels', body: 'No made-up discounts, star ratings or bestseller badges. A product is marked Popular Choice or Trending only when published market data or supplier demand supports it.' },
  { icon: LuHeadphones, title: 'People, not bots', body: 'Our care team answers by email and WhatsApp, Monday to Saturday, and can tell you how and where each piece is made.' },
];

export default function Home() {
  useDocumentTitle('');
  const { data, loading, error, reload } = useAsync(() => api.home(), []);
  const banner = data?.banners[0];
  const heroImage = banner?.imageUrl ?? pexels(PHOTOS.hero, 2000);

  return (
    <div>
      {/* Hero */}
      <section className="relative isolate overflow-hidden bg-night text-night-ink">
        <div className="hero-in absolute inset-0 -z-10">
          <Photo src={heroImage} alt="A calm, sunlit living room styled with handmade home goods" priority sizes="100vw" position="center 60%" fallback="none" />
        </div>
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-black/65 via-black/35 to-black/5" aria-hidden="true" />
        <div className="container-page flex min-h-[540px] items-end pt-24 pb-16 sm:min-h-[620px] lg:min-h-[700px] lg:items-center lg:pb-24">
          <div className="max-w-xl">
            <p className="text-[0.68rem] font-medium tracking-[0.3em] text-champagne uppercase">{banner?.eyebrow ?? 'The home edit'}</p>
            <h1 className="mt-5 font-display text-[3.2rem] leading-[0.98] text-white sm:text-[4.4rem] lg:text-[5.4rem]">{banner?.title ?? 'Slow living, made by hand'}</h1>
            <p className="mt-6 max-w-md text-[1.02rem] leading-relaxed text-white/80">
              {banner?.subtitle ?? 'Jaipur hand-block bedding, Khurja stoneware, jute storage and festive brass from India\'s craft clusters.'}
            </p>
            <div className="mt-10 flex flex-wrap gap-3">
              <Link to={banner?.ctaHref ?? '/shop'} className="inline-flex h-13 items-center justify-center rounded-sm bg-[#f7f3ec] px-8 text-[0.72rem] font-medium tracking-[0.2em] text-[#1c1b19] uppercase transition-colors hover:bg-white">
                {banner?.ctaLabel ?? 'Shop the collection'}
              </Link>
              {banner?.secondaryLabel && (
                <Link to={banner.secondaryHref || '/shop'} className="inline-flex h-13 items-center justify-center rounded-sm border border-white/60 px-8 text-[0.72rem] font-medium tracking-[0.2em] text-white uppercase transition-colors hover:border-white hover:bg-white/10">
                  {banner.secondaryLabel}
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Promise strip */}
      <section className="border-b border-line bg-surface">
        <ul className="container-page grid grid-cols-2 lg:grid-cols-4">
          {PROMISES.map(({ icon: Icon, title, body }, i) => (
            <li key={title} className={`flex items-start gap-4 py-7 pr-4 ${i % 2 ? 'pl-4 sm:pl-6' : ''} ${i > 0 ? 'lg:border-l lg:border-line lg:pl-8' : ''} ${i < 2 ? 'border-b border-line lg:border-b-0' : ''}`}>
              <Icon size={20} strokeWidth={1.5} className="mt-0.5 shrink-0 text-brass" />
              <span>
                <span className="block text-[0.7rem] font-medium tracking-[0.16em] uppercase">{title}</span>
                <span className="mt-1 hidden text-[0.85rem] text-muted sm:block">{body}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {error && <ErrorState error={error} onRetry={reload} />}

      {/* Categories */}
      <section className="container-page mt-24 lg:mt-32">
        <SectionHead eyebrow="Shop by room and ritual" title="The collections" link={{ to: '/shop', label: 'View all' }} />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-6">
          {(data?.categories ?? []).map((c, i) => (
            <Link key={c.id} to={`/category/${c.slug}`} className={`group block ${i % 2 ? 'lg:mt-14' : ''}`}>
              <div className="relative aspect-[3/4] overflow-hidden rounded-sm bg-sunken">
                <Photo src={c.imageUrl} alt={c.name} className="card-img" sizes="(min-width: 1024px) 25vw, 50vw" />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/55 to-transparent p-5 pt-16" aria-hidden="true" />
                <div className="absolute inset-x-0 bottom-0 p-5 text-white">
                  <h3 className="font-display text-[1.7rem] leading-tight">{c.name}</h3>
                  <p className="mt-1 text-[0.66rem] font-medium tracking-[0.2em] text-white/80 uppercase">{c.productCount} pieces</p>
                </div>
              </div>
            </Link>
          ))}
          {loading && Array.from({ length: 4 }, (_, i) => <div key={i} className="skeleton aspect-[3/4] rounded-sm" />)}
        </div>
      </section>

      {/* Popular choices */}
      {(loading || (data && data.popular.length > 0)) && (
        <section className="container-page mt-28 lg:mt-36">
          <SectionHead
            eyebrow="In demand"
            title="Popular choices"
            note="Picked from the categories Indian shoppers order most, such as storage and organisation, based on published e-commerce trend data and supplier demand."
            link={{ to: '/shop?sort=popular', label: 'Shop recommended' }}
          />
          <ProductRow items={data?.popular.slice(0, 4)} loading={loading} />
        </section>
      )}

      {/* Brand story */}
      <section className="mt-28 bg-sunken lg:mt-36">
        <div className="container-page grid items-center gap-12 py-20 lg:grid-cols-[1.05fr_1fr] lg:gap-20 lg:py-28">
          <div className="relative">
            <div className="aspect-[4/5] overflow-hidden rounded-sm">
              <Photo src={pexels(PHOTOS.story, 1400)} alt="An artisan's hands shaping a bowl on a potter's wheel" sizes="(min-width: 1024px) 45vw, 100vw" />
            </div>
            <div className="absolute -right-4 -bottom-10 hidden w-[42%] overflow-hidden rounded-sm border-[6px] border-sunken shadow-xl sm:block lg:-right-10">
              <div className="aspect-[4/5]">
                <Photo src={pexels(PHOTOS.studio, 800)} alt="Finished stoneware drying on studio shelves" sizes="20vw" />
              </div>
            </div>
          </div>
          <div className="lg:pl-4">
            <p className="eyebrow">Our story</p>
            <h2 className="mt-4 font-display text-[2.6rem] sm:text-[3.6rem]">Kosha means vessel. We gather things that hold a home together.</h2>
            <div className="mt-8 h-px w-16 bg-champagne" aria-hidden="true" />
            <div className="prose-kosha mt-8 max-w-lg text-[1rem] leading-[1.8] text-ink-2">
              <p>Our range comes from India's long-established craft and textile clusters: hand-block printing in Jaipur, stoneware in Khurja, terry and jute in Panipat, and wood and brass in Moradabad and Saharanpur.</p>
              <p>We choose what to stock by looking at what Indian homes are actually buying, then pick the versions we would want to use every day.</p>
            </div>
            <dl className="mt-10 grid max-w-md grid-cols-2 gap-6 border-t border-line pt-8 sm:grid-cols-4">
              {['Jaipur', 'Khurja', 'Panipat', 'Moradabad'].map((place) => (
                <div key={place}>
                  <dd className="font-display text-2xl">{place}</dd>
                  <dt className="mt-1 text-[0.62rem] font-medium tracking-[0.16em] text-muted uppercase">Craft cluster</dt>
                </div>
              ))}
            </dl>
            <ButtonLink to="/about" variant="outline" className="mt-10">Read our story</ButtonLink>
          </div>
        </div>
      </section>

      {/* Trending */}
      {(loading || (data && data.trending.length > 0)) && (
        <section className="container-page mt-28 lg:mt-36">
          <SectionHead
            eyebrow="Growing categories"
            title="Trending now"
            note="From categories that market research shows are growing fastest in India, such as duvet covers, bed linen and jute table linen."
            link={{ to: '/shop', label: 'Shop everything' }}
          />
          <ProductRow items={data?.trending.slice(0, 4)} loading={loading} />
        </section>
      )}

      {/* Featured */}
      <section className="container-page mt-28 lg:mt-36">
        <SectionHead eyebrow="Chosen by our team" title="Featured pieces" link={{ to: '/shop', label: 'Shop everything' }} />
        <ProductRow items={data?.featured.slice(0, 4)} loading={loading} />
      </section>

      {/* New arrivals */}
      <section className="container-page mt-28 lg:mt-36">
        <SectionHead eyebrow="Just in" title="New arrivals" link={{ to: '/shop?sort=newest', label: 'Shop new arrivals' }} />
        <ProductRow items={data?.newArrivals.slice(0, 4)} loading={loading} />
      </section>

      {/* Why us */}
      <section className="container-page mt-28 lg:mt-36">
        <SectionHead eyebrow="Why Kosha" title="Made well, sold honestly" center />
        <div className="grid gap-10 md:grid-cols-3 md:gap-12">
          {WHY.map(({ icon: Icon, title, body }, i) => (
            <div key={title} className="border-t border-ink pt-7">
              <div className="flex items-center justify-between">
                <span className="tnum font-display text-xl text-muted">0{i + 1}</span>
                <Icon size={20} strokeWidth={1.5} className="text-brass" />
              </div>
              <h3 className="mt-6 font-display text-[1.9rem]">{title}</h3>
              <p className="mt-3 text-[0.95rem] leading-[1.75] text-ink-2">{body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Reviews */}
      {data && data.reviews.length > 0 && (
        <section className="container-page mt-28 lg:mt-36">
          <SectionHead eyebrow="From verified customers" title="Kind words" />
          <div className="scrollbar-none -mx-4 flex snap-x snap-mandatory gap-6 overflow-x-auto px-4 pb-2 lg:mx-0 lg:grid lg:grid-cols-3 lg:gap-10 lg:overflow-visible lg:px-0">
            {data.reviews.slice(0, 3).map((r) => (
              <figure key={r.id} className="flex w-[85%] shrink-0 snap-start flex-col border-t border-line pt-8 sm:w-[60%] lg:w-auto">
                <Stars value={r.rating} size={13} />
                <blockquote className="mt-5 flex-1">
                  <p className="font-display text-[1.75rem] leading-snug italic">“{r.title}”</p>
                  <p className="mt-3 text-[0.92rem] leading-relaxed text-ink-2">{r.body}</p>
                </blockquote>
                <figcaption className="mt-6 text-[0.68rem] font-medium tracking-[0.16em] uppercase">
                  {r.author} {r.verified && <span className="ml-1 text-good">· Verified buyer</span>}
                  <span className="mt-1 block tracking-normal text-muted normal-case">on {r.productName}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      {/* Newsletter */}
      <section className="container-page mt-28 lg:mt-36">
        <div className="grid overflow-hidden rounded-sm bg-night text-night-ink lg:grid-cols-2">
          <div className="relative min-h-[260px]">
            <Photo src={pexels(PHOTOS.newsletter, 1200)} alt="Houseplants in terracotta pots on a wooden shelf" sizes="(min-width: 1024px) 50vw, 100vw" />
          </div>
          <div className="flex flex-col justify-center px-8 py-14 sm:px-14">
            <p className="text-[0.66rem] font-medium tracking-[0.26em] text-champagne uppercase">Letters from the studio</p>
            <h2 className="mt-4 font-display text-[2.6rem] text-white sm:text-5xl">New pieces, maker stories, early access.</h2>
            <p className="mt-4 max-w-md text-[0.95rem] text-night-ink/70">One email a fortnight, never more. Unsubscribe in one click.</p>
            <div className="mt-8">
              <NewsletterForm tone="dark" />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
