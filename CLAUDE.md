# Haqibati Health — conventions

@AGENTS.md

`PROJECT_BRIEF.md` is the source of truth. Read it and this file at the start of every session.
Work phase by phase (§14): plan mode at the start of each phase, wait for approval, commit at the end.

## Commands

- `pnpm dev`: dev server. `pnpm build` / `pnpm start`: production build and server.
- `pnpm lint`, `pnpm typecheck` (runs `next typegen` first), `pnpm format` / `pnpm format:check`.

## Stack notes (verified 2026-12)

- Next.js 16 with `cacheComponents: true`. Middleware is **`proxy.ts`** (renamed in Next 16).
- Read `node_modules/next/dist/docs/` and the current library docs before using any API. Don't rely on memory.
- next-intl 4: the locale comes from `next/root-params` in `i18n/request.ts`. Don't use `setRequestLocale`.
  - Server: `getTranslations("Ns")` / `getLocale()`. Client: `useTranslations`.
  - Navigation: import `Link`, `redirect`, `usePathname`, and `useRouter` from `@/i18n/navigation`, never from `next/link` or `next/navigation`.
  - `next/root-params` does **not** work in Route Handlers or Server Actions. Pass the locale explicitly there.
  - Message types come from `messages/ar.json` (Arabic is the source language), via `global.d.ts`.
- `app/[locale]/layout.tsx` is the root layout of the public site. `app/admin` will get its own root layout (Arabic, RTL) in Phase 5.
- Tailwind 4: tokens are CSS-first in `app/globals.css` (`:root` raw vars → `@theme inline`). No `tailwind.config`.

## Rules

- **No hard-coded user-facing strings.** Everything goes through `messages/{ar,en}.json`. Every user-facing DB field is bilingual.
- **Brand name** only from `BRAND` in `lib/brand.ts`. **Logo** only through `<Logo />`.
- **RTL first.** Use logical utilities only: `ms-/me-/ps-/pe-/start-/end-/text-start`. Never use `ml-/mr-/pl-/pr-/left-/right-` for layout. For directional motion, mirror with `dir === "rtl" ? -n : n`. The ECG travels right→left in Arabic.
- **Motion:** `HEARTBEAT_MS` (800) from `lib/motion/constants.ts` / CSS `--heartbeat`. Animate only transform, opacity, clip-path, and SVG stroke. Always honour `prefers-reduced-motion`.
- **Server Components by default.** Add `"use client"` only for interactivity or animation. Wrap client components that read request data in `<Suspense>`.
- **Env:** add every variable to `lib/env.ts` (Zod) and `.env.example`. Read server vars through `env` and public vars through `publicEnv`. Never read `process.env` directly.
- **Money:** integers in halalas (SAR × 100). Never use floats. Format with `Intl.NumberFormat` per locale.
- **Time:** Asia/Riyadh.
- **Validation:** Zod on every server action and route input. Share schemas between client and server.
- **TypeScript strict.** No `any` without a comment explaining why.
- **Content:** never invent prices, testimonials, stats, kit contents, or accreditation claims. Use `TODO(content)` and add the item to `CONTENT_TODO.md`.
- **Tests:** required for money math, auth/role checks, webhooks, download grants, and slot holds.
- **Stop and ask** before destructive or production actions: dropping tables, VPS deletes, DNS/Nginx switches, live payments.
- Small commits, no secrets, and keep `.env.example` current.
