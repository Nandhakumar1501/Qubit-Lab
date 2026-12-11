import React, { useMemo, useState } from 'react';
import { formatNumber, formatSignedNumber } from '../quantum/complex';
import {
  GateName,
  GateOp,
  degToRad,
  formatGateLabel,
  formatPrepLabel,
  isRotationGate,
  simulateCircuit,
  stateFidelity,
} from '../quantum/engine';
import { MAX_CIRCUIT_GATES } from '../state/circuitStore';
import {
  CompareAction,
  CompareModel,
  FEATURED_CHECKPOINTS,
} from '../state/compareStore';
import { BlochSphere2D } from './BlochSphere2D';
import { InitialStateSelector } from './InitialStateSelector';
import { ProbabilityBars } from './ProbabilityBars';

export interface CompareScreenProps {
  model: CompareModel;
  dispatch: React.Dispatch<CompareAction>;
  onDuplicateFromLab: () => void;
}

const COMPARE_GATES: GateName[] = ['H', 'X', 'Y', 'Z', 'S', 'T', 'Rx', 'Ry', 'Rz'];

interface CircuitColumnProps {
  side: 'A' | 'B';
  accentVar: string;
  gates: readonly GateOp[];
  stepIndex: number;
  otherLen: number;
  sharedStep: number;
  bloch: { x: number; y: number; z: number };
  trail: Array<{ x: number; y: number; z: number }>;
  prob0: number;
  prob1: number;
  stateLabel: string;
  onAddGate: (name: GateName, angleRad?: number) => void;
  onDeleteGate: (index: number) => void;
  onSelectStep: (step: number) => void;
  onClear: () => void;
}

