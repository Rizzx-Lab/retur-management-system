/**
 * App.tsx - Main Application Router
 *
 * Worker HP UI routes (mobile-first):
 *   /login                  - Login page (public)
 *   /worker                 - 3-tab shell (Date/Scan/Recent) — default landing (protected)
 *   /worker/date            - Date tab content (hourly timeline)
 *   /worker/recent          - Recent data tab content (24h list)
 *   /worker/scan            - Camera capture + upload (Tahap 1 step 1)
 *   /worker/review/:paketId - Review extracted fields (Tahap 1 step 2)
 *   /worker/foto/:paketId   - Foto isi paket (Tahap 1 step 3)
 *   /worker/manual          - Manual entry fallback
 *   /worker/produk/scan/:paketId   - Scan barcode products (Tahap 2)
 *   /worker/produk/ringkasan/:paketId - Verify + finalize (Tahap 2)
 *
 * Dashboard Atasan routes (desktop):
 *   /dashboard                  - Overview (summary + charts) — khusus atasan
 *   /dashboard/brand            - Brand management
 *   /dashboard/platform         - Platform management
 *   /dashboard/ekspedisi        - Ekspedisi management
 *   /dashboard/jenis-shipping   - Jenis Shipping management
 *   /dashboard/produk           - Produk management
 *   /dashboard/tabel-kode       - Tabel Kode management
 *   /dashboard/ongkir           - Ongkir Kota management
 *   /dashboard/users            - User management
 *
 * @see context.md Section 4 - Worker Tahap 1 (HP) and Atasan (Desktop)
 * @see Prompt Worker PWA UI - Section 1.5 (structural change from single page to 3-tab shell)
 */

import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Login } from './views/auth/Login';
import { ProtectedRoute } from './components/ProtectedRoute';
import { RoleBasedRoute } from './components/RoleBasedRoute';
import { InstallBanner } from './components/shared/InstallBanner';
import { usePwaInstall } from './hooks/usePwaInstall';

// Worker imports
import {
  WorkerShell,
  DateTab,
  RecentDataTab,
  ResiScan,
  ResiReview,
  ManualEntry,
  ProdukScan,
  ProdukRingkasan,
  WorkerReturnFlow,
} from './views/worker';

// Dashboard imports
import {
  DashboardLayout,
  DashboardOverview,
  BrandView,
  PlatformView,
  EkspedisiView,
  EkspedisiDetailView,
  JenisShippingView,
  MasterProdukView,
  OngkirKotaView,
  TabelKodeView,
  UserManagementView,
  PaketReturView,
  PlatformDetailView,
  BrandPerformanceReport,
  BrandHistoricalComparison,
  PelangganView,
  PelangganDetailView,
} from './views/dashboard';

/**
 * PwaInstallWrapper — mounts the PWA install banner for authenticated users only.
 *
 * IMPORTANT: This component is rendered ONCE, outside <Routes>, inside the
 * <AuthenticatedShell> wrapper. This ensures the hook (and its captured
 * `deferredPrompt` state) persists across all client-side route navigation.
 *
 * Mounting it inside individual <Route element={...}> would cause the hook to
 * unmount/remount on every navigation, losing the captured event (which only
 * fires once per page load).
 *
 * The banner is never shown on the /login page — this is enforced by checking
 * `isAuthenticated` here (the login page renders without going through
 * <AuthenticatedShell>).
 */
