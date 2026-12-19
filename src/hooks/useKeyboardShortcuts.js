import { useEffect } from 'react';

const SEARCH_INPUT_ID = 'slate-search-input';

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

export default function useKeyboardShortcuts({
  isModalOpen = false,
  onNewTask,
  onFocusSearch,
  onClearSearch,
} = {}) {
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        const active = document.activeElement;
        if (active && active.id === SEARCH_INPUT_ID) {
          active.blur();
          onClearSearch?.();
        }
        return;
      }

      if (isModalOpen) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (isEditableTarget(event.target)) return;

      if (event.key === 'n' || event.key === 'N') {
        event.preventDefault();
        onNewTask?.();
        return;
      }

      if (event.key === '/') {
        event.preventDefault();
        if (onFocusSearch) {
          onFocusSearch();
        } else {
          document.getElementById(SEARCH_INPUT_ID)?.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isModalOpen, onNewTask, onFocusSearch, onClearSearch]);
}
