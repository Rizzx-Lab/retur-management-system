# UI Styling Consistency Audit Report

**Date**: 2026-07-18  
**Scope**: Frontend Dashboard (Atasan) — all pages/components under `frontend/src/`  
**Reference**: `design.md` (existing design system)

---

## Executive Summary

The dashboard was updated page-by-page by a collaborator, resulting in two distinct visual languages that coexist across different views:

1. **"StackBlitz" style** — inline styles, Lucide icons, `rgba(0,0,0,0.5)` modal overlay, `box-shadow` + border on cards
2. **"Stitch" style** — BEM CSS classes (`.brand-*`, `.platform-*`, etc.), Material Symbols icons, standard `rgba(0,0,0,0.5)` overlay

All nine dashboard pages, plus shared components, were examined. Nine categories of inconsistency were identified across buttons, modals, form inputs, badges, tables, cards, typography, spacing, and icons.

---

## 1. Buttons

### Variants Found

| Variant | Approach | Padding | Border-radius | Font-size | Font-weight | Files |
|---------|----------|---------|--------------|-----------|-------------|-------|
| **A (Inline)** | `style={{}}` | `8px 16px` / `10px 20px` / `10px 24px` | `8px` | `14px` | `500` / `600` | `MasterProdukView.tsx`, `TabelKodeView.tsx`, `PaketReturView.tsx`, `DashboardOverview.tsx` |
| **B (BEM CSS)** | `.brand-btn`, `.platform-btn`, `.ekspedisi-btn`, `.shipping-btn` | `10px 20px` | `var(--radius-sm)` (8px) | `14px` | `600` | `EnumMasterView.tsx` (BrandView, PlatformView, EkspedisiView, ShippingView), `OngkirKotaView.tsx`, `UserManagementView.tsx` |
| **C (Standard)** | `.btn` (index.css) | `12px 20px` | `8px` | `15px` | `600` | `QtyConfirmModal.tsx`, shared components |

### Key Differences
- **Padding**: Variants A and B use `10px 20px`; Variant C uses `12px 20px`
- **Font-size**: Variant C uses `15px` vs `14px` for A and B
- **Min-height**: Variant C enforces `44px`; Variants A and B do not specify
- **Hover behavior**: Variant A uses JS `onMouseEnter`/`onMouseLeave` to change background; Variants B and C use CSS `:hover`
- **Disabled opacity**: Variant A uses `0.6`; Variant C uses `0.4`

### Accessibility Notes
- **Variant A**: No `aria-label` on icon-only buttons in `MasterProdukView.tsx` (lines 468–500) — edit/delete buttons have `title` attributes but no `aria-label`
- No button uses `focus-visible` outline consistently

### Recommended Standard

**Adopt Variant B (BEM CSS classes)** as the standard. It is already used across the majority of redesigned pages (6 of 9 pages) and provides maintainable CSS over inline styles.

```css
/* Standard button (add to index.css) */
.btn-standard {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  padding: 10px 20px;
  border-radius: var(--radius-sm); /* 8px */
  font-family: var(--font-body);
  font-size: 14px;
  font-weight: 600;
  border: none;
  cursor: pointer;
  transition: background var(--transition-fast);
  min-height: 40px; /* Dashboard desktop - lighter than mobile's 44px */
}
```

### Migration Scope
- **4 files** need updates to adopt BEM class approach: `MasterProdukView.tsx`, `TabelKodeView.tsx`, `PaketReturView.tsx`, `DashboardOverview.tsx`

---

## 2. Modals/Dialogs

### Variants Found

