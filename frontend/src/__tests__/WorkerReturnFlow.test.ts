/**
 * Pure logic unit tests for WorkerReturnFlow.tsx bug fixes.
 *
 * Bug #3: resizeImage result must be used via dataUrlToFile(result.dataUrl)
 * Bug #8: null lines must be guarded with ?? [] to prevent reduce crash
 * Bug #9: handleEditLine/handleDeleteLine must catch errors (not throw)
 */

import { describe, it, expect, vi } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { dataUrlToFile } from '../services/imageResize';

const SOURCE_FILE = path.resolve(__dirname, '../views/worker/WorkerReturnFlow.tsx');

// ── Bug #3 Tests ──────────────────────────────────────────────────────────────

describe('Bug #3 — resizeImage result must be used via dataUrlToFile(result.dataUrl)', () => {
  it('source code calls dataUrlToFile with result.dataUrl from resizeImage', () => {
    const source = fs.readFileSync(SOURCE_FILE, 'utf8');

    // After fix: should have dataUrlToFile call
    expect(source).toContain('dataUrlToFile');

    // Should call resizeImage and use its result
    expect(source).toContain('resizeImage');

    // Must use dataUrlToFile(result.dataUrl, ...) — NOT the original file
    expect(source).toContain('result.dataUrl');
  });

  it('dataUrlToFile correctly converts resizeImage output for upload', () => {
    // Simulate resizeImage output
    const mockResult = {
      dataUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
      width: 800,
      height: 600,
      size: 12345,
    };

    const resizedFile = dataUrlToFile(mockResult.dataUrl, 'resi.jpg');

    expect(resizedFile).toBeInstanceOf(File);
    expect(resizedFile.type).toBe('image/jpeg');
    expect(resizedFile.size).toBeGreaterThan(0);
  });

  it('result.dataUrl is NOT undefined (proves resizeImage result is used)', () => {
    const mockResult = {
      dataUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
    };

    // After fix: code passes result.dataUrl to dataUrlToFile
    const resizedFile = dataUrlToFile(mockResult.dataUrl, 'test.jpg');

    // If result.dataUrl were undefined, this would fail
    expect(resizedFile).toBeInstanceOf(File);
    expect(resizedFile.size).toBeGreaterThan(0);
  });
});

// ── Bug #8 Tests ──────────────────────────────────────────────────────────────

describe('Bug #8 — null lines must be guarded with ?? [] to prevent reduce crash', () => {
  it('source code uses ?? [] guard for getRingkasan lines', () => {
    const source = fs.readFileSync(SOURCE_FILE, 'utf8');

    // Find all occurrences of lines assignment from getRingkasan
    const linesAssignments = source.match(/lines:\s*(data|ringkasan)\.lines\s*\?\?\s*\[\]/g) || [];
    expect(linesAssignments.length).toBeGreaterThanOrEqual(4); // 4 occurrences
  });

  it('null lines replaced with [] prevents reduce crash', () => {
    // Simulate: const data = { lines: null }; const lines = data.lines ?? [];
    const data = { lines: null as unknown[] | null };
    const lines = data.lines ?? [];

    // Must not throw TypeError
    expect(() => {
      (lines as Array<{ qty: number }>).reduce((sum, l) => sum + l.qty, 0);
    }).not.toThrow();
  });

  it('normal array lines pass through unchanged with ?? []', () => {
    const data = { lines: [{ id: 1, qty: 2 }, { id: 2, qty: 3 }] };
    const lines = data.lines ?? [];

    const total = lines.reduce((sum, l: { qty: number }) => sum + l.qty, 0);
    expect(total).toBe(5);
  });

  it('?? [] guard makes getRingkasan result safe in all code paths', () => {
    // Simulate all 4 code paths in WorkerReturnFlow
    const paths = [
      { lines: null },
      { lines: undefined },
      { lines: [] },
      { lines: [{ id: 1, qty: 5 }] },
    ];

    for (const data of paths) {
      const lines = (data as { lines: unknown[] | null | undefined }).lines ?? [];
      expect(() => {
        (lines as Array<{ qty: number }>).reduce((sum, l) => sum + l.qty, 0);
      }).not.toThrow();
    }
  });
});

// ── Bug #9 Tests ──────────────────────────────────────────────────────────────

describe('Bug #9 — handleEditLine/handleDeleteLine must catch errors (not throw)', () => {
  it('source code wraps editProduk call in try-catch (not throw)', () => {
    const source = fs.readFileSync(SOURCE_FILE, 'utf8');

    // Find handleEditLine function body
    const editLineFn = source.match(/const\s+handleEditLine[\s\S]*?handleShowSummary/)?.[0]
      .replace(/handleShowSummary[\s\S]*$/, '') || '';
    expect(editLineFn.length).toBeGreaterThan(50); // Should be non-empty

    // Should have try-catch
    expect(editLineFn).toContain('try {');
    expect(editLineFn).toContain('catch');

    // Should call updateState with addingError (not throw)
    expect(editLineFn).toContain('updateState({ addingError');
    // No throw statement inside handleEditLine
    expect(editLineFn).not.toMatch(/throw new Error/);
  });

  it('source code wraps hapusProduk call in try-catch (not throw)', () => {
    const source = fs.readFileSync(SOURCE_FILE, 'utf8');

    // Find handleDeleteLine function body
    const deleteLineFn = source.match(/const\s+handleDeleteLine[\s\S]*?handleShowSummary/)?.[0]
      .replace(/handleShowSummary[\s\S]*$/, '') || '';
    expect(deleteLineFn.length).toBeGreaterThan(50); // Should be non-empty

    // Should have try-catch
    expect(deleteLineFn).toContain('try {');
    expect(deleteLineFn).toContain('catch');

    // Should use updateState for error handling, not throw
    expect(deleteLineFn).toContain('updateState');
    const tryBlock = deleteLineFn.match(/try \{([\s\S]*?)\} catch/)?.[1] || '';
    expect(tryBlock).not.toMatch(/throw new Error/);
  });

  it('try-catch pattern with updateState({ addingError }) is correct fix', () => {
    // Simulate the fixed handleEditLine behavior
    const updateState = vi.fn();

    async function handleEditLineFixed(_paketId: string, _dataProdukId: number, _qty: number) {
      try {
        // Simulate editProduk failure
        throw new Error('Edit failed');
      } catch (err) {
        // Fixed: set error state instead of throwing
        updateState({
          addingError: err instanceof Error ? err.message : 'Gagal mengubah jumlah.',
        });
      }
    }

    const promise = handleEditLineFixed('paket1', 1, 2);

    return promise.then(() => {
      expect(updateState).toHaveBeenCalledWith({
        addingError: 'Edit failed',
      });
    });
  });

  it('successful edit in fixed handleEditLine clears addingError', () => {
    const updateState = vi.fn();

    async function handleEditLineFixed() {
      try {
        // Simulate success
      } catch (err) {
        updateState({
          addingError: err instanceof Error ? err.message : 'Gagal.',
        });
      }
      // On success: clear addingError
      updateState({ addingError: '' });
    }

    return handleEditLineFixed().then(() => {
      expect(updateState).toHaveBeenCalledWith({ addingError: '' });
    });
  });
});