const CircuitCompareColumn: React.FC<CircuitColumnProps> = ({
  side,
  accentVar,
  gates,
  stepIndex,
  otherLen,
  sharedStep,
  bloch,
  trail,
  prob0,
  prob1,
  stateLabel,
  onAddGate,
  onDeleteGate,
  onSelectStep,
  onClear,
}) => {
  const [rotGate, setRotGate] = useState<'Rx' | 'Ry' | 'Rz' | null>(null);
  const [degInput, setDegInput] = useState('90');
  const [err, setErr] = useState<string | null>(null);

  const isHeldFinal =
    gates.length < otherLen && sharedStep > gates.length && stepIndex === gates.length;

  return (
    <section
      className="panel"
      aria-labelledby={`compare-circuit-${side}`}
      style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}
    >
      <div className="panel-header" style={{ marginBottom: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <span
            aria-hidden="true"
            style={{
              width: 12,
              height: 12,
              borderRadius: '50%',
              background: accentVar,
              display: 'inline-block',
            }}
          />
          <h2 id={`compare-circuit-${side}`} className="panel-title">
            Circuit {side}
          </h2>
          <span className="mono" style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            Step {stepIndex} of {gates.length}
          </span>
          {isHeldFinal && (
            <span
              className="mono"
              style={{
                padding: '0.15rem 0.5rem',
                borderRadius: 'var(--radius-pill)',
                background: 'var(--bg-selected)',
                border: 'var(--border-width) solid var(--border-selected)',
                fontSize: '0.78rem',
                fontWeight: 700,
              }}
            >
              Final
            </span>
          )}
        </div>
        <button
          type="button"
          className="btn btn-sm"
          disabled={gates.length === 0}
          onClick={onClear}
        >
          Clear {side}
        </button>
      </div>

      <BlochSphere2D
        vector={bloch}
        trail={trail}
        compact
        accentColorVar={accentVar}
        labelPrefix={`Circuit ${side} step ${stepIndex} (${stateLabel})`}
      />

      <div className="sphere-readout-bar" style={{ marginTop: 0 }}>
        <span className="mono">
          State <strong>{stateLabel}</strong>
        </span>
        <span className="mono tabular">
          x: {formatSignedNumber(bloch.x)} y: {formatSignedNumber(bloch.y)} z:{' '}
          {formatSignedNumber(bloch.z)}
        </span>
      </div>

      <ProbabilityBars
        prob0={prob0}
        prob1={prob1}
        compact
        labelPrefix={`Circuit ${side} Z-basis probabilities`}
      />

      {/* Compact step sequence */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
          <span className="section-label" style={{ margin: 0 }}>
            Circuit {side} Timeline
          </span>
          <div style={{ display: 'flex', gap: '0.35rem' }}>
            <button
              type="button"
              className="btn btn-compact"
              disabled={stepIndex <= 0}
              onClick={() => onSelectStep(stepIndex - 1)}
              aria-label={`Circuit ${side} previous step`}
            >
              &larr;
            </button>
            <button
              type="button"
              className="btn btn-compact"
              disabled={stepIndex >= gates.length}
              onClick={() => onSelectStep(stepIndex + 1)}
              aria-label={`Circuit ${side} next step`}
            >
              &rarr;
            </button>
          </div>
        </div>
        <div className="timeline-scroll">
          <div className="timeline-wire" style={{ minHeight: 50 }}>
            <button
              type="button"
              className={`btn btn-compact mono ${stepIndex === 0 ? 'btn-active' : ''}`}
              aria-pressed={stepIndex === 0}
              onClick={() => onSelectStep(0)}
            >
              Start
            </button>
            {gates.map((g, idx) => {
              const sNum = idx + 1;
              return (
                <span key={g.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                  <button
                    type="button"
                    className={`btn btn-compact mono ${stepIndex === sNum ? 'btn-active' : ''}`}
                    aria-pressed={stepIndex === sNum}
                    aria-label={`Circuit ${side} step ${sNum}: ${formatGateLabel(g)}`}
                    onClick={() => onSelectStep(sNum)}
                  >
                    {formatGateLabel(g)}
                  </button>
                  <button
                    type="button"
                    className="btn btn-compact"
                    aria-label={`Remove ${formatGateLabel(g)} from Circuit ${side}`}
                    onClick={() => onDeleteGate(idx)}
                  >
                    &times;
                  </button>
                </span>
              );
            })}
          </div>
        </div>
      </div>

      {/* Add gate controls */}
      <div>
        <span className="section-label" style={{ display: 'block' }}>
          Add Gate to Circuit {side}
        </span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
          {COMPARE_GATES.map((name) => (
            <button
              key={name}
              type="button"
              className={`btn btn-compact mono ${rotGate === name ? 'btn-active' : ''}`}
              disabled={gates.length >= MAX_CIRCUIT_GATES}
              aria-label={`Add ${name} to Circuit ${side}`}
              onClick={() => {
                if (isRotationGate(name)) {
                  setErr(null);
                  setRotGate((prev) => (prev === name ? null : name));
                } else {
                  setRotGate(null);
                  onAddGate(name);
                }
              }}
            >
              {name}
            </button>
          ))}
        </div>

        {rotGate && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const deg = Number(degInput);
              if (!Number.isFinite(deg) || Math.abs(deg) > 3600) {
                setErr('Enter a finite angle between −3600° and 3600°.');
                return;
              }
              setErr(null);
              onAddGate(rotGate, degToRad(deg));
              setRotGate(null);
            }}
            style={{
              marginTop: '0.5rem',
              display: 'flex',
              flexWrap: 'wrap',
              gap: '0.4rem',
              alignItems: 'center',
            }}
          >
            <input
              type="number"
              step="any"
              value={degInput}
              onChange={(e) => setDegInput(e.target.value)}
              aria-label={`${rotGate} angle in degrees for Circuit ${side}`}
              className="mono"
              style={{
                width: 86,
                minHeight: 38,
                padding: '0 0.45rem',
                borderRadius: 'var(--radius-sm)',
                border: 'var(--border-width) solid var(--border-strong)',
                background: 'var(--bg-control)',
              }}
            />
            <button type="submit" className="btn btn-primary btn-compact">
              Add {rotGate}({degInput || '0'}°)
            </button>
            {err && (
              <span className="alert alert-error" role="alert">
                {err}
              </span>
            )}
          </form>
        )}
      </div>
    </section>
  );
};

