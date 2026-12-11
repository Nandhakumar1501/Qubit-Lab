import {
  ALLOWED_GATES,
  GateName,
  GateOp,
  PRESET_ORDER,
  PrepSpec,
  PresetId,
  isRotationGate,
} from '../quantum/engine';
import { CircuitModel, MAX_CIRCUIT_GATES, createGateId } from '../state/circuitStore';
import {
  CompareModel,
  FEATURED_CHECKPOINTS,
  FeaturedCheckpointId,
  createFeaturedCompareModel,
} from '../state/compareStore';

export const EXPERIMENT_SCHEMA_VERSION = 1;
export const MAX_SHARE_URL_LENGTH = 4000;
export const MAX_IMPORT_FILE_BYTES = 200_000;

export interface CompactGate {
  n: GateName;
  a?: number;
}

export interface SerializedCircuitV1 {
  v: 1;
  kind: 'circuit';
  title?: string;
  prep: PrepSpec;
  gates: CompactGate[];
  step: number;
}

export interface SerializedCompareV1 {
  v: 1;
  kind: 'compare';
  title?: string;
  prep: PrepSpec;
  gatesA: CompactGate[];
  gatesB: CompactGate[];
  stepA: number;
  stepB: number;
  cp?: FeaturedCheckpointId;
}

export type SerializedExperimentV1 = SerializedCircuitV1 | SerializedCompareV1;

export type DecodedExperiment =
  | { ok: true; kind: 'circuit'; title: string; circuit: CircuitModel }
  | { ok: true; kind: 'compare'; title: string; compare: CompareModel }
  | { ok: false; error: string };

function compactGates(gates: readonly GateOp[]): CompactGate[] {
  return gates.map((g) =>
    isRotationGate(g.name) ? { n: g.name, a: g.angleRad ?? 0 } : { n: g.name }
  );
}

export function serializeCircuit(circuit: CircuitModel): SerializedCircuitV1 {
  return {
    v: EXPERIMENT_SCHEMA_VERSION,
    kind: 'circuit',
    title: circuit.title.trim() || 'Untitled Experiment',
    prep: circuit.prep,
    gates: compactGates(circuit.gates),
    step: circuit.selectedStep,
  };
}

export function serializeCompare(compare: CompareModel, title = 'State Comparison'): SerializedCompareV1 {
  return {
    v: EXPERIMENT_SCHEMA_VERSION,
    kind: 'compare',
    title: title.trim() || 'State Comparison',
    prep: compare.prep,
    gatesA: compactGates(compare.gatesA),
    gatesB: compactGates(compare.gatesB),
    stepA: compare.stepA,
    stepB: compare.stepB,
    ...(compare.isFeaturedDemo && compare.featuredCheckpoint
      ? { cp: compare.featuredCheckpoint }
      : {}),
  };
}

function validatePrep(raw: unknown): { ok: true; prep: PrepSpec } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Missing or invalid initial state preparation.' };
  }
  const obj = raw as Record<string, unknown>;
  if (obj.kind === 'preset') {
    if (typeof obj.preset === 'string' && PRESET_ORDER.includes(obj.preset as PresetId)) {
      return { ok: true, prep: { kind: 'preset', preset: obj.preset as PresetId } };
    }
    return { ok: false, error: 'Unsupported initial state preset.' };
  }
  if (obj.kind === 'custom') {
    if (
      typeof obj.thetaRad === 'number' &&
      Number.isFinite(obj.thetaRad) &&
      obj.thetaRad >= 0 &&
      obj.thetaRad <= Math.PI + 1e-9 &&
      typeof obj.phiRad === 'number' &&
      Number.isFinite(obj.phiRad) &&
      obj.phiRad >= -1e-9 &&
      obj.phiRad <= 2 * Math.PI + 1e-9
    ) {
      return {
        ok: true,
        prep: {
          kind: 'custom',
          thetaRad: Math.min(Math.PI, Math.max(0, obj.thetaRad)),
          phiRad: Math.min(2 * Math.PI, Math.max(0, obj.phiRad)),
        },
      };
    }
    return { ok: false, error: 'Custom preparation angles must be finite numbers in valid ranges.' };
  }
  return { ok: false, error: 'Unknown initial state preparation kind.' };
}

