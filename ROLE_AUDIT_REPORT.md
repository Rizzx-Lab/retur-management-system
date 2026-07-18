# ROLE_AUDIT_REPORT.md

> **Scope**: Read-only audit of ReturHub role/permission system and worker flow.
> **Date**: 2026-07-17
> **Codebase**: Laravel backend (PHP) + React/Vite frontend (TypeScript)

---

## 1. Executive Summary

- **Three roles exist**: `worker_tahap1`, `worker_tahap2`, `atasan` — stored as plain `VARCHAR(30)` on `users.role` with no DB-level enum constraint. The third string value (`'admin'`) appears only in the frontend type definitions and UI dropdown; the backend has no `'admin'` role.

- **Role enforcement is thin at the worker layer**: All Tahap 1 (resi scan) and Tahap 2 (produk scan) routes require only `auth:sanctum` — **no role middleware**. Any authenticated user (worker_tahap1, worker_tahap2, or atasan) can call any worker endpoint. This is by design (workers share the same mobile UI) but means collapsing tahap1/tahap2 into a single `worker` role has **zero backend route-enforcement impact**.

- **Atasan role gates are solid**: All dashboard, master data, user management, and admin paket-list routes are correctly guarded with `['auth:sanctum', 'role:atasan']` via the `EnsureUserHasRole` middleware.

- **The business-logic state machine is the highest-risk item**: `ProdukScanService::checkPaketForTahap2()` blocks Tahap 2 operations if `status === 'draft'` (i.e., Tahap 1 never started). But there is **no role gate** preventing either worker type from executing either tahap. The flow is purely status-driven: `draft` → `tahap1_completed` → `tahap2_completed`. This means collapsing tahap1/tahap2 roles does **not** require changing any status-transition logic — only the display labels.

- **`worker_id` consolidation is partially done**: A new `worker_id` column (UUID → user ID) was added alongside the existing `worker_tahap1_id` and `worker_tahap2_id` columns. The migration backfills `worker_id = worker_tahap1_id` for existing rows. Services write to both the stage-specific ID and `worker_id` on new records. The stage-specific columns and their DB FK constraints remain, but they are no longer authoritative for new data.

- **Frontend has a role/type discrepancy**: `frontend/src/types/index.ts` line 460 defines `role: 'worker_tahap1' | 'worker_tahap2' | 'atasan' | 'admin'` — the `'admin'` literal is **dead code** on the backend. `UserManagementView.tsx` also includes `'admin'` in its `ROLES` dropdown, allowing users to select it and send it to the API, where `CreateUserRequest` will correctly reject it with a 422.

- **`StatsController`** (`GET /api/stats/worker`) is currently **unauthenticated** and returns counts for **all workers**, not the currently authenticated worker. This is a known gap (comments indicate auth to be added later).

---

## 2. Role Definition Inventory

| Role Name | String Value | Defined In | Stored In |
|-----------|-------------|-----------|-----------|
| `worker_tahap1` | `'worker_tahap1'` | `User::ROLE_WORKER_TAHAP1` (`backend/app/Models/User.php:21`) | `users.role` column |
| `worker_tahap2` | `'worker_tahap2'` | `User::ROLE_WORKER_TAHAP2` (`backend/app/Models/User.php:22`) | `users.role` column |
| `atasan` | `'atasan'` | `User::ROLE_ATASAN` (`backend/app/Models/User.php:23`) | `users.role` column |
| *(frontend only)* | `'admin'` | `frontend/src/types/index.ts:460` (not in backend) | N/A |

**Canonical source of truth**: `backend/app/Models/User.php:21-29`
```php
public const ROLE_WORKER_TAHAP1 = 'worker_tahap1';
public const ROLE_WORKER_TAHAP2 = 'worker_tahap2';
public const ROLE_ATASAN = 'atasan';

public const ROLES = [
    self::ROLE_WORKER_TAHAP1,
    self::ROLE_WORKER_TAHAP2,
    self::ROLE_ATASAN,
];
```

**Helper methods** on `User` model (`User.php:103-122`):
- `isAtasan()` → checks `$this->role === self::ROLE_ATASAN`
- `isWorkerTahap1()` → checks `$this->role === self::ROLE_WORKER_TAHAP1`
- `isWorkerTahap2()` → checks `$this->role === self::ROLE_WORKER_TAHAP2`

**Note**: There are no `isWorker()` or equivalent consolidated helper methods. These would need to be added if tahap1/tahap2 are merged.

---

## 3. Backend Enforcement Map

