import { useEffect, useRef, useState } from 'react';
import type { ProductImage } from '@shared/types';
import { cn } from '../../lib/format';

const HASH_MODE = (import.meta.env.VITE_ROUTER as string | undefined) === 'hash';

/**
 * Resolves a store-hosted path such as "/images/p/123.webp". In hash-router
 * builds (the standalone demo) the page URL never changes, so a relative path
 * keeps working wherever the demo is hosted.
 */
export function assetUrl(src: string): string;
export function assetUrl(src: string | null | undefined): string | undefined;
export function assetUrl(src: string | null | undefined) {
  if (!src) return undefined;
  return HASH_MODE && src.startsWith('/images/') ? src.slice(1) : src;
}

export const FALLBACK_IMAGE = '/images/fallback.svg';

/** Responsive srcset for store-hosted photos and for CDNs that accept a width parameter. */
function srcSetFor(url: string) {
  const local = url.match(/^(.*\/images\/(p|hero)\/\d+)\.webp$/);
  if (local) return local[2] === 'p' ? `${local[1]}-480.webp 480w, ${url} 960w` : `${local[1]}-1080.webp 1080w, ${url} 1800w`;
  if (!/[?&]w=\d+/.test(url)) return undefined;
  return [480, 800, 1200, 1800].map((w) => `${url.replace(/([?&])w=\d+/, `$1w=${w}`)} ${w}w`).join(', ');
}

interface PhotoProps {
  src: string | undefined | null;
  alt: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
  /** Object position, e.g. "center 30%". */
  position?: string;
  /** "none" leaves the area empty on failure, for photos behind text. */
  fallback?: 'frame' | 'none';
}

/**
 * Photograph with lazy loading, responsive sizes and a tonal placeholder while
 * loading. If the photo cannot load it swaps to the branded fallback image, and
 * only if that also fails does it show a labelled frame.
 */
export function Photo({ src, alt, className, sizes = '(min-width: 1024px) 33vw, 50vw', priority, position, fallback = 'frame' }: PhotoProps) {
  type State = 'loading' | 'ready' | 'fallback' | 'error';
  const initial = (): State => (src ? 'loading' : fallback === 'frame' ? 'fallback' : 'error');
  const [box, setBox] = useState<{ src: typeof src; state: State }>(() => ({ src, state: initial() }));
  // Reset synchronously when the photo changes, so a fast (cached) load can never be overwritten.
  if (box.src !== src) setBox({ src, state: initial() });
  const state = box.src === src ? box.state : initial();
  const setState = (f: (s: State) => State) => setBox((b) => (b.src === src ? { ...b, state: f(b.state) } : b));
  const ref = useRef<HTMLImageElement>(null);
  // An image can finish loading from cache before React attaches onLoad.
  useEffect(() => {
    const el = ref.current;
    if (el && el.complete && el.naturalWidth > 0) setState((s) => (s === 'loading' ? 'ready' : s));
  });
  if (state === 'error' && fallback === 'none') return <div className={cn('h-full w-full', className)} role="img" aria-label={alt} />;
  if (state === 'error') {
    return (
      <div className={cn('flex h-full w-full items-center justify-center bg-sunken px-4 text-center', className)} role="img" aria-label={alt}>
        <span className="font-display text-lg italic leading-snug text-muted">{alt}</span>
      </div>
    );
  }
  const url = assetUrl(state === 'fallback' ? FALLBACK_IMAGE : src!);
  return (
    <img
      ref={ref}
      key={url}
      src={url}
      srcSet={state === 'fallback' ? undefined : srcSetFor(url)}
      sizes={sizes}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      // @ts-expect-error fetchpriority is valid HTML, not yet in React's types everywhere
      fetchpriority={priority ? 'high' : undefined}
      onLoad={() => setState((s) => (s === 'loading' ? 'ready' : s))}
      onError={() => setState((s) => (s === 'loading' || s === 'ready' ? (fallback === 'frame' ? 'fallback' : 'error') : 'error'))}
      style={position ? { objectPosition: position } : undefined}
      className={cn('h-full w-full object-cover transition-opacity duration-500', state === 'loading' ? 'opacity-0' : 'opacity-100', className)}
    />
  );
}

export function ProductImageView({ image, className, alt, sizes, priority }: { image: ProductImage | null | undefined; className?: string; alt?: string; sizes?: string; priority?: boolean }) {
  return <Photo src={image?.url} alt={alt ?? image?.alt ?? ''} className={className} sizes={sizes} priority={priority} />;
}
