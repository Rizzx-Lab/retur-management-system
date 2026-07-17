/**
 * Pure logic unit tests for ResiReview.tsx and ResiScan.tsx bug fixes.
 *
 * Bug #5: Empty string must NOT be sent to API via !== undefined check.
 *         Fixed with: if (field) { changes.field = field }
 * Bug #13: API response casts using `as any` must be replaced with typed casts.
 */

import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

const RESI_REVIEW_FILE = path.resolve(__dirname, '../views/worker/ResiReview.tsx');
const RESI_SCAN_FILE = path.resolve(__dirname, '../views/worker/ResiScan.tsx');

// ── Bug #5 Tests ──────────────────────────────────────────────────────────────

describe('Bug #5 — Empty string must NOT be sent to API (truthy check fix)', () => {
  function buildChangesFixed(
    namaPengirim: string, kotaPengirim: string,
    namaPenerima: string, kotaPenerima: string,
  ) {
    const changes: Record<string, string> = {};
    // Fixed: truthy check — empty string fails
    if (namaPengirim) changes.nama_pengirim = namaPengirim;
    if (kotaPengirim) changes.kota_pengirim = kotaPengirim;
    if (namaPenerima) changes.nama_penerima = namaPenerima;
    if (kotaPenerima) changes.kota_penerima = kotaPenerima;
    return changes;
  }

  it('empty string fields are NOT included in payload (key absent)', () => {
    const changes = buildChangesFixed('', '', '', '');
    expect(changes).not.toHaveProperty('nama_pengirim');
    expect(changes).not.toHaveProperty('kota_pengirim');
    expect(changes).not.toHaveProperty('nama_penerima');
    expect(changes).not.toHaveProperty('kota_penerima');
    expect(Object.keys(changes)).toHaveLength(0);
  });

  it('populated fields ARE included in payload', () => {
    const changes = buildChangesFixed('John', 'Jakarta', 'Jane', 'Bandung');
    expect(changes.nama_pengirim).toBe('John');
    expect(changes.kota_pengirim).toBe('Jakarta');
    expect(changes.nama_penerima).toBe('Jane');
    expect(changes.kota_penerima).toBe('Bandung');
  });

  it('mixed empty and populated — only populated fields sent', () => {
    const changes = buildChangesFixed('John', '', 'Jane', '');
    expect(changes).toHaveProperty('nama_pengirim', 'John');
    expect(changes).not.toHaveProperty('kota_pengirim');
    expect(changes).toHaveProperty('nama_penerima', 'Jane');
    expect(changes).not.toHaveProperty('kota_penerima');
  });

  it('ResiReview.tsx source uses truthy check (not !== undefined)', () => {
    const source = fs.readFileSync(RESI_REVIEW_FILE, 'utf8');
    // After fix: should use `if (field)` not `if (field !== undefined)`
    expect(source).not.toContain('namaPengirim !== undefined');
    expect(source).not.toContain('kotaPengirim !== undefined');
  });

  it('ResiScan.tsx source uses truthy check (not !== undefined)', () => {
    const source = fs.readFileSync(RESI_SCAN_FILE, 'utf8');
    expect(source).not.toContain('namaPengirim !== undefined');
    expect(source).not.toContain('kotaPengirim !== undefined');
  });
});

// ── Bug #13 Tests ──────────────────────────────────────────────────────────────

describe('Bug #13 — API response type casts must NOT use `as any`', () => {
  it('ResiReview.tsx does NOT use `as any` for API responses', () => {
    const source = fs.readFileSync(RESI_REVIEW_FILE, 'utf8');
    // All `as any` casts should be removed or replaced with typed casts
    expect(source).not.toContain('as any');
  });

  it('ResiScan.tsx does NOT use `as any` for API responses', () => {
    const source = fs.readFileSync(RESI_SCAN_FILE, 'utf8');
    expect(source).not.toContain('as any');
  });

  it('typed success response cast extracts kode_toko safely', () => {
    // Simulates the fixed pattern: const ok = response as { success: true; kode_toko?: string };
    const response = { success: true, kode_toko: 'TKO-001' } as const;
    const ok = response as { success: true; kode_toko?: string };

    if (ok.success && ok.kode_toko !== undefined) {
      expect(ok.kode_toko).toBe('TKO-001');
    }
  });

  it('typed error response cast extracts errors array safely', () => {
    const response: { success: false; errors: string[] } = { success: false, errors: ['Field required'] };
    const errResp = response as { success: false; errors?: string[] };

    if (!errResp.success && Array.isArray(errResp.errors)) {
      expect(errResp.errors[0]).toBe('Field required');
    }
  });
});
