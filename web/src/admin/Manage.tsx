import { assetUrl } from '../components/product/Photo';
import { useState } from 'react';
import { LuArrowUpRight, LuBadgeCheck, LuCheck, LuImagePlus, LuMail, LuPencil, LuPlus, LuStar, LuTrash2, LuX } from 'react-icons/lu';
import { DEMAND_LABELS, type Banner, type Category, type Coupon, type ReviewStatus } from '@shared/types';
import { api, ApiError } from '../api';
import { useAsync, useDocumentTitle } from '../lib/hooks';
import { Link } from '../lib/router';
import { cn, dateTime, inr, shortDate, slugify } from '../lib/format';
import { useToast } from '../store/toast';
import { Badge, Button, ConfirmDialog, EmptyState, ErrorState, Modal, SelectField, Spinner, Stars, TextArea, TextField, Toggle } from '../components/ui';
import { Photo } from '../components/product/Photo';
import { AdminHeader, Panel, Table } from './AdminLayout';

/* ---------------- Categories ---------------- */
export function CategoriesAdmin() {
  useDocumentTitle('Categories');
  const { data, loading, error, reload } = useAsync(() => api.categories(), []);
  const toast = useToast();
  const [edit, setEdit] = useState<(Omit<Category, 'id'> & { id?: string }) | null>(null);
  const [del, setDel] = useState<Category | null>(null);
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!edit) return;
    const e: Record<string, string> = {};
    if (edit.name.trim().length < 2) e.name = 'Enter a name.';
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(edit.slug)) e.slug = 'Lowercase letters, numbers and hyphens only.';
    if (!edit.imageUrl) e.imageUrl = 'Upload a cover photo.';
    setErr(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const { productCount: _pc, ...payload } = edit;
      await api.admin.saveCategory(payload);
      toast({ kind: 'success', text: 'Category saved.' });
      setEdit(null);
      reload();
    } catch (x) {
      if (x instanceof ApiError && x.fields) setErr(x.fields);
      toast({ kind: 'error', text: (x as Error).message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <AdminHeader
        title="Categories"
        subtitle="Organise the catalogue. Order controls how categories appear on the homepage and menus."
        actions={<Button onClick={() => { setErr({}); setEdit({ name: '', slug: '', description: '', sort: (data?.length ?? 0) + 1, imageUrl: '' }); }}><LuPlus size={16} /> Add category</Button>}
      />
      {error ? <ErrorState error={error} onRetry={reload} /> : loading ? <Spinner /> : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {data!.map((c) => (
            <div key={c.id} className="overflow-hidden rounded-xl border border-line bg-surface">
              <div className="aspect-[4/3] bg-sunken"><Photo src={c.imageUrl} alt={c.name} sizes="25vw" /></div>
              <div className="p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="font-semibold">{c.name}</h2>
                  <span className="tnum text-xs text-muted">{c.productCount} products</span>
                </div>
                <p className="mt-1 line-clamp-2 text-sm text-ink-2">{c.description}</p>
                <div className="mt-3 flex gap-3 text-sm font-semibold">
                  <button className="flex items-center gap-1 text-accent" onClick={() => { setErr({}); setEdit({ ...c }); }}><LuPencil size={14} /> Edit</button>
                  <button className="flex items-center gap-1 text-muted hover:text-bad" onClick={() => setDel(c)}><LuTrash2 size={14} /> Delete</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Edit category' : 'New category'} footer={<><Button variant="ghost" onClick={() => setEdit(null)}>Cancel</Button><Button loading={busy} onClick={save}>Save category</Button></>}>
        {edit && (
          <div className="space-y-4">
            <TextField label="Name" value={edit.name} error={err.name} onChange={(e) => setEdit({ ...edit, name: e.target.value, slug: edit.id ? edit.slug : slugify(e.target.value) })} />
            <TextField label="URL slug" value={edit.slug} error={err.slug} onChange={(e) => setEdit({ ...edit, slug: e.target.value })} hint={`/category/${edit.slug}`} />
            <TextArea label="Description" value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} rows={2} />
            <TextField label="Display order" type="number" value={edit.sort} onChange={(e) => setEdit({ ...edit, sort: Number(e.target.value) })} />
            <div>
              <p className="mb-1.5 text-[0.7rem] font-medium tracking-[0.14em] text-ink-2 uppercase">Cover photo</p>
              <div className="flex items-center gap-4">
                <span className="block h-24 w-20 shrink-0 overflow-hidden rounded-sm bg-sunken">{edit.imageUrl && <Photo src={edit.imageUrl} alt="" sizes="80px" />}</span>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-sm border border-line px-4 py-2 text-[0.68rem] font-medium tracking-[0.16em] uppercase hover:border-ink">
                  <LuImagePlus size={15} /> {edit.imageUrl ? 'Replace' : 'Upload'}
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; try { setEdit({ ...edit, imageUrl: await api.admin.uploadImage(f) }); } catch (x) { toast({ kind: 'error', text: (x as Error).message }); } }} />
                </label>
              </div>
              {err.imageUrl && <p className="mt-1 text-[0.8rem] text-bad">{err.imageUrl}</p>}
            </div>
          </div>
        )}
      </Modal>
      <ConfirmDialog
        open={!!del}
        title={`Delete ${del?.name}?`}
        body={del?.productCount ? `This category still has ${del.productCount} products. Move them to another category first.` : 'This cannot be undone.'}
        confirmLabel="Delete category"
        danger
        onCancel={() => setDel(null)}
        onConfirm={async () => {
          try {
            await api.admin.deleteCategory(del!.id);
            toast({ kind: 'success', text: 'Category deleted.' });
            reload();
          } catch (x) {
            toast({ kind: 'error', text: (x as Error).message });
          }
          setDel(null);
        }}
      />
    </>
  );
}

/* ---------------- Reviews ---------------- */
export function ReviewsAdmin() {
  useDocumentTitle('Reviews');
  const [status, setStatus] = useState<ReviewStatus | ''>('pending');
  const { data, loading, error, reload, setData } = useAsync(() => api.admin.reviews(status), [status]);
  const all = useAsync(() => api.admin.reviews(''), [data]);
  const toast = useToast();
  const [del, setDel] = useState<string | null>(null);
  const counts = (s: ReviewStatus) => all.data?.filter((r) => r.status === s).length ?? 0;

  const moderate = async (id: string, patch: { status?: ReviewStatus; featured?: boolean }, msg: string) => {
    const r = await api.admin.moderateReview(id, patch);
    setData((data ?? []).map((x) => (x.id === id ? r : x)).filter((x) => !status || x.status === status));
    toast({ kind: 'success', text: msg });
  };

  return (
    <>
      <AdminHeader title="Reviews" subtitle="New and edited reviews wait here until approved." />
      <div className="mb-4 flex flex-wrap gap-1.5" role="group" aria-label="Filter reviews">
        {([['pending', `Pending (${counts('pending')})`], ['approved', `Approved (${counts('approved')})`], ['rejected', `Rejected (${counts('rejected')})`], ['', 'All']] as const).map(([k, l]) => (
          <button key={k} onClick={() => setStatus(k)} aria-pressed={status === k} className={cn('rounded-sm px-3.5 py-1.5 text-sm font-semibold', status === k ? 'bg-ink text-bg' : 'border border-line bg-surface hover:border-ink/40')}>{l}</button>
        ))}
      </div>
      {error ? <ErrorState error={error} onRetry={reload} /> : loading ? <Spinner /> : data!.length === 0 ? (
        <EmptyState icon={<LuCheck />} title="Nothing to review" body={status === 'pending' ? 'You are all caught up. New reviews will appear here.' : 'No reviews in this view.'} />
      ) : (
        <div className="space-y-3">
          {data!.map((r) => (
            <article key={r.id} className="rounded-xl border border-line bg-surface p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Stars value={r.rating} />
                    <h2 className="font-semibold">{r.title}</h2>
                    <Badge tone={r.status === 'approved' ? 'good' : r.status === 'rejected' ? 'bad' : 'warn'}>{r.status}</Badge>
                    {r.featured && <Badge tone="accent">Featured</Badge>}
                  </div>
                  <p className="mt-2 max-w-3xl text-sm text-ink-2">{r.body}</p>
                  {r.images.length > 0 && <div className="mt-2 flex gap-2">{r.images.map((src, i) => <img key={i} src={src} alt="" className="size-16 rounded object-cover" />)}</div>}
                  <p className="mt-2 text-xs text-muted">
                    {r.author}
                    {r.verified && <span className="ml-1.5 inline-flex items-center gap-0.5 text-good"><LuBadgeCheck size={12} /> Verified buyer</span>} · {shortDate(r.createdAt)} · on <span className="font-semibold text-ink-2">{r.productName}</span>
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {r.status !== 'approved' && <Button size="sm" onClick={() => moderate(r.id, { status: 'approved' }, 'Review approved')}><LuCheck size={14} /> Approve</Button>}
                  {r.status !== 'rejected' && <Button size="sm" variant="outline" onClick={() => moderate(r.id, { status: 'rejected' }, 'Review rejected')}><LuX size={14} /> Reject</Button>}
                  {r.status === 'approved' && (
                    <Button size="sm" variant="ghost" onClick={() => moderate(r.id, { featured: !r.featured }, r.featured ? 'Removed from homepage' : 'Featured on homepage')}>
                      <LuStar size={14} fill={r.featured ? 'currentColor' : 'none'} /> {r.featured ? 'Unfeature' : 'Feature'}
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" className="text-bad" onClick={() => setDel(r.id)} aria-label="Delete review"><LuTrash2 size={14} /></Button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
      <ConfirmDialog open={!!del} title="Delete this review?" body="It will be removed permanently and the product rating recalculated." confirmLabel="Delete" danger onCancel={() => setDel(null)} onConfirm={async () => { await api.admin.deleteReview(del!); setData((data ?? []).filter((x) => x.id !== del)); setDel(null); toast({ kind: 'success', text: 'Review deleted.' }); }} />
    </>
  );
}

/* ---------------- Coupons ---------------- */
type CouponDraft = Omit<Coupon, 'id' | 'used'> & { id?: string };
const blankCoupon = (): CouponDraft => ({ code: '', description: '', type: 'percent', value: 10, minPurchase: 0, maxDiscount: null, expiresAt: null, usageLimit: null, active: true });

export function CouponsAdmin() {
  useDocumentTitle('Coupons');
  const { data, loading, error, reload } = useAsync(() => api.admin.coupons(), []);
  const toast = useToast();
  const [edit, setEdit] = useState<CouponDraft | null>(null);
  const [del, setDel] = useState<Coupon | null>(null);
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!edit) return;
    const e: Record<string, string> = {};
    if (!/^[A-Z0-9]{3,20}$/.test(edit.code)) e.code = '3 to 20 letters or numbers, no spaces.';
    if (!(edit.value > 0)) e.value = 'Enter a discount above 0.';
    if (edit.type === 'percent' && edit.value > 90) e.value = 'Percentage discounts are capped at 90%.';
    if (edit.minPurchase < 0) e.minPurchase = 'Cannot be negative.';
    setErr(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      await api.admin.saveCoupon(edit);
      toast({ kind: 'success', text: `Coupon ${edit.code} saved.` });
      setEdit(null);
      reload();
    } catch (x) {
      if (x instanceof ApiError && x.fields) setErr(x.fields);
      toast({ kind: 'error', text: (x as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const state = (c: Coupon) => {
    if (!c.active) return <Badge>Inactive</Badge>;
    if (c.expiresAt && new Date(c.expiresAt) < new Date()) return <Badge tone="bad">Expired</Badge>;
    if (c.usageLimit != null && c.used >= c.usageLimit) return <Badge tone="warn">Used up</Badge>;
    return <Badge tone="good">Active</Badge>;
  };

  return (
    <>
      <AdminHeader title="Coupons & discounts" subtitle="Codes shoppers enter in the bag or at checkout." actions={<Button onClick={() => { setErr({}); setEdit(blankCoupon()); }}><LuPlus size={16} /> Create coupon</Button>} />
      {error ? <ErrorState error={error} onRetry={reload} /> : loading ? <Spinner /> : (
        <Panel pad={false}>
          <Table head={['Code', 'Discount', 'Minimum', 'Expires', 'Used', 'Status', '']}>
            {data!.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-3"><p className="font-mono font-bold">{c.code}</p><p className="text-xs text-muted">{c.description}</p></td>
                <td className="px-4 py-3 whitespace-nowrap">{c.type === 'percent' ? `${c.value}%` : inr(c.value)}{c.maxDiscount ? <span className="text-xs text-muted"> (max {inr(c.maxDiscount)})</span> : null}</td>
                <td className="tnum px-4 py-3">{c.minPurchase ? inr(c.minPurchase) : '—'}</td>
                <td className="px-4 py-3 whitespace-nowrap">{c.expiresAt ? shortDate(c.expiresAt) : 'Never'}</td>
                <td className="tnum px-4 py-3">{c.used}{c.usageLimit != null ? ` / ${c.usageLimit}` : ''}</td>
                <td className="px-4 py-3">{state(c)}</td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  <button className="mr-3 text-sm font-semibold text-accent" onClick={() => { setErr({}); setEdit({ ...c }); }}>Edit</button>
                  <button className="text-muted hover:text-bad" onClick={() => setDel(c)} aria-label={`Delete ${c.code}`}><LuTrash2 size={16} /></button>
                </td>
              </tr>
            ))}
          </Table>
        </Panel>
      )}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? `Edit ${edit.code}` : 'New coupon'} footer={<><Button variant="ghost" onClick={() => setEdit(null)}>Cancel</Button><Button loading={busy} onClick={save}>Save coupon</Button></>}>
        {edit && (
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Coupon code" value={edit.code} error={err.code} onChange={(e) => setEdit({ ...edit, code: e.target.value.toUpperCase().replace(/\s/g, '') })} className="font-mono uppercase" />
            <SelectField label="Discount type" value={edit.type} onChange={(e) => setEdit({ ...edit, type: e.target.value as Coupon['type'] })}>
              <option value="percent">Percentage</option>
              <option value="fixed">Fixed amount (₹)</option>
            </SelectField>
            <TextField label={edit.type === 'percent' ? 'Percentage off' : 'Amount off (₹)'} type="number" min={0} value={edit.value} error={err.value} onChange={(e) => setEdit({ ...edit, value: Number(e.target.value) })} />
            <TextField label="Maximum discount (₹)" optional type="number" min={0} value={edit.maxDiscount ?? ''} onChange={(e) => setEdit({ ...edit, maxDiscount: e.target.value ? Number(e.target.value) : null })} disabled={edit.type === 'fixed'} />
            <TextField label="Minimum purchase (₹)" type="number" min={0} value={edit.minPurchase} error={err.minPurchase} onChange={(e) => setEdit({ ...edit, minPurchase: Number(e.target.value) })} />
            <TextField label="Usage limit" optional type="number" min={1} value={edit.usageLimit ?? ''} onChange={(e) => setEdit({ ...edit, usageLimit: e.target.value ? Number(e.target.value) : null })} hint="Total redemptions across all customers" />
            <TextField label="Expires on" optional type="date" value={edit.expiresAt?.slice(0, 10) ?? ''} onChange={(e) => setEdit({ ...edit, expiresAt: e.target.value ? new Date(`${e.target.value}T23:59:59`).toISOString() : null })} />
            <TextField label="Description" optional value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} />
            <div className="sm:col-span-2"><Toggle label="Active" checked={edit.active} onChange={(v) => setEdit({ ...edit, active: v })} /></div>
          </div>
        )}
      </Modal>
      <ConfirmDialog open={!!del} title={`Delete ${del?.code}?`} body="Shoppers will no longer be able to use this code. Past orders are unaffected." confirmLabel="Delete coupon" danger onCancel={() => setDel(null)} onConfirm={async () => { await api.admin.deleteCoupon(del!.id); setDel(null); reload(); toast({ kind: 'success', text: 'Coupon deleted.' }); }} />
    </>
  );
}

/* ---------------- Homepage (banners + featured) ---------------- */
export function HomepageAdmin() {
  useDocumentTitle('Homepage');
  const banners = useAsync(() => api.admin.banners(), []);
  const products = useAsync(() => api.admin.products(), []);
  const toast = useToast();
  const [edit, setEdit] = useState<(Omit<Banner, 'id'> & { id?: string }) | null>(null);
  const [busy, setBusy] = useState(false);

  const saveBanner = async () => {
    if (!edit) return;
    if (edit.title.trim().length < 3) return toast({ kind: 'error', text: 'Give the banner a headline.' });
    setBusy(true);
    try {
      await api.admin.saveBanner(edit);
      toast({ kind: 'success', text: 'Banner saved. The first active banner is shown in the hero.' });
      setEdit(null);
      banners.reload();
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (id: string, k: 'featured' | 'bestSeller', v: boolean) => {
    const p = products.data!.find((x) => x.id === id)!;
    const saved = await api.admin.saveProduct({ ...p, [k]: v });
    products.setData(products.data!.map((x) => (x.id === id ? saved : x)));
  };

  return (
    <>
      <AdminHeader title="Homepage" subtitle="Hero banner and the products featured on the homepage." actions={<Link to="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent">View homepage <LuArrowUpRight size={15} /></Link>} />
      <div className="space-y-6">
        <Panel title="Hero banners" action={<Button size="sm" onClick={() => setEdit({ eyebrow: '', title: '', subtitle: '', ctaLabel: 'Shop now', ctaHref: '/shop', secondaryLabel: 'Explore products', secondaryHref: '/shop', active: true, sort: (banners.data?.length ?? 0) + 1 })}><LuPlus size={15} /> Add banner</Button>}>
          {banners.loading ? <Spinner /> : (
            <ul className="space-y-3">
              {banners.data!.map((b, i) => (
                <li key={b.id} className="flex flex-wrap items-center gap-4 rounded-lg border border-line p-4">
                  {b.imageUrl ? <img src={assetUrl(b.imageUrl)} alt="" className="h-16 w-28 rounded object-cover" /> : <span className="flex h-16 w-28 items-center justify-center rounded bg-sunken text-xs text-muted">Illustration</span>}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-muted">{b.eyebrow}</p>
                    <p className="font-semibold">{b.title}</p>
                    <p className="text-xs text-muted">Buttons: {b.ctaLabel} → {b.ctaHref} · {b.secondaryLabel} → {b.secondaryHref}</p>
                  </div>
                  {b.active ? (i === banners.data!.findIndex((x) => x.active) ? <Badge tone="good">Showing now</Badge> : <Badge>Active, queued</Badge>) : <Badge>Inactive</Badge>}
                  <button className="text-sm font-semibold text-accent" onClick={() => setEdit({ ...b })}>Edit</button>
                  <button className="text-muted hover:text-bad" aria-label="Delete banner" onClick={async () => { await api.admin.deleteBanner(b.id); banners.reload(); toast({ kind: 'success', text: 'Banner deleted.' }); }}><LuTrash2 size={16} /></button>
                </li>
              ))}
              {banners.data!.length === 0 && <p className="text-sm text-muted">No banners. The homepage shows the default hero.</p>}
            </ul>
          )}
        </Panel>
        <Panel title="Homepage merchandising" pad={false}>
          <p className="border-b border-line px-4 py-3 text-sm text-muted">Popular choices and Trending now are filled from each product's evidence-based demand label (edit it on the product). Only switch on a Bestseller badge when your own sales data supports it; units sold below are real orders placed in this store.</p>
          {products.loading ? <Spinner /> : (
            <Table head={['Product', 'Demand label', 'Units sold', 'Featured on homepage', 'Bestseller badge']}>
              {products.data!.filter((p) => p.active).map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-2.5 font-medium">{p.name}</td>
                  <td className="px-4 py-2.5 text-sm text-ink-2">{p.demandTag ? DEMAND_LABELS[p.demandTag] : '—'}</td>
                  <td className="tnum px-4 py-2.5 text-sm">{p.sold}</td>
                  <td className="px-4 py-2.5"><Toggle label={p.featured ? 'Yes' : 'No'} checked={p.featured} onChange={(v) => toggle(p.id, 'featured', v)} /></td>
                  <td className="px-4 py-2.5"><Toggle label={p.bestSeller ? 'Yes' : 'No'} checked={p.bestSeller} onChange={(v) => toggle(p.id, 'bestSeller', v)} /></td>
                </tr>
              ))}
            </Table>
          )}
        </Panel>
      </div>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Edit banner' : 'New banner'} wide footer={<><Button variant="ghost" onClick={() => setEdit(null)}>Cancel</Button><Button loading={busy} onClick={saveBanner}>Save banner</Button></>}>
        {edit && (
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Eyebrow" value={edit.eyebrow} onChange={(e) => setEdit({ ...edit, eyebrow: e.target.value })} placeholder="e.g. The winter edit" />
            <TextField label="Display order" type="number" value={edit.sort} onChange={(e) => setEdit({ ...edit, sort: Number(e.target.value) })} />
            <div className="sm:col-span-2"><TextField label="Headline" value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} /></div>
            <div className="sm:col-span-2"><TextArea label="Description" value={edit.subtitle} onChange={(e) => setEdit({ ...edit, subtitle: e.target.value })} rows={2} /></div>
            <TextField label="Primary button label" value={edit.ctaLabel} onChange={(e) => setEdit({ ...edit, ctaLabel: e.target.value })} />
            <TextField label="Primary button link" value={edit.ctaHref} onChange={(e) => setEdit({ ...edit, ctaHref: e.target.value })} hint="A store path such as /shop or /category/bedding-bath" />
            <TextField label="Secondary button label" value={edit.secondaryLabel} onChange={(e) => setEdit({ ...edit, secondaryLabel: e.target.value })} />
            <TextField label="Secondary button link" value={edit.secondaryHref} onChange={(e) => setEdit({ ...edit, secondaryHref: e.target.value })} />
            <div className="sm:col-span-2">
              <p className="mb-1.5 text-sm font-semibold text-ink-2">Banner image <span className="font-normal text-muted">(optional; without one the illustrated still life is used)</span></p>
              <div className="flex items-center gap-3">
                {edit.imageUrl && <img src={assetUrl(edit.imageUrl)} alt="" className="h-20 w-36 rounded object-cover" />}
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-sm border border-line px-4 py-2 text-sm font-semibold hover:border-ink">
                  <LuImagePlus size={16} /> {edit.imageUrl ? 'Replace' : 'Upload'}
                  <input type="file" accept="image/*" className="sr-only" onChange={async (e) => { const file = e.target.files?.[0]; if (!file) return; try { setEdit({ ...edit, imageUrl: await api.admin.uploadImage(file) }); } catch (x) { toast({ kind: 'error', text: (x as Error).message }); } }} />
                </label>
                {edit.imageUrl && <button className="text-sm text-bad" onClick={() => setEdit({ ...edit, imageUrl: undefined })}>Remove</button>}
              </div>
            </div>
            <div className="sm:col-span-2"><Toggle label="Active" checked={edit.active} onChange={(v) => setEdit({ ...edit, active: v })} /></div>
          </div>
        )}
      </Modal>
    </>
  );
}

/* ---------------- Marketplace overview ---------------- */
export function MarketplacesAdmin() {
  useDocumentTitle('Marketplace links');
  const { data, loading, error, reload } = useAsync(() => api.admin.products(), []);
  const cols = ['amazon', 'flipkart', 'meesho'] as const;
  return (
    <>
      <AdminHeader title="Marketplace links" subtitle="Where each product is also sold. Edit a product to add, change or remove its links." />
      {error ? <ErrorState error={error} onRetry={reload} /> : loading ? <Spinner /> : (
        <Panel pad={false}>
          <Table head={['Product', 'Amazon', 'Flipkart', 'Meesho', 'Other', '']}>
            {data!.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3 font-medium">{p.name}</td>
                {cols.map((m) => {
                  const l = p.marketplaceLinks.find((x) => x.marketplace === m);
                  return (
                    <td key={m} className="px-4 py-3">
                      {l ? <a href={l.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold text-good hover:underline"><LuCheck size={14} /> Open <LuArrowUpRight size={12} /></a> : <span className="text-sm text-muted">Not listed</span>}
                    </td>
                  );
                })}
                <td className="px-4 py-3 text-sm">{p.marketplaceLinks.filter((l) => l.marketplace === 'other').map((l) => l.label).join(', ') || <span className="text-muted">—</span>}</td>
                <td className="px-4 py-3 text-right"><Link to={`/admin/products/${p.id}`} className="text-sm font-semibold text-accent">Edit links</Link></td>
              </tr>
            ))}
          </Table>
        </Panel>
      )}
    </>
  );
}

/* ---------------- Inbox ---------------- */
export function InboxAdmin() {
  useDocumentTitle('Messages');
  const msgs = useAsync(() => api.admin.messages(), []);
  const subs = useAsync(() => api.admin.subscribers(), []);
  const [open, setOpen] = useState<string | null>(null);
  return (
    <>
      <AdminHeader title="Messages" subtitle="Contact-form messages and newsletter subscribers." />
      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <Panel title={`Contact messages (${msgs.data?.filter((m) => !m.read).length ?? 0} unread)`} pad={false}>
          {msgs.loading ? <Spinner /> : msgs.data!.length === 0 ? <p className="p-5 text-sm text-muted">No messages yet.</p> : (
            <ul className="divide-y divide-line">
              {msgs.data!.map((m) => (
                <li key={m.id}>
                  <button
                    className="flex w-full items-start gap-3 px-5 py-4 text-left hover:bg-sunken/60"
                    aria-expanded={open === m.id}
                    onClick={async () => {
                      setOpen(open === m.id ? null : m.id);
                      if (!m.read) {
                        await api.admin.markMessageRead(m.id);
                        msgs.setData(msgs.data!.map((x) => (x.id === m.id ? { ...x, read: true } : x)));
                      }
                    }}
                  >
                    <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', m.read ? 'bg-transparent' : 'bg-accent')} aria-label={m.read ? undefined : 'Unread'} />
                    <span className="min-w-0 flex-1">
                      <span className="flex justify-between gap-3"><span className={cn('truncate', !m.read && 'font-semibold')}>{m.subject}</span><span className="shrink-0 text-xs text-muted">{dateTime(m.createdAt)}</span></span>
                      <span className="block text-sm text-muted">{m.name} · {m.email}</span>
                      {open === m.id && <span className="mt-2 block text-sm whitespace-pre-wrap text-ink-2">{m.body}</span>}
                    </span>
                  </button>
                  {open === m.id && (
                    <div className="px-10 pb-4">
                      <a href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject}`)}`} className="inline-flex items-center gap-1.5 rounded-sm border border-line px-3.5 py-1.5 text-sm font-semibold hover:border-ink"><LuMail size={14} /> Reply by email</a>
                      <span className="ml-2 text-xs text-muted">{m.email}</span>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title={`Newsletter subscribers (${subs.data?.length ?? 0})`} pad={false}>
          {subs.loading ? <Spinner /> : (
            <ul className="max-h-[480px] divide-y divide-line overflow-y-auto">
              {subs.data!.map((s) => (
                <li key={s.email} className="flex justify-between gap-3 px-5 py-2.5 text-sm"><span className="truncate">{s.email}</span><span className="shrink-0 text-muted">{shortDate(s.createdAt)}</span></li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
