import { useState } from 'react';
import { LuTrendingDown, LuTrendingUp, LuTriangleAlert } from 'react-icons/lu';
import { api, isDemo } from '../api';
import { useAsync, useDocumentTitle } from '../lib/hooks';
import { Link } from '../lib/router';
import { cn, inr, shortDate } from '../lib/format';
import { Badge, ErrorState, Spinner } from '../components/ui';
import { StatusBadge } from '../components/OrderTimeline';
import { ProductImageView } from '../components/product/Photo';
import { AdminHeader, Panel, Table } from './AdminLayout';
import { BarChart, RankBars, TrendChart } from './Charts';

function DemoDataNote() {
  if (!isDemo) return null;
  return (
    <p className="mb-6 rounded-sm border border-line bg-sunken px-4 py-3 text-sm text-ink-2">
      <strong className="font-semibold text-ink">Sample data.</strong> In this demo, the historical orders, customers and revenue below are generated so the dashboard has something to show. They are not real sales. Orders you place in the demo are added on top.
    </p>
  );
}

function RangePicker({ days, setDays }: { days: number; setDays: (d: number) => void }) {
  return (
    <div className="inline-flex rounded-sm border border-line bg-surface p-0.5 text-sm" role="group" aria-label="Date range">
      {[7, 30, 60].map((d) => (
        <button key={d} onClick={() => setDays(d)} aria-pressed={days === d} className={cn('rounded-sm px-3.5 py-1.5 font-semibold', days === d ? 'bg-ink text-bg' : 'text-ink-2 hover:text-ink')}>
          {d} days
        </button>
      ))}
    </div>
  );
}

function Kpi({ label, value, delta, to, warn }: { label: string; value: string; delta?: number | null; to?: string; warn?: boolean }) {
  const body = (
    <div className={cn('h-full rounded-xl border bg-surface p-5 transition', warn ? 'border-warn/50' : 'border-line', to && 'hover:border-ink/40')}>
      <p className="text-sm text-muted">{label}</p>
      <p className="tnum mt-2 text-[1.7rem] leading-none font-bold">{value}</p>
      {delta != null && (
        <p className={cn('mt-2 flex items-center gap-1 text-xs font-semibold', delta >= 0 ? 'text-good' : 'text-bad')}>
          {delta >= 0 ? <LuTrendingUp size={14} /> : <LuTrendingDown size={14} />} {delta >= 0 ? '+' : ''}
          {delta}% vs previous period
        </p>
      )}
    </div>
  );
  return to ? <Link to={to} className="block">{body}</Link> : body;
}

