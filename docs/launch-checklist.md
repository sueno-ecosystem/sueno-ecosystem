# Launch Checklist (Phase 1 — Free Access + Store)

- [ ] **Supabase Auth Sign-ups:** Keep `enable_signup = false` during private testing. At launch, turn **Allow new users to sign up** (`enable_signup = true`) **ON** in Supabase Dashboard → Authentication → Providers → Email (required for free accounts to comment, like, and buy in the store). Never run `supabase config push` without reviewing the full diff first.
- [ ] **Membership switch (`app_settings.membership_enabled`):** Confirm `false` in Admin → Ajustes for Phase 1 launch (all published content free; store remains active).
- [ ] **Turnstile:** Confirm production Turnstile site + secret keys are set in `galene-web` Production env (fail-closed in production).
- [ ] **OAuth providers (when partner accounts are ready):** Configure Apple & Google client IDs in Supabase Auth and flip `NEXT_PUBLIC_AUTH_APPLE_ENABLED` / `NEXT_PUBLIC_AUTH_GOOGLE_ENABLED` to `true`.
- [ ] **Legal pages:** Owner publishes `legal.company`, `legal.privacy`, and `legal.terminos` in Admin → Contenido → Páginas del sitio so the "Borrador" badge clears.
- [ ] **Podcast show:** Publish `podcast_show` in Admin → Contenido → Podcast once show name, bio, cover, and platform links are final.
- [ ] **Domain switch:** Confirm `galenesleep.com` / `admin.galenesleep.com` redirect URLs in Supabase Auth and `NEXT_PUBLIC_SITE_URL` in Vercel (remove legacy redirect URLs once 308 redirects are verified).
