/**
 * Pure logic unit tests for EnumMasterView.tsx SimpleCRUDTable bug fix.
 * Tests the ACTUAL source code by verifying the fixed patterns.
 *
 * Bug #4: Fake pagination (prev/next with hardcoded last_page=1) must be removed.
 * The backend has no pagination — SimpleCRUDTable must not fake it.
 */

import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

const SOURCE_FILE = path.resolve(__dirname, '../components/dashboard/EnumMasterView.tsx');

function readSource(): string {
  return fs.readFileSync(SOURCE_FILE, 'utf8');
}

describe('Bug #4 — SimpleCRUDTable must NOT render fake pagination controls', () => {
  it('Props interface no longer requires current_page/last_page in loadFn return type', () => {
    const source = readSource();

    // The Props interface should NOT have current_page and last_page in the loadFn return
    const propsMatch = source.match(/interface Props \{[\s\S]*?\n\}/);
    expect(propsMatch).toBeTruthy();
    const propsBody = propsMatch![0];

    // The return type of loadFn should only have { data, total } (no pagination)
    expect(propsBody).toContain('data: SimpleRow[]');
    // After fix: no current_page or last_page
    expect(propsBody).not.toContain('current_page');
    expect(propsBody).not.toContain('last_page');
  });

  it('load function no longer accepts page parameter (backend has no pagination)', () => {
    const source = readSource();

    // The load function should have a simple signature (q = search)
    // NOT async function load(p = 1, q = search) with page parameter
    const loadFnSignature = source.match(/async function load\([^)]*\)/);
    expect(loadFnSignature).toBeTruthy();

    // After fix: load() should take only optional search params
    // The fix removes page/pagination from load()
    const loadSig = loadFnSignature![0];
    // Should NOT have page parameter
    expect(loadSig).not.toMatch(/\bpage\b/);
  });

  it('loadFn returns do NOT include current_page: 1, last_page: 1 (fake pagination removed)', () => {
    const source = readSource();

    // The 3 loadFn return statements should NOT return fake pagination
    const fakePaginationPattern = /current_page:\s*1,\s*last_page:\s*1/;
    expect(fakePaginationPattern.test(source)).toBe(false);

    // Each loadFn should return { data: ..., total: ... } only
    const loadFnReturns = source.match(/return\s*\{\s*data:\s*res\.data[\s\S]*?total:/g);
    expect(loadFnReturns).toBeTruthy();
    expect(loadFnReturns!.length).toBeGreaterThanOrEqual(3);
  });

  it('BrandView loadFn returns data + total only (no fake pagination)', () => {
    const source = readSource();

    // Find BrandView's loadFn return
    const brandLoadFnMatch = source.match(/BrandView[\s\S]{0,3000}loadFn=\{async[\s\S]{0,500}/);
    expect(brandLoadFnMatch).toBeTruthy();
    const brandSection = brandLoadFnMatch![0];

    // Must NOT have fake pagination
    expect(brandSection).not.toContain('current_page: 1');
    expect(brandSection).not.toContain('last_page: 1');
  });

  it('EkspedisiView loadFn returns data + total only (no fake pagination)', () => {
    const source = readSource();

    const ekspedisiSection = source.match(/EkspedisiView[\s\S]{0,3000}loadFn=\{async[\s\S]{0,500}/)?.[0] || '';
    expect(ekspedisiSection).not.toContain('current_page: 1');
    expect(ekspedisiSection).not.toContain('last_page: 1');
  });

  it('JenisShippingView loadFn returns data + total only (no fake pagination)', () => {
    const source = readSource();

    const jenisSection = source.match(/JenisShippingView[\s\S]{0,3000}loadFn=\{async[\s\S]{0,500}/)?.[0] || '';
    expect(jenisSection).not.toContain('current_page: 1');
    expect(jenisSection).not.toContain('last_page: 1');
  });

  it('table footer shows "Menampilkan N data" info (not pagination controls)', () => {
    const source = readSource();

    // The pagination section with prev/next buttons should be REMOVED
    // After fix: a simple info line showing total count
    expect(source).toContain('Menampilkan');

    // The fake pagination buttons (← →) should NOT be in the render
    expect(source).not.toContain('page - 1');
    expect(source).not.toContain('page + 1');
    expect(source).not.toContain('page >= lastPage');
    expect(source).not.toContain('page <= 1');
  });

  it('no page state variables remain (page, lastPage removed)', () => {
    const source = readSource();

    // After removing pagination, these state vars should be gone from SimpleCRUDTable
    const setPageMatches = source.match(/setPage\(/g) || [];
    const setLastPageMatches = source.match(/setLastPage\(/g) || [];

    // These should NOT be called since pagination was removed
    expect(setPageMatches.length).toBe(0);
    expect(setLastPageMatches.length).toBe(0);
  });
});
