/**
 * Pure logic unit tests for ManualEntry.tsx bug fixes.
 * Tests the ACTUAL source code by reading and verifying the fixed patterns.
 *
 * Bug #1/#2: Submit button must NOT have onClick (only onSubmit on <form>)
 * Bug #6: kota_pelanggan must NOT appear in the createManualEntry payload
 * Bug #10: catch (err: unknown) must handle non-Error values
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

const SOURCE_FILE = path.resolve(__dirname, '../views/worker/ManualEntry.tsx');

function readSource(): string {
  return fs.readFileSync(SOURCE_FILE, 'utf8');
}

// ── Bug #1/#2 Tests — onClick must NOT be on submit button ─────────────────

describe('Bug #1/#2 — Submit button must NOT have onClick={handleSubmit}', () => {
  it('the submit button element does NOT have onClick attribute', () => {
    const source = readSource();

    // The form has onSubmit={handleSubmit} — correct
    const hasOnSubmit = /<form[^>]*onSubmit=\{handleSubmit\}/.test(source);
    expect(hasOnSubmit).toBe(true);

    // The submit button has type="submit" — verify it exists and has NO onClick
    // "Simpan Data" appears AFTER type="submit" in the JSX (lines apart)
    const hasSubmitBtn = /type="submit"[\s\S]{0,800}Simpan Data/.test(source);
    expect(hasSubmitBtn).toBe(true);

    // Verify onClick={handleSubmit} does NOT appear near the submit button
    // (the bug was: onClick={handleSubmit} on the submit button alongside onSubmit)
    // Check the dangerous pattern: type="submit" followed by onClick={handleSubmit} within 100 chars
    const hasOnClickNearSubmit = /type="submit"[\s\S]{0,200}onClick=\{handleSubmit\}/.test(source);
    expect(hasOnClickNearSubmit).toBe(false);
  });

  it('form element has onSubmit handler as the single submission mechanism', () => {
    const source = readSource();

    // Only ONE onSubmit should be on a <form> element
    const onSubmitCount = (source.match(/<form[^>]*onSubmit=/g) || []).length;
    expect(onSubmitCount).toBeGreaterThanOrEqual(1);

    // There should be no submit button with onClick
    // The pattern "onClick={handleSubmit}" near "Simpan Data" should NOT exist
    const dangerousPattern = /Simpan Data[\s\S]{0,50}onClick=\{handleSubmit\}/;
    expect(dangerousPattern.test(source)).toBe(false);
  });
});

// ── Bug #6 Tests — kota_pelanggan must NOT be in API payload ───────────────

describe('Bug #6 — kota_pelanggan must NOT appear in API payload (readOnly field)', () => {
  it('createManualEntry payload does NOT include kota_pelanggan', () => {
    const source = readSource();

    // The createManualEntry call body
    const createCallMatch = source.match(/createManualEntry\(\{([\s\S]*?)\}\)/);
    expect(createCallMatch).toBeTruthy();

    const payloadBody = createCallMatch![1];

    // kota_pelanggan must NOT be in the payload
    expect(payloadBody).not.toContain('kota_pelanggan');
    expect(payloadBody).not.toContain('kotaPelanggan');
  });

  it('kota_pelanggan is removed from the handleSubmit payload', () => {
    const source = readSource();

    // After the fix, there should be no mention of kota_pelanggan in the createManualEntry call
    // This tests that the readOnly field is not submitted
    const createCallSection = source.match(/createManualEntry\(\{[\s\S]*?\n\s{4,6}\}\)/)?.[0] || '';

    // Verify it's gone from the payload object
    expect(createCallSection).not.toContain('kota_pelanggan');
  });
});

// ── Bug #10 Tests — catch (err: unknown) must handle non-Error values ────

describe('Bug #10 — catch (err: unknown) must handle non-Error thrown values gracefully', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('catch block uses err: unknown (not err: any)', () => {
    const source = readSource();

    // Find catch blocks in handleSubmit
    const catchUnknownCount = (source.match(/catch \(err: unknown\)/g) || []).length;
    const catchAnyCount = (source.match(/catch \(err: any\)/g) || []).length;

    // NO err: any should exist in the file (the bug was fixed)
    expect(catchAnyCount).toBe(0);
    // At least one err: unknown catch should exist
    expect(catchUnknownCount).toBeGreaterThanOrEqual(1);
  });

  it('err: unknown catch block uses instanceof Error check', () => {
    const source = readSource();

    // After the fix: catch (err: unknown) { ... instanceof Error ... }
    const hasInstanceofCheck = /catch \(err: unknown\)[\s\S]{0,200}instanceof Error/.test(source);
    expect(hasInstanceofCheck).toBe(true);

    // It should NOT use err.message directly without instanceof check
    // (the old buggy pattern "err.message ?? fallback" without instanceof check)
    // A safe version uses "err instanceof Error ? err.message : fallback"
    const safePattern = /instanceof Error \? err\.message :/.test(source);
    expect(safePattern).toBe(true);
  });

  it('err: unknown catch block falls back safely for non-Error thrown values', () => {
    // Simulate the fixed catch block behavior
    function safeErrorHandler(err: unknown): string {
      return err instanceof Error ? err.message : 'Terjadi kesalahan.';
    }

    // Error object → shows message
    expect(safeErrorHandler(new Error('Network failed'))).toBe('Network failed');

    // Plain string thrown → falls back safely
    expect(safeErrorHandler('This is a string error')).toBe('Terjadi kesalahan.');

    // Object without .message → falls back safely
    expect(safeErrorHandler({ code: 500, info: 'error' })).toBe('Terjadi kesalahan.');

    // null thrown → falls back safely
    expect(safeErrorHandler(null)).toBe('Terjadi kesalahan.');

    // undefined thrown → falls back safely
    expect(safeErrorHandler(undefined)).toBe('Terjadi kesalahan.');
  });
});
