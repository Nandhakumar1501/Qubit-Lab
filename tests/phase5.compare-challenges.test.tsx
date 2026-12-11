import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import App from '../src/App';
import { evaluateChallenge } from '../src/quantum/challenges';
import { degToRad } from '../src/quantum/engine';

describe('Phase 5 — Compare mode and Challenges', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('launches featured comparison demo from Lab and steps through Start, Inspect, and Finish checkpoints', () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /Try the comparison demo/i }));
    expect(screen.getByRole('heading', { name: /Compare Circuits/i })).toBeInTheDocument();

    // Default Inspect checkpoint: A=[H] (+x) vs B=[H,Z] (-x), fidelity 0.0000
    expect(screen.getByText('0.0000')).toBeInTheDocument();
    expect(screen.getByText(/Bloch: \(\+1\.000, 0\.000, 0\.000\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Bloch: \(-1\.000, 0\.000, 0\.000\)/i)).toBeInTheDocument();

    // Finish checkpoint: A -> |0⟩, B -> |1⟩
    fireEvent.click(screen.getByRole('button', { name: /3\. Finish/i }));
    expect(screen.getByText(/Bloch: \(0\.000, 0\.000, \+1\.000\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Bloch: \(0\.000, 0\.000, -1\.000\)/i)).toBeInTheDocument();

    // Start checkpoint: both |0⟩, fidelity 1.0000
    fireEvent.click(screen.getByRole('button', { name: /1\. Start/i }));
    expect(screen.getByText('1.0000')).toBeInTheDocument();

    // Editing switches out of guided checkpoints into free comparison mode
    fireEvent.click(screen.getByRole('button', { name: 'Add X to Circuit A' }));
    expect(screen.getByText(/Free comparison mode/i)).toBeInTheDocument();
  });

  it('accepts multiple equivalent physical solutions across all three Challenges', () => {
    // Challenge 1: X, Ry(π), and H-Z-H should all pass
    expect(evaluateChallenge('north-to-south', [{ id: '1', name: 'X' }]).passed).toBe(true);
    expect(
      evaluateChallenge('north-to-south', [{ id: '1', name: 'Ry', angleRad: Math.PI }]).passed
    ).toBe(true);
    expect(
      evaluateChallenge('north-to-south', [
        { id: '1', name: 'H' },
        { id: '2', name: 'Z' },
        { id: '3', name: 'H' },
      ]).passed
    ).toBe(true);
    expect(evaluateChallenge('north-to-south', [{ id: '1', name: 'H' }]).passed).toBe(false);

    // Challenge 2: H->S and Rx(-90 deg) should both pass
    expect(
      evaluateChallenge('point-plus-y', [
        { id: '1', name: 'H' },
        { id: '2', name: 'S' },
      ]).passed
    ).toBe(true);
    expect(
      evaluateChallenge('point-plus-y', [{ id: '1', name: 'Rx', angleRad: degToRad(-90) }]).passed
    ).toBe(true);

    // Challenge 3: H vs H->Z, or Ry(90°) vs Ry(-90°)
    expect(
      evaluateChallenge(
        'opposite-x',
        [{ id: '1', name: 'H' }],
        [
          { id: '2', name: 'H' },
          { id: '3', name: 'Z' },
        ]
      ).passed
    ).toBe(true);

    const sameDirFail = evaluateChallenge(
      'opposite-x',
      [{ id: '1', name: 'H' }],
      [{ id: '2', name: 'H' }]
    );
    expect(sameDirFail.passed).toBe(false);
    expect(sameDirFail.feedback).toMatch(/probabilities match/i);
  });

  it('allows solving Challenge 1 interactively in the Challenges screen', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('tab', { name: 'Challenges' }));
    expect(screen.getByRole('heading', { name: /Guided Quantum Challenges/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Challenge 1 Your Circuit add X' }));
    const checkButtons = screen.getAllByRole('button', { name: 'Check Answer' });
    fireEvent.click(checkButtons[0]);

    expect(screen.getByText(/Passed!/i)).toBeInTheDocument();
  });
});
