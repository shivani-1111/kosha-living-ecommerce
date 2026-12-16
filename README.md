# Kosha Living: e-commerce store + admin

A full-stack D2C store for a home and lifestyle brand. Customers browse, search, filter, buy (cart or Buy Now), pay with UPI/cards/net banking/wallets via Razorpay or choose Cash on Delivery, track orders, review products and keep a wishlist. Staff run everything from a separate admin dashboard.

| Layer | Choice |
|---|---|
| Frontend | React 19, TypeScript, Tailwind CSS v4, Vite |
| Backend | Node.js, Express, Zod validation |
| Database | PostgreSQL via Prisma |
| Auth | Email + password (bcrypt), JWT in an httpOnly cookie, role-based access |
| Payments | Razorpay (server-verified signatures and webhooks); development-only test gateway |
| Storage | Any S3-compatible bucket (AWS S3, Cloudflare R2, Supabase Storage), local disk fallback |
| Email | Any SMTP provider; prints to the console when unset |

---

## Quick start

Requirements: Node 20+, Docker (for Postgres) or any Postgres 14+.

```bash
npm install
cp server/.env.example server/.env        # then set JWT_SECRET
npm run db:up                              # starts Postgres in Docker
npm run db:migrate                         # creates tables (name the first migration "init")
npm run db:seed                            # sample catalogue, customers, orders, reviews
npm run dev                                # API on :4000, web on http://localhost:5173
```

Sign in with:

- **Admin:** `admin@koshaliving.in` / `Admin@123`, then open `/admin`
- **Customer:** `ananya@example.com` / `Kosha@123` (all ten seed customers share this password)

Change both before deploying anywhere public.

### Demo mode (no backend)

The same frontend can run entirely in the browser on seed data, which is useful for design reviews:

```bash
npm run dev:demo -w web                    # Vite dev server, in-browser data
npm run demo:build                         # one self-contained HTML file in web/dist-standalone/
```

Demo data is stored in the visitor's browser only. A "Reset" control restores the seed.

---

## Project structure

```
shared/            Types, pricing maths and seed catalogue used by BOTH web and server
  types.ts         Domain model and API contract types
  pricing.ts       computeQuote(): subtotal, coupon, shipping, GST. Server is authoritative.
  seed.ts          16 products, 4 categories, coupons, banner, sample customers
web/
  src/api/         api.ts (the Api interface), http.ts (Express client), local/ (in-browser demo)
  src/store/       auth, cart (guest + account sync), wishlist, toasts
  src/lib/         router (history or hash), formatting, hooks
  src/components/  UI primitives, layout, product card + photos, cart parts, order timeline
  src/pages/       Storefront: home, shop, product, cart, checkout, auth, account, content pages
  src/admin/       Admin: dashboard, analytics, orders, products, categories, customers,
                   reviews, coupons, homepage, marketplace links, messages
  src/payments/    Razorpay Checkout loader and the test-mode gateway dialog
server/
  prisma/          schema.prisma, seed.ts
  src/routes/      auth, account (profile, addresses, cart, wishlist), catalog, orders, admin
  src/services/    orders (stock + coupon transactions), payments, storage, mailer, stats, reviews
  src/lib/         auth middleware, Zod schemas, Prisma→API mappers, error handling
```

The frontend only talks to data through the `Api` interface in `web/src/api/api.ts`. Swapping the backend means writing one new implementation of that interface.

---

## Payments

