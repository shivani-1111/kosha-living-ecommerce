import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { api } from '../api';
import { store } from '../api/local/storage';
import { useAuth } from './auth';

const KEY = 'kosha.wishlist.guest';

interface WishCtx {
  ids: string[];
  has: (id: string) => boolean;
  toggle: (id: string) => boolean;
  remove: (id: string) => void;
}

const Ctx = createContext<WishCtx | null>(null);

export function WishlistProvider({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth();
  const [ids, setIds] = useState<string[]>(() => store.get(KEY, []));
  const synced = useRef<string | null>(null);

  useEffect(() => {
    if (!ready) return;
    if (user && synced.current !== user.id) {
      synced.current = user.id;
      api.getWishlist().then((server) => {
        const merged = [...new Set([...server, ...store.get<string[]>(KEY, [])])];
        store.remove(KEY);
        setIds(merged);
        void api.saveWishlist(merged);
      }, () => {});
    } else if (!user && synced.current) {
      synced.current = null;
      setIds([]);
    }
  }, [user, ready]);

  const persist = useCallback(
    (next: string[]) => {
      if (user) void api.saveWishlist(next);
      else store.set(KEY, next);
    },
    [user],
  );

  const toggle = useCallback(
    (id: string) => {
      const adding = !ids.includes(id);
      const next = adding ? [...ids, id] : ids.filter((x) => x !== id);
      setIds(next);
      persist(next);
      return adding;
    },
    [ids, persist],
  );

  const remove = useCallback(
    (id: string) => {
      const next = ids.filter((x) => x !== id);
      setIds(next);
      persist(next);
    },
    [ids, persist],
  );

  const value = useMemo(() => ({ ids, has: (id: string) => ids.includes(id), toggle, remove }), [ids, toggle, remove]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useWishlist() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useWishlist outside provider');
  return c;
}

const RECENT_KEY = 'kosha.recent';
export const recentlyViewed = {
  get: () => store.get<string[]>(RECENT_KEY, []),
  push: (id: string) => store.set(RECENT_KEY, [id, ...store.get<string[]>(RECENT_KEY, []).filter((x) => x !== id)].slice(0, 8)),
};

const SEARCH_KEY = 'kosha.searches';
export const recentSearches = {
  get: () => store.get<string[]>(SEARCH_KEY, []),
  push: (q: string) => q.trim() && store.set(SEARCH_KEY, [q.trim(), ...store.get<string[]>(SEARCH_KEY, []).filter((x) => x.toLowerCase() !== q.trim().toLowerCase())].slice(0, 6)),
  clear: () => store.set(SEARCH_KEY, []),
};
