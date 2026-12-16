import { useEffect, useRef, useState } from 'react';
import { LuChevronDown, LuHeart, LuLayoutDashboard, LuLogOut, LuMenu, LuPackage, LuSearch, LuShoppingBag, LuUser, LuX } from 'react-icons/lu';
import type { Category } from '@shared/types';
import { Link, useRouter } from '../../lib/router';
import { cn } from '../../lib/format';
import { useAuth } from '../../store/auth';
import { useCart } from '../../store/cart';
import { useWishlist } from '../../store/wishlist';
import { useToast } from '../../store/toast';
import { api } from '../../api';
import { useClickOutside } from '../ui';
import { useScrollLock, useEscape } from '../../lib/hooks';
import { SearchOverlay } from './SearchOverlay';
import { Photo } from '../product/Photo';

export function Logo({ className, align = 'center', onDark }: { className?: string; align?: 'center' | 'start'; onDark?: boolean }) {
  return (
    <span className={cn('inline-flex flex-col leading-none', align === 'center' ? 'items-center' : 'items-start', className)}>
      <span className={cn('font-display text-[1.65rem] font-medium tracking-[0.32em] uppercase', align === 'center' && 'pl-[0.32em]')}>Kosha</span>
      <span className={cn('mt-1 text-[0.55rem] font-medium tracking-[0.5em] uppercase', align === 'center' && 'pl-[0.5em]', onDark ? 'text-night-ink/50' : 'text-muted')}>Living</span>
    </span>
  );
}

function CountDot({ n }: { n: number }) {
  if (!n) return null;
  return (
    <span className="tnum absolute -top-0.5 -right-0.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-ink px-1 text-[0.6rem] font-medium text-bg">
      {n > 99 ? '99+' : n}
    </span>
  );
}

