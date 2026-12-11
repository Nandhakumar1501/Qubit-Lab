import React, { useEffect, useState } from 'react';
import {
  GateOp,
  PrepSpec,
  degToRad,
  formatGateLabel,
  formatPrepLabel,
  isRotationGate,
  radToDeg,
} from '../quantum/engine';
import { MAX_CIRCUIT_GATES } from '../state/circuitStore';

export interface CircuitTimelineProps {
  prep: PrepSpec;
  gates: readonly GateOp[];
  selectedStep: number;
  canUndo: boolean;
  canRedo: boolean;
  isPlaying: boolean;
  onSelectStep: (step: number) => void;
  onUndo: () => void;
  onRedo: () => void;
  onPrev: () => void;
  onNext: () => void;
  onTogglePlay: () => void;
  onReplayFromStart: () => void;
  onClear: () => void;
  onDeleteGate: (index: number) => void;
  onMoveGate: (index: number, direction: -1 | 1) => void;
  onUpdateGateAngle: (index: number, angleRad: number) => void;
}

export const CircuitTimeline: React.FC<CircuitTimelineProps> = ({
  prep,
  gates,
  selectedStep,
  canUndo,
  canRedo,
  isPlaying,
  onSelectStep,
  onUndo,
  onRedo,
  onPrev,
  onNext,
  onTogglePlay,
  onReplayFromStart,
  onClear,
  onDeleteGate,
  onMoveGate,
  onUpdateGateAngle,
}) => {
  const selectedGateIndex = selectedStep > 0 ? selectedStep - 1 : -1;
  const selectedGate = selectedGateIndex >= 0 ? gates[selectedGateIndex] : undefined;

  const [editingAngle, setEditingAngle] = useState('');
  const [angleError, setAngleError] = useState<string | null>(null);

  useEffect(() => {
    setAngleError(null);
    if (selectedGate && isRotationGate(selectedGate.name)) {
      const deg = radToDeg(selectedGate.angleRad ?? 0);
      setEditingAngle(
        Math.abs(deg - Math.round(deg)) < 1e-6 ? String(Math.round(deg)) : deg.toFixed(1)
      );
    } else {
      setEditingAngle('');
    }
  }, [selectedGate?.id, selectedGate?.angleRad]);

  const handleSaveAngle = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedGateIndex < 0 || !selectedGate || !isRotationGate(selectedGate.name)) return;
    const deg = Number(editingAngle);
    if (!Number.isFinite(deg) || Math.abs(deg) > 3600) {
      setAngleError('Angle must be a finite number between −3600° and 3600°.');
      return;
    }
    setAngleError(null);
    onUpdateGateAngle(selectedGateIndex, degToRad(deg));
  };

  return (
    <section className="panel" aria-labelledby="timeline-heading">
      <div className="timeline-toolbar">
        <div>
          <h2 id="timeline-heading" className="panel-title">
            Circuit Timeline
          </h2>
          <p style={{ margin: '0.15rem 0 0', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            <span className="mono tabular">
              Step {selectedStep} of {gates.length}
            </span>
            {gates.length > 0 && selectedStep < gates.length && (
              <span> &bull; Insert after step {selectedStep}</span>
            )}
            <span>
              {' '}
              &bull; {gates.length}/{MAX_CIRCUIT_GATES} ops
            </span>
          </p>
        </div>

        <div className="timeline-actions" role="group" aria-label="Circuit playback and history controls">
          <button type="button" className="btn btn-sm" disabled={!canUndo} onClick={onUndo}>
            Undo
          </button>
          <button type="button" className="btn btn-sm" disabled={!canRedo} onClick={onRedo}>
            Redo
          </button>
          <button
            type="button"
            className="btn btn-sm"
            disabled={selectedStep <= 0}
            onClick={onPrev}
            aria-label="Previous step"
          >
            Prev
          </button>
          <button
            type="button"
            className="btn btn-sm"
            disabled={selectedStep >= gates.length}
            onClick={onNext}
            aria-label="Next step"
          >
            Next
          </button>
          <button
            type="button"
            className={`btn btn-sm ${isPlaying ? 'btn-active' : ''}`}
            disabled={gates.length === 0}
            onClick={onTogglePlay}
            aria-pressed={isPlaying}
          >
            {isPlaying ? 'Pause' : 'Play'}
          </button>
          <button
            type="button"
            className="btn btn-sm"
            disabled={gates.length === 0}
            onClick={onReplayFromStart}
          >
            Replay
          </button>
          <button
            type="button"
            className="btn btn-sm"
            disabled={gates.length === 0}
            onClick={onClear}
          >
            Clear
          </button>
        </div>
      </div>

      <div className="timeline-scroll" tabIndex={0} aria-label="Scrollable circuit gate wire">
        <div className="timeline-wire">
          <button
            type="button"
            className={`btn btn-sm mono ${selectedStep === 0 ? 'btn-active' : ''}`}
            aria-pressed={selectedStep === 0}
            aria-label={`Step 0: Initial state ${formatPrepLabel(prep)}`}
            onClick={() => onSelectStep(0)}
          >
            {formatPrepLabel(prep)}
          </button>

          {gates.length === 0 ? (
            <span className="timeline-empty">Apply a gate to add the first step.</span>
          ) : (
            gates.map((gate, idx) => {
              const stepNum = idx + 1;
              const selected = selectedStep === stepNum;
              return (
                <React.Fragment key={gate.id}>
                  <span aria-hidden="true" style={{ color: 'var(--border-strong)', fontWeight: 700 }}>
                    —
                  </span>
                  <button
                    type="button"
                    className={`btn btn-sm mono gate-chip-enter ${selected ? 'btn-active' : ''}`}
                    aria-pressed={selected}
                    aria-label={`Step ${stepNum}: ${formatGateLabel(gate)}`}
                    onClick={() => onSelectStep(stepNum)}
                  >
                    {formatGateLabel(gate)}
                  </button>
                </React.Fragment>
              );
            })
          )}
        </div>
      </div>

      {selectedGate && (
        <div
          style={{
            marginTop: '0.75rem',
            padding: '0.75rem',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--bg-panel-subtle)',
            border: 'var(--border-width) solid var(--border-subtle)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.6rem',
          }}
          role="region"
          aria-label={`Selected gate Step ${selectedStep} actions`}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' }}>
            <span className="mono" style={{ fontWeight: 700 }}>
              Step {selectedStep}: {formatGateLabel(selectedGate)}
            </span>

            {isRotationGate(selectedGate.name) && (
              <form
                onSubmit={handleSaveAngle}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}
              >
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.85rem' }}>
                  <span>Angle (°):</span>
                  <input
                    type="number"
                    step="any"
                    value={editingAngle}
                    onChange={(e) => setEditingAngle(e.target.value)}
                    aria-label={`Edit ${selectedGate.name} angle in degrees`}
                    className="mono"
                    style={{
                      width: 84,
                      minHeight: 40,
                      padding: '0 0.45rem',
                      borderRadius: 'var(--radius-sm)',
                      border: 'var(--border-width) solid var(--border-strong)',
                      background: 'var(--bg-control)',
                    }}
                  />
                </label>
                <button type="submit" className="btn btn-sm">
                  Update Angle
                </button>
              </form>
            )}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
            <button
              type="button"
              className="btn btn-sm"
              disabled={selectedGateIndex <= 0}
              onClick={() => onMoveGate(selectedGateIndex, -1)}
              aria-label={`Move ${selectedGate.name} left`}
            >
              &larr; Move Left
            </button>
            <button
              type="button"
              className="btn btn-sm"
              disabled={selectedGateIndex >= gates.length - 1}
              onClick={() => onMoveGate(selectedGateIndex, 1)}
              aria-label={`Move ${selectedGate.name} right`}
            >
              Move Right &rarr;
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onDeleteGate(selectedGateIndex)}
              aria-label={`Delete step ${selectedStep} ${selectedGate.name}`}
            >
              Delete
            </button>
          </div>

          {angleError && (
            <div className="alert alert-error" role="alert" style={{ width: '100%' }}>
              {angleError}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
