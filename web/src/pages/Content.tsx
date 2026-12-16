import { useState } from 'react';
import type { FormEvent } from 'react';
import { LuChevronDown, LuClock, LuMail, LuMapPin, LuMessageCircle, LuPhone, LuSearchX, LuShieldAlert } from 'react-icons/lu';
import { api, ApiError, isDemo } from '../api';
import { useDocumentTitle } from '../lib/hooks';
import { Link } from '../lib/router';
import { cn } from '../lib/format';
import { useAuth } from '../store/auth';
import { Button, ButtonLink, EmptyState, TextArea, TextField } from '../components/ui';
import { Photo } from '../components/product/Photo';
import { PHOTOS, pexels } from '@shared/seed';

export function About() {
  useDocumentTitle('About us');
  return (
    <div className="container-page pt-10">
      <div className="grid items-center gap-10 lg:grid-cols-2">
        <div>
          <p className="eyebrow">About Kosha Living</p>
          <h1 className="mt-3 font-display text-5xl leading-[1.02] sm:text-6xl">Everyday things from India's craft clusters</h1>
          <div className="prose-kosha mt-6 max-w-xl text-[1.05rem] leading-relaxed text-ink-2">
            <p>Kosha is Sanskrit for a vessel or sheath, the thing that holds and protects. We bring together home goods from places that have made them for generations: hand-block textiles from Jaipur, stoneware from Khurja, towels and jute from Panipat, wood and brass from Moradabad and Saharanpur.</p>
            <p>We list every material and size on every product page, price everything inclusive of GST and only show a discount when there is a real one.</p>
          </div>
        </div>
        <div className="aspect-[4/5] overflow-hidden rounded-sm bg-sunken">
          <Photo src={pexels(PHOTOS.about, 1400)} alt="A potter's hands shaping clay on a wheel" sizes="(min-width: 1024px) 50vw, 100vw" />
        </div>
      </div>

      <section id="how-we-choose" className="mt-20 scroll-mt-28 border-y border-line py-14">
        <p className="eyebrow">How we choose products</p>
        <h2 className="mt-3 max-w-2xl font-display text-4xl sm:text-5xl">Stocked for what Indian homes are buying, labelled honestly</h2>
        <div className="mt-10 grid gap-10 md:grid-cols-3">
          {[
            ['Demand first', 'We start from published e-commerce and market research (for example Shiprocket trend data, IMARC and Mordor Intelligence) and from how many suppliers on B2B marketplaces such as IndiaMART offer a product.'],
            ['Labels with evidence', '"Popular Choice" means the category is among the most ordered. "Trending Category" means research shows the category is growing fast. Each labelled product says why on its page. We never show invented sales figures or bestseller claims.'],
            ['Real reviews only', 'Ratings and reviews come only from customers who write them. A new product shows no stars until someone reviews it. Photos marked representative are licensed stock images, not the exact item.'],
          ].map(([t, b]) => (
            <div key={t}>
              <h3 className="font-display text-3xl">{t}</h3>
              <p className="mt-2 leading-relaxed text-ink-2">{b}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="mt-16 grid gap-10 md:grid-cols-3">
        {[
          ['Honest materials', 'Cotton, jute, mango wood, stoneware, terracotta, brass and soy wax. If something is a blend or has a finish, the product page says so.'],
          ['Checked before dispatch', 'Every order is inspected and packed by hand. If a piece arrives damaged, we replace it.'],
          ['Honest pricing', 'Our prices include GST and there are no surprise fees at checkout. When we run a sale, the discount is real.'],
        ].map(([t, b]) => (
          <div key={t}>
            <h2 className="font-display text-3xl">{t}</h2>
            <p className="mt-2 leading-relaxed text-ink-2">{b}</p>
          </div>
        ))}
      </div>
      <div className="mt-16">
        <ButtonLink to="/shop" size="lg">Shop the collection</ButtonLink>
      </div>
    </div>
  );
}

export function Contact() {
  useDocumentTitle('Contact us');
  const { user } = useAuth();
  const [f, setF] = useState({ name: user?.name ?? '', email: user?.email ?? '', subject: '', body: '' });
  const [err, setErr] = useState<Record<string, string>>({});
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');
  const [formError, setFormError] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (f.name.trim().length < 2) er.name = 'Enter your name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) er.email = 'Enter an email we can reply to.';
    if (f.subject.trim().length < 3) er.subject = 'Add a subject.';
    if (f.body.trim().length < 10) er.body = 'Tell us a little more so we can help.';
    setErr(er);
    if (Object.keys(er).length) return;
    setState('busy');
    try {
      await api.contact(f);
      setState('done');
    } catch (e2) {
      setFormError(e2 instanceof ApiError ? e2.message : 'Could not send your message.');
      setState('idle');
    }
  };
  return (
    <div className="container-page pt-10">
      <h1 className="font-display text-5xl sm:text-6xl">Contact us</h1>
      <p className="mt-3 max-w-xl text-ink-2">Questions about an order, a product or a bulk enquiry? We reply to every message within one working day.</p>
      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_360px]">
        {state === 'done' ? (
          <div className="rounded-xl border border-line bg-surface p-8">
            <h2 className="font-display text-3xl">Message received</h2>
            <p className="mt-2 text-ink-2">
              Thanks, {f.name.split(' ')[0]}. Your message is with our support team{isDemo ? ' (in this demo it appears under Messages in the admin dashboard)' : ''}. We will reply to {f.email}.
            </p>
            <Button variant="outline" className="mt-6" onClick={() => { setF({ ...f, subject: '', body: '' }); setState('idle'); }}>Send another message</Button>
          </div>
        ) : (
          <form onSubmit={submit} className="grid gap-5 rounded-xl border border-line bg-surface p-6 sm:grid-cols-2 sm:p-8" noValidate>
            {formError && <p className="rounded-lg bg-bad-soft p-3 text-sm text-bad sm:col-span-2">{formError}</p>}
            <TextField label="Name" value={f.name} onChange={set('name')} error={err.name} autoComplete="name" />
            <TextField label="Email" type="email" value={f.email} onChange={set('email')} error={err.email} autoComplete="email" />
            <div className="sm:col-span-2"><TextField label="Subject" value={f.subject} onChange={set('subject')} error={err.subject} placeholder="e.g. Order KL-10241 delivery" /></div>
            <div className="sm:col-span-2"><TextArea label="Message" value={f.body} onChange={set('body')} error={err.body} rows={6} /></div>
            <div className="sm:col-span-2"><Button type="submit" size="lg" loading={state === 'busy'}>Send message</Button></div>
          </form>
        )}
        <aside className="space-y-5 text-[0.95rem]">
          {[
            [LuPhone, 'Call us', '+91 20 4860 1122'],
            [LuMessageCircle, 'WhatsApp', '+91 98200 11220'],
            [LuMail, 'Email', 'care@koshaliving.in'],
            [LuClock, 'Support hours', 'Monday to Saturday, 10 am to 7 pm IST'],
            [LuMapPin, 'Studio', '2nd floor, 14 Koregaon Park Lane 6, Pune 411001'],
          ].map(([Icon, t, v]) => {
            const I = Icon as typeof LuPhone;
            return (
              <div key={t as string} className="flex gap-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent"><I size={18} /></span>
                <div>
                  <p className="font-semibold">{t as string}</p>
                  <p className="text-ink-2">{v as string}</p>
                </div>
              </div>
            );
          })}
        </aside>
      </div>
    </div>
  );
}

const FAQS: [string, [string, string][]][] = [
  ['Orders & delivery', [
    ['How long does delivery take?', 'Standard delivery takes 2 to 5 working days to metro cities and up to 8 working days elsewhere. Express delivery takes 1 to 3 working days in serviceable pincodes.'],
    ['How much is shipping?', 'Free on orders over ₹999 after discounts. Otherwise a flat ₹99. Express delivery adds ₹149.'],
    ['How do I track my order?', 'Sign in and open Orders. Each order shows a live timeline, and once shipped, the courier and tracking number.'],
    ['Can I cancel my order?', 'Yes, any time before it ships. Open the order and choose Cancel order. Prepaid orders are refunded to the original method within 5 to 7 working days.'],
  ]],
  ['Payments', [
    ['Which payment methods do you accept?', 'UPI, credit and debit cards (Visa, Mastercard, RuPay, Amex), net banking, popular wallets, and Cash on Delivery for orders up to ₹10,000.'],
    ['Is it safe to pay on your site?', 'Payments are processed by an RBI-authorised payment aggregator. Card details go directly to the gateway and never touch our servers.'],
    ['Do prices include GST?', 'Yes. Every price you see includes GST; the GST amount is shown separately at checkout and on your invoice.'],
  ]],
  ['Returns & care', [
    ['What is your return policy?', 'Unused items in original packaging can be returned within 7 days of delivery. Lit candles and personalised items cannot be returned for hygiene reasons.'],
    ['My item arrived damaged.', 'We are sorry. Email a photo to care@koshaliving.in within 48 hours of delivery and we will send a free replacement.'],
    ['Why does my piece look slightly different from the photo?', 'Our pieces are handmade, so glaze, weave and colour vary slightly. That variation is part of the craft, not a defect.'],
  ]],
];

export function Faq() {
  useDocumentTitle('FAQ');
  const [open, setOpen] = useState<string | null>(FAQS[0][1][0][0]);
  return (
    <div className="container-page max-w-3xl pt-10">
      <h1 className="font-display text-5xl sm:text-6xl">Frequently asked questions</h1>
      <p className="mt-3 text-ink-2">Cannot find your answer? <Link to="/contact" className="font-semibold text-accent underline underline-offset-2">Contact us</Link>.</p>
      {FAQS.map(([group, items]) => (
        <section key={group} className="mt-10">
          <h2 className="eyebrow mb-2">{group}</h2>
          <div className="border-t border-line">
            {items.map(([q, a]) => (
              <div key={q} className="border-b border-line">
                <button className="flex w-full items-center justify-between gap-4 py-4 text-left font-semibold" aria-expanded={open === q} onClick={() => setOpen(open === q ? null : q)}>
                  {q}
                  <LuChevronDown className={cn('shrink-0 transition-transform', open === q && 'rotate-180')} />
                </button>
                {open === q && <p className="pb-5 leading-relaxed text-ink-2">{a}</p>}
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

const POLICIES: Record<string, { title: string; body: string[] }> = {
  shipping: {
    title: 'Shipping policy',
    body: [
      'We ship to over 19,000 pincodes across India through Delhivery and Blue Dart. Orders placed before 2 pm IST on a working day are packed the same day.',
      'Standard delivery: 2 to 5 working days to metros, up to 8 working days to other locations. Free on orders of ₹999 or more after discounts; ₹99 otherwise.',
      'Express delivery: 1 to 3 working days in serviceable pincodes for an additional ₹149.',
      'You will receive tracking details by email and SMS once your order ships. Delivery timelines may extend during festivals, monsoon disruptions or regional restrictions.',
    ],
  },
  returns: {
    title: 'Return & refund policy',
    body: [
      'You can return most unused items in their original packaging within 7 days of delivery. Request a return by writing to care@koshaliving.in with your order number.',
      'We arrange free pickup from most pincodes. Where pickup is unavailable, we reimburse self-shipping costs up to ₹150.',
      'Not returnable: candles that have been lit, personalised items and items marked final sale.',
      'Refunds are issued to the original payment method within 5 to 7 working days of the return reaching us. Cash on Delivery orders are refunded by bank transfer or UPI.',
      'Damaged or wrong item: share a photo within 48 hours of delivery and we will replace it at no cost.',
    ],
  },
  privacy: {
    title: 'Privacy policy',
    body: [
      'We collect only what we need to fulfil your orders and run our store: your name, contact details, delivery addresses and order history.',
      'Payment details are entered directly with our payment gateway and are never stored on our servers.',
      'We do not sell your personal data. We share it only with service providers who help us deliver your order (couriers, payment gateway, email provider), under contracts that protect it.',
      'You can view and update your details in your account, and ask us to delete your account by writing to privacy@koshaliving.in. We process requests in line with the Digital Personal Data Protection Act, 2023.',
    ],
  },
  terms: {
    title: 'Terms & conditions',
    body: [
      'By using this website you agree to these terms. Kosha Living Pvt. Ltd. operates this store from Pune, Maharashtra.',
      'Product colours and textures may vary slightly from images because pieces are handmade. Dimensions are approximate.',
      'Prices are in Indian rupees and include GST. We may correct pricing errors and will contact you before shipping if an error affects your order.',
      'Coupons cannot be combined unless stated, have no cash value and may be withdrawn at any time.',
      'These terms are governed by the laws of India, and courts in Pune have exclusive jurisdiction.',
    ],
  },
};

export function Policy({ name }: { name: string }) {
  const p = POLICIES[name];
  useDocumentTitle(p?.title ?? 'Policy');
  if (!p) return <NotFound />;
  return (
    <div className="container-page grid max-w-5xl gap-10 pt-10 md:grid-cols-[200px_1fr]">
      <nav aria-label="Policies" className="flex flex-wrap gap-2 md:flex-col">
        {Object.entries(POLICIES).map(([k, v]) => (
          <Link key={k} to={`/policy/${k}`} className={cn('rounded-lg px-3 py-2 text-sm font-semibold', k === name ? 'bg-ink text-bg' : 'text-ink-2 hover:bg-sunken')}>
            {v.title}
          </Link>
        ))}
      </nav>
      <article>
        <h1 className="font-display text-5xl">{p.title}</h1>
        <p className="mt-2 text-sm text-muted">Last updated 1 October 2026</p>
        <div className="mt-8 max-w-[65ch] space-y-4 leading-relaxed text-ink-2">
          {p.body.map((b) => <p key={b}>{b}</p>)}
        </div>
      </article>
    </div>
  );
}

export function NotFound() {
  useDocumentTitle('Page not found');
  return (
    <div className="container-page">
      <EmptyState icon={<LuSearchX />} title="We could not find that page" body="The link may be broken or the page may have moved." action={<ButtonLink to="/">Back to home</ButtonLink>} />
    </div>
  );
}

export function Forbidden() {
  useDocumentTitle('No access');
  return (
    <div className="container-page">
      <EmptyState icon={<LuShieldAlert />} title="This area is for store staff" body="Your account does not have admin access. If you think this is a mistake, ask the store owner." action={<ButtonLink to="/">Back to the store</ButtonLink>} />
    </div>
  );
}
