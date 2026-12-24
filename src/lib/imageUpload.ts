export const MAX_IMAGE_DATA_URL_LENGTH = 100000;
export const MAX_REMOTE_IMAGE_URL_LENGTH = 600;
const MAX_INPUT_FILE_BYTES = 25 * 1024 * 1024; // 25 MB

const ALLOWED_DATA_PREFIXES = [
  'data:image/jpeg;base64,',
  'data:image/webp;base64,',
  'data:image/png;base64,',
];

export function isDataImageUrl(value: string): boolean {
  const trimmed = value.trim();
  return ALLOWED_DATA_PREFIXES.some((prefix) => trimmed.startsWith(prefix));
}

export function sanitizeImageUrlForFirestore(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (isDataImageUrl(trimmed)) {
    if (trimmed.length > MAX_IMAGE_DATA_URL_LENGTH) {
      throw new Error('La imagen es demasiado grande. Prueba con otra foto.');
    }
    return trimmed;
  }
  return trimmed.slice(0, MAX_REMOTE_IMAGE_URL_LENGTH);
}

export function estimateDataUrlSizeKb(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return 0;
  const base64Length = dataUrl.length - commaIdx - 1;
  return Math.max(1, Math.round((base64Length * 0.75) / 1024));
}

async function loadImageSource(file: File): Promise<{
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        width: bitmap.width,
        height: bitmap.height,
        draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fallback to HTMLImageElement below (e.g. older mobile WebViews)
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('No se pudo leer la imagen seleccionada.'));
      el.src = objectUrl;
    });
    return {
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

export async function compressImageFileToDataUrl(file: File): Promise<string> {
  if (!file.type || !file.type.startsWith('image/')) {
    throw new Error('Selecciona un archivo de imagen válido (JPG, PNG o WebP).');
  }
  if (file.size > MAX_INPUT_FILE_BYTES) {
    throw new Error('El archivo supera los 25 MB. Elige una foto más ligera.');
  }

  const source = await loadImageSource(file);
  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('No se pudo procesar la imagen en este dispositivo.');
    }

    const attempts: Array<{ maxSide: number; quality: number }> = [
      { maxSide: 480, quality: 0.78 },
      { maxSide: 480, quality: 0.64 },
      { maxSide: 420, quality: 0.56 },
      { maxSide: 360, quality: 0.5 },
      { maxSide: 300, quality: 0.42 },
      { maxSide: 260, quality: 0.36 },
    ];

    for (const { maxSide, quality } of attempts) {
      const scale = Math.min(1, maxSide / Math.max(source.width || 1, source.height || 1));
      const targetW = Math.max(1, Math.round((source.width || maxSide) * scale));
      const targetH = Math.max(1, Math.round((source.height || maxSide) * scale));

      canvas.width = targetW;
      canvas.height = targetH;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, targetW, targetH);
      source.draw(ctx, targetW, targetH);

      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      if (dataUrl.length <= MAX_IMAGE_DATA_URL_LENGTH && isDataImageUrl(dataUrl)) {
        return dataUrl;
      }
    }

    throw new Error('No se pudo comprimir la foto lo suficiente. Prueba con otra imagen.');
  } finally {
    source.cleanup();
  }
}
