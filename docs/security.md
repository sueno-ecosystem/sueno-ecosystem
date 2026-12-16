# Galene Security Rules

Mandatory engineering security standard for all code in `apps/web`, `apps/admin`, `apps/mobile`, `packages/shared`, and `supabase/`. Every new feature and PR must follow these rules.

---

## 1. Inputs & Validation

### 1.1 Zod `.strict()` on every boundary
Every input (API routes, Server Actions, query params, webhooks, forms) is validated on the server with Zod using `.strict()`, explicit max lengths per field (`email` ≤ 254, `name` ≤ 100, free text with an explicit limit), types, and ranges. Nothing reaches the database without passing through a schema.

```ts
// Correct
const WaitlistSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(254),
    distinct_id: z.string().min(1).max(128).optional(),
  })
  .strict();

const parsed = WaitlistSchema.safeParse(rawBody);
if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });
```

```ts
// Incorrect
const { email, utm } = await req.json();
await supabase.from("waitlist").insert({ email, utm });
```

### 1.2 No mass assignment
Never pass `req.body` or a client object directly to `.insert()` or `.update()`. Copy only explicitly allowed fields. Sensitive fields (`role`, `status`, `price`, `amount`, `user_id`) are **never** accepted from the client.

```ts
// Correct
const { title, description } = parsed.data;
await supabase.from("products").update({ title, description }).eq("id", id);
```

```ts
// Incorrect
const body = await req.json();
await supabase.from("products").update(body).eq("id", id);
```

### 1.3 Body size limit
API routes enforce a **10 KB** body size limit by default (`content-length` check and/or bounded text read before `JSON.parse`). Any exception (e.g., Stripe webhook payloads) must be explicitly justified in code and PR description.

```ts
// Correct
const raw = await req.text();
if (raw.length > 10_240) {
  return Response.json({ error: "Payload too large" }, { status: 413 });
}
const json = JSON.parse(raw);
```

```ts
// Incorrect
const body = await req.json(); // unbounded payload
```

### 1.4 No custom email/URL regexes & ReDoS protection
Do not write custom regexes to validate emails or URLs; use `z.string().email()` / `z.string().url()` or `new URL()`. Always enforce a `.max()` length **before** any regex runs.

```ts
// Correct
const EmailSchema = z.string().trim().max(254).email();
```

```ts
// Incorrect
const EMAIL_RE = /^([a-zA-Z0-9._-]+)+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
if (!EMAIL_RE.test(input)) throw new Error("Invalid email"); // ReDoS risk + unbounded input
```

---

## 2. Injections

### 2.1 SQL (Postgres / plpgsql)
Never concatenate SQL strings. In `plpgsql`, use `format()` with `%L` (literals) and `%I` (identifiers); never `EXECUTE` with interpolated text.

```sql
-- Correct
execute format('select count(*) from %I where status = %L', v_table, v_status);
```

```sql
-- Incorrect
execute 'select count(*) from ' || v_table || ' where status = ''' || v_status || '''';
```

### 2.2 PostgREST filters
Never interpolate user input into `.or()`, `.filter()`, or `.textSearch()` strings. Use typed query builder methods (`.eq()`, `.ilike()`) and escape `%`, `_`, `,`, `(`, `)` in search strings.

```ts
// Correct
const safe = query.trim().slice(0, 80).replace(/[%_,()]/g, "\\$&");
const { data } = await supabase.from("products").select("id, name").ilike("name", `%${safe}%`);
```

```ts
// Incorrect
const { data } = await supabase.from("products").select("*").or(`name.ilike.%${query}%,slug.ilike.%${query}%`);
```

### 2.3 OS commands
Always use `execFile` / `spawn` with an explicit argument array (`shell: false`). Never call `exec` with a shell string or interpolated user data.

```ts
// Correct
import { execFile } from "node:child_process";
execFile("ffmpeg", ["-i", inputPath, "-movflags", "+faststart", outputPath]);
```

```ts
// Incorrect
import { exec } from "node:child_process";
exec(`ffmpeg -i ${userFilename} out.mp4`);
```

### 2.4 Email headers (Resend)
Strip `\r` and `\n` from any value placed in `subject`, `from`, or `replyTo`, and validate email addresses with Zod before calling Resend.

