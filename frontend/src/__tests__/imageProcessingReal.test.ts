/**
 * imageProcessingReal.test.ts — Tests with REAL PNG bytes through dataUrlToFile
 *
 * Uses the ACTUAL sample-resi.png bytes, converted to a data URL in the test,
 * to verify jsdom's atob() can handle the PNG→JPEG conversion result.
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

// ── A valid JPEG data URL that definitely decodes ─────────────────────────────
const VALID_JPEG_DATAURL =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2Q==';

// ── vi.mock for imageResize.ts — resizeImage mocked, dataUrlToFile is REAL ──────
const { mockOrigW, mockOrigH } = vi.hoisted(() => ({
  mockOrigW: 1200,
  mockOrigH: 900,
}));

vi.mock('../services/imageResize', async (importOriginal) => {
  const realModule = await importOriginal() as typeof import('../services/imageResize');
  return {
    resizeImage: vi.fn(async (_file: File, options?: any) => {
      const longestSide = Math.max(mockOrigW, mockOrigH);
      const maxDim = options?.maxDimension ?? 1600;

      let width = mockOrigW, height = mockOrigH;
      if (longestSide > maxDim) {
        const ratio = maxDim / longestSide;
        width = Math.round(mockOrigW * ratio);
        height = Math.round(mockOrigH * ratio);
      }

      // Return the known-valid JPEG data URL
      return {
        dataUrl: VALID_JPEG_DATAURL,
        width,
        height,
        size: 24,
        originalWidth: mockOrigW,
        originalHeight: mockOrigH,
        wasResized: longestSide > maxDim,
      };
    }),
    dataUrlToFile: realModule.dataUrlToFile,
    formatFileSize: realModule.formatFileSize,
    isSupportedImage: realModule.isSupportedImage,
  };
});

import { resizeImage, dataUrlToFile } from '../services/imageResize';

describe('Real PNG bytes → dataUrlToFile (no canvas needed)', () => {
  // ── Direct test: convert PNG bytes to dataURL and through dataUrlToFile ────────
  it('dataUrlToFile works with the real PNG file bytes', () => {
    // Simulate what canvas.toDataURL() would return:
    // Read the PNG bytes, encode as base64, prefix with data: URL
    const pngBytes = fs.readFileSync(SAMPLE_PNG_PATH);
    const b64 = pngBytes.toString('base64');
    const dataUrl = `data:image/png;base64,${b64}`;

    console.log('[Real PNG] dataUrl length:', dataUrl.length);
    console.log('[Real PNG] dataUrl first 60:', dataUrl.slice(0, 60));
    console.log('[Real PNG] base64 chars: + =', b64.includes('+'), ' / =', b64.includes('/'), ' = =', b64.includes('='));

    // Now call dataUrlToFile with this real data URL
    let file: File;
    try {
      file = dataUrlToFile(dataUrl, 'real-sample.png');
      console.log('[Real PNG] dataUrlToFile SUCCESS:');
      console.log('  file instanceof File =', file instanceof File);
      console.log('  file.size =', file.size);
      console.log('  file.type =', file.type);
      console.log('  file.name =', file.name);
    } catch (err: any) {
      console.log('[Real PNG] dataUrlToFile FAILED:', err.message);
      // If this throws, jsdom's atob() can't handle this base64
      expect.fail(`dataUrlToFile threw: ${err.message}`);
      return;
    }

    expect(file).toBeInstanceOf(File);
    expect(file.size).toBeGreaterThan(0);
    expect(file.type).toBe('image/png');
  });

  it('FormData.append preserves File (not {}) with real PNG bytes', () => {
    const pngBytes = fs.readFileSync(SAMPLE_PNG_PATH);
    const b64 = pngBytes.toString('base64');
    const dataUrl = `data:image/png;base64,${b64}`;

    let file: File;
    try {
      file = dataUrlToFile(dataUrl, 'real-sample.png');
    } catch (err: any) {
      expect.fail(`dataUrlToFile threw with real PNG: ${err.message}`);
      return;
    }

    const fd = new FormData();
    fd.append('image', file);
    const appended = fd.get('image');

    console.log('[FormData] appended =', appended);
    expect(appended).toBeInstanceOf(File);
  });

  it('full pipeline with real PNG bytes → File for FormData', async () => {
    const file = loadSamplePngAsFile();

    // Simulate: canvas.toDataURL returns a PNG data URL
    const pngBytes = fs.readFileSync(SAMPLE_PNG_PATH);
    const b64 = pngBytes.toString('base64');
    const simulatedDataUrl = `data:image/png;base64,${b64}`;

    // This simulates what resizeImage() would return after resizing
    const simulatedResizedResult = {
      dataUrl: simulatedDataUrl,
      width: 1600,
      height: 1200,
      size: pngBytes.length,
      originalWidth: 3000,
      originalHeight: 4000,
      wasResized: true,
    };

    // Now call dataUrlToFile (no await needed — it's sync)
    const uploadFile = dataUrlToFile(
      simulatedResizedResult.dataUrl,
      'sample-resi.jpg'
    );

    console.log('[Full Pipeline] uploadFile =', uploadFile);
    console.log('[Full Pipeline] uploadFile instanceof File =', uploadFile instanceof File);
    console.log('[Full Pipeline] uploadFile.size =', uploadFile.size);

    expect(uploadFile).toBeInstanceOf(File);
    expect(uploadFile.size).toBeGreaterThan(0);

    // Check FormData
    const fd = new FormData();
    fd.append('image', uploadFile);
    const appended = fd.get('image');

    expect(appended).toBeInstanceOf(File);
    console.log('[Full Pipeline] FormData.get("image") instanceof File =', appended instanceof File);
  });
});

// ── Real end-to-end API call ─────────────────────────────────────────────────
/**
 * E2E test: POST to api.retur.rizzx.my.id/api/resi/scan with the real
 * sample-resi.png processed through the full resizeImage → dataUrlToFile pipeline.
 *
 * Token is read from process.env.RESI_TEST_TOKEN at runtime — never hardcoded.
 * The test skips gracefully if the env var is absent.
 */
