import { GateName, GateOp, PrepSpec, isRotationGate } from '../quantum/engine';
import { MAX_CIRCUIT_GATES, createGateId } from './circuitStore';

export type FeaturedCheckpointId = 'start' | 'inspect' | 'finish';

export interface CompareModel {
  prep: PrepSpec;
  gatesA: GateOp[];
  gatesB: GateOp[];
  stepA: number;
  stepB: number;
  isFeaturedDemo: boolean;
  featuredCheckpoint: FeaturedCheckpointId | null;
}

export const FEATURED_CHECKPOINTS: Array<{
  id: FeaturedCheckpointId;
  label: string;
  stepA: number;
  stepB: number;
  summary: string;
}> = [
  {
    id: 'start',
    label: '1. Start (|0⟩ vs |0⟩)',
    stepA: 0,
    stepB: 0,
    summary: 'Both circuits start identically at the north pole |0⟩ with P(0) = 100%.',
  },
  {
    id: 'inspect',
    label: '2. Inspect (50/50, opposite arrows)',
    stepA: 1,
    stepB: 2,
    summary:
      'Circuit A ([H]) points +x (|+⟩). Circuit B ([H, Z]) points −x (|−⟩). Both show identical 50% / 50% Z-basis probabilities, yet fidelity is 0.000!',
  },
  {
    id: 'finish',
    label: '3. Finish (|0⟩ vs |1⟩)',
    stepA: 2,
    stepB: 3,
    summary:
      'Applying one more H turns that hidden relative phase into completely opposite Z-basis outcomes: A lands at |0⟩ (100% 0) while B lands at |1⟩ (100% 1).',
  },
];

export function createFeaturedCompareModel(
  checkpoint: FeaturedCheckpointId = 'inspect'
): CompareModel {
  const cp =
    FEATURED_CHECKPOINTS.find((c) => c.id === checkpoint) ?? FEATURED_CHECKPOINTS[1];
  return {
    prep: { kind: 'preset', preset: '0' },
    gatesA: [
      { id: 'feat-a1', name: 'H' },
      { id: 'feat-a2', name: 'H' },
    ],
    gatesB: [
      { id: 'feat-b1', name: 'H' },
      { id: 'feat-b2', name: 'Z' },
      { id: 'feat-b3', name: 'H' },
    ],
    stepA: cp.stepA,
    stepB: cp.stepB,
    isFeaturedDemo: true,
    featuredCheckpoint: cp.id,
  };
}

export function createCompareFromCircuit(
  prep: PrepSpec,
  gates: readonly GateOp[],
  selectedStep: number
): CompareModel {
  const copyA = gates.map((g) => ({ ...g, id: createGateId() }));
  const copyB = gates.map((g) => ({ ...g, id: createGateId() }));
  const clamped = Math.max(0, Math.min(gates.length, selectedStep));
  return {
    prep,
    gatesA: copyA,
    gatesB: copyB,
    stepA: clamped,
    stepB: clamped,
    isFeaturedDemo: false,
    featuredCheckpoint: null,
  };
}

export type CompareAction =
  | { type: 'LOAD_FEATURED'; checkpoint?: FeaturedCheckpointId }
  | { type: 'SELECT_CHECKPOINT'; checkpoint: FeaturedCheckpointId }
  | { type: 'SET_PREP'; prep: PrepSpec }
  | { type: 'ADD_GATE'; target: 'A' | 'B'; name: GateName; angleRad?: number }
  | { type: 'DELETE_GATE'; target: 'A' | 'B'; index: number }
  | { type: 'CLEAR_SIDE'; target: 'A' | 'B' }
  | { type: 'SELECT_STEP'; target: 'A' | 'B'; step: number }
  | { type: 'STEP_BOTH'; delta: -1 | 1 }
  | { type: 'LOAD_STATE'; model: CompareModel };

export function compareReducer(state: CompareModel, action: CompareAction): CompareModel {
  switch (action.type) {
    case 'LOAD_FEATURED':
      return createFeaturedCompareModel(action.checkpoint ?? 'inspect');

    case 'SELECT_CHECKPOINT': {
      if (!state.isFeaturedDemo) return state;
      const cp = FEATURED_CHECKPOINTS.find((c) => c.id === action.checkpoint);
      if (!cp) return state;
      return {
        ...state,
        stepA: cp.stepA,
        stepB: cp.stepB,
        featuredCheckpoint: cp.id,
      };
    }

    case 'SET_PREP':
      return {
        ...state,
        prep: action.prep,
        isFeaturedDemo: false,
        featuredCheckpoint: null,
      };

    case 'ADD_GATE': {
      const list = action.target === 'A' ? state.gatesA : state.gatesB;
      if (list.length >= MAX_CIRCUIT_GATES) return state;
      if (isRotationGate(action.name) && !Number.isFinite(action.angleRad)) return state;
      const op: GateOp = {
        id: createGateId(),
        name: action.name,
        ...(isRotationGate(action.name) ? { angleRad: action.angleRad } : {}),
      };
      if (action.target === 'A') {
        const nextA = [...state.gatesA, op];
        return {
          ...state,
          gatesA: nextA,
          stepA: nextA.length,
          isFeaturedDemo: false,
          featuredCheckpoint: null,
        };
      } else {
        const nextB = [...state.gatesB, op];
        return {
          ...state,
          gatesB: nextB,
          stepB: nextB.length,
          isFeaturedDemo: false,
          featuredCheckpoint: null,
        };
      }
    }

    case 'DELETE_GATE': {
      if (action.target === 'A') {
        const nextA = state.gatesA.filter((_, i) => i !== action.index);
        return {
          ...state,
          gatesA: nextA,
          stepA: Math.min(state.stepA, nextA.length),
          isFeaturedDemo: false,
          featuredCheckpoint: null,
        };
      } else {
        const nextB = state.gatesB.filter((_, i) => i !== action.index);
        return {
          ...state,
          gatesB: nextB,
          stepB: Math.min(state.stepB, nextB.length),
          isFeaturedDemo: false,
          featuredCheckpoint: null,
        };
      }
    }

    case 'CLEAR_SIDE':
      if (action.target === 'A') {
        return {
          ...state,
          gatesA: [],
          stepA: 0,
          isFeaturedDemo: false,
          featuredCheckpoint: null,
        };
      }
      return {
        ...state,
        gatesB: [],
        stepB: 0,
        isFeaturedDemo: false,
        featuredCheckpoint: null,
      };

    case 'SELECT_STEP':
      if (action.target === 'A') {
        return {
          ...state,
          stepA: Math.max(0, Math.min(state.gatesA.length, action.step)),
        };
      }
      return {
        ...state,
        stepB: Math.max(0, Math.min(state.gatesB.length, action.step)),
      };

    case 'STEP_BOTH': {
      const maxLen = Math.max(state.gatesA.length, state.gatesB.length);
      const currentShared = Math.max(state.stepA, state.stepB);
      const nextShared = Math.max(0, Math.min(maxLen, currentShared + action.delta));
      return {
        ...state,
        stepA: Math.min(state.gatesA.length, nextShared),
        stepB: Math.min(state.gatesB.length, nextShared),
      };
    }

    case 'LOAD_STATE':
      return action.model;
  }
}
