import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, SlidersHorizontal } from 'lucide-react';
import { MODES, MODES_BY_ID, getModeIcon } from './registry';

export default function ModeSwitcher({
  activeMode = 'core',
  enabledModes = ['core'],
  onSelectMode,
  onOpenManageModes,
  religiousSummary = null,
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  const currentMode = MODES_BY_ID[activeMode] || MODES_BY_ID.core;
  const CurrentIcon = getModeIcon(currentMode.id);

  const availableEnabledModes = MODES.filter(
    (m) => m.available && (m.alwaysEnabled || enabledModes.includes(m.id)),
  );
  const hasUnenabledAvailable = MODES.some(
    (m) => m.available && !m.alwaysEnabled && !enabledModes.includes(m.id),
  );
  const unenabledReadyCount = MODES.filter(
    (m) => m.available && !m.alwaysEnabled && !enabledModes.includes(m.id),
  ).length;

  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = (event) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleSelect = (modeId) => {
    setOpen(false);
    onSelectMode?.(modeId);
  };

  return (
    <div className="mode-switcher" ref={wrapRef}>
      <button
        type="button"
        className={`mode-switcher-trigger${open ? ' is-open' : ''}${
          currentMode.id === 'religious' ? ' is-religious' : ''
        }`}
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Current mode: ${currentMode.name}. Click to switch mode.`}
      >
        <span className={`mode-switcher-icon mode-badge--${currentMode.accent}`} aria-hidden="true">
          <CurrentIcon size={15} />
        </span>
        <span className="mode-switcher-copy">
          <span className="mode-switcher-label">{currentMode.name}</span>
          <span className="mode-switcher-sub">{currentMode.subtitle}</span>
        </span>
        <ChevronDown
          size={15}
          className={`mode-switcher-chevron${open ? ' is-open' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div className="mode-switcher-menu" role="menu" aria-label="Switch workspace mode">
          <div className="mode-switcher-menu-heading">Active Modes</div>
          {availableEnabledModes.map((mode) => {
            const Icon = getModeIcon(mode.id);
            const isActive = mode.id === currentMode.id;
            const statusText =
              mode.id === 'religious' && religiousSummary
                ? `${religiousSummary.completedCount}/5`
                : null;

            return (
              <button
                key={mode.id}
                type="button"
                role="menuitemradio"
                aria-checked={isActive}
                className={`mode-switcher-item${isActive ? ' is-active' : ''}`}
                onClick={() => handleSelect(mode.id)}
              >
                <span className={`mode-switcher-item-icon mode-badge--${mode.accent}`} aria-hidden="true">
                  <Icon size={14} />
                </span>
                <span className="mode-switcher-item-copy">
                  <span className="mode-switcher-item-name">{mode.name}</span>
                  <span className="mode-switcher-item-sub">{mode.subtitle}</span>
                </span>
                {statusText && (
                  <span className="mode-switcher-status-pill" title="Prayers logged today">
                    {statusText}
                  </span>
                )}
                {isActive && <Check size={14} className="mode-switcher-check" aria-hidden="true" />}
              </button>
            );
          })}

          <div className="mode-switcher-divider" role="separator" />

          <button
            type="button"
            role="menuitem"
            className="mode-switcher-manage-btn"
            onClick={() => {
              setOpen(false);
              onOpenManageModes?.();
            }}
          >
            <SlidersHorizontal size={14} aria-hidden="true" />
            <span>Manage Modes…</span>
            {hasUnenabledAvailable && (
              <span className="mode-ready-pill">{unenabledReadyCount} ready</span>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
