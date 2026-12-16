/**
 * Seed catalogue used by the Prisma seed script and by the standalone demo.
 * Marketplace links point at real marketplace search pages for the product
 * name; replace them with your listing URLs in the admin.
 */
import type { Banner, Category, Coupon, DemandTag, MarketplaceLink, Product, ProductSourcing, Spec, VariantGroup } from './types';

/**
 * Photography: free-to-use Pexels photos (https://www.pexels.com/license/),
 * downloaded, checked and optimised into web/public/images so they load from
 * the store itself (no hotlinking, no broken third-party links).
 *   /images/p/<id>.webp      960 px wide (+ <id>-480.webp)   products, categories
 *   /images/hero/<id>.webp   1800 px wide (+ <id>-1080.webp) full-width banners
 * Each <id> is the Pexels photo id: https://www.pexels.com/photo/<id>/
 * Replace with your own product photography in the admin.
 */
const HERO_PHOTOS = new Set([29252626, 20285350, 36717713, 4898084]);
export const photo = (id: number) => `/images/p/${id}.webp`;
export const pexels = (id: number, w = 960) => (w >= 1400 && HERO_PHOTOS.has(id) ? `/images/hero/${id}.webp` : photo(id));
export const pexelsPage = (id: number) => `https://www.pexels.com/photo/${id}/`;

export const PHOTOS = {
  hero: 29252626,
  heroAlt: 20285350,
  story: 36717713,
  storyAlt: 10111544,
  studio: 3094041,
  about: 4898084,
  auth: 12486411,
  newsletter: 3952031,
};

const mk = (name: string): MarketplaceLink[] => {
  const q = encodeURIComponent(`kosha living ${name}`);
  return [
    { id: 'm1', marketplace: 'amazon', label: 'Amazon', url: `https://www.amazon.in/s?k=${q}` },
    { id: 'm2', marketplace: 'flipkart', label: 'Flipkart', url: `https://www.flipkart.com/search?q=${q}` },
    { id: 'm3', marketplace: 'meesho', label: 'Meesho', url: `https://www.meesho.com/search?q=${q}` },
  ];
};

const imgs = (ids: number[], alt: string) => ids.map((id, i) => ({ id: `px-${id}`, url: pexels(id), alt: i === 0 ? alt : `${alt}, view ${i + 1}` }));

/**
 * Catalogue research: docs/catalog-research.md explains how every product was
 * chosen, where the supplier price ranges come from and what each demand tag
 * rests on. Selling prices, stock levels and SKUs are Kosha's own demo values.
 */
const RESEARCHED_AT = '2026-11-23';

const SRC = {
  shiprocket: { label: 'Shiprocket: Home decor trends in India (May 2026)', url: 'https://www.shiprocket.in/blog/home-decor-trends-india/' },
  mordorBedBath: { label: 'Mordor Intelligence: India bed and bath market', url: 'https://www.mordorintelligence.com/industry-reports/india-bed-and-bath-market' },
  imarcBedLinen: { label: 'IMARC: India bed linen market', url: 'https://imarcgroup.com/india-bed-linen-market' },
  imarcDecor: { label: 'IMARC: India home decor market', url: 'https://www.imarcgroup.com/india-home-decor-market' },
  kenDecor: { label: 'Ken Research: India home decor market', url: 'https://www.kenresearch.com/industry-reports/india-home-decor-market' },
};

export const seedCategories: Category[] = [
  {
    id: 'c1', slug: 'bedding-bath', name: 'Bedding & Bath', sort: 1,
    description: 'Jaipur hand-block bedsheets, cotton dohars, duvet covers and Panipat towels.',
    imageUrl: pexels(4635231, 900),
  },
  {
    id: 'c2', slug: 'storage-organisation', name: 'Storage & Organisation', sort: 2,
    description: 'Jute and cotton-rope baskets and foldable organisers for compact homes.',
    imageUrl: pexels(8581052, 900),
  },
  {
    id: 'c3', slug: 'kitchen-dining', name: 'Kitchen & Dining', sort: 3,
    description: 'Khurja stoneware, mango wood serveware and natural-fibre table linen.',
    imageUrl: pexels(27180805, 900),
  },
  {
    id: 'c4', slug: 'decor-lighting', name: 'Decor & Lighting', sort: 4,
    description: 'Rattan lamps, macrame and ceramic planters that soften a room.',
    imageUrl: pexels(37436378, 900),
  },
  {
    id: 'c5', slug: 'festive-fragrance', name: 'Festive & Fragrance', sort: 5,
    description: 'Terracotta diyas, brass puja essentials and soy wax candles.',
    imageUrl: pexels(6213685, 900),
  },
];

interface SeedProduct {
  slug: string; name: string; sku: string; categoryId: string; short: string; description: string;
  price: number; taxRate: number; stock: number; photos: number[]; specs: Spec[];
  features: string[]; benefits: string[]; materials: string; usage: string; care: string;
  variant?: VariantGroup; featured?: boolean; isNew?: boolean; daysAgo: number;
  demandTag?: DemandTag; demandNote?: string;
  sourcing: Omit<ProductSourcing, 'researchedAt'>;
}

