/**
 * BrandHistoricalComparison - Brand Historical Comparison Page
 * Accessed via "Lihat Perbandingan Brand Historis Lengkap" button in BrandPerformanceReport
 * Full-width layout with bento grid design
 */

import { useState, useMemo } from 'react';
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

// Mock data for the comparison page
interface HistoricalData {
  id: number;
  period: string;
  quarter: string;
  brand: string;
  brandColor: string;
  totalScanned: number;
  returnVolume: number;
  estimatedLoss: number;
  improvement: number;
  returnRate: number;
}

const MOCK_BRANDS = [
  { name: 'Brand Alpha', key: 'alpha', color: '#064e3b' },
  { name: 'Brand Beta', key: 'beta', color: '#505f76' },
  { name: 'Brand Gamma', key: 'gamma', color: '#95d3ba' },
];

const MOCK_HISTORICAL_DATA: HistoricalData[] = [
  { id: 1, period: 'Sep 2023', quarter: 'Q3', brand: 'Brand Alpha', brandColor: '#064e3b', totalScanned: 45200, returnVolume: 1890, estimatedLoss: 124500, improvement: 12.4, returnRate: 4.2 },
  { id: 2, period: 'Sep 2023', quarter: 'Q3', brand: 'Brand Beta', brandColor: '#505f76', totalScanned: 32150, returnVolume: 2440, estimatedLoss: 168200, improvement: -2.1, returnRate: 7.6 },
  { id: 3, period: 'Sep 2023', quarter: 'Q3', brand: 'Brand Gamma', brandColor: '#95d3ba', totalScanned: 18900, returnVolume: 760, estimatedLoss: 42300, improvement: 5.8, returnRate: 4.0 },
  { id: 4, period: 'Agt 2023', quarter: 'Q3', brand: 'Brand Alpha', brandColor: '#064e3b', totalScanned: 41800, returnVolume: 2105, estimatedLoss: 138900, improvement: 8.2, returnRate: 5.0 },
  { id: 5, period: 'Agt 2023', quarter: 'Q3', brand: 'Brand Beta', brandColor: '#505f76', totalScanned: 29800, returnVolume: 1980, estimatedLoss: 142000, improvement: 3.5, returnRate: 6.6 },
  { id: 6, period: 'Agt 2023', quarter: 'Q3', brand: 'Brand Gamma', brandColor: '#95d3ba', totalScanned: 17500, returnVolume: 680, estimatedLoss: 38900, improvement: 4.2, returnRate: 3.9 },
  { id: 7, period: 'Jul 2023', quarter: 'Q3', brand: 'Brand Alpha', brandColor: '#064e3b', totalScanned: 38500, returnVolume: 1850, estimatedLoss: 121000, improvement: 6.8, returnRate: 4.8 },
  { id: 8, period: 'Jul 2023', quarter: 'Q3', brand: 'Brand Beta', brandColor: '#505f76', totalScanned: 27500, returnVolume: 2100, estimatedLoss: 145000, improvement: -1.2, returnRate: 7.6 },
  { id: 9, period: 'Jul 2023', quarter: 'Q3', brand: 'Brand Gamma', brandColor: '#95d3ba', totalScanned: 15200, returnVolume: 580, estimatedLoss: 32500, improvement: 3.8, returnRate: 3.8 },
  { id: 10, period: 'Jun 2023', quarter: 'Q2', brand: 'Brand Alpha', brandColor: '#064e3b', totalScanned: 36200, returnVolume: 1920, estimatedLoss: 126500, improvement: 7.5, returnRate: 5.3 },
  { id: 11, period: 'Jun 2023', quarter: 'Q2', brand: 'Brand Beta', brandColor: '#505f76', totalScanned: 25200, returnVolume: 2050, estimatedLoss: 138000, improvement: 2.1, returnRate: 8.1 },
  { id: 12, period: 'Jun 2023', quarter: 'Q2', brand: 'Brand Gamma', brandColor: '#95d3ba', totalScanned: 14200, returnVolume: 520, estimatedLoss: 29500, improvement: 4.5, returnRate: 3.7 },
  { id: 13, period: 'Mei 2023', quarter: 'Q2', brand: 'Brand Alpha', brandColor: '#064e3b', totalScanned: 34800, returnVolume: 1780, estimatedLoss: 116800, improvement: 9.2, returnRate: 5.1 },
  { id: 14, period: 'Mei 2023', quarter: 'Q2', brand: 'Brand Beta', brandColor: '#505f76', totalScanned: 26800, returnVolume: 2180, estimatedLoss: 145600, improvement: -0.8, returnRate: 8.1 },
  { id: 15, period: 'Mei 2023', quarter: 'Q2', brand: 'Brand Gamma', brandColor: '#95d3ba', totalScanned: 13800, returnVolume: 480, estimatedLoss: 27800, improvement: 5.1, returnRate: 3.5 },
  { id: 16, period: 'Apr 2023', quarter: 'Q2', brand: 'Brand Alpha', brandColor: '#064e3b', totalScanned: 33200, returnVolume: 1650, estimatedLoss: 108300, improvement: 10.5, returnRate: 5.0 },
  { id: 17, period: 'Apr 2023', quarter: 'Q2', brand: 'Brand Beta', brandColor: '#505f76', totalScanned: 24500, returnVolume: 1950, estimatedLoss: 130500, improvement: 1.5, returnRate: 8.0 },
  { id: 18, period: 'Apr 2023', quarter: 'Q2', brand: 'Brand Gamma', brandColor: '#95d3ba', totalScanned: 12800, returnVolume: 450, estimatedLoss: 26200, improvement: 6.2, returnRate: 3.5 },
];