| Variant | Approach | Overlay | Modal border-radius | Padding | Max-width | Files |
|---------|----------|---------|-------------------|---------|-----------|-------|
| **A (Inline)** | `style={{}}` | `rgba(0, 0, 0, 0.5)` | `16px` | `24px` | `400px` / `520px` / `720px` | `MasterProdukView.tsx`, `TabelKodeView.tsx`, `PaketReturView.tsx` |
| **B (BEM CSS)** | `.brand-modal`, `.platform-modal`, etc. | `rgba(0, 0, 0, 0.5)` | `var(--radius-lg)` (20px) | `var(--space-6)` (24px) | `500px` | `EnumMasterView.tsx`, `OngkirKotaView.tsx`, `UserManagementView.tsx` |
| **C (Standard)** | `.modal-overlay` | `rgba(0, 0, 0, 0.5)` | Not specified | Not specified | Not specified | `QtyConfirmModal.tsx` |

### Key Differences
- **Border-radius**: Variant A uses `16px`; Variant B uses `20px` (`--radius-lg`). The design system specifies `20px` for modals.
- **Max-width**: Varied from `400px` (delete confirm) to `720px` (detail modal). No consistent pattern.
- **Close button placement**: Variant A places close button inline with header; Variant B places it in the header with a dedicated `__close` element
- **Confirmation modal**: Variant A uses `maxWidth: '400px'` and a simpler structure; Variant B uses `.brand-modal--confirm` modifier

### Recommended Standard

**Adopt Variant B CSS classes** (`--radius-lg` = 20px border-radius, `--space-6` = 24px padding, `max-width: 500px`) as the standard, with these conventions:

- **Overlay**: `rgba(0, 0, 0, 0.5)` — consistent across all variants, keep as-is
- **Modal border-radius**: `var(--radius-lg)` (20px) per design.md Section 4
- **Padding**: `var(--space-6)` (24px)
- **Max-width**: `500px` for forms, `400px` for confirm dialogs
- **Close button**: Always in header, right-aligned, icon-only with `aria-label`

### Migration Scope
- **3 files** using inline modal styles: `MasterProdukView.tsx`, `TabelKodeView.tsx`, `PaketReturView.tsx`

---

## 3. Form Inputs

### Variants Found

| Variant | Approach | Padding | Border-radius | Font-size | Focus ring | Files |
|---------|----------|---------|--------------|-----------|------------|-------|
| **A (Inline)** | `style={{}}` | `10px 14px` | `8px` | `14px` | `border-color: primary` (JS toggle) | `MasterProdukView.tsx`, `TabelKodeView.tsx`, `PaketReturView.tsx` |
| **B (BEM CSS)** | `.brand-form-input` | `var(--space-2) var(--space-3)` (8px 12px) | `var(--radius-sm)` (8px) | `14px` | `box-shadow: 0 0 0 3px rgba(47,145,121,0.12)` | `EnumMasterView.tsx`, `OngkirKotaView.tsx`, `UserManagementView.tsx` |
| **C (Standard)** | `.dash-form-input` | `var(--space-2) var(--space-3)` (8px 12px) | `var(--radius-sm)` (8px) | `14px` | `box-shadow` (same) | `index.css` (legacy) |

### Key Differences
- **Padding**: Variant A uses larger `10px 14px`; Variants B and C use `8px 12px`
- **Focus ring**: Variant A uses JS to toggle `border-color`; Variant B uses CSS `box-shadow` on `:focus`
- **Select styling**: All variants use `appearance: none` with custom dropdown arrow

### Accessibility Notes
- No input has explicit `aria-invalid` or `aria-describedby` for error states
- Label-to-input association via `htmlFor`/`id` is present but not consistently checked

### Recommended Standard

**Adopt Variant B CSS approach** with the following specs, which already matches the design token system:

```css
/* Standard form input */
.form-input {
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

.form-input:focus {
  outline: none;
  border-color: var(--color-primary);
  box-shadow: 0 0 0 3px rgba(47, 145, 121, 0.12);
}
```

### Migration Scope
- **3 files** using inline input styles: `MasterProdukView.tsx`, `TabelKodeView.tsx`, `PaketReturView.tsx`

---

## 4. Badges/Tags

### Variants Found