const raw: SeedProduct[] = [
  // ── Bedding & Bath ────────────────────────────────────────────────
  {
    slug: 'jaipuri-hand-block-bedsheet-set', name: 'Jaipuri Hand-Block Bedsheet Set', sku: 'KL-BB-001', categoryId: 'c1',
    short: 'Double bedsheet with two pillow covers, hand-block printed on cotton.',
    description: 'A double bedsheet and two pillow covers in the Sanganer and Bagru hand-block tradition of Jaipur. Printed on breathable cotton with small irregularities that show it was printed by hand, not machine.',
    price: 1490, taxRate: 5, stock: 46, daysAgo: 150, photos: [4177628, 3030684, 212269],
    specs: [{ label: 'Bedsheet', value: '90 x 108 in (229 x 274 cm), double' }, { label: 'Pillow covers', value: '2 pcs, 17 x 27 in' }, { label: 'Fabric', value: '100% cotton' }, { label: 'Print', value: 'Hand-block, Jaipur' }],
    features: ['Hand-block printed', 'Fits double and queen beds', 'Set of three pieces'],
    benefits: ['Breathable for Indian summers', 'Softens with every wash'],
    materials: '100% cotton. Pigment and natural-dye prints vary by batch.',
    usage: 'Wash before first use. Slight colour variation between pieces is part of hand printing.',
    care: 'Machine wash cold, separately for the first two washes. Dry in shade. Warm iron on the reverse.',
    variant: { name: 'Print', options: [{ id: 'indigo', label: 'Indigo floral', priceDelta: 0, stock: 26 }, { id: 'rust', label: 'Rust buti', priceDelta: 0, stock: 20 }] },
    featured: true,
    demandTag: 'trending',
    demandNote: 'Bed sheets are the largest share of India\'s bed linen market (IMARC), and Jaipur hand-block sheets are offered by many suppliers on IndiaMART.',
    sourcing: { supplierPriceMin: 450, supplierPriceMax: 1250, priceUnit: 'per set', moq: '10 to 100 sets', regions: 'Jaipur, Sanganer, Bagru (Rajasthan)', sources: [SRC.imarcBedLinen, { label: 'IndiaMART: Jaipuri cotton bedsheet listings', url: 'https://dir.indiamart.com/search.mp?ss=jaipuri+hand+block+cotton+double+bedsheet' }], notes: 'One Bagru supplier listed ₹490/set at MOQ 100 and ₹785/set at MOQ 10.' },
  },
  {
    slug: 'jaipuri-cotton-ac-dohar', name: 'Jaipuri Cotton AC Dohar', sku: 'KL-BB-002', categoryId: 'c1',
    short: 'Light three-layer cotton dohar for air-conditioned rooms.',
    description: 'A traditional Jaipuri dohar: two layers of printed cotton with a soft muslin centre. Warm enough under the AC, light enough to fold into a drawer.',
    price: 1190, taxRate: 5, stock: 38, daysAgo: 120, photos: [5629134, 4740586, 10373508],
    specs: [{ label: 'Single', value: '60 x 90 in' }, { label: 'Double', value: '90 x 108 in' }, { label: 'Layers', value: 'Cotton / muslin / cotton' }],
    features: ['Reversible', 'Three layers, no synthetic filling'],
    benefits: ['Year-round use in Indian homes', 'Packs small for travel and storage'],
    materials: '100% cotton outer layers with a cotton muslin centre.',
    usage: 'Use as a light blanket or a bedcover.',
    care: 'Machine wash gentle, cold. Dry flat in shade.',
    variant: { name: 'Size', options: [{ id: 'single', label: 'Single', priceDelta: 0, stock: 22 }, { id: 'double', label: 'Double', priceDelta: 700, stock: 16 }] },
    demandTag: 'trending',
    demandNote: 'India\'s bed and bath linen market is forecast to grow about 7 to 8% a year (IMARC, Mordor Intelligence), and dohars are listed by many Jaipur suppliers on IndiaMART.',
    sourcing: { supplierPriceMin: 379, supplierPriceMax: 2150, priceUnit: 'per piece', moq: 'Not recorded', regions: 'Jaipur (Rajasthan)', sources: [SRC.mordorBedBath, { label: 'IndiaMART: cotton dohar listings', url: 'https://dir.indiamart.com/search.mp?ss=jaipuri+cotton+ac+dohar' }], notes: 'Single ₹379 to ₹1,199; double ₹650 to ₹2,150 across listings.' },
  },
  {
    slug: 'hand-block-duvet-cover', name: 'Hand-Block Cotton Duvet Cover', sku: 'KL-BB-003', categoryId: 'c1',
    short: 'Queen duvet cover with button closure, block printed in Jaipur.',
    description: 'Turns any plain quilt or comforter into the centrepiece of the room. Hand-block printed cotton with a button closure and inner corner ties to keep the insert in place.',
    price: 2190, taxRate: 5, stock: 21, daysAgo: 30, photos: [3030684, 3654767, 4177628],
    specs: [{ label: 'Size', value: '90 x 100 in (queen/double)' }, { label: 'Fabric', value: '100% cotton' }, { label: 'Closure', value: 'Buttons, with corner ties' }],
    features: ['Corner ties hold the insert', 'Insert not included'],
    benefits: ['Easier to wash than a whole quilt', 'Quick way to change the look of a bedroom'],
    materials: '100% cotton, hand-block printed.',
    usage: 'Turn inside out, tie the inner corners to your quilt, then turn right side out.',
    care: 'Machine wash cold, inside out. Dry in shade.',
    isNew: true,
    demandTag: 'trending',
    demandNote: 'Duvet and quilt covers are projected to be the fastest-growing bed and bath sub-category in India to 2030 (Mordor Intelligence).',
    sourcing: { supplierPriceMin: 800, supplierPriceMax: 1500, priceUnit: 'per piece', moq: 'Not always stated', regions: 'Jaipur (Rajasthan)', sources: [SRC.mordorBedBath, { label: 'IndiaMART: cotton duvet cover listings', url: 'https://dir.indiamart.com/impcat/cotton-duvet-cover.html' }], notes: 'Hand-block double covers ₹1,050 to ₹1,500; plain hotel covers from ₹589.' },
  },
  {
    slug: 'hand-block-cushion-covers-set-5', name: 'Hand-Block Cushion Covers, Set of 5', sku: 'KL-BB-004', categoryId: 'c1',
    short: 'Five 16 in cotton covers in a coordinated block print.',
    description: 'Five cushion covers in one coordinated palette, so a sofa looks finished without guesswork. Concealed zip, cotton front and back.',
    price: 990, taxRate: 5, stock: 54, daysAgo: 95, photos: [8762876, 11673765],
    specs: [{ label: 'Size', value: '16 x 16 in (40 x 40 cm)' }, { label: 'Set', value: '5 covers, inserts not included' }, { label: 'Closure', value: 'Concealed zip' }],
    features: ['Coordinated set of five', 'Concealed zip'],
    benefits: ['Refreshes a room for little cost', 'Easy to wash'],
    materials: '100% cotton.',
    usage: 'Use with 16 in inserts, or 18 in for a fuller look.',
    care: 'Machine wash cold, inside out. Dry in shade.',
    sourcing: { supplierPriceMin: 250, supplierPriceMax: 800, priceUnit: 'per set of 5', moq: 'Not recorded', regions: 'Jaipur (Rajasthan)', sources: [{ label: 'IndiaMART: block print cushion cover listings', url: 'https://dir.indiamart.com/search.mp?ss=hand+block+print+cotton+cushion+cover+set+of+5' }], notes: 'No product-level demand data found; listed as a core textile accessory.' },
  },
  {
    slug: 'cotton-bath-towel-set', name: 'Cotton Bath Towel Set', sku: 'KL-BB-005', categoryId: 'c1',
    short: 'Two bath and two hand towels in absorbent terry cotton.',
    description: 'Everyday terry towels from the Panipat textile cluster. Two bath towels and two hand towels in a soft, absorbent weave.',
    price: 1190, taxRate: 5, stock: 8, daysAgo: 140, photos: [4210372, 45980],
    specs: [{ label: 'Bath towel', value: '70 x 140 cm, 2 pcs' }, { label: 'Hand towel', value: '40 x 60 cm, 2 pcs' }, { label: 'Fabric', value: '100% cotton terry' }],
    features: ['Set of four', 'Hemmed edges'],
    benefits: ['Absorbent and quick to dry', 'Gets softer with washing'],
    materials: '100% cotton terry.',
    usage: 'Wash before first use to remove finishing and improve absorbency.',
    care: 'Machine wash warm. Avoid fabric softener, which reduces absorbency.',
    sourcing: { supplierPriceMin: 110, supplierPriceMax: 450, priceUnit: 'per piece', moq: 'Not recorded', regions: 'Panipat (Haryana)', sources: [{ label: 'IndiaMART: cotton bath towel listings', url: 'https://dir.indiamart.com/search.mp?ss=cotton+bath+towel+panipat' }], notes: 'Sets listed from ₹350 to ₹1,750.' },
  },

  // ── Storage & Organisation ────────────────────────────────────────
  {
    slug: 'jute-storage-basket-set-3', name: 'Jute Storage Basket Set of 3', sku: 'KL-SO-001', categoryId: 'c2',
    short: 'Three nesting jute baskets with cotton-lined interiors.',
    description: 'Three nesting baskets in natural jute for toys, throws, magazines or plants. Lined inside so nothing snags, and they nest together when not in use.',
    price: 1290, taxRate: 5, stock: 40, daysAgo: 160, photos: [8581052, 31794673],
    specs: [{ label: 'Large', value: '35 x 30 cm' }, { label: 'Medium', value: '30 x 25 cm' }, { label: 'Small', value: '25 x 20 cm' }],
    features: ['Nest together to save space', 'Cotton lining', 'Side handles'],
    benefits: ['Tidies small rooms quickly', 'Natural, biodegradable fibre'],
    materials: 'Jute with a cotton lining.',
    usage: 'Keep away from damp floors. Not for wet laundry.',
    care: 'Brush or vacuum gently. Spot clean with a damp cloth.',
    featured: true,
    demandTag: 'popular',
    demandNote: 'Storage and organisation lead home decor orders in Shiprocket\'s 2026 trend data, and jute is a growing eco-material choice (IMARC).',
    sourcing: { supplierPriceMin: 150, supplierPriceMax: 600, priceUnit: 'per piece', moq: '50 to 100 pcs on listings seen', regions: 'Panipat, Moradabad, Jaipur, Kolkata', sources: [SRC.shiprocket, SRC.imarcDecor, { label: 'IndiaMART: jute storage basket listings', url: 'https://dir.indiamart.com/search.mp?ss=jute+storage+basket' }], notes: 'A Jaipur set of 5 (bowl and baskets) listed at ₹420, MOQ 50.' },
  },
  {
    slug: 'cotton-rope-storage-basket', name: 'Cotton Rope Storage Basket', sku: 'KL-SO-002', categoryId: 'c2',
    short: 'Soft coiled cotton-rope basket, open or with a lid.',
    description: 'A soft, sturdy basket coiled from thick cotton rope. Light enough to move from room to room, soft enough for a nursery.',
    price: 690, taxRate: 5, stock: 62, daysAgo: 80, photos: [31794673, 8581052],
    specs: [{ label: 'Size', value: '25 cm diameter x 25 cm high' }, { label: 'Handles', value: 'Rope loops' }],
    features: ['Holds its shape', 'Lidded option keeps dust out'],
    benefits: ['Soft edges, safe around children', 'Machine-free cleaning'],
    materials: 'Cotton rope.',
    usage: 'Do not overload by the handles.',
    care: 'Hand wash in cold water and reshape while damp. Dry in shade.',
    variant: { name: 'Style', options: [{ id: 'open', label: 'Open', priceDelta: 0, stock: 40 }, { id: 'lid', label: 'With lid', priceDelta: 200, stock: 22 }] },
    demandTag: 'popular',
    demandNote: 'Storage and organisation products lead home decor orders in Shiprocket\'s 2026 trend data.',
    sourcing: { supplierPriceMin: 170, supplierPriceMax: 500, priceUnit: 'per piece', moq: 'Not always stated', regions: 'Greater Noida, Ghaziabad, Delhi, Jaipur', sources: [SRC.shiprocket, { label: 'IndiaMART: rope woven basket listings', url: 'https://dir.indiamart.com/impcat/rope-weaved-basket.html' }], notes: '10 in basket ₹180; lidded ₹190; larger or custom up to ₹500.' },
  },
  {
    slug: 'foldable-wardrobe-organiser-set-3', name: 'Foldable Wardrobe Organiser Set of 3', sku: 'KL-SO-003', categoryId: 'c2',
    short: 'Three fabric organisers with clear windows and handles.',
    description: 'Three foldable fabric organisers for sarees, sweaters and bedding. A clear window shows what is inside; the structured sides keep stacks neat on a shelf.',
    price: 749, taxRate: 5, stock: 75, daysAgo: 25, photos: [19224081, 581087],
    specs: [{ label: 'Size', value: '45 x 30 x 20 cm each' }, { label: 'Set', value: '3 organisers' }],
    features: ['Clear front window', 'Folds flat', 'Zip closure'],
    benefits: ['Keeps wardrobes tidy in small homes', 'Protects stored clothes from dust'],
    materials: 'Non-woven fabric with a cardboard insert and PVC window.',
    usage: 'For dry, folded clothes and linens only.',
    care: 'Wipe clean with a dry cloth.',
    isNew: true,
    demandTag: 'popular',
    demandNote: 'Wardrobe organisers are named among top-performing home decor products in Shiprocket\'s 2026 trend data.',
    sourcing: { supplierPriceMin: 85, supplierPriceMax: 200, priceUnit: 'per piece', moq: 'Not recorded', regions: 'Not recorded', sources: [SRC.shiprocket, { label: 'IndiaMART: wardrobe organiser listings', url: 'https://dir.indiamart.com/search.mp?ss=foldable+wardrobe+organizer' }], notes: 'A non-woven set of 2 listed at ₹185.' },
  },
  {
    slug: 'jute-laundry-basket-lid', name: 'Jute Laundry Basket with Lid', sku: 'KL-SO-004', categoryId: 'c2',
    short: 'Tall lidded jute hamper with a removable cotton bag.',
    description: 'A tall laundry hamper in woven jute with a lid and a removable cotton liner that lifts out for wash day.',
    price: 1190, taxRate: 5, stock: 0, daysAgo: 110, photos: [8581052, 31794673],
    specs: [{ label: 'Size', value: '40 cm diameter x 55 cm high' }, { label: 'Capacity', value: 'About 60 litres' }],
    features: ['Removable cotton liner', 'Lid keeps the room tidy'],
    benefits: ['Natural look that suits any bathroom or bedroom'],
    materials: 'Jute with a cotton liner.',
    usage: 'Keep in a dry spot. Empty damp towels promptly.',
    care: 'Machine wash the liner cold. Spot clean the jute.',
    sourcing: { supplierPriceMin: 288, supplierPriceMax: 600, priceUnit: 'per piece', moq: '100 pcs (one listing)', regions: 'Not recorded', sources: [{ label: 'IndiaMART: jute storage basket listings', url: 'https://dir.indiamart.com/search.mp?ss=jute+storage+basket' }], notes: 'Laundry jute basket listed at ₹288, MOQ 100.' },
  },

  // ── Kitchen & Dining ──────────────────────────────────────────────
  {
    slug: 'khurja-stoneware-mug-set-2', name: 'Khurja Stoneware Mug Set of 2', sku: 'KL-KD-001', categoryId: 'c3',
    short: 'Two 300 ml matte-glazed stoneware mugs.',
    description: 'Two everyday mugs from Khurja, Uttar Pradesh, India\'s best-known ceramics town. Satin glaze, a comfortable handle and a heavy base.',
    price: 749, taxRate: 5, stock: 66, daysAgo: 200, photos: [6312183, 11286130],
    specs: [{ label: 'Capacity', value: '300 ml each' }, { label: 'Set', value: '2 mugs' }, { label: 'Material', value: 'Stoneware' }],
    features: ['Microwave and dishwasher safe', 'Lead-free glaze'],
    benefits: ['Thick walls keep tea hot', 'Stable, heavy base'],
    materials: 'Stoneware, food-safe glaze.',
    usage: 'Avoid sudden temperature changes.',
    care: 'Dishwasher safe. Hand washing keeps the glaze looking new for longer.',
    variant: { name: 'Glaze', options: [{ id: 'oat', label: 'Oat', priceDelta: 0, stock: 36 }, { id: 'charcoal', label: 'Charcoal', priceDelta: 0, stock: 30 }] },
    sourcing: { supplierPriceMin: 55, supplierPriceMax: 250, priceUnit: 'per mug', moq: '100 pcs on some listings', regions: 'Khurja (Uttar Pradesh)', sources: [{ label: 'IndiaMART: Khurja ceramic coffee mug listings', url: 'https://dir.indiamart.com/khurja/ceramic-coffee-mug.html' }], notes: 'Matte stoneware mugs ₹60 to ₹100; designer pieces up to ₹250.' },
  },
  {
    slug: 'mango-wood-serving-tray', name: 'Mango Wood Serving Tray', sku: 'KL-KD-002', categoryId: 'c3',
    short: 'Oiled mango wood tray with cut-out handles, 12 x 8 in.',
    description: 'A sturdy serving tray turned from mango wood in the Saharanpur and Sambhal woodcraft belts. Food-safe oil finish and cut-out handles.',
    price: 1290, taxRate: 5, stock: 34, daysAgo: 70, photos: [6959932, 11286130],
    specs: [{ label: 'Size', value: '12 x 8 x 2 in' }, { label: 'Wood', value: 'Mango' }, { label: 'Finish', value: 'Food-safe oil' }],
    features: ['Cut-out handles', 'Each piece has its own grain'],
    benefits: ['Serves chai, snacks or a cheese board', 'Mango wood is a fast-growing, renewable timber'],
    materials: 'Mango wood, food-safe oil finish.',
    usage: 'Not for the dishwasher, oven or microwave.',
    care: 'Wipe with a damp cloth and dry at once. Re-oil every few months.',
    featured: true,
    sourcing: { supplierPriceMin: 110, supplierPriceMax: 850, priceUnit: 'per piece', moq: '50 pcs on some listings', regions: 'Saharanpur, Sambhal, Moradabad (Uttar Pradesh)', sources: [{ label: 'IndiaMART: mango wood serving tray listing', url: 'https://www.indiamart.com/proddetail/rectangular-mango-wood-tray-19170205691.html' }], notes: 'Plain trays ₹250 to ₹375; custom or sets up to ₹850. No product-specific demand data, so no demand tag.' },
  },
  {
    slug: 'braided-jute-placemats-set-6', name: 'Braided Jute Placemats Set of 6', sku: 'KL-KD-003', categoryId: 'c3',
    short: 'Six round, reversible braided jute placemats.',
    description: 'Six hand-braided round placemats in natural jute. Reversible, heat-resistant under warm plates and quietly textured on any table.',
    price: 1190, taxRate: 5, stock: 44, daysAgo: 55, photos: [19870054, 15253317],
    specs: [{ label: 'Diameter', value: '38 cm (15 in)' }, { label: 'Set', value: '6 placemats' }],
    features: ['Reversible', 'Hand braided'],
    benefits: ['Protects the table from warm plates', 'Natural, biodegradable fibre'],
    materials: 'Jute.',
    usage: 'Not for hot pans straight from the stove.',
    care: 'Shake out crumbs. Spot clean with a damp cloth; dry flat.',
    demandTag: 'trending',
    demandNote: 'Jute is named among the eco-materials gaining share in Indian home decor (IMARC, Ken Research).',
    sourcing: { supplierPriceMin: 70, supplierPriceMax: 200, priceUnit: 'per placemat', moq: 'Varies', regions: 'Panipat, Kolkata, Agra', sources: [SRC.imarcDecor, SRC.kenDecor, { label: 'IndiaMART: jute placemat listings', url: 'https://dir.indiamart.com/impcat/jute-placemat.html' }], notes: 'Sets of 6 listed ₹349 to ₹650.' },
  },
  {
    slug: 'block-print-placemats-napkins-set', name: 'Block-Print Placemats & Napkins Set', sku: 'KL-KD-004', categoryId: 'c3',
    short: 'Six cotton placemats and six matching napkins.',
    description: 'A full table set: six placemats and six napkins in matching hand-block printed cotton from Jaipur.',
    price: 1690, taxRate: 5, stock: 19, daysAgo: 100, photos: [15253317, 19870054],
    specs: [{ label: 'Placemat', value: '13 x 19 in, 6 pcs' }, { label: 'Napkin', value: '16 x 16 in, 6 pcs' }, { label: 'Fabric', value: '100% cotton' }],
    features: ['Twelve pieces', 'Hand-block printed'],
    benefits: ['Dresses the table for guests', 'Machine washable'],
    materials: '100% cotton.',
    usage: 'Wash separately for the first two washes.',
    care: 'Machine wash cold. Dry in shade. Iron while slightly damp.',
    sourcing: { supplierPriceMin: 850, supplierPriceMax: 850, priceUnit: 'per set of 6 + 6', moq: 'Not stated', regions: 'Jaipur (Rajasthan)', sources: [{ label: 'IndiaMART: hand block placemats and napkins', url: 'https://www.indiamart.com/proddetail/indian-hand-block-printed-set-of-6-place-mats-and-napkins-22406716855.html' }], notes: 'Single listing found; treat price as indicative.' },
  },

  // ── Decor & Lighting ──────────────────────────────────────────────
  {
    slug: 'rattan-pendant-lamp', name: 'Rattan Pendant Lamp', sku: 'KL-DL-001', categoryId: 'c4',
    short: 'Hand-woven rattan pendant shade. Warm, dappled light.',
    description: 'A hand-woven rattan pendant that throws soft, patterned light across the room. Supplied with a braided cotton cable, ceiling cup and an E27 holder.',
    price: 3990, taxRate: 18, stock: 12, daysAgo: 20, photos: [37436378, 34941015, 1643280],
    specs: [{ label: 'Shade', value: '35 cm diameter x 30 cm, rattan' }, { label: 'Holder', value: 'E27, bulb not included' }, { label: 'Cable', value: '1 m braided cotton, adjustable' }],
    features: ['Hand-woven shade', 'Adjustable drop'],
    benefits: ['Warm, ambient light for evenings', 'Natural material softens modern rooms'],
    materials: 'Rattan, braided cotton cable, metal ceiling cup.',
    usage: 'Have a qualified electrician install it. Use a warm white LED bulb up to 9 W.',
    care: 'Dust with a soft brush. Keep dry.',
    featured: true, isNew: true,
    sourcing: { supplierPriceMin: 1150, supplierPriceMax: 2200, priceUnit: 'per piece', moq: '50 pcs (one listing)', regions: 'Not recorded', sources: [{ label: 'IndiaMART: rattan lamp listings', url: 'https://dir.indiamart.com/search.mp?ss=rattan+lamp' }], notes: 'Bell rattan lamp listed at ₹2,200, MOQ 50. No demand data found, so no demand tag. Confirm the GST rate for lamps by HSN code.' },
  },
  {
    slug: 'macrame-wall-hanging', name: 'Macrame Wall Hanging', sku: 'KL-DL-002', categoryId: 'c4',
    short: 'Hand-knotted cotton macrame on a wooden dowel.',
    description: 'A hand-knotted macrame panel in undyed cotton cord, hung from a wooden dowel. Adds texture to a bare wall above a bed or sofa.',
    price: 1190, taxRate: 5, stock: 27, daysAgo: 15, photos: [15443347, 15835910, 4792064],
    specs: [{ label: 'Size', value: '60 x 90 cm' }, { label: 'Cord', value: '5 mm cotton' }, { label: 'Dowel', value: 'Wood, 65 cm' }],
    features: ['Hand-knotted', 'Ready to hang'],
    benefits: ['Instant texture on a plain wall', 'Light enough for a single nail'],
    materials: 'Cotton cord, wood.',
    usage: 'Comb out the fringe with your fingers after unpacking.',
    care: 'Dust gently. Spot clean only.',
    isNew: true,
    sourcing: { supplierPriceMin: 165, supplierPriceMax: 650, priceUnit: 'per piece', moq: 'Varies', regions: 'Not recorded', sources: [{ label: 'IndiaMART: macrame wall hanging listings', url: 'https://dir.indiamart.com/search.mp?ss=macrame+wall+hanging' }], notes: 'Full listing range ₹100 to ₹2,700; most ₹165 to ₹650.' },
  },
  {
    slug: 'ceramic-planter-set-2', name: 'Ceramic Planter Set of 2', sku: 'KL-DL-003', categoryId: 'c4',
    short: 'Two matte ceramic pots with drainage holes and saucers.',
    description: 'Two matte-glazed ceramic planters from Khurja, in 5 in and 6 in sizes. Each has a drainage hole and a matching saucer.',
    price: 990, taxRate: 5, stock: 31, daysAgo: 40, photos: [2253844, 7193660],
    specs: [{ label: 'Sizes', value: '5 in and 6 in diameter' }, { label: 'Drainage', value: 'Hole with saucer' }],
    features: ['Drainage holes', 'Matching saucers'],
    benefits: ['Healthy roots for indoor plants', 'Neutral finish suits any room'],
    materials: 'Ceramic.',
    usage: 'Empty the saucer after watering.',
    care: 'Wipe with a damp cloth.',
    isNew: true,
    sourcing: { supplierPriceMin: 55, supplierPriceMax: 450, priceUnit: 'per piece', moq: '100 pcs on some listings', regions: 'Khurja (Uttar Pradesh), Delhi', sources: [{ label: 'IndiaMART: ceramic planter listings', url: 'https://dir.indiamart.com/impcat/ceramic-planter.html' }], notes: '5 in round planters listed at ₹160 to ₹170.' },
  },

  // ── Festive & Fragrance ───────────────────────────────────────────
  {
    slug: 'soy-wax-jar-candle', name: 'Soy Wax Jar Candle', sku: 'KL-FF-001', categoryId: 'c5',
    short: '200 g hand-poured soy candle in a glass jar with a wooden lid.',
    description: 'A hand-poured soy wax candle in a clear glass jar with a wooden lid. Choose from three scents.',
    price: 790, taxRate: 5, stock: 58, daysAgo: 130, photos: [10772216, 7004668],
    specs: [{ label: 'Wax', value: '200 g soy wax' }, { label: 'Burn time', value: 'Up to 40 hours' }, { label: 'Wick', value: 'Cotton' }],
    features: ['Paraffin-free soy wax', 'Wooden lid'],
    benefits: ['Clean, even burn', 'Jar reusable once empty'],
    materials: 'Soy wax, cotton wick, fragrance oil, glass, wood.',
    usage: 'Burn 2 to 3 hours the first time so the wax melts to the edge. Trim the wick to 5 mm. Never leave a burning candle unattended.',
    care: 'Wipe the jar once cool.',
    variant: { name: 'Scent', options: [{ id: 'sandalwood', label: 'Sandalwood', priceDelta: 0, stock: 22 }, { id: 'jasmine', label: 'Jasmine', priceDelta: 0, stock: 20 }, { id: 'lemongrass', label: 'Lemongrass', priceDelta: 0, stock: 16 }] },
    sourcing: { supplierPriceMin: 80, supplierPriceMax: 370, priceUnit: 'per piece', moq: '20 to 100 pcs', regions: 'Delhi, Jaipur, Noida, Bengaluru', sources: [{ label: 'IndiaMART: jar candle listings', url: 'https://dir.indiamart.com/impcat/jar-candle.html' }], notes: '200 g soy jar candles commonly ₹80 to ₹280; wooden-lid 200 ml at ₹370 (MOQ 20).' },
  },
  {
    slug: 'terracotta-diya-set-12', name: 'Terracotta Diya Set of 12', sku: 'KL-FF-002', categoryId: 'c5',
    short: 'Twelve hand-thrown clay diyas for Diwali and everyday puja.',
    description: 'Twelve traditional clay diyas, hand-thrown and sun-dried before firing. Use with ghee or oil and a cotton wick.',
    price: 399, taxRate: 5, stock: 120, daysAgo: 60, photos: [6103203, 31372002],
    specs: [{ label: 'Set', value: '12 diyas' }, { label: 'Size', value: 'About 7 cm diameter' }, { label: 'Material', value: 'Terracotta' }],
    features: ['Hand-thrown', 'Reusable'],
    benefits: ['Traditional festive light', 'Natural clay, no paint'],
    materials: 'Terracotta.',
    usage: 'Soak in water for an hour before first use so the clay absorbs less oil. Place on a heat-safe surface.',
    care: 'Wash with warm water and dry fully before storing.',
    featured: true,
    demandTag: 'popular',
    demandNote: 'Seasonal pick: diyas are a staple Diwali and puja purchase, offered by a large number of suppliers on IndiaMART.',
    sourcing: { supplierPriceMin: 35, supplierPriceMax: 145, priceUnit: 'per set of 4 to 12', moq: '100 sets on one listing', regions: 'Not recorded', sources: [{ label: 'IndiaMART: terracotta diya listings', url: 'https://dir.indiamart.com/search.mp?ss=terracotta+diya+set' }], notes: 'Demand is seasonal; review the tag after the festive season.' },
  },
  {
    slug: 'brass-puja-thali-set', name: 'Brass Puja Thali Set', sku: 'KL-FF-003', categoryId: 'c5',
    short: 'Seven-piece brass thali with diya, kalash, bell and bowls.',
    description: 'A complete puja set in polished brass: 10 in thali, diya, small kalash, bell, incense holder and two katoris.',
    price: 1790, taxRate: 5, stock: 17, daysAgo: 45, photos: [12432079, 7685644, 6213685],
    specs: [{ label: 'Thali', value: '10 in diameter' }, { label: 'Pieces', value: '7' }, { label: 'Material', value: 'Brass' }],
    features: ['Seven pieces', 'Lacquered to slow tarnishing'],
    benefits: ['Everything for daily puja in one set', 'Makes a considered festive gift'],
    materials: 'Brass.',
    usage: 'Place the diya on the thali, not directly on wood.',
    care: 'Clean with tamarind or lemon and salt, rinse and dry at once.',
    sourcing: { supplierPriceMin: 200, supplierPriceMax: 1500, priceUnit: 'per set', moq: 'Varies', regions: 'Not recorded (Moradabad is the main brassware cluster)', sources: [{ label: 'IndiaMART: brass puja thali listings', url: 'https://dir.indiamart.com/search.mp?ss=brass+puja+thali+set' }], notes: 'Price depends heavily on weight and number of pieces.' },
  },
];

