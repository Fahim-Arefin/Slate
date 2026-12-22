import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDropdownPosition,
  getNextOptionIndex,
  findSelectedOptionIndex,
} from '../src/utils/selectUtils.js';
import {
  MIN_CROP_SIZE,
  ASPECT_PRESETS,
  clamp,
  normalizeRotation,
  getRotatedDimensions,
  getFittedDisplaySize,
  clampCropRect,
  getInitialCropRect,
  applyAspectRatioToCropRect,
  moveCropRect,
  resizeCropRect,
  computeOutputCropPixels,
  sanitizeCroppedFilename,
} from '../src/utils/cropUtils.js';

// ---------- R1: CustomSelect positioning & keyboard stepping ----------

test('computeDropdownPosition anchors below when sufficient space below', () => {
  const pos = computeDropdownPosition(
    { left: 120, top: 180, bottom: 218, width: 200 },
    { innerWidth: 1280, innerHeight: 720 },
  );
  assert.equal(pos.placement, 'bottom');
  assert.equal(pos.top, 222);
  assert.equal(pos.bottom, undefined);
  assert.equal(pos.left, 120);
  assert.equal(pos.width, 200);
  assert.equal(pos.maxHeight, 240);
});

test('computeDropdownPosition flips above when near bottom edge and more space exists above', () => {
  const pos = computeDropdownPosition(
    { left: 100, top: 580, bottom: 618, width: 180 },
    { innerWidth: 1280, innerHeight: 720 },
  );
  assert.equal(pos.placement, 'top');
  assert.equal(pos.top, undefined);
  assert.equal(pos.bottom, 720 - 580 + 4);
  assert.equal(pos.maxHeight, 240);
});

test('computeDropdownPosition clamps horizontally on narrow mobile viewports (390px)', () => {
  const pos = computeDropdownPosition(
    { left: 300, top: 200, bottom: 236, width: 180 },
    { innerWidth: 390, innerHeight: 844 },
  );
  assert.equal(pos.maxWidth, 374);
  assert.equal(pos.width, 180);
  assert.ok(pos.left >= 8);
  assert.ok(pos.left + pos.width <= 390 - 8);
});

test('getNextOptionIndex steps cleanly with ArrowDown, ArrowUp, Home, End', () => {
  const cases = [
    { cur: 0, key: 'ArrowDown', total: 4, expected: 1 },
    { cur: 3, key: 'ArrowDown', total: 4, expected: 0 },
    { cur: -1, key: 'ArrowDown', total: 4, expected: 0 },
    { cur: 2, key: 'ArrowUp', total: 4, expected: 1 },
    { cur: 0, key: 'ArrowUp', total: 4, expected: 3 },
    { cur: 2, key: 'Home', total: 4, expected: 0 },
    { cur: 1, key: 'End', total: 4, expected: 3 },
    { cur: 0, key: 'ArrowDown', total: 0, expected: -1 },
  ];
  for (const c of cases) {
    assert.equal(getNextOptionIndex(c.cur, c.key, c.total), c.expected);
  }
});

test('findSelectedOptionIndex locates matching value or falls back to 0 / -1', () => {
  const opts = [
    { value: 'todo', label: 'To Do' },
    { value: 'in_progress', label: 'In Progress' },
    { value: 'done', label: 'Done' },
  ];
  assert.equal(findSelectedOptionIndex(opts, 'in_progress'), 1);
  assert.equal(findSelectedOptionIndex(opts, 'missing'), 0);
  assert.equal(findSelectedOptionIndex([], 'todo'), -1);
});

// ---------- R3: Cropper geometry, aspect ratio, rotation, & pixel export ----------

test('ASPECT_PRESETS and rotation helpers match contract', () => {
  assert.deepEqual(
    ASPECT_PRESETS.map((p) => p.id),
    ['free', '1:1', '4:3', '16:9'],
  );
  assert.equal(clamp(15, 0, 10), 10);
  assert.equal(clamp(-5, 0, 10), 0);
  assert.equal(normalizeRotation(360), 0);
  assert.equal(normalizeRotation(450), 90);
  assert.equal(normalizeRotation(-90), 270);
  assert.deepEqual(getRotatedDimensions(800, 600, 0), { width: 800, height: 600 });
  assert.deepEqual(getRotatedDimensions(800, 600, 90), { width: 600, height: 800 });
  assert.deepEqual(getRotatedDimensions(800, 600, 270), { width: 600, height: 800 });
});

