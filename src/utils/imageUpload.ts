/**
 * Client-side local image optimization for AROMI DI LUSSO product catalog.
 * Compresses local images from the administrator's device into lightweight
 * WebP/JPEG data URLs guaranteed to stay well within Firestore document limits.
 */

export const MAX_PRODUCT_IMAGE_CHARS = 180_000;
const MAX_SOURCE_FILE_BYTES = 12 * 1024 * 1024; // 12 MB raw limit

export function isAllowedProductImageSrc(src: string): boolean {
  const trimmed = src.trim();
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('data:image/')
  );
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('No se pudo leer la imagen seleccionada.'));
    };
    img.src = objectUrl;
  });
}

function renderResizedDataUrl(
  img: HTMLImageElement,
  maxDimension: number,
  mimeType: 'image/webp' | 'image/jpeg',
  quality: number
): string {
  const scale = Math.min(1, maxDimension / Math.max(img.width || 1, img.height || 1));
  const width = Math.max(1, Math.round((img.width || 1) * scale));
  const height = Math.max(1, Math.round((img.height || 1) * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Tu navegador no permite procesar imágenes en canvas.');
  }

  if (mimeType === 'image/jpeg') {
    ctx.fillStyle = '#FAF8F5';
    ctx.fillRect(0, 0, width, height);
  }
  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL(mimeType, quality);
}

export async function compressLocalImageFile(file: File): Promise<string> {
  if (!file.type || !file.type.startsWith('image/')) {
    throw new Error(`"${file.name}" no es una imagen válida (JPG, PNG o WebP).`);
  }
  if (file.size > MAX_SOURCE_FILE_BYTES) {
    throw new Error(`"${file.name}" supera el límite de 12 MB.`);
  }

  const img = await loadImageFromFile(file);

  const attempts: Array<{ maxDim: number; mime: 'image/webp' | 'image/jpeg'; quality: number }> = [
    { maxDim: 760, mime: 'image/webp', quality: 0.8 },
    { maxDim: 680, mime: 'image/jpeg', quality: 0.78 },
    { maxDim: 600, mime: 'image/jpeg', quality: 0.65 },
    { maxDim: 480, mime: 'image/jpeg', quality: 0.55 },
  ];

  for (const attempt of attempts) {
    const dataUrl = renderResizedDataUrl(img, attempt.maxDim, attempt.mime, attempt.quality);
    if (dataUrl.startsWith('data:image/') && dataUrl.length <= MAX_PRODUCT_IMAGE_CHARS) {
      return dataUrl;
    }
  }

  throw new Error(
    `No se pudo optimizar "${file.name}" por debajo del límite permitido. Intenta con una foto más liviana.`
  );
}
