import React, { useEffect, useRef } from 'react';
import { ResolvedTheme, THEME_OPTIONS, ThemeChoice } from '../types/appearance';

export interface AppearanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  themeChoice: ThemeChoice;
  resolvedTheme: ResolvedTheme;
  onChangeTheme: (theme: ThemeChoice) => void;
  reducedMotionPref: boolean;
  osReducedMotion: boolean;
  onChangeReducedMotion: (reduced: boolean) => void;
  storageWarning: string | null;
  returnFocusTo?: React.RefObject<HTMLButtonElement>;
}

export const AppearanceModal: React.FC<AppearanceModalProps> = ({
  isOpen,
  onClose,
  themeChoice,
  resolvedTheme,
  onChangeTheme,
  reducedMotionPref,
  osReducedMotion,
  onChangeReducedMotion,
  storageWarning,
  returnFocusTo,
}) => {
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    closeBtnRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      returnFocusTo?.current?.focus();
    };
  }, [isOpen, onClose, returnFocusTo]);

  if (!isOpen) return null;

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="appearance-dialog-title"
      >
        <div className="panel-header">
          <h2 id="appearance-dialog-title" className="panel-title">
            Appearance &amp; Quick Help
          </h2>
          <button
            ref={closeBtnRef}
            type="button"
            className="btn btn-sm"
            onClick={onClose}
            aria-label="Close Appearance and Quick Help dialog"
          >
            Close
          </button>
        </div>

        <section aria-labelledby="theme-section-heading" style={{ marginBottom: '1.25rem' }}>
          <h3 id="theme-section-heading" className="section-label">
            Color Theme (Active: {resolvedTheme})
          </h3>
          <div className="theme-grid" role="radiogroup" aria-labelledby="theme-section-heading">
            {THEME_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={themeChoice === opt.id}
                className="theme-option"
                onClick={() => onChangeTheme(opt.id)}
              >
                <span style={{ fontWeight: 700 }}>{opt.label}</span>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  {opt.description}
                </span>
              </button>
            ))}
          </div>
        </section>

        <section aria-labelledby="motion-section-heading" style={{ marginBottom: '1.25rem' }}>
          <h3 id="motion-section-heading" className="section-label">
            Motion &amp; Accessibility
          </h3>
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.6rem',
              minHeight: 44,
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={reducedMotionPref}
              onChange={(e) => onChangeReducedMotion(e.target.checked)}
              style={{ width: 20, height: 20 }}
            />
            <span>
              <strong>Reduce motion</strong> (disables gate transition animations and camera glide)
            </span>
          </label>
          {osReducedMotion && (
            <p style={{ margin: '0.25rem 0 0', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Your operating system also requests reduced motion, which Qubit Lab honors automatically.
            </p>
          )}
          {storageWarning && (
            <div className="alert alert-warning" role="status" style={{ marginTop: '0.75rem' }}>
              {storageWarning}
            </div>
          )}
        </section>

        <section aria-labelledby="quick-help-heading">
          <h3 id="quick-help-heading" className="section-label">
            Quick Guide
          </h3>
          <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
            <li>
              <strong>Bloch sphere:</strong> North pole <code className="mono">|0⟩</code> is{' '}
              <code className="mono">(0, 0, +1)</code>; South pole{' '}
              <code className="mono">|1⟩</code> is <code className="mono">(0, 0, −1)</code>.
            </li>
            <li>
              <strong>Gates apply left-to-right:</strong> Click any step in the timeline to inspect its
              state, or press a gate to insert after the selected step.
            </li>
            <li>
              <strong>2D vs 3D:</strong> Switch between 3D and dual-plane 2D projections anytime;
              your circuit and selected step always stay intact.
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
};