test('getFittedDisplaySize scales down large images and enforces MIN_CROP_SIZE floor', () => {
  const big = getFittedDisplaySize(2000, 1000, 440, 310);
  assert.equal(big.width, 440);
  assert.equal(big.height, 220);

  const tiny = getFittedDisplaySize(10, 10, 440, 310);
  assert.ok(tiny.width >= MIN_CROP_SIZE || tiny.width === 20);
  assert.ok(tiny.height >= MIN_CROP_SIZE || tiny.height === 20);
});

test('clampCropRect and moveCropRect keep crop selection strictly inside bounds', () => {
  const clamped = clampCropRect({ x: -20, y: 500, width: 10, height: 900 }, 400, 300);
  assert.equal(clamped.width, MIN_CROP_SIZE);
  assert.equal(clamped.height, 300);
  assert.equal(clamped.x, 0);
  assert.equal(clamped.y, 0);

  const moved = moveCropRect({ x: 250, y: 180, width: 100, height: 100 }, 100, 80, 400, 300);
  assert.deepEqual(moved, { x: 300, y: 200, width: 100, height: 100 });
});

test('getInitialCropRect and applyAspectRatioToCropRect honor 1:1 and 16:9 ratios', () => {
  const square = getInitialCropRect(400, 300, 1);
  assert.equal(square.width, square.height);
  assert.ok(square.x >= 0 && square.y >= 0);

  const wide = applyAspectRatioToCropRect(
    { x: 50, y: 40, width: 240, height: 240 },
    400,
    300,
    16 / 9,
  );
  assert.ok(Math.abs(wide.width / wide.height - 16 / 9) < 0.05);
  assert.ok(wide.x >= 0 && wide.x + wide.width <= 400);
  assert.ok(wide.y >= 0 && wide.y + wide.height <= 300);
});

test('resizeCropRect enforces MIN_CROP_SIZE, bounds, and locked aspect ratio across corner handles', () => {
  const start = { x: 100, y: 80, width: 160, height: 160 };
  for (const handle of ['nw', 'ne', 'sw', 'se']) {
    const shrunk = resizeCropRect(start, handle, handle.includes('w') ? 300 : -300, handle.includes('n') ? 300 : -300, 400, 300, 1);
    assert.ok(shrunk.width >= MIN_CROP_SIZE, `${handle} width >= MIN_CROP_SIZE`);
    assert.ok(shrunk.height >= MIN_CROP_SIZE, `${handle} height >= MIN_CROP_SIZE`);
    assert.ok(Math.abs(shrunk.width - shrunk.height) <= 2, `${handle} maintains 1:1 aspect`);
    assert.ok(shrunk.x >= 0 && shrunk.x + shrunk.width <= 400);
    assert.ok(shrunk.y >= 0 && shrunk.y + shrunk.height <= 300);
  }
});

test('computeOutputCropPixels caps output maxEdge (512 avatar / 1920 task) and maps rotation/zoom', () => {
  const avatarOut = computeOutputCropPixels({
    cropRect: { x: 0, y: 0, width: 300, height: 300 },
    displayWidth: 300,
    displayHeight: 300,
    naturalWidth: 2048,
    naturalHeight: 2048,
    rotation: 0,
    zoom: 1,
    maxEdge: 512,
  });
  assert.equal(avatarOut.outputWidth, 512);
  assert.equal(avatarOut.outputHeight, 512);

  const rotatedTaskOut = computeOutputCropPixels({
    cropRect: { x: 0, y: 0, width: 200, height: 300 },
    displayWidth: 200,
    displayHeight: 300,
    naturalWidth: 3000,
    naturalHeight: 2000,
    rotation: 90,
    zoom: 2,
    maxEdge: 1920,
  });
  assert.equal(rotatedTaskOut.rotatedWidth, 2000);
  assert.equal(rotatedTaskOut.rotatedHeight, 3000);
  assert.ok(rotatedTaskOut.outputWidth <= 1920 && rotatedTaskOut.outputHeight <= 1920);
  assert.ok(Math.abs(rotatedTaskOut.sourceWidth - 1000) < 1);
  assert.ok(Math.abs(rotatedTaskOut.sourceHeight - 1500) < 1);
});

test('sanitizeCroppedFilename cleans special chars and enforces extension', () => {
  assert.equal(sanitizeCroppedFilename('My Avatar (Final)!.PNG', 'webp'), 'My-Avatar-Final.webp');
  assert.equal(sanitizeCroppedFilename('', 'jpg'), 'image.jpg');
});