| Variant | Approach | Border-radius | Font-size | Weight | Files |
|---------|----------|-------------|-----------|--------|-------|
| **A (Inline pill)** | `style={{}}` | `999px` | `11px` / `12px` | `700` | `MasterProdukView.tsx` (status), `TabelKodeView.tsx` (status + platform), `PaketReturView.tsx` |
| **B (Inline rounded)** | `style={{}}` | `4px` / `8px` | `10px` / `11px` | `600` / `700` | `DashboardOverview.tsx`, `PaketReturView.tsx` (low-confidence tag) |
| **C (BEM CSS)** | `.brand-badge`, `.shipping-status-badge` | `999px` (pill) | `12px` | `500` | `EnumMasterView.tsx`, `OngkirKotaView.tsx` |
| **D (Standard)** | `.confidence-badge` (index.css) | `var(--radius-pill)` (999px) | `var(--text-caption-size)` (13px) | `600` | `ConfidenceBadge.tsx` |

### Key Differences
- **Status badge colors**: No semantic consistency. Active status uses `#d1fae5` + `#065f46` (green) in some places, `rgba(47,145,121,0.1)` + `var(--color-primary)` in others
- **Inactive status**: Some use `#f3f4f6` + `#6b7280`; others use `var(--color-surface-sunken)` + `var(--color-ink-muted)`
- **Danger badges**: `PaketReturView.tsx` uses `#fee2e2` + `#991b1b`; other files use `var(--color-danger-tint)` + `var(--color-danger)`

### Recommended Standard

**Establish semantic color tokens** for status badges (not raw hex values):

