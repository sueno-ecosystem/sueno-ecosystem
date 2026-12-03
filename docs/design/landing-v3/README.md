# Galene — Landing v3 (approved design, reference package)

Source of truth for building the public landing in `apps/web`.

- `LandingV3.reference.html`: the approved design as exported from the design canvas. It uses an internal
  templating format (`<x-dc>`, `{{…}}`, `<sc-if>`, a `DCLogic` class). **Do not copy that runtime.** Read it for
  markup, copy, CSS values and timings, then rebuild it as normal Next.js / React components.
- `galene-ring.webp`: the HD gold ring (1670×975, transparent, 120 KB). Move it to `apps/web/public/brand/galene-ring.webp`.

Brand rules live in `docs/brand/brand.md`. Security rules in `docs/security.md` apply to everything here.

---

## 1. Hero (section `#v3top`): "one night, assembled"

Dark section (Noche `#1F2340`), height 880px on desktop. It plays **once** on load (~8.5 s), plus a
second phase for the "nights". A small "Ver de nuevo ↺" button replays it.

### Coordinate system (important)
All the art lives in **one box with a fixed 1440×880 aspect ratio** that covers the section the way
`object-fit: cover` would, centered:

```css
.art { position:absolute; inset:0; container-type:size; pointer-events:none }
.box { position:absolute; left:50%; top:50%;
       width:max(100cqw, calc(100cqh * 1440 / 880)); aspect-ratio:1440/880;
       transform:translate(-50%,-50%) }
```
Every art element is positioned in **% of that box**. The ring image, the lines and the joints MUST share this box,
or they drift apart at other widths (this already happened once).

Key geometry (in 1440×880 units): line height `Y = 688`, center `CX = 720`,
ring feet at `x = 529.2` and `x = 910.8`. Left line spans `-40 → 529.2`, right line `910.8 → 1480`.
Ring image box: `x ≈ 442, y ≈ 403, w ≈ 557, h ≈ 325`. Bottom ("sea") line at `y = 729` (82.84%).
Copy exact values from the `.hb-*` rules in the reference.

### Timeline
One progress value `p` goes from 0 → 1 over **8500 ms** (eased toward its target each frame with factor 0.08,
so it feels smooth). Five CSS custom properties are derived from `p` with smoothstep (`x*x*(3-2x)`):

| Var  | p range      | Drives |
|------|--------------|--------|
| `--t`  | 0.12 → 0.32 | Big title rises (translateY 28px→0, blur 6px→0, opacity) |
| `--m`  | 0.36 → 0.48 | Mid line "La calma une lo que la noche rompe." |
| `--r`  | 0.40 → 0.62 | Ring revealed left→right (`clip-path: inset(0 calc((1 - var(--r))*100%) 0 0)`), soft glow at its leading edge, gold halo behind |
| `--rl` | 0.62 → 0.80 | Right line draws left→right from the ring to the edge with a light at its tip; flames at both feet fade in |
| `--f`  | 0.82 → 0.96 | Final message + CTA, top header, bottom line draws **left→right** with a **gold spark** at its tip |
| `--n`  | separate    | Starts only when `--f` reaches 1; goes 0 → 1 over **2600 ms**. The 16 "night" lines appear **one by one**, horizon first |

At `p = 0` the screen shows only: the **left white line** (with an ambient light streak running along it) and the
kicker "Otra vez despierta a las 4am." / "Una noche rota. Otra más." The kicker fades out and slides 40px left during the
**first third** of `--r` (it must be gone when the ring is whole).

