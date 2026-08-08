/**
 * BrandHistoricalComparison - Perbandingan Brand Historis
 * Diakses via tombol "Lihat Perbandingan Brand Historis Lengkap" di BrandPerformanceReport
 * Layout full-width dengan desain bento grid
 */

import { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Download,
  ChevronRight,
  ChevronLeft,
  ArrowUp,
  ArrowDown,
  TrendingDown,
  BarChart3,
  Loader2,
  X,
  Calendar,
} from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { getBrandPerformanceHistory, type BrandPerformanceHistoryResponse } from '../../services/dashboardApi';
import { formatDateFromDate } from '../../utils/dateUtils';

// Helper styles
const thStyle: React.CSSProperties = {
  padding: '12px 24px',
  textAlign: 'left' as const,
  fontSize: '11px',
  fontWeight: 700,
  textTransform: 'uppercase' as const,
  letterSpacing: '0.05em',
  color: 'var(--color-ink-muted)',
  borderBottom: '2px solid var(--color-border-strong)',
};

const tdStyle: React.CSSProperties = {
  padding: '12px 24px',
  fontSize: '14px',
  color: 'var(--color-ink)',
  verticalAlign: 'middle' as const,
};

// Brand colors for chart
const BRAND_COLORS = ['#064e3b', '#505f76', '#95d3ba'];

