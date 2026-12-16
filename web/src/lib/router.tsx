/**
 * Tiny router with two location strategies:
 *  - "history": normal paths (/product/kora-throw?x=1). Used in production.
 *  - "hash":    #product--kora-throw. Used by the standalone demo, whose host
 *               only syncs plain #name fragments with the address bar.
 * Kept dependency-free so the demo build and the real app share one router.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { AnchorHTMLAttributes, MouseEvent, ReactNode } from 'react';

type Mode = 'history' | 'hash';
const MODE: Mode = (import.meta.env.VITE_ROUTER as Mode | undefined) === 'hash' ? 'hash' : 'history';

interface Loc {
  path: string;
  search: string;
}

function encodeHash(path: string) {
  return path.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean).join('--');
}
function decodeHash(hash: string) {
  const h = hash.replace(/^#/, '');
  return '/' + h.split('--').filter(Boolean).join('/');
}

function readLocation(): Loc {
  if (MODE === 'hash') return { path: decodeHash(window.location.hash), search: '' };
  return { path: window.location.pathname, search: window.location.search };
}

interface RouterCtx extends Loc {
  query: URLSearchParams;
  navigate: (to: string, opts?: { replace?: boolean; keepScroll?: boolean }) => void;
}

const Ctx = createContext<RouterCtx | null>(null);

export function RouterProvider({ children }: { children: ReactNode }) {
  const [loc, setLoc] = useState<Loc>(readLocation);

  useEffect(() => {
    const onChange = () => setLoc(readLocation());
    window.addEventListener(MODE === 'hash' ? 'hashchange' : 'popstate', onChange);
    return () => window.removeEventListener(MODE === 'hash' ? 'hashchange' : 'popstate', onChange);
  }, []);

  const navigate = useCallback((to: string, opts: { replace?: boolean; keepScroll?: boolean } = {}) => {
    const url = new URL(to, 'https://x.local');
    const next = { path: url.pathname, search: url.search };
    if (MODE === 'hash') {
      const h = encodeHash(next.path);
      const url = h ? `#${h}` : window.location.pathname + window.location.search;
      try {
        if (opts.replace) window.history.replaceState(null, '', url);
        else if (window.location.hash !== (h ? `#${h}` : '')) window.history.pushState(null, '', url);
      } catch {
        window.location.hash = h;
      }
    } else if (opts.replace) window.history.replaceState(null, '', to);
    else window.history.pushState(null, '', to);
    setLoc(next);
    const frag = url.hash.slice(1);
    if (frag) {
      // Scroll to an in-page anchor once the (possibly lazy-loaded) page has rendered it.
      let tries = 0;
      const seek = () => {
        const el = document.getElementById(frag);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        else if (tries++ < 20) setTimeout(seek, 50);
      };
      setTimeout(seek, 0);
    } else if (!opts.keepScroll) window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const value = useMemo(() => ({ ...loc, query: new URLSearchParams(loc.search), navigate }), [loc, navigate]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useRouter() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useRouter must be inside RouterProvider');
  return c;
}

export function hrefFor(to: string) {
  if (MODE === 'history') return to;
  const h = encodeHash(new URL(to, 'https://x.local').pathname);
  return h ? `#${h}` : '#';
}

type LinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & { to: string; replace?: boolean };

export function Link({ to, replace, onClick, children, ...rest }: LinkProps) {
  const { navigate } = useRouter();
  const handle = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigate(to, { replace });
  };
  return (
    <a href={hrefFor(to)} onClick={handle} {...rest}>
      {children}
    </a>
  );
}

/** Matches "/product/:slug" style patterns. Returns params or null. */
export function matchPath(pattern: string, path: string): Record<string, string> | null {
  const p = pattern.split('/').filter(Boolean);
  const s = path.split('/').filter(Boolean);
  if (p.length !== s.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < p.length; i++) {
    if (p[i].startsWith(':')) params[p[i].slice(1)] = decodeURIComponent(s[i]);
    else if (p[i] !== s[i]) return null;
  }
  return params;
}
