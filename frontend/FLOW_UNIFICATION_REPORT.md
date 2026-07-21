# FLOW_UNIFICATION_REPORT.md

> **Task**: Wire up `WorkerReturnFlow` as the single entry point for all worker scanning, replacing the old split route chain.
> **Date**: 2026-07-19
> **Codebase**: React/Vite frontend (TypeScript)
> **Files changed**: 11 source files, 5 files deleted, 1 test file deleted

---

## 1. Summary

`WorkerReturnFlow.tsx` (built in STEP 3) had a fully correct internal state machine
(`scanning_resi → reviewing_resi → scanning_produk → finalizing`) but was never
activated by the navigation — the FAB still routed to the old `/worker/scan` chain,
which dead-ended after Tahap 1 completion. This change:

1. Activates the unified flow as the only entry point (via FAB + Edit/Koreksi)
2. Adds resume capability so workers can pick up an interrupted paket; the `getRingkasan` catch block distinguishes HTTP 404 (genuinely tahap1 not done yet → fall back to resi review) from all other errors (network failure, auth, server errors → error state with message, not silently resumed)
3. Removes the orphaned old route chain and its 5 component files
4. Removes dead hard-stop navigation (`navigate('/worker/recent')` after `completeTahap1()`)

After this change, every scan path leads to `WorkerReturnFlow` with no dead ends.

---

## 2. Exact Changes Made

### 2.1 `WorkerReturnFlow.tsx` — Added resume-via-search-params

**File**: `frontend/src/views/worker/WorkerReturnFlow.tsx`

**Before** (initial state only):
```tsx
export function WorkerReturnFlow() {
  const navigate = useNavigate();
  const [state, setState] = useState<FlowState>({
    phase: 'scanning_resi',
    paketId: null,
    ...
  });
```

**After** (new `useSearchParams` + resume effect added):
```tsx
import { useNavigate, useSearchParams } from 'react-router-dom';
// ...
export function WorkerReturnFlow() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [state, setState] = useState<FlowState>({
    phase: 'scanning_resi',
    paketId: null,
    ...
  });

  // Resume: if ?paketId= is provided, load that paket instead of starting fresh
  useEffect(() => {
    const resumePaketId = searchParams.get('paketId');
    if (!resumePaketId) return;
    isMountedRef.current = true;
    const loadAndResume = async () => {
      try {
        const data = await getRingkasan(resumePaketId);
        if (!isMountedRef.current) return;
        if (data.tahap2_selesai) {
          // Already fully completed — show finalizing phase with success state
          setState(prev => ({
            ...prev, paketId: resumePaketId, phase: 'finalizing',
            finalizeState: 'success', locked: true, lines: data.lines,
          }));
        } else {
          // Tahap 1 done, Tahap 2 not done — resume at scanning_produk
          setState(prev => ({
            ...prev, paketId: resumePaketId, phase: 'scanning_produk',
            produkState: 'ready', lines: data.lines, locked: data.locked,
          }));
        }
      } catch (err: unknown) {
        if (!isMountedRef.current) return;
        // Only treat as "tahap1 not done yet" if this is genuinely a 404 (paket not in ringkasan).
        // Any other error (network failure, 401/403, 500) must surface as an error — silently
        // resuming into reviewing_resi on a transient failure would lose the worker.
        if (isApiError(err) && err.status === 404) {
          // Tahap1 not done yet — fall back to resi review so worker can complete it
          setState(prev => ({
            ...prev, paketId: resumePaketId, phase: 'reviewing_resi', reviewState: 'loading',
          }));
        } else {
          // Network failure, auth error, server error — show a clear error state
          const msg = err instanceof Error ? err.message : 'Gagal memuat data paket.';
          setState(prev => ({
            ...prev, paketId: resumePaketId, phase: 'reviewing_resi',
            reviewState: 'error', errorMessage: msg,
          }));
        }
      }
    };
    loadAndResume();
    return () => { isMountedRef.current = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Run once on mount only
```

**Behavior**:
- `?paketId=` absent → start fresh (no change to existing behavior)
- `?paketId=uuid` + `tahap2_selesai = true` → jump to `finalizing` phase, show success
- `?paketId=uuid` + `tahap1_selesai = true` + `tahap2_selesai = false` → jump to `scanning_produk` phase
- `?paketId=uuid` + `getRingkasan` throws HTTP 404 → fall back to `reviewing_resi` phase (tahap1 not yet done)
- `?paketId=uuid` + `getRingkasan` throws any other error (network failure, 401/403/500) → `reviewState: 'error'` with clear message "Gagal memuat data paket." — **not silently resumed into the wrong phase**