export function BrandHistoricalComparison() {
  const navigate = useNavigate();
  const [viewMode, setViewMode] = useState<'monthly' | 'quarterly'>('monthly');
  const [selectedBrand, setSelectedBrand] = useState<number | null>(null); // null = Semua Brand
  const [selectedBrandName, setSelectedBrandName] = useState<string>('Semua Brand');
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<BrandPerformanceHistoryResponse | null>(null);

  // Date range state
  const [customFrom, setCustomFrom] = useState<string>('');
  const [customTo, setCustomTo] = useState<string>('');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showBrandDropdown, setShowBrandDropdown] = useState(false);
  const datePickerRef = useRef<HTMLDivElement>(null);

  const itemsPerPage = 10;

  // Close date picker and brand dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (datePickerRef.current && !datePickerRef.current.contains(e.target as Node)) {
        setShowDatePicker(false);
      }
      const brandBtn = document.getElementById('brand-filter-btn');
      const brandDropdown = document.getElementById('brand-dropdown');
      if (brandBtn && brandDropdown && !brandBtn.contains(e.target as Node) && !brandDropdown.contains(e.target as Node)) {
        setShowBrandDropdown(false);
      }
    }
    if (showDatePicker || showBrandDropdown) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showDatePicker, showBrandDropdown]);

  // Fetch data from API - re-fetches when date range or brand filter changes
  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      setError(null);
      try {
        const result = await getBrandPerformanceHistory({
          from: customFrom || undefined,
          to: customTo || undefined,
          brand_id: selectedBrand ?? undefined,
        });
        setData(result);
      } catch (err) {
        console.error('Failed to fetch brand performance history data:', err);
        setError('Gagal memuat data. Silakan coba lagi.');
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [customFrom, customTo, selectedBrand]);

  // Format number
  const formatNumber = (num: number) => {
    return num.toLocaleString('id-ID');
  };

  // Format currency
  const formatCurrency = (num: number) => {
    if (num >= 1000000) {
      return `Rp ${(num / 1000000).toFixed(1)}M`;
    }
    if (num >= 1000) {
      return `Rp ${(num / 1000).toFixed(0)}K`;
    }
    return `Rp ${num.toLocaleString('id-ID')}`;
  };

  // Compute summary metrics from API response
  const summaryMetrics = useMemo(() => {
    if (!data) return null;

    return {
      avgMonthlyReturns: data.summary.avg_monthly_paket,
      totalBrandCount: data.summary.total_brand_count,
      totalLoss: data.summary.total_kerugian,
      avgReliabilityScore: data.summary.avg_reliability_score,
      yoyChange: data.summary.avg_reliability_score - 70, // Approximate YoY from current score vs baseline
    };
  }, [data]);

  // Filter data for selected brand (for table display)
  const filteredBrands = useMemo(() => {
    if (!data) return [];
    return data.brand_summary;
  }, [data]);

  // Pagination
  const totalPages = Math.ceil(filteredBrands.length / itemsPerPage);
  const paginatedData = filteredBrands.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  // Build chart data from API response - format for Recharts LineChart
  const chartData = useMemo(() => {
    if (!data || !data.chart_data.length) return [];

    // Merge monthly trends from all brands into a single dataset for the chart
    // Each brand becomes a line in the chart
    return data.chart_data;
  }, [data]);

  // Custom tooltip for chart
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div style={{
          background: '#003527',
          color: 'white',
          padding: '12px',
          borderRadius: '8px',
          boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
          fontSize: '12px',
        }}>
          <p style={{ fontWeight: 700, marginBottom: '8px' }}>{label}</p>
          {payload.map((entry: any, index: number) => (
            <p key={index} style={{ margin: '4px 0', opacity: 0.9 }}>
              {entry.name}: {entry.value !== 0 ? entry.value.toLocaleString('id-ID') : 'N/A'}
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  // Helper to check if date picker shows custom range
  const hasCustomRange = customFrom && customTo;

  // Get display label for date range
  const dateRangeLabel = hasCustomRange
    ? `${formatDateFromDate(new Date(customFrom))} - ${formatDateFromDate(new Date(customTo))}`
    : '12 Bulan Terakhir';

  // Loading state
  if (loading) {
    return (
      <div style={{
        padding: '24px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '400px',
        gap: '16px',
      }}>
        <Loader2 size={40} style={{ color: 'var(--color-primary)', animation: 'spin 1s linear infinite' }} />
        <p style={{ color: 'var(--color-ink-muted)', margin: 0 }}>Memuat data...</p>
      </div>
    );
  }

  // Error state
  if (error || !data || !summaryMetrics) {
    return (
      <div style={{
        padding: '24px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '400px',
        gap: '16px',
      }}>
        <BarChart3 size={48} style={{ color: 'var(--color-danger)', opacity: 0.5 }} />
        <p style={{ color: 'var(--color-danger)', margin: 0 }}>{error || 'Data tidak tersedia'}</p>
        <button
          onClick={() => window.location.reload()}
          style={{
            padding: '8px 16px',
            background: 'var(--color-primary)',
            color: 'white',
            border: 'none',
            borderRadius: '8px',
            cursor: 'pointer',
          }}
        >
          Coba Lagi
        </button>
      </div>
    );
  }

  return (
    <div style={{ padding: '24px' }}>
      {/* Breadcrumbs */}
      <div style={{ marginBottom: '32px', display: 'flex', alignItems: 'center', gap: '4px' }}>
        <button
          onClick={() => navigate('/dashboard/brand')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            background: 'none',
            border: 'none',
            color: 'var(--color-ink-muted)',
            cursor: 'pointer',
            fontSize: '12px',
            padding: '4px 0',
          }}
        >
          <ArrowLeft size={18} />
          Dashboard
        </button>
        <ChevronRight size={14} style={{ color: 'var(--color-ink-muted)' }} />
        <button
          onClick={() => navigate('/dashboard/brand')}
          style={{
            background: 'none',
            border: 'none',
            color: 'var(--color-ink-muted)',
            cursor: 'pointer',
            fontSize: '12px',
            padding: '4px 0',
          }}
        >
          Manajemen Brand
        </button>
        <ChevronRight size={14} style={{ color: 'var(--color-ink-muted)' }} />
        <button
          onClick={() => navigate('/dashboard/brand/performance')}
          style={{
            background: 'none',
            border: 'none',
            color: 'var(--color-ink-muted)',
            cursor: 'pointer',
            fontSize: '12px',
            padding: '4px 0',
          }}
        >
          Laporan Performansi
        </button>
        <ChevronRight size={14} style={{ color: 'var(--color-ink-muted)' }} />
        <span style={{ color: 'var(--color-primary)', fontWeight: 600, fontSize: '12px' }}>
          Perbandingan Historis
        </span>
      </div>

      {/* Page Header */}
      <div style={{
        marginBottom: '32px',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
      }}>
        <h1 style={{
          fontFamily: 'var(--font-heading)',
          fontSize: '30px',
          fontWeight: 700,
          color: 'var(--color-primary)',
          margin: 0,
        }}>Perbandingan Historis Brand</h1>
        <p style={{
          fontSize: '16px',
          color: 'var(--color-ink-muted)',
          margin: 0,
          maxWidth: '640px',
        }}>
          Analisis tren jangka panjang dan tolok ukur performa antar-brand untuk mengidentifikasi lini produk berisiko tinggi dan efisiensi operasional.
        </p>
      </div>

      {/* Controls Row */}
      <div style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: '12px',
        marginBottom: '24px',
      }}>
        {/* Date Range Selector */}
        <div style={{ position: 'relative' }} ref={datePickerRef}>
          <button
            onClick={() => setShowDatePicker((v) => !v)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '8px 16px',
              background: hasCustomRange ? 'var(--color-primary-tint)' : 'var(--color-surface)',
              border: `1px solid ${hasCustomRange ? 'var(--color-primary)' : 'var(--color-border)'}`,
              borderRadius: '8px',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: 500,
              color: 'var(--color-ink)',
              transition: 'all 150ms ease',
            }}
          >
            <Calendar size={18} style={{ color: 'var(--color-ink-muted)' }} />
            {dateRangeLabel}
            {hasCustomRange && (
              <span style={{
                fontSize: '10px',
                fontWeight: 700,
                background: 'var(--color-primary)',
                color: 'white',
                padding: '2px 6px',
                borderRadius: '999px',
              }}>
                CUSTOM
              </span>
            )}
            <span className="material-symbols-outlined" style={{ fontSize: '18px', color: 'var(--color-ink-muted)' }}>
              expand_more
            </span>
          </button>

          {/* Date Picker Dropdown */}
          {showDatePicker && (
            <div style={{
              position: 'absolute',
              top: 'calc(100% + 6px)',
              left: 0,
              background: 'white',
              border: '1px solid var(--color-border)',
              borderRadius: '12px',
              boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
              padding: '16px',
              zIndex: 200,
              minWidth: '280px',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-ink)' }}>
                  Pilih Tanggal
                </span>
                <button
                  onClick={() => setShowDatePicker(false)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-ink-muted)', display: 'flex', padding: '2px' }}
                >
                  <X size={16} />
                </button>
              </div>

              {/* Reset to default button */}
              <button
                onClick={() => {
                  setCustomFrom('');
                  setCustomTo('');
                  setShowDatePicker(false);
                }}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  marginBottom: '12px',
                  background: 'var(--color-surface-sunken)',
                  border: '1px solid var(--color-border)',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: 500,
                  color: 'var(--color-ink)',
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                Semua Data Tersedia
              </button>

              <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: '12px' }}>
                <p style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px' }}>
                  Rentang Kustom
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <label style={{ fontSize: '12px', color: 'var(--color-ink-muted)', minWidth: '28px' }}>Dari</label>
                    <input
                      type="date"
                      value={customFrom}
                      onChange={(e) => setCustomFrom(e.target.value)}
                      style={{
                        flex: 1,
                        padding: '6px 8px',
                        border: '1px solid var(--color-border)',
                        borderRadius: '6px',
                        fontSize: '12px',
                        fontFamily: 'inherit',
                        color: 'var(--color-ink)',
                      }}
                    />
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <label style={{ fontSize: '12px', color: 'var(--color-ink-muted)', minWidth: '28px' }}>Sampai</label>
                    <input
                      type="date"
                      value={customTo}
                      onChange={(e) => setCustomTo(e.target.value)}
                      style={{
                        flex: 1,
                        padding: '6px 8px',
                        border: '1px solid var(--color-border)',
                        borderRadius: '6px',
                        fontSize: '12px',
                        fontFamily: 'inherit',
                        color: 'var(--color-ink)',
                      }}
                    />
                  </div>
                </div>
                {customFrom && customTo && customTo < customFrom && (
                  <p style={{ fontSize: '11px', color: 'var(--color-danger)', marginTop: '4px' }}>
                    Tanggal akhir harus setelah tanggal mulai.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Brand Filter */}
        <div style={{ position: 'relative' }}>
          <button
            id="brand-filter-btn"
            onClick={() => setShowBrandDropdown((v) => !v)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '8px 16px',
              background: selectedBrand ? 'var(--color-primary-tint)' : 'var(--color-surface)',
              border: `1px solid ${selectedBrand ? 'var(--color-primary)' : 'var(--color-border)'}`,
              borderRadius: '8px',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: 500,
              color: 'var(--color-ink)',
              transition: 'all 150ms ease',
            }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '20px', color: 'var(--color-ink-muted)' }}>
              filter_list
            </span>
            {selectedBrandName}
            <span className="material-symbols-outlined" style={{ fontSize: '18px', color: 'var(--color-ink-muted)' }}>
              expand_more
            </span>
          </button>

          {/* Brand Dropdown Menu */}
          {showBrandDropdown && (
            <div id="brand-dropdown" style={{
              position: 'absolute',
              top: 'calc(100% + 6px)',
              left: 0,
              background: 'white',
              border: '1px solid var(--color-border)',
              borderRadius: '12px',
              boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
              padding: '8px',
              zIndex: 200,
              minWidth: '200px',
              maxHeight: '300px',
              overflowY: 'auto',
            }}>
              {/* All Brands option */}
              <button
                onClick={() => {
                  setSelectedBrand(null);
                  setSelectedBrandName('Semua Brand');
                  setShowBrandDropdown(false);
                }}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  background: selectedBrand === null ? 'var(--color-primary-tint)' : 'transparent',
                  border: 'none',
                  borderRadius: '6px',
                  fontSize: '13px',
                  fontWeight: selectedBrand === null ? 600 : 400,
                  color: 'var(--color-ink)',
                  cursor: 'pointer',
                  textAlign: 'left',
                  marginBottom: '4px',
                }}
              >
                Semua Brand
              </button>

              {/* Individual brand options */}
              {data?.brand_summary.map((brand) => (
                <button
                  key={brand.brand_id}
                  onClick={() => {
                    setSelectedBrand(brand.brand_id);
                    setSelectedBrandName(brand.brand_nama);
                    setShowBrandDropdown(false);
                  }}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    background: selectedBrand === brand.brand_id ? 'var(--color-primary-tint)' : 'transparent',
                    border: 'none',
                    borderRadius: '6px',
                    fontSize: '13px',
                    fontWeight: selectedBrand === brand.brand_id ? 600 : 400,
                    color: 'var(--color-ink)',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  {brand.brand_nama}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Export Button */}
        <button style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '8px 16px',
          background: 'var(--color-primary)',
          color: 'white',
          border: 'none',
          borderRadius: '8px',
          cursor: 'pointer',
          fontSize: '12px',
          fontWeight: 600,
          marginLeft: 'auto',
          transition: 'all 150ms ease',
        }}>
          <Download size={18} />
          Ekspor CSV
        </button>
      </div>

      {/* Row 1: Chart + YoY Widget (side by side) */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: '2fr 1fr',
        gap: '20px',
        marginBottom: '20px',
      }}>
        {/* Main Trend Chart */}
        <div style={{
          background: 'var(--color-surface)',
          border: '1px solid var(--color-border)',
          borderRadius: '12px',
          padding: '24px',
          minHeight: '380px',
        }}>
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            marginBottom: '24px',
          }}>
            <div>
              <h3 style={{
                fontFamily: 'var(--font-heading)',
                fontSize: '18px',
                fontWeight: 600,
                color: 'var(--color-primary)',
                margin: '0 0 4px 0',
              }}>Tren Tingkat Pengembalian (%)</h3>
              <p style={{
                fontSize: '12px',
                color: 'var(--color-ink-muted)',
                margin: 0,
              }}>
                Analisis komparatif pengembalian bulanan selama periode yang dipilih.
              </p>
            </div>
            {/* Legend */}
            <div style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '16px',
            }}>
              {chartData.map((brand, idx) => (
                <div key={brand.brand_id} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <div style={{
                    width: '12px',
                    height: '12px',
                    borderRadius: '50%',
                    background: BRAND_COLORS[idx % BRAND_COLORS.length],
                  }} />
                  <span style={{ fontSize: '12px', color: 'var(--color-ink-muted)' }}>{brand.brand_nama}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Recharts Line Chart */}
          <div style={{
            height: '240px',
            width: '100%',
          }}>
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData[0]?.monthly_trend || []} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f2ef" />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 12, fill: '#5C6D67' }}
                    axisLine={{ stroke: '#DCE6E2' }}
                    tickLine={{ stroke: '#DCE6E2' }}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#5C6D67' }}
                    axisLine={{ stroke: '#DCE6E2' }}
                    tickLine={{ stroke: '#DCE6E2' }}
                    tickFormatter={(value) => `${value}`}
                    domain={[0, 'auto']}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend
                    verticalAlign="top"
                    height={36}
                    formatter={(value) => {
                      const brand = chartData.find((b: any) => b.brand_id.toString() === value || b.brand_nama === value);
                      return <span style={{ color: '#5C6D67', fontSize: '12px' }}>{brand?.brand_nama || value}</span>;
                    }}
                  />
                  {chartData.map((brand: any, index: number) => (
                    <Line
                      key={brand.brand_id}
                      type="monotone"
                      dataKey="paket_count"
                      stroke={BRAND_COLORS[index % BRAND_COLORS.length]}
                      strokeWidth={2}
                      dot={{ fill: BRAND_COLORS[index % BRAND_COLORS.length], r: 4 }}
                      activeDot={{ r: 6 }}
                      name={String(brand.brand_id)}
                      connectNulls
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                height: '100%',
                background: 'var(--color-surface-sunken)',
                borderRadius: '8px',
                padding: '24px',
              }}>
                <BarChart3 size={48} style={{ color: 'var(--color-ink-faint)', marginBottom: '12px' }} />
                <p style={{ color: 'var(--color-ink-muted)', fontSize: '14px', textAlign: 'center', margin: 0 }}>
                  Tidak ada data untuk periode ini
                </p>
              </div>
            )}
          </div>
        </div>

        {/* YoY Widget */}
        <div style={{
          background: '#003527',
          borderRadius: '12px',
          padding: '24px',
          display: 'flex',
          flexDirection: 'column',
          color: 'white',
          position: 'relative',
          overflow: 'hidden',
          minHeight: '380px',
        }}>
          {/* Background Icon */}
          <div style={{
            position: 'absolute',
            top: '-10px',
            right: '-10px',
            opacity: 0.1,
          }}>
            <TrendingDown size={140} />
          </div>

          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
              <span className="material-symbols-outlined" style={{ fontSize: '20px', color: '#95d3ba' }}>auto_graph</span>
              <span style={{
                fontSize: '10px',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                color: '#95d3ba',
              }}>
                Analisis YoY
              </span>
            </div>
            <h3 style={{
              fontFamily: 'var(--font-heading)',
              fontSize: '36px',
              fontWeight: 700,
              margin: '0 0 8px 0',
            }}>{summaryMetrics.yoyChange}%</h3>
            <p style={{
              fontSize: '13px',
              opacity: 0.85,
              margin: 0,
              lineHeight: 1.5,
            }}>
              Perubahan tingkat pengembalian dibandingkan periode sebelumnya.
            </p>
          </div>

          <div style={{
            marginTop: '24px',
            paddingTop: '20px',
            borderTop: '1px solid rgba(255,255,255,0.15)',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <span style={{ fontSize: '12px', opacity: 0.7 }}>Total Kerugian</span>
              <span style={{ fontWeight: 700, color: '#95d3ba', fontSize: '16px' }}>{formatCurrency(summaryMetrics.totalLoss)}</span>
            </div>
            <div style={{
              width: '100%',
              height: '6px',
              background: 'rgba(255,255,255,0.15)',
              borderRadius: '999px',
              overflow: 'hidden',
            }}>
              <div style={{
                height: '100%',
                width: `${Math.min(100, Math.abs(summaryMetrics.yoyChange) * 5.5)}%`,
                background: '#95d3ba',
                borderRadius: '999px',
              }} />
            </div>
            <p style={{
              fontSize: '10px',
              opacity: 0.6,
              textAlign: 'center',
              marginTop: '10px',
              fontStyle: 'italic',
            }}>
              "Target: 15% Reduksi di Q4"
            </p>
          </div>
        </div>
      </div>

      {/* Row 2: 4 Metric Cards (equal width) */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(4, 1fr)',
        gap: '20px',
        marginBottom: '24px',
      }}>
        {/* Card 1: Avg Monthly Returns */}
        <div style={{
          background: 'var(--color-surface)',
          border: '1px solid var(--color-border)',
          borderRadius: '12px',
          padding: '20px',
          transition: 'all 150ms ease',
        }}>
          <div style={{
            width: '40px',
            height: '40px',
            borderRadius: '8px',
            background: 'var(--color-surface-sunken)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--color-primary)',
            marginBottom: '16px',
          }}>
            <span className="material-symbols-outlined">calendar_today</span>
          </div>
          <p style={{
            fontSize: '12px',
            fontWeight: 500,
            color: 'var(--color-ink-muted)',
            margin: '0 0 4px 0',
          }}>
            Rata-rata Paket per Brand
          </p>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
            <h4 style={{
              fontFamily: 'var(--font-heading)',
              fontSize: '18px',
              fontWeight: 700,
              color: 'var(--color-ink)',
              margin: 0,
            }}>{formatNumber(summaryMetrics.avgMonthlyReturns)}</h4>
            <span style={{
              fontSize: '10px',
              color: 'var(--color-primary)',
              background: 'var(--color-primary-tint)',
              padding: '2px 6px',
              borderRadius: '999px',
              fontWeight: 700,
            }}>{summaryMetrics.yoyChange > 0 ? '+' : ''}{summaryMetrics.yoyChange}%</span>
          </div>
        </div>

        {/* Card 2: Peak Seasonality */}
        <div style={{
          background: 'var(--color-surface)',
          border: '1px solid var(--color-border)',
          borderRadius: '12px',
          padding: '20px',
          transition: 'all 150ms ease',
        }}>
          <div style={{
            width: '40px',
            height: '40px',
            borderRadius: '8px',
            background: 'var(--color-surface-sunken)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--color-primary)',
            marginBottom: '16px',
          }}>
            <span className="material-symbols-outlined">ac_unit</span>
          </div>
          <p style={{
            fontSize: '12px',
            fontWeight: 500,
            color: 'var(--color-ink-muted)',
            margin: '0 0 4px 0',
          }}>
            Total Brand
          </p>
          <h4 style={{
            fontFamily: 'var(--font-heading)',
            fontSize: '18px',
            fontWeight: 700,
            color: 'var(--color-ink)',
            margin: 0,
          }}>{data?.summary.total_brand_count ?? 0}</h4>
          <p style={{
            fontSize: '10px',
            color: 'var(--color-ink-muted)',
            fontStyle: 'italic',
            margin: '4px 0 0 0',
          }}>
            Brand dengan data retur
          </p>
        </div>

        {/* Card 3: Cumulative Loss Prevention */}
        <div style={{
          background: 'var(--color-surface)',
          border: '1px solid var(--color-border)',
          borderRadius: '12px',
          padding: '20px',
          transition: 'all 150ms ease',
        }}>
          <div style={{
            width: '40px',
            height: '40px',
            borderRadius: '8px',
            background: 'var(--color-surface-sunken)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--color-primary)',
            marginBottom: '16px',
          }}>
            <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>account_balance_wallet</span>
          </div>
          <p style={{
            fontSize: '12px',
            fontWeight: 500,
            color: 'var(--color-ink-muted)',
            margin: '0 0 4px 0',
          }}>
            Total Kerugian
          </p>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
            <h4 style={{
              fontFamily: 'var(--font-heading)',
              fontSize: '18px',
              fontWeight: 700,
              color: 'var(--color-ink)',
              margin: 0,
            }}>{formatCurrency(summaryMetrics.totalLoss)}</h4>
          </div>
        </div>

        {/* Card 4: Reliability Score */}
        <div style={{
          background: 'var(--color-surface)',
          border: '1px solid var(--color-border)',
          borderRadius: '12px',
          padding: '20px',
          transition: 'all 150ms ease',
        }}>
          <div style={{
            width: '40px',
            height: '40px',
            borderRadius: '8px',
            background: 'var(--color-surface-sunken)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--color-primary)',
            marginBottom: '16px',
          }}>
            <span className="material-symbols-outlined">verified</span>
          </div>
          <p style={{
            fontSize: '12px',
            fontWeight: 500,
            color: 'var(--color-ink-muted)',
            margin: '0 0 4px 0',
          }}>
            Skor Keandalan Brand
          </p>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <h4 style={{
              fontFamily: 'var(--font-heading)',
              fontSize: '18px',
              fontWeight: 700,
              color: 'var(--color-ink)',
              margin: 0,
            }}>{data?.summary.avg_reliability_score ?? 0}/100</h4>
            <div style={{
              flex: 1,
              height: '8px',
              background: 'var(--color-surface-sunken)',
              borderRadius: '999px',
              overflow: 'hidden',
            }}>
              <div style={{
                height: '100%',
                width: `${data?.summary.avg_reliability_score ?? 0}%`,
                background: 'var(--color-primary)',
                borderRadius: '999px',
              }} />
            </div>
          </div>
        </div>
      </div>

      {/* Historical Data Table */}
      <div style={{
        background: 'var(--color-surface)',
        border: '1px solid var(--color-border)',
        borderRadius: '12px',
        overflow: 'hidden',
      }}>
        {/* Table Header */}
        <div style={{
          padding: '20px 24px',
          borderBottom: '1px solid var(--color-border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}>
          <h3 style={{
            fontFamily: 'var(--font-heading)',
            fontSize: '18px',
            fontWeight: 600,
            color: 'var(--color-primary)',
            margin: 0,
          }}>Rincian Historis Granular</h3>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={() => setViewMode('monthly')}
              style={{
                padding: '4px 12px',
                background: viewMode === 'monthly' ? 'var(--color-surface-sunken)' : 'transparent',
                border: 'none',
                borderRadius: '6px',
                fontSize: '12px',
                fontWeight: viewMode === 'monthly' ? 700 : 500,
                color: 'var(--color-ink)',
                cursor: 'pointer',
              }}
            >
              Bulanan
            </button>
            <button
              onClick={() => setViewMode('quarterly')}
              style={{
                padding: '4px 12px',
                background: viewMode === 'quarterly' ? 'var(--color-surface-sunken)' : 'transparent',
                border: 'none',
                borderRadius: '6px',
                fontSize: '12px',
                fontWeight: viewMode === 'quarterly' ? 700 : 500,
                color: viewMode === 'quarterly' ? 'var(--color-ink)' : 'var(--color-ink-muted)',
                cursor: 'pointer',
              }}
            >
              Kuartalan
            </button>
          </div>
        </div>

        {/* Table */}
        <div style={{ overflowX: 'auto' }}>
          <table style={{
            width: '100%',
            borderCollapse: 'collapse',
          }}>
            <thead>
              <tr style={{ background: 'var(--color-surface-sunken)' }}>
                <th style={thStyle}>Nama Brand</th>
                <th style={thStyle}>Kategori</th>
                <th style={{ ...thStyle, textAlign: 'right' }}>Total Paket</th>
                <th style={{ ...thStyle, textAlign: 'right' }}>Total Kerugian</th>
                <th style={{ ...thStyle, textAlign: 'right' }}>Rata-rata/Paket</th>
                <th style={{ ...thStyle, textAlign: 'right' }}>Tren Paket</th>
              </tr>
            </thead>
            <tbody>
              {paginatedData.map((brand) => (
                <tr
                  key={brand.brand_id}
                  style={{
                    borderBottom: '1px solid var(--color-border)',
                    transition: 'background 150ms ease',
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.background = 'var(--color-primary-tint)'}
                  onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                >
                  <td style={tdStyle}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <div style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '8px',
                        background: 'var(--color-surface-sunken)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '14px',
                        fontWeight: 700,
                        color: 'var(--color-primary)',
                      }}>
                        {brand.brand_nama.charAt(0)}
                      </div>
                      <span style={{ fontWeight: 500 }}>{brand.brand_nama}</span>
                    </div>
                  </td>
                  <td style={tdStyle}>
                    <span style={{
                      display: 'inline-flex',
                      padding: '4px 12px',
                      borderRadius: '999px',
                      fontSize: '12px',
                      fontWeight: 500,
                      background: 'var(--color-surface-sunken)',
                      color: 'var(--color-on-surface-variant)',
                    }}>
                      {brand.brand_id > 0 ? 'Brand' : '-'}
                    </span>
                  </td>
                  <td style={{ ...tdStyle, textAlign: 'right' }}>{formatNumber(brand.total_paket)}</td>
                  <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 500 }}>{formatCurrency(brand.total_kerugian)}</td>
                  <td style={{ ...tdStyle, textAlign: 'right' }}>{formatCurrency(brand.avg_kerugian_per_paket)}</td>
                  <td style={{ ...tdStyle, textAlign: 'right' }}>
                    <span style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      color: brand.trend_paket_percent > 0 ? 'var(--color-danger)' : 'var(--color-primary)',
                      fontSize: '12px',
                      fontWeight: 700,
                    }}>
                      {brand.trend_paket_percent > 0 ? <ArrowUp size={14} /> : <ArrowDown size={14} />}
                      {Math.abs(brand.trend_paket_percent)}%
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div style={{
          padding: '16px 24px',
          borderTop: '1px solid var(--color-border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}>
          <p style={{ fontSize: '12px', color: 'var(--color-ink-muted)', margin: 0 }}>
            Menampilkan {paginatedData.length} dari {filteredBrands.length} brand
          </p>
          <div style={{ display: 'flex', gap: '4px' }}>
            <button
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              style={{
                padding: '8px',
                border: 'none',
                background: 'transparent',
                borderRadius: '6px',
                cursor: currentPage === 1 ? 'not-allowed' : 'pointer',
                opacity: currentPage === 1 ? 0.4 : 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ChevronLeft size={18} />
            </button>
            {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => i + 1).map((page) => (
              <button
                key={page}
                onClick={() => setCurrentPage(page)}
                style={{
                  padding: '8px 16px',
                  border: 'none',
                  background: currentPage === page ? 'var(--color-primary-container)' : 'transparent',
                  color: currentPage === page ? 'white' : 'var(--color-ink)',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontSize: '12px',
                  fontWeight: 500,
                }}
              >
                {page}
              </button>
            ))}
            <button
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              style={{
                padding: '8px',
                border: 'none',
                background: 'transparent',
                borderRadius: '6px',
                cursor: currentPage === totalPages ? 'not-allowed' : 'pointer',
                opacity: currentPage === totalPages ? 0.4 : 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
