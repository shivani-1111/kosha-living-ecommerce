import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { LuFlaskConical, LuRotateCcw, LuX } from 'react-icons/lu';
import { RouterProvider, matchPath, useRouter } from './lib/router';
import { AuthProvider, useAuth } from './store/auth';
import { CartProvider } from './store/cart';
import { WishlistProvider } from './store/wishlist';
import { ToastProvider } from './store/toast';
import { api, isDemo } from './api';
import type { LocalApi } from './api/local/LocalApi';
import { Header } from './components/layout/Header';
import { Footer } from './components/layout/Footer';
import { CartDrawer } from './components/cart/CartParts';
import { ConfirmDialog, Spinner } from './components/ui';
import Home from './pages/Home';
import Shop from './pages/Shop';
import ProductPage from './pages/Product';
import CartPage from './pages/Cart';
import Checkout from './pages/Checkout';
import { ForgotPassword, Login, Signup } from './pages/Auth';
import { Addresses, ChangePassword, OrderDetail, OrdersList, Profile, Wishlist } from './pages/Account';
import { About, Contact, Faq, Forbidden, NotFound, Policy } from './pages/Content';
import { AdminLayout } from './admin/AdminLayout';
import { Analytics, Dashboard } from './admin/Dashboard';
import { OrderAdminDetail, OrdersAdmin } from './admin/Orders';
import { CustomerAdminDetail, CustomersAdmin } from './admin/Customers';
import { ProductForm, ProductsAdmin } from './admin/Products';
import { CategoriesAdmin, CouponsAdmin, HomepageAdmin, InboxAdmin, MarketplacesAdmin, ReviewsAdmin } from './admin/Manage';

type Guard = 'public' | 'guest' | 'customer' | 'admin';
type Route = { path: string; guard?: Guard; render: (p: Record<string, string>) => ReactNode };

const STORE_ROUTES: Route[] = [
  { path: '/', render: () => <Home /> },
  { path: '/shop', render: () => <Shop /> },
  { path: '/category/:slug', render: (p) => <Shop categorySlug={p.slug} /> },
  { path: '/product/:slug', render: (p) => <ProductPage slug={p.slug} /> },
  { path: '/cart', render: () => <CartPage /> },
  { path: '/checkout', render: () => <Checkout /> },
  { path: '/order-confirmed/:number', guard: 'customer', render: (p) => <OrderDetail number={p.number} confirmed /> },
  { path: '/login', guard: 'guest', render: () => <Login /> },
  { path: '/signup', guard: 'guest', render: () => <Signup /> },
  { path: '/forgot-password', guard: 'guest', render: () => <ForgotPassword /> },
  { path: '/account', guard: 'customer', render: () => <Profile /> },
  { path: '/account/orders', guard: 'customer', render: () => <OrdersList /> },
  { path: '/account/orders/:number', guard: 'customer', render: (p) => <OrderDetail number={p.number} /> },
  { path: '/account/addresses', guard: 'customer', render: () => <Addresses /> },
  { path: '/account/password', guard: 'customer', render: () => <ChangePassword /> },
  { path: '/wishlist', render: () => <Wishlist /> },
  { path: '/about', render: () => <About /> },
  { path: '/contact', render: () => <Contact /> },
  { path: '/faq', render: () => <Faq /> },
  { path: '/policy/:name', render: (p) => <Policy name={p.name} /> },
];

const ADMIN_ROUTES: Route[] = [
  { path: '/admin', render: () => <Dashboard /> },
  { path: '/admin/analytics', render: () => <Analytics /> },
  { path: '/admin/orders', render: () => <OrdersAdmin /> },
  { path: '/admin/orders/:number', render: (p) => <OrderAdminDetail number={p.number} /> },
  { path: '/admin/products', render: () => <ProductsAdmin /> },
  { path: '/admin/products/new', render: () => <ProductForm key="new" /> },
  { path: '/admin/products/:id', render: (p) => <ProductForm key={p.id} id={p.id} /> },
  { path: '/admin/categories', render: () => <CategoriesAdmin /> },
  { path: '/admin/customers', render: () => <CustomersAdmin /> },
  { path: '/admin/customers/:id', render: (p) => <CustomerAdminDetail id={p.id} /> },
  { path: '/admin/reviews', render: () => <ReviewsAdmin /> },
  { path: '/admin/coupons', render: () => <CouponsAdmin /> },
  { path: '/admin/homepage', render: () => <HomepageAdmin /> },
  { path: '/admin/marketplaces', render: () => <MarketplacesAdmin /> },
  { path: '/admin/inbox', render: () => <InboxAdmin /> },
];