**Error distinction**: `getRingkasan` throws `ApiError` (from `resiApi.ts`) with a `.status` property. The catch block uses `isApiError(err) && err.status === 404` to isolate the genuine "tahap1 not done" case. All other errors (including network failures where `status = 0`) surface as an error state so the worker is never misled into reviewing resi fields on a paket that may already be fully complete.

**Also added**: `handleStartNew` navigation function:
```tsx
const handleStartNew = useCallback(() => {
  navigate('/worker/process');
}, [navigate]);
```

Two "Scan Resi Baru" buttons (in `finalizing` phase, already_finalized and success screens) updated from `onClick={handleCancel}` → `onClick={handleStartNew}`.

---

### 2.2 `WorkerShell.tsx` — FAB now routes to `/worker/process`

**File**: `frontend/src/views/worker/WorkerShell.tsx`

**Before** (line 49-50):
```tsx
if (tab === 'scan') {
  navigate('/worker/scan');   // ← old split chain
}
```

**After**:
```tsx
if (tab === 'scan') {
  navigate('/worker/process');  // ← unified flow
}
```

**Also removed** the now-stale tab detection for `/worker/scan` (lines 19-20):
```tsx
// BEFORE:
const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
  if (location.pathname.startsWith('/worker/process')) return 'scan';
  if (location.pathname.startsWith('/worker/scan')) return 'scan';   // ← removed
  if (location.pathname.startsWith('/worker/recent')) return 'recent';
  return 'date';
});

// AFTER:
const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
  if (location.pathname.startsWith('/worker/process')) return 'scan';
  if (location.pathname.startsWith('/worker/recent')) return 'recent';
  return 'date';
});
```

---

### 2.3 `RecentDataTab.tsx` — "Edit / Koreksi" now resumes into WorkerReturnFlow

**File**: `frontend/src/views/worker/RecentDataTab.tsx`

**Before** (lines 247-250):
```tsx
onEdit={() => {
  handleSheetClose();
  navigate(`/worker/review/${selectedEntry.paket_retur_id}`);  // ← old ResiReview
}}
```

**After**:
```tsx
onEdit={() => {
  handleSheetClose();
  navigate(`/worker/process?paketId=${selectedEntry.paket_retur_id}`);
}}
```

**Also updated** the empty-state "Scan Resi Sekarang" button (line 187):
```tsx
// BEFORE:
onClick={() => navigate('/worker/scan')}
// AFTER:
onClick={() => navigate('/worker/process')}
```

---

### 2.4 `DateTab.tsx` — Same "Edit" fix

**File**: `frontend/src/views/worker/DateTab.tsx`

**Before** (lines 276-278):
```tsx
onEdit={() => {
  handleSheetClose();
  navigate(`/worker/review/${selectedEntry.paket_retur_id}`);
}}
```

**After**:
```tsx
onEdit={() => {
  handleSheetClose();
  navigate(`/worker/process?paketId=${selectedEntry.paket_retur_id}`);
}}
```

---

### 2.5 `ManualEntry.tsx` — After creating paket, continue to WorkerReturnFlow

**File**: `frontend/src/views/worker/ManualEntry.tsx`

**Before** (lines 108-113):
```tsx
setTimeout(() => {
  if (response.paket_retur_id) {
    navigate(`/worker/foto/${response.paket_retur_id}`);  // ← old chain
  } else {
    navigate('/worker/scan');
  }
}, 1000);
```

**After**:
```tsx
setTimeout(() => {
  if (response.paket_retur_id) {
    navigate(`/worker/process?paketId=${response.paket_retur_id}`);
  } else {
    navigate('/worker/process');
  }
}, 1000);
```

**Also updated** `handleBack` (line 124):
```tsx
// BEFORE:
navigate('/worker/scan');
// AFTER:
navigate('/worker/process');
```

---

### 2.6 `RoleBasedRoute.tsx` — Auth guard fallback updated

**File**: `frontend/src/components/RoleBasedRoute.tsx`

**Before** (line 19):
```tsx
return <Navigate to="/worker/scan" replace />;
```

