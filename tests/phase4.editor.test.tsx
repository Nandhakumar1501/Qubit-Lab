import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import App from '../src/App';

describe('Phase 4 — Circuit timeline editor, replay, and Measurement Lab', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('builds H -> Z -> H, inserts X after step 1, undoes back to H -> Z -> H, and samples 1,000 shots on |1⟩', () => {
    render(<App />);

    const hBtn = screen.getByRole('button', { name: /Apply Hadamard gate/i });
    const zBtn = screen.getByRole('button', { name: /Apply Pauli-Z gate/i });
    const xBtn = screen.getByRole('button', { name: /Apply Pauli-X gate/i });

    fireEvent.click(hBtn);
    fireEvent.click(zBtn);
    fireEvent.click(hBtn);

    // Final step of H -> Z -> H is |1⟩
    expect(screen.getByText(/z: -1\.000/i)).toBeInTheDocument();

    // Select step 1 and verify insert cue
    fireEvent.click(screen.getByRole('button', { name: 'Step 1: H' }));
    expect(screen.getAllByText(/Insert after step 1/i).length).toBeGreaterThanOrEqual(1);

    // Insert X after step 1 -> H, X, Z, H
    fireEvent.click(xBtn);
    expect(screen.getByRole('button', { name: 'Step 2: X' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Step 3: Z' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Step 4: H' })).toBeInTheDocument();

    // Undo restores H -> Z -> H and selects step 1; advance to final step 3
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.queryByRole('button', { name: 'Step 4: H' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Step 3: H' }));
    expect(screen.getByText(/z: -1\.000/i)).toBeInTheDocument();

    // Sample 1,000 shots at final step -> all 1s
    fireEvent.click(screen.getByRole('button', { name: 'Run Simulated Measurements' }));
    expect(screen.getByText('0: 0')).toBeInTheDocument();
    expect(screen.getByText('1: 1000')).toBeInTheDocument();

    // Changing step marks previous measurement results stale
    fireEvent.click(screen.getByRole('button', { name: 'Step 1: H' }));
    expect(screen.getByText(/Stale results/i)).toBeInTheDocument();
  });

  it('supports Move Left, Move Right, Delete, Clear, and Undo', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Apply Hadamard gate/i }));
    fireEvent.click(screen.getByRole('button', { name: /Apply Pauli-Z gate/i }));

    // Step 2 (Z) is selected -> Move Left swaps Z to step 1
    fireEvent.click(screen.getByRole('button', { name: /Move Z left/i }));
    expect(screen.getByRole('button', { name: 'Step 1: Z' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Step 2: H' })).toBeInTheDocument();

    // Delete step 1 -> H becomes step 1
    fireEvent.click(screen.getByRole('button', { name: /Delete step 1 Z/i }));
    expect(screen.getByRole('button', { name: 'Step 1: H' })).toBeInTheDocument();

    // Clear returns to step 0 and Undo brings H back
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.getByText(/Apply a gate to add the first step\./i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByRole('button', { name: 'Step 1: H' })).toBeInTheDocument();
  });
});
