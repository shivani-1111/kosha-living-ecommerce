import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { LuArrowLeft, LuArrowUpRight, LuImagePlus, LuPlus, LuSearch, LuStar, LuTrash2, LuX } from 'react-icons/lu';
import { DEMAND_LABELS, type Category, type DemandTag, type Marketplace, type MarketplaceLink, type PhotoSource, type Product, type ProductImage, type ProductSourcing, type Spec, type VariantGroup } from '@shared/types';
import { discountPercent } from '@shared/pricing';
import { api, ApiError } from '../api';
import type { ProductInput } from '../api/api';
import { useAsync, useDebounced, useDocumentTitle } from '../lib/hooks';
import { Link, useRouter } from '../lib/router';
import { cn, inr, slugify } from '../lib/format';
import { useToast } from '../store/toast';
import { Badge, Button, ButtonLink, ConfirmDialog, ErrorState, SelectField, Spinner, TextArea, TextField, Toggle } from '../components/ui';
import { ProductImageView } from '../components/product/Photo';
import { AdminHeader, Panel, Table } from './AdminLayout';

function StockCell({ p, onSaved }: { p: Product; onSaved: (p: Product) => void }) {
  const [v, setV] = useState(String(p.stock));
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  useEffect(() => setV(String(p.stock)), [p.stock]);
  const dirty = Number(v) !== p.stock && v !== '';
  const save = async () => {
    const n = Number(v);
    if (!Number.isInteger(n) || n < 0) return toast({ kind: 'error', text: 'Stock must be a whole number, 0 or more.' });
    setBusy(true);
    try {
      onSaved(await api.admin.updateStock(p.id, n));
      toast({ kind: 'success', text: `${p.name}: stock set to ${n}` });
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); void save(); }} className="flex items-center gap-1.5">
      <input type="number" min={0} value={v} onChange={(e) => setV(e.target.value)} className={cn('input tnum h-8 w-20 px-2 text-sm', p.stock === 0 ? 'border-bad/50' : p.stock <= p.lowStockThreshold ? 'border-warn/60' : '')} aria-label={`Stock for ${p.name}`} title={p.variant ? 'Spread across variants proportionally' : undefined} />
      {dirty && <Button type="submit" size="sm" className="h-8 px-2.5 text-xs" loading={busy}>Save</Button>}
    </form>
  );
}

