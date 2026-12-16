import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { CartLine, Quote } from '@shared/types';
import { lineKey, MAX_QTY_PER_LINE } from '@shared/pricing';
import { api } from '../api';
import { store } from '../api/local/storage';
import { useAuth } from './auth';

const GUEST_KEY = 'kosha.cart.guest';
const COUPON_KEY = 'kosha.cart.coupon';

interface CartCtx {
  lines: CartLine[];
  count: number;
  quote: Quote | null;
  quoting: boolean;
  couponCode: string;
  add: (productId: string, variantId: string | null, qty?: number) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  applyCoupon: (code: string) => Promise<Quote>;
  removeCoupon: () => void;
  drawerOpen: boolean;
  setDrawerOpen: (v: boolean) => void;
}

const Ctx = createContext<CartCtx | null>(null);

function merge(a: CartLine[], b: CartLine[]) {
  const map = new Map<string, CartLine>();
  for (const l of [...a, ...b]) {
    const k = lineKey(l.productId, l.variantId);
    const ex = map.get(k);
    map.set(k, ex ? { ...ex, qty: Math.min(MAX_QTY_PER_LINE, Math.max(ex.qty, l.qty)) } : { ...l });
  }
  return [...map.values()];
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth();
  const [lines, setLines] = useState<CartLine[]>(() => store.get(GUEST_KEY, []));
  const [couponCode, setCouponCode] = useState<string>(() => store.get(COUPON_KEY, ''));
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const syncedFor = useRef<string | null>(null);
  const hydratedFor = useRef<string | null>(null);

  // On sign-in: merge the guest bag into the account bag. On sign-out: clear.
  useEffect(() => {
    if (!ready) return;
    if (user && syncedFor.current !== user.id) {
      syncedFor.current = user.id;
      api.getCart().then((server) => {
        const merged = merge(server, store.get<CartLine[]>(GUEST_KEY, []));
        store.remove(GUEST_KEY);
        hydratedFor.current = user.id;
        setLines(merged);
        void api.saveCart(merged);
      }, () => {});
    } else if (!user && syncedFor.current) {
      syncedFor.current = null;
      hydratedFor.current = null;
      setLines([]);
      setCouponCode('');
    }
  }, [user, ready]);

  // Persist every change: locally for guests, to the account when signed in.
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (user) {
      // Never write to the account before its stored bag has been merged in.
      if (hydratedFor.current === user.id) void api.saveCart(lines);
    } else store.set(GUEST_KEY, lines);
  }, [lines, user]);

  useEffect(() => store.set(COUPON_KEY, couponCode), [couponCode]);

  // Server-authoritative totals.
  useEffect(() => {
    let cancelled = false;
    setQuoting(true);
    const t = setTimeout(() => {
      api.quote(lines, couponCode || undefined).then(
        (q) => !cancelled && (setQuote(q), setQuoting(false)),
        () => !cancelled && setQuoting(false),
      );
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [lines, couponCode]);

  const add = useCallback((productId: string, variantId: string | null, qty = 1) => {
    setLines((ls) => {
      const k = lineKey(productId, variantId);
      const ex = ls.find((l) => lineKey(l.productId, l.variantId) === k);
      if (ex) return ls.map((l) => (l === ex ? { ...l, qty: Math.min(MAX_QTY_PER_LINE, l.qty + qty) } : l));
      return [...ls, { productId, variantId, qty: Math.min(MAX_QTY_PER_LINE, qty) }];
    });
  }, []);

  const setQty = useCallback((key: string, qty: number) => {
    setLines((ls) =>
      qty <= 0 ? ls.filter((l) => lineKey(l.productId, l.variantId) !== key) : ls.map((l) => (lineKey(l.productId, l.variantId) === key ? { ...l, qty: Math.min(MAX_QTY_PER_LINE, qty) } : l)),
    );
  }, []);

  const remove = useCallback((key: string) => setLines((ls) => ls.filter((l) => lineKey(l.productId, l.variantId) !== key)), []);
  const clear = useCallback(() => {
    setLines([]);
    setCouponCode('');
  }, []);

  const applyCoupon = useCallback(
    async (code: string) => {
      const q = await api.quote(lines, code);
      if (q.coupon?.applied) setCouponCode(q.coupon.code);
      return q;
    },
    [lines],
  );

  const value = useMemo<CartCtx>(
    () => ({
      lines, count: lines.reduce((n, l) => n + l.qty, 0), quote, quoting, couponCode, add, setQty, remove, clear,
      applyCoupon, removeCoupon: () => setCouponCode(''), drawerOpen, setDrawerOpen,
    }),
    [lines, quote, quoting, couponCode, add, setQty, remove, clear, applyCoupon, drawerOpen],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useCart outside provider');
  return c;
}
