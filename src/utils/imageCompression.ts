import { CompressedImage } from '../types/vessel';

const MAX_DIMENSION = 1200;

/**
 * Compresses an image file client-side via canvas to ~1200px max dimension
 * using WebP (with JPEG fallback) and reports before/after KB sizes.
 */
export async function compressImageFile(file: File): Promise<CompressedImage> {
  const originalKB = Math.max(1, Math.round(file.size / 1024));

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error('Failed to decode image'));
    element.src = dataUrl;
  });

  let { width, height } = img;
  if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
    if (width >= height) {
      height = Math.round((height * MAX_DIMENSION) / width);
      width = MAX_DIMENSION;
    } else {
      width = Math.round((width * MAX_DIMENSION) / height);
      height = MAX_DIMENSION;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      dataUrl,
      originalKB,
      compressedKB: originalKB,
    };
  }

  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  // Try WebP first, fall back to JPEG if unsupported
  let compressedDataUrl = canvas.toDataURL('image/webp', 0.78);
  if (!compressedDataUrl.startsWith('data:image/webp')) {
    compressedDataUrl = canvas.toDataURL('image/jpeg', 0.78);
  }

  const base64Body = compressedDataUrl.split(',')[1] || '';
  const estimatedBytes = Math.ceil((base64Body.length * 3) / 4);
  const compressedKB = Math.max(1, Math.round(estimatedBytes / 1024));

  return {
    dataUrl: compressedDataUrl,
    originalKB,
    compressedKB,
  };
}