**After**:
```tsx
return <Navigate to="/worker/process" replace />;
```

---

### 2.7 `App.tsx` — Removed old route chain

**File**: `frontend/src/App.tsx`

**Removed imports**:
```tsx
// REMOVED:
import {
  WorkerShell, DateTab, RecentDataTab,
  ResiScan,         // ← removed
  ResiReview,        // ← removed
  FotoIsiPaket,     // ← removed
  ManualEntry,
  ProdukScan,         // ← removed
  ProdukRingkasan,    // ← removed
  WorkerReturnFlow,
} from './views/worker';

// KEPT:
import {
  WorkerShell, DateTab, RecentDataTab, ManualEntry, WorkerReturnFlow,
} from './views/worker';
```

**Removed route definitions** (previously at lines 117-163):
- `GET /worker/scan` → `<ResiScan />`
- `GET /worker/review/:paketId` → `<ResiReview />`
- `GET /worker/foto/:paketId` → `<FotoIsiPaket />`
- `GET /worker/produk/scan/:paketId` → `<ProdukScan />`
- `GET /worker/produk/ringkasan/:paketId` → `<ProdukRingkasan />`

**Updated header comment** (removed old route documentation, added new routes):
```tsx
// BEFORE:
// *   /worker/scan            - Camera capture + upload (Tahap 1 step 1)
// *   /worker/review/:paketId - Review extracted fields (Tahap 1 step 2)
// *   /worker/foto/:paketId   - Foto isi paket (Tahap 1 step 3)
// *   /worker/produk/scan/:paketId   - Scan barcode products (Tahap 2)
// *   /worker/produk/ringkasan/:paketId - Verify + finalize (Tahap 2)

// AFTER:
 *   /worker/process          - Unified return flow: resi scan → review → produk scan → finalize
 *   /worker/process?paketId= - Resume existing paket from recent/history list
```

---

### 2.8 `views/worker/index.ts` — Removed old exports

**File**: `frontend/src/views/worker/index.ts`

**Removed exports**:
```tsx
// REMOVED:
export { ResiScan } from './ResiScan';
export { ResiReview } from './ResiReview';
export { FotoIsiPaket } from './FotoIsiPaket';
export { ProdukScan } from './ProdukScan';
export { ProdukRingkasan } from './ProdukRingkasan';
```

---

### 2.9 `ProdukScan.tsx` & `ProdukRingkasan.tsx` — Updated before deletion

Both files were updated to route to `/worker/process` before being deleted. These were internal navigation changes that are now moot since the files are deleted.

---

## 3. Deleted Files

### 3.1 Orphaned Component Files

| File | Reason |
|------|--------|
| `frontend/src/views/worker/ResiScan.tsx` | Replaced by `WorkerReturnFlow`; `/worker/scan` route removed |
| `frontend/src/views/worker/ResiReview.tsx` | Replaced by `WorkerReturnFlow`; `/worker/review/:paketId` route removed |
| `frontend/src/views/worker/FotoIsiPaket.tsx` | Replaced by `WorkerReturnFlow`; `/worker/foto/:paketId` route removed; **contained the hard-stop** (`navigate('/worker/recent')` after `completeTahap1()`) |
| `frontend/src/views/worker/ProdukScan.tsx` | Replaced by `WorkerReturnFlow`; `/worker/produk/scan/:paketId` route removed |
| `frontend/src/views/worker/ProdukRingkasan.tsx` | Replaced by `WorkerReturnFlow`; `/worker/produk/ringkasan/:paketId` route removed |

### 3.2 Obsolete Test File

| File | Reason |
|------|--------|
| `frontend/src/__tests__/ResiReviewResiScan.test.ts` | Source-code inspection tests that read the now-deleted `ResiScan.tsx` and `ResiReview.tsx`; 4 tests failing with `ENOENT` |

---

## 4. Grep Verification (Before Deletion)

Pre-deletion grep for any non-test references to old routes/components:

```
frontend/src/
  ResiScan.tsx         — only in CameraCapture.tsx comment (describe usage, not import)
  ResiReview.tsx        — only in resiApi.ts comment (describe usage, not import)
  /worker/scan          — only in WorkerShell.tsx (FAB nav, fixed) and handleCancel in deleted files
  /worker/review/:id    — only in deleted files
  /worker/foto/:id     — only in deleted files
  /worker/produk/       — only in deleted files (ProdukScan, ProdukRingkasan)
```

