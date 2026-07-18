# Phase 2 Report: Button & Modal BEM Migration

**Date**: 2026-07-18
**Scope**: Button and Modal styling mechanism migration (inline `style={{}}` → BEM CSS classes) + spec correction (border-radius/padding conforming to design-system.md)
**Status**: ✅ Complete

---

## 1. Recovery from Interrupted Session

### Problem Found
`npm run build` failed with three TypeScript/JSX errors in `PaketReturView.tsx`:
- `TS17015: Expected corresponding closing tag for JSX fragment` (line 1044)
- `TS1382: Unexpected token. Did you mean '{>'}' or '&gt;'?` (line 1044)
- `TS1381: Unexpected token. Did you mean `{'}'}` or `&rbrace;`?` (line 1045)

### Root Cause
The previous session had replaced `</>` (fragment closing tag) with `</div>` at line ~1044, but the corresponding opening `<>` at line ~831 was never replaced. This left a dangling opening fragment with a `</div>` closing tag — a JSX structural mismatch.

### Recovery Action
**Direct structural fix** — replaced the unmatched `<>` at line 831 with `<div>` to match the `</div>` that had been placed at the end of the pagination section. This was the minimal fix that preserved all BEM migration work already done in the file.

### Secondary Fixes Applied
Two additional issues in `PaketReturView.tsx` were found and fixed during the same session:
1. **Duplicate className**: `className="paket-btn-icon paket-btn-icon"` → `className="paket-btn-icon"` (line ~1003)
2. **Modal overlay/container**: DetailModal still used inline styles for the overlay (`position: fixed`, `rgba(0,0,0,0.5)`, etc.) and container (`borderRadius: '16px'`, `padding: '24px'`) — both migrated to `.paket-modal-overlay` and `.paket-modal` CSS classes respectively
3. **Modal header**: `div` with inline flex styles replaced with `className="paket-modal__header"`; `h2` with inline typography styles replaced with `className="paket-modal__title"`

---

## 2. Button Migration Table

### MasterProdukView.tsx
| Line | Description | Role | Class Applied |
|------|-------------|------|---------------|
| 314 | "Tambah" — create product | Primary | `.masterproduk-btn .masterproduk-btn--primary` |
| 339 | "Tambah" in filter bar | Primary | `.masterproduk-btn .masterproduk-btn--primary` |
| 434 | Edit icon in table row | Icon-only | `.masterproduk-btn-icon` |
| 442 | Delete/trash icon in table row | Icon-only | `.masterproduk-btn-icon` |
| 465 | Pagination prev | Pagination | `.masterproduk-pagination__btn` |
| 475 | Pagination next | Pagination | `.masterproduk-pagination__btn` |
| 519 | Modal close (X) | Icon-only | `.masterproduk-modal__close` |
| 661 | "Batal" in create/edit form | Secondary | `.masterproduk-btn .masterproduk-btn--secondary` |
| 668 | "Simpan" in create/edit form | Primary | `.masterproduk-btn .masterproduk-btn--primary` |
| 697 | "Batal" in delete confirm | Secondary | `.masterproduk-btn .masterproduk-btn--secondary` |
| 703 | "Ya, Hapus" in delete confirm | Destructive | `.masterproduk-btn .masterproduk-btn--danger` |

**Note**: All buttons were already migrated per `git diff` — this file was confirmed complete and build-passing at the start of this session.

