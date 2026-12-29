/**
 * Pure positioning and keyboard-navigation helpers for CustomSelect.
 * Zero JSX, zero browser globals required at import time, zero import.meta.env.
 */

export function computeDropdownPosition(
  triggerRect,
  viewport = { innerWidth: 1280, innerHeight: 720 },
  preferredMinWidth = 160,
  preferredMaxHeight = 240,
) {
  const vw = Math.max(240, Number(viewport?.innerWidth) || 1280);
  const vh = Math.max(240, Number(viewport?.innerHeight) || 720);
  const maxMenuHeight = Math.max(120, Number(preferredMaxHeight) || 240);

  const rectLeft = Number(triggerRect?.left) || 0;
  const rectTop = Number(triggerRect?.top) || 0;
  const rectBottom = Number(triggerRect?.bottom) || rectTop;
  const rectWidth = Math.max(0, Number(triggerRect?.width) || 0);

  const spaceBelow = Math.max(0, vh - rectBottom);
  const spaceAbove = Math.max(0, rectTop);

  const maxWidth = Math.max(120, vw - 16);
  const menuWidth = Math.min(Math.max(rectWidth, preferredMinWidth), maxWidth);
  const left = Math.max(8, Math.min(rectLeft, vw - menuWidth - 8));

  const placeAbove = spaceBelow < 220 && spaceAbove > spaceBelow;

  if (placeAbove) {
    const maxHeight = Math.max(80, Math.min(maxMenuHeight, spaceAbove - 12));
    return {
      placement: 'top',
      top: undefined,
      bottom: Math.round(vh - rectTop + 4),
      left: Math.round(left),
      width: Math.round(menuWidth),
      maxWidth: Math.round(maxWidth),
      maxHeight: Math.round(maxHeight),
    };
  }

  const maxHeight = Math.max(80, Math.min(maxMenuHeight, spaceBelow - 12));
  return {
    placement: 'bottom',
    top: Math.round(rectBottom + 4),
    bottom: undefined,
    left: Math.round(left),
    width: Math.round(menuWidth),
    maxWidth: Math.round(maxWidth),
    maxHeight: Math.round(maxHeight),
  };
}

export function getNextOptionIndex(currentIndex, key, totalCount) {
  const count = Number(totalCount) || 0;
  if (count <= 0) return -1;

  const idx = Number.isInteger(currentIndex) ? currentIndex : -1;

  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  if (key === 'ArrowDown') {
    if (idx < 0 || idx >= count - 1) return 0;
    return idx + 1;
  }
  if (key === 'ArrowUp') {
    if (idx <= 0) return count - 1;
    return idx - 1;
  }
  return idx >= 0 && idx < count ? idx : 0;
}

export function findSelectedOptionIndex(options, value) {
  if (!Array.isArray(options) || options.length === 0) return -1;
  const idx = options.findIndex((opt) => opt && opt.value === value);
  return idx >= 0 ? idx : 0;
}
