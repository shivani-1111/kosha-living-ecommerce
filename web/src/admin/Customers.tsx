import { useState } from 'react';
import { LuArrowLeft, LuSearch, LuUsers } from 'react-icons/lu';
import { api } from '../api';
import { useAsync, useDebounced, useDocumentTitle } from '../lib/hooks';
import { Link } from '../lib/router';
import { cn, inr, shortDate } from '../lib/format';
import { useToast } from '../store/toast';
import { Badge, Button, ConfirmDialog, EmptyState, ErrorState, Spinner } from '../components/ui';
import { StatusBadge } from '../components/OrderTimeline';
import { AdminHeader, Panel, Table } from './AdminLayout';

export function CustomersAdmin() {
  useDocumentTitle('Customers');
  const [q, setQ] = useState('');
  const dq = useDebounced(q, 250);
  const { data, loading, error, reload } = useAsync(() => api.admin.customers(dq), [dq]);
  const subs = useAsync(() => api.admin.subscribers(), []);
  const newThisMonth = data?.filter((c) => Date.now() - new Date(c.createdAt).getTime() < 30 * 864e5).length ?? 0;
  return (
    <>
      <AdminHeader title="Customers" subtitle={data ? `${data.length} registered · ${newThisMonth} joined in the last 30 days · ${subs.data?.length ?? 0} newsletter subscribers` : undefined} />
      <div className="relative mb-4 max-w-md">
        <LuSearch className="absolute top-1/2 left-3 -translate-y-1/2 text-muted" size={16} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, email or phone" className="input h-10 pl-9 text-sm" aria-label="Search customers" />
      </div>
      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading && !data ? (
        <Spinner />
      ) : (
        <Panel pad={false} className={cn(loading && 'opacity-60')}>
          <Table head={['Customer', 'Joined', 'Orders', 'Total spent', 'Last order', 'Status']} empty={data?.length === 0 ? <p className="p-8 text-center text-sm text-muted">No customers match.</p> : null}>
            {data?.map((c) => (
              <tr key={c.id} className="hover:bg-sunken/60">
                <td className="px-4 py-3">
                  <Link to={`/admin/customers/${c.id}`} className="font-semibold hover:underline">{c.name}</Link>
                  <p className="text-xs text-muted">{c.email}</p>
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-muted">{shortDate(c.createdAt)}</td>
                <td className="tnum px-4 py-3">{c.orderCount}</td>
                <td className="tnum px-4 py-3 font-semibold">{inr(c.totalSpent)}</td>
                <td className="px-4 py-3 whitespace-nowrap text-muted">{c.lastOrderAt ? shortDate(c.lastOrderAt) : '—'}</td>
                <td className="px-4 py-3">{c.active ? <Badge tone="good">Active</Badge> : <Badge tone="bad">Deactivated</Badge>}</td>
              </tr>
            ))}
          </Table>
        </Panel>
      )}
    </>
  );
}

export function CustomerAdminDetail({ id }: { id: string }) {
  const { data, loading, error, reload } = useAsync(() => api.admin.customer(id), [id]);
  const toast = useToast();
  const [confirm, setConfirm] = useState(false);
  useDocumentTitle(data?.customer.name ?? 'Customer');
  if (loading) return <Spinner />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return <EmptyState icon={<LuUsers />} title="Customer not found" body="This account may have been removed." />;
  const c = data.customer;
  return (
    <>
      <Link to="/admin/customers" className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><LuArrowLeft size={15} /> Customers</Link>
      <AdminHeader
        title={c.name}
        subtitle={`Customer since ${shortDate(c.createdAt)}`}
        actions={
          <Button variant={c.active ? 'outline' : 'primary'} onClick={() => setConfirm(true)}>
            {c.active ? 'Deactivate account' : 'Reactivate account'}
          </Button>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <div className="space-y-6">
          <Panel title="Profile">
            <dl className="space-y-2 text-sm">
              <div><dt className="text-muted">Email</dt><dd>{c.email} {c.emailVerified && <span className="text-xs text-good">(verified)</span>}</dd></div>
              <div><dt className="text-muted">Phone</dt><dd>{c.phone ?? '—'}</dd></div>
              <div><dt className="text-muted">Status</dt><dd>{c.active ? <Badge tone="good">Active</Badge> : <Badge tone="bad">Deactivated</Badge>}</dd></div>
            </dl>
          </Panel>
          <Panel title="Lifetime value">
            <p className="tnum text-3xl font-bold">{inr(c.totalSpent)}</p>
            <p className="text-sm text-muted">across {c.orderCount} completed orders</p>
          </Panel>
          <Panel title="Addresses">
            {c.addresses.length ? c.addresses.map((a) => (
              <p key={a.id} className="mb-3 text-sm text-ink-2 last:mb-0"><span className="font-semibold text-ink">{a.label}:</span> {a.line1}, {a.city}, {a.state} {a.pincode}</p>
            )) : <p className="text-sm text-muted">No saved addresses.</p>}
          </Panel>
        </div>
        <Panel title="Order history" pad={false}>
          <Table head={['Order', 'Date', 'Status', 'Total']} empty={data.orders.length === 0 ? <p className="p-8 text-center text-sm text-muted">No orders yet.</p> : null}>
            {data.orders.map((o) => (
              <tr key={o.id}>
                <td className="px-4 py-3 font-semibold"><Link to={`/admin/orders/${o.number}`} className="hover:underline">{o.number}</Link></td>
                <td className="px-4 py-3 text-muted">{shortDate(o.createdAt)}</td>
                <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
                <td className="tnum px-4 py-3 text-right font-semibold">{inr(o.total)}</td>
              </tr>
            ))}
          </Table>
        </Panel>
      </div>
      <ConfirmDialog
        open={confirm}
        title={c.active ? `Deactivate ${c.name}?` : `Reactivate ${c.name}?`}
        body={c.active ? 'They will be signed out and unable to sign in or place orders. Their order history is kept.' : 'They will be able to sign in and place orders again.'}
        confirmLabel={c.active ? 'Deactivate' : 'Reactivate'}
        danger={c.active}
        onCancel={() => setConfirm(false)}
        onConfirm={async () => {
          await api.admin.setCustomerActive(c.id, !c.active);
          toast({ kind: 'success', text: c.active ? 'Account deactivated.' : 'Account reactivated.' });
          setConfirm(false);
          reload();
        }}
      />
    </>
  );
}
