# Catalogue research: how the Kosha Living range was chosen

Researched 23 November 2026. This file explains where every product, price and label in the seed catalogue comes from. It is meant for the store team. Nothing here is shown to shoppers except the short demand notes.

## What kind of data is what

| Type | What it covers | How much to trust it |
|---|---|---|
| **Verified market information** | Category-level findings from published sources: Shiprocket's 2026 home decor trend data, IMARC, Mordor Intelligence, Ken Research. | Real, cited, but about categories, not about our individual products. |
| **Supplier information** | Asking prices, MOQs and regions seen on public IndiaMART listings and directory pages on the research date. | Indicative only. Listing prices usually exclude GST and freight, change often, and suppliers are not vetted by us. Get written quotes and samples before buying. |
| **Estimated demand** | The `Popular Choice` and `Trending Category` labels. | Inferred from the category evidence above plus how many suppliers list the product. No product-level sales data was available, so no product is called a bestseller. |
| **Estimated pricing** | Our selling prices and the margin estimate in the admin. | Our own choice, set above the supplier asking range to cover GST, freight, packaging, payment fees, returns and margin. The product form in the admin shows the implied gross margin for each product. Review against real landed cost. |
| **Actual product data** | None yet. Specs, sizes and materials are typical values taken from comparable listings. | Replace with the chosen supplier's spec sheet before launch. Origin statements in product copy (Jaipur, Khurja, Panipat and so on) reflect where researched suppliers are; update them to match your actual supplier. |
| **Demo data** | SKUs, stock levels, sample customers, sample orders and revenue in the demo admin, coupon codes. | Invented for the demo. The admin dashboard says so. |

### What the store never shows

- No invented ratings or reviews. The seed has none; stars appear only after real customers review a product.
- No invented discounts. MRP equals the selling price for every product until a real offer is set in the admin.
- No invented sales figures or bestseller badges. `sold` starts at 0 and counts real orders; the Bestseller toggle in the admin is marked "only with real sales data".
- No invented supplier credentials. The earlier copy about "38 artisan studios across eleven states" and a "4.7 average rating" has been removed from the homepage and About page.

## Images

