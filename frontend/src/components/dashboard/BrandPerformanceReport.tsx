/**
 * BrandPerformanceReport - Brand Performance Report Page
 * Accessed via "Buka Analytics" button in BrandView (not in sidebar)
 * Following PlatformDetailView structure for consistent full-width layout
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
  { name: 'Wrong Size', percentage: 42, color: 'primary' },
  { name: 'Defective', percentage: 38, color: 'secondary' },
  { name: 'Shipping Damage', percentage: 20, color: 'danger' },
];

const MOCK_TOP_BRANDS = [
  { name: 'Brand Alpha', value: 100 },
  { name: 'Brand Beta', value: 75 },
  { name: 'Brand Gamma', value: 60 },
  { name: 'Brand Delta', value: 45 },
  { name: 'Brand Epsilon', value: 30 },
];

// Common styles
const cardStyle: React.CSSProperties = {
  background: 'white',
  borderRadius: '12px',
  border: '1px solid var(--color-border)',
  padding: '20px',
};

const thStyle: React.CSSProperties = {
  padding: '16px 20px',
  textAlign: 'left',
  fontSize: '12px',
  fontWeight: 700,
  textTransform: 'uppercase',
  letterSpacing: '0.05em',
  color: 'var(--color-ink-muted)',
  borderBottom: '2px solid var(--color-border-strong)',
};

const tdStyle: React.CSSProperties = {
  padding: '16px 20px',
  fontSize: '14px',
  color: 'var(--color-ink)',
  verticalAlign: 'middle',
};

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

  const getChangeIcon = (change: number) => {
    if (change > 0) return <ArrowUp size={14} />;
    if (change < 0) return <ArrowDown size={14} />;
    return <Minus size={14} />;
  };

  return (
    <div style={{ padding: '24px' }}>
      {/* Breadcrumb */}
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
            fontSize: '14px',
            padding: '4px 0',
          }}
        >
          <ArrowLeft size={18} />
          Brand List
        </button>
        <span style={{ color: 'var(--color-ink-muted)' }}>/</span>
        <span style={{ color: 'var(--color-primary)', fontWeight: 600, fontSize: '14px' }}>Performansi Brand</span>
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
            <span>Export Detailed Report</span>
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
        {/* Return Rate */}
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
              color: 'var(--color-danger)',
              display: 'flex',
              alignItems: 'center',
              gap: '2px',
            }}>
              <TrendingUp size={14} />
              2.4%
            </span>
          </div>
          <p style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-ink-muted)', margin: '0 0 4px 0' }}>Return Rate (%)</p>
          <h3 style={{
            fontFamily: 'var(--font-heading)',
            fontSize: '30px',
            fontWeight: 700,
            color: 'var(--color-ink)',
            margin: 0,
          }}>{avgReturnRate.toFixed(1)}%</h3>
        </div>

        {/* Most Returned Category */}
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
          <p style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-ink-muted)', margin: '0 0 4px 0' }}>Top Return Category</p>
          <h3 style={{
            fontFamily: 'var(--font-heading)',
            fontSize: '30px',
            fontWeight: 700,
            color: 'var(--color-ink)',
            margin: 0,
          }}>{topCategory}</h3>
        </div>

        {/* Processing Time */}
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
            <span style={{
              fontSize: '12px',
              fontWeight: 600,
              color: 'var(--color-primary)',
              display: 'flex',
              alignItems: 'center',
              gap: '2px',
            }}>
              <TrendingDown size={14} />
              15m
            </span>
          </div>
          <p style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-ink-muted)', margin: '0 0 4px 0' }}>Avg. Processing Time</p>
          <h3 style={{
            fontFamily: 'var(--font-heading)',
            fontSize: '30px',
            fontWeight: 700,
            color: 'var(--color-ink)',
            margin: 0,
          }}>{avgProcessingTime}m</h3>
        </div>

        {/* ROI / Loss Prevention */}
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
          <p style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-ink-muted)', margin: '0 0 4px 0' }}>Loss Prevention (ROI)</p>
          <h3 style={{
            fontFamily: 'var(--font-heading)',
            fontSize: '30px',
            fontWeight: 700,
            color: 'var(--color-ink)',
            margin: 0,
          }}>{formatRupiah(lossPrevention)}</h3>
        </div>
      </div>

      {/* Visualizations Row */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 1fr)',
        gap: '20px',
        marginBottom: '24px',
      }}>
        {/* Bar Chart: Top 5 Brands */}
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
            }}>Top 5 Brands by Return Volume</h4>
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
          <div style={{
            position: 'relative',
            height: '256px',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: '16px',
            padding: '0 16px',
          }}>
            {MOCK_TOP_BRANDS.map((brand, index) => (
              <div key={brand.name} style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '12px',
                flex: 1,
                maxWidth: '80px',
              }}>
                <div style={{
                  width: '100%',
                  background: 'var(--color-primary)',
                  borderRadius: '4px 4px 0 0',
                  height: `${brand.value}%`,
                  opacity: 1 - (index * 0.15),
                  minHeight: '4px',
                }} />
                <span style={{
                  fontSize: '12px',
                  fontWeight: 500,
                  color: 'var(--color-ink-muted)',
                  textAlign: 'center',
                }}>{brand.name}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Donut Chart: Reasons */}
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
            }}>Primary Reasons for Returns</h4>
          </div>
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '24px',
          }}>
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
                  var(--color-primary) 0deg ${MOCK_REASONS[0].percentage * 3.6}deg,
                  var(--color-secondary) ${MOCK_REASONS[0].percentage * 3.6}deg ${(MOCK_REASONS[0].percentage + MOCK_REASONS[1].percentage) * 3.6}deg,
                  var(--color-danger) ${(MOCK_REASONS[0].percentage + MOCK_REASONS[1].percentage) * 3.6}deg 360deg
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
                }}>1.4k</span>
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
              {MOCK_REASONS.map((reason) => (
                <div key={reason.name} style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div style={{
                      width: '12px',
                      height: '12px',
                      borderRadius: '50%',
                      background: reason.color === 'primary' ? 'var(--color-primary)' :
                                 reason.color === 'secondary' ? 'var(--color-secondary)' : 'var(--color-danger)',
                    }} />
                    <span style={{ fontSize: '14px', color: 'var(--color-ink)' }}>{reason.name}</span>
                  </div>
                  <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-ink)' }}>{reason.percentage}%</span>
                </div>
              ))}
            </div>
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
          }}>Detailed Brand Performance</h4>
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <Search size={18} style={{ position: 'absolute', left: '12px', color: 'var(--color-ink-muted)' }} />
            <input
              type="text"
              placeholder="Search brand..."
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
                width: '256px',
                outline: 'none',
              }}
            />
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{
            width: '100%',
            borderCollapse: 'collapse',
          }}>
            <thead>
              <tr style={{ background: 'var(--color-surface-sunken)' }}>
                <th style={thStyle}>Brand Name</th>
                <th style={thStyle}>Total Returns</th>
                <th style={thStyle}>Return Rate (%)</th>
                <th style={thStyle}>Top Return Reason</th>
                <th style={thStyle}>Change (vs Last Month)</th>
                <th style={{ ...thStyle, textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {paginatedBrands.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ padding: '60px', textAlign: 'center', color: 'var(--color-ink-muted)' }}>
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
                    <td style={tdStyle}>{brand.totalReturns}</td>
                    <td style={tdStyle}>{brand.returnRate}%</td>
                    <td style={tdStyle}>
                      <span style={{
                        display: 'inline-flex',
                        padding: '4px 12px',
                        borderRadius: '999px',
                        fontSize: '12px',
                        fontWeight: 500,
                        background: brand.topReason === 'Wrong Size' ? 'var(--color-secondary-container)' :
                                   brand.topReason === 'Defective' ? 'var(--color-surface-container)' :
                                   'var(--color-error-container)',
                        color: brand.topReason === 'Wrong Size' ? 'var(--color-on-secondary-container)' :
                               brand.topReason === 'Defective' ? 'var(--color-on-surface-variant)' :
                               'var(--color-on-error-container)',
                      }}>
                        {brand.topReason}
                      </span>
                    </td>
                    <td style={tdStyle}>
                      <span style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        color: brand.changePercent > 0 ? 'var(--color-danger)' :
                               brand.changePercent < 0 ? 'var(--color-primary)' : 'var(--color-on-surface-variant)',
                      }}>
                        {getChangeIcon(brand.changePercent)}
                        {brand.changePercent > 0 ? '+' : ''}{brand.changePercent.toFixed(1)}%
                      </span>
                    </td>
                    <td style={{ ...tdStyle, textAlign: 'right' }}>
                      <button style={{
                        color: 'var(--color-primary)',
                        fontSize: '12px',
                        fontWeight: 600,
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                      }}>
                        Details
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
            Showing {((currentPage - 1) * itemsPerPage) + 1}-{Math.min(currentPage * itemsPerPage, filteredBrands.length)} of {filteredBrands.length} brands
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
    </div>
  );
}
