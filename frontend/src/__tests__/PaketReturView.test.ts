/**
 * Pure logic unit tests for PaketReturView.tsx bug fix.
 *
 * Bug #7: load() must be wrapped in useCallback to prevent unstable deps.
 */

import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

const SOURCE_FILE = path.resolve(__dirname, '../components/dashboard/PaketReturView.tsx');

function readSource(): string {
  return fs.readFileSync(SOURCE_FILE, 'utf8');
}

describe('Bug #7 — PaketReturView load() must be wrapped in useCallback', () => {
  it('load function is defined with useCallback', () => {
    const source = readSource();

    // The load function must be wrapped in useCallback
    const useCallbackLoadPattern = /const\s+load\s*=\s*useCallback\s*\(/;
    expect(useCallbackLoadPattern.test(source)).toBe(true);

    // The OLD broken pattern (plain async function) should NOT exist
    const brokenPattern = /async function load\(/;
    expect(brokenPattern.test(source)).toBe(false);
  });

  it('load useCallback has correct dependency array', () => {
    const source = readSource();

    // The useCallback for load should include filter state dependencies
    // Match from "const load = useCallback(" to the closing ")"
    // The closing pattern is: "  }, [deps])"
    const useCallbackMatch = source.match(/const\s+load\s*=\s*useCallback\s*\([\s\S]*?\n\s{2,4}\},\s*\[[\s\S]*?\]\s*\)/);

    expect(useCallbackMatch).toBeTruthy();
    const useCallbackBlock = useCallbackMatch![0];

    // Should include search, status, brandId, platformId, ekspedisiId, dateFrom, dateTo, navigate
    expect(useCallbackBlock).toContain('search');
    expect(useCallbackBlock).toContain('status');
    expect(useCallbackBlock).toContain('brandId');
    expect(useCallbackBlock).toContain('platformId');
    expect(useCallbackBlock).toContain('ekspedisiId');
    expect(useCallbackBlock).toContain('dateFrom');
    expect(useCallbackBlock).toContain('dateTo');
    expect(useCallbackBlock).toContain('navigate');
  });

  it('useCallback is imported from react', () => {
    const source = readSource();

    // useCallback must be in the import from react
    const useCallbackImportPattern = /import\s*\{[^}]*useCallback[^}]*\}\s*from\s*['"]react['"]/;
    expect(useCallbackImportPattern.test(source)).toBe(true);
  });

  it('useEffect calls load() with [load] dependency (not [] mount-only)', () => {
    const source = readSource();

    // The useEffect that calls load() should have [load] in its deps
    const loadEffectPattern = /useEffect\(\(\)\s*=>\s*\{\s*load\(\)/;
    expect(loadEffectPattern.test(source)).toBe(true);

    // After fixing: useEffect([load]) — load in deps means it re-runs when filters change
    // The old pattern was useEffect(() => { load(); }, []) — missing load in deps
    const brokenPattern = /useEffect\(\(\)\s*=>\s*\{\s*load\(\)\s*\}\s*,\s*\[\s*\]\s*\)/;
    expect(brokenPattern.test(source)).toBe(false);
  });
});
