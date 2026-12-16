/**
 * Production implementation of the Api contract: a thin, typed client for the
 * Express server. Auth uses an httpOnly session cookie set by the server, so
 * no token is ever readable from JavaScript.
 */
import type { CartLine, CheckoutInput, DeliveryOption, ProductQuery } from '@shared/types';
import { ApiError } from './api';
import type { AdminApi, Api } from './api';

const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? '/api';

function qs(params: object) {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') s.set(k, String(v));
  const out = s.toString();
  return out ? `?${out}` : '';
}

async function req<T>(method: string, path: string, body?: unknown): Promise<T> {
  const isForm = body instanceof FormData;
  const res = await fetch(`${BASE}${path}`, {
    method,
    credentials: 'include',
    headers: isForm ? { 'X-Requested-With': 'fetch' } : { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch' },
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
  });
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error ?? 'Something went wrong. Please try again.', res.status, data.fields);
  return data as T;
}

const get = <T>(p: string) => req<T>('GET', p);
const post = <T>(p: string, b?: unknown) => req<T>('POST', p, b ?? {});
const put = <T>(p: string, b?: unknown) => req<T>('PUT', p, b ?? {});
const patch = <T>(p: string, b?: unknown) => req<T>('PATCH', p, b ?? {});
const del = <T>(p: string) => req<T>('DELETE', p);

const admin: AdminApi = {
  stats: (days) => get(`/admin/stats${qs({ days })}`),
  products: (q) => get(`/admin/products${qs({ q })}`),
  product: (id) => get(`/admin/products/${id}`),
  saveProduct: (input) => (input.id ? put(`/admin/products/${input.id}`, input) : post('/admin/products', input)),
  deleteProduct: (id) => del(`/admin/products/${id}`),
  updateStock: (id, stock) => patch(`/admin/products/${id}/stock`, { stock }),
  uploadImage: async (file) => {
    const fd = new FormData();
    fd.append('file', file);
    const r = await req<{ url: string }>('POST', '/admin/uploads', fd);
    return r.url;
  },
  saveCategory: (c) => (c.id ? put(`/admin/categories/${c.id}`, c) : post('/admin/categories', c)),
  deleteCategory: (id) => del(`/admin/categories/${id}`),
  orders: (q) => get(`/admin/orders${qs(q)}`),
  order: (n) => get(`/admin/orders/${n}`),
  updateOrderStatus: (n, status, note, location) => patch(`/admin/orders/${n}/status`, { status, note, location }),
  updateShipping: (n, carrier, trackingNumber, expectedDeliveryAt) => patch(`/admin/orders/${n}/shipping`, { carrier, trackingNumber, expectedDeliveryAt }),
  addTrackingScan: (n, scan) => post(`/admin/orders/${n}/scans`, scan),
  refundOrder: (n) => post(`/admin/orders/${n}/refund`),
  customers: (q) => get(`/admin/customers${qs({ q })}`),
  customer: (id) => get(`/admin/customers/${id}`),
  setCustomerActive: (id, active) => patch(`/admin/customers/${id}`, { active }),
  reviews: (status) => get(`/admin/reviews${qs({ status })}`),
  moderateReview: (id, p) => patch(`/admin/reviews/${id}`, p),
  deleteReview: (id) => del(`/admin/reviews/${id}`),
  coupons: () => get('/admin/coupons'),
  saveCoupon: (c) => (c.id ? put(`/admin/coupons/${c.id}`, c) : post('/admin/coupons', c)),
  deleteCoupon: (id) => del(`/admin/coupons/${id}`),
  banners: () => get('/admin/banners'),
  saveBanner: (b) => (b.id ? put(`/admin/banners/${b.id}`, b) : post('/admin/banners', b)),
  deleteBanner: (id) => del(`/admin/banners/${id}`),
  messages: () => get('/admin/messages'),
  markMessageRead: (id) => patch(`/admin/messages/${id}`, { read: true }),
  subscribers: () => get('/admin/subscribers'),
};

export const httpApi: Api = {
  mode: 'http',
  me: () => get('/auth/me'),
  login: (email, password, remember) => post('/auth/login', { email, password, remember }),
  signup: (input) => post('/auth/signup', input),
  logout: () => post('/auth/logout'),
  requestPasswordReset: (email) => post('/auth/forgot-password', { email }),
  resetPassword: (token, password) => post('/auth/reset-password', { token, password }),
  updateProfile: (input) => patch('/account/profile', input),
  changePassword: (current, next) => post('/account/password', { current, next }),
  saveAddress: (a) => (a.id ? put(`/account/addresses/${a.id}`, a) : post('/account/addresses', a)),
  deleteAddress: (id) => del(`/account/addresses/${id}`),

  home: () => get('/catalog/home'),
  categories: () => get('/catalog/categories'),
  products: (q: ProductQuery) => get(`/catalog/products${qs(q)}`),
  productsByIds: (ids) => (ids.length ? get(`/catalog/products/by-ids${qs({ ids: ids.join(',') })}`) : Promise.resolve([])),
  product: (slug) => get(`/catalog/products/${encodeURIComponent(slug)}`),
  suggest: (q) => get(`/catalog/suggest${qs({ q })}`),

  productReviews: (pid) => get(`/catalog/products/${pid}/reviews`),
  reviewEligibility: (pid) => get(`/catalog/products/${pid}/review-eligibility`),
  submitReview: (pid, input) => post(`/catalog/products/${pid}/reviews`, input),
  uploadReviewImage: async (file) => {
    const fd = new FormData();
    fd.append('file', file);
    return (await req<{ url: string }>('POST', '/uploads/review-image', fd)).url;
  },

  getCart: () => get('/cart'),
  saveCart: (lines: CartLine[]) => put('/cart', { lines }),
  getWishlist: () => get('/wishlist'),
  saveWishlist: (ids) => put('/wishlist', { ids }),
  quote: (lines, couponCode, delivery?: DeliveryOption) => post('/cart/quote', { lines, couponCode, delivery }),
  createOrder: (input: CheckoutInput) => post('/orders', input),
  confirmPayment: (orderId, payload) => post(`/orders/${orderId}/confirm-payment`, payload),
  retryPayment: (orderId) => post(`/orders/${orderId}/retry-payment`),
  myOrders: () => get('/orders'),
  myOrder: (n) => get(`/orders/${n}`),
  cancelOrder: (n) => post(`/orders/${n}/cancel`),

  subscribe: (email) => post('/newsletter', { email }),
  contact: (input) => post('/contact', input),
  admin,
};
