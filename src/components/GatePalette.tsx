import React, { useEffect, useState } from 'react';
import {
  GateName,
  GateOp,
  RotationGateName,
  degToRad,
  isRotationGate,
} from '../quantum/engine';

interface GateMetadata {
  name: GateName;
  accessibleName: string;
  shortRole: string;
  helpText: string;
}

const GATE_INFO: GateMetadata[] = [
  {
    name: 'H',
    accessibleName: 'Apply Hadamard gate',
    shortRole: 'Superpose',
    helpText: 'Hadamard (H): 180° rotation around (x + z)/√2. Maps |0⟩ ↔ |+⟩ and |1⟩ ↔ |−⟩.',
  },
  {
    name: 'X',
    accessibleName: 'Apply Pauli-X gate',
    shortRole: 'Bit flip',
    helpText: 'Pauli-X (X): 180° rotation around x-axis. Flips |0⟩ ↔ |1⟩ (quantum NOT).',
  },
  {
    name: 'Y',
    accessibleName: 'Apply Pauli-Y gate',
    shortRole: 'Bit+phase',
    helpText: 'Pauli-Y (Y): 180° rotation around y-axis. Flips |0⟩ ↔ |1⟩ with an i phase.',
  },
  {
    name: 'Z',
    accessibleName: 'Apply Pauli-Z gate',
    shortRole: 'Phase flip',
    helpText: 'Pauli-Z (Z): 180° rotation around z-axis. Leaves |0⟩ fixed and maps |+⟩ ↔ |−⟩.',
  },
  {
    name: 'S',
    accessibleName: 'Apply Phase S gate',
    shortRole: 'π/2 phase',
    helpText: 'S gate: 90° rotation around z-axis (quarter-turn). Maps |+⟩ → |+i⟩.',
  },
  {
    name: 'T',
    accessibleName: 'Apply T gate',
    shortRole: 'π/4 phase',
    helpText: 'T gate: 45° rotation around z-axis (eighth-turn). Two T gates equal S.',
  },
  {
    name: 'Rx',
    accessibleName: 'Configure Rx rotation gate',
    shortRole: 'x-rot',
    helpText: 'Rx(a): Continuous rotation by angle a around the x-axis. Choose an angle below and confirm.',
  },
  {
    name: 'Ry',
    accessibleName: 'Configure Ry rotation gate',
    shortRole: 'y-rot',
    helpText: 'Ry(a): Continuous rotation by angle a around the y-axis. Choose an angle below and confirm.',
  },
  {
    name: 'Rz',
    accessibleName: 'Configure Rz rotation gate',
    shortRole: 'z-rot',
    helpText: 'Rz(a): Continuous rotation by angle a around the z-axis. Choose an angle below and confirm.',
  },
];

const QUICK_ANGLES = [-90, 45, 90, 180];

export interface GatePaletteProps {
  onApplyGate: (name: GateName, angleRad?: number) => void;
  onPreviewGate?: (op: Pick<GateOp, 'name' | 'angleRad'> | null) => void;
  gateCount: number;
  maxGates: number;
  insertCue?: string;
}