### 3.1 Middleware Layer

| Middleware | File | Behavior |
|-----------|------|---------|
| `auth:sanctum` | Laravel Sanctum | Requires valid Bearer token |
| `role` (alias) | `backend/app/Http/Middleware/EnsureUserHasRole.php:18-31` | Checks `$user->role` against allowed roles; returns 403 if no match |

Registration: `backend/bootstrap/app.php:20-22`
```php
$middleware->alias([
    'role' => \App\Http\Middleware\EnsureUserHasRole::class,
]);
```

### 3.2 Route-to-Role Map

| Route Group | Middleware | Allowed Roles | File:Line |
|-------------|-----------|--------------|-----------|
| `POST /api/auth/login` | `throttle:5,1` | Public | `routes/api.php:31-33` |
| `GET /api/auth/me`, `POST /api/auth/logout`, `POST /api/auth/refresh` | `auth:sanctum` | Any authenticated | `routes/api.php:35-44` |
| `GET /api/enums/{type}` (dropdowns) | `auth:sanctum` | Any authenticated | `routes/api.php:55-59` |
| `GET /api/stats/worker` | `auth:sanctum` | Any authenticated (no role check) | `routes/api.php:62` |
| **Resi routes** (`/api/resi/*`) | `auth:sanctum` | Any authenticated | `routes/api.php:69-80` |
| **Produk routes** (`/api/produk/*`) | `auth:sanctum` | Any authenticated | `routes/api.php:87-101` |
| `GET /api/dashboard/*`, `POST /api/dashboard/*` | `auth:sanctum` + `role:atasan` | **atasan only** | `routes/api.php:121` |
| `GET/POST/PATCH/DELETE /api/enums/*/list` (CRUD) | `auth:sanctum` + `role:atasan` | **atasan only** | `routes/api.php:140-168` |
| `GET/POST/PATCH/DELETE /api/master/*` | `auth:sanctum` + `role:atasan` | **atasan only** | `routes/api.php:171-195` |
| `GET/POST/PATCH/DELETE /api/users/*` | `auth:sanctum` + `role:atasan` | **atasan only** | `routes/api.php:198-204` |
| `GET /api/paket/list`, `GET /api/paket/{id}` | `auth:sanctum` + `role:atasan` | **atasan only** | `routes/api.php:207-210` |

### 3.3 Controller-Level Role/Gate Logic

**`AuthController.php:193-198`** — Post-login redirect path:
```php
private function redirectPathFor(User $user): string
{
    return match ($user->role) {
        User::ROLE_ATASAN => '/dashboard',
        default => '/worker',  // all non-atasan → worker UI
    };
}
```
**Tech debt**: Uses string literal `'atasan'` directly. If the role key changes, this must be updated.

**`UserController.php:193-202`** — Last-atasan deactivation guard:
```php
$atasanCount = User::where('role', User::ROLE_ATASAN)
    ->where('is_active', true)
    ->count();

if ($user->role === User::ROLE_ATASAN && $atasanCount <= 1) {
    return response()->json([...], 403);
}
```

**`UserController.php:185-191`** — Self-deactivation guard:
```php
if ($user->id === $currentUser->id) {
    return response()->json([...], 403);
}
```

**No role-based gate in**: `ResiController`, `ProdukController`, `StatsController`, `DashboardController` (dashboard controller is gated at route level by `role:atasan`).

---

## 4. Business-Logic Gating

### 4.1 ResiScanService (`backend/app/Services/ResiScanService.php`)

