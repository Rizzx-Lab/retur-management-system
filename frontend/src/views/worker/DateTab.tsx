/**
 * DateTab — Daily Activity Timeline (Material Design 3)
 * Matches the worker app UI design with teal theme
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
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

function formatDateShort(date: Date): string {
  return date.toLocaleDateString('id-ID', {
    weekday: 'short',
  });
}

function formatDateParam(date: Date): string {
  return date.toISOString().split('T')[0];
}

function isSameDay(date1: Date, date2: Date): boolean {
  return (
    date1.getDate() === date2.getDate() &&
    date1.getMonth() === date2.getMonth() &&
    date1.getFullYear() === date2.getFullYear()
  );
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

  const dayPickerRef = useRef<HTMLDivElement>(null);
  const today = new Date();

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
    return isSameDay(currentDate, today);
  }, [currentDate]);

  const handleDaySelect = useCallback((date: Date) => {
    setCurrentDate(date);
  }, []);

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

  // Generate week days (7 days surrounding current date)
  const weekDays: Date[] = [];
  const startOfWeek = new Date(today);
  startOfWeek.setDate(today.getDate() - 3);
  for (let i = 0; i < 7; i++) {
    const day = new Date(startOfWeek);
    day.setDate(startOfWeek.getDate() + i);
    weekDays.push(day);
  }

  // Check if current hour
  const currentHour = today.getHours();
  const isCurrentHour = (hour: number) => {
    return isToday() && hour === currentHour && hour >= WORK_START_HOUR && hour <= WORK_END_HOUR;
  };

  return (
    <div className="date-tab">
      {/* Date Selector Card */}
      <section className="date-selector-card">
        {/* Navigation Row */}
        <div className="date-selector-nav">
          <button
            type="button"
            className="date-nav-btn"
            onClick={handlePrevDay}
            aria-label="Hari sebelumnya"
          >
            <span className="material-symbols-outlined">chevron_left</span>
          </button>

          <div className="date-selector-info">
            <h2 className="date-selector-title">
              {isToday() ? 'Hari Ini' : 'Tanggal'}
            </h2>
            <p className="date-selector-date">
              {formatDate(currentDate)}
            </p>
          </div>

          <button
            type="button"
            className="date-nav-btn"
            onClick={handleNextDay}
            aria-label="Hari berikutnya"
            disabled={isToday()}
          >
            <span className="material-symbols-outlined">chevron_right</span>
          </button>
        </div>

        {/* Horizontal Day Picker */}
        <div className="date-picker" ref={dayPickerRef}>
          {weekDays.map((date, index) => {
            const isSelected = isSameDay(date, currentDate);
            const isTodayDate = isSameDay(date, today);
            const dayName = formatDateShort(date).toUpperCase();
            const dayNum = date.getDate();

            return (
              <button
                key={index}
                type="button"
                className={`date-picker-day ${isSelected ? 'date-picker-day--selected' : ''} ${isTodayDate ? 'date-picker-day--today' : ''}`}
                onClick={() => handleDaySelect(date)}
              >
                <span className="date-picker-day-name">{dayName}</span>
                <span className="date-picker-day-num">{dayNum}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Hourly Timeline */}
      <section className="hourly-timeline">
        <div className="timeline-header">
          <h3 className="timeline-title">Aktivitas Per Jam</h3>
          <span className="timeline-total">
            Total: {total} Paket
          </span>
        </div>

        {error && (
          <div className="timeline-error">
            <span>{error}</span>
            <button type="button" className="retry-btn" onClick={loadStats}>
              <span className="material-symbols-outlined">refresh</span>
            </button>
          </div>
        )}

        {loading ? (
          <div className="timeline-content">
            {workHours.map(hour => (
              <TimelineSlot
                key={hour}
                hour={hour}
                entries={[]}
                loading={true}
                onChipTap={() => {}}
                isCurrentHour={isCurrentHour(hour)}
              />
            ))}
          </div>
        ) : (
          <div className="timeline-content">
            {workHours.map(hour => {
              const bucket = bucketMap.get(hour);
              const entries = bucket?.entries ?? [];

              return (
                <TimelineSlot
                  key={hour}
                  hour={hour}
                  entries={entries}
                  loading={false}
                  onChipTap={handleChipTap}
                  isCurrentHour={isCurrentHour(hour)}
                />
              );
            })}
          </div>
        )}
      </section>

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

// Timeline Slot Component
interface TimelineSlotProps {
  hour: number;
  entries: RecentEntry[];
  loading: boolean;
  onChipTap: (entry: RecentEntry) => void;
  isCurrentHour: boolean;
}

function TimelineSlot({ hour, entries, loading, onChipTap, isCurrentHour }: TimelineSlotProps) {
  const isEmpty = entries.length === 0;
  const isFilled = entries.length > 0;

  if (loading) {
    return (
      <div className="timeline-slot">
        <div className="timeline-time-col">
          <span className="timeline-time-label">{padZero(hour)}:00</span>
          <div className="timeline-line" />
        </div>
        <div className="timeline-content-col">
          <div className="timeline-card timeline-card--skeleton">
            <div className="skeleton-line skeleton-line--short" />
          </div>
        </div>
      </div>
    );
  }

  if (isEmpty && !isCurrentHour) {
    return (
      <div className="timeline-slot timeline-slot--empty">
        <div className="timeline-time-col">
          <span className="timeline-time-label">{padZero(hour)}:00</span>
          <div className="timeline-line" />
        </div>
        <div className="timeline-content-col">
          <div className="timeline-card timeline-card--empty">
            <span className="material-symbols-outlined timeline-empty-icon">inventory</span>
            <p className="timeline-empty-text">Belum ada input</p>
          </div>
        </div>
      </div>
    );
  }

  if (isEmpty && isCurrentHour) {
    return (
      <div className="timeline-slot timeline-slot--current">
        <div className="timeline-time-col">
          <span className="timeline-time-label timeline-time-label--active">{padZero(hour)}:00</span>
          <div className="timeline-line timeline-line--active" />
        </div>
        <div className="timeline-content-col">
          <div className="timeline-card timeline-card--current">
            <div className="current-indicator">
              <div className="current-icon">
                <span className="material-symbols-outlined">more_horiz</span>
              </div>
              <div className="current-info">
                <h4 className="current-title">Sedang Berjalan...</h4>
                <p className="current-subtitle">Siap menerima scan</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="timeline-slot timeline-slot--filled">
      <div className="timeline-time-col">
        <span className="timeline-time-label">{padZero(hour)}:00</span>
        <div className="timeline-line" />
      </div>
      <div className="timeline-content-col">
        <div className="timeline-card timeline-card--filled">
          {entries.map(entry => {
            const shippingType = entry.jenis_shipping?.value?.toUpperCase() ?? '?';
            const time = formatTime(entry.tanggal);
            const totalCount = entries.length;
            const isFirst = entry === entries[0];

            return (
              <button
                key={entry.paket_retur_id}
                type="button"
                className="entry-chip"
                onClick={() => onChipTap(entry)}
              >
                <div className="entry-chip-icon">
                  <span className="material-symbols-outlined">package_2</span>
                </div>
                <div className="entry-chip-info">
                  {isFirst && totalCount > 1 && (
                    <h4 className="entry-chip-title">{totalCount} Paket Terinput</h4>
                  )}
                  {isFirst && totalCount === 1 && (
                    <h4 className="entry-chip-title">1 Paket Terinput</h4>
                  )}
                  {!isFirst && (
                    <span className="entry-chip-count">{shippingType}</span>
                  )}
                  <p className="entry-chip-meta">
                    {isFirst ? `Selesai pada ${time}` : time}
                  </p>
                </div>
                <span className="material-symbols-outlined entry-chip-arrow">chevron_right</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