export const GatePalette: React.FC<GatePaletteProps> = ({
  onApplyGate,
  onPreviewGate,
  gateCount,
  maxGates,
  insertCue,
}) => {
  const [selectedRotGate, setSelectedRotGate] = useState<RotationGateName | null>(null);
  const [angleDegInput, setAngleDegInput] = useState('90');
  const [angleError, setAngleError] = useState<string | null>(null);
  const [activeHelp, setActiveHelp] = useState<string>(GATE_INFO[0].helpText);

  const atLimit = gateCount >= maxGates;

  useEffect(() => {
    if (!onPreviewGate) return;
    if (!selectedRotGate) return;
    const deg = Number(angleDegInput);
    if (Number.isFinite(deg) && Math.abs(deg) <= 3600) {
      onPreviewGate({ name: selectedRotGate, angleRad: degToRad(deg) });
    }
  }, [selectedRotGate, angleDegInput, onPreviewGate]);

  const emitPreview = (meta: GateMetadata | null) => {
    if (!onPreviewGate) return;
    if (!meta) {
      if (!selectedRotGate) onPreviewGate(null);
      return;
    }
    if (isRotationGate(meta.name)) {
      const deg = Number(angleDegInput);
      onPreviewGate({
        name: meta.name,
        angleRad: Number.isFinite(deg) ? degToRad(deg) : Math.PI / 2,
      });
    } else {
      onPreviewGate({ name: meta.name });
    }
  };

  const handleGateClick = (meta: GateMetadata) => {
    setActiveHelp(meta.helpText);
    if (isRotationGate(meta.name)) {
      const rotName: RotationGateName = meta.name;
      setAngleError(null);
      setSelectedRotGate((prev) => {
        const next = prev === rotName ? null : rotName;
        if (!next) onPreviewGate?.(null);
        return next;
      });
    } else {
      setSelectedRotGate(null);
      onPreviewGate?.(null);
      onApplyGate(meta.name);
    }
  };

  const handleConfirmRotation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRotGate) return;
    const deg = Number(angleDegInput);
    if (!Number.isFinite(deg) || Math.abs(deg) > 3600) {
      setAngleError('Enter a finite rotation angle in degrees (between −3600° and 3600°).');
      return;
    }
    setAngleError(null);
    onApplyGate(selectedRotGate, degToRad(deg));
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '0.5rem', flexWrap: 'wrap' }}>
        <p className="section-label" style={{ marginBottom: '0.4rem' }}>
          Gate Palette
        </p>
        {insertCue && (
          <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            {insertCue}
          </span>
        )}
      </div>

      <div
        className="gate-grid"
        role="group"
        aria-label="Single-qubit quantum gates"
        onMouseLeave={() => emitPreview(null)}
      >
        {GATE_INFO.map((meta) => {
          const isRot = isRotationGate(meta.name);
          const isOpen = isRot && selectedRotGate === meta.name;
          return (
            <button
              key={meta.name}
              type="button"
              className="gate-btn"
              aria-label={meta.accessibleName}
              aria-pressed={isRot ? isOpen : undefined}
              aria-expanded={isRot ? isOpen : undefined}
              disabled={atLimit}
              onClick={() => handleGateClick(meta)}
              onFocus={() => {
                setActiveHelp(meta.helpText);
                emitPreview(meta);
              }}
              onBlur={() => emitPreview(null)}
              onMouseEnter={() => {
                setActiveHelp(meta.helpText);
                emitPreview(meta);
              }}
            >
              <span className="gate-symbol">{meta.name}</span>
              <span className="gate-sub">{meta.shortRole}</span>
            </button>
          );
        })}
      </div>

      <p
        style={{
          margin: '0.5rem 0 0',
          fontSize: '0.82rem',
          color: 'var(--text-muted)',
          minHeight: '2.2em',
        }}
        aria-live="off"
      >
        {activeHelp}
      </p>

      {selectedRotGate && (
        <form
          onSubmit={handleConfirmRotation}
          style={{
            marginTop: '0.55rem',
            padding: '0.75rem',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--bg-panel-subtle)',
            border: 'var(--border-width) solid var(--border-selected)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.6rem',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
            <strong className="mono" style={{ fontSize: '0.92rem' }}>
              {selectedRotGate} Gate Rotation Angle
            </strong>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }} role="group" aria-label="Quick angle choices">
              {QUICK_ANGLES.map((deg) => (
                <button
                  key={deg}
                  type="button"
                  className={`btn btn-compact mono ${Number(angleDegInput) === deg ? 'btn-active' : ''}`}
                  onClick={() => {
                    setAngleError(null);
                    setAngleDegInput(String(deg));
                  }}
                >
                  {deg > 0 ? `+${deg}°` : `${deg}°`}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: '0.5rem' }}>
            <label style={{ flex: '1 1 140px', display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.84rem' }}>
              <span>Gate rotation angle (degrees)</span>
              <input
                type="number"
                step="any"
                value={angleDegInput}
                onChange={(e) => setAngleDegInput(e.target.value)}
                className="mono"
                style={{
                  minHeight: 44,
                  padding: '0 0.6rem',
                  borderRadius: 'var(--radius-sm)',
                  border: 'var(--border-width) solid var(--border-strong)',
                  background: 'var(--bg-control)',
                }}
              />
            </label>
            <button type="submit" className="btn btn-primary" disabled={atLimit}>
              Apply {selectedRotGate}({angleDegInput || '0'}°)
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setSelectedRotGate(null);
                onPreviewGate?.(null);
              }}
            >
              Cancel
            </button>
          </div>

          {angleError && (
            <div className="alert alert-error" role="alert">
              {angleError}
            </div>
          )}
        </form>
      )}

      {atLimit && (
        <div className="alert alert-warning" role="status" style={{ marginTop: '0.5rem' }}>
          Maximum circuit length reached ({maxGates} operations). Remove a gate to add new ones.
        </div>
      )}
    </div>
  );
};
