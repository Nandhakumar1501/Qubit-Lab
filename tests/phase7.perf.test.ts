import { describe, it, expect } from 'vitest';
import { GateOp, sampleZMeasurements, simulateCircuit } from '../src/quantum/engine';

describe('Phase 7 — Performance & Scale Benchmarks', () => {
  it('simulates a 256-gate circuit and samples 10,000 shots rapidly', () => {
    const gates: GateOp[] = Array.from({ length: 256 }, (_, i) => {
      const m = i % 4;
      if (m === 0) return { id: `p-${i}`, name: 'H' };
      if (m === 1) return { id: `p-${i}`, name: 'T' };
      if (m === 2) return { id: `p-${i}`, name: 'Rx', angleRad: 0.25 };
      return { id: `p-${i}`, name: 'Ry', angleRad: -0.35 };
    });

    const t0 = performance.now();
    const steps = simulateCircuit({ kind: 'preset', preset: '0' }, gates);
    const tSim = performance.now() - t0;

    expect(steps.length).toBe(257);
    const finalStep = steps[steps.length - 1];
    expect(finalStep.prob0 + finalStep.prob1).toBeCloseTo(1, 10);

    const t1 = performance.now();
    const sample = sampleZMeasurements(finalStep.prob0, 10_000);
    const tSample = performance.now() - t1;

    expect(sample.count0 + sample.count1).toBe(10_000);
    expect(tSim).toBeLessThan(200);
    expect(tSample).toBeLessThan(200);
  });
});