export function ProductsAdmin() {
  useDocumentTitle('Products');
  const { query } = useRouter();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<'all' | 'low' | 'inactive' | 'featured'>(query.get('filter') === 'low' ? 'low' : 'all');
  const dq = useDebounced(q, 200);
  const { data, loading, error, reload, setData } = useAsync(() => api.admin.products(dq), [dq]);
  const cats = useAsync(() => api.categories(), []);
  const toast = useToast();
  const [del, setDel] = useState<Product | null>(null);

  const list = useMemo(() => {
    const l = data ?? [];
    if (filter === 'low') return l.filter((p) => p.stock <= p.lowStockThreshold);
    if (filter === 'inactive') return l.filter((p) => !p.active);
    if (filter === 'featured') return l.filter((p) => p.featured || p.bestSeller);
    return l;
  }, [data, filter]);

  const patch = async (p: Product, change: Partial<Product>) => {
    const saved = await api.admin.saveProduct({ ...p, ...change });
    setData((data ?? []).map((x) => (x.id === saved.id ? saved : x)));
    return saved;
  };
  const catName = (id: string) => cats.data?.find((c) => c.id === id)?.name ?? '—';
  const lowCount = data?.filter((p) => p.stock <= p.lowStockThreshold).length ?? 0;

  return (
    <>
      <AdminHeader title="Products & stock" subtitle={data ? `${data.length} products · ${lowCount} at or below low-stock threshold` : undefined} actions={<ButtonLink to="/admin/products/new"><LuPlus size={16} /> Add product</ButtonLink>} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-60 flex-1">
          <LuSearch className="absolute top-1/2 left-3 -translate-y-1/2 text-muted" size={16} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, SKU, description" className="input h-10 pl-9 text-sm" aria-label="Search products" />
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter">
          {([['all', 'All'], ['low', `Low stock (${lowCount})`], ['inactive', 'Unpublished'], ['featured', 'Featured & bestsellers']] as const).map(([k, l]) => (
            <button key={k} onClick={() => setFilter(k)} aria-pressed={filter === k} className={cn('rounded-sm px-3.5 py-1.5 text-sm font-semibold', filter === k ? 'bg-ink text-bg' : 'border border-line bg-surface hover:border-ink/40')}>
              {l}
            </button>
          ))}
        </div>
      </div>
      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading && !data ? (
        <Spinner />
      ) : (
        <Panel pad={false}>
          <Table head={['Product', 'Category', 'Price', 'Stock', 'Flags', 'Published', '']} empty={list.length === 0 ? <p className="p-8 text-center text-sm text-muted">No products match.</p> : null}>
            {list.map((p) => (
              <tr key={p.id} className="hover:bg-sunken/60">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <span className="block h-12 w-10 shrink-0 overflow-hidden rounded"><ProductImageView image={p.images[0]} alt="" /></span>
                    <div className="min-w-0">
                      <Link to={`/admin/products/${p.id}`} className="font-semibold hover:underline">{p.name}</Link>
                      <p className="font-mono text-xs text-muted">{p.sku}{p.variant ? ` · ${p.variant.options.length} variants` : ''}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-ink-2">{catName(p.categoryId)}</td>
                <td className="tnum px-4 py-3 whitespace-nowrap">
                  <span className="font-semibold">{inr(p.price)}</span>
                  {p.mrp > p.price && <span className="ml-1.5 text-xs text-muted">MRP {inr(p.mrp)}</span>}
                </td>
                <td className="px-4 py-3"><StockCell p={p} onSaved={(s) => setData((data ?? []).map((x) => (x.id === s.id ? s : x)))} /></td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    {p.featured && <Badge tone="accent">Featured</Badge>}
                    {p.bestSeller && <Badge>Bestseller</Badge>}
                    {p.demandTag && <Badge tone="outline">{DEMAND_LABELS[p.demandTag]}</Badge>}
                    {p.isNew && <Badge tone="info">New</Badge>}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <Toggle label={p.active ? 'Live' : 'Hidden'} checked={p.active} onChange={async (v) => { await patch(p, { active: v }); toast({ kind: 'success', text: v ? `${p.name} is live` : `${p.name} is hidden from the store` }); }} />
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  <Link to={`/admin/products/${p.id}`} className="mr-3 text-sm font-semibold text-accent">Edit</Link>
                  <button onClick={() => setDel(p)} className="text-muted hover:text-bad" aria-label={`Delete ${p.name}`}><LuTrash2 size={16} /></button>
                </td>
              </tr>
            ))}
          </Table>
        </Panel>
      )}
      <ConfirmDialog
        open={!!del}
        title={`Delete ${del?.name}?`}
        body="This removes the product, its reviews and any bag or wishlist entries. Past orders keep their copy of the item. To keep it but hide it, unpublish instead."
        confirmLabel="Delete product"
        danger
        onCancel={() => setDel(null)}
        onConfirm={async () => {
          await api.admin.deleteProduct(del!.id);
          setData((data ?? []).filter((x) => x.id !== del!.id));
          toast({ kind: 'success', text: 'Product deleted.' });
          setDel(null);
        }}
      />
    </>
  );
}

function Section({ title, desc, children }: { title: string; desc?: string; children: ReactNode }) {
  return (
    <section className="grid gap-6 border-b border-line py-8 first:pt-0 last:border-0 lg:grid-cols-[240px_1fr]">
      <div>
        <h2 className="font-semibold">{title}</h2>
        {desc && <p className="mt-1 text-sm text-muted">{desc}</p>}
      </div>
      <div className="min-w-0 space-y-4">{children}</div>
    </section>
  );
}

const blankProduct = (cats: Category[]): ProductInput => ({
  slug: '', name: '', sku: '', categoryId: cats[0]?.id ?? '', brand: 'Kosha Living', shortDescription: '', description: '',
  price: 0, mrp: 0, taxRate: 5, stock: 0, lowStockThreshold: 10, images: [], specs: [], features: [], benefits: [], materials: '', usage: '', care: '',
  variant: null, marketplaceLinks: [], featured: false, bestSeller: false, isNew: true, active: false,
  demandTag: null, demandNote: '', photoSource: 'own', sourcing: null,
});

