/**
 * imageProcessing.test.ts — Diagnostic for 422 "Foto resi diperlukan" bug
 *
 * Tests the ACTUAL production code path:
 *   - resizeImage: mocked via vi.mock (browser canvas unavailable in jsdom)
 *   - dataUrlToFile: REAL implementation from dataUrlToFileHelper.ts (never mocked)
 *
 * Key question: does the pipeline produce a valid File, or does it produce
 * something that serializes as {} in FormData (root cause of 422)?
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

// ── Load the real sample photo as a File object ────────────────────────────────
const SAMPLE_PNG_PATH = path.resolve(__dirname, 'fixtures/sample-resi.png');

function loadSamplePngAsFile(): File {
  const buffer = fs.readFileSync(SAMPLE_PNG_PATH);
  const blob = new Blob([buffer], { type: 'image/png' });
  return new File([blob], 'sample-resi.png', { type: 'image/png' });
}

// ── Valid JPEG data URL (base64 verified with Node.js atob — decodes cleanly) ──
const VALID_JPEG_DATAURL = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2Q==';

// ── vi.mock is hoisted BEFORE any imports — mock values must be defined here ───
const { mockOrigW, mockOrigH } = vi.hoisted(() => ({
  mockOrigW: 1200,
  mockOrigH: 900,
}));

// Use the SAME base64 that passes in Step 3 (jsdom-tested, jsdom-compatible):
// /9j/4AAQSkZJRgABAQAAAQABAAD/2Q== decodes to 28 bytes, FFD8FF (JPEG header)
// This base64 is already confirmed working with jsdom's atob() in Step 3.
const MOCK_JPEG_DATAURL =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2Q==';

// ── Mock imageResize.ts — resizeImage is mocked, dataUrlToFile is REAL ─────────
vi.mock('../services/imageResize', async (importOriginal) => {
  // importOriginal is the factory itself — call it to get the REAL module
  const realModule = await importOriginal() as typeof import('../services/imageResize');

  // Now we have both real exports AND can override resizeImage
  return {
    // Mocked: return predictable ResizeResult without needing browser canvas/image
    resizeImage: vi.fn(async (_file: File, options?: any) => {
      const longestSide = Math.max(mockOrigW, mockOrigH);
      const maxDim = options?.maxDimension ?? 1600;

      let width = mockOrigW, height = mockOrigH;
      if (longestSide > maxDim) {
        const ratio = maxDim / longestSide;
        width = Math.round(mockOrigW * ratio);
        height = Math.round(mockOrigH * ratio);
      }

      const base64Len = MOCK_JPEG_DATAURL.length - (MOCK_JPEG_DATAURL.indexOf(',') + 1);
      const size = Math.round((base64Len * 3) / 4);

      return {
        dataUrl: MOCK_JPEG_DATAURL,
        width,
        height,
        size,
        originalWidth: mockOrigW,
        originalHeight: mockOrigH,
        wasResized: longestSide > maxDim,
      };
    }),
    // REAL: re-export the actual dataUrlToFile from the real module
    dataUrlToFile: realModule.dataUrlToFile,
    formatFileSize: realModule.formatFileSize,
    isSupportedImage: realModule.isSupportedImage,
  };
});

// ── Imports after vi.mock ──────────────────────────────────────────────────────
// resizeImage is the mock; dataUrlToFile is the REAL implementation.
import { resizeImage, dataUrlToFile } from '../services/imageResize';

describe('Bug #422 "Foto resi diperlukan" — full pipeline diagnostic', () => {

  // ── Step 1: Verify sample file is valid ───────────────────────────────────────
  describe('Step 1 — sample-resi.png loads as a valid File', () => {
    it('sample-resi.png is ~1.5 MB non-empty File', () => {
      const file = loadSamplePngAsFile();
      expect(file).toBeInstanceOf(File);
      expect(file.size).toBeGreaterThan(1_000_000);
      expect(file.type).toBe('image/png');
    });
  });

  // ── Step 2: resizeImage return shape ─────────────────────────────────────────
  describe('Step 2 — resizeImage() returns correct ResizeResult shape', () => {
    it('returns ResizeResult with all properties ResiScan.tsx accesses (line 278)', async () => {
      const file = loadSamplePngAsFile();
      const result = await resizeImage(file, {
        maxDimension: 1600,
        quality: 82,
        mimeType: 'image/jpeg',
      });

      console.log('[Step 2] resizeImage() returned:');
      console.log('  result.keys =', Object.keys(result));
      console.log('  typeof result.dataUrl =', typeof result.dataUrl);
      console.log('  result.dataUrl (first 50) =', result.dataUrl?.slice(0, 50));
      console.log('  result.width =', result.width);
      console.log('  result.height =', result.height);
      console.log('  result.size =', result.size);

      // ResiScan.tsx line 278 accesses: size, width, height
      // ResiScan.tsx line 284 accesses: resized.dataUrl
      expect(result).toHaveProperty('dataUrl');
      expect(result).toHaveProperty('width');
      expect(result).toHaveProperty('height');
      expect(result).toHaveProperty('size');

      expect(typeof result.dataUrl).toBe('string');
      expect(result.dataUrl.length).toBeGreaterThan(10);
      expect(result.dataUrl.startsWith('data:')).toBe(true);
      expect(typeof result.width).toBe('number');
      expect(typeof result.height).toBe('number');
      expect(typeof result.size).toBe('number');
    });
  });

  // ── Step 3: dataUrlToFile — is it async? ────────────────────────────────────
  // Suspicion from task: dataUrlToFile() might be async but called WITHOUT await.
  // ResiScan.tsx line 284 (no await):
  //   const resizedFile = dataUrlToFile(resized.dataUrl, `resi_${Date.now()}.jpg`);
  describe('Step 3 — dataUrlToFile() called WITHOUT await (production pattern)', () => {
    beforeEach(() => { vi.clearAllMocks(); });

    it('dataUrlToFile() is SYNCHRONOUS — returns File immediately, NOT a Promise', () => {
      // Call WITHOUT await — EXACTLY as in production ResiScan.tsx line 284
      const result = dataUrlToFile(VALID_JPEG_DATAURL, 'resi_12345.jpg');

      console.log('[Step 3] dataUrlToFile() called WITHOUT await:');
      console.log('  typeof result =', typeof result);
      console.log('  result?.constructor?.name =', result?.constructor?.name);
      console.log('  result instanceof File =', result instanceof File);
      console.log('  result instanceof Promise =', result instanceof Promise);

      // If dataUrlToFile were async, `result` would be a Promise,
      // and that Promise passed to FormData.append serializes as {} → 422.
      expect(result).not.toBeInstanceOf(Promise);
      expect(result).toBeInstanceOf(File);
    });

    it('output File has correct name, MIME type, non-zero size', () => {
      const result = dataUrlToFile(VALID_JPEG_DATAURL, 'resi_test.jpg');
      expect(result.name).toBe('resi_test.jpg');
      expect(result.type).toBe('image/jpeg');
      expect(result.size).toBeGreaterThan(0);
    });
  });

  // ── Step 4: Full production pipeline ────────────────────────────────────────
  // EXACT code from ResiScan.tsx processFile():
  //   Line 277: const resized = await resizeImage(file, {...});  ← async, must await
  //   Line 284: const resizedFile = dataUrlToFile(resized.dataUrl, ...); ← sync, NO await
  describe('Step 4 — Full pipeline (async resizeImage → sync dataUrlToFile)', () => {
    it('pipeline produces a valid File for FormData.append — NOT {}', async () => {
      const file = loadSamplePngAsFile();

      // Line 277: await resizeImage (async — must be awaited)
      const resized = await resizeImage(file, {
        maxDimension: 1600,
        quality: 82,
        mimeType: 'image/jpeg',
      });

      // Line 284: NO await on dataUrlToFile (it's synchronous — no await needed)
      // ← This is the EXACT production code. We verify it produces a real File.
      const resizedFile = dataUrlToFile(resized.dataUrl, `resi_${Date.now()}.jpg`);

      // ── DIAGNOSTIC OUTPUT ─────────────────────────────────────────────
      console.log('[Step 4] Pipeline result:');
      console.log('  resizedFile =', resizedFile);
      console.log('  resizedFile instanceof File =', resizedFile instanceof File);
      console.log('  resizedFile instanceof Promise =', resizedFile instanceof Promise);
      console.log('  resizedFile.size =', resizedFile.size);
      console.log('  resizedFile.type =', resizedFile.type);
      console.log('  resizedFile.name =', resizedFile.name);

      // ── KEY ASSERTIONS ─────────────────────────────────────────────────
      // If these FAIL → dataUrlToFile returned something other than a File.
      // That would be the bug: {}/Promise/undefined → FormData shows {} → 422.
      expect(
        resizedFile instanceof File,
        `BUG: resizedFile is ${resizedFile?.constructor?.name ?? typeof resizedFile} — expected File`
      ).toBe(true);

      expect(resizedFile.size, 'BUG: File is empty (size=0)').toBeGreaterThan(0);

      // ── FormData.append verification (resiApi.ts line 74-75) ─────────────
      const fd = new FormData();
      fd.append('image', resizedFile);
      const appended = fd.get('image');

      console.log('[Step 4] FormData.get("image") =', appended);
      console.log('  appended instanceof File =', appended instanceof File);
      console.log('  Object.keys(appended) =', Object.keys(appended as any));

      expect(
        appended instanceof File,
        'BUG CONFIRMED: FormData silently replaced File with {} — this causes 422 on server'
      ).toBe(true);
    });
  });

  // ── Step 5: Real API call ───────────────────────────────────────────────────
  // Run with: TOKEN=your_bearer_token npm test -- imageProcessing.test.ts
  describe('Step 5 — Real API call (requires TOKEN env var)', () => {
    it('POST to api.retur.rizzx.my.id/api/resi/scan with a valid File', async () => {
      const token = process.env.TOKEN;
      if (!token) {
        console.log('[Step 5] SKIPPED: Set TOKEN=<bearer_token> env var to run.');
        console.log('  Example: TOKEN=eyJhbGci... npm test -- imageProcessing.test.ts');
        return;
      }

      const file = loadSamplePngAsFile();
      const resized = await resizeImage(file, {
        maxDimension: 1600,
        quality: 82,
        mimeType: 'image/jpeg',
      });
      const uploadFile = dataUrlToFile(resized.dataUrl, 'sample-resi.jpg');

      console.log('[Step 5] Upload: name=%s type=%s size=%d bytes',
        uploadFile.name, uploadFile.type, uploadFile.size);

      // Exactly what scanResi() does (resiApi.ts line 73-82)
      const formData = new FormData();
      formData.append('image', uploadFile);

      const response = await fetch('https://api.retur.rizzx.my.id/api/resi/scan', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Accept': 'application/json',
        },
        body: formData,
      });

      const status = response.status;
      let body: unknown;
      try {
        body = await response.json();
      } catch {
        body = await response.text();
      }

      console.log('[Step 5] API response: HTTP %d | %O', status, body);

      if (status === 200) {
        console.log('[Step 5] ✅ SUCCESS: Gemini OCR processed the image!');
      } else if (status === 422 && JSON.stringify(body).includes('Foto resi diperlukan')) {
        console.log('[Step 5] ❌ 422 "Foto resi diperlukan": File still rejected');
      } else if (status === 401) {
        console.log('[Step 5] ❌ 401: token invalid or expired');
      } else {
        console.log('[Step 5] ⚠ Unexpected: HTTP %d | %O', status, body);
      }

      expect(status, `Expected 200, got ${status}: ${JSON.stringify(body)}`).toBe(200);
    });
  });

  // ── BUG SIGNATURE — proves how non-File values serialize in FormData ─────────
  describe('BUG SIGNATURE — Non-File values in FormData', () => {
    it('empty object {} → appended to FormData (not a real File)', () => {
      const fd = new FormData();
      fd.append('image', {} as File);
      const retrieved = fd.get('image');
      console.log('[BugSig] {} → get() =', retrieved);
      expect(retrieved).not.toBeInstanceOf(File);
    });

    it('unresolved Promise → get() returns [object Promise] (async bug symptom)', () => {
      const pending = new Promise<File>(() => {});
      const fd = new FormData();
      fd.append('image', pending as unknown as File);
      const retrieved = fd.get('image');
      console.log('[BugSig] Promise → get() =', retrieved);
      expect(String(retrieved)).toContain('Promise');
    });

    it('null/undefined → appended value is NOT a File (jsdom converts to string "null")', () => {
      const fd = new FormData();
      fd.append('image', null as unknown as File);
      const retrieved = fd.get('image');
      console.log('[BugSig] null → get() =', retrieved, '| is null?', retrieved === null);
      // In jsdom FormData, null → string "null", not a File
      expect(retrieved).not.toBeInstanceOf(File);
    });
  });
});
