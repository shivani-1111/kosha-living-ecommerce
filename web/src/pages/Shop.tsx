import { useEffect, useMemo, useState } from 'react';
import { LuLayoutGrid, LuList, LuSearch, LuSlidersHorizontal, LuX } from 'react-icons/lu';
import { DEMAND_LABELS, type ProductQuery, type ProductSort } from '@shared/types';
import { api } from '../api';
import { useAsync, useDocumentTitle } from '../lib/hooks';
import { useRouter, Link } from '../lib/router';
import { cn, inr } from '../lib/format';
import { Button, Checkbox, Drawer, EmptyState, ErrorState, Pagination, Stars } from '../components/ui';
import { ProductCard, ProductCardSkeleton } from '../components/product/ProductCard';
import { store } from '../api/local/storage';

const SORTS: { value: ProductSort; label: string }[] = [
  { value: 'popular', label: 'Recommended' },
  { value: 'newest', label: 'Newest' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
  { value: 'rating', label: 'Customer rating' },
];

const PRICE_PRESETS: [string, number | undefined, number | undefined][] = [
  ['Under ₹1,000', undefined, 999],
  ['₹1,000 to ₹2,000', 1000, 2000],
  ['₹2,000 to ₹3,000', 2000, 3000],
  ['Over ₹3,000', 3000, undefined],
];

export default function Shop({ categorySlug }: { categorySlug?: string }) {
  const { query, navigate, path } = useRouter();
  const [view, setView] = useState<'grid' | 'list'>(() => store.get('kosha.shopView', 'grid'));
  const [filtersOpen, setFiltersOpen] = useState(false);

  const q: ProductQuery = useMemo(
    () => ({
      q: query.get('q') ?? undefined,
      category: categorySlug ?? query.get('category') ?? undefined,
      minPrice: query.get('min') ? Number(query.get('min')) : undefined,
      maxPrice: query.get('max') ? Number(query.get('max')) : undefined,
      minRating: query.get('rating') ? Number(query.get('rating')) : undefined,
      inStock: query.get('stock') === '1',
      demand: (['popular', 'trending'] as const).find((d) => d === query.get('demand')),
      sort: (query.get('sort') as ProductSort) ?? 'popular',
      page: Number(query.get('page') ?? 1),
      pageSize: 12,
    }),
    [query, categorySlug],
  );

  const cats = useAsync(() => api.categories(), []);
  const res = useAsync(() => api.products(q), [JSON.stringify(q)]);
  const category = cats.data?.find((c) => c.slug === q.category);
  useDocumentTitle(category?.name ?? (q.q ? `Search: ${q.q}` : 'Shop all'));
  useEffect(() => store.set('kosha.shopView', view), [view]);

  const update = (patch: Record<string, string | undefined>, resetPage = true) => {
    const next = new URLSearchParams(query);
    for (const [k, v] of Object.entries(patch)) v === undefined || v === '' ? next.delete(k) : next.set(k, v);
    if (resetPage && !('page' in patch)) next.delete('page');
    const s = next.toString();
    navigate(`${path}${s ? `?${s}` : ''}`, { replace: true, keepScroll: !('page' in patch) });
  };

  const [minIn, setMinIn] = useState(query.get('min') ?? '');
  const [maxIn, setMaxIn] = useState(query.get('max') ?? '');
  useEffect(() => {
    setMinIn(query.get('min') ?? '');
    setMaxIn(query.get('max') ?? '');
  }, [query]);

  const activeChips: { label: string; clear: () => void }[] = [];
  if (q.q) activeChips.push({ label: `“${q.q}”`, clear: () => update({ q: undefined }) });
  if (q.minPrice != null || q.maxPrice != null)
    activeChips.push({ label: `${q.minPrice != null ? inr(q.minPrice) : '₹0'} to ${q.maxPrice != null ? inr(q.maxPrice) : 'any'}`, clear: () => update({ min: undefined, max: undefined }) });
  if (q.minRating) activeChips.push({ label: `${q.minRating}★ & up`, clear: () => update({ rating: undefined }) });
  if (q.inStock) activeChips.push({ label: 'In stock', clear: () => update({ stock: undefined }) });
  if (q.demand) activeChips.push({ label: DEMAND_LABELS[q.demand], clear: () => update({ demand: undefined }) });

  const filters = (
    <div className="space-y-8">
      <fieldset>
        <legend className="eyebrow mb-3">Category</legend>
        <ul className="space-y-1">
          <li>
            <Link to={`/shop${query.toString() ? `?${new URLSearchParams([...query].filter(([k]) => k !== 'page' && k !== 'category')).toString()}` : ''}`} className={cn('block rounded-lg px-3 py-2 text-[0.92rem]', !q.category ? 'bg-ink font-semibold text-bg' : 'hover:bg-sunken')}>
              All products
            </Link>
          </li>
          {cats.data?.map((c) => (
            <li key={c.id}>
              <Link to={`/category/${c.slug}`} className={cn('flex justify-between rounded-lg px-3 py-2 text-[0.92rem]', q.category === c.slug ? 'bg-ink font-semibold text-bg' : 'hover:bg-sunken')}>
                {c.name} <span className="tnum opacity-60">{c.productCount}</span>
              </Link>
            </li>
          ))}
        </ul>
      </fieldset>

      <fieldset>
        <legend className="eyebrow mb-3">Price</legend>
        <div className="space-y-1">
          {PRICE_PRESETS.map(([label, min, max]) => {
            const on = q.minPrice === min && q.maxPrice === max;
            return (
              <button key={label} onClick={() => update(on ? { min: undefined, max: undefined } : { min: min?.toString(), max: max?.toString() })} className={cn('block w-full rounded-lg px-3 py-2 text-left text-[0.92rem]', on ? 'bg-accent-soft font-semibold text-accent' : 'hover:bg-sunken')} aria-pressed={on}>
                {label}
              </button>
            );
          })}
        </div>
        <form
          className="mt-3 flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            update({ min: minIn || undefined, max: maxIn || undefined });
          }}
        >
          <label className="flex-1 text-xs text-muted">
            Min ₹
            <input type="number" min={0} inputMode="numeric" value={minIn} onChange={(e) => setMinIn(e.target.value)} className="input mt-1 h-10 px-2.5 text-sm" placeholder={res.data ? String(res.data.priceBounds[0]) : ''} />
          </label>
          <label className="flex-1 text-xs text-muted">
            Max ₹
            <input type="number" min={0} inputMode="numeric" value={maxIn} onChange={(e) => setMaxIn(e.target.value)} className="input mt-1 h-10 px-2.5 text-sm" placeholder={res.data ? String(res.data.priceBounds[1]) : ''} />
          </label>
          <Button type="submit" size="sm" variant="outline" className="h-10">
            Go
          </Button>
        </form>
      </fieldset>

      <fieldset>
        <legend className="eyebrow mb-3">Demand</legend>
        {(['popular', 'trending'] as const).map((d) => (
          <button key={d} onClick={() => update({ demand: q.demand === d ? undefined : d })} aria-pressed={q.demand === d} className={cn('flex w-full items-center gap-2 rounded-lg px-3 py-2 text-[0.92rem]', q.demand === d ? 'bg-accent-soft font-semibold text-accent' : 'hover:bg-sunken')}>
            {DEMAND_LABELS[d]}
          </button>
        ))}
        <Link to="/about#how-we-choose" className="mt-1 block px-3 text-[0.78rem] text-muted underline underline-offset-2 hover:text-ink">What these labels mean</Link>
      </fieldset>

      <fieldset>
        <legend className="eyebrow mb-3">Customer rating</legend>
        {[4, 3].map((r) => (
          <button key={r} onClick={() => update({ rating: q.minRating === r ? undefined : String(r) })} aria-pressed={q.minRating === r} className={cn('flex w-full items-center gap-2 rounded-lg px-3 py-2 text-[0.92rem]', q.minRating === r ? 'bg-accent-soft font-semibold text-accent' : 'hover:bg-sunken')}>
            <Stars value={r} /> & up
          </button>
        ))}
      </fieldset>

      <fieldset>
        <legend className="eyebrow mb-3">Availability</legend>
        <Checkbox label="In stock only" checked={!!q.inStock} onChange={(v) => update({ stock: v ? '1' : undefined })} />
      </fieldset>
    </div>
  );

  return (
    <div className="container-page pt-8">
      <nav className="text-sm text-muted" aria-label="Breadcrumb">
        <Link to="/" className="hover:text-ink">Home</Link> <span aria-hidden="true">/</span>{' '}
        {category ? (
          <>
            <Link to="/shop" className="hover:text-ink">Shop</Link> <span aria-hidden="true">/</span> <span className="text-ink">{category.name}</span>
          </>
        ) : (
          <span className="text-ink">Shop</span>
        )}
      </nav>
      <header className="mt-4 mb-8 max-w-2xl">
        <h1 className="font-display text-5xl sm:text-6xl">{category?.name ?? (q.q ? `Results for “${q.q}”` : 'Shop all')}</h1>
        <p className="mt-3 text-ink-2">{category?.description ?? 'Everything we stock, from Jaipur hand-block bedding to jute storage and festive brass. Filter by what matters to you.'}</p>
      </header>

      <div className="grid gap-10 lg:grid-cols-[240px_1fr]">
        <aside className="hidden lg:block" aria-label="Filters">
          {filters}
        </aside>

        <div>
          <div className="sticky top-16 z-20 -mx-4 mb-6 flex flex-wrap items-center gap-3 border-b border-line bg-bg/95 px-4 py-3 backdrop-blur lg:top-[72px] lg:mx-0 lg:px-0">
            <Button variant="outline" size="sm" className="lg:hidden" onClick={() => setFiltersOpen(true)}>
              <LuSlidersHorizontal size={15} /> Filters{activeChips.length ? ` (${activeChips.length})` : ''}
            </Button>
            <p className="tnum text-sm text-muted" aria-live="polite">
              {res.data ? `${res.data.total} ${res.data.total === 1 ? 'product' : 'products'}` : 'Loading'}
            </p>
            <div className="ml-auto flex items-center gap-2">
              <label htmlFor="sort" className="hidden text-sm text-muted sm:block">
                Sort by
              </label>
              <select id="sort" value={q.sort} onChange={(e) => update({ sort: e.target.value })} className="input h-9 w-auto py-0 pr-8 text-sm">
                {SORTS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
              <div className="hidden rounded-sm border border-line p-0.5 sm:flex" role="group" aria-label="Layout">
                <button onClick={() => setView('grid')} aria-pressed={view === 'grid'} aria-label="Grid view" className={cn('rounded-sm p-1.5', view === 'grid' && 'bg-ink text-bg')}>
                  <LuLayoutGrid size={16} />
                </button>
                <button onClick={() => setView('list')} aria-pressed={view === 'list'} aria-label="List view" className={cn('rounded-sm p-1.5', view === 'list' && 'bg-ink text-bg')}>
                  <LuList size={16} />
                </button>
              </div>
            </div>
            {activeChips.length > 0 && (
              <div className="flex w-full flex-wrap gap-2">
                {activeChips.map((c) => (
                  <button key={c.label} onClick={c.clear} className="flex items-center gap-1.5 rounded-sm bg-sunken px-3 py-1 text-[0.82rem] font-semibold">
                    {c.label} <LuX size={13} aria-label="Remove filter" />
                  </button>
                ))}
                <button onClick={() => navigate(path, { replace: true, keepScroll: true })} className="px-2 text-[0.82rem] font-semibold text-accent underline underline-offset-2">
                  Clear all
                </button>
              </div>
            )}
          </div>

          {res.error ? (
            <ErrorState error={res.error} onRetry={res.reload} />
          ) : res.loading && !res.data ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <ProductCardSkeleton key={i} />)}</div>
          ) : res.data && res.data.items.length === 0 ? (
            <EmptyState
              icon={<LuSearch />}
              title="Nothing matches yet"
              body={q.q ? `We could not find products for “${q.q}” with these filters. Try a broader term or clear a filter.` : 'No products match these filters. Try widening the price range or clearing a filter.'}
              action={<Button onClick={() => navigate('/shop')}>Clear filters</Button>}
            />
          ) : (
            <div className={cn(res.loading && 'opacity-60 transition-opacity')}>
              {view === 'grid' ? (
                <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:gap-x-6">
                  {res.data?.items.map((p) => <ProductCard key={p.id} product={p} />)}
                </div>
              ) : (
                <div className="space-y-4">
                  {res.data?.items.map((p) => <ProductCard key={p.id} product={p} layout="list" />)}
                </div>
              )}
              <div className="mt-14">
                <Pagination page={res.data?.page ?? 1} pages={res.data?.pages ?? 1} onPage={(p) => update({ page: String(p) }, false)} />
              </div>
            </div>
          )}
        </div>
      </div>

      <Drawer open={filtersOpen} onClose={() => setFiltersOpen(false)} title="Filters" side="left" footer={<Button block onClick={() => setFiltersOpen(false)}>Show {res.data?.total ?? ''} products</Button>}>
        <div className="p-5">{filters}</div>
      </Drawer>
    </div>
  );
}
