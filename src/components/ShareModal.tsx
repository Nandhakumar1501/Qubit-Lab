import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  SerializedExperimentV1,
  encodeShareUrl,
} from '../persistence/experimentCodec';
import { triggerJsonDownload } from './SavedScreen';

export interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  payload: SerializedExperimentV1;
  titleLabel: string;
}

export const ShareModal: React.FC<ShareModalProps> = ({
  isOpen,
  onClose,
  payload,
  titleLabel,
}) => {
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle');

  const shareResult = useMemo(() => {
    const base =
      typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}`
        : 'https://qubitlab.local/';
    return encodeShareUrl(payload, base);
  }, [payload]);

  useEffect(() => {
    if (!isOpen) return;
    setCopyStatus('idle');
    closeBtnRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCopy = async () => {
    if (!shareResult.ok) return;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(shareResult.url);
        setCopyStatus('copied');
        return;
      }
      throw new Error('Clipboard API unavailable');
    } catch {
      setCopyStatus('failed');
      inputRef.current?.select();
    }
  };

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-dialog-title"
      >
        <div className="panel-header">
          <h2 id="share-dialog-title" className="panel-title">
            Share {titleLabel}
          </h2>
          <button
            ref={closeBtnRef}
            type="button"
            className="btn btn-sm"
            onClick={onClose}
            aria-label="Close Share dialog"
          >
            Close
          </button>
        </div>

        <p style={{ margin: '0 0 0.75rem', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
          Share links encode your initial preparation, gate sequence, and selected step directly in
          the URL fragment—no backend or sign-in required.
        </p>

        {shareResult.ok ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.86rem' }}>
              <span>Versioned share URL ({shareResult.url.length} / 4,000 chars)</span>
              <input
                ref={inputRef}
                type="text"
                readOnly
                value={shareResult.url}
                onFocus={(e) => e.currentTarget.select()}
                className="mono"
                style={{
                  minHeight: 44,
                  padding: '0 0.6rem',
                  borderRadius: 'var(--radius-sm)',
                  border: 'var(--border-width) solid var(--border-strong)',
                  background: 'var(--bg-panel-subtle)',
                  fontSize: '0.84rem',
                }}
              />
            </label>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
              <button type="button" className="btn btn-primary" onClick={handleCopy}>
                Copy Share Link
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => triggerJsonDownload('qubit-lab-experiment.json', payload)}
              >
                Export JSON
              </button>
            </div>

            {copyStatus === 'copied' && (
              <div className="alert alert-success" role="status">
                Share link copied to clipboard!
              </div>
            )}
            {copyStatus === 'failed' && (
              <div className="alert alert-warning" role="status">
                Automatic clipboard copy is unavailable here. The URL is selected above—press{' '}
                <kbd className="mono">Ctrl+C</kbd> (or <kbd className="mono">Cmd+C</kbd>) to copy,
                or export JSON.
              </div>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div className="alert alert-warning" role="status">
              {shareResult.error}
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => triggerJsonDownload('qubit-lab-experiment.json', payload)}
            >
              Download JSON Experiment
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