```css
/* Status badge tokens */
.badge--success { background: var(--color-success-tint); color: var(--color-success); }
.badge--danger { background: var(--color-danger-tint); color: var(--color-danger); }
.badge--warning { background: var(--color-warning-tint); color: var(--color-warning); }
.badge--neutral { background: var(--color-surface-sunken); color: var(--color-ink-muted); }

/* Badge base */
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

### Migration Scope
- **5 files** need badge standardization: `MasterProdukView.tsx`, `TabelKodeView.tsx`, `PaketReturView.tsx`, `DashboardOverview.tsx`, `EnumMasterView.tsx`

---

## 5. Tables

### Variants Found

| Variant | Approach | Row height | Header padding | Body padding | Header border | Row hover | Files |
|---------|----------|-----------|----------------|--------------|---------------|-----------|-------|
| **A (Legacy CSS)** | `.dash-table` (index.css) | `40px` | `8px 12px` | `8px 12px` | `2px solid var(--color-border-strong)` | `var(--color-primary-tint)` | Legacy pages (not fully migrated) |
| **B (Inline)** | `style={{}}` | Not set | `12px 24px` or `16px 24px` | `12px 24px` or `16px 24px` | `1px solid var(--color-border)` | `var(--color-surface-sunken)` or `transparent` | `MasterProdukView.tsx`, `TabelKodeView.tsx`, `PaketReturView.tsx`, `DashboardOverview.tsx` |
| **C (BEM CSS)** | `.brand-table`, `.shipping-table`, `.ongkir-table` | Not set | `16px 20px` | `16px 20px` | `1px solid var(--color-border)` | `var(--color-primary-tint)` | `EnumMasterView.tsx`, `OngkirKotaView.tsx` |

### Key Differences
- **Row dividers**: Most tables have `border-bottom` on rows. Some have `border-bottom: none` on last row; others don't handle this
- **Header style**: Legacy `.dash-table` uses `2px solid var(--color-border-strong)` bottom border; inline/BEM variants use `1px solid var(--color-border)`
- **Text transform**: All tables use `uppercase` for headers — consistent
- **Hover**: Variant A uses `var(--color-primary-tint)`; Variant B uses `var(--color-surface-sunken)` or transparent

### Accessibility Notes
- Tables have no `scope` attributes on `<th>` elements
- No `caption` element for screen reader table descriptions

### Recommended Standard

**Adopt Variant C (BEM CSS) approach** with these specifications:

```css
/* Standard table */
.table { width: 100%; border-collapse: collapse; font-size: 14px; }
.table__header { background: var(--color-surface-sunken); border-bottom: 2px solid var(--color-border-strong); }
.table__th { text-align: left; padding: var(--space-4) var(--space-5); font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: var(--color-ink-muted); }
.table__row { border-bottom: 1px solid var(--color-border); transition: background var(--transition-fast); }
.table__row:last-child { border-bottom: none; }
.table__row:hover { background: var(--color-primary-tint); }
.table__td { padding: var(--space-3) var(--space-5); vertical-align: middle; }
```

### Migration Scope
- **4 files** need table standardization: `MasterProdukView.tsx`, `TabelKodeView.tsx`, `PaketReturView.tsx`, `DashboardOverview.tsx`

---

## 6. Cards/Panels

### Variants Found

| Variant | Approach | Border | Border-radius | Shadow | Padding | Files |
|---------|----------|--------|--------------|--------|---------|-------|
| **A (Legacy CSS)** | `.dash-card` | `1px solid var(--color-border)` | `var(--radius-md)` (12px) | none | `var(--space-4)` (16px) | Legacy (not fully migrated) |
| **B (Inline)** | `style={{}}` | `1px solid var(--color-border)` | `12px` | `0 2px 4px rgba(0,0,0,0.04)` | `20px` / `24px` | `MasterProdukView.tsx`, `TabelKodeView.tsx`, `PaketReturView.tsx`, `DashboardOverview.tsx` |
| **C (BEM CSS)** | `.brand-stat-card` | `1px solid var(--color-border)` | `var(--radius-lg)` (20px) | `0 1px 3px rgba(0,0,0,0.04)` | `var(--space-5)` (20px) | `EnumMasterView.tsx`, `OngkirKotaView.tsx` |
| **D (Inline hover)** | `style={{}}` + hover JS | Same as B | `12px` | `0 4px 12px rgba(0,0,0,0.08)` on hover | `24px` | `MasterProdukView.tsx`, `TabelKodeView.tsx` stats cards |

### Key Differences
- **Border AND shadow**: Variant B and D use both `border` and `box-shadow`, which design.md Section 9 explicitly calls out as a "SaaS template" anti-pattern. Variant A uses border only.
- **Border-radius**: Variant B uses `12px`; Variant C uses `20px`
- **Padding**: `20px` vs `24px` (Variant B)
- **Hover effect**: Variant D adds shadow on hover via JS; Variant C adds CSS hover with `transform: translateY(-2px)` and shadow

### Recommended Standard

**Adopt border-only OR shadow-only** (not both), per design.md Section 9 anti-pattern:

```css
/* Standard card — use EITHER border OR shadow, not both */
.card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md); /* 12px */
  padding: var(--space-5); /* 20px */
  margin-bottom: var(--space-4);
}

