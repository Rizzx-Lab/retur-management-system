# design-system.md — Visual Design System (RON)

> Companion to `design.md` (UI structure/behavior) and `context.md` (product/architecture). This file is the single source of truth for **visual style**: color, type, spacing, components, states. If a screen's colors, fonts, radii, or shadows don't match what's written here, the screen is wrong, not this file. Update this file the moment a new visual decision is made — don't let it drift from what's actually in the code.

Scope: worker PWA (mobile-first, used 250+ times/day) and the owner/manager dashboard (desktop). One system, two densities — see Section 8.

---

## 1. Brand Basis

Palette and shape language are derived from the RON mark: a house silhouette in two green tones with a small warm accent, paired with a bold wordmark. The gradient in the logo itself is the **only** place a gradient is allowed to appear. Everywhere else in the product, colors are flat, solid fills — see Section 9.

---

## 2. Color

Named tokens only. Never write a raw hex in component code — reference the token (CSS variable / Tailwind theme key / whatever the frontend uses), so a future palette tweak is a one-line change.

### 2.1 Core palette

| Token | Hex | Use |
|---|---|---|
| `--color-primary` | `#2F9179` | Primary actions, active nav item, key headers, focus ring |
| `--color-primary-hover` | `#25795F` | Hover/pressed state of primary elements |
| `--color-primary-tint` | `#E7F4EF` | Selected row background, subtle highlight, chip background |
| `--color-secondary` | `#6BC9AA` | Secondary emphasis, icon accents, chart series 1 |
| `--color-accent` | `#E8916F` | Sparingly: a single highlight per screen — e.g. the low-confidence field indicator, an unread badge. Never used for large surfaces or more than one element at a time. |
| `--color-ink` | `#182420` | Primary text |
| `--color-ink-muted` | `#5C6D67` | Secondary text, timestamps, helper text |
| `--color-ink-faint` | `#94A39E` | Disabled text, placeholder text |
| `--color-surface` | `#FFFFFF` | Cards, sheets, inputs |
| `--color-surface-sunken` | `#F4F7F6` | Page background, sunken wells |
| `--color-border` | `#DCE6E2` | Default border/divider |
| `--color-border-strong` | `#B9CAC4` | Input border on focus-adjacent states, table header rule |

### 2.2 Semantic colors

Separate from brand green so status is never ambiguous next to a green brand color.

| Token | Hex | Use |
|---|---|---|
| `--color-success` | `#2E7D5B` | Saved confirmations, sync success |
| `--color-warning` | `#B8862E` | Low-confidence OCR field, needs-review state |
| `--color-danger` | `#B54A3D` | Delete, destructive confirm, hard failure |
| `--color-danger-tint` | `#F8E9E7` | Background for delete-confirmation sheet only |
| `--color-info` | `#3B7CA6` | Neutral informational banner (rare) |

### 2.3 Worker App Extended Palette (Material Design 3)

Used specifically for Worker PWA to create distinct visual identity from dashboard.

| Token | Hex | Use |
|---|---|---|
| `--color-teal` | `#008080` | Worker app primary accent, FAB button, active states |
| `--color-teal-light` | `rgba(0, 128, 128, 0.1)` | Teal tinted backgrounds |
| `--color-teal-medium` | `rgba(0, 128, 128, 0.3)` | Teal medium backgrounds |

### 2.4 Rules

- Confidence-score highlighting uses `--color-warning` for low confidence and no color (default border) for high confidence. Do not invent a third confidence tier without a decision recorded here.
- `--color-accent` (peach) is a highlight color, not a UI color. If more than one element on a screen uses it, that's a bug.
- Never use pure black (`#000`) or pure white text/background pairings for body copy — always the ink/surface tokens above, which are intentionally warm-tinted to sit next to the green palette without clashing.
- No gradients on buttons, cards, nav bars, or backgrounds. Exception: Login page mesh gradient background uses subtle radial gradients for depth.
- No drop shadows deeper than the elevation scale in Section 6. No glow, no neon, no colored shadows.
- Worker App uses `--color-teal` as primary accent instead of `--color-primary` for visual distinction.