**Razorpay (production).** Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET`.

1. `POST /api/orders` validates the bag, recomputes prices server-side and creates the order as **Pending Payment**, plus a Razorpay order for the exact total.
2. The browser opens Razorpay Checkout. On success it posts the payment ID, order ID and signature to `POST /api/orders/:id/confirm-payment`.
3. The server verifies the HMAC signature, fetches the payment from Razorpay to confirm the amount and state, then **in one transaction** decrements stock (`stock >= qty` guarded), consumes the coupon (usage-limit guarded) and marks the order placed.
4. The `payment.captured` webhook (`POST /api/webhooks/razorpay`) runs the same idempotent step, so an order is confirmed even if the shopper closes the tab after paying.
5. If an item sold out while the shopper was paying, the payment is refunded automatically and the order cancelled.

Configure the webhook in the Razorpay dashboard for `payment.captured`, `order.paid` and `payment.failed`.

**Test mode (development only).** With no Razorpay keys and `PAYMENT_TEST_MODE=true`, the checkout shows a clearly labelled simulated gateway where you choose success or failure. Orders are flagged `paymentTestMode`, the UI states that no money moved, and the server refuses to start with test mode on when `NODE_ENV=production`. With neither configured, only Cash on Delivery is offered.

Refunds from the admin call the Razorpay refund API for real payments and are recorded without moving money for test-mode orders.

---

## Security

- Passwords hashed with bcrypt (cost 12). Login compares against a dummy hash for unknown emails, so response timing does not reveal which accounts exist; forgot-password always returns the same response.
- Sessions are JWTs in an **httpOnly, SameSite=Lax, Secure (in production)** cookie; nothing is readable from JavaScript. A per-user `tokenVersion` lets password changes, resets and deactivation revoke every session.
- CSRF: state-changing requests must carry `X-Requested-With: fetch` and an allowed `Origin`.
- Role-based access: `/api/admin/*` is behind `requireAdmin`; the web app also guards `/admin` routes and shows a no-access page to customers. The server is the real boundary.
- Every request body is validated with Zod; prices, discounts, shipping and stock are always recomputed on the server.
- Rate limits on sign-in, sign-up, password reset, checkout, uploads and public forms.
- Uploads: 8 MB limit, type allow-list, decoded and re-encoded to WebP with sharp (which also strips EXIF/location data).
- Helmet security headers, CORS allow-list, no secrets in frontend code; all keys live in `server/.env`.

---

## Deploying

**One service (simplest).** `docker build -t kosha . && docker run -p 4000:4000 --env-file server/.env kosha`. The image runs migrations, then serves the API and the built web app from one origin, so cookies just work. Works on Render, Railway, Fly.io, ECS or any VM.

**Split hosting.** Deploy `web/dist` to Vercel/Netlify/S3+CloudFront with `VITE_API_URL=https://api.yourdomain/api`, and the server anywhere Node runs. Put both on the same parent domain (e.g. `shop.` and `api.`), set `COOKIE_DOMAIN=.yourdomain` and add the web origin to `CORS_ORIGINS`. For static hosts that cannot rewrite unknown paths to `index.html`, set `VITE_ROUTER=hash`.

Database: any managed Postgres (Supabase, Neon, RDS). Run `npm run db:deploy -w server` on release.

Before going live: replace seed passwords, set a strong `JWT_SECRET`, configure SMTP, S3 and Razorpay live keys, and replace the placeholder marketplace URLs, GSTIN, address and phone numbers in the footer and policy pages.

---

## Catalogue, images and honest data

The seed catalogue (19 products in 5 categories) was chosen from IndiaMART supplier research and published Indian e-commerce and market data. **[docs/catalog-research.md](docs/catalog-research.md)** lists every product with its supplier price range, MOQ, regions, demand evidence and sources, and explains which data is verified, estimated or demo.

- **Demand labels.** `Popular Choice` and `Trending Category` are set per product with a short, sourced note shown to shoppers. The admin refuses a label without evidence. There are no invented ratings, reviews, discounts, sales counts or bestseller badges.
- **Sourcing research** (supplier price range, MOQ, regions, source links) is stored on each product and shown only in the admin, with an estimated margin in the pricing section. Public endpoints never return it.
- **Images.** IndiaMART seller photos are not reused. Products use free Pexels photos (pexels.com/license) marked as representative on the product page. Upload your own or supplier-authorised photos in **Admin → Products** and change the photo source.

---

## What has been verified

- The web app compiles with esbuild, and an automated browser run passed every main flow in demo mode: browse, sort, filter, search suggestions, product page, add to bag, Buy Now, sign-in redirect, guest-bag merge on sign-in, checkout with coupon and express delivery, test payment failure then retry and success, order confirmation, cancellation with restock, review submission, wishlist, sign-out, admin redirect, dashboard, inline stock edit, product creation and publishing, review approval, shipping details, and every admin screen. Mobile layouts were checked at 390 px.
- Server and seed sources compile and resolve imports with esbuild; the shared modules pass `tsc --strict`.
- The catalogue rebuild was re-verified the same way: every category page shows the right products, the Popular Choice filter returns the four labelled products, every product photo request resolves (with a stand-in image, because the sandbox cannot reach the Pexels CDN), sourcing data appears in the admin and never on product pages, and Add to bag and Buy Now work.
- **Not yet run:** the full `tsc` type-check for `web/` and `server/` (React and Express type packages were not available offline) and the server against a live Postgres. Run `npm run typecheck` and the quick start above after installing, and fix anything they flag before deploying.
