import { fitWithin } from './fit';

/** Downscale + re-encode a photo in the browser before upload (phone photos are often 4–8 MB). */
export async function compressImage(file: File, maxDim = 1600, quality = 0.8): Promise<Blob> {
  if (!file.type.startsWith('image/')) return file;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const { width, height } = fitWithin(bmp.width, bmp.height, maxDim);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.getContext('2d')!.drawImage(bmp, 0, 0, width, height);
    bmp.close?.();
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', quality));
    // Keep the original if compression somehow made it bigger and it was already small.
    return blob && (blob.size < file.size || file.size > 1_500_000) ? blob : file;
  } catch {
    return file; // e.g. HEIC the browser can't decode: server rejects clearly if unsupported
  }
}