const blankSourcing = (): ProductSourcing => ({
  supplierPriceMin: 0, supplierPriceMax: 0, priceUnit: 'per piece', moq: '', regions: '', sources: [], notes: '', researchedAt: new Date().toISOString().slice(0, 10),
});

const MARKETS: { key: Exclude<Marketplace, 'other'>; label: string; host: string }[] = [
  { key: 'amazon', label: 'Amazon', host: 'amazon.' },
  { key: 'flipkart', label: 'Flipkart', host: 'flipkart.com' },
  { key: 'meesho', label: 'Meesho', host: 'meesho.com' },
];

const isUrl = (s: string) => {
  try {
    const u = new URL(s);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
};

export function ProductForm({ id }: { id?: string }) {
  const isNew = !id;
  useDocumentTitle(isNew ? 'New product' : 'Edit product');
  const toast = useToast();
  const { navigate } = useRouter();
  const cats = useAsync(() => api.categories(), []);
  const existing = useAsync(() => (id ? api.admin.product(id) : Promise.resolve(null)), [id]);
  const [f, setF] = useState<ProductInput | null>(null);
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!cats.data) return;
    if (isNew) setF(blankProduct(cats.data));
    else if (existing.data) {
      const { rating: _r, reviewCount: _c, sold: _s, createdAt: _d, ...rest } = existing.data;
      setF(rest);
    }
  }, [cats.data, existing.data, isNew]);

  if (cats.loading || existing.loading || !f) return existing.error ? <ErrorState error={existing.error} /> : <Spinner />;
  if (!isNew && !existing.data) return <ErrorState error={new Error('Product not found.')} />;

  const set = <K extends keyof ProductInput>(k: K, v: ProductInput[K]) => setF((x) => ({ ...x!, [k]: v }));
  const num = (s: string) => (s === '' ? 0 : Number(s));

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    try {
      const urls: ProductImage[] = [];
      for (const file of [...files].slice(0, 8)) {
        const url = await api.admin.uploadImage(file);
        urls.push({ id: `img-${Date.now()}-${urls.length}`, url, alt: f.name });
      }
      set('images', [...f.images, ...urls]);
      toast({ kind: 'success', text: `${urls.length} image${urls.length > 1 ? 's' : ''} uploaded` });
    } catch (e) {
      toast({ kind: 'error', text: e instanceof ApiError ? e.message : 'Upload failed.' });
    } finally {
      setUploading(false);
    }
  };

  const linkFor = (m: Marketplace) => f.marketplaceLinks.find((l) => l.marketplace === m)?.url ?? '';
  const setLink = (m: Exclude<Marketplace, 'other'>, label: string, url: string) => {
    const others = f.marketplaceLinks.filter((l) => l.marketplace !== m);
    set('marketplaceLinks', url.trim() ? [...others, { id: m, marketplace: m, label, url: url.trim() }] : others);
  };
  const otherLinks = f.marketplaceLinks.filter((l) => l.marketplace === 'other');
  const setOther = (next: MarketplaceLink[]) => set('marketplaceLinks', [...f.marketplaceLinks.filter((l) => l.marketplace !== 'other'), ...next]);

  const validate = () => {
    const e: Record<string, string> = {};
    if (f.name.trim().length < 3) e.name = 'Enter a product name.';
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(f.slug)) e.slug = 'Use lowercase letters, numbers and single hyphens.';
    if (!f.sku.trim()) e.sku = 'Enter a SKU.';
    if (!f.categoryId) e.categoryId = 'Choose a category.';
    if (f.images.length === 0) e.images = 'Upload at least one product photo.';
    if (f.shortDescription.trim().length < 10) e.shortDescription = 'Write a one-line summary (10+ characters).';
    if (!(f.price > 0)) e.price = 'Selling price must be more than 0.';
    if (f.mrp < f.price) e.mrp = 'MRP cannot be lower than the selling price.';
    if (!f.variant && (!Number.isInteger(f.stock) || f.stock < 0)) e.stock = 'Stock must be a whole number.';
    if (f.variant) {
      if (!f.variant.name.trim()) e.variant = 'Name the variant group, e.g. Size.';
      if (f.variant.options.some((o) => !o.label.trim())) e.variant = 'Every variant needs a label.';
      if (f.variant.options.length === 0) e.variant = 'Add at least one variant, or remove the group.';
    }
    for (const l of f.marketplaceLinks) if (!isUrl(l.url)) e[`mk-${l.id}`] = 'Enter a full URL starting with https://';
    if (f.demandTag && f.demandNote.trim().length < 20) e.demandNote = 'Say what evidence supports this label (20+ characters), and name the source.';
    if (f.sourcing) {
      if (f.sourcing.supplierPriceMax < f.sourcing.supplierPriceMin) e.supplierPrice = 'Maximum must be at least the minimum.';
      f.sourcing.sources.forEach((src, i) => { if (!isUrl(src.url)) e[`src-${i}`] = 'Enter a full URL starting with https://'; });
    }
    for (const m of MARKETS) {
      const u = linkFor(m.key);
      if (u && isUrl(u) && !new URL(u).hostname.includes(m.host)) e[`mk-${m.key}`] = `This does not look like a ${m.label} link.`;
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const save = async (publish?: boolean) => {
    if (!validate()) {
      toast({ kind: 'error', text: 'Fix the highlighted fields before saving.' });
      return;
    }
    setSaving(true);
    try {
      const saved = await api.admin.saveProduct({ ...f, active: publish ?? f.active, sku: f.sku.trim().toUpperCase() });
      toast({ kind: 'success', text: isNew ? 'Product created.' : 'Changes saved.' });
      if (isNew) navigate(`/admin/products/${saved.id}`, { replace: true });
      else setF({ ...f, active: saved.active, stock: saved.stock });
    } catch (e) {
      if (e instanceof ApiError && e.fields) setErrors(e.fields);
      toast({ kind: 'error', text: (e as Error).message });
    } finally {
      setSaving(false);
    }
  };

  const off = discountPercent(f.price, f.mrp);
  const variant: VariantGroup | null = f.variant;

  return (
    <>
      <Link to="/admin/products" className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><LuArrowLeft size={15} /> Products</Link>
      <AdminHeader
        title={isNew ? 'New product' : f.name || 'Edit product'}
        subtitle={isNew ? 'New products start unpublished until you publish them.' : f.active ? 'Live on the store' : 'Hidden from the store'}
        actions={
          <>
            {!isNew && f.active && <ButtonLink to={`/product/${f.slug}`} variant="ghost">View on store <LuArrowUpRight size={15} /></ButtonLink>}
            <Button variant="outline" loading={saving} onClick={() => save()}>Save{f.active ? '' : ' draft'}</Button>
            {!f.active && <Button loading={saving} onClick={() => save(true)}>Save & publish</Button>}
          </>
        }
      />
      <div className="rounded-xl border border-line bg-surface px-5 py-8 sm:px-8">
        <Section title="Basic information" desc="What shoppers see first.">
          <TextField label="Product name" value={f.name} error={errors.name} onChange={(e) => { const name = e.target.value; setF((x) => ({ ...x!, name, slug: slugTouched ? x!.slug : slugify(name) })); }} />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="URL slug" value={f.slug} error={errors.slug} onChange={(e) => { setSlugTouched(true); set('slug', e.target.value); }} hint={`/product/${f.slug || 'your-product'}`} />
            <TextField label="SKU" value={f.sku} error={errors.sku} onChange={(e) => set('sku', e.target.value.toUpperCase())} className="font-mono" />
            <SelectField label="Category" value={f.categoryId} error={errors.categoryId} onChange={(e) => set('categoryId', e.target.value)}>
              {cats.data!.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </SelectField>
            <TextField label="Brand" value={f.brand} onChange={(e) => set('brand', e.target.value)} />
          </div>
          <TextField label="Short description" value={f.shortDescription} error={errors.shortDescription} onChange={(e) => set('shortDescription', e.target.value)} maxLength={140} hint={`${f.shortDescription.length}/140 · shown on product cards`} />
          <TextArea label="Full description" value={f.description} onChange={(e) => set('description', e.target.value)} rows={5} />
        </Section>

        <Section title="Pricing" desc="Prices include GST.">
          <div className="grid gap-4 sm:grid-cols-3">
            <TextField label="Selling price (₹)" type="number" min={0} value={f.price || ''} error={errors.price} onChange={(e) => set('price', num(e.target.value))} />
            <TextField label="MRP (₹)" type="number" min={0} value={f.mrp || ''} error={errors.mrp} onChange={(e) => set('mrp', num(e.target.value))} />
            <SelectField label="GST rate" value={String(f.taxRate)} onChange={(e) => set('taxRate', Number(e.target.value))}>
              {[0, 5, 12, 18, 28].map((r) => <option key={r} value={r}>{r}%</option>)}
            </SelectField>
          </div>
          <p className="text-sm text-ink-2">Discount: <strong>{off}%</strong> off MRP{f.price > 0 ? ` · GST portion ${inr(Math.round(f.price * (f.taxRate / (100 + f.taxRate))))}` : ''}</p>
          {f.sourcing && f.price > 0 && f.sourcing.supplierPriceMax > 0 && (() => {
            const net = f.price / (1 + f.taxRate / 100);
            const m = (c: number) => Math.round(((net - c) / net) * 100);
            return (
              <p className="text-sm text-ink-2">
                Estimated gross margin against the researched supplier range ({f.sourcing.priceUnit}): <strong>{m(f.sourcing.supplierPriceMax)}% to {m(f.sourcing.supplierPriceMin)}%</strong>
                <span className="block text-xs text-muted">Before shipping, packaging, payment fees and returns. Supplier prices are estimates from public listings, not quotes.</span>
              </p>
            );
          })()}
        </Section>

        <Section title="Inventory">
          <div className="grid gap-4 sm:grid-cols-3">
            <TextField label="Stock quantity" type="number" min={0} value={variant ? variant.options.reduce((n, o) => n + o.stock, 0) : f.stock} disabled={!!variant} error={errors.stock} onChange={(e) => set('stock', num(e.target.value))} hint={variant ? 'Sum of variant stock' : undefined} />
            <TextField label="Low-stock threshold" type="number" min={0} value={f.lowStockThreshold} onChange={(e) => set('lowStockThreshold', num(e.target.value))} />
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold text-ink-2">Stock status</span>
              {(() => {
                const s = variant ? variant.options.reduce((n, o) => n + o.stock, 0) : f.stock;
                return <span className="pt-2">{s === 0 ? <Badge tone="bad">Out of stock</Badge> : s <= f.lowStockThreshold ? <Badge tone="warn">Low stock</Badge> : <Badge tone="good">In stock</Badge>}</span>;
              })()}
            </div>
          </div>
        </Section>

        <Section title="Variants" desc="Optional. One group such as Size or Colour, each with its own price adjustment and stock.">
          {!variant ? (
            <Button variant="outline" size="sm" onClick={() => set('variant', { name: 'Size', options: [{ id: `v${Date.now()}`, label: '', priceDelta: 0, stock: f.stock }] })}>
              <LuPlus size={15} /> Add variants
            </Button>
          ) : (
            <div className="space-y-3">
              <div className="flex items-end gap-3">
                <div className="max-w-xs flex-1"><TextField label="Group name" value={variant.name} onChange={(e) => set('variant', { ...variant, name: e.target.value })} /></div>
                <Button variant="ghost" size="sm" className="text-bad" onClick={() => set('variant', null)}>Remove variants</Button>
              </div>
              <div className="overflow-x-auto rounded-lg border border-line">
                <table className="w-full text-sm">
                  <thead className="bg-sunken text-left text-xs text-muted uppercase"><tr><th className="px-3 py-2">Label</th><th className="px-3 py-2">Price change (₹)</th><th className="px-3 py-2">Stock</th><th className="px-3 py-2">Final price</th><th /></tr></thead>
                  <tbody className="divide-y divide-line">
                    {variant.options.map((o, i) => {
                      const upd = (p: Partial<typeof o>) => set('variant', { ...variant, options: variant.options.map((x, j) => (j === i ? { ...x, ...p } : x)) });
                      return (
                        <tr key={o.id}>
                          <td className="px-3 py-2"><input className="input h-9 text-sm" value={o.label} onChange={(e) => upd({ label: e.target.value })} aria-label="Variant label" placeholder="e.g. Large" /></td>
                          <td className="px-3 py-2"><input className="input tnum h-9 w-28 text-sm" type="number" value={o.priceDelta} onChange={(e) => upd({ priceDelta: num(e.target.value) })} aria-label="Price change" /></td>
                          <td className="px-3 py-2"><input className="input tnum h-9 w-24 text-sm" type="number" min={0} value={o.stock} onChange={(e) => upd({ stock: num(e.target.value) })} aria-label="Variant stock" /></td>
                          <td className="tnum px-3 py-2 text-ink-2">{inr(f.price + o.priceDelta)}</td>
                          <td className="px-3 py-2 text-right"><button onClick={() => set('variant', { ...variant, options: variant.options.filter((_, j) => j !== i) })} className="text-muted hover:text-bad" aria-label="Remove variant"><LuX /></button></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {errors.variant && <p className="text-sm text-bad">{errors.variant}</p>}
              <Button variant="ghost" size="sm" onClick={() => set('variant', { ...variant, options: [...variant.options, { id: `v${Date.now()}`, label: '', priceDelta: 0, stock: 0 }] })}><LuPlus size={15} /> Add option</Button>
            </div>
          )}
        </Section>

        <Section title="Photos" desc="The first photo is the main image; the second appears on hover in the shop. Use 4:5 portrait photos on a calm background. JPG, PNG or WebP, up to 8 MB each.">
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 xl:grid-cols-6">
            {f.images.map((im, i) => (
              <div key={im.id} className="group relative">
                <div className={cn('aspect-[4/5] overflow-hidden rounded-lg border-2', i === 0 ? 'border-accent' : 'border-transparent')}>
                  <ProductImageView image={im} alt="" />
                </div>
                {i === 0 && <span className="absolute bottom-1.5 left-1.5"><Badge tone="accent">Main</Badge></span>}
                <div className="absolute top-1.5 right-1.5 flex gap-1">
                  {i > 0 && (
                    <button onClick={() => set('images', [im, ...f.images.filter((_, j) => j !== i)])} className="rounded-sm bg-surface p-1.5 shadow" aria-label="Make main image" title="Make main image"><LuStar size={13} /></button>
                  )}
                  <button onClick={() => set('images', f.images.filter((_, j) => j !== i))} className="rounded-sm bg-surface p-1.5 text-bad shadow" aria-label="Remove image"><LuTrash2 size={13} /></button>
                </div>
              </div>
            ))}
            <label className={cn('flex aspect-[4/5] cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-line text-sm text-muted hover:border-ink hover:text-ink', uploading && 'pointer-events-none opacity-50')}>
              <LuImagePlus size={22} />
              {uploading ? 'Uploading…' : 'Upload'}
              <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={(e) => { void upload(e.target.files); e.target.value = ''; }} />
            </label>
          </div>
          {errors.images && <p className="text-sm text-bad">{errors.images}</p>}
        </Section>

        <Section title="Product information">
          <div>
            <p className="mb-1.5 text-sm font-semibold text-ink-2">Specifications</p>
            <div className="space-y-2">
              {f.specs.map((s, i) => {
                const upd = (p: Partial<Spec>) => set('specs', f.specs.map((x, j) => (j === i ? { ...x, ...p } : x)));
                return (
                  <div key={i} className="flex gap-2">
                    <input className="input h-10 w-2/5 text-sm" placeholder="Label, e.g. Dimensions" value={s.label} onChange={(e) => upd({ label: e.target.value })} aria-label="Spec label" />
                    <input className="input h-10 flex-1 text-sm" placeholder="Value, e.g. 20 x 20 cm" value={s.value} onChange={(e) => upd({ value: e.target.value })} aria-label="Spec value" />
                    <button onClick={() => set('specs', f.specs.filter((_, j) => j !== i))} className="px-2 text-muted hover:text-bad" aria-label="Remove specification"><LuX /></button>
                  </div>
                );
              })}
              <Button variant="ghost" size="sm" onClick={() => set('specs', [...f.specs, { label: '', value: '' }])}><LuPlus size={15} /> Add specification</Button>
            </div>
          </div>
          <TextArea label="Features (one per line)" value={f.features.join('\n')} onChange={(e) => set('features', e.target.value.split('\n'))} onBlur={() => set('features', f.features.map((x) => x.trim()).filter(Boolean))} rows={3} />
          <TextArea label="Benefits (one per line)" value={f.benefits.join('\n')} onChange={(e) => set('benefits', e.target.value.split('\n'))} onBlur={() => set('benefits', f.benefits.map((x) => x.trim()).filter(Boolean))} rows={3} />
          <TextArea label="Ingredients or materials" value={f.materials} onChange={(e) => set('materials', e.target.value)} rows={2} />
          <TextArea label="Usage instructions" value={f.usage} onChange={(e) => set('usage', e.target.value)} rows={2} />
          <TextArea label="Care" optional value={f.care ?? ''} onChange={(e) => set('care', e.target.value)} rows={2} />
        </Section>

        <Section title="Marketplace links" desc="Shown as “Also available on” buttons. Leave blank to hide a marketplace.">
          {MARKETS.map((m) => (
            <TextField key={m.key} label={`${m.label} URL`} type="url" placeholder={`https://www.${m.host.replace(/\.$/, '.in')}/…`} value={linkFor(m.key)} error={errors[`mk-${m.key}`]} onChange={(e) => setLink(m.key, m.label, e.target.value)} />
          ))}
          <div>
            <p className="mb-1.5 text-sm font-semibold text-ink-2">Other marketplaces</p>
            <div className="space-y-2">
              {otherLinks.map((l, i) => (
                <div key={l.id}>
                  <div className="flex gap-2">
                    <input className="input h-10 w-1/3 text-sm" placeholder="Name, e.g. Nykaa" value={l.label} onChange={(e) => setOther(otherLinks.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} aria-label="Marketplace name" />
                    <input className="input h-10 flex-1 text-sm" placeholder="https://" value={l.url} onChange={(e) => setOther(otherLinks.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} aria-label="Marketplace URL" aria-invalid={!!errors[`mk-${l.id}`]} />
                    <button onClick={() => setOther(otherLinks.filter((_, j) => j !== i))} className="px-2 text-muted hover:text-bad" aria-label="Remove marketplace"><LuX /></button>
                  </div>
                  {errors[`mk-${l.id}`] && <p className="mt-1 text-[0.8rem] text-bad">{errors[`mk-${l.id}`]}</p>}
                </div>
              ))}
              <Button variant="ghost" size="sm" onClick={() => setOther([...otherLinks, { id: `o${Date.now()}`, marketplace: 'other', label: '', url: '' }])}><LuPlus size={15} /> Add marketplace</Button>
            </div>
          </div>
        </Section>

        <Section title="Demand label" desc="Shown to shoppers. Only add a label you can back with evidence. Never use it for invented sales claims.">
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField label="Label" value={f.demandTag ?? ''} onChange={(e) => set('demandTag', (e.target.value || null) as DemandTag | null)}>
              <option value="">None</option>
              {(Object.keys(DEMAND_LABELS) as DemandTag[]).map((d) => <option key={d} value={d}>{DEMAND_LABELS[d]}</option>)}
            </SelectField>
            <SelectField label="Photo source" value={f.photoSource} onChange={(e) => set('photoSource', e.target.value as PhotoSource)}>
              <option value="own">Our own photography</option>
              <option value="supplier">Supplier-authorised photos</option>
              <option value="stock">Licensed stock (shown as representative)</option>
            </SelectField>
          </div>
          <TextArea label="Evidence shown to shoppers" optional={!f.demandTag} value={f.demandNote} error={errors.demandNote} onChange={(e) => set('demandNote', e.target.value)} rows={3} placeholder="e.g. Storage and organisation lead home decor orders in Shiprocket's 2026 trend data." />
        </Section>

        <Section title="Sourcing research" desc="Admin only. Never shown on the store or returned by public APIs.">
          {!f.sourcing ? (
            <Button variant="outline" size="sm" onClick={() => set('sourcing', blankSourcing())}><LuPlus size={15} /> Add sourcing notes</Button>
          ) : (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <TextField label="Supplier price from (₹)" type="number" min={0} value={f.sourcing.supplierPriceMin || ''} error={errors.supplierPrice} onChange={(e) => set('sourcing', { ...f.sourcing!, supplierPriceMin: num(e.target.value) })} />
                <TextField label="Supplier price to (₹)" type="number" min={0} value={f.sourcing.supplierPriceMax || ''} onChange={(e) => set('sourcing', { ...f.sourcing!, supplierPriceMax: num(e.target.value) })} />
                <TextField label="Price unit" value={f.sourcing.priceUnit} onChange={(e) => set('sourcing', { ...f.sourcing!, priceUnit: e.target.value })} />
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <TextField label="Minimum order (MOQ)" value={f.sourcing.moq} onChange={(e) => set('sourcing', { ...f.sourcing!, moq: e.target.value })} />
                <TextField label="Supplier regions" value={f.sourcing.regions} onChange={(e) => set('sourcing', { ...f.sourcing!, regions: e.target.value })} />
                <TextField label="Researched on" type="date" value={f.sourcing.researchedAt.slice(0, 10)} onChange={(e) => set('sourcing', { ...f.sourcing!, researchedAt: e.target.value })} />
              </div>
              <TextArea label="Notes" optional value={f.sourcing.notes} onChange={(e) => set('sourcing', { ...f.sourcing!, notes: e.target.value })} rows={2} />
              <div>
                <p className="mb-2 text-sm font-semibold">Sources</p>
                <div className="space-y-2">
                  {f.sourcing.sources.map((src, i) => (
                    <div key={i}>
                      <div className="flex gap-2">
                        <input className="input h-10 w-1/3 text-sm" placeholder="Label, e.g. IndiaMART listing" value={src.label} onChange={(e) => set('sourcing', { ...f.sourcing!, sources: f.sourcing!.sources.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} aria-label="Source label" />
                        <input className="input h-10 flex-1 text-sm" placeholder="https://" value={src.url} onChange={(e) => set('sourcing', { ...f.sourcing!, sources: f.sourcing!.sources.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)) })} aria-label="Source URL" aria-invalid={!!errors[`src-${i}`]} />
                        <a href={isUrl(src.url) ? src.url : undefined} target="_blank" rel="noreferrer" className="grid w-9 place-items-center text-muted hover:text-ink" aria-label="Open source"><LuArrowUpRight /></a>
                        <button onClick={() => set('sourcing', { ...f.sourcing!, sources: f.sourcing!.sources.filter((_, j) => j !== i) })} className="px-2 text-muted hover:text-bad" aria-label="Remove source"><LuX /></button>
                      </div>
                      {errors[`src-${i}`] && <p className="mt-1 text-[0.8rem] text-bad">{errors[`src-${i}`]}</p>}
                    </div>
                  ))}
                  <div className="flex gap-2">
                    <Button variant="ghost" size="sm" onClick={() => set('sourcing', { ...f.sourcing!, sources: [...f.sourcing!.sources, { label: '', url: '' }] })}><LuPlus size={15} /> Add source</Button>
                    <Button variant="ghost" size="sm" onClick={() => set('sourcing', null)}><LuTrash2 size={15} /> Remove sourcing notes</Button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </Section>

        <Section title="Display settings">
          <div className="max-w-sm space-y-4">
            <Toggle label="Featured on homepage" checked={f.featured} onChange={(v) => set('featured', v)} />
            <Toggle label="Bestseller badge (only with real sales data)" checked={f.bestSeller} onChange={(v) => set('bestSeller', v)} />
            <Toggle label="New arrival badge" checked={f.isNew} onChange={(v) => set('isNew', v)} />
            <Toggle label="Published (visible on store)" checked={f.active} onChange={(v) => set('active', v)} />
          </div>
        </Section>
      </div>
      <div className="sticky bottom-0 mt-6 flex justify-end gap-2 border-t border-line bg-bg/95 py-4 backdrop-blur">
        <Button variant="outline" loading={saving} onClick={() => save()}>Save{f.active ? '' : ' draft'}</Button>
        {!f.active && <Button loading={saving} onClick={() => save(true)}>Save & publish</Button>}
      </div>
    </>
  );
}
