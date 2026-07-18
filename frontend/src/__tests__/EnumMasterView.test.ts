/**
 * Pure logic unit tests for EnumMasterView.tsx SimpleCRUDTable bug fix.
 * Tests the ACTUAL source code by verifying the fixed patterns.
 *
 * Note: SimpleCRUDTable was removed as unused code. These tests verify
 * that SimpleCRUDTable (and its fake pagination) no longer exists in the codebase.
 */

import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

const SOURCE_FILE = path.resolve(__dirname, '../components/dashboard/EnumMasterView.tsx');

function readSource(): string {
  return fs.readFileSync(SOURCE_FILE, 'utf8');
}

describe('Bug #4 — SimpleCRUDTable and fake pagination must NOT exist', () => {
  it('SimpleCRUDTable function no longer exists (removed as unused)', () => {
    const source = readSource();

    // SimpleCRUDTable should not be defined
    expect(source).not.toContain('function SimpleCRUDTable');
    expect(source).not.toContain('SimpleCRUDTable');
  });

  it('Props and SimpleRow interfaces no longer exist', () => {
    const source = readSource();

    // These interfaces were only used by SimpleCRUDTable
    expect(source).not.toContain('interface Props');
    expect(source).not.toContain('interface SimpleRow');
  });

  it('no fake pagination patterns exist in the codebase', () => {
    const source = readSource();

    // The fake pagination pattern that was in SimpleCRUDTable should not exist
    expect(source).not.toMatch(/current_page:\s*1/);
    expect(source).not.toMatch(/last_page:\s*1/);
  });

  it('no page state management exists from SimpleCRUDTable', () => {
    const source = readSource();

    // setPage and setLastPage were used in SimpleCRUDTable for fake pagination
    expect(source).not.toContain('setPage(');
    expect(source).not.toContain('setLastPage(');
  });
});