type ViewMode = 'monthly' | 'quarterly';

export function BrandHistoricalComparison() {
  const navigate = useNavigate();
  const [viewMode, setViewMode] = useState<ViewMode>('monthly');
  const [selectedDateRange] = useState('12 Bulan Terakhir');
  const [selectedBrand, setSelectedBrand] = useState('Semua Brand');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Process chart data from MOCK_HISTORICAL_DATA
  const chartData = useMemo(() => {
    // Get unique periods and sort them
    const periods = [...new Set(MOCK_HISTORICAL_DATA.map(d => d.period))].sort((a, b) => {
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'];
      const [monthA, yearA] = a.split(' ');
      const [monthB, yearB] = b.split(' ');
      const yearDiff = parseInt(yearA) - parseInt(yearB);
      if (yearDiff !== 0) return yearDiff;
      return months.indexOf(monthA) - months.indexOf(monthB);
    });

    // Group data by period and brand
    return periods.map(period => {
      const periodData: Record<string, number | string> = { period };

      MOCK_BRANDS.forEach(brand => {
        const dataPoint = MOCK_HISTORICAL_DATA.find(
          d => d.period === period && d.brand === `Brand ${brand.name.split(' ')[1] ? brand.name.split(' ')[1].charAt(0).toUpperCase() + brand.name.split(' ')[1].slice(1) : brand.name}`
        ) || MOCK_HISTORICAL_DATA.find(
          d => d.period === period && d.brand.toLowerCase().includes(brand.key)
        );

        if (dataPoint) {
          periodData[brand.key] = dataPoint.returnRate;
        } else {
          periodData[brand.key] = 0;
        }
      });

      return periodData;
    });
  }, []);

  // Filter data for selected brand
  const filteredData = MOCK_HISTORICAL_DATA.filter(item => {
    if (selectedBrand !== 'Semua Brand' && item.brand !== selectedBrand) {
      return false;
    }
    return true;
  });

  // Filter chart data based on selected brand
  const filteredChartData = useMemo(() => {
    if (selectedBrand === 'Semua Brand') {
      return chartData;
    }
    // For single brand, still show all data points but only that brand's line
    return chartData;
  }, [chartData, selectedBrand]);

  // Calculate summary metrics from data
  const summaryMetrics = useMemo(() => {
    const avgReturnRate = filteredData.length > 0
      ? filteredData.reduce((sum, d) => sum + d.returnRate, 0) / filteredData.length
      : 0;

    const totalReturns = filteredData.reduce((sum, d) => sum + d.returnVolume, 0);
    const totalLoss = filteredData.reduce((sum, d) => sum + d.estimatedLoss, 0);

    return {
      avgReturnRate: avgReturnRate.toFixed(1),
      avgMonthlyReturns: Math.round(totalReturns / Math.max(1, new Set(filteredData.map(d => d.period)).size)),
      totalLoss,
      yoyChange: -14.2, // Mock YoY
      savings: 2400000, // $2.4M
    };
  }, [filteredData]);

  // Pagination
  const totalPages = Math.ceil(filteredData.length / itemsPerPage);
  const paginatedData = filteredData.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const formatNumber = (num: number) => {
    return num.toLocaleString('id-ID');
  };

  const formatCurrency = (num: number) => {
    if (num >= 1000000) {
      return `$${(num / 1000000).toFixed(1)}M`;
    }
    return `$${num.toLocaleString('id-ID')}`;
  };

  // Check if chart has data
  const hasChartData = chartData.some(d =>
    MOCK_BRANDS.some(b => d[b.key] !== undefined && d[b.key] !== 0)
  );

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
              {entry.name}: {entry.value !== 0 ? `${entry.value.toFixed(1)}%` : 'N/A'}
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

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
          Laporan Performa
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
        <button style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '8px 16px',
          background: 'var(--color-surface)',
          border: '1px solid var(--color-border)',
          borderRadius: '8px',
          cursor: 'pointer',
          fontSize: '14px',
          fontWeight: 500,
          color: 'var(--color-ink)',
          transition: 'all 150ms ease',
        }}>
          <span className="material-symbols-outlined" style={{ fontSize: '20px', color: 'var(--color-ink-muted)' }}>
            calendar_month
          </span>
          {selectedDateRange}
          <span className="material-symbols-outlined" style={{ fontSize: '18px', color: 'var(--color-ink-muted)' }}>
            expand_more
          </span>
        </button>

        {/* Brand Filter */}
        <button style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '8px 16px',
          background: 'var(--color-surface)',
          border: '1px solid var(--color-border)',
          borderRadius: '8px',
          cursor: 'pointer',
          fontSize: '14px',
          fontWeight: 500,
          color: 'var(--color-ink)',
          transition: 'all 150ms ease',
        }}>
          <span className="material-symbols-outlined" style={{ fontSize: '20px', color: 'var(--color-ink-muted)' }}>
            filter_list
          </span>
          {selectedBrand}
          <span className="material-symbols-outlined" style={{ fontSize: '18px', color: 'var(--color-ink-muted)' }}>
            expand_more
          </span>
        </button>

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
              {MOCK_BRANDS.map((brand) => (
                <div key={brand.name} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <div style={{
                    width: '12px',
                    height: '12px',
                    borderRadius: '50%',
                    background: brand.color,
                  }} />
                  <span style={{ fontSize: '12px', color: 'var(--color-ink-muted)' }}>{brand.name}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Recharts Line Chart */}
          <div style={{
            height: '240px',
            width: '100%',
          }}>
            {hasChartData ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={filteredChartData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f2ef" />
                  <XAxis
                    dataKey="period"
                    tick={{ fontSize: 12, fill: '#5C6D67' }}
                    axisLine={{ stroke: '#DCE6E2' }}
                    tickLine={{ stroke: '#DCE6E2' }}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#5C6D67' }}
                    axisLine={{ stroke: '#DCE6E2' }}
                    tickLine={{ stroke: '#DCE6E2' }}
                    tickFormatter={(value) => `${value}%`}
                    domain={[0, 'auto']}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend
                    verticalAlign="top"
                    height={36}
                    formatter={(value) => {
                      const brand = MOCK_BRANDS.find(b => b.key === value);
                      return <span style={{ color: '#5C6D67', fontSize: '12px' }}>{brand?.name || value}</span>;
                    }}
                  />
                  {selectedBrand === 'Semua Brand' ? (
                    <>
                      <Line
                        type="monotone"
                        dataKey="alpha"
                        stroke="#064e3b"
                        strokeWidth={2}
                        dot={{ fill: '#064e3b', r: 4 }}
                        activeDot={{ r: 6 }}
                        name="alpha"
                        connectNulls
                      />
                      <Line
                        type="monotone"
                        dataKey="beta"
                        stroke="#505f76"
                        strokeWidth={2}
                        strokeDasharray="5 5"
                        dot={{ fill: '#505f76', r: 4 }}
                        activeDot={{ r: 6 }}
                        name="beta"
                        connectNulls
                      />
                      <Line
                        type="monotone"
                        dataKey="gamma"
                        stroke="#95d3ba"
                        strokeWidth={2}
                        dot={{ fill: '#95d3ba', r: 4 }}
                        activeDot={{ r: 6 }}
                        name="gamma"
                        connectNulls
                      />
                    </>
                  ) : (
                    MOCK_BRANDS
                      .filter(b => b.name === selectedBrand)
                      .map(brand => (
                        <Line
                          key={brand.key}
                          type="monotone"
                          dataKey={brand.key}
                          stroke={brand.color}
                          strokeWidth={2}
                          dot={{ fill: brand.color, r: 4 }}
                          activeDot={{ r: 6 }}
                          name={brand.key}
                          connectNulls
                        />
                      ))
                  )}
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
              Pengurangan tingkat pengembalian global dibandingkan FY2022.
            </p>
          </div>

          <div style={{
            marginTop: '24px',
            paddingTop: '20px',
            borderTop: '1px solid rgba(255,255,255,0.15)',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <span style={{ fontSize: '12px', opacity: 0.7 }}>Total Penghematan</span>
              <span style={{ fontWeight: 700, color: '#95d3ba', fontSize: '16px' }}>{formatCurrency(summaryMetrics.savings)}</span>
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
            Rata-rata Pengembalian Bulanan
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
            Puncak Musiman
          </p>
          <h4 style={{
            fontFamily: 'var(--font-heading)',
            fontSize: '18px',
            fontWeight: 700,
            color: 'var(--color-ink)',
            margin: 0,
          }}>Desember (Liburan)</h4>
          <p style={{
            fontSize: '10px',
            color: 'var(--color-ink-muted)',
            fontStyle: 'italic',
            margin: '4px 0 0 0',
          }}>
            Lonjakan historis: +45% volume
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
            ROI Kumulatif (Pencegahan Kerugian)
          </p>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
            <h4 style={{
              fontFamily: 'var(--font-heading)',
              fontSize: '18px',
              fontWeight: 700,
              color: 'var(--color-ink)',
              margin: 0,
            }}>8.4x</h4>
            <span style={{
              fontSize: '10px',
              color: 'var(--color-ink-muted)',
              background: 'var(--color-surface-sunken)',
              padding: '2px 6px',
              borderRadius: '999px',
              fontWeight: 700,
            }}>Target: 7.5x</span>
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
            }}>92/100</h4>
            <div style={{
              flex: 1,
              height: '8px',
              background: 'var(--color-surface-sunken)',
              borderRadius: '999px',
              overflow: 'hidden',
            }}>
              <div style={{
                height: '100%',
                width: '92%',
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
                <th style={thStyle}>Kuartal / Bulan</th>
                <th style={thStyle}>Brand</th>
                <th style={{ ...thStyle, textAlign: 'right' }}>Total Di-scan</th>
                <th style={{ ...thStyle, textAlign: 'right' }}>Volume Retur</th>
                <th style={{ ...thStyle, textAlign: 'right' }}>Kerugian Bersih (Estimasi)</th>
                <th style={{ ...thStyle, textAlign: 'right' }}>Peningkatan</th>
              </tr>
            </thead>
            <tbody>
              {paginatedData.map((item) => (
                <tr
                  key={item.id}
                  style={{
                    borderBottom: '1px solid var(--color-border)',
                    transition: 'background 150ms ease',
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.background = 'var(--color-primary-tint)'}
                  onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                >
                  <td style={tdStyle}>
                    <p style={{ fontWeight: 500, fontSize: '14px', margin: 0 }}>{item.period}</p>
                  </td>
                  <td style={tdStyle}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <div style={{
                        width: '8px',
                        height: '8px',
                        borderRadius: '50%',
                        background: item.brandColor,
                      }} />
                      <span style={{ fontSize: '14px' }}>{item.brand}</span>
                    </div>
                  </td>
                  <td style={{ ...tdStyle, textAlign: 'right' }}>{formatNumber(item.totalScanned)}</td>
                  <td style={{ ...tdStyle, textAlign: 'right' }}>{formatNumber(item.returnVolume)}</td>
                  <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 500 }}>{formatCurrency(item.estimatedLoss)}</td>
                  <td style={{ ...tdStyle, textAlign: 'right' }}>
                    <span style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      color: item.improvement > 0 ? 'var(--color-primary)' : 'var(--color-danger)',
                      fontSize: '12px',
                      fontWeight: 700,
                    }}>
                      {item.improvement > 0 ? <ArrowUp size={14} /> : <ArrowDown size={14} />}
                      {Math.abs(item.improvement)}%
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
            Menampilkan 1-{paginatedData.length} dari {filteredData.length} entri historis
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

// Helper styles
const thStyle: React.CSSProperties = {
  padding: '16px 24px',
  textAlign: 'left',
  fontSize: '12px',
  fontWeight: 700,
  textTransform: 'uppercase',
  letterSpacing: '0.05em',
  color: 'var(--color-ink-muted)',
  borderBottom: '2px solid var(--color-border-strong)',
};

const tdStyle: React.CSSProperties = {
  padding: '16px 24px',
  fontSize: '14px',
  color: 'var(--color-ink)',
  verticalAlign: 'middle',
};
