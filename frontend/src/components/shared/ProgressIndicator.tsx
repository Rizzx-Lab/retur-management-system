/**
 * ProgressIndicator Component
 *
 * Shows worker's daily/weekly/monthly package counts.
 * Compact, mobile-friendly display — visible at a glance.
 *
 * Per context.md Section 6.1: UI priority notes mention "daily/weekly/monthly
 * progress indicator" as needed for worker motivation and tracking.
 */

import { useState, useEffect } from 'react';
import { getWorkerStats } from '../../services/resiApi';
import type { WorkerStats } from '../../types';

interface ProgressIndicatorProps {
  /** Refresh interval in ms. 0 = no auto-refresh. Default: 30000 */
  refreshInterval?: number;
  /** CSS class for the container */
  className?: string;
}

interface ProgressItemProps {
  label: string;
  count: number;
  icon: string;
}

function ProgressItem({ label, count, icon }: ProgressItemProps) {
  return (
    <div className="progress-item">
      <span className="progress-icon">{icon}</span>
      <div className="progress-count">{count}</div>
      <div className="progress-label">{label}</div>
    </div>
  );
}

export function ProgressIndicator({
  refreshInterval = 30000,
  className = '',
}: ProgressIndicatorProps) {
  const [stats, setStats] = useState<WorkerStats>({
    hari_ini: 0,
    minggu_ini: 0,
    bulan_ini: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchStats = async () => {
    try {
      const data = await getWorkerStats();
      setStats(data);
      setError(null);
    } catch {
      // Non-fatal: show zeros
      setError(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();

    if (refreshInterval > 0) {
      const timer = setInterval(fetchStats, refreshInterval);
      return () => clearInterval(timer);
    }
  }, [refreshInterval]);

  if (loading) {
    return (
      <div className={`progress-indicator ${className}`}>
        <div className="progress-loading">Memuat...</div>
      </div>
    );
  }

  if (error) {
    return null; // Non-fatal, hide if error
  }

  return (
    <div className={`progress-indicator ${className}`}>
      <ProgressItem label="Hari Ini" count={stats.hari_ini} icon="📦" />
      <div className="progress-divider" />
      <ProgressItem label="Minggu Ini" count={stats.minggu_ini} icon="📅" />
      <div className="progress-divider" />
      <ProgressItem label="Bulan Ini" count={stats.bulan_ini} icon="🗓️" />
    </div>
  );
}
