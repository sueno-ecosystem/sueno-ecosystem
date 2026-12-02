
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
