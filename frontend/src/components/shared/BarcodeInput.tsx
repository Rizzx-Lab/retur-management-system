/**
 * BarcodeInput — USB Scanner Input Capture
 *
 * Captures barcode input from USB scanners which act as rapid keyboard input.
 *
 * USB scanner behavior:
 * - Types characters rapidly (10–100 chars/sec) with <5ms between keystrokes
 * - Ends with Enter key
 *
 * Detection approach:
 * - Track last keystroke timestamp
 * - On Enter: if gap since last keystroke < 50ms → USB scanner (auto-process)
 * - If gap > 200ms → manual human typing (ignore — worker used keyboard)
 *
 * The input is always visible and auto-focused on mount so USB scanners
 * can immediately type into it. On HP mode, the camera scanner
 * programmatically sets the value and dispatches Enter.
 */

import { useRef, useState, useEffect, useCallback } from 'react';
import { X } from 'lucide-react';

interface BarcodeInputProps {
  /** Called with the barcode string when a USB scanner pattern is detected */
  onBarcode: (barcode: string) => void;
  /** Disabled while processing */
  disabled?: boolean;
  /** Show camera-scan button hint (HP mode) */
  showCameraHint?: boolean;
  /** Label text */
  label?: string;
}

export function BarcodeInput({
  onBarcode,
  disabled = false,
  label = 'Scan / Masukkan Barcode',
}: BarcodeInputProps) {
  const [value, setValue] = useState('');
  const lastKeyTime = useRef<number>(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-focus on mount and whenever we become enabled
  useEffect(() => {
    if (!disabled) {
      inputRef.current?.focus();
    }
  }, [disabled]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (disabled) return;

      const now = performance.now();

      if (e.key === 'Enter') {
        e.preventDefault();
        const gap = now - lastKeyTime.current;
        // USB scanner: Enter arrives within 50ms of last keystroke
        // Human typing: gaps are typically >100ms between characters
        if (gap < 200) {
          const trimmed = value.trim();
          if (trimmed.length > 0) {
            onBarcode(trimmed);
            setValue('');
          }
        }
        // If gap >= 200ms, ignore — likely manual Enter by a human typing manually
        lastKeyTime.current = 0; // reset after any Enter
        return;
      }

      // Track keystroke timing for scanner detection
      lastKeyTime.current = now;
    },
    [disabled, value, onBarcode]
  );

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setValue(e.target.value);
    lastKeyTime.current = performance.now();
  }, []);

  // Expose a method to programmatically inject a barcode (for camera scan)
  // This is done via a custom event
  useEffect(() => {
    const handler = (e: Event) => {
      const custom = e as CustomEvent<{ barcode: string }>;
      if (custom.detail?.barcode) {
        onBarcode(custom.detail.barcode);
      }
    };
    window.addEventListener('barcode-scanned', handler);
    return () => window.removeEventListener('barcode-scanned', handler);
  }, [onBarcode]);

  return (
    <div className="barcode-input-wrapper">
      <label className="barcode-input-label" htmlFor="barcode-input">
        {label}
      </label>
      <div className="barcode-input-row">
        <input
          id="barcode-input"
          ref={inputRef}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          className="barcode-input"
          value={value}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          placeholder="Scan barcode atau ketik manual..."
          aria-label={label}
        />
        {value.trim().length > 0 && !disabled && (
          <button
            type="button"
            className="barcode-input-clear"
            onClick={() => {
              setValue('');
              lastKeyTime.current = 0;
              inputRef.current?.focus();
            }}
            aria-label="Hapus barcode"
          >
            <X size={16} strokeWidth={2} />
          </button>
        )}
      </div>
      <p className="barcode-input-hint">
        {disabled
          ? 'Memproses...'
          : 'Scanner USB otomatis menangkap input. Atau ketik barcode lalu tekan Enter.'}
      </p>
    </div>
  );
}
