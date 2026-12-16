/**
 * In-browser implementation of the Api contract, used by the standalone demo.
 * It mirrors the server's rules (roles, stock, coupon validation, price
 * recomputation) so the UI behaves exactly as it will against the real API.
 * Data lives in this browser only.
 */
import type {
  Address, AdminOrderQuery, Banner, CartLine, Category, CheckoutInput, ContactMessage, Coupon,
  CustomerSummary, DashboardStats, DeliveryOption, HomeData, Order, OrderItem, OrderStatus, Paged,
  PaymentIntent, PaymentMethod, PaymentStatus, Product, ProductQuery, Quote, Review, ReviewInput,
  ReviewStatus, Subscriber, User,
} from '@shared/types';
import { FULFILMENT_FLOW } from '@shared/types';
import { computeQuote, unitPriceFor } from '@shared/pricing';
import {
  DEMO_ADMIN, DEMO_CUSTOMER_PASSWORD, seedBanners, seedCategories, seedCoupons, seedCustomers,
  seedProducts,
} from '@shared/seed';
import { ApiError } from '../api';
import type { AdminApi, Api, PaymentConfirmation, ProductInput, ProductPage, ReviewEligibility, SignupInput } from '../api';
import { store } from './storage';

const DB_KEY = 'kosha.db.v7';
const SESSION_KEY = 'kosha.session';

interface StoredUser extends User {
  passwordHash: string;
  salt: string;
  cart: CartLine[];
  wishlist: string[];
}

interface DB {
  users: StoredUser[];
  categories: Category[];
  products: Product[];
  orders: Order[];
  reviews: Review[];
  coupons: Coupon[];
  banners: Banner[];
  messages: ContactMessage[];
  subscribers: Subscriber[];
  resetTokens: { token: string; userId: string; expires: number }[];
  orderSeq: number;
}