export function seedProducts(now = new Date()): Product[] {
  return raw.map((r, i) => ({
    id: `p${i + 1}`,
    slug: r.slug,
    name: r.name,
    sku: r.sku,
    categoryId: r.categoryId,
    brand: 'Kosha Living',
    shortDescription: r.short,
    description: r.description,
    price: r.price,
    // No invented discounts: MRP equals the selling price until a real offer is set in the admin.
    mrp: r.price,
    taxRate: r.taxRate,
    stock: r.variant ? r.variant.options.reduce((n, o) => n + o.stock, 0) : r.stock,
    lowStockThreshold: 10,
    images: imgs(r.photos, r.name),
    specs: r.specs,
    features: r.features,
    benefits: r.benefits,
    materials: r.materials,
    usage: r.usage,
    care: r.care,
    variant: r.variant ?? null,
    marketplaceLinks: mk(r.name),
    featured: !!r.featured,
    bestSeller: false,
    isNew: !!r.isNew,
    active: true,
    demandTag: r.demandTag ?? null,
    demandNote: r.demandNote ?? '',
    photoSource: 'stock',
    sourcing: { ...r.sourcing, researchedAt: RESEARCHED_AT },
    rating: 0,
    reviewCount: 0,
    sold: 0,
    createdAt: new Date(now.getTime() - r.daysAgo * 864e5).toISOString(),
  }));
}

