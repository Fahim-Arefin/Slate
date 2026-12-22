import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, Crop, RotateCcw, RotateCw, X, ZoomIn } from 'lucide-react';
import {
  ASPECT_PRESETS,
  applyAspectRatioToCropRect,
  computeOutputCropPixels,
  getFittedDisplaySize,
  getInitialCropRect,
  getRotatedDimensions,
  moveCropRect,
  normalizeRotation,
  resizeCropRect,
  sanitizeCroppedFilename,
} from '../utils/cropUtils';

const HANDLES = ['nw', 'ne', 'sw', 'se'];

function isEditableTarget(target) {
  if (!target || typeof target !== 'object') return false;
  const tagName = target.tagName;
  if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') {
    return true;
  }
  if (target.isContentEditable) {
    return true;
  }
  if (typeof target.closest === 'function' && target.closest('[contenteditable="true"]')) {
    return true;
  }
  return false;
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

export default function ImageCropperModal({
  isOpen,
  file = null,
  mode = 'task',
  queueIndex = 1,
  queueTotal = 1,
  busy = false,
  onConfirm,
  onCancel,
}) {
  const dialogRef = useRef(null);
  const imageElRef = useRef(null);
  const dragStateRef = useRef(null);
  const titleId = useId();
  const zoomInputId = useId();

  const [imageSrc, setImageSrc] = useState('');
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });
  const [decodeError, setDecodeError] = useState('');
  const [exporting, setExporting] = useState(false);

  const [aspectId, setAspectId] = useState(mode === 'avatar' ? '1:1' : 'free');
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [cropRect, setCropRect] = useState({ x: 0, y: 0, width: 120, height: 120 });

  const isAvatar = mode === 'avatar';
  const isWorking = Boolean(busy || exporting);

  const activeAspectRatio = useMemo(() => {
    if (isAvatar) return 1;
    const preset = ASPECT_PRESETS.find((p) => p.id === aspectId);
    return preset ? preset.ratio : null;
  }, [isAvatar, aspectId]);

  const rotatedNatural = useMemo(() => {
    if (!naturalSize.width || !naturalSize.height) return { width: 0, height: 0 };
    return getRotatedDimensions(naturalSize.width, naturalSize.height, rotation);
  }, [naturalSize, rotation]);

  const displaySize = useMemo(() => {
    if (!rotatedNatural.width || !rotatedNatural.height) return { width: 320, height: 220 };
    const maxW = typeof window !== 'undefined' ? Math.min(460, window.innerWidth - 72) : 460;
    const maxH = typeof window !== 'undefined' ? Math.min(310, Math.round(window.innerHeight * 0.44)) : 310;
    return getFittedDisplaySize(rotatedNatural.width, rotatedNatural.height, Math.max(200, maxW), Math.max(160, maxH));
  }, [rotatedNatural]);

  // Scale for the unrotated <img> element inside the stage so CSS rotation produces displaySize
  const baseImageDisplaySize = useMemo(() => {
    if (!naturalSize.width || !naturalSize.height || !rotatedNatural.width) {
      return { width: displaySize.width, height: displaySize.height };
    }
    const rot = normalizeRotation(rotation);
    if (rot === 90 || rot === 270) {
      return { width: displaySize.height, height: displaySize.width };
    }
    return { width: displaySize.width, height: displaySize.height };
  }, [naturalSize, rotatedNatural, displaySize, rotation]);

  // Sync dialog open/close
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  // Safari fallback for closedby="any"
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return undefined;

    const isOutside = (event) => {
      const rect = dialog.getBoundingClientRect();
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      );
    };

    let pressedOutside = false;
    const handlePointerDown = (event) => {
      pressedOutside = isOutside(event);
    };
    const handlePointerUp = (event) => {
      if (pressedOutside && isOutside(event) && !isWorking) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, [isWorking]);

  // Decode selected File into an object URL and measure natural dimensions
  useEffect(() => {
    imageElRef.current = null;
    dragStateRef.current = null;

    if (!isOpen || !file) {
      setImageSrc('');
      setNaturalSize({ width: 0, height: 0 });
      setDecodeError('');
      setExporting(false);
      return undefined;
    }

    setAspectId(mode === 'avatar' ? '1:1' : 'free');
    setZoom(1);
    setRotation(0);
    setDecodeError('');
    setExporting(false);

    let cancelled = false;
    let objectUrl = '';
    try {
      objectUrl = URL.createObjectURL(file);
    } catch {
      setDecodeError('Could not read the selected image file.');
      return undefined;
    }

    setImageSrc(objectUrl);

    const probe = new Image();
    probe.onload = () => {
      if (cancelled) return;
      const w = probe.naturalWidth || probe.width || 0;
      const h = probe.naturalHeight || probe.height || 0;
      if (w <= 0 || h <= 0) {
        setDecodeError('This image appears to be empty or corrupted.');
        setNaturalSize({ width: 0, height: 0 });
        return;
      }
      imageElRef.current = probe;
      setNaturalSize({ width: w, height: h });

      const maxW = typeof window !== 'undefined' ? Math.min(460, window.innerWidth - 72) : 460;
      const maxH = typeof window !== 'undefined' ? Math.min(310, Math.round(window.innerHeight * 0.44)) : 310;
      const fitted = getFittedDisplaySize(w, h, Math.max(200, maxW), Math.max(160, maxH));
      setCropRect(getInitialCropRect(fitted.width, fitted.height, mode === 'avatar' ? 1 : null));
    };
    probe.onerror = () => {
      if (cancelled) return;
      setDecodeError('Could not decode the selected image file. Please try a PNG, JPEG, or WebP image.');
      setNaturalSize({ width: 0, height: 0 });
    };
    probe.src = objectUrl;

    return () => {
      cancelled = true;
      URL.revokeObjectURL(objectUrl);
    };
  }, [isOpen, file, mode]);

  const handleCancelInternal = useCallback(() => {
    if (isWorking) return;
    onCancel?.();
  }, [isWorking, onCancel]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const handleWindowKeyDownCapture = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        event.stopPropagation();
        return;
      }

      if (event.key === 'Escape') {
        if (!dialogRef.current?.contains(event.target)) {
          event.preventDefault();
          event.stopPropagation();
          if (!isWorking) {
            handleCancelInternal();
          }
        }
        return;
      }

      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === '/' || event.key === 'n' || event.key === 'N') {
        if (!isEditableTarget(event.target)) {
          event.preventDefault();
        }
        event.stopPropagation();
      }
    };

    window.addEventListener('keydown', handleWindowKeyDownCapture, { capture: true });
    return () => {
      window.removeEventListener('keydown', handleWindowKeyDownCapture, { capture: true });
    };
  }, [isOpen, isWorking, handleCancelInternal]);

  const handleDialogClose = () => {
    if (dialogRef.current) {
      dialogRef.current.returnValue = '';
    }
    onCancel?.();
  };

  const handleDialogCancelEvent = (event) => {
    event.stopPropagation();
    if (isWorking) {
      event.preventDefault();
    }
  };

  const handleDialogKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      if (isWorking) {
        event.preventDefault();
      }
      return;
    }

    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      event.stopPropagation();
      return;
    }

    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === '/' || event.key === 'n' || event.key === 'N') {
      if (!isEditableTarget(event.target)) {
        event.preventDefault();
      }
      event.stopPropagation();
    }
  };

  const handleSelectAspect = (nextId) => {
    if (isAvatar || isWorking) return;
    setAspectId(nextId);
    const preset = ASPECT_PRESETS.find((p) => p.id === nextId);
    const ratio = preset ? preset.ratio : null;
    setCropRect((prev) =>
      applyAspectRatioToCropRect(prev, displaySize.width, displaySize.height, ratio),
    );
  };

  const handleRotate = () => {
    if (isWorking || !naturalSize.width) return;
    const nextRotation = normalizeRotation(rotation + 90);
    setRotation(nextRotation);
    const nextRotDims = getRotatedDimensions(naturalSize.width, naturalSize.height, nextRotation);
    const maxW = typeof window !== 'undefined' ? Math.min(460, window.innerWidth - 72) : 460;
    const maxH = typeof window !== 'undefined' ? Math.min(310, Math.round(window.innerHeight * 0.44)) : 310;
    const nextFitted = getFittedDisplaySize(
      nextRotDims.width,
      nextRotDims.height,
      Math.max(200, maxW),
      Math.max(160, maxH),
    );
    setCropRect(getInitialCropRect(nextFitted.width, nextFitted.height, activeAspectRatio));
  };

  const handleReset = () => {
    if (isWorking || !naturalSize.width) return;
    const defaultAspectId = isAvatar ? '1:1' : 'free';
    const defaultRatio = isAvatar ? 1 : null;
    setAspectId(defaultAspectId);
    setZoom(1);
    setRotation(0);
    const maxW = typeof window !== 'undefined' ? Math.min(460, window.innerWidth - 72) : 460;
    const maxH = typeof window !== 'undefined' ? Math.min(310, Math.round(window.innerHeight * 0.44)) : 310;
    const fitted = getFittedDisplaySize(
      naturalSize.width,
      naturalSize.height,
      Math.max(200, maxW),
      Math.max(160, maxH),
    );
    setCropRect(getInitialCropRect(fitted.width, fitted.height, defaultRatio));
  };

  const handleBoxPointerDown = (event) => {
    if (isWorking || decodeError || !naturalSize.width) return;
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    dragStateRef.current = {
      type: 'move',
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startRect: cropRect,
    };
  };

  const handleResizePointerDown = (handle) => (event) => {
    if (isWorking || decodeError || !naturalSize.width) return;
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    dragStateRef.current = {
      type: 'resize',
      handle,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startRect: cropRect,
    };
  };

  const handleStagePointerMove = (event) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (drag.type === 'move') {
      setCropRect(
        moveCropRect(drag.startRect, dx, dy, displaySize.width, displaySize.height),
      );
    } else if (drag.type === 'resize') {
      setCropRect(
        resizeCropRect(
          drag.startRect,
          drag.handle,
          dx,
          dy,
          displaySize.width,
          displaySize.height,
          activeAspectRatio,
        ),
      );
    }
  };

  const handleStagePointerEnd = (event) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragStateRef.current = null;
  };

  const handleCropBoxKeyDown = (event) => {
    if (isWorking || decodeError || !naturalSize.width) return;
    const step = event.shiftKey ? 16 : 4;
    let dx = 0;
    let dy = 0;
    if (event.key === 'ArrowLeft') dx = -step;
    else if (event.key === 'ArrowRight') dx = step;
    else if (event.key === 'ArrowUp') dy = -step;
    else if (event.key === 'ArrowDown') dy = step;
    else return;

    event.preventDefault();
    event.stopPropagation();
    setCropRect((prev) =>
      moveCropRect(prev, dx, dy, displaySize.width, displaySize.height),
    );
  };

  const maxEdge = isAvatar ? 512 : 1920;

  const outputMeta = useMemo(() => {
    if (!naturalSize.width || !naturalSize.height) {
      return {
        sourceX: 0,
        sourceY: 0,
        sourceWidth: 0,
        sourceHeight: 0,
        outputWidth: 0,
        outputHeight: 0,
        rotatedWidth: 0,
        rotatedHeight: 0,
      };
    }
    return computeOutputCropPixels({
      cropRect,
      displayWidth: displaySize.width,
      displayHeight: displaySize.height,
      naturalWidth: naturalSize.width,
      naturalHeight: naturalSize.height,
      rotation,
      zoom,
      maxEdge,
    });
  }, [cropRect, displaySize, naturalSize, rotation, zoom, maxEdge]);

  const handleConfirmCrop = async () => {
    if (isWorking || decodeError || !file || !imageElRef.current || !outputMeta.outputWidth) {
      return;
    }

    setExporting(true);
    try {
      const {
        sourceX,
        sourceY,
        sourceWidth,
        sourceHeight,
        outputWidth,
        outputHeight,
        rotatedWidth,
        rotatedHeight,
      } = outputMeta;

      const drawExportCanvas = (fillBackground = null) => {
        const canvas = document.createElement('canvas');
        canvas.width = outputWidth;
        canvas.height = outputHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('Canvas 2D context is unavailable in this browser.');
        }
        if (fillBackground) {
          ctx.fillStyle = fillBackground;
          ctx.fillRect(0, 0, outputWidth, outputHeight);
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        ctx.save();
        ctx.scale(outputWidth / sourceWidth, outputHeight / sourceHeight);
        ctx.translate(-sourceX, -sourceY);
        ctx.translate(rotatedWidth / 2, rotatedHeight / 2);
        ctx.rotate((normalizeRotation(rotation) * Math.PI) / 180);
        ctx.drawImage(
          imageElRef.current,
          -naturalSize.width / 2,
          -naturalSize.height / 2,
        );
        ctx.restore();
        return canvas;
      };

      const webpCanvas = drawExportCanvas();
      let blob = await canvasToBlob(webpCanvas, 'image/webp', isAvatar ? 0.9 : 0.88);
      let mimeType = 'image/webp';
      let ext = 'webp';

      if (!blob || blob.type !== 'image/webp') {
        const jpegCanvas = drawExportCanvas('#ffffff');
        blob = await canvasToBlob(jpegCanvas, 'image/jpeg', isAvatar ? 0.9 : 0.88);
        mimeType = 'image/jpeg';
        ext = 'jpg';
      }

      if (!blob) {
        throw new Error('Failed to encode cropped image.');
      }

      const croppedName = sanitizeCroppedFilename(file.name, ext);
      const croppedFile = new File([blob], croppedName, {
        type: mimeType,
        lastModified: Date.now(),
      });

      await onConfirm?.(croppedFile);
    } catch (err) {
      setDecodeError(err?.message || 'Could not export the cropped image.');
    } finally {
      setExporting(false);
    }
  };

  const canApply = !isWorking && !decodeError && Boolean(naturalSize.width && outputMeta.outputWidth);

  return (
    <dialog
      ref={dialogRef}
      className="task-modal cropper-modal"
      aria-labelledby={titleId}
      closedby={isWorking ? 'none' : 'any'}
      onClose={handleDialogClose}
      onCancel={handleDialogCancelEvent}
      onKeyDown={handleDialogKeyDown}
    >
      <div className="modal-form">
        <header className="modal-header">
          <div className="cropper-title-group">
            <h1 id={titleId} className="modal-title cropper-title">
              <Crop size={17} aria-hidden="true" />
              <span>{isAvatar ? 'Crop Profile Photo' : 'Crop Task Image'}</span>
            </h1>
            {queueTotal > 1 && (
              <span className="v2-badge-pill">
                Image {queueIndex} of {queueTotal}
              </span>
            )}
          </div>
          <button
            type="button"
            className="card-icon-btn"
            onClick={handleCancelInternal}
            disabled={isWorking}
            aria-label="Close image cropper"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className="modal-body cropper-body">
          {decodeError ? (
            <p className="form-error" role="alert">
              {decodeError}
            </p>
          ) : (
            <>
              <div className="cropper-stage-wrap">
                <div
                  className="cropper-stage"
                  style={{
                    width: `${displaySize.width}px`,
                    height: `${displaySize.height}px`,
                  }}
                  onPointerMove={handleStagePointerMove}
                  onPointerUp={handleStagePointerEnd}
                  onPointerCancel={handleStagePointerEnd}
                >
                  {imageSrc && (
                    <img
                      src={imageSrc}
                      alt=""
                      draggable={false}
                      className="cropper-source-img"
                      style={{
                        width: `${baseImageDisplaySize.width}px`,
                        height: `${baseImageDisplaySize.height}px`,
                        transform: `translate(-50%, -50%) scale(${zoom}) rotate(${rotation}deg)`,
                      }}
                    />
                  )}

                  {naturalSize.width > 0 && (
                    <div
                      role="application"
                      tabIndex={0}
                      aria-label="Crop selection area. Drag to move or use arrow keys to nudge."
                      className={`cropper-box${isAvatar ? ' is-avatar' : ''}`}
                      style={{
                        left: `${cropRect.x}px`,
                        top: `${cropRect.y}px`,
                        width: `${cropRect.width}px`,
                        height: `${cropRect.height}px`,
                      }}
                      onPointerDown={handleBoxPointerDown}
                      onKeyDown={handleCropBoxKeyDown}
                    >
                      {isAvatar && <div className="cropper-avatar-aperture" aria-hidden="true" />}

                      <div className="cropper-grid" aria-hidden="true">
                        <span className="cropper-grid-v cropper-grid-v--1" />
                        <span className="cropper-grid-v cropper-grid-v--2" />
                        <span className="cropper-grid-h cropper-grid-h--1" />
                        <span className="cropper-grid-h cropper-grid-h--2" />
                      </div>

                      {HANDLES.map((handle) => (
                        <button
                          key={handle}
                          type="button"
                          tabIndex={-1}
                          aria-label={`Resize ${handle} corner`}
                          className={`cropper-handle cropper-handle--${handle}`}
                          onPointerDown={handleResizePointerDown(handle)}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="cropper-controls">
                {!isAvatar && (
                  <div className="cropper-aspect-row" role="group" aria-label="Aspect ratio">
                    <span className="cropper-control-label">Ratio</span>
                    <div className="cropper-aspect-pills">
                      {ASPECT_PRESETS.map((preset) => {
                        const isActive = aspectId === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            className={`cropper-aspect-btn${isActive ? ' is-active' : ''}`}
                            aria-pressed={isActive}
                            disabled={isWorking}
                            onClick={() => handleSelectAspect(preset.id)}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="cropper-tools-row">
                  <label htmlFor={zoomInputId} className="cropper-zoom-wrap">
                    <ZoomIn size={14} aria-hidden="true" />
                    <span className="cropper-control-label">Zoom</span>
                    <input
                      id={zoomInputId}
                      type="range"
                      min={1}
                      max={3}
                      step={0.05}
                      value={zoom}
                      disabled={isWorking}
                      onChange={(e) => setZoom(Number(e.target.value))}
                      className="cropper-zoom-slider"
                    />
                    <span className="cropper-zoom-readout">{zoom.toFixed(1)}x</span>
                  </label>

                  <div className="cropper-tool-actions">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={handleRotate}
                      disabled={isWorking}
                      title="Rotate 90 degrees clockwise"
                    >
                      <RotateCw size={13} aria-hidden="true" />
                      <span>Rotate</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={handleReset}
                      disabled={isWorking}
                      title="Reset crop, zoom, and rotation"
                    >
                      <RotateCcw size={13} aria-hidden="true" />
                      <span>Reset</span>
                    </button>
                  </div>
                </div>

                <div className="cropper-meta-row">
                  <span className="cropper-hint">
                    {isAvatar
                      ? 'Drag or resize the 1:1 circular crop frame. Arrow keys nudge.'
                      : 'Drag or resize corners to crop. Arrow keys nudge.'}
                  </span>
                  {outputMeta.outputWidth > 0 && (
                    <span className="cropper-dimensions">
                      {outputMeta.outputWidth} × {outputMeta.outputHeight} px
                    </span>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        <footer className="modal-footer">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={handleCancelInternal}
            disabled={isWorking}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleConfirmCrop}
            disabled={!canApply}
            autoFocus
          >
            <Check size={15} aria-hidden="true" />
            <span>{isWorking ? 'Applying…' : isAvatar ? 'Save Photo' : 'Apply Crop'}</span>
          </button>
        </footer>
      </div>
    </dialog>
  );
}