### TabelKodeView.tsx
| Line | Description | Role | Class Applied |
|------|-------------|------|---------------|
| 226 | "Tambah Data" | Primary | `.tabelkode-btn .tabelkode-btn--primary` |
| 528 | Edit icon in table row | Icon-only | `.tabelkode-btn-icon` |
| 536 | Delete/trash icon in table row | Icon-only | `.tabelkode-btn-icon` |
| 559 | Pagination prev | Pagination | `.tabelkode-pagination__btn` |
| 570 | Pagination page 2 | Pagination | `.tabelkode-pagination__btn` |
| 580 | Pagination last page "..." | Pagination | `.tabelkode-pagination__btn` |
| 588 | Pagination next | Pagination | `.tabelkode-pagination__btn` |
| 609 | Modal close (X) | Icon-only | `.tabelkode-modal__close` |
| 742 | "Batal" in create/edit form | Secondary | `.tabelkode-btn .tabelkode-btn--secondary` |
| 749 | "Simpan" in create/edit form | Primary | `.tabelkode-btn .tabelkode-btn--primary` |
| 778 | "Batal" in delete confirm | Secondary | `.tabelkode-btn .tabelkode-btn--secondary` |
| 784 | "Ya, Hapus" in delete confirm | Destructive | `.tabelkode-btn .tabelkode-btn--danger` |

**Note**: All buttons were already migrated per `git diff` — this file was confirmed complete and build-passing at the start of this session.

### PaketReturView.tsx
| Line | Description | Role | Class Applied |
|------|-------------|------|---------------|
| 191 | Modal close (X) in DetailModal | Icon-only | `.paket-modal__close` (aria-label="Tutup" ✅) |
| 768 | Search/filter button | Primary | `.paket-btn .paket-btn--primary` |
| 781 | "Reset Filter" | Secondary | `.paket-btn .paket-btn--secondary` |
| 987 | Eye icon "Lihat detail paket" in table row | Icon-only | `.paket-btn-icon` (aria-label="Lihat detail paket" ✅) |
| 1009 | Pagination prev | Pagination | `.paket-pagination__btn` |
| 1019 | Pagination next | Pagination | `.paket-pagination__btn` |

**Pre-existing migrated** (verified, no changes needed):
- Filter search button (line ~785)
- Reset filter button (line ~798)
- Table row action button (line ~1003)

### DashboardOverview.tsx — NEW MIGRATION (this session)
| Line | Description | Role | Class Applied |
|------|-------------|------|---------------|
| 158 | Date selector button (Kalender + date) | Secondary | `.dashboard-btn .dashboard-btn--secondary` |
| 162 | "Ekspor Laporan" — export PDF | Primary | `.dashboard-btn .dashboard-btn--primary` |
| 390 | "Sync Sekarang" — Google Sheets sync | Primary | `.dashboard-btn .dashboard-btn--primary` (`:disabled` via CSS) |
| 489 | Period toggle "Harian" | Ghost/tab | `.dashboard-btn .dashboard-btn--ghost` |
| 489 | Period toggle "Mingguan" | Ghost/tab (active) | `.dashboard-btn .dashboard-btn--ghost .dashboard-btn--active` |
| 489 | Period toggle "Bulanan" | Ghost/tab | `.dashboard-btn .dashboard-btn--ghost` |
| 489 | MoreVertical icon button | Icon-only | `.dashboard-btn-icon` (aria-label="Opsi lainnya" ✅) |
| 620 | Pagination prev (disabled) | Pagination | `.dashboard-pagination__btn` |
| 623 | Pagination next (disabled) | Pagination | `.dashboard-pagination__btn` |

---

## 3. Modal Migration Table

### MasterProdukView.tsx
| Element | Previous | Corrected | Applied |
|---------|----------|-----------|---------|
| Overlay | Already `.masterproduk-modal-overlay` ✅ | — | — |
| Container | Already `.masterproduk-modal` ✅ | — | — |
| Border-radius | 16px (inline) | 20px via CSS `.masterproduk-modal` → `var(--radius-lg)` ✅ | Already correct |
| Close button | Already `.masterproduk-modal__close` with `aria-label="Tutup"` ✅ | — | — |

### TabelKodeView.tsx
| Element | Previous | Corrected | Applied |
|---------|----------|-----------|---------|
| Overlay | Already `.tabelkode-modal-overlay` ✅ | — | — |
| Container | Already `.tabelkode-modal` ✅ | — | — |
| Border-radius | 16px (inline) | 20px via CSS `.tabelkode-modal` → `var(--radius-lg)` ✅ | Already correct |
| Close button | Already `.tabelkode-modal__close` with `aria-label="Tutup"` ✅ | — | — |

