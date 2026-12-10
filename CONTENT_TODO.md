# Content & decisions needed from the owner

Running list (PROJECT_BRIEF §15.10). Code placeholders are marked `TODO(content)`.

## Decided

- [x] Brand name: «حقيبتي الصحية / Haqibati Health» (2026-12-10). Lives in `lib/brand.ts`.
- [x] Fonts: IBM Plex Sans Arabic, Geist, and JetBrains Mono (2026-12-10).
- [x] Digits: Arabic-Indic (٢٩٩) for prices and text; Western (75) for monitor readouts and the CPR test (2026-12-10).
- [x] Staff 2FA: authenticator app (TOTP) + backup codes (2026-12-10).

## Open

- [ ] **Logo:** a new mark is to be designed (separate task). The wordmark in `components/site/logo.tsx` is a placeholder until then.
- [x] **GitHub repo:** private repo `davidaymanba/haqibati-health` (2026-12-10), branch `main`.
- [ ] **Product titles:** the 30 seeded products have descriptive placeholder titles (`db/seed/data.ts`). The real Arabic and English titles, descriptions and audiences come from the WooCommerce import (Phase 6) or the owner in admin.
- [ ] **Owner account:** create Ali's real account on staging/production with `pnpm create-owner` (his email is needed).
- [ ] §16.3 Real social media URLs and WhatsApp number (Phase 3).
- [ ] §16.4 Which "regular prices" are genuine. No discounts are shown until confirmed (Phases 1 and 3).
- [ ] §16.5 Any official relationship with AHA/SHA, or a named accredited training center. This affects the disclaimer wording (Phase 3).
- [ ] §16.6 Actual contents of each kit, for "Open the bag" (Phases 3 and 5).
- [ ] §16.7 Real testimonials (with permission) and real stats (Phase 3).
- [ ] §16.8 Paymob KSA credentials (test and live), Resend domain verification, Cloudflare R2 account (Phase 4).
- [ ] §16.9 VPS specs, and whether WordPress must stay on the same server during development (Phase 7).
- [ ] **WhatsApp number (§16.3):** seeded as the brief's phone number (+966 55 488 9296). Confirm it is the WhatsApp number (admin → settings `contact.whatsapp`).
- [ ] **Contact email:** unset, so the footer shows no email. Set `contact.email` in admin.
- [ ] **BLS quiz (Ali's review):** 12 draft questions in `db/seed/quiz.ts`, based on the AHA 2020 guidelines (sources on every question). They show only in dev/staging (`SHOW_QUIZ_DRAFTS=1`), under a "draft" banner. Production shows "coming soon" until Ali reviews them and they are published.
- [ ] **About page:** Ali's biography, credentials and photo (`app/[locale]/(site)/about/page.tsx`).
- [ ] **Legal texts:** terms, privacy and refund policy (content_blocks `legal.terms`, `legal.privacy` and `legal.refund`). Until they exist, the pages show "in preparation". They need a legal review before launch.
- [ ] **Contact form recipient:** `CONTACT_TO` in the env (Ali's email). Until it is set, messages are saved in `leads` and no email is sent.