.card--elevated {
  border: none;
  box-shadow: var(--elevation-1);
}
```

**This is a clear usability issue** — design.md Section 9 explicitly says: "cards get a border OR a light shadow, not both."

### Migration Scope
- **4 files** using border+shadow: `MasterProdukView.tsx`, `TabelKodeView.tsx`, `PaketReturView.tsx`, `DashboardOverview.tsx`

---

## 7. Typography

### Variants Found

| Element | Approach | Font-family | Font-size | Font-weight | Color | Files |
|---------|----------|-------------|-----------|-------------|-------|-------|
| **Page title** | Inline / CSS | `var(--font-heading)` | `24px` / `30px` | `700` | `var(--color-primary)` / `var(--color-ink)` | All pages |
| **Section header** | Inline / CSS | `var(--font-heading)` | `18px` | `600` | `var(--color-primary)` / `var(--color-ink)` | All pages |
| **Body text** | Inline / CSS | `var(--font-body)` | `14px` / `15px` / `16px` | `400` / `500` | `var(--color-ink)` / `var(--color-ink-muted)` | All pages |
| **Table headers** | Inline / CSS | `var(--font-body)` | `12px` | `700` | `var(--color-ink-muted)` | All tables |
| **Code/mono** | Inline / CSS | `monospace` / `var(--font-mono)` | `12px` / `14px` | `400` / `500` | Various | All pages |

### Key Differences
- **Page title size**: Some pages use `30px`, others use `24px`. No consistent pattern.
- **Subtitle/tagline color**: `var(--color-ink-muted)` in most places, but `DashboardOverview.tsx` mixes English subtitles with different spacing
- **Label style**: Most use uppercase + `letter-spacing: 0.05em` for labels — consistent

### Recommended Standard

**Adopt consistent heading sizes** based on hierarchy:

| Element | Font-size | Font-weight | Color | Line-height |
|---------|-----------|-------------|-------|-------------|
| Page title (h1) | `30px` | `700` | `var(--color-primary)` | 1.2 |
| Section header (h2) | `24px` | `600` | `var(--color-ink)` | 1.3 |
| Card title (h3) | `18px` | `600` | `var(--color-ink)` | 1.3 |
| Body text | `14px` | `400` | `var(--color-ink)` | 1.5 |

### Migration Scope
- **Low** — typography is mostly consistent; only minor size adjustments needed across ~6 files

---

## 8. Spacing/Layout

### Variants Found

| Aspect | Approach | Value | Files |
|--------|----------|-------|-------|
| **Page container padding** | Inline | `padding: '24px'` | `MasterProdukView.tsx`, `TabelKodeView.tsx`, `PaketReturView.tsx`, `DashboardOverview.tsx` |
| **Page container padding** | CSS class `.dash-master` | `padding: var(--space-6)` (24px) | `EnumMasterView.tsx`, `OngkirKotaView.tsx`, `UserManagementView.tsx` |
| **Section gap** | Inline | `gap: '20px'` / `gap: '24px'` / `gap: '32px'` | Various |
| **Card gap in grid** | Inline | `gap: '20px'` / `gap: '24px'` | Various |
| **Stat card padding** | Inline / CSS | `20px` / `24px` | Various |
| **Modal padding** | Inline / CSS | `24px` | All modals — consistent |

### Key Differences
- **Grid gap**: Most pages use `20px` or `24px`. Design.md specifies 4/8/12/16/24/32px scale — `20px` is NOT on the scale
- **Spacing token usage**: Pages using BEM CSS classes reference design tokens (`var(--space-4)`, `var(--space-6)`); inline pages use raw numbers (`24px`, `32px`)

### Recommended Standard

**Adopt design token spacing scale** strictly (design.md Section 4):
- `4px` / `8px` / `12px` / `16px` / `24px` / `32px` — no intermediate values
- Replace `20px` gaps with `16px` or `24px`
- Use `var(--space-N)` variables instead of raw numbers

```css
/* Standard layout container */
.page-container {
  padding: var(--space-6); /* 24px */
  max-width: 1400px;
  margin: 0 auto;
}