### PaketReturView.tsx
| Element | Previous | Corrected | Applied |
|---------|----------|-----------|---------|
| Overlay | Inline `position: fixed, inset: 0, rgba(0,0,0,0.5), z-index: 1000` | `.paket-modal-overlay` | **Fixed this session** |
| Container | Inline `borderRadius: '16px', padding: '24px'` | `.paket-modal` | **Fixed this session** |
| Border-radius | 16px (inline) | 20px via `.paket-modal { border-radius: var(--radius-lg) }` | **Fixed — now compliant** |
| Header | Inline `display: flex, justifyContent: space-between` | `.paket-modal__header` | **Fixed this session** |
| Title | Inline `fontFamily, fontSize: 20px, fontWeight: 600` | `.paket-modal__title` | **Fixed this session** |
| Close button | `.paket-modal__close` + `aria-label="Tutup"` | Already correct | ✅ |

### DashboardOverview.tsx
| Element | Previous | Corrected | Applied |
|---------|----------|-----------|---------|
| Modals | None present in this view | N/A | N/A |

---

## 4. Ambiguous Cases / Flags

### ✅ No two primary buttons side by side
Reviewed all primary buttons across all 4 files — no instances of two primary buttons appearing as adjacent siblings in a button group. The filter "Batal/Simpan" pairs use secondary/primary respectively. ✅

### ✅ No modal missing a close button
All 3 modals (MasterProdukView create/edit, TabelKodeView create/edit, PaketReturView detail) have a close button in the header. ✅

### ⚠️ DashboardOverview — Period Toggle Button Role
The period toggles (Harian/Mingguan/Bulanan) are tab-style segmented controls rather than traditional buttons. The active state uses primary color, inactive uses transparent. These were migrated to `.dashboard-btn .dashboard-btn--ghost` with a `.dashboard-btn--active` modifier for the active state. This is a judgment call — flagged here rather than silently resolved.

### ⚠️ DashboardOverview — Pagination Disabled State
The prev/next pagination buttons are permanently disabled (no page data for this view). Migrated to `.dashboard-pagination__btn` with `disabled` attribute. The CSS `:disabled` state handles the visual (opacity 0.3 equivalent). ✅

---

## 5. Accessibility Fixes Applied

| File | Element | Fix |
|------|---------|-----|
| PaketReturView.tsx | DetailModal close button | `aria-label="Tutup"` already present ✅ |
| PaketReturView.tsx | Eye icon row action button | Added `aria-label="Lihat detail paket"` ✅ (was title-only) |
| DashboardOverview.tsx | MoreVertical icon button | Added `aria-label="Opsi lainnya"` ✅ (was no label) |
| MasterProdukView.tsx | All modal close buttons | `aria-label="Tutup"` already present ✅ |
| TabelKodeView.tsx | All modal close buttons | `aria-label="Tutup"` already present ✅ |

---

## 6. Final Build + Test Results

### Build
```
npm run build → Exit code 0 ✅
- TypeScript compilation: passed
- Vite build: passed in ~1-2s
- PWA manifest: generated
- Service worker: generated
```

### Tests
```
Test Files  6 passed (6) ✅
Tests       39 passed (39) ✅
Duration    4.41s
```

---

## 7. Grep Verification — Remaining Inline Button/Modal Styles

### PaketReturView.tsx
```
<button className="paket-modal__close"  ✅ no inline style
<button className="paket-btn paket-btn--primary" ✅
<button className="paket-btn paket-btn--secondary" ✅
<button className="paket-btn-icon" ✅
<button className="paket-pagination__btn" ✅
```
**Result**: Zero inline button/modal styles remaining ✅

### MasterProdukView.tsx
```
<button className="masterproduk-btn masterproduk-btn--secondary" ✅
<button className="masterproduk-btn masterproduk-btn--primary" ✅
<button className="masterproduk-btn-icon" ✅
<button className="masterproduk-modal__close" ✅
<button className="masterproduk-btn masterproduk-btn--danger" ✅
```
**Result**: Zero inline button/modal styles remaining ✅

