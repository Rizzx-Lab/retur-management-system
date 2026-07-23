/**
 * BrandPerformanceReport - Brand Performance Report Page
 * Accessed via "Buka Analytics" button in BrandView (not in sidebar)
 * Following Stitch design with metrics, charts, and detailed table
 */

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Download,
  RefreshCw,
  Layers,
  Clock,
  PiggyBank,
  TrendingUp,
  TrendingDown,
  ArrowUp,
  ArrowDown,
  Minus,
  ChevronLeft,
  ChevronRight,
  BarChart2,
  Search,
  ArrowRight,
} from 'lucide-react';

// Mock data for the report (will be replaced with real API data)
interface BrandPerformanceData {
  id: number;
  nama: string;
  totalReturns: number;
  returnRate: number;
  topReason: string;
  changePercent: number;
}

const MOCK_BRANDS: BrandPerformanceData[] = [
  { id: 1, nama: 'Brand Alpha', totalReturns: 482, returnRate: 18.2, topReason: 'Wrong Size', changePercent: 4.2 },
  { id: 2, nama: 'Brand Beta', totalReturns: 315, returnRate: 12.4, topReason: 'Defective', changePercent: -2.1 },
  { id: 3, nama: 'Brand Gamma', totalReturns: 240, returnRate: 9.8, topReason: 'Shipping Damage', changePercent: 0 },
  { id: 4, nama: 'Brand Delta', totalReturns: 118, returnRate: 5.2, topReason: 'Wrong Size', changePercent: -5.8 },
];

const MOCK_REASONS = [
  { name: 'Wrong Size', percentage: 42, color: 'bg-primary' },
  { name: 'Defective', percentage: 38, color: 'bg-secondary' },
  { name: 'Shipping Damage', percentage: 20, color: 'bg-error' },
];

const MOCK_TOP_BRANDS = [
  { name: 'Brand Alpha', value: 100 },
  { name: 'Brand Beta', value: 75 },
  { name: 'Brand Gamma', value: 60 },
  { name: 'Brand Delta', value: 45 },
  { name: 'Brand Epsilon', value: 30 },
];

