# PROJECT BRIEF — Haqibati Health (حقيبتي الصحية)

> **For Claude Code:** This file is the single source of truth for this project. Read it fully before writing any code. Work phase by phase (see §14). At the start of each phase, enter plan mode, propose the plan, and wait for approval. When a decision is not covered here, ask — do not guess. Library APIs change often: before using GSAP, Lenis, React Bits, Next.js, next-intl, Drizzle, Better Auth, or Paymob, check their current official docs instead of relying on memory.

---

## 1. Context

**Owner:** Ali Aldakheel (علي الدخيل). Saudi-based instructor and consultant in resuscitation and health training.
**Domain:** `haqibatihealth.com`
**Current site:** WordPress + Elementor + WooCommerce, on the same Hostinger VPS we will deploy to.

**What the business sells (all digital, no shipping):**
1. **Course-organizing kits ("حقائب")** for life-support courses, under two families: AHA and SHA. Each kit is a set of ready-to-use files (slides, forms, checklists, templates, records) that help a training center or instructor run a course.
2. **Exam-prep material:** a free BLS quiz and a paid PDF question set.
3. **Video trainings:** a HeartCode preparation video and an instructor-preparation video.
4. **1:1 consultation** (60 minutes) — the top revenue source today (≈80% of revenue).
5. **"جادة" (Jadah):** digital-project ownership audit packages (a separate product line).

**Why we are rebuilding (problems found on the current site):**
- Product pages have no description and no list of contents → none of the expensive kits has ever sold.
- No meta descriptions, no structured data, generic title ("Ali Aldakheel"), empty image alt texts.
- Broken/empty links (social, support, terms, privacy), duplicated menus, garbled price markup.
- Images and booking links served from a staging hostname instead of the main domain.
- Inconsistent brand name spelling.
- Admin is bloated: 18 plugins, 19 pending updates, a spam user, hard to manage.
- Fake-looking discounts (e.g., a free item "originally 200 SAR").

**Goal:** a from-scratch, bilingual (Arabic-first + English), fast, SEO-strong website with a memorable, cinematic motion identity, plus a custom admin dashboard that is far simpler than WordPress.

---

## 2. Tech Stack (decided — do not substitute without asking)

| Layer | Choice |
|---|---|
| Framework | **Next.js** (latest stable, App Router, Server Components, Server Actions) + **TypeScript** (strict) |
| Styling | **Tailwind CSS** (latest) with logical properties for RTL (`ms-`, `me-`, `ps-`, `pe-`, `start`, `end`) |
| Animation | **GSAP** (incl. ScrollTrigger, SplitText, DrawSVG, MorphSVG, Flip — all plugins are free now) via `@gsap/react` `useGSAP` |
| Smooth scroll | **Lenis**, synced with GSAP ticker + ScrollTrigger |
| Animated components | **React Bits** (copy-in components; adapt to our tokens and RTL) |
| Admin UI | **shadcn/ui** + **TanStack Table** + **Recharts** |
| Forms & validation | **React Hook Form** + **Zod** (shared schemas client/server) |
| i18n | **next-intl** — locales `ar` (default) and `en` |
| Database | **MySQL 8** |
| ORM | **Drizzle ORM** (`mysql2` driver) + drizzle-kit migrations |
| Auth | **Better Auth** (Drizzle adapter, MySQL) — email/password + magic link for customers; 2FA required for admins |
| File storage | **Cloudflare R2** via S3 SDK — private bucket, presigned URLs only |
| Payments | **Paymob (KSA)** — Mada, Visa, Mastercard, Apple Pay, STC Pay |
| Email | **Resend** + **React Email** templates (bilingual) |
| Rich text (admin) | **Tiptap** (stored as JSON, rendered server-side) |
| Testing | **Vitest** (unit) + **Playwright** (E2E) |
| Hosting | **Hostinger VPS** — Ubuntu, Node.js LTS, PM2, Nginx, Let's Encrypt |
| CI/CD | **GitHub Actions** → SSH deploy to VPS |
| Package manager | **pnpm** |

