import { useState } from 'react';
import type { FormEvent } from 'react';
import { LuInstagram, LuFacebook, LuYoutube, LuMail, LuPhone, LuMapPin } from 'react-icons/lu';
import { FaPinterestP } from 'react-icons/fa';
import { Link } from '../../lib/router';
import { api, ApiError } from '../../api';
import { Button } from '../ui';
import { Logo } from './Header';

export function NewsletterForm({ tone = 'light' }: { tone?: 'light' | 'dark' }) {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<{ kind: 'idle' | 'busy' | 'done' | 'error'; msg?: string }>({ kind: 'idle' });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setState({ kind: 'error', msg: 'Enter a valid email address, like name@example.com.' });
    setState({ kind: 'busy' });
    try {
      await api.subscribe(email);
      setState({ kind: 'done', msg: 'You are subscribed. Look out for our next letter.' });
      setEmail('');
    } catch (err) {
      setState({ kind: 'error', msg: err instanceof ApiError ? err.message : 'Could not subscribe right now.' });
    }
  };
  return (
    <form onSubmit={submit} className="w-full max-w-md" noValidate>
      <label htmlFor={`nl-${tone}`} className="sr-only">
        Email address
      </label>
      <div className="flex gap-2">
        <input
          id={`nl-${tone}`}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Your email address"
          className={tone === 'dark' ? 'input h-12 border-white/20 bg-white/10 text-white placeholder:text-white/60' : 'input h-12'}
          aria-invalid={state.kind === 'error'}
        />
        <Button type="submit" size="lg" loading={state.kind === 'busy'} variant={tone === 'dark' ? 'secondary' : 'primary'} className={tone === 'dark' ? '!bg-white !text-[#173a32]' : ''}>
          Subscribe
        </Button>
      </div>
      {state.msg && <p className={`mt-2 text-sm ${state.kind === 'error' ? (tone === 'dark' ? 'text-[#F6C2B6]' : 'text-bad') : tone === 'dark' ? 'text-white/85' : 'text-good'}`}>{state.msg}</p>}
    </form>
  );
}

const PAYMENT_MARKS = ['UPI', 'Visa', 'Mastercard', 'RuPay', 'Net banking', 'COD'];

export function Footer() {
  const col = (title: string, links: [string, string][]) => (
    <div>
      <p className="mb-5 text-[0.66rem] font-medium tracking-[0.24em] text-champagne uppercase">{title}</p>
      <ul className="space-y-3 text-[0.9rem] text-night-ink/70">
        {links.map(([label, to]) => (
          <li key={to}>
            <Link to={to} className="link-underline hover:text-night-ink">
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <footer className="mt-28 bg-night text-night-ink">
      <div className="container-page grid gap-12 py-20 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
        <div>
          <Logo align="start" onDark />
          <p className="mt-6 max-w-xs text-[0.9rem] leading-relaxed text-night-ink/70">Home goods from India's craft clusters, chosen for everyday use and delivered to every pincode we can reach.</p>
          <div className="mt-5 flex gap-2">
            {[
              [LuInstagram, 'Instagram', 'https://www.instagram.com/'],
              [FaPinterestP, 'Pinterest', 'https://www.pinterest.com/'],
              [LuFacebook, 'Facebook', 'https://www.facebook.com/'],
              [LuYoutube, 'YouTube', 'https://www.youtube.com/'],
            ].map(([Icon, label, href]) => {
              const I = Icon as typeof LuInstagram;
              return (
                <a key={label as string} href={href as string} target="_blank" rel="noopener noreferrer" aria-label={`Kosha Living on ${label}`} className="flex size-10 items-center justify-center rounded-full border border-night-ink/20 text-night-ink/70 transition-colors hover:border-champagne hover:text-champagne">
                  <I size={17} />
                </a>
              );
            })}
          </div>
        </div>
        {col('Shop', [
          ['All products', '/shop'],
          ['Bedding & Bath', '/category/bedding-bath'],
          ['Storage & Organisation', '/category/storage-organisation'],
          ['Kitchen & Dining', '/category/kitchen-dining'],
          ['Decor & Lighting', '/category/decor-lighting'],
          ['Festive & Fragrance', '/category/festive-fragrance'],
        ])}
        {col('Help', [
          ['About us', '/about'],
          ['Contact us', '/contact'],
          ['FAQ', '/faq'],
          ['Shipping policy', '/policy/shipping'],
          ['Return policy', '/policy/returns'],
          ['Privacy policy', '/policy/privacy'],
          ['Terms & conditions', '/policy/terms'],
        ])}
        <div>
          <p className="mb-5 text-[0.66rem] font-medium tracking-[0.24em] text-champagne uppercase">Customer care</p>
          <ul className="space-y-3.5 text-[0.9rem] text-night-ink/70">
            <li className="flex items-start gap-2.5">
              <LuPhone size={16} className="mt-0.5 shrink-0" /> <span>+91 20 4860 1122<br /><span className="text-[0.8rem] text-night-ink/45">Mon to Sat, 10 am to 7 pm IST</span></span>
            </li>
            <li className="flex items-center gap-2.5">
              <LuMail size={16} className="shrink-0" /> care@koshaliving.in
            </li>
            <li className="flex items-start gap-2.5">
              <LuMapPin size={16} className="mt-0.5 shrink-0" /> 2nd floor, 14 Koregaon Park Lane 6, Pune 411001
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-night-ink/10">
        <div className="container-page flex flex-col items-start justify-between gap-4 py-7 text-[0.78rem] text-night-ink/45 md:flex-row md:items-center">
          <p>© {new Date().getFullYear()} Kosha Living Pvt. Ltd. · GSTIN 27AAKCK0000A1Z5 (sample)</p>
          <ul className="flex flex-wrap gap-2" aria-label="Accepted payment methods">
            {PAYMENT_MARKS.map((m) => (
              <li key={m} className="rounded-sm border border-night-ink/15 px-2 py-1 text-[0.62rem] font-medium tracking-[0.14em] text-night-ink/60 uppercase">
                {m}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
