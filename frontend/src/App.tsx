/**
 * App.tsx - Main Application Router
 *
 * Worker HP UI routes (mobile-first):
 *   /worker              - 3-tab shell (Date/Scan/Recent) — default landing
 *   /worker/date         - Date tab content (hourly timeline)
 *   /worker/recent      - Recent data tab content (24h list)
 *   /worker/scan         - Camera capture + upload (Tahap 1 step 1)
 *   /worker/review/:paketId     - Review extracted fields (Tahap 1 step 2)
 *   /worker/foto/:paketId       - Foto isi paket (Tahap 1 step 3)
 *   /worker/manual        - Manual entry fallback
 *   /worker/produk/scan/:paketId   - Scan barcode products (Tahap 2)
 *   /worker/produk/ringkasan/:paketId - Verify + finalize (Tahap 2)
 *
 * Dashboard Atasan routes (desktop):
 *   /dashboard                  - Overview (summary + charts)
 *   /dashboard/brand            - Brand management
 *   /dashboard/platform         - Platform management
 *   /dashboard/ekspedisi        - Ekspedisi management
 *   /dashboard/jenis-shipping  - Jenis Shipping management
 *   /dashboard/produk           - Produk management
 *   /dashboard/tabel-kode      - Tabel Kode management
 *   /dashboard/ongkir           - Ongkir Kota management
 *   /dashboard/users            - User management
 *
 * @see context.md Section 4 - Worker Tahap 1 (HP) and Atasan (Desktop)
 * @see Prompt Worker PWA UI - Section 1.5 (structural change from single page to 3-tab shell)
 */

import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import {
  WorkerShell,
  DateTab,
  RecentDataTab,
  ResiScan,
  ResiReview,
  FotoIsiPaket,
  ManualEntry,
  ProdukScan,
  ProdukRingkasan,
} from './views/worker';
import {
  DashboardLayout,
  DashboardOverview,
  BrandView,
  PlatformView,
  EkspedisiView,
  JenisShippingView,
  MasterProdukView,
  OngkirKotaView,
  TabelKodeView,
  UserManagementView,
} from './views/dashboard';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Root redirect to worker shell (Date tab) */}
        <Route path="/" element={<Navigate to="/worker" replace />} />

        {/* ── Worker routes ──────────────────────────────────────────── */}
        {/* Default: 3-tab shell, Date tab is the default landing */}
        <Route path="/worker" element={<WorkerShell />}>
          <Route index element={<DateTab />} />
          <Route path="date" element={<DateTab />} />
          <Route path="recent" element={<RecentDataTab />} />
        </Route>

        {/* Full-screen sub-pages (no nav shell — these are multi-step flows) */}
        <Route path="/worker/scan" element={<ResiScan />} />
        <Route path="/worker/review/:paketId" element={<ResiReview />} />
        <Route path="/worker/foto/:paketId" element={<FotoIsiPaket />} />
        <Route path="/worker/manual" element={<ManualEntry />} />
        <Route path="/worker/produk/scan/:paketId" element={<ProdukScan />} />
        <Route path="/worker/produk/ringkasan/:paketId" element={<ProdukRingkasan />} />

        {/* ── Dashboard Atasan routes (desktop layout) ───────────────── */}
        <Route path="/dashboard" element={<DashboardLayout />}>
          <Route index element={<DashboardOverview />} />
          <Route path="brand" element={<BrandView />} />
          <Route path="platform" element={<PlatformView />} />
          <Route path="ekspedisi" element={<EkspedisiView />} />
          <Route path="jenis-shipping" element={<JenisShippingView />} />
          <Route path="produk" element={<MasterProdukView />} />
          <Route path="tabel-kode" element={<TabelKodeView />} />
          <Route path="ongkir" element={<OngkirKotaView />} />
          <Route path="users" element={<UserManagementView />} />
        </Route>

        {/* Catch-all redirect */}
        <Route path="*" element={<Navigate to="/worker" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
