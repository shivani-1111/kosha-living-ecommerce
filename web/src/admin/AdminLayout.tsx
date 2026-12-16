import { useState } from 'react';
import type { ReactNode } from 'react';
import { LuChartLine, LuExternalLink, LuFolderTree, LuHouse, LuInbox, LuLayoutDashboard, LuLink, LuLogOut, LuMenu, LuMessageSquareText, LuPackage, LuShoppingCart, LuTicketPercent, LuUsers, LuX } from 'react-icons/lu';
import { Link, useRouter } from '../lib/router';
import { cn } from '../lib/format';
import { useAuth } from '../store/auth';
import { useEscape } from '../lib/hooks';

const NAV = [
  { to: '/admin', label: 'Overview', icon: LuLayoutDashboard },
  { to: '/admin/analytics', label: 'Analytics', icon: LuChartLine },
  { to: '/admin/orders', label: 'Orders', icon: LuShoppingCart },
  { to: '/admin/products', label: 'Products & stock', icon: LuPackage },
  { to: '/admin/categories', label: 'Categories', icon: LuFolderTree },
  { to: '/admin/customers', label: 'Customers', icon: LuUsers },
  { to: '/admin/reviews', label: 'Reviews', icon: LuMessageSquareText },
  { to: '/admin/coupons', label: 'Coupons', icon: LuTicketPercent },
  { to: '/admin/homepage', label: 'Homepage', icon: LuHouse },
  { to: '/admin/marketplaces', label: 'Marketplace links', icon: LuLink },
  { to: '/admin/inbox', label: 'Messages', icon: LuInbox },
];

export function AdminLayout({ children }: { children: ReactNode }) {
  const { path, navigate } = useRouter();
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  useEscape(() => setOpen(false), open);
  const isOn = (to: string) => (to === '/admin' ? path === '/admin' : path.startsWith(to));

  const side = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-5 py-5">
        <Link to="/admin" className="leading-none">
          <span className="font-display text-2xl text-white">Kosha</span>
          <span className="ml-1.5 text-[0.62rem] font-bold tracking-[0.25em] text-white/60 uppercase">Admin</span>
        </Link>
        <button className="rounded p-1 text-white/70 lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu">
          <LuX />
        </button>
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3" aria-label="Admin">
        {NAV.map(({ to, label, icon: Icon }) => (
          <Link key={to} to={to} onClick={() => setOpen(false)} className={cn('flex items-center gap-3 rounded-lg px-3 py-2.5 text-[0.9rem] font-medium transition-colors', isOn(to) ? 'bg-white/12 text-white' : 'text-white/65 hover:bg-white/6 hover:text-white')}>
            <Icon size={17} /> {label}
          </Link>
        ))}
      </nav>
      <div className="border-t border-white/10 p-3">
        <Link to="/" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-[0.9rem] text-white/65 hover:bg-white/6 hover:text-white">
          <LuExternalLink size={17} /> View store
        </Link>
        <button
          onClick={async () => {
            await logout();
            navigate('/login');
          }}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-[0.9rem] text-white/65 hover:bg-white/6 hover:text-white"
        >
          <LuLogOut size={17} /> Sign out
        </button>
        <p className="truncate px-3 pt-2 text-xs text-white/45">{user?.email}</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-bg lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="sticky top-0 hidden h-screen bg-night lg:block">{side}</aside>
      {open && (
        <div className="fixed inset-0 z-50 bg-black/50 lg:hidden" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
          <aside className="drawer-in h-full w-72 bg-night">{side}</aside>
        </div>
      )}
      <div className="min-w-0">
        <div className="sticky top-0 z-30 flex items-center gap-3 border-b border-line bg-bg/95 px-4 py-3 backdrop-blur lg:hidden">
          <button onClick={() => setOpen(true)} className="rounded p-1.5" aria-label="Open admin menu">
            <LuMenu size={22} />
          </button>
          <span className="font-display text-xl">Kosha Admin</span>
        </div>
        <main className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:px-10 lg:py-10">{children}</main>
      </div>
    </div>
  );
}

export function AdminHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[1.75rem] font-bold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ title, action, children, className, pad = true }: { title?: string; action?: ReactNode; children: ReactNode; className?: string; pad?: boolean }) {
  return (
    <section className={cn('rounded-xl border border-line bg-surface', className)}>
      {title && (
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <h2 className="font-semibold">{title}</h2>
          {action}
        </div>
      )}
      <div className={pad ? 'p-5' : ''}>{children}</div>
    </section>
  );
}

export function Table({ head, children, empty }: { head: ReactNode[]; children: ReactNode; empty?: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-line text-[0.75rem] tracking-wide text-muted uppercase">
          <tr>
            {head.map((h, i) => (
              <th key={i} className="px-4 py-3 font-semibold whitespace-nowrap">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
      {empty}
    </div>
  );
}