function resolve(routes: Route[], path: string) {
  for (const r of routes) {
    const params = matchPath(r.path, path);
    if (params) return { route: r, params };
  }
  return null;
}

function Redirect({ to }: { to: string }) {
  const { navigate } = useRouter();
  useEffect(() => navigate(to, { replace: true }), [to, navigate]);
  return <Spinner />;
}

function DemoBadge() {
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  if (!isDemo || hidden) return null;
  return (
    <>
      <div className="fixed bottom-24 left-4 z-50 flex items-center gap-1 rounded-full lg:bottom-4 border border-line bg-surface py-1 pr-1 pl-3 text-xs shadow-lg">
        <LuFlaskConical size={14} className="text-warn" />
        <span className="font-semibold">Demo store</span>
        <span className="hidden text-muted sm:inline">· data saved in this browser</span>
        <button onClick={() => setOpen(true)} className="ml-1 flex items-center gap-1 rounded-full px-2 py-1 font-semibold text-accent hover:bg-sunken"><LuRotateCcw size={12} /> Reset</button>
        <button onClick={() => setHidden(true)} className="rounded-full p-1 text-muted hover:bg-sunken" aria-label="Hide demo badge"><LuX size={12} /></button>
      </div>
      <ConfirmDialog
        open={open}
        title="Reset demo data?"
        body="All products, orders, accounts and settings go back to the original sample data, and you will be signed out."
        confirmLabel="Reset everything"
        danger
        onCancel={() => setOpen(false)}
        onConfirm={async () => {
          await (api as LocalApi).resetDemo();
          try {
            Object.keys(localStorage).filter((k) => k.startsWith('kosha.')).forEach((k) => localStorage.removeItem(k));
            Object.keys(sessionStorage).filter((k) => k.startsWith('kosha.')).forEach((k) => sessionStorage.removeItem(k));
          } catch {
            /* storage blocked */
          }
          window.location.hash = '';
          window.location.reload();
        }}
      />
    </>
  );
}

function Routes() {
  const { path } = useRouter();
  const { user, ready, isAdmin } = useAuth();
  const isAdminArea = path === '/admin' || path.startsWith('/admin/');

  if (isAdminArea) {
    if (!ready) return <Spinner />;
    if (!user) return <Redirect to={`/login?next=${encodeURIComponent(path)}`} />;
    if (!isAdmin) return <StoreFrame><Forbidden /></StoreFrame>;
    const m = resolve(ADMIN_ROUTES, path);
    return <AdminLayout>{m ? m.route.render(m.params) : <NotFound />}</AdminLayout>;
  }

  const m = resolve(STORE_ROUTES, path);
  let content: ReactNode = m ? m.route.render(m.params) : <NotFound />;
  const guard = m?.route.guard ?? 'public';
  if (guard === 'customer') {
    if (!ready) content = <Spinner />;
    else if (!user) content = <Redirect to={`/login?next=${encodeURIComponent(path)}`} />;
  } else if (guard === 'guest' && ready && user) {
    content = <Redirect to={isAdmin ? '/admin' : '/account'} />;
  }
  return <StoreFrame>{content}</StoreFrame>;
}

function StoreFrame({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-[90] focus:m-2 focus:rounded focus:bg-ink focus:px-3 focus:py-2 focus:text-bg" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}>
        Skip to content
      </a>
      <Header />
      <main id="main" tabIndex={-1} className="flex-1 pb-24 outline-none lg:pb-0">{children}</main>
      <Footer />
      <CartDrawer />
    </div>
  );
}

export default function App() {
  return (
    <RouterProvider>
      <ToastProvider>
        <AuthProvider>
          <CartProvider>
            <WishlistProvider>
              <Routes />
              <DemoBadge />
            </WishlistProvider>
          </CartProvider>
        </AuthProvider>
      </ToastProvider>
    </RouterProvider>
  );
}
