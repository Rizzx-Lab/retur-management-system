/**
 * DropdownField Component
 *
 * Labeled dropdown/select with optional confidence indicator.
 * Used for Jenis Shipping, Brand, Platform, Ekspedisi fields.
 *
 * Per context.md Section 6.1: Jenis Shipping and Ekspedisi must be
 * standardized dropdowns, not free text (data consistency requirement).
 */

import { ConfidenceBadge } from './ConfidenceBadge';
import type { EnumOption, ConfidenceStatus } from '../../types';

interface DropdownFieldProps {
  /** Field label */
  label: string;
  /** Current selected value */
  value: string;
  /** OnChange handler */
  onChange: (value: string) => void;
  /** Options for the dropdown */
  options: EnumOption[];
  /** Confidence score (0-1). If provided, shows ConfidenceBadge */
  confidence?: number;
  /** Explicit status override */
  status?: ConfidenceStatus;
  /** Placeholder when no value selected */
  placeholder?: string;
  /** Whether the field is required */
  required?: boolean;
  /** Whether the field is disabled */
  disabled?: boolean;
  /** CSS class for the wrapper */
  className?: string;
  /** Help text */
  helpText?: string;
}

export function DropdownField({
  label,
  value,
  onChange,
  options,
  confidence,
  status,
  placeholder = '— Pilih —',
  required = false,
  disabled = false,
  className = '',
  helpText,
}: DropdownFieldProps) {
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

      <select
        className="field-select"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        aria-label={label}
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.id} value={option.nama}>
            {option.nama}
          </option>
        ))}
      </select>

      {helpText && (
        <p className="field-help-text">{helpText}</p>
      )}
    </div>
  );
}