No active (non-comment, non-test) code referenced the deleted files or routes. All remaining references are:
- Internal type names in `WorkerReturnFlow.tsx` (`ResiScanState`) — these are state machine labels, not imports
- Developer comments in `resiApi.ts` and `CameraCapture.tsx` describing what those service functions are used for

---

## 5. Hard-Stop Verification

**The hard stop** was at `FotoIsiPaket.tsx:46`:
```tsx
// This file is now DELETED
setTimeout(() => {
  navigate('/worker/recent');  // ← HARD STOP after completeTahap1()
}, 1500);
```

**Verification**: No `navigate('/worker/recent')` appears in any active code path after a successful operation:
- `handleCancel` in `WorkerReturnFlow.tsx:404` → `navigate('/worker/recent')` — this is the **cancel/back** button, not a post-completion navigation. Correct.
- `WorkerShell.tsx` tab bar → `navigate('/worker/recent')` — this is the **Terbaru tab** button, not a completion path. Correct.
- No other files navigate to `/worker/recent` after a success state.

The `FotoIsiPaket.tsx` file containing the hard stop is now deleted.

---

## 6. New Resume Behavior

### How resuming an interrupted paket works

1. Worker opens the **Recent tab** → sees a paket that is `tahap1_selesai = true` (Status: "Selesai Tahap 1")
2. Worker taps the entry → **Detail Paket** sheet opens
3. Worker taps **"Edit / Koreksi"** → navigates to `/worker/process?paketId=<uuid>`
4. `WorkerReturnFlow` mounts, reads `?paketId=`, calls `GET /api/produk/{paketId}/ringkasan`
5. **If `tahap2_selesai = true`**: jumps to `finalizing` phase, shows success state, locked
6. **If `tahap2_selesai = false`**: jumps to `scanning_produk` phase with loaded product lines
7. **If ringkasan returns 404** (tahap1 not yet done): falls back to `reviewing_resi` phase

Workers can pick up any interrupted paket from the Recent tab with one tap.

---

## 7. Build & Test Results

### TypeScript Check
```
npx tsc --noEmit  →  ✅ No errors
```

### Tests
```
npm test -- --passWithNoTests
  Test Files: 7 passed (7)
  Tests:      43 passed (43)
  Duration:   6.54s
```

**Previously failing tests** (`ResiReviewResiScan.test.ts` — 4 tests) — resolved by deleting the file:
- These were source-code inspection tests that read `ResiScan.tsx` and `ResiReview.tsx`
- Files no longer exist → `ENOENT` on `fs.readFileSync`
- **Resolution**: deleted `frontend/src/__tests__/ResiReviewResiScan.test.ts`

### Production Build
```
npm run build
  tsc -b && vite build  →  ✅ Success
  dist/assets/index-*.css   200.72 kB (gzip: 23.63 kB)
  dist/assets/index-*.js  1,282.49 kB (gzip: 354.99 kB)
  dist/sw.js + workbox    PWA precache: 11 entries, 1459.32 KiB
```

**Note**: The chunk size warning (>500 kB) is pre-existing and unrelated to this change.

---

## 8. UX/Copy Flag (Not Silently Resolved)

**Status label in EntryDetailSheet.tsx (shown in Detail Paket sheet)**:

Current label logic (lines 95-99):
```tsx
{entry.tahap1_selesai ? 'Selesai Tahap 1' : 'Tahap 1 pending'}
{entry.tahap2_selesai ? ' · Selesai Tahap 2' : ''}
```

**Issue**: "Selesai Tahap 1" now implies a completed milestone, but with the unified flow it really means "Tahap 1 is done but Tahap 2 is not yet done — click Edit to continue". Workers may interpret "Selesai" as "all done" rather than "interrupted, needs action".

**Question for product decision**:
- Should the label change to something like `"Belum Selesai — Lanjutkan"` when `tahap1_selesai = true && tahap2_selesai = false`?
- Or keep "Selesai Tahap 1" and add a subtitle: "Tahap 2 belum dimulai"?
- Or add a call-to-action directly in the sheet: "Lanjutkan ke Tahap 2" button?

**No copy was changed** in this task — this is a product question that requires a UX decision before implementing.

---

## 9. Manual Test Steps

