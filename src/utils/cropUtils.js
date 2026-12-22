/**
 * Pure crop geometry, aspect-ratio clamping, rotation, and pixel-export helpers.
 * Zero JSX, zero DOM globals required, zero import.meta.env.
 */

export const MIN_CROP_SIZE = 24;

export const ASPECT_PRESETS = [
  { id: 'free', label: 'Free', ratio: null },
  { id: '1:1', label: '1:1', ratio: 1 },
  { id: '4:3', label: '4:3', ratio: 4 / 3 },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
];

export function clamp(value, min, max) {
  if (max < min) return min;
  return Math.min(max, Math.max(min, value));
}

export function normalizeRotation(deg) {
  const n = ((Number(deg) || 0) % 360 + 360) % 360;
  if (n === 90 || n === 180 || n === 270) return n;
  return 0;
}

export function getRotatedDimensions(width, height, rotationDeg = 0) {
  const w = Math.max(1, Number(width) || 1);
  const h = Math.max(1, Number(height) || 1);
  const rot = normalizeRotation(rotationDeg);
  if (rot === 90 || rot === 270) {
    return { width: h, height: w };
  }
  return { width: w, height: h };
}

export function getFittedDisplaySize(naturalWidth, naturalHeight, maxStageWidth = 440, maxStageHeight = 310) {
  const w = Math.max(1, Number(naturalWidth) || 1);
  const h = Math.max(1, Number(naturalHeight) || 1);
  const scale = Math.min(maxStageWidth / w, maxStageHeight / h, 1);
  // If small image, scale up slightly so stage stays usable while never exceeding max bounds
  const fitScale = w < 180 && h < 180 ? Math.min(maxStageWidth / w, maxStageHeight / h, 2) : scale;
  return {
    width: Math.max(MIN_CROP_SIZE, Math.round(w * fitScale)),
    height: Math.max(MIN_CROP_SIZE, Math.round(h * fitScale)),
  };
}

export function clampCropRect(rect, boundsWidth, boundsHeight, minSize = MIN_CROP_SIZE) {
  const bw = Math.max(1, Number(boundsWidth) || 1);
  const bh = Math.max(1, Number(boundsHeight) || 1);
  const minW = Math.min(minSize, bw);
  const minH = Math.min(minSize, bh);

  const width = clamp(Number(rect?.width) || minW, minW, bw);
  const height = clamp(Number(rect?.height) || minH, minH, bh);
  const x = clamp(Number(rect?.x) || 0, 0, bw - width);
  const y = clamp(Number(rect?.y) || 0, 0, bh - height);

  return { x, y, width, height };
}

export function getInitialCropRect(boundsWidth, boundsHeight, aspectRatio = null) {
  const bw = Math.max(1, Number(boundsWidth) || 1);
  const bh = Math.max(1, Number(boundsHeight) || 1);
  const fill = 0.84;

  let width = bw * fill;
  let height = bh * fill;

  if (typeof aspectRatio === 'number' && aspectRatio > 0) {
    if (width / height > aspectRatio) {
      width = height * aspectRatio;
    } else {
      height = width / aspectRatio;
    }
    if (width > bw) {
      width = bw;
      height = width / aspectRatio;
    }
    if (height > bh) {
      height = bh;
      width = height * aspectRatio;
    }
  }

  width = Math.max(Math.min(MIN_CROP_SIZE, bw), Math.round(width));
  height = Math.max(Math.min(MIN_CROP_SIZE, bh), Math.round(height));

  const x = Math.round((bw - width) / 2);
  const y = Math.round((bh - height) / 2);
  return clampCropRect({ x, y, width, height }, bw, bh);
}

export function applyAspectRatioToCropRect(rect, boundsWidth, boundsHeight, aspectRatio, minSize = MIN_CROP_SIZE) {
  const bw = Math.max(1, Number(boundsWidth) || 1);
  const bh = Math.max(1, Number(boundsHeight) || 1);
  if (!aspectRatio || aspectRatio <= 0) {
    return clampCropRect(rect, bw, bh, minSize);
  }

  const centerX = (Number(rect?.x) || 0) + (Number(rect?.width) || bw * 0.5) / 2;
  const centerY = (Number(rect?.y) || 0) + (Number(rect?.height) || bh * 0.5) / 2;

  let width = Number(rect?.width) || bw * 0.7;
  let height = width / aspectRatio;

  if (height > bh) {
    height = bh;
    width = height * aspectRatio;
  }
  if (width > bw) {
    width = bw;
    height = width / aspectRatio;
  }

  const minW = Math.min(minSize, bw);
  const minH = Math.min(minSize, bh);
  if (width < minW) {
    width = minW;
    height = width / aspectRatio;
  }
  if (height < minH) {
    height = minH;
    width = height * aspectRatio;
  }

  // Re-clamp to bounds if min adjustment exceeded one side
  if (width > bw) {
    width = bw;
    height = width / aspectRatio;
  }
  if (height > bh) {
    height = bh;
    width = height * aspectRatio;
  }

  const x = clamp(centerX - width / 2, 0, bw - width);
  const y = clamp(centerY - height / 2, 0, bh - height);

  return {
    x: Math.round(x),
    y: Math.round(y),
    width: Math.round(width),
    height: Math.round(height),
  };
}

