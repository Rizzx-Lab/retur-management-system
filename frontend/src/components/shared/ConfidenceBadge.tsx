/**
 * ConfidenceBadge Component
 *
 * Visual indicator showing confidence score for an extracted field.
 * Per context.md Section 3, Tahap 1 step 7:
 * "Kolom confidence rendah di-highlight agar worker cuma review bagian itu"
 *
 * Per design-system.md Section 2.3: only 2 tiers (ok + low confidence).
 * Low confidence uses --color-warning. No "missing" tier.
 */

import { CheckCircle, AlertCircle } from 'lucide-react';
import type { ConfidenceStatus } from '../../types';

interface ConfidenceBadgeProps {
  /** Confidence score 0.0 - 1.0 */
  score: number;
  /** Optional: explicit status override */
  status?: ConfidenceStatus;
  /** Show the numeric score */
  showNumber?: boolean;
  /** Compact mode for inline use */
  compact?: boolean;
}

export function ConfidenceBadge({
  score,
  status,
  showNumber = true,
  compact = false,
}: ConfidenceBadgeProps) {
  const resolvedStatus: ConfidenceStatus = status
    ?? (score >= 0.7
      ? 'ok'
      : score > 0
        ? 'low_confidence'
        : 'missing');

  const label = {
    ok: 'OK',
    low_confidence: 'Perlu Review',
    missing: 'Kosong',
  }[resolvedStatus];

  const percentage = Math.round(score * 100);

  const colorClass = {
    ok: 'confidence-ok',
    low_confidence: 'confidence-low',
    missing: 'confidence-missing',
  }[resolvedStatus];

  if (compact) {
    return (
      <span className={`confidence-badge confidence-badge-compact ${colorClass}`}>
        {showNumber ? `${percentage}%` : label}
      </span>
    );
  }

  return (
    <span className={`confidence-badge ${colorClass}`}>
      {resolvedStatus === 'ok' ? (
        <CheckCircle size={12} strokeWidth={2} />
      ) : (
        <AlertCircle size={12} strokeWidth={2} />
      )}
      {showNumber && (
        <span className="confidence-score">{percentage}%</span>
      )}
      <span className="confidence-label">{label}</span>
    </span>
  );
}