---

## 3. Creative Direction — "The site that comes back to life"

The business is about bringing people back to life. The site itself must *feel* like that. Three ideas combine into one identity:

### 3.1 Signature intro — "Flatline → Revival" (home page, first visit)
1. Page opens black. A single thin **flatline** crosses the screen (SVG path). Optional monitor tone (muted by default, toggle icon).
2. Center text (bilingual): **"عندك ٤ دقائق… ابدأ" / "You have 4 minutes… begin."** plus a scroll hint.
3. Each scroll step acts like a **chest compression**: the line spikes into a QRS complex (DrawSVG + MorphSVG), a subtle screen "thump" (scale 1 → 0.985 → 1), and a monitor counter ticks.
4. Color gradually floods in (desaturated → full color via CSS variables driven by ScrollTrigger progress).
5. After ~6–8 "compressions" the rhythm becomes regular, the line turns into a steady ECG, and the real hero is revealed.
6. A **"Skip"** button is always visible. Returning visitors (cookie) skip the intro automatically.
7. The ECG line then **persists as a connecting thread** down the page (pinned SVG that draws with scroll), pulsing once each time a new section enters.

### 3.2 Interactive hero moment — "Try it with your hands" (CPR rhythm test)
- A minimal, stylized chest illustration (abstract, not anatomical/gory). Prompt: "اضغط بإيقاع الإنعاش / Press to the CPR rhythm."
- User taps/clicks (mobile) or presses **Space** (desktop). We measure live compression rate.
- Target: **100–120 per minute**. A gauge shows: too slow / correct (green) / too fast, with haptic feedback on mobile (`navigator.vibrate`, if available).
- After 30 compressions → result card: "إيقاعك ١١٢/دقيقة — ممتاز" + **Share** (Web Share API + generated OG image) + CTA to the free quiz.
- Must be fully keyboard-accessible and screen-reader friendly (live region announcing rate).
- Add a short note that this is a rhythm exercise, not a substitute for certified training.

### 3.3 Product page signature — "Open the bag"
- A stylized bag (layered SVG/2.5D, not heavy 3D) pinned center.
- On scroll it opens; its **contents fly out** (GSAP Flip) and arrange into a labeled grid: each item card shows its name, type (slides/form/checklist/template), page or slide count, and a blurred preview thumbnail.
- On further scroll, items return into the bag; the bag closes; the **price + buy button** lands.
- Contents come from the database (§6 `product_contents`) — this is the cure for "nobody knows what's inside".

### 3.4 Monitor language across the site
- Stats render as **vital signs** on a patient-monitor-style panel (monospace numerals, labels like `HR`, `SpO₂` mapped to real stats: trainees, kits, instructors, members). Numbers count up (React Bits CountUp or GSAP).
- Product cards look like small monitor screens (subtle scanline, glowing border on hover).
- Section transitions use a heartbeat timing.

### 3.5 Dashboard identity — "Store Pulse"
- Admin overview shows revenue as an ECG-style line chart ("نبض المتجر"). Healthy = steady green; drop vs. last period = amber/red.
- Calm, professional, light/dark modes. Motion in admin is minimal and functional only.

### 3.6 Design tokens (starting proposal — owner may revise)
```
--bg:            #0A0A0B   (near black)
--surface:       #141416
--surface-2:     #1C1C1F
--text:          #F5F5F4
--text-muted:    #A1A1AA
--pulse-red:     #E5383B   (ECG / brand primary)
--pulse-deep:    #9D0208   (deep crimson)
--vital-green:   #2EE59D   (monitor readings / success)
--warn-amber:    #F5A524
--line:          rgba(255,255,255,0.08)
```
- Fonts: **IBM Plex Sans Arabic** (Arabic UI/body), **Inter** or **Geist** (English), **IBM Plex Mono** or **JetBrains Mono** (monitor numerals). Load with `next/font`, `display: swap`, subset.
- Generous spacing, large confident type, dark-first. A light theme is **not** required for the public site in v1.
- Respect brand: the logo will be provided by the owner (placeholder until then).