export function moveCropRect(rect, dx, dy, boundsWidth, boundsHeight) {
  const bw = Math.max(1, Number(boundsWidth) || 1);
  const bh = Math.max(1, Number(boundsHeight) || 1);
  const width = clamp(rect.width, Math.min(MIN_CROP_SIZE, bw), bw);
  const height = clamp(rect.height, Math.min(MIN_CROP_SIZE, bh), bh);

  return {
    x: Math.round(clamp(rect.x + dx, 0, bw - width)),
    y: Math.round(clamp(rect.y + dy, 0, bh - height)),
    width: Math.round(width),
    height: Math.round(height),
  };
}

export function resizeCropRect(
  startRect,
  handle,
  dx,
  dy,
  boundsWidth,
  boundsHeight,
  aspectRatio = null,
  minSize = MIN_CROP_SIZE,
) {
  const bw = Math.max(1, Number(boundsWidth) || 1);
  const bh = Math.max(1, Number(boundsHeight) || 1);
  const minW = Math.min(minSize, bw);
  const minH = Math.min(minSize, bh);

  const left = Number(startRect.x) || 0;
  const top = Number(startRect.y) || 0;
  const right = left + (Number(startRect.width) || minW);
  const bottom = top + (Number(startRect.height) || minH);

  // Anchor opposite corner based on handle
  const anchorX = handle.includes('w') ? right : left;
  const anchorY = handle.includes('n') ? bottom : top;

  const movingX = handle.includes('w') ? left + dx : right + dx;
  const movingY = handle.includes('n') ? top + dy : bottom + dy;

  const maxAvailW = handle.includes('w') ? anchorX : bw - anchorX;
  const maxAvailH = handle.includes('n') ? anchorY : bh - anchorY;

  let nextW = handle.includes('w') ? anchorX - movingX : movingX - anchorX;
  let nextH = handle.includes('n') ? anchorY - movingY : movingY - anchorY;

  nextW = clamp(nextW, minW, maxAvailW);
  nextH = clamp(nextH, minH, maxAvailH);

  if (typeof aspectRatio === 'number' && aspectRatio > 0) {
    // Fit to whichever axis moved more while honoring bounds & minimum
    const wFromH = nextH * aspectRatio;
    const hFromW = nextW / aspectRatio;

    if (Math.abs(dx) >= Math.abs(dy)) {
      nextH = hFromW;
    } else {
      nextW = wFromH;
    }

    if (nextW > maxAvailW) {
      nextW = maxAvailW;
      nextH = nextW / aspectRatio;
    }
    if (nextH > maxAvailH) {
      nextH = maxAvailH;
      nextW = nextH * aspectRatio;
    }

    if (nextW < minW) {
      nextW = minW;
      nextH = nextW / aspectRatio;
    }
    if (nextH < minH) {
      nextH = minH;
      nextW = nextH * aspectRatio;
    }

    if (nextW > maxAvailW) {
      nextW = maxAvailW;
      nextH = nextW / aspectRatio;
    }
    if (nextH > maxAvailH) {
      nextH = maxAvailH;
      nextW = nextH * aspectRatio;
    }
  }

  const nextX = handle.includes('w') ? anchorX - nextW : anchorX;
  const nextY = handle.includes('n') ? anchorY - nextH : anchorY;

  return clampCropRect(
    {
      x: Math.round(nextX),
      y: Math.round(nextY),
      width: Math.round(nextW),
      height: Math.round(nextH),
    },
    bw,
    bh,
    minSize,
  );
}

export function computeOutputCropPixels({
  cropRect,
  displayWidth,
  displayHeight,
  naturalWidth,
  naturalHeight,
  rotation = 0,
  zoom = 1,
  maxEdge = 1920,
}) {
  const dw = Math.max(1, Number(displayWidth) || 1);
  const dh = Math.max(1, Number(displayHeight) || 1);
  const safeZoom = clamp(Number(zoom) || 1, 1, 3);
  const rotDims = getRotatedDimensions(naturalWidth, naturalHeight, rotation);

  const clampedCrop = clampCropRect(cropRect, dw, dh, 1);

  const normLeft = 0.5 + (clampedCrop.x / dw - 0.5) / safeZoom;
  const normTop = 0.5 + (clampedCrop.y / dh - 0.5) / safeZoom;
  const normWidth = clampedCrop.width / dw / safeZoom;
  const normHeight = clampedCrop.height / dh / safeZoom;

  const sourceX = clamp(normLeft * rotDims.width, 0, rotDims.width - 1);
  const sourceY = clamp(normTop * rotDims.height, 0, rotDims.height - 1);
  const sourceWidth = clamp(normWidth * rotDims.width, 1, rotDims.width - sourceX);
  const sourceHeight = clamp(normHeight * rotDims.height, 1, rotDims.height - sourceY);

  const scale = Math.min(1, maxEdge / Math.max(sourceWidth, sourceHeight));
  const outputWidth = Math.max(1, Math.round(sourceWidth * scale));
  const outputHeight = Math.max(1, Math.round(sourceHeight * scale));

  return {
    sourceX,
    sourceY,
    sourceWidth,
    sourceHeight,
    outputWidth,
    outputHeight,
    rotatedWidth: rotDims.width,
    rotatedHeight: rotDims.height,
  };
}

export function sanitizeCroppedFilename(originalName, ext = 'webp') {
  const baseName =
    String(originalName || 'image')
      .replace(/\.[^/.]+$/, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'image';
  return `${baseName}.${ext}`;
}
