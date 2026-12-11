import {
  GateOp,
  PRESETS,
  PrepSpec,
  simulateCircuit,
  stateFidelity,
} from './engine';

export type ChallengeId = 'north-to-south' | 'point-plus-y' | 'opposite-x';

export interface ChallengeDefinition {
  id: ChallengeId;
  number: number;
  title: string;
  goal: string;
  hint: string;
  isPairChallenge: boolean;
  initialPrep: PrepSpec;
}

export interface ChallengeCheckResult {
  passed: boolean;
  feedback: string;
}

export const CHALLENGES: ChallengeDefinition[] = [
  {
    id: 'north-to-south',
    number: 1,
    title: 'North to south',
    goal: 'Start at |0⟩ and transform the qubit to |1⟩ at the south pole (0, 0, −1).',
    hint: 'A 180° rotation around the x-axis (X or Rx(180°)) or y-axis (Y or Ry(180°)) flips |0⟩ to |1⟩. Even H → Z → H works!',
    isPairChallenge: false,
    initialPrep: { kind: 'preset', preset: '0' },
  },
  {
    id: 'point-plus-y',
    number: 2,
    title: 'Point along +y',
    goal: 'Start at |0⟩ and reach |+i⟩ at (0, +1, 0) on the positive y-axis.',
    hint: 'Apply H to move onto the +x equator, then apply S (a 90° Z-rotation) to turn toward +y. Or use Rx(−90°).',
    isPairChallenge: false,
    initialPrep: { kind: 'preset', preset: '0' },
  },
  {
    id: 'opposite-x',
    number: 3,
    title: 'Same probabilities, opposite directions',
    goal: 'Starting from |0⟩, build State A pointing +x (|+⟩) and State B pointing −x (|−⟩) so both have 50/50 Z-basis probabilities.',
    hint: 'Try H for State A, and H followed by Z (or Ry(−90°)) for State B.',
    isPairChallenge: true,
    initialPrep: { kind: 'preset', preset: '0' },
  },
];

const FIDELITY_TOL = 0.999;

export function evaluateChallenge(
  id: ChallengeId,
  gatesA: readonly GateOp[],
  gatesB: readonly GateOp[] = []
): ChallengeCheckResult {
  const prep: PrepSpec = { kind: 'preset', preset: '0' };
  const stepsA = simulateCircuit(prep, gatesA);
  const finalA = stepsA[stepsA.length - 1];

  if (id === 'north-to-south') {
    const target = PRESETS['1'].state;
    const f = stateFidelity(finalA.state, target);
    if (f >= FIDELITY_TOL) {
      return {
        passed: true,
        feedback: `Solved! Your circuit reaches |1⟩ at (0, 0, −1) with fidelity ${f.toFixed(4)}.`,
      };
    }
    if (Math.abs(finalA.prob0 - 0.5) < 0.05) {
      return {
        passed: false,
        feedback:
          'You reached an equal 50/50 superposition on the equator. Keep rotating toward the south pole |1⟩.',
      };
    }
    return {
      passed: false,
      feedback: `Not at the south pole yet (z = ${finalA.bloch.z.toFixed(3)}, P(1) = ${(
        finalA.prob1 * 100
      ).toFixed(1)}%). Target is |1⟩ with z = −1.000.`,
    };
  }

  if (id === 'point-plus-y') {
    const target = PRESETS['+i'].state;
    const f = stateFidelity(finalA.state, target);
    if (f >= FIDELITY_TOL) {
      return {
        passed: true,
        feedback: `Solved! Your circuit reaches |+i⟩ at (0, +1, 0) with fidelity ${f.toFixed(4)}.`,
      };
    }
    if (finalA.bloch.y < -0.95) {
      return {
        passed: false,
        feedback:
          'Right axis, opposite sign! You reached −y (|−i⟩). Check the sign of your rotation or phase gate.',
      };
    }
    if (Math.abs(finalA.prob0 - 0.5) < 0.05) {
      return {
        passed: false,
        feedback: `Your Z-basis probabilities are 50/50, so you are on the equator (x=${finalA.bloch.x.toFixed(
          2
        )}, y=${finalA.bloch.y.toFixed(2)}). Rotate around z to point along +y!`,
      };
    }
    if (finalA.bloch.z > 0.95) {
      return {
        passed: false,
        feedback:
          'Your state is still at the north pole |0⟩. Note that Z, S, and T leave |0⟩ unchanged—move off the pole first!',
      };
    }
    return {
      passed: false,
      feedback: `Current Bloch vector is (${finalA.bloch.x.toFixed(2)}, ${finalA.bloch.y.toFixed(
        2
      )}, ${finalA.bloch.z.toFixed(2)}). Target is |+i⟩ at (0, +1, 0).`,
    };
  }

  // Challenge 3: opposite-x (+x and -x)
  const stepsB = simulateCircuit(prep, gatesB);
  const finalB = stepsB[stepsB.length - 1];

  const fAPlus = stateFidelity(finalA.state, PRESETS['+'].state);
  const fBMinus = stateFidelity(finalB.state, PRESETS['-'].state);

  if (fAPlus >= FIDELITY_TOL && fBMinus >= FIDELITY_TOL) {
    return {
      passed: true,
      feedback:
        'Solved! State A points +x (|+⟩) and State B points −x (|−⟩): identical 50/50 Z-basis probabilities, opposite quantum phase.',
    };
  }

  const sameProb5050 =
    Math.abs(finalA.prob0 - 0.5) < 0.05 && Math.abs(finalB.prob0 - 0.5) < 0.05;
  if (sameProb5050 && Math.abs(finalA.bloch.x - finalB.bloch.x) < 0.1) {
    return {
      passed: false,
      feedback:
        'The probabilities match (50% / 50%), and both arrows point the same way. Flip State B to the opposite x direction (−x)!',
    };
  }
  if (sameProb5050) {
    return {
      passed: false,
      feedback: `The probabilities match (50/50); compare the x directions (A: x=${finalA.bloch.x.toFixed(
        2
      )}, B: x=${finalB.bloch.x.toFixed(2)}). Target is A at +1.00 and B at −1.00.`,
    };
  }

  return {
    passed: false,
    feedback: `Aim for 50/50 probabilities on both states with A at +x (|+⟩) and B at −x (|−⟩). Currently A is (${finalA.bloch.x.toFixed(
      2
    )}, ${finalA.bloch.y.toFixed(2)}, ${finalA.bloch.z.toFixed(
      2
    )}) and B is (${finalB.bloch.x.toFixed(2)}, ${finalB.bloch.y.toFixed(
      2
    )}, ${finalB.bloch.z.toFixed(2)}).`,
  };
}
