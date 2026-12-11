import { CircuitModel } from '../state/circuitStore';
import { CompareModel } from '../state/compareStore';
import {
  EXPERIMENT_SCHEMA_VERSION,
  SerializedExperimentV1,
  serializeCircuit,
  serializeCompare,
  validateAndDecodeObject,
} from './experimentCodec';

export const DRAFT_STORAGE_KEY = 'qubit-lab:draft:v1';
export const SAVED_LIST_STORAGE_KEY = 'qubit-lab:saved:v1';

export interface SavedExperimentRecord {
  id: string;
  name: string;
  updatedAt: string;
  payload: SerializedExperimentV1;
}

export interface StorageResult<T> {
  ok: true;
  value: T;
  warning?: string;
}

export interface StorageError {
  ok: false;
  error: string;
}

function createRecordId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `exp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function saveDraftCircuit(circuit: CircuitModel): { ok: true } | StorageError {
  try {
    const payload = serializeCircuit(circuit);
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(payload));
    return { ok: true };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'QuotaExceededError') {
      return {
        ok: false,
        error: 'Browser storage quota exceeded. Export JSON or delete unused saved experiments.',
      };
    }
    return { ok: false, error: 'Browser storage is unavailable; draft changes are in memory only.' };
  }
}

export function loadDraftCircuit(): { circuit: CircuitModel | null; warning?: string } {
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return { circuit: null };
    const parsed: unknown = JSON.parse(raw);
    const decoded = validateAndDecodeObject(parsed);
    if (decoded.ok && decoded.kind === 'circuit') {
      return { circuit: decoded.circuit };
    }
    return {
      circuit: null,
      warning: 'Previous draft data was invalid and could not be restored; started with |0⟩.',
    };
  } catch {
    return { circuit: null };
  }
}

export function loadSavedExperiments(): {
  items: SavedExperimentRecord[];
  warning?: string;
} {
  try {
    const raw = window.localStorage.getItem(SAVED_LIST_STORAGE_KEY);
    if (!raw) return { items: [] };
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return { items: [], warning: 'Saved experiments list was corrupted and reset.' };
    }
    const valid: SavedExperimentRecord[] = [];
    let skipped = 0;
    for (const item of parsed) {
      if (!item || typeof item !== 'object') {
        skipped++;
        continue;
      }
      const rec = item as Record<string, unknown>;
      if (typeof rec.id !== 'string' || typeof rec.name !== 'string') {
        skipped++;
        continue;
      }
      const decoded = validateAndDecodeObject(rec.payload);
      if (!decoded.ok) {
        skipped++;
        continue;
      }
      valid.push({
        id: rec.id,
        name: rec.name,
        updatedAt: typeof rec.updatedAt === 'string' ? rec.updatedAt : new Date().toISOString(),
        payload: rec.payload as SerializedExperimentV1,
      });
    }
    return {
      items: valid,
      ...(skipped > 0
        ? { warning: `Skipped ${skipped} invalid or unsupported saved record(s).` }
        : {}),
    };
  } catch {
    return {
      items: [],
      warning: 'Browser storage is unavailable; saved experiments cannot be read.',
    };
  }
}

export function persistSavedExperiments(
  items: SavedExperimentRecord[]
): { ok: true } | StorageError {
  try {
    window.localStorage.setItem(SAVED_LIST_STORAGE_KEY, JSON.stringify(items));
    return { ok: true };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'QuotaExceededError') {
      return {
        ok: false,
        error: 'Storage quota exceeded. Delete older experiments or export to JSON.',
      };
    }
    return { ok: false, error: 'Browser storage is unavailable.' };
  }
}

export function makeUniqueName(desired: string, existingNames: string[]): string {
  const base = desired.trim() || 'Untitled Experiment';
  const lower = new Set(existingNames.map((n) => n.toLowerCase()));
  if (!lower.has(base.toLowerCase())) return base;
  let counter = 2;
  while (lower.has(`${base} (${counter})`.toLowerCase())) {
    counter++;
  }
  return `${base} (${counter})`;
}

export function buildSavedCircuitRecord(
  name: string,
  circuit: CircuitModel
): SavedExperimentRecord {
  const payload = serializeCircuit({ ...circuit, title: name });
  return {
    id: createRecordId(),
    name,
    updatedAt: new Date().toISOString(),
    payload: { ...payload, v: EXPERIMENT_SCHEMA_VERSION },
  };
}

export function buildSavedCompareRecord(
  name: string,
  compare: CompareModel
): SavedExperimentRecord {
  const payload = serializeCompare(compare, name);
  return {
    id: createRecordId(),
    name,
    updatedAt: new Date().toISOString(),
    payload: { ...payload, v: EXPERIMENT_SCHEMA_VERSION },
  };
}