function validateGates(raw: unknown): { ok: true; gates: GateOp[] } | { ok: false; error: string } {
  if (!Array.isArray(raw)) {
    return { ok: false, error: 'Gate sequence must be an array.' };
  }
  if (raw.length > MAX_CIRCUIT_GATES) {
    return {
      ok: false,
      error: `Circuit exceeds maximum length of ${MAX_CIRCUIT_GATES} operations.`,
    };
  }
  const gates: GateOp[] = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (!item || typeof item !== 'object') {
      return { ok: false, error: `Gate at index ${i} is malformed.` };
    }
    const rec = item as Record<string, unknown>;
    const name = (rec.n ?? rec.name) as GateName;
    if (typeof name !== 'string' || !ALLOWED_GATES.includes(name)) {
      return { ok: false, error: `Unsupported gate name at step ${i + 1}.` };
    }
    if (isRotationGate(name)) {
      const angle = rec.a ?? rec.angleRad;
      if (typeof angle !== 'number' || !Number.isFinite(angle)) {
        return { ok: false, error: `Rotation gate ${name} at step ${i + 1} has an invalid angle.` };
      }
      gates.push({ id: createGateId(), name, angleRad: angle });
    } else {
      gates.push({ id: createGateId(), name });
    }
  }
  return { ok: true, gates };
}

function matchesFeaturedDemo(prep: PrepSpec, gatesA: GateOp[], gatesB: GateOp[]): boolean {
  const feat = createFeaturedCompareModel('inspect');
  if (prep.kind !== 'preset' || prep.preset !== '0') return false;
  if (gatesA.length !== feat.gatesA.length || gatesB.length !== feat.gatesB.length) return false;
  return (
    gatesA.every((g, i) => g.name === feat.gatesA[i].name) &&
    gatesB.every((g, i) => g.name === feat.gatesB[i].name)
  );
}

export function validateAndDecodeObject(parsed: unknown): DecodedExperiment {
  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Experiment payload is not a JSON object.' };
  }
  const obj = parsed as Record<string, unknown>;

  if (obj.v !== EXPERIMENT_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `Unsupported experiment format version (${String(
        obj.v ?? 'missing'
      )}). Supported version is v${EXPERIMENT_SCHEMA_VERSION}.`,
    };
  }

  const prepCheck = validatePrep(obj.prep);
  if (!prepCheck.ok) return prepCheck;

  const title =
    typeof obj.title === 'string' && obj.title.trim().length > 0
      ? obj.title.trim().slice(0, 120)
      : obj.kind === 'compare'
      ? 'Shared Comparison'
      : 'Shared Experiment';

  if (obj.kind === 'circuit') {
    const gatesCheck = validateGates(obj.gates);
    if (!gatesCheck.ok) return gatesCheck;

    const step = obj.step;
    if (
      typeof step !== 'number' ||
      !Number.isInteger(step) ||
      step < 0 ||
      step > gatesCheck.gates.length
    ) {
      return { ok: false, error: 'Selected step is out of bounds for this circuit.' };
    }

    return {
      ok: true,
      kind: 'circuit',
      title,
      circuit: {
        title,
        prep: prepCheck.prep,
        gates: gatesCheck.gates,
        selectedStep: step,
      },
    };
  }

  if (obj.kind === 'compare') {
    const gatesACheck = validateGates(obj.gatesA);
    if (!gatesACheck.ok) return gatesACheck;
    const gatesBCheck = validateGates(obj.gatesB);
    if (!gatesBCheck.ok) return gatesBCheck;

    const stepA = obj.stepA;
    const stepB = obj.stepB;
    if (
      typeof stepA !== 'number' ||
      !Number.isInteger(stepA) ||
      stepA < 0 ||
      stepA > gatesACheck.gates.length
    ) {
      return { ok: false, error: 'Circuit A selected step is out of bounds.' };
    }
    if (
      typeof stepB !== 'number' ||
      !Number.isInteger(stepB) ||
      stepB < 0 ||
      stepB > gatesBCheck.gates.length
    ) {
      return { ok: false, error: 'Circuit B selected step is out of bounds.' };
    }

    const isFeat = matchesFeaturedDemo(prepCheck.prep, gatesACheck.gates, gatesBCheck.gates);
    let cp: FeaturedCheckpointId | null = null;
    if (
      isFeat &&
      typeof obj.cp === 'string' &&
      FEATURED_CHECKPOINTS.some((c) => c.id === obj.cp)
    ) {
      cp = obj.cp as FeaturedCheckpointId;
    }

    return {
      ok: true,
      kind: 'compare',
      title,
      compare: {
        prep: prepCheck.prep,
        gatesA: gatesACheck.gates,
        gatesB: gatesBCheck.gates,
        stepA,
        stepB,
        isFeaturedDemo: isFeat,
        featuredCheckpoint: cp,
      },
    };
  }

  return { ok: false, error: 'Unknown experiment kind (expected circuit or compare).' };
}

