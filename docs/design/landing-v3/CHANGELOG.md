# Landing v3 — design updates

Each update is applied **on top of** the previous one. `LandingV3.reference.html` always holds the latest
approved version; this file says what changed so only the delta needs to be built.
Rules from `README.md`, `docs/brand/brand.md`, `docs/security.md` and the Responsive rule in `AGENTS.md` still apply.

---

## Update 1 — 2026-11-30

### 1.1 Section 2 ("one sentence"): the sentence rides the gold arch
- The sentence **"El miedo no te deja dormir. La calma, sí."** is no longer a normal paragraph. It is drawn as SVG
  text on a `<textPath>` that follows the **center line of the gold ribbon arch** of this section
  (the arch is the same ribbon geometry as the rest of the page: `cx = W/2`, `rx = W*0.54`,
  `base = sectionTop + h*0.97`, `ry = min(h*0.7, rx*0.62)`, band thickness `34 + 46*sin(θ)^0.6`;
  the text path is the midpoint between the outer and inner edges).
- `text-anchor="middle"`, `dominant-baseline="middle"`, Cormorant Garamond 500, Noche `#1F2340`.
  Font size: on desktop `clamp(38px, 4vw, 60px)`; per the Responsive rule, compute it so the text length is
  ~85% of the arch length (min 26px).
- **It travels along the arch with scroll**: `startOffset` goes from ~10% (section entering from below) →
  **50% (section centered: the sentence sits on the crown, readable)** → ~90% (section leaving).
  Mapping: `c = clamp((vh - rect.top) / (vh + rect.height))`, `u = 2c - 1`,
  `offset = 50 + 40 * sign(u) * |u|^1.8` (lingers at the crown). Smoothed each frame with factor 0.08.
- Read the section position **every frame from getBoundingClientRect** (no reliance on scroll events),
  and **skip the work when the section is off screen** (±200px).
- Keep a visually hidden `<h2>` with the same sentence for SEO and screen readers; the SVG is `aria-hidden`.
- The small line "A las 4am te dijeron que dormir poco te quita años." sits **inside the arch, under the
  crown** (top ≈ 60% of the section), centered, Inter 16px, Marea `#5A6B7E`.
- Section height: **420px** (fixed), pulled up **-40px** toward the dawn band.

### 1.2 A barely-visible glint on the arch
- One tiny point of light (white core 1.4px + soft gold radial halo r≈9px, opacity ~0.6) crosses the
  **inner edge** of that arch, left → right, every **11 s**, ease in-out, fading in/out over the first/last 15%.
  **No trail, no stripe.** It should be almost imperceptible. Hidden with prefers-reduced-motion.

### 1.3 Performance (important)
- The moving sentence and the glint live in their **own small SVG layer sized to that section**
  (positioned absolutely at the section's top), **not** in the full-page ribbon SVG. Animating inside a
  page-tall SVG made scrolling stutter.
- The hero's rAF loop **stops** when the intro finishes; "Ver de nuevo" restarts it.

### 1.4 Spacing
- Dawn band after the hero: **280px** (was 360px).

### 1.5 Founder card (section 3)
- No longer full-bleed: **max-width 1040px, centered, height 600px** on desktop (mobile: aspect-ratio 4/5),
  radius 28px, section padding `0 24px 96px`, so more of the Marfil background and the gold arch shows.
- Quote size: `clamp(32px, 3.6vw, 52px)`.
