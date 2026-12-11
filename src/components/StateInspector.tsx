import React, { useState } from 'react';
import { formatComplex, formatNumber, formatSignedNumber } from '../quantum/complex';
import { ComputedStep, radToDeg } from '../quantum/engine';

export interface StateInspectorProps {
  step: ComputedStep;
  totalSteps: number;
  defaultOpen?: boolean;
}

export const StateInspector: React.FC<StateInspectorProps> = ({
  step,
  totalSteps,
  defaultOpen = false,
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <section className="accordion-panel" aria-labelledby="inspector-heading">
      <button
        type="button"
        id="inspector-heading"
        className="accordion-trigger"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((o) => !o)}
      >
        <span>
          State Inspector{' '}
          <span className="mono" style={{ fontWeight: 400, fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            (α, β amplitudes, angles, Bloch vector)
          </span>
        </span>
        <span className="mono" aria-hidden="true">
          {isOpen ? '▾' : '▸'}
        </span>
      </button>

      {isOpen && (
        <div className="accordion-body">
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              gap: '0.85rem',
            }}
          >
            <div style={{ padding: '0.75rem', borderRadius: 'var(--radius-sm)', background: 'var(--bg-panel-subtle)' }}>
              <p className="section-label">Amplitudes (Z-Basis)</p>
              <div className="mono tabular" style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.92rem' }}>
                <div>
                  α (|0⟩): <strong>{formatComplex(step.state.alpha, 4)}</strong>
                </div>
                <div>
                  β (|1⟩): <strong>{formatComplex(step.state.beta, 4)}</strong>
                </div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.82rem', marginTop: 4 }}>
                  P(0) = {formatNumber(step.prob0 * 100, 2)}% &bull; P(1) ={' '}
                  {formatNumber(step.prob1 * 100, 2)}%
                </div>
              </div>
            </div>

            <div style={{ padding: '0.75rem', borderRadius: 'var(--radius-sm)', background: 'var(--bg-panel-subtle)' }}>
              <p className="section-label">Bloch Coordinates</p>
              <div className="mono tabular" style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.92rem' }}>
                <div>x = {formatSignedNumber(step.bloch.x, 4)}</div>
                <div>y = {formatSignedNumber(step.bloch.y, 4)}</div>
                <div>z = {formatSignedNumber(step.bloch.z, 4)}</div>
              </div>
            </div>

            <div style={{ padding: '0.75rem', borderRadius: 'var(--radius-sm)', background: 'var(--bg-panel-subtle)' }}>
              <p className="section-label">Spherical &amp; Metadata</p>
              <div className="mono tabular" style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.92rem' }}>
                <div>
                  θ = {formatNumber(radToDeg(step.thetaRad), 1)}° ({formatNumber(step.thetaRad, 3)} rad)
                </div>
                <div>
                  φ = {formatNumber(radToDeg(step.phiRad), 1)}° ({formatNumber(step.phiRad, 3)} rad)
                </div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.82rem', marginTop: 4 }}>
                  Step {step.stepIndex} of {totalSteps} &bull; Basis: Computational Z
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
