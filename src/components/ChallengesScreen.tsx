import React, { useMemo, useState } from 'react';
import {
  CHALLENGES,
  ChallengeCheckResult,
  ChallengeDefinition,
  ChallengeId,
  evaluateChallenge,
} from '../quantum/challenges';
import {
  GateName,
  GateOp,
  degToRad,
  formatGateLabel,
  isRotationGate,
  simulateCircuit,
} from '../quantum/engine';
import { createGateId } from '../state/circuitStore';
import { BlochSphere2D } from './BlochSphere2D';
import { ProbabilityBars } from './ProbabilityBars';

const CHALLENGE_GATES: GateName[] = ['H', 'X', 'Y', 'Z', 'S', 'T', 'Rx', 'Ry', 'Rz'];

interface ChallengeCardProps {
  def: ChallengeDefinition;
}

const ChallengeCard: React.FC<ChallengeCardProps> = ({ def }) => {
  const [gatesA, setGatesA] = useState<GateOp[]>([]);
  const [gatesB, setGatesB] = useState<GateOp[]>([]);
  const [showHint, setShowHint] = useState(false);
  const [checkResult, setCheckResult] = useState<ChallengeCheckResult | null>(null);
  const [rotTarget, setRotTarget] = useState<{ side: 'A' | 'B'; name: 'Rx' | 'Ry' | 'Rz' } | null>(
    null
  );
  const [degInput, setDegInput] = useState('180');

  const stepsA = useMemo(() => simulateCircuit(def.initialPrep, gatesA), [def.initialPrep, gatesA]);
  const stepsB = useMemo(() => simulateCircuit(def.initialPrep, gatesB), [def.initialPrep, gatesB]);

  const finalA = stepsA[stepsA.length - 1];
  const finalB = stepsB[stepsB.length - 1];

  const addGate = (side: 'A' | 'B', name: GateName, angleRad?: number) => {
    setCheckResult(null);
    const op: GateOp = {
      id: createGateId(),
      name,
      ...(isRotationGate(name) ? { angleRad } : {}),
    };
    if (side === 'A') {
      setGatesA((prev) => [...prev, op]);
    } else {
      setGatesB((prev) => [...prev, op]);
    }
  };

  const resetChallenge = () => {
    setGatesA([]);
    setGatesB([]);
    setCheckResult(null);
    setRotTarget(null);
  };

  const renderGateStrip = (side: 'A' | 'B', gates: readonly GateOp[], label: string) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <strong className="mono">{label}</strong>
        <span className="mono" style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
          {gates.length === 0 ? '|0⟩ (no gates yet)' : gates.map(formatGateLabel).join(' → ')}
        </span>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
        {CHALLENGE_GATES.map((name) => (
          <button
            key={name}
            type="button"
            className={`btn btn-compact mono ${
              rotTarget?.side === side && rotTarget?.name === name ? 'btn-active' : ''
            }`}
            aria-label={`Challenge ${def.number} ${label} add ${name}`}
            onClick={() => {
              if (isRotationGate(name)) {
                setRotTarget((prev) =>
                  prev?.side === side && prev?.name === name ? null : { side, name }
                );
              } else {
                setRotTarget(null);
                addGate(side, name);
              }
            }}
          >
            {name}
          </button>
        ))}
      </div>

      {rotTarget?.side === side && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const deg = Number(degInput);
            if (!Number.isFinite(deg)) return;
            addGate(side, rotTarget.name, degToRad(deg));
            setRotTarget(null);
          }}
          style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}
        >
          <input
            type="number"
            step="any"
            value={degInput}
            onChange={(e) => setDegInput(e.target.value)}
            aria-label={`Challenge ${def.number} ${rotTarget.name} angle in degrees`}
            className="mono"
            style={{
              width: 84,
              minHeight: 38,
              padding: '0 0.45rem',
              borderRadius: 'var(--radius-sm)',
              border: 'var(--border-width) solid var(--border-strong)',
              background: 'var(--bg-control)',
            }}
          />
          <button type="submit" className="btn btn-primary btn-compact">
            Add {rotTarget.name}({degInput || '0'}°)
          </button>
        </form>
      )}
    </div>
  );

  return (
    <article className="panel" aria-labelledby={`challenge-title-${def.id}`}>
      <div className="panel-header">
        <div>
          <span className="section-label" style={{ display: 'block', marginBottom: 2 }}>
            Challenge {def.number}
          </span>
          <h2 id={`challenge-title-${def.id}`} className="panel-title">
            {def.title}
          </h2>
        </div>

        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-sm"
            aria-expanded={showHint}
            onClick={() => setShowHint((h) => !h)}
          >
            {showHint ? 'Hide Hint' : 'Hint'}
          </button>
          <button type="button" className="btn btn-sm" onClick={resetChallenge}>
            Try Again
          </button>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={() => setCheckResult(evaluateChallenge(def.id, gatesA, gatesB))}
          >
            Check Answer
          </button>
        </div>
      </div>

      <p style={{ margin: '0 0 0.75rem' }}>{def.goal}</p>

      {showHint && (
        <div className="alert alert-info" role="note" style={{ marginBottom: '0.75rem' }}>
          <strong>Hint:</strong> {def.hint}
        </div>
      )}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 290px), 1fr))',
          gap: '1rem',
        }}
      >
        <div
          style={{
            padding: '0.85rem',
            borderRadius: 'var(--radius-md)',
            background: 'var(--bg-panel-subtle)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.75rem',
          }}
        >
          {renderGateStrip('A', gatesA, def.isPairChallenge ? 'State A (+x)' : 'Your Circuit')}
          <BlochSphere2D
            vector={finalA.bloch}
            compact
            labelPrefix={`Challenge ${def.number} State A (${finalA.label})`}
          />
          <ProbabilityBars prob0={finalA.prob0} prob1={finalA.prob1} compact />
        </div>

        {def.isPairChallenge && (
          <div
            style={{
              padding: '0.85rem',
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg-panel-subtle)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.75rem',
            }}
          >
            {renderGateStrip('B', gatesB, 'State B (−x)')}
            <BlochSphere2D
              vector={finalB.bloch}
              compact
              accentColorVar="var(--bloch-vector-b)"
              labelPrefix={`Challenge ${def.number} State B (${finalB.label})`}
            />
            <ProbabilityBars prob0={finalB.prob0} prob1={finalB.prob1} compact />
          </div>
        )}
      </div>

      {checkResult && (
        <div
          className={`alert ${checkResult.passed ? 'alert-success' : 'alert-warning'}`}
          role="status"
          style={{ marginTop: '0.85rem' }}
        >
          <strong>{checkResult.passed ? 'Passed!' : 'Keep exploring:'}</strong>{' '}
          {checkResult.feedback}
        </div>
      )}
    </article>
  );
};

export const ChallengesScreen: React.FC = () => {
  const [selectedId, setSelectedId] = useState<ChallengeId | 'all'>('all');

  const visibleChallenges =
    selectedId === 'all' ? CHALLENGES : CHALLENGES.filter((c) => c.id === selectedId);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <section className="panel" aria-labelledby="challenges-heading">
        <div className="panel-header" style={{ marginBottom: 0 }}>
          <div>
            <h1 id="challenges-heading" className="panel-title">
              Guided Quantum Challenges
            </h1>
            <p style={{ margin: '0.2rem 0 0', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
              Test your intuition—any physically equivalent gate sequence passes!
            </p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }} role="group" aria-label="Filter challenges">
            <button
              type="button"
              className={`btn btn-sm ${selectedId === 'all' ? 'btn-active' : ''}`}
              onClick={() => setSelectedId('all')}
            >
              All (3)
            </button>
            {CHALLENGES.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`btn btn-sm ${selectedId === c.id ? 'btn-active' : ''}`}
                onClick={() => setSelectedId(c.id)}
              >
                #{c.number}
              </button>
            ))}
          </div>
        </div>
      </section>

      {visibleChallenges.map((def) => (
        <ChallengeCard key={def.id} def={def} />
      ))}
    </div>
  );
};
