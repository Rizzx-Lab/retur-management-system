/**
 * dataUrlToFileHelper.ts
 *
 * Standalone export of the real dataUrlToFile() implementation.
 * This file is NOT affected by vi.mock() in imageProcessing.test.ts,
 * so its exports are always the REAL implementations (not mocked).
 */
export function dataUrlToFile(dataUrl: string, filename: string): File {
  const mimeType = dataUrl.match(/^data:([^;]+);/)?.[1] ?? 'image/jpeg';
  const base64 = dataUrl.split(',')[1];
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new File([bytes], filename, { type: mimeType });
}