### 3.7 Motion principles (non-negotiable)
- **Base rhythm:** 75 bpm → 0.8s cycle. Pulse animations derive from this constant (`HEARTBEAT_MS = 800`).
- **`prefers-reduced-motion`:** no intro sequence, no smooth scroll, no parallax; static ECG; instant reveals. Everything must still work.
- **RTL:** all directional motion mirrors in Arabic (use a `dir`-aware helper: `x: dir === 'rtl' ? -n : n`). The ECG travels right→left in Arabic.
- **Performance:** animate only `transform`, `opacity`, `clip-path`, SVG stroke. No layout-thrashing properties. Lazy-load heavy sections (`next/dynamic`, `ssr: false` for purely decorative canvases). Kill ScrollTriggers on route change. No video backgrounds.
- **Mobile:** simplified intro (fewer steps), touch-friendly CPR test, no hover-dependent information.

---

## 4. Internationalization

- Routes: `/ar/...` (default) and `/en/...`. Root `/` redirects by `Accept-Language`, fallback `ar`.
- `<html lang dir>` set per locale. Arabic = `rtl`, English = `ltr`.
- All UI strings in `messages/ar.json` and `messages/en.json`. No hard-coded user-facing strings.
- All DB content that users see is **bilingual** (`*_ar`, `*_en` columns or a JSON `{ar, en}` field — pick one pattern and use it everywhere; propose in Phase 1).
- Arabic is the source language; if an English field is empty, show Arabic and flag it in admin as "missing translation".
- Prices: SAR, formatted with `Intl.NumberFormat` per locale (Arabic numerals in `ar`).
- Dates/times: timezone **Asia/Riyadh**.
- SEO: `hreflang` alternates for every page, `x-default` → Arabic.
- Language switcher keeps the user on the equivalent page.
- **Admin dashboard is Arabic-only (RTL)** in v1.

---

## 5. Public Site — Information Architecture

| Route (`/[locale]/...`) | Purpose |
|---|---|
| `/` | Home: intro (§3.1), hero, CPR test (§3.2), services, vitals stats, featured kits, how it works, consultation CTA, testimonials, FAQ, final CTA |
| `/shop` | All products. Filter by family (AHA / SHA / Questions / Videos / Jadah), level (provider / instructor), search, sort |
| `/shop/[slug]` | Product page: "Open the bag" (§3.3) for kits; description, who it's for, contents, format, delivery, FAQ, related products |
| `/consultation` | Consultation sales page + booking calendar (pick slot → pay → confirmed) |
| `/questions` | Free quiz + paid question sets |
| `/quiz/bls` | The free interactive BLS quiz (in-browser, score at the end, email capture optional) |
| `/heartcode` | HeartCode preparation video sales page |
| `/trainers` | Instructor-preparation video sales page |
| `/jadah` | Jadah packages |
| `/about` | About Ali — credentials, story, photo |
| `/contact` | Contact form + WhatsApp button + email |
| `/cart` | Cart |
| `/checkout` | One-page checkout |
| `/checkout/success`, `/checkout/failed` | Payment result |
| `/account` | Customer area: orders, downloads, videos, bookings, profile |
| `/auth/*` | Sign in / sign up / magic link / reset |
| `/legal/terms`, `/legal/privacy`, `/legal/refund` | Legal pages (content editable in admin) |

**Global UI:** sticky header (logo, nav, language switch, cart, account), floating WhatsApp button, footer with working links, real social URLs, phone formatted correctly (`+966 55 488 9296`), copyright with the **single canonical brand name** (owner to confirm exact spelling — use a constant).

---

## 6. Data Model (MySQL via Drizzle)

Propose the final schema in Phase 1. Minimum entities:

- **Auth (Better Auth):** `user`, `session`, `account`, `verification`, `two_factor`. Add `role` on user: `owner | admin | editor | customer`.
- **categories:** id, slug, name (ar/en), family (`aha | sha | questions | video | consultation | jadah`), sort.
- **products:** id, slug, type (`kit | file | video | consultation | service | free`), category_id, title (ar/en), short_desc (ar/en), description (ar/en, Tiptap JSON), audience (ar/en), regular_price, sale_price (nullable), currency (`SAR`), status (`draft | published | archived`), is_featured, seo_title (ar/en), seo_description (ar/en), og_image, sort, created_at, updated_at.
- **product_contents:** "what's inside the bag" — id, product_id, title (ar/en), kind (`slides | form | checklist | template | record | guide | video | other`), count (pages/slides), preview_image, sort.
- **product_files:** deliverables — id, product_id, r2_key, filename, size, mime, version, created_at.
- **product_videos:** id, product_id, provider (`youtube_unlisted | bunny | url`), video_ref, duration.
- **product_faqs:** id, product_id, q (ar/en), a (ar/en), sort.
- **carts / cart_items:** server-side cart keyed by cookie, merged on login.
- **orders:** id, number (human-readable, e.g. `HQ-10234`), user_id (nullable for guest), email, name, phone, locale, subtotal, discount, total, currency, status (`pending | paid | failed | refunded | cancelled`), coupon_id, paymob_order_id, paymob_transaction_id, paid_at, created_at.
- **order_items:** id, order_id, product_id, title_snapshot, price_snapshot, qty.
- **payments / payment_events:** raw webhook payloads, HMAC result, idempotency key.
- **download_grants:** id, order_item_id, user_id/email, product_file_id, downloads_used, max_downloads (default 10), expires_at (nullable).
- **consultation_slots:** id, starts_at, ends_at, status (`open | held | booked | blocked`), hold_expires_at.
- **bookings:** id, slot_id, order_id, user_id, topic, notes, meeting_link, status.
- **coupons:** id, code, type (`percent | fixed`), value, min_total, max_uses, used_count, starts_at, ends_at, product_scope (nullable).
- **testimonials:** id, name, role (ar/en), quote (ar/en), rating, photo, is_published, sort. **Only real testimonials** with the person's consent.
- **content_blocks:** editable homepage/section copy — key, value (ar/en JSON), updated_by.
- **site_settings:** key/value (contact info, social links, WhatsApp number, announcement bar, stats numbers).
- **leads:** email captures from free quiz / free products.
- **audit_log:** who changed what in admin, when.
- **redirects:** from_path, to_path, code (301) — seeded from old WordPress URLs.

Money stored as integers in **halalas** (SAR × 100). Never floats.

---

## 7. Commerce Flows

### 7.1 Cart & checkout
- Guest checkout allowed. If the email is new, create a customer account automatically and email a magic link to access downloads.
- One-page checkout: name, email, phone (Saudi format validation, but allow international), coupon, order summary, pay.
- **Free products** (price 0) skip payment: create a paid order with total 0, grant access, send email.

### 7.2 Paymob (KSA)
- Use Paymob's current KSA API (Intention / Unified Checkout). **Read current docs before implementing.**
- Server creates the payment intention with the order total and reference → redirect/embed checkout.
- **Webhook (processed callback)** is the source of truth: verify **HMAC**, make processing **idempotent**, then mark order `paid`, create download grants / video access / confirm booking, send emails.
- The redirect (response callback) only shows the result page; never grants access by itself.
- Sandbox/test mode via env flag. Log every payment event in `payment_events`.

### 7.3 Digital delivery
- Files live in a **private** R2 bucket. Never expose public URLs.
- Download = server route that checks the grant, increments `downloads_used`, then redirects to a **presigned URL valid for 5 minutes**.
- Order-confirmation email (bilingual, per order locale) lists items with links to `/account/downloads` (not raw file links).

