import {
  C_I,
  C_NEG_I,
  C_ONE,
  C_ZERO,
  Complex,
  cAbsSq,
  cAdd,
  cConj,
  cExpI,
  cMul,
  cScale,
  complex,
  isFiniteComplex,
} from './complex';

export type PresetId = '0' | '1' | '+' | '-' | '+i' | '-i';

export type PrepSpec =
  | { kind: 'preset'; preset: PresetId }
  | { kind: 'custom'; thetaRad: number; phiRad: number };

export type FixedGateName = 'H' | 'X' | 'Y' | 'Z' | 'S' | 'T';
export type RotationGateName = 'Rx' | 'Ry' | 'Rz';
export type GateName = FixedGateName | RotationGateName;

export interface GateOp {
  id: string;
  name: GateName;
  angleRad?: number;
}

export interface StateVector {
  readonly alpha: Complex;
  readonly beta: Complex;
}

export interface BlochCoords {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface ComputedStep {
  readonly stepIndex: number;
  readonly state: StateVector;
  readonly bloch: BlochCoords;
  readonly prob0: number;
  readonly prob1: number;
  readonly thetaRad: number;
  readonly phiRad: number;
  readonly label: string;
}

export interface RotationAxisSpec {
  readonly axis: BlochCoords;
  readonly angleRad: number;
}

export interface PresetDefinition {
  readonly id: PresetId;
  readonly ket: string;
  readonly name: string;
  readonly state: StateVector;
}

const INV_SQRT2 = Math.SQRT1_2;

export const PRESETS: Record<PresetId, PresetDefinition> = {
  '0': {
    id: '0',
    ket: '|0⟩',
    name: 'Ground state |0⟩',
    state: { alpha: C_ONE, beta: C_ZERO },
  },
  '1': {
    id: '1',
    ket: '|1⟩',
    name: 'Excited state |1⟩',
    state: { alpha: C_ZERO, beta: C_ONE },
  },
  '+': {
    id: '+',
    ket: '|+⟩',
    name: 'Plus state |+⟩',
    state: { alpha: complex(INV_SQRT2, 0), beta: complex(INV_SQRT2, 0) },
  },
  '-': {
    id: '-',
    ket: '|−⟩',
    name: 'Minus state |−⟩',
    state: { alpha: complex(INV_SQRT2, 0), beta: complex(-INV_SQRT2, 0) },
  },
  '+i': {
    id: '+i',
    ket: '|+i⟩',
    name: 'Plus-i state |+i⟩',
    state: { alpha: complex(INV_SQRT2, 0), beta: complex(0, INV_SQRT2) },
  },
  '-i': {
    id: '-i',
    ket: '|−i⟩',
    name: 'Minus-i state |−i⟩',
    state: { alpha: complex(INV_SQRT2, 0), beta: complex(0, -INV_SQRT2) },
  },
};

export const PRESET_ORDER: PresetId[] = ['0', '1', '+', '-', '+i', '-i'];

export const ALLOWED_GATES: GateName[] = ['H', 'X', 'Y', 'Z', 'S', 'T', 'Rx', 'Ry', 'Rz'];

export function isRotationGate(name: GateName): name is RotationGateName {
  return name === 'Rx' || name === 'Ry' || name === 'Rz';
}

export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

type Matrix2x2 = readonly [
  readonly [Complex, Complex],
  readonly [Complex, Complex],
];

const FIXED_MATRICES: Record<FixedGateName, Matrix2x2> = {
  X: [
    [C_ZERO, C_ONE],
    [C_ONE, C_ZERO],
  ],
  Y: [
    [C_ZERO, C_NEG_I],
    [C_I, C_ZERO],
  ],
  Z: [
    [C_ONE, C_ZERO],
    [C_ZERO, complex(-1, 0)],
  ],
  H: [
    [complex(INV_SQRT2, 0), complex(INV_SQRT2, 0)],
    [complex(INV_SQRT2, 0), complex(-INV_SQRT2, 0)],
  ],
  S: [
    [C_ONE, C_ZERO],
    [C_ZERO, C_I],
  ],
  T: [
    [C_ONE, C_ZERO],
    [C_ZERO, cExpI(Math.PI / 4)],
  ],
};

export function getGateMatrix(name: GateName, angleRad = 0): Matrix2x2 {
  if (!isRotationGate(name)) {
    return FIXED_MATRICES[name];
  }
  if (!Number.isFinite(angleRad)) {
    throw new Error(`Invalid rotation angle for ${name}: ${angleRad}`);
  }
  const half = angleRad / 2;
  const c = Math.cos(half);
  const s = Math.sin(half);

  switch (name) {
    case 'Rx':
      return [
        [complex(c, 0), complex(0, -s)],
        [complex(0, -s), complex(c, 0)],
      ];
    case 'Ry':
      return [
        [complex(c, 0), complex(-s, 0)],
        [complex(s, 0), complex(c, 0)],
      ];
    case 'Rz':
      return [
        [cExpI(-half), C_ZERO],
        [C_ZERO, cExpI(half)],
      ];
  }
}

export function normalizeState(state: StateVector): StateVector {
  if (!isFiniteComplex(state.alpha) || !isFiniteComplex(state.beta)) {
    throw new Error('Quantum state amplitudes must be finite numbers.');
  }
  const normSq = cAbsSq(state.alpha) + cAbsSq(state.beta);
  if (!(normSq > 0) || !Number.isFinite(normSq)) {
    throw new Error('Quantum state cannot have zero norm.');
  }
  const invNorm = 1 / Math.sqrt(normSq);
  return {
    alpha: cScale(state.alpha, invNorm),
    beta: cScale(state.beta, invNorm),
  };
}

export function createInitialState(prep: PrepSpec): StateVector {
  if (prep.kind === 'preset') {
    return PRESETS[prep.preset].state;
  }
  if (!Number.isFinite(prep.thetaRad) || !Number.isFinite(prep.phiRad)) {
    throw new Error('Preparation angles must be finite numbers.');
  }
  const halfTheta = prep.thetaRad / 2;
  return normalizeState({
    alpha: complex(Math.cos(halfTheta), 0),
    beta: cScale(cExpI(prep.phiRad), Math.sin(halfTheta)),
  });
}

export function applyGate(state: StateVector, op: Pick<GateOp, 'name' | 'angleRad'>): StateVector {
  const mat = getGateMatrix(op.name, op.angleRad ?? 0);
  const alpha = cAdd(cMul(mat[0][0], state.alpha), cMul(mat[0][1], state.beta));
  const beta = cAdd(cMul(mat[1][0], state.alpha), cMul(mat[1][1], state.beta));
  return { alpha, beta };
}

export function stateToBloch(state: StateVector): BlochCoords {
  const overlap = cMul(cConj(state.alpha), state.beta);
  const x = 2 * overlap.re;
  const y = 2 * overlap.im;
  const z = cAbsSq(state.alpha) - cAbsSq(state.beta);
  return { x, y, z };
}

export function stateToProbabilities(state: StateVector): { prob0: number; prob1: number } {
  const p0 = Math.min(1, Math.max(0, cAbsSq(state.alpha)));
  const p1 = Math.min(1, Math.max(0, cAbsSq(state.beta)));
  return { prob0: p0, prob1: p1 };
}

export function blochToSpherical(bloch: BlochCoords): { thetaRad: number; phiRad: number } {
  const clampedZ = Math.min(1, Math.max(-1, bloch.z));
  const thetaRad = Math.acos(clampedZ);
  let phiRad = Math.atan2(bloch.y, bloch.x);
  if (Math.abs(bloch.x) < 1e-12 && Math.abs(bloch.y) < 1e-12) {
    phiRad = 0;
  } else if (phiRad < 0) {
    phiRad += 2 * Math.PI;
  }
  return { thetaRad, phiRad };
}

export function stateFidelity(a: StateVector, b: StateVector): number {
  const inner = cAdd(cMul(cConj(a.alpha), b.alpha), cMul(cConj(a.beta), b.beta));
  return Math.min(1, Math.max(0, cAbsSq(inner)));
}

export function identifyCardinalLabel(bloch: BlochCoords, tol = 1e-4): string {
  if (Math.hypot(bloch.x, bloch.y, bloch.z - 1) < tol) return '|0⟩';
  if (Math.hypot(bloch.x, bloch.y, bloch.z + 1) < tol) return '|1⟩';
  if (Math.hypot(bloch.x - 1, bloch.y, bloch.z) < tol) return '|+⟩';
  if (Math.hypot(bloch.x + 1, bloch.y, bloch.z) < tol) return '|−⟩';
  if (Math.hypot(bloch.x, bloch.y - 1, bloch.z) < tol) return '|+i⟩';
  if (Math.hypot(bloch.x, bloch.y + 1, bloch.z) < tol) return '|−i⟩';
  return 'Superposition';
}

export function formatGateLabel(op: Pick<GateOp, 'name' | 'angleRad'>): string {
  if (!isRotationGate(op.name)) return op.name;
  const deg = radToDeg(op.angleRad ?? 0);
  const rounded = Math.abs(deg - Math.round(deg)) < 1e-6 ? Math.round(deg).toString() : deg.toFixed(1);
  return `${op.name}(${rounded}°)`;
}

export function formatPrepLabel(prep: PrepSpec): string {
  if (prep.kind === 'preset') return PRESETS[prep.preset].ket;
  const th = radToDeg(prep.thetaRad).toFixed(0);
  const ph = radToDeg(prep.phiRad).toFixed(0);
  return `|ψ(${th}°, ${ph}°)⟩`;
}

/**
 * Computes step 0 (initial state) and steps 1..N after applying gates left-to-right.
 * Never rounds amplitudes between gates.
 */
export function simulateCircuit(prep: PrepSpec, gates: readonly GateOp[]): ComputedStep[] {
  const steps: ComputedStep[] = [];
  let current = createInitialState(prep);

  const buildStep = (stepIndex: number, state: StateVector): ComputedStep => {
    const bloch = stateToBloch(state);
    const { prob0, prob1 } = stateToProbabilities(state);
    const { thetaRad, phiRad } = blochToSpherical(bloch);
    return {
      stepIndex,
      state,
      bloch,
      prob0,
      prob1,
      thetaRad,
      phiRad,
      label: identifyCardinalLabel(bloch),
    };
  };

  steps.push(buildStep(0, current));
  for (let i = 0; i < gates.length; i++) {
    current = applyGate(current, gates[i]);
    steps.push(buildStep(i + 1, current));
  }

  return steps;
}

/**
 * Exact Bloch-sphere rotation axis and signed angle for each gate.
 * Used to trace accurate rotational arcs and transitions on the sphere.
 */
export function getGateRotationSpec(op: Pick<GateOp, 'name' | 'angleRad'>): RotationAxisSpec {
  switch (op.name) {
    case 'X':
      return { axis: { x: 1, y: 0, z: 0 }, angleRad: Math.PI };
    case 'Y':
      return { axis: { x: 0, y: 1, z: 0 }, angleRad: Math.PI };
    case 'Z':
      return { axis: { x: 0, y: 0, z: 1 }, angleRad: Math.PI };
    case 'H':
      return { axis: { x: INV_SQRT2, y: 0, z: INV_SQRT2 }, angleRad: Math.PI };
    case 'S':
      return { axis: { x: 0, y: 0, z: 1 }, angleRad: Math.PI / 2 };
    case 'T':
      return { axis: { x: 0, y: 0, z: 1 }, angleRad: Math.PI / 4 };
    case 'Rx':
      return { axis: { x: 1, y: 0, z: 0 }, angleRad: op.angleRad ?? 0 };
    case 'Ry':
      return { axis: { x: 0, y: 1, z: 0 }, angleRad: op.angleRad ?? 0 };
    case 'Rz':
      return { axis: { x: 0, y: 0, z: 1 }, angleRad: op.angleRad ?? 0 };
  }
}

/**
 * Rodrigues' rotation formula for a unit vector v around unit axis k by angle theta.
 */
export function rotateBlochVector(v: BlochCoords, axis: BlochCoords, angleRad: number): BlochCoords {
  const cosA = Math.cos(angleRad);
  const sinA = Math.sin(angleRad);
  const dot = axis.x * v.x + axis.y * v.y + axis.z * v.z;
  const crossX = axis.y * v.z - axis.z * v.y;
  const crossY = axis.z * v.x - axis.x * v.z;
  const crossZ = axis.x * v.y - axis.y * v.x;

  return {
    x: v.x * cosA + crossX * sinA + axis.x * dot * (1 - cosA),
    y: v.y * cosA + crossY * sinA + axis.y * dot * (1 - cosA),
    z: v.z * cosA + crossZ * sinA + axis.z * dot * (1 - cosA),
  };
}

/**
 * Samples N independent Z-basis measurements from probability P(0) = prob0.
 * Deterministic states (prob0 == 1 or 0 within numerical precision) give deterministic counts.
 */
export function sampleZMeasurements(
  prob0: number,
  shots: number,
  rng: () => number = Math.random
): { count0: number; count1: number; shots: number } {
  if (!Number.isInteger(shots) || shots < 1 || shots > 10_000) {
    throw new Error('Shot count must be an integer between 1 and 10,000.');
  }
  const p0 = Math.min(1, Math.max(0, prob0));
  if (p0 >= 1 - 1e-12) {
    return { count0: shots, count1: 0, shots };
  }
  if (p0 <= 1e-12) {
    return { count0: 0, count1: shots, shots };
  }
  let count0 = 0;
  for (let i = 0; i < shots; i++) {
    if (rng() < p0) {
      count0++;
    }
  }
  return { count0, count1: shots - count0, shots };
}
