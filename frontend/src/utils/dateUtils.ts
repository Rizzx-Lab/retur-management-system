/**
 * dateUtils — Centralized date/time formatting utilities
 *
 * IMPORTANT: Semua formatter WAJIB pakai timeZone: 'Asia/Jakarta'
 * supaya tanggal tampil konsisten (WIB/UTC+7) di semua browser & device.
 *
 * Dipakai di: Worker UI + Dashboard Admin
 */

const TZ = 'Asia/Jakarta' as const;

const LOCALE = 'id-ID' as const;

// ─── For parsing ISO strings from API (always include TZ) ──────────────────────

/**
 * Format: 24 Jul 2026, 14:30
 */
export function formatDatetime(iso: string): string {
  return new Date(iso).toLocaleString(LOCALE, {
    timeZone: TZ,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Format: 24 Jul 2026
 */
export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(LOCALE, {
    timeZone: TZ,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Format: 24 Juli 2026 (full month name)
 */
export function formatDateLong(iso: string): string {
  return new Date(iso).toLocaleDateString(LOCALE, {
    timeZone: TZ,
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

/**
 * Format: 14:30 (time only)
 */
export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(LOCALE, {
    timeZone: TZ,
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Format: Kamis, 24 Juli 2026 (weekday + full date)
 */
export function formatDateWithWeekday(iso: string): string {
  return new Date(iso).toLocaleDateString(LOCALE, {
    timeZone: TZ,
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

/**
 * Format: Kam, 24 Jul (short weekday + short date) — for compact display
 */
export function formatDateShort(date: Date): string {
  return date.toLocaleDateString(LOCALE, {
    timeZone: TZ,
    weekday: 'short',
  });
}

// ─── For local Date objects (no ISO string input) ─────────────────────────────

/**
 * Format a local Date object: 24 Jul 2026
 */
export function formatDateFromDate(date: Date): string {
  return date.toLocaleDateString(LOCALE, {
    timeZone: TZ,
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/**
 * Format a local Date object: Kamis, 24 Juli 2026
 */
export function formatDateWithWeekdayFromDate(date: Date): string {
  return date.toLocaleDateString(LOCALE, {
    timeZone: TZ,
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}
