/**
 * PaketReturView - Admin listing page for PaketRetur (package/parcel data)
 *
 * Displays a paginated, searchable, filterable list of all packages with:
 * - Search bar (nomor resi, kode transit, kota pelanggan)
 * - Filter dropdowns: Status, Brand, Platform, Ekspedisi, Date range
 * - Table with status-colored badges
 * - Detail modal with full DataResi + DataProduk (Tahap 2 items)
 *
 * Packages are created via worker scan flow — no admin creation here.
 */

import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { NavigateFunction } from 'react-router-dom';
import axios from 'axios';
import { Eye, Search, X, AlertCircle } from 'lucide-react';
import * as paketApi from '../../services/paketApi';
import * as masterDataApi from '../../services/masterDataApi';
import type {
  PaketListRow,
  PaketDetailResponse,
} from '../../services/paketApi';
import type { EnumBrand, EnumPlatform, EnumEkspedisi } from '../../types';

// ─── Status badge ───────────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<string, { label: string; className: string }> = {
  draft: {
    label: 'Draft',
    className: 'paket-status--draft',
  },
  tahap1_completed: {
    label: 'Tahap 1',
    className: 'paket-status--tahap1',
  },
  tahap2_completed: {
    label: 'Tahap 2',
    className: 'paket-status--tahap2',
  },
  synced: {
    label: 'Synced',
    className: 'paket-status--synced',
  },
};

function StatusBadge({ status }: { status: string }) {
  const config = STATUS_CONFIG[status] ?? { label: status, className: 'paket-status--draft' };
  return (
    <span className={`paket-status ${config.className}`}>
      {config.label}
    </span>
  );
}

// ─── Format helpers ────────────────────────────────────────────────────────────