export function Dashboard() {
  useDocumentTitle('Admin overview');
  const [days, setDays] = useState(30);
  const { data: s, loading, error, reload } = useAsync(() => api.admin.stats(days), [days]);
  if (error) return <ErrorState error={error} onRetry={reload} />;
  return (
    <>
      <AdminHeader title="Overview" subtitle="How the store is doing, and what needs attention." actions={<RangePicker days={days} setDays={setDays} />} />
      <DemoDataNote />
      {loading && !s ? (
        <Spinner />
      ) : s ? (
        <div className={cn('space-y-6', loading && 'opacity-60')}>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
            <Kpi label={`Revenue, ${days}d`} value={inr(s.revenue)} delta={s.revenueChangePct} to="/admin/analytics" />
            <Kpi label={`Orders, ${days}d`} value={String(s.orders)} to="/admin/orders" />
            <Kpi label="Avg. order value" value={inr(s.averageOrderValue)} />
            <Kpi label="To fulfil" value={String(s.pendingOrders)} to="/admin/orders" warn={s.pendingOrders > 0} />
            <Kpi label="Customers" value={String(s.customers)} to="/admin/customers" />
            <Kpi label="Products" value={String(s.products)} to="/admin/products" />
          </div>

          <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
            <Panel title="Revenue" action={<span className="text-xs text-muted">Paid and COD orders, excluding cancellations</span>}>
              <TrendChart data={s.daily} valueKey="revenue" label="Revenue" />
            </Panel>
            <Panel title="Low stock" action={<Link to="/admin/products?filter=low" className="text-sm font-semibold text-accent">Manage stock</Link>} pad={false}>
              {s.lowStock.length === 0 ? (
                <p className="p-5 text-sm text-muted">All products are above their low-stock threshold.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {s.lowStock.slice(0, 6).map((p) => (
                    <li key={p.id} className="flex items-center gap-3 px-5 py-3">
                      <span className="block h-11 w-9 shrink-0 overflow-hidden rounded">
                        <ProductImageView image={p.images[0]} alt="" />
                      </span>
                      <Link to={`/admin/products/${p.id}`} className="min-w-0 flex-1 truncate text-sm font-medium hover:underline">{p.name}</Link>
                      <Badge tone={p.stock === 0 ? 'bad' : 'warn'}>
                        {p.stock === 0 ? <><LuTriangleAlert size={12} /> Out</> : `${p.stock} left`}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>

          <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
            <Panel title="Recent orders" action={<Link to="/admin/orders" className="text-sm font-semibold text-accent">All orders</Link>} pad={false}>
              <Table head={['Order', 'Customer', 'Date', 'Status', 'Total']}>
                {s.recentOrders.map((o) => (
                  <tr key={o.id} className="hover:bg-sunken/60">
                    <td className="px-4 py-3 font-semibold"><Link to={`/admin/orders/${o.number}`} className="hover:underline">{o.number}</Link></td>
                    <td className="px-4 py-3">{o.customerName}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-muted">{shortDate(o.createdAt)}</td>
                    <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
                    <td className="tnum px-4 py-3 text-right font-semibold">{inr(o.total)}</td>
                  </tr>
                ))}
              </Table>
            </Panel>
            <Panel title="Top products">
              {s.topProducts.length ? <RankBars rows={s.topProducts.map((t) => ({ label: t.product.name, value: t.revenue, sub: `· ${t.units} sold` }))} /> : <p className="text-sm text-muted">No sales in this period.</p>}
            </Panel>
          </div>

          <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
            <Panel title="Orders per day">
              <BarChart data={s.daily} valueKey="orders" label="Orders" />
            </Panel>
            <Panel title="Order statistics">
              <ul className="space-y-2.5">
                {s.statusCounts.map((sc) => (
                  <li key={sc.status} className="flex items-center justify-between text-sm">
                    <StatusBadge status={sc.status} />
                    <span className="tnum font-semibold">{sc.count}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          </div>
        </div>
      ) : null}
    </>
  );
}

export function Analytics() {
  useDocumentTitle('Analytics');
  const [days, setDays] = useState(60);
  const { data: s, loading, error, reload } = useAsync(() => api.admin.stats(days), [days]);
  if (error) return <ErrorState error={error} onRetry={reload} />;
  return (
    <>
      <AdminHeader title="Analytics" subtitle="Sales performance over time." actions={<RangePicker days={days} setDays={setDays} />} />
      <DemoDataNote />
      {loading && !s ? (
        <Spinner />
      ) : s ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Kpi label="Revenue" value={inr(s.revenue)} delta={s.revenueChangePct} />
            <Kpi label="Orders" value={String(s.orders)} />
            <Kpi label="Avg. order value" value={inr(s.averageOrderValue)} />
            <Kpi label="Units sold" value={String(s.topProducts.reduce((n, t) => n + t.units, 0))} />
          </div>
          <Panel title="Daily revenue">
            <TrendChart data={s.daily} valueKey="revenue" label="Revenue" height={280} />
          </Panel>
          <div className="grid gap-6 lg:grid-cols-2">
            <Panel title="Revenue by category">
              <RankBars rows={s.categorySales.map((c) => ({ label: c.name, value: c.revenue }))} />
            </Panel>
            <Panel title="Best-selling products">
              <RankBars rows={s.topProducts.map((t) => ({ label: t.product.name, value: t.revenue, sub: `· ${t.units} units` }))} />
            </Panel>
          </div>
          <Panel title="Daily orders">
            <BarChart data={s.daily} valueKey="orders" label="Orders" />
          </Panel>
          <Panel title="Daily figures" pad={false}>
            <div className="max-h-96 overflow-y-auto">
              <Table head={['Date', 'Orders', 'Revenue']}>
                {[...s.daily].reverse().map((d) => (
                  <tr key={d.date}>
                    <td className="px-4 py-2">{shortDate(d.date)}</td>
                    <td className="tnum px-4 py-2">{d.orders}</td>
                    <td className="tnum px-4 py-2">{inr(d.revenue)}</td>
                  </tr>
                ))}
              </Table>
            </div>
          </Panel>
        </div>
      ) : null}
    </>
  );
}
