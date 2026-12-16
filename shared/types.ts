/**
 * Domain types shared by the web app and the API server.
 * Money is always stored as integer rupees (INR). Prices are GST-inclusive,
 * which is the norm for Indian D2C retail.
 */

export type Role = 'customer' | 'admin';

export interface Address {
  id: string;
  label: string; // "Home", "Work"
  name: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: Role;
  active: boolean;
  emailVerified: boolean;
  createdAt: string;
  addresses: Address[];
}

export interface ProductImage {
  id: string;
  /** Photo URL: cloud storage for uploads, or a stock-photo CDN for seed data. */
  url: string;
  alt?: string;
}

export interface VariantOption {
  id: string;
  label: string;
  priceDelta: number;
  stock: number;
}

export interface VariantGroup {
  name: string; // "Size", "Colour"
  options: VariantOption[];
}

export type Marketplace = 'amazon' | 'flipkart' | 'meesho' | 'other';

export interface MarketplaceLink {
  id: string;
  marketplace: Marketplace;
  label: string; // display name, e.g. "Amazon", "Nykaa Home"
  url: string;
}

export interface Spec {
  label: string;
  value: string;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  description: string;
  /** Category cover photo. */
  imageUrl: string;
  sort: number;
  productCount?: number;
}

/**
 * Evidence-based demand labels. Only set one when published market data or
 * marketplace/supplier evidence supports it; record that evidence in
 * `demandNote` (shown to shoppers) and in `sourcing.sources` (admin only).
 */
export type DemandTag = 'popular' | 'trending';
export const DEMAND_LABELS: Record<DemandTag, string> = {
  popular: 'Popular Choice',
  trending: 'Trending Category',
};

/** Where the product photos come from. Stock photos are representative only. */
export type PhotoSource = 'stock' | 'supplier' | 'own';

/**
 * Admin-only sourcing research. Never returned by public catalogue endpoints.
 * Prices are wholesale/supplier asking prices seen on B2B listings (usually
 * excluding GST and shipping) and are estimates, not quotes.
 */
export interface ProductSourcing {
  supplierPriceMin: number;
  supplierPriceMax: number;
  priceUnit: string;
  moq: string;
  regions: string;
  sources: { label: string; url: string }[];
  notes: string;
  researchedAt: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  sku: string;
  categoryId: string;
  brand: string;
  shortDescription: string;
  description: string;
  /** Selling price (GST inclusive). */
  price: number;
  /** Maximum retail price. */
  mrp: number;
  /** GST rate in percent, e.g. 12 or 18. */
  taxRate: number;
  stock: number;
  lowStockThreshold: number;
  images: ProductImage[];
  specs: Spec[];
  features: string[];
  benefits: string[];
  materials: string;
  usage: string;
  care?: string;
  variant: VariantGroup | null;
  marketplaceLinks: MarketplaceLink[];
  featured: boolean;
  /** Only switch on when real sales data supports it. */
  bestSeller: boolean;
  isNew: boolean;
  demandTag: DemandTag | null;
  /** Short, sourced reason for the demand tag. Shown to shoppers. */
  demandNote: string;
  photoSource: PhotoSource;
  /** Admin-only. Stripped from every public response. */
  sourcing?: ProductSourcing | null;
  active: boolean;
  rating: number;
  reviewCount: number;
  sold: number;
  createdAt: string;
}

export type ProductSort = 'popular' | 'newest' | 'price-asc' | 'price-desc' | 'rating';

export interface ProductQuery {
  q?: string;
  category?: string; // category slug
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  inStock?: boolean;
  demand?: DemandTag;
  sort?: ProductSort;
  page?: number;
  pageSize?: number;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pages: number;
}

export interface CartLine {
  productId: string;
  variantId?: string | null;
  qty: number;
}

export interface QuoteLine {
  key: string;
  productId: string;
  variantId: string | null;
  name: string;
  slug: string;
  variantLabel: string | null;
  image: ProductImage | null;
  unitPrice: number;
  unitMrp: number;
  qty: number;
  lineTotal: number;
  available: number;
  error?: string;
}

export type DeliveryOption = 'standard' | 'express';

export interface Quote {
  lines: QuoteLine[];
  itemCount: number;
  subtotal: number;
  mrpTotal: number;
  discount: number;
  coupon: { code: string; applied: boolean; message: string } | null;
  shipping: number;
  /** GST portion already included in the prices, shown for transparency. */
  taxIncluded: number;
  total: number;
  freeShippingRemaining: number;
  delivery: DeliveryOption;
}