```ts
// Correct
const cleanSubject = rawSubject.replace(/[\r\n]+/g, " ").trim().slice(0, 140);
const replyTo = z.string().max(254).email().parse(rawReplyTo);
await resend.emails.send({ from: "Galene <hola@galenesleep.com>", to, replyTo, subject: cleanSubject, html });
```

```ts
// Incorrect
await resend.emails.send({ from: rawFrom, to, subject: rawSubject, html });
```

### 2.5 Structured logs without PII
Logs must be structured JSON and contain **no PII** (no email, name, phone, IP, or tokens).

```ts
// Correct
console.info(JSON.stringify({ event: "waitlist_join", status: "ok" }));
```

```ts
// Incorrect
console.log("Waitlist signup:", email, token);
```

### 2.6 CSV exports (formula injection)
Prefix any cell whose string value starts with `=`, `+`, `-`, `@`, `\t`, or `\r` with a single quote `'`.

```ts
// Correct
export function safeCsvCell(value: unknown): string {
  const str = String(value ?? "");
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}
```

```ts
// Incorrect
const cell = `"${String(value).replace(/"/g, '""')}"`; // =HYPERLINK(...) executes in Excel/Sheets
```

---

## 3. XSS & Rich Content

### 3.1 No unsanitized HTML injection
`dangerouslySetInnerHTML` and `innerHTML` are prohibited unless sanitized with `DOMPurify` using a strict allowlist of tags and attributes.

```tsx
// Correct
import DOMPurify from "isomorphic-dompurify";
const clean = DOMPurify.sanitize(html, { ALLOWED_TAGS: ["p", "strong", "em"], ALLOWED_ATTR: [] });
```

```tsx
// Incorrect
<div dangerouslySetInnerHTML={{ __html: userHtml }} />
```

### 3.2 Structured JSON blocks & safe URLs
Rich content from the admin editor is stored as structured JSON blocks (not raw HTML) and rendered with React components. Links allow only `http:`, `https:`, and `mailto:` — block `javascript:`, `data:`, `vbscript:`.

```ts
// Correct
export function isSafeHref(href: string): boolean {
  try {
    const url = new URL(href, "https://galenesleep.com");
    return url.protocol === "http:" || url.protocol === "https:" || url.protocol === "mailto:";
  } catch {
    return false;
  }
}
```

```tsx
// Incorrect
<a href={block.url}>{block.label}</a> // javascript:alert(1) executes on click
```

### 3.3 Query params
Never render query params as HTML or pass them into `href` or `src` without strict validation.

```tsx
// Correct
const tab = ALLOWED_TABS.has(searchParams.tab ?? "") ? searchParams.tab : "overview";
```

```tsx
// Incorrect
<a href={searchParams.returnUrl}>Back</a>
```

### 3.4 Image & media uploads
Block SVG uploads (or serve with `Content-Disposition: attachment`). Validate the real file type by **magic bytes** on the server/worker, never trusting file extension or client `Content-Type`.

```ts
// Correct
const isPng = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
if (!isPng && !isJpeg) throw new Error("Unsupported image");
```

```ts
// Incorrect
if (!file.type.startsWith("image/")) throw new Error("Invalid"); // trusts client MIME + allows image/svg+xml
```

---

## 4. Authorization

### 4.1 Verified user identity on the server
Always obtain the authenticated user with `await supabase.auth.getUser()` (server-verified against Supabase Auth) — **never** `getSession()` for auth decisions, and **never** trust a `user_id` sent by the client.

```ts
// Correct
const { data: { user }, error } = await supabase.auth.getUser();
if (error || !user) return Response.json({ error: "Unauthorized" }, { status: 401 });
```

```ts
// Incorrect
const { data: { session } } = await supabase.auth.getSession();
const userId = session?.user.id ?? reqBody.user_id;
```

### 4.2 Re-check admin/editor role in every entry point
Every admin page, Server Action, and API route must re-check `is_admin` / `can_edit` / `owner` on the server. Next.js middleware is only a convenience redirect, never the sole security boundary.

```ts
// Correct
export async function updateProductAction(input: unknown) {
  const actor = await requireAdminEditor(); // calls getUser() + checks admin_users role
  // ...
}
```

```ts
// Incorrect
export async function updateProductAction(input: unknown) {
  // Assumes middleware already checked /admin access
  const supabase = await createClient();
  await supabase.from("products").update(...);
}
```

### 4.3 RLS, `SECURITY DEFINER`, and Views
- Every table has RLS enabled and explicit policies in the same migration; no `using (true)` on sensitive data.
- `SECURITY DEFINER` functions must set `set search_path = ''` (or `public, pg_temp`), check caller permissions inside the function, and revoke `EXECUTE` from `public` and `anon`.
- Views must use `with (security_invoker = true)`.

```sql
-- Correct
create or replace function public.log_stripe_product_audit(...)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if public.admin_role() <> 'owner' then
    raise exception 'forbidden';
  end if;
  -- ...