export function Header() {
  const { user, isAdmin, logout } = useAuth();
  const cart = useCart();
  const wish = useWishlist();
  const toast = useToast();
  const { navigate, path } = useRouter();
  const [cats, setCats] = useState<Category[]>([]);
  const [catOpen, setCatOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const catRef = useRef<HTMLDivElement>(null);
  useClickOutside(menuRef, () => setMenuOpen(false), menuOpen);
  useClickOutside(catRef, () => setCatOpen(false), catOpen);
  useScrollLock(mobileOpen);
  useEscape(() => setMobileOpen(false), mobileOpen);

  useEffect(() => {
    api.categories().then(setCats, () => {});
  }, []);
  useEffect(() => {
    const h = () => setScrolled(window.scrollY > 8);
    h();
    window.addEventListener('scroll', h, { passive: true });
    return () => window.removeEventListener('scroll', h);
  }, []);
  useEffect(() => {
    setMobileOpen(false);
    setMenuOpen(false);
    setCatOpen(false);
  }, [path]);

  const doLogout = async () => {
    await logout();
    toast({ kind: 'success', text: 'You have signed out.' });
    navigate('/');
  };

  const nav = [
    { to: '/', label: 'Home' },
    { to: '/shop', label: 'Shop' },
  ];
  const navAfter = [
    { to: '/about', label: 'About us' },
    { to: '/contact', label: 'Contact' },
  ];
  const active = (to: string) => (to === '/' ? path === '/' : path.startsWith(to));

  return (
    <>
      <div className="bg-night text-night-ink">
        <p className="container-page py-2.5 text-center text-[0.66rem] font-medium tracking-[0.22em] uppercase">
          Complimentary shipping over ₹999
          <span className="hidden sm:inline">
            <span className="mx-2 text-champagne">·</span> 7-day returns <span className="mx-2 text-champagne">·</span> Cash on delivery
          </span>
        </p>
      </div>
      <header className={cn('sticky top-0 z-40 border-b border-line bg-bg/95 backdrop-blur-md transition-shadow', scrolled && 'shadow-[0_8px_24px_-18px_rgba(28,27,25,0.35)]')}>
        <div className="container-page grid h-16 grid-cols-[1fr_auto_1fr] items-center gap-4 lg:h-[84px]">
          <div className="flex items-center">
          <button className="-ml-2 rounded-full p-2 lg:hidden" aria-label="Open menu" onClick={() => setMobileOpen(true)}>
            <LuMenu size={22} />
          </button>

          <nav className="hidden items-center gap-8 text-[0.7rem] font-medium tracking-[0.18em] uppercase lg:flex" aria-label="Main">
            {nav.map((n) => (
              <Link key={n.to} to={n.to} className={cn('link-underline py-1 transition-colors hover:text-ink', active(n.to) ? 'text-ink' : 'text-ink-2')}>
                {n.label}
              </Link>
            ))}
            <div className="relative" ref={catRef}>
              <button className={cn('flex items-center gap-1 py-1 tracking-[0.18em] uppercase hover:text-ink', path.startsWith('/category') ? 'text-ink' : 'text-ink-2')} aria-expanded={catOpen} onClick={() => setCatOpen((o) => !o)}>
                Categories <LuChevronDown size={15} className={cn('transition-transform', catOpen && 'rotate-180')} />
              </button>
              {catOpen && (
                <div className="fade-in absolute top-full left-0 mt-5 w-[min(640px,80vw)] rounded-sm border border-line bg-surface p-5 tracking-normal normal-case shadow-xl">
                  <div className="grid grid-cols-2 gap-4">
                    {cats.map((c) => (
                      <Link key={c.id} to={`/category/${c.slug}`} className="group flex items-center gap-4">
                        <span className="block h-20 w-16 shrink-0 overflow-hidden rounded-sm bg-sunken">
                          <Photo src={c.imageUrl} alt="" className="card-img" sizes="80px" />
                        </span>
                        <span>
                          <span className="block font-display text-xl text-ink group-hover:text-accent">{c.name}</span>
                          <span className="tnum text-xs text-muted">{c.productCount} pieces</span>
                        </span>
                      </Link>
                    ))}
                  </div>
                  <Link to="/shop" className="mt-5 block border-t border-line pt-4 text-[0.68rem] font-medium tracking-[0.18em] text-ink uppercase hover:text-accent">
                    View all products →
                  </Link>
                </div>
              )}
            </div>
            {navAfter.map((n) => (
              <Link key={n.to} to={n.to} className={cn('link-underline py-1 transition-colors hover:text-ink', active(n.to) ? 'text-ink' : 'text-ink-2')}>
                {n.label}
              </Link>
            ))}
          </nav>
          </div>

          <Link to="/" aria-label="Kosha Living home" className="shrink-0">
            <Logo />
          </Link>

          <div className="flex items-center justify-end gap-0.5 sm:gap-1.5">
            <button onClick={() => setSearchOpen(true)} className="hidden items-center gap-2 px-2 py-2 text-[0.7rem] font-medium tracking-[0.18em] text-ink-2 uppercase hover:text-ink xl:flex" aria-label="Search products">
              <LuSearch size={17} /> Search
            </button>
            <button onClick={() => setSearchOpen(true)} className="rounded-full p-2.5 hover:bg-sunken xl:hidden" aria-label="Search products">
              <LuSearch size={19} />
            </button>
            <Link to="/wishlist" className="relative hidden rounded-full p-2.5 hover:bg-sunken sm:block" aria-label={`Wishlist, ${wish.ids.length} items`}>
              <LuHeart size={20} />
              <CountDot n={wish.ids.length} />
            </Link>
            <button onClick={() => cart.setDrawerOpen(true)} className="relative rounded-full p-2.5 hover:bg-sunken" aria-label={`Bag, ${cart.count} items`}>
              <LuShoppingBag size={20} />
              <CountDot n={cart.count} />
            </button>
            <div className="relative" ref={menuRef}>
              {user ? (
                <button onClick={() => setMenuOpen((o) => !o)} aria-expanded={menuOpen} aria-label="Account menu" className="ml-1 flex size-9 items-center justify-center rounded-full border border-ink font-display text-lg text-ink hover:bg-sunken">
                  {user.name.slice(0, 1).toUpperCase()}
                </button>
              ) : (
                <Link to="/login" className="block rounded-full p-2.5 hover:bg-sunken" aria-label="Sign in">
                  <LuUser size={20} />
                </Link>
              )}
              {menuOpen && user && (
                <div className="fade-in absolute top-full right-0 mt-3 w-60 rounded-sm border border-line bg-surface p-2 shadow-xl">
                  <div className="border-b border-line px-3 pt-1 pb-3">
                    <p className="font-semibold">{user.name}</p>
                    <p className="truncate text-xs text-muted">{user.email}</p>
                  </div>
                  {isAdmin && (
                    <Link to="/admin" className="mt-1 flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-semibold text-accent hover:bg-sunken">
                      <LuLayoutDashboard size={16} /> Admin dashboard
                    </Link>
                  )}
                  <Link to="/account" className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm hover:bg-sunken">
                    <LuUser size={16} /> My profile
                  </Link>
                  <Link to="/account/orders" className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm hover:bg-sunken">
                    <LuPackage size={16} /> Orders
                  </Link>
                  <Link to="/wishlist" className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm hover:bg-sunken">
                    <LuHeart size={16} /> Wishlist
                  </Link>
                  <button onClick={doLogout} className="mt-1 flex w-full items-center gap-2.5 rounded-lg border-t border-line px-3 py-2.5 text-sm text-bad hover:bg-sunken">
                    <LuLogOut size={16} /> Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {mobileOpen && (
        <div className="fixed inset-0 z-[60] bg-black/40 lg:hidden" onMouseDown={(e) => e.target === e.currentTarget && setMobileOpen(false)}>
          <aside className="drawer-in flex h-full w-[86%] max-w-sm flex-col bg-surface" aria-label="Menu" role="dialog" aria-modal="true">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <Logo align="start" />
              <button onClick={() => setMobileOpen(false)} className="rounded-full p-2" aria-label="Close menu">
                <LuX size={20} />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4">
              {[...nav, ...navAfter].map((n) => (
                <Link key={n.to} to={n.to} className={cn('block rounded-sm px-3 py-3 font-display text-2xl', active(n.to) && 'bg-sunken')}>
                  {n.label}
                </Link>
              ))}
              <p className="eyebrow mt-5 mb-1 px-3">Categories</p>
              {cats.map((c) => (
                <Link key={c.id} to={`/category/${c.slug}`} className="block rounded-lg px-3 py-2.5 text-ink-2">
                  {c.name}
                </Link>
              ))}
              <div className="mt-5 border-t border-line pt-4">
                {user ? (
                  <>
                    {isAdmin && (
                      <Link to="/admin" className="block rounded-lg px-3 py-2.5 font-semibold text-accent">
                        Admin dashboard
                      </Link>
                    )}
                    <Link to="/account" className="block rounded-lg px-3 py-2.5">
                      My profile
                    </Link>
                    <Link to="/account/orders" className="block rounded-lg px-3 py-2.5">
                      Orders
                    </Link>
                    <Link to="/wishlist" className="block rounded-lg px-3 py-2.5">
                      Wishlist ({wish.ids.length})
                    </Link>
                    <button onClick={doLogout} className="block w-full rounded-lg px-3 py-2.5 text-left text-bad">
                      Sign out
                    </button>
                  </>
                ) : (
                  <div className="grid grid-cols-2 gap-2 px-3">
                    <Link to="/login" className="rounded-sm border border-ink py-3 text-center text-[0.7rem] font-medium tracking-[0.18em] uppercase">
                      Sign in
                    </Link>
                    <Link to="/signup" className="rounded-sm bg-accent py-3 text-center text-[0.7rem] font-medium tracking-[0.18em] text-accent-ink uppercase">
                      Create account
                    </Link>
                  </div>
                )}
              </div>
            </nav>
          </aside>
        </div>
      )}

      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}