function PwaInstallWrapper({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  const { canInstall, installVariant, deferredPrompt, dismiss } = usePwaInstall();

  // Never show the banner on the login page (isAuthenticated is false there,
  // but also double-guarded by the fact that <PwaInstallWrapper> only lives
  // inside <AuthenticatedShell> which is never rendered for /login)
  if (!isAuthenticated) return <>{children}</>;

  return (
    <>
      {canInstall && installVariant && (
        <InstallBanner
          variant={installVariant}
          deferredPrompt={deferredPrompt}
          onDismiss={dismiss}
        />
      )}
      {children}
    </>
  );
}

/**
 * AuthenticatedShell — wraps all authenticated routes.
 *
 * This is the single mount point for PwaInstallWrapper. Because it is
 * rendered outside <Routes>, the hook state (deferredPrompt, standalone
 * detection, session dismiss) lives at the true app root and never
 * remounts during navigation.
 */
function AuthenticatedShell({ children }: { children: ReactNode }) {
  return (
    <PwaInstallWrapper>
      {children}
    </PwaInstallWrapper>
  );
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        {/* Mount PwaInstallWrapper once at the root — persists across all navigation */}
        <AuthenticatedShell>
          <Routes>
            {/* ── Public route ──────────────────────────────────────────── */}
            {/* Login page — accessible tanpa login; NOT inside AuthenticatedShell */}
            <Route path="/login" element={<Login />} />

            {/* ── Root redirect ────────────────────────────────────────── */}
            {/* Redirect ke worker shell (dilindungi) */}
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <Navigate to="/worker" replace />
                </ProtectedRoute>
              }
            />

            {/* ── Worker routes (semua role bisa akses setelah login) ──── */}

            {/* 3-tab shell: Date tab is the default landing */}
            <Route
              path="/worker"
              element={
                <ProtectedRoute>
                  <WorkerShell />
                </ProtectedRoute>
              }
            >
              <Route index element={<DateTab />} />
              <Route path="date" element={<DateTab />} />
              <Route path="recent" element={<RecentDataTab />} />
            </Route>

            {/* ── Unified Worker Return Flow (STEP 3) ─────────────────────────── */}
            {/* Single route replacing the 5 separate route chain: */}
            {/* ResiScan → ResiReview → FotoIsiPaket → ProdukScan → ProdukRingkasan */}
            <Route
              path="/worker/process"
              element={
                <ProtectedRoute>
                  <WorkerReturnFlow />
                </ProtectedRoute>
              }
            />

            {/* Full-screen sub-pages (DEPRECATED - kept for rollback reference) */}
            {/* These routes are no longer used in navigation; WorkerReturnFlow handles all flows */}
            <Route
              path="/worker/scan"
              element={
                <ProtectedRoute>
                  <ResiScan />
                </ProtectedRoute>
              }
            />
            <Route
              path="/worker/review/:paketId"
              element={
                <ProtectedRoute>
                  <ResiReview />
                </ProtectedRoute>
              }
            />
            <Route
              path="/worker/manual"
              element={
                <ProtectedRoute>
                  <ManualEntry />
                </ProtectedRoute>
              }
            />
            <Route
              path="/worker/produk/scan/:paketId"
              element={
                <ProtectedRoute>
                  <ProdukScan />
                </ProtectedRoute>
              }
            />
            <Route
              path="/worker/produk/ringkasan/:paketId"
              element={
                <ProtectedRoute>
                  <ProdukRingkasan />
                </ProtectedRoute>
              }
            />

            {/* ── Dashboard Atasan routes (khusus role: atasan) ────────── */}
            <Route
              path="/dashboard"
              element={
                <RoleBasedRoute allowedRoles={['atasan']}>
                  <DashboardLayout />
                </RoleBasedRoute>
              }
            >
              <Route index element={<DashboardOverview />} />
              <Route path="brand" element={<BrandView />} />
              <Route path="brand/performance" element={<BrandPerformanceReport />} />
              <Route path="brand/performance/history" element={<BrandHistoricalComparison />} />
              <Route path="platform" element={<PlatformView />} />
              <Route path="platforms/:platformId" element={<PlatformDetailView />} />
              <Route path="pelanggan" element={<PelangganView />} />
              <Route path="pelanggan/:pelangganId" element={<PelangganDetailView />} />
              <Route path="ekspedisi" element={<EkspedisiView />} />
              <Route path="ekspedisi/:ekspedisiId" element={<EkspedisiDetailView />} />
              <Route path="jenis-shipping" element={<JenisShippingView />} />
              <Route path="produk" element={<MasterProdukView />} />
              <Route path="tabel-kode" element={<TabelKodeView />} />
              <Route path="ongkir" element={<OngkirKotaView />} />
              <Route path="paket" element={<PaketReturView />} />
              <Route path="users" element={<UserManagementView />} />
            </Route>

            {/* ── Catch-all redirect ───────────────────────────────────── */}
            {/* Redirect ke worker shell (dilindungi) */}
            <Route
              path="*"
              element={
                <ProtectedRoute>
                  <Navigate to="/worker" replace />
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthenticatedShell>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