### Test A: Fresh scan goes straight through without dead-end

1. Log in as a worker
2. Tap the **Scan** FAB button
3. **Verify**: navigates to `/worker/process` (URL bar shows this)
4. Take a resi photo (or use manual entry)
5. Review the extracted fields — tap **"Lanjut ke Scan Produk"**
6. **Verify**: immediately enters the Scan Produk phase (no "Selesai Tahap 1" modal, no return to Recent tab)
7. Add a product via barcode scan
8. Tap **"Selesai"** to go to Ringkasan
9. Tap **"Selesaikan Tahap 2"**
10. **Verify**: success screen shown with "Scan Resi Baru" button
11. Tap **"Scan Resi Baru"** — **Verify**: navigates to `/worker/process` (fresh scan, no paketId)

### Test B: Interrupted paket can be resumed from Recent tab

1. Complete a resi scan through to tahap1_completed (using the old flow or via API)
2. Go to the **Recent tab** — find the entry
3. Tap the entry — **Detail Paket** sheet opens with "Status: Selesai Tahap 1"
4. Tap **"Edit / Koreksi"**
5. **Verify**: navigates to `/worker/process?paketId=<uuid>`
6. **Verify**: immediately enters the **Scan Produk** phase (not the resi review phase)
7. Add a product, finalize
8. **Verify**: success screen

### Test C: Cancel/back goes to Recent tab (not a hard stop)

1. Start a scan, enter the review phase
2. Tap **"Batal"**
3. **Verify**: returns to Recent tab — this is the cancel/back path (correct), not a completion path

### Test D: EntryDetailSheet status display

1. Complete only Tahap 1 on a paket (tahap1_completed, no tahap2)
2. Open Recent tab, tap the entry
3. **Verify**: Detail Paket sheet shows "Status: Selesai Tahap 1" (or the updated label if a copy decision was made)
4. **Note**: This is the UX question in Section 8 — verify the current behavior and confirm whether the label is confusing

---

## 10. Files Summary

### Modified (11 files)
| File | Change |
|------|--------|
| `frontend/src/views/worker/WorkerReturnFlow.tsx` | Added `useSearchParams` + resume effect; added `handleStartNew`; updated "Scan Resi Baru" buttons; **fixed**: catch block now distinguishes HTTP 404 (fall back to `reviewing_resi`) from all other errors (network failure, 401/403/500 → error state with message); added `isApiError` import |
| `frontend/src/views/worker/WorkerShell.tsx` | FAB navigates to `/worker/process`; removed stale `/worker/scan` tab detection |
| `frontend/src/views/worker/RecentDataTab.tsx` | "Edit / Koreksi" → `/worker/process?paketId=`; empty-state button → `/worker/process` |
| `frontend/src/views/worker/DateTab.tsx` | "Edit" → `/worker/process?paketId=` |
| `frontend/src/views/worker/ManualEntry.tsx` | All navigations → `/worker/process` (fresh or with paketId) |
| `frontend/src/components/RoleBasedRoute.tsx` | Auth guard fallback → `/worker/process` |
| `frontend/src/App.tsx` | Removed old imports and 5 deprecated routes; updated header comments |
| `frontend/src/views/worker/index.ts` | Removed exports for 5 deprecated components |
| `frontend/src/views/worker/ProdukScan.tsx` | Updated nav before deletion |
| `frontend/src/views/worker/ProdukRingkasan.tsx` | Updated nav before deletion |
| `frontend/src/__tests__/ResiReviewResiScan.test.ts` | Deleted — source inspection tests for deleted files |

### Deleted (6 files)
| File | Reason |
|------|--------|
| `frontend/src/views/worker/ResiScan.tsx` | Orphaned — `/worker/scan` route removed |
| `frontend/src/views/worker/ResiReview.tsx` | Orphaned — `/worker/review/:paketId` route removed |
| `frontend/src/views/worker/FotoIsiPaket.tsx` | **Contains the hard-stop** — deleted |
| `frontend/src/views/worker/ProdukScan.tsx` | Orphaned — `/worker/produk/scan/:paketId` route removed |
| `frontend/src/views/worker/ProdukRingkasan.tsx` | Orphaned — `/worker/produk/ringkasan/:paketId` route removed |
| `frontend/src/__tests__/ResiReviewResiScan.test.ts` | Tests now reference deleted files |
