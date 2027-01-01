import { useEffect, useState } from 'react';
import { Check, ShieldAlert, Trash2, User, Users, X } from 'lucide-react';
import { useNativeDialog } from '../../hooks/useNativeDialog';
import RakatEditorPanel from './components/RakatEditorPanel';
import {
  SHARIAH_EXCUSE_REASONS,
  formatFriendlyDate,
  isFridayISO,
  normalizeRakats,
} from './prayerTimes';

const STATUS_LABELS = {
  on_time: 'On Time',
  qada: 'Qada',
  excused: 'Excused',
  missed: 'Missed',
};

const VALID_EXCUSE_LABELS = new Set(SHARIAH_EXCUSE_REASONS.map((r) => r.label));

export default function PrayerStatusPickerModal({
  isOpen,
  dateISO = '',
  prayerId = '',
  prayerLabel = '',
  prayerArabic = '',
  isJumuah = false,
  currentStatus = null,
  currentExcuseNote = '',
  currentRakats = null,
  currentInJamaat = false,
  onSelectStatus,
  onCancel,
  onClose,
}) {
  const handleClose = onCancel || onClose;
  const [selectedStatus, setSelectedStatus] = useState(currentStatus);
  const [selectedExcuseReason, setSelectedExcuseReason] = useState('');
  const [rakatsDraft, setRakatsDraft] = useState(() => normalizeRakats(currentRakats));
  const [inJamaatDraft, setInJamaatDraft] = useState(
    () => currentStatus === 'on_time' && Boolean(currentInJamaat),
  );

  const dialogRef = useNativeDialog({
    isOpen,
    onClose: () => handleClose?.(),
    allowLightDismiss: true,
  });

  useEffect(() => {
    if (isOpen) {
      setSelectedStatus(currentStatus || null);
      const matched = VALID_EXCUSE_LABELS.has(currentExcuseNote) ? currentExcuseNote : '';
      setSelectedExcuseReason(matched);
      setRakatsDraft(normalizeRakats(currentRakats));
      setInJamaatDraft(currentStatus === 'on_time' && Boolean(currentInJamaat));
    }
  }, [isOpen, currentStatus, currentExcuseNote, currentRakats, currentInJamaat]);

  const handleSave = () => {
    if (!selectedStatus) return;
    if (selectedStatus === 'excused') {
      if (!selectedExcuseReason) return;
      onSelectStatus?.(
        'excused',
        selectedExcuseReason,
        { fard: null, sunnah: null, nafl: null, witr: null },
        false,
      );
      return;
    }
    if (selectedStatus === 'missed') {
      onSelectStatus?.(
        'missed',
        '',
        { fard: null, sunnah: null, nafl: null, witr: null },
        false,
      );
      return;
    }
    onSelectStatus?.(
      selectedStatus,
      '',
      rakatsDraft,
      selectedStatus === 'on_time' ? inJamaatDraft : false,
    );
  };

  const canShowRakats = selectedStatus === 'on_time' || selectedStatus === 'qada';
  const effectiveIsJumuah = Boolean(
    isJumuah || (prayerId === 'dhuhr' && isFridayISO(dateISO)),
  );
  const displayLabel = effectiveIsJumuah ? "Jumu'ah" : prayerLabel;
  const displayArabic = effectiveIsJumuah ? 'الجمعة' : prayerArabic;
  const saveDisabled =
    !selectedStatus || (selectedStatus === 'excused' && !selectedExcuseReason);

  return (
    <dialog
      ref={dialogRef}
      className="modes-dialog rel-modal-dialog"
      aria-labelledby="status-picker-title"
      closedby="any"
      onClose={() => handleClose?.()}
    >
      <div className="modes-dialog-shell">
        <header className="modes-dialog-header">
          <div className="modes-dialog-title-wrap">
            <h2 id="status-picker-title" className="modes-dialog-title rel-modal-title-row">
              <span>{displayLabel}</span>
              {displayArabic && (
                <span className="arabic-text prayer-row-arabic" dir="rtl" lang="ar">
                  {displayArabic}
                </span>
              )}
              {effectiveIsJumuah && <span className="tc-inline-tag is-active">Friday</span>}
              {currentStatus && (
                <span className={`prayer-state-badge is-${currentStatus}`}>
                  {STATUS_LABELS[currentStatus] || currentStatus}
                </span>
              )}
            </h2>
            <p className="modes-dialog-subtitle">
              {formatFriendlyDate(dateISO)} · Update status and optional{' '}
              {prayerId === 'isha' ? 'Fard, Sunnah, Nafl & Witr' : 'Fard, Sunnah & Nafl'} rakats.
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
                selectedStatus === 'on_time' ? ' is-selected' : ''
              }`}
              aria-pressed={selectedStatus === 'on_time'}
              onClick={() => setSelectedStatus('on_time')}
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
                selectedStatus === 'qada' ? ' is-selected' : ''
              }`}
              aria-pressed={selectedStatus === 'qada'}
              onClick={() => {
                setSelectedStatus('qada');
                setInJamaatDraft(false);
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
                selectedStatus === 'excused' ? ' is-selected' : ''
              }`}
              aria-pressed={selectedStatus === 'excused'}
              onClick={() => setSelectedStatus('excused')}
            >
              <span className="status-picker-icon">E</span>
              <span className="status-picker-copy">
                <strong>Excused</strong>
                <small>Shar&apos;i exemption (no Qada)</small>
              </span>
            </button>

            <button
              type="button"
              className={`status-picker-btn is-missed${
                selectedStatus === 'missed' ? ' is-selected' : ''
              }`}
              aria-pressed={selectedStatus === 'missed'}
              onClick={() => {
                setSelectedStatus('missed');
                setInJamaatDraft(false);
              }}
            >
              <span className="status-picker-icon">M</span>
              <span className="status-picker-copy">
                <strong>Missed (Owed)</strong>
                <small>Adds to Qada queue</small>
              </span>
            </button>
          </div>

          {canShowRakats && (() => {
            const isQada = selectedStatus === 'qada';
            const jamaatChecked = selectedStatus === 'on_time' && inJamaatDraft;
            return (
              <>
                <div className={`picker-jamaat-row${isQada ? ' is-disabled' : ''}`}>
                  <div className="picker-jamaat-copy">
                    <Users size={14} className="picker-jamaat-icon" aria-hidden="true" />
                    <div>
                      <span className="picker-jamaat-title">Congregation</span>
                      <small className="picker-jamaat-sub">
                        {isQada
                          ? 'Qada prayers are offered solo'
                          : 'Choose whether you prayed solo or in congregation'}
                      </small>
                    </div>
                  </div>
                  <div
                    className="picker-congregation-seg"
                    role="group"
                    aria-label="Congregation mode"
                  >
                    <button
                      type="button"
                      className={`picker-seg-btn${!jamaatChecked ? ' is-active is-solo' : ''}`}
                      aria-pressed={!jamaatChecked}
                      onClick={() => setInJamaatDraft(false)}
                    >
                      <User size={12} aria-hidden="true" />
                      <span>Solo</span>
                    </button>
                    <button
                      type="button"
                      disabled={isQada}
                      className={`picker-seg-btn${jamaatChecked ? ' is-active is-jamaat' : ''}`}
                      aria-pressed={jamaatChecked}
                      onClick={() => {
                        if (!isQada) setInJamaatDraft(true);
                      }}
                    >
                      <Users size={12} aria-hidden="true" />
                      <span>In Jama&apos;at</span>
                    </button>
                  </div>
                </div>

                <RakatEditorPanel
                  prayerId={prayerId}
                  prayerLabel={displayLabel}
                  isJumuah={effectiveIsJumuah}
                  value={rakatsDraft}
                  onChange={setRakatsDraft}
                  idPrefix="picker-rakat"
                />
              </>
            );
          })()}

          {selectedStatus === 'excused' && (
            <div className="status-picker-excuse-form">
              <div className="status-picker-excuse-head">
                <ShieldAlert size={14} className="shariah-excuse-icon" aria-hidden="true" />
                <span>Select a valid Shar&apos;i exemption for {prayerLabel}</span>
              </div>

              <div className="shariah-excuse-list" role="radiogroup" aria-label="Valid Shar'i exemptions">
                {SHARIAH_EXCUSE_REASONS.map((reason) => {
                  const active = selectedExcuseReason === reason.label;
                  return (
                    <button
                      key={reason.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={`shariah-excuse-option${active ? ' is-selected' : ''}`}
                      onClick={() => setSelectedExcuseReason(reason.label)}
                    >
                      <span className="shariah-excuse-radio" aria-hidden="true">
                        {active && <span className="shariah-excuse-radio-dot" />}
                      </span>
                      <span className="shariah-excuse-copy">
                        <strong>{reason.label}</strong>
                        <small>{reason.detail}</small>
                      </span>
                    </button>
                  );
                })}
              </div>

              <p className="shariah-excuse-note">
                Only Shar&apos;i exemptions where Salah is waived and no Qada is owed. If you
                overslept, forgot, or missed the waqt, choose <strong>Missed (Owed)</strong> or{' '}
                <strong>Qada</strong> instead.
              </p>
            </div>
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
            {selectedStatus && (
              <button
                type="button"
                className="btn rel-btn-primary btn-sm"
                disabled={saveDisabled}
                onClick={handleSave}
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