export function BrandPerformanceReport() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const dateRange = 'Oct 1, 2023 - Oct 31, 2023';
  const itemsPerPage = 4;

  // Filter brands based on search
  const filteredBrands = MOCK_BRANDS.filter(brand =>
    brand.nama.toLowerCase().includes(search.toLowerCase())
  );

  // Pagination
  const totalPages = Math.ceil(filteredBrands.length / itemsPerPage);
  const paginatedBrands = filteredBrands.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  // Calculate summary metrics
  const avgReturnRate = MOCK_BRANDS.reduce((sum, b) => sum + b.returnRate, 0) / MOCK_BRANDS.length;
  const avgProcessingTime = 42; // minutes
  const lossPrevention = 42800000; // Rp 42.8M

  // Find top category
  const topCategory = 'Footwear';

  const formatRupiah = (num: number) => {
    if (num >= 1000000) {
      return `Rp ${(num / 1000000).toFixed(1)}M`;
    }
    return `Rp ${num.toLocaleString('id-ID')}`;
  };

  const getReasonBadgeClass = (reason: string) => {
    switch (reason) {
      case 'Wrong Size':
        return 'bg-secondary-container text-on-secondary-container';
      case 'Defective':
        return 'bg-surface-container text-on-surface-variant';
      case 'Shipping Damage':
        return 'bg-error-container text-on-error-container';
      default:
        return 'bg-surface-container text-on-surface-variant';
    }
  };

  const getChangeIcon = (change: number) => {
    if (change > 0) return <ArrowUp size={14} />;
    if (change < 0) return <ArrowDown size={14} />;
    return <Minus size={14} />;
  };

  const getChangeClass = (change: number) => {
    if (change > 0) return 'text-error flex items-center gap-1';
    if (change < 0) return 'text-primary flex items-center gap-1';
    return 'text-on-surface-variant flex items-center gap-1';
  };

  return (
    <div className="dash-master brand-performance-page">
      {/* Top Bar */}
      <header className="brand-performance-topbar">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/dashboard/brand')}
            className="brand-performance-back-btn"
            aria-label="Kembali"
          >
            <ArrowLeft size={20} />
          </button>
          <h2 className="brand-performance-topbar-title">
            Dashboard Overview / Performance Report
          </h2>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex flex-col items-end mr-4">
            <span className="brand-performance-user-name">Fariz Manager</span>
            <span className="brand-performance-user-role">Operations Manager</span>
          </div>
          <div className="brand-performance-avatar">
            <div className="w-10 h-10 rounded-full bg-primary-container flex items-center justify-center text-on-primary-container font-bold overflow-hidden">
              <span>F</span>
            </div>
          </div>
          <button className="brand-performance-icon-btn" aria-label="Notifikasi">
            <span className="material-symbols-outlined !text-[20px]">notifications</span>
          </button>
          <button className="brand-performance-icon-btn" aria-label="Settings">
            <span className="material-symbols-outlined !text-[20px]">settings</span>
          </button>
        </div>
      </header>

      {/* Page Content */}
      <div className="brand-performance-content">
        {/* Page Title & Actions */}
        <div className="brand-performance-header">
          <div>
            <h1 className="brand-performance-title">Laporan Performansi Brand</h1>
            <p className="brand-performance-subtitle">
              Analisis data pengembalian produk untuk efisiensi operasional.
            </p>
          </div>
          <div className="brand-performance-header-actions">
            <div className="brand-performance-date-picker">
              <Calendar size={18} />
              <span>{dateRange}</span>
            </div>
            <button className="brand-performance-export-btn">
              <Download size={18} />
              <span>Export Detailed Report</span>
            </button>
          </div>
        </div>

        {/* High-level Metrics Bento */}
        <div className="brand-performance-metrics">
          {/* Return Rate */}
          <div className="brand-performance-metric-card">
            <div className="brand-performance-metric-header">
              <div className="brand-performance-metric-icon brand-performance-metric-icon--error">
                <RefreshCw size={20} />
              </div>
              <span className="brand-performance-metric-trend brand-performance-metric-trend--up">
                <TrendingUp size={14} />
                2.4%
              </span>
            </div>
            <p className="brand-performance-metric-label">Return Rate (%)</p>
            <h3 className="brand-performance-metric-value">{avgReturnRate.toFixed(1)}%</h3>
          </div>

          {/* Most Returned Category */}
          <div className="brand-performance-metric-card">
            <div className="brand-performance-metric-header">
              <div className="brand-performance-metric-icon brand-performance-metric-icon--primary">
                <Layers size={20} />
              </div>
            </div>
            <p className="brand-performance-metric-label">Top Return Category</p>
            <h3 className="brand-performance-metric-value">{topCategory}</h3>
          </div>

          {/* Processing Time */}
          <div className="brand-performance-metric-card">
            <div className="brand-performance-metric-header">
              <div className="brand-performance-metric-icon brand-performance-metric-icon--primary">
                <Clock size={20} />
              </div>
              <span className="brand-performance-metric-trend brand-performance-metric-trend--down">
                <TrendingDown size={14} />
                15m
              </span>
            </div>
            <p className="brand-performance-metric-label">Avg. Processing Time</p>
            <h3 className="brand-performance-metric-value">{avgProcessingTime}m</h3>
          </div>

          {/* ROI / Loss Prevention */}
          <div className="brand-performance-metric-card">
            <div className="brand-performance-metric-header">
              <div className="brand-performance-metric-icon brand-performance-metric-icon--success">
                <PiggyBank size={20} />
              </div>
            </div>
            <p className="brand-performance-metric-label">Loss Prevention (ROI)</p>
            <h3 className="brand-performance-metric-value">{formatRupiah(lossPrevention)}</h3>
          </div>
        </div>

        {/* Visualizations Row */}
        <div className="brand-performance-charts">
          {/* Bar Chart: Top 5 Brands */}
          <div className="brand-performance-chart-card brand-performance-chart-card--wide">
            <div className="brand-performance-chart-header">
              <h4 className="brand-performance-chart-title">Top 5 Brands by Return Volume</h4>
              <button className="brand-performance-chart-menu">
                <span className="material-symbols-outlined !text-[20px]">more_vert</span>
              </button>
            </div>
            <div className="brand-performance-bar-chart">
              {MOCK_TOP_BRANDS.map((brand, index) => (
                <div key={brand.name} className="brand-performance-bar-item">
                  <div
                    className="brand-performance-bar"
                    style={{
                      height: `${brand.value}%`,
                      opacity: 1 - (index * 0.15),
                    }}
                  />
                  <span className="brand-performance-bar-label">{brand.name}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Donut Chart: Reasons */}
          <div className="brand-performance-chart-card">
            <div className="brand-performance-chart-header">
              <h4 className="brand-performance-chart-title">Primary Reasons for Returns</h4>
            </div>
            <div className="brand-performance-donut-container">
              <div className="brand-performance-donut">
                {/* Simplified donut using conic-gradient */}
                <div
                  className="brand-performance-donut-ring"
                  style={{
                    background: `conic-gradient(
                      #003527 0deg ${MOCK_REASONS[0].percentage * 3.6}deg,
                      #505f76 ${MOCK_REASONS[0].percentage * 3.6}deg ${(MOCK_REASONS[0].percentage + MOCK_REASONS[1].percentage) * 3.6}deg,
                      #ba1a1a ${(MOCK_REASONS[0].percentage + MOCK_REASONS[1].percentage) * 3.6}deg 360deg
                    )`,
                  }}
                />
                <div className="brand-performance-donut-center">
                  <span className="brand-performance-donut-value">1.4k</span>
                  <span className="brand-performance-donut-label">Total</span>
                </div>
              </div>
              <div className="brand-performance-donut-legend">
                {MOCK_REASONS.map((reason) => (
                  <div key={reason.name} className="brand-performance-legend-item">
                    <div className={`brand-performance-legend-dot ${reason.color}`} />
                    <span className="brand-performance-legend-name">{reason.name}</span>
                    <span className="brand-performance-legend-percent">{reason.percentage}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Detailed Performance Table */}
        <div className="brand-performance-table-card">
          <div className="brand-performance-table-header">
            <h4 className="brand-performance-table-title">Detailed Brand Performance</h4>
            <div className="brand-performance-table-search">
              <Search size={18} />
              <input
                type="text"
                placeholder="Search brand..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </div>
          </div>

          <div className="brand-performance-table-wrapper">
            <table className="brand-performance-table">
              <thead>
                <tr>
                  <th className="brand-performance-table-th">Brand Name</th>
                  <th className="brand-performance-table-th">Total Returns</th>
                  <th className="brand-performance-table-th">Return Rate (%)</th>
                  <th className="brand-performance-table-th">Top Return Reason</th>
                  <th className="brand-performance-table-th">Change (vs Last Month)</th>
                  <th className="brand-performance-table-th brand-performance-table-th--right">Action</th>
                </tr>
              </thead>
              <tbody>
                {paginatedBrands.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="brand-performance-table-empty">
                      <BarChart2 size={48} />
                      <p>Tidak ada brand yang cocok dengan pencarian.</p>
                    </td>
                  </tr>
                ) : (
                  paginatedBrands.map((brand) => (
                    <tr key={brand.id} className="brand-performance-table-row">
                      <td className="brand-performance-table-td">
                        <div className="brand-performance-brand-cell">
                          <div className="brand-performance-brand-avatar">
                            {brand.nama.charAt(0)}
                          </div>
                          <span className="brand-performance-brand-name">{brand.nama}</span>
                        </div>
                      </td>
                      <td className="brand-performance-table-td">{brand.totalReturns}</td>
                      <td className="brand-performance-table-td">{brand.returnRate}%</td>
                      <td className="brand-performance-table-td">
                        <span className={`brand-performance-reason-badge ${getReasonBadgeClass(brand.topReason)}`}>
                          {brand.topReason}
                        </span>
                      </td>
                      <td className="brand-performance-table-td">
                        <span className={getChangeClass(brand.changePercent)}>
                          {getChangeIcon(brand.changePercent)}
                          {brand.changePercent > 0 ? '+' : ''}{brand.changePercent.toFixed(1)}%
                        </span>
                      </td>
                      <td className="brand-performance-table-td brand-performance-table-td--right">
                        <button className="brand-performance-details-btn">
                          Details
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="brand-performance-table-footer">
            <p className="brand-performance-table-info">
              Showing {((currentPage - 1) * itemsPerPage) + 1}-{Math.min(currentPage * itemsPerPage, filteredBrands.length)} of {filteredBrands.length} brands
            </p>
            <div className="brand-performance-pagination">
              <button
                className="brand-performance-pagination-btn"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(p => p - 1)}
              >
                <ChevronLeft size={16} />
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                <button
                  key={page}
                  className={`brand-performance-pagination-btn ${currentPage === page ? 'brand-performance-pagination-btn--active' : ''}`}
                  onClick={() => setCurrentPage(page)}
                >
                  {page}
                </button>
              ))}
              <button
                className="brand-performance-pagination-btn"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage(p => p + 1)}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* Bottom CTA */}
        <div className="brand-performance-cta">
          <button className="brand-performance-cta-btn">
            View Complete Historical Brand Comparison
            <ArrowRight size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
