import { useEffect, useRef } from 'react';

function isPointerOutsideDialog(event, dialog) {
  const rect = dialog.getBoundingClientRect();
  return (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  );
}

/**
 * Shared native <dialog> lifecycle hook with Safari-safe pointer-coordinate
 * light-dismiss fallback (follows Modern Web Guidance).
 */
export function useNativeDialog({ isOpen, onClose, allowLightDismiss = true }) {
  const dialogRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.returnValue = '';
      dialog.close();
    }
  }, [isOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !allowLightDismiss) return undefined;
    // Only attach manual pointer-coords fallback where native closedby is missing (e.g. Safari)
    if (typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype) {
      return undefined;
    }

    let pressedOutside = false;
    const handlePointerDown = (event) => {
      pressedOutside = isPointerOutsideDialog(event, dialog);
    };
    const handlePointerUp = (event) => {
      if (pressedOutside && isPointerOutsideDialog(event, dialog)) {
        onCloseRef.current?.();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, [allowLightDismiss]);

  return dialogRef;
}
