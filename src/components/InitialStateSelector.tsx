import React, { useState } from 'react';
import {
  PRESET_ORDER,
  PRESETS,
  PrepSpec,
  PresetId,
  degToRad,
  radToDeg,
} from '../quantum/engine';

export interface InitialStateSelectorProps {
  prep: PrepSpec;
  onChangePrep: (prep: PrepSpec, announcement: string) => void;
}

export const InitialStateSelector: React.FC<InitialStateSelectorProps> = ({
  prep,
  onChangePrep,
}) => {
  const [customOpen, setCustomOpen] = useState(prep.kind === 'custom');
  const [thetaInput, setThetaInput] = useState(() =>
    prep.kind === 'custom' ? radToDeg(prep.thetaRad).toFixed(1).replace(/\.0$/, '') : '90'
  );
  const [phiInput, setPhiInput] = useState(() =>
    prep.kind === 'custom' ? radToDeg(prep.phiRad).toFixed(1).replace(/\.0$/, '') : '0'
  );
  const [error, setError] = useState<string | null>(null);

  const handlePresetClick = (id: PresetId) => {
    setError(null);
    setCustomOpen(false);
    onChangePrep({ kind: 'preset', preset: id }, `Initial state set to ${PRESETS[id].name}.`);
  };

  const handleApplyCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const th = Number(thetaInput);
    const ph = Number(phiInput);
    if (!Number.isFinite(th) || th < 0 || th > 180) {
      setError('Preparation polar angle θ must be between 0° and 180°.');
      return;
    }
    if (!Number.isFinite(ph) || ph < 0 || ph > 360) {
      setError('Preparation azimuthal angle φ must be between 0° and 360°.');
      return;
    }
    setError(null);
    onChangePrep(
      { kind: 'custom', thetaRad: degToRad(th), phiRad: degToRad(ph) },
      `Initial state set to custom preparation theta ${th} degrees, phi ${ph} degrees.`
    );
  };

  return (
    <div>
      <p className="section-label">Initial State Preparation</p>
      <div className="preset-row" role="group" aria-label="Built-in initial states">
        {PRESET_ORDER.map((id) => {
          const def = PRESETS[id];
          const active = prep.kind === 'preset' && prep.preset === id && !customOpen;
          return (
            <button
              key={id}
              type="button"
              className={`btn btn-sm ${active ? 'btn-active' : ''}`}
              aria-pressed={active}
              aria-label={`Set initial state to ${def.name}`}
              onClick={() => handlePresetClick(id)}
            >
              <span className="mono">{def.ket}</span>
            </button>
          );
        })}
        <button
          type="button"
          className={`btn btn-sm ${prep.kind === 'custom' || customOpen ? 'btn-active' : ''}`}
          aria-pressed={prep.kind === 'custom' || customOpen}
          aria-expanded={customOpen}
          onClick={() => setCustomOpen((o) => !o)}
        >
          Custom (θ, φ)
        </button>
      </div>

      {customOpen && (
        <form
          onSubmit={handleApplyCustom}
          style={{
            marginTop: '0.65rem',
            padding: '0.75rem',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--bg-panel-subtle)',
            border: 'var(--border-width) solid var(--border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.6rem',
          }}
        >
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))', gap: '0.6rem' }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.84rem' }}>
              <span>Prep polar θ (0°–180°)</span>
              <input
                type="number"
                step="any"
                min={0}
                max={180}
                value={thetaInput}
                onChange={(e) => setThetaInput(e.target.value)}
                className="mono"
                style={{
                  minHeight: 40,
                  padding: '0 0.5rem',
                  borderRadius: 'var(--radius-sm)',
                  border: 'var(--border-width) solid var(--border-strong)',
                  background: 'var(--bg-control)',
                }}
              />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.84rem' }}>
              <span>Prep azimuth φ (0°–360°)</span>
              <input
                type="number"
                step="any"
                min={0}
                max={360}
                value={phiInput}
                onChange={(e) => setPhiInput(e.target.value)}
                className="mono"
                style={{
                  minHeight: 40,
                  padding: '0 0.5rem',
                  borderRadius: 'var(--radius-sm)',
                  border: 'var(--border-width) solid var(--border-strong)',
                  background: 'var(--bg-control)',
                }}
              />
            </label>
          </div>
          {error && (
            <div className="alert alert-error" role="alert">
              {error}
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
            <button type="submit" className="btn btn-primary btn-sm">
              Set Initial State
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
