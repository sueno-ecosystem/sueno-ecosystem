
# Galene — Member area design (Update 3) — Member area (after login + payment)

Reference files: `docs/design/member-area/*.reference.html` (static snapshots of the design board; member view).
Each board on the canvas also has a "Sin membresía" state (dashed "Vista de diseño" switch — design-only, do not ship it).

| Route | Purpose |
|---|---|
| `/bienvenida` | First visit after paying: ring intro + 3 steps (topics, weekly email + language, download the app). |
| `/inicio` | Member home: membership status, "Esta semana" (pinned post + latest episode), videos for tonight, community activity, Diario card (app only), store picks. |
| `/comunidad` | Feed of her posts / episodes / videos (`list_post_teasers`), filters by type and pillar, community rules. Members-only posts show as "Solo miembros" teasers. |
| `/comunidad/[slug]` | Post page + comments (members only, first name only, noindex). Official replies highlighted. Non-members see a join CTA instead of comments. |
| `/aprende` | Videos by pillar; free vs members with lock; featured player (signed playback for members). |
| `/tienda` + `/tienda/[slug]` | One catalog: Galene Atelier ("Comprar") + La Selección ("Ver en <marca> ↗", sponsored). Product detail with quantity, stock, shipping. |
| `/account/pedidos` | Orders with status (en camino, pagado, reembolsado), shipping, receipts, claim guest orders. |

Rules
- Web nav after login: Inicio · Comunidad · Aprende · Tienda · Mi cuenta. The Diario de las 4am is app-only (never on the web, never on the server).
- Onboarding stores topics (pillars) and email preference only — never health or sleep data.
- Comments: members only, report + moderation, no medical advice, kill switch respected (`app_settings.comments_enabled`).
- Every `[placeholder]` (her name, prices, dates, brands, LLC, episode numbers) is a fallback until confirmed — never invent values.
- Same tokens as v3: Noche / Marfil / Bruma / Marea, Luna gold accent only; Cormorant Garamond 500 + Inter; no exclamation marks; "acompaña, no diagnostica". Responsive.

## Update 4 — Design standards (apply everywhere)

New/updated references: `join`, `join-movil`, `thanks`, `privacy`, `tienda-movil`, plus all member pages above.

1. **Member header**: logo left, nav centered (Inicio · Comunidad · Aprende · Tienda), the avatar circle IS "Mi cuenta" (no text link; gold ring on hover/active).
2. **Ring intro animation** = the landing hero intro (left line draws → light crosses the ring → right line → flames), WITHOUT the night-lines landscape. Use it on /join (desktop panel and on top on mobile), /thanks, /bienvenida, the /inicio membership banner and /privacy. Respect prefers-reduced-motion.
3. **Filters are dropdowns, never chip rows**: outline pill, gold fills left→right on hover/open (same sweep as the buttons), menu with a gold dot on the active option. On small screens all filters stay in ONE row: each takes equal width, shows only its title (Colección / Categoría / Ordenar), and a gold dot marks a non-default selection.
4. **One product card everywhere** (store, /inicio, "También para la noche", posts): 4:5 frame, second photo crossfades with slight zoom on hover, image dots, the CTA rises from the bottom ("Comprar" or "Ver en <marca> ↗"), and a gold light travels around the frame border while hovered (conic-gradient border animated with @property). Badge top-left: Galene Atelier (Noche) / La Selección (outline). Name + subline + price (Cormorant) below; price stacks under the name on mobile.
5. **Product gallery**: main image with ‹ › and an "n / N" counter, zoom on hover, clickable thumbnails with gold active frame.
6. **Comunidad is a social feed** (her profile header: avatar with gold ring, bio, counts, official channel buttons). Each post renders in its native format: text (LinkedIn-style with "ver más"), video (Instagram-style 4:5 with sound + progress), podcast with video (16:9), podcast audio-only (audio card with waveform). Actions on every post: like (♡ count), comments, share, save. Members-only posts show a blurred lock overlay.
7. **Comunidad vs Aprende**: Comunidad = what's new (chronological feed + conversation). Aprende = the library (lessons by topic, "lección 2 de 5", continue watching).
8. Pillar "Rutinas" renamed **"Antes de dormir"** (final names come from /pillars in the admin).
