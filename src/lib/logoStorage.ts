const LOGO_STORAGE_PREFIX = 'draftmark_brand_logo_v1_';
const MAX_DIMENSION_WIDTH = 360;
const MAX_DIMENSION_HEIGHT = 120;

function getStorageKey(uid?: string | null): string {
  return `${LOGO_STORAGE_PREFIX}${uid || 'local'}`;
}

export function loadBrandLogo(uid?: string | null): string | null {
  try {
    const val = localStorage.getItem(getStorageKey(uid));
    if (val && val.startsWith('data:image/')) return val;
    if (uid) {
      const fallback = localStorage.getItem(getStorageKey('local'));
      if (fallback && fallback.startsWith('data:image/')) return fallback;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function saveBrandLogo(dataUrl: string | null, uid?: string | null): void {
  try {
    const key = getStorageKey(uid);
    if (!dataUrl) {
      localStorage.removeItem(key);
      if (uid) localStorage.removeItem(getStorageKey('local'));
    } else {
      localStorage.setItem(key, dataUrl);
    }
  } catch {
    // ignore quota errors
  }
}

/**
 * Resizes and rasterizes any uploaded image (PNG, JPG, WebP, SVG) to a compact PNG data URL
 * so both live preview and jsPDF export render reliably without storing blobs in Firestore.
 */
export async function processLogoFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please select an image file (PNG, JPG, WebP, or SVG).');
  }
  if (file.size > 4 * 1024 * 1024) {
    throw new Error('Logo file must be under 4 MB.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Could not decode image file.'));
    image.src = rawDataUrl;
  });

  const scale = Math.min(
    1,
    MAX_DIMENSION_WIDTH / (img.naturalWidth || 1),
    MAX_DIMENSION_HEIGHT / (img.naturalHeight || 1)
  );
  const width = Math.max(1, Math.round((img.naturalWidth || 120) * scale));
  const height = Math.max(1, Math.round((img.naturalHeight || 60) * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas image processing is unavailable in this browser.');
  }

  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  return canvas.toDataURL('image/png');
}
