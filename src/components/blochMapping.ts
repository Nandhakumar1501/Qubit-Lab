import { BlochCoords, GateOp, getGateRotationSpec, rotateBlochVector } from '../quantum/engine';

/**
 * Explicit, documented coordinate mapping between Quantum Bloch coordinates (qx, qy, qz)
 * and Three.js world coordinates (tx, ty, tz), where Three.js +Y is vertical up:
 *
 *   tx = qy   (Quantum +y |+i⟩ points right along Three.js +X)
 *   ty = qz   (Quantum +z |0⟩  points straight up along Three.js +Y; |1⟩ is -Y)
 *   tz = qx   (Quantum +x |+⟩  points forward toward the viewer along Three.js +Z)
 *
 * Right-handedness check:
 *   e_qx × e_qy = (0,0,1) × (1,0,0) = (0,1,0) = e_qz (preserved!).
 * Keeping this in one pure helper guarantees y and z can never be silently swapped.
 */
export function quantumToThree(q: BlochCoords): [number, number, number] {
  return [q.y, q.z, q.x];
}

/**
 * Generates smooth surface arc points between steps using each gate's exact
 * unitary rotation axis and signed angle (Project 25 trajectory interpolation).
 */
export function buildBlochTrajectoryArc(
  startBloch: BlochCoords,
  gates: readonly GateOp[],
  upToStep: number,
  subdivisionsPerGate = 24
): BlochCoords[] {
  const points: BlochCoords[] = [startBloch];
  let current = startBloch;
  const limit = Math.min(upToStep, gates.length);

  for (let i = 0; i < limit; i++) {
    const spec = getGateRotationSpec(gates[i]);
    if (Math.abs(spec.angleRad) < 1e-9) {
      continue;
    }
    for (let s = 1; s <= subdivisionsPerGate; s++) {
      const frac = s / subdivisionsPerGate;
      points.push(rotateBlochVector(current, spec.axis, spec.angleRad * frac));
    }
    current = points[points.length - 1];
  }

  return points;
}

export function isWebGLAvailable(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}
