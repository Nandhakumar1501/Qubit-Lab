import React, { useRef, useState } from 'react';
import {
  DecodedExperiment,
  MAX_IMPORT_FILE_BYTES,
  parseExperimentJson,
  validateAndDecodeObject,
} from '../persistence/experimentCodec';
import { SavedExperimentRecord } from '../persistence/storage';
import { CircuitModel } from '../state/circuitStore';
import { CompareModel } from '../state/compareStore';

export interface SavedScreenProps {
  savedItems: SavedExperimentRecord[];
  storageWarning: string | null;
  lastDeleted: SavedExperimentRecord | null;
  onSaveLab: (name: string) => void;
  onSaveCompare: (name: string) => void;
  onOpenRecord: (decoded: Extract<DecodedExperiment, { ok: true }>) => void;
  onRenameRecord: (id: string, newName: string) => void;
  onDuplicateRecord: (id: string) => void;
  onDeleteRecord: (id: string) => void;
  onUndoDelete: () => void;
  onImportDecoded: (decoded: Extract<DecodedExperiment, { ok: true }>, name: string) => void;
  currentLab: CircuitModel;
  currentCompare: CompareModel;
}

export function triggerJsonDownload(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const SavedScreen: React.FC<SavedScreenProps> = ({
  savedItems,
  storageWarning,
  lastDeleted,
  onSaveLab,
  onSaveCompare,
  onOpenRecord,
  onRenameRecord,
  onDuplicateRecord,
  onDeleteRecord,
  onUndoDelete,
  onImportDecoded,
  currentLab,
  currentCompare,
}) => {
  const [nameInput, setNameInput] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSaveLabSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveLab(nameInput || currentLab.title || 'Lab Experiment');
    setNameInput('');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError(null);
    setImportSuccess(null);

    if (file.size > MAX_IMPORT_FILE_BYTES) {
      setImportError(
        `File exceeds ${MAX_IMPORT_FILE_BYTES.toLocaleString()} bytes limit and was rejected before parsing.`
      );
      return;
    }

    try {
      const text = await file.text();
      const decoded = parseExperimentJson(text);
      if (!decoded.ok) {
        setImportError(decoded.error);
        return;
      }
      onImportDecoded(decoded, decoded.title);
      setImportSuccess(`Imported "${decoded.title}" (${decoded.kind}) into Saved experiments.`);
    } catch {
      setImportError('Failed to read the selected file.');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <section className="panel" aria-labelledby="saved-heading">
        <div className="panel-header">
          <div>
            <h1 id="saved-heading" className="panel-title">
              Saved Experiments &amp; JSON Import/Export
            </h1>
            <p style={{ margin: '0.2rem 0 0', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
              Stored locally in your browser—no account required.
            </p>
          </div>
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="sr-only"
              aria-label="Import experiment JSON file"
              onChange={handleFileChange}
            />
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => fileInputRef.current?.click()}
            >
              Import JSON
            </button>
          </div>
        </div>

        <form
          onSubmit={handleSaveLabSubmit}
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.5rem',
            alignItems: 'flex-end',
            padding: '0.85rem',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--bg-panel-subtle)',
            border: 'var(--border-width) solid var(--border-subtle)',
          }}
        >
          <label style={{ flex: '1 1 210px', display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.86rem' }}>
            <span>Experiment Name</span>
            <input
              type="text"
              value={nameInput}
              maxLength={100}
              placeholder="e.g. Hadamard interference test"
              onChange={(e) => setNameInput(e.target.value)}
              style={{
                minHeight: 44,
                padding: '0 0.6rem',
                borderRadius: 'var(--radius-sm)',
                border: 'var(--border-width) solid var(--border-strong)',
                background: 'var(--bg-control)',
              }}
            />
          </label>
          <button type="submit" className="btn btn-primary">
            Save Current Lab ({currentLab.gates.length} gates)
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              onSaveCompare(
                nameInput ||
                  (currentCompare.isFeaturedDemo
                    ? 'Same probabilities, different states'
                    : 'Comparison Experiment')
              );
              setNameInput('');
            }}
          >
            Save Current Compare ({currentCompare.gatesA.length}/{currentCompare.gatesB.length})
          </button>
        </form>

        {storageWarning && (
          <div className="alert alert-warning" role="status" style={{ marginTop: '0.75rem' }}>
            {storageWarning}
          </div>
        )}
        {importError && (
          <div className="alert alert-error" role="alert" style={{ marginTop: '0.75rem' }}>
            {importError}
          </div>
        )}
        {importSuccess && (
          <div className="alert alert-success" role="status" style={{ marginTop: '0.75rem' }}>
            {importSuccess}
          </div>
        )}
        {lastDeleted && (
          <div
            className="alert alert-info"
            role="status"
            style={{
              marginTop: '0.75rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.5rem',
            }}
          >
            <span>Deleted “{lastDeleted.name}”.</span>
            <button type="button" className="btn btn-sm" onClick={onUndoDelete}>
              Undo Delete
            </button>
          </div>
        )}
      </section>

      <section className="panel" aria-labelledby="saved-list-heading">
        <h2 id="saved-list-heading" className="panel-title" style={{ marginBottom: '0.75rem' }}>
          Your Saved Experiments ({savedItems.length})
        </h2>

        {savedItems.length === 0 ? (
          <div
            style={{
              padding: '1.25rem',
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg-panel-subtle)',
              color: 'var(--text-muted)',
              textAlign: 'center',
            }}
          >
            No saved experiments yet. Save your current Lab circuit or Compare workspace above, or
            import a Qubit Lab JSON file.
          </div>
        ) : (
          <ul
            style={{
              listStyle: 'none',
              margin: 0,
              padding: 0,
              display: 'flex',
              flexDirection: 'column',
              gap: '0.65rem',
            }}
          >
            {savedItems.map((rec) => {
              const isRenaming = renamingId === rec.id;
              const summaryText =
                rec.payload.kind === 'compare'
                  ? `Compare • A: ${rec.payload.gatesA.length} gates, B: ${rec.payload.gatesB.length} gates`
                  : `Lab Circuit • ${rec.payload.gates.length} gates • Step ${rec.payload.step}`;

              return (
                <li
                  key={rec.id}
                  style={{
                    padding: '0.85rem',
                    borderRadius: 'var(--radius-md)',
                    border: 'var(--border-width) solid var(--border-subtle)',
                    background: 'var(--bg-panel-subtle)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.75rem',
                  }}
                >
                  <div style={{ minWidth: 0, flex: '1 1 220px' }}>
                    {isRenaming ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          onRenameRecord(rec.id, renameText);
                          setRenamingId(null);
                        }}
                        style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}
                      >
                        <input
                          type="text"
                          value={renameText}
                          maxLength={100}
                          aria-label={`New name for ${rec.name}`}
                          onChange={(e) => setRenameText(e.target.value)}
                          style={{
                            minHeight: 40,
                            padding: '0 0.5rem',
                            borderRadius: 'var(--radius-sm)',
                            border: 'var(--border-width) solid var(--border-strong)',
                            background: 'var(--bg-control)',
                          }}
                        />
                        <button type="submit" className="btn btn-primary btn-sm">
                          Save Name
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => setRenamingId(null)}
                        >
                          Cancel
                        </button>
                      </form>
                    ) : (
                      <>
                        <div style={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{rec.name}</div>
                        <div className="mono" style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                          {summaryText}
                        </div>
                      </>
                    )}
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        const decoded = validateAndDecodeObject(rec.payload);
                        if (decoded.ok) onOpenRecord(decoded);
                      }}
                    >
                      Open
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => {
                        setRenamingId(rec.id);
                        setRenameText(rec.name);
                      }}
                    >
                      Rename
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onDuplicateRecord(rec.id)}
                    >
                      Duplicate
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => {
                        const safeSlug = rec.name
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, '-')
                          .replace(/(^-|-$)/g, '');
                        triggerJsonDownload(`${safeSlug || 'qubit-lab'}.json`, rec.payload);
                      }}
                    >
                      Export JSON
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      aria-label={`Delete ${rec.name}`}
                      onClick={() => onDeleteRecord(rec.id)}
                    >
                      Delete
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
};