### 7.4 Videos
- v1: support unlisted external video (current setup) shown only to buyers inside `/account`. Architecture must allow switching to a protected provider (e.g., Bunny Stream) later.

### 7.5 Consultation booking
- Owner defines weekly availability + blocked dates in admin; slots generated from it (60 min, Asia/Riyadh).
- Customer picks a slot → slot is **held 15 minutes** → pays → booking confirmed → emails to both + `.ics` attachment.
- Expired holds release automatically (cron or on-read cleanup).
- Owner adds the meeting link in admin; customer gets an update email.

### 7.6 Emails (React Email, bilingual)
Order confirmation, free product delivery, magic link, booking confirmed, booking updated, password reset, admin new-order notification.

---

## 8. Admin Dashboard (`/admin`, Arabic RTL)

Design goal: **every screen does one job, in fewer clicks than WordPress.** Sidebar navigation, command palette (⌘K / Ctrl+K), toast feedback, optimistic UI, autosave drafts.

| Screen | Features |
|---|---|
| **Overview — "نبض المتجر"** | Revenue today / 7d / 30d / all time, orders count, conversion of free → paid, top products, upcoming bookings, ECG-style revenue chart (§3.5), recent orders |
| **Products** | Table with search/filter; create/edit in one screen with tabs: Basics (ar/en side by side), Pricing, Bag Contents (drag-to-reorder list for "Open the bag"), Files (drag-and-drop upload to R2, versioning), Video, FAQ, SEO (with live Google-preview snippet), Preview button. Duplicate product. Draft/publish. Missing-translation badge |
| **Categories** | Simple CRUD with ordering |
| **Orders** | Table, filters (status/date/product), order detail, resend confirmation, regenerate/extend download grants, manual mark-as-paid (with reason, logged), refund status, CSV export |
| **Customers** | List, detail with purchase history & lifetime value, resend magic link |
| **Consultations** | Calendar view (week/month), weekly availability editor, block dates, booking detail, add meeting link, mark done/no-show |
| **Coupons** | CRUD, usage stats |
| **Content** | Edit homepage blocks, stats numbers, testimonials, global FAQs, legal pages — all ar/en side by side |
| **Leads** | Emails captured from free items, CSV export |
| **Redirects** | Manage 301s |
| **Settings** | Contact info, social links, WhatsApp, announcement bar, email sender, payment mode (test/live, read-only display of env), team members & roles |
| **Audit log** | Read-only history |

**Roles:** `owner` (everything), `admin` (everything except team & payment settings), `editor` (products/content only, no orders/customers data).
**Security:** admin routes protected in middleware **and** every server action re-checks role; 2FA mandatory for owner/admin; session timeout; rate-limited login.

---

## 9. SEO

- Per-page `generateMetadata` with bilingual title/description from DB (fallback templates).
- Title pattern: `{Page} | حقيبتي الصحية` / `{Page} | Haqibati Health` (confirm final brand name).
- `hreflang` + canonical on every page.
- `sitemap.xml` (both locales, products included, `lastmod`), `robots.txt` (block `/admin`, `/account`, `/checkout`, `/cart`).
- JSON-LD: `Organization`, `WebSite`, `Product` + `Offer` (price SAR, availability), `FAQPage`, `BreadcrumbList`, `Service` for consultation.
- Dynamic OG images per product/page (`next/og`), RTL-correct.
- Semantic headings: exactly one `h1` per page with real keywords.
- All images: `next/image`, AVIF/WebP, descriptive bilingual `alt`.
- **301 redirects from old WordPress URLs** (seed `redirects` table):
  - `/product/{slug}/` → `/ar/shop/{slug}`
  - `/shop/` and `/shop/page/{n}/` → `/ar/shop`
  - `/product-category/جادة/` (URL-encoded) → `/ar/jadah`
  - `/questions/` → `/ar/questions`
  - `/consultation/` → `/ar/consultation`
  - `/heartcode` → `/ar/heartcode`
  - `/trainers/` → `/ar/trainers`
  - `/contact-us/` → `/ar/contact`
  - `/cart-online-course-v1/` → `/ar/cart`

