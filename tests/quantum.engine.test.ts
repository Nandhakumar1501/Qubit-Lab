import { describe, it, expect } from 'vitest';
import {
  applyGate,
  createInitialState,
  degToRad,
  getGateRotationSpec,
  PRESETS,
  rotateBlochVector,
  sampleZMeasurements,
  simulateCircuit,
  stateFidelity,
  stateToBloch,
  stateToProbabilities,
} from '../src/quantum/engine';
import { formatNumber, formatSignedNumber } from '../src/quantum/complex';

const expectClose = (actual: number, expected: number, tol = 1e-10) => {
  expect(Math.abs(actual - expected)).toBeLessThan(tol);
};

describe('Quantum Engine — Exact Single-Qubit Physics', () => {
  it('verifies all six built-in presets and their Bloch coordinates', () => {
    const expected: Record<keyof typeof PRESETS, [number, number, number]> = {
      '0': [0, 0, 1],
      '1': [0, 0, -1],
      '+': [1, 0, 0],
      '-': [-1, 0, 0],
      '+i': [0, 1, 0],
      '-i': [0, -1, 0],
    };

    for (const [id, coords] of Object.entries(expected)) {
      const state = createInitialState({ kind: 'preset', preset: id as keyof typeof PRESETS });
      const b = stateToBloch(state);
      expectClose(b.x, coords[0]);
      expectClose(b.y, coords[1]);
      expectClose(b.z, coords[2]);
    }
  });

  it('satisfies H|0⟩ = |+⟩ and H(H|0⟩) = |0⟩', () => {
    const steps = simulateCircuit(
      { kind: 'preset', preset: '0' },
      [
        { id: '1', name: 'H' },
        { id: '2', name: 'H' },
      ]
    );
    expectClose(steps[1].bloch.x, 1);
    expectClose(steps[1].bloch.y, 0);
    expectClose(steps[1].bloch.z, 0);
    expectClose(steps[1].prob0, 0.5);
    expectClose(steps[1].prob1, 0.5);

    expectClose(steps[2].bloch.x, 0);
    expectClose(steps[2].bloch.y, 0);
    expectClose(steps[2].bloch.z, 1);
    expectClose(steps[2].prob0, 1);
    expectClose(steps[2].prob1, 0);
  });

  it('satisfies X|0⟩ = |1⟩ and Y|0⟩ = i|1⟩ with identical Bloch vector to |1⟩', () => {
    const s0 = createInitialState({ kind: 'preset', preset: '0' });
    const x0 = applyGate(s0, { name: 'X' });
    expectClose(x0.alpha.re, 0);
    expectClose(x0.beta.re, 1);
    expectClose(x0.beta.im, 0);
    expectClose(stateToBloch(x0).z, -1);

    const y0 = applyGate(s0, { name: 'Y' });
    expectClose(y0.alpha.re, 0);
    expectClose(y0.alpha.im, 0);
    expectClose(y0.beta.re, 0);
    expectClose(y0.beta.im, 1);
    const by = stateToBloch(y0);
    expectClose(by.x, 0);
    expectClose(by.y, 0);
    expectClose(by.z, -1);
    expectClose(stateFidelity(x0, y0), 1);
  });

  it('satisfies S|+⟩ = |+i⟩ and T² = S', () => {
    const plus = createInitialState({ kind: 'preset', preset: '+' });
    const sPlus = applyGate(plus, { name: 'S' });
    const bs = stateToBloch(sPlus);
    expectClose(bs.x, 0);
    expectClose(bs.y, 1);
    expectClose(bs.z, 0);

    const t1 = applyGate(plus, { name: 'T' });
    const t2 = applyGate(t1, { name: 'T' });
    expectClose(t2.alpha.re, sPlus.alpha.re);
    expectClose(t2.alpha.im, sPlus.alpha.im);
    expectClose(t2.beta.re, sPlus.beta.re);
    expectClose(t2.beta.im, sPlus.beta.im);
    expectClose(stateFidelity(t2, sPlus), 1);
  });

  it('satisfies Rx(π/2)|0⟩ → −y, Ry(π/2)|0⟩ → +x, and Rz(π/2)|+⟩ → +y', () => {
    const s0 = createInitialState({ kind: 'preset', preset: '0' });
    const rx = applyGate(s0, { name: 'Rx', angleRad: Math.PI / 2 });
    expectClose(stateToBloch(rx).x, 0);
    expectClose(stateToBloch(rx).y, -1);
    expectClose(stateToBloch(rx).z, 0);

    const ry = applyGate(s0, { name: 'Ry', angleRad: Math.PI / 2 });
    expectClose(stateToBloch(ry).x, 1);
    expectClose(stateToBloch(ry).y, 0);
    expectClose(stateToBloch(ry).z, 0);

    const plus = createInitialState({ kind: 'preset', preset: '+' });
    const rz = applyGate(plus, { name: 'Rz', angleRad: Math.PI / 2 });
    expectClose(stateToBloch(rz).x, 0);
    expectClose(stateToBloch(rz).y, 1);
    expectClose(stateToBloch(rz).z, 0);
  });

  it('recovers initial state when applying a rotation followed by its inverse', () => {
    const initial = createInitialState({
      kind: 'custom',
      thetaRad: degToRad(63),
      phiRad: degToRad(142),
    });

    for (const name of ['Rx', 'Ry', 'Rz'] as const) {
      const a = degToRad(72.5);
      const after = applyGate(initial, { name, angleRad: a });
      const recovered = applyGate(after, { name, angleRad: -a });
      expectClose(stateFidelity(initial, recovered), 1);
      const b0 = stateToBloch(initial);
      const b1 = stateToBloch(recovered);
      expectClose(b0.x, b1.x);
      expectClose(b0.y, b1.y);
      expectClose(b0.z, b1.z);
    }
  });

  it('preserves normalization across 256 gates', () => {
    const gates = Array.from({ length: 256 }, (_, idx) => {
      const cycle = idx % 5;
      if (cycle === 0) return { id: `${idx}`, name: 'H' as const };
      if (cycle === 1) return { id: `${idx}`, name: 'T' as const };
      if (cycle === 2) return { id: `${idx}`, name: 'Rx' as const, angleRad: 0.37 };
      if (cycle === 3) return { id: `${idx}`, name: 'Ry' as const, angleRad: -0.51 };
      return { id: `${idx}`, name: 'Rz' as const, angleRad: 0.89 };
    });

    const steps = simulateCircuit({ kind: 'preset', preset: '0' }, gates);
    const final = steps[steps.length - 1];
    const norm = final.prob0 + final.prob1;
    expectClose(norm, 1, 1e-11);
    const r = Math.hypot(final.bloch.x, final.bloch.y, final.bloch.z);
    expectClose(r, 1, 1e-11);
  });

  it('produces the exact "Same probabilities, different states" comparison trajectory', () => {
    const prep = { kind: 'preset' as const, preset: '0' as const };
    const stepsA = simulateCircuit(prep, [
      { id: 'a1', name: 'H' },
      { id: 'a2', name: 'H' },
    ]);
    const stepsB = simulateCircuit(prep, [
      { id: 'b1', name: 'H' },
      { id: 'b2', name: 'Z' },
      { id: 'b3', name: 'H' },
    ]);

    // Inspect checkpoint: A step 1 (+x) vs B step 2 (-x)
    expectClose(stepsA[1].bloch.x, 1);
    expectClose(stepsB[2].bloch.x, -1);
    expectClose(stepsA[1].prob0, 0.5);
    expectClose(stepsB[2].prob0, 0.5);
    expectClose(stateFidelity(stepsA[1].state, stepsB[2].state), 0);

    // Final states: |0⟩ vs |1⟩
    expectClose(stepsA[2].bloch.z, 1);
    expectClose(stepsA[2].prob0, 1);
    expectClose(stepsB[3].bloch.z, -1);
    expectClose(stepsB[3].prob1, 1);
    expectClose(stateFidelity(stepsA[2].state, stepsB[3].state), 0);
  });

  it('matches Rodrigues Bloch rotation specs with unitary state evolution', () => {
    const prep = { kind: 'custom' as const, thetaRad: degToRad(50), phiRad: degToRad(110) };
    const s0 = createInitialState(prep);
    const b0 = stateToBloch(s0);

    const ops = [
      { name: 'H' as const },
      { name: 'X' as const },
      { name: 'Y' as const },
      { name: 'Z' as const },
      { name: 'S' as const },
      { name: 'T' as const },
      { name: 'Rx' as const, angleRad: degToRad(45) },
      { name: 'Ry' as const, angleRad: degToRad(-90) },
      { name: 'Rz' as const, angleRad: degToRad(135) },
    ];

    for (const op of ops) {
      const bFromState = stateToBloch(applyGate(s0, op));
      const spec = getGateRotationSpec(op);
      const bFromRodrigues = rotateBlochVector(b0, spec.axis, spec.angleRad);
      expectClose(bFromState.x, bFromRodrigues.x, 1e-10);
      expectClose(bFromState.y, bFromRodrigues.y, 1e-10);
      expectClose(bFromState.z, bFromRodrigues.z, 1e-10);
    }
  });

  it('rejects NaN and Infinity and cleans -0.000 formatting artifacts', () => {
    expect(() =>
      createInitialState({ kind: 'custom', thetaRad: Number.NaN, phiRad: 0 })
    ).toThrow();
    expect(() =>
      applyGate(createInitialState({ kind: 'preset', preset: '0' }), {
        name: 'Rx',
        angleRad: Number.POSITIVE_INFINITY,
      })
    ).toThrow();
    expect(formatNumber(-1e-15, 3)).toBe('0.000');
    expect(formatSignedNumber(-1e-15, 3)).toBe('0.000');
    const probs = stateToProbabilities(createInitialState({ kind: 'preset', preset: '0' }));
    expect(probs.prob0).toBe(1);
  });

  it('samples deterministic and seeded probabilistic Z-basis shots accurately', () => {
    expect(sampleZMeasurements(1, 1000)).toEqual({ count0: 1000, count1: 0, shots: 1000 });
    expect(sampleZMeasurements(0, 1000)).toEqual({ count0: 0, count1: 1000, shots: 1000 });

    let idx = 0;
    const seq = [0.1, 0.9, 0.2, 0.8];
    const seeded = () => seq[idx++ % seq.length];
    const res = sampleZMeasurements(0.5, 100, seeded);
    expect(res.count0).toBe(50);
    expect(res.count1).toBe(50);
  });
});
