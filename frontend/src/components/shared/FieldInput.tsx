/**
 * FieldInput Component
 *
 * Labeled text input with confidence-based visual highlighting.
 * Fields with low confidence (< 0.7) are visually highlighted to draw
 * the worker's attention to only the fields that need review.
 *
 * Per context.md Section 3, Tahap 1 step 7.
 */

import { ConfidenceBadge } from './ConfidenceBadge';
import type { ConfidenceStatus } from '../../types';

interface FieldInputProps {
  /** Field label (shown above the input) */
  label: string;
  /** Current field value */
  value: string;
  /** OnChange handler */
  onChange: (value: string) => void;
  /** Confidence score (0-1). If provided, shows ConfidenceBadge */
  confidence?: number;
  /** Explicit status override */
  status?: ConfidenceStatus;
  /** Placeholder text */
  placeholder?: string;
  /** Input type */
  type?: 'text' | 'number';
  /** Whether the field is required */
  required?: boolean;
  /** Whether the field is disabled */
  disabled?: boolean;
  /** CSS class for the wrapper */
  className?: string;
  /** Help text shown below input */
  helpText?: string;
}

/**
 * FieldInput: text input with label and optional confidence highlighting.
 *
 * Visual states:
 * - ok: normal styling (normal border)
 * - low_confidence: orange border + yellow background tint — needs review
 * - missing: red border + light red background — definitely needs filling
 */
export function FieldInput({
  label,
  value,
  onChange,
  confidence,
  status,
  placeholder,
  type = 'text',
  required = false,
  disabled = false,
  className = '',
  helpText,
}: FieldInputProps) {
  const resolvedStatus: ConfidenceStatus = status
    ?? (confidence === undefined
      ? 'ok'
      : confidence >= 0.7
        ? 'ok'
        : confidence > 0
          ? 'low_confidence'
          : 'missing');

  const wrapperClass = [
    'field-input-wrapper',
    `field-input-${resolvedStatus}`,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={wrapperClass}>
      <div className="field-input-header">
        <label className="field-input-label">
          {label}
          {required && <span className="field-required">*</span>}
        </label>
        {confidence !== undefined && (
          <ConfidenceBadge score={confidence} status={resolvedStatus} />
        )}
      </div>

      <input
        type={type}
        className="field-input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        aria-label={label}
      />

      {helpText && (
        <p className="field-help-text">{helpText}</p>
      )}
    </div>
  );
}