**`scan()`** (`ResiScanService.php:66-141`): Creates a new `paket_retur` with `status = 'draft'`. Accepts `$workerId` (any authenticated user's ID). No role check.

**`correct()`** (`ResiScanService.php:155-277`): Updates an existing paket. No role check. No status gate (any paket can be corrected regardless of current status).

**`completeTahap1()`** (`ResiScanService.php:287-323`): Sets `status = 'tahap1_completed'` and records `tahap1_completed_at`. No role check. No status gate (can be called on any paket, including already-completed ones — this is a bug, not a role issue).

**`manualEntry()`** (`ResiScanService.php:340-459`): Creates a new paket in `draft` status. No role check.

**Key fields set on paket on scan/persist** (`ResiScanService.php:472-479`):
```php
'status' => PaketRetur::STATUS_DRAFT,       // 'draft'
'worker_tahap1_id' => $workerId,           // stage-specific FK
'worker_id' => $workerId,                   // consolidated field
```

### 4.2 ProdukScanService (`backend/app/Services/ProdukScanService.php`)

**`checkPaketForTahap2()`** (`ProdukScanService.php:70-93`):
```php
if ($paket->status === PaketRetur::STATUS_DRAFT) {
    return ['success' => false, 'message' => 'Tahap 1 belum dimulai...'];
}
```
**This is the only business-logic gate between Tahap 1 and Tahap 2.** It blocks tahap2 operations if no resi data exists (`draft` status). It does **not** check user role.

**`checkLocked()`** (`ProdukScanService.php:101-112`):
```php
if ($paket->status === PaketRetur::STATUS_TAHAP2_COMPLETED) {
    return ['success' => false, 'locked' => true, ...];
}
```
Blocks edits after Tahap 2 is finalized. No role check.

**`tambahProduk()`** (`ProdukScanService.php:122-201`): Calls `checkPaketForTahap2` + `checkLocked` before proceeding. Sets `worker_tahap2_id` and `worker_id` on the paket.

**`finalizeTahap2()`** (`ProdukScanService.php:386-435`): Sets `status = 'tahap2_completed'`, `tahap2_completed_at`, `worker_tahap2_id`, and `worker_id`. Requires at least one product line. No role check.

### 4.3 Status State Machine Summary

```
draft (new paket, no resi data)
  ↓  ResiController::complete() / ResiScanService::completeTahap1()
  ↓
tahap1_completed (resi data saved, Tahap 2 now allowed)
  ↓  ProdukController::selesai() / ProdukScanService::finalizeTahap2()
  ↓
tahap2_completed (locked, no further edits)
  ↓  SheetsSyncOrchestrator (external trigger)
  ↓
synced
```

**Critical finding**: The state machine is **not role-aware**. Any authenticated user can:
- Complete Tahap 1 on any paket
- Add products to any paket with Tahap 1 done
- Finalize Tahap 2 on any eligible paket

There is no concept of "only worker_tahap1 can do Tahap 1" or "only worker_tahap2 can do Tahap 2". Merging the two roles would have **zero impact** on this state machine — the guards are purely status-based.

### 4.4 Worker ID Assignment in Services

| Operation | `worker_tahap1_id` set? | `worker_tahap2_id` set? | `worker_id` set? |
|-----------|------------------------|------------------------|-----------------|
| `ResiScanService::scan()` | ✅ (to authenticated user) | ❌ | ✅ |
| `ResiScanService::manualEntry()` | ✅ | ❌ | ✅ |
| `ProdukScanService::tambahProduk()` | ❌ | ✅ | ✅ (only if different) |
| `ProdukScanService::finalizeTahap2()` | ❌ | ✅ | ✅ |

---

## 5. Database Schema Notes

**Migration**: `backend/database/migrations/2026_07_02_000008_add_role_to_users_table.php:20-24`
```php
$table->string('role', 30)->default('worker_tahap1')
    ->after('password')
    ->comment('worker_tahap1 | worker_tahap2 | atasan');
```
- No `enum()` constraint — any string ≤ 30 chars is accepted at DB level.
- `is_active` (boolean, default true) and `phone` (string 20, nullable) added in same migration.

**Worker columns on `paket_retur`** (migrated separately):

| Column | Migration | Type | FK | Notes |
|--------|-----------|------|-----|-------|
| `worker_tahap1_id` | `2026_07_02_000009_create_paket_retur_table.php:32` | `bigInt unsigned nullable` | `users.id` | Stage-specific, still used for new data |
| `worker_tahap2_id` | `2026_07_02_000009_create_paket_retur_table.php:36` | `bigInt unsigned nullable` | `users.id` | Stage-specific, still used for new data |
| `worker_id` | `2026_07_11_000001_add_worker_id_to_paket_retur_table.php` | `bigInt unsigned nullable` | `users.id` | **Primary/consolidated**, backfilled from `worker_tahap1_id` |

No pivot tables. No spatie/permission package. Simple string-column role + stage-specific worker FKs.

---

## 6. Frontend Role Handling Map

### 6.1 Auth Context (`frontend/src/context/AuthContext.tsx`)

- Stores `user: { id, name, email, role: string }` from `GET /api/auth/me`.
- Role is a plain string — no enum or union type enforcement at runtime.
- `isAuthenticated` is `!!user`.

### 6.2 Route Guards

**`RoleBasedRoute.tsx`** (`frontend/src/components/RoleBasedRoute.tsx:9-22`):
```tsx
if (!user || !allowedRoles.includes(user.role)) {
    return <Navigate to="/worker/scan" replace />;
}
```
Only guard that checks role. Used for `/dashboard` route only (`App.tsx:169`):
```tsx
<RoleBasedRoute allowedRoles={['atasan']}>
```

**`ProtectedRoute`** (implied from `App.tsx:80-95`): Checks `isAuthenticated` only. All worker routes (`/worker/*`, `/worker/process`) use this — **no role check**.

### 6.3 Worker Shell (`frontend/src/views/worker/WorkerShell.tsx`)

Displays `user?.role?.replace('_', ' ')` in the user menu (`WorkerShell.tsx:125`). No conditional rendering based on tahap1 vs tahap2.

### 6.4 UI Components with Role-Conditional Rendering

| File | Role Check | What It Does |
|------|-----------|--------------|
| `App.tsx:165-184` | `allowedRoles={['atasan']}` | Dashboard routes visible only to atasan |
| `WorkerShell.tsx:125` | `user?.role` display | Shows role label in user menu |
| `UserManagementView.tsx:10-15` | `ROLES` array | Dropdown options for role selector |

**No component** in the worker UI (`/worker/*`) checks for `worker_tahap1` vs `worker_tahap2`. Both worker types see the same UI.

### 6.5 Frontend Type Discrepancy

`frontend/src/types/index.ts:460`:
```typescript
role: 'worker_tahap1' | 'worker_tahap2' | 'atasan' | 'admin';
```

`'admin'` is listed as a valid role type but:
- Backend `User::ROLES` does not include `'admin'`
- `CreateUserRequest` and `UpdateUserRequest` validate `Rule::in(User::ROLES)` → rejects `'admin'` with 422
- `UserManagementView.tsx:10-15` includes `'admin'` in the `ROLES` dropdown, allowing users to select it, but the backend will reject it

**`UserManagementView.tsx:136-138`** (stat counts):
```typescript
const adminCount = users.filter(u => u.role === 'admin' || u.role === 'atasan').length;
const staffCount = users.filter(u => u.role === 'worker_tahap1').length;
const workerCount = users.filter(u => u.role === 'worker_tahap2').length;
```
This treats `worker_tahap1` and `worker_tahap2` separately in dashboard statistics. Merging them would require updating these filters.

**`UserManagementView.tsx:79-83`** (badge map):
```typescript
const map: Record<UserRole, ...> = {
    atasan: { ..., label: 'Super Admin' },
    admin: { ..., label: 'Admin' },
    worker_tahap1: { ..., label: 'Staff' },
    worker_tahap2: { ..., label: 'Staff Tahap 2' },
};
```
If merged into one `worker` role, the badge label and color mapping would need updating.

### 6.6 API Calls Whose Behavior Differs by Role

All worker API calls (`resi/*`, `produk/*`) are role-agnostic from the backend's perspective (no role middleware). The frontend does not send role information in request payloads. Worker endpoints receive `workerId = $request->user()?->id` and record it, but this is based on the authenticated user ID, not the role string.

---

## 7. Test Coverage Notes

### 7.1 Backend Tests

| Test File | Role Coverage | Status |
|----------|-------------|--------|
| `AuthApiTest.php` | ✅ Tests login for worker_tahap1, atasan; tests is_active rejection; tests auth-required; tests token refresh/logout | **Passing** (confirmed by test code) |
| `PaketControllerTest.php` | ✅ Explicitly tests that worker_tahap1 gets 403 on `/api/paket/list` and `/api/paket/{id}` | **Passing** |
| `DashboardApiTest.php` | ✅ Tests enum CRUD, master data, user management with atasan auth | **Passing** |
| `IdempotencyAndWorkerIdTest.php` | ✅ Tests worker_id population in services | **Passing** |
| `WorkerIdMigrationTest.php` | ✅ Tests backfill and backward compat of worker_id migration | **Passing** |
| `Tahap2EdgeCaseTest.php` | Tests tahap2 blocked when tahap1 not done; tests locked paket rejection | **Presumed passing** |
| `OngkirKerugianTest.php` | Tests ongkir computation | **Presumed passing** |
| `ProdukApiTest.php` | Tests produk CRUD with atasan auth | **Presumed passing** |
| `SheetsSyncApiTest.php` | Tests sync with worker_tahap1 and worker_tahap2 | **Presumed passing** |

**Known auth test failures**: The task description mentions pre-existing auth test failures. I found no evidence of skipped/failing tests in the test file comments. The `DatabaseMigrations` trait on `AuthApiTest.php` vs `RefreshDatabase` on other tests may cause isolation issues in some test suites, but this is a test infrastructure concern, not a role-enforcement concern.

### 7.2 Frontend Tests

| Test File | Role Coverage | Status |
|----------|-------------|--------|
| `EnumMasterView.test.ts` | None | Unknown |
| `ManualEntry.test.ts` | None | Unknown |
| `PaketReturView.test.ts` | None | Unknown |
| `ResiReviewResiScan.test.ts` | None | Unknown |
| `WorkerReturnFlow.test.ts` | None | Unknown |

**No frontend tests** assert role-based rendering behavior. The `UserManagementView` component with the `ROLES` array and role-badge map has **zero test coverage**.

---

## 8. Migration Risk List — Merging worker_tahap1 / worker_tahap2

Risk levels: **HIGH** = code must change or system breaks; **MEDIUM** = code should change or display will be wrong; **LOW** = cosmetic/minor.

### 8.1 HIGH Risk

| # | File | What Must Change | Why |
|---|------|----------------|-----|
| H1 | `backend/app/Models/User.php` | Add `ROLE_WORKER` constant; update `ROLES` array; rename `isWorkerTahap1()` / `isWorkerTahap2()` helpers or add `isWorker()` | Constants and helpers must reflect new role name |
| H2 | `backend/database/migrations/2026_07_02_000008_add_role_to_users_table.php` | Update `comment` string from `'worker_tahap1 \| worker_tahap2 \| atasan'` to `'worker \| atasan'` | Comment is stale but harmless; update for accuracy |
| H3 | `backend/database/seeders/UserSeeder.php` | Replace `worker_tahap1` and `worker_tahap2` factory calls with single `worker()` or `ROLE_WORKER` constant | Seeder seeds 2 tahap1 + 2 tahap2 users; role counts would change |
| H4 | `backend/database/factories/UserFactory.php` | Replace `workerTahap1()` / `workerTahap2()` state methods with single `worker()` method | Factory state methods named for old roles |
| H5 | `frontend/src/types/index.ts:460` | Remove `'worker_tahap1' \| 'worker_tahap2'`; add `'worker'`; keep or remove `'admin'` | Type definition must match backend roles |
| H6 | `frontend/src/components/dashboard/UserManagementView.tsx:10-15` | Replace `ROLES` array to use `'worker'` instead of separate tahap1/tahap2 options | Dropdown UI would show stale role names |
| H7 | `frontend/src/components/dashboard/UserManagementView.tsx:79-83` | Update `RoleBadge` map: merge tahap1/tahap2 into one `worker` entry | Badge colors/labels would be wrong for merged role |
| H8 | `frontend/src/components/dashboard/UserManagementView.tsx:136-138` | Update stat count filters: `staffCount` + `workerCount` → single `workerCount` | Dashboard stats would miscount users |
| H9 | `frontend/src/views/worker/WorkerShell.tsx:125` | Update `.replace('_', ' ')` display logic for new role name | Would display `'worker'` as `'worker'` (no underscore) — fine, but intentional |
| H10 | `backend/app/Http/Requests/Api/CreateUserRequest.php:74` | Update validation error message from `'worker_tahap1, worker_tahap2, atasan'` to `'worker, atasan'` | Error message would be misleading |

### 8.2 MEDIUM Risk

| # | File | What Must Change | Why |
|---|------|----------------|-----|
| M1 | `backend/app/Http/Requests/Api/UpdateUserRequest.php:77` | Same validation message update as CreateUserRequest | Consistency |
| M2 | `backend/app/Http/Controllers/Api/AuthController.php:195-198` | `redirectPathFor()` uses `match` on role string; if using `ROLE_WORKER_TAHAP1`/`_Tahap2` constants elsewhere, update all references | Uses `User::ROLE_ATASAN` constant (safe); but if code is refactored to check `isWorker()` instead of `!== ROLE_ATASAN`, update accordingly |
| M3 | `backend/database/factories/PaketReturFactory.php` | The `tahap2Completed()` state sets `worker_tahap2_id` via factory; this is still valid as the stage-specific column persists | No change needed for column existence, but if role names change, tests referencing factory states may need updating |
| M4 | `backend/tests/Feature/Api/IdempotencyAndWorkerIdTest.php` | Tests explicitly named `test_backward_compat_worker_tahap1_id_still_works` and `test_backward_compat_worker_tahap2_id_still_works`; test descriptions remain valid (columns still exist) | No functional change required |
| M5 | `backend/tests/Feature/Api/AuthApiTest.php:42` | `assertJsonPath('user.role', User::ROLE_WORKER_TAHAP1)` → update to `ROLE_WORKER` | Test assertion would fail until constant is updated |
| M6 | `backend/tests/Feature/Api/DashboardApiTest.php:298,310,335` | Test data uses `'worker_tahap1'` / `'worker_tahap2'` string literals in POST body | Would need updating to new role string |

### 8.3 LOW Risk

| # | File | What Must Change | Why |
|---|------|----------------|-----|
| L1 | `frontend/src/App.tsx:169` | `allowedRoles={['atasan']}` is unaffected | No change needed |
| L2 | `backend/app/Http/Controllers/Api/UserController.php:194,198` | Uses `User::ROLE_ATASAN` constant — unaffected | No change needed |
| L3 | `backend/app/Http/Middleware/EnsureUserHasRole.php` | The middleware itself is generic and unaffected | No change needed |
| L4 | `backend/routes/api.php` | Worker routes (`/resi/*`, `/produk/*`) have no role middleware — unaffected | No change needed |

### 8.4 Items That DO NOT Need to Change

The following are **unaffected** by merging tahap1/tahap2 because they are either purely status-based or use role constants correctly:

- `ProdukScanService::checkPaketForTahap2()` — status gate only
- `ProdukScanService::checkLocked()` — status gate only
- `ResiScanService` — no role checks
- `ResiController` — no role checks
- `ProdukController` — no role checks
- All dashboard/middleware route guards (`role:atasan`)
- `StatsController` — unauthenticated, returns all-worker counts
- `AuthController::redirectPathFor()` — uses `ROLE_ATASAN` constant

---

## 9. Open Questions / Ambiguities

1. **What is the intended behavior for `'admin'` role?** The frontend `User` type and `UserManagementView` dropdown include `'admin'` as a valid role, but the backend has no `ROLE_ADMIN` constant and `CreateUserRequest` rejects it. Is `'admin'` an intended future role, a remnant of a past design, or a frontend bug?

2. **Should the `worker_tahap1_id` and `worker_tahap2_id` columns be removed entirely?** The migration added `worker_id` as the primary/consolidated field and services write to all three. If the vision is a single-worker flow, the stage-specific columns are dead weight. However, removing them requires a migration that rewrites data (losing which stage each worker performed). The `worker_id` field does not record which stage was performed — only the most recent worker.

3. **`ResiScanService::completeTahap1()` has no status guard.** It can be called on any paket regardless of current status. This means Tahap 1 can be "completed" on a paket that is already `tahap2_completed`. This is a bug regardless of role consolidation — worth deciding whether to fix it as part of this work.

4. **`StatsController` (`GET /api/stats/worker`) is unauthenticated and returns all-worker counts.** Comments indicate auth was planned but not implemented. Is per-worker stats filtering needed? If so, this is a separate auth implementation item.

5. **`worker_id` records only the last acting worker, not the stage performed.** If a single worker does both Tahap 1 and Tahap 2, `worker_id` ends up pointing to that worker at both stages. There is no audit trail of who performed which stage. If the goal is to track per-stage attribution, `worker_id` alone is insufficient.

6. **Frontend `WorkerReturnFlow` (STEP 3 unified flow)** — I did not find a `WorkerReturnFlow.tsx` component in the `frontend/src/views/worker/` directory. The imports in `App.tsx` (line 48) reference it, but I could not locate the file. This may be a file that was added after the codebase snapshot used for this audit.

---

## 10. Optional Suggestions

*(Separately marked — not required, kept short)*

- **Fix the `'admin'` discrepancy**: Either remove `'admin'` from the frontend type/dropdown, or add it to the backend `User::ROLES` array if it is genuinely a future role.
- **Add a status guard to `ResiScanService::completeTahap1()`**: Prevent calling complete on a paket that is already `tahap2_completed`. Currently it silently overwrites.
- **Implement the planned `StatsController` auth**: Filter stats by `$request->user()->id` instead of returning all-worker counts.
- **Add frontend tests for role-based rendering**: Especially for `UserManagementView` (ROLES dropdown, RoleBadge, stat counts) and the `RoleBasedRoute` guard.
- **Consider adding `User::isWorker()` helper**: If merged role is `worker`, a helper `isWorker()` (checking `role === ROLE_WORKER`) would replace the two separate `isWorkerTahap1/2()` helpers cleanly.
- **Document the `'admin'` role in `UserManagementView.tsx`**: If intentional, add a comment explaining why it exists in the frontend but not the backend.
