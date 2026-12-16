import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { LuArrowRight, LuClock, LuSearch, LuX } from 'react-icons/lu';
import type { Category, Product } from '@shared/types';
import { api } from '../../api';
import { useDebounced, useEscape, useScrollLock } from '../../lib/hooks';
import { useRouter } from '../../lib/router';
import { inr } from '../../lib/format';
import { recentSearches } from '../../store/wishlist';
import { ProductImageView } from '../product/Photo';

const POPULAR = ['candle', 'throw', 'mug', 'vase', 'basket', 'linen'];

export function SearchOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [res, setRes] = useState<{ products: Product[]; categories: Category[] }>({ products: [], categories: [] });
  const [active, setActive] = useState(-1);
  const [recent, setRecent] = useState<string[]>([]);
  const dq = useDebounced(q, 150);
  const inputRef = useRef<HTMLInputElement>(null);
  const { navigate } = useRouter();
  useScrollLock(open);
  useEscape(onClose, open);

  useEffect(() => {
    if (open) {
      setRecent(recentSearches.get());
      setTimeout(() => inputRef.current?.focus(), 20);
    } else {
      setQ('');
      setActive(-1);
    }
  }, [open]);

  useEffect(() => {
    if (!dq.trim()) return setRes({ products: [], categories: [] });
    let live = true;
    api.suggest(dq).then((r) => live && (setRes(r), setActive(-1)));
    return () => {
      live = false;
    };
  }, [dq]);

  if (!open) return null;

  const go = (to: string) => {
    onClose();
    navigate(to);
  };
  const submit = (e?: FormEvent, term = q) => {
    e?.preventDefault();
    if (active >= 0 && res.products[active]) return go(`/product/${res.products[active].slug}`);
    if (!term.trim()) return;
    recentSearches.push(term);
    go(`/shop?q=${encodeURIComponent(term.trim())}`);
  };

  return (
    <div className="fixed inset-0 z-[65] bg-black/40" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="fade-in border-b border-line bg-surface shadow-2xl" role="dialog" aria-modal="true" aria-label="Search">
        <div className="container-page py-5">
          <form onSubmit={submit} className="flex items-center gap-3" role="search">
            <LuSearch size={22} className="shrink-0 text-muted" />
            <input
              ref={inputRef}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  setActive((a) => Math.min(a + 1, res.products.length - 1));
                }
                if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  setActive((a) => Math.max(a - 1, -1));
                }
              }}
              placeholder="Search products, materials, categories"
              className="h-12 flex-1 bg-transparent text-xl outline-none placeholder:text-muted"
              aria-label="Search"
              role="combobox"
              aria-expanded={res.products.length > 0}
              aria-controls="search-suggestions"
              aria-activedescendant={active >= 0 ? `sugg-${active}` : undefined}
              autoComplete="off"
            />
            <button type="button" onClick={onClose} className="rounded-full p-2 text-muted hover:bg-sunken hover:text-ink" aria-label="Close search">
              <LuX size={22} />
            </button>
          </form>

          <div className="mt-4 max-h-[65vh] overflow-y-auto pb-2">
            {!q.trim() ? (
              <div className="grid gap-6 sm:grid-cols-2">
                {recent.length > 0 && (
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <p className="eyebrow">Recent searches</p>
                      <button
                        className="text-xs font-semibold text-muted hover:text-ink"
                        onClick={() => {
                          recentSearches.clear();
                          setRecent([]);
                        }}
                      >
                        Clear
                      </button>
                    </div>
                    <ul>
                      {recent.map((r) => (
                        <li key={r}>
                          <button onClick={() => submit(undefined, r)} className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-sunken">
                            <LuClock size={15} className="text-muted" /> {r}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <div>
                  <p className="eyebrow mb-2">Popular searches</p>
                  <div className="flex flex-wrap gap-2">
                    {POPULAR.map((p) => (
                      <button key={p} onClick={() => setQ(p)} className="rounded-sm border border-line px-3.5 py-1.5 text-sm capitalize hover:border-ink">
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : res.products.length === 0 && res.categories.length === 0 ? (
              <div className="py-10 text-center">
                <p className="font-display text-2xl">No matches for “{q}”</p>
                <p className="mt-1 text-sm text-ink-2">Check the spelling, or try a broader word like “candle” or “cotton”.</p>
              </div>
            ) : (
              <div>
                {res.categories.length > 0 && (
                  <div className="mb-3 flex flex-wrap gap-2">
                    {res.categories.map((c) => (
                      <button key={c.id} onClick={() => go(`/category/${c.slug}`)} className="rounded-sm bg-accent-soft px-3.5 py-1.5 text-sm font-semibold text-accent">
                        {c.name}
                      </button>
                    ))}
                  </div>
                )}
                <ul id="search-suggestions" role="listbox" className="divide-y divide-line">
                  {res.products.map((p, i) => (
                    <li key={p.id} id={`sugg-${i}`} role="option" aria-selected={i === active}>
                      <button onClick={() => go(`/product/${p.slug}`)} className={`flex w-full items-center gap-4 rounded-lg px-2 py-2.5 text-left ${i === active ? 'bg-sunken' : 'hover:bg-sunken'}`}>
                        <span className="block h-14 w-11 shrink-0 overflow-hidden rounded-md">
                          <ProductImageView image={p.images[0]} alt="" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold">{p.name}</span>
                          <span className="block truncate text-sm text-muted">{p.shortDescription}</span>
                        </span>
                        <span className="tnum text-sm font-semibold">{inr(p.price)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
                <button onClick={() => submit()} className="mt-3 flex items-center gap-2 px-2 text-sm font-semibold text-accent">
                  See all results for “{q}” <LuArrowRight size={15} />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