---

## 10. Content Rules (important)

- **No fake discounts.** Show a "regular price" only if the product was genuinely sold at that price. Free items show "مجاني / Free", not a crossed-out price.
- **No fake testimonials, no invented stats.** Stats and testimonials are editable in admin and start empty/placeholder until the owner provides real ones.
- **Accreditation clarity:** AHA and SHA are third-party organizations. Use their names descriptively (e.g., "kit for organizing a BLS course aligned with AHA guidelines"). Include a clear footer + product-page disclaimer that the site is independent and not affiliated with or endorsed by AHA/SHA, **unless the owner provides proof of an official relationship** (then reflect it accurately).
- **Exam-prep material** must be described as practice/preparation material written by the owner — never as official or "guaranteed" exam questions.
- **Certificates:** the site does not sell or issue certificates. Any mention of certification must state that certificates are issued only by an accredited training center after completing the official course; name the center if the owner provides it.
- The CPR rhythm test (§3.2) includes a one-line note that it is not a substitute for certified training.
- Never invent product contents. Use clearly marked `TODO(content)` placeholders; the owner fills them in admin.

---

## 11. Non-Functional Requirements

**Performance (mobile, 4G, mid-range Android):** LCP < 2.5s, CLS < 0.05, INP < 200ms, Lighthouse ≥ 90 on Performance/SEO/Accessibility/Best Practices for home, shop, and product pages. Initial JS for home ≤ ~200 KB gzipped excluding the deferred intro chunk.

**Accessibility:** WCAG 2.2 AA. Keyboard navigation everywhere, visible focus, color contrast ≥ 4.5:1, `aria-live` for dynamic results, skip-to-content link, reduced-motion support (§3.7).

**Security:**
- All secrets in env vars; validate env at boot with Zod (`env.ts`).
- Zod validation on every server action/route input.
- Rate limiting on auth, checkout, contact, quiz submit (in-memory or MySQL-backed for single VPS).
- Paymob HMAC verification + idempotency.
- Security headers via Nginx/Next: CSP, HSTS, X-Frame-Options, Referrer-Policy, Permissions-Policy.
- Uploads: admin-only, MIME/size checks, stored privately in R2.
- Honeypot + rate limit on public forms (no spam users like the old site).
- Daily MySQL backup → R2 (retention 30 days), tested restore script.

**Observability:** structured server logs (pino), error tracking hook (Sentry-compatible, optional via env), uptime check endpoint `/api/health`.

---

## 12. Project Structure

```
haqibati/
├── app/
│   ├── [locale]/
│   │   ├── (site)/           # public pages
│   │   ├── (account)/        # customer area
│   │   └── layout.tsx        # sets lang/dir, fonts, Lenis provider
│   ├── admin/                # dashboard (ar, rtl)
│   ├── api/
│   │   ├── paymob/webhook/
│   │   ├── download/[grantId]/
│   │   └── health/
│   └── sitemap.ts, robots.ts
├── components/
│   ├── motion/               # GSAP/Lenis primitives: ECGLine, Flatline, HeartbeatProvider, Reveal, SplitHeading
│   ├── reactbits/            # adapted React Bits components
│   ├── site/                 # header, footer, product cards, CPR test, OpenTheBag
│   ├── admin/                # tables, forms, charts
│   └── ui/                   # shadcn/ui
├── db/
│   ├── schema/               # Drizzle schema files
│   ├── migrations/
│   └── seed/                 # categories, products, redirects
├── lib/                      # auth, paymob, r2, email, i18n, money, rate-limit, env
├── emails/                   # React Email templates
├── messages/                 # ar.json, en.json
├── scripts/
│   ├── import-woocommerce.ts
│   └── backup-mysql.sh
├── tests/                    # vitest + playwright
├── .github/workflows/deploy.yml
├── CLAUDE.md                 # conventions (create in Phase 0)
└── PROJECT_BRIEF.md          # this file
```