export type CouponType = 'percent' | 'fixed';

export interface Coupon {
  id: string;
  code: string;
  description: string;
  type: CouponType;
  value: number;
  minPurchase: number;
  maxDiscount: number | null;
  expiresAt: string | null;
  usageLimit: number | null;
  used: number;
  active: boolean;
}

export const ORDER_STATUSES = [
  'Pending Payment',
  'Order Placed',
  'Confirmed',
  'Processing',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
  'Returned',
  'Refunded',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** The happy-path sequence drawn on the tracking timeline. */
export const FULFILMENT_FLOW: OrderStatus[] = [
  'Order Placed', 'Confirmed', 'Processing', 'Shipped', 'Out for Delivery', 'Delivered',
];

export type PaymentMethod = 'upi' | 'card' | 'netbanking' | 'wallet' | 'cod';
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded' | 'cod_pending';

export interface OrderItem {
  productId: string;
  variantId: string | null;
  name: string;
  sku: string;
  variantLabel: string | null;
  image: ProductImage | null;
  unitPrice: number;
  qty: number;
  lineTotal: number;
}

export interface TimelineEvent {
  status: OrderStatus;
  at: string;
  note?: string;
  /** Where the package was when this status was recorded, e.g. "Delhivery hub, Bengaluru". */
  location?: string;
}

/** A carrier scan or location update that does not change the order status. */
export interface TrackingScan {
  at: string;
  location: string;
  note?: string;
}

export interface Order {
  id: string;
  number: string;
  userId: string;
  customerName: string;
  email: string;
  phone: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  couponCode: string | null;
  shipping: number;
  taxIncluded: number;
  total: number;
  address: Omit<Address, 'id' | 'isDefault'>;
  delivery: DeliveryOption;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentRef: string | null;
  paymentTestMode: boolean;
  status: OrderStatus;
  timeline: TimelineEvent[];
  trackingNumber: string | null;
  carrier: string | null;
  /** Carrier or store promised delivery time. Null until set; the UI then shows an estimate. */
  expectedDeliveryAt: string | null;
  trackingScans: TrackingScan[];
  createdAt: string;
}

export interface CheckoutInput {
  lines: CartLine[];
  couponCode?: string;
  address: Omit<Address, 'id' | 'isDefault'>;
  saveAddress?: boolean;
  email: string;
  phone: string;
  delivery: DeliveryOption;
  paymentMethod: PaymentMethod;
}

/** What the client needs to collect payment for a freshly created order. */
export type PaymentIntent =
  | { provider: 'cod' }
  | { provider: 'test'; amount: number }
  | { provider: 'razorpay'; keyId: string; razorpayOrderId: string; amount: number; currency: 'INR' };

export interface ReviewInput {
  rating: number;
  title: string;
  body: string;
  images: string[];
}

export type ReviewStatus = 'pending' | 'approved' | 'rejected';

export interface Review {
  id: string;
  productId: string;
  productName?: string;
  userId: string;
  author: string;
  rating: number;
  title: string;
  body: string;
  images: string[];
  verified: boolean;
  status: ReviewStatus;
  featured: boolean;
  createdAt: string;
}

export interface Banner {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaHref: string;
  secondaryLabel: string;
  secondaryHref: string;
  imageUrl?: string;
  active: boolean;
  sort: number;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  body: string;
  createdAt: string;
  read: boolean;
}

export interface Subscriber {
  email: string;
  createdAt: string;
}

export interface HomeData {
  banners: Banner[];
  categories: Category[];
  popular: Product[];
  trending: Product[];
  featured: Product[];
  newArrivals: Product[];
  reviews: Review[];
}

export interface CustomerSummary extends User {
  orderCount: number;
  totalSpent: number;
  lastOrderAt: string | null;
}

export interface DashboardStats {
  revenue: number;
  orders: number;
  customers: number;
  products: number;
  averageOrderValue: number;
  pendingOrders: number;
  lowStock: Product[];
  recentOrders: Order[];
  topProducts: { product: Product; units: number; revenue: number }[];
  daily: { date: string; revenue: number; orders: number }[];
  statusCounts: { status: OrderStatus; count: number }[];
  categorySales: { name: string; revenue: number }[];
  revenueChangePct: number | null;
}

export interface AdminOrderQuery {
  q?: string;
  status?: OrderStatus | '';
  payment?: PaymentStatus | '';
  page?: number;
  pageSize?: number;
}