export const seedCoupons: Coupon[] = [
  { id: 'cp1', code: 'WELCOME10', description: '10% off your first order, up to ₹500', type: 'percent', value: 10, minPurchase: 999, maxDiscount: 500, expiresAt: null, usageLimit: null, used: 0, active: true },
  { id: 'cp2', code: 'FESTIVE300', description: '₹300 off orders above ₹2,999', type: 'fixed', value: 300, minPurchase: 2999, maxDiscount: null, expiresAt: '2027-01-31T23:59:59.000Z', usageLimit: 500, used: 0, active: true },
  { id: 'cp3', code: 'MONSOON15', description: 'Monsoon sale, 15% off', type: 'percent', value: 15, minPurchase: 1500, maxDiscount: 750, expiresAt: '2026-09-30T23:59:59.000Z', usageLimit: null, used: 0, active: true },
];

export const seedBanners: Banner[] = [
  {
    id: 'b1', eyebrow: 'The home edit', title: 'Made in India, made to be lived with',
    subtitle: 'Jaipur hand-block bedding, Khurja stoneware, jute storage and festive brass, chosen from the categories Indian homes are buying now.',
    ctaLabel: 'Shop the collection', ctaHref: '/shop', secondaryLabel: 'Our story', secondaryHref: '/about', imageUrl: pexels(PHOTOS.hero, 2000), active: true, sort: 1,
  },
];

