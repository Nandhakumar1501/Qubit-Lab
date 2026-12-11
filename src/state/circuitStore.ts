import { GateName, GateOp, PrepSpec, isRotationGate } from '../quantum/engine';

export const MAX_CIRCUIT_GATES = 256;

export interface CircuitModel {
  title: string;
  prep: PrepSpec;
  gates: GateOp[];
  selectedStep: number;
}

export interface CircuitHistoryState {
  past: CircuitModel[];
  present: CircuitModel;
  future: CircuitModel[];
  lastActionMessage: string;
}

export function createGateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `g_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createDefaultCircuit(title = 'Untitled Experiment'): CircuitModel {
  return {
    title,
    prep: { kind: 'preset', preset: '0' },
    gates: [],
    selectedStep: 0,
  };
}

export function createInitialHistory(initial?: CircuitModel): CircuitHistoryState {
  return {
    past: [],
    present: initial ?? createDefaultCircuit(),
    future: [],
    lastActionMessage: '',
  };
}

export type CircuitAction =
  | { type: 'SET_PREP'; prep: PrepSpec; announcement?: string }
  | { type: 'APPLY_GATE'; name: GateName; angleRad?: number }
  | { type: 'SELECT_STEP'; step: number }
  | { type: 'DELETE_GATE'; index: number }
  | { type: 'MOVE_GATE'; index: number; direction: -1 | 1 }
  | { type: 'UPDATE_GATE_ANGLE'; index: number; angleRad: number }
  | { type: 'CLEAR_GATES' }
  | { type: 'SET_TITLE'; title: string }
  | { type: 'LOAD_CIRCUIT'; circuit: CircuitModel; announcement?: string }
  | { type: 'UNDO' }
  | { type: 'REDO' };

function clampStep(step: number, gateCount: number): number {
  return Math.max(0, Math.min(gateCount, Math.trunc(step)));
}

function pushPresent(
  state: CircuitHistoryState,
  nextPresent: CircuitModel,
  message: string
): CircuitHistoryState {
  return {
    past: [...state.past.slice(-99), state.present],
    present: nextPresent,
    future: [],
    lastActionMessage: message,
  };
}

export function circuitReducer(
  state: CircuitHistoryState,
  action: CircuitAction
): CircuitHistoryState {
  const { present } = state;

  switch (action.type) {
    case 'SELECT_STEP': {
      const nextStep = clampStep(action.step, present.gates.length);
      if (nextStep === present.selectedStep) return state;
      return {
        ...state,
        present: { ...present, selectedStep: nextStep },
      };
    }

    case 'SET_PREP': {
      const nextPresent: CircuitModel = {
        ...present,
        prep: action.prep,
      };
      return pushPresent(
        state,
        nextPresent,
        action.announcement ?? 'Initial state updated.'
      );
    }

    case 'APPLY_GATE': {
      if (present.gates.length >= MAX_CIRCUIT_GATES) {
        return {
          ...state,
          lastActionMessage: `Circuit limit reached (${MAX_CIRCUIT_GATES} operations). Delete a gate before adding another.`,
        };
      }
      if (isRotationGate(action.name)) {
        if (action.angleRad === undefined || !Number.isFinite(action.angleRad)) {
          return state;
        }
      }
      const op: GateOp = {
        id: createGateId(),
        name: action.name,
        ...(isRotationGate(action.name) ? { angleRad: action.angleRad } : {}),
      };

      const insertAt = clampStep(present.selectedStep, present.gates.length);
      const nextGates = [
        ...present.gates.slice(0, insertAt),
        op,
        ...present.gates.slice(insertAt),
      ];
      const nextStep = insertAt + 1;

      return pushPresent(
        state,
        {
          ...present,
          gates: nextGates,
          selectedStep: nextStep,
        },
        `${action.name} applied at step ${nextStep} of ${nextGates.length}.`
      );
    }

    case 'DELETE_GATE': {
      const idx = action.index;
      if (idx < 0 || idx >= present.gates.length) return state;
      const removed = present.gates[idx];
      const nextGates = present.gates.filter((_, i) => i !== idx);
      // Select valid neighboring step
      let nextStep = present.selectedStep;
      if (present.selectedStep > idx) {
        nextStep = present.selectedStep - 1;
      }
      nextStep = clampStep(nextStep, nextGates.length);

      return pushPresent(
        state,
        {
          ...present,
          gates: nextGates,
          selectedStep: nextStep,
        },
        `Removed ${removed.name} gate. Step ${nextStep} of ${nextGates.length}.`
      );
    }

    case 'MOVE_GATE': {
      const { index, direction } = action;
      const target = index + direction;
      if (
        index < 0 ||
        index >= present.gates.length ||
        target < 0 ||
        target >= present.gates.length
      ) {
        return state;
      }
      const nextGates = [...present.gates];
      const [moved] = nextGates.splice(index, 1);
      nextGates.splice(target, 0, moved);
      const nextStep = target + 1;

      return pushPresent(
        state,
        {
          ...present,
          gates: nextGates,
          selectedStep: nextStep,
        },
        `Moved ${moved.name} to step ${nextStep}.`
      );
    }

    case 'UPDATE_GATE_ANGLE': {
      const { index, angleRad } = action;
      if (
        index < 0 ||
        index >= present.gates.length ||
        !Number.isFinite(angleRad) ||
        !isRotationGate(present.gates[index].name)
      ) {
        return state;
      }
      const nextGates = present.gates.map((g, i) =>
        i === index ? { ...g, angleRad } : g
      );
      return pushPresent(
        state,
        {
          ...present,
          gates: nextGates,
        },
        `Updated ${present.gates[index].name} angle.`
      );
    }

    case 'CLEAR_GATES': {
      if (present.gates.length === 0) return state;
      return pushPresent(
        state,
        {
          ...present,
          gates: [],
          selectedStep: 0,
        },
        'Circuit cleared. Returned to step 0.'
      );
    }

    case 'SET_TITLE': {
      return {
        ...state,
        present: { ...present, title: action.title },
      };
    }

    case 'LOAD_CIRCUIT': {
      return {
        past: [],
        present: {
          ...action.circuit,
          selectedStep: clampStep(action.circuit.selectedStep, action.circuit.gates.length),
        },
        future: [],
        lastActionMessage: action.announcement ?? 'Experiment loaded.',
      };
    }

    case 'UNDO': {
      if (state.past.length === 0) return state;
      const previous = state.past[state.past.length - 1];
      return {
        past: state.past.slice(0, -1),
        present: previous,
        future: [present, ...state.future],
        lastActionMessage: `Undid change. Step ${previous.selectedStep} of ${previous.gates.length}.`,
      };
    }

    case 'REDO': {
      if (state.future.length === 0) return state;
      const next = state.future[0];
      return {
        past: [...state.past, present],
        present: next,
        future: state.future.slice(1),
        lastActionMessage: `Redid change. Step ${next.selectedStep} of ${next.gates.length}.`,
      };
    }
  }
}
