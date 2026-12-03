# Project rules for AI agents (Antigravity, Claude, etc.)

Product: **Galene**. Read `docs/brand/brand.md` before any UI or copy work.
Brand architecture: Galene (parent) · Diario de las 4am (community/content, the app's entry; EN: The 4am Journal) · Galene Atelier (own products made in Colombia) · La Selección (multibrand store).
Each app also has its own AGENTS.md (Next.js / Expo). Read both.

## Stack (do not change without updating docs/decisions.md)
- Monorepo: pnpm + Turborepo. TypeScript strict everywhere.
- apps/web: Next.js (App Router) on Vercel. Landing, checkout, account only. No journal on web.
- apps/mobile: Expo + Expo Router. Dark theme everywhere (no white flash).
- packages/shared: shared types, tag list, membership helpers.
- Backend: Supabase (Postgres + RLS + Auth + Edge Functions). Migrations in supabase/migrations.
- Payments: Stripe. Video: Cloudflare R2 (NOT Cloudflare Stream). Email: Resend.

## Hard rules
1. Journal text NEVER leaves the device. No journal table, no logging/analytics of journal input.
2. Membership changes ONLY through the stripe-webhook function writing `subscriptions`.
   Never store membership in user_metadata.
3. Every table has RLS enabled. New tables need policies in the same migration.
4. Never edit an applied migration. Add a new timestamped one.
5. Tag sync requires `profiles.tags_sync_consent = true`.
6. iOS app shows no prices, purchase buttons, or website links until decided in docs/decisions.md.
7. Secrets only via environment variables. Never commit .env files.
8. Medications content is educational only. No dosages or taper schedules.
9. Subscription checkout always requires a logged-in user; pass `client_reference_id = user.id` to Stripe.
   Exception: the week-0 founding-member pre-sale (no login); buyers claim later via a magic link to the purchase email, never via Sign in with Apple.

## Conventions
- Install with pnpm only. Run `pnpm typecheck && pnpm lint` before committing.
- Regenerate DB types with `pnpm db:types` after any migration.
- Admin writes, apps read published only; files in R2; never service role in client code.
- New migration version numbers must be greater than the latest existing one (e.g. `20261130000000`, `20261201000000`, or `supabase migration new` only if its timestamp is already higher).
- Small PRs into main. Conventional commits (feat:, fix:, chore:, docs:).

## Security rules (mandatory)
All new code MUST follow [docs/security.md](docs/security.md). Summary:
- **Inputs:** Validate every API/Server Action/webhook input with Zod `.strict()` + max lengths; enforce 10 KB body limit; no mass assignment (never pass `req.body` to DB or accept `role`/`status`/`price`/`amount`/`user_id` from client).
- **Injections:** No SQL string concatenation; no raw interpolation in PostgREST `.or()`/`.filter()`; `execFile`/`spawn` with arg arrays only; sanitize `\r\n` in email headers; structured JSON logs with no PII; escape `= + - @` in CSV exports.
- **XSS & Uploads:** No unsanitized `dangerouslySetInnerHTML`/`innerHTML`; store rich content as structured JSON blocks; allow only `http`/`https`/`mailto` links; block SVG uploads and verify magic bytes.
- **Auth & RLS:** Always `supabase.auth.getUser()` on server (never `getSession()`); re-check admin/editor role in every page/action/route; RLS on all tables; `SECURITY DEFINER` functions with `set search_path = ''` + permission check; `service_role` only in documented server routes.
- **Payments:** Prices/currency from DB/server in integer cents; activate only in signature-verified `stripe-webhook` (`payment_status = paid`) with DB idempotency; refunds/disputes revoke access.
- **Redirects, Limits & Leaks:** Safe relative/allowlisted redirects; `Cache-Control: private, no-store` on authenticated responses; Turnstile + rate limits on public endpoints; max-100 pagination; identical responses on waitlist/login; `crypto.timingSafeEqual` for secret comparisons; strict CSP + security headers.
- **PR requirement:** Any PR touching APIs, auth, payments, uploads, or rendering of user content MUST include a `## Security` section in its description listing which rules apply and how they are met.

## Responsive (mandatory for apps/web)
All public pages in `apps/web` (`/`, `/privacy`, `/thanks`, and future `/join`, `/claim`, `/account`) MUST be fully responsive across `360`, `390`, `430`, `768`, `1024`, `1280`, `1440`, `1920`, and phone landscape without losing the v3 visual identity (details in [docs/design/landing-v3/README.md](docs/design/landing-v3/README.md#6-responsive)). `apps/admin` stays desktop-first.
- **No horizontal overflow:** `document.documentElement.scrollWidth <= window.innerWidth` at every target width; `min-width: 0` on all `vw`/`cqw` containers.
- **Fluid scale & touch:** `clamp()` typography (body 16–17px, never <15px; labels ≥13px; 45–70 ch), `100svh` for mobile hero, `>=44x44px` touch targets, `16px` inputs, `env(safe-area-inset-*)` for fixed elements, and touch/focus support on interactive states (no hover-only UX).
- **Performance:** `next/image` with explicit dimensions, reduced blurs on mobile, `transform`/`opacity`/`clip-path` animations, stop idle `rAF` loops; Lighthouse Mobile targets: Performance ≥90, Accessibility ≥95, SEO ≥95, CLS <0.05.
- **PR requirement:** Every PR in `apps/web` MUST include Playwright screenshots at `390`, `768`, and `1440`, plus a horizontal-overflow check and mobile Lighthouse report.