.grid-cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: var(--space-4); /* 16px — not 20px */
}
```

### Migration Scope
- **6 files** using raw `20px` gaps that should use `16px` or `24px`

---

## 9. Other Elements

### 9.1 Icons — Lucide vs Material Symbols

| Icon Set | Pages | Status |
|----------|-------|--------|
| **Lucide** | `MasterProdukView.tsx`, `TabelKodeView.tsx`, `PaketReturView.tsx`, `DashboardOverview.tsx`, `Login.tsx` | ✅ Intentionally different per design.md (dashboard uses Lucide) |
| **Material Symbols** | `EnumMasterView.tsx` (BrandView, PlatformView, etc.), `OngkirKotaView.tsx`, `UserManagementView.tsx` | ⚠️ Inconsistent within dashboard — these pages use Material Symbols while other dashboard pages use Lucide |

**This is inconsistent** — design.md Section 10 specifies Lucide for dashboard, Material Symbols for worker app. Pages using Material Symbols in the dashboard should be updated to Lucide.

### 9.2 Pagination

| Approach | Button size | Active state | Files |
|----------|-------------|-------------|-------|
| Inline | `32px × 32px` | `var(--color-primary)` bg, white text | `MasterProdukView.tsx`, `TabelKodeView.tsx`, `PaketReturView.tsx` |
| BEM CSS | `32px × 32px` | Same pattern | `EnumMasterView.tsx`, `OngkirKotaView.tsx`, `UserManagementView.tsx` |

**Consistent** — both approaches use the same dimensions and colors. No change needed.

### 9.3 Loading Spinners

| Approach | Size | Border | Files |
|----------|------|--------|-------|
| Inline | `24px` / `32px` | Various | Various |
| CSS class `.spinner` | `20px` | `2px solid var(--color-border)`, `border-top-color: var(--color-primary)` | All pages using `.spinner` class |
| CSS class `.brand-pagination__btn** | N/A | N/A | Pagination buttons |

**Mostly consistent** — the `.spinner` CSS class in index.css is widely used. Inline `style={{ width: '32px', height: '32px' }}` variants exist but are less maintainable.

---

## Summary: Recommended Standards Per Category

| Category | Recommended Standard | Dominant Variant? | Migration Files |
|----------|---------------------|------------------|----------------|
| **Buttons** | BEM CSS class (`.btn-standard`), `padding: 10px 20px`, `border-radius: 8px`, `font-size: 14px`, `font-weight: 600` | Yes (6/9 pages) | 4 files |
| **Modals** | BEM CSS class, `border-radius: var(--radius-lg)` (20px), `padding: 24px`, `max-width: 500px` | Yes (6/9 pages) | 3 files |
| **Form inputs** | BEM CSS class, `padding: 8px 12px`, `border-radius: 8px`, CSS focus ring | Yes (6/9 pages) | 3 files |
| **Badges** | New `.badge` + semantic color tokens (`.badge--success`, `.badge--danger`, etc.) | No (fragmented) | 5 files |
| **Tables** | BEM CSS class `.table`, `border-collapse`, `border-bottom` dividers, `var(--color-primary-tint)` hover | Yes (3/9 pages) | 4 files |
| **Cards** | Border OR shadow (not both), `border-radius: 12px`, `padding: 20px` | No (conflicted) | 4 files |
| **Typography** | `h1: 30px/700`, `h2: 24px/600`, `h3: 18px/600` | Mostly yes | Minor fixes |
| **Spacing** | Design token scale only (4/8/12/16/24/32px), no `20px` | No (20px used widely) | 6 files |
| **Icons** | Lucide for dashboard, Material Symbols for worker app | Partial | 3 files (switch to Lucide) |

---

## Accessibility Issues Flagged

1. **Icon-only buttons lack `aria-label`** — `MasterProdukView.tsx` edit/delete buttons have `title` attributes but no `aria-label` for screen readers
2. **No `scope` attributes on `<th>` elements** — all tables use `<th>` without `scope="col"`
3. **No `caption` elements on tables** — no screen-reader-accessible table descriptions
4. **Focus states not consistently visible** — buttons in inline-styled pages lack `focus-visible` outlines
5. **Form error states lack `aria-invalid` and `aria-describedby`** — form validation errors are visual only

---

## Migration Scope Summary

| Scope Level | Files | Effort |
|-------------|-------|--------|
| **High** (border+shadow on cards, icon library) | 4 files | ~2-3 hours each |
| **Medium** (buttons, modals, inputs to CSS) | 3-4 files | ~1-2 hours each |
| **Low** (typography minor fixes, spacing tokenization) | 6 files | ~30min-1hr each |
| **New components needed** (badge system) | Shared | ~1 hour |

**Total estimated migration**: 6-8 pages, ~8-12 hours of refactoring work.
