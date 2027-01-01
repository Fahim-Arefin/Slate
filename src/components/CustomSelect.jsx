import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search } from 'lucide-react';
import {
  computeDropdownPosition,
  findSelectedOptionIndex,
  getNextOptionIndex,
} from '../utils/selectUtils';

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

export default function CustomSelect({
  id,
  value,
  options = [],
  onChange,
  disabled = false,
  ariaLabel,
  ariaLabelledBy,
  placeholder = 'Select…',
  className = '',
  menuClassName = '',
  maxMenuHeight = 240,
  searchable = false,
  searchPlaceholder = 'Search…',
}) {
  const wrapRef = useRef(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const searchInputRef = useRef(null);
  const listboxId = useId();

  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [menuStyle, setMenuStyle] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredOptions = useMemo(() => {
    if (!searchable) return options;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => {
      if (!opt) return false;
      const haystack = [opt.label, opt.meta, opt.searchTerms, String(opt.value)]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [searchable, options, searchQuery]);

  const selectedIndex = findSelectedOptionIndex(filteredOptions, value);
  const selectedOption = options.find((opt) => opt && opt.value === value) || null;

  const updateMenuPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const pos = computeDropdownPosition(
      rect,
      {
        innerWidth: window.innerWidth,
        innerHeight: window.innerHeight,
      },
      160,
      maxMenuHeight,
    );
    setMenuStyle({
      position: 'fixed',
      top: pos.top !== undefined ? `${pos.top}px` : 'auto',
      bottom: pos.bottom !== undefined ? `${pos.bottom}px` : 'auto',
      left: `${pos.left}px`,
      width: `${pos.width}px`,
      maxWidth: `${pos.maxWidth}px`,
      maxHeight: `${pos.maxHeight}px`,
    });
  }, [maxMenuHeight]);

  useLayoutEffect(() => {
    if (!open || disabled) {
      setMenuStyle(null);
      return;
    }
    updateMenuPosition();
  }, [open, disabled, updateMenuPosition, filteredOptions.length]);

  useEffect(() => {
    if (!open) {
      setSearchQuery('');
      return;
    }
    if (searchable) {
      requestAnimationFrame(() => {
        searchInputRef.current?.focus({ preventScroll: true });
      });
    }
  }, [open, searchable]);

  useEffect(() => {
    if (disabled && open) {
      setOpen(false);
    }
  }, [disabled, open]);

  const closeMenu = useCallback((restoreFocus = true) => {
    setOpen(false);
    setSearchQuery('');
    if (restoreFocus) {
      triggerRef.current?.focus({ preventScroll: true });
    }
  }, []);

  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = (event) => {
      const inWrap = wrapRef.current && wrapRef.current.contains(event.target);
      const inMenu = menuRef.current && menuRef.current.contains(event.target);
      if (!inWrap && !inMenu) {
        setOpen(false);
      }
    };

    const handleResize = () => {
      setOpen(false);
    };

    const handleScroll = (event) => {
      if (menuRef.current && menuRef.current.contains(event.target)) {
        return;
      }
      setOpen(false);
    };

    const handleWindowKeyDownCapture = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closeMenu(true);
        return;
      }

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        event.stopPropagation();
        return;
      }

      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === 'n' || event.key === 'N' || event.key === '/') {
        if (!isEditableTarget(event.target)) {
          event.preventDefault();
        }
        event.stopPropagation();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('resize', handleResize);
    window.addEventListener('scroll', handleScroll, { capture: true });
    window.addEventListener('keydown', handleWindowKeyDownCapture, { capture: true });

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', handleScroll, { capture: true });
      window.removeEventListener('keydown', handleWindowKeyDownCapture, { capture: true });
    };
  }, [open, closeMenu]);

  useEffect(() => {
    if (!open || activeIndex < 0 || !menuRef.current) return;
    const activeEl = menuRef.current.querySelector(`[data-option-index="${activeIndex}"]`);
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [open, activeIndex]);

  const openMenu = (initialIdx = selectedIndex) => {
    if (disabled || options.length === 0) return;
    setSearchQuery('');
    if (!searchable) {
      triggerRef.current?.focus({ preventScroll: true });
    }
    const idx = findSelectedOptionIndex(options, value);
    setActiveIndex(initialIdx >= 0 ? initialIdx : idx >= 0 ? idx : 0);
    setOpen(true);
  };

  const commitOption = (option) => {
    if (!option || disabled) return;
    onChange?.(option.value);
    closeMenu(true);
  };

  const handleTriggerClick = () => {
    if (disabled) return;
    if (open) {
      closeMenu(false);
    } else {
      openMenu(selectedIndex);
    }
  };

  const handleKeyDown = (event) => {
    if (disabled) return;

    const { key } = event;
    if (open && (event.metaKey || event.ctrlKey) && key.toLowerCase() === 'k') {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    const isOpenShortcutBlock =
      open &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      (key === 'n' || key === 'N' || key === '/');
    if (isOpenShortcutBlock) {
      if (!isEditableTarget(event.target)) {
        event.preventDefault();
      }
      event.stopPropagation();
      return;
    }

    if (!open) {
      if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Enter' || key === ' ') {
        event.preventDefault();
        event.stopPropagation();
        openMenu(selectedIndex >= 0 ? selectedIndex : 0);
      }
      return;
    }

    if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Home' || key === 'End') {
      event.preventDefault();
      event.stopPropagation();
      const next = getNextOptionIndex(activeIndex, key, filteredOptions.length);
      setActiveIndex(next);
      return;
    }

    if (key === 'Enter' || (key === ' ' && !isEditableTarget(event.target))) {
      event.preventDefault();
      event.stopPropagation();
      const target = filteredOptions[activeIndex] || filteredOptions[selectedIndex];
      if (target) {
        commitOption(target);
      } else {
        closeMenu(true);
      }
      return;
    }

    if (key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeMenu(true);
      return;
    }

    if (key === 'Tab') {
      setOpen(false);
    }
  };

  const activeDescendant =
    open && activeIndex >= 0 && filteredOptions[activeIndex]
      ? `${listboxId}-opt-${activeIndex}`
      : undefined;

  return (
    <div
      ref={wrapRef}
      className={`custom-select-wrap${open ? ' is-open' : ''}${disabled ? ' is-disabled' : ''}`}
    >
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-activedescendant={activeDescendant}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        disabled={disabled}
        className={`field-select custom-select-trigger${className ? ` ${className}` : ''}${
          open ? ' is-open' : ''
        }`}
        onClick={handleTriggerClick}
        onKeyDown={handleKeyDown}
      >
        <span className={`custom-select-value${selectedOption ? '' : ' is-placeholder'}`}>
          {selectedOption?.icon ? (
            <span className="custom-select-icon" aria-hidden="true">
              {selectedOption.icon}
            </span>
          ) : selectedOption?.avatarUrl ? (
            <img src={selectedOption.avatarUrl} alt="" className="v2-mini-avatar" />
          ) : selectedOption?.avatarInitial ? (
            <span className="v2-mini-avatar-fallback" aria-hidden="true">
              {selectedOption.avatarInitial}
            </span>
          ) : null}
          <span className="custom-select-value-text">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>
        <ChevronDown
          size={14}
          className={`custom-select-chevron${open ? ' is-open' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open &&
        !disabled &&
        createPortal(
          <div
            ref={menuRef}
            className={`custom-select-menu${searchable ? ' is-searchable' : ''}${menuClassName ? ` ${menuClassName}` : ''}`}
            style={menuStyle || undefined}
            onMouseDown={(e) => {
              // Prevent trigger blur when clicking menu padding or scrollbar, while letting search input focus normally
              if (e.target.tagName !== 'INPUT') {
                e.preventDefault();
              }
            }}
            onKeyDown={handleKeyDown}
          >
            {searchable && (
              <div className="custom-select-search-wrap">
                <Search size={13} className="custom-select-search-icon" aria-hidden="true" />
                <input
                  ref={searchInputRef}
                  type="search"
                  className="custom-select-search-input"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setActiveIndex(0);
                  }}
                  placeholder={searchPlaceholder}
                  aria-label={searchPlaceholder}
                />
              </div>
            )}
            <ul
              id={listboxId}
              role="listbox"
              aria-label={ariaLabel}
              aria-labelledby={ariaLabelledBy}
              className="custom-select-listbox"
            >
              {filteredOptions.length === 0 ? (
                <li className="custom-select-empty" role="presentation">
                  No matches found
                </li>
              ) : (
                filteredOptions.map((opt, idx) => {
                  const isSelected = opt.value === value;
                  const isActive = idx === activeIndex;
                  return (
                    <li
                      key={`${opt.value}-${idx}`}
                      id={`${listboxId}-opt-${idx}`}
                      data-option-index={idx}
                      role="option"
                      aria-selected={isSelected}
                      className={`custom-select-option${isSelected ? ' is-selected' : ''}${
                        isActive ? ' is-active' : ''
                      }${opt.dividerBefore ? ' has-divider-before' : ''}`}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onMouseDown={(e) => {
                        // Prevent trigger blur before click commits
                        e.preventDefault();
                      }}
                      onClick={() => commitOption(opt)}
                    >
                      <span className="custom-select-option-main">
                        {opt.icon ? (
                          <span className="custom-select-icon" aria-hidden="true">
                            {opt.icon}
                          </span>
                        ) : opt.avatarUrl ? (
                          <img src={opt.avatarUrl} alt="" className="v2-mini-avatar" />
                        ) : opt.avatarInitial ? (
                          <span className="v2-mini-avatar-fallback" aria-hidden="true">
                            {opt.avatarInitial}
                          </span>
                        ) : null}
                        <span className="custom-select-option-text">
                          <span className="custom-select-option-label">{opt.label}</span>
                          {opt.meta && <span className="custom-select-option-meta">{opt.meta}</span>}
                        </span>
                      </span>
                      {isSelected && (
                        <Check size={14} className="custom-select-check" aria-hidden="true" />
                      )}
                    </li>
                  );
                })
              )}
            </ul>
          </div>,
          triggerRef.current?.closest('dialog') || document.body,
        )}
    </div>
  );
}
