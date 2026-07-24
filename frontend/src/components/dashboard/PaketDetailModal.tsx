/**
 * PaketDetailModal - Detail paket dalam bentuk modal overlay
 *
 * Dipakai di:
 *   - PaketReturView (tabel Data Paket)
 *   - PlatformDetailView (tabel Associated Packages)
 *
 * Data diambil dari GET /api/paket/{id}
 */

import { useEffect, useState } from 'react';
import {
  X,
  Package,
  AlertCircle,
  CheckCircle,
  Image as ImageIcon,
} from 'lucide-react';
import { getPaketDetail, type PaketDetailResponse } from '../../services/paketApi';
import { formatDatetime } from '../../utils/dateUtils';

// ─── Helpers ────────────────────────────────────────────────────────────────────

function formatRupiah(value: number | null | undefined): string {
  if (value == null) return '—';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

// ─── Status Badge ───────────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<string, { label: string; bgColor: string; textColor: string; dotColor: string }> = {
  draft: { label: 'Draft', bgColor: '#f3f4f6', textColor: '#6b7280', dotColor: '#9ca3af' },
  tahap1_completed: { label: 'Tahap 1 Selesai', bgColor: '#fef3c7', textColor: '#92400e', dotColor: '#f59e0b' },
  tahap2_completed: { label: 'Tahap 2 Selesai', bgColor: '#dbeafe', textColor: '#1e40af', dotColor: '#3b82f6' },
  synced: { label: 'Synced', bgColor: '#d1fae5', textColor: '#065f46', dotColor: '#10b981' },
};

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.draft;
  return (
    <span style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: '6px',
      padding: '4px 12px',
      borderRadius: '999px',
      fontSize: '11px',
      fontWeight: 700,
      backgroundColor: cfg.bgColor,
      color: cfg.textColor,
    }}>
      <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: cfg.dotColor }} />
      {cfg.label}
    </span>
  );
}

// ─── Info Field ────────────────────────────────────────────────────────────────

function Field({ label, value, mono = false }: { label: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <div>
      <span style={{ fontSize: '10px', fontWeight: 700, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', display: 'block', marginBottom: '2px' }}>
        {label}
      </span>
      <span style={{ fontSize: '14px', color: 'var(--color-ink)', fontFamily: mono ? 'monospace' : 'inherit' }}>
        {value}
      </span>
    </div>
  );
}

// ─── Section ───────────────────────────────────────────────────────────────────

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: '16px' }}>
      <h4 style={{ fontFamily: 'var(--font-heading)', fontSize: '13px', fontWeight: 700, color: 'var(--color-ink)', margin: '0 0 12px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        {title}
      </h4>
      {children}
    </div>
  );
}

// ─── Main Modal ─────────────────────────────────────────────────────────────────

interface PaketDetailModalProps {
  paketId: string;
  onClose: () => void;
}

