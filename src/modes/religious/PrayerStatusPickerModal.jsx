import { useEffect, useRef, useState } from 'react';
import { Check, PenLine, ShieldAlert, Sparkles, Trash2, Users, X } from 'lucide-react';
import NumericStepper from './NumericStepper';
import {
  EXCUSE_QUICK_REASON_GROUPS,
  PRAYER_RAKAT_PRESETS,
  getTotalRakats,
  hasLoggedRakats,
  normalizeRakats,
} from './prayerTimes';

const STATUS_LABELS = {
  on_time: 'On Time',
  qada: 'Qada',
  excused: 'Excused',
};

export default function PrayerStatusPickerModal({
  isOpen,
  dateISO = '',
  prayerId = '',
  prayerLabel = '',
  prayerArabic = '',
  currentStatus = null,
  currentExcuseNote = '',
  currentRakats = null,
  currentInJamaat = false,
  onSelectStatus,
  onCancel,
}) {
  const dialogRef = useRef(null);
  const [selectedStatus, setSelectedStatus] = useState(currentStatus);
  const [showExcuseForm, setShowExcuseForm] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [rakatsDraft, setRakatsDraft] = useState(() => normalizeRakats(currentRakats));
  const [editingRakats, setEditingRakats] = useState(false);
  const [inJamaatDraft, setInJamaatDraft] = useState(
    () => currentStatus === 'on_time' && Boolean(currentInJamaat),
  );

  const preset = PRAYER_RAKAT_PRESETS[prayerId] || { fard: 2, sunnah: 2, nafl: 0, label: '2 Fard · 2 Sunnah' };
  const initialNormalized = normalizeRakats(currentRakats);
  const hasSavedRakats = hasLoggedRakats(initialNormalized);
  const draftHasRakats = hasLoggedRakats(rakatsDraft);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      setSelectedStatus(currentStatus || null);
      setShowExcuseForm(false);
      setNote(currentExcuseNote || '');
      setError('');
      setRakatsDraft(normalizeRakats(currentRakats));
      setEditingRakats(false);
      setInJamaatDraft(currentStatus === 'on_time' && Boolean(currentInJamaat));
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen, currentStatus, currentExcuseNote, currentRakats, currentInJamaat]);

  // Light-dismiss fallback for browsers without <dialog closedby="any">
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
      if (pressedOutside && isOutside(event)) {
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
  }, []);

  const handleSaveExcused = (event) => {
    event.preventDefault();
    const cleaned = note.trim();
    if (cleaned.length < 3) {
      setError('Please write a short reason (at least 3 characters) to mark as Excused.');
      return;
    }
    onSelectStatus?.('excused', cleaned, { fard: null, sunnah: null, nafl: null }, false);
  };

  const handleSaveNormal = () => {
    if (!selectedStatus || selectedStatus === 'excused') return;
    onSelectStatus?.(
      selectedStatus,
      '',
      rakatsDraft,
      selectedStatus === 'on_time' ? inJamaatDraft : false,
    );
  };

  const canShowRakats = selectedStatus === 'on_time' || selectedStatus === 'qada';
  const showDisplayBreakdown =
    canShowRakats && !editingRakats && draftHasRakats && !showExcuseForm;

  return (
    <dialog
      ref={dialogRef}
      className="modes-dialog rel-modal-dialog"
      aria-labelledby="status-picker-title"
      closedby="any"
      onClose={() => onCancel?.()}
    >
      <div className="modes-dialog-shell">
        <header className="modes-dialog-header">
          <div className="modes-dialog-title-wrap">
            <h1 id="status-picker-title" className="modes-dialog-title rel-modal-title-row">
              <span>{prayerLabel}</span>
              {prayerArabic && (
                <span className="arabic-text prayer-row-arabic" dir="rtl" lang="ar">
                  {prayerArabic}
                </span>
              )}
              {currentStatus && (
                <span className={`prayer-state-badge is-${currentStatus}`}>
                  {STATUS_LABELS[currentStatus] || currentStatus}
                </span>
              )}
            </h1>
            <p className="modes-dialog-subtitle">
              {dateISO} · Choose status directly and view or edit optional Fard, Sunnah &amp; Nafl rakats.
            </p>
          </div>
          <button
            type="button"
            className="card-icon-btn"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close status picker"
            autoFocus
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className="modes-dialog-body">
          <div className="status-picker-grid" role="group" aria-label="Select prayer status">
            <button
              type="button"
              className={`status-picker-btn is-on_time${
                selectedStatus === 'on_time' && !showExcuseForm ? ' is-selected' : ''
              }`}
              aria-pressed={selectedStatus === 'on_time' && !showExcuseForm}
              onClick={() => {
                setSelectedStatus('on_time');
                setShowExcuseForm(false);
                setError('');
              }}
            >
              <span className="status-picker-icon">
                <Check size={16} strokeWidth={2.8} aria-hidden="true" />
              </span>
              <span className="status-picker-copy">
                <strong>On Time</strong>
                <small>Offered within its waqt</small>
              </span>
            </button>

            <button
              type="button"
              className={`status-picker-btn is-qada${
                selectedStatus === 'qada' && !showExcuseForm ? ' is-selected' : ''
              }`}
              aria-pressed={selectedStatus === 'qada' && !showExcuseForm}
              onClick={() => {
                setSelectedStatus('qada');
                setInJamaatDraft(false);
                setShowExcuseForm(false);
                setError('');
              }}
            >
              <span className="status-picker-icon">Q</span>
              <span className="status-picker-copy">
                <strong>Qada</strong>
                <small>Made up after waqt</small>
              </span>
            </button>

            <button
              type="button"
              className={`status-picker-btn is-excused${
                selectedStatus === 'excused' || showExcuseForm ? ' is-selected' : ''
              }`}
              aria-pressed={selectedStatus === 'excused' || showExcuseForm}
              onClick={() => {
                setSelectedStatus('excused');
                setShowExcuseForm(true);
                setEditingRakats(false);
                setError('');
              }}
            >
              <span className="status-picker-icon">E</span>
              <span className="status-picker-copy">
                <strong>Excused</strong>
                <small>Requires a short note</small>
              </span>
            </button>
          </div>

          {canShowRakats && !showExcuseForm && (() => {
            const isQada = selectedStatus === 'qada';
            const jamaatChecked = selectedStatus === 'on_time' && inJamaatDraft;
            return (
              <>
                <div className={`picker-jamaat-row${isQada ? ' is-disabled' : ''}`}>
                  <div className="picker-jamaat-copy">
                    <Users size={14} className="picker-jamaat-icon" aria-hidden="true" />
                    <div>
                      <span className="picker-jamaat-title">Prayed in Jama&apos;at</span>
                      <small className="picker-jamaat-sub">
                        {isQada
                          ? "Qada prayers are prayed solo — Jama'at is disabled"
                          : 'Mosque or group congregation (optional)'}
                      </small>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    disabled={isQada}
                    aria-checked={jamaatChecked}
                    className={`jamaat-toggle-btn${jamaatChecked ? ' is-active' : ''}`}
                    title={
                      isQada
                        ? "Qada prayers are prayed solo (Jama'at disabled)"
                        : undefined
                    }
                    onClick={() => {
                      if (isQada) return;
                      setInJamaatDraft((prev) => !prev);
                    }}
                  >
                    {isQada ? (
                      <span>Solo (Qada)</span>
                    ) : jamaatChecked ? (
                      <>
                        <Check size={12} strokeWidth={2.8} aria-hidden="true" />
                        <span>In Jama&apos;at</span>
                      </>
                    ) : (
                      <span>No (Solo)</span>
                    )}
                  </button>
                </div>

                <div className="picker-rakat-section">
              <div className="picker-rakat-head">
                <span className="picker-rakat-title">Rakats Performed (Optional)</span>
                {showDisplayBreakdown ? (
                  <button
                    type="button"
                    className="guidance-note-btn"
                    onClick={() => setEditingRakats(true)}
                  >
                    <PenLine size={12} aria-hidden="true" />
                    <span>Edit Rakats</span>
                  </button>
                ) : !editingRakats ? (
                  <div className="picker-rakat-quick-row">
                    <button
                      type="button"
                      className="rel-quick-chip"
                      onClick={() => {
                        setRakatsDraft({
                          fard: preset.fard,
                          sunnah: preset.sunnah,
                          nafl: preset.nafl,
                        });
                      }}
                    >
                      <Sparkles size={11} aria-hidden="true" />
                      <span>Use standard: {preset.label}</span>
                    </button>
                    <button
                      type="button"
                      className="guidance-note-btn"
                      onClick={() => {
                        if (!draftHasRakats) {
                          setRakatsDraft({
                            fard: preset.fard,
                            sunnah: preset.sunnah,
                            nafl: preset.nafl,
                          });
                        }
                        setEditingRakats(true);
                      }}
                    >
                      <span>{hasSavedRakats ? 'Edit Rakats' : '+ Log Rakats'}</span>
                    </button>
                  </div>
                ) : null}
              </div>

              {showDisplayBreakdown && (
                <div className="picker-rakat-summary" aria-label="Logged rakats breakdown">
                  <div className="picker-rakat-tile is-fard">
                    <span className="picker-rakat-tile-label">Fard</span>
                    <strong className="picker-rakat-tile-val">{rakatsDraft.fard ?? 0}</strong>
                  </div>
                  <div className="picker-rakat-tile is-sunnah">
                    <span className="picker-rakat-tile-label">Sunnah</span>
                    <strong className="picker-rakat-tile-val">{rakatsDraft.sunnah ?? 0}</strong>
                  </div>
                  <div className="picker-rakat-tile is-nafl">
                    <span className="picker-rakat-tile-label">Nafl</span>
                    <strong className="picker-rakat-tile-val">{rakatsDraft.nafl ?? 0}</strong>
                  </div>
                  <div className="picker-rakat-tile is-total">
                    <span className="picker-rakat-tile-label">Total</span>
                    <strong className="picker-rakat-tile-val">{getTotalRakats(rakatsDraft)}</strong>
                  </div>
                </div>
              )}

              {!showDisplayBreakdown && !editingRakats && (
                <p className="picker-rakat-empty">
                  No rakats logged for this prayer yet. You can save the status as-is or optionally
                  record Fard, Sunnah, and Nafl counts.
                </p>
              )}

              {editingRakats && (
                <div className="prayer-rakat-editor picker-rakat-editor">
                  <div className="rakat-editor-grid">
                    <div className="rakat-editor-field">
                      <label htmlFor="picker-rakat-fard">Fard</label>
                      <NumericStepper
                        id="picker-rakat-fard"
                        value={rakatsDraft.fard ?? 0}
                        min={0}
                        max={20}
                        compact
                        ariaLabel={`${prayerLabel} Fard rakats`}
                        onChange={(val) => setRakatsDraft((prev) => ({ ...prev, fard: val }))}
                      />
                    </div>
                    <div className="rakat-editor-field">
                      <label htmlFor="picker-rakat-sunnah">Sunnah</label>
                      <NumericStepper
                        id="picker-rakat-sunnah"
                        value={rakatsDraft.sunnah ?? 0}
                        min={0}
                        max={30}
                        compact
                        ariaLabel={`${prayerLabel} Sunnah rakats`}
                        onChange={(val) => setRakatsDraft((prev) => ({ ...prev, sunnah: val }))}
                      />
                    </div>
                    <div className="rakat-editor-field">
                      <label htmlFor="picker-rakat-nafl">Nafl</label>
                      <NumericStepper
                        id="picker-rakat-nafl"
                        value={rakatsDraft.nafl ?? 0}
                        min={0}
                        max={50}
                        compact
                        ariaLabel={`${prayerLabel} Nafl rakats`}
                        onChange={(val) => setRakatsDraft((prev) => ({ ...prev, nafl: val }))}
                      />
                    </div>
                  </div>

                  <div className="rakat-editor-actions">
                    <button
                      type="button"
                      className="rel-quick-chip"
                      onClick={() =>
                        setRakatsDraft({
                          fard: preset.fard,
                          sunnah: preset.sunnah,
                          nafl: preset.nafl,
                        })
                      }
                    >
                      Use Standard ({preset.label})
                    </button>
                    <div className="rakat-editor-right">
                      {draftHasRakats && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => {
                            setRakatsDraft({ fard: null, sunnah: null, nafl: null });
                            setEditingRakats(false);
                          }}
                        >
                          Clear Rakats
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setEditingRakats(false)}
                      >
                        Done
                      </button>
                    </div>
                  </div>
                </div>
              )}
              </div>
              </>
            );
          })()}

          {currentStatus === 'excused' && currentExcuseNote && !showExcuseForm && (
            <div className="prayer-excuse-preview-box">
              <span>
                <strong>Saved excuse note:</strong> {currentExcuseNote}
              </span>
              <button
                type="button"
                className="religious-link-btn"
                onClick={() => {
                  setSelectedStatus('excused');
                  setShowExcuseForm(true);
                }}
              >
                Edit note
              </button>
            </div>
          )}

          {showExcuseForm && (
            <form
              id="status-picker-excuse-form"
              className="status-picker-excuse-form"
              onSubmit={handleSaveExcused}
            >
              <div className="status-picker-excuse-head">
                <ShieldAlert size={14} className="religious-accent-icon" aria-hidden="true" />
                <span>Why is {prayerLabel} excused? (Required)</span>
              </div>

              <div className="rel-reason-groups" aria-label="Quick reason suggestions">
                {EXCUSE_QUICK_REASON_GROUPS.map((group) => (
                  <div key={group.id} className="rel-reason-group">
                    <span className="rel-reason-group-label">{group.label}</span>
                    <div className="rel-quick-chips">
                      {group.reasons.map((reason) => (
                        <button
                          key={reason}
                          type="button"
                          className={`rel-quick-chip${note.trim() === reason ? ' is-active' : ''}`}
                          onClick={() => {
                            setNote(reason);
                            setError('');
                          }}
                        >
                          {reason}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <textarea
                className={`field-textarea${error ? ' is-invalid' : ''}`}
                rows={2}
                maxLength={500}
                autoFocus
                value={note}
                onChange={(e) => {
                  setNote(e.target.value);
                  if (error && e.target.value.trim().length >= 3) setError('');
                }}
                placeholder="Write a brief private reason…"
              />
              {error && <p className="form-error">{error}</p>}
              <div className="guidance-reflection-actions">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setShowExcuseForm(false);
                    setSelectedStatus(currentStatus && currentStatus !== 'excused' ? currentStatus : null);
                  }}
                >
                  Back
                </button>
                <button type="submit" className="btn btn-primary btn-sm">
                  Save as Excused
                </button>
              </div>
            </form>
          )}
        </div>

        <footer className="modes-dialog-footer">
          {currentStatus ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm status-picker-clear-btn"
              onClick={() => onSelectStatus?.(null, '', null, false)}
            >
              <Trash2 size={13} aria-hidden="true" />
              <span>Clear Status</span>
            </button>
          ) : (
            <span className="modes-footer-note">Select a status above</span>
          )}
          <div className="settings-unsaved-right-actions">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => dialogRef.current?.close()}
            >
              Cancel
            </button>
            {canShowRakats && !showExcuseForm && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleSaveNormal}
              >
                Save {STATUS_LABELS[selectedStatus]}
              </button>
            )}
          </div>
        </footer>
      </div>
    </dialog>
  );
}
