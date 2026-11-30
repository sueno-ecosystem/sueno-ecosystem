# Decisions log

One line per decision: date — decision — why.

- 2026-11-24 — Monorepo (pnpm + Turborepo) with apps/web, apps/mobile, packages/shared — one place for all code and shared types.
- 2026-11-24 — Supabase for DB/auth/functions — Postgres + RLS + auth in one, fits budget.
- 2026-11-24 — Membership lives in `subscriptions` table, written only by the Stripe webhook — a boolean flag never revokes on cancel/refund; user_metadata is user-editable.
- 2026-11-24 — Login required before checkout; Stripe `client_reference_id = user.id` — avoids Sign in with Apple private-relay email mismatches.
- 2026-11-24 — Video on Cloudflare R2, self-encoded with ffmpeg — Stream's per-minute billing ≈ $3k/mo at target usage vs ≈ $0–20 on R2.
- 2026-11-24 — Journal stays on device (SQLite + SQLCipher); v1 ships local export, encrypted backup in v1.1 — privacy promise, but data-loss risk must be communicated.
- 2026-11-24 — Simple tag-weight scoring instead of pgvector — ~100 bundles, 11 tags; vectors are overkill.
- 2026-11-24 — Web = landing + checkout + account only — local journal on web is unreliable.
- 2026-11-24 — US App Store only at launch, Stripe web checkout; IAP (RevenueCat) when expanding — non-US storefronts require IAP.
- 2026-11-24 — Bundles start as partner/affiliate links — avoid inventory, shipping, returns, sales tax.
- 2026-11-24 — Medications pillar is education only — Apple 1.4.1/1.4.2 and clinical liability.
- 2026-11-24 — Week 0 = landing page + founding-member pre-sale before building the app — validate willingness to pay.
- 2026-11-24 — Landing page v1: hook "Awake at 4 AM again?", founding member $29 for first 3 months then $19/mo, full refund before launch — draft copy, test hooks via UTM-tagged videos.
- 2026-11-26 — Admin ↔ Stripe one-way catalog direction: Supabase + R2 are the single source of truth; Stripe handles only memberships/pre-sales (future self-sold bundles would use a "Sell via Stripe" toggle pushing name + R2 image + price one-way to Stripe).
- 2026-11-26 — One admin (`apps/admin`) for all platforms (web/iOS/Android), roles `owner`/`editor`/`reviewer`, EN + optional ES, affiliate-first, `free`/`members` video access, and clients read published rows directly from Supabase + cache on device (replaces catalog JSON).
- 2026-11-26 — Renamed product to Galene (Greek: calm sea). Architecture: Galene (parent) · Diario de las 4am (community/content, the app's entry) · Galene Atelier (own products made in Colombia) · La Selección (multibrand store). Audience: women 30–50. See docs/brand/.
- 2026-11-30 — Paid (`members`) video access design: `https://media.galenerituals.com` serves only `free` videos, thumbnails, images, and landing assets. Paid `members` videos stay blocked from public unauthenticated reads (separate prefix/WAF rule or private bucket) and are served via short-lived (5–15 min) S3/R2 `GetObjectCommand` presigned URLs issued by a server route/Edge Function (`POST /api/media/playback` or `video-playback-url`) only after verifying an authenticated user has an active `subscriptions` row (`status in ('active', 'trialing')` and `current_period_end > now()`).