function formatRupiah(value: number | null | undefined): string {
  if (value == null) return '—';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDatetime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

// ─── Helpers (module scope — accessible to both DetailModal and PaketReturView) ──

function is401(e: unknown): boolean {
  return axios.isAxiosError(e) && e.response?.status === 401;
}

// ─── Detail Modal ─────────────────────────────────────────────────────────────

function DetailModal({ paketId, onClose, navigate }: { paketId: string; onClose: () => void; navigate: NavigateFunction }) {
  const [detail, setDetail] = useState<PaketDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    paketApi.getPaketDetail(paketId)
      .then(setDetail)
      .catch((e: unknown) => {
        if (is401(e)) { onClose(); navigate('/login'); return; }
        setError(e instanceof Error ? e.message : 'Gagal memuat data.');
      })
      .finally(() => setLoading(false));
  }, [paketId]);

  const dr = detail?.data_resi;
  const dp = detail?.data_produk ?? [];

  return (
    <div className="dash-modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dash-modal" style={{ maxWidth: 720 }}>
        <div className="dash-modal-header">
          <h2 className="dash-modal-title">Detail Paket</h2>
          <button className="btn btn-ghost" onClick={onClose} style={{ minHeight: 32, padding: '4px 8px' }}>
            <X size={18} />
          </button>
        </div>

        {loading && <div className="dash-loading"><div className="spinner" /> Memuat...</div>}
        {error && <div className="dash-error">{error}</div>}

        {!loading && detail && (
          <div className="paket-detail-body">
            {/* Paket summary */}
            <div className="paket-detail-section">
              <h3 className="paket-detail-section-title">Informasi Paket</h3>
              <div className="paket-detail-grid">
                <div className="paket-detail-field">
                  <span className="paket-detail-label">ID</span>
                  <span className="paket-detail-value paket-detail-value--mono">{detail.paket.id}</span>
                </div>
                <div className="paket-detail-field">
                  <span className="paket-detail-label">Tanggal</span>
                  <span className="paket-detail-value">{formatDatetime(detail.paket.tanggal)}</span>
                </div>
                <div className="paket-detail-field">
                  <span className="paket-detail-label">Status</span>
                  <StatusBadge status={detail.paket.status} />
                </div>
                <div className="paket-detail-field">
                  <span className="paket-detail-label">Kode Toko</span>
                  <span className="paket-detail-value paket-detail-value--mono">
                    {detail.tabel_kode?.kode_toko ?? '—'}
                  </span>
                </div>
                <div className="paket-detail-field">
                  <span className="paket-detail-label">Worker Tahap 1</span>
                  <span className="paket-detail-value">{detail.paket.worker_tahap1?.name ?? '—'}</span>
                </div>
                <div className="paket-detail-field">
                  <span className="paket-detail-label">Worker Tahap 2</span>
                  <span className="paket-detail-value">{detail.paket.worker_tahap2?.name ?? '—'}</span>
                </div>
                {detail.paket.tahap1_completed_at && (
                  <div className="paket-detail-field">
                    <span className="paket-detail-label">Tahap 1 Selesai</span>
                    <span className="paket-detail-value">{formatDatetime(detail.paket.tahap1_completed_at)}</span>
                  </div>
                )}
                {detail.paket.tahap2_completed_at && (
                  <div className="paket-detail-field">
                    <span className="paket-detail-label">Tahap 2 Selesai</span>
                    <span className="paket-detail-value">{formatDatetime(detail.paket.tahap2_completed_at)}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Kerugian summary */}
            <div className="paket-detail-section">
              <h3 className="paket-detail-section-title">Ringkasan Kerugian</h3>
              <div className="paket-detail-grid paket-detail-grid--kerugian">
                <div className="paket-detail-field paket-detail-field--kerugian">
                  <span className="paket-detail-label">Kerugian Produk</span>
                  <span className="paket-detail-value paket-detail-value--rupiah">
                    {formatRupiah(detail.paket.total_kerugian_produk)}
                  </span>
                </div>
                <div className="paket-detail-field paket-detail-field--kerugian">
                  <span className="paket-detail-label">Kerugian Ongkir</span>
                  <span className="paket-detail-value paket-detail-value--rupiah">
                    {formatRupiah(detail.paket.ongkir_kerugian)}
                  </span>
                </div>
                <div className="paket-detail-field paket-detail-field--kerugian paket-detail-field--total">
                  <span className="paket-detail-label">Total Kerugian</span>
                  <span className="paket-detail-value paket-detail-value--rupiah paket-detail-value--total">
                    {formatRupiah(detail.paket.total_kerugian)}
                  </span>
                </div>
              </div>
            </div>

            {/* Data Resi */}
            {dr && (
              <div className="paket-detail-section">
                <h3 className="paket-detail-section-title">
                  Data Resi
                  {dr.has_low_confidence && (
                    <span className="paket-detail-low-confidence">
                      <AlertCircle size={14} />
                      Ada field low confidence
                    </span>
                  )}
                </h3>
                <div className="paket-detail-grid">
                  <div className="paket-detail-field">
                    <span className="paket-detail-label">Nomor Resi</span>
                    <span className="paket-detail-value paket-detail-value--mono">{dr.nomor_resi ?? '—'}</span>
                  </div>
                  <div className="paket-detail-field">
                    <span className="paket-detail-label">Kode Transit</span>
                    <span className="paket-detail-value paket-detail-value--mono">{dr.kode_transit ?? '—'}</span>
                  </div>
                  <div className="paket-detail-field">
                    <span className="paket-detail-label">Jenis Shipping</span>
                    <span className="paket-detail-value">{dr.jenis_shipping?.nama ?? '—'}</span>
                  </div>
                  <div className="paket-detail-field">
                    <span className="paket-detail-label">Brand</span>
                    <span className="paket-detail-value">{dr.brand?.nama ?? '—'}</span>
                  </div>
                  <div className="paket-detail-field">
                    <span className="paket-detail-label">Platform</span>
                    <span className="paket-detail-value">{dr.platform?.nama ?? '—'}</span>
                  </div>
                  <div className="paket-detail-field">
                    <span className="paket-detail-label">Ekspedisi</span>
                    <span className="paket-detail-value">{dr.ekspedisi?.nama ?? '—'}</span>
                  </div>
                  <div className="paket-detail-field">
                    <span className="paket-detail-label">Nama Pengirim</span>
                    <span className="paket-detail-value">{dr.nama_pengirim ?? '—'}</span>
                  </div>
                  <div className="paket-detail-field">
                    <span className="paket-detail-label">Kota Pengirim</span>
                    <span className="paket-detail-value">{dr.kota_pengirim ?? '—'}</span>
                  </div>
                  <div className="paket-detail-field">
                    <span className="paket-detail-label">Nama Penerima</span>
                    <span className="paket-detail-value">{dr.nama_penerima ?? '—'}</span>
                  </div>
                  <div className="paket-detail-field">
                    <span className="paket-detail-label">Kota Penerima</span>
                    <span className="paket-detail-value">{dr.kota_penerima ?? '—'}</span>
                  </div>
                  <div className="paket-detail-field">
                    <span className="paket-detail-label">Kota Pelanggan</span>
                    <span className="paket-detail-value">{dr.kota_pelanggan ?? '—'}</span>
                  </div>
                  {dr.foto_isi_paket_path && (
                    <div className="paket-detail-field">
                      <span className="paket-detail-label">Foto Isi Paket</span>
                      <a
                        href={dr.foto_isi_paket_path}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-secondary btn--small"
                        style={{ display: 'inline-flex', marginTop: 4 }}
                      >
                        Lihat Foto
                      </a>
                    </div>
                  )}
                </div>

                {/* Confidence scores */}
                {dr.confidence_scores && Object.keys(dr.confidence_scores).length > 0 && (
                  <div className="paket-confidence">
                    <h4 className="paket-confidence-title">Confidence Scores</h4>
                    <div className="paket-confidence-grid">
                      {Object.entries(dr.confidence_scores).map(([field, score]) => (
                        <div key={field} className="paket-confidence-item">
                          <span className="paket-confidence-field">{field}</span>
                          <div className="paket-confidence-bar-wrap">
                            <div
                              className={`paket-confidence-bar ${score < 0.7 ? 'paket-confidence-bar--low' : ''}`}
                              style={{ width: `${Math.round(score * 100)}%` }}
                            />
                          </div>
                          <span className={`paket-confidence-score ${score < 0.7 ? 'paket-confidence-score--low' : ''}`}>
                            {Math.round(score * 100)}%
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* OCR raw text */}
                {dr.ocr_text_raw && (
                  <details className="paket-ocr-details">
                    <summary className="paket-ocr-summary">Lihat OCR Raw Text</summary>
                    <pre className="paket-ocr-text">{dr.ocr_text_raw}</pre>
                  </details>
                )}
              </div>
            )}

            {/* Data Produk (Tahap 2) */}
            <div className="paket-detail-section">
              <h3 className="paket-detail-section-title">
                Produk ({dp.length} item)
              </h3>
              {dp.length === 0 ? (
                <p className="paket-detail-empty">Belum ada produk yang dipindai.</p>
              ) : (
                <table className="dash-table" style={{ fontSize: 13 }}>
                  <thead>
                    <tr>
                      <th>Produk</th>
                      <th>Barcode</th>
                      <th>Qty</th>
                      <th>Harga Satuan</th>
                      <th className="dash-table--num">Kerugian</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dp.map((item) => (
                      <tr key={item.id}>
                        <td>
                          {item.nama_produk_snapshot}
                          {item.is_manual_input && (
                            <span className="paket-manual-badge">manual</span>
                          )}
                        </td>
                        <td className="paket-detail-value--mono" style={{ fontSize: 12 }}>
                          {item.barcode_snapshot ?? '—'}
                        </td>
                        <td>{item.qty}</td>
                        <td>{formatRupiah(item.harga_satuan_snapshot)}</td>
                        <td className="dash-table--num">{formatRupiah(item.kerugian_per_baris)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Main View ─────────────────────────────────────────────────────────────────

export function PaketReturView() {
  const navigate = useNavigate();
  const [rows, setRows] = useState<PaketListRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);

  // Filter state
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [brandId, setBrandId] = useState('');
  const [platformId, setPlatformId] = useState('');
  const [ekspedisiId, setEkspedisiId] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Lookup data for dropdowns
  const [brands, setBrands] = useState<EnumBrand[]>([]);
  const [platforms, setPlatforms] = useState<EnumPlatform[]>([]);
  const [ekspedisis, setEkspedisis] = useState<EnumEkspedisi[]>([]);

  // Detail modal
  const [detailId, setDetailId] = useState<string | null>(null);

  const searchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Load lookup data (brands, platforms, ekspedisi) once
  useEffect(() => {
    Promise.all([
      masterDataApi.listBrands({ include_inactive: false }).then(r => r.data),
      masterDataApi.listPlatforms({ include_inactive: false }).then(r => r.data),
      masterDataApi.listEkspedisi({}).then(r => r.data),
    ]).then(([b, p, e]) => {
      setBrands(b);
      setPlatforms(p);
      setEkspedisis(e);
    }).catch(() => {
      // Non-fatal — dropdowns stay empty
    });
  }, []);

  async function load(p = 1) {
    setLoading(true);
    setError(null);
    try {
      const params: Parameters<typeof paketApi.listPaket>[0] = {
        page: p,
        per_page: 20,
      };
      if (search) params.search = search;
      if (status) params.status = status;
      if (brandId) params.brand_id = Number(brandId);
      if (platformId) params.platform_id = Number(platformId);
      if (ekspedisiId) params.ekspedisi_id = Number(ekspedisiId);
      if (dateFrom) params.date_from = dateFrom;
      if (dateTo) params.date_to = dateTo;

      const res = await paketApi.listPaket(params);
      setRows(res.data);
      setPage(res.current_page);
      setLastPage(res.last_page);
      setTotal(res.total);
    } catch (e: unknown) {
      if (is401(e)) {
        navigate('/login');
        return;
      }
      setError(e instanceof Error ? e.message : 'Gagal memuat data.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  function handleSearch(val: string) {
    setSearch(val);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => load(1), 300);
  }

  function handleFilterChange() {
    load(1);
  }

  function clearFilters() {
    setSearch('');
    setStatus('');
    setBrandId('');
    setPlatformId('');
    setEkspedisiId('');
    setDateFrom('');
    setDateTo('');
    load(1);
  }

  const hasActiveFilters = search || status || brandId || platformId || ekspedisiId || dateFrom || dateTo;

  return (
    <div className="dash-master">
      <div className="dash-page-header">
        <h1 className="dash-page-title">Data Paket</h1>
      </div>

      {/* Search bar */}
      <div className="dash-search-bar">
        <div className="paket-search-row">
          <div className="paket-search-input-wrap">
            <Search size={16} className="paket-search-icon" />
            <input
              type="text"
              className="dash-search-input paket-search-input--with-icon"
              placeholder="Cari resi, kode transit, kota..."
              value={search}
              onChange={(e) => handleSearch(e.target.value)}
            />
            {search && (
              <button
                className="paket-search-clear"
                onClick={() => handleSearch('')}
                title="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>
          {hasActiveFilters && (
            <button className="btn btn-secondary btn--small" onClick={clearFilters}>
              Reset Filter
            </button>
          )}
        </div>
      </div>

      {/* Filter bar */}
      <div className="paket-filter-bar">
        <div className="paket-filter-group">
          <label className="paket-filter-label">Status</label>
          <select
            className="dash-form-select paket-filter-select"
            value={status}
            onChange={(e) => { setStatus(e.target.value); handleFilterChange(); }}
          >
            <option value="">Semua Status</option>
            <option value="draft">Draft</option>
            <option value="tahap1_completed">Tahap 1</option>
            <option value="tahap2_completed">Tahap 2</option>
            <option value="synced">Synced</option>
          </select>
        </div>

        <div className="paket-filter-group">
          <label className="paket-filter-label">Brand</label>
          <select
            className="dash-form-select paket-filter-select"
            value={brandId}
            onChange={(e) => { setBrandId(e.target.value); handleFilterChange(); }}
          >
            <option value="">Semua Brand</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>{b.nama}</option>
            ))}
          </select>
        </div>

        <div className="paket-filter-group">
          <label className="paket-filter-label">Platform</label>
          <select
            className="dash-form-select paket-filter-select"
            value={platformId}
            onChange={(e) => { setPlatformId(e.target.value); handleFilterChange(); }}
          >
            <option value="">Semua Platform</option>
            {platforms.map((p) => (
              <option key={p.id} value={p.id}>{p.nama}</option>
            ))}
          </select>
        </div>

        <div className="paket-filter-group">
          <label className="paket-filter-label">Ekspedisi</label>
          <select
            className="dash-form-select paket-filter-select"
            value={ekspedisiId}
            onChange={(e) => { setEkspedisiId(e.target.value); handleFilterChange(); }}
          >
            <option value="">Semua Ekspedisi</option>
            {ekspedisis.map((e) => (
              <option key={e.id} value={e.id}>{e.nama}</option>
            ))}
          </select>
        </div>

        <div className="paket-filter-group">
          <label className="paket-filter-label">Dari Tanggal</label>
          <input
            type="date"
            className="dash-form-input paket-filter-input"
            value={dateFrom}
            onChange={(e) => { setDateFrom(e.target.value); handleFilterChange(); }}
          />
        </div>

        <div className="paket-filter-group">
          <label className="paket-filter-label">Sampai Tanggal</label>
          <input
            type="date"
            className="dash-form-input paket-filter-input"
            value={dateTo}
            onChange={(e) => { setDateTo(e.target.value); handleFilterChange(); }}
          />
        </div>
      </div>

      {/* Error */}
      {error && <div className="dash-error" style={{ marginBottom: 12 }}>{error}</div>}

      {/* Table */}
      <div className="dash-card">
        {loading ? (
          <div className="dash-loading"><div className="spinner" /> Memuat...</div>
        ) : rows.length === 0 ? (
          <div className="dash-empty">
            {hasActiveFilters ? 'Tidak ada hasil untuk filter yang dipilih.' : 'Belum ada data paket.'}
          </div>
        ) : (
          <>
            <table className="dash-table">
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Nomor Resi</th>
                  <th>Kode Toko</th>
                  <th>Brand</th>
                  <th>Platform</th>
                  <th>Ekspedisi</th>
                  <th>Status</th>
                  <th>Worker T1</th>
                  <th>Worker T2</th>
                  <th className="dash-table--num">Total Kerugian</th>
                  <th className="dash-table--actions">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td className="paket-detail-value--date">{formatDate(row.tanggal)}</td>
                    <td className="paket-detail-value--mono" style={{ fontSize: 13 }}>
                      {row.nomor_resi ?? '—'}
                    </td>
                    <td className="paket-detail-value--mono">{row.kode_toko ?? '—'}</td>
                    <td>{row.brand ?? '—'}</td>
                    <td>{row.platform ?? '—'}</td>
                    <td>{row.ekspedisi ?? '—'}</td>
                    <td>
                      <StatusBadge status={row.status} />
                      {row.has_low_confidence && (
                        <span className="paket-low-conf-flag" title="Low confidence — perlu review">
                          <AlertCircle size={12} />
                        </span>
                      )}
                    </td>
                    <td>{row.worker_tahap1 ?? '—'}</td>
                    <td>{row.worker_tahap2 ?? '—'}</td>
                    <td className="dash-table--num">{formatRupiah(row.total_kerugian)}</td>
                    <td className="dash-table--actions">
                      <button
                        className="btn btn--small btn-secondary"
                        onClick={() => setDetailId(row.id)}
                        title="Lihat detail"
                      >
                        <Eye size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="dash-pagination">
              <span className="dash-pagination-info">Menampilkan {rows.length} dari {total} data</span>
              <div className="dash-pagination-controls">
                <button className="btn btn--small" disabled={page <= 1} onClick={() => load(page - 1)}>←</button>
                <span>{page} / {lastPage}</span>
                <button className="btn btn--small" disabled={page >= lastPage} onClick={() => load(page + 1)}>→</button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Detail modal */}
      {detailId && (
        <DetailModal paketId={detailId} onClose={() => setDetailId(null)} navigate={navigate} />
      )}
    </div>
  );
}
