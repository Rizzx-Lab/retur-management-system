/**
 * BrandPerformanceReport - Laporan Performansi Brand
 * Diakses via tombol "Buka Analytics" di BrandView (bukan di sidebar)
 * Mengikuti struktur PlatformDetailView untuk layout full-width yang konsisten
 */

import { useState, useEffect, useRef } from 'react';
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
  Loader2,
  X,
} from 'lucide-react';
import { getBrandPerformance } from '../../services/dashboardApi';
import type { BrandPerformanceResponse, BrandPerformanceItem } from '../../types';
import { formatDateFromDate } from '../../utils/dateUtils';

// Common styles
const cardStyle: React.CSSProperties = {
  background: 'white',
  borderRadius: '12px',
  border: '1px solid var(--color-border)',
  padding: '20px',
};

const thStyle: React.CSSProperties = {
  padding: '12px 24px',
  textAlign: 'left',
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

// EKSPEDISI_COLORS for donut chart
const EKSPEDISI_COLORS = [
  'var(--color-primary)',
  'var(--color-secondary)',
  'var(--color-danger)',
  '#95d3ba',
  '#505f76',
];

export function BrandPerformanceReport() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<BrandPerformanceResponse | null>(null);
  const [selectedBrand, setSelectedBrand] = useState<BrandPerformanceItem | null>(null);
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly' | 'custom'>('monthly');

  // Custom date range state
  const [customFrom, setCustomFrom] = useState<string>('');
  const [customTo, setCustomTo] = useState<string>('');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const datePickerRef = useRef<HTMLDivElement>(null);

  const itemsPerPage = 10;

  // Close date picker on outside click (reused pattern from BrandHistoricalComparison.tsx)
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (datePickerRef.current && !datePickerRef.current.contains(e.target as Node)) {
        setShowDatePicker(false);
      }
    }
    if (showDatePicker) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showDatePicker]);

  // Fetch data from API
  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      setError(null);
      try {
        const params: Parameters<typeof getBrandPerformance>[0] = {};

        if (period === 'custom') {
          // When Custom is selected, send from/to if both are set
          if (customFrom && customTo) {
            params.from = customFrom;
            params.to = customTo;
          }
        } else {
          // For preset periods, send period only
          params.period = period;
        }

        const result = await getBrandPerformance(params);
        setData(result);
      } catch (err) {
        console.error('Failed to fetch brand performance data:', err);
        setError('Gagal memuat data. Silakan coba lagi.');
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [period, customFrom, customTo]);

  // Filter brands based on search
  const filteredBrands = (data?.brands ?? []).filter(brand =>
    brand.nama.toLowerCase().includes(search.toLowerCase())
  );

  // Pagination
  const totalPages = Math.ceil(filteredBrands.length / itemsPerPage);
  const paginatedBrands = filteredBrands.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  // Date range calculations for header display
  const now = new Date();
  const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);

  // Calculate date range label for header display
  const hasCustomRange = customFrom && customTo;
  const isCustomSelected = period === 'custom';
  const dateRange = hasCustomRange && isCustomSelected
    ? `${formatDateFromDate(new Date(customFrom))} - ${formatDateFromDate(new Date(customTo))}`
    : `${formatDateFromDate(firstDay)} - ${formatDateFromDate(now)}`;

  const formatRupiah = (num: number) => {
    if (num >= 1000000) {
      return `Rp ${(num / 1000000).toFixed(1)}M`;
    }
    if (num >= 1000) {
      return `Rp ${(num / 1000).toFixed(0)}K`;
    }
    return `Rp ${num.toLocaleString('id-ID')}`;
  };

  const getChangeIcon = (change: number) => {
    if (change > 0) return <ArrowUp size={14} />;
    if (change < 0) return <ArrowDown size={14} />;
    return <Minus size={14} />;
  };

  const getChangeColor = (change: number) => {
    if (change > 0) return 'var(--color-danger)';
    if (change < 0) return 'var(--color-primary)';
    return 'var(--color-on-surface-variant)';
  };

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
  if (error || !data) {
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
        <BarChart2 size={48} style={{ color: 'var(--color-danger)', opacity: 0.5 }} />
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

  const { summary, top_brand_chart, ekspedisi_breakdown } = data;

  // Calculate max for bar chart
  const maxChartValue = Math.max(...top_brand_chart.map(b => b.paket_count), 1);

  // Calculate donut chart angles
  let currentAngle = 0;
  const donutData = ekspedisi_breakdown.map((item, index) => {
    const angle = item.percentage * 3.6;
    const result = {
      ...item,
      startAngle: currentAngle,
      endAngle: currentAngle + angle,
      color: EKSPEDISI_COLORS[index % EKSPEDISI_COLORS.length],
    };
    currentAngle += angle;
    return result;
  });

  return (
    <div style={{ padding: '24px' }}>
      {/* Breadcrumbs */}
      <div style={{ marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '4px' }}>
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
          Manajemen Brand
        </button>
        <ChevronRight size={14} style={{ color: 'var(--color-ink-muted)' }} />
        <span style={{ color: 'var(--color-primary)', fontWeight: 600, fontSize: '12px' }}>Laporan Performansi</span>
      </div>

      {/* Page Title & Actions */}
      <div style={{
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: '24px',
        flexWrap: 'wrap',
        gap: '16px',
      }}>
        <div>
          <h1 style={{
            fontFamily: 'var(--font-heading)',
            fontSize: '30px',
            fontWeight: 700,
            color: 'var(--color-ink)',
            margin: '0 0 4px 0',
          }}>Laporan Performansi Brand</h1>
          <p style={{
            fontSize: '14px',
            color: 'var(--color-ink-muted)',
            margin: 0,
          }}>
            Analisis data pengembalian produk untuk efisiensi operasional.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '8px 16px',
            background: 'white',
            border: '1px solid var(--color-border)',
            borderRadius: '12px',
            fontSize: '12px',
            fontWeight: 500,
            color: 'var(--color-ink-muted)',
          }}>
            <Calendar size={18} />
            <span>{dateRange}</span>
          </div>
          <button style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 20px',
            background: 'var(--color-primary)',
            color: 'white',
            border: 'none',
            borderRadius: '12px',
            fontSize: '12px',
            fontWeight: 600,
            cursor: 'pointer',
            boxShadow: '0 1px 2px rgba(0, 0, 0, 0.1)',
          }}>
            <Download size={18} />
            <span>Ekspor Laporan Detail</span>
          </button>
        </div>
      </div>

      {/* High-level Metrics Bento */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(4, 1fr)',
        gap: '20px',
        marginBottom: '24px',
      }}>
        {/* Total Paket Retur */}
        <div style={{ ...cardStyle }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
            <div style={{
              width: '40px',
              height: '40px',
              borderRadius: '12px',
              background: 'rgba(186, 26, 26, 0.1)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--color-danger)',
            }}>
              <RefreshCw size={20} />
            </div>
            <span style={{
              fontSize: '12px',
              fontWeight: 600,
              color: summary.trend_paket_percent > 0 ? 'var(--color-danger)' : 'var(--color-primary)',
              display: 'flex',
              alignItems: 'center',
              gap: '2px',
            }}>
              {summary.trend_paket_percent > 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
              {Math.abs(summary.trend_paket_percent)}%
            </span>
          </div>
          <p style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-ink-muted)', margin: '0 0 4px 0' }}>Total Paket Retur</p>
          <h3 style={{
            fontFamily: 'var(--font-heading)',
            fontSize: '30px',
            fontWeight: 700,
            color: 'var(--color-ink)',
            margin: 0,
          }}>{summary.total_paket.toLocaleString('id-ID')}</h3>
        </div>

        {/* Total Kerugian */}
        <div style={{ ...cardStyle }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
            <div style={{
              width: '40px',
              height: '40px',
              borderRadius: '12px',
              background: 'rgba(0, 53, 39, 0.1)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--color-primary)',
            }}>
              <Layers size={20} />
            </div>
          </div>
          <p style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-ink-muted)', margin: '0 0 4px 0' }}>Total Kerugian</p>
          <h3 style={{
            fontFamily: 'var(--font-heading)',
            fontSize: '30px',
            fontWeight: 700,
            color: 'var(--color-ink)',
            margin: 0,
          }}>{formatRupiah(summary.total_kerugian)}</h3>
        </div>

        {/* Avg Kerugian per Paket */}
        <div style={{ ...cardStyle }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
            <div style={{
              width: '40px',
              height: '40px',
              borderRadius: '12px',
              background: 'rgba(0, 53, 39, 0.1)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--color-primary)',
            }}>
              <Clock size={20} />
            </div>
          </div>
          <p style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-ink-muted)', margin: '0 0 4px 0' }}>Rata-rata Kerugian per Paket</p>
          <h3 style={{
            fontFamily: 'var(--font-heading)',
            fontSize: '30px',
            fontWeight: 700,
            color: 'var(--color-ink)',
            margin: 0,
          }}>{formatRupiah(summary.avg_kerugian_per_paket)}</h3>
        </div>

        {/* Tren vs Bulan Lalu */}
        <div style={{ ...cardStyle }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
            <div style={{
              width: '40px',
              height: '40px',
              borderRadius: '12px',
              background: 'rgba(0, 53, 39, 0.15)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--color-primary)',
            }}>
              <PiggyBank size={20} />
            </div>
          </div>
          <p style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-ink-muted)', margin: '0 0 4px 0' }}>Tren vs Bulan Lalu</p>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
            <h3 style={{
              fontFamily: 'var(--font-heading)',
              fontSize: '30px',
              fontWeight: 700,
              color: 'var(--color-ink)',
              margin: 0,
            }}>
              {summary.trend_paket_percent > 0 ? '+' : ''}{summary.trend_paket_percent}%
            </h3>
            <span style={{
              fontSize: '12px',
              color: 'var(--color-ink-muted)',
            }}>
              ({summary.paket_bulan_ini} vs {summary.paket_bulan_lalu})
            </span>
          </div>
        </div>
      </div>

      {/* Visualizations Row */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 1fr)',
        gap: '20px',
        marginBottom: '24px',
      }}>
        {/* Bar Chart: Top 5 Brand */}
        <div style={{
          gridColumn: 'span 2',
          background: 'white',
          borderRadius: '12px',
          border: '1px solid var(--color-border)',
          padding: '24px',
        }}>
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '24px',
          }}>
            <h4 style={{
              fontFamily: 'var(--font-heading)',
              fontSize: '18px',
              fontWeight: 600,
              color: 'var(--color-ink)',
              margin: 0,
            }}>Top 5 Brand berdasarkan Volume Retur</h4>
            <button style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '32px',
              height: '32px',
              border: 'none',
              background: 'transparent',
              borderRadius: '8px',
              color: 'var(--color-ink-muted)',
              cursor: 'pointer',
            }}>
              <span className="material-symbols-outlined">more_vert</span>
            </button>
          </div>
          {top_brand_chart.length === 0 ? (
            <div style={{
              height: '256px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--color-ink-muted)',
            }}>
              <BarChart2 size={48} style={{ opacity: 0.5, marginBottom: '12px' }} />
              <p>Belum ada data</p>
            </div>
          ) : (
            <div style={{
              position: 'relative',
              height: '256px',
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'space-between',
              gap: '16px',
              padding: '0 16px',
            }}>
              {top_brand_chart.map((brand, index) => (
                <div key={brand.id} style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '12px',
                  flex: 1,
                  maxWidth: '80px',
                }}>
                  <span style={{
                    fontSize: '12px',
                    fontWeight: 600,
                    color: 'var(--color-ink)',
                  }}>
                    {brand.paket_count}
                  </span>
                  <div style={{
                    width: '100%',
                    background: 'var(--color-primary)',
                    borderRadius: '4px 4px 0 0',
                    height: `${(brand.paket_count / maxChartValue) * 200}px`,
                    opacity: 1 - (index * 0.15),
                    minHeight: '4px',
                  }} />
                  <span style={{
                    fontSize: '12px',
                    fontWeight: 500,
                    color: 'var(--color-ink-muted)',
                    textAlign: 'center',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    maxWidth: '80px',
                  }}>{brand.nama}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Donut Chart: Ekspedisi Breakdown */}
        <div style={{ ...cardStyle }}>
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '24px',
          }}>
            <h4 style={{
              fontFamily: 'var(--font-heading)',
              fontSize: '18px',
              fontWeight: 600,
              color: 'var(--color-ink)',
              margin: 0,
            }}>Breakdown Ekspedisi</h4>
          </div>
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '24px',
          }}>
            {ekspedisi_breakdown.length === 0 ? (
              <div style={{
                height: '192px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--color-ink-muted)',
              }}>
                <BarChart2 size={48} style={{ opacity: 0.5, marginBottom: '12px' }} />
                <p>Belum ada data</p>
              </div>
            ) : (
              <>
                <div style={{
                  position: 'relative',
                  width: '192px',
                  height: '192px',
                }}>
                  <div style={{
                    width: '100%',
                    height: '100%',
                    borderRadius: '50%',
                    background: `conic-gradient(
                      ${donutData.map((d, i) =>
                        `${d.color} ${i === 0 ? 0 : donutData.slice(0, i).reduce((sum, item) => sum + item.percentage * 3.6, 0)}deg ${d.endAngle}deg`
                      ).join(', ')}
                    )`,
                  }} />
                  <div style={{
                    position: 'absolute',
                    inset: '18px',
                    background: 'white',
                    borderRadius: '50%',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                    <span style={{
                      fontFamily: 'var(--font-heading)',
                      fontSize: '24px',
                      fontWeight: 700,
                      color: 'var(--color-primary)',
                    }}>{summary.total_paket}</span>
                    <span style={{
                      fontSize: '12px',
                      color: 'var(--color-ink-muted)',
                    }}>Total</span>
                  </div>
                </div>
                <div style={{
                  width: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                }}>
                  {donutData.map((item) => (
                    <div key={item.id} style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <div style={{
                          width: '12px',
                          height: '12px',
                          borderRadius: '50%',
                          background: item.color,
                        }} />
                        <span style={{ fontSize: '14px', color: 'var(--color-ink)' }}>{item.nama}</span>
                      </div>
                      <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-ink)' }}>{item.percentage}%</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Detailed Performance Table */}
      <div style={{
        background: 'white',
        borderRadius: '12px',
        border: '1px solid var(--color-border)',
        overflow: 'hidden',
        marginBottom: '24px',
      }}>
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '20px',
          borderBottom: '1px solid var(--color-border)',
          flexWrap: 'wrap',
          gap: '16px',
        }}>
          <h4 style={{
            fontFamily: 'var(--font-heading)',
            fontSize: '18px',
            fontWeight: 600,
            color: 'var(--color-ink)',
            margin: 0,
          }}>Detail Performa Brand</h4>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            {/* Period Filter with Custom Date Range */}
            <div style={{ display: 'flex', gap: '4px' }}>
              {(['daily', 'weekly', 'monthly'] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => {
                    setPeriod(p);
                    setCurrentPage(1);
                    setShowDatePicker(false);
                  }}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '6px',
                    border: '1px solid',
                    borderColor: period === p ? 'var(--color-primary)' : 'var(--color-border)',
                    background: period === p ? 'var(--color-primary)' : 'white',
                    color: period === p ? 'white' : 'var(--color-ink-muted)',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    transition: 'all 0.15s',
                  }}
                >
                  {p === 'daily' ? 'Harian' : p === 'weekly' ? 'Mingguan' : 'Bulanan'}
                </button>
              ))}
              <button
                onClick={() => {
                  setPeriod('custom');
                  setCurrentPage(1);
                  setShowDatePicker((v) => !v);
                }}
                style={{
                  padding: '6px 12px',
                  borderRadius: '6px',
                  border: '1px solid',
                  borderColor: period === 'custom' ? 'var(--color-primary)' : 'var(--color-border)',
                  background: period === 'custom' ? 'var(--color-primary)' : 'white',
                  color: period === 'custom' ? 'white' : 'var(--color-ink-muted)',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  transition: 'all 0.15s',
                }}
              >
                Custom
              </button>
            </div>

            {/* Date Picker Dropdown (reused pattern from BrandHistoricalComparison.tsx lines 374-470) */}
            {period === 'custom' && (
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
                  {hasCustomRange
                    ? `${formatDateFromDate(new Date(customFrom))} - ${formatDateFromDate(new Date(customTo))}`
                    : 'Pilih Tanggal'}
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

                {showDatePicker && (
                  <div style={{
                    position: 'absolute',
                    top: 'calc(100% + 6px)',
                    right: 0,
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

                    {/* Reset to preset button */}
                    <button
                      onClick={() => {
                        setCustomFrom('');
                        setCustomTo('');
                        setPeriod('monthly');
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
                      Kembali ke Rentang Default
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
            )}

            {/* Search */}
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Search size={18} style={{ position: 'absolute', left: '12px', color: 'var(--color-ink-muted)' }} />
              <input
                type="text"
                placeholder="Cari brand..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setCurrentPage(1);
                }}
                style={{
                  padding: '8px 12px 8px 40px',
                  border: '1px solid var(--color-border)',
                  borderRadius: '8px',
                  fontSize: '14px',
                  width: '200px',
                  outline: 'none',
                }}
              />
            </div>
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{
            width: '100%',
            borderCollapse: 'collapse',
          }}>
            <thead>
              <tr style={{ background: 'var(--color-surface-sunken)' }}>
                <th style={thStyle}>Nama Brand</th>
                <th style={thStyle}>Kategori</th>
                <th style={thStyle}>Total Paket</th>
                <th style={thStyle}>Total Kerugian</th>
                <th style={thStyle}>Rata-rata/Paket</th>
                <th style={thStyle}>Top Platform</th>
                <th style={thStyle}>Top Ekspedisi</th>
                <th style={thStyle}>Tren Paket</th>
                <th style={{ ...thStyle, textAlign: 'right' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {paginatedBrands.length === 0 ? (
                <tr>
                  <td colSpan={9} style={{ padding: '60px', textAlign: 'center', color: 'var(--color-ink-muted)' }}>
                    <BarChart2 size={48} style={{ margin: '0 auto 16px', opacity: 0.5 }} />
                    <p>Tidak ada brand yang cocok dengan pencarian.</p>
                  </td>
                </tr>
              ) : (
                paginatedBrands.map((brand) => (
                  <tr key={brand.id} style={{ borderBottom: '1px solid var(--color-border)' }}>
                    <td style={tdStyle}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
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
                          {brand.nama.charAt(0)}
                        </div>
                        <span style={{ fontWeight: 500 }}>{brand.nama}</span>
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
                        {brand.kategori}
                      </span>
                    </td>
                    <td style={tdStyle}>{brand.total_paket.toLocaleString('id-ID')}</td>
                    <td style={tdStyle}>{formatRupiah(brand.total_kerugian)}</td>
                    <td style={tdStyle}>{formatRupiah(brand.avg_kerugian)}</td>
                    <td style={tdStyle}>{brand.top_platform || '-'}</td>
                    <td style={tdStyle}>{brand.top_ekspedisi || '-'}</td>
                    <td style={tdStyle}>
                      <span style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        color: getChangeColor(brand.trend_paket_percent),
                      }}>
                        {getChangeIcon(brand.trend_paket_percent)}
                        {brand.trend_paket_percent > 0 ? '+' : ''}{brand.trend_paket_percent.toFixed(1)}%
                      </span>
                    </td>
                    <td style={{ ...tdStyle, textAlign: 'right' }}>
                      <button
                        onClick={() => setSelectedBrand(brand)}
                        style={{
                          color: 'var(--color-primary)',
                          fontSize: '12px',
                          fontWeight: 600,
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                        }}
                      >
                        Detail
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '16px 20px',
          borderTop: '1px solid var(--color-border)',
          background: 'var(--color-surface-sunken)',
          flexWrap: 'wrap',
          gap: '16px',
        }}>
          <p style={{ fontSize: '14px', color: 'var(--color-ink-muted)', margin: 0 }}>
            Menampilkan {((currentPage - 1) * itemsPerPage) + 1}-{Math.min(currentPage * itemsPerPage, filteredBrands.length)} dari {filteredBrands.length} brand
          </p>
          <div style={{ display: 'flex', gap: '4px' }}>
            <button
              onClick={() => setCurrentPage(p => p - 1)}
              disabled={currentPage === 1}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                minWidth: '32px',
                height: '32px',
                padding: '0 8px',
                border: '1px solid var(--color-border)',
                borderRadius: '8px',
                background: 'transparent',
                fontSize: '14px',
                fontWeight: 500,
                color: 'var(--color-ink)',
                cursor: currentPage === 1 ? 'not-allowed' : 'pointer',
                opacity: currentPage === 1 ? 0.5 : 1,
              }}
            >
              <ChevronLeft size={16} />
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
              <button
                key={page}
                onClick={() => setCurrentPage(page)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  minWidth: '32px',
                  height: '32px',
                  padding: '0 8px',
                  border: '1px solid var(--color-border)',
                  borderRadius: '8px',
                  background: currentPage === page ? 'var(--color-primary)' : 'transparent',
                  color: currentPage === page ? 'white' : 'var(--color-ink)',
                  fontSize: '14px',
                  fontWeight: 500,
                  cursor: 'pointer',
                }}
              >
                {page}
              </button>
            ))}
            <button
              onClick={() => setCurrentPage(p => p + 1)}
              disabled={currentPage === totalPages}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                minWidth: '32px',
                height: '32px',
                padding: '0 8px',
                border: '1px solid var(--color-border)',
                borderRadius: '8px',
                background: 'transparent',
                fontSize: '14px',
                fontWeight: 500,
                color: 'var(--color-ink)',
                cursor: currentPage === totalPages ? 'not-allowed' : 'pointer',
                opacity: currentPage === totalPages ? 0.5 : 1,
              }}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Bottom CTA */}
      <div style={{ display: 'flex', justifyContent: 'center', paddingBottom: '32px' }}>
        <button
          onClick={() => navigate('/dashboard/brand/performance/history')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            color: 'var(--color-primary)',
            fontSize: '14px',
            fontWeight: 700,
            background: 'none',
            border: 'none',
            cursor: 'pointer',
          }}
        >
          Lihat Perbandingan Brand Historis Lengkap
          <ArrowRight size={18} />
        </button>
      </div>

      {/* Detail Modal */}
      {selectedBrand && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '24px',
          }}
          onClick={() => setSelectedBrand(null)}
        >
          <div
            style={{
              background: 'white',
              borderRadius: '16px',
              width: '100%',
              maxWidth: '600px',
              maxHeight: '80vh',
              overflow: 'auto',
              boxShadow: '0 20px 60px rgba(0, 0, 0, 0.3)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '20px 24px',
              borderBottom: '1px solid var(--color-border)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '12px',
                  background: 'var(--color-primary-tint)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '20px',
                  fontWeight: 700,
                  color: 'var(--color-primary)',
                }}>
                  {selectedBrand.nama.charAt(0)}
                </div>
                <div>
                  <h3 style={{
                    fontFamily: 'var(--font-heading)',
                    fontSize: '20px',
                    fontWeight: 700,
                    color: 'var(--color-ink)',
                    margin: 0,
                  }}>{selectedBrand.nama}</h3>
                  <p style={{
                    fontSize: '12px',
                    color: 'var(--color-ink-muted)',
                    margin: 0,
                  }}>{selectedBrand.kategori || 'Tanpa Kategori'}</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedBrand(null)}
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '8px',
                  border: 'none',
                  background: 'var(--color-surface-sunken)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  color: 'var(--color-ink-muted)',
                }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Content */}
            <div style={{ padding: '24px' }}>
              {/* Summary Cards */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, 1fr)',
                gap: '16px',
                marginBottom: '24px',
              }}>
                <div style={{ ...cardStyle }}>
                  <p style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-ink-muted)', margin: '0 0 4px 0' }}>Total Paket Retur</p>
                  <h4 style={{ fontFamily: 'var(--font-heading)', fontSize: '24px', fontWeight: 700, color: 'var(--color-ink)', margin: 0 }}>
                    {selectedBrand.total_paket.toLocaleString('id-ID')}
                  </h4>
                </div>
                <div style={{ ...cardStyle }}>
                  <p style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-ink-muted)', margin: '0 0 4px 0' }}>Total Kerugian</p>
                  <h4 style={{ fontFamily: 'var(--font-heading)', fontSize: '24px', fontWeight: 700, color: 'var(--color-danger)', margin: 0 }}>
                    {formatRupiah(selectedBrand.total_kerugian)}
                  </h4>
                </div>
              </div>

              {/* Detail Info */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <h4 style={{
                  fontFamily: 'var(--font-heading)',
                  fontSize: '16px',
                  fontWeight: 600,
                  color: 'var(--color-ink)',
                  margin: 0,
                }}>Detail Informasi</h4>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px' }}>
                  <div style={{
                    padding: '12px 16px',
                    background: 'var(--color-surface-sunken)',
                    borderRadius: '8px',
                  }}>
                    <p style={{ fontSize: '11px', fontWeight: 500, color: 'var(--color-ink-muted)', margin: '0 0 4px 0' }}>Rata-rata Kerugian/Paket</p>
                    <p style={{ fontSize: '14px', fontWeight: 600, color: 'var(--color-ink)', margin: 0 }}>
                      {formatRupiah(selectedBrand.avg_kerugian)}
                    </p>
                  </div>

                  <div style={{
                    padding: '12px 16px',
                    background: 'var(--color-surface-sunken)',
                    borderRadius: '8px',
                  }}>
                    <p style={{ fontSize: '11px', fontWeight: 500, color: 'var(--color-ink-muted)', margin: '0 0 4px 0' }}>Top Platform</p>
                    <p style={{ fontSize: '14px', fontWeight: 600, color: 'var(--color-ink)', margin: 0 }}>
                      {selectedBrand.top_platform || '-'}
                    </p>
                  </div>

                  <div style={{
                    padding: '12px 16px',
                    background: 'var(--color-surface-sunken)',
                    borderRadius: '8px',
                  }}>
                    <p style={{ fontSize: '11px', fontWeight: 500, color: 'var(--color-ink-muted)', margin: '0 0 4px 0' }}>Top Ekspedisi</p>
                    <p style={{ fontSize: '14px', fontWeight: 600, color: 'var(--color-ink)', margin: 0 }}>
                      {selectedBrand.top_ekspedisi || '-'}
                    </p>
                  </div>

                  <div style={{
                    padding: '12px 16px',
                    background: 'var(--color-surface-sunken)',
                    borderRadius: '8px',
                  }}>
                    <p style={{ fontSize: '11px', fontWeight: 500, color: 'var(--color-ink-muted)', margin: '0 0 4px 0' }}>Kategori</p>
                    <p style={{ fontSize: '14px', fontWeight: 600, color: 'var(--color-ink)', margin: 0 }}>
                      {selectedBrand.kategori || '-'}
                    </p>
                  </div>
                </div>

                {/* Trend Info */}
                <h4 style={{
                  fontFamily: 'var(--font-heading)',
                  fontSize: '16px',
                  fontWeight: 600,
                  color: 'var(--color-ink)',
                  margin: '8px 0',
                }}>Tren Performa</h4>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px' }}>
                  <div style={{
                    padding: '12px 16px',
                    background: 'var(--color-surface-sunken)',
                    borderRadius: '8px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                  }}>
                    <div style={{
                      width: '40px',
                      height: '40px',
                      borderRadius: '8px',
                      background: selectedBrand.trend_paket_percent > 0 ? 'rgba(186, 26, 26, 0.1)' : 'rgba(0, 53, 39, 0.1)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: selectedBrand.trend_paket_percent > 0 ? 'var(--color-danger)' : 'var(--color-primary)',
                    }}>
                      {selectedBrand.trend_paket_percent > 0 ? <TrendingUp size={20} /> : <TrendingDown size={20} />}
                    </div>
                    <div>
                      <p style={{ fontSize: '11px', fontWeight: 500, color: 'var(--color-ink-muted)', margin: 0 }}>Tren Paket</p>
                      <p style={{
                        fontSize: '16px',
                        fontWeight: 700,
                        color: selectedBrand.trend_paket_percent > 0 ? 'var(--color-danger)' : 'var(--color-primary)',
                        margin: 0,
                      }}>
                        {selectedBrand.trend_paket_percent > 0 ? '+' : ''}{selectedBrand.trend_paket_percent.toFixed(1)}%
                      </p>
                    </div>
                  </div>

                  <div style={{
                    padding: '12px 16px',
                    background: 'var(--color-surface-sunken)',
                    borderRadius: '8px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                  }}>
                    <div style={{
                      width: '40px',
                      height: '40px',
                      borderRadius: '8px',
                      background: selectedBrand.trend_kerugian_percent > 0 ? 'rgba(186, 26, 26, 0.1)' : 'rgba(0, 53, 39, 0.1)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: selectedBrand.trend_kerugian_percent > 0 ? 'var(--color-danger)' : 'var(--color-primary)',
                    }}>
                      {selectedBrand.trend_kerugian_percent > 0 ? <TrendingUp size={20} /> : <TrendingDown size={20} />}
                    </div>
                    <div>
                      <p style={{ fontSize: '11px', fontWeight: 500, color: 'var(--color-ink-muted)', margin: 0 }}>Tren Kerugian</p>
                      <p style={{
                        fontSize: '16px',
                        fontWeight: 700,
                        color: selectedBrand.trend_kerugian_percent > 0 ? 'var(--color-danger)' : 'var(--color-primary)',
                        margin: 0,
                      }}>
                        {selectedBrand.trend_kerugian_percent > 0 ? '+' : ''}{selectedBrand.trend_kerugian_percent.toFixed(1)}%
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '12px',
              padding: '16px 24px',
              borderTop: '1px solid var(--color-border)',
            }}>
              <button
                onClick={() => setSelectedBrand(null)}
                style={{
                  padding: '10px 20px',
                  background: 'var(--color-surface-sunken)',
                  color: 'var(--color-ink)',
                  border: 'none',
                  borderRadius: '8px',
                  fontSize: '14px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Tutup
              </button>
              <button
                onClick={() => navigate('/dashboard/brand/performance/history')}
                style={{
                  padding: '10px 20px',
                  background: 'var(--color-primary)',
                  color: 'white',
                  border: 'none',
                  borderRadius: '8px',
                  fontSize: '14px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Lihat Historis
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