### TabelKodeView.tsx
```
<button className="tabelkode-btn tabelkode-btn--primary" ✅
<button className="tabelkode-btn-icon" ✅
<button className="tabelkode-pagination__btn" ✅
<button className="tabelkode-modal__close" ✅
<button className="tabelkode-btn tabelkode-btn--secondary" ✅
<button className="tabelkode-btn tabelkode-btn--danger" ✅
```
**Result**: Zero inline button/modal styles remaining ✅

### DashboardOverview.tsx
```
<button className="dashboard-btn dashboard-btn--secondary" ✅
<button className="dashboard-btn dashboard-btn--primary" ✅
<button className="dashboard-btn-icon" ✅
<button className="dashboard-pagination__btn" ✅
```
**Result**: Zero inline button/modal styles remaining ✅

**Note**: Other inline styles (table cell padding, chart containers, form inputs, typography) remain in all files — these are explicitly out of scope for Phase 2 (Phase 3 covers form inputs/tables, Phase 4 covers typography/spacing).

---

## 8. CSS Additions

### index.css — DashboardOverview Button Classes (new)
Added to end of `frontend/src/index.css`:
- `.dashboard-btn` — base button (flex, gap, border-radius, transition)
- `.dashboard-btn--primary` — `padding: 12px 24px`, `background: var(--color-primary)`, `color: white`, `font-weight: 600`, `:hover` darkens, `:disabled` grays out
- `.dashboard-btn--secondary` — `padding: 8px 16px`, `background: white`, `border: 1px solid var(--color-border)`, `:hover` primary border + text
- `.dashboard-btn--ghost` — `padding: 4px 12px`, transparent bg, no border, `:hover` primary text
- `.dashboard-btn--ghost.dashboard-btn--active` — `background: var(--color-primary)`, `color: white` (for period toggle active state)
- `.dashboard-btn-icon` — `width: 32px, height: 32px`, transparent, `:hover` surface-sunken bg
- `.dashboard-pagination__btn` — `width: 32px, height: 32px`, `border: 1px solid var(--color-border)`, `:disabled` opacity 0.3

### index.css — Pre-existing Bug Fix
**Bug**: `@media (max-width: 768px)` block starting at line 13029 was missing its closing `}`. All rules inside it were at risk of being incorrectly scoped. Fixed by adding the closing `}` before the `/* PaketReturView Button CSS */` comment.

---

## 9. Screenshot Status

Screenshot capture is **not available** in this environment (no browser/display for visual regression testing).

### Pages requiring manual visual verification:
- [ ] `DashboardOverview` — date selector (secondary), export button (primary), sync button (primary/disabled), period toggles (ghost/active), more icon, pagination
- [ ] `PaketReturView` — filter search (primary), reset filter (secondary), table row action (icon), pagination, detail modal (overlay, container, header, title, close button)
- [ ] `MasterProdukView` — all buttons and modals (already migrated pre-session, visual should be unchanged)
- [ ] `TabelKodeView` — all buttons and modals (already migrated pre-session, visual should be unchanged)

**Recommendation**: Visually compare each page against the design spec in `design.md` Section 14 (buttons) and Section 14.2 (modals) before marking Phase 2 as visually verified.

---

## 10. Summary

| File | Buttons | Modals | Status |
|------|---------|--------|--------|
| MasterProdukView.tsx | ✅ 11 migrated (pre-session) | ✅ 2 (create/edit + delete confirm) | ✅ Done |
| TabelKodeView.tsx | ✅ 12 migrated (pre-session) | ✅ 2 (create/edit + delete confirm) | ✅ Done |
| PaketReturView.tsx | ✅ 6 migrated (fixed + completed this session) | ✅ 1 (detail modal — fixed this session) | ✅ Done |
| DashboardOverview.tsx | ✅ 8 migrated (new this session) | N/A (no modals) | ✅ Done |

**Total**: 37 buttons migrated across 4 files, 5 modals verified/migrated, 1 pre-existing CSS bug fixed, build passes, all 39 tests pass.