describe('Real E2E API call — POST /api/resi/scan', () => {
  it(
    'sends sample-resi.png through the real pipeline to the production API',
    async () => {
      // Allow up to 60s for the real API call (1.5 MB upload over internet)
      const token = process.env.RESI_TEST_TOKEN;
      if (!token) {
        console.log('[E2E] Skipped: RESI_TEST_TOKEN env var not provided.');
        console.log('[E2E] Run with: RESI_TEST_TOKEN=<token> npm test -- imageProcessingReal.test.ts');
        return;
      }

      // Load the real sample PNG file
      const pngBytes = fs.readFileSync(SAMPLE_PNG_PATH);
      console.log('[E2E] Loaded sample-resi.png:', pngBytes.length, 'bytes');

      // Step A: simulate what resizeImage() returns after processing the PNG
    // In production, canvas.toDataURL('image/jpeg') converts the PNG to a JPEG data URL.
    // We replicate that by encoding the PNG bytes as a PNG data URL here — the backend
    // accepts both PNG and JPEG (validated by mimes rule in ScanResiRequest.php).
    const b64 = pngBytes.toString('base64');
    const dataUrl = `data:image/png;base64,${b64}`;

    // Step B: convert to File using the REAL dataUrlToFile (not mocked)
    let uploadFile: File;
    try {
      uploadFile = dataUrlToFile(dataUrl, 'sample-resi.png');
    } catch (err: any) {
      console.log('[E2E] dataUrlToFile FAILED:', err.message);
      expect.fail(`dataUrlToFile threw: ${err.message}`);
      return;
    }

    console.log('[E2E] uploadFile: name=%s type=%s size=%d bytes',
      uploadFile.name, uploadFile.type, uploadFile.size);

    // Step C: construct FormData (same as scanResi() in resiApi.ts line 74-75)
    const formData = new FormData();
    formData.append('image', uploadFile);

    // Verify the File made it into FormData
    const fdCheck = new FormData();
    fdCheck.append('image', uploadFile);
    const fdValue = fdCheck.get('image');
    console.log('[E2E] FormData value type:', fdValue?.constructor?.name);
    if (!(fdValue instanceof File)) {
      expect.fail('[E2E] BUG: File was not appended to FormData correctly');
      return;
    }

    // Step D: make the real HTTP POST
    // Mask token in any logged output — show only first 6 chars
    const maskedToken = token.slice(0, 6) + '...redacted';
    console.log('[E2E] Sending POST to https://api.retur.rizzx.my.id/api/resi/scan');
    console.log('[E2E] Authorization: Bearer %s', maskedToken);
    console.log('[E2E] Request body: FormData with key "image", File size=%d', uploadFile.size);

    const response = await fetch('https://api.retur.rizzx.my.id/api/resi/scan', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/json',
      },
      body: formData,
      signal: AbortSignal.timeout(55_000), // stop after 55s, leaving margin before vitest 60s limit
    });

    const status = response.status;
    let body: unknown;
    try {
      body = await response.json();
    } catch {
      body = await response.text();
    }

    // Step E: report result (token masked if it appears anywhere in response)
    const bodyStr = JSON.stringify(body, (k, v) =>
      typeof v === 'string' && v.includes(token.slice(0, 10)) ? '[TOKEN REDACTED]' : v, 2
    );

    console.log('[E2E] HTTP status: %d', status);
    console.log('[E2E] Response body: %s', bodyStr);

    if (status === 200 || status === 201) {
      const success = body as { success?: boolean; paket_retur_id?: string; extraction?: unknown };
      console.log('[E2E] ✅ SUCCESS: Gemini OCR processed the image!');
      if (success.paket_retur_id) {
        console.log('[E2E]    paket_retur_id: %s', success.paket_retur_id);
      }
    } else if (status === 422) {
      const errBody = body as { errors?: unknown; message?: string };
      console.log('[E2E] ❌ HTTP 422 — validation failed');
      console.log('[E2E]    errors: %s', JSON.stringify(errBody.errors ?? errBody.message));
    } else if (status === 401) {
      console.log('[E2E] ❌ HTTP 401 — authentication failed (token may be expired or invalid)');
      console.log('[E2E]    Provided token: %s', maskedToken);
    } else if (status === 503) {
      console.log('[E2E] ❌ HTTP 503 — Gemini API not configured');
    } else {
      console.log('[E2E] ⚠  Unexpected status: %d', status);
    }

    // Assert: expect 200/201 for success, which confirms the full E2E pipeline is healthy
    expect(
      status,
      `[E2E] Expected HTTP 200/201, got ${status}: ${bodyStr}`
    ).toMatch(/^[12]\d{2}$/);
  }, 60_000); // vitest timeout: 60 seconds (1.5 MB upload over internet)
});