Implementation: a client component with one `requestAnimationFrame` loop that sets the CSS variables on the
hero element (no React state per frame). **Stop the loop** once `p = 1` and `--n = 1` (don't keep a rAF running forever).
Replay resets the clock.

### Elements
- **Left / right lines**: 2px, Marfil gradient, subtle glow. An ambient light streak (`::after`) loops along them
  every ~5.5 s. Near each foot the line warms into gold (`#d4a95c`).
- **Ring**: `<Image src="/brand/galene-ring.webp" priority>` (Next/Image, unoptimized is fine) inside the box.
- **Flames at the feet**: soft radial gold shapes with a slow flicker (`scale` 0.9–1.12, 3.4 s / 4.1 s, out of sync).
- **Night plain**: 16 straight horizontal lines below the sea line, spaced in perspective
  (`y = 729 + 151 * (i/16)^1.7`), opacity `.12 + .42*(i/16)^1.2`, thickness `.8 → 1.7px`, each revealed
  left→right with `--rv = clamp(0, --n*17 - i, 1)`.
- **Header** (GALENE · ES/EN · Ser fundadora) and the hero CTA are **invisible and not clickable** until the end:
  `visibility:hidden; pointer-events:none` until `--f > 0.01` (visible) and `--f > 0.6` (clickable).

### Copy (hero)
- Title (A/B options, default first):
  1. "No es miedo a morir. Es querer vivir muchos años, y bien."
  2. "Dormir mal no te quita la vida. Te quita los años buenos."
  3. "Cada noche cuenta para los años que vienen."
  4. "Despertarte a las 4am no es una emergencia."
  Make the title selectable by a query param or env flag (`?hook=2`) so we can A/B test from TikTok links,
  and send the chosen hook as a PostHog super property `hook`.
- Final line: "Una vida larga son unas 30.000 noches. Galene te acompaña en cada una."
- CTA: "Ser fundadora" → `#v3offer`.

### Reduced motion
`prefers-reduced-motion: reduce` → render the final state immediately (all vars = 1), no streaks, no flicker.

### SEO / performance
- The `<h1>` text must be in the server-rendered HTML (not injected by JS). Start state may hide it visually,
  but it must exist in the DOM.
- No layout shift: the hero has a fixed height; the ring image has explicit width/height.
- Fonts via `next/font` (Cormorant Garamond 500 + italic, Inter 400/500).

## 2. Buttons
- **On Noche (dark)** — `.btn-night`: transparent background, **1.5px Luna (`#B8893E`) border**, **Marfil text**.
  On hover/focus: **gold fills slowly from left to right** (background-size 0%→100%, 0.9s, `cubic-bezier(.4,0,.2,1)`),
  **text stays Marfil**, soft gold glow. Used by: header, hero CTA, mask "Reservar el mío", bundle "Quiero las dos",
  footer "Avisarme".
- **On Marfil (light)** — `.btn-day`: Noche fill, Marfil text, same left→right gold sweep on hover, border turns gold.
  Used by the member card "Ser fundadora".
- Visible focus ring for keyboard users. Touch: no hover state is required to use the button.

## 3. Transitions between sections (from v2)
- **Dawn** after the hero: 360px band, `linear-gradient(180deg, #1F2340 0%, #5A6B7E 38%, #C9CFD6 68%, #F6F1E9 100%)`.
- **Dusk** before the footer: 300px band, the same gradient reversed.

## 4. Rest of the page
Build each section as in the reference, in this order: One sentence · Her (founder card) · Generations
(three cards + lineage line) · "Una vida larga son unas 30.000 noches" (lifetime line with life stages; gold arcs
bridge each break; "Sin calma / Con Galene" toggle; auto-bridges 1.6 s after entering view) · The app · The mask ·
Offer (US/CO toggle) · FAQ · Footer. Plus the translucent gold **ribbon arches** behind the light sections
(computed from section positions; recalc on resize).

Placeholders still pending the owner's decisions — keep them visibly marked, do NOT invent values:
prices (`[$__]`, `[$__ COP]`), months covered (`[N]`), ship month, refund policy, shipping countries, photos.

## 5. Out of scope
The design canvas's "Hero B (scroll)" board was an exploration and is **not** part of the build.

---

## 6. Responsive (mandatory for `apps/web`)

Applies to all public pages in `apps/web` (`/`, `/privacy`, `/thanks`, and future `/join`, `/claim`, `/account`). `apps/admin` remains desktop-first.

### Target sizes & overflow
- Test at **360, 390, 430** (phones), **768** (tablet), **1024, 1280, 1440, 1920**, plus **phone landscape**.
- **Zero horizontal scroll** at any width (`document.documentElement.scrollWidth <= window.innerWidth`). Any container using `vw`/`cqw` must have `min-width: 0`.

### Style that doesn't change (identity)
- Keep the exact palette and proportions (60% Marfil, 25% Noche, 5% Luna…), Cormorant Garamond 500 for headlines, Inter for body, gold only as an accent, and no exclamations.
- Keep the same narrative order and animations on every device: on mobile they **adapt** rather than being removed (animations are only skipped under `prefers-reduced-motion`).

### Typography & spacing
- Fluid `clamp()` sizes: headlines between ~34px (at 360px) and their desktop size; body 16–17px (never `<15px`); labels `>=13px`; line length 45–70 characters.
- Unified section spacing scale (e.g. `clamp(48px, 8vw, 120px)`) instead of fixed px values.

### Hero
- Art stays inside the `1440×880` cover box (`cqw`/`cqh`); on mobile the box centers on the ring (ring and its feet always visible; side lines may crop at edges).
- Mobile hero height: `min(880px, 100svh)` (`svh`, not `vh`, for the iOS Safari bar). Title and final text must never overlap the ring: on narrow screens, text sits above and the ring below.
- Same timeline (`--t`, `--m`, `--r`, `--rl`, `--f`, `--n`). Kicker, title, final text, and CTA centered on mobile.
- Mobile top header: `GALENE` + `Ser fundadora`; `ES·EN` moves into a compact menu if it doesn't fit.

### Section 2 (sentence on the arch)
- Recompute the arch by viewport width. Compute the sentence font size so the text measures ~85% of the arch length (minimum `26px`) and fits on the crown at any width.
- On mobile, travel follows scroll the same way and remains readable when centered.

### Rest of the sections
- Cards and columns stack to a single column below `768px`.
- Founder card: `aspect-ratio: 4/5` on mobile, `max-width: 1040px` on desktop.
- Generations: horizontal `scroll-snap` carousel on mobile or stacked.
- 30,000 nights: life line scales; stage labels that don't fit rotate or alternate above/below, never overlapping.
- Offer: cards stacked on mobile, US/CO toggle on top.
- Gold ribbon arches: recomputed on resize (`ResizeObserver`), lighter on mobile.

### Touch & accessibility
- Touch targets `>= 44×44px`. Form inputs at `>= 16px` (prevents iOS auto-zoom).
- Button left→right gold fill triggers on `:focus-visible` and `:active` (touch), not only `:hover`. Nothing relies on hover to be used or understood.
- Fixed elements pad with `env(safe-area-inset-*)`.

### Mobile performance
- `next/image` with appropriate `sizes`; ring image has explicit `width` and `height` (no CLS).
- Reduce heavy blurs (`filter: blur`, `feGaussianBlur`) on mobile; animate only `transform`/`opacity`/`clip-path` wherever possible; stop `rAF` loops when finished or off-screen.
- **Lighthouse Mobile targets:** Performance `>= 90`, Accessibility `>= 95`, SEO `>= 95`, CLS `< 0.05`.

### CI verification
- Playwright screenshots at **390**, **768**, and **1440** (hero start & end + each section) and a failing assertion if `document.documentElement.scrollWidth > window.innerWidth` at any target width.
- Attach screenshots and the Lighthouse mobile report to every `apps/web` PR checkpoint.
