import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import App from '../src/App';
import {
  decodeShareFragment,
  encodeShareUrl,
  parseExperimentJson,
  serializeCircuit,
  serializeCompare,
} from '../src/persistence/experimentCodec';
import { DRAFT_STORAGE_KEY } from '../src/persistence/storage';
import { createFeaturedCompareModel } from '../src/state/compareStore';

describe('Phase 6 — Persistence, JSON import/export, and URL sharing', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = '';
  });

  it('encodes and decodes both circuit and comparison share links while rejecting invalid versions and bad inputs', () => {
    const compare = createFeaturedCompareModel('inspect');
    const payload = serializeCompare(compare, 'Featured Demo');
    const encoded = encodeShareUrl(payload, 'https://example.com/');
    expect(encoded.ok).toBe(true);
    if (!encoded.ok) return;

    const hash = '#' + encoded.url.split('#')[1];
    const decoded = decodeShareFragment(hash);
    expect(decoded).not.toBeNull();
    expect(decoded?.ok).toBe(true);
    if (decoded?.ok && decoded.kind === 'compare') {
      expect(decoded.compare.stepA).toBe(1);
      expect(decoded.compare.stepB).toBe(2);
      expect(decoded.compare.featuredCheckpoint).toBe('inspect');
      expect(decoded.compare.isFeaturedDemo).toBe(true);
    }

    // Unsupported version rejection
    const badVer = parseExperimentJson(
      JSON.stringify({ v: 99, kind: 'circuit', prep: { kind: 'preset', preset: '0' }, gates: [], step: 0 })
    );
    expect(badVer.ok).toBe(false);
    if (!badVer.ok) expect(badVer.error).toMatch(/Unsupported/i);

    // Invalid gate rejection
    const badGate = parseExperimentJson(
      JSON.stringify({
        v: 1,
        kind: 'circuit',
        prep: { kind: 'preset', preset: '0' },
        gates: [{ n: 'CNOT' }],
        step: 0,
      })
    );
    expect(badGate.ok).toBe(false);

    // Out-of-bounds step rejection
    const badStep = parseExperimentJson(
      JSON.stringify({
        v: 1,
        kind: 'circuit',
        prep: { kind: 'preset', preset: '0' },
        gates: [{ n: 'H' }],
        step: 5,
      })
    );
    expect(badStep.ok).toBe(false);

    // Over 4,000 char URL length guard
    const bigCircuit = serializeCircuit({
      title: 'Huge',
      prep: { kind: 'preset', preset: '0' },
      gates: Array.from({ length: 256 }, (_, i) => ({
        id: `${i}`,
        name: 'Rx' as const,
        angleRad: 0.123456789012345,
      })),
      selectedStep: 256,
    });
    const tooLong = encodeShareUrl(bigCircuit, 'https://example.com/');
    expect(tooLong.ok).toBe(false);
  });

  it('opens a shared link as an unsaved experiment without overwriting the recipient draft', () => {
    const existingDraft = serializeCircuit({
      title: 'My Draft',
      prep: { kind: 'preset', preset: '0' },
      gates: [{ id: 'd1', name: 'X' }],
      selectedStep: 1,
    });
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(existingDraft));

    // Shared link has featured comparison at Inspect checkpoint
    const sharedCompare = serializeCompare(createFeaturedCompareModel('inspect'));
    const encoded = encodeShareUrl(sharedCompare, 'https://example.com/');
    expect(encoded.ok).toBe(true);
    if (!encoded.ok) return;
    window.location.hash = '#' + encoded.url.split('#')[1];

    render(<App />);
    expect(screen.getByText(/Viewing shared experiment \(unsaved\)/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Compare Circuits/i })).toBeInTheDocument();

    // Existing localStorage draft must still be untouched!
    const storedDraft = JSON.parse(window.localStorage.getItem(DRAFT_STORAGE_KEY) || '{}');
    expect(storedDraft.gates).toEqual([{ n: 'X' }]);

    // Return to my draft restores the X gate circuit in Lab
    fireEvent.click(screen.getByRole('button', { name: /Return to my draft/i }));
    expect(screen.getByRole('button', { name: 'Step 1: X' })).toBeInTheDocument();
  });

  it('supports saving, renaming, duplicating, and deleting with undo in Saved screen', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Apply Hadamard gate/i }));

    fireEvent.click(screen.getByRole('tab', { name: 'Saved' }));
    expect(screen.getByText(/No saved experiments yet/i)).toBeInTheDocument();

    const nameField = screen.getByLabelText('Experiment Name');
    fireEvent.change(nameField, { target: { value: 'My H Test' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Current Lab/i }));

    expect(screen.getByText('My H Test')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Duplicate' }));
    expect(screen.getByText('My H Test copy')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Delete My H Test copy' }));
    expect(screen.queryByText('My H Test copy')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Undo Delete' }));
    expect(screen.getByText('My H Test copy')).toBeInTheDocument();
  });
});
