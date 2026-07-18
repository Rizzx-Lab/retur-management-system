/**
 * Image Resize Utility
 *
 * Client-side image resize using HTML5 Canvas API.
 * Per context.md Section 7: max 1600px longest side, JPEG quality ~80-85%.
 *
 * This reduces token/bandwidth cost by 2-4x vs sending native 3060×4080px photos.
 */

export interface ResizeOptions {
  /** Maximum dimension (longest side) in pixels. Default: 1600 */
  maxDimension?: number;
  /** JPEG quality 0-100. Default: 82 */
  quality?: number;
  /** Output MIME type. Default: 'image/jpeg' */
  mimeType?: 'image/jpeg' | 'image/png' | 'image/webp';
}

export interface ResizeResult {
  /** Base64-encoded image data (data URI prefix included) */
  dataUrl: string;
  /** Width of resized image */
  width: number;
  /** Height of resized image */
  height: number;
  /** File size in bytes (approximate) */
  size: number;
  /** Original dimensions for reference */
  originalWidth: number;
  originalHeight: number;
  /** Whether the image was actually resized (false if already within limits) */
  wasResized: boolean;
}

/**
 * Resize an image file to max 1600px longest side, JPEG quality ~82%.
 *
 * @param file - The image File to resize
 * @param options - Resize options
 * @returns Promise<ResizeResult> with resized image data and metadata
 */
export async function resizeImage(
  file: File,
  options: ResizeOptions = {}
): Promise<ResizeResult> {
  const {
    maxDimension = 1600,
    quality = 82,
    mimeType = 'image/jpeg',
  } = options;

  // Load the image into an Image element
  const img = await loadImage(file);

  const originalWidth = img.width;
  const originalHeight = img.height;

  // Check if resize is needed
  const longestSide = Math.max(originalWidth, originalHeight);

  let targetWidth: number;
  let targetHeight: number;

  if (longestSide <= maxDimension) {
    // No resize needed - use original dimensions
    targetWidth = originalWidth;
    targetHeight = originalHeight;
  } else {
    // Calculate proportional dimensions
    const ratio = maxDimension / longestSide;
    targetWidth = Math.round(originalWidth * ratio);
    targetHeight = Math.round(originalHeight * ratio);
  }

  // Create canvas and draw resized image
  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to get 2D canvas context');
  }

  // Use high-quality scaling
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  // Convert to data URL
  const dataUrl = canvas.toDataURL(mimeType, quality / 100);

  // Calculate approximate file size from base64 length
  // base64 length ≈ 4 * (bytes / 3), with padding
  const base64Length = dataUrl.length - (dataUrl.indexOf(',') + 1);
  const size = Math.round((base64Length * 3) / 4);

  return {
    dataUrl,
    width: targetWidth,
    height: targetHeight,
    size,
    originalWidth,
    originalHeight,
    wasResized: longestSide > maxDimension,
  };
}

/**
 * Convert a data URL to a File object for upload.
 *
 * @param dataUrl - The data URL from resizeImage()
 * @param filename - Desired filename
 * @returns File object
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

/**
 * Load an image file into an HTMLImageElement.
 */
function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(img.src); // Fix 3: prevent memory leak from accumulated blob URLs
      resolve(img);
    };
    img.onerror = () => reject(new Error(`Failed to load image: ${file.name}`));
    img.src = URL.createObjectURL(file);
  });
}

/**
 * Check if a file is a supported image type.
 */
export function isSupportedImage(file: File): boolean {
  const supportedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
  return supportedTypes.includes(file.type);
}

/**
 * Get human-readable file size string.
 */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