end;
$$;
revoke all on function public.log_stripe_product_audit from public, anon;
```

```sql
-- Incorrect
create or replace function public.log_stripe_product_audit(...)
returns void language plpgsql security definer as $$ ... $$; -- mutable search_path, no role check
```

### 4.4 `service_role` allowlist
`SUPABASE_SERVICE_ROLE_KEY` may **only** be used in server code that strictly requires bypassing RLS (and in Next.js apps, only in modules guarded by `import "server-only"`):
- `apps/web/src/app/api/waitlist/route.ts` — public waitlist upsert (table has no public RLS policies).
- `apps/web/src/app/api/store/restock-notify/route.ts` — public/member back-in-stock request upsert (`store_restock_requests` has no public INSERT policy; rate-limited per IP and email, uniform response).
- `supabase/functions/stripe-webhook/index.ts` — verified Stripe webhook updating `stripe_events`, `presales`, `subscriptions`, `store_products`, `store_product_variants`, `store_product_prices`, and `store_orders`.
- `apps/admin/src/lib/supabase/service.ts` — server-only helper (`import "server-only"`) used exclusively by admin store-product, refund, video-deletion, AI draft apply, and owner team-invite/member-lookup routes (`apps/admin/src/app/api/store-products/**`, `apps/admin/src/app/api/store-orders/**`, `apps/admin/src/app/api/videos/[id]/route.ts`, `apps/admin/src/app/api/ai/apply/route.ts`, `apps/admin/src/app/api/team/invite/route.ts`, and `apps/admin/src/app/(dashboard)/settings/team/page.tsx`) **after** verifying `supabase.auth.getUser()` and `public.admins` role (`owner`/`editor` for products/images/AI drafts, `owner` only for price changes, refunds, video+R2 deletion, and inviting team members).

Never use `service_role` in `apps/mobile`, general `apps/admin` pages/components, or any client-side code.

### 4.5 Private storage for paid content
Paid content never lives in a bucket with a public domain. Store paid (`members`) videos in a separate private R2 bucket (`galene-members`, with no custom domain and `r2.dev` disabled) and serve them only via short-lived presigned GET URLs issued after verifying `public.is_active_member()` on the server.

---

## 5. Payments (Stripe)

### 5.1 Server-derived pricing & currency
Price, currency, and product **always** come from the database or server config. Amounts are integer cents (`amount > 0` and `<= MAX_AMOUNT_CENTS`), quantity is an integer `1..N`, and currency is in an allowlist (`usd`, `cop` — accounting for Stripe zero-decimal/two-decimal handling of COP).

```ts
// Correct
const priceId = dbPrice.stripe_price_id; // resolved from store_product_prices on server
const session = await stripe.checkout.sessions.create({
  mode: "payment",
  line_items: [{ price: priceId, quantity: 1 }],
  // ...
});
```

```ts
// Incorrect
const { priceCents, currency } = await req.json();
await stripe.checkout.sessions.create({
  line_items: [{ price_data: { currency, unit_amount: priceCents, ... }, quantity: 1 }],
});
```

### 5.2 Webhook-only activation & verification
Membership/presale is activated **only** from `stripe-webhook` after verifying the Stripe signature on the raw body, checking `payment_status === "paid"`, expected amount, and currency. Never activate from `/thanks` or `success_url`.

```ts
// Correct
const rawBody = await req.text();
const event = await stripe.webhooks.constructEventAsync(rawBody, sig, webhookSecret);
if (session.payment_status !== "paid") return;
```

```ts
// Incorrect
// apps/web/src/app/thanks/page.tsx
await supabase.from("presales").insert({ email }); // client visited ?session_id=...
```

### 5.3 Idempotency & revocations
Enforce unique constraints on `stripe_events(id)` and `presales(stripe_session_id)` with `insert ... on conflict do nothing`. Refunds and disputes (`charge.refunded`, `charge.dispute.created`) must revoke access.

```ts
// Correct
const { error } = await supabase.from("stripe_events").insert({ id: event.id, type: event.type });
if (error?.code === "23505") return Response.json({ received: true, duplicate: true });
```

```ts
// Incorrect
// Process webhook without recording event.id -> duplicate grants on Stripe retry
```

### 5.4 `metadata` is tracking-only
Stripe `metadata` (`utm_*`, `ph_distinct_id`, `kind`) is used only for analytics/attribution, never for authorization or pricing.

---

## 6. Redirects, SSRF & Cache

### 6.1 Safe redirects
Redirects (`?next=`, `?redirect=`, `success_url`, `cancel_url`) allow only relative paths starting with `/` (and not `//`) or an explicit domain allowlist.

```ts
// Correct
export function safeRedirectPath(next: string | null): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return "/";
  return next;
}
```

```ts
// Incorrect
redirect(searchParams.get("next") || "/"); // ?next=https://evil.com -> open redirect
```

### 6.2 `next/image` & SSRF
`next/image` `remotePatterns` is restricted to `media.galenesleep.com` and the Supabase project domain. The server never fetches arbitrary URLs supplied by a user.

```ts
// Correct
images: {
  remotePatterns: [
    { protocol: "https", hostname: "media.galenesleep.com" },
    { protocol: "https", hostname: "*.supabase.co" },
  ],
}
```

```ts
// Incorrect
images: { remotePatterns: [{ protocol: "https", hostname: "**" }] }
```

### 6.3 Authenticated cache control
Any route or response involving a user session must send `Cache-Control: private, no-store`. Never use `revalidate` / ISR on personalized pages.

```ts
// Correct
export const dynamic = "force-dynamic";
// and on API responses:
headers: { "Cache-Control": "private, no-store" }
```

```ts
// Incorrect
export const revalidate = 60; // on an admin or member page
```

---

## 7. Abuse & Limits

### 7.1 Rate limiting
Rate-limit by IP on `/api/waitlist`, `/api/checkout`, and `/login`:
- **Primary layer:** Vercel Firewall rate-limiting rules (or Upstash Redis `@upstash/ratelimit` if the Vercel plan does not include Firewall rate limits).
- **Secondary defense-in-depth layer:** In-memory per-instance `checkRateLimit` in `apps/web/src/lib/rate-limit.ts` (note: in-memory limits reset across serverless cold starts and instances, so they never replace Vercel Firewall / Upstash).
- **Trusted IP extraction:** On Vercel, read platform-populated headers in priority order (`x-real-ip` → `x-vercel-forwarded-for` → first entry of `x-forwarded-for` overwritten by Vercel Edge); never trust arbitrary client-invented headers.

### 7.2 Cloudflare Turnstile
Public forms (waitlist, and checkout before creating a Stripe session) require a Cloudflare Turnstile token verified server-side against `https://challenges.cloudflare.com/turnstile/v0/siteverify`.

```ts
// Correct
const verifyRes = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
  method: "POST",
  body: new URLSearchParams({ secret: turnstileSecret, response: parsed.data.turnstileToken }),
});
```

```ts
// Incorrect
// Accepting POST /api/waitlist without bot verification
```

### 7.3 Pagination & minimal columns
Every list query enforces pagination (max `100` rows). Never use `select("*")` on tables containing PII.

```ts
// Correct
const { data } = await supabase.from("presales").select("id, created_at, amount_cents, utm").range(0, 49);
```

```ts
// Incorrect
const { data } = await supabase.from("presales").select("*");
```

### 7.4 R2 Presigned Uploads
Presigned `PUT` URLs expire in 5–10 minutes (`300–600s`), fix `ContentType` and maximum `ContentLength`, and use server-generated `uuid.ext` keys under an allowed prefix (never user-controlled paths).

```ts
// Correct
const key = `${kind}/${entityId}/${crypto.randomUUID()}.${ext}`;
const url = await getSignedUrl(client, new PutObjectCommand({ Bucket, Key: key, ContentType, ContentLength }), {
  expiresIn: 600,
});
```

```ts
// Incorrect
const key = req.body.filename; // path traversal or overwrite
```

---

## 8. Information Leaks

### 8.1 Uniform responses (anti-enumeration)
Waitlist and login/magic-link endpoints return identical status codes and messages whether an email already exists or is new.

```ts
// Correct
return Response.json({ ok: true }); // same for new and duplicate waitlist email
```

```ts
// Incorrect
if (existing) return Response.json({ error: "Email already registered" }, { status: 409 });
```

### 8.2 Generic client errors
Return generic messages to clients; log technical details only on the server without PII.

### 8.3 No secrets in `NEXT_PUBLIC_*` or source maps
Never prefix secrets with `NEXT_PUBLIC_`. Keep `productionBrowserSourceMaps: false` (default) in Next.js.

### 8.4 Constant-time secret comparisons
Compare secrets or webhook tokens with `crypto.timingSafeEqual`, never `===`.

```ts
// Correct
import { timingSafeEqual } from "node:crypto";
const a = Buffer.from(provided);
const b = Buffer.from(expected);
const ok = a.length === b.length && timingSafeEqual(a, b);
```

```ts
// Incorrect
if (req.headers.get("x-cron-secret") === process.env.CRON_SECRET) { ... }
```

---

## 9. Security Headers

Both `apps/web` and `apps/admin` enforce:
- Strict **CSP** (nonce-based `script-src`, no `unsafe-inline` for scripts; allow only `'self'`, Stripe, PostHog via `/ingest`, Turnstile, `media.galenesleep.com`).
- `frame-ancestors 'none'`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- HSTS is **not** enabled yet until TLS/subdomains are finalized.

---

## 10. AI Security & LLM Guardrails

All admin AI routes (`apps/admin/src/app/api/ai/*`) and `apps/admin/src/lib/ai/*` follow OWASP Top 10 for LLM Applications and fail-closed budget enforcement:

1. **Auth, Role & CSRF Enforcement:**
   - Every `/api/ai/*` route verifies `supabase.auth.getUser()` and `can_edit()` (`owner` or `editor`).
   - `assertAiPostRequest()` enforces `Content-Type: application/json`, strict UTF-8 payload byte limits (`readBoundedJson`), `Sec-Fetch-Site !== "cross-site"`, and `Origin`/`Referer` allowlisting against `NEXT_PUBLIC_ADMIN_URL` and the request origin.
   - `Cache-Control: private, no-store` on all responses.
2. **Persistent Atomic Quotas, Concurrency Lock & Kill Switch:**
   - `public.consume_ai_quota(...)` (`SECURITY DEFINER`, `set search_path = ''`, advisory transaction lock `pg_advisory_xact_lock`) tracks requests in `public.ai_usage_log` (RLS enabled, `owner`-only SELECT) to enforce per-minute, per-user daily, and global daily ceilings across all serverless instances, failing closed if the RPC errors.
   - Instant emergency shutoff via either env `AI_KILL_SWITCH=true` or `public.app_settings` key `ai_enabled = false`.
   - `withAiConcurrencySlot()` caps simultaneous in-flight Gemini calls per user per isolate.
3. **Anti-Injection, Input Fencing & Conversation Integrity:**
   - `sanitizeUserPromptText()` applies NFKC normalization and strips zero-width/bidi override control characters.
   - `detectPromptInjection()` blocks explicit instruction overrides, delimiter spoofing, and prompt/secret exfiltration attempts on admin prompts.
   - `fenceUntrustedData()` isolates admin prompts and untrusted reader comments (`comment-reply`) in per-call random-nonce `<untrusted_*>` XML tags; founder style examples are fenced in `<founder_style_examples_readonly>`.
   - `signAssistantTurn()` / `verifyAssistantTurn()` sign every server model reply in `/api/ai/chat` with HMAC-SHA256 (`timingSafeEqual`) so attackers cannot inject fake prior assistant turns.
4. **Output Guardrails, Brand/Medical Boundaries & Audit Trail:**
   - Gemini calls explicitly configure `safetySettings` at `BLOCK_MEDIUM_AND_ABOVE`.
   - `assertSafeAiOutput()` blocks responses containing leaked keys/JWTs or active XSS vectors (`<script>`, `javascript:`, `on*=`).
   - `allowlistGaleneUrl()` restricts newsletter CTA links to relative `/` paths or `galenesleep.com`.
   - `containsUnsafeMedicalDirective()` enforces Rule #8 (educational only — no medication dosages or taper schedules).
   - AI workflows **never publish directly**: `/api/ai/apply` always creates `draft` records and logs `ai_draft_created` to `audit_log`. Admin logout clears `sessionStorage`.