export const seedCustomers = [
  { name: 'Ananya Rao', email: 'ananya@example.com', phone: '9820012345', city: 'Mumbai', state: 'Maharashtra', pincode: '400050' },
  { name: 'Rohan Mehta', email: 'rohan@example.com', phone: '9811022334', city: 'New Delhi', state: 'Delhi', pincode: '110017' },
  { name: 'Ishita Banerjee', email: 'ishita@example.com', phone: '9830098765', city: 'Kolkata', state: 'West Bengal', pincode: '700019' },
  { name: 'Karthik Iyer', email: 'karthik@example.com', phone: '9840011223', city: 'Chennai', state: 'Tamil Nadu', pincode: '600018' },
  { name: 'Meera Nair', email: 'meera@example.com', phone: '9847055667', city: 'Kochi', state: 'Kerala', pincode: '682016' },
  { name: 'Aditya Kulkarni', email: 'aditya@example.com', phone: '9890033445', city: 'Pune', state: 'Maharashtra', pincode: '411038' },
  { name: 'Sana Sheikh', email: 'sana@example.com', phone: '9900112233', city: 'Bengaluru', state: 'Karnataka', pincode: '560034' },
  { name: 'Vikram Singh', email: 'vikram@example.com', phone: '9828044556', city: 'Jaipur', state: 'Rajasthan', pincode: '302001' },
  { name: 'Priya Desai', email: 'priya@example.com', phone: '9825066778', city: 'Ahmedabad', state: 'Gujarat', pincode: '380015' },
  { name: 'Arjun Reddy', email: 'arjun@example.com', phone: '9849077889', city: 'Hyderabad', state: 'Telangana', pincode: '500034' },
];

export const DEMO_CUSTOMER_PASSWORD = 'Kosha@123';
export const DEMO_ADMIN = { name: 'Meher Joshi', email: 'admin@koshaliving.in', password: 'Admin@123' };
