// Client-side image normalisation: any format the browser can decode (WebP, AVIF, GIF, BMP, TIFF in Safari...)
// is converted to JPEG before upload, and very large photos are downscaled to stay under the server limit.

const MAX_DIMENSION = 1600;
const MAX_BYTES = 4 * 1024 * 1024; // server limit is 5 MB
export const UNSUPPORTED_IMAGE_MESSAGE =
  'This image format could not be read. Please use a JPG, PNG or WebP photo.';

const decode = async (file: File): Promise<{ source: CanvasImageSource; width: number; height: number; close?: () => void }> => {
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(file);
      return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
    } catch {
      // fall through to <img> decoding
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(UNSUPPORTED_IMAGE_MESSAGE));
      el.src = url;
    });
    return { source: img, width: img.naturalWidth, height: img.naturalHeight };
  } finally {
    URL.revokeObjectURL(url);
  }
};

/** Returns a JPEG/PNG File safe to upload. JPEG/PNG under the size limit pass through unchanged. */
export const normalizeImageFile = async (file: File): Promise<File> => {
  const isPassThrough = (file.type === 'image/jpeg' || file.type === 'image/png') && file.size <= MAX_BYTES;
  if (isPassThrough) return file;

  const { source, width, height, close } = await decode(file);
  try {
    const scale = Math.min(1, MAX_DIMENSION / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error(UNSUPPORTED_IMAGE_MESSAGE);
    ctx.fillStyle = '#fff'; // flatten transparency (PNG/WebP/GIF) onto white
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88));
    if (!blob) throw new Error(UNSUPPORTED_IMAGE_MESSAGE);
    const name = file.name.replace(/\.[^.]+$/, '') + '.jpg';
    return new File([blob], name, { type: 'image/jpeg' });
  } finally {
    close?.();
  }
};
