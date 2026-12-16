import { forwardRef, useCallback, useEffect, useId, useState } from 'react';
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, RefObject, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { LuChevronLeft, LuChevronRight, LuEye, LuEyeOff, LuLoader, LuMinus, LuPlus, LuStar, LuX } from 'react-icons/lu';
import { cn, inr } from '../lib/format';
import { useEscape, useScrollLock } from '../lib/hooks';
import { discountPercent } from '@shared/pricing';
import { Link } from '../lib/router';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
type Size = 'sm' | 'md' | 'lg';

const variants: Record<Variant, string> = {
  primary: 'bg-accent text-accent-ink hover:bg-accent-hover disabled:opacity-45',
  secondary: 'bg-ink text-bg hover:bg-ink/85 disabled:opacity-45',
  outline: 'border border-ink text-ink hover:bg-ink hover:text-bg disabled:opacity-45',
  ghost: 'text-ink hover:bg-sunken disabled:opacity-45',
  danger: 'bg-bad text-white hover:opacity-90 disabled:opacity-45',
};
const sizes: Record<Size, string> = {
  sm: 'h-9 px-4 text-[0.68rem]',
  md: 'h-11 px-6 text-[0.72rem]',
  lg: 'h-13 px-8 text-[0.75rem]',
};
const base = 'inline-flex items-center justify-center gap-2 rounded-sm font-medium uppercase tracking-[0.18em] transition-colors duration-200 disabled:cursor-not-allowed';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  block?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', loading, block, className, children, disabled, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={cn(
        base,
        variants[variant],
        sizes[size],
        block && 'w-full',
        className,
      )}
      {...rest}
    >
      {loading && <LuLoader className="animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
});

export function ButtonLink({ to, variant = 'primary', size = 'md', className, children }: { to: string; variant?: Variant; size?: Size; className?: string; children: ReactNode }) {
  return (
    <Link to={to} className={cn(base, variants[variant], sizes[size], className)}>
      {children}
    </Link>
  );
}

export function Field({ label, error, hint, children, htmlFor, optional }: { label: string; error?: string; hint?: ReactNode; children: ReactNode; htmlFor: string; optional?: boolean }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-[0.7rem] font-medium tracking-[0.14em] text-ink-2 uppercase">
        {label} {optional && <span className="tracking-normal text-muted normal-case">(optional)</span>}
      </label>
      {children}
      {error ? (
        <p id={`${htmlFor}-err`} className="text-[0.8rem] text-bad">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[0.8rem] text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; hint?: ReactNode; optional?: boolean };

export const TextField = forwardRef<HTMLInputElement, InputProps>(function TextField({ label, error, hint, id, optional, className, ...rest }, ref) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <Field label={label} error={error} hint={hint} htmlFor={fid} optional={optional}>
      <input ref={ref} id={fid} className={cn('input', className)} aria-invalid={!!error} aria-describedby={error ? `${fid}-err` : undefined} {...rest} />
    </Field>
  );
});

export function PasswordField({ label, error, hint, id, ...rest }: InputProps) {
  const [show, setShow] = useState(false);
  const auto = useId();
  const fid = id ?? auto;
  return (
    <Field label={label} error={error} hint={hint} htmlFor={fid}>
      <div className="relative">
        <input id={fid} type={show ? 'text' : 'password'} className="input pr-11" aria-invalid={!!error} {...rest} />
        <button type="button" onClick={() => setShow((s) => !s)} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted hover:text-ink" aria-label={show ? 'Hide password' : 'Show password'}>
          {show ? <LuEyeOff /> : <LuEye />}
        </button>
      </div>
    </Field>
  );
}

export function TextArea({ label, error, id, optional, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; error?: string; optional?: boolean }) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <Field label={label} error={error} htmlFor={fid} optional={optional}>
      <textarea id={fid} className="input min-h-28 resize-y" aria-invalid={!!error} {...rest} />
    </Field>
  );
}

export function SelectField({ label, error, id, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & { label: string; error?: string }) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <Field label={label} error={error} htmlFor={fid}>
      <select id={fid} className="input appearance-auto" aria-invalid={!!error} {...rest}>
        {children}
      </select>
    </Field>
  );
}

export function Checkbox({ label, checked, onChange, id, description }: { label: ReactNode; checked: boolean; onChange: (v: boolean) => void; id?: string; description?: string }) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <label htmlFor={fid} className="flex cursor-pointer items-start gap-2.5 text-sm">
      <input id={fid} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-[var(--accent)]" />
      <span>
        <span className="text-ink">{label}</span>
        {description && <span className="block text-[0.8rem] text-muted">{description}</span>}
      </span>
    </label>
  );
}