---

## 3. Typography

| Role | Typeface | Why |
|---|---|---|
| Headings / navigation labels / tab labels | **Plus Jakarta Sans** (600/700) | Geometric, rounded terminals echo the rounded house mark; reads as considered rather than a default system stack. |
| Body / forms / tables / buttons | **Inter** (400/500/600) | Built for UI density and small sizes — the worker screen is read at small type, hundreds of times a day, so legibility beats personality here. |
| Codes: receipt no., transit code, package ID | **IBM Plex Mono** (400/500) | Monospace exists for a functional reason: `500-GSK02-03A` and receipt numbers need unambiguous character spacing (0 vs O, 1 vs I) — not decoration. |
| Material Icons | **Material Symbols Outlined** | Used for Worker App UI to match Material Design 3 aesthetic. Single stroke weight, FILL 0 by default. |

### Type scale (mobile-first; dashboard scales up per Section 8)

| Token | Size / line-height | Weight | Use |
|---|---|---|---|
| `--text-display` | 24px / 30px | 700, Plus Jakarta Sans | Screen title (rare on worker UI — space is tight) |
| `--text-heading` | 18px / 24px | 600, Plus Jakarta Sans | Section header, card title |
| `--text-body` | 15px / 22px | 400, Inter | Default body/form text |
| `--text-body-strong` | 15px / 22px | 600, Inter | Emphasized body (receipt no. label, key values) |
| `--text-caption` | 13px / 18px | 400, Inter | Timestamps, subtext, helper text |
| `--text-code` | 14px / 20px | 500, IBM Plex Mono | Codes, IDs |

**Rules:**
- Sentence case everywhere — never Title Case, never ALL CAPS (an ALL CAPS eyebrow/label is a common tell of a templated design; skip it).
- No more than two weights per screen from the same face. Don't reach for 700 and 800 on the same page.
- Line-height is fixed per token above — don't override per-component.

---

## 4. Shape & Spacing

| Token | Value | Use |
|---|---|---|
| `--radius-sm` | 8px | Chips, input fields, small buttons |
| `--radius-md` | 12px | Cards, bottom sheets, the Recent Data card |
| `--radius-lg` | 20px | Full-screen sheets, modals |
| `--radius-pill` | 999px | Scan button (circular), status pills, time badges |

Spacing scale: 4 / 8 / 12 / 16 / 24 / 32px. Every margin/padding in the codebase should resolve to one of these six values — no arbitrary `13px` or `21px` paddings, which is what makes hand-tuned UI look hand-tuned instead of generated-then-eyeballed.

---

## 5. Buttons

One visual language, four roles. No fifth ad-hoc button style gets invented per screen.

| Role | Fill | Text color | Border | Use |
|---|---|---|---|---|
| Primary | `--color-primary` solid | white | none | Save, Confirm, one per screen max |
| Secondary | `--color-surface` | `--color-primary` | 1px `--color-border-strong` | Cancel, Edit, secondary actions |
| Destructive | `--color-danger` solid | white | none | Delete — always behind a confirmation step |
| Ghost / icon-only | transparent | `--color-ink-muted` | none | Nav icons, chevrons, close buttons |

- Height: 44px minimum on worker/mobile (thumb target), 36px allowed on dashboard/desktop dense tables.
- Radius: `--radius-sm` for all buttons except the circular Scan button (`--radius-pill`).
- Pressed state: darken fill 8–10% (use `--color-primary-hover` for primary), no scale/bounce animation — a translate or scale "squish" on tap reads as templated micro-interaction rather than a considered one.
- Disabled state: 40% opacity fill, no color change, cursor/touch feedback removed.
- Never place two primary buttons side by side. If two actions are equally weighted, both are secondary and a decision is made about which one is actually primary.

### 5.1 Worker App FAB (Floating Action Button)

The Worker App scan button uses a distinctive elevated FAB design:

| Property | Value |
|---|---|
| Size | 64px (desktop), 56px (mobile) |
| Background | `--color-teal` (#008080) |
| Border | 4px `--color-surface` |
| Border-radius | 50% (circular) |
| Shadow | `0 8px 20px rgba(0, 128, 128, 0.3), 0 4px 12px rgba(0, 0, 0, 0.1)` |
| Icon size | 32px |
| Icon color | white |
| Hover transform | `scale(1.05)` |
| Active transform | `scale(0.95)` |
| Wrapper position | `top: -20px` (elevated above nav) |

---

## 6. Elevation

Flat by default. Only three levels exist:

| Token | Shadow | Use |
|---|---|---|
| `--elevation-0` | none | Page background, inline cards on `surface-sunken` |
| `--elevation-1` | `0 1px 2px rgba(24,36,32,0.06)` | Resting cards, list rows |
| `--elevation-2` | `0 4px 16px rgba(24,36,32,0.10)` | Bottom sheets, modals, the floating Scan button |

No blurred colored shadows, no "glow" under buttons, no glassmorphism/frosted panels. If a component needs to visually separate from its background, prefer a `--color-border` hairline before reaching for shadow.

---

## 7. Motion

- Tab switches: 150ms cross-fade + 8px slide, no bounce/spring easing.
- Sheet open/close: 200ms ease-out slide from bottom.
- No skeleton shimmer gradient animation — use a flat `--color-surface-sunken` pulse (opacity 100%→70%→100%) instead. A moving light-sweep shimmer is a common generated-UI tell; a plain opacity pulse reads calmer and cleaner.
- No page-load choreography (staggered fade-ins of every card). Content appears once data is ready — see `design.md` Section 6 on skeleton states.
- Respect `prefers-reduced-motion`: fall back to instant state changes.

### 7.1 Worker App Animations

| Animation | Duration | Easing | Use |
|---|---|---|---|
| FAB hover | 150ms | ease-in-out | Scale up to 1.05 |
| FAB active | 150ms | ease-in-out | Scale down to 0.95 |
| User menu dropdown | 150ms | ease-out | Fade in + slide down |
| Live indicator pulse | 2s | infinite | Opacity pulse for real-time sync |
| Brand logo float | 6s | ease-in-out | Subtle vertical bob |
| Shimmer skeleton | 1.5s | linear | Gradient sweep |

---

## 8. Density: Worker (mobile) vs Dashboard (desktop)

Same tokens, two scales — not two different systems.

| Aspect | Worker PWA | Dashboard |
|---|---|---|
| Base body size | 15px | 14px (more data per screen, read at arm's length on a monitor, not thumb-scrolled) |
| Row height (lists) | 56px (touch) | 40px (mouse, dense tables) |
| Primary button height | 44px | 36px |
| Layout | single column, bottom nav | sidebar nav + multi-column grid |
| Icon set | Material Symbols Outlined | Lucide |
| Primary accent | `--color-teal` | `--color-primary` |

---

## 9. Explicit Anti-Patterns (things this system is defined against)

These are call-outs against known "looks like AI generated this" tells. Do not reintroduce them:

- No warm cream background with a high-contrast serif headline and a terracotta/clay accent color.
- No near-black background with a single neon-green or neon-red accent.
- No hairline-heavy "broadsheet" layout with zero border-radius everywhere.
- No emoji anywhere in the UI — not in labels, empty states, toasts, or error messages. Use the icon set (line icons, single weight, no mixed styles) instead.
- No decorative gradients on buttons, headers, cards, or backgrounds. Exception: Login page mesh gradient background uses subtle radial gradients for depth.
- No stock rounded-corner-and-shadow-on-everything "SaaS template" card treatment — cards get a border OR a light shadow, not both, per Section 6.
- No ALL CAPS section eyebrows, no numbered `01 / 02 / 03` markers unless the content is a genuine sequence (e.g. a real 3-step onboarding).
- No exclamation points in system copy ("Saved!", "Oops!"). State what happened, plainly: "Saved." / "Couldn't save — check your connection and try again."

---

## 10. Decisions (resolved)

| Question | Decision |
|---|---|
| Production icon set | **Lucide** (dashboard) / **Material Symbols Outlined** (worker app). Single stroke weight, consistent with the calm line-icon direction in Section 9, no extra maintenance of a custom set. |
| Accent peach (`--color-accent`) scope | **Worker:** stays narrow — low-confidence field flag only, nothing else. **Dashboard:** allowed a bit more room — one highlighted KPI card, an active/hovered chart segment, a notable-change badge. Still never a base fill for large surfaces, still never more than one accent moment per view. |
| Chart color sequence (platform/brand breakdown) | Four categorical series, in order: `--chart-1` = `--color-primary` `#2F9179`, `--chart-2` = `--color-secondary` `#6BC9AA`, `--chart-3` = `#4A7FA6` (muted blue), `--chart-4` = `#8B6BA6` (soft plum). Chosen to stay legible against `--color-warning`/`--color-danger` without hue collision. If a 5th series is ever needed, extend the palette rather than reusing `--color-accent` (that stays a highlight, not a data color). |
| Worker App visual identity | Distinct from dashboard using `--color-teal` (#008080) as primary accent. Material Design 3 aesthetic with card-based layouts, FAB scan button, and bottom navigation. |
| Login page design | Material Design 3 with animated mesh gradient background, floating brand logo, responsive for mobile and desktop. |
| Login page gradient policy | Login page is the **second exception** to the no-gradient rule (after wordmark). Subtle radial mesh gradients create depth without the "gradient everywhere" look. |

---

## 11. Density Note — Worker vs Dashboard, Elaborated

Both share every token above. What differs is *restraint level*, not the palette:

- **Worker PWA:** clean and quick over expressive. Material Design 3 aesthetic with `--color-teal` accent. Card-based layouts with horizontal scrollable date picker. Bottom navigation with prominent FAB scan button. Uses Material Symbols icons. Motion stays within Section 7's limits — it's opened hundreds of times a day, so anything ornamental becomes friction after the first few uses. Should read as considered and professional, not like a bare native OS form — the type scale, spacing, and card treatment in Sections 3–6 already lift it above default native controls without adding decoration.
- **Dashboard:** this is where the system is allowed to feel more crafted — deliberate chart transitions, hover states with the full elevation/motion vocabulary, the wider accent usage above. Still governed by the same anti-patterns in Section 9 — "more polished" never means "more gradients, more shadow, more emoji."

---

## 12. Component Inventory (Worker App)

### 12.1 Date Selector Card
- Background: `--color-surface`
- Border: 1px `--color-border`
- Border-radius: `--radius-lg` (20px)
- Shadow: `0 2px 8px -2px rgba(0, 0, 0, 0.05)`
- Padding: 16px
- Contains: navigation buttons, date info, horizontal day picker

### 12.2 Day Picker
- Horizontal scrollable row
- Each day button: min-width 48px, padding 8px
- Selected state: `--color-teal` background, white text
- Unselected state: `--color-border` border, 40% opacity
- Touch-friendly tap targets

### 12.3 Hourly Timeline
- Section header with "Aktivitas Per Jam" label and total count
- Vertical timeline with time labels on left
- Cards for filled/empty/current hour states

### 12.4 Entry Card (Recent Tab)
- Flex layout with icon, content, and status
- Icon: 48px square, `--color-teal-light` background, `--color-teal` icon
- Time badge: pill-shaped, `--color-teal` text on tinted background
- Courier + receipt code in `--color-ink-muted`
- Status badge with check icon in `--color-success`

### 12.5 User Menu Dropdown
- Positioned in header actions area
- Width: 260px
- Shadow: `--elevation-2`
- Header with user name and role
- Logout button: `--color-danger` text, hover shows danger tint background

### 12.6 Bottom Navigation
- Height: 80px (desktop), 72px (mobile)
- Background: `--color-surface`
- Border-top: 1px `--color-border`
- Shadow: `0 -4px 12px rgba(0, 0, 0, 0.05)`
- Tab labels: 11px, uppercase, `--color-ink-muted`
- Active tab: `--color-teal`

### 12.7 FAB Scan Button
- Size: 64px (desktop), 56px (mobile)
- Background: `--color-teal`
- Border: 4px `--color-surface`
- Shadow: elevated with teal tint
- Position: centered, `-20px` above nav baseline
- Icon: 32px white `qr_code_scanner`

---

## 13. Login Page Design

### 13.1 Layout
- **Mobile:** centered single column with brand above form
- **Desktop (≥768px):** two-column split — brand on left, form on right
- **Desktop (≥1024px):** decorative corner grid visible

### 13.2 Background
- Subtle mesh gradient using radial gradients
- `--color-teal` glow top-right
- `--color-primary` glow bottom-left
- Opacity: 15%

### 13.3 Brand Section
- Animated floating logo (6s ease-in-out vertical bob)
- Logo: 64px square (mobile), scales up to 96px (large desktop)
- Title: 28px → 42px based on viewport
- Badge: "WORKER EDITION" with device icon

### 13.4 Form Card
- Background: `--color-surface`
- Border: 1px `--color-border`
- Border-radius: `--radius-lg`
- Shadow: subtle elevation
- Max-width: 400px (mobile), 440px (large desktop)

### 13.5 Inputs
- Height: 48px
- Left icon: 20px, `--color-border` color
- Focus: `--color-teal` border, 3px tinted ring
- Password toggle: right-aligned icon button

### 13.6 Submit Button
- Height: 52px
- Background: `--color-teal`
- Shadow: teal-tinted elevation
- Hover: darken to #006666
- Active: scale 0.98
- Loading: spinner icon + "Memverifikasi..."

### 13.7 Security Info
- Icon: `shield_person` in `--color-teal`
- Background: teal tinted
- Text: muted ink color

---

*Turunan visual dari logo RON. Update file ini setiap kali ada keputusan warna/tipografi/komponen baru — jangan biarkan keputusan hidup hanya di chat.*

*Last Updated: 2026-07-24*

---

## 14. Dashboard UI Component Standards (2026-07-18)

This section consolidates concrete specifications for all dashboard UI components, derived from STYLE_AUDIT_REPORT.md. All dashboard pages must conform to these specs. See `STYLE_AUDIT_REPORT.md` for the full audit findings and migration rationale.

### 14.1 Buttons

**Primary Button (`.btn-primary`)**
```css
.btn-primary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2); /* 8px */
  padding: 10px 20px;
  font-family: var(--font-body);
  font-size: 14px;
  font-weight: 600;
  background: var(--color-primary);
  color: #fff;
  border: none;
  border-radius: var(--radius-sm); /* 8px */
  cursor: pointer;
  transition: background var(--transition-fast);
  min-height: 40px; /* Dashboard desktop; Worker mobile uses 44px */
}
.btn-primary:hover:not(:disabled) {
  background: var(--color-primary-hover);
}
.btn-primary:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
```

**Secondary Button (`.btn-secondary`)**
```css
.btn-secondary {
  /* Inherits .btn-primary structure */
  background: var(--color-surface);
  color: var(--color-primary);
  border: 1px solid var(--color-border-strong);
}
.btn-secondary:hover:not(:disabled) {
  background: var(--color-primary-tint);
}
```

**Destructive Button (`.btn-danger`)**
```css
.btn-danger {
  /* Inherits .btn-primary structure */
  background: var(--color-danger);
  color: #fff;
  border-color: var(--color-danger);
}
.btn-danger:hover:not(:disabled) {
  background: #9e3f33;
}
```

**Icon Button (`.btn-icon`)**
```css
.btn-icon {
  padding: 8px;
  background: transparent;
  border: none;
  border-radius: var(--radius-sm);
  color: var(--color-ink-muted);
  cursor: pointer;
  transition: all var(--transition-fast);
}
.btn-icon:hover:not(:disabled) {
  background: var(--color-primary-tint);
  color: var(--color-primary);
}
```

**Rules:**
- Never use inline `style={{}}` for button styling. Always use CSS classes.
- Always provide `aria-label` for icon-only buttons (not just `title`).
- Never place two primary buttons side-by-side.

---

### 14.2 Modals/Dialogs

**Overlay**
```css
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: var(--space-4);
}
```

**Modal Container**
```css
.modal {
  background: var(--color-surface);
  border-radius: var(--radius-lg); /* 20px */
  padding: var(--space-6); /* 24px */
  width: 100%;
  max-width: 500px;       /* Forms */
  max-height: 90vh;
  overflow-y: auto;
}

.modal--confirm {
  max-width: 400px;       /* Confirmation dialogs */
  text-align: center;
}
```

**Modal Header**
```css
.modal__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: var(--space-4);
}

.modal__title {
  font-family: var(--font-heading);
  font-size: 20px;
  font-weight: 600;
  color: var(--color-ink);
  margin: 0;
}

.modal__close {
  padding: 4px 8px;
  background: transparent;
  border: none;
  color: var(--color-ink-muted);
  cursor: pointer;
}
.modal__close:hover {
  color: var(--color-ink);
}
```

**Rules:**
- Modal border-radius must be `var(--radius-lg)` (20px), not `16px`.
- Always provide a close button in the header.
- Close button must have `aria-label="Tutup"` or similar.

---

### 14.3 Form Inputs

**Text Input / Select**
```css
.form-input,
.form-select {
  width: 100%;
  padding: var(--space-2) var(--space-3); /* 8px 12px */
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm); /* 8px */
  font-family: var(--font-body);
  font-size: 14px;
  color: var(--color-ink);
  background: var(--color-surface);
  transition: border-color var(--transition-fast), box-shadow var(--transition-fast);
  box-sizing: border-box;
}
.form-input:focus,
.form-select:focus {
  outline: none;
  border-color: var(--color-primary);
  box-shadow: 0 0 0 3px rgba(47, 145, 121, 0.12);
}
```

**Label**
```css
.form-label {
  font-size: var(--text-caption-size); /* 13px */
  font-weight: 600;
  color: var(--color-ink);
  display: block;
  margin-bottom: 4px;
}
.form-label .required {
  color: var(--color-danger);
  margin-left: 2px;
}
```

**Checkbox**
```css
.form-checkbox {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  cursor: pointer;
  font-size: 14px;
  color: var(--color-ink);
}
.form-checkbox input[type="checkbox"] {
  width: 18px;
  height: 18px;
  cursor: pointer;
}
```

**Rules:**
- Never use inline `style={{}}` for inputs. Use CSS classes.
- Use `htmlFor`/`id` pairing for all label-input associations.
- Error states should use `aria-invalid="true"` and `aria-describedby` pointing to the error message.

---

### 14.4 Badges/Tags

**Base Badge**
```css
.badge {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  padding: 4px 12px;
  border-radius: var(--radius-pill); /* 999px */
  font-size: 12px;
  font-weight: 600;
}
```

**Semantic Badge Variants**
```css
/* Success / Active */
.badge--success {
  background: #d1fae5;
  color: #065f46;
}
/* Danger / Error */
.badge--danger {
  background: var(--color-danger-tint); /* #F8E9E7 */
  color: var(--color-danger); /* #B54A3D */
}
/* Warning / Pending */
.badge--warning {
  background: #FEF3C7;
  color: var(--color-warning); /* #B8862E */
}
/* Neutral / Inactive */
.badge--neutral {
  background: var(--color-surface-sunken);
  color: var(--color-ink-muted);
}
```

**Inline status dot** (optional, inside badges):
```css
.badge__dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}
```

**Rules:**
- Never use raw hex colors in badges. Always reference semantic tokens or the token variables above.
- Active/positive states = green (success). Negative/danger states = red (danger). Pending/warning = amber (warning).
- Badge colors must be semantically consistent — if green means "active" on one page, it must mean "active" everywhere.

---

### 14.5 Tables

**Base Table**
```css
.table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}

.table__header {
  background: var(--color-surface-sunken);
  border-bottom: 2px solid var(--color-border-strong);
}

.table__th {
  text-align: left;
  padding: var(--space-3) var(--space-6); /* 12px 24px */
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--color-ink-muted);
}

.table__row {
  border-bottom: 1px solid var(--color-border);
  transition: background var(--transition-fast);
}

.table__row:last-child {
  border-bottom: none;
}

.table__row:hover {
  background: var(--color-primary-tint);
}

.table__td {
  padding: var(--space-3) var(--space-6); /* 12px 24px */
  vertical-align: middle;
  color: var(--color-ink);
}
```

**Table Cell Spacing Standard (Updated 2026-07-24)**

All dashboard tables must use consistent cell padding:

| Element | Vertical Padding | Horizontal Padding | Total |
|---------|-----------------|-------------------|-------|
| `<th>` (header) | 12px (`--space-3`) | 24px (`--space-6`) | `12px 24px` |
| `<td>` (data) | 12px (`--space-3`) | 24px (`--space-6`) | `12px 24px` |
| Table header font-size | 11px | — | — |

**Rationale**: Compact row height (36-40px) allows more data visible per screen. Consistent 24px horizontal padding maintains breathing room for content while keeping rows tight. 11px font-size for headers keeps them readable without dominating visual hierarchy.

**Rules:**
- Always use `border-collapse: collapse`.
- Header bottom border must be `2px solid var(--color-border-strong)`, not `1px`.
- Row hover must use `var(--color-primary-tint)`, not `var(--color-surface-sunken)` or `transparent`.
- Tables should have `<caption>` elements for screen reader accessibility.
- `<th>` elements should have `scope="col"` attributes.
- Font-size for table headers: 11px uppercase, table data: 14px.

---

### 14.6 Cards/Panels

**⚠️ Anti-Pattern Rule (Section 9, repeated here for emphasis):**
Cards get a border OR a shadow, NOT both.

**Card with border (default)**
```css
.card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md); /* 12px */
  padding: var(--space-5); /* 20px */
}

.card--elevated {
  /* Alternative: shadow only (no border) */
  border: none;
  box-shadow: var(--elevation-1);
}
```

**Stat Card**
```css
.stat-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg); /* 20px for stat cards */
  padding: var(--space-5); /* 20px */
  display: flex;
  align-items: center;
  gap: var(--space-5);
  transition: all var(--transition-fast);
}

.stat-card:hover {
  border-color: var(--color-secondary);
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
}

.stat-card__icon {
  width: 48px;
  height: 48px;
  border-radius: var(--radius-md); /* 12px */
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.stat-card__icon--primary {
  background: var(--color-primary-tint);
  color: var(--color-primary);
}
```

**Rules:**
- Never combine `border` AND `box-shadow` on the same card.
- Stat cards may use hover effects (translate + shadow) but only when border is present at rest.
- Padding should be `var(--space-5)` (20px), not `24px`.

---

### 14.7 Pagination

```css
.pagination {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--space-3) var(--space-5);
  background: var(--color-surface-sunken);
  border-top: 1px solid var(--color-border);
}

.pagination__info {
  font-size: 14px;
  color: var(--color-ink-muted);
}

.pagination__controls {
  display: flex;
  align-items: center;
  gap: var(--space-1);
}

.pagination__btn {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm); /* 8px */
  background: transparent;
  color: var(--color-ink);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all var(--transition-fast);
}

.pagination__btn:hover:not(:disabled) {
  background: var(--color-surface);
}

.pagination__btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.pagination__btn--active {
  background: var(--color-primary);
  color: white;
  border-color: var(--color-primary);
}
```

---

### 14.8 Typography Scale (Dashboard)

| Element | Font-family | Size | Weight | Color | Use |
|---------|-------------|------|--------|-------|-----|
| Page title (h1) | `var(--font-heading)` | 30px | 700 | `var(--color-primary)` | Top of every dashboard page |
| Section header (h2) | `var(--font-heading)` | 24px | 600 | `var(--color-ink)` | Card titles, modal titles |
| Card title (h3) | `var(--font-heading)` | 18px | 600 | `var(--color-ink)` | Inner card headings |
| Body text | `var(--font-body)` | 14px | 400 | `var(--color-ink)` | Default text |
| Table header | `var(--font-body)` | 12px | 700 | `var(--color-ink-muted)` | UPPERCASE + letter-spacing |
| Caption/helper | `var(--font-body)` | 13px | 400 | `var(--color-ink-muted)` | Timestamps, subtext |
| Code/mono | `var(--font-mono)` | 14px | 500 | `var(--color-ink)` | Barcodes, IDs |

**Rules:**
- Page titles use `var(--color-primary)` for visual identity anchoring.
- Section/card headers use `var(--color-ink)` to avoid overusing green.
- Never use uppercase labels for body text — only for table headers and eyebrow labels.
- Line-height follows design.md Section 3 scale.

---

### 14.9 Spacing Scale (Dashboard)

Use ONLY these values for all margins and paddings:

| Token | Value | Use |
|-------|-------|-----|
| `var(--space-1)` | 4px | Tight spacing, icon gaps |
| `var(--space-2)` | 8px | Button icon gaps, small form fields |
| `var(--space-3)` | 12px | Form field padding, small gaps |
| `var(--space-4)` | 16px | Default gaps, sidebar padding |
| `var(--space-5)` | 20px | Card padding, section gaps |
| `var(--space-6)` | 24px | Page padding, modal padding |
| `var(--space-8)` | 32px | Large section gaps |

**Grid gap**: Use `var(--space-4)` (16px) between cards in a grid row.  
**Card padding**: Use `var(--space-5)` (20px).  
**Page padding**: Use `var(--space-6)` (24px).  
**Never use `20px` directly** — it is not on the spacing scale. Use `16px` or `24px` instead.

---

### 14.10 Loading States

```css
.spinner {
  width: 20px;
  height: 20px;
  border: 2px solid var(--color-border);
  border-top-color: var(--color-primary);
  border-radius: 50%;
  animation: spin 0.6s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}
```

**Rules:**
- Use the `.spinner` CSS class, not inline `style={{}}` for spinner sizing.
- Never use a shimmer gradient animation (anti-pattern per Section 9).
- Loading states use opacity pulse, not moving light-sweep.

---

### 14.11 Icon Usage (Updated 2026-07-18)

| Context | Icon Set | Notes |
|---------|----------|-------|
| **Dashboard (Atasan)** | **Lucide** | Single stroke weight, consistent with design.md Section 10 |
| **Worker App** | **Material Symbols Outlined** | Per design.md Section 10 |
| **Login Page** | **Material Symbols Outlined** | Material Design 3 aesthetic |

**Rules:**
- Dashboard pages must use Lucide icons. Any page using Material Symbols icons in the dashboard is non-compliant and must be migrated.
- Pages with Material Symbols in dashboard: `EnumMasterView.tsx` (BrandView, PlatformView, EkspedisiView, ShippingView), `OngkirKotaView.tsx`, `UserManagementView.tsx` — these must be migrated to Lucide.
- Never mix icon libraries on the same page.

---

### 14.12 CSS Class Convention

All dashboard components must use **BEM CSS class names** for component-specific styling, not inline `style={{}}` objects.

**Correct**:
```css
.brand-btn { ... }
.brand-btn--primary { ... }
.brand-btn__spinner { ... }
```

**Incorrect**:
```jsx
<button style={{ padding: '10px 20px', background: 'var(--color-primary)' }}>
```

**Rationale**: Inline styles cannot be overridden by CSS (no hover states, no responsive breakpoints, no theme changes). BEM CSS classes in `index.css` or component-level CSS files provide maintainability and consistency.

**Exception**: Dynamic values that change at runtime (e.g., computed widths, dynamic colors from API) may use inline styles, but base component styling must be in CSS.

---

*Last Updated: 2026-07-24 (Section 14.5 - Table cell spacing standard updated: 12px 24px for th/td)*