const id = (p: string) => `${p}-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
const wait = (ms = 60) => new Promise((r) => setTimeout(r, ms));
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));

async function hashPassword(password: string, salt: string) {
  const enc = new TextEncoder();
  try {
    const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations: 50_000, hash: 'SHA-256' }, key, 256);
    return Array.from(new Uint8Array(bits)).map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    // Insecure contexts lack SubtleCrypto. Fall back to a non-cryptographic
    // digest; acceptable only because this is a single-browser demo.
    let h = 2166136261;
    for (const c of salt + password) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return `fnv${(h >>> 0).toString(16)}`;
  }
}

function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

function publicUser(u: StoredUser): User {
  const { passwordHash: _p, salt: _s, cart: _c, wishlist: _w, ...rest } = u;
  return clone(rest);
}

/** Public responses never include admin-only sourcing research. */
function pub<T>(v: T): T {
  return JSON.parse(JSON.stringify(v, (k, val) => (k === 'sourcing' ? undefined : val)));
}

/** Evidence-based merchandising rank: real bestseller flag, then demand tag, then featured. */
export function merchRank(p: Product) {
  return (p.bestSeller ? 4 : 0) + (p.demandTag === 'popular' ? 2 : p.demandTag === 'trending' ? 1 : 0) + (p.featured ? 0.5 : 0);
}

function recomputeRatings(db: DB) {
  for (const p of db.products) {
    const rs = db.reviews.filter((r) => r.productId === p.id && r.status === 'approved');
    p.reviewCount = rs.length;
    p.rating = rs.length ? Math.round((rs.reduce((n, r) => n + r.rating, 0) / rs.length) * 10) / 10 : 0;
  }
}

async function buildSeed(): Promise<DB> {
  const now = new Date();
  const products = seedProducts(now);
  const r = rng(42);
  const users: StoredUser[] = [];

  const adminSalt = id('s');
  users.push({
    id: 'u-admin', name: DEMO_ADMIN.name, email: DEMO_ADMIN.email, role: 'admin', active: true, emailVerified: true,
    createdAt: new Date(now.getTime() - 300 * 864e5).toISOString(), addresses: [],
    passwordHash: await hashPassword(DEMO_ADMIN.password, adminSalt), salt: adminSalt, cart: [], wishlist: [],
  });
  for (const [i, c] of seedCustomers.entries()) {
    const salt = id('s');
    users.push({
      id: `u${i + 1}`, name: c.name, email: c.email, phone: c.phone, role: 'customer', active: i !== 7, emailVerified: true,
      createdAt: new Date(now.getTime() - (20 + Math.floor(r() * 200)) * 864e5).toISOString(),
      addresses: [{
        id: `a${i + 1}`, label: 'Home', name: c.name, phone: c.phone, line1: `${12 + i * 7}, ${['Lotus Residency', 'Green Park', 'Lake View Apartments', 'Palm Grove'][i % 4]}`,
        line2: ['Near City Mall', '2nd Cross', 'Sector 4', ''][i % 4], city: c.city, state: c.state, pincode: c.pincode, isDefault: true,
      }],
      passwordHash: await hashPassword(DEMO_CUSTOMER_PASSWORD, salt), salt, cart: [], wishlist: [],
    });
  }

  const orders: Order[] = [];
  const customers = users.filter((u) => u.role === 'customer');
  let seq = 10240;
  const methods: PaymentMethod[] = ['upi', 'upi', 'card', 'card', 'netbanking', 'wallet', 'cod'];
  for (let d = 74; d >= 0; d--) {
    const count = Math.floor(r() * 2.2 + (d < 30 ? 0.45 : 0));
    for (let k = 0; k < count; k++) {
      const u = customers[Math.floor(r() * customers.length)];
      const created = new Date(now.getTime() - d * 864e5 - Math.floor(r() * 10) * 36e5);
      const lines: CartLine[] = [];
      const nItems = 1 + Math.floor(r() * 3);
      for (let j = 0; j < nItems; j++) {
        const p = products[Math.floor(r() * products.length)];
        if (lines.some((l) => l.productId === p.id)) continue;
        lines.push({ productId: p.id, variantId: p.variant?.options[0].id ?? null, qty: 1 + Math.floor(r() * 2) });
      }
      const map = new Map(products.map((p) => [p.id, { ...p, stock: 999, variant: p.variant && { ...p.variant, options: p.variant.options.map((o) => ({ ...o, stock: 999 })) } }]));
      const useCoupon = r() < 0.25;
      const q = computeQuote(lines, map, { coupon: seedCoupons[0], couponCode: useCoupon ? 'WELCOME10' : undefined });
      const method = methods[Math.floor(r() * methods.length)];
      let status: OrderStatus;
      if (d > 9) status = r() < 0.08 ? 'Cancelled' : r() < 0.05 ? 'Returned' : 'Delivered';
      else if (d > 5) status = (['Shipped', 'Out for Delivery', 'Delivered'] as const)[Math.floor(r() * 3)];
      else if (d > 2) status = (['Confirmed', 'Processing', 'Shipped'] as const)[Math.floor(r() * 3)];
      else status = (['Order Placed', 'Confirmed'] as const)[Math.floor(r() * 2)];
      const flowIdx = FULFILMENT_FLOW.indexOf(status);
      const timeline = (flowIdx >= 0 ? FULFILMENT_FLOW.slice(0, flowIdx + 1) : ['Order Placed' as OrderStatus, status]).map((s, i) => ({
        status: s, at: new Date(created.getTime() + i * 26 * 36e5).toISOString(),
      }));
      let paymentStatus: PaymentStatus = method === 'cod' ? (status === 'Delivered' ? 'paid' : 'cod_pending') : 'paid';
      if (status === 'Returned' && method !== 'cod') paymentStatus = 'refunded';
      if (status === 'Cancelled') paymentStatus = method === 'cod' ? 'cod_pending' : 'refunded';
      const addr = u.addresses[0];
      orders.push({
        id: id('o'), number: `KL-${seq++}`, userId: u.id, customerName: u.name, email: u.email, phone: u.phone ?? '',
        items: q.lines.map((l) => ({ productId: l.productId, variantId: l.variantId, name: l.name, sku: products.find((p) => p.id === l.productId)!.sku, variantLabel: l.variantLabel, image: l.image, unitPrice: l.unitPrice, qty: l.qty, lineTotal: l.lineTotal })),
        subtotal: q.subtotal, discount: q.discount, couponCode: useCoupon ? 'WELCOME10' : null, shipping: q.shipping, taxIncluded: q.taxIncluded, total: q.total,
        address: { label: addr.label, name: addr.name, phone: addr.phone, line1: addr.line1, line2: addr.line2, city: addr.city, state: addr.state, pincode: addr.pincode },
        delivery: r() < 0.2 ? 'express' : 'standard', paymentMethod: method, paymentStatus,
        paymentRef: method === 'cod' ? null : `pay_seed${seq}`, paymentTestMode: true, status, timeline,
        trackingNumber: ['Shipped', 'Out for Delivery', 'Delivered', 'Returned'].includes(status) ? `DL${48210000 + seq}` : null,
        carrier: ['Shipped', 'Out for Delivery', 'Delivered', 'Returned'].includes(status) ? (r() < 0.5 ? 'Delhivery' : 'Blue Dart') : null,
        expectedDeliveryAt: null, trackingScans: [],
        createdAt: created.toISOString(),
      });
    }
  }

  // No seeded reviews: ratings and reviews only come from real customer submissions.
  const reviews: Review[] = [];

  const db: DB = {
    users, categories: clone(seedCategories), products, orders, reviews, coupons: clone(seedCoupons), banners: clone(seedBanners),
    messages: [{ id: id('m'), name: 'Neha Kapoor', email: 'neha@example.com', subject: 'Bulk order for a café', body: 'Hi, we are opening a café in Bandra and would like 40 Khurja stoneware mugs. Do you offer trade pricing?', createdAt: new Date(now.getTime() - 2 * 864e5).toISOString(), read: false }],
    subscribers: customers.slice(0, 6).map((c) => ({ email: c.email, createdAt: c.createdAt })), resetTokens: [], orderSeq: seq,
  };
  recomputeRatings(db);
  return db;
}

export class LocalApi implements Api {
  readonly mode = 'local' as const;
  private db!: DB;
  private ready: Promise<void>;

  constructor() {
    this.ready = this.init();
  }

  private async init() {
    const existing = store.get<DB | null>(DB_KEY, null);
    this.db = existing ?? (await buildSeed());
    if (!existing) this.persist();
  }

  private persist() {
    store.set(DB_KEY, this.db);
  }

  /** Wipes demo data back to the seed. */
  async resetDemo() {
    store.remove(DB_KEY);
    store.remove(SESSION_KEY);
    store.remove(SESSION_KEY, 'session');
    this.db = await buildSeed();
    this.persist();
  }

  private sessionUserId(): string | null {
    const s = store.get<{ userId: string; exp: number } | null>(SESSION_KEY, null) ?? store.get<{ userId: string; exp: number } | null>(SESSION_KEY, null, 'session');
    if (!s || s.exp < Date.now()) return null;
    return s.userId;
  }

  private current(): StoredUser | null {
    const uid = this.sessionUserId();
    const u = uid ? this.db.users.find((x) => x.id === uid) : null;
    return u && u.active ? u : null;
  }

  private requireUser(): StoredUser {
    const u = this.current();
    if (!u) throw new ApiError('Please sign in to continue.', 401);
    return u;
  }

  private requireAdmin(): StoredUser {
    const u = this.requireUser();
    if (u.role !== 'admin') throw new ApiError('You do not have access to the admin area.', 403);
    return u;
  }

  private startSession(u: StoredUser, remember: boolean) {
    const days = remember ? 30 : 1;
    store.set(SESSION_KEY, { userId: u.id, exp: Date.now() + days * 864e5 }, remember ? 'local' : 'session');
  }

  private productMap(includeInactive = false) {
    return new Map(this.db.products.filter((p) => includeInactive || p.active).map((p) => [p.id, p]));
  }

  // ---------- Auth ----------
  async me() {
    await this.ready;
    const u = this.current();
    return u ? publicUser(u) : null;
  }

  async login(email: string, password: string, remember: boolean) {
    await this.ready;
    await wait(250);
    const u = this.db.users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase());
    if (!u || (await hashPassword(password, u.salt)) !== u.passwordHash) throw new ApiError('That email and password do not match an account.', 401);
    if (!u.active) throw new ApiError('This account has been deactivated. Contact support for help.', 403);
    this.startSession(u, remember);
    return publicUser(u);
  }

  async signup(input: SignupInput) {
    await this.ready;
    await wait(250);
    const email = input.email.trim().toLowerCase();
    if (this.db.users.some((u) => u.email.toLowerCase() === email)) throw new ApiError('An account with this email already exists.', 409, { email: 'Already registered. Try signing in.' });
    const salt = id('s');
    const u: StoredUser = {
      id: id('u'), name: input.name.trim(), email, phone: input.phone?.trim() || undefined, role: 'customer', active: true,
      emailVerified: false, createdAt: new Date().toISOString(), addresses: [], passwordHash: await hashPassword(input.password, salt), salt, cart: [], wishlist: [],
    };
    this.db.users.push(u);
    this.persist();
    this.startSession(u, true);
    return publicUser(u);
  }

  async logout() {
    store.remove(SESSION_KEY);
    store.remove(SESSION_KEY, 'session');
  }

  async requestPasswordReset(email: string) {
    await this.ready;
    await wait(200);
    const u = this.db.users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase());
    if (!u) return {};
    const token = Math.random().toString(36).slice(2, 8).toUpperCase();
    this.db.resetTokens.push({ token, userId: u.id, expires: Date.now() + 30 * 60e3 });
    this.persist();
    // The demo has no mail server, so it hands the code back to show on screen.
    return { devResetToken: token };
  }

  async resetPassword(token: string, password: string) {
    await this.ready;
    const t = this.db.resetTokens.find((x) => x.token === token.trim().toUpperCase() && x.expires > Date.now());
    if (!t) throw new ApiError('This reset code is invalid or has expired.');
    const u = this.db.users.find((x) => x.id === t.userId)!;
    u.salt = id('s');
    u.passwordHash = await hashPassword(password, u.salt);
    this.db.resetTokens = this.db.resetTokens.filter((x) => x !== t);
    this.persist();
  }

  async updateProfile(input: { name: string; phone?: string }) {
    const u = this.requireUser();
    u.name = input.name.trim();
    u.phone = input.phone?.trim() || undefined;
    this.persist();
    return publicUser(u);
  }

  async changePassword(current: string, next: string) {
    const u = this.requireUser();
    if ((await hashPassword(current, u.salt)) !== u.passwordHash) throw new ApiError('Your current password is incorrect.', 400, { current: 'Incorrect password' });
    u.salt = id('s');
    u.passwordHash = await hashPassword(next, u.salt);
    this.persist();
  }

  async saveAddress(address: Address) {
    const u = this.requireUser();
    const a = { ...address, id: address.id || id('a') };
    if (a.isDefault || u.addresses.length === 0) {
      u.addresses.forEach((x) => (x.isDefault = false));
      a.isDefault = true;
    }
    const i = u.addresses.findIndex((x) => x.id === a.id);
    if (i >= 0) u.addresses[i] = a;
    else u.addresses.push(a);
    this.persist();
    return publicUser(u);
  }

  async deleteAddress(addressId: string) {
    const u = this.requireUser();
    u.addresses = u.addresses.filter((a) => a.id !== addressId);
    if (u.addresses.length && !u.addresses.some((a) => a.isDefault)) u.addresses[0].isDefault = true;
    this.persist();
    return publicUser(u);
  }

  // ---------- Catalogue ----------
  async home(): Promise<HomeData> {
    await this.ready;
    await wait();
    const active = this.db.products.filter((p) => p.active);
    return pub({
      banners: this.db.banners.filter((b) => b.active).sort((a, b) => a.sort - b.sort),
      categories: await this.categories(),
      popular: active.filter((p) => p.bestSeller || p.demandTag === 'popular').sort((a, b) => b.sold - a.sold || merchRank(b) - merchRank(a)).slice(0, 8),
      trending: active.filter((p) => p.demandTag === 'trending').slice(0, 8),
      featured: active.filter((p) => p.featured).slice(0, 8),
      newArrivals: [...active].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 4),
      reviews: this.db.reviews.filter((r) => r.featured && r.status === 'approved').slice(0, 6),
    });
  }

  async categories() {
    await this.ready;
    return clone(
      [...this.db.categories]
        .sort((a, b) => a.sort - b.sort)
        .map((c) => ({ ...c, productCount: this.db.products.filter((p) => p.active && p.categoryId === c.id).length })),
    );
  }

  private matches(p: Product, q: string) {
    const cat = this.db.categories.find((c) => c.id === p.categoryId)?.name ?? '';
    const hay = `${p.name} ${p.shortDescription} ${p.description} ${cat} ${p.sku}`.toLowerCase();
    return q.toLowerCase().split(/\s+/).filter(Boolean).every((t) => hay.includes(t));
  }

  async products(query: ProductQuery) {
    await this.ready;
    await wait();
    let list = this.db.products.filter((p) => p.active);
    const prices = list.map((p) => p.price);
    const priceBounds: [number, number] = [Math.min(...prices), Math.max(...prices)];
    if (query.q) list = list.filter((p) => this.matches(p, query.q!));
    if (query.category) {
      const c = this.db.categories.find((x) => x.slug === query.category);
      list = list.filter((p) => p.categoryId === c?.id);
    }
    if (query.minPrice != null) list = list.filter((p) => p.price >= query.minPrice!);
    if (query.maxPrice != null) list = list.filter((p) => p.price <= query.maxPrice!);
    if (query.minRating) list = list.filter((p) => p.rating >= query.minRating!);
    if (query.inStock) list = list.filter((p) => p.stock > 0);
    if (query.demand) list = list.filter((p) => p.demandTag === query.demand || (query.demand === 'popular' && p.bestSeller));
    const sorters: Record<string, (a: Product, b: Product) => number> = {
      popular: (a, b) => b.sold - a.sold || merchRank(b) - merchRank(a) || b.createdAt.localeCompare(a.createdAt),
      newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
      'price-asc': (a, b) => a.price - b.price,
      'price-desc': (a, b) => b.price - a.price,
      rating: (a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount,
    };
    list = [...list].sort(sorters[query.sort ?? 'popular']);
    const pageSize = query.pageSize ?? 12;
    const pages = Math.max(1, Math.ceil(list.length / pageSize));
    const page = Math.min(Math.max(1, query.page ?? 1), pages);
    return pub({ items: list.slice((page - 1) * pageSize, page * pageSize), total: list.length, page, pages, priceBounds });
  }

  async productsByIds(ids: string[]) {
    await this.ready;
    return pub(ids.map((i) => this.db.products.find((p) => p.id === i && p.active)).filter(Boolean) as Product[]);
  }

  async product(slug: string): Promise<ProductPage | null> {
    await this.ready;
    await wait();
    const p = this.db.products.find((x) => x.slug === slug && x.active);
    if (!p) return null;
    const related = this.db.products.filter((x) => x.active && x.id !== p.id && x.categoryId === p.categoryId).slice(0, 4);
    if (related.length < 4) related.push(...this.db.products.filter((x) => x.active && x.id !== p.id && !related.includes(x)).sort((a, b) => merchRank(b) - merchRank(a)).slice(0, 4 - related.length));
    return pub({ product: p, category: this.db.categories.find((c) => c.id === p.categoryId) ?? null, related });
  }

  async suggest(q: string) {
    await this.ready;
    if (!q.trim()) return { products: [], categories: [] };
    return pub({
      products: this.db.products.filter((p) => p.active && this.matches(p, q)).sort((a, b) => b.sold - a.sold || merchRank(b) - merchRank(a)).slice(0, 6),
      categories: this.db.categories.filter((c) => c.name.toLowerCase().includes(q.toLowerCase())),
    });
  }

  // ---------- Reviews ----------
  async productReviews(productId: string) {
    await this.ready;
    return clone(this.db.reviews.filter((r) => r.productId === productId && r.status === 'approved').sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  }

  async reviewEligibility(productId: string): Promise<ReviewEligibility> {
    await this.ready;
    const u = this.current();
    if (!u) return { signedIn: false, eligible: false, verified: false, existing: null };
    const verified = this.db.orders.some((o) => o.userId === u.id && o.items.some((i) => i.productId === productId) && !['Cancelled', 'Pending Payment'].includes(o.status));
    const existing = this.db.reviews.find((r) => r.productId === productId && r.userId === u.id) ?? null;
    return clone({ signedIn: true, eligible: true, verified, existing });
  }

  async submitReview(productId: string, input: ReviewInput) {
    const u = this.requireUser();
    const p = this.db.products.find((x) => x.id === productId);
    if (!p) throw new ApiError('Product not found', 404);
    const elig = await this.reviewEligibility(productId);
    let r = this.db.reviews.find((x) => x.productId === productId && x.userId === u.id);
    const author = `${u.name.split(' ')[0]} ${u.name.split(' ')[1]?.[0] ?? ''}.`.trim();
    if (r) Object.assign(r, input, { status: 'pending', author, verified: elig.verified, createdAt: new Date().toISOString() });
    else {
      r = { id: id('r'), productId, productName: p.name, userId: u.id, author, ...input, verified: elig.verified, status: 'pending', featured: false, createdAt: new Date().toISOString() };
      this.db.reviews.push(r);
    }
    recomputeRatings(this.db);
    this.persist();
    return clone(r);
  }

  async uploadReviewImage(file: File) {
    this.requireUser();
    if (!file.type.startsWith('image/')) throw new ApiError('Only JPG, PNG or WebP images can be attached.');
    return downscale(file, 600);
  }

  // ---------- Cart & wishlist ----------
  async getCart() {
    await this.ready;
    return clone(this.requireUser().cart);
  }
  async saveCart(lines: CartLine[]) {
    const u = this.current();
    if (!u) return;
    u.cart = clone(lines);
    this.persist();
  }
  async getWishlist() {
    await this.ready;
    return clone(this.requireUser().wishlist);
  }
  async saveWishlist(ids: string[]) {
    const u = this.current();
    if (!u) return;
    u.wishlist = [...new Set(ids)];
    this.persist();
  }

  async quote(lines: CartLine[], couponCode?: string, delivery?: DeliveryOption): Promise<Quote> {
    await this.ready;
    const coupon = couponCode ? this.db.coupons.find((c) => c.code.toUpperCase() === couponCode.trim().toUpperCase()) : null;
    return clone(computeQuote(lines, this.productMap(), { coupon, couponCode: couponCode?.trim() || undefined, delivery }));
  }

  // ---------- Orders ----------
  private intentFor(order: Order): PaymentIntent {
    return order.paymentMethod === 'cod' ? { provider: 'cod' } : { provider: 'test', amount: order.total };
  }

  async createOrder(input: CheckoutInput) {
    const u = this.requireUser();
    await wait(300);
    if (!input.lines.length) throw new ApiError('Your bag is empty.');
    const q = await this.quote(input.lines, input.couponCode, input.delivery);
    const bad = q.lines.find((l) => l.error);
    if (bad) throw new ApiError(`${bad.name}: ${bad.error}. Update your bag and try again.`, 409);
    if (input.couponCode && !q.coupon?.applied) throw new ApiError(q.coupon?.message ?? 'Coupon could not be applied.');
    if (input.paymentMethod === 'cod' && q.total > 10000) throw new ApiError('Cash on Delivery is available for orders up to ₹10,000.');
    const now = new Date().toISOString();
    const items: OrderItem[] = q.lines.map((l) => ({
      productId: l.productId, variantId: l.variantId, name: l.name, sku: this.db.products.find((p) => p.id === l.productId)!.sku,
      variantLabel: l.variantLabel, image: l.image, unitPrice: l.unitPrice, qty: l.qty, lineTotal: l.lineTotal,
    }));
    const order: Order = {
      id: id('o'), number: `KL-${this.db.orderSeq++}`, userId: u.id, customerName: input.address.name, email: input.email, phone: input.phone,
      items, subtotal: q.subtotal, discount: q.discount, couponCode: q.coupon?.applied ? q.coupon.code : null, shipping: q.shipping,
      taxIncluded: q.taxIncluded, total: q.total, address: input.address, delivery: input.delivery, paymentMethod: input.paymentMethod,
      paymentStatus: 'pending', paymentRef: null, paymentTestMode: true, status: 'Pending Payment', timeline: [{ status: 'Pending Payment', at: now }],
      trackingNumber: null, carrier: null, expectedDeliveryAt: null, trackingScans: [], createdAt: now,
    };
    this.db.orders.push(order);
    if (input.saveAddress && !u.addresses.some((a) => a.line1 === input.address.line1 && a.pincode === input.address.pincode)) {
      u.addresses.forEach((a) => (a.isDefault = false));
      u.addresses.push({ ...input.address, id: id('a'), isDefault: true });
    }
    if (input.paymentMethod === 'cod') this.placeOrder(order, 'cod_pending', null);
    this.persist();
    return { order: clone(order), payment: this.intentFor(order) };
  }

  /** Reserves stock, consumes the coupon and moves the order to Order Placed. */
  private placeOrder(order: Order, paymentStatus: PaymentStatus, ref: string | null) {
    for (const it of order.items) {
      const p = this.db.products.find((x) => x.id === it.productId);
      if (!p) continue;
      p.stock = Math.max(0, p.stock - it.qty);
      p.sold += it.qty;
      const opt = p.variant?.options.find((o) => o.id === it.variantId);
      if (opt) opt.stock = Math.max(0, opt.stock - it.qty);
    }
    if (order.couponCode) {
      const c = this.db.coupons.find((x) => x.code === order.couponCode);
      if (c) c.used += 1;
    }
    order.paymentStatus = paymentStatus;
    order.paymentRef = ref;
    order.status = 'Order Placed';
    order.timeline.push({ status: 'Order Placed', at: new Date().toISOString() });
    const u = this.db.users.find((x) => x.id === order.userId);
    if (u) u.cart = u.cart.filter((l) => !order.items.some((i) => i.productId === l.productId));
  }

  async confirmPayment(orderId: string, payload: PaymentConfirmation) {
    const u = this.requireUser();
    await wait(400);
    const order = this.db.orders.find((o) => o.id === orderId && o.userId === u.id);
    if (!order) throw new ApiError('Order not found', 404);
    if (order.status !== 'Pending Payment') return clone(order);
    if (payload.testOutcome === 'success') {
      // Re-check stock at capture time in case it sold out meanwhile.
      for (const it of order.items) {
        const p = this.db.products.find((x) => x.id === it.productId);
        if (!p || p.stock < it.qty) throw new ApiError(`${it.name} sold out while you were paying. You have not been charged.`, 409);
      }
      this.placeOrder(order, 'paid', `pay_test_${Math.random().toString(36).slice(2, 12)}`);
    } else {
      order.paymentStatus = 'failed';
      order.timeline.push({ status: 'Pending Payment', at: new Date().toISOString(), note: 'Payment failed (test mode)' });
    }
    this.persist();
    return clone(order);
  }

  async retryPayment(orderId: string) {
    const u = this.requireUser();
    const order = this.db.orders.find((o) => o.id === orderId && o.userId === u.id);
    if (!order || order.status !== 'Pending Payment') throw new ApiError('This order cannot be paid again.');
    order.paymentStatus = 'pending';
    this.persist();
    return { order: clone(order), payment: this.intentFor(order) };
  }

  async myOrders() {
    const u = this.requireUser();
    return clone(this.db.orders.filter((o) => o.userId === u.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  }

  async myOrder(number: string) {
    const u = this.requireUser();
    return clone(this.db.orders.find((o) => o.number === number && o.userId === u.id) ?? null);
  }

  private restock(order: Order) {
    for (const it of order.items) {
      const p = this.db.products.find((x) => x.id === it.productId);
      if (!p) continue;
      p.stock += it.qty;
      p.sold = Math.max(0, p.sold - it.qty);
      const opt = p.variant?.options.find((o) => o.id === it.variantId);
      if (opt) opt.stock += it.qty;
    }
  }

  async cancelOrder(number: string) {
    const u = this.requireUser();
    const order = this.db.orders.find((o) => o.number === number && o.userId === u.id);
    if (!order) throw new ApiError('Order not found', 404);
    if (!['Pending Payment', 'Order Placed', 'Confirmed', 'Processing'].includes(order.status)) throw new ApiError('This order has already shipped and can no longer be cancelled. You can request a return after delivery.');
    if (order.status !== 'Pending Payment') this.restock(order);
    order.status = 'Cancelled';
    if (order.paymentStatus === 'paid') order.paymentStatus = 'refunded';
    order.timeline.push({ status: 'Cancelled', at: new Date().toISOString(), note: 'Cancelled by customer' });
    this.persist();
    return clone(order);
  }

  // ---------- Marketing ----------
  async subscribe(email: string) {
    await this.ready;
    await wait(200);
    const e = email.trim().toLowerCase();
    if (this.db.subscribers.some((s) => s.email === e)) throw new ApiError('This email is already subscribed.');
    this.db.subscribers.push({ email: e, createdAt: new Date().toISOString() });
    this.persist();
  }

  async contact(input: { name: string; email: string; subject: string; body: string }) {
    await this.ready;
    await wait(200);
    this.db.messages.unshift({ id: id('m'), ...input, createdAt: new Date().toISOString(), read: false });
    this.persist();
  }

  // ---------- Admin ----------
  admin: AdminApi = {
    stats: async (days) => {
      this.requireAdmin();
      await wait();
      return this.computeStats(days);
    },
    products: async (q) => {
      this.requireAdmin();
      const list = q ? this.db.products.filter((p) => this.matches(p, q)) : this.db.products;
      return clone([...list].sort((a, b) => a.sku.localeCompare(b.sku)));
    },
    product: async (pid) => {
      this.requireAdmin();
      return clone(this.db.products.find((p) => p.id === pid) ?? null);
    },
    saveProduct: async (input: ProductInput) => {
      this.requireAdmin();
      await wait(200);
      const slug = input.slug.trim();
      if (this.db.products.some((p) => p.slug === slug && p.id !== input.id)) throw new ApiError('Another product already uses this URL slug.', 409, { slug: 'Must be unique' });
      if (this.db.products.some((p) => p.sku.toUpperCase() === input.sku.trim().toUpperCase() && p.id !== input.id)) throw new ApiError('Another product already uses this SKU.', 409, { sku: 'Must be unique' });
      const stock = input.variant ? input.variant.options.reduce((n, o) => n + o.stock, 0) : input.stock;
      if (input.id) {
        const p = this.db.products.find((x) => x.id === input.id);
        if (!p) throw new ApiError('Product not found', 404);
        Object.assign(p, clone(input), { stock });
        this.persist();
        return clone(p);
      }
      const p: Product = { ...clone(input), id: id('p'), stock, rating: 0, reviewCount: 0, sold: 0, createdAt: new Date().toISOString() } as Product;
      this.db.products.push(p);
      this.persist();
      return clone(p);
    },
    deleteProduct: async (pid) => {
      this.requireAdmin();
      this.db.products = this.db.products.filter((p) => p.id !== pid);
      this.db.reviews = this.db.reviews.filter((r) => r.productId !== pid);
      this.db.users.forEach((u) => {
        u.cart = u.cart.filter((l) => l.productId !== pid);
        u.wishlist = u.wishlist.filter((w) => w !== pid);
      });
      this.persist();
    },
    updateStock: async (pid, stock) => {
      this.requireAdmin();
      const p = this.db.products.find((x) => x.id === pid);
      if (!p) throw new ApiError('Product not found', 404);
      if (p.variant) {
        // Spread a direct stock edit across variants proportionally.
        const total = p.variant.options.reduce((n, o) => n + o.stock, 0) || 1;
        let left = stock;
        p.variant.options.forEach((o, i, arr) => {
          o.stock = i === arr.length - 1 ? left : Math.round((o.stock / total) * stock);
          left -= o.stock;
        });
      }
      p.stock = Math.max(0, Math.round(stock));
      this.persist();
      return clone(p);
    },
    uploadImage: async (file) => {
      this.requireAdmin();
      if (!file.type.startsWith('image/')) throw new ApiError('Please choose an image file (JPG, PNG or WebP).');
      if (file.size > 8 * 1024 * 1024) throw new ApiError('Images must be under 8 MB.');
      return downscale(file, 900);
    },
    saveCategory: async (c) => {
      this.requireAdmin();
      if (this.db.categories.some((x) => x.slug === c.slug && x.id !== c.id)) throw new ApiError('Another category already uses this slug.', 409, { slug: 'Must be unique' });
      if (c.id) {
        const ex = this.db.categories.find((x) => x.id === c.id)!;
        Object.assign(ex, c);
        this.persist();
        return clone(ex);
      }
      const nc = { ...c, id: id('c') } as Category;
      this.db.categories.push(nc);
      this.persist();
      return clone(nc);
    },
    deleteCategory: async (cid) => {
      this.requireAdmin();
      if (this.db.products.some((p) => p.categoryId === cid)) throw new ApiError('Move or delete the products in this category first.');
      this.db.categories = this.db.categories.filter((c) => c.id !== cid);
      this.persist();
    },
    orders: async (q: AdminOrderQuery): Promise<Paged<Order>> => {
      this.requireAdmin();
      await wait();
      let list = [...this.db.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      if (q.q) {
        const t = q.q.toLowerCase();
        list = list.filter((o) => `${o.number} ${o.customerName} ${o.email} ${o.phone}`.toLowerCase().includes(t));
      }
      if (q.status) list = list.filter((o) => o.status === q.status);
      if (q.payment) list = list.filter((o) => o.paymentStatus === q.payment);
      const pageSize = q.pageSize ?? 15;
      const pages = Math.max(1, Math.ceil(list.length / pageSize));
      const page = Math.min(Math.max(1, q.page ?? 1), pages);
      return clone({ items: list.slice((page - 1) * pageSize, page * pageSize), total: list.length, page, pages });
    },
    order: async (number) => {
      this.requireAdmin();
      return clone(this.db.orders.find((o) => o.number === number) ?? null);
    },
    updateOrderStatus: async (number, status, note, location) => {
      this.requireAdmin();
      const o = this.db.orders.find((x) => x.number === number);
      if (!o) throw new ApiError('Order not found', 404);
      if (o.status === status) return clone(o);
      if (o.status === 'Pending Payment' && status !== 'Cancelled') throw new ApiError('This order has not been paid yet. It can only be cancelled.');
      const wasActive = !['Cancelled', 'Returned', 'Refunded', 'Pending Payment'].includes(o.status);
      if (wasActive && ['Cancelled', 'Returned'].includes(status)) this.restock(o);
      if (status === 'Delivered' && o.paymentStatus === 'cod_pending') o.paymentStatus = 'paid';
      if (status === 'Cancelled' && o.paymentStatus === 'paid') o.paymentStatus = 'refunded';
      o.status = status;
      o.timeline.push({ status, at: new Date().toISOString(), note: note?.trim() || undefined, location: location?.trim() || undefined });
      this.persist();
      return clone(o);
    },
    updateShipping: async (number, carrier, trackingNumber, expectedDeliveryAt) => {
      this.requireAdmin();
      const o = this.db.orders.find((x) => x.number === number);
      if (!o) throw new ApiError('Order not found', 404);
      o.carrier = carrier.trim() || null;
      o.trackingNumber = trackingNumber.trim() || null;
      if (expectedDeliveryAt !== undefined) {
        if (expectedDeliveryAt && Number.isNaN(Date.parse(expectedDeliveryAt))) throw new ApiError('Enter a valid expected delivery date and time.', 400, { expectedDeliveryAt: 'Invalid date' });
        o.expectedDeliveryAt = expectedDeliveryAt || null;
      }
      this.persist();
      return clone(o);
    },
    addTrackingScan: async (number, scan) => {
      this.requireAdmin();
      const o = this.db.orders.find((x) => x.number === number);
      if (!o) throw new ApiError('Order not found', 404);
      const location = scan.location.trim();
      if (location.length < 2) throw new ApiError('Enter where the package is.', 400, { location: 'Required' });
      const at = scan.at ? new Date(scan.at) : new Date();
      if (Number.isNaN(at.getTime()) || at.getTime() > Date.now() + 5 * 60e3) throw new ApiError('The scan time cannot be in the future.', 400, { at: 'Invalid time' });
      (o.trackingScans ??= []).push({ at: at.toISOString(), location, note: scan.note?.trim() || undefined });
      this.persist();
      return clone(o);
    },
    refundOrder: async (number) => {
      this.requireAdmin();
      const o = this.db.orders.find((x) => x.number === number);
      if (!o) throw new ApiError('Order not found', 404);
      if (o.paymentStatus !== 'paid') throw new ApiError('Only paid orders can be refunded.');
      if (!['Cancelled', 'Returned'].includes(o.status)) this.restock(o);
      o.paymentStatus = 'refunded';
      o.status = 'Refunded';
      o.timeline.push({ status: 'Refunded', at: new Date().toISOString(), note: 'Refund recorded (test mode, no money moved)' });
      this.persist();
      return clone(o);
    },
    customers: async (q) => {
      this.requireAdmin();
      let list = this.db.users.filter((u) => u.role === 'customer');
      if (q) list = list.filter((u) => `${u.name} ${u.email} ${u.phone ?? ''}`.toLowerCase().includes(q.toLowerCase()));
      return clone(list.map((u) => this.summary(u)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    },
    customer: async (cid) => {
      this.requireAdmin();
      const u = this.db.users.find((x) => x.id === cid && x.role === 'customer');
      if (!u) return null;
      return clone({ customer: this.summary(u), orders: this.db.orders.filter((o) => o.userId === u.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) });
    },
    setCustomerActive: async (cid, active) => {
      this.requireAdmin();
      const u = this.db.users.find((x) => x.id === cid && x.role === 'customer');
      if (!u) throw new ApiError('Customer not found', 404);
      u.active = active;
      this.persist();
    },
    reviews: async (status) => {
      this.requireAdmin();
      return clone(this.db.reviews.filter((r) => !status || r.status === status).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    },
    moderateReview: async (rid, patch) => {
      this.requireAdmin();
      const r = this.db.reviews.find((x) => x.id === rid);
      if (!r) throw new ApiError('Review not found', 404);
      Object.assign(r, patch);
      if (r.status !== 'approved') r.featured = false;
      recomputeRatings(this.db);
      this.persist();
      return clone(r);
    },
    deleteReview: async (rid) => {
      this.requireAdmin();
      this.db.reviews = this.db.reviews.filter((r) => r.id !== rid);
      recomputeRatings(this.db);
      this.persist();
    },
    coupons: async () => {
      this.requireAdmin();
      return clone(this.db.coupons);
    },
    saveCoupon: async (c) => {
      this.requireAdmin();
      const code = c.code.trim().toUpperCase();
      if (this.db.coupons.some((x) => x.code === code && x.id !== c.id)) throw new ApiError('A coupon with this code already exists.', 409, { code: 'Must be unique' });
      if (c.id) {
        const ex = this.db.coupons.find((x) => x.id === c.id)!;
        Object.assign(ex, c, { code });
        this.persist();
        return clone(ex);
      }
      const nc: Coupon = { ...c, code, id: id('cp'), used: 0 };
      this.db.coupons.push(nc);
      this.persist();
      return clone(nc);
    },
    deleteCoupon: async (cid) => {
      this.requireAdmin();
      this.db.coupons = this.db.coupons.filter((c) => c.id !== cid);
      this.persist();
    },
    banners: async () => {
      this.requireAdmin();
      return clone([...this.db.banners].sort((a, b) => a.sort - b.sort));
    },
    saveBanner: async (b) => {
      this.requireAdmin();
      if (b.id) {
        const ex = this.db.banners.find((x) => x.id === b.id)!;
        Object.assign(ex, b);
        this.persist();
        return clone(ex);
      }
      const nb = { ...b, id: id('b') } as Banner;
      this.db.banners.push(nb);
      this.persist();
      return clone(nb);
    },
    deleteBanner: async (bid) => {
      this.requireAdmin();
      this.db.banners = this.db.banners.filter((b) => b.id !== bid);
      this.persist();
    },
    messages: async () => {
      this.requireAdmin();
      return clone(this.db.messages);
    },
    markMessageRead: async (mid) => {
      this.requireAdmin();
      const m = this.db.messages.find((x) => x.id === mid);
      if (m) m.read = true;
      this.persist();
    },
    subscribers: async () => {
      this.requireAdmin();
      return clone([...this.db.subscribers].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    },
  };

  private summary(u: StoredUser): CustomerSummary {
    const orders = this.db.orders.filter((o) => o.userId === u.id && !['Cancelled', 'Pending Payment', 'Refunded'].includes(o.status));
    return {
      ...publicUser(u),
      orderCount: orders.length,
      totalSpent: orders.reduce((n, o) => n + o.total, 0),
      lastOrderAt: orders.map((o) => o.createdAt).sort().pop() ?? null,
    };
  }

  private computeStats(days: number): DashboardStats {
    const now = Date.now();
    const counted = (o: Order) => !['Cancelled', 'Pending Payment', 'Refunded', 'Returned'].includes(o.status);
    const inRange = (o: Order, from: number, to: number) => {
      const t = new Date(o.createdAt).getTime();
      return t >= from && t < to;
    };
    const from = now - days * 864e5;
    const current = this.db.orders.filter((o) => inRange(o, from, now + 1));
    const prev = this.db.orders.filter((o) => inRange(o, from - days * 864e5, from));
    const revenue = current.filter(counted).reduce((n, o) => n + o.total, 0);
    const prevRevenue = prev.filter(counted).reduce((n, o) => n + o.total, 0);

    const daily: DashboardStats['daily'] = [];
    for (let d = days - 1; d >= 0; d--) {
      const day = new Date(now - d * 864e5);
      const key = day.toISOString().slice(0, 10);
      const os = current.filter((o) => o.createdAt.slice(0, 10) === key);
      daily.push({ date: key, revenue: os.filter(counted).reduce((n, o) => n + o.total, 0), orders: os.length });
    }

    const units = new Map<string, { units: number; revenue: number }>();
    const catRev = new Map<string, number>();
    for (const o of current.filter(counted)) {
      for (const it of o.items) {
        const u = units.get(it.productId) ?? { units: 0, revenue: 0 };
        u.units += it.qty;
        u.revenue += it.lineTotal;
        units.set(it.productId, u);
        const p = this.db.products.find((x) => x.id === it.productId);
        const cat = this.db.categories.find((c) => c.id === p?.categoryId)?.name ?? 'Other';
        catRev.set(cat, (catRev.get(cat) ?? 0) + it.lineTotal);
      }
    }
    const topProducts = [...units.entries()]
      .map(([pid, v]) => ({ product: this.db.products.find((p) => p.id === pid)!, ...v }))
      .filter((x) => x.product)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    const statusCounts = (['Pending Payment', 'Order Placed', 'Confirmed', 'Processing', 'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled', 'Returned', 'Refunded'] as OrderStatus[])
      .map((s) => ({ status: s, count: current.filter((o) => o.status === s).length }))
      .filter((s) => s.count > 0);

    const paidCount = current.filter(counted).length;
    return clone({
      revenue,
      orders: current.length,
      customers: this.db.users.filter((u) => u.role === 'customer').length,
      products: this.db.products.length,
      averageOrderValue: paidCount ? Math.round(revenue / paidCount) : 0,
      pendingOrders: this.db.orders.filter((o) => ['Order Placed', 'Confirmed', 'Processing'].includes(o.status)).length,
      lowStock: this.db.products.filter((p) => p.stock <= p.lowStockThreshold).sort((a, b) => a.stock - b.stock),
      recentOrders: [...this.db.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6),
      topProducts,
      daily,
      statusCounts,
      categorySales: [...catRev.entries()].map(([name, rev]) => ({ name, revenue: rev })).sort((a, b) => b.revenue - a.revenue),
      revenueChangePct: prevRevenue ? Math.round(((revenue - prevRevenue) / prevRevenue) * 100) : null,
    });
  }
}

/** Resize an uploaded image client-side so it fits in browser storage. */
function downscale(file: File, max: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new ApiError('Could not read that file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new ApiError('That file is not a supported image.'));
      img.onload = () => {
        const s = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * s);
        c.height = Math.round(img.height * s);
        c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', 0.82));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export { unitPriceFor };