export function Toggle({ checked, onChange, label, id }: { checked: boolean; onChange: (v: boolean) => void; label: string; id?: string }) {
  const auto = useId();
  return (
    <label htmlFor={id ?? auto} className="flex cursor-pointer items-center justify-between gap-3 text-sm">
      <span className="text-ink">{label}</span>
      <span className="relative inline-flex">
        <input id={id ?? auto} type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
        <span className="h-6 w-10 rounded-full bg-line transition-colors peer-checked:bg-accent peer-focus-visible:outline-2 peer-focus-visible:outline-accent" />
        <span className="absolute top-1 left-1 size-4 rounded-full bg-surface shadow transition-transform peer-checked:translate-x-4" />
      </span>
    </label>
  );
}

const badgeTones = {
  neutral: 'bg-sunken text-ink-2',
  image: 'bg-surface/95 text-ink backdrop-blur-sm',
  accent: 'bg-accent text-accent-ink',
  good: 'bg-good-soft text-good',
  warn: 'bg-warn-soft text-warn',
  bad: 'bg-bad-soft text-bad',
  info: 'bg-info-soft text-info',
  sale: 'bg-sale text-white',
  ink: 'bg-ink text-bg',
  outline: 'border border-line text-ink-2',
};
export type Tone = keyof typeof badgeTones;

export function Badge({ tone = 'neutral', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={cn('inline-flex items-center gap-1 rounded-sm px-2 py-[3px] text-[0.62rem] font-medium tracking-[0.14em] whitespace-nowrap uppercase', badgeTones[tone], className)}>{children}</span>;
}

export function Stars({ value, size = 14, className }: { value: number; size?: number; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-[1px] text-brass', className)} aria-label={`${value.toFixed(1)} out of 5 stars`} role="img">
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = Math.max(0, Math.min(1, value - i + 1));
        return (
          <span key={i} className="relative inline-block" style={{ width: size, height: size }}>
            <LuStar size={size} className="absolute inset-0 opacity-30" />
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <LuStar size={size} fill="currentColor" />
            </span>
          </span>
        );
      })}
    </span>
  );
}

export function StarInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [hover, setHover] = useState(0);
  const labels = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];
  return (
    <div className="flex items-center gap-3">
      <div className="flex gap-1" role="radiogroup" aria-label="Rating" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((i) => (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={value === i}
            aria-label={`${i} star${i > 1 ? 's' : ''}`}
            onMouseEnter={() => setHover(i)}
            onClick={() => onChange(i)}
            className="text-brass"
          >
            <LuStar size={26} fill={(hover || value) >= i ? 'currentColor' : 'none'} />
          </button>
        ))}
      </div>
      <span className="text-sm text-muted">{labels[hover || value]}</span>
    </div>
  );
}

export function Price({ price, mrp, size = 'md' }: { price: number; mrp?: number; size?: 'sm' | 'md' | 'lg' }) {
  const off = mrp ? discountPercent(price, mrp) : 0;
  const big = { sm: 'text-[0.95rem]', md: 'text-base', lg: 'text-[1.75rem]' }[size];
  return (
    <div className="tnum flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <span className={cn('font-medium text-ink', big)}>{inr(price)}</span>
      {off > 0 && (
        <>
          <s className={cn('text-muted', size === 'lg' ? 'text-base' : 'text-sm')} aria-label={`MRP ${inr(mrp!)}`}>
            {inr(mrp!)}
          </s>
          <span className={cn('font-medium text-sale', size === 'lg' ? 'text-sm' : 'text-[0.75rem]')}>{off}% off</span>
        </>
      )}
    </div>
  );
}