IndiaMART product photos belong to the individual sellers and cannot be reused without their permission, so none are used. Every product photo is a free-to-use photo from [Pexels](https://www.pexels.com/license/) served from the Pexels CDN, chosen to match the product type. Because they are not photos of the exact item, products are marked `photoSource: 'stock'` and the product page says "Representative photograph". When you have your own photography, or written permission to use a supplier's photos, upload them in the admin and set the photo source to "Our own photography" or "Supplier-authorised photos"; the note disappears.

## Market evidence used

- **Storage and organisation lead home decor orders.** Shiprocket's May 2026 trend report says storage and organisation products lead and names wardrobe organisers among the top-performing products. [Shiprocket](https://www.shiprocket.in/blog/home-decor-trends-india/)
- **Bed linen: sheets are the biggest segment; duvet and quilt covers grow fastest.** IMARC puts sheets at about 41% of India's bed linen market, growing about 7.3% a year; Mordor Intelligence projects duvet and quilt covers at a 7.85% CAGR to 2030, the fastest bed and bath sub-category. [IMARC](https://imarcgroup.com/india-bed-linen-market), [Mordor Intelligence](https://www.mordorintelligence.com/industry-reports/india-bed-and-bath-market)
- **Eco materials such as jute, bamboo and reclaimed wood are growing in home decor.** [IMARC](https://www.imarcgroup.com/india-home-decor-market), [Ken Research](https://www.kenresearch.com/industry-reports/india-home-decor-market)
- **Festive demand.** Diyas are a staple Diwali and puja purchase with a very large supplier base on IndiaMART. This label is seasonal; review it after the festive season.

Products with no product-specific evidence (for example the rattan lamp, mango wood tray, macrame, candles and puja thali) carry **no** demand label, even where the broader category looked promising.

## How labels work in the code

- `Product.demandTag` is `'popular' | 'trending' | null` and `Product.demandNote` is the one-line evidence shown to shoppers. The admin will not save a label without a note of at least 20 characters (`server/src/lib/schemas.ts`, `web/src/admin/Products.tsx`).
- `Product.sourcing` holds the supplier research. It is returned only by admin endpoints (`mapAdminProduct` on the server; the in-browser demo strips it with `pub()` in `LocalApi.ts`).
- The homepage "Popular choices" row shows products with a Popular Choice label or a real Bestseller badge; "Trending now" shows Trending Category products. The shop's "Recommended" sort ranks by real units sold first, then by Bestseller, demand label and Featured.

## Catalogue

### Bedding & Bath

| Product | Our price (incl. GST) | Supplier asking price | MOQ | Supplier region | Demand label |
|---|---|---|---|---|---|
| Jaipuri Hand-Block Bedsheet Set | ₹1,490 | ₹450 to ₹1,250 per set | 10 to 100 sets | Jaipur, Sanganer, Bagru (Rajasthan) | Trending Category |
| Jaipuri Cotton AC Dohar | ₹1,190 to ₹1,890 | ₹379 to ₹2,150 per piece | Not recorded | Jaipur (Rajasthan) | Trending Category |
| Hand-Block Cotton Duvet Cover | ₹2,190 | ₹800 to ₹1,500 per piece | Not always stated | Jaipur (Rajasthan) | Trending Category |
| Hand-Block Cushion Covers, Set of 5 | ₹990 | ₹250 to ₹800 per set of 5 | Not recorded | Jaipur (Rajasthan) | None |
| Cotton Bath Towel Set | ₹1,190 | ₹110 to ₹450 per piece | Not recorded | Panipat (Haryana) | None |

### Storage & Organisation

| Product | Our price (incl. GST) | Supplier asking price | MOQ | Supplier region | Demand label |
|---|---|---|---|---|---|
| Jute Storage Basket Set of 3 | ₹1,290 | ₹150 to ₹600 per piece | 50 to 100 pcs on listings seen | Panipat, Moradabad, Jaipur, Kolkata | Popular Choice |
| Cotton Rope Storage Basket | ₹690 to ₹890 | ₹170 to ₹500 per piece | Not always stated | Greater Noida, Ghaziabad, Delhi, Jaipur | Popular Choice |
| Foldable Wardrobe Organiser Set of 3 | ₹749 | ₹85 to ₹200 per piece | Not recorded | Not recorded | Popular Choice |
| Jute Laundry Basket with Lid | ₹1,190 | ₹288 to ₹600 per piece | 100 pcs (one listing) | Not recorded | None |

### Kitchen & Dining

| Product | Our price (incl. GST) | Supplier asking price | MOQ | Supplier region | Demand label |
|---|---|---|---|---|---|
| Khurja Stoneware Mug Set of 2 | ₹749 | ₹55 to ₹250 per mug | 100 pcs on some listings | Khurja (Uttar Pradesh) | None |
| Mango Wood Serving Tray | ₹1,290 | ₹110 to ₹850 per piece | 50 pcs on some listings | Saharanpur, Sambhal, Moradabad (Uttar Pradesh) | None |
| Braided Jute Placemats Set of 6 | ₹1,190 | ₹70 to ₹200 per placemat | Varies | Panipat, Kolkata, Agra | Trending Category |
| Block-Print Placemats & Napkins Set | ₹1,690 | ₹850 per set of 6 + 6 | Not stated | Jaipur (Rajasthan) | None |

### Decor & Lighting

| Product | Our price (incl. GST) | Supplier asking price | MOQ | Supplier region | Demand label |
|---|---|---|---|---|---|
| Rattan Pendant Lamp | ₹3,990 | ₹1,150 to ₹2,200 per piece | 50 pcs (one listing) | Not recorded | None |
| Macrame Wall Hanging | ₹1,190 | ₹165 to ₹650 per piece | Varies | Not recorded | None |
| Ceramic Planter Set of 2 | ₹990 | ₹55 to ₹450 per piece | 100 pcs on some listings | Khurja (Uttar Pradesh), Delhi | None |

### Festive & Fragrance

| Product | Our price (incl. GST) | Supplier asking price | MOQ | Supplier region | Demand label |
|---|---|---|---|---|---|
| Soy Wax Jar Candle | ₹790 | ₹80 to ₹370 per piece | 20 to 100 pcs | Delhi, Jaipur, Noida, Bengaluru | None |
| Terracotta Diya Set of 12 | ₹399 | ₹35 to ₹145 per set of 4 to 12 | 100 sets on one listing | Not recorded | Popular Choice |
| Brass Puja Thali Set | ₹1,790 | ₹200 to ₹1,500 per set | Varies | Not recorded (Moradabad is the main brassware cluster) | None |

## Evidence and sources per product

- **Jaipuri Hand-Block Bedsheet Set.** Label evidence: Bed sheets are the largest share of India's bed linen market (IMARC), and Jaipur hand-block sheets are offered by many suppliers on IndiaMART. Supplier notes: One Bagru supplier listed ₹490/set at MOQ 100 and ₹785/set at MOQ 10. Sources: [IMARC: India bed linen market](https://imarcgroup.com/india-bed-linen-market); [IndiaMART: Jaipuri cotton bedsheet listings](https://dir.indiamart.com/search.mp?ss=jaipuri+hand+block+cotton+double+bedsheet)
- **Jaipuri Cotton AC Dohar.** Label evidence: India's bed and bath linen market is forecast to grow about 7 to 8% a year (IMARC, Mordor Intelligence), and dohars are listed by many Jaipur suppliers on IndiaMART. Supplier notes: Single ₹379 to ₹1,199; double ₹650 to ₹2,150 across listings. Sources: [Mordor Intelligence: India bed and bath market](https://www.mordorintelligence.com/industry-reports/india-bed-and-bath-market); [IndiaMART: cotton dohar listings](https://dir.indiamart.com/search.mp?ss=jaipuri+cotton+ac+dohar)
- **Hand-Block Cotton Duvet Cover.** Label evidence: Duvet and quilt covers are projected to be the fastest-growing bed and bath sub-category in India to 2030 (Mordor Intelligence). Supplier notes: Hand-block double covers ₹1,050 to ₹1,500; plain hotel covers from ₹589. Sources: [Mordor Intelligence: India bed and bath market](https://www.mordorintelligence.com/industry-reports/india-bed-and-bath-market); [IndiaMART: cotton duvet cover listings](https://dir.indiamart.com/impcat/cotton-duvet-cover.html)
- **Hand-Block Cushion Covers, Set of 5.** No demand label. Supplier notes: No product-level demand data found; listed as a core textile accessory. Sources: [IndiaMART: block print cushion cover listings](https://dir.indiamart.com/search.mp?ss=hand+block+print+cotton+cushion+cover+set+of+5)
- **Cotton Bath Towel Set.** No demand label. Supplier notes: Sets listed from ₹350 to ₹1,750. Sources: [IndiaMART: cotton bath towel listings](https://dir.indiamart.com/search.mp?ss=cotton+bath+towel+panipat)
- **Jute Storage Basket Set of 3.** Label evidence: Storage and organisation lead home decor orders in Shiprocket's 2026 trend data, and jute is a growing eco-material choice (IMARC). Supplier notes: A Jaipur set of 5 (bowl and baskets) listed at ₹420, MOQ 50. Sources: [Shiprocket: Home decor trends in India (May 2026)](https://www.shiprocket.in/blog/home-decor-trends-india/); [IMARC: India home decor market](https://www.imarcgroup.com/india-home-decor-market); [IndiaMART: jute storage basket listings](https://dir.indiamart.com/search.mp?ss=jute+storage+basket)
- **Cotton Rope Storage Basket.** Label evidence: Storage and organisation products lead home decor orders in Shiprocket's 2026 trend data. Supplier notes: 10 in basket ₹180; lidded ₹190; larger or custom up to ₹500. Sources: [Shiprocket: Home decor trends in India (May 2026)](https://www.shiprocket.in/blog/home-decor-trends-india/); [IndiaMART: rope woven basket listings](https://dir.indiamart.com/impcat/rope-weaved-basket.html)
- **Foldable Wardrobe Organiser Set of 3.** Label evidence: Wardrobe organisers are named among top-performing home decor products in Shiprocket's 2026 trend data. Supplier notes: A non-woven set of 2 listed at ₹185. Sources: [Shiprocket: Home decor trends in India (May 2026)](https://www.shiprocket.in/blog/home-decor-trends-india/); [IndiaMART: wardrobe organiser listings](https://dir.indiamart.com/search.mp?ss=foldable+wardrobe+organizer)
- **Jute Laundry Basket with Lid.** No demand label. Supplier notes: Laundry jute basket listed at ₹288, MOQ 100. Sources: [IndiaMART: jute storage basket listings](https://dir.indiamart.com/search.mp?ss=jute+storage+basket)
- **Khurja Stoneware Mug Set of 2.** No demand label. Supplier notes: Matte stoneware mugs ₹60 to ₹100; designer pieces up to ₹250. Sources: [IndiaMART: Khurja ceramic coffee mug listings](https://dir.indiamart.com/khurja/ceramic-coffee-mug.html)
- **Mango Wood Serving Tray.** No demand label. Supplier notes: Plain trays ₹250 to ₹375; custom or sets up to ₹850. No product-specific demand data, so no demand tag. Sources: [IndiaMART: mango wood serving tray listing](https://www.indiamart.com/proddetail/rectangular-mango-wood-tray-19170205691.html)
- **Braided Jute Placemats Set of 6.** Label evidence: Jute is named among the eco-materials gaining share in Indian home decor (IMARC, Ken Research). Supplier notes: Sets of 6 listed ₹349 to ₹650. Sources: [IMARC: India home decor market](https://www.imarcgroup.com/india-home-decor-market); [Ken Research: India home decor market](https://www.kenresearch.com/industry-reports/india-home-decor-market); [IndiaMART: jute placemat listings](https://dir.indiamart.com/impcat/jute-placemat.html)
- **Block-Print Placemats & Napkins Set.** No demand label. Supplier notes: Single listing found; treat price as indicative. Sources: [IndiaMART: hand block placemats and napkins](https://www.indiamart.com/proddetail/indian-hand-block-printed-set-of-6-place-mats-and-napkins-22406716855.html)
- **Rattan Pendant Lamp.** No demand label. Supplier notes: Bell rattan lamp listed at ₹2,200, MOQ 50. No demand data found, so no demand tag. Confirm the GST rate for lamps by HSN code. Sources: [IndiaMART: rattan lamp listings](https://dir.indiamart.com/search.mp?ss=rattan+lamp)
- **Macrame Wall Hanging.** No demand label. Supplier notes: Full listing range ₹100 to ₹2,700; most ₹165 to ₹650. Sources: [IndiaMART: macrame wall hanging listings](https://dir.indiamart.com/search.mp?ss=macrame+wall+hanging)
- **Ceramic Planter Set of 2.** No demand label. Supplier notes: 5 in round planters listed at ₹160 to ₹170. Sources: [IndiaMART: ceramic planter listings](https://dir.indiamart.com/impcat/ceramic-planter.html)
- **Soy Wax Jar Candle.** No demand label. Supplier notes: 200 g soy jar candles commonly ₹80 to ₹280; wooden-lid 200 ml at ₹370 (MOQ 20). Sources: [IndiaMART: jar candle listings](https://dir.indiamart.com/impcat/jar-candle.html)
- **Terracotta Diya Set of 12.** Label evidence: Seasonal pick: diyas are a staple Diwali and puja purchase, offered by a large number of suppliers on IndiaMART. Supplier notes: Demand is seasonal; review the tag after the festive season. Sources: [IndiaMART: terracotta diya listings](https://dir.indiamart.com/search.mp?ss=terracotta+diya+set)
- **Brass Puja Thali Set.** No demand label. Supplier notes: Price depends heavily on weight and number of pieces. Sources: [IndiaMART: brass puja thali listings](https://dir.indiamart.com/search.mp?ss=brass+puja+thali+set)

## Before launch

1. Shortlist two or three suppliers per product, request written quotes (with GST and freight) and samples.
2. Replace specs, materials and origin copy with the chosen supplier's details.
3. Shoot your own photos or get written permission for supplier photos, then switch the photo source.
4. Confirm GST rates by HSN code with your accountant (lamps were set to 18%, most textiles and handicrafts to 5%).
5. Revisit the demand labels every quarter, and switch on Bestseller badges only from your own order data.