---

## 13. Migration from WordPress

- Write `scripts/import-woocommerce.ts` that reads from the existing WordPress MySQL database (read-only credentials) **or** from WooCommerce CSV exports — propose which in Phase 6.
- Import: products (titles, prices, slugs, categories), customers (name, email, phone — no passwords; they'll use magic link), orders + items (historical, status preserved), and re-grant downloads for paid orders.
- Current catalog to seed (prices in SAR; "regular" values on the old site look inflated — **ask the owner** which regular prices are real before showing any discount):

| Slug | Product | Current price |
|---|---|---|
| bls-free-quiz | BLS free quiz | 0 |
| bls-sha-questions | BLS SHA question set (PDF, 25 Q) | 29 |
| heartcode | HeartCode preparation video (~22 min) | 49 |
| trainers | Instructor preparation video | 399 |
| consultation | Consultation with Ali (60 min) | 500 |
| jadah-full | Jadah — full bag + live consultation | 439 |
| jadah-comprehensive | Jadah comprehensive (86 points) | 139 |
| jadah-ten | Jadah ten-point check | 0 |
| jadah-apps | Jadah for apps (81 points) | 89 |
| jadah-websites | Jadah for websites (74 points) | 89 |
| hasfa-aha | Kit: HASFA AHA | 38 |
| bls-aha | Kit: BLS AHA | 145 |
| acls-aha | Kit: ACLS AHA | 377 |
| pals-aha | Kit: PALS AHA | 377 |
| nrp-aha | Kit: NRP AHA | 305 |
| bls-instructor-aha | Kit: BLS Instructor AHA | 715 |
| acls-instructor-aha | Kit: ACLS Instructor AHA | 760 |
| pals-instructor-aha | Kit: PALS Instructor AHA | 377 |
| bls-sha | Kit: BLS SHA | 133 |
| acls-sha | Kit: ACLS SHA | 266 |
| pals-sha | Kit: PALS SHA | 266 |
| nrp-sha | Kit: NRP SHA | 266 |
| hasfa-sha | Kit: HASFA SHA | 38 |
| itls-sha | Kit: ITLS SHA | 377 |
| atls-sha | Kit: ATLS SHA | 757 |
| bls-instructor-sha | Kit: BLS Instructor SHA | 715 |
| acls-instructor-sha | Kit: ACLS Instructor SHA | 760 |
| pals-instructor-sha | Kit: PALS Instructor SHA | 874 |
| nrp-instructor-sha | Kit: NRP Instructor SHA | 190 |
| hasfa-sha-instructor | Kit: HASFA Instructor SHA | 190 |

- Keep the old WordPress site running until launch. Build and test on `new.haqibatihealth.com`, then switch Nginx to the new app and keep WordPress files archived (not deleted) for 30 days.

---

## 14. Phases & Definition of Done

Commit at the end of every phase with a clear message. Do not start a phase until the previous one is approved.

**Phase 0 — Setup**
Repo, pnpm, Next.js + TS strict, Tailwind, ESLint/Prettier, path aliases, `env.ts`, `CLAUDE.md` with conventions, folder structure (§12), next-intl skeleton with `ar`/`en` + RTL/LTR switching, fonts, design tokens (§3.6).
✅ Done when: `/ar` and `/en` render with correct `dir`, fonts, tokens; lint + typecheck pass.

**Phase 1 — Data & Auth**
Drizzle schema (§6) + migrations, local MySQL via Docker Compose, seed (categories, products from §13, redirects), Better Auth (customers + admins, roles, 2FA for admins), middleware protection.
✅ Done when: seed runs, admin can log in with 2FA, customer magic link works, role checks covered by tests.

**Phase 2 — Motion System**
Lenis provider synced with ScrollTrigger, `HeartbeatProvider` (800 ms rhythm), `ECGLine`, `Flatline`, `Reveal`, `SplitHeading`, RTL-aware helpers, reduced-motion fallbacks, adapted React Bits components. A hidden `/[locale]/lab` page to showcase every primitive.
✅ Done when: all primitives work in both directions, reduced-motion verified, no console errors, cleanup on route change.

**Phase 3 — Public Site**
All pages in §5, including the Flatline → Revival intro (§3.1), CPR rhythm test (§3.2), Open-the-bag product page (§3.3), vitals stats (§3.4), SEO (§9), content rules (§10).
✅ Done when: every page works in ar/en, Lighthouse targets met on home/shop/product, Playwright smoke tests pass.

**Phase 4 — Commerce**
Cart, checkout, Paymob (sandbox), webhook + HMAC + idempotency, free-product flow, R2 uploads/downloads with grants, consultation slots + holds + booking, emails (§7).
✅ Done when: E2E test buys a kit, a free item, and a consultation in sandbox; downloads work and expire correctly; emails render in both languages.

**Phase 5 — Admin Dashboard**
All screens in §8, "Store Pulse" overview, command palette, audit log.
✅ Done when: owner can manage the whole catalog, orders, bookings, and content without touching code; role restrictions verified.

**Phase 6 — Migration**
Import script (§13), dry-run mode with a report, then real import into staging.
✅ Done when: counts match the old store (products, customers, orders), spot-checks pass, old URLs 301 correctly.

**Phase 7 — Deploy & Launch**
VPS setup docs + scripts: Node LTS, PM2 (cluster mode), Nginx reverse proxy + gzip/brotli + caching headers + security headers, Certbot SSL, MySQL hardening, firewall (ufw), GitHub Actions deploy (build → upload → migrate → PM2 reload, zero-downtime), daily backup cron, `/api/health` monitoring. Staging on `new.` subdomain → final switch.
✅ Done when: production live on `haqibatihealth.com`, SSL A rating, backups verified by a test restore, Paymob in live mode after owner confirmation.

---

## 15. Working Agreement for Claude Code

1. Read this brief and `CLAUDE.md` at the start of every session.
2. Use **plan mode** at the start of each phase; wait for approval.
3. Check the **current official docs** for every library before using its API.
4. Small, reviewable commits. Never commit secrets. Keep `.env.example` updated.
5. TypeScript strict, no `any` without a comment explaining why.
6. Server Components by default; `"use client"` only where interactivity/animation needs it.
7. Every user-facing string goes through next-intl. Every user-facing DB field is bilingual.
8. Every form: Zod schema shared between client and server.
9. Write tests for money math, auth/role checks, webhook handling, download grants, and slot holds.
10. Do not invent business content, prices, testimonials, statistics, or accreditation claims — use `TODO(content)` and list them in a running `CONTENT_TODO.md` for the owner.
11. Before destructive actions (dropping tables, deleting files on the VPS, switching DNS/Nginx in production, enabling live payments) — stop and ask.
12. At the end of each phase, give a short summary: what was built, how to test it, open questions.

---

## 16. Open Questions for the Owner (ask in Phase 0 if still open)

1. Final brand name and spelling (Arabic + English) — "حقيبتي الصحية / Haqibati Health"? "علي الدخيل / Ali Aldakheel"?
2. Logo files (SVG preferred) — or should we design a new mark?
3. Real social media URLs and WhatsApp number.
4. Which "regular prices" are genuine (to decide whether to show discounts at all)?
5. Is there an official relationship with AHA/SHA or a named accredited training center? (affects §10 wording)
6. The actual contents of each kit (for "Open the bag") — list or folder of files per kit.
7. Real testimonials (with permission) and real stats.
8. Paymob KSA credentials (test + live), Resend domain verification, Cloudflare R2 account.
9. VPS specs (RAM/CPU) and whether WordPress must stay on the same server during development.
