const MAX_IMAGE_BYTES = 1024 * 1024; // 1 MB

export function formatFileSize(bytes) {
  if (typeof bytes !== 'number' || Number.isNaN(bytes) || bytes <= 0) {
    return '0 B';
  }
  if (bytes < 1024) {
    return `${Math.round(bytes)} B`;
  }
  if (bytes < 1024 * 1024) {
    const kb = bytes / 1024;
    return `${kb >= 100 ? Math.round(kb) : kb.toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function loadImageElement(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not decode the selected image file.'));
    };
    img.src = objectUrl;
  });
}

async function decodeImage(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close?.(),
      };
    } catch {
      // Fallback to HTMLImageElement for formats createImageBitmap may not handle
    }
  }
  return loadImageElement(file);
}

function canvasToBlob(canvas, mimeType, quality) {
  return new Promise((resolve) => {
    if (typeof canvas.toBlob !== 'function') {
      resolve(null);
      return;
    }
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

function renderToCanvas(source, width, height, fillBackground = null) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable in this browser.');
  }
  if (fillBackground) {
    ctx.fillStyle = fillBackground;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, width, height);
  return canvas;
}

export async function optimizeTaskImage(file, { maxDim = 1280, quality = 0.8 } = {}) {
  if (!file || typeof file !== 'object') {
    throw new Error('No image file provided.');
  }

  if (!file.type || !file.type.startsWith('image/')) {
    throw new Error('Only image files are supported.');
  }

  const decoded = await decodeImage(file);
  try {
    const { source, width: origW, height: origH } = decoded;
    if (!origW || !origH) {
      throw new Error('Image has invalid dimensions.');
    }

    const scale = Math.min(1, maxDim / Math.max(origW, origH));
    const targetW = Math.max(1, Math.round(origW * scale));
    const targetH = Math.max(1, Math.round(origH * scale));

    const webpCanvas = renderToCanvas(source, targetW, targetH);
    let blob = await canvasToBlob(webpCanvas, 'image/webp', quality);
    let mimeType = 'image/webp';
    let ext = 'webp';

    // Fallback to JPEG if browser cannot encode WebP
    if (!blob || blob.type !== 'image/webp') {
      const jpegCanvas = renderToCanvas(source, targetW, targetH, '#ffffff');
      blob = await canvasToBlob(jpegCanvas, 'image/jpeg', quality);
      mimeType = 'image/jpeg';
      ext = 'jpg';

      // One extra compression pass if slightly over 1 MB
      if (blob && blob.size > MAX_IMAGE_BYTES) {
        const lowerQuality = Math.max(0.5, quality - 0.2);
        const retryBlob = await canvasToBlob(jpegCanvas, 'image/jpeg', lowerQuality);
        if (retryBlob && retryBlob.size < blob.size) {
          blob = retryBlob;
        }
      }
    } else if (blob.size > MAX_IMAGE_BYTES) {
      // One extra WebP compression pass if slightly over 1 MB
      const lowerQuality = Math.max(0.5, quality - 0.2);
      const retryBlob = await canvasToBlob(webpCanvas, 'image/webp', lowerQuality);
      if (retryBlob && retryBlob.type === 'image/webp' && retryBlob.size < blob.size) {
        blob = retryBlob;
      }
    }

    if (!blob) {
      throw new Error('Failed to encode optimized image.');
    }

    if (blob.size > MAX_IMAGE_BYTES) {
      throw new Error(
        `Image is too large after optimization (${formatFileSize(blob.size)}). Maximum allowed size is 1 MB.`
      );
    }

    const baseName = (file.name || 'image')
      .replace(/\.[^/.]+$/, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'image';

    return new File([blob], `${baseName}.${ext}`, {
      type: mimeType,
      lastModified: Date.now(),
    });
  } finally {
    decoded.cleanup?.();
  }
}
