import React, { useMemo, useState } from 'react';
import { formatNumber } from '../quantum/complex';
import { ComputedStep, sampleZMeasurements } from '../quantum/engine';

export interface MeasurementLabProps {
  step: ComputedStep;
  stateSignature: string;
  rng?: () => number;
  defaultOpen?: boolean;
  onMeasurementComplete?: (summary: string) => void;
}

interface MeasurementResult {
  runId: number;
  count0: number;
  count1: number;
  shots: number;
  predictedP0: number;
  predictedP1: number;
  signature: string;
  stepIndex: number;
}

export const MeasurementLab: React.FC<MeasurementLabProps> = ({
  step,
  stateSignature,
  rng,
  defaultOpen = true,
  onMeasurementComplete,
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [shotsMode, setShotsMode] = useState<'100' | '1000' | 'custom'>('1000');
  const [customShots, setCustomShots] = useState('500');
  const [inputError, setInputError] = useState<string | null>(null);
  const [result, setResult] = useState<MeasurementResult | null>(null);

  const isStale = useMemo(
    () => Boolean(result && result.signature !== stateSignature),
    [result, stateSignature]
  );

  const runShots = (requestedShots?: number) => {
    const raw =
      requestedShots ??
      (shotsMode === '100' ? 100 : shotsMode === '1000' ? 1000 : Number(customShots));

    if (!Number.isInteger(raw) || raw < 1 || raw > 10_000) {
      setInputError('Enter an integer shot count between 1 and 10,000.');
      return;
    }

    setInputError(null);
    const sampled = sampleZMeasurements(step.prob0, raw, rng);
    setResult((prev) => ({
      runId: (prev?.runId ?? 0) + 1,
      ...sampled,
      predictedP0: step.prob0,
      predictedP1: step.prob1,
      signature: stateSignature,
      stepIndex: step.stepIndex,
    }));
    onMeasurementComplete?.(
      `Simulated ${raw} Z-basis shots at step ${step.stepIndex}. Zero ${sampled.count0}, one ${sampled.count1}.`
    );
  };

  return (
    <section className="accordion-panel" aria-labelledby="measurement-lab-heading">
      <button
        type="button"
        id="measurement-lab-heading"
        className="accordion-trigger"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((o) => !o)}
      >
        <span>
          Measurement Lab{' '}
          <span className="mono" style={{ fontWeight: 400, fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            (Simulated measurements &bull; Computational Z-basis)
          </span>
        </span>
        <span className="mono" aria-hidden="true">
          {isOpen ? '▾' : '▸'}
        </span>
      </button>

      {isOpen && (
        <div className="accordion-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.6rem' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.45rem' }} role="group" aria-label="Shot count choices">
              <span style={{ fontSize: '0.88rem', fontWeight: 600 }}>Shots:</span>
              <button
                type="button"
                className={`btn btn-sm mono ${shotsMode === '100' ? 'btn-active' : ''}`}
                aria-pressed={shotsMode === '100'}
                onClick={() => {
                  setShotsMode('100');
                  setInputError(null);
                }}
              >
                100
              </button>
              <button
                type="button"
                className={`btn btn-sm mono ${shotsMode === '1000' ? 'btn-active' : ''}`}
                aria-pressed={shotsMode === '1000'}
                onClick={() => {
                  setShotsMode('1000');
                  setInputError(null);
                }}
              >
                1,000
              </button>
              <button
                type="button"
                className={`btn btn-sm ${shotsMode === 'custom' ? 'btn-active' : ''}`}
                aria-pressed={shotsMode === 'custom'}
                onClick={() => setShotsMode('custom')}
              >
                Custom
              </button>

              {shotsMode === 'custom' && (
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.85rem' }}>
                  <span className="sr-only">Custom shot count (1 to 10,000)</span>
                  <input
                    type="number"
                    min={1}
                    max={10000}
                    step={1}
                    value={customShots}
                    onChange={(e) => setCustomShots(e.target.value)}
                    aria-label="Custom shot count between 1 and 10,000"
                    className="mono"
                    style={{
                      width: 96,
                      minHeight: 40,
                      padding: '0 0.5rem',
                      borderRadius: 'var(--radius-sm)',
                      border: 'var(--border-width) solid var(--border-strong)',
                      background: 'var(--bg-control)',
                    }}
                  />
                </label>
              )}
            </div>

            <button
              type="button"
              className="btn btn-primary"
              onClick={() => runShots()}
            >
              Run Simulated Measurements
            </button>
          </div>

          <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            Each shot independently prepares and measures a fresh copy of Step {step.stepIndex} in
            the computational Z-basis (<code className="mono">|0⟩, |1⟩</code>). Your circuit stays intact.
          </p>

          {inputError && (
            <div className="alert alert-error" role="alert">
              {inputError}
            </div>
          )}

          {result && (
            <div
              key={result.runId}
              className="result-flash"
              style={{
                padding: '0.85rem',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--bg-panel-subtle)',
                border: 'var(--border-width) solid var(--border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.65rem',
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                <strong>
                  Simulated measurements &bull;{' '}
                  <span className="mono tabular">{result.shots.toLocaleString()}</span> shots (Step{' '}
                  {result.stepIndex}, Z-basis)
                </strong>
                {isStale && (
                  <span className="alert alert-warning" role="status" style={{ padding: '0.25rem 0.6rem', fontSize: '0.82rem' }}>
                    Stale results — state or selected step changed
                  </span>
                )}
              </div>

              <div className="prob-list">
                <div className="prob-row" style={{ gridTemplateColumns: '95px minmax(0, 1fr) 155px' }}>
                  <span className="mono" style={{ fontWeight: 700 }}>
                    0: {result.count0}
                  </span>
                  <div className="prob-track" aria-hidden="true">
                    <div
                      className="prob-fill prob-fill-0"
                      style={{ width: `${((result.count0 / result.shots) * 100).toFixed(2)}%` }}
                    />
                  </div>
                  <span className="mono tabular" style={{ textAlign: 'right', fontSize: '0.84rem' }}>
                    Obs {formatNumber((result.count0 / result.shots) * 100, 1)}% (Pred{' '}
                    {formatNumber(result.predictedP0 * 100, 1)}%)
                  </span>
                </div>

                <div className="prob-row" style={{ gridTemplateColumns: '95px minmax(0, 1fr) 155px' }}>
                  <span className="mono" style={{ fontWeight: 700 }}>
                    1: {result.count1}
                  </span>
                  <div className="prob-track" aria-hidden="true">
                    <div
                      className="prob-fill prob-fill-1"
                      style={{ width: `${((result.count1 / result.shots) * 100).toFixed(2)}%` }}
                    />
                  </div>
                  <span className="mono tabular" style={{ textAlign: 'right', fontSize: '0.84rem' }}>
                    Obs {formatNumber((result.count1 / result.shots) * 100, 1)}% (Pred{' '}
                    {formatNumber(result.predictedP1 * 100, 1)}%)
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
