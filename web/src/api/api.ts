import type {
  AdminOrderQuery, Address, Banner, CartLine, Category, CheckoutInput, ContactMessage, Coupon,
  CustomerSummary, DashboardStats, DeliveryOption, HomeData, Order, OrderStatus, Paged,
  PaymentIntent, Product, ProductQuery, Quote, Review, ReviewInput, ReviewStatus, Subscriber, User,
} from '@shared/types';

export interface SignupInput {
  name: string;
  email: string;
  phone?: string;
  password: string;
}

export interface ProductPage {
  product: Product;
  category: Category | null;
  related: Product[];
}

export interface ReviewEligibility {
  signedIn: boolean;
  eligible: boolean;
  verified: boolean;
  existing: Review | null;
}

export interface PaymentConfirmation {
  /** Razorpay handler payload, or a test-mode outcome when test mode is on. */
  razorpay_payment_id?: string;
  razorpay_order_id?: string;
  razorpay_signature?: string;
  testOutcome?: 'success' | 'failure';
}

export type ProductInput = Omit<Product, 'id' | 'rating' | 'reviewCount' | 'sold' | 'createdAt'> & { id?: string };

/**
 * The contract between the UI and its data source. Two implementations:
 *  - `HttpApi` talks to the Express server (production).
 *  - `LocalApi` runs entirely in the browser on seed data (standalone demo).
 * Every permission check lives behind this interface, never in components.
 */
export interface Api {
  readonly mode: 'http' | 'local';

  // Auth & account
  me(): Promise<User | null>;
  login(email: string, password: string, remember: boolean): Promise<User>;
  signup(input: SignupInput): Promise<User>;
  logout(): Promise<void>;
  requestPasswordReset(email: string): Promise<{ devResetToken?: string }>;
  resetPassword(token: string, password: string): Promise<void>;
  updateProfile(input: { name: string; phone?: string }): Promise<User>;
  changePassword(current: string, next: string): Promise<void>;
  saveAddress(address: Address): Promise<User>;
  deleteAddress(id: string): Promise<User>;

  // Catalogue
  home(): Promise<HomeData>;
  categories(): Promise<Category[]>;
  products(query: ProductQuery): Promise<Paged<Product> & { priceBounds: [number, number] }>;
  productsByIds(ids: string[]): Promise<Product[]>;
  product(slug: string): Promise<ProductPage | null>;
  suggest(q: string): Promise<{ products: Product[]; categories: Category[] }>;

  // Reviews
  productReviews(productId: string): Promise<Review[]>;
  reviewEligibility(productId: string): Promise<ReviewEligibility>;
  submitReview(productId: string, input: ReviewInput): Promise<Review>;
  /** Uploads a customer review photo and returns its public URL. */
  uploadReviewImage(file: File): Promise<string>;

  // Cart, wishlist, checkout
  getCart(): Promise<CartLine[]>;
  saveCart(lines: CartLine[]): Promise<void>;
  getWishlist(): Promise<string[]>;
  saveWishlist(ids: string[]): Promise<void>;
  quote(lines: CartLine[], couponCode?: string, delivery?: DeliveryOption): Promise<Quote>;
  createOrder(input: CheckoutInput): Promise<{ order: Order; payment: PaymentIntent }>;
  confirmPayment(orderId: string, payload: PaymentConfirmation): Promise<Order>;
  retryPayment(orderId: string): Promise<{ order: Order; payment: PaymentIntent }>;
  myOrders(): Promise<Order[]>;
  myOrder(number: string): Promise<Order | null>;
  cancelOrder(number: string): Promise<Order>;

  // Marketing
  subscribe(email: string): Promise<void>;
  contact(input: { name: string; email: string; subject: string; body: string }): Promise<void>;

  // Admin
  admin: AdminApi;
}

export interface AdminApi {
  stats(days: number): Promise<DashboardStats>;
  products(q?: string): Promise<Product[]>;
  product(id: string): Promise<Product | null>;
  saveProduct(input: ProductInput): Promise<Product>;
  deleteProduct(id: string): Promise<void>;
  updateStock(id: string, stock: number): Promise<Product>;
  uploadImage(file: File): Promise<string>;
  saveCategory(c: Omit<Category, 'id'> & { id?: string }): Promise<Category>;
  deleteCategory(id: string): Promise<void>;
  orders(q: AdminOrderQuery): Promise<Paged<Order>>;
  order(number: string): Promise<Order | null>;
  updateOrderStatus(number: string, status: OrderStatus, note?: string, location?: string): Promise<Order>;
  /** expectedDeliveryAt: ISO date-time, or null to clear it (the store then shows the checkout estimate). */
  updateShipping(number: string, carrier: string, trackingNumber: string, expectedDeliveryAt?: string | null): Promise<Order>;
  /** Records a courier scan or location update without changing the order status. */
  addTrackingScan(number: string, scan: { location: string; note?: string; at?: string }): Promise<Order>;
  refundOrder(number: string): Promise<Order>;
  customers(q?: string): Promise<CustomerSummary[]>;
  customer(id: string): Promise<{ customer: CustomerSummary; orders: Order[] } | null>;
  setCustomerActive(id: string, active: boolean): Promise<void>;
  reviews(status?: ReviewStatus | ''): Promise<Review[]>;
  moderateReview(id: string, patch: { status?: ReviewStatus; featured?: boolean }): Promise<Review>;
  deleteReview(id: string): Promise<void>;
  coupons(): Promise<Coupon[]>;
  saveCoupon(c: Omit<Coupon, 'id' | 'used'> & { id?: string }): Promise<Coupon>;
  deleteCoupon(id: string): Promise<void>;
  banners(): Promise<Banner[]>;
  saveBanner(b: Omit<Banner, 'id'> & { id?: string }): Promise<Banner>;
  deleteBanner(id: string): Promise<void>;
  messages(): Promise<ContactMessage[]>;
  markMessageRead(id: string): Promise<void>;
  subscribers(): Promise<Subscriber[]>;
}

export class ApiError extends Error {
  constructor(message: string, public status = 400, public fields?: Record<string, string>) {
    super(message);
  }
}
