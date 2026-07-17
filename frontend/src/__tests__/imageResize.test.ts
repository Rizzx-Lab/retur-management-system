/**
 * Tests for imageResize service:
 * - Bug #3 companion: validates dataUrlToFile works correctly as replacement for the discarded resizeImage result
 */

import { describe, it, expect } from 'vitest';
import { dataUrlToFile } from '../services/imageResize';

describe('Bug #3 companion — dataUrlToFile converts resizeImage result for upload', () => {
  it('converts a data URL (from resizeImage) into a File object', () => {
    const dataUrl = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';

    const file = dataUrlToFile(dataUrl, 'resi-123.jpg');

    expect(file).toBeInstanceOf(File);
    expect(file.name).toBe('resi-123.jpg');
    expect(file.type).toBe('image/jpeg');
    expect(file.size).toBeGreaterThan(0);
  });

  it('extracts MIME type from data URL prefix', () => {
    const pngDataUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAE=';

    const file = dataUrlToFile(pngDataUrl, 'logo.png');

    expect(file.type).toBe('image/png');
    expect(file.name).toBe('logo.png');
  });

  it('uses image/jpeg as fallback MIME type when none specified', () => {
    const dataUrlNoMime = 'data:;base64,/9j/4AAQSkZJRg==';

    const file = dataUrlToFile(dataUrlNoMime, 'unknown.bin');

    expect(file.type).toBe('image/jpeg'); // fallback
  });

  it('produces a File object that can be used in FormData for upload', () => {
    const dataUrl = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
    const file = dataUrlToFile(dataUrl, 'test.jpg');

    const formData = new FormData();
    formData.append('foto_resi', file);

    expect(formData.has('foto_resi')).toBe(true);
    expect(formData.get('foto_resi')).toBe(file);
  });
});