export function PaketDetailModal({ paketId, onClose }: PaketDetailModalProps) {
  const [data, setData] = useState<PaketDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    getPaketDetail(paketId)
      .then(setData)
      .catch((e) => setError(e instanceof Error ? e.message : 'Gagal memuat data.'))
      .finally(() => setLoading(false));
  }, [paketId]);

  const dr = data?.data_resi;
  const dp = data?.data_produk ?? [];

  return (
    /* Overlay — klik di area kosong menutup modal */
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.45)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
        padding: '16px',
      }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      {/* Modal container */}
      <div style={{
        background: 'white',
        borderRadius: '16px',
        width: '100%',
        maxWidth: '680px',
        maxHeight: '90vh',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '0 20px 60px rgba(0,0,0,0.2)',
      }}>
        {/* Header */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '20px 24px',
          borderBottom: '1px solid var(--color-border)',
          background: 'var(--color-surface-sunken)',
          flexShrink: 0,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Package size={20} style={{ color: 'var(--color-primary)' }} />
            <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: '18px', fontWeight: 700, color: 'var(--color-primary)', margin: 0 }}>
              Detail Paket
            </h2>
            {data?.paket && (
              <span style={{ fontFamily: 'monospace', fontSize: '12px', color: 'var(--color-ink-muted)', background: 'var(--color-surface)', padding: '2px 8px', borderRadius: '4px', border: '1px solid var(--color-border)' }}>
                #{String(data.paket.id).slice(0, 8)}
              </span>
            )}
          </div>
          <button
            onClick={onClose}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              border: '1px solid var(--color-border)',
              background: 'white',
              cursor: 'pointer',
              color: 'var(--color-ink-muted)',
              transition: 'all 0.15s',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--color-danger)'; e.currentTarget.style.color = 'white'; e.currentTarget.style.borderColor = 'var(--color-danger)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = 'white'; e.currentTarget.style.color = 'var(--color-ink-muted)'; e.currentTarget.style.borderColor = 'var(--color-border)'; }}
            aria-label="Tutup"
          >
            <X size={16} />
          </button>
        </div>

        {/* Scrollable body */}
        <div style={{ overflowY: 'auto', flex: 1, padding: '24px' }}>

          {/* Loading */}
          {loading && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px', padding: '40px', color: 'var(--color-ink-muted)' }}>
              <div className="spinner" style={{ width: '24px', height: '24px' }} />
              <span>Memuat data paket...</span>
            </div>
          )}

          {/* Error */}
          {error && (
            <div style={{ padding: '12px 16px', background: '#fee2e2', borderRadius: '8px', color: '#991b1b', fontSize: '14px' }}>
              {error}
            </div>
          )}

          {/* Content */}
          {!loading && data && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0' }}>

              {/* ── Info Paket ── */}
              <Section title="Informasi Paket">
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px 24px' }}>
                  <Field label="Tanggal" value={formatDatetime(data.paket.tanggal)} />
                  <Field label="Status" value={<StatusBadge status={data.paket.status} />} />
                  <Field label="Kode Toko" value={data.tabel_kode?.kode_toko ?? '—'} mono />
                  <Field label="Worker Tahap 1" value={data.paket.worker_tahap1?.name ?? '—'} />
                  <Field label="Worker Tahap 2" value={data.paket.worker_tahap2?.name ?? '—'} />
                  <Field label="Sheets Row ID" value={data.paket.sheets_row_id ?? '—'} mono />
                </div>
              </Section>

              {/* ── Timeline ── */}
              {(data.paket.tahap1_completed_at || data.paket.tahap2_completed_at || data.paket.synced_at) && (
                <Section title="Timeline">
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {data.paket.tahap1_completed_at && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13px', color: 'var(--color-ink)' }}>
                        <CheckCircle size={16} style={{ color: '#f59e0b', flexShrink: 0 }} />
                        <span>Tahap 1 selesai</span>
                        <span style={{ color: 'var(--color-ink-muted)', marginLeft: 'auto' }}>{formatDatetime(data.paket.tahap1_completed_at)}</span>
                      </div>
                    )}
                    {data.paket.tahap2_completed_at && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13px', color: 'var(--color-ink)' }}>
                        <CheckCircle size={16} style={{ color: '#3b82f6', flexShrink: 0 }} />
                        <span>Tahap 2 selesai</span>
                        <span style={{ color: 'var(--color-ink-muted)', marginLeft: 'auto' }}>{formatDatetime(data.paket.tahap2_completed_at)}</span>
                      </div>
                    )}
                    {data.paket.synced_at && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13px', color: 'var(--color-ink)' }}>
                        <CheckCircle size={16} style={{ color: '#10b981', flexShrink: 0 }} />
                        <span>Synced ke Sheets</span>
                        <span style={{ color: 'var(--color-ink-muted)', marginLeft: 'auto' }}>{formatDatetime(data.paket.synced_at)}</span>
                      </div>
                    )}
                  </div>
                </Section>
              )}

              {/* ── Kerugian ── */}
              <Section title="Ringkasan Kerugian">
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
                  <div style={{ padding: '12px', background: 'var(--color-surface-sunken)', borderRadius: '8px', border: '1px solid var(--color-border)', textAlign: 'center' }}>
                    <p style={{ fontSize: '10px', fontWeight: 700, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', margin: '0 0 4px' }}>Produk</p>
                    <p style={{ fontSize: '16px', fontWeight: 700, color: 'var(--color-danger)', margin: 0 }}>{formatRupiah(data.paket.total_kerugian_produk)}</p>
                  </div>
                  <div style={{ padding: '12px', background: 'var(--color-surface-sunken)', borderRadius: '8px', border: '1px solid var(--color-border)', textAlign: 'center' }}>
                    <p style={{ fontSize: '10px', fontWeight: 700, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', margin: '0 0 4px' }}>Ongkir</p>
                    <p style={{ fontSize: '16px', fontWeight: 700, color: 'var(--color-danger)', margin: 0 }}>{formatRupiah(data.paket.ongkir_kerugian)}</p>
                  </div>
                  <div style={{ padding: '12px', background: 'rgba(239,68,68,0.08)', borderRadius: '8px', border: '1px solid rgba(239,68,68,0.3)', textAlign: 'center' }}>
                    <p style={{ fontSize: '10px', fontWeight: 700, color: 'var(--color-danger)', textTransform: 'uppercase', letterSpacing: '0.06em', margin: '0 0 4px' }}>Total</p>
                    <p style={{ fontSize: '18px', fontWeight: 700, color: 'var(--color-danger)', margin: 0 }}>{formatRupiah(data.paket.total_kerugian)}</p>
                  </div>
                </div>
              </Section>

              {/* ── Data Resi ── */}
              {dr && (
                <Section title="Data Resi">
                  {dr.has_low_confidence && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#92400e', background: '#fef3c7', padding: '6px 12px', borderRadius: '6px', marginBottom: '12px' }}>
                      <AlertCircle size={14} />
                      Data ini memiliki confidence score rendah — perlu dicek ulang.
                    </div>
                  )}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px 24px' }}>
                    <Field label="Nomor Resi" value={dr.nomor_resi ?? '—'} mono />
                    <Field label="Jenis Shipping" value={dr.jenis_shipping?.nama ?? '—'} />
                    <Field label="Brand" value={dr.brand?.nama ?? '—'} />
                    <Field label="Platform" value={dr.platform?.nama ?? '—'} />
                    <Field label="Ekspedisi" value={dr.ekspedisi?.nama ?? '—'} />
                    <Field label="Kota Pelanggan" value={dr.kota_pelanggan ?? '—'} />
                    <Field label="Kode Transit" value={dr.kode_transit ?? '—'} mono />
                    <Field label="Nama Penerima" value={dr.nama_penerima ?? '—'} />
                    <Field label="Kota Pengirim" value={dr.kota_pengirim ?? '—'} />
                    <Field label="Nama Pengirim" value={dr.nama_pengirim ?? '—'} />
                  </div>
                  {dr.foto_isi_paket_path && (
                    <div style={{ marginTop: '12px' }}>
                      <Field label="Foto Isi Paket" value={
                        <a
                          href={dr.foto_isi_paket_path}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--color-primary)', fontSize: '14px', textDecoration: 'none', fontWeight: 500 }}
                        >
                          <ImageIcon size={14} />
                          Lihat Foto
                        </a>
                      } />
                    </div>
                  )}
                </Section>
              )}

              {/* ── Produk ── */}
              <Section title={`Produk (${dp.length} item)`}>
                {dp.length === 0 ? (
                  <p style={{ fontSize: '14px', color: 'var(--color-ink-muted)', fontStyle: 'italic' }}>Belum ada produk yang dipindai.</p>
                ) : (
                  <div style={{ borderRadius: '8px', border: '1px solid var(--color-border)', overflow: 'hidden' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                      <thead>
                        <tr style={{ background: 'var(--color-surface-sunken)' }}>
                          <th style={{ textAlign: 'left', padding: '8px 12px', fontSize: '10px', fontWeight: 700, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', borderBottom: '1px solid var(--color-border)' }}>Produk</th>
                          <th style={{ textAlign: 'left', padding: '8px 12px', fontSize: '10px', fontWeight: 700, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', borderBottom: '1px solid var(--color-border)' }}>Barcode</th>
                          <th style={{ textAlign: 'center', padding: '8px 12px', fontSize: '10px', fontWeight: 700, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', borderBottom: '1px solid var(--color-border)' }}>Qty</th>
                          <th style={{ textAlign: 'right', padding: '8px 12px', fontSize: '10px', fontWeight: 700, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', borderBottom: '1px solid var(--color-border)' }}>Harga</th>
                          <th style={{ textAlign: 'right', padding: '8px 12px', fontSize: '10px', fontWeight: 700, color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', borderBottom: '1px solid var(--color-border)' }}>Kerugian</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dp.map((item) => (
                          <tr key={item.id} style={{ borderBottom: '1px solid var(--color-border)' }}>
                            <td style={{ padding: '8px 12px', color: 'var(--color-ink)' }}>
                              {item.nama_produk_snapshot}
                              {item.is_manual_input && (
                                <span style={{ fontSize: '10px', fontWeight: 600, color: '#92400e', background: '#fef3c7', padding: '1px 6px', borderRadius: '4px', marginLeft: '6px' }}>
                                  MANUAL
                                </span>
                              )}
                            </td>
                            <td style={{ padding: '8px 12px', fontFamily: 'monospace', fontSize: '11px', color: 'var(--color-ink-muted)' }}>
                              {item.barcode_snapshot ?? '—'}
                            </td>
                            <td style={{ padding: '8px 12px', textAlign: 'center', color: 'var(--color-ink)' }}>
                              {item.qty}
                            </td>
                            <td style={{ padding: '8px 12px', textAlign: 'right', color: 'var(--color-ink)' }}>
                              {formatRupiah(item.harga_satuan_snapshot)}
                            </td>
                            <td style={{ padding: '8px 12px', textAlign: 'right', fontWeight: 600, color: 'var(--color-danger)' }}>
                              {formatRupiah(item.kerugian_per_baris)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Section>

            </div>
          )}
        </div>
      </div>
    </div>
  );
}