export function parseExperimentJson(rawJson: string): DecodedExperiment {
  if (rawJson.length > MAX_IMPORT_FILE_BYTES) {
    return {
      ok: false,
      error: `Import file is too large (limit ${MAX_IMPORT_FILE_BYTES.toLocaleString()} bytes).`,
    };
  }
  try {
    const parsed: unknown = JSON.parse(rawJson);
    return validateAndDecodeObject(parsed);
  } catch {
    return { ok: false, error: 'Invalid JSON syntax. Please select a valid Qubit Lab JSON file.' };
  }
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(b64url: string): string {
  const padLen = (4 - (b64url.length % 4)) % 4;
  const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(padLen);
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeShareUrl(
  payload: SerializedExperimentV1,
  baseUrl: string
): { ok: true; url: string } | { ok: false; error: string } {
  const json = JSON.stringify(payload);
  const encoded = toBase64Url(json);
  const cleanBase = baseUrl.split('#')[0];
  const url = `${cleanBase}#q=${EXPERIMENT_SCHEMA_VERSION}.${encoded}`;
  if (url.length > MAX_SHARE_URL_LENGTH) {
    return {
      ok: false,
      error: `Share link exceeds ${MAX_SHARE_URL_LENGTH.toLocaleString()} characters (${url.length.toLocaleString()} chars). Use JSON export instead.`,
    };
  }
  return { ok: true, url };
}

export function decodeShareFragment(hash: string): DecodedExperiment | null {
  if (!hash || !hash.startsWith('#q=')) return null;
  if (hash.length > MAX_SHARE_URL_LENGTH) {
    return {
      ok: false,
      error: `Shared link fragment exceeds the ${MAX_SHARE_URL_LENGTH.toLocaleString()}-character safety limit.`,
    };
  }

  const body = hash.slice(3);
  const dotIdx = body.indexOf('.');
  if (dotIdx <= 0) {
    return { ok: false, error: 'Malformed share link format.' };
  }
  const versionStr = body.slice(0, dotIdx);
  if (versionStr !== String(EXPERIMENT_SCHEMA_VERSION)) {
    return {
      ok: false,
      error: `Unsupported share link version (${versionStr}). Supported version is v${EXPERIMENT_SCHEMA_VERSION}.`,
    };
  }

  const encoded = body.slice(dotIdx + 1);
  if (!/^[A-Za-z0-9\-_]+$/.test(encoded)) {
    return { ok: false, error: 'Malformed share link encoding.' };
  }

  try {
    const json = fromBase64Url(encoded);
    return parseExperimentJson(json);
  } catch {
    return { ok: false, error: 'Unable to decode shared experiment link.' };
  }
}