export const CompareScreen: React.FC<CompareScreenProps> = ({
  model,
  dispatch,
  onDuplicateFromLab,
}) => {
  const stepsA = useMemo(
    () => simulateCircuit(model.prep, model.gatesA),
    [model.prep, model.gatesA]
  );
  const stepsB = useMemo(
    () => simulateCircuit(model.prep, model.gatesB),
    [model.prep, model.gatesB]
  );

  const stepA = stepsA[Math.min(model.stepA, stepsA.length - 1)] ?? stepsA[0];
  const stepB = stepsB[Math.min(model.stepB, stepsB.length - 1)] ?? stepsB[0];

  const fidelity = useMemo(
    () => stateFidelity(stepA.state, stepB.state),
    [stepA.state, stepB.state]
  );

  const sharedStep = Math.max(model.stepA, model.stepB);
  const maxLen = Math.max(model.gatesA.length, model.gatesB.length);

  const activeCheckpoint = model.isFeaturedDemo
    ? FEATURED_CHECKPOINTS.find((c) => c.id === model.featuredCheckpoint) ?? null
    : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Guided demo & header card */}
      <section className="panel" aria-labelledby="compare-heading">
        <div className="panel-header">
          <div>
            <h1 id="compare-heading" className="panel-title">
              Compare Circuits (A vs B)
            </h1>
            <p style={{ margin: '0.2rem 0 0', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
              Both circuits start from{' '}
              <strong className="mono">{formatPrepLabel(model.prep)}</strong> and run
              independently.
            </p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => dispatch({ type: 'LOAD_FEATURED', checkpoint: 'inspect' })}
            >
              Featured Demo: Same probabilities, different states
            </button>
            <button type="button" className="btn btn-sm" onClick={onDuplicateFromLab}>
              Duplicate Lab Circuit
            </button>
          </div>
        </div>

        {model.isFeaturedDemo ? (
          <div
            style={{
              padding: '0.85rem',
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg-selected)',
              border: 'var(--border-width) solid var(--border-selected)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.65rem',
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }} role="group" aria-label="Featured demonstration checkpoints">
              {FEATURED_CHECKPOINTS.map((cp) => (
                <button
                  key={cp.id}
                  type="button"
                  className={`btn btn-sm ${
                    model.featuredCheckpoint === cp.id ? 'btn-primary' : ''
                  }`}
                  aria-pressed={model.featuredCheckpoint === cp.id}
                  onClick={() => dispatch({ type: 'SELECT_CHECKPOINT', checkpoint: cp.id })}
                >
                  {cp.label}
                </button>
              ))}
            </div>
            {activeCheckpoint && (
              <p style={{ margin: 0, fontSize: '0.92rem' }}>{activeCheckpoint.summary}</p>
            )}
          </div>
        ) : (
          <div className="alert alert-info" role="status">
            <strong>Free comparison mode:</strong> Edit either circuit freely, or reload the
            guided <em>“Same probabilities, different states”</em> checkpoints above.
          </div>
        )}

        <div style={{ marginTop: '0.85rem' }}>
          <InitialStateSelector
            prep={model.prep}
            onChangePrep={(prep) => dispatch({ type: 'SET_PREP', prep })}
          />
        </div>
      </section>

      {/* Shared comparison summary */}
      <section className="panel" aria-labelledby="compare-summary-heading">
        <div className="panel-header" style={{ marginBottom: '0.6rem' }}>
          <h2 id="compare-summary-heading" className="panel-title">
            Shared Comparison Summary
          </h2>
          <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center' }}>
            <button
              type="button"
              className="btn btn-sm"
              disabled={sharedStep <= 0}
              onClick={() => dispatch({ type: 'STEP_BOTH', delta: -1 })}
            >
              Prev Both
            </button>
            <button
              type="button"
              className="btn btn-sm"
              disabled={sharedStep >= maxLen}
              onClick={() => dispatch({ type: 'STEP_BOTH', delta: 1 })}
            >
              Next Both
            </button>
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '0.75rem',
          }}
        >
          <div style={{ padding: '0.75rem', borderRadius: 'var(--radius-sm)', background: 'var(--bg-panel-subtle)' }}>
            <div className="section-label">State Fidelity F = |⟨ψA|ψB⟩|²</div>
            <div className="mono tabular" style={{ fontSize: '1.25rem', fontWeight: 700 }}>
              {formatNumber(fidelity, 4)}
            </div>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: 2 }}>
              {fidelity > 0.999
                ? 'Physically identical states (up to global phase).'
                : fidelity < 0.001
                ? 'Orthogonal states — opposite points on the Bloch sphere.'
                : 'Partially overlapping states.'}
            </div>
          </div>

          <div style={{ padding: '0.75rem', borderRadius: 'var(--radius-sm)', background: 'var(--bg-panel-subtle)' }}>
            <div className="section-label">Circuit A (Step {stepA.stepIndex})</div>
            <div className="mono tabular" style={{ fontSize: '0.9rem' }}>
              Bloch: ({formatSignedNumber(stepA.bloch.x)}, {formatSignedNumber(stepA.bloch.y)},{' '}
              {formatSignedNumber(stepA.bloch.z)})
            </div>
            <div className="mono tabular" style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
              P(0)={formatNumber(stepA.prob0 * 100, 1)}% &bull; P(1)=
              {formatNumber(stepA.prob1 * 100, 1)}%
            </div>
          </div>

          <div style={{ padding: '0.75rem', borderRadius: 'var(--radius-sm)', background: 'var(--bg-panel-subtle)' }}>
            <div className="section-label">Circuit B (Step {stepB.stepIndex})</div>
            <div className="mono tabular" style={{ fontSize: '0.9rem' }}>
              Bloch: ({formatSignedNumber(stepB.bloch.x)}, {formatSignedNumber(stepB.bloch.y)},{' '}
              {formatSignedNumber(stepB.bloch.z)})
            </div>
            <div className="mono tabular" style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
              P(0)={formatNumber(stepB.prob0 * 100, 1)}% &bull; P(1)=
              {formatNumber(stepB.prob1 * 100, 1)}%
            </div>
          </div>
        </div>
      </section>

      {/* Responsive stacked / 2-column A and B cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))',
          gap: '1rem',
        }}
      >
        <CircuitCompareColumn
          side="A"
          accentVar="var(--bloch-vector)"
          gates={model.gatesA}
          stepIndex={stepA.stepIndex}
          otherLen={model.gatesB.length}
          sharedStep={sharedStep}
          bloch={stepA.bloch}
          trail={stepsA.slice(0, stepA.stepIndex + 1).map((s) => s.bloch)}
          prob0={stepA.prob0}
          prob1={stepA.prob1}
          stateLabel={stepA.label}
          onAddGate={(name, angleRad) =>
            dispatch({ type: 'ADD_GATE', target: 'A', name, angleRad })
          }
          onDeleteGate={(index) =>
            dispatch({ type: 'DELETE_GATE', target: 'A', index })
          }
          onSelectStep={(step) =>
            dispatch({ type: 'SELECT_STEP', target: 'A', step })
          }
          onClear={() => dispatch({ type: 'CLEAR_SIDE', target: 'A' })}
        />

        <CircuitCompareColumn
          side="B"
          accentVar="var(--bloch-vector-b)"
          gates={model.gatesB}
          stepIndex={stepB.stepIndex}
          otherLen={model.gatesA.length}
          sharedStep={sharedStep}
          bloch={stepB.bloch}
          trail={stepsB.slice(0, stepB.stepIndex + 1).map((s) => s.bloch)}
          prob0={stepB.prob0}
          prob1={stepB.prob1}
          stateLabel={stepB.label}
          onAddGate={(name, angleRad) =>
            dispatch({ type: 'ADD_GATE', target: 'B', name, angleRad })
          }
          onDeleteGate={(index) =>
            dispatch({ type: 'DELETE_GATE', target: 'B', index })
          }
          onSelectStep={(step) =>
            dispatch({ type: 'SELECT_STEP', target: 'B', step })
          }
          onClear={() => dispatch({ type: 'CLEAR_SIDE', target: 'B' })}
        />
      </div>
    </div>
  );
};