export function QtyStepper({ value, onChange, max = 10, size = 'md', label = 'Quantity' }: { value: number; onChange: (v: number) => void; max?: number; size?: 'sm' | 'md'; label?: string }) {
  const h = size === 'sm' ? 'h-9' : 'h-11';
  return (
    <div className={cn('inline-flex items-center rounded-sm border border-line bg-surface', h)} role="group" aria-label={label}>
      <button type="button" className="flex h-full w-9 items-center justify-center text-ink-2 hover:text-ink disabled:opacity-30" onClick={() => onChange(value - 1)} disabled={value <= 1} aria-label="Decrease quantity">
        <LuMinus size={14} />
      </button>
      <span className="tnum min-w-7 text-center text-sm font-semibold" aria-live="polite">
        {value}
      </span>
      <button type="button" className="flex h-full w-9 items-center justify-center text-ink-2 hover:text-ink disabled:opacity-30" onClick={() => onChange(value + 1)} disabled={value >= max} aria-label="Increase quantity">
        <LuPlus size={14} />
      </button>
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide, footer }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean; footer?: ReactNode }) {
  useScrollLock(open);
  useEscape(onClose, open);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={cn('fade-in flex max-h-[92vh] w-full flex-col rounded-t-md bg-surface shadow-2xl sm:rounded-md', wide ? 'sm:max-w-3xl' : 'sm:max-w-lg')}>
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <h2 className="font-display text-2xl">{title}</h2>
          <button onClick={onClose} className="rounded-full p-2 text-muted hover:bg-sunken hover:text-ink" aria-label="Close">
            <LuX />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-6">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line px-6 py-4">{footer}</div>}
      </div>
    </div>
  );
}

export function Drawer({ open, onClose, title, children, footer, side = 'right' }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; side?: 'right' | 'left' }) {
  useScrollLock(open);
  useEscape(onClose, open);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] bg-black/40" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside role="dialog" aria-modal="true" aria-label={title} className={cn('drawer-in absolute top-0 flex h-full w-full max-w-md flex-col bg-surface shadow-2xl', side === 'right' ? 'right-0' : 'left-0')}>
        <div className="flex items-center justify-between border-b border-line px-6 py-5">
          <h2 className="font-display text-[1.7rem]">{title}</h2>
          <button onClick={onClose} className="rounded-full p-2 text-muted hover:bg-sunken hover:text-ink" aria-label="Close">
            <LuX />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">{children}</div>
        {footer && <div className="border-t border-line p-5">{footer}</div>}
      </aside>
    </div>
  );
}

export function ConfirmDialog({ open, title, body, confirmLabel, onConfirm, onCancel, danger }: { open: boolean; title: string; body: ReactNode; confirmLabel: string; onConfirm: () => Promise<void> | void; onCancel: () => void; danger?: boolean }) {
  const [busy, setBusy] = useState(false);
  const run = useCallback(async () => {
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
    }
  }, [onConfirm]);
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      footer={
        <>
          <Button variant="ghost" onClick={onCancel}>
            Keep it
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} loading={busy} onClick={run}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="text-[0.95rem] text-ink-2">{body}</div>
    </Modal>
  );
}

export function Spinner({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-muted" role="status">
      <LuLoader className="animate-spin" />
      <span className="text-sm">{label}…</span>
    </div>
  );
}

export function EmptyState({ icon, title, body, action }: { icon: ReactNode; title: string; body: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      <div className="mb-6 flex size-16 items-center justify-center rounded-full border border-line text-2xl text-ink-2">{icon}</div>
      <h2 className="font-display text-4xl">{title}</h2>
      <p className="mt-2 max-w-sm text-ink-2">{body}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: Error; onRetry?: () => void }) {
  return (
    <div className="mx-auto my-12 max-w-md rounded-sm border border-bad/30 bg-bad-soft p-6 text-center">
      <p className="font-semibold text-bad">{error.message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function Pagination({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) {
  if (pages <= 1) return null;
  return (
    <nav className="flex items-center justify-center gap-1.5" aria-label="Pagination">
      <button className="flex size-10 items-center justify-center rounded-sm border border-line hover:border-ink disabled:opacity-30" onClick={() => onPage(page - 1)} disabled={page <= 1} aria-label="Previous page">
        <LuChevronLeft />
      </button>
      {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
        <button
          key={p}
          onClick={() => onPage(p)}
          aria-current={p === page ? 'page' : undefined}
          className={cn('tnum size-10 rounded-sm text-sm', p === page ? 'bg-ink text-bg' : 'hover:bg-sunken')}
        >
          {p}
        </button>
      ))}
      <button className="flex size-10 items-center justify-center rounded-sm border border-line hover:border-ink disabled:opacity-30" onClick={() => onPage(page + 1)} disabled={page >= pages} aria-label="Next page">
        <LuChevronRight />
      </button>
    </nav>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton rounded-lg', className)} aria-hidden="true" />;
}

export function useClickOutside(ref: RefObject<HTMLElement | null>, onOutside: () => void, active: boolean) {
  useEffect(() => {
    if (!active) return;
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && onOutside();
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [ref, onOutside, active]);
}
