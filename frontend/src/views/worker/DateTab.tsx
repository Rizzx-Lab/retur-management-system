/**
 * DateTab — Daily Activity Timeline
 * Per design-system.md Section 9: no emoji in labels, no exclamation points
 */

import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { getDailyStats, type HourlyBucket, type RecentEntry } from '../../services/resiApi';
import { EntryDetailSheet } from './EntryDetailSheet';

function formatDate(date: Date): string {
  return date.toLocaleDateString('id-ID', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function formatDateParam(date: Date): string {
  return date.toISOString().split('T')[0];
}

const WORK_START_HOUR = 6;
const WORK_END_HOUR = 22;

function getWorkHours(): number[] {
  const hours: number[] = [];
  for (let h = WORK_START_HOUR; h <= WORK_END_HOUR; h++) {
    hours.push(h);
  }
  return hours;
}

function padZero(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

function formatTime(isoString: string): string {
  try {
    const d = new Date(isoString);
    return `${padZero(d.getHours())}:${padZero(d.getMinutes())}`;
  } catch {
    return '';
  }
}

interface DateTabProps {
  initialDate?: Date;
}

export function DateTab({ initialDate }: DateTabProps) {
  const navigate = useNavigate();

  const [currentDate, setCurrentDate] = useState<Date>(() =>
    initialDate ?? new Date()
  );
  const [buckets, setBuckets] = useState<HourlyBucket[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedEntry, setSelectedEntry] = useState<RecentEntry | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await getDailyStats(formatDateParam(currentDate));
      if (!result.success) {
        setError('Gagal memuat data.');
        return;
      }
      setBuckets(result.buckets ?? []);
      setTotal(result.total ?? 0);
    } catch {
      setError('Gagal memuat data. Coba refresh.');
    } finally {
      setLoading(false);
    }
  }, [currentDate]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const handlePrevDay = useCallback(() => {
    setCurrentDate(prev => {
      const next = new Date(prev);
      next.setDate(next.getDate() - 1);
      return next;
    });
  }, []);

  const handleNextDay = useCallback(() => {
    setCurrentDate(prev => {
      const next = new Date(prev);
      next.setDate(next.getDate() + 1);
      return next;
    });
  }, []);

  const isToday = useCallback(() => {
    const today = new Date();
    return (
      currentDate.getDate() === today.getDate() &&
      currentDate.getMonth() === today.getMonth() &&
      currentDate.getFullYear() === today.getFullYear()
    );
  }, [currentDate]);

  const handleChipTap = useCallback((entry: RecentEntry) => {
    setSelectedEntry(entry);
    setSheetOpen(true);
  }, []);

  const handleSheetClose = useCallback(() => {
    setSheetOpen(false);
    setSelectedEntry(null);
  }, []);

  const workHours = getWorkHours();
  const bucketMap = new Map<number, HourlyBucket>();
  for (const b of buckets) {
    bucketMap.set(b.hour, b);
  }

  return (
    <div className="date-tab">
      <header className="date-tab__header">
        <button
          type="button"
          className="date-tab__nav-btn"
          onClick={handlePrevDay}
          aria-label="Hari sebelumnya"
        >
          <ChevronLeft size={18} strokeWidth={2.5} />
        </button>

        <div className="date-tab__date-info">
          <h1 className="date-tab__date-title">
            {isToday() ? 'Hari Ini' : formatDate(currentDate)}
          </h1>
          <span className="date-tab__total">
            {total === 0 ? 'Belum ada input' : `${total} paket`}
          </span>
        </div>

        <button
          type="button"
          className="date-tab__nav-btn"
          onClick={handleNextDay}
          aria-label="Hari berikutnya"
          disabled={isToday()}
        >
          <ChevronRight size={18} strokeWidth={2.5} />
        </button>
      </header>

      {error && (
        <div className="date-tab__error">
          <span>{error}</span>
          <button type="button" className="btn btn-secondary" onClick={loadStats}>
            <RefreshCw size={14} strokeWidth={2} />
          </button>
        </div>
      )}

      {loading && (
        <div className="date-tab__timeline">
          {workHours.map(hour => (
            <div key={hour} className="date-tab__hour-row">
              <span className="date-tab__hour-label">{padZero(hour)}:00</span>
              <div className="date-tab__hour-chips">
                <div className="skeleton-chip skeleton-chip--sm" />
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && (
        <div className="date-tab__timeline">
          {workHours.map(hour => {
            const bucket = bucketMap.get(hour);
            const entries = bucket?.entries ?? [];

            return (
              <div key={hour} className="date-tab__hour-row">
                <span className="date-tab__hour-label">{padZero(hour)}:00</span>

                <div className="date-tab__hour-chips">
                  {entries.length === 0 ? (
                    <span className="date-tab__no-input">belum ada input</span>
                  ) : (
                    entries.map(entry => {
                      const shippingType =
                        entry.jenis_shipping?.value?.toUpperCase() ?? '?';
                      const time = formatTime(entry.tanggal);

                      return (
                        <button
                          key={entry.paket_retur_id}
                          type="button"
                          className="date-tab__chip"
                          onClick={() => handleChipTap(entry)}
                          title={`${entry.nomor_resi ?? ''} — ${entry.kode_toko ?? ''}`}
                        >
                          <span className="date-tab__chip-type">{shippingType}</span>
                          <span className="date-tab__chip-time">{time}</span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedEntry && (
        <EntryDetailSheet
          entry={selectedEntry}
          open={sheetOpen}
          onClose={handleSheetClose}
          onEdit={() => {
            handleSheetClose();
            navigate(`/worker/review/${selectedEntry.paket_retur_id}`);
          }}
        />
      )}
    </div>
  );
}
