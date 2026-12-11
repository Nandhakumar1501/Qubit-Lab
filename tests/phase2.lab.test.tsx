import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import App from '../src/App';

describe('Phase 2 — Live Lab controls milestone', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('applies H twice from |0⟩, moving to +x (50/50) then returning to north (100/0), and lets user click step 1', () => {
    render(<App />);

    const hButton = screen.getByRole('button', { name: /Apply Hadamard gate/i });
    fireEvent.click(hButton);

    expect(screen.getByText(/x: \+1\.000/i)).toBeInTheDocument();
    expect(screen.getAllByText(/^50\.0%$/).length).toBe(2);
    expect(screen.getByRole('button', { name: 'Step 1: H' })).toBeInTheDocument();

    fireEvent.click(hButton);
    expect(screen.getByText(/z: \+1\.000/i)).toBeInTheDocument();
    expect(screen.getByText(/^100\.0%$/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Step 2: H' })).toBeInTheDocument();

    // Inspect earlier step 1
    fireEvent.click(screen.getByRole('button', { name: 'Step 1: H' }));
    expect(screen.getByText(/x: \+1\.000/i)).toBeInTheDocument();
    expect(screen.getAllByText(/^50\.0%$/).length).toBe(2);
  });

  it('requires confirming angle before adding a rotation gate', () => {
    render(<App />);
    const rxConfig = screen.getByRole('button', { name: /Configure Rx rotation gate/i });
    fireEvent.click(rxConfig);

    // Not yet added
    expect(screen.queryByRole('button', { name: /Step 1: Rx/i })).not.toBeInTheDocument();

    const applyRx = screen.getByRole('button', { name: /Apply Rx\(90°\)/i });
    fireEvent.click(applyRx);

    expect(screen.getByRole('button', { name: /Step 1: Rx\(90°\)/i })).toBeInTheDocument();
    expect(screen.getByText(/y: -1\.000/i)).toBeInTheDocument();
  });
});
